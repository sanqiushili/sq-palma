"""Prepare the weathered brushed chrome-pewter Matcap (384x384 RGBA PNG).

Crops tightly around the uploaded sphere, resizes with Lanczos filtering, and
applies radial edge bleeding (inner_r=0.945) so grazing normals never sample
the dark outer background ring.

Usage:
  python3 blender/prepare_metal_matcap.py
"""
import os
import numpy as np
from PIL import Image

SRC_JPG = (
    "/Users/liguiyu/.gemini/antigravity/brain/"
    "5edd7b94-710c-430e-8cfd-7f0fa28e0d1f/.user_uploaded/"
    "media_1798304422355_5910f260.jpg"
)

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
OUT_PATHS = [
    os.path.join(ROOT, "rive-project", "assets", "matcap_metal.png"),
    os.path.join(ROOT, "apps", "playground", "public", "matcap_metal.png"),
    os.path.join(ROOT, "packages", "react", "assets", "matcap_metal.png"),
]


def radial_edge_bleed(rgb: np.ndarray, inner_r: float = 0.945) -> np.ndarray:
    """Bleed sphere rim pixels radially outward so bilinear sampling never pulls dark background."""
    h, w, _ = rgb.shape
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
    sampled = (c00 * (1.0 - fx) + c10 * fx) * (1.0 - fy) + (c01 * (1.0 - fx) + c11 * fx) * fy

    return np.where(outside[..., None], sampled, rgb)


def main():
    img = Image.open(SRC_JPG).convert("RGB")
    # Tightly crop centered sphere (bbox 57..743, radius ~342.5)
    cropped = img.crop((57, 57, 743, 743))
    resized = cropped.resize((384, 384), Image.Resampling.LANCZOS)

    rgb = np.asarray(resized, dtype=np.float32)
    bled = np.clip(np.round(radial_edge_bleed(rgb, inner_r=0.945)), 0, 255).astype(np.uint8)
    alpha = np.full((384, 384, 1), 255, dtype=np.uint8)
    rgba = np.concatenate([bled, alpha], axis=-1)
    out_img = Image.fromarray(rgba, mode="RGBA")

    for path in OUT_PATHS:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        out_img.save(path, format="PNG", optimize=True)
        print(f"[prepare_metal_matcap] Wrote {path} ({os.path.getsize(path):,} bytes)")


if __name__ == "__main__":
    main()
