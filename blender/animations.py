"""SQ-Palma v4 — Fluid Disney-Principle 9-State AI Gesture Choreography (30 fps).

Key v4 motion craft upgrades:
- True overlapping action & joint follow-through: PIP trails MCP (~0.06 cycle) and
  DIP trails PIP (~0.06 cycle) so every finger curl flows like soft silicone/flesh.
- Asymmetric physical timing (anticipation -> snappy impulse -> damped elastic settle)
  instead of robotic uniform sine waves.
- Ground-up 5-beat Finger Snap (`done`): real pad-to-pad thumb+middle pinch tension ->
  micro-hold -> 3-frame explosive whip snap -> elastic wrist pop & shockwave -> staggered bloom.
"""
import math
import bpy
from mathutils import Euler, Vector
from rig_spec import BONE_NAMES

FPS = 30


def _reset_pose(arm_obj):
    for pb in arm_obj.pose.bones:
        pb.location = Vector((0.0, 0.0, 0.0))
        pb.rotation_quaternion = Euler((0.0, 0.0, 0.0), 'XYZ').to_quaternion()


def _set_rot(arm_obj, bname: str, rx_deg: float = 0.0, ry_deg: float = 0.0, rz_deg: float = 0.0):
    pb = arm_obj.pose.bones[bname]
    pb.rotation_quaternion = Euler(
        (math.radians(rx_deg), math.radians(ry_deg), math.radians(rz_deg)), 'XYZ'
    ).to_quaternion()


def _set_finger(arm_obj, fname: str, mcp_x: float, pip_x: float, dip_x: float,
                splay_z: float = 0.0, twist_y: float = 0.0):
    _set_rot(arm_obj, f"{fname}_mcp", mcp_x, twist_y, splay_z)
    _set_rot(arm_obj, f"{fname}_pip", pip_x, 0.0, 0.0)
    _set_rot(arm_obj, f"{fname}_dip", dip_x, 0.0, 0.0)


def _set_thumb(arm_obj, cmc_xyz, mcp_x: float, ip_x: float):
    _set_rot(arm_obj, "thumb_cmc", cmc_xyz[0], cmc_xyz[1], cmc_xyz[2])
    _set_rot(arm_obj, "thumb_mcp", mcp_x, 0.0, 0.0)
    _set_rot(arm_obj, "thumb_ip", ip_x, 0.0, 0.0)


def _key_all(arm_obj, frame: int):
    arm_obj.pose.bones["root"].keyframe_insert(data_path="location", frame=frame)
    for bname in BONE_NAMES:
        arm_obj.pose.bones[bname].keyframe_insert(data_path="rotation_quaternion", frame=frame)


def _bake_clip(arm_obj, clip_id: int, name: str, duration_sec: float, loop: bool, pose_fn):
    act = bpy.data.actions.new(name=f"state_{clip_id}_{name}")
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = act

    scene = bpy.context.scene
    scene.render.fps = FPS
    total_frames = max(16, int(round(duration_sec * FPS)))

    for f in range(0, total_frames + 1):
        u = f / float(total_frames)
        scene.frame_set(f)
        _reset_pose(arm_obj)
        pose_fn(arm_obj, u)
        _key_all(arm_obj, f)

    return {
        "clip_id": clip_id,
        "name": name,
        "action": act,
        "loop": loop,
        "frame_start": 0,
        "frame_end": total_frames,
        "duration_sec": duration_sec,
    }


def _smoothstep(e0: float, e1: float, x: float) -> float:
    if e1 <= e0:
        return 1.0 if x >= e1 else 0.0
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def _smootherstep(e0: float, e1: float, x: float) -> float:
    if e1 <= e0:
        return 1.0 if x >= e1 else 0.0
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0)


def _spring_overshoot(u: float, start: float, duration: float, overshoot: float = 0.22) -> float:
    """Snappy attack with soft damped elastic overshoot (0 before start -> ~1 after)."""
    if u <= start:
        return 0.0
    t = (u - start) / max(duration, 1e-4)
    if t >= 2.2:
        return 1.0
    env = math.exp(-3.4 * t)
    return 1.0 - env * (math.cos(4.6 * t) - overshoot * math.sin(4.6 * t))


