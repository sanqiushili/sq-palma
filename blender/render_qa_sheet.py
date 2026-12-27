"""Render SQ-Palma QA contact sheets via Rive CLI (--screenshot):
1. qa_15materials.png    — 5x3 showcase grid of all 15 curated materials (thinking pose)
2. qa_affinity_9.png     — Exact 3x3 Affinity reference comparison grid (approval pose)
3. qa_glitter_colors.png — 3-color sugar-glitter strip (cyan, hot pink, emerald mint)
4. candy_pink.png        — Upgraded candy pose checking luminous Fresnel edge highlight
5. qa_9states_thermal.png / qa_silhouettes_36px.png / qa_snap_beats.png
"""
import os
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
RIVE_BIN = "/Users/liguiyu/.rive/bin/rive"
RIVE_PROJ = os.path.join(ROOT, "rive-project")
QA_DIR = os.path.join(ROOT, "rive-project", "build", "qa")
os.makedirs(QA_DIR, exist_ok=True)

STATE_SNAPSHOTS = [
    ("idle",      0.90),
    ("listening", 0.45),
    ("thinking",  0.95),
    ("searching", 0.48),
    ("tool",      0.42),
    ("streaming", 0.40),
    ("approval",  0.58),
    ("done",      0.56),
    ("error",     0.24),
    ("queued",    0.32),
]

MOTION_5STATES = [
    ("idle",      (0.00, 0.90, 2.70), "IDLE (palm-up float)"),
    ("listening", (0.35, 0.85, 1.35), "LISTENING (inward rings)"),
    ("streaming", (0.00, 0.40, 0.80), "STREAMING (side S-wave)"),
    ("approval",  (0.00, 0.58, 1.40), "APPROVAL (stop tap)"),
    ("error",     (0.18, 0.34, 0.50), "ERROR (short shake)"),
    ("queued",    (0.17, 0.48, 0.90), "QUEUED (rhythmic wave)"),
]

SNAP_BEATS = [
    ("1_press",   0.38),
    ("2_snap",    0.54),
    ("3_voila",   0.68),
    ("4_bloom",   1.08),
]

MATERIALS = [
    ("thermal",    None,     "THERMAL"),
    ("frosted",    "FF4524", "FROSTED"),
    ("metal",      None,     "METAL"),
    ("plasticine", "FFC83D", "PLASTICINE"),
    ("candy",      "FF4D94", "CANDY"),
    ("glitter",    "2AC9FF", "GLITTER"),
    ("membrane",   "38B6FF", "MEMBRANE"),
    ("quicksand",  None,     "QUICKSAND"),
    ("cathode",    "9BF24B", "CATHODE"),
    ("titanium",   None,     "TITANIUM"),
    ("clay",       "EAEBE8", "CLAY BLANK"),
    ("aurora",     "5BA8FF", "AURORA"),
    ("sunset",     None,     "SUNSET"),
    ("squish",     None,     "SQUISH"),
    ("toon",       "A8EA3A", "TOON"),
]

AFFINITY_9 = [
    ("membrane",  "38B6FF", "FROSTED MEMBRANE"),
    ("quicksand", None,     "QUICKSAND GLOW"),
    ("cathode",   "9BF24B", "CATHODE TUBE"),
    ("titanium",  None,     "BRUSHED TITANIUM"),
    ("clay",      "EAEBE8", "CLAY BLANK"),
    ("aurora",    "5BA8FF", "AURORA EDGE"),
    ("sunset",    None,     "SUNSET NEON"),
    ("squish",    None,     "JELLY SQUISH"),
    ("toon",      "A8EA3A", "TOON SHADE"),
]

GLITTER_SWATCHES = [
    ("cyan", "2AC9FF", "CYAN #2AC9FF"),
    ("pink", "FF2BB8", "HOT PINK #FF2BB8"),
    ("mint", "22D468", "MINT #22D468"),
]


def render_rive(
    out_png: str,
    state: str,
    material: str,
    t: float,
    color: str | None = None,
):
    cmd = [
        RIVE_BIN,
        RIVE_PROJ,
        "--arg", f"state={state}",
        "--arg", f"material={material}",
        "--arg", f"t={t:.3f}",
        "--advance=2",
        f"--screenshot={out_png}",
    ]
    if color:
        cmd.extend(["--arg", f"color={color}"])
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print(f"[QA ERROR] {state}/{material}: {res.stderr or res.stdout}", file=sys.stderr)
        sys.exit(res.returncode)


