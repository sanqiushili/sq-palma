"""Bake a silky Blender Cycles SSS soft peach-clay Matcap (256x256 RGBA PNG).

Matches the exact lighting mood and subsurface scattering glow of render_cycles_preview.py,
then radially bleeds/clamps pixels beyond r=0.94 so grazing normals NEVER sample dark edges.

Usage:
  Blender --background --python blender/bake_matcap.py
"""
import math
import os
import bpy
import numpy as np
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
OUT_PNG = os.path.join(ROOT, "rive-project", "assets", "matcap_clay.png")
os.makedirs(os.path.dirname(OUT_PNG), exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def add_area(scene, name, loc, size, energy, color=(1.0, 1.0, 1.0)):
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


def radial_edge_bleed(png_path: str, inner_r: float = 0.935):
    """Clamp/bleed sphere rim pixels outward radially so bilinear sampling never pulls dark background."""
    img = bpy.data.images.load(png_path)
    w, h = img.size[0], img.size[1]
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    rgb = px[:, :, :3].copy()

    cx = (w - 1) * 0.5
    cy = (h - 1) * 0.5
    max_r = min(w, h) * 0.5
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    dx = (xx - cx) / max_r
    dy = (yy - cy) / max_r
    rr = np.sqrt(dx * dx + dy * dy)

    outside = rr > inner_r
    scale = np.where(outside, inner_r / np.maximum(rr, 1e-6), 1.0)
    sx = np.clip(cx + dx * scale * max_r, 0.0, w - 1.001)
    sy = np.clip(cy + dy * scale * max_r, 0.0, h - 1.001)

    x0 = np.floor(sx).astype(np.int32)
    y0 = np.floor(sy).astype(np.int32)
    fx = (sx - x0)[..., None]
    fy = (sy - y0)[..., None]

    c00 = rgb[y0, x0]
    c10 = rgb[y0, np.minimum(x0 + 1, w - 1)]
    c01 = rgb[np.minimum(y0 + 1, h - 1), x0]
    c11 = rgb[np.minimum(y0 + 1, h - 1), np.minimum(x0 + 1, w - 1)]
    sampled = (c00 * (1 - fx) + c10 * fx) * (1 - fy) + (c01 * (1 - fx) + c11 * fx) * fy

    out_rgb = np.where(outside[..., None], sampled, rgb)
    out = np.concatenate([out_rgb, np.ones((h, w, 1), dtype=np.float32)], axis=-1).astype(np.float32)
    img.pixels.foreach_set(np.ascontiguousarray(out).ravel())
    img.save()
    bpy.data.images.remove(img)
    print(f"[bake_matcap] Applied radial edge bleed (inner_r={inner_r}) to {png_path}")


def main():
    clear_scene()
    scene = bpy.context.scene

    # Cycles GPU render setup (identical look-dev to render_cycles_preview.py)
    scene.render.engine = 'CYCLES'
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        scene.cycles.device = 'GPU'
    except Exception as exc:  # noqa: BLE001
        print("[bake_matcap] GPU unavailable, using CPU:", exc)
        scene.cycles.device = 'CPU'

    scene.cycles.samples = 128
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 256
    scene.render.resolution_y = 256
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'

    # High-res smooth unit sphere at origin
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=64, radius=1.0, location=(0.0, 0.0, 0.0))
    sphere = bpy.context.active_object
    sphere.name = "MatcapSphere"
    for p in sphere.data.polygons:
        p.use_smooth = True

    # Richer, warmer sculpted designer clay (clear 3D curvature without chalky blowout)
    mat = bpy.data.materials.new("PalmaToySkinMatcap")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.94, 0.85, 0.82, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.56
    bsdf.inputs["Subsurface Weight"].default_value = 0.52
    bsdf.inputs["Subsurface Radius"].default_value = (1.0, 0.48, 0.34)
    bsdf.inputs["Subsurface Scale"].default_value = 0.14
    bsdf.inputs["Sheen Weight"].default_value = 0.30
    bsdf.inputs["Sheen Roughness"].default_value = 0.58
    bsdf.inputs["Coat Weight"].default_value = 0.05
    bsdf.inputs["Coat Roughness"].default_value = 0.32
    sphere.data.materials.append(mat)

    # Deeper warm muted clay-rose ambient so every rounded finger reads unmistakably 3D
    world = bpy.data.worlds.new("PinkStudioMatcap")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.62, 0.42, 0.40, 1.0)
    bg.inputs["Strength"].default_value = 0.24
    scene.world = world

    # Sculptural 3-point soft studio lights
    add_area(scene, "Key", Vector((-3.2, -2.5, 2.5)), 2.8, 540.0, (1.0, 0.96, 0.92))
    add_area(scene, "Fill", Vector((3.4, -2.0, -0.3)), 4.0, 90.0, (1.0, 0.86, 0.82))
    add_area(scene, "Rim", Vector((0.9, 3.0, 2.2)), 2.4, 300.0, (1.0, 0.94, 0.92))

    # Orthographic camera looking straight down +Y from (0, -4, 0)
    cam_data = bpy.data.cameras.new("MatcapCam")
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = 2.02
    cam = bpy.data.objects.new("MatcapCam", cam_data)
    scene.collection.objects.link(cam)
    cam.location = Vector((0.0, -4.0, 0.0))
    cam.rotation_euler = Vector((0.0, 1.0, 0.0)).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam

    scene.render.filepath = OUT_PNG
    bpy.ops.render.render(write_still=True)
    radial_edge_bleed(OUT_PNG, inner_r=0.935)
    print(f"[bake_matcap] Saved {OUT_PNG} ({os.path.getsize(OUT_PNG):,} bytes)")


if __name__ == "__main__":
    main()