def _asym_pulse(u: float, peak: float, rise_w: float, fall_w: float) -> float:
    """Asymmetric cyclic pulse on [0, 1): fast crisp attack (rise_w), softer rebound (fall_w)."""
    d = (u - peak) % 1.0
    if d > 0.5:
        d -= 1.0  # signed distance in [-0.5, 0.5]
    if d < 0.0:
        a = -d
        if a >= rise_w:
            return 0.0
        t = 1.0 - a / rise_w
        return t * t * (3.0 - 2.0 * t)
    else:
        if d >= fall_w:
            return 0.0
        t = 1.0 - d / fall_w
        return t * t * (3.0 - 2.0 * t)


# ---------------------------------------------------------------------------
# 0. IDLE — Pinky-side-forward horizontal palm-up floating cradle (3.6s loop)
# Conveys calm readiness, gentle breathing, and wake-ready openness.
# ---------------------------------------------------------------------------
def pose_idle(arm, u: float):
    th = u * math.tau
    breath = math.sin(th)
    drift = math.cos(th)

    # Verified pinky-side-forward palm-up orientation (palm=(+0.07, +0.79, +0.61), pinky_z=+0.77).
    # Wrist fades smoothly toward screen-right while fingers rest toward screen-left.
    _set_rot(
        arm, "root",
        -18.0 + 1.8 * math.sin(th - 0.15),
        50.0 + 2.0 * drift,
        62.0 + 2.2 * math.sin(th - 0.20),
    )
    arm.pose.bones["root"].location = Vector((
        0.44 + 0.010 * drift,
        0.44 + 0.055 * breath,
        0.06,
    ))
    _set_rot(
        arm, "wrist",
        4.0 - 4.5 * math.sin(th - 0.50),
        1.5 * drift,
        1.5 * math.sin(th - 0.30),
    )
    _set_rot(arm, "palm", 2.0 - 2.0 * math.sin(th - 0.70), 0.0, 0.0)

    # Naturally slightly open fingers with trailing inertial wave as palm rises/falls
    for fname, (b_mcp, b_pip, b_dip), finger_lag, splay in (
        ("index",  (12.0, 14.0,  9.0), 0.00, -6.5),
        ("middle", (15.0, 17.0, 11.0), 0.18, -1.5),
        ("ring",   (19.0, 21.0, 13.0), 0.36,  3.0),
        ("pinky",  (23.0, 24.0, 15.0), 0.54,  8.0),
    ):
        w_mcp = math.sin(th - finger_lag - 0.55)
        w_pip = math.sin(th - finger_lag - 0.95)
        w_dip = math.sin(th - finger_lag - 1.35)
        _set_finger(
            arm, fname,
            b_mcp - 6.0 * w_mcp,
            b_pip - 6.5 * w_pip,
            b_dip - 7.0 * w_dip,
            splay_z=splay + 1.8 * w_mcp,
        )

    t1 = math.sin(th - 0.55)
    t2 = math.sin(th - 0.95)
    t3 = math.sin(th - 1.35)
    _set_thumb(arm, (10.0 + 3.0 * t1, -4.0, -10.0 + 1.5 * t1), 9.0 + 3.5 * t2, 7.0 + 3.5 * t3)