def composite_sheets():
    try:
        from PIL import Image, ImageDraw
    except ImportError:
        print("[QA] Pillow not installed; individual PNGs saved in", QA_DIR)
        return

    # 1. 5x2 Thermal 10-State Contact Sheet
    tile = 260
    s_cols, s_rows = 5, 2
    sheet = Image.new("RGB", (tile * s_cols, tile * s_rows), (8, 9, 12))
    draw = ImageDraw.Draw(sheet)
    for idx, (state, _) in enumerate(STATE_SNAPSHOTS):
        img = Image.open(os.path.join(QA_DIR, f"state_{state}_thermal.png")).convert("RGBA")
        thumb = img.convert("RGB").resize((tile, tile), Image.Resampling.LANCZOS)
        r, c = divmod(idx, s_cols)
        sheet.paste(thumb, (c * tile, r * tile))
        draw.text((c * tile + 14, r * tile + 12), f"{idx}. {state.upper()}", fill=(235, 242, 248))
    sheet.save(os.path.join(QA_DIR, "qa_10states_thermal.png"))

    # 2. 5x3 All-15 Materials Showcase Grid (thinking hero)
    mt = 260
    cols, rows = 5, 3
    msheet = Image.new("RGB", (mt * cols, mt * rows), (29, 29, 29))
    mdraw = ImageDraw.Draw(msheet)
    for idx, (mat, _, label) in enumerate(MATERIALS):
        img = Image.open(os.path.join(QA_DIR, f"mat_{mat}.png")).convert("RGB")
        thumb = img.resize((mt, mt), Image.Resampling.LANCZOS)
        r, c = divmod(idx, cols)
        msheet.paste(thumb, (c * mt, r * mt))
        mdraw.text((c * mt + 12, r * mt + 10), f"{idx:02d} {label}", fill=(238, 244, 248))
    msheet.save(os.path.join(QA_DIR, "qa_15materials.png"))

    # 3. Exact 3x3 Affinity Reference Grid (approval pose)
    at = 320
    asheet = Image.new("RGB", (at * 3, at * 3), (29, 29, 29))
    adraw = ImageDraw.Draw(asheet)
    for idx, (mat, _, label) in enumerate(AFFINITY_9):
        img = Image.open(os.path.join(QA_DIR, f"aff_{mat}.png")).convert("RGB")
        thumb = img.resize((at, at), Image.Resampling.LANCZOS)
        r, c = divmod(idx, 3)
        asheet.paste(thumb, (c * at, r * at))
        adraw.text((c * at + 14, r * at + 12), label, fill=(242, 244, 248))
    asheet.save(os.path.join(QA_DIR, "qa_affinity_9.png"))

    # 4. 3-Color Sugar-Glitter Strip
    gt = 340
    gsheet = Image.new("RGB", (gt * 3, gt), (29, 29, 29))
    gdraw = ImageDraw.Draw(gsheet)
    for idx, (slug, _, label) in enumerate(GLITTER_SWATCHES):
        img = Image.open(os.path.join(QA_DIR, f"glitter_{slug}.png")).convert("RGB")
        thumb = img.resize((gt, gt), Image.Resampling.LANCZOS)
        gsheet.paste(thumb, (idx * gt, 0))
        gdraw.text((idx * gt + 16, 14), label, fill=(242, 244, 248))
    gsheet.save(os.path.join(QA_DIR, "qa_glitter_colors.png"))

    # 5. 5x3 Multi-Frame Motion Verification Sheet (Clay Blank for crisp silhouette reading)
    mt_sz = 260
    ms = Image.new("RGB", (mt_sz * 3, mt_sz * len(MOTION_5STATES)), (29, 29, 29))
    md = ImageDraw.Draw(ms)
    for row, (state, ts, label) in enumerate(MOTION_5STATES):
        for col, t in enumerate(ts):
            img = Image.open(os.path.join(QA_DIR, f"mot_{state}_{col}.png")).convert("RGB")
            thumb = img.resize((mt_sz, mt_sz), Image.Resampling.LANCZOS)
            ms.paste(thumb, (col * mt_sz, row * mt_sz))
            md.text((col * mt_sz + 10, row * mt_sz + 8), f"{label} t={t:.2f}s", fill=(238, 244, 248))
    ms.save(os.path.join(QA_DIR, "qa_motion_5states.png"))

    print(f"[QA] Saved contact sheets to {QA_DIR}")


def main():
    print("[QA] Rendering 15 materials, 3x3 Affinity grid, 3 glitter colors, 5-state motion strip & 9 states...")
    for state, t in STATE_SNAPSHOTS:
        render_rive(os.path.join(QA_DIR, f"state_{state}_thermal.png"), state, "thermal", t)
    for state, ts, _ in MOTION_5STATES:
        for col, t in enumerate(ts):
            render_rive(os.path.join(QA_DIR, f"mot_{state}_{col}.png"), state, "clay", t, color="EAEBE8")
    for mat, col, _ in MATERIALS:
        render_rive(os.path.join(QA_DIR, f"mat_{mat}.png"), "thinking", mat, 0.95, color=col)
    for mat, col, _ in AFFINITY_9:
        render_rive(os.path.join(QA_DIR, f"aff_{mat}.png"), "approval", mat, 0.55, color=col)
    for slug, col, _ in GLITTER_SWATCHES:
        render_rive(os.path.join(QA_DIR, f"glitter_{slug}.png"), "approval", "glitter", 0.55, color=col)
    render_rive(os.path.join(QA_DIR, "candy_pink.png"), "approval", "candy", 0.55, color="FF4D94")
    composite_sheets()


if __name__ == "__main__":
    main()
