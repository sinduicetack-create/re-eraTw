"""因幡てゐ（帝）BOSS 像素圖集。

做法同紅美鈴：Codex 的體素工具（build-sprite-atlases.py，不修改）＋ sprite_rig 的六關鍵骨架，
頭部用手繪 42 x 43 正臉（stage2/draw-tewi-head.py）投影到圓頭前側，耳朵、後腦、洋裝以體素塑形。
全年齡、孩童外貌：及膝的粉紅洋裝、赤腳、胡蘿蔔項鍊，沒有任何性感化的造型。

輸出（dist/assets）：tewi-attack.png（24 欄 x 9 列）、tewi-attack-upper.png、tewi-movement.png、
tewi-idle-blink.png、tewi-portrait.png、tewi-talk-B.png、tewi-poses.js；另補 reisen-talk-B.png（符卡字幕近景）。
欄位：carrot 0-5（投胡蘿蔔）、summon 6-11（召喚兔群）、hop 12-17（蹲跳）、hurt 18-23（受身 >_<）。
"""
import json
import math
import runpy
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))
from sprite_rig import Pose  # noqa: E402

B = runpy.run_path(str(ROOT / "build-sprite-atlases.py"))
Sculpt, X, Y, Z = (B[k] for k in ("Sculpt", "X", "Y", "Z"))
SIZE = B["SIZE"]
ASSETS = ROOT / "dist" / "assets"
STUDIO = ROOT / "character-sprites"
HEAD = runpy.run_path(str(HERE / "draw-tewi-head.py"))["head"]

SKIN = "#ffe0cb"
HAIR, HAIR_DARK, HAIR_LIGHT = "#34303f", "#1f1b29", "#5b5570"
EAR, EAR_IN, EAR_SHADE = "#fbf6f8", "#f3b3c4", "#ddd2dc"
DRESS, DRESS_SHADE, DRESS_LIGHT, TRIM = "#f59ab8", "#d9729a", "#ffc4d6", "#e0475f"
CARROT, CARROT_DARK, LEAF = "#ff9a3c", "#d8661f", "#5cbf5a"
INK = "#4a314c"

# 動作欄位：(clip, sprite_rig 武器, 關鍵對照, 每格表情)
CLIPS = {
    "carrot": ("knife", (0, 1, 2, 3, 4, 5), "AABBAA"),
    "summon": ("bolt", (0, 1, 2, 3, 4, 5), "ABBBBA"),
    "hop":    ("pulse", (0, 1, 2, 3, 4, 5), "ABBBAA"),
    "hurt":   ("bolt", (1, 5, 1, 0, 0, 0), "CCCCAA"),
}
ORDER = ("carrot", "summon", "hop", "hurt")


@lru_cache(maxsize=16)
def head_volume(expression="A", lid=0):
    """與 build-meiling.head_volume 同一套頭型；額外塑出下垂的兔耳與及肩捲髮。"""
    art = np.asarray(HEAD("ABC".index(expression), lid))
    scale = 0.70
    u = np.rint(20 + X / scale).astype(int)
    m = Sculpt()
    m.oval((0, 1.5, 58.0), (9.2, 8.9, 8.6), SKIN)
    m.oval((0, 7.6, 55.6), (5.0, 2.0, 3.4), SKIN)
    m.oval((0, 10.0, 57.2), (1.2, 1.6, 1.3), SKIN)
    m.oval((0, -1.6, 59.6), (10.4, 11.0, 9.6), HAIR, (Y < 3.5) | (Z >= 63))
    for side in (-1, 1):
        m.stroke((side * 8.2, 0, 62), (side * 9.6, 3.0, 52.5), (1.9, 2.8, 2.6), HAIR)
        # 髮尾外翹的小捲。
        m.oval((side * 10.4, 1.0, 51.4), (2.2, 2.4, 1.6), HAIR_DARK)
    for i in range(-2, 3):
        m.stroke((i * 3, -6, 60), (i * 3.6, -7, 50.5 + abs(i)), (2.6, 2.2, 2.4), HAIR_DARK if i % 2 else HAIR)
    v = np.rint((70 - Z + 0.68 * Y) / scale).astype(int)
    pixel = art[v.clip(0, 42), u.clip(0, 41)]
    painted = ((m.volume[:, :, :, 3] > 0) & (Y >= 2.5) & (abs(X) < 9.0) & (v >= 14) & (v <= 32) & (pixel[:, :, :, 3] > 0))
    m.volume[painted] = pixel[painted]
    m.oval((-3, 1, 68.2), (3.5, 3.5, 1.0), HAIR_LIGHT, (Z >= 68))
    return m.volume