# ---------------------------------------------------------------------------
# 1. LISTENING — Pinky-side-forward calm cupped ear-cradle (2.0s loop)
# ---------------------------------------------------------------------------
def pose_listening(arm, u: float):
    th = u * math.tau
    beat = 0.5 + 0.36 * math.sin(th) + 0.14 * math.sin(2.0 * th + 0.4)
    sway = math.sin(th - 0.3)

    # Pinky-side faces forward (pinky_z=+0.59); calm steady cup pairing with inward soundwave rings
    _set_rot(arm, "root", -12.0 + 1.6 * beat, 38.0 + 2.5 * sway, -12.0 + 1.8 * sway)
    arm.pose.bones["root"].location = Vector((
        -0.02 + 0.008 * sway,
        0.04 + 0.014 * math.sin(th),
        0.04 + 0.014 * beat,
    ))
    _set_rot(arm, "wrist", 10.0 + 2.0 * beat, 6.0, -3.0 * sway)
    _set_rot(arm, "palm", 5.0 + 1.2 * math.sin(th - 0.4), 0.0, 0.0)

    # Calm steady C-cup with subtle micro-breathing (minimal finger wiggle!)
    for fname, (b_mcp, b_pip, b_dip), lag, splay in (
        ("index",  (20.0, 23.0, 15.0), 0.00, -1.0),
        ("middle", (22.0, 25.0, 16.0), 0.14,  0.0),
        ("ring",   (24.0, 27.0, 17.0), 0.28,  1.0),
        ("pinky",  (26.0, 29.0, 19.0), 0.42,  2.0),
    ):
        b0 = 0.5 + 0.45 * math.sin(th - lag)
        b1 = 0.5 + 0.45 * math.sin(th - lag - 0.32)
        b2 = 0.5 + 0.45 * math.sin(th - lag - 0.64)
        _set_finger(
            arm, fname,
            b_mcp + 2.0 * b0,
            b_pip + 2.2 * b1,
            b_dip + 1.8 * b2,
            splay_z=splay,
        )

    tb0 = 0.5 + 0.45 * math.sin(th - 0.20)
    tb1 = 0.5 + 0.45 * math.sin(th - 0.50)
    tb2 = 0.5 + 0.45 * math.sin(th - 0.80)
    _set_thumb(arm, (20.0 + 2.0 * tb0, 7.0, -5.0 + 1.0 * tb0), 16.0 + 1.8 * tb1, 12.0 + 1.5 * tb2)


# ---------------------------------------------------------------------------
# 2. THINKING — Tactile 4-finger desk drumming with anticipation & whip lag (1.8s loop)
# ---------------------------------------------------------------------------
def pose_thinking(arm, u: float):
    th = u * math.tau
    # Subtle head-nod rhythm in the wrist synced to the 4-beat cadence
    cadence = math.sin(th * 2.0)
    arm.pose.bones["root"].location = Vector((0.0, 0.0, 0.016 * math.sin(th) - 0.008 * cadence))
    _set_rot(arm, "wrist", 22.0 + 3.5 * math.sin(th) + 2.2 * cadence, -11.0 + 2.5 * math.cos(th), 4.0 * math.cos(th))
    _set_rot(arm, "palm", 4.5 + 1.5 * cadence, 0.0, 0.0)

    # Asymmetric crisp strike (rise 0.08 fast down-tap, fall 0.16 springy lift) + joint lag!
    for fname, peak_u, rest_c, splay in (
        ("pinky",  0.14, 17.0,  2.2),
        ("ring",   0.33, 15.0,  0.8),
        ("middle", 0.52, 14.0, -0.5),
        ("index",  0.71, 12.0, -2.0),
    ):
        lift = _asym_pulse(u, (peak_u - 0.11) % 1.0, 0.10, 0.08)
        tap_mcp = _asym_pulse(u, peak_u, 0.08, 0.17)
        tap_pip = _asym_pulse(u, (peak_u + 0.03) % 1.0, 0.08, 0.19)
        tap_dip = _asym_pulse(u, (peak_u + 0.055) % 1.0, 0.09, 0.20)

        mcp = rest_c - 10.0 * lift + 38.0 * tap_mcp
        pip = rest_c * 0.85 - 4.0 * lift + 36.0 * tap_pip
        dip = rest_c * 0.50 + 4.0 * lift + 22.0 * tap_dip  # DIP trails slightly during lift!
        _set_finger(arm, fname, mcp, pip, dip, splay_z=splay)

    _set_thumb(arm, (18.0 + 3.0 * math.sin(th), 4.0, 3.0), 14.0, 11.0)


