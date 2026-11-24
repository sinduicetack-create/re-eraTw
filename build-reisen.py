"""Bake Reisen from the project illustration using the shared skeleton and slice renderer."""
import json
import math
import runpy
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from sprite_rig import Pose


ROOT = Path(__file__).resolve().parent
B = runpy.run_path(str(ROOT / "build-sprite-atlases.py"))
Sculpt, X, Y, Z = (B[key] for key in ("Sculpt", "X", "Y", "Z"))
SIZE = B["SIZE"]
ASSETS = ROOT / "dist" / "assets"
STUDIO = ROOT / "character-sprites"
HAIR, SHADE, GLEAM = "#c599cd", "#936d9f", "#efd0e6"
JACKET, LAPEL, SKIN = "#494055", "#64516a", "#ffcfbb"
CREAM, ROSE, INK = "#fff0e8", "#e899ad", "#4a314c"


@lru_cache(maxsize=32)
def body(sway, lid):
    s = Sculpt()
    # Fluted bell skirt. The same folds continue around the back.
    fold = np.cos(9 * np.arctan2(Y, X))
    width = 6 + (34-Z)*0.48 + fold*0.9
    skirt = (Z<=34) & (Z>=19+fold) & (X**2+((Y+sway*0.22)*1.12)**2 <= width**2)
    s.paint(skirt, "#ffe2e4")
    s.paint(skirt & (fold < -0.55), "#e9abbc")
    s.paint(skirt & (fold > 0.55), CREAM)
    s.oval((0,0,40),(7.2,4.8,10),JACKET)
    s.oval((0,0,33),(7.5,4.8,3.7),JACKET)
    s.oval((0,0,49),(2.8,2.8,4),SKIN)
    shirt = (Z>=39)&(Z<=49)&(abs(X)<(Z-37)*0.44)&(Y>=2)&(Y<=4)
    s.paint(shirt, CREAM)
    for sign in (-1,1):
        s.stroke((sign*4.5,3,48),(sign*1.5,4.5,40),(1.0,0.9,1.2),LAPEL)
    s.stroke((0,4.4,47),(0,5,41),(1.3,1.0,1.3),"#be415d")
    for z in (38,35):
        s.oval((1.3,4.4,z),(0.9,0.8,0.8),"#deb981")
    # Hair tapers to separate wisps, well below the edge of the blazer.
    for i in range(-3,4):
        top = (i*2.4,-4,58)
        middle = (i*3,-5-2*(1-abs(i)/3),40)
        end = (i*3.6+sway,-6-abs(sway)*0.6,26+abs(i)*2+i%2)
        s.stroke(top,middle,(3.0,2.8,3.2),HAIR)
        s.stroke(middle,end,(2.1,1.9,2.6),SHADE if i%3==0 else HAIR)
        s.stroke((top[0],-6,55),(middle[0],middle[1]-2,41),(0.9,1,1.6),GLEAM)
    s.oval((0,1,56),(8.9,8.2,8.3),SKIN)
    s.oval((0,-1.5,57.8),(10,9.4,8.7),HAIR,(Y<3)|(Z>=60))
    # Saddle-shaped bands of light pick out the parting even from the back.
    for x in (-6,-3,3,7):
        z = 65.5-abs(x)*0.26
        s.stroke((x-1,-3,z),(x,2,z+0.25),(0.95,1.5,0.85),GLEAM)
    s.oval((0,8.6,54.5),(1.1,1.2,1.1),SKIN)
    s.oval((0,8.4,52.8),(1.25,0.9,0.6),"#bb777e")
    # Thick upper lashes, ruby iris, single bright glint; eyelids descend over iris.
    for sign in (-1,1):
        x = sign*4
        s.oval((x,7.7,57.4),(2.6,1.2,1.9),CREAM)
        s.oval((x,8.4,57.5),(1.8,1.0,1.8),"#c53a55")
        s.oval((x,8.9,58.0),(1.1,0.75,1.0),"#92234b")
        s.oval((x-0.7,9.0,58.4),(0.8,0.65,0.7),"#fff5ef")
        if lid:
            s.oval((x,8,59),(2.8,1.5,1+lid*0.65),SKIN)
        s.oval((x,8.2,59-lid),(2.55,1.3,0.65),INK)
        s.oval((sign*5.7,7.0,54.8),(1.55,1.1,0.65),"#edabac")
        s.stroke((sign*7,1,62),(sign*9,4,51),(2,2.5,2.9),HAIR)
    for x,z in ((-6,59),(-2,60),(2,61),(6,60)):
        s.stroke((x-1,2,64),(x+1,7,z),(2,1.8,1.5),HAIR)
    # Reference has a sideways folded ear and a taller hooked ear. The pink
    # inner surface follows each bend; extensions taper to pointed white tips.
    for base, bend, tip in [((-4,0,64),(-7,-1,70),(-20,1,65)),
                            ((4,-1,64),(7,-2,72),(1,-4,74))]:
        for start,end,taper in ((base,bend,False),(bend,tip,True)):
            for t in np.linspace(0,1,17):
                x,y,z = np.array(start)*(1-t)+np.array(end)*t
                x += sway*0.23*(z-64)/10
                r = 1.3+1.45*math.sin(math.pi*t) if taper else 1.8+0.7*t
                if taper:
                    r *= 1-0.64*t*t
                s.oval((x,y,z),(r,1.6,r),CREAM)
                if 0.12<t<0.88:
                    s.oval((x,y+1,z),(r*0.57,0.9,r*0.53),ROSE if taper else "#cf708e")
    return s.volume


