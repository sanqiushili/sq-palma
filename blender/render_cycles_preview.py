"""SQ-Palma — Blender Cycles offline look-dev preview (soft toy-skin SSS, pink studio).

Usage:
  Blender --background --python blender/render_cycles_preview.py
Outputs PNGs to rive-project/build/cycles/.
"""
import math
import os
import sys
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)
import animations  # noqa: E402

ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
BLEND = os.path.join(ROOT, "blender", "out", "hand_rigged.blend")
OUT_DIR = os.path.join(ROOT, "rive-project", "build", "cycles")
os.makedirs(OUT_DIR, exist_ok=True)

# (action name, seconds into clip, camera yaw deg, output label)
SHOTS = [
    ("state_0_idle", 0.70, -10.0, "idle"),
    ("state_4_tool", 0.42, -16.0, "tool"),
    ("state_6_approval", 0.55, -6.0, "approval"),
    ("state_7_done", 0.62, -18.0, "done"),
]

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
hand = bpy.data.objects["PalmaHand"]
arm = bpy.data.objects["PalmaArmature"]

# Rebuild all 9 animation actions fresh so none are missing from saved .blend
animations.build_all_clips(arm)

# ---------------------------------------------------------------- render setup
scene.render.engine = 'CYCLES'
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = 'GPU'
except Exception as exc:  # noqa: BLE001
    print("[cycles] GPU unavailable, using CPU:", exc)
    scene.cycles.device = 'CPU'
scene.cycles.samples = 96
scene.cycles.use_denoising = True
scene.render.resolution_x = 768
scene.render.resolution_y = 768
scene.render.film_transparent = False
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.render.image_settings.file_format = 'PNG'

# ---------------------------------------------------------------- mesh polish
for poly in hand.data.polygons:
    poly.use_smooth = True
sub = hand.modifiers.new("RenderSubsurf", 'SUBSURF')
sub.levels = 1
sub.render_levels = 2

# ---------------------------------------------------------------- toy-skin material
mat = bpy.data.materials.new("PalmaToySkin")
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes.get("Principled BSDF")
bsdf.inputs["Base Color"].default_value = (0.92, 0.52, 0.45, 1.0)
bsdf.inputs["Roughness"].default_value = 0.52
bsdf.inputs["Subsurface Weight"].default_value = 0.55
bsdf.inputs["Subsurface Radius"].default_value = (1.0, 0.42, 0.28)
bsdf.inputs["Subsurface Scale"].default_value = 0.09
bsdf.inputs["Sheen Weight"].default_value = 0.25
bsdf.inputs["Sheen Roughness"].default_value = 0.6
bsdf.inputs["Coat Weight"].default_value = 0.08
bsdf.inputs["Coat Roughness"].default_value = 0.35
hand.data.materials.clear()
hand.data.materials.append(mat)

# ---------------------------------------------------------------- pink studio world
world = bpy.data.worlds.new("PinkStudio")
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.86, 0.30, 0.36, 1.0)
bg.inputs["Strength"].default_value = 0.85
scene.world = world


def add_area(name, loc, size, energy, color=(1.0, 1.0, 1.0)):
    data = bpy.data.lights.new(name, 'AREA')
    data.size = size
    data.energy = energy
    data.color = color
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = loc
    direction = -obj.location.normalized()
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    return obj


from mathutils import Vector  # noqa: E402

add_area("Key", Vector((-2.6, -3.2, 2.4)), 3.2, 520.0, (1.0, 0.96, 0.92))
add_area("Fill", Vector((3.0, -2.4, 0.4)), 4.0, 180.0, (1.0, 0.85, 0.85))
add_area("Rim", Vector((0.6, 3.2, 2.2)), 2.5, 320.0, (1.0, 0.92, 0.95))

# ---------------------------------------------------------------- camera
cam_data = bpy.data.cameras.new("Cam")
cam_data.lens = 85.0
cam = bpy.data.objects.new("Cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
target = Vector((0.04, 0.0, 0.02))
dist = 4.6

for action_name, t_sec, yaw_deg, label in SHOTS:
    act = bpy.data.actions.get(action_name)
    if act is None:
        print("[cycles] missing action", action_name)
        continue
    arm.animation_data.action = act
    frame = int(round(t_sec * 30))
    scene.frame_set(frame)

    yaw = math.radians(yaw_deg)
    cam.location = target + Vector((math.sin(yaw) * dist, -math.cos(yaw) * dist, 0.25))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()

    scene.render.filepath = os.path.join(OUT_DIR, f"cycles_{label}.png")
    bpy.ops.render.render(write_still=True)
    print("[cycles] wrote", scene.render.filepath)