# ---------------------------------------------------------------------------
# 3. SEARCHING — Snappy thumb-and-index page-flip with elastic flick & pause (1.4s loop)
# ---------------------------------------------------------------------------
def pose_searching(arm, u: float):
    # Quick crisp page flip (rise 0.13) -> clean glide-back (fall 0.28) -> tiny beat pause
    flip_mcp = _asym_pulse(u, 0.32, 0.13, 0.28)
    flip_tip = _asym_pulse(u, 0.37, 0.13, 0.30)  # tip whips slightly after knuckle!
    prep = _asym_pulse(u, 0.16, 0.12, 0.10)

    arm.pose.bones["root"].location = Vector((0.022 * (flip_mcp - 0.4 * prep), 0.0, 0.018 * flip_tip))
    _set_rot(
        arm, "wrist",
        4.0 + 7.0 * flip_mcp - 3.0 * prep,
        -24.0 + 12.0 * flip_mcp,
        -10.0 + 20.0 * flip_mcp - 5.0 * prep,
    )
    _set_rot(arm, "palm", 2.0 + 2.0 * flip_tip, 0.0, 0.0)

    # Back 3 fingers neatly curled against the plush mochi palm (no deep palm clipping!)
    symp = 4.0 * flip_tip
    _set_finger(arm, "pinky",  52.0 + symp, 58.0, 34.0, splay_z=-2.0)
    _set_finger(arm, "ring",   48.0 + symp, 54.0, 32.0, splay_z=-1.0)
    _set_finger(arm, "middle", 42.0 + symp * 1.4, 48.0, 28.0, splay_z=0.0)

    # Index performs brisk leafing/page-turning sweep with clean open silhouette
    idx_mcp = -4.0 - 8.0 * prep + 20.0 * flip_mcp
    idx_pip = 4.0 - 4.0 * prep + 20.0 * flip_tip
    idx_dip = 4.0 + 3.0 * prep + 14.0 * flip_tip
    idx_splay = -15.0 - 4.0 * prep + 24.0 * flip_mcp
    _set_finger(arm, "index", idx_mcp, idx_pip, idx_dip, splay_z=idx_splay)

    # Thumb sweeps smoothly across in counter-rhythm
    _set_thumb(
        arm,
        (12.0 + 20.0 * flip_mcp, 4.0, -8.0 + 14.0 * flip_tip),
        10.0 + 14.0 * flip_tip,
        8.0 + 12.0 * flip_tip,
    )


# ---------------------------------------------------------------------------
# 4. TOOL — Iconic Open C-Pinch & Two-Step Precision Micro-Dial (1.5s loop)
# ---------------------------------------------------------------------------
def pose_tool(arm, u: float):
    # Two crisp stepped precision adjustments (turn right -> settle -> turn left -> settle)
    turn_cw = _asym_pulse(u, 0.26, 0.11, 0.16)
    turn_ccw = _asym_pulse(u, 0.72, 0.11, 0.16)
    pinch_grip = 0.5 + 0.5 * (turn_cw + turn_ccw)

    arm.pose.bones["root"].location = Vector((0.012 * (turn_cw - turn_ccw), 0.0, 0.016 * (turn_cw + turn_ccw)))
    _set_rot(
        arm, "wrist",
        4.0 + 3.0 * pinch_grip,
        -32.0 + 18.0 * (turn_cw - turn_ccw),
        -4.0 + 9.0 * (turn_cw - turn_ccw),
    )
    _set_rot(arm, "palm", 2.0, 3.0 * (turn_cw - turn_ccw), 0.0)

    # Middle/ring/pinky softly poised behind in delicate fan (cute & unmistakable C silhouette!)
    fan_lag = 3.0 * math.sin(u * math.tau)
    _set_finger(arm, "pinky",  22.0 + fan_lag, 24.0, 15.0, splay_z=5.0)
    _set_finger(arm, "ring",   18.0 + fan_lag * 0.7, 20.0, 13.0, splay_z=2.0)
    _set_finger(arm, "middle", 14.0 + fan_lag * 0.4, 16.0, 11.0, splay_z=-1.0)

    # Index & thumb execute true close C-grip micro-pinches (plump pads meet cleanly!)
    pm = 7.5 * pinch_grip
    _set_finger(arm, "index", 38.0 + pm, 46.0 + pm * 1.1, 24.0 + pm * 0.8, splay_z=-11.0)
    _set_thumb(
        arm,
        (34.0 + pm * 0.7, 10.0, 14.0 + 3.5 * (turn_cw - turn_ccw)),
        24.0 + pm * 0.6,
        18.0 + pm * 0.5,
    )