def fingertip(rig):
    return rig.hands[1] + rig.upper((0,4,1)) - rig.upper((0,0,0))


def sculpt(weapon="lunar", key=0, gait=None, step=0, lid=0):
    rig = Pose("reisen", weapon, key, gait=gait, step=step)
    sway = round(3*math.sin(step*math.pi/4)) if gait else (0,-2,-3,1,3,1)[key]
    upper = Sculpt()
    upper.volume = rig.skin(body(sway,lid))
    legs = Sculpt()
    for kind,side,root,bend,end in rig.limbs:
        if kind == "leg":
            legs.stroke(root,bend,(2.6,2.5,2.6),SKIN)
            legs.stroke(bend,end,(2.0,2.1,2.4),SKIN)
            legs.stroke(end,end*0.68+bend*0.32,(2.4,2.4,1.7),CREAM)
            legs.oval(end*0.68+bend*0.32,(2.9,2.7,1.6),"#f4d7db")
            legs.oval(end+[0,1.2,-1.4],(2.7,4.0,2.1),"#894c50")
            legs.oval(end+[0,2.4,-1.0],(2.1,2,1.0),"#bb746c")
        else:
            upper.stroke(root,bend,(2.7,2.6,2.6),JACKET)
            upper.stroke(bend,end,(2.1,2.2,2.2),JACKET)
            upper.oval(end*0.86+bend*0.14,(2.3,2,1.2),CREAM)
            upper.oval(end,(1.8,1.8,1.7),SKIN)
            if side==1:
                if weapon=="lunar":
                    upper.stroke(end,fingertip(rig),(0.95,1,0.9),SKIN)
                    upper.oval(end+[1,0,2],(0.9,0.9,1.5),SKIN)
                else:
                    upper.oval(end+[0,0,2],(1.8,0.8,3.3),CREAM)
                    upper.oval(end+[0,1,2],(1,0.6,1.6),"#d35975")
    return upper.volume, legs.volume


def directions(volume, shadow=True):
    normals = B["surface_normals"](volume)
    for row in range(8):
        yield B["bake"](volume,(row-2)*math.pi/4,normals,shadow)


def whole(upper, legs):
    return np.where(upper[:,:,:,3,None]>0,upper,legs)


