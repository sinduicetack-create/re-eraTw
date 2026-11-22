"""紅美鈴的手繪頭部，與 draw-heads.py 同一張 42 x 43 原生像素網格。

variant: 0=A 從容微笑, 1=B 運氣喝聲, 2=C 受身時閉眼用力（>_<）, 3=D 被打中翻白眼
lid: 0 張眼, 1 半閉, 2 將閉, 3 全閉（眨眼用）
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent
NEAREST = Image.Resampling.NEAREST
INK = "#393347"
SKIN = "#ffe2ca"
WARM = "#f5c5ae"
BLUSH = "#eea6a2"
LIP = "#a65e69"
HAIR = ("#d9434f", "#9c2c44", "#f27c6c", "#ffc0a4")   # base, shade, light, glow
DEEP = "#7a2138"
HAT, HAT_SHADE, HAT_LIGHT, BAND = "#3f9a63", "#2a6b4c", "#79c98e", "#21503c"
STAR, STAR_LIGHT = "#f2c14e", "#fff1a8"
RIBBON = "#25553f"
IRIS, IRIS_LIGHT = "#4d7fa6", "#94d0e6"


def head(variant=0, lid=0):
    im = Image.new("RGBA", (42, 43))
    d = ImageDraw.Draw(im)
    p, l, dot = d.polygon, d.line, d.point
    base, shade, light, glow = HAIR
    # 長直髮的後方輪廓，髮尾一路垂過肩。
    p([(6,13),(29,10),(35,16),(35,27),(37,36),(36,42),(31,39),(28,42),(22,39),(19,42),
       (13,39),(9,42),(6,39),(4,42),(5,30)], INK)
    p([(7,15),(31,13),(34,20),(34,28),(36,38),(32,36),(29,40),(23,37),(19,40),(14,37),
       (10,40),(7,37),(5,40),(6,29)], shade)
    p([(8,18),(12,20),(12,30),(10,37),(7,38),(9,30)], base)
    p([(28,15),(33,20),(32,28),(35,37),(32,35),(30,30)], base)
    l([(9,22),(9,29),(8,35)], light)
    l([(32,22),(33,30)], light)
    # 臉部與 draw-heads.py 同一組臉型，C 稿不側轉，保持正臉受身。
    shift = 0
    face = lambda coords, color: p([(x+shift, y) for x, y in coords], color)
    face([(16,28),(26,28),(25,35),(23,37),(17,36)], INK)
    face([(17,29),(25,29),(24,35),(21,36),(18,35)], WARM)
    jaw = 33
    face([(8,16),(15,11),(26,12),(31,17),(31,24),(29,28),(24,jaw-1),(21,jaw+1),(18,jaw),
          (13,31),(9,28),(7,22)], DEEP)
    face([(9,17),(15,12),(26,13),(30,18),(30,24),(28,28),(24,jaw-2),(21,jaw),(18,jaw-1),
          (13,30),(10,27),(8,22)], WARM)
    face([(10,19),(17,15),(25,15),(29,20),(29,25),(27,28),(23,jaw-2),(20,jaw-1),(16,31),(12,28)], SKIN)
    for idx, cx in enumerate((14, 25)):
        yy = 23
        side = -1 if idx == 0 else 1
        def eye_line(path, color):
            l([(cx+side*u, yy+v) for u, v in path], color)
        def eye_poly(path, color):
            p([(cx+side*u, yy+v) for u, v in path], color)
        if variant == 1:      # 喝聲：眉尾上揚
            eye_line([(-2,-3),(0,-4),(3,-5)], "#8a3345")
        elif variant == 3:    # 白眼：眉毛八字下垂
            eye_line([(-2,-5),(0,-4),(2,-3)], "#8a3345")
        else:
            eye_line([(-2,-3),(0,-4),(2,-4)], "#8a3345")
        if variant == 2:
            # >_< 用力閉眼。
            eye_line([(-2,-1),(1,1),(-2,3)], INK)
            eye_line([(2,1),(3,1)], INK)
        elif variant == 3:
            # 大白眼：眼白放大成圓，瞳孔翻到上緣只剩一條細弧。
            eye_poly([(-3,-1),(-1,-3),(2,-3),(4,-1),(4,3),(2,5),(-1,5),(-3,3)], "#ffffff")
            eye_line([(-1,-3),(2,-3)], IRIS)
            eye_line([(-3,0),(-3,2)], "#9fa7c2")
            eye_line([(0,5),(2,5)], "#c8cde0")
            eye_line([(-4,-1),(-2,-4),(2,-4),(5,-1)], INK)
            eye_line([(5,0),(5,3),(3,6),(-1,6),(-4,3)], INK)
        elif lid == 3:
            eye_line([(-2,2),(0,3),(2,2),(3,1)], INK)
            eye_line([(0,4),(1,4)], "#cc9489")
        elif lid:
            h = lid-1
            eye_poly([(-2,h),(2,h),(2,3),(0,3),(-2,2)], "#fff1dc")
            eye_line([(-1,h+1),(1,h+1),(1,3)], IRIS)
            if lid == 1:
                dot((cx-side, yy+1), fill="#fffaf2")
            eye_line([(-2,h),(1,h),(3,h-1)], INK)
        else:
            ht = 3
            eye_poly([(-2,0),(0,-1),(2,-1),(3,0),(2,ht),(-1,ht)], "#fff1dc")
            eye_poly([(-1,0),(1,-1),(2,0),(2,ht-1),(1,ht),(-1,ht-1)], IRIS)
            eye_line([(0,0),(0,1)], INK)
            eye_line([(0,ht-1),(1,ht-1)], IRIS_LIGHT)
            lash = (3,-3) if variant == 1 else (3,-2)
            eye_line([(-2,0),(-1,-1),(2,-1),lash], INK)
            dot((cx-side, yy), fill="#fffaf2")
        eye_line([(1,4),(3,4)], BLUSH)
    dot((20,27), fill="#e9b397")
    if variant == 1:      # 張口喝聲
        face([(18,29),(22,29),(21,32),(19,32)], LIP)
        l([(19,31),(20,31)], "#f4a79f")
    elif variant == 2:
        l([(18,30),(22,30)], LIP)
        dot((20,31), fill=LIP)
    elif variant == 3:    # 圓圓的「o」嘴與汗滴
        face([(19,29),(21,29),(22,30),(21,32),(19,32),(18,30)], LIP)
        dot((20,31), fill="#f4a79f")
        l([(30,17),(29,19)], "#bfe6ff")
        p([(29,19),(31,19),(31,21),(30,22),(29,21)], "#8fd0f5")
        dot((30,20), fill="#ffffff")
    else:
        l([(18,29),(19,30),(21,30),(22,29)], LIP)
    # 中分的長瀏海，兩側各一束垂到下巴。
    crown = [(6,21),(6,15),(9,10),(14,8),(24,7),(30,10),(33,15),(33,22),(31,27),(29,28),
             (29,22),(27,19),(24,16),(21,14),(20,18),(19,14),(16,16),(13,19),(11,23),(10,27),
             (9,22),(6,26)]
    p(crown, DEEP)
    p([(7,20),(7,15),(10,11),(15,9),(24,8),(30,11),(32,16),(32,21),(30,25),(30,21),
       (27,18),(24,15),(21,13),(20,16),(19,13),(16,15),(13,18),(11,21),(10,25),(10,19),(7,22)], base)
    p([(8,16),(10,12),(15,10),(18,10),(15,12),(13,13),(11,16),(9,17)], light)
    p([(22,10),(26,11),(29,14),(27,14),(24,12)], light)
    l([(9,15),(11,13),(13,12)], glow)
    # 側邊辮子垂在臉頰外側，末端綁深綠緞帶。
    for side, x in ((-1, 7), (1, 32)):
        for i in range(3):
            bx = x + side*(i % 2)
            by = 25 + i*3
            p([(bx-2,by),(bx,by-2),(bx+2,by),(bx+2,by+2),(bx,by+4),(bx-2,by+2)], DEEP)
            p([(bx-1,by),(bx,by-1),(bx+1,by),(bx,by+2),(bx-1,by+2)], light if i % 2 else base)
        p([(x-3,34),(x,35),(x+3,33),(x+3,37),(x,36),(x-3,38)], RIBBON)
        l([(x-2,35),(x,36)], "#4f8f6c")
        p([(x-1,37),(x+1,37),(x+1,40),(x,41)], shade)
    # 綠色人民帽：圓頂、深色帽帶、正前方金色星章。
    p([(4,15),(4,11),(7,7),(12,4),(20,2),(28,4),(33,7),(36,11),(36,15),(31,13),(20,12),(9,13)], INK)
    p([(5,13),(6,10),(9,7),(13,5),(20,3),(27,5),(32,8),(35,11),(35,13),(30,12),(20,11),(9,12)], HAT)
    p([(6,10),(9,7),(13,5),(17,4),(13,7),(9,9)], HAT_LIGHT)
    p([(27,6),(32,8),(34,11),(30,10)], HAT_SHADE)
    p([(5,14),(9,12),(20,11),(31,12),(35,14),(31,15),(20,14),(9,15)], BAND)
    star = [(20,3),(21,5),(23,5),(21,7),(22,9),(20,8),(18,9),(19,7),(17,5),(19,5)]
    p([(x, y+1) for x, y in star], INK)
    p(star, STAR)
    dot((20,5), fill=STAR_LIGHT)
    dot((21,6), fill="#c98a2e")
    return im


if __name__ == "__main__":
    titles = [("A", "從容"), ("B", "喝聲"), ("C", "受身用力"), ("D", "白眼")]
    board = Image.new("RGB", (900, 300), "#f5efe8")
    draw = ImageDraw.Draw(board)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/msjhbd.ttc", 18)
    except OSError:
        font = ImageFont.load_default()
    for j, (letter, label) in enumerate(titles):
        h = head(j)
        h.save(OUT/f"meiling-{letter}.png")
        x = 15 + j*222
        draw.rounded_rectangle((x, 12, x+212, 285), radius=10, fill="#e6dcd6")
        big = h.resize((168, 172), NEAREST)
        board.paste(big, (x+22, 18), big)
        draw.text((x+14, 250), f"{letter}  {label}", font=font, fill="#403947")
    board.save(OUT/"美鈴頭部試繪.png")