# ---------------------------------------------------------------------------
# 5. STREAMING — 3/4 Sideways Flowing Ribbon Hand w/ S-Wave (1.6s loop)
# ---------------------------------------------------------------------------
def pose_streaming(arm, u: float):
    th = u * math.tau
    # Turned 3/4 sideways so every staggered finger reads clearly (never edge-on blade!)
    _set_rot(arm, "root", -6.0, -40.0 + 4.0 * math.cos(th), -8.0 + 3.0 * math.sin(th))
    arm.pose.bones["root"].location = Vector((
        0.024 * math.sin(th),
        0.02 + 0.024 * math.cos(th),
        0.02,
    ))
    _set_rot(
        arm, "wrist",
        14.0 * math.sin(th),
        -3.0 + 3.5 * math.cos(th),
        4.0 * math.sin(th - 0.3),
    )
    _set_rot(arm, "palm", 11.0 * math.sin(th - 0.55), 0.0, 0.0)

    # Travelling liquid S-wave from wrist -> palm -> MCP -> PIP -> DIP with wider finger fan
    for fname, base_x, f_off, splay in (
        ("index",   4.0, 0.00, -6.0),
        ("middle",  6.0, 0.55, -1.5),
        ("ring",    8.0, 1.10,  3.5),
        ("pinky",  10.0, 1.65,  8.5),
    ):
        w_mcp = math.sin(th - f_off - 1.10)
        w_pip = math.sin(th - f_off - 1.85)
        w_dip = math.sin(th - f_off - 2.55)
        _set_finger(
            arm, fname,
            base_x + 22.0 * w_mcp,
            max(-11.0, 8.0 + 24.0 * w_pip),
            max(-11.0, 6.0 + 22.0 * w_dip),
            splay_z=splay,
        )

    tw0 = math.sin(th - 0.80)
    tw1 = math.sin(th - 1.40)
    tw2 = math.sin(th - 2.00)
    _set_thumb(
        arm,
        (8.0 + 10.0 * tw0, 2.0, -10.0 + 4.0 * math.cos(th - 0.80)),
        max(-8.0, 6.0 + 11.0 * tw1),
        max(-8.0, 4.0 + 11.0 * tw2),
    )


# ---------------------------------------------------------------------------
# 6. APPROVAL — Upright Gathered "Stop / Wait" Hand w/ Calm Tap-Stop Rebound (2.4s loop)
# ---------------------------------------------------------------------------
def pose_approval(arm, u: float):
    # Single calm gentle tap-stop impulse with soft damped rebound (no frantic flicker)
    tap = _asym_pulse(u, 0.24, 0.10, 0.24) - 0.16 * _asym_pulse(u, 0.44, 0.09, 0.18)
    tap_lag = _asym_pulse(u, 0.29, 0.11, 0.26) - 0.14 * _asym_pulse(u, 0.49, 0.09, 0.18)

    _set_rot(arm, "root", -10.0 + 4.5 * tap, 6.0, 0.0)
    arm.pose.bones["root"].location = Vector((0.0, 0.02 + 0.012 * tap, 0.055 * tap))
    _set_rot(arm, "wrist", -5.0 + 3.5 * tap_lag, 0.0, 0.0)
    _set_rot(arm, "palm", -2.0 + 1.5 * tap_lag, 0.0, 0.0)

    # All 5 fingers straight & neatly gathered together
    _set_finger(arm, "index",  1.5, 1.5, 1.0, splay_z= 3.5)
    _set_finger(arm, "middle", 1.5, 1.5, 1.0, splay_z= 0.5)
    _set_finger(arm, "ring",   1.5, 1.5, 1.0, splay_z=-2.2)
    _set_finger(arm, "pinky",  2.0, 2.0, 1.5, splay_z=-5.5)
    _set_thumb(arm, (4.0, -2.0, 6.0), 3.0, 2.0)


