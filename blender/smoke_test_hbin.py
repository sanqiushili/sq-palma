"""Milestone 1 smoke test: generate a 2-bone skinned capsule in Blender 4.5
and export to rive-project/assets/hand.hbin (HBIN v1) to verify the full
Blender -> HBIN -> Rive AnimaScript -> WGSL GPU Canvas -> .riv pipeline.
"""
import math
import os
import struct
import bpy
import bmesh
from mathutils import Matrix, Quaternion, Vector

OUT_PATH = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "rive-project", "assets", "hand.hbin")
)
os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def build_capsule_mesh():
    mesh = bpy.data.meshes.new("SmokeCapsuleMesh")
    obj = bpy.data.objects.new("SmokeCapsule", mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    # Vertical capsule from z=-0.9 to z=+0.9, radius 0.28
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=24, radius=0.28)
    for v in bm.verts:
        if v.co.z >= 0.0:
            v.co.z += 0.65
        else:
            v.co.z -= 0.65
        # Slight organic flattening along Y (like a finger/palm cross-section)
        v.co.y *= 0.72
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    # Smooth normals
    for poly in mesh.polygons:
        poly.use_smooth = True
    mesh.update()
    return obj


def export_smoke_hbin(obj):
    mesh = obj.data
    mesh.calc_loop_triangles()

    # Extract vertices & indices
    # Coordinate system conversion: Blender Z-up -> Rive/WGSL Y-up
    # (x, y, z)_blender -> (x, z, -y)_gl
    def to_gl(v: Vector):
        return (v.x, v.z, -v.y)

    verts = []
    for v in mesh.vertices:
        px, py, pz = to_gl(v.co)
        nx, ny, nz = to_gl(v.normal.normalized())

        # Smooth blend weight between bone 0 (lower) and bone 1 (upper) around y=0
        t = max(0.0, min(1.0, (py + 0.35) / 0.70))
        w1 = int(round(t * 255.0))
        w0 = 255 - w1

        # Semantic mask: [wristFade, tipHeat, palmHeat, fingerId]
        wrist_fade = int(round(max(0.0, min(1.0, (py + 0.93) / 0.55)) * 255.0))
        tip_heat = int(round(max(0.0, min(1.0, (py - 0.35) / 0.58)) * 255.0))
        palm_heat = int(round(math.exp(-((py + 0.1) ** 2) * 3.5) * 255.0))
        finger_id = 0

        packed_joints = (0) | (1 << 8) | (0 << 16) | (0 << 24)
        packed_weights = (w0) | (w1 << 8) | (0 << 16) | (0 << 24)
        packed_mask = (
            wrist_fade | (tip_heat << 8) | (palm_heat << 16) | (finger_id << 24)
        )
        verts.append((px, py, pz, nx, ny, nz, packed_joints, packed_weights, packed_mask))

    indices = []
    for tri in mesh.loop_triangles:
        indices.extend([tri.vertices[0], tri.vertices[1], tri.vertices[2]])

    vertex_count = len(verts)
    index_count = len(indices)
    bone_count = 2
    clip_count = 1
    sample_rate = 30

    # Skeleton in Y-up space:
    # Bone 0: root at (0, -0.8, 0), parent = -1
    # Bone 1: upper at local (0, 0.8, 0) -> world (0, 0, 0), parent = 0
    parents = [-1, 0]
    rest_trans = [(0.0, -0.8, 0.0), (0.0, 0.8, 0.0)]
    rest_rot = [(0.0, 0.0, 0.0, 1.0), (0.0, 0.0, 0.0, 1.0)]  # xyzw

    # Compute inverse bind matrices (column-major 16 floats)
    def mat4_translate_col_major(tx, ty, tz):
        return [
            1.0, 0.0, 0.0, 0.0,
            0.0, 1.0, 0.0, 0.0,
            0.0, 0.0, 1.0, 0.0,
            tx,  ty,  tz,  1.0,
        ]

    inv_bind = [
        mat4_translate_col_major(0.0, 0.8, 0.0),
        mat4_translate_col_major(0.0, 0.0, 0.0),
    ]

    # Animation clip 0: 45 frames (1.5s) smooth bending oscillation
    frame_count = 45
    duration = 1.5
    frames_bytes = bytearray()
    for f in range(frame_count):
        phase = (f / frame_count) * math.tau
        # Root gentle float
        rx, ry, rz = 0.0, -0.8 + 0.04 * math.sin(phase), 0.0
        frames_bytes += struct.pack("<3f", rx, ry, rz)

        # Bone 0 subtle sway around Z
        a0 = 0.14 * math.sin(phase)
        q0 = Quaternion((0.0, 0.0, 1.0), a0)
        # Bone 1 noticeable bend around X and Z
        a1x = 0.45 * math.sin(phase)
        a1z = 0.25 * math.cos(phase)
        q1 = Quaternion((1.0, 0.0, 0.0), a1x) @ Quaternion((0.0, 0.0, 1.0), a1z)

        for q in (q0, q1):
            # Pack xyzw as normalized int16
            qx = max(-32767, min(32767, int(round(q.x * 32767.0))))
            qy = max(-32767, min(32767, int(round(q.y * 32767.0))))
            qz = max(-32767, min(32767, int(round(q.z * 32767.0))))
            qw = max(-32767, min(32767, int(round(q.w * 32767.0))))
            frames_bytes += struct.pack("<4h", qx, qy, qz, qw)

    # Assemble binary sections (4-byte aligned)
    vb_bytes = bytearray()
    for v in verts:
        vb_bytes += struct.pack("<6f3I", *v)

    ib_bytes = bytearray()
    for idx in indices:
        ib_bytes += struct.pack("<H", idx)
    while len(ib_bytes) % 4 != 0:
        ib_bytes += b"\x00"

    skel_bytes = bytearray()
    for p in parents:
        skel_bytes += struct.pack("<h", p)
    while len(skel_bytes) % 4 != 0:
        skel_bytes += b"\x00"
    for t in rest_trans:
        skel_bytes += struct.pack("<3f", *t)
    for r in rest_rot:
        skel_bytes += struct.pack("<4f", *r)
    for m in inv_bind:
        skel_bytes += struct.pack("<16f", *m)

    # Clip header table: 12 bytes per clip (clipId u8, loop u8, frameCount u16, duration f32, relDataOffset u32)
    clip_table_size = clip_count * 12
    anim_bytes = bytearray()
    anim_bytes += struct.pack("<BBHfI", 0, 1, frame_count, duration, clip_table_size)
    anim_bytes += frames_bytes

    header_size = 40
    mesh_offset = header_size
    index_offset = mesh_offset + len(vb_bytes)
    skel_offset = index_offset + len(ib_bytes)
    anim_offset = skel_offset + len(skel_bytes)

    header = struct.pack(
        "<4sHHIIHHHH4I",
        b"HBIN",
        1,              # version
        0,              # flags
        vertex_count,
        index_count,
        bone_count,
        clip_count,
        sample_rate,
        0,              # reserved (4-byte alignment)
        mesh_offset,
        index_offset,
        skel_offset,
        anim_offset,
    )
    assert len(header) == header_size, f"Expected {header_size}, got {len(header)}"

    blob = bytes(header) + bytes(vb_bytes) + bytes(ib_bytes) + bytes(skel_bytes) + bytes(anim_bytes)
    with open(OUT_PATH, "wb") as fp:
        fp.write(blob)

    print(
        f"[smoke_test_hbin] Wrote {OUT_PATH} ({len(blob):,} bytes): "
        f"{vertex_count} verts, {index_count // 3} tris, {bone_count} bones, {clip_count} clip"
    )


if __name__ == "__main__":
    clear_scene()
    obj = build_capsule_mesh()
    export_smoke_hbin(obj)
