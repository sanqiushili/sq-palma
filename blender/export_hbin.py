"""Export rigged Blender hand mesh + 20-bone skeleton + animation clips to HBIN v1."""
import os
import struct
import bpy
from mathutils import Matrix, Quaternion, Vector
from rig_spec import BONE_INDEX, BONE_NAMES, BONE_PARENTS, compute_semantic_mask

# Pure chirality-preserving coordinate change: Blender Z-up -> Rive/WGSL Y-up
# (x, y, z)_blender -> (x, z, -y)_gl   (rotation by -90 deg around X)
BLENDER_TO_GL = Matrix((
    (1.0,  0.0,  0.0, 0.0),
    (0.0,  0.0,  1.0, 0.0),
    (0.0, -1.0,  0.0, 0.0),
    (0.0,  0.0,  0.0, 1.0),
))
GL_TO_BLENDER = BLENDER_TO_GL.inverted()


def mat_blender_to_gl(m: Matrix) -> Matrix:
    """Similarity transform of a 4x4 matrix from Blender Z-up to GL Y-up."""
    return BLENDER_TO_GL @ m @ GL_TO_BLENDER


def vec_blender_to_gl(v: Vector) -> Vector:
    return Vector((v.x, v.z, -v.y))


def pack_mat4_col_major(m: Matrix) -> bytes:
    """Pack a Blender row-major Matrix into 16 column-major f32s for WGSL."""
    vals = []
    for col in range(4):
        for row in range(4):
            vals.append(m[row][col])
    return struct.pack("<16f", *vals)


def pack_quat_i16(q: Quaternion) -> bytes:
    """Pack unit quaternion as normalized int16 xyzw (8 bytes)."""
    q = q.normalized()
    qx = max(-32767, min(32767, int(round(q.x * 32767.0))))
    qy = max(-32767, min(32767, int(round(q.y * 32767.0))))
    qz = max(-32767, min(32767, int(round(q.z * 32767.0))))
    qw = max(-32767, min(32767, int(round(q.w * 32767.0))))
    return struct.pack("<4h", qx, qy, qz, qw)