# ---------------------------------------------------------------------------
# 7. DONE — Authentic 5-Beat Pixar Finger Snap! (1.35s one-shot -> auto idle)
#
#   0.00..0.24 : Cock & Press  — wrist turns 3/4, middle & thumb press PAD-TO-PAD
#   0.24..0.34 : Tension Hold  — crisp micro-squeeze anticipation (+wrist dip)
#   0.34..0.43 : WHIP SNAP!    — 3-frame explosive snap: middle strikes palm,
#                                thumb recoils upward/outward, wrist pops with spring!
#   0.43..0.68 : Elastic Hold  — charming "voila!" snap flourish (damped rebound)
#   0.68..1.00 : Stagger Bloom — fingers unfurl in silky staggered wave back to idle
# ---------------------------------------------------------------------------
def pose_done(arm, u: float):
    cock = _smootherstep(0.00, 0.24, u)
    squeeze = _smoothstep(0.24, 0.34, u) * (1.0 - _smoothstep(0.34, 0.38, u))
    snap = _smootherstep(0.34, 0.42, u)           # razor-fast ~3-frame snap!
    snap_spring = _spring_overshoot(u, 0.35, 0.18, overshoot=0.28)
    bloom_base = _smootherstep(0.66, 0.98, u)

    # Staggered bloom per finger (silky cascade unfurl after the snap flourish!)
    bloom_idx = _smootherstep(0.64, 0.92, u)
    bloom_mid = _smootherstep(0.70, 0.96, u)
    bloom_rng = _smootherstep(0.73, 0.98, u)
    bloom_pnk = _smootherstep(0.76, 1.00, u)

    # Root motion: dip during cock/squeeze -> snappy celebratory pop upward -> soft settle
    dip_z = -0.048 * cock * (1.0 - snap) - 0.015 * squeeze
    pop_z = 0.095 * snap_spring * (1.0 - 0.78 * bloom_base)
    pop_x = -0.020 * snap_spring * (1.0 - bloom_base)
    arm.pose.bones["root"].location = Vector((pop_x, 0.0, dip_z + pop_z))

    # Wrist: turns 3/4 to clearly stage thumb+middle contact -> crisp natural upward pop on snap!
    wrist_x = (
        12.0 * cock * (1.0 - snap)
        + 4.0 * squeeze
        - 10.0 * snap_spring * (1.0 - 0.85 * bloom_base)
        + 10.0 * bloom_base
    )
    wrist_y = -24.0 * cock * (1.0 - 0.78 * bloom_base) + 6.0 * snap_spring * (1.0 - bloom_base)
    wrist_z = 4.0 * cock * (1.0 - snap) - 6.0 * snap_spring * (1.0 - 0.85 * bloom_base)
    _set_rot(arm, "wrist", wrist_x, wrist_y, wrist_z)
    _set_rot(arm, "palm", -3.0 * snap_spring * (1.0 - bloom_base) + 3.0 * bloom_base, 0.0, 0.0)

    # Ring & pinky curl neatly against the plush mochi palm, bloom smoothly in staggered cascade
    p_hold = cock * (1.0 - bloom_pnk)
    r_hold = cock * (1.0 - bloom_rng)
    _set_finger(
        arm, "pinky",
        16.0 + 44.0 * p_hold + 5.0 * snap * (1.0 - bloom_pnk),
        18.0 + 50.0 * p_hold,
        12.0 + 28.0 * p_hold,
        splay_z=2.0 * bloom_pnk,
    )
    _set_finger(
        arm, "ring",
        14.0 + 40.0 * r_hold + 5.0 * snap * (1.0 - bloom_rng),
        16.0 + 46.0 * r_hold,
        10.0 + 26.0 * r_hold,
        splay_z=1.0 * bloom_rng,
    )

    # Index: naturally relaxed soft curve throughout snap (zero stiff stretch!)
    idx_bounce = _asym_pulse(u, 0.44, 0.07, 0.16)
    idx_mcp = 22.0 * cock * (1.0 - bloom_idx) - 5.0 * idx_bounce + 12.0 * bloom_idx
    idx_pip = 28.0 * cock * (1.0 - bloom_idx) - 6.0 * idx_bounce + 16.0 * bloom_idx
    idx_dip = 18.0 * cock * (1.0 - bloom_idx) - 4.0 * idx_bounce + 10.0 * bloom_idx
    _set_finger(arm, "index", idx_mcp, idx_pip, idx_dip, splay_z=-5.0 * (1.0 - 0.75 * bloom_idx))

    # MIDDLE FINGER (Star of the Snap — crisp unmistakable pad-to-pad contact!):
    pre_load = cock * (1.0 - snap)
    post_snap = snap * (1.0 - bloom_mid)
    mid_mcp = (76.0 + 4.0 * squeeze) * pre_load + 70.0 * post_snap + 13.0 * bloom_mid
    mid_pip = (62.0 + 5.0 * squeeze) * pre_load + 72.0 * post_snap + 16.0 * bloom_mid
    mid_dip = (34.0 + 4.0 * squeeze) * pre_load + 36.0 * post_snap + 10.0 * bloom_mid
    mid_splay = 30.0 * pre_load - 3.0 * post_snap
    _set_finger(arm, "middle", mid_mcp, mid_pip, mid_dip, splay_z=mid_splay)

    # THUMB (Zero visual gap — presses cleanly pad-to-pad against middle finger!):
    th_x = (39.0 + 4.0 * squeeze) * pre_load + 8.0 * snap_spring * (1.0 - bloom_idx) + 8.0 * bloom_idx
    th_y = 2.0 * pre_load + 2.0 * post_snap
    th_z = (-21.0 - 4.0 * squeeze) * pre_load - 5.0 * snap_spring * (1.0 - bloom_idx) - 2.0 * bloom_idx
    th_mcp = (52.0 + 5.0 * squeeze) * pre_load + 7.0 * snap_spring * (1.0 - bloom_idx) + 9.0 * bloom_idx
    th_ip = (22.0 + 4.0 * squeeze) * pre_load + 5.0 * snap_spring * (1.0 - bloom_idx) + 7.0 * bloom_idx
    _set_thumb(arm, (th_x, th_y, th_z), th_mcp, th_ip)