def ears(s, sway):
    # 兩隻柔軟下垂的白兔耳：先向上，再向外側後方垂下。
    for side in (-1, 1):
        base = np.array((side * 4.5, -1.0, 66.0))
        bend = np.array((side * 8.0, -1.5, 72.5))
        tip = np.array((side * 15.5 + sway * 0.4, -2.5, 64.5))
        for start, end, taper in ((base, bend, False), (bend, tip, True)):
            for t in np.linspace(0, 1, 15):
                x, y, z = start * (1 - t) + end * t
                r = (1.9 + 0.5 * t) if not taper else (2.4 - 1.2 * t * t)
                s.oval((x, y, z), (r, 1.4, r), EAR)
                if 0.15 < t < 0.9:
                    s.oval((x, y + 1.0, z), (r * 0.55, 0.8, r * 0.5), EAR_IN)
            s.oval(tuple(end), (1.4, 1.2, 1.2), EAR_SHADE) if taper else None


@lru_cache(maxsize=48)
def body(sway, expression, lid):
    s = Sculpt()
    # 及膝的粉紅洋裝：裙襬有褶，下緣紅色滾邊。
    fold = np.cos(8 * np.arctan2(Y, X))
    width = 5.5 + (33 - Z) * 0.42 + fold * 0.8
    skirt = (Z <= 33) & (Z >= 18 + fold) & (X ** 2 + ((Y + sway * 0.2) * 1.1) ** 2 <= width ** 2)
    s.paint(skirt, DRESS)
    s.paint(skirt & (fold < -0.55), DRESS_SHADE)
    s.paint(skirt & (fold > 0.6), DRESS_LIGHT)
    s.paint(skirt & (Z <= 19.5 + fold), TRIM)
    s.oval((0, 0, 39), (6.4, 4.2, 8.2), DRESS)
    s.oval((0, 0, 33.5), (6.6, 4.4, 2.6), DRESS_SHADE)
    s.oval((0, 0, 47.2), (2.6, 2.6, 3.4), SKIN)
    s.oval((0, 0.4, 45.6), (4.2, 3.4, 1.0), "#ffffff")
    # 胡蘿蔔項鍊。
    s.stroke((0, 4.6, 43.0), (0, 5.0, 38.6), (1.1, 0.9, 1.1), CARROT)
    s.oval((0, 5.0, 38.2), (0.7, 0.7, 0.8), CARROT_DARK)
    s.oval((-0.8, 4.4, 44.0), (0.8, 0.7, 0.9), LEAF)
    s.oval((0.8, 4.4, 44.2), (0.8, 0.7, 0.9), LEAF)
    head = head_volume(expression, lid)
    solid = head[:, :, :, 3] > 0
    s.volume[solid] = head[solid]
    ears(s, sway)
    return s.volume


def sculpt(weapon="knife", key=0, expression="A", gait=None, step=0, lid=0):
    rig = Pose("tewi", weapon, key, gait=gait, step=step)
    sway = round(3 * math.sin(step * math.pi / 4)) if gait else (0, -2, -3, 1, 3, 1)[key]
    upper = Sculpt()
    upper.volume = rig.skin(body(sway, expression, lid))
    legs = Sculpt()
    for kind, side, root, bend, end in rig.limbs:
        if kind == "leg":
            legs.stroke(root, bend, (2.4, 2.3, 2.4), SKIN)
            legs.stroke(bend, end, (1.9, 2.0, 2.3), SKIN)
            # 赤腳。
            legs.oval(end + [0, 1.2, -1.6], (2.3, 3.4, 1.7), SKIN)
            legs.oval(end + [0, 2.8, -1.8], (1.8, 1.2, 1.0), "#f6c0ab")
        else:
            upper.oval(root * 0.75 + bend * 0.25, (3.0, 3.0, 2.6), DRESS_LIGHT)
            upper.stroke(root, bend, (2.4, 2.3, 2.3), SKIN)
            upper.stroke(bend, end, (1.9, 2.0, 2.0), SKIN)
            upper.oval(end, (1.7, 1.7, 1.6), SKIN)
            if side == 1 and weapon == "knife" and key in (0, 1, 2, 3):
                # 手上的胡蘿蔔（出手後就飛出去了）。
                tip = end + rig.upper((0, 6, -1)) - rig.upper((0, 0, 0))
                upper.stroke(end, tip, (1.3, 1.3, 1.3), CARROT)
                upper.oval(end + [0, -0.5, 1.6], (1.2, 1.0, 1.4), LEAF)
    return upper.volume, legs.volume


def directions(volume, shadow=True):
    normals = B["surface_normals"](volume)
    for row in range(8):
        yield B["bake"](volume, (row - 2) * math.pi / 4, normals, shadow)


def whole(upper, legs):
    return np.where(upper[:, :, :, 3, None] > 0, upper, legs)


