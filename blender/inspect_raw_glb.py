"""Inspect raw Ideogram 3D GLB hand: bbox, topology, and 3-angle studio preview."""
import math
import os
import bpy
import numpy as np
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
GLB = os.path.join(ROOT, "blender", "external", "ideogram_hand_raw.glb")
OUT_DIR = os.path.join(ROOT, "rive-project", "build", "qa")
os.makedirs(OUT_DIR, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)

meshes = [o for o in bpy.data.objects if o.type == 'MESH']
print(f"[inspect] Imported {len(meshes)} mesh object(s): {[m.name for m in meshes]}")
bpy.ops.object.select_all(action='DESELECT')
for m in meshes:
    m.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
obj = bpy.context.active_object
obj.name = "RawHand"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# Print raw bounding box & counts
co = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
obj.data.vertices.foreach_get("co", co)
pts = co.reshape(-1, 3)
mn, mx = pts.min(axis=0), pts.max(axis=0)
size = mx - mn
center = (mn + mx) * 0.5
print(f"[inspect] verts={len(obj.data.vertices)}, polys={len(obj.data.polygons)}")
print(f"[inspect] bbox min={mn.round(4).tolist()}, max={mx.round(4).tolist()}, size={size.round(4).tolist()}")

# Center & normalize height to ~1.30 (for preview only)
s = 1.30 / max(float(size.max()), 1e-6)
obj.location = -Vector((float(center[0]), float(center[1]), float(center[2]))) * s
obj.scale = (s, s, s)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

for p in obj.data.polygons:
    p.use_smooth = True

# Simple pleasant peach clay material for inspection
mat = bpy.data.materials.new("PreviewPeach")
mat.use_nodes = True
bsdf = mat.node_tree.nodes.get("Principled BSDF")
bsdf.inputs["Base Color"].default_value = (0.94, 0.72, 0.68, 1.0)
bsdf.inputs["Roughness"].default_value = 0.50
obj.data.materials.clear()
obj.data.materials.append(mat)

scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE_NEXT'
scene.render.resolution_x = 480
scene.render.resolution_y = 480
scene.view_settings.view_transform = 'AgX'
scene.render.image_settings.file_format = 'PNG'

world = bpy.data.worlds.new("W")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.14, 0.14, 0.16, 1.0)
scene.world = world

for name, loc, e in (
    ("Key", Vector((-2.5, -3.0, 2.5)), 260.0),
    ("Fill", Vector((2.8, -2.0, 0.5)), 110.0),
    ("Back", Vector((0.5, 3.0, 1.5)), 220.0),
):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.size = 3.0
    ld.energy = e
    lo = bpy.data.objects.new(name, ld)
    scene.collection.objects.link(lo)
    lo.location = loc
    lo.rotation_euler = (-loc).to_track_quat('-Z', 'Y').to_euler()

cam_d = bpy.data.cameras.new("Cam")
cam_d.lens = 55.0
cam = bpy.data.objects.new("Cam", cam_d)
scene.collection.objects.link(cam)
scene.camera = cam

# 4 views: front (-Y looking +Y), right (+X looking -X), back (+Y looking -Y), left (-X looking +X)
views = [
    ("front_negY", Vector((0.0, -3.1, 0.0))),
    ("side_posX",  Vector((3.1, 0.0, 0.0))),
    ("back_posY",  Vector((0.0, 3.1, 0.0))),
    ("side_negX",  Vector((-3.1, 0.0, 0.0))),
]
paths = []
for vname, loc in views:
    cam.location = loc
    cam.rotation_euler = (-loc).to_track_quat('-Z', 'Y').to_euler()
    outp = os.path.join(OUT_DIR, f"_raw_{vname}.png")
    scene.render.filepath = outp
    bpy.ops.render.render(write_still=True)
    paths.append((vname, outp))

print("[inspect] Rendered 4 raw views:", [p[1] for p in paths])