def portrait(lid):
    """Hand-clustered conversation close-up at native 72 x 80 resolution."""
    im = Image.new("RGBA",(72,80))
    d = ImageDraw.Draw(im)
    def poly(points,colour,edge=None):
        d.polygon(points,fill=colour,outline=edge)
    # Far hair, then the shoulders and collar of the school blazer.
    poly([(18,37),(56,31),(60,45),(60,56),(68,68),(63,67),(71,77),(53,79),(28,75),(9,79),(14,68),(4,72),(12,60)],SHADE,INK)
    poly([(18,48),(22,50),(17,65),(8,70),(14,63)],HAIR)
    poly([(51,46),(57,48),(59,59),(64,66),(57,63),(54,57)],HAIR)
    poly([(7,79),(13,69),(27,64),(44,63),(60,69),(66,79)],JACKET,INK)
    poly([(26,65),(32,62),(42,62),(47,66),(37,78)],CREAM)
    poly([(23,66),(27,63),(36,77),(34,79),(26,73),(28,71)],LAPEL)
    poly([(46,64),(52,67),(45,71),(47,73),(39,79),(36,79)],LAPEL)
    poly([(32,66),(38,65),(40,68),(37,70),(39,77),(36,79),(33,76),(35,70)],"#ad3857")
    # Unequal folded ears share the rose inner-ear markings of the model.
    poly([(26,29),(22,18),(19,15),(11,19),(2,20),(0,22),(4,16),(14,11),(23,9),(27,12),(33,25)],CREAM,INK)
    poly([(5,18),(14,13),(21,12),(16,15),(11,17)],"#edb4c4")
    poly([(21,14),(24,13),(30,24),(28,26)],"#d17797")
    poly([(41,26),(47,16),(44,11),(36,5),(33,1),(39,1),(48,5),(55,14),(54,18),(47,28)],CREAM,INK)
    poly([(38,4),(46,7),(51,13),(47,11)],"#efb4c3")
    poly([(47,15),(52,13),(52,18),(46,25),(43,25)],"#c86b8a")
    # A turned chin and the shadow under the fringe keep the eyes readable.
    poly([(17,40),(24,28),(42,26),(54,36),(53,51),(48,58),(39,65),(32,64),(23,59),(18,51)],"#e9a7a6",INK)
    poly([(19,43),(26,35),(43,32),(51,39),(50,54),(39,62),(34,63),(25,58)],"#ffdbca")
    d.line([(29,58),(31,59),(34,59)], fill="#f5beb6")
    for x,y,w in [(22,44,9),(39,42,10)]:
        d.line([(x,y-3),(x+3,y-4),(x+w-2,y-4)],fill="#936778")
        if lid<3:
            top=y+lid
            poly([(x,top+1),(x+2,top),(x+w-1,top),(x+w-2,y+5),(x+2,y+6)],"#fff6ed")
            d.rectangle((x+3,top,x+w-3,y+5),fill="#bf344f")
            d.rectangle((x+4,top,x+w-4,y+3),fill="#732d55")
            d.line((x+4,y+5,x+w-4,y+5),fill="#f16d69")
            d.point((x+3,top+1),fill="white")
        d.line([(x-1,y+lid),(x+2,y+lid-1),(x+w-2,y+lid-1),(x+w,y+lid-2)],fill=INK,width=2)
        d.line((x+2,y+8,x+5,y+8),fill="#eeaaa9")
    d.point((36,52),fill="#e29e9b")
    d.line([(35,57),(39,56),(40,55)],fill="#a56b78")
    # Swept bangs and long cheek locks. Use stepped highlights in groups.
    poly([(13,46),(13,38),(17,30),(24,25),(33,22),(43,23),(51,27),(56,34),(58,42),(57,56),(59,64),(54,61),(49,52),(52,43),(48,33),(43,38),(37,41),(40,34),(32,41),(29,43),(31,36),(24,42),(18,47),(19,54),(23,61),(18,59),(13,51),(11,56)],HAIR,INK)
    poly([(14,40),(17,32),(25,26),(35,23),(41,24),(30,27),(24,31),(18,35)],"#e7c4dd")
    poly([(20,38),(24,32),(30,29),(27,33)],GLEAM)
    poly([(30,39),(36,29),(40,27),(36,33)],"#dcb1d4")
    poly([(44,27),(50,30),(54,35),(55,39),(51,34)],GLEAM)
    d.line([(18,42),(17,48),(20,55)],fill="#ab80b0")
    d.line([(54,45),(53,52),(56,58)],fill=SHADE)
    return im.resize((144,160),Image.Resampling.NEAREST)

