"""SQ-Palma HAND_RIG_V7 — Plump, Round, Non-Tapered Marshmallow Pill Hand.

Zero cone taper: every finger & thumb uses a uniform plump radius from base to
spherical hemisphere tip (r_tip == r_base), paired with a cute round cushion palm.
"""
import math
from mathutils import Vector

BONE_NAMES = [
    "root",         # 0
    "wrist",        # 1
    "palm",         # 2
    "thumb_cmc",    # 3
    "thumb_mcp",    # 4
    "thumb_ip",     # 5
    "index_mcp",    # 6
    "index_pip",    # 7
    "index_dip",    # 8
    "middle_mcp",   # 9
    "middle_pip",   # 10
    "middle_dip",   # 11
    "ring_mcp",     # 12
    "ring_pip",     # 13
    "ring_dip",     # 14
    "pinky_mcp",    # 15
    "pinky_pip",    # 16
    "pinky_dip",    # 17
    "palm_center",  # 18
    "wrist_base",   # 19
]

BONE_PARENTS = {
    "root": None,
    "wrist": "root",
    "palm": "wrist",
    "thumb_cmc": "palm",
    "thumb_mcp": "thumb_cmc",
    "thumb_ip": "thumb_mcp",
    "index_mcp": "palm",
    "index_pip": "index_mcp",
    "index_dip": "index_pip",
    "middle_mcp": "palm",
    "middle_pip": "middle_mcp",
    "middle_dip": "middle_pip",
    "ring_mcp": "palm",
    "ring_pip": "ring_mcp",
    "ring_dip": "ring_pip",
    "pinky_mcp": "palm",
    "pinky_pip": "pinky_mcp",
    "pinky_dip": "pinky_pip",
    "palm_center": "palm",
    "wrist_base": "root",
}

BONE_INDEX = {name: i for i, name in enumerate(BONE_NAMES)}

# Pure uniform-radius round pill capsules (r_tip == r_base -> ZERO cone shape!)
# Cute chubby vinyl-toy proportions: plump round sausage fingers & wide rounded mochi palm.
FINGER_DEFS = {
    "index": {
        "base": Vector((0.278, -0.010, 0.186)),
        "splay_deg": -8.5,
        "pitch_deg": 2.0,
        "lengths": (0.130, 0.098, 0.084),
        "radii": (0.091, 0.091, 0.091, 0.091),
        "finger_id": 2,
    },
    "middle": {
        "base": Vector((0.088, -0.016, 0.214)),
        "splay_deg": -0.5,
        "pitch_deg": 1.5,
        "lengths": (0.145, 0.110, 0.090),
        "radii": (0.094, 0.094, 0.094, 0.094),
        "finger_id": 3,
    },
    "ring": {
        "base": Vector((-0.098, -0.010, 0.188)),
        "splay_deg": 7.5,
        "pitch_deg": 2.0,
        "lengths": (0.128, 0.098, 0.082),
        "radii": (0.090, 0.090, 0.090, 0.090),
        "finger_id": 4,
    },
    "pinky": {
        "base": Vector((-0.272, 0.006, 0.122)),
        "splay_deg": 16.0,
        "pitch_deg": 3.0,
        "lengths": (0.102, 0.078, 0.068),
        "radii": (0.083, 0.083, 0.083, 0.083),
        "finger_id": 5,
    },
}

# Cute uniform-pill chubby thumb emerging smoothly from the round cushion palm
THUMB_DEF = {
    "cmc": Vector((0.195, -0.026, -0.138)),
    "mcp": Vector((0.346, -0.056, -0.024)),
    "ip":  Vector((0.442, -0.072,  0.064)),
    "tip": Vector((0.512, -0.082,  0.136)),
    "radii": (0.106, 0.102, 0.102, 0.102),
    "finger_id": 1,
}


def finger_joint_positions(name: str):
    """Return [mcp, pip, dip, tip] world Vector positions for a finger."""
    d = FINGER_DEFS[name]
    base = d["base"]
    splay = math.radians(d["splay_deg"])
    pitch = math.radians(d["pitch_deg"])
    dx = -math.sin(splay)
    dy = -math.sin(pitch)
    dz = math.cos(splay) * math.cos(pitch)
    direction = Vector((dx, dy, dz)).normalized()

    l0, l1, l2 = d["lengths"]
    p0 = base.copy()
    p1 = p0 + direction * l0
    dir1 = (direction + Vector((0.0, -0.025, 0.0))).normalized()
    p2 = p1 + dir1 * l1
    dir2 = (dir1 + Vector((0.0, -0.030, 0.0))).normalized()
    p3 = p2 + dir2 * l2
    return [p0, p1, p2, p3]