def export_hbin(
    mesh_obj,
    arm_obj,
    clips_spec,
    out_path: str,
    sample_rate_hz: int = 30,
    vertex_ao=None,
    wrist_z_min: float = -0.90,
    wrist_fade_span: float = 0.48,
    tip_positions=None,
):
    """Export mesh, 20-bone skeleton, and sampled animation clips into HBIN v1.

    clips_spec: list of dicts:
      {
        "clip_id": int,
        "name": str,
        "action": bpy.types.Action,
        "loop": bool,
        "frame_start": int,
        "frame_end": int,     # inclusive frame count = frame_end - frame_start (for loop, excludes duplicate last frame)
        "duration_sec": float,
      }
    """
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)

    # Ensure we read rest-pose mesh geometry
    prev_pos = arm_obj.data.pose_position
    arm_obj.data.pose_position = 'REST'
    bpy.context.view_layer.update()

    depsgraph = bpy.context.evaluated_depsgraph_get()
    eval_obj = mesh_obj.evaluated_get(depsgraph)
    mesh = eval_obj.to_mesh()
    mesh.calc_loop_triangles()

    # Map vertex group indices -> BONE_INDEX
    vg_to_bone = {}
    vg_to_name = {}
    for vg in mesh_obj.vertex_groups:
        if vg.name in BONE_INDEX:
            vg_to_bone[vg.index] = BONE_INDEX[vg.name]
            vg_to_name[vg.index] = vg.name

    vb_bytes = bytearray()
    for vi, v in enumerate(mesh.vertices):
        p_gl = vec_blender_to_gl(v.co)
        n_gl = vec_blender_to_gl(v.normal).normalized()

        # Gather up to 4 strongest bone weights
        influences = []
        weights_by_name = {}
        for g in v.groups:
            if g.group in vg_to_bone and g.weight > 1e-5:
                influences.append((vg_to_bone[g.group], g.weight))
                weights_by_name[vg_to_name[g.group]] = g.weight
        influences.sort(key=lambda x: x[1], reverse=True)
        influences = influences[:4]
        if not influences:
            influences = [(BONE_INDEX["palm"], 1.0)]

        total_w = sum(w for _, w in influences)
        norm_w = [w / total_w for _, w in influences]
        while len(influences) < 4:
            influences.append((0, 0.0))
            norm_w.append(0.0)

        # Quantize weights to sum to 255 cleanly
        q_weights = [int(round(w * 255.0)) for w in norm_w]
        diff = 255 - sum(q_weights)
        q_weights[0] = max(0, min(255, q_weights[0] + diff))

        packed_joints = (
            (influences[0][0] & 0xFF)
            | ((influences[1][0] & 0xFF) << 8)
            | ((influences[2][0] & 0xFF) << 16)
            | ((influences[3][0] & 0xFF) << 24)
        )
        packed_weights = (
            (q_weights[0] & 0xFF)
            | ((q_weights[1] & 0xFF) << 8)
            | ((q_weights[2] & 0xFF) << 16)
            | ((q_weights[3] & 0xFF) << 24)
        )
        ao_val = vertex_ao[vi] if (vertex_ao is not None and vi < len(vertex_ao)) else None
        packed_mask = compute_semantic_mask(
            v.co,
            weights_by_name,
            ao_override=ao_val,
            wrist_z_min=wrist_z_min,
            wrist_fade_span=wrist_fade_span,
            tip_positions=tip_positions,
        )

        vb_bytes += struct.pack(
            "<6f3I",
            p_gl.x, p_gl.y, p_gl.z,
            n_gl.x, n_gl.y, n_gl.z,
            packed_joints,
            packed_weights,
            packed_mask,
        )

    ib_bytes = bytearray()
    index_count = 0
    for tri in mesh.loop_triangles:
        ib_bytes += struct.pack("<3H", tri.vertices[0], tri.vertices[1], tri.vertices[2])
        index_count += 3
    while len(ib_bytes) % 4 != 0:
        ib_bytes += b"\x00"

    vertex_count = len(mesh.vertices)
    eval_obj.to_mesh_clear()

    # Build skeleton section in GL Y-up space
    bone_count = len(BONE_NAMES)
    rest_world_gl = []
    rest_local_trans = []
    rest_local_rot = []
    parent_indices = []

    for bname in BONE_NAMES:
        pname = BONE_PARENTS[bname]
        pidx = -1 if pname is None else BONE_INDEX[pname]
        parent_indices.append(pidx)

        bone = arm_obj.data.bones[bname]
        world_m = mat_blender_to_gl(bone.matrix_local)
        rest_world_gl.append(world_m)

        if pidx < 0:
            local_m = world_m
        else:
            local_m = rest_world_gl[pidx].inverted() @ world_m

        t, q, _ = local_m.decompose()
        q = q.normalized()
        rest_local_trans.append((t.x, t.y, t.z))
        rest_local_rot.append((q.x, q.y, q.z, q.w))

    skel_bytes = bytearray()
    for p in parent_indices:
        skel_bytes += struct.pack("<h", p)
    while len(skel_bytes) % 4 != 0:
        skel_bytes += b"\x00"
    for t in rest_local_trans:
        skel_bytes += struct.pack("<3f", *t)
    for r in rest_local_rot:
        skel_bytes += struct.pack("<4f", *r)
    for wm in rest_world_gl:
        skel_bytes += pack_mat4_col_major(wm.inverted())

    # Sample animation clips in POSE mode
    arm_obj.data.pose_position = 'POSE'
    scene = bpy.context.scene
    clip_count = len(clips_spec)
    clip_table_size = clip_count * 12
    clip_headers = bytearray()
    clip_payloads = bytearray()

    for clip in clips_spec:
        arm_obj.animation_data_create()
        arm_obj.animation_data.action = clip["action"]
        f_start = clip["frame_start"]
        f_end = clip["frame_end"]
        is_loop = bool(clip["loop"])
        # For looping clips, frame_end duplicates frame_start so omit the duplicate
        frames = list(range(f_start, f_end)) if is_loop else list(range(f_start, f_end + 1))
        frame_count = len(frames)

        rel_offset = clip_table_size + len(clip_payloads)
        clip_headers += struct.pack(
            "<BBHfI",
            clip["clip_id"],
            1 if is_loop else 0,
            frame_count,
            float(clip["duration_sec"]),
            rel_offset,
        )

        for f in frames:
            scene.frame_set(f)
            bpy.context.view_layer.update()

            pose_world_gl = [None] * bone_count
            for i, bname in enumerate(BONE_NAMES):
                pb = arm_obj.pose.bones[bname]
                pose_world_gl[i] = mat_blender_to_gl(pb.matrix)

            # Root translation
            rt, rq, _ = pose_world_gl[0].decompose()
            clip_payloads += struct.pack("<3f", rt.x, rt.y, rt.z)

            for i in range(bone_count):
                pidx = parent_indices[i]
                if pidx < 0:
                    local_m = pose_world_gl[i]
                else:
                    local_m = pose_world_gl[pidx].inverted() @ pose_world_gl[i]
                _, q, _ = local_m.decompose()
                clip_payloads += pack_quat_i16(q)

    arm_obj.data.pose_position = prev_pos
    anim_bytes = bytes(clip_headers) + bytes(clip_payloads)

    header_size = 40
    mesh_offset = header_size
    index_offset = mesh_offset + len(vb_bytes)
    skel_offset = index_offset + len(ib_bytes)
    anim_offset = skel_offset + len(skel_bytes)

    header = struct.pack(
        "<4sHHIIHHHH4I",
        b"HBIN",
        1,
        0,
        vertex_count,
        index_count,
        bone_count,
        clip_count,
        sample_rate_hz,
        0,
        mesh_offset,
        index_offset,
        skel_offset,
        anim_offset,
    )
    assert len(header) == header_size

    blob = bytes(header) + bytes(vb_bytes) + bytes(ib_bytes) + bytes(skel_bytes) + anim_bytes
    with open(out_path, "wb") as fp:
        fp.write(blob)

    print(
        f"[export_hbin] Wrote {out_path} ({len(blob):,} bytes / {len(blob)/1024:.1f} KB): "
        f"{vertex_count} verts, {index_count // 3} tris, {bone_count} bones, {clip_count} clips"
    )
    return {
        "bytes": len(blob),
        "vertices": vertex_count,
        "triangles": index_count // 3,
        "bones": bone_count,
        "clips": clip_count,
    }
