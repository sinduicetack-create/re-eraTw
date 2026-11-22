"""Build six transparent, palette-limited face studies on native pixel grids."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent
NEAREST = Image.Resampling.NEAREST
INK = "#393347"
SKIN = "#ffe2ca"
WARM = "#f5c5ae"
BLUSH = "#eea6a2"
LIP = "#a65e69"


def head(maid, variant, lid=0):
    im = Image.new("RGBA",(42,43))
    d = ImageDraw.Draw(im)
    p = d.polygon
    l = d.line
    dot = d.point
    base,shade,light,glow = (("#bfc2d3","#85859e","#dde0e9","#f5f3f3") if maid
                              else ("#428ac6","#365787","#70b2df","#abe1ee"))
    deep = "#65667d" if maid else "#30496f"
    # Back silhouette and separated tips are drawn before the neck and cheeks.
    if maid:
        p([(6,12),(12,7),(26,7),(33,14),(34,23),(36,27),(32,26),(34,31),(30,30),
           (32,34),(26,32),(23,35),(15,34),(10,36),(11,32),(6,34),(7,31),(3,30),(6,25)],INK)
        p([(7,14),(13,9),(26,9),(32,16),(33,25),(35,26),(30,25),(32,30),(28,28),
           (30,32),(24,30),(20,33),(13,31),(8,33),(10,29),(5,30),(8,25)],shade)
    else:
        p([(6,13),(29,10),(34,16),(34,26),(37,35),(36,40),(32,37),(31,41),
           (24,37),(19,40),(14,37),(9,41),(8,37),(4,40),(5,29)],INK)
        p([(7,15),(31,13),(33,20),(33,27),(36,37),(32,34),(31,39),(26,34),
           (21,38),(15,35),(10,39),(10,35),(6,38),(7,29)],shade)
        p([(8,18),(12,20),(12,29),(10,35),(7,37),(9,30)],base)
        p([(27,15),(32,20),(31,27),(34,35),(31,34),(29,30)],base)
        l([(9,22),(9,28),(8,33)],light)
    # Narrow neck, broad cheek plane, chin taper; C is a three-quarter view.
    shift = (0,0,-2)[variant]
    def face(coords,color):
        p([(x+shift,y) for x,y in coords],color)
    face([(16,28),(26,28),(25,35),(23,37),(17,36)],INK)
    face([(17,29),(25,29),(24,35),(21,36),(18,35)],WARM)
    jaw = (33,34,32)[variant]
    face([(8,16),(15,11),(26,12),(31,17),(31,24),(29,28),(24,jaw-1),(21,jaw+1),
          (18,jaw),(13,31),(9,28),(7,22)],deep)
    face([(9,17),(15,12),(26,13),(30,18),(30,24),(28,28),(24,jaw-2),(21,jaw),
          (18,jaw-1),(13,30),(10,27),(8,22)],WARM)
    face([(10,19),(17,15),(25,15),(29,20),(29,25),(27,28),(23,jaw-2),(20,jaw-1),
          (16,31),(12,28)],SKIN)
    # Eyes are hand-hinted clusters: upper lashes, warm sclera, iris and catchlight.
    iris, iris_light = (("#4f76a6","#88c2da") if maid else ("#a24b5b","#e48d82"))
    for idx, cx in enumerate((14+shift,25+shift)):
        off = -1 if variant==2 and idx==0 else 0
        cx += off
        yy = (23,22,23)[variant]
        side = -1 if idx==0 else 1
        def eye_line(path,color):
            l([(cx+side*u,yy+v) for u,v in path],color)
        def eye_poly(path,color):
            p([(cx+side*u,yy+v) for u,v in path],color)
        eye_line([(-2,-3),(0,-4),(2,-4)],"#9c8494" if maid else "#526889")
        wink = variant==2 and ((maid and idx==0) or (not maid and idx==1))
        if wink or lid==3:
            h = 1 if wink else 2
            eye_line([(-2,h),(0,h+1),(2,h),(3,h-1)],INK)
            eye_line([(0,h+2),(1,h+2)],"#cc9489")
        elif lid:
            h = lid-1
            eye_poly([(-2,h),(2,h),(2,3),(0,3),(-2,2)],"#fff1dc")
            eye_line([(-1,h+1),(1,h+1),(1,3)],iris)
            if lid==1:
                dot((cx-side,yy+1),fill="#fffaf2")
            eye_line([(-2,h),(1,h),(3,h-1)],INK)
        else:
            ht=3 if variant==0 else 4
            eye_poly([(-2,0),(0,-1),(2,-1),(3,0),(2,ht),(-1,ht)],"#fff1dc")
            eye_poly([(-1,0),(1,-1),(2,0),(2,ht-1),(1,ht),(-1,ht-1)],iris)
            eye_line([(0,0),(0,1)],INK)
            eye_line([(0,ht-1),(1,ht-1)],iris_light)
            eye_line([(-2,0),(-1,-1),(2,-1),(3,-2 if variant==0 else -1)],INK)
            if variant==0:
                eye_line([(1,-2),(3,-2)],deep)
            dot((cx-side,yy),fill="#fffaf2")
        eye_line([(1,4),(3,4)],BLUSH)
    d.point((20+shift,27),fill="#e9b397")
    if variant==1:
        face([(18,29),(22,29),(21,31),(20,32),(19,31)],LIP)
        l([(19+shift,31),(20+shift,31)],"#f4a79f")
    elif variant==2:
        l([(18+shift,29),(20+shift,30),(22+shift,29)],LIP)
    else:
        l([(19+shift,30),(21+shift,30),(22+shift,29)],LIP)
    # Fringe strands fall across the brow in overlapping tapered shapes.
    crown=[(6,21),(6,15),(9,10),(14,8),(24,7),(30,10),(33,15),(33,22),(31,26),
           (29,27),(29,22),(26,20),(24,17),(23,21),(21,23),(20,20),(19,16),
           (16,19),(12,20),(10,24),(9,26),(9,21),(6,25)]
    p(crown,deep)
    p([(7,20),(7,15),(10,11),(15,9),(24,8),(30,11),(32,16),(32,21),(30,24),
       (30,21),(27,19),(24,15),(23,19),(21,21),(20,17),(20,14),(16,18),
       (12,19),(10,22),(10,18),(7,22)],base)
    p([(8,16),(10,12),(15,10),(18,10),(15,12),(13,13),(11,16),(9,17)],light)
    p([(17,15),(20,10),(22,10),(21,12),(19,15),(17,17),(14,18)],light)
    p([(23,11),(26,11),(29,14),(27,14),(25,12)],light)
    l([(9,15),(11,13),(13,12)],glow)
    if variant!=0:
        p([(19,12),(23,11),(21,16),(18,20),(16,21),(18,17)],shade)
        l([(20,14),(19,17),(17,19)],light)
    # Two different pieces of headwear, each with its own silhouette and palette.
    if maid:
        p([(5,17),(4,13),(5,10),(7,10),(7,7),(10,6),(12,6),(13,3),(17,2),
           (19,3),(22,2),(26,3),(27,5),(30,5),(32,7),(32,10),(34,11),
           (35,14),(33,17),(30,13),(26,10),(20,9),(15,10),(10,13),(7,18)],INK)
        p([(5,13),(6,11),(8,11),(8,8),(11,7),(13,7),(14,4),(17,3),(19,4),
           (22,3),(25,4),(26,6),(30,6),(31,8),(31,10),(33,12),(34,14),(33,15),
           (30,12),(26,9),(20,8),(15,9),(10,12),(7,16)],"#f4efef")
        for x,y,ex,ey in [(7,10,9,13),(11,7,13,10),(17,3,17,7),(22,3,22,6),(27,6,26,8),(31,9,29,11)]:
            l([(x,y),(ex,ey)],"#b0adbf")
        # Braids taper into two green bows beneath the cheeks.
        for side,x in ((-1,8),(1,31)):
            for i in range(3):
                bx=x+side*(i%2)
                by=24+i*3
                p([(bx-2,by),(bx,by-2),(bx+2,by),(bx+2,by+2),(bx,by+4),(bx-2,by+2)],deep)
                p([(bx-1,by),(bx,by-1),(bx+1,by),(bx,by+2),(bx-1,by+2)],light)
            p([(x-4,33),(x-1,34),(x+3,32),(x+3,36),(x,35),(x-2,37),(x-4,36)],"#32665f")
            l([(x-3,34),(x-1,35)],"#82ba9f")
            p([(x,36),(x+2,36),(x+1,39),(x-1,40)],shade)
    else:
        # Slightly tilted brim, separate crown and side ornaments.
        p([(2,15),(4,11),(9,9),(11,5),(14,3),(21,2),(26,3),(31,6),(33,9),
           (37,10),(40,12),(39,15),(34,17),(30,16),(25,14),(18,13),(11,14),
           (6,17),(3,17)],INK)
        p([(4,14),(8,11),(15,10),(25,10),(33,11),(38,12),(37,14),(33,15),
           (28,13),(19,12),(12,13),(6,15)],"#514456")
        p([(10,10),(12,6),(16,4),(22,3),(27,5),(31,8),(31,10),(25,9),(18,9)],"#3b384e")
        l([(13,7),(16,5),(21,4)],"#676071")
        l([(14,10),(21,9),(29,10)],"#8e6777")
        for x,y in ((8,10),(32,9)):
            p([(x-2,y-2),(x,y-3),(x+2,y-2),(x+3,y),(x+2,y+2),(x,y+3),(x-2,y+2),(x-3,y)],"#a85d68")
            p([(x-2,y-1),(x-1,y-2),(x+1,y-2),(x+2,y),(x+1,y+1),(x,y+2),(x-2,y+1)],"#f4a086")
            dot((x-1,y-1),fill="#ffe0a4")
            side=-1 if x<20 else 1
            p([(x,y-2),(x+side*2,y-5),(x+side*5,y-5),(x+side*3,y-2)],"#518a72")
            dot((x+side*3,y-4),fill="#a4cc84")
    return im


if __name__ == "__main__":
    headings=[("A","微笑"),("B","明亮"),("C","側望眨眼")]
    titles=[["從容","眼睛一亮","會心一笑"],["得意","雀躍","俏皮挑眉"]]
    board=Image.new("RGB",(690,550),"#f5efe8")
    draw=ImageDraw.Draw(board)
    def font(size,bold=False):
        return ImageFont.truetype("C:/Windows/Fonts/msjh"+("bd" if bold else "")+".ttc",size)
    for i,(name,label) in enumerate((("sakuya","咲夜"),("tenshi","天子"))):
        top=12+i*270
        draw.text((18,top),label,font=font(20,True),fill="#403947")
        for j,(letter,_) in enumerate(headings):
            h=head(i==0,j)
            h.save(OUT/f"{name}-{letter}.png")
            x=15+j*223
            draw.rounded_rectangle((x,top+34,x+214,top+249),radius=10,fill=("#e3d9d7" if i==0 else "#dcdedc"))
            board.paste(h.resize((168,172),NEAREST),(x+23,top+37),h.resize((168,172),NEAREST))
            draw.text((x+13,top+214),letter+"   "+titles[i][j],font=font(16,True),fill="#403947")
            for px,dx in ((24,146),(15,183)):
                mini=h.resize((px,px),NEAREST)
                board.paste(mini,(x+dx,top+225-px//2),mini)
    board.save(OUT/"頭部試繪.png")