def bust(lid=0, expression="A"):
    """72 x 80 對話近景：手繪頭部放大一格，加上兔耳與肩膀。"""
    im = Image.new("RGBA", (72, 80))
    d = ImageDraw.Draw(im)
    for side in (-1, 1):
        cx = 36 + side * 11
        pts = [(cx - 4, 22), (cx + side * 6, 4), (cx + side * 20, 2), (cx + side * 26, 10), (cx + side * 16, 12), (cx + side * 4, 24)]
        d.polygon(pts, fill=EAR, outline=INK)
        d.polygon([(cx - side * 0, 18), (cx + side * 7, 7), (cx + side * 18, 5), (cx + side * 12, 9), (cx + side * 4, 19)], fill=EAR_IN)
    d.polygon([(10, 79), (16, 66), (28, 61), (44, 61), (56, 66), (62, 79)], fill=DRESS, outline=INK)
    d.polygon([(26, 62), (36, 66), (46, 62), (44, 60), (28, 60)], fill="#ffffff")
    d.line([(36, 66), (36, 70)], fill="#b58a5a")
    d.polygon([(34, 70), (38, 70), (36, 77)], fill=CARROT, outline=CARROT_DARK)
    d.polygon([(33, 68), (36, 71), (39, 68), (36, 69)], fill=LEAF)
    face = HEAD("ABC".index(expression), lid).resize((63, 64), Image.Resampling.NEAREST)
    im.alpha_composite(face, (5, 6))
    return im


def main():
    clips, cells = {}, []
    for name in ORDER:
        weapon, keys, faces = CLIPS[name]
        clips[name] = list(range(len(cells), len(cells) + 6))
        cells += [(weapon, k, faces[i]) for i, k in enumerate(keys)]
    attack = Image.new("RGBA", (len(cells) * SIZE, 9 * SIZE))
    torso = Image.new("RGBA", (attack.width, 8 * SIZE))
    for col, (weapon, key, face) in enumerate(cells):
        upper, legs = sculpt(weapon, key, face)
        for row, (frame, top) in enumerate(zip(directions(whole(upper, legs)), directions(upper, False))):
            bounds = frame.getbbox()
            assert min(bounds[0], bounds[1], SIZE - bounds[2], SIZE - bounds[3]) >= 1, (weapon, key, row, bounds)
            attack.paste(frame, (col * SIZE, row * SIZE))
            torso.paste(top, (col * SIZE, row * SIZE))
    attack.paste(attack.crop((0, 2 * SIZE, attack.width, 3 * SIZE)), (0, 8 * SIZE))
    attack.save(ASSETS / "tewi-attack.png")
    torso.save(ASSETS / "tewi-attack-upper.png")
    motion = Image.new("RGBA", (16 * SIZE, 8 * 156))
    for mode, gait in enumerate(("walk", "run")):
        for step in range(8):
            upper, legs = sculpt(gait=gait, step=step)
            for row, (frame, lower) in enumerate(zip(directions(whole(upper, legs)), directions(legs))):
                x, y = (8 * mode + step) * SIZE, row * 156
                motion.paste(frame, (x, y))
                motion.paste(lower.crop((0, 36, SIZE, SIZE)), (x, y + SIZE))
    motion.save(ASSETS / "tewi-movement.png")
    blink = Image.new("RGBA", (3 * SIZE, 8 * SIZE))
    for lid in (1, 2, 3):
        for row, frame in enumerate(directions(whole(*sculpt(lid=lid)))):
            blink.paste(frame, ((lid - 1) * SIZE, row * SIZE))
    blink.save(ASSETS / "tewi-idle-blink.png")
    b0 = bust()
    icon = Image.new("RGBA", (160, 160))
    icon.alpha_composite(b0.resize((144, 160), Image.Resampling.NEAREST), (8, 0))
    icon.save(ASSETS / "tewi-portrait.png")
    for name, art in (("tewi", bust(0, "B")), ("reisen", None)):
        if art is None:
            R = runpy.run_path(str(ROOT / "build-reisen.py"))
            art = R["portrait"](0).resize((72, 80), Image.Resampling.NEAREST)
        art.crop((4, 2, 68, 59)).save(ASSETS / f"{name}-talk-B.png")
    meta = dict(frameSize=SIZE, clips=clips, bossScale=3)
    (ASSETS / "tewi-poses.js").write_text("const tewiPoses = " + json.dumps(meta) + ";\n", encoding="utf8")
    # 預覽：四組動作 x 朝南、西南、東三方向。
    frames = []
    for step in range(48):
        panel = Image.new("RGBA", (4 * SIZE, SIZE), "#2f3a2c")
        row = (2 + step // 12) % 8
        for i, name in enumerate(ORDER):
            col = clips[name][step % 6]
            panel.alpha_composite(attack.crop((col * SIZE, row * SIZE, (col + 1) * SIZE, (row + 1) * SIZE)), (i * SIZE, 0))
        frames.append(panel.resize((4 * SIZE * 2, SIZE * 2), Image.Resampling.NEAREST))
    STUDIO.mkdir(exist_ok=True)
    frames[0].save(STUDIO / "tewi-preview.gif", save_all=True, append_images=frames[1:], duration=140, loop=0, disposal=2)


if __name__ == "__main__":
    main()
