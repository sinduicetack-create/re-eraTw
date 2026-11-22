"""烘焙紅美鈴的八方向像素圖集。沿用 build-sprite-atlases.py 的體素塑形、投影、描邊與光照。

輸出（dist/assets）：
  meiling-attack.png       9 列 × 34 欄，每格 96 × 96，腳底 (48, 84)，最後一列為朝南備用列
  meiling-attack-upper.png 8 列上半身層（之後當可操作角色時，邊走邊出招用）
  meiling-movement.png     步行、奔跑各 8 幀；每列 156 px＝全身 96 + 下半身 60，格式同咲夜與天子
  meiling-idle-blink.png   三種眼皮高度 × 8 方向
  meiling-talk-[ABCD].png  對話近景；D 為翻白眼（另有同名 .webp，A–C 會眨眼）
  meiling-select-blink.webp、meiling-portrait.png  選角立繪與 HUD 頭像（python build-meiling.py --ui 只重做這些）
  weapon-rainbowKick/tetsuzan/qiOrb.png  美鈴專屬武器圖示
  meiling-eye-drop.png     眨眼時落下的金色星章
  meiling-poses.js         欄位索引（const meilingPoses）
預覽（character-sprites）：meiling-contact.png、meiling-<動作>.gif
"""
from functools import lru_cache
import json
import math
import runpy
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from meiling_rig import CLIPS, ORDER, MeiPose

ROOT = Path(__file__).resolve().parent
B = runpy.run_path(str(ROOT/"build-sprite-atlases.py"))
Sculpt, X, Y, Z = B["Sculpt"], B["X"], B["Y"], B["Z"]
bake, surface_normals = B["bake"], B["surface_normals"]
SIZE, ANCHOR, ROWS = B["SIZE"], B["ANCHOR"], B["ROWS"]
SKIN, WHITE = B["SKIN"], B["WHITE"]
HEADS = ROOT/"sprite-drafts"/"頭部試繪-01"

HAIR, HAIR_DARK, HAIR_LIGHT = "#d9434f", "#9c2c44", "#f27c6c"
GREEN, GREEN_DARK, GREEN_LIGHT = "#3f9a63", "#2a6b4c", "#79c98e"
BAND, STAR, RIBBON = "#21503c", "#f2c14e", "#25553f"
PANTS, PANTS_SHADE, SHOE, SHOE_LIGHT = "#f1e7dc", "#cfc0b8", "#2f2b38", "#5b5568"


@lru_cache(maxsize=1)
def draw_head():
    return runpy.run_path(str(HEADS/"draw-meiling-head.py"))["head"]


@lru_cache(maxsize=16)
def head_volume(expression="A", lid=0):
    """與 build-sprite-atlases.head_volume 同一套頭型：手繪正臉投到圓頭前側，後腦與帽子以體素塑形。"""
    art = np.asarray(draw_head()("ABCD".index(expression), lid))
    scale = 0.70
    u = np.rint(20+X/scale).astype(int)
    model = Sculpt()
    model.oval((0,1.5,60.0),(9.2,8.9,8.8),SKIN)
    model.oval((0,7.6,57.5),(5.2,2.0,3.7),SKIN)
    model.oval((0,10.0,59.2),(1.35,1.85,1.45),SKIN)
    model.oval((0,-1.6,61.6),(10.4,11.2,9.8),HAIR,(Y<3.5)|(Z>=65))
    for side in (-1,1):
        model.stroke((side*8.2,0,64),(side*9.2,3.0,55.5),(1.8,2.7,2.6),HAIR)
        # 側辮：紅棕交錯的辮節，末端深綠緞帶。
        for idx in range(6):
            model.oval((side*(8.6+.4*(idx%2)),3.6,55.0-1.75*idx),(1.9,2.0,1.6),HAIR_DARK if idx%2 else HAIR)
        model.oval((side*8.9,3.8,44.2),(2.4,1.8,1.4),RIBBON)
        model.oval((side*8.9,3.9,42.4),(1.3,1.3,1.4),HAIR_LIGHT)
    v = np.rint((72-Z+0.68*Y)/scale).astype(int)
    pixel = art[v.clip(0,42),u.clip(0,41)]
    painted = ((model.volume[:,:,:,3]>0)&(Y>=2.5)&(abs(X)<9.0)&(v>=14)&(v<=32)&(pixel[:,:,:,3]>0))
    model.volume[painted] = pixel[painted]
    # 人民帽：微扁的圓頂、深綠帽帶與正面金星。
    model.oval((0,-0.6,68.6),(11.2,11.0,3.4),GREEN)
    model.oval((0,-0.8,70.6),(9.6,9.4,2.6),GREEN)
    model.oval((-3,1.5,71.6),(4,4,1.2),GREEN_LIGHT)
    model.oval((0,-0.4,66.4),(10.6,10.3,1.2),BAND)
    model.oval((0,9.6,68.6),(1.9,1.2,1.9),STAR)
    model.oval((0,10.4,69.2),(0.8,0.7,0.8),"#fff1a8")
    return model.volume