def compute_bone_endpoints():
    """Return dict[bone_name] -> (head: Vector, tail: Vector, roll_target: Vector)."""
    palm_normal = Vector((0.0, -1.0, 0.0))
    bones = {}

    bones["root"] = (Vector((0.0, 0.0, -0.82)), Vector((0.0, 0.0, -0.44)), palm_normal)
    bones["wrist_base"] = (Vector((0.0, 0.0, -0.92)), Vector((0.0, 0.0, -0.54)), palm_normal)
    bones["wrist"] = (Vector((0.0, 0.0, -0.44)), Vector((0.0, 0.0, -0.22)), palm_normal)
    bones["palm"] = (Vector((0.0, 0.0, -0.22)), Vector((0.0, -0.01, 0.15)), palm_normal)
    bones["palm_center"] = (Vector((0.00, -0.05, -0.02)), Vector((0.00, -0.05, 0.10)), palm_normal)

    thumb_roll = Vector((-0.66, -0.75, 0.0)).normalized()
    bones["thumb_cmc"] = (THUMB_DEF["cmc"], THUMB_DEF["mcp"], thumb_roll)
    bones["thumb_mcp"] = (THUMB_DEF["mcp"], THUMB_DEF["ip"], thumb_roll)
    bones["thumb_ip"] = (THUMB_DEF["ip"], THUMB_DEF["tip"], thumb_roll)

    for fname in ("index", "middle", "ring", "pinky"):
        pts = finger_joint_positions(fname)
        bones[f"{fname}_mcp"] = (pts[0], pts[1], palm_normal)
        bones[f"{fname}_pip"] = (pts[1], pts[2], palm_normal)
        bones[f"{fname}_dip"] = (pts[2], pts[3], palm_normal)

    return bones


def compute_semantic_mask(
    co_blender: Vector,
    bone_weights_by_name: dict,
    ao_override=None,
    wrist_z_min: float = -0.90,
    wrist_fade_span: float = 0.48,
    tip_positions=None,
):
    """Compute packed [wristFade, tipHeat, aoOrPalmHeat, fingerIdNorm] (0..255 each)."""
    z = co_blender.z

    wrist_fade = max(0.0, min(1.0, (z - wrist_z_min) / max(wrist_fade_span, 1e-4)))

    if tip_positions is not None and len(tip_positions) > 0:
        tips = tip_positions
    else:
        tips = [THUMB_DEF["tip"]]
        for fname in ("index", "middle", "ring", "pinky"):
            tips.append(finger_joint_positions(fname)[3])
    min_tip_d = min((co_blender - tp).length for tp in tips)
    tip_heat = math.exp(-((min_tip_d / 0.21) ** 2))

    if ao_override is not None:
        ch2 = max(0.0, min(1.0, float(ao_override)))
    else:
        palm_c = Vector((0.01, -0.14, -0.02))
        dp = co_blender - palm_c
        d_palm = math.sqrt((dp.x / 0.36) ** 2 + (dp.y / 0.26) ** 2 + (dp.z / 0.28) ** 2)
        ch2 = math.exp(-(d_palm ** 2) * 1.30)

    # Smooth continuous finger-ID gradient (weighted sum over bone weights -> ZERO polygon sawtooth!)
    total_w = 0.0
    weighted_fid = 0.0
    for bname, w in bone_weights_by_name.items():
        if w <= 0.0:
            continue
        bf = 0.0
        if bname.startswith("thumb"):
            bf = 1.0
        elif bname.startswith("index"):
            bf = 2.0
        elif bname.startswith("middle"):
            bf = 3.0
        elif bname.startswith("ring"):
            bf = 4.0
        elif bname.startswith("pinky"):
            bf = 5.0
        weighted_fid += w * bf
        total_w += w
    fid_norm = (weighted_fid / max(total_w, 1e-6)) / 5.0

    b0 = int(round(max(0.0, min(1.0, wrist_fade)) * 255.0))
    b1 = int(round(max(0.0, min(1.0, tip_heat)) * 255.0))
    b2 = int(round(max(0.0, min(1.0, ch2)) * 255.0))
    b3 = int(round(max(0.0, min(1.0, fid_norm)) * 255.0))
    return b0 | (b1 << 8) | (b2 << 16) | (b3 << 24)
