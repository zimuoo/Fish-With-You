"""Luoyang Laojun Mountain (洛阳 · 老君山金顶道观群) aquascape generator for Blender.

Builds modeling/Laojunshan.blend and exports the uncompressed runtime source with
Chinese Daoist timber-and-stone architecture, weathered bronze-gold tiled roofs
(举折曲线、筒瓦、瓦当、斗拱、隔扇门窗、吻兽), and jagged granite peak-forest cliffs.
"""
from pathlib import Path
import bmesh
from mathutils.bvhtree import BVHTree

exec(Path(__file__).with_name("build.py").read_text().split("def pigment(")[0])

noise = np.random.default_rng(709)


exec(Path(__file__).with_name("scenic_mesh.py").read_text())


def masonry_material(name, base_hex, mortar_hex, rows=16, cols=8, roughness=0.90):
    """Procedural weathered ashlar stone block texture for authentic mountain bastions."""
    base = bytes_to_rgb(base_hex)
    mortar = bytes_to_rgb(mortar_hex)
    img = np.zeros((512, 512, 3))
    rh = 512 // rows
    cw = 512 // cols
    for r in range(rows):
        off = (cw // 2) if (r % 2) else 0
        for c in range(cols + 1):
            shade = 0.84 + 0.30 * noise.random()
            warm = np.array([1.0 + 0.04 * (noise.random() - 0.5), 1.0, 1.0 - 0.04 * (noise.random() - 0.5)])
            y0, y1 = r * rh, min(512, (r + 1) * rh)
            x0, x1 = (c * cw - off), ((c + 1) * cw - off)
            for x in range(max(0, x0), min(512, x1)):
                img[y0:y1, x] = base * shade * warm
    # Fine surface grain
    g = noise.normal(1.0, 0.075, (512, 512, 1))
    img = np.clip(img * g, 0, 1)
    # Recessed dark mortar joints
    for r in range(rows):
        y = r * rh
        img[y : min(512, y + 2), :] = mortar
        off = (cw // 2) if (r % 2) else 0
        for c in range(cols + 1):
            x = (c * cw - off) % 512
            img[y : min(512, y + rh), x : min(512, x + 2)] = mortar
    return material(name, (1, 1, 1), roughness, img)


def marble_material(name, base_hex="ece7dd", vein_hex="b5afa4", roughness=0.52):
    """Veined white marble (汉白玉) procedural texture with organic mineral streaks."""
    base = bytes_to_rgb(base_hex)
    vein = bytes_to_rgb(vein_hex)
    y, x = np.mgrid[:512, :512] / 512.0
    n = np.zeros((512, 512))
    for f, w in [(4, 0.50), (12, 0.30), (32, 0.15), (96, 0.08)]:
        p = noise.normal(size=(f, f))
        for axis in (0, 1):
            p = np.apply_along_axis(
                lambda a: np.interp(np.arange(512) * f / 512, np.arange(f + 1), np.r_[a, a[0]]),
                axis,
                p,
            )
        n += p * w
    # Soft diagonal mineral veins
    v = np.abs(np.sin((x * 3.2 + y * 1.9 + n * 0.55) * pi))
    vein_mask = np.clip((0.18 - v) / 0.18, 0, 1) ** 1.8 * 0.42
    fine = np.clip(1.0 + noise.normal(0.0, 0.025, (512, 512)), 0.9, 1.1)
    img = (base[None, None, :] * (1 - vein_mask[:, :, None]) + vein[None, None, :] * vein_mask[:, :, None]) * fine[:, :, None]
    m = material(name, (1, 1, 1), roughness, np.clip(img, 0, 1))
    m.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.55
    return m


# Authentic weathered materials (realistic Daoist mountain architecture, NOT cartoon neon)
rock = pigment("花岗岩", "6b6860", 0.16, 0.92)
bastion_stone = masonry_material("条石台基", "76736a", "3b3934", rows=18, cols=9, roughness=0.91)
moss = pigment("苔藓", "475a2b", 0.20, 0.89)
granite = pigment("浅灰石板", "948f86", 0.09, 0.86)
stepstone = pigment("青灰踏步", "6e695f", 0.12, 0.88)
limestone = marble_material("白石", "eae4d9", "aba498", roughness=0.58)
hanbaiyu = marble_material("汉白玉", "f2ede4", "b8b0a3", roughness=0.46)
lacquer_red = pigment("宫墙朱漆", "7a1d13", 0.10, 0.54, streaks=0.22)
dark_wall = pigment("青砖墙", "4c4b49", 0.12, 0.88)
timber = pigment("深栗木", "261a12", 0.16, 0.78)
blue = pigment("石青", "1b3559", 0.09, 0.74)
indigo = pigment("彩画 · 群青", "12203d", 0.06, 0.72)
cyan = pigment("彩画 · 石绿", "366c72", 0.07, 0.72)
ivory = pigment("匾心 · 象牙白", "e0c594", 0.05, 0.70)
iron = material("铁栅", (0.045, 0.035, 0.030), 0.55)
# Retain the original noise sequence for all subsequent stone and metal surfaces.
for resolution in (8, 32, 128, 256):
    noise.standard_normal((resolution, resolution))
charcoal = pigment("黑火山岩", "363230", 0.30, 0.94)

# Authentic weathered antique gilded bronze with rich dark-to-bright tonal separation
bronze_tile = pigment("鎏金铜瓦", "b48730", 0.14, 0.36, metallic=0.32, streaks=0.45)
bronze_body = pigment("鎏金铜身", "a37928", 0.11, 0.40, metallic=0.30, streaks=0.25)
bronze_shadow = pigment("古铜暗部", "5c4218", 0.12, 0.54, metallic=0.24)
bronze_gold = pigment("古铜脊饰", "e4bc54", 0.06, 0.25, metallic=0.45)
dragon_blue = pigment("青石盘龙柱", "3f5c7a", 0.16, 0.58)
plaque_blue = pigment("匾底宝蓝", "102d54", 0.07, 0.48)
ribbon_red = pigment("祈福红丝带", "c81816", 0.20, 0.78)
sanctuary_dark = material("殿内幽暗", (0.022, 0.011, 0.008), 0.94)
window_warm = pigment("殿窗暖光", "a86828", 0.08, 0.68)
lantern_core = material("灯芯", (1.0, 0.82, 0.48), 0.28)
eave_glow = material("金檐灯带", (0.95, 0.72, 0.32), 0.35)


def scoria():
    rgb = np.clip(noise.normal(0.94, 0.14, (512, 512)), 0.55, 1.35)
    for _ in range(1200):
        cx, cy = noise.integers(0, 512, 2)
        r = 2 + noise.random() ** 3 * 11
        iy, ix = np.mgrid[-15:16, -15:16]
        d = np.hypot(ix, iy * 1.27) / r
        rgb[(cy + iy) % 512, (cx + ix) % 512] *= (
            1 - 0.84 * np.exp(-2 * d * d) + 0.32 * np.exp(-15 * (d - 1) ** 2) * np.sign(iy)
        )
    return material("多孔玄武岩", (1, 1, 1), 0.94, rgb[:, :, None] * bytes_to_rgb("754739"))


lava = scoria()

leafmats = [
    material("林冠 " + str(i), bytes_to_rgb(c) ** 2.2, 0.84)
    for i, c in enumerate(["162f23", "23432a", "335531", "466b32", "607d31", "87a041"])
]


fonts_dir = Path("/System/Library/AssetsV2/com_apple_MobileAsset_Font7")
font_path = next(
    fonts_dir.glob("*/AssetData/Baoli.ttc"),
    Path("/System/Library/Fonts/Supplemental/Songti.ttc"),
)
font = bpy.data.fonts.load(str(font_path))
inscription_font = bpy.data.fonts.load(str(next(fonts_dir.glob("*/AssetData/Xingkai.ttc"),font_path)))


def lettering(name, cx, cy, cz, w, h, text, mat=bronze_gold):
    cell = w / len(text)
    for i, ch in enumerate(text):
        bpy.ops.object.text_add()
        ob = bpy.context.object
        ob.name = name + " · " + ch
        cu = ob.data
        cu.body = ch
        cu.font = inscription_font if name.startswith(("南天门","老君山")) else font
        cu.resolution_u = 8
        cu.extrude = 0.014
        cu.bevel_depth = 0.002
        cu.bevel_resolution = 1
        cu.materials.append(mat)
        bpy.ops.object.convert(target="MESH")
        verts = ob.data.vertices
        low = V([min(v.co[j] for v in verts) for j in range(3)])
        high = V([max(v.co[j] for v in verts) for j in range(3)])
        scale = min(cell * 0.82 / max(1e-4, high.x - low.x), h * 0.78 / max(1e-4, high.y - low.y))
        for v in verts:
            p = v.co - (low + high) * 0.5
            v.co = (p.x * scale, -(p.z * scale + 0.004), p.y * scale)
        x = cx + cell * (i + 0.5 - len(text) / 2)
        ob.location = (x, -cz, cy)


def painted_band(label, cx, cy, cz, w, h, axis="z", sign=1):
    """Daoist painted architrave beam (额枋彩画) along X (axis='z') or Z (axis='x')."""
    thick = 0.016
    if axis == "z":
        wbox(part(label + " · 彩梁", indigo), cx, cy, cz, w, h, thick)
        off = sign * thick * 0.56
        for s in (-1, 1):
            wbox(part(label + " · 金线", bronze_gold), cx, cy + s * h * 0.44, cz + off, w, h * 0.08, 0.005)
            wbox(part(label + " · 青线", cyan), cx, cy + s * h * 0.34, cz + off, w, h * 0.07, 0.004)
    else:
        wbox(part(label + " · 彩梁", indigo), cx, cy, cz, thick, h, w)
        off = sign * thick * 0.56
        for s in (-1, 1):
            wbox(part(label + " · 金线", bronze_gold), cx + off, cy + s * h * 0.44, cz, 0.005, h * 0.08, w)
            wbox(part(label + " · 青线", cyan), cx + off, cy + s * h * 0.34, cz, 0.004, h * 0.07, w)


def lattice_bay(label, cx, cy, cz, w, h, axis="z", sign=1, doors=True):
    """Authentic Chinese carved wooden door/window bay (隔扇门窗) with kickboard, fine mullions & subtle warm interior."""
    frame = part(label + " · 门窗框", timber)
    stile = part(label + " · 隔扇", lacquer_red)
    mullion = part(label + " · 窗棂", timber)
    gilt = part(label + " · 窗饰", bronze_gold)
    glow = part(label + " · 殿窗暖光", window_warm)

    def box_oriented(b, u, v, n_off, wu, hv, tn):
        if axis == "z":
            wbox(b, cx + u, cy + v, cz + sign * n_off, wu, hv, tn)
        else:
            wbox(b, cx + sign * n_off, cy + v, cz + u, tn, hv, wu)

    # Outer dark timber frame
    box_oriented(frame, 0, 0, 0.0, w, h, 0.022)
    # Recessed warm interior screen (ONLY in upper lattice zone!)
    kick_h = h * (0.34 if doors else 0.16)
    lat_h = h - kick_h - 0.03
    lat_cy = -h * 0.5 + kick_h + lat_h * 0.5 + 0.015
    box_oriented(glow, 0, lat_cy, 0.006, w * 0.84, lat_h * 0.90, 0.008)
    # Solid carved vermilion kickboard (裙板) with recessed dark panel
    box_oriented(stile, 0, -h * 0.5 + kick_h * 0.5 + 0.01, 0.009, w * 0.90, kick_h, 0.012)
    box_oriented(frame, 0, -h * 0.5 + kick_h * 0.5 + 0.01, 0.015, w * 0.74, kick_h * 0.68, 0.006)
    box_oriented(gilt, 0, -h * 0.5 + kick_h * 0.5 + 0.01, 0.017, w * 0.68, kick_h * 0.56, 0.003)

    # Multi-leaf vertical stiles & delicate dense lattice grid (格心)
    leaves = 3 if w > 0.24 else 2
    for i in range(leaves + 1):
        u = -w * 0.45 + i * (w * 0.90 / leaves)
        box_oriented(stile, u, 0, 0.013, 0.014, h * 0.94, 0.010)
    # Horizontal transoms
    for v_pos in (-h * 0.5 + kick_h + 0.015, h * 0.5 - 0.018, lat_cy + lat_h * 0.32):
        box_oriented(stile, 0, v_pos, 0.013, w * 0.92, 0.014, 0.010)
    # Fine wooden lattice muntins over the glowing screen (so it reads as detailed architecture, NOT a glow block!)
    nx_m = max(4, int(w / 0.042))
    ny_m = max(4, int(lat_h / 0.042))
    for i in range(1, nx_m):
        u = -w * 0.42 + i * (w * 0.84 / nx_m)
        box_oriented(mullion, u, lat_cy, 0.013, 0.006, lat_h * 0.92, 0.007)
    for j in range(1, ny_m):
        v = lat_cy - lat_h * 0.45 + j * (lat_h * 0.90 / ny_m)
        box_oriented(mullion, 0, v, 0.013, w * 0.84, 0.006, 0.007)


def bronze_lattice_bay(label, cx, cy, cz, w, h, axis="z", sign=1):
    """High-contrast all-bronze gilded fretwork door/window bay (铜雕隔扇门窗) with deep dark recess,
    carved kickboard (裙板), traditional 回字纹 inner fretwork, and crisp gilded mullions.
    """
    frame = part(label + " · 铜框", bronze_body)
    deep = part(label + " · 暗框", bronze_shadow)
    trim = part(label + " · 铜棂", bronze_gold)
    back = part(label + " · 窗底", sanctuary_dark)

    def box_o(b, u, v, n_off, wu, hv, tn):
        if axis == "z":
            wbox(b, cx + u, cy + v, cz + sign * n_off, wu, hv, tn)
        else:
            wbox(b, cx + sign * n_off, cy + v, cz + u, tn, hv, wu)

    # Outer bronze frame + recessed dark shadow lip + pitch-dark interior behind fretwork
    box_o(frame, 0, 0, 0.0, w, h, 0.024)
    box_o(deep, 0, 0, 0.008, w * 0.92, h * 0.92, 0.012)
    box_o(back, 0, 0.05 * h, 0.012, w * 0.86, h * 0.66, 0.008)

    # Carved bronze kickboard (裙板) with recessed dark molding & gilded relief plaque
    kick_h = h * 0.26
    kick_cy = -h * 0.5 + kick_h * 0.5 + 0.012
    box_o(frame, 0, kick_cy, 0.012, w * 0.90, kick_h, 0.014)
    box_o(deep, 0, kick_cy, 0.018, w * 0.78, kick_h * 0.72, 0.006)
    box_o(trim, 0, kick_cy, 0.021, w * 0.68, kick_h * 0.56, 0.005)

    # Vertical bronze stiles dividing the bay into door leaves
    leaves = 3 if w > 0.28 else 2
    for i in range(leaves + 1):
        u = -w * 0.44 + i * (w * 0.88 / leaves)
        box_o(trim, u, 0, 0.017, 0.014, h * 0.94, 0.012)
    lat_h = h * 0.64
    lat_cy = -h * 0.5 + kick_h + lat_h * 0.5 + 0.022
    for v_pos in (-h * 0.5 + kick_h + 0.018, h * 0.5 - 0.020, lat_cy + lat_h * 0.34):
        box_o(trim, 0, v_pos, 0.017, w * 0.90, 0.014, 0.012)

    # Crisp bright-gold fretwork lattice (格心 + 回字纹) standing out sharply over the dark recess
    leaf_w = (w * 0.88) / leaves
    for li in range(leaves):
        lu = -w * 0.44 + (li + 0.5) * leaf_w
        # Inner rectangular gilded sub-frame (回字纹)
        box_o(trim, lu, lat_cy, 0.017, leaf_w * 0.72, 0.007, 0.008)
        box_o(trim, lu, lat_cy, 0.017, 0.007, lat_h * 0.88, 0.008)
        for dv in (-0.28, 0.28):
            box_o(trim, lu, lat_cy + dv * lat_h, 0.017, leaf_w * 0.72, 0.0065, 0.008)
        for du in (-0.28, 0.28):
            box_o(trim, lu + du * leaf_w, lat_cy, 0.017, 0.0065, lat_h * 0.62, 0.008)


def prayer_ribbon_garland(b, x0, x1, y_rail, z_face, seed_offset=0):
    """Organic overlapping clusters of fluttering crimson prayer ribbons (祈福红丝带)
    draped naturally from the marble balustrade (instead of stiff vertical bars!).
    """
    rr = random.Random(310 + seed_offset)
    span = abs(x1 - x0)
    count = max(6, int(span / 0.019))
    for i in range(count):
        t = (i + 0.15 + 0.7 * rr.random()) / count
        x = x0 + (x1 - x0) * t
        # Soft draped knot at top rail
        knot_r = 0.009 + 0.004 * rr.random()
        wbox(b, x, y_rail + 0.004, z_face + 0.006, knot_r * 1.6, knot_r * 1.2, 0.012)
        # Tapered slightly fluttering silk tail
        length = 0.055 + 0.075 * (rr.random() ** 0.85)
        sway = (rr.random() - 0.5) * 0.026
        out = 0.008 + 0.010 * rr.random()
        w_top = 0.009 + 0.005 * rr.random()
        w_bot = 0.005 + 0.004 * rr.random()
        mid_x = x + sway * 0.45
        mid_y = y_rail - length * 0.5
        mid_z = z_face + out + 0.005 * sin(i * 1.7)
        bot_x = x + sway
        bot_y = y_rail - length
        bot_z = z_face + out * 0.75
        b.face([
            (x - w_top, y_rail, z_face + 0.008),
            (x + w_top, y_rail, z_face + 0.008),
            (mid_x + w_top * 0.85, mid_y, mid_z),
            (mid_x - w_top * 0.85, mid_y, mid_z),
        ])
        b.face([
            (mid_x - w_top * 0.85, mid_y, mid_z),
            (mid_x + w_top * 0.85, mid_y, mid_z),
            (bot_x + w_bot, bot_y, bot_z),
            (bot_x - w_bot, bot_y, bot_z),
        ])


def wind_bell(label, pos, scale=1.0):
    """Hanging golden bronze eave wind-bell (檐角风铃)."""
    b = part(label + " · 风铃", bronze_gold)
    wtube(b, pos, pos + V((0, -0.028 * scale, 0)), 0.003 * scale, n=4)
    wtube(b, pos + V((0, -0.028 * scale, 0)), pos + V((0, -0.068 * scale, 0)), 0.010 * scale, 0.022 * scale, 7)


def golden_gable_pediment(label, cx, cy, cz, w, h, d_depth):
    """Ornate front-facing triangular golden gable pediment (前向歇山山花 + 雕花博风板 + 镂空山花 + 悬鱼)."""
    deep = part(label + " · 山花暗底", bronze_shadow)
    ridge = part(label + " · 古铜脊饰", bronze_gold)
    pans = part(label + " · 鎏金铜瓦", bronze_tile)
    hw = w * 0.5
    hd = d_depth * 0.5
    for sz in (-1, 1):
        z = cz + sz * hd
        # Deeply recessed dark-bronze gable backing for strong carved relief contrast
        deep.face([(cx - hw * 0.88, cy, z), (cx + hw * 0.88, cy, z), (cx, cy + h * 0.90, z)])
        for s in (-1, 1):
            a = V((cx + s * hw, cy - 0.02, z + sz * 0.028))
            top = V((cx, cy + h, z + sz * 0.028))
            wtube(ridge, a, top, 0.025, 0.023, 6)
            wtube(ridge, a + V((0, -0.034, 0)), top + V((0, -0.034, 0)), 0.015, 0.015, 5)
            # Carved filigree beads along the bargeboard (博风雕花)
            for k in range(1, 8):
                bp = a.lerp(top, k / 8)
                wstone(ridge, bp.x, bp.y - 0.020, bp.z + sz * 0.010, 0.012, 0.012, 0.008, 6, 0.02)
            # Upturned scroll-tip bargeboard horn
            wtube(ridge, a, a + V((s * 0.062, 0.065, sz * 0.02)), 0.020, 0.004, 5)
            # Lattice mullions inside the recessed gable triangle (山花透雕)
            for k in range(1, 5):
                t = k / 5
                p_edge = a.lerp(top, t)
                wtube(ridge, p_edge, V((p_edge.x, cy, z + sz * 0.012)), 0.008, n=4)
                if k < 4:
                    wtube(ridge, V((cx, p_edge.y, z + sz * 0.012)), V((p_edge.x, p_edge.y, z + sz * 0.012)), 0.007, n=4)
        # Ornate sculpted cloud-scroll pendant (悬鱼惹草) at the gable apex
        wtube(ridge, (cx, cy + h * 0.92, z + sz * 0.032), (cx, cy + h * 0.50, z + sz * 0.032), 0.018, 0.006, 6)
        wstone(ridge, cx, cy + h * 0.72, z + sz * 0.036, 0.032, 0.044, 0.016, 8, 0.04)
        for s in (-1, 1):
            wstone(ridge, cx + s * 0.048, cy + h * 0.78, z + sz * 0.032, 0.022, 0.018, 0.012, 6, 0.04)
        wtube(ridge, (cx - hw * 0.95, cy, z + sz * 0.022), (cx + hw * 0.95, cy, z + sz * 0.022), 0.018, n=6)

    for s in (-1, 1):
        n_z = max(8, int(d_depth / 0.065))
        for i in range(n_z):
            z0 = cz - hd + i * d_depth / n_z
            z1 = cz - hd + (i + 1) * d_depth / n_z
            for j in range(4):
                v0, v1 = j / 4, (j + 1) / 4
                x0 = cx + s * hw * (1 - v0)
                x1 = cx + s * hw * (1 - v1)
                y0 = cy + h * (0.15 * v0 + 0.85 * v0 ** 1.45)
                y1 = cy + h * (0.15 * v1 + 0.85 * v1 ** 1.45)
                pans.face([(x0, y0, z0), (x0, y0, z1), (x1, y1, z1), (x1, y1, z0)])
                wtube(pans, (x0, y0, z0), (x1, y1, z0), 0.0085, 0.0075, 4)
    wtube(ridge, (cx, cy + h, cz - hd), (cx, cy + h, cz + hd), 0.028, n=6)
    for sz in (-1, 1):
        bpt = V((cx, cy + h, cz + sz * hd * 0.92))
        wtube(ridge, bpt, bpt + V((0, 0.11, sz * 0.022)), 0.026, 0.010, 6)


def golden_spire_finial(label, cx, cy, cz, scale=1.0):
    """Tall multi-tiered gilded bronze pagoda/lotus spire (鎏金宝顶刹尖)."""
    b = part(label + " · 宝刹", bronze_gold)
    s = scale
    tiers = [
        (0.00, 0.06, 0.118, 0.094),
        (0.06, 0.13, 0.096, 0.072),
        (0.13, 0.22, 0.076, 0.044),
        (0.22, 0.30, 0.056, 0.032),
        (0.30, 0.40, 0.038, 0.018),
        (0.40, 0.58, 0.016, 0.004),
    ]
    for y0, y1, r0, r1 in tiers:
        wtube(b, (cx, cy + y0 * s, cz), (cx, cy + y1 * s, cz), r0 * s, r1 * s, 10)
    for ry, rr in [(0.055, 0.112), (0.145, 0.084), (0.245, 0.060), (0.335, 0.042)]:
        wstone(b, cx, cy + ry * s, cz, rr * s, 0.022 * s, rr * s, 10, 0.02)


def xieshan_roof(label, cx, cy, cz, w, d, h, upper=True, glow=True, bells=True, all_gold=False):
    """Authentic Chinese hip-and-gable roof (歇山顶) with deep dark under-eave shadow soffits,
    dense barrel tiles (筒瓦), eave drip discs (瓦当), flying corners (翼角), ridge beasts (走兽),
    hanging wind-bells (风铃), and tightly spaced 3-tier cantilevered dougong brackets.
    """
    pans = part(label + " · 鎏金铜瓦", bronze_tile)
    ridge = part(label + " · 古铜脊饰", bronze_gold)
    wood = part(label + " · 檐口木构", bronze_shadow if all_gold else timber)
    bracket_b = part(label + " · 斗拱", bronze_shadow if all_gold else timber)
    bracket_c = part(label + " · 斗拱彩画", bronze_body if all_gold else blue)
    bracket_g = part(label + " · 斗拱描金", bronze_gold)
    strip = part(label + " · 金檐灯带", eave_glow) if glow else None

    ridge_half_w = w * (0.31 if upper else 0.36)
    for side in (-1, 1):
        for end in (False, True):
            def pt(u, v):
                a = side if end else u
                xw = w * 0.5 * (1 - v) + ridge_half_w * v
                x = cx + a * (w * 0.5 * (1 - 0.36 * v) if end else xw)
                z = cz + (u if end else side) * d * 0.5 * (1 - v)
                upturn = h * 0.28 * (abs(u) ** 4.5) * ((1 - v) ** 1.3)
                y = cy + h * (0.16 * v + 0.84 * (v ** 1.80)) + upturn
                return V((x, y, z))

            n = max(12, int((d if end else w) / 0.062))
            steps_v = 5
            for i in range(n):
                u = i * 2 / n - 1
                du = 2 / n
                for j in range(steps_v):
                    v = j / steps_v
                    dv = 1 / steps_v
                    a, c, e, f = pt(u, v), pt(u + du, v), pt(u + du, v + dv), pt(u, v + dv)
                    pans.face([a, c, e, f] if (not end or j < steps_v - 1) else [a, c, f])
                    if not end or j < steps_v - 1:
                        wtube(pans, a, f, 0.0085, 0.0075, 4)
                    if j == 0:
                        mid_eave = (a + c) * 0.5
                        wtube(wood, a + V((0, -0.015, 0)), c + V((0, -0.015, 0)), 0.016, n=5)
                        wstone(ridge, mid_eave.x, mid_eave.y - 0.005, mid_eave.z, 0.011, 0.011, 0.011, 6, 0.02)
                        if strip is not None and not end:
                            wtube(strip, a + V((0, -0.026, 0)), c + V((0, -0.026, 0)), 0.0048, n=4)
                    if i == 0:
                        wtube(ridge, a, f, 0.020, n=5)
            if not end:
                for sign in (-1, 1):
                    tip = pt(sign, 0)
                    dir_out = V((sign * 0.055, 0.076, side * 0.038))
                    wtube(ridge, tip, tip + dir_out, 0.021, 0.0035, 5)
                    if bells:
                        wind_bell(label, tip + V((sign * 0.02, -0.012, side * 0.015)), scale=0.95)
                    for b_idx in range(4):
                        bp = pt(sign, 0.07 + b_idx * 0.085)
                        wtube(ridge, bp, bp + V((0, 0.036 - b_idx * 0.004, 0)), 0.0095, 0.004, 5)

    if upper:
        wtube(ridge, (cx - ridge_half_w, cy + h, cz), (cx + ridge_half_w, cy + h, cz), 0.030, n=6)
        wbox(pans, cx, cy + h - 0.022, cz, ridge_half_w * 2.02, 0.044, 0.036)
        for s in (-1, 1):
            base = V((cx + s * ridge_half_w * 0.96, cy + h, cz))
            wtube(ridge, base, base + V((s * 0.020, 0.115, 0)), 0.032, 0.012, 6)
            wtube(ridge, base + V((s * 0.014, 0.082, 0)), base + V((-s * 0.028, 0.108, 0)), 0.018, 0.006, 5)

    # Dark recessed soffit + dense cantilevered 3-tier dougong bracket clusters on all 4 sides
    wbox(wood, cx, cy - 0.044, cz, w * 0.80, 0.068, d * 0.74)
    nx_dg = max(6, int(w / 0.17))
    for i in range(-nx_dg // 2, nx_dg // 2 + 1):
        x = cx + i * (w * 0.76 / max(1, nx_dg))
        for sz in (-1, 1):
            z = cz + sz * d * 0.37
            for j, bm in enumerate((bracket_b, bracket_c, bracket_g)):
                wbox(bm, x, cy - 0.115 + j * 0.026, z, 0.042 + j * 0.018, 0.024, 0.064 + j * 0.030)
    nz_dg = max(4, int(d / 0.20))
    for i in range(-nz_dg // 2, nz_dg // 2 + 1):
        z = cz + i * (d * 0.68 / max(1, nz_dg))
        for sx in (-1, 1):
            x = cx + sx * w * 0.39
            for j, bm in enumerate((bracket_b, bracket_c, bracket_g)):
                wbox(bm, x, cy - 0.115 + j * 0.026, z, 0.064 + j * 0.030, 0.024, 0.042 + j * 0.018)


def dragon_column(label, cx, y0, cz, h, r=0.031):
    """Blue-grey carved stone dragon column (青石盘龙柱) with spiral gilded dragon relief rings."""
    wtube(part(label, limestone), (cx, y0, cz), (cx, y0 + 0.045, cz), r * 1.38, r * 1.25, 10)
    wtube(part(label, dragon_blue), (cx, y0 + 0.045, cz), (cx, y0 + h, cz), r, r * 0.94, 12)
    # Spiral carved relief coils wrapping the dragon column
    turns = 3.5
    segs = 26
    for i in range(segs):
        t0, t1 = i / segs, (i + 1) / segs
        a0, a1 = t0 * tau * turns, t1 * tau * turns
        p0 = (cx + (r + 0.005) * cos(a0), y0 + 0.07 + t0 * (h - 0.12), cz + (r + 0.005) * sin(a0))
        p1 = (cx + (r + 0.005) * cos(a1), y0 + 0.07 + t1 * (h - 0.12), cz + (r + 0.005) * sin(a1))
        wtube(part(label + " · 盘龙纹", bronze_gold), p0, p1, 0.0055, n=4)
    for yy in (y0 + 0.055, y0 + h - 0.025):
        wtube(part(label, bronze_gold), (cx, yy, cz), (cx, yy + 0.020, cz), r * 1.12, n=10)


def golden_summit_hall(cx, base_y, cz):
    """High-detail architectural recreation of 老君山金殿 (Three-tier Cross-Gable All-Bronze Golden Hall)."""
    def blk(m, x, y, z, w, h, d):
        wbox(part("金殿", m), cx + x, base_y + y, cz + z, w, h, d)

    def post(m, x, z, y, H, r):
        wtube(part("金殿", m), (cx + x, base_y + y, cz + z), (cx + x, base_y + y + H, cz + z), r, r * 0.94, 10)

    # 1. Heavy stone-masonry cliff bastion & cantilevered white-marble terrace
    blk(bastion_stone, 0, -0.34, 0, 2.86, 0.68, 1.92)
    blk(granite, 0, 0.03, 0, 2.98, 0.06, 2.02)
    blk(limestone, 0, 0.085, 0, 3.06, 0.05, 2.08)
    blk(granite, 0, 0.145, 0, 2.48, 0.07, 1.56)
    blk(limestone, 0, 0.195, 0, 2.54, 0.035, 1.62)

    # Central front stone staircase with carved marble side balustrades
    for i in range(11):
        sy = 0.14 - i * 0.036
        sz = 1.04 + i * 0.046
        blk(granite, 0, sy, sz, 0.72, 0.046, 0.052)
        blk(limestone, 0, sy + 0.014, sz, 0.20, 0.026, 0.056)
        for s in (-1, 1):
            blk(limestone, s * 0.39, sy + 0.06, sz, 0.058, 0.12, 0.056)
            if i in (0, 5, 10):
                post(limestone, s * 0.39, sz, sy + 0.11, 0.12, 0.017)
                wstone(part("金殿", limestone), cx + s * 0.39, base_y + sy + 0.24, cz + sz, 0.020, 0.024, 0.020, 6, 0.02)

    # Carved white-marble balustrade + organic fluttering crimson prayer ribbon garlands!
    ribbons = part("金殿 · 祈福红丝带", ribbon_red)
    for s in (-1, 1):
        for i in range(8):
            x = s * (0.42 + i * 0.152)
            post(limestone, x, 1.00, 0.11, 0.17, 0.017)
            wstone(part("金殿", limestone), cx + x, base_y + 0.29, cz + 1.00, 0.020, 0.024, 0.020, 6, 0.02)
            if i < 7:
                mx = x + s * 0.076
                blk(limestone, mx, 0.25, 1.00, 0.152, 0.020, 0.020)
                blk(granite, mx, 0.175, 1.00, 0.140, 0.10, 0.012)
                prayer_ribbon_garland(
                    ribbons,
                    cx + x + s * 0.012,
                    cx + x + s * 0.140,
                    base_y + 0.258,
                    cz + 1.008,
                    seed_offset=(i + 1) * (17 if s > 0 else 43),
                )
        for i in range(7):
            z = 1.00 - i * 0.32
            post(limestone, s * 1.49, z, 0.11, 0.17, 0.017)
            if i < 6 and i != 1:
                blk(limestone, s * 1.49, 0.25, z - 0.16, 0.020, 0.020, 0.32)
                blk(granite, s * 1.49, 0.175, z - 0.16, 0.012, 0.10, 0.30)

    # 2. All-Gilded Bronze Hall Body (全铜鎏金殿身)
    blk(bronze_body, 0, 0.50, 0, 2.06, 0.58, 1.16)
    # Recessed dark sanctuary doorway + stepped stone threshold + warm distant shrine silhouette inside
    blk(sanctuary_dark, 0, 0.44, 0.55, 0.36, 0.48, 0.16)
    blk(limestone, 0, 0.22, 0.60, 0.40, 0.04, 0.08)
    wbox(part("金殿 · 殿窗暖光", window_warm), cx, base_y + 0.42, cz + 0.48, 0.14, 0.18, 0.02)
    for s in (-1, 1):
        # Carved blue-grey spiral dragon columns flanking the main doorway!
        dragon_column("金殿龙柱", cx + s * 0.35, base_y + 0.21, cz + 0.65, 0.56, r=0.031)
        # Flanking high-contrast gilded bronze lattice doors & windows
        bronze_lattice_bay("金殿前门", cx + s * 0.24, base_y + 0.46, cz + 0.585, 0.16, 0.48, axis="z", sign=1)
        bronze_lattice_bay("金殿前窗", cx + s * 0.57, base_y + 0.46, cz + 0.585, 0.34, 0.48, axis="z", sign=1)
        bronze_lattice_bay("金殿侧翼", cx + s * 0.90, base_y + 0.46, cz + 0.585, 0.26, 0.48, axis="z", sign=1)
    for i in range(-2, 3):
        bronze_lattice_bay("金殿后窗", cx + i * 0.38, base_y + 0.46, cz - 0.585, 0.34, 0.48, axis="z", sign=-1)
    for s in (-1, 1):
        for j in (-1, 0, 1):
            bronze_lattice_bay("金殿侧窗", cx + s * 1.035, base_y + 0.46, cz + j * 0.34, 0.28, 0.48, axis="x", sign=s)

    # Outer gilded bronze colonnade + carved upper architrave lintels
    for x in (-1.06, -0.74, 0.74, 1.06):
        for z in (-0.65, 0.65):
            post(limestone, x, z, 0.21, 0.045, 0.040)
            post(bronze_gold, x, z, 0.255, 0.55, 0.028)
    for sx in (-1.06, 1.06):
        for z in (-0.22, 0.22):
            post(limestone, sx, z, 0.21, 0.045, 0.040)
            post(bronze_gold, sx, z, 0.255, 0.55, 0.028)
    blk(bronze_shadow, 0, 0.77, 0.65, 2.18, 0.055, 0.060)
    blk(bronze_gold, 0, 0.73, 0.65, 2.18, 0.032, 0.055)
    blk(bronze_gold, 0, 0.76, -0.65, 2.18, 0.065, 0.055)

    # Lower blue lintel plaque cleanly positioned BELOW Tier 1 eave with zero clipping ("太清殿")
    blk(plaque_blue, 0, 0.675, 0.675, 0.48, 0.115, 0.022)
    for s in (-1, 1):
        blk(bronze_gold, 0, 0.675 + s * 0.056, 0.688, 0.50, 0.011, 0.014)
        blk(bronze_gold, s * 0.24, 0.675, 0.688, 0.011, 0.115, 0.014)
    lettering("金殿下匾", cx, base_y + 0.675, cz + 0.695, 0.40, 0.092, "殿清太", bronze_gold)

    # 3. TIER 1: Wide Lower Gilded Eave + Projecting Central Porch Eave (下层重檐 + 前出抱厦)
    xieshan_roof("金殿 · 一层主檐", cx, base_y + 0.89, cz, 2.98, 1.90, 0.28, upper=False, glow=True, bells=True, all_gold=True)
    xieshan_roof("金殿 · 一层抱厦", cx, base_y + 0.94, cz + 0.12, 1.72, 2.04, 0.24, upper=False, glow=True, bells=True, all_gold=True)

    # 4. TIER 2: Detailed Middle Clerestory (recessed dark frieze + columns + carved panels, NOT a flat box!)
    blk(bronze_shadow, 0, 1.18, 0, 1.72, 0.30, 1.08)
    blk(bronze_body, 0, 1.18, 0, 1.66, 0.26, 1.02)
    for s in (-1, 1):
        for i in (-3, -2, -1, 1, 2, 3):
            post(bronze_gold, i * 0.26, s * 0.54, 1.02, 0.31, 0.019)
        bronze_lattice_bay("金殿二层窗", cx + s * 0.54, base_y + 1.18, cz + 0.525, 0.38, 0.22, axis="z", sign=1)
        bronze_lattice_bay("金殿二层后", cx + s * 0.54, base_y + 1.18, cz - 0.525, 0.38, 0.22, axis="z", sign=-1)
    # Iconic royal-blue "殿金" ("金殿") plaque prominently centered between Tier 1 & Tier 2 eaves!
    blk(plaque_blue, 0, 1.20, 0.60, 0.64, 0.185, 0.028)
    for s in (-1, 1):
        blk(bronze_gold, 0, 1.20 + s * 0.092, 0.616, 0.66, 0.015, 0.016)
        blk(bronze_gold, s * 0.32, 1.20, 0.616, 0.015, 0.185, 0.016)
    lettering("金殿正匾", cx, base_y + 1.20, cz + 0.626, 0.54, 0.155, "殿金", bronze_gold)

    xieshan_roof("金殿 · 二层主檐", cx, base_y + 1.35, cz, 2.44, 1.56, 0.28, upper=False, glow=True, bells=True, all_gold=True)
    xieshan_roof("金殿 · 二层抱厦", cx, base_y + 1.39, cz + 0.08, 1.38, 1.72, 0.24, upper=False, glow=True, bells=True, all_gold=True)

    # 5. TIER 3: Detailed Top Clerestory + Cross-Gable Roof + Ornate Gable Pediment + Tall Golden Spire!
    blk(bronze_shadow, 0, 1.60, 0, 1.26, 0.26, 0.86)
    for s in (-1, 1):
        for i in (-2, -1, 0, 1, 2):
            post(bronze_gold, i * 0.28, s * 0.44, 1.46, 0.27, 0.017)
        bronze_lattice_bay("金殿三层窗", cx, base_y + 1.60, cz + s * 0.435, 0.88, 0.18, axis="z", sign=s)
    xieshan_roof("金殿 · 顶层主檐", cx, base_y + 1.75, cz, 1.90, 1.30, 0.34, upper=True, glow=True, bells=True, all_gold=True)
    golden_gable_pediment("金殿 · 山花", cx, base_y + 1.82, cz, 1.14, 0.36, 1.18)
    golden_spire_finial("金殿", cx, base_y + 2.17, cz, scale=0.92)


def summit_hall_flank(label, cx, base_y, cz, scale=1.0):
    """Matching all-bronze two-story gilded summit pavilion (亮宝台 / 玉皇顶) with
    stone-masonry cliff bastion, marble railing + crimson prayer ribbons, hanging
    wind-bells, and tall golden spire finial.
    """
    s = scale

    def blk(m, x, y, z, w, h, d):
        wbox(part(label, m), cx + x * s, base_y + y * s, cz + z * s, w * s, h * s, d * s)

    def post(m, x, z, y, H, r):
        wtube(part(label, m), (cx + x * s, base_y + y * s, cz + z * s), (cx + x * s, base_y + (y + H) * s, cz + z * s), r * s, r * 0.94 * s, 9)

    blk(bastion_stone, 0, -0.52, 0, 1.46, 1.04, 1.38)
    blk(bastion_stone, 0, -0.14, 0, 1.54, 0.28, 1.46)
    blk(granite, 0, 0.03, 0, 1.58, 0.06, 1.50)
    blk(limestone, 0, 0.075, 0, 1.62, 0.035, 1.54)

    ribbons = part(label + " · 祈福红丝带", ribbon_red)
    for side in (-1, 1):
        has_exit = side*cx < 0 or cx>0
        for i in range(-3, 4):
            post(limestone, i * 0.24, side * 0.72, 0.09, 0.14, 0.015)
            if i or not has_exit:
                post(limestone, side * 0.76, i * 0.22, 0.09, 0.14, 0.015)
        blk(limestone, 0, 0.20, side * 0.72, 1.52, 0.018, 0.018)
        if has_exit:
            for direction in (-1,1):
                blk(limestone,side*.76,.20,direction*.47,.018,.018,.50)
        else:
            blk(limestone,side*.76,.20,0,.018,.018,1.44)
        if side == 1:
            prayer_ribbon_garland(
                ribbons,
                cx - 0.68 * s,
                cx + 0.68 * s,
                base_y + 0.21 * s,
                cz + 0.73 * s,
                seed_offset=round(cx * 100),
            )
        for sx in (-1, 1):
            px, pz = cx + sx * 0.76 * s, cz + side * 0.72 * s
            wtube(part(label + " · 灯柱", bronze_body), (px, base_y + 0.23 * s, pz), (px, base_y + 0.34 * s, pz), 0.011 * s, n=5)
            wtube(part(label + " · 灯芯", lantern_core), (px, base_y + 0.34 * s, pz), (px, base_y + 0.40 * s, pz), 0.021 * s, 0.023 * s, 6)
            wtube(part(label + " · 灯帽", bronze_gold), (px, base_y + 0.40 * s, pz), (px, base_y + 0.45 * s, pz), 0.032 * s, 0.005 * s, 6)

    # All-bronze hall core + 4-sided bronze fretwork bays
    blk(bronze_body, 0, 0.35, 0, 1.02, 0.46, 0.94)
    for sz in (-1, 1):
        for i in (-1, 0, 1):
            bronze_lattice_bay(label, cx + i * 0.30 * s, base_y + 0.35 * s, cz + sz * 0.475 * s, 0.26 * s, 0.38 * s, axis="z", sign=sz)
    for sx in (-1, 1):
        for j in (-1, 0, 1):
            bronze_lattice_bay(label + "侧", cx + sx * 0.515 * s, base_y + 0.35 * s, cz + j * 0.28 * s, 0.24 * s, 0.38 * s, axis="x", sign=sx)

    for ix in (-0.58, -0.20, 0.20, 0.58):
        for iz in (-0.54, 0.54):
            post(limestone, ix, iz, 0.095, 0.045, 0.036)
            post(bronze_gold, ix, iz, 0.14, 0.46, 0.023)
    for sx in (-0.58, 0.58):
        for iz in (-0.18, 0.18):
            post(limestone, sx, iz, 0.095, 0.045, 0.036)
            post(bronze_gold, sx, iz, 0.14, 0.46, 0.023)

    # Double-eave gilded roofs + hanging wind-bells + golden spire
    xieshan_roof(label + " · 下檐", cx, base_y + 0.66 * s, cz, 1.66 * s, 1.56 * s, 0.24 * s, upper=False, glow=True, bells=True, all_gold=True)
    blk(bronze_body, 0, 0.94, 0, 0.78, 0.28, 0.72)
    xieshan_roof(label + " · 上檐", cx, base_y + 1.13 * s, cz, 1.36 * s, 1.26 * s, 0.32 * s, upper=True, glow=True, bells=True, all_gold=True)
    golden_gable_pediment(label + " · 山花", cx, base_y + 1.19 * s, cz, 0.78 * s, 0.24 * s, 0.86 * s)
    golden_spire_finial(label, cx, base_y + 1.43 * s, cz, scale=0.62 * s)


def skybridge(label, p0, p1, p2, p3, y0, y1, arch_lift):
    """Weathered grey-granite arched mountain skybridge with carved stone balusters."""
    def plan(t):
        a = 1 - t
        x = a ** 3 * p0[0] + 3 * a * a * t * p1[0] + 3 * a * t * t * p2[0] + t ** 3 * p3[0]
        z = a ** 3 * p0[1] + 3 * a * a * t * p1[1] + 3 * a * t * t * p2[1] + t ** 3 * p3[1]
        return x, z

    def level(t):
        return y0 * (1 - t) + y1 * t + arch_lift * sin(pi * t)

    def soffit(t):
        return level(t) - 0.14 - 0.56 * (2 * t - 1) ** 2

    def pt(t, w, y):
        x, z = plan(t)
        ax, az = plan(max(0, t - 0.002))
        bx, bz = plan(min(1, t + 0.002))
        L = max(1e-5, sqrt((bx - ax) ** 2 + (bz - az) ** 2))
        nx, nz = -(bz - az) / L, (bx - ax) / L
        return V((x + w * nx, y, z + w * nz))

    def span(mat, a, b, width, top_fn, bot_fn):
        pts = [pt(t, w, fn(t)) for fn in (top_fn, bot_fn) for w in (-width, width) for t in (a, b)]
        for f in [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]:
            mat.face([pts[idx] for idx in f])

    arch_b = part(label + " · 石拱券", granite)
    deck_b = part(label + " · 石阶", stepstone)
    rail_b = part(label + " · 石栏", limestone)
    cap_b = part(label + " · 柱头", bronze_gold)

    segs = 32
    for i in range(segs):
        a, b = i / segs, (i + 1) / segs
        span(deck_b, a, b, 0.132, level, lambda t: level(t) - 0.048)
        span(arch_b, a, b, 0.128, lambda t: soffit(t) + 0.095, soffit)
        ym = level((a + b) * 0.5)
        span(deck_b, a, b, 0.145, lambda t: ym + 0.010, lambda t: ym - 0.028)
        if i % 4 == 0 or i < 3 or i > segs - 4:
            span(arch_b, a, b, 0.11, lambda t: level(t) - 0.028, lambda t: soffit(t) + 0.075)
        for s in (-1, 1):
            for w, dy, r, m in [(0.135, 0.035, 0.009, rail_b), (0.135, 0.118, 0.011, rail_b)]:
                wtube(m, pt(a, w * s, level(a) + dy), pt(b, w * s, level(b) + dy), r, n=5)
            if i % 2 == 0:
                wtube(rail_b, pt(a, 0.135 * s, level(a) + 0.018), pt(a, 0.135 * s, level(a) + 0.12), 0.007, n=5)

    for i in range(7):
        t = i / 6
        for s in (-1, 1):
            base = pt(t, s * 0.135, level(t))
            wtube(rail_b, base, base + V((0, 0.148, 0)), 0.017, 0.015, 6)
            wtube(cap_b, base + V((0, 0.148, 0)), base + V((0, 0.172, 0)), 0.019, 0.008, 6)
            if i in (2, 4):
                wtube(part(label + " · 灯柱", lacquer_red), base + V((0, 0.17, 0)), base + V((0, 0.26, 0)), 0.008, n=5)
                wtube(part(label + " · 灯芯", lantern_core), base + V((0, 0.26, 0)), base + V((0, 0.32, 0)), 0.019, 0.021, 6)
                wtube(part(label + " · 灯檐", bronze_gold), base + V((0, 0.32, 0)), base + V((0, 0.365, 0)), 0.032, 0.004, 6)


exec(Path(__file__).with_name("laojun_lions.py").read_text())


def marble_lion(label, cx, base_y, cz, facing_sign=1, male=True, scale=1.0):
    s = scale
    # 1. Carved Lotus-Petal Sumeru Pedestal (汉白玉莲瓣须弥座)
    ped = part(label + " · 须弥座", hanbaiyu)
    ped_trim = part(label + " · 须弥束腰", granite)
    wbox(ped_trim, cx, base_y + 0.035 * s, cz, 0.60 * s, 0.07 * s, 0.76 * s)
    wbox(ped, cx, base_y + 0.10 * s, cz, 0.56 * s, 0.06 * s, 0.72 * s)
    wbox(ped_trim, cx, base_y + 0.19 * s, cz, 0.46 * s, 0.12 * s, 0.62 * s)
    # Two courses of curved overlapping lotus leaves carved into the waist.
    for axis in (0,1):
        for side in (-1,1):
            for k in range(-2-axis,3+axis):
                for scale_y in (-1,1):
                    def petal(a,t):
                        along=(k*.092+.051*a*(.84+.16*sin(pi*t)))*s
                        offset=(.31 if not axis else .23)+.004+.022*sin(pi*t)*(1-a*a)
                        y=base_y+(.19+scale_y*(.062-t*(.056-.034*a*a)))*s
                        return (cx+along,y,cz+side*offset*s) if not axis else (cx+side*offset*s,y,cz+along)
                    for j in range(6):
                        a,b=j/3-1,(j+1)/3-1
                        for t in (0,.333,.666):
                            ped.face([petal(a,t),petal(b,t),petal(b,t+.334),petal(a,t+.334)])
    for y in (.137,.246):
        wbox(ped,cx,base_y+y*s,cz,.532*s,.022*s,.69*s)
    wbox(ped, cx, base_y + 0.28 * s, cz, 0.54 * s, 0.05 * s, 0.68 * s)

    carve_guardian(label, cx, base_y, cz, facing_sign, male, s)
    # Preserve the seeded foreground pines and rock placement. The original
    # pair used 121 draws per guardian from the shared stone generator.
    for _ in range(121):
        R()


def gate_terrace_and_lions():
    cz = -0.55
    base_y = -1.39

    # 1. Grand White-Marble Ceremonial Terrace & Wide Sweeping Staircase
    for i in range(-8, 9):
        for j in range(-2, 2):
            wbox(part("南天门 · 铺地", granite), i * 0.38, base_y - 0.18, cz + j * 0.34, 0.375, 0.36, 0.335)
    wbox(part("南天门 · 汉白玉台缘", hanbaiyu), 0, base_y - 0.02, cz + 0.56, 6.20, 0.08, 0.14)
    # Stone-masonry cheek piers flanking the wide staircase
    for s in (-1, 1):
        wbox(part("南天门 · 石阶台基", bastion_stone), s * 2.38, base_y - 0.34, cz + 1.03, 1.44, 0.68, 1.24)
    for j in range(10):
        sy = base_y - 0.16 - j * 0.042
        sz = cz + 0.58 + j * 0.115
        wbox(part("南天门 · 踏步", granite), 0, sy, sz, 3.05, 0.36, 0.12)
        for s in (-1, 1):
            wbox(part("南天门 · 护阶石", hanbaiyu), s * 1.58, sy + 0.11, sz, 0.15, 0.46, 0.128)
            if j in (0, 4, 9):
                wtube(part("南天门 · 望柱", hanbaiyu), (s * 1.58, sy + 0.315, sz), (s * 1.58, sy + 0.49, sz), 0.032, 0.028, 10)
                wstone(part("南天门 · 望柱", hanbaiyu), s * 1.58, sy + 0.51, sz, 0.036, 0.042, 0.036, 8, 0.02)

    for s in (-1, 1):
        for k in range(5):
            bx = s * (1.82 + k * 0.30)
            wtube(part("南天门 · 汉白玉栏杆", hanbaiyu), (bx, base_y + 0.02, cz + 0.56), (bx, base_y + 0.26, cz + 0.56), 0.026, 0.022, 8)
            wstone(part("南天门 · 汉白玉栏杆", hanbaiyu), bx, base_y + 0.28, cz + 0.56, 0.028, 0.032, 0.028, 6, 0.02)
            if k < 4:
                mx = bx + s * 0.15
                wbox(part("南天门 · 汉白玉栏杆", hanbaiyu), mx, base_y + 0.22, cz + 0.56, 0.30, 0.028, 0.032)
                wbox(part("南天门 · 汉白玉栏杆", granite), mx, base_y + 0.12, cz + 0.56, 0.27, 0.14, 0.018)

    relief_ramp(base_y,cz)
    # Coped abutments and continuous sloping rail alongside the central steps.
    for side in (-1,1):
        wbox(part("南天门 · 压顶", granite),side*2.38,base_y-.005,cz+1.04,1.48,.054,1.28)
        for k in range(10):
            a=(side*1.58,base_y+.295-.042*k,cz+.58+.115*k)
            if k<9:
                wtube(part("南天门 · 扶栏",limestone),a,(a[0],a[1]-.042,a[2]+.115),.024,n=8)
            if k not in (0,4,9):
                wtube(part("南天门 · 护栏",granite),a,(a[0],a[1]-.13,a[2]),.013,n=6)

    # Paired guardians flank the main stair.
    marble_lion("汉白玉石狮 · 左", -2.18, base_y, cz + 1.18, facing_sign=-1, male=False, scale=1.22)
    marble_lion("汉白玉石狮 · 右", 2.18, base_y, cz + 1.18, facing_sign=1, male=True, scale=1.22)


exec(Path(__file__).with_name("laojun_gate.py").read_text())
exec(Path(__file__).with_name("laojun_relief.py").read_text())
exec(Path(__file__).with_name("laojun_court.py").read_text())


def spray(p, u, tone, count=7):
    side = u.cross(V((0, 1, 0.1))).normalized()
    roll = R() - 0.5
    side = (side + V((0, roll * 2, 0))).normalized()
    for j in range(count):
        v = j / (count - 1)
        t = p + u * v
        direction = (u.normalized() * (0.45 + 0.6 * v) + side * (-1 if j % 2 else 1) + V((0, R() * 0.8 - 0.36, 0))).normalized()
        length = (0.055 + R() * 0.042) * (1 - 0.26 * v)
        vein = direction * length
        width = direction.cross(V((0, 1, roll))).normalized() * length * (0.23 + R() * 0.08)
        tip = t + vein
        mid = t + vein * 0.49
        m = leafmats[min(5, max(0, tone + rng.choice([-1, 0, 0, 1])))]
        part("细叶", m).face([t, mid - width, tip, mid + width])


def crown(x, y, z, r, hue, count):
    for _ in range(count // 7):
        a = R() * tau
        origin = V((x, y, z)) + V((cos(a), R() - 0.55, sin(a))) * r * R() * 0.71
        spray(origin, V((cos(a), 0.85 * R(), sin(a))) * r * 0.55, hue)


exec(Path(__file__).with_name("conifers.py").read_text())


def pine_tree(x, base_y, z, h, lean_x, kind="grove", clear=None):
    seed = round(x * 91 + z * 43 + h * 100)
    conifer(x, base_y, z, h, kind, seed, lean_x, clear)


def build_ridge():
    """Load-bearing mountain mesh with planted ledges and cut paths."""
    nx, nd = 352, 216
    x = np.linspace(-4.84, 4.84, nx + 1)
    d = np.linspace(2.65, 8.35, nd + 1)
    X, D = np.meshgrid(x, d)
    gen = np.random.default_rng(947)
    U = gen.random

    def band(n):
        rows = gen.standard_normal((n, n * 2))
        rows = np.array([np.interp(x, np.linspace(x[0], x[-1], len(row)), row) for row in rows])
        return np.array([np.interp(d, np.linspace(d[0], d[-1], n), row) for row in rows.T]).T

    def smooth(v):
        t = np.clip(v, 0, 1)
        return t * t * (3 - 2 * t)

    h, seats, trail, broad, medium, fine, joint = sculpt(X,D,band,smooth)
    dz, dx = np.gradient(h, d, x)
    slope = np.hypot(dx, dz)
    # Rock grain and iron staining follow the bedding planes. Occlusion
    # from surrounding high points darkens the cut gullies and roots.
    rock_exposure = smooth((slope + .32*medium - .56)/1.73)
    lichen = np.array([.085,.159,.048])*(1+.165*medium+.13*fine)[:,:,None]
    layers = np.sin(17*h+4.8*X-3*D+.51*broad)
    stone_colour = np.array([.295,.284,.261])*(1+.13*broad+.13*medium+.06*layers)[:,:,None]
    c = lichen+(stone_colour-lichen)*rock_exposure[:,:,None]
    shadow = np.zeros_like(h)
    for j in (2,6,14):
        for axis in (0,1):
            shadow+=np.maximum(0,np.roll(h,j,axis)+np.roll(h,-j,axis)-2*h)/j
    c*=np.exp(-shadow*1.38-.34*joint)[:,:,None]
    # Non-planar vertical rock faces. Keep foundations, the stair corridor
    # and the glass perimeter fixed, independent of displacement.
    mask=(1-seats)*(1-trail)*smooth((slope-1)/3)*smooth((h+1.9)/.6)*smooth((4.82-abs(X))/.21)*smooth((8.35-D)/.25)
    offset=mask*(.038*np.sin(11*h+3.6*D-2*X+.4*medium)+.016*np.sin(h*34+X*9))
    VX=X+offset*dx/(.1+slope)
    VD=D+offset*dz/(.1+slope)

    data = bpy.data.meshes.new("老君山 · 峰林")
    vertices = np.stack([VX, VD, h], axis=-1).reshape(-1, 3).tolist()
    colors = np.clip(c.reshape(-1, 3), 0, 1).tolist()
    faces = []
    stride = nx + 1
    for j in range(nd):
        for i in range(nx):
            k = j * stride + i
            faces.extend([(k, k + 1, k + stride), (k + stride, k + 1, k + stride + 1)])
    ring = (
        list(range(stride))
        + [j * stride + nx for j in range(1, nd + 1)]
        + [nd * stride + i for i in reversed(range(nx))]
        + [j * stride for j in reversed(range(1, nd))]
    )
    first = len(vertices)
    for k in ring:
        vertices.append([*vertices[k][:2], -2.68])
        colors.append([0.016, 0.013, 0.010])
    for i, k in enumerate(ring):
        faces.append((ring[i - 1], first + (i - 1) % len(ring), first + i, k))

    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new("老君山 · 十里画屏峰林", data)
    bpy.context.collection.objects.link(obj)

    uv = data.uv_layers.new()
    coords = np.asarray(vertices)
    uvdata = []
    for face in data.polygons:
        axis = int(np.argmax(np.abs(face.normal)))
        a, b = ((1, 2), (0, 2), (0, 1))[axis]
        for k in face.vertices:
            pt = coords[k]
            uvdata.extend(((pt[a] + 0.12 * pt[b]) * 0.62, (pt[b] - 0.12 * pt[a]) * 0.62))
    uv.data.foreach_set("uv", np.asarray(uvdata, dtype="f"))

    cliff_material = material("山体岩层", (1, 1, 1), 0.94)
    ctex = cliff_material.node_tree.nodes.new("ShaderNodeTexImage")
    ctex.image = bpy.data.images.load(str(root / "modeling/cliff.png"))
    ctex.image.pack()
    cliff_material.node_tree.links.new(
        ctex.outputs["Color"], cliff_material.node_tree.nodes["Principled BSDF"].inputs["Base Color"]
    )
    data.materials.append(cliff_material)

    colors = np.clip(np.array(colors) * [3.85, 4.10, 4.40], 0, 1)
    rgba = np.column_stack((colors, np.ones(len(colors)))).astype("f")
    data.color_attributes.new(name="坡面", type="FLOAT_COLOR", domain="POINT").data.foreach_set("color", rgba.ravel())
    data.polygons.foreach_set("use_smooth", [True] * len(faces))

    walkways()

    # Valley stone arch bridge behind 南天门
    bridge_b = part("山谷石桥", stepstone)
    rail_b = part("石桥望柱", granite)
    cope_b = part("石桥压顶", limestone)

    def bdeck(u):
        return -1.39 + 0.29 * u + 0.16 * sin(pi * u)

    def barch(u):
        return -2.10 + 0.29 * u + 0.62 * sqrt(max(0, 1 - (2 * u - 1) ** 2))

    for i in range(28):
        u, v = i / 28, (i + 1) / 28
        za, zb = -(1.15 + 1.80 * u), -(1.15 + 1.80 * v)
        for side in (-1, 1):
            rx = side * 0.24
            bridge_b.face([(rx, barch(u), za), (rx, barch(v), zb), (rx, bdeck(v), zb), (rx, bdeck(u), za)])
            if i % 4 == 0 or i == 27:
                q = v if i == 27 else u
                zq = -(1.15 + 1.80 * q)
                yq = bdeck(q)
                wbox(rail_b, rx, yq + 0.09, zq, 0.036, 0.18, 0.036)
                wbox(cope_b, rx, yq + 0.19, zq, 0.048, 0.025, 0.048)
            for ht in (0.065, 0.15):
                wtube(rail_b, (rx, bdeck(u) + ht, za), (rx, bdeck(v) + ht, zb), 0.011, n=5)
        bridge_b.face([(-0.24, barch(u), za), (0.24, barch(u), za), (0.24, barch(v), zb), (-0.24, barch(v), zb)])
        for side in (-1, 1):
            (rail_b if i % 5 == 0 else bridge_b).face([(0, bdeck(u), za), (0.25 * side, bdeck(u), za), (0.25 * side, bdeck(v), zb), (0, bdeck(v), zb)])
    for z0, top in [(-1.14, -1.39), (-2.95, -1.10)]:
        wbox(bridge_b, 0, (top - 2.30) * 0.5, z0, 0.58, top + 2.30, 0.20)

    # Root seedlings in the displaced rock vertices. Give the taller firs
    # separate pockets away from the stairs, summit platforms and bridges.
    occupied = np.zeros_like(h, dtype=bool)
    for _ in range(25700):
        i, j = gen.integers(6, nx - 6), gen.integers(6, nd - 6)
        if (
            seats[j, i] > .02
            or (d[j] > 5.3 and abs(x[i]) < .51)
            or (slope[j, i] > .93 and medium[j,i] < -.43)
            or trail[j, i] > 0.32
            or h[j, i] < -1.62
            or slope[j, i] > 2.67
            or h[j, i] > 2.47
        ):
            continue
        a = tau * U()
        size = (0.063 + U() ** 1.65 * 0.179) * (1.20 - 0.34 * min(1, max(0, h[j, i] / 2.0)))
        foot = V((VX[j,i], h[j, i] - 0.025, -VD[j,i]))
        form, age = gen.integers(0, 2, 2)
        variant = int((form + i + j) % 3)
        tall = (
            age and size > .146 and slope[j,i] < 1.65
            and not occupied[j,i] and abs(VX[j,i]) < 4.46
            and trail[j-5:j+6,i-5:i+6].max() < .08
            and seats[j-5:j+6,i-5:i+6].max() < .03
        )
        if tall:
            occupied[j-5:j+6,i-5:i+6] = True
        mountain_shoot(foot, size * (1.62 if tall else 1.12), a, variant, young=not tall)

    cliff_fins(cliff_material)

    # Pin individual pines to the actual rock mesh instead of fixed altitudes.
    for px,pd,height,lean in [(-3.79,6.8,.65,-.22),(-2.39,7.28,.48,-.37),
            (3.33,7.24,.61,-.28),(3.96,5.78,.63,.31),
            (-3.37,4.2,.47,-.44),(2.42,4.58,.41,.29),(-.83,5.09,.38,-.28)]:
        i,j=np.argmin(abs(x-px)),np.argmin(abs(d-pd))
        pine_tree(VX[j,i],h[j,i]-.05,-VD[j,i],height,lean)

    # Creek boulders
    for _ in range(300):
        px = U() * 5.8 - 2.9
        pd = 1.15 + U() * 1.75
        rw = 0.04 + U() ** 2 * 0.11
        bank_y = -2.33 + (2 + pd / 1.5) * (0.069 + 0.092 * (1 - exp(-0.54 * (px - 0.52) ** 2)))
        wstone(part("溪谷砾石", rock if U() < 0.5 else charcoal), px, bank_y + 0.012, -pd, rw, rw * 0.62, rw * 0.85, 7, 0.32)
        if abs(px) > 0.55 and U() < 0.28:
            crown(px, bank_y + 0.04, -pd, 0.13, 2, 42)


# === Assemble the complete Laojun Mountain scene ===
build_ridge()
golden_summit_hall(0.0, 2.08, -6.95)
summit_hall_flank("亮宝台", -2.78, 1.50, -5.35, scale=0.96)
summit_hall_flank("玉皇顶", 2.82, 1.40, -5.50, scale=0.94)

skybridge("西天桥", (-1.30, -6.58), (-1.68, -5.78), (-1.94, -5.45), (-2.12, -5.36), 2.15, 1.58, 0.30)
skybridge("东天桥", (1.30, -6.58), (1.70, -5.82), (1.96, -5.55), (2.16, -5.50), 2.15, 1.48, 0.30)

nantianmen_archway()

# Flanking cliffs and pines, pulled back behind the stair landing
for s in (-1, 1):
    for i in range(24):
        pz = -2.3 + R() * 2.80
        px = s * (3.10 + R() * 1.38)
        ry = 0.44 + (1.6 - pz) * R() * 0.36
        if s > 0 and pz > 0.3:
            ry = min(0.45, ry)
        wstone(part("峰石", rock), px, -1.85, pz, 0.46, ry, 0.54, 14, 0.34)

# Check each lower bough against the actual stone surface in Blender space.
stones = part("峰石", rock)
outcrops = BVHTree.FromPolygons(stones.xyz, stones.faces)


def clears_stone(point, radius):
    x, d, y = garden_position(point)
    hit = outcrops.ray_cast((x, d, 5), (0, 0, -1))[0]
    return hit is None or y - radius > hit.z + .018


for s in (-1, 1):
    pine_tree(s * 3.85, -1.62, -0.55, 3.25 if s < 0 else 3.00, -s * 0.10, "cedar", clears_stone)
    pine_tree(s * 4.05, -1.55, -1.95, 2.85, -s * 0.08, "spire", clears_stone)
    pine_tree(s * 3.65, -1.94, 0.95, 1.85 if s < 0 else 1.55, -s * 0.12, "pine", clears_stone)

forecourt()


# Finalize coloured trunks and clip rock solids cleanly inside the glass.
for (name, m), b in batches.items():
    obj = b.finish(name, m)
    if any(tok in name for tok in ("楹柱", "抱鼓石", "柱箍", "望柱", "龙柱")):
        obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    if m == woodland:
        finish_wood(obj, b)
    if name in ("峰石", "苔石", "池岸", "火山石", "溪谷砾石"):
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=1e-5)
        for axis, limit, sign in [(2, -2.735, 1), (0, -4.96, 1), (0, 4.96, -1), (1, -2.96, 1), (1, 8.46, -1)]:
            if all((v.co[axis] - limit) * sign >= 0 for v in bm.verts):
                continue
            normal = V((0, 0, 0))
            normal[axis] = sign
            plane = V((0, 0, 0))
            plane[axis] = limit
            res = bmesh.ops.bisect_plane(
                bm,
                geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
                plane_co=plane,
                plane_no=normal,
                clear_inner=True,
                dist=1e-6,
            )
            edges = [e for e in res["geom_cut"] if isinstance(e, bmesh.types.BMEdge) and e.is_boundary]
            if edges:
                bmesh.ops.holes_fill(bm, edges=edges, sides=0)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))

link_needles("老君山松柏")


def inside_tank(point):
    x, d, y = point
    return abs(x) <= 5 and -3 <= d <= 8.5 and -2.79 <= y < 5.14


for obj in bpy.context.scene.objects:
    if obj.type != "MESH":
        continue
    transform = obj.matrix_world
    if all(inside_tank(transform @ V(corner)) for corner in obj.bound_box):
        continue
    # A rotated twig's box can graze the glass while the needles clear it.
    for vertex in obj.data.vertices:
        point = transform @ vertex.co
        assert inside_tank(point), (obj.name, tuple(point))

# By default a one-step Blender rebuild updates the runtime GLB. The
# two-stage release build compresses a private export before publishing.
import sys
output = root / "public/laojunshan.glb"
if "--" in sys.argv and "--staging" in sys.argv[sys.argv.index("--")+1:]:
    output = root / ".local-artifacts/laojunshan.raw.glb"
    output.parent.mkdir(exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(root / "modeling/Laojunshan.blend"), compress=True)
bpy.ops.export_scene.gltf(
    filepath=str(output),
    export_format="GLB",
    export_gpu_instances=True,
    export_vertex_color="ACTIVE",
    export_yup=True,
    export_image_format="AUTO",
)
print("Exported Laojunshan.blend and",output)