def sculpt(spec, gait=None, step=0, layers=False, include_head=True, lid=0):
    s = Sculpt()
    rig = MeiPose(spec, gait, step)
    hx, hy, hz = spec["hair"]
    flap = spec["flap"]
    if gait:
        hx, hy, hz = 0.8*math.sin(step*math.pi/4), -2.5 if gait == "run" else -1, 1 if gait == "run" else 0
        flap = 3 if gait == "run" else 1
    # 腰臀：合身的中華裙上段。
    hips = (Z>=29)&(Z<=38)&(X**2+(Y*1.25)**2 <= (5.4+np.clip((38-Z)*0.17,0,2))**2)
    s.paint(hips, GREEN)
    s.paint(hips&(Z==37), BAND)
    # 前後兩片長襬，兩側開衩露出白褲；前襬依動作掀起。
    for face, lift in ((1, flap), (-1, -0.45*flap+hy*0.25)):
        drop = (31-Z)/16
        width = 4.4 + (31-Z)*0.08
        centre = face*3.4 + lift*np.clip(drop,0,1)
        panel = (Z>=15)&(Z<31)&(abs(X-hx*0.15*np.clip(drop,0,1))<width)&(abs(Y-centre)<=1.1)
        s.paint(panel, GREEN)
        s.paint(panel&(abs(X)>width-1.3), GREEN_LIGHT)
        s.paint(panel&(Z<=16), GREEN_DARK)
    # 上衣：綠色前襟、白色立領、領前小結與金色盤扣。
    s.oval((0,0,44),(7.2,4.2,8.2),GREEN)
    s.oval((0,0,38.8),(5.4,3.9,1.6),BAND)
    s.oval((0,0,51),(2.7,2.7,4),SKIN)
    s.oval((0,0.4,49.4),(3.4,3.1,1.3),WHITE)
    s.oval((0,4.2,47.6),(1.8,1.0,1.0),RIBBON)
    for z in (44.5, 41.5):
        s.oval((0,4.3,z),(1.4,0.8,0.6),STAR)
    s.stroke((0,4.2,46),(0,4.3,39.5),(0.5,0.8,0.5),GREEN_DARK)
    # 及腰紅色長髮，髮尾依動作延遲擺動。
    for i in range(-2,3):
        x = i*2.6
        end = (x*1.4+hx, -6.2-1.0*abs(i)+hy, 29+abs(i)*2+(i%2)+hz)
        s.stroke((x,-3.5,57), end, (3.3,2.6,4.2), HAIR_DARK if i%2 else HAIR)
        s.stroke((x,-6,55), (end[0],end[1]-1.8,end[2]+3), (1,1,2), HAIR_LIGHT)
    if include_head:
        head = head_volume(spec["expr"], lid)
        solid = head[:,:,:,3]>0
        s.volume[solid] = head[solid]
    body = rig.skin(s.volume)
    arms, legs = Sculpt(), Sculpt()
    for kind, side, root, bend, end in rig.limbs:
        if kind == "arm":
            arms.stroke(root,bend,(2.4,2.4,2.6),WHITE)
            arms.stroke(bend,end,(1.8,1.8,1.9),WHITE)
            arms.oval(bend*0.5+end*0.5,(1.9,1.9,1.0),"#e5dbd6")
            arms.oval(end*0.82+bend*0.18,(2.0,2.0,1.0),GREEN)
            arms.oval(root,(3.4,3.2,3.2),GREEN)
            arms.oval(end,(1.85,1.8,1.9),SKIN)
            continue
        legs.stroke(root,bend,(2.8,2.6,2.6),PANTS)
        legs.stroke(bend,end,(2.2,2.2,2.4),PANTS)
        legs.oval(bend,(2.4,2.4,1.4),PANTS_SHADE)
        legs.oval(end*0.8+bend*0.2,(2.3,2.3,1.1),PANTS_SHADE)
        toe_up = 2 if gait=="run" and end[1]>6 else 0
        legs.oval(end+rig.toe*1.6+[0,0,toe_up-1.9],(2.6,4.2,2.0),SHOE)
        legs.oval(end+rig.toe*2.6+[0,0,toe_up-1.2],(2.0,1.8,1.1),SHOE_LIGHT)
    empty = arms.volume[:,:,:,3]==0
    arms.volume[empty] = body[empty]
    if layers:
        return arms.volume, legs.volume
    return np.where(arms.volume[:,:,:,3,None]>0, arms.volume, legs.volume)