# ---------------------------------------------------------------------------
# 8. ERROR — Brief Crisp Left-Right Shake w/ Friendly Micro-Recoil (1.05s one-shot)
# ---------------------------------------------------------------------------
def pose_error(arm, u: float):
    recoil = _smootherstep(0.00, 0.14, u) * (1.0 - _smootherstep(0.68, 1.00, u))

    sh_t = max(0.0, u - 0.10)
    sh_env = _smoothstep(0.08, 0.16, u) * math.exp(-4.6 * sh_t) * (1.0 - _smoothstep(0.72, 0.90, u))
    shake = math.sin(sh_t * math.tau * 3.4) * sh_env
    shake_lag = math.sin(max(0.0, sh_t - 0.045) * math.tau * 3.4) * sh_env

    # Subtle pull back & down (micro-shrink feel) + snappy short left/right jolt
    arm.pose.bones["root"].location = Vector((0.068 * shake, -0.024 * recoil, -0.065 * recoil))
    _set_rot(arm, "root", 4.0 * recoil, 16.0 * shake, -12.0 * shake)
    _set_rot(arm, "wrist", 8.0 * recoil, 6.0 * shake_lag, -8.0 * shake_lag)
    _set_rot(arm, "palm", 3.0 * recoil, 3.0 * shake_lag, 0.0)

    # Friendly softly-relaxed palm (zero tense grabbing claw!)
    _set_finger(arm, "index",   8.0 + 7.0 * recoil,  9.0 +  8.0 * recoil, 6.0 + 6.0 * recoil, splay_z=-1.5 + 3.0 * recoil)
    _set_finger(arm, "middle", 10.0 + 8.0 * recoil, 11.0 +  9.0 * recoil, 7.0 + 6.0 * recoil, splay_z= 0.0)
    _set_finger(arm, "ring",   12.0 + 8.0 * recoil, 13.0 +  9.0 * recoil, 8.0 + 6.0 * recoil, splay_z= 1.5 - 2.5 * recoil)
    _set_finger(arm, "pinky",  14.0 + 9.0 * recoil, 15.0 + 10.0 * recoil, 9.0 + 7.0 * recoil, splay_z= 3.0 - 4.5 * recoil)
    _set_thumb(arm, (10.0 + 6.0 * recoil, 2.0 * recoil, -4.0 + 5.0 * recoil), 8.0 + 5.0 * recoil, 6.0 + 4.0 * recoil)