def main():
    clips = {weapon:list(range(i*6,i*6+6)) for i,weapon in enumerate(("lunar","bolt"))}
    attack = Image.new("RGBA",(12*SIZE,9*SIZE))
    torso = Image.new("RGBA",(attack.width,8*SIZE))
    for weapon,cols in clips.items():
        for key,col in enumerate(cols):
            upper,legs = sculpt(weapon,key)
            for row,(frame,top) in enumerate(zip(directions(whole(upper,legs)),directions(upper,False))):
                bounds = frame.getbbox()
                assert min(bounds[0],bounds[1],SIZE-bounds[2],SIZE-bounds[3]) >= 1, (weapon,key,row,bounds)
                attack.paste(frame,(col*SIZE,row*SIZE))
                torso.paste(top,(col*SIZE,row*SIZE))
    attack.paste(attack.crop((0,2*SIZE,attack.width,3*SIZE)),(0,8*SIZE))
    attack.save(ASSETS/"reisen-attack.png")
    torso.save(ASSETS/"reisen-attack-upper.png")
    motion = Image.new("RGBA",(16*SIZE,8*156))
    for mode,gait in enumerate(("walk","run")):
        for step in range(8):
            upper,legs = sculpt(gait=gait,step=step)
            for row,(frame,lower) in enumerate(zip(directions(whole(upper,legs)),directions(legs))):
                x,y = (8*mode+step)*SIZE, row*156
                motion.paste(frame,(x,y))
                motion.paste(lower.crop((0,36,SIZE,SIZE)),(x,y+SIZE))
    motion.save(ASSETS/"reisen-movement.png")
    blink = Image.new("RGBA",(3*SIZE,8*SIZE))
    for lid in (1,2,3):
        for row,frame in enumerate(directions(whole(*sculpt(lid=lid)))):
            blink.paste(frame,((lid-1)*SIZE,row*SIZE))
    blink.save(ASSETS/"reisen-idle-blink.png")
    busts = [portrait(lid) for lid in range(4)]
    portrait_icon = Image.new("RGBA",(160,160))
    portrait_icon.alpha_composite(busts[0],(8,0))
    portrait_icon.save(ASSETS/"reisen-portrait.png")
    busts[0].save(ASSETS/"reisen-select-blink.webp",lossless=True,save_all=True,
                  append_images=[busts[i] for i in (1,2,3,2,1)],duration=[1900,55,45,85,65,65],loop=0)
    glow = Image.new("RGBA",(9,9))
    d = ImageDraw.Draw(glow)
    d.ellipse((1,2,7,6),fill="#c43662"); d.rectangle((3,3,5,5),fill="#ffdfdb")
    glow.save(ASSETS/"reisen-eye-drop.png")
    icon = Image.new("RGBA",(24,24))
    d = ImageDraw.Draw(icon)
    for box,color in [((1,6,22,17),INK),((2,7,21,16),"#cb4672"),((6,8,17,15),"#ff95ae"),((9,10,15,13),"#fff2e4")]:
        d.ellipse(box,fill=color)
    icon.save(ASSETS/"weapon-lunar.png")
    x,y,z = fingertip(Pose("reisen","lunar",3))
    grips = []
    for row in range(8):
        a = (row-2)*math.pi/4
        grips.append([[round(48+x*math.cos(a)-y*math.sin(a)),round(84-z+0.68*(x*math.sin(a)+y*math.cos(a)))]])
    (ASSETS/"reisen-poses.js").write_text("const reisenPoses = "+json.dumps(dict(clips=clips,grips=grips))+";\n",encoding="utf8")
    frames = []
    for step in range(64):
        panel = Image.new("RGBA",(3*SIZE,SIZE),"#342d43")
        row = (2+step//8)%8
        key = (0,1,2,3,3,4,5,0)[step%8]
        for col,(sheet,x,y) in enumerate([(attack,key*SIZE,row*SIZE),(motion,(step%8)*SIZE,row*156),(motion,(8+step%8)*SIZE,row*156)]):
            panel.alpha_composite(sheet.crop((x,y,x+SIZE,y+SIZE)),(col*SIZE,0))
        frames.append(panel.resize((576,192),Image.Resampling.NEAREST))
    frames[0].save(STUDIO/"reisen-preview.gif",save_all=True,append_images=frames[1:],duration=110,loop=0,disposal=2)


if __name__=="__main__":
    main()