def layout():
    cells, clips = [], {}
    for name in ORDER:
        clips[name] = list(range(len(cells), len(cells)+len(CLIPS[name])))
        cells.extend((name, key) for key in range(len(CLIPS[name])))
    return cells, clips


def star_drop():
    rows = ("...x...","..xox..","xxowoxx",".xooox.","xo...ox")
    colours = {"x":"#c98a2e","o":"#f2c14e","w":"#fff1a8"}
    im = Image.new("RGBA",(7,7))
    for y,row in enumerate(rows):
        for x,mark in enumerate(row):
            if mark in colours:
                im.putpixel((x,y+1),Image.new("RGBA",(1,1),colours[mark]).getpixel((0,0)))
    return im


def bake_movement(assets):
    strip_top = 36
    row_height = SIZE*2-strip_top
    sheet = Image.new("RGBA",(2*8*SIZE,8*row_height))
    for mode, gait in enumerate(("walk","run")):
        for step in range(8):
            upper, legs = sculpt(CLIPS["idle"][0], gait=gait, step=step, layers=True)
            whole = np.where(upper[:,:,:,3,None]>0, upper, legs)
            normals, feet = surface_normals(whole), surface_normals(legs)
            x = (8*mode+step)*SIZE
            for row in range(8):
                angle = (row-2)*math.pi/4
                y = row*row_height
                sheet.paste(bake(whole,angle,normals),(x,y))
                lower = bake(legs,angle,feet)
                assert lower.getbbox()[1] >= strip_top
                sheet.paste(lower.crop((0,strip_top,SIZE,SIZE)),(x,y+SIZE))
    sheet.save(assets/"meiling-movement.png")
    return sheet


def blink_sheet(assets):
    sheet = Image.new("RGBA",(SIZE*3,SIZE*8))
    for lid in (1,2,3):
        volume = sculpt(CLIPS["idle"][0], lid=lid)
        normals = surface_normals(volume)
        for row in range(8):
            sheet.paste(bake(volume,(row-2)*math.pi/4,normals),((lid-1)*SIZE,row*SIZE))
    sheet.save(assets/"meiling-idle-blink.png")


def talk_portraits(assets):
    volume = sculpt(CLIPS["idle"][0], include_head=False)
    torso = bake(volume,0,surface_normals(volume))
    crop = torso.crop((21,13,76,61)).resize((88,77),Image.Resampling.NEAREST)
    glyph = star_drop()
    for idx, expression in enumerate("ABCD"):
        def portrait(lid):
            frame = crop.copy()
            frame.alpha_composite(draw_head()(idx,lid),(23,0))
            return frame.crop((12,0,76,57))
        rest = portrait(0)
        rest.save(assets/f"meiling-talk-{expression}.png")
        # 對話框用的 webp：與咲夜、天子同一套眨眼節奏與落下的星章。翻白眼的 D 不眨眼，只存單張。
        if expression == "D":
            rest.save(assets/"meiling-talk-D.webp",format="WEBP",lossless=True)
            continue
        frames = []
        for index, lid in enumerate(B["BLINK_LIDS"]):
            frame = portrait(0 if expression == "C" else lid)
            B["add_ornament"](frame,glyph,index,(37,23))
            frames.append(frame)
        B["save_blink"](assets/f"meiling-talk-{expression}.webp",rest,frames,1050)