# ---------------------------------------------------------------------------
# 9. QUEUED — Eye-Level Rhythmic Wave-by-Wave Tapping ("噔噔噔噔 · 噔噔噔噔") (1.25s loop)
# ---------------------------------------------------------------------------
def pose_queued(arm, u: float):
    th = u * math.tau
    # Wave groove: slight anticipation rise before cascade -> tactile settle during 4-beat roll
    wave_prep = _asym_pulse(u, 0.15, 0.14, 0.14)
    wave_hit = _asym_pulse(u, 0.46, 0.22, 0.20)
    bounce_y = 0.012 * wave_prep - 0.010 * wave_hit

    arm.pose.bones["root"].location = Vector((-0.08, 0.98 + bounce_y, -0.46))
    _set_rot(
        arm, "root",
        92.0 - 1.5 * wave_prep + 1.8 * wave_hit,
        10.0 + 1.0 * math.sin(th),
        -1.5 * wave_hit + 1.0 * wave_prep,
    )
    _set_rot(arm, "wrist", 2.0 - 2.0 * wave_prep + 2.4 * wave_hit, 0.0, -1.2 * wave_hit)
    _set_rot(arm, "palm", 2.0 + 1.2 * wave_hit, 0.0, 0.0)

    # Wave-by-wave rapid cascade: pinky(0.22) -> ring(0.34) -> middle(0.46) -> index(0.58),
    # then all 4 fingertips rest planted together until the next wave rolls in.
    # Each finger rises smoothly (rise_w=0.17) and snaps cleanly onto the desk (fall_w=0.08).
    for fname, tap_u, base_mcp, base_pip, base_dip, splay in (
        ("pinky",  0.22, 46.0, 62.0, 22.0,  7.0),
        ("ring",   0.34, 28.0, 59.0, 16.0,  2.5),
        ("middle", 0.46, 20.0, 64.0, 16.0, -2.0),
        ("index",  0.58, 26.0, 59.0, 16.0, -6.5),
    ):
        peak_u = (tap_u - 0.080) % 1.0
        l_mcp = _asym_pulse(u, peak_u, 0.17, 0.080)
        l_pip = _asym_pulse(u, (peak_u + 0.018) % 1.0, 0.17, 0.082)
        l_dip = _asym_pulse(u, (peak_u + 0.032) % 1.0, 0.17, 0.085)
        # Subtle tactile desk-impact cushion right at touchdown (tap_u)
        press = _asym_pulse(u, tap_u, 0.025, 0.065)

        mcp = base_mcp - 32.0 * l_mcp + 3.0 * press
        pip = base_pip - 15.0 * l_pip + 2.0 * press
        dip = base_dip + 8.0 * l_dip - 2.0 * press
        _set_finger(arm, fname, mcp, pip, dip, splay_z=splay)

    # Thumb stays planted on the same tabletop line with subtle groove pulse
    _set_thumb(arm, (34.0 + 1.2 * wave_hit, 6.0, -14.0), 34.0 + 1.0 * wave_hit, 28.0)


def build_all_clips(arm_obj):
    specs = [
        (0, "idle",      3.60, True,  pose_idle),
        (1, "listening", 2.00, True,  pose_listening),
        (2, "thinking",  1.80, True,  pose_thinking),
        (3, "searching", 1.40, True,  pose_searching),
        (4, "tool",      1.50, True,  pose_tool),
        (5, "streaming", 1.60, True,  pose_streaming),
        (6, "approval",  2.40, True,  pose_approval),
        (7, "done",      1.35, False, pose_done),
        (8, "error",     1.05, False, pose_error),
        (9, "queued",    1.25, True,  pose_queued),
    ]
    clips = [_bake_clip(arm_obj, cid, name, dur, loop, fn) for cid, name, dur, loop, fn in specs]
    # Diagnostic check: verify thumb pad <-> middle pad 3D contact distance at done u=0.28 (1_press)
    done_clip = clips[7]
    arm_obj.animation_data.action = done_clip["action"]
    f_check = int(round(0.28 * done_clip["frame_end"]))
    bpy.context.scene.frame_set(f_check)
    bpy.context.view_layer.update()
    p_mid = arm_obj.matrix_world @ arm_obj.pose.bones["middle_dip"].tail
    p_th = arm_obj.matrix_world @ arm_obj.pose.bones["thumb_ip"].tail
    delta = p_th - p_mid
    print(
        f"[done_contact] f={f_check} (u={f_check/done_clip['frame_end']:.2f}) "
        f"mid={tuple(round(c,3) for c in p_mid)} "
        f"thumb={tuple(round(c,3) for c in p_th)} "
        f"delta={tuple(round(c,3) for c in delta)} "
        f"dist={delta.length:.4f}"
    )
    return clips
