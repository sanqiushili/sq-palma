"""SQ-Palma — Import Ideogram sculpted 3D hand, normalize, QuadriFlow remesh,
auto-fit 20-bone rig with finger-isolated weights, bake real 3D raytraced vertex AO,
build 9 AI gesture animations, and export .blend + .glb + HBIN v1.

Usage:
  Blender --background --python blender/import_ideogram_hand.py
"""
import math
import os
import sys
import numpy as np
import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from rig_spec import BONE_NAMES, BONE_PARENTS, BONE_INDEX
from export_hbin import export_hbin
import animations

ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
RAW_GLB = os.path.join(ROOT, "blender", "external", "ideogram_hand_raw.glb")
OUT_DIR = os.path.join(SCRIPT_DIR, "out")
RIVE_ASSETS_DIR = os.path.join(ROOT, "rive-project", "assets")
QA_DIR = os.path.join(ROOT, "rive-project", "build", "qa")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(RIVE_ASSETS_DIR, exist_ok=True)
os.makedirs(QA_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_verts_np(mesh_data):
    co = np.empty(len(mesh_data.vertices) * 3, dtype=np.float32)
    mesh_data.vertices.foreach_get("co", co)
    return co.reshape(-1, 3)


def get_normals_np(mesh_data):
    no = np.empty(len(mesh_data.vertices) * 3, dtype=np.float32)
    mesh_data.vertices.foreach_get("normal", no)
    return no.reshape(-1, 3)


def find_valley_x(pts: np.ndarray, z: float, x_seed: float, half_w: float = 0.055) -> float:
    """Find the exact local Y-thickness minimum X (crevice valley between two fingers) near x_seed."""
    sp = pts[(pts[:, 2] >= z - 0.025) & (pts[:, 2] <= z + 0.025) & (pts[:, 0] >= x_seed - half_w) & (pts[:, 0] <= x_seed + half_w)]
    if len(sp) < 8:
        return x_seed
    edges = np.linspace(x_seed - half_w, x_seed + half_w, 26)
    best_x = x_seed
    best_th = 1e9
    for i in range(len(edges) - 1):
        b = sp[(sp[:, 0] >= edges[i]) & (sp[:, 0] < edges[i + 1])]
        if len(b) >= 2:
            th = float(b[:, 1].max() - b[:, 1].min())
            if th < best_th:
                best_th = th
                best_x = 0.5 * float(edges[i] + edges[i + 1])
    return best_x


def create_u_slot_cutter(name: str, p_bot: Vector, p_top: Vector, width: float = 0.036, depth_y: float = 0.55):
    """Build a single convex, 100% watertight 2D-to-3D extruded U-profile prism (zero interior faces!)."""
    axis = p_top - p_bot
    length = axis.length
    ang_y = math.atan2(axis.x, axis.z)  # tilt around Y axis (rotate +Z toward +X)
    r = width * 0.5
    y0 = -depth_y * 0.5

    bm = bmesh.new()
    profile_pts = []
    # Semicircle bottom arc sweeping (-r, 0) -> (0, -r) -> (+r, 0)
    for i in range(13):
        theta = math.pi + i * (math.pi / 12.0)
        profile_pts.append((r * math.cos(theta), y0, r * math.sin(theta)))
    profile_pts.append((r, y0, length))
    profile_pts.append((-r, y0, length))

    verts = [bm.verts.new(p) for p in profile_pts]
    front_face = bm.faces.new(verts)
    ext = bmesh.ops.extrude_face_region(bm, geom=[front_face])
    ext_verts = [g for g in ext["geom"] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=Vector((0.0, depth_y, 0.0)), verts=ext_verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()

    cutter = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(cutter)
    cutter.location = p_bot
    cutter.rotation_euler = (0.0, ang_y, 0.0)
    return cutter


def carve_finger_slots(obj, slot_width: float = 0.032):
    """Carve 3 smooth U-bottom interdigital slots along the measured valley lines."""
    # Straight anatomical valley lines measured directly from the normalized raw mesh:
    # pinky|ring ≈ -0.296, ring|middle ≈ -0.144, middle|index ≈ +0.023 (nearly vertical!).
    specs = [
        ("pinky_ring",   -0.294, -0.302, 0.045, 0.72),
        ("ring_middle",  -0.138, -0.150, 0.082, 0.78),
        ("middle_index", +0.028, +0.020, 0.072, 0.78),
    ]
    for idx, (label, xb, xt, z_bot, z_top) in enumerate(specs):
        print(f"[carve] Slot {idx+1} ({label}): bottom=({xb:.3f}, {z_bot:.3f}) -> top=({xt:.3f}, {z_top:.3f}), w={slot_width}")

        cutter = create_u_slot_cutter(
            f"SlotCutter_{label}",
            Vector((xb, 0.0, z_bot)),
            Vector((xt, 0.0, z_top)),
            width=slot_width,
            depth_y=0.55,
        )
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        mod = obj.modifiers.new(name=f"Carve_{label}", type='BOOLEAN')
        mod.operation = 'DIFFERENCE'
        mod.solver = 'EXACT'
        mod.object = cutter
        bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(cutter, do_unlink=True)


def import_and_normalize():
    bpy.ops.import_scene.gltf(filepath=RAW_GLB)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.active_object
    obj.name = "PalmaHand"
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Normalize height to ~1.28 centered around origin (wrist bottom ≈ -0.64, middle tip ≈ +0.64)
    pts = get_verts_np(obj.data)
    mn, mx = pts.min(axis=0), pts.max(axis=0)
    size = mx - mn
    scale = 1.28 / max(float(size[2]), 1e-6)
    cx = float((mn[0] + mx[0]) * 0.5) * 0.55  # bias slightly so palm core sits near x=0
    cy = float((mn[1] + mx[1]) * 0.5)
    cz = float((mn[2] + mx[2]) * 0.5)
    obj.location = Vector((-cx, -cy, -cz)) * scale
    obj.scale = (scale, scale, scale)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    pts = get_verts_np(obj.data)
    print(
        f"[import_hand] Normalized raw: {len(pts)} verts, {len(obj.data.polygons)} polys, "
        f"min={pts.min(axis=0).round(3).tolist()}, max={pts.max(axis=0).round(3).tolist()}"
    )

    # 1. Carve 3 clean rounded U-bottom finger slots on the raw high-res mesh BEFORE Voxel Remesh!
    # Wider 0.042 slot leaves plenty of room to aggressively round boxy sidewalls + plump fingers back!
    carve_finger_slots(obj, slot_width=0.042)

    # 2. Fine OpenVDB Voxel Remesh (0.0052) -> keeps all 4 fingers cleanly separated (~8 empty voxels per slot!)
    rem = obj.modifiers.new("FineRemesh", type='REMESH')
    rem.mode = 'VOXEL'
    rem.voxel_size = 0.0052
    rem.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier="FineRemesh")

    # Keep only the single largest connected shell before rounding/QuadriFlow
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.separate(type='LOOSE')
    bpy.ops.object.mode_set(mode='OBJECT')
    parts = [o for o in bpy.context.selected_objects if o.type == 'MESH']
    if len(parts) > 1:
        parts.sort(key=lambda o: len(o.data.vertices), reverse=True)
        obj = parts[0]
        obj.name = "PalmaHand"
        for extra in parts[1:]:
            print(f"[import_hand] Removed loose island: {len(extra.data.vertices)} verts")
            bpy.data.objects.remove(extra, do_unlink=True)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    # 3. Round boxy rectangular finger sidewalls & squared tips into silky circular cylinders & domes!
    sm = obj.modifiers.new("RoundWalls", type='SMOOTH')
    sm.factor = 0.55
    sm.iterations = 10
    bpy.ops.object.modifier_apply(modifier="RoundWalls")

    # 3b. Restore plump finger volume STRICTLY above knuckle web with C2 smoothstep (zero ridge on palm!)
    obj.data.update()
    pts_p = get_verts_np(obj.data)
    norms_p = get_normals_np(obj.data)
    for vi in range(len(pts_p)):
        vx, vz = float(pts_p[vi, 0]), float(pts_p[vi, 2])
        tf = max(0.0, min(1.0, (vz - 0.11) / 0.13))
        w_f = tf * tf * (3.0 - 2.0 * tf)
        tt = max(0.0, min(1.0, (vx - 0.30) / 0.11)) if (-0.24 <= vz <= 0.16) else 0.0
        w_t = tt * tt * (3.0 - 2.0 * tt)
        w = max(w_f, w_t)
        if w > 0.0:
            pts_p[vi] += norms_p[vi] * (0.0065 * w)
    obj.data.vertices.foreach_set("co", pts_p.ravel())
    obj.data.update()

    # 3c. Final micro-polish smooth so normal-inflate blends silkily
    sm2 = obj.modifiers.new("MicroPolish", type='SMOOTH')
    sm2.factor = 0.35
    sm2.iterations = 2
    bpy.ops.object.modifier_apply(modifier="MicroPolish")

    # 3d. Dedicated Full-Palm + Thumb-Index Web (虎口) + Life-Line Ironing
    # (30 gentle passes fading smoothly to 0 at boundaries)
    # Completely removes realistic palm creases, thumb-web folds & life-line grooves!
    pts_k = get_verts_np(obj.data)
    n_v = len(pts_k)
    def sstep(e0, e1, val):
        t = np.clip((val - e0) / (e1 - e0), 0.0, 1.0)
        return t * t * (3.0 - 2.0 * t)
    wz = sstep(-0.46, -0.32, pts_k[:, 2]) * (1.0 - sstep(0.06, 0.16, pts_k[:, 2]))
    wx = sstep(-0.40, -0.28, pts_k[:, 0]) * (1.0 - sstep(0.36, 0.48, pts_k[:, 0]))
    wy = 1.0 - sstep(-0.01, 0.08, pts_k[:, 1])
    w_iron = (wz * wx * wy).astype(np.float32)
    edges_np = np.empty(len(obj.data.edges) * 2, dtype=np.int32)
    obj.data.edges.foreach_get("vertices", edges_np)
    edges_np = edges_np.reshape(-1, 2)
    ea, eb = edges_np[:, 0], edges_np[:, 1]
    deg = np.bincount(ea, minlength=n_v) + np.bincount(eb, minlength=n_v)
    deg = np.maximum(deg, 1).astype(np.float32)[:, None]
    for _ in range(30):
        acc = np.zeros_like(pts_k)
        np.add.at(acc, ea, pts_k[eb])
        np.add.at(acc, eb, pts_k[ea])
        avg = acc / deg
        pts_k = pts_k + (avg - pts_k) * (0.60 * w_iron[:, None])
    obj.data.vertices.foreach_set("co", pts_k.ravel())
    obj.data.update()
    print(f"[import_hand] Ironed full palm & thumb-web zone ({int((w_iron > 0.05).sum())} verts)")

    # Recalculate normals outside before QuadriFlow
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')

    # 4. Higher-density uniform QuadriFlow remesh (~4,400 quads) for baby-smooth upper-palm curvature
    try:
        bpy.ops.object.quadriflow_remesh(
            use_mesh_symmetry=False,
            use_preserve_sharp=False,
            use_preserve_boundary=False,
            preserve_attributes=False,
            smooth_normals=True,
            mode='FACES',
            target_faces=4400,
            seed=42,
        )
    except RuntimeError as exc:
        print("[import_hand] QuadriFlow attempt 1 failed, retrying after 0.0075 voxel pass:", exc)
        rem2 = obj.modifiers.new("RetryRemesh", type='REMESH')
        rem2.mode = 'VOXEL'
        rem2.voxel_size = 0.0075
        rem2.use_smooth_shade = True
        bpy.ops.object.modifier_apply(modifier="RetryRemesh")
        try:
            bpy.ops.object.quadriflow_remesh(
                use_mesh_symmetry=False,
                use_preserve_sharp=False,
                use_preserve_boundary=False,
                preserve_attributes=False,
                smooth_normals=True,
                mode='FACES',
                target_faces=4400,
                seed=7,
            )
        except RuntimeError as exc2:
            print("[import_hand] QuadriFlow attempt 2 failed, falling back to Decimate (~7500 tris):", exc2)
            cur_tris = max(1, len(obj.data.polygons) * 2)
            dec = obj.modifiers.new("SafeDecimate", type='DECIMATE')
            dec.ratio = min(1.0, 7500.0 / float(cur_tris))
            bpy.ops.object.modifier_apply(modifier="SafeDecimate")

    # Gentle post-QuadriFlow polish so every quad across the upper palm is silky smooth
    sm_post = obj.modifiers.new("PostQFPolish", type='SMOOTH')
    sm_post.factor = 0.28
    sm_post.iterations = 2
    bpy.ops.object.modifier_apply(modifier="PostQFPolish")

    # Light post-QuadriFlow local palm & 虎口 polish for glassy baby-smooth quad normals
    pts_q = get_verts_np(obj.data)
    nq = len(pts_q)
    wqz = sstep(-0.36, -0.24, pts_q[:, 2]) * (1.0 - sstep(0.04, 0.12, pts_q[:, 2]))
    wqx = sstep(-0.32, -0.22, pts_q[:, 0]) * (1.0 - sstep(0.28, 0.38, pts_q[:, 0]))
    wqy = 1.0 - sstep(-0.02, 0.04, pts_q[:, 1])
    wq = (wqz * wqx * wqy).astype(np.float32)
    edges_q = np.empty(len(obj.data.edges) * 2, dtype=np.int32)
    obj.data.edges.foreach_get("vertices", edges_q)
    edges_q = edges_q.reshape(-1, 2)
    qa, qb = edges_q[:, 0], edges_q[:, 1]
    deg_q = np.bincount(qa, minlength=nq) + np.bincount(qb, minlength=nq)
    deg_q = np.maximum(deg_q, 1).astype(np.float32)[:, None]
    for _ in range(3):
        acc_q = np.zeros_like(pts_q)
        np.add.at(acc_q, qa, pts_q[qb])
        np.add.at(acc_q, qb, pts_q[qa])
        avg_q = acc_q / deg_q
        pts_q = pts_q + (avg_q - pts_q) * (0.40 * wq[:, None])
    obj.data.vertices.foreach_set("co", pts_q.ravel())
    obj.data.update()
    print(f"[import_hand] Post-QF local palm polish ({int((wq > 0.05).sum())} verts)")

    for p in obj.data.polygons:
        p.use_smooth = True
    obj.data.update()
    obj.data.calc_loop_triangles()

    # Center palm horizontally using lower palm vertices (z in [-0.36, -0.05])
    pts = get_verts_np(obj.data)
    palm_band = pts[(pts[:, 2] >= -0.36) & (pts[:, 2] <= -0.05) & (pts[:, 0] < 0.28)]
    if len(palm_band) > 10:
        shift_x = float(palm_band[:, 0].mean())
        pts[:, 0] -= shift_x
        obj.data.vertices.foreach_set("co", pts.ravel())
        obj.data.update()

    # Verify graph-connected finger separation at z=0.25 and z=0.35!
    pts = get_verts_np(obj.data)
    c25 = cluster_2d_components_by_edge(obj.data, 0.23, 0.27)
    c35 = cluster_2d_components_by_edge(obj.data, 0.33, 0.37)
    print(f"[import_hand] Post-QuadriFlow: {len(pts)} verts, {len(obj.data.loop_triangles)} tris")
    print(f"[import_hand] Graph finger comps z=0.25: {len(c25)}, z=0.35: {len(c35)}")
    assert len(c25) == 4 and len(c35) == 4, (
        f"Expected 4 separated finger components at z=0.25/0.35, got {len(c25)} and {len(c35)}"
    )
    return obj


def cluster_1d_x(slice_pts: np.ndarray, gap_thresh: float = 0.018):
    """Split slice vertices into distinct finger clusters sorted left-to-right (pinky -> index)."""
    if len(slice_pts) == 0:
        return []
    order = np.argsort(slice_pts[:, 0])
    sp = slice_pts[order]
    diffs = np.diff(sp[:, 0])
    splits = np.nonzero(diffs > gap_thresh)[0] + 1
    groups = np.split(sp, splits)
    return [g for g in groups if len(g) >= 3]


def cluster_2d_components_by_edge(mesh_data, z_min: float, z_max: float):
    """Find true graph-connected vertex components inside a horizontal Z slice."""
    verts = get_verts_np(mesh_data)
    in_band = (verts[:, 2] >= z_min) & (verts[:, 2] <= z_max)
    ids = set(np.nonzero(in_band)[0].tolist())
    if not ids:
        return []
    adj = {i: [] for i in ids}
    for e in mesh_data.edges:
        a, b = e.vertices[0], e.vertices[1]
        if a in adj and b in adj:
            adj[a].append(b)
            adj[b].append(a)
    seen = set()
    comps = []
    for start in ids:
        if start in seen:
            continue
        stack = [start]
        comp = []
        seen.add(start)
        while stack:
            u = stack.pop()
            comp.append(u)
            for v in adj[u]:
                if v not in seen:
                    seen.add(v)
                    stack.append(v)
        if len(comp) >= 6:
            comps.append(verts[comp])
    comps.sort(key=lambda c: float(c[:, 0].mean()))
    return comps


def detect_skeleton_endpoints(mesh_obj):
    """Automatically fit all 20 BONE_NAMES endpoints directly inside the sculpted Ideogram mesh."""
    md = mesh_obj.data
    pts = get_verts_np(md)
    z_min = float(pts[:, 2].min())
    z_max = float(pts[:, 2].max())

    # 1. Detect exact horizontal slice where all 4 fingers are cleanly separated graph components
    knuckle_z = 0.08
    for z in np.linspace(-0.08, 0.25, 60):
        comps = cluster_2d_components_by_edge(md, z - 0.022, z + 0.022)
        if len(comps) == 4:
            knuckle_z = float(z)
            break
    print(f"[rig_fit] First 4-finger separation detected at z={knuckle_z:.3f} (z_min={z_min:.3f}, z_max={z_max:.3f})")

    # Gather exact per-finger 3D centerline samples from z >= knuckle_z + 0.05 upward (strictly above thumb!)
    slice_centers = {fn: [] for fn in ("pinky", "ring", "middle", "index")}
    names_ltr = ("pinky", "ring", "middle", "index")
    for z in np.linspace(max(knuckle_z + 0.05, 0.16), z_max - 0.02, 24):
        comps = cluster_2d_components_by_edge(md, z - 0.020, z + 0.020)
        # Keep only the 4 fingers (exclude any thumb apex tip on far +X)
        comps = [c for c in comps if float(c[:, 0].mean()) < 0.30]
        if len(comps) == 4:
            for fn, comp in zip(names_ltr, comps):
                slice_centers[fn].append(comp.mean(axis=0))

    # Find each finger's exact apex tip using its lateral X band
    ref_x = {fn: float(np.mean([p[0] for p in slice_centers[fn]])) for fn in names_ltr}
    # Compute midpoints between adjacent finger X bands
    ordered_x = [ref_x[fn] for fn in names_ltr]
    bounds = {
        "pinky":  (-99.0, 0.5 * (ordered_x[0] + ordered_x[1])),
        "ring":   (0.5 * (ordered_x[0] + ordered_x[1]), 0.5 * (ordered_x[1] + ordered_x[2])),
        "middle": (0.5 * (ordered_x[1] + ordered_x[2]), 0.5 * (ordered_x[2] + ordered_x[3])),
        "index":  (0.5 * (ordered_x[2] + ordered_x[3]), 0.5 * (ordered_x[3] + 0.145)),
    }

    finger_pts = {}
    finger_tips = []
    for fn in names_ltr:
        lo, hi = bounds[fn]
        band = pts[(pts[:, 0] >= lo) & (pts[:, 0] < hi) & (pts[:, 2] >= knuckle_z)]
        tip_z = float(band[:, 2].max())
        tip_cap = band[band[:, 2] >= tip_z - 0.035]
        tip = Vector(tip_cap.mean(axis=0).tolist())
        tip.z = tip_z - 0.018  # sit comfortably inside spherical tip dome

        # Compute base centerline using robust median-safe slope clamped to real anatomy
        sc = np.array(slice_centers[fn])
        zs_f = sc[:, 2]
        xs_f = sc[:, 0]
        ys_f = sc[:, 1]
        kx, bx = np.polyfit(zs_f, xs_f, 1)
        ky, by = np.polyfit(zs_f, ys_f, 1)
        kx = float(max(-0.07, min(0.07, kx)))
        bx = float(xs_f.mean() - kx * zs_f.mean())
        ky = float(max(-0.08, min(0.08, ky)))
        by = float(ys_f.mean() - ky * zs_f.mean())

        # True anatomical MCP sits slightly BELOW the interdigital skin web (knuckle_z - 0.085)
        mcp_z = knuckle_z - 0.080
        # Slight upward arch matching real hand anatomy (middle highest, pinky lowest)
        if fn == "middle":
            mcp_z += 0.015
        elif fn == "pinky":
            mcp_z -= 0.025

        def eval_axis(zv):
            return Vector((float(kx * zv + bx), float(ky * zv + by), float(zv)))

        p_mcp = eval_axis(mcp_z)
        # Anatomical phalanx ratios: proximal 44%, middle 31%, distal 25%
        span = tip_z - 0.018 - mcp_z
        p_pip = eval_axis(mcp_z + span * 0.44)
        p_dip = eval_axis(mcp_z + span * 0.75)
        p_tip = eval_axis(tip_z - 0.016)
        finger_pts[fn] = [p_mcp, p_pip, p_dip, p_tip]
        finger_tips.append(p_tip)
        print(f"[rig_fit] {fn:6s}: mcp={tuple(round(c,3) for c in p_mcp)} -> tip={tuple(round(c,3) for c in p_tip)}")

    # 2. Detect Thumb centerline (radial +X protrusion)
    index_max_x = float(np.max([p[0] for p in slice_centers["index"]])) + 0.075
    thumb_pts = pts[(pts[:, 0] >= index_max_x) & (pts[:, 2] >= -0.35) & (pts[:, 2] <= 0.25)]
    # Thumb tip = furthest (+X) cluster centroid
    tx_max = float(thumb_pts[:, 0].max())
    t_tip_cluster = thumb_pts[thumb_pts[:, 0] >= tx_max - 0.045]
    t_tip = Vector(t_tip_cluster.mean(axis=0).tolist())
    # Move slightly inward toward center of distal phalanx so bone tip is dead-center
    t_tip.x -= 0.014

    # Check if thumb is separated in X slices for intermediate centerline
    t_ip_slice = thumb_pts[(thumb_pts[:, 0] >= tx_max - 0.145) & (thumb_pts[:, 0] <= tx_max - 0.095)]
    t_ip = Vector(t_ip_slice.mean(axis=0).tolist()) if len(t_ip_slice) >= 5 else t_tip * 0.75 + Vector((0.18, -0.05, -0.25)) * 0.25

    t_mcp_slice = thumb_pts[(thumb_pts[:, 0] >= tx_max - 0.255) & (thumb_pts[:, 0] <= tx_max - 0.185)]
    t_mcp = Vector(t_mcp_slice.mean(axis=0).tolist()) if len(t_mcp_slice) >= 5 else Vector((0.26, -0.05, -0.22))

    # Place thumb CMC naturally at the anatomical thenar pivot (higher & closer to radial edge)
    t_cmc = Vector((t_mcp.x - 0.095, t_mcp.y + 0.005, t_mcp.z - 0.145))
    # Smoothly enforce progressive thumb alignment (keep tip inside mesh)
    t_ip = Vector((t_mcp.x + (t_tip.x - t_mcp.x) * 0.56, t_mcp.y + (t_tip.y - t_mcp.y) * 0.56, t_mcp.z + (t_tip.z - t_mcp.z) * 0.56))
    finger_tips.append(t_tip)
    print(f"[rig_fit] thumb : cmc={tuple(round(c,3) for c in t_cmc)} -> mcp={tuple(round(c,3) for c in t_mcp)} -> ip={tuple(round(c,3) for c in t_ip)} -> tip={tuple(round(c,3) for c in t_tip)}")

    # 3. Spine / wrist / palm bones fitted to exact mesh height
    wrist_pts = pts[(pts[:, 2] >= z_min + 0.05) & (pts[:, 2] <= z_min + 0.18)]
    wx = float(wrist_pts[:, 0].mean()) if len(wrist_pts) else 0.0
    wy = float(wrist_pts[:, 1].mean()) if len(wrist_pts) else 0.0

    palm_pts = pts[(pts[:, 2] >= z_min + 0.24) & (pts[:, 2] <= knuckle_z - 0.05) & (pts[:, 0] < index_max_x)]
    px = float(palm_pts[:, 0].mean()) if len(palm_pts) else 0.0
    py = float(palm_pts[:, 1].mean()) if len(palm_pts) else 0.0

    palm_normal = Vector((0.0, -1.0, 0.0))
    # Align thumb roll so local +X rotation curls thumb cleanly inward toward the palm!
    thumb_roll = Vector((-0.66, -0.75, 0.0)).normalized()

    endpoints = {
        "root":        (Vector((wx, wy, z_min)),         Vector((wx, wy, z_min + 0.16)), palm_normal),
        "wrist_base":  (Vector((wx, wy, z_min - 0.02)),  Vector((wx, wy, z_min + 0.13)), palm_normal),
        "wrist":       (Vector((wx, wy, z_min + 0.16)),  Vector((px, py, z_min + 0.28)), palm_normal),
        "palm":        (Vector((px, py, z_min + 0.28)),  Vector((px, py, knuckle_z - 0.07)), palm_normal),
        "palm_center": (Vector((px, py - 0.04, z_min + 0.36)), Vector((px, py - 0.04, knuckle_z - 0.10)), palm_normal),
        "thumb_cmc":   (t_cmc, t_mcp, thumb_roll),
        "thumb_mcp":   (t_mcp, t_ip, thumb_roll),
        "thumb_ip":    (t_ip, t_tip, thumb_roll),
    }
    for fn in ("index", "middle", "ring", "pinky"):
        p0, p1, p2, p3 = finger_pts[fn]
        endpoints[f"{fn}_mcp"] = (p0, p1, palm_normal)
        endpoints[f"{fn}_pip"] = (p1, p2, palm_normal)
        endpoints[f"{fn}_dip"] = (p2, p3, palm_normal)

    return endpoints, knuckle_z, z_min, finger_tips, bounds, index_max_x


def build_armature(endpoints):
    arm_data = bpy.data.armatures.new("PalmaArmatureData")
    arm_obj = bpy.data.objects.new("PalmaArmature", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    arm_obj.select_set(True)

    bpy.ops.object.mode_set(mode='EDIT')
    ebones = {}
    for bname in BONE_NAMES:
        head, tail, roll_target = endpoints[bname]
        eb = arm_data.edit_bones.new(bname)
        eb.head = head
        eb.tail = tail
        eb.align_roll(roll_target)
        eb.use_deform = bname not in ("root", "palm_center")
        ebones[bname] = eb

    for bname in BONE_NAMES:
        pname = BONE_PARENTS[bname]
        if pname is not None:
            ebones[bname].parent = ebones[pname]
            if (ebones[bname].head - ebones[pname].tail).length < 1e-4:
                ebones[bname].use_connect = True

    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    return arm_obj


def bind_and_isolate_weights(mesh_obj, arm_obj, knuckle_z: float, bounds: dict, index_max_x: float):
    """Bind via Bone Heat, then strictly zero cross-finger weight bleeding above knuckle_z
    so curling one finger in close-fingered hands NEVER drags adjacent fingers!"""
    bpy.ops.object.select_all(action='DESELECT')
    mesh_obj.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')

    # 1. Smooth weights FIRST (before isolation!) so joints bend silkily WITHOUT re-bleeding
    # cross-finger weights (which previously stretched index when middle curled in `done` snap!)
    bpy.ops.object.select_all(action='DESELECT')
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=0.55, repeat=12, expand=0.08)
    bpy.ops.object.mode_set(mode='OBJECT')

    # 2. Strictly isolate cross-finger weights AFTER smoothing using bone segment distances
    # (prevents thumb_cmc/mcp/ip from pulling the base of the index finger during `done` snap cocking!)
    vg_names = {vg.index: vg.name for vg in mesh_obj.vertex_groups}
    finger_prefixes = ("pinky", "ring", "middle", "index", "thumb")

    def dist_to_segment(p: Vector, a: Vector, b: Vector) -> float:
        ab = b - a
        ab_len2 = ab.length_squared
        if ab_len2 < 1e-10:
            return (p - a).length
        t = max(0.0, min(1.0, (p - a).dot(ab) / ab_len2))
        return (p - (a + ab * t)).length

    thumb_segs = [
        (arm_obj.data.bones[bn].head_local.copy(), arm_obj.data.bones[bn].tail_local.copy())
        for bn in ("thumb_cmc", "thumb_mcp", "thumb_ip")
    ]
    index_segs = [
        (arm_obj.data.bones[bn].head_local.copy(), arm_obj.data.bones[bn].tail_local.copy())
        for bn in ("index_mcp", "index_pip", "index_dip")
    ]
    # Generous upper X bound covering the full plump width of the index finger (not cut short into thumb!)
    index_upper_x = max(bounds["index"][1], index_max_x + 0.030)

    def owning_finger(co):
        x, z = co.x, co.z
        # Keep isolation strictly ABOVE the front palm skin web so zero horizontal crease forms!
        if z >= knuckle_z + 0.005 and x <= index_upper_x:
            for fn in ("pinky", "ring", "middle", "index"):
                lo, hi = bounds[fn]
                hi_eff = index_upper_x if fn == "index" else hi
                if lo <= x < hi_eff:
                    return fn
        return None

    def bone_prefix(bn):
        for fp in finger_prefixes:
            if bn.startswith(fp):
                return fp
        return None

    for v in mesh_obj.data.vertices:
        co = v.co
        d_thumb = min(dist_to_segment(co, a, b) for a, b in thumb_segs)
        d_index = min(dist_to_segment(co, a, b) for a, b in index_segs)

        # Wide cliff-free progressive index-vs-thumb web (虎口) isolation
        if d_index < d_thumb:
            iso_distal = max(0.0, min(1.0, co.z / 0.10))
            iso_cmc = max(0.0, min(1.0, (co.z - 0.04) / 0.16))
            if iso_distal > 0.0 or iso_cmc > 0.0:
                for g in v.groups:
                    bname = vg_names.get(g.group, "")
                    if bname in ("thumb_mcp", "thumb_ip"):
                        g.weight *= (1.0 - iso_distal)
                    elif bname == "thumb_cmc":
                        g.weight *= (1.0 - iso_cmc)
        elif d_thumb < d_index and co.x >= index_max_x + 0.02 and co.z <= 0.10:
            iso_it = max(0.0, min(1.0, (co.x - (index_max_x + 0.02)) / 0.05))
            if iso_it > 0.0:
                for g in v.groups:
                    bname = vg_names.get(g.group, "")
                    bp = bone_prefix(bname)
                    if bp in ("index", "middle", "ring", "pinky"):
                        g.weight *= (1.0 - iso_it)

        # Also isolate the 4 upright fingers from each other strictly above knuckle_z + 0.005
        owner = owning_finger(co)
        if owner is not None:
            iso = max(0.0, min(1.0, (co.z - (knuckle_z + 0.005)) / 0.070))
            if iso > 0.0:
                for g in v.groups:
                    bname = vg_names.get(g.group, "")
                    bp = bone_prefix(bname)
                    if bp is not None and bp != owner:
                        g.weight *= (1.0 - iso)

    # 3. Limit & normalize (NO post-isolation smoothing!)
    bpy.ops.object.select_all(action='DESELECT')
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    bpy.ops.object.mode_set(mode='OBJECT')

    zero_verts = sum(1 for v in mesh_obj.data.vertices if len(v.groups) == 0)
    print(f"[bind] Bound & finger-isolated weights (unweighted verts: {zero_verts})")
    assert zero_verts == 0, f"Found {zero_verts} unweighted vertices!"


def compute_raytraced_vertex_ao(mesh_obj, num_rays: int = 64, max_dist: float = 0.55):
    """Compute true 3D raytraced Ambient Occlusion per vertex via BVHTree Fibonacci hemisphere rays."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    bvh = BVHTree.FromObject(mesh_obj, depsgraph)
    md = mesh_obj.data
    n_verts = len(md.vertices)

    # Precompute Fibonacci unit hemisphere directions in local tangent space (+Z up)
    golden = math.pi * (3.0 - math.sqrt(5.0))
    hemi_dirs = []
    for i in range(num_rays):
        # Cosine-weighted hemisphere sampling for crisp natural AO!
        u = (i + 0.5) / num_rays
        z = math.sqrt(1.0 - u)
        r = math.sqrt(u)
        theta = golden * i
        hemi_dirs.append(Vector((math.cos(theta) * r, math.sin(theta) * r, z)))

    ao = np.ones(n_verts, dtype=np.float32)
    for vi, v in enumerate(md.vertices):
        n = v.normal.normalized()
        up = Vector((0.0, 0.0, 1.0)) if abs(n.z) < 0.9 else Vector((1.0, 0.0, 0.0))
        t = up.cross(n).normalized()
        b = n.cross(t).normalized()
        origin = v.co + n * 0.004
        hits = 0
        for d in hemi_dirs:
            wd = t * d.x + b * d.y + n * d.z
            hit_loc, _, _, hit_dist = bvh.ray_cast(origin, wd, max_dist)
            if hit_loc is not None:
                # Smooth distance falloff so near creases darken richly without harsh steps
                hits += 1.0 - (hit_dist / max_dist) * 0.5
        ao[vi] = max(0.0, min(1.0, 1.0 - hits / float(num_rays)))

    # 2 gentle neighbor smoothing passes over mesh edges for silky crease gradients
    adj = [[] for _ in range(n_verts)]
    for e in md.edges:
        a, b = e.vertices[0], e.vertices[1]
        adj[a].append(b)
        adj[b].append(a)
    for _ in range(2):
        nxt = ao.copy()
        for vi in range(n_verts):
            if adj[vi]:
                nxt[vi] = 0.5 * ao[vi] + 0.5 * float(ao[adj[vi]].mean())
        ao = nxt

    print(
        f"[bake_ao] Raytraced vertex AO ({num_rays} rays/vert): "
        f"min={ao.min():.3f}, p10={np.percentile(ao, 10):.3f}, median={np.median(ao):.3f}, max={ao.max():.3f}"
    )
    return ao


def render_rig_check(mesh_obj, arm_obj, out_png: str):
    """Render an X-ray bone placement verification shot."""
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.render.resolution_x = 640
    scene.render.resolution_y = 640
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'AgX'

    world = bpy.data.worlds.new("RigCheckWorld")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.12, 0.13, 0.16, 1.0)
    scene.world = world

    # Translucent shell material so we can clearly inspect bones inside every finger!
    mat = bpy.data.materials.new("GhostHand")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.95, 0.72, 0.68, 1.0)
    bsdf.inputs["Alpha"].default_value = 0.35
    mesh_obj.data.materials.clear()
    mesh_obj.data.materials.append(mat)

    # Create tiny visible spheres/segments along every bone so EEVEE renders them crisply
    dbg_objs = []
    bmat = bpy.data.materials.new("BoneMat")
    bmat.use_nodes = True
    bbsdf = bmat.node_tree.nodes.get("Principled BSDF")
    bbsdf.inputs["Base Color"].default_value = (0.15, 0.95, 0.75, 1.0)
    bbsdf.inputs["Emission Color"].default_value = (0.15, 0.95, 0.75, 1.0)
    bbsdf.inputs["Emission Strength"].default_value = 2.0

    for b in arm_obj.data.bones:
        p0, p1 = b.head_local, b.tail_local
        mid = (p0 + p1) * 0.5
        length = (p1 - p0).length
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.012, depth=max(length, 0.01), location=mid)
        cyl = bpy.context.active_object
        cyl.rotation_euler = (p1 - p0).normalized().to_track_quat('Z', 'Y').to_euler()
        cyl.data.materials.append(bmat)
        dbg_objs.append(cyl)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.020, location=p0)
        sph = bpy.context.active_object
        sph.data.materials.append(bmat)
        dbg_objs.append(sph)

    ld = bpy.data.lights.new("Key", 'AREA')
    ld.size = 3.0
    ld.energy = 240.0
    lo = bpy.data.objects.new("Key", ld)
    scene.collection.objects.link(lo)
    lo.location = Vector((-1.8, -2.8, 2.0))
    lo.rotation_euler = (-lo.location).to_track_quat('-Z', 'Y').to_euler()

    cam_d = bpy.data.cameras.new("RigCam")
    cam_d.lens = 60.0
    cam = bpy.data.objects.new("RigCam", cam_d)
    scene.collection.objects.link(cam)
    cam.location = Vector((0.05, -2.9, 0.02))
    cam.rotation_euler = Vector((-0.02, 1.0, -0.01)).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam

    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)

    # Clean up debug geometry before saving .blend / exporting .glb
    for o in dbg_objs:
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.objects.remove(cam, do_unlink=True)
    bpy.data.objects.remove(lo, do_unlink=True)
    mesh_obj.data.materials.clear()
    print(f"[rig_check] Saved X-ray rig verification image: {out_png}")


def main():
    clear_scene()
    mesh_obj = import_and_normalize()
    endpoints, knuckle_z, z_min, finger_tips, bounds, index_max_x = detect_skeleton_endpoints(mesh_obj)
    arm_obj = build_armature(endpoints)
    bind_and_isolate_weights(mesh_obj, arm_obj, knuckle_z, bounds, index_max_x)

    # Compute real 3D raytraced vertex AO in rest pose
    vertex_ao = compute_raytraced_vertex_ao(mesh_obj, num_rays=64, max_dist=0.55)

    # Render bone placement X-ray check
    render_rig_check(mesh_obj, arm_obj, os.path.join(QA_DIR, "ideogram_rig_check.png"))

    # Build all 9 animation clips and keep fake users so they persist in hand_rigged.blend!
    clips_spec = animations.build_all_clips(arm_obj)
    for c in clips_spec:
        c["action"].use_fake_user = True
    print(f"[import_hand] Built {len(clips_spec)} AI state animation clips (use_fake_user=True)")

    blend_path = os.path.join(OUT_DIR, "hand_rigged.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"[import_hand] Saved {blend_path}")

    glb_path = os.path.join(OUT_DIR, "hand_master.glb")
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format='GLB',
        export_animations=True,
        export_skins=True,
        export_normals=True,
    )
    print(f"[import_hand] Exported {glb_path} ({os.path.getsize(glb_path):,} bytes)")

    hbin_path = os.path.join(RIVE_ASSETS_DIR, "hand.hbin")
    export_hbin(
        mesh_obj,
        arm_obj,
        clips_spec,
        hbin_path,
        sample_rate_hz=30,
        vertex_ao=vertex_ao,
        wrist_z_min=z_min + 0.01,
        wrist_fade_span=0.19,
        tip_positions=finger_tips,
    )


if __name__ == "__main__":
    main()