def select_assets(assets):
    """選角畫面的眨眼立繪與 HUD 頭像，取自 era-touhou 的全年齡立繪（已複製到 sprite-drafts/立繪來源）。"""
    source = ROOT/"sprite-drafts"/"立繪來源"/"meiling_calm.webp"
    frames = []
    with Image.open(source) as original:
        for index in range(original.n_frames):
            original.seek(index)
            frames.append(original.convert("RGBA"))
    box = (56,40,676,660)
    menu = [frame.crop(box).resize((320,320),Image.Resampling.LANCZOS) for frame in frames]
    menu[0].save(assets/"meiling-select-blink.webp",format="WEBP",save_all=True,append_images=menu[1:],
                 duration=[2400,*[45]*(len(menu)-1)],loop=0,quality=90,method=4)
    menu[0].save(assets/"meiling-blink.webp",format="WEBP",quality=90)
    # 頭像：縮成 72 px、63 色量化後再以最近鄰放大成 144，與咲夜、天子的像素頭像同一個做法。
    face = frames[0].crop((116,150,616,650)).resize((72,72),Image.Resampling.LANCZOS).convert("RGB")
    face = face.quantize(63,method=Image.Quantize.MAXCOVERAGE).resize((144,144),Image.Resampling.NEAREST)
    face.save(assets/"meiling-portrait.png")


def weapon_icons(assets):
    """美鈴專屬武器的 24 × 24 圖示。"""
    rainbow = ["#ff4d6d","#ff9f43","#ffe066","#5ce08a","#4fc3ff","#6f7bff","#c77dff"]
    kick = Image.new("RGBA",(24,24)); pen = ImageDraw.Draw(kick)
    for i, color in enumerate(rainbow):
        pen.arc((2+i,2+i,22-i,22-i),200,340,fill=color,width=1)
    pen.polygon([(8,15),(15,12),(18,15),(16,19),(8,19)],fill="#383047")
    pen.polygon([(9,16),(15,13),(17,15),(15,18),(9,18)],fill="#f1e7dc")
    pen.line([(9,18),(16,18)],fill="#2f2b38")
    kick.save(assets/"weapon-rainbowKick.png")
    dash = Image.new("RGBA",(24,24)); pen = ImageDraw.Draw(dash)
    for y,length in ((7,7),(12,10),(17,7)):
        pen.line([(1,y),(1+length,y)],fill="#ffb48a")
    pen.ellipse((9,6,21,18),fill="#383047")
    pen.ellipse((10,7,20,17),fill="#3f9a63")
    pen.ellipse((12,8,17,12),fill="#79c98e")
    for a in range(0,360,60):
        import math as _m
        x, y = 15+_m.cos(_m.radians(a))*10, 12+_m.sin(_m.radians(a))*10
        pen.point((round(x),round(y)),fill="#ffe2a8")
    dash.save(assets/"weapon-tetsuzan.png")
    orb = Image.new("RGBA",(24,24)); pen = ImageDraw.Draw(orb)
    pen.ellipse((3,3,21,21),fill="#3d7dff55")
    pen.ellipse((5,5,19,19),fill="#383047")
    pen.ellipse((6,6,18,18),fill="#6fc2ff")
    pen.ellipse((8,8,14,14),fill="#fffbe8")
    pen.point([(18,4),(20,7),(4,18)],fill="#ffffff")
    orb.save(assets/"weapon-qiOrb.png")


def previews(atlas, clips, output):
    def cell(col,row):
        return atlas.crop((col*SIZE,row*SIZE,(col+1)*SIZE,(row+1)*SIZE))
    # 每個動作一張 GIF：正面、右前、右側三個方向並排，以 2 倍最近鄰放大（接近遊戲中 BOSS 的 1.875 倍）。
    hold = {"idle":(420,260,380,300), "kick":(150,110,80,140,110,220), "dash":(160,260,70,120,110,220),
            "rainbow":(150,190,240,170,170,230), "orb":(150,170,260,120,150,230),
            "hurt":(170,190,280,170,150,240)}
    for name, cols in clips.items():
        frames = []
        for col in cols:
            panel = Image.new("RGBA",(3*SIZE,SIZE),"#2b2735")
            for i,row in enumerate((2,1,0)):
                panel.alpha_composite(cell(col,row),(i*SIZE,0))
            frames.append(panel.resize((6*SIZE,2*SIZE),Image.Resampling.NEAREST).convert("P",palette=Image.Palette.ADAPTIVE))
        frames[0].save(output/f"meiling-{name}.gif",save_all=True,append_images=frames[1:],
                       duration=list(hold[name][:len(frames)]),loop=0,disposal=2)
    # 對照表：每列一個動作，正面視角。
    width = max(len(c) for c in clips.values())
    sheet = Image.new("RGBA",(width*SIZE*2,len(clips)*SIZE*2),"#2b2735")
    for r,(name,cols) in enumerate(clips.items()):
        for c,col in enumerate(cols):
            sheet.alpha_composite(cell(col,1 if name in ("dash",) else 2).resize((2*SIZE,2*SIZE),Image.Resampling.NEAREST),(c*2*SIZE,r*2*SIZE))
    sheet.save(output/"meiling-contact.png")


def main():
    output = ROOT/"character-sprites"
    assets = ROOT/"dist"/"assets"
    select_assets(assets)
    weapon_icons(assets)
    if "--ui" in sys.argv:
        # 只重做選角立繪、頭像、對話近景與武器圖示，不重新烘焙整張圖集。
        talk_portraits(assets)
        return
    cells, clips = layout()
    atlas = Image.new("RGBA",(SIZE*len(cells),SIZE*len(ROWS)))
    upper_sheet = Image.new("RGBA",(SIZE*len(cells),SIZE*8))
    for col,(name,key) in enumerate(cells):
        upper, legs = sculpt(CLIPS[name][key], layers=True)
        volume = np.where(upper[:,:,:,3,None]>0, upper, legs)
        normals, upper_normals = surface_normals(volume), surface_normals(upper)
        for row in range(8):
            angle = (row-2)*math.pi/4
            atlas.paste(bake(volume,angle,normals),(col*SIZE,row*SIZE))
            upper_sheet.paste(bake(upper,angle,upper_normals,shadow=False),(col*SIZE,row*SIZE))
    atlas.paste(atlas.crop((0,2*SIZE,atlas.width,3*SIZE)),(0,8*SIZE))
    # 與 test-sprite-stacks.py 相同的邊界規則：每格四周至少留 1 px。
    for row in range(len(ROWS)):
        for col in range(len(cells)):
            left,top,right,bottom = atlas.crop((col*SIZE,row*SIZE,(col+1)*SIZE,(row+1)*SIZE)).getbbox()
            assert min(left,top,SIZE-right,SIZE-bottom) >= 1, (row,col)
    for folder in (assets, output):
        atlas.save(folder/"meiling-attack.png")
    upper_sheet.save(assets/"meiling-attack-upper.png")
    bake_movement(assets)
    blink_sheet(assets)
    talk_portraits(assets)
    star_drop().save(assets/"meiling-eye-drop.png")
    expressions = {name:[CLIPS[name][k]["expr"] for k in range(len(CLIPS[name]))] for name in ORDER}
    metadata = dict(frameSize=SIZE, anchor=ANCHOR, rows=ROWS, clips=clips, expressions=expressions,
                    movement=dict(modes=["walk","run"], rowHeight=156, legStripTop=36),
                    blinkLids=3, bossScale=3)
    (assets/"meiling-poses.js").write_text("const meilingPoses = "+json.dumps(metadata,ensure_ascii=False)+";\n",encoding="utf-8")
    (output/"meiling-atlas.json").write_text(json.dumps(metadata,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    previews(atlas, clips, output)


if __name__ == "__main__":
    main()
