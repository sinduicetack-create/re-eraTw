"""Bake horizontal voxel sections into the game's directional pixel atlases."""
from functools import lru_cache
import json
import math
import runpy
from pathlib import Path

from sprite_rig import LOADOUT, Pose, unit

import numpy as np
from PIL import Image, ImageColor, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent
SIZE = 96
ANCHOR = (48, 84)
RADIUS = 36
DEPTH = 78
SIDE = RADIUS * 2 + 1
ROWS = ("E", "SE", "S", "SW", "W", "NW", "N", "NE", "AUTO")
POSES = ("ready", "windup", "strike", "recover", "left-step", "right-step", "blink")
Z, Y, X = np.ogrid[:DEPTH, -RADIUS:RADIUS+1, -RADIUS:RADIUS+1]
V, U = np.indices((SIZE, SIZE))
WHITE = "#fff3df"
SKIN = "#ffcfb7"
INK = "#312b46"


class Sculpt:
    def __init__(self):
        self.volume = np.zeros((DEPTH, SIDE, SIDE, 4), dtype=np.uint8)

    def paint(self, mask, color):
        rgb = ImageColor.getrgb(color) if isinstance(color, str) else color
        self.volume[np.broadcast_to(mask, self.volume.shape[:3])] = (*rgb, 255)

    def oval(self, center, radii, color, limit=True):
        x, y, z = center
        a, b, c = radii
        self.paint((((X-x)/a)**2 + ((Y-y)/b)**2 + ((Z-z)/c)**2 <= 1) & limit, color)

    def stroke(self, start, end, radii, color):
        steps = math.ceil(math.dist(start, end)) + 1
        for t in np.linspace(0, 1, steps):
            self.oval(tuple(a+(b-a)*t for a,b in zip(start,end)), radii, color)


HEAD_STUDIES = ROOT/"sprite-drafts"/"頭部試繪-01"


@lru_cache(maxsize=1)
def draw_head():
    return runpy.run_path(str(HEAD_STUDIES/"draw-heads.py"))["head"]


@lru_cache(maxsize=12)
def head_volume(name, expression, lid=0):
    """Wrap the hand-pixelled front on a rounded head, with hair and hat on the back."""
    if lid:
        art = np.asarray(draw_head()(name=="sakuya","ABC".index(expression),lid))
    else:
        with Image.open(HEAD_STUDIES/f"{name}-{expression}.png") as source:
            art = np.asarray(source.convert("RGBA"))
    maid = name == "sakuya"
    scale = 0.70
    u = np.rint(20+X/scale).astype(int)
    # Build the profile in physical space. The portrait supplies colour on
    # the forward scalp and cheeks; the crown, nose and jaw set their depth.
    model = Sculpt()
    hair = "#bfc2d3" if maid else "#428ac6"
    shade = "#85859e" if maid else "#365787"
    model.oval((0,1.5,60.0),(9.2,8.9,8.8),SKIN)
    model.oval((0,7.6,57.5),(5.2,2.0,3.7),SKIN)
    model.oval((0,10.0,59.2),(1.35,1.85,1.45),SKIN)
    model.oval((0,-1.4,61.8),(10.3,11.1,9.6),hair,(Y<3.5)|(Z>=65))
    for side in (-1,1):
        model.stroke((side*8.1,0,64),(side*9.0,2.8,56.6),(1.7,2.7,2.5),hair)
        if maid:
            for idx in range(4):
                model.oval((side*(8.1+.45*(idx%2)),3.4,56.4-1.65*idx),
                           (1.9,2.0,1.7),shade if idx%2 else hair)
            model.oval((side*8.5,3.7,50.3),(2.4,1.7,1.5),"#428876")
    v = np.rint((72-Z+0.68*Y)/scale).astype(int)
    pixel = art[v.clip(0,42),u.clip(0,41)]
    painted = ((model.volume[:,:,:,3]>0)&(Y>=2.5)&(abs(X)<9.0)
               &(v>=14)&(v<=32)&(pixel[:,:,:,3]>0))
    model.volume[painted]=pixel[painted]
    if maid:
        for x in range(-8,9,2):
            z = 70.9-(x/3.4)**2
            model.oval((x,-0.7,z),(1.85,2.8,2.15),"#9895a9")
            model.oval((x,0.3,z+0.7),(1.65,2.1,1.95),"#f3eff1")
    else:
        model.oval((0,-1.2,68),(13.4,12.4,1.55),"#383044")
        model.oval((0,-1.6,70.6),(9.6,9.2,4.2),"#484056")
        model.oval((0,-1.4,69.2),(9.8,9.2,1.05),"#795b70")
        for side in (-1,1):
            model.oval((side*8,3,70),(2.2,2.3,2.1),"#f39f8d")
            model.oval((side*10,2.5,71.5),(2.0,1.1,1),"#88b487")
    return model.volume


def sculpt(name, phase, cloth, weapon=None, key=None, include_head=True, gait=None, step=0, layers=False, lid=0):
    s = Sculpt()
    maid = name == "sakuya"
    stride = (0, 0, 0, 0, 1, -1, 0)[phase]
    sway = (0, 1, -2, -1, stride, stride, 0)[phase]
    dark_hair = "#8c9fbf" if maid else "#365aa3"
    weapon = weapon or LOADOUT[name][0]
    key = (0,1,3,5,0,0,0)[phase] if key is None else key
    rig = Pose(name,weapon,key,stride,gait,step)
    if gait:
        sway = 1.7*math.sin(step*math.pi/4-0.7) - (3 if gait!="walk" else 0)
    sway += (0,1,2,-3,-5,-2)[key] * (1.3 if not maid else 0.4)
    if weapon in ("sword","longSword"):
        sway += (0,1,2,3,-2,-3)[key] * (1.4 if weapon=="longSword" else 0.8)
    hem = 31 if maid else 32
    theta = np.arctan2(Y-sway*0.6, X)
    flare = np.clip((39-Z)/(39-hem),0,1)
    radius = 5.1 + flare*((8.4 if maid else 10.7) + 1.3*np.cos(9*theta))
    if weapon=="longSword":
        radius += flare*(0,0,1,3,4,2)[key]
    skirt = (Z>=hem) & (Z<=39) & (X**2+((Y-sway*0.6)*1.32)**2 <= radius**2)
    s.paint(skirt, cloth)
    s.paint(skirt & (np.cos(9*theta)<-0.55), "#293e6c" if maid else "#699ed6")
    s.paint(skirt & (Z == hem), "#efedf0" if maid else "#e8b975")
    if maid:
        apron = skirt & (Y>0) & (abs(X)<radius*(0.69+0.04*np.cos(Z))) & (Z>=hem+2)
        s.paint(apron, "#e1e5ed")
        s.paint(apron & (Z<=hem+3), WHITE)
        for side in (-1,1):
            s.oval((side*3,-4,38),(3.5,2,2.7), WHITE)
            s.stroke((side*2,-4,37),(side*4,-7,31),(1.3,1,1.5),"#dbe4ec")
    else:
        for i,color in enumerate(("#ed8675","#f4c66b","#82bb98")):
            s.paint(skirt & (Z==hem+2) & ((np.floor(theta*5).astype(int)%3)==i), color)
    # Shoulders taper into a fitted waist; collar, bib and sash sit on its surface.
    top = cloth if maid else "#f4eee3"
    s.oval((0,0,44),(7.4,4.3,8.4),top)
    s.oval((0,0,38.8),(5.4,3.9,2.1),"#f6f1ed" if maid else "#3a557e")
    s.oval((0,0,51),(2.7,2.7,4),SKIN)
    for side in (-1,1):
        s.oval((side*2.4,2.8,49),(2.6,1.9,2.4),WHITE)
        if maid:
            s.stroke((side*4.5,1.5,49),(side*2.4,3.7,40),(1.3,1,1.5),"#eef2f5")
    ribbon = "#369b82" if maid else "#bc524b"
    s.oval((0,4.1,47.2),(2.6,1.3,1.3),ribbon)
    s.stroke((0,4.1,47),(0.8,4.3,43),(1,1,1.2),ribbon)

    # The maid's short bob and the celestial's long, swept locks have separate volumes.
    if not maid:
        for i in range(-2,3):
            x = i*2.8
            end = (x*1.45+sway,-6.3-1.2*abs(i),31+abs(i)*2+i%2)
            s.stroke((x,-3.5,57), end, (3.4,2.8,4.3),
                     dark_hair if i%2 else "#518ad3")
            s.stroke((x,-6,55),(end[0],end[1]-2,end[2]+2),(1,1,2),"#74a9e3")
    if include_head:
        head = head_volume(name,"C" if phase==6 else "A",lid)
        solid = head[:,:,:,3]>0
        s.volume[solid] = head[solid]

    body = rig.skin(s.volume)
    s = Sculpt()
    arms = s
    legs = Sculpt()
    if gait == "ride":
        # Faceted keystone, ochre binding and paper streamers under the seat.
        float_z = math.sin(step*math.pi/4)
        height = Z - (15+float_z)
        rock = ((abs(X+height*0.13)*0.88 + abs(Y+3)*0.49 + abs(height)*0.91 < 18)
                & (X+Y*0.17<15) & (X-Y*0.12>-16) & (Y<13) & (Y>-18)
                & (height>-8+X*.12) & (height<10+X*.09-Y*.13))
        legs.paint(rock,"#74738b")
        legs.paint(rock & (X*0.7+Y*0.28+height*0.42 < -3),"#57576e")
        legs.paint(rock & (height>X*0.26+Y*0.48+4),"#a6a0ad")
        legs.paint(rock & (Y-X*0.35>8) & (height<4),"#514e64")
        legs.paint(rock & (abs(height+1+X*0.1)<1.4),"#d9b77a")
        braid = (np.floor((X+Y)*0.65).astype(int)%4)==0
        legs.paint(rock & braid & (abs(height+1+X*0.1)<1.4),"#a57c53")
        for side in (-1,1):
            legs.stroke((side*13,-5,14+float_z),(side*14,-9,9+float_z),(1.3,1,1.4),"#f0e3ca")
    for kind, side, root, bend, end in rig.limbs:
        s = arms if kind=="arm" else legs
        if kind == "arm":
            sleeve = SKIN if maid else top
            s.stroke(root,bend,(2.15,2.2,2.45),sleeve)
            s.stroke(bend,end,(1.65,1.7,1.8),sleeve)
            s.oval(root,(3.5,3.2,3.2),top)
            s.oval(end,(1.85,1.8,1.9),SKIN)
            continue
        sock = "#3c3848" if maid else "#312f40"
        s.stroke(root,bend,(2.65,2.45,2.5),SKIN if maid else sock)
        s.stroke(bend,end,(2,2,2.3),sock)
        thigh = root*0.49+bend*0.51
        s.stroke(thigh,bend,(2.7,2.5,2.1),sock)
        if maid:
            s.oval(thigh,(2.8,2.6,1.2),"#262333")
            s.stroke(root+[0,2,0],thigh+[0,2,0],(0.85,0.8,1),"#4a3848")
            cuff = bend*0.57+end*0.43
            s.stroke(end,cuff,(2.6,2.6,2.5),"#544151")
            s.oval(cuff,(2.9,2.9,1.4),"#795964")
        toe_up = 2 if gait=="run" and end[1]>6 else 0
        if toe_up:
            s.oval(end-rig.toe*1.5+[0,0,-2.3],(2,2,1.7),"#443441")
        s.oval(end+rig.toe*1.6+[0,0,toe_up-1.9],(2.7,4.3,2.1),"#443441")
        s.oval(end+rig.toe*2.5+[0,0,toe_up-1.4],(2.2,2,1.25),"#685360")

    s = arms
    # Grip and blade share the same rigid transform as both sword hands.
    if weapon in ("sword","longSword"):
        d=rig.upper(rig.blade)-rig.upper((0,0,0))
        hand=rig.hands[1]
        base=hand+d*2
        length = 22 if weapon=="longSword" or key in (0,5) else 16
        tip=base+d*length
        s.stroke(rig.hands[-1]-d*2,base,(1,1,1),"#774746")
        s.oval(base,(2.5,2,1.5),"#e7b465")
        # On contact the crescent takes over from the straight blade at the guard.
        if key not in (3,4):
            s.stroke(base+d*2,tip,(1.65,1.65,1.65),"#e96055")
            s.stroke(base+d*2+[0,0,1],tip+d,(0.95,1,1),"#ffdb87")
    elif weapon in ("knife","fan"):
        for side,hand in rig.hands.items():
            if key in (3,4) and weapon=="knife" and side==1:
                continue
            axis = (side,0.55,0.38)
            if weapon=="fan":
                axis = (0,1,0.05) if key==4 else (side*(1 if key in (0,2,5) else -1),0.85,0.25)
            if key in (0,5) or (weapon=="knife" and side==-1):
                axis = (0.3,0.4,-1) if side==1 else (0.65,0.35,0.8)
            d=unit(rig.upper(axis)-rig.upper((0,0,0)))
            s.stroke(hand+d,hand+3*d,(1,1,1),"#814752" if side==1 else "#37584e")
            s.stroke(hand+3*d,hand+12*d,(1.2,1,1.2),"#c1d6e7")
            s.oval(hand+12*d,(0.85,0.9,1),"#f3f8ff")
    elif weapon=="bolt" and key<3:
        hand=rig.hands[1]
        s.stroke(hand+[0,1,0],hand+[1,1,5],(1.7,0.8,1),"#fff0d6")
        s.oval(hand+[0,2,3],(1,0.7,1.25),"#d45854")
    # Composite in 3D; limbs in front of the dress remain visible from any yaw.
    empty=s.volume[:,:,:,3]==0
    s.volume[empty]=body[empty]
    if layers:
        return s.volume, legs.volume
    return np.where(s.volume[:,:,:,3,None]>0,s.volume,legs.volume)


def surface_normals(volume):
    # Average neighbouring occupancy before estimating the slope of a voxel surface.
    field = (volume[:,:,:,3] > 0).astype(np.float32)
    for axis in range(3):
        edge = [(0,0)]*3
        edge[axis] = (2,2)
        padded = np.moveaxis(np.pad(field,edge,mode="edge"),axis,0)
        length = field.shape[axis]
        smooth = sum(padded[i:i+length] for i in range(5)) / 5
        field = np.moveaxis(smooth,0,axis)
    nz, ny, nx = np.gradient(-field)
    norm = np.maximum(np.sqrt(nx*nx+ny*ny+nz*nz),0.001)
    return np.stack((nx/norm,ny/norm,nz/norm),axis=-1)


def project(volume, angle, squash=0.68, spacing=1, normals=None):
    cs, sn = math.cos(angle), math.sin(angle)
    side = U-ANCHOR[0]
    frame = np.zeros((SIZE, SIZE, 4), dtype=np.uint8)
    visible = np.zeros((3,SIZE,SIZE),dtype=int)
    for z, layer in enumerate(volume):
        depth = (V-ANCHOR[1]+round(z*spacing))/squash
        x = np.rint(side*cs+depth*sn).astype(int)+RADIUS
        y = np.rint(-side*sn+depth*cs).astype(int)+RADIUS
        valid = (x>=0)&(x<SIDE)&(y>=0)&(y<SIDE)
        pixels = layer[y.clip(0,SIDE-1),x.clip(0,SIDE-1)]
        solid = valid & (pixels[:,:,3] > 0)
        frame[solid] = pixels[solid]
        if normals is not None:
            visible[0,solid] = z
            visible[1,solid] = y[solid]
            visible[2,solid] = x[solid]
    if normals is not None:
        light = (-0.52*cs+0.40*sn, 0.52*sn+0.40*cs, 0.75)
        diffuse = normals[tuple(visible)] @ light
        tone = np.select([diffuse < -0.25,diffuse < 0.18,diffuse < 0.67],
                         [0.76,0.86,0.97],default=1.06)
        frame[:,:,:3] = (frame[:,:,:3]*tone[:,:,None]).clip(0,255)
    return Image.fromarray(frame)


def bake(volume, angle, normals, shadow=True):
    art = project(volume, angle, normals=normals)
    outline = Image.new("RGBA",art.size,"#383047")
    outline.putalpha(art.getchannel("A").filter(ImageFilter.MaxFilter(3)))
    base = Image.new("RGBA",art.size)
    if shadow:
        ImageDraw.Draw(base).ellipse((35,81,61,87), fill=(33,26,48,86))
    base.alpha_composite(outline)
    base.alpha_composite(art)
    return base


def sword_arc(weapon, key, angle):
    """Draw a curved exposure of the swinging blade, rooted at the projected guard."""
    prev = Pose("tenshi",weapon,key-1)
    curr = Pose("tenshi",weapon,key)
    cs, sn = math.cos(angle), math.sin(angle)
    def project_point(point):
        x,y,z = point
        return np.array((ANCHOR[0]+cs*x-sn*y, ANCHOR[1]+0.68*(sn*x+cs*y)-z))

    edge = curr.upper(curr.blade)-curr.upper((0,0,0))
    guard = project_point(curr.hands[1]+2*edge)
    forward = unit(project_point(curr.hands[1]+12*edge)-project_point(curr.hands[1]))
    normal = np.array((-forward[1],forward[0]))
    old_edge = prev.upper(prev.blade)-prev.upper((0,0,0))
    old_tip = project_point(prev.hands[1]+18*old_edge)
    if np.dot(old_tip-guard,normal) < 0:
        normal *= -1
    spin = weapon=="longSword"
    radius = (23 if spin else 19) * (1 if key==3 else 0.88)
    turn = math.radians((161 if spin else 143) if key==3 else 155)
    samples = np.linspace(0,1,42)
    points = []
    for t in samples:
        a = turn*t
        spine = radius*(math.sin(a)*forward + (1-math.cos(a))*normal)
        outward = math.sin(a)*forward-math.cos(a)*normal
        width = radius*0.28*math.sin(math.pi*t)**0.85
        points.append((spine,outward*width))
    # Keep the grip fixed when foreshortening a swing close to the atlas edge.
    scale = 1.0
    for spine, spread in points:
        for offset in (spine+spread,spine-spread):
            for start, delta in zip(guard,offset):
                if abs(delta)>1e-6:
                    limit = SIZE-2-start if delta>0 else start-1
                    scale = min(scale,limit/abs(delta))
    def contour(amount):
        return [tuple(np.rint(guard+scale*(spine+amount*spread)).astype(int))
                for spine,spread in points]

    arc = Image.new("RGBA",(SIZE,SIZE))
    pen = ImageDraw.Draw(arc)
    colors = ("#a5274a","#ff733e","#fff1af") if key==3 else ("#8f2748","#db4549","#ffb96b")
    outer = contour(1)
    for inset,color in zip((-1,-0.54,0.44),colors):
        pen.polygon(outer+contour(inset)[::-1],fill=color)
    return arc


def clip_layout(name):
    weapons = LOADOUT[name]
    cells = [(weapons[0], phase, key) for phase,key in enumerate((0,1,3,5,0,0,0))]
    cells.extend((weapons[0],0,key) for key in (2,4))
    clips = {weapons[0]: [0,1,7,2,8,3]}
    for weapon in weapons[1:]:
        clips[weapon] = list(range(len(cells),len(cells)+6))
        cells.extend((weapon,0,key) for key in range(6))
    return cells,clips


def draw_rig(name, weapon, key, angle):
    rig = Pose(name,weapon,key)
    frame = Image.new("RGBA",(SIZE,SIZE))
    pen = ImageDraw.Draw(frame)
    cs,sn = math.cos(angle),math.sin(angle)
    def point(p):
        x,y,z=p
        return (round(ANCHOR[0]+cs*x-sn*y),round(ANCHOR[1]+0.68*(sn*x+cs*y)-z))
    for kind, side, root, bend, end in rig.limbs:
        tint = "#ffd796" if side==1 else "#84c3d4"
        pen.line([point(root),point(bend),point(end)],fill=tint,width=2)
        for joint in (root,bend,end):
            x,y=point(joint)
            pen.ellipse((x-1,y-1,x+1,y+1),fill="white")
    pen.line([point(rig.body((0,0,z))) for z in (30,40,49,60)],fill="#dcaacc",width=2)
    x,y=point(rig.body((0,0,60)))
    pen.ellipse((x-6,y-8,x+6,y+8),outline="#dcaacc")
    if weapon in ("sword","longSword"):
        d=rig.upper(rig.blade)-rig.upper((0,0,0))
        pen.line([point(rig.hands[-1]),point(rig.hands[1]+d*18)],fill="#ff856b",width=2)
    return frame


def release_grips():
    # Atlas coordinates of the active wrist at each contact pose, in runner row order.
    grips = {}
    for weapon, keys in (("knife", [(3,1)]), ("fan", [(1,1),(3,-1),(4,1)])):
        grips[weapon] = []
        for row in range(8):
            angle = (row-2)*math.pi/4
            cs, sn = math.cos(angle), math.sin(angle)
            points = []
            for key, side in keys:
                x,y,z = Pose("sakuya",weapon,key).hands[side]
                points.append([round(ANCHOR[0]+cs*x-sn*y), round(ANCHOR[1]+0.68*(sn*x+cs*y)-z)])
            grips[weapon].append(points)
    return grips


# Eyelids close quickly and reopen more slowly. The ornament keeps falling
# for another half-second after the face has returned to its resting pose.
BLINK_LIDS = (1,2,3,2,1,0,0,0,0,0,0)
BLINK_MS = (55,45,85,65,65,70,80,90,100,100,110)


def ornament(name):
    if name=="sakuya":
        rows=("...x...","...x...","..xox..","xxowoxx","..xox..","...x...","...x...")
        colours={"x":"#dda53f","o":"#ffe285","w":"#fff9d9"}
    else:
        rows=(".xx.xx.","xooxoox","xwoooox",".xooox.","..xox..","...x...")
        colours={"x":"#c25185","o":"#ff9fc9","w":"#ffe4ec"}
    im=Image.new("RGBA",(7,7))
    pen=ImageDraw.Draw(im)
    for y,row in enumerate(rows):
        for x,mark in enumerate(row):
            if mark in colours:
                pen.point((x,y),fill=colours[mark])
    return im


def add_ornament(frame, glyph, index, eye, scale=1):
    if index<2:
        return
    t=(index-2)/9
    side=max(2,round(7*scale*(1 if t<0.55 else 1-(t-0.55)*1.8)))
    icon=glyph.resize((side,side),Image.Resampling.NEAREST)
    x,y=eye
    frame.alpha_composite(icon,(round(x+scale*(2+8*t)),round(y+scale*(12*t*t+3*t)-side/2)))


def save_blink(path, rest, frames, idle_ms):
    rest.save(path,format="WEBP",save_all=True,append_images=frames,
              duration=[idle_ms,*BLINK_MS],loop=0,lossless=True,method=4)


def blink_assets(name, cloth, assets):
    glyph=ornament(name)
    glyph.save(assets/f"{name}-eye-drop.png")
    # Only the three non-resting eyelid shapes need a battle atlas.
    sheet=Image.new("RGBA",(SIZE*3,SIZE*8))
    for lid in (1,2,3):
        volume=sculpt(name,0,cloth,lid=lid)
        normals=surface_normals(volume)
        for row in range(8):
            sheet.paste(bake(volume,(row-2)*math.pi/4,normals),((lid-1)*SIZE,row*SIZE))
    sheet.save(assets/f"{name}-idle-blink.png")
    # Reuse the painted selection portrait's own half-open and closed poses.
    with Image.open(assets/f"{name}-blink.webp") as original:
        poses=[]
        for index in range(original.n_frames):
            original.seek(index)
            poses.append(original.convert("RGBA"))
    eye=(191,136) if name=="sakuya" else (215,147)
    menu=[]
    for index,lid in enumerate(BLINK_LIDS):
        pose=(2 if lid==3 else (1 if index<2 else 3)) if lid else 0
        frame=poses[min(pose,len(poses)-1)].copy()
        add_ornament(frame,glyph,index,eye,2)
        menu.append(frame)
    save_blink(assets/f"{name}-select-blink.webp",poses[0],menu,2800)


def dialogue_portraits(name, cloth, assets):
    # Keep the original face pixels in close-up. Project the matching torso
    # at the guard pose and align the drawn chin with its neck joint.
    volume = sculpt(name,0,cloth,include_head=False)
    torso = bake(volume,0,surface_normals(volume))
    crop = torso.crop((21,13,76,61)).resize((88,77),Image.Resampling.NEAREST)
    for expression in ("A","B","C"):
        def portrait(lid):
            head=draw_head()(name=="sakuya","ABC".index(expression),lid)
            frame=crop.copy()
            frame.alpha_composite(head,(23,0))
            return frame.crop((12,0,76,57))
        rest=portrait(0)
        rest.save(assets/f"{name}-talk-{expression}.png")
        frames=[]
        for index,lid in enumerate(BLINK_LIDS):
            frame=portrait(lid)
            eye=(37,23) if expression!="C" else (35,23)
            add_ornament(frame,ornament(name),index,eye)
            frames.append(frame)
        save_blink(assets/f"{name}-talk-{expression}.webp",rest,frames,1050)



def bake_movement(name,cloth,assets):
    modes = ("walk","run","ride") if name=="tenshi" else ("walk","run")
    # Per facing: full sprite then a compact strip of independent legs for attacks.
    strip_top = 36
    row_height = SIZE*2-strip_top
    sheet = Image.new("RGBA",(len(modes)*8*SIZE,8*row_height))
    for mode, gait in enumerate(modes):
        for step in range(8):
            upper,legs = sculpt(name,0,cloth,gait=gait,step=step,layers=True)
            whole = np.where(upper[:,:,:,3,None]>0,upper,legs)
            normals = surface_normals(whole)
            feet_normals = surface_normals(legs)
            x = (8*mode+step)*SIZE
            for row in range(8):
                angle=(row-2)*math.pi/4
                y=row*row_height
                sheet.paste(bake(whole,angle,normals),(x,y))
                lower=bake(legs,angle,feet_normals)
                assert lower.getbbox()[1]>=strip_top
                sheet.paste(lower.crop((0,strip_top,SIZE,SIZE)),(x,y+SIZE))
    sheet.save(assets/f"{name}-movement.png")
    return sheet


def ricochet_icon():
    icon = Image.new("RGBA", (24, 24))
    pen = ImageDraw.Draw(icon)
    pen.line([(2,14),(3,5),(18,5),(12,11)], fill="#7499cb", width=2)
    pen.line([(3,5),(18,5)], fill="#c8eeff")
    pen.line([(19,2),(19,8)], fill="#e2f5ff")
    pen.polygon([(3,21),(8,14),(16,9),(12,16)], fill="#627799")
    pen.polygon([(3,21),(9,14),(15,10),(11,15)], fill="#edffff")
    pen.line([(13,10),(16,13)], fill="#adbecd", width=2)
    pen.line([(15,10),(18,7)], fill="#813d53", width=2)
    return icon


def main():
    output = ROOT/"character-sprites"
    assets = ROOT/"dist"/"assets"
    ricochet_icon().save(assets/"weapon-mirror.png")
    metadata = dict(frameSize=SIZE,anchor=ANCHOR,rows=ROWS,baseColumns=POSES,
                    attackProgress=[0,.17,.34,.48,.65,.82],characters={}, grips=release_grips())
    stages = []
    for name, point in (("sakuya",(221,266)), ("tenshi",(294,458))):
        with Image.open(ROOT/"sprite-drafts"/f"{name}-draft.png") as draft:
            cloth = draft.convert("RGB").getpixel(point)
        blink_assets(name,cloth,assets)
        dialogue_portraits(name,cloth,assets)
        cells, clips = clip_layout(name)
        metadata["characters"][name] = clips
        atlas = Image.new("RGBA",(SIZE*len(cells),SIZE*len(ROWS)))
        upper_sheet = Image.new("RGBA",(SIZE*len(cells),SIZE*8))
        for col,(weapon,phase,key) in enumerate(cells):
            upper,legs = sculpt(name,phase,cloth,weapon,key,layers=True)
            volume = np.where(upper[:,:,:,3,None]>0,upper,legs)
            upper_normals = surface_normals(upper)
            if col == 0:
                slices = Image.new("RGBA",(SIDE*len(volume),SIDE))
                for z, layer in enumerate(volume):
                    slices.paste(Image.fromarray(layer),(SIDE*z,0))
                slices.save(output/f"{name}-slices.png")
            normals = surface_normals(volume)
            for row in range(8):
                angle = (row-2)*math.pi/4
                upper_tile = bake(upper,angle,upper_normals,shadow=False)
                tile = bake(volume,angle,normals)
                if weapon in ("sword","longSword") and key in (3,4):
                    arc = sword_arc(weapon,key,angle)
                    upper_tile = Image.alpha_composite(arc,upper_tile)
                    tile = Image.alpha_composite(arc,tile)
                upper_sheet.paste(upper_tile,(col*SIZE,row*SIZE))
                atlas.paste(tile,(col*SIZE,row*SIZE))
        atlas.paste(atlas.crop((0,2*SIZE,atlas.width,3*SIZE)),(0,8*SIZE))
        for folder in (assets,output):
            atlas.save(folder/f"{name}-attack.png")
        upper_sheet.save(assets/f"{name}-attack-upper.png")
        bake_movement(name,cloth,assets)
        stages.append((name,atlas,clips))
    frames=[]
    rigs=[]
    for row in (2,1,0,7,6,5,4,3):
        for key in range(6):
            panel=Image.new("RGBA",(2*SIZE,SIZE),"#aca4a6")
            comparison=Image.new("RGBA",(4*SIZE,SIZE),"#393746")
            for idx,(name,atlas,clips) in enumerate(stages):
                weapon=LOADOUT[name][0]
                col=clips[weapon][key]
                tile=atlas.crop((col*SIZE,row*SIZE,(col+1)*SIZE,(row+1)*SIZE))
                panel.alpha_composite(tile,(idx*SIZE,0))
                comparison.alpha_composite(draw_rig(name,weapon,key,(row-2)*math.pi/4),(idx*2*SIZE,0))
                comparison.alpha_composite(tile,((idx*2+1)*SIZE,0))
            frames.append(panel.resize((384,192),Image.Resampling.NEAREST))
            rigs.append(comparison.resize((768,192),Image.Resampling.NEAREST))
    for filename,sequence in (("stack-preview.gif",frames),("rig-preview.gif",rigs)):
        sequence[0].save(output/filename,save_all=True,append_images=sequence[1:],duration=145,loop=0,disposal=2)
    # A classic script also loads when the player opens dist/index.html from disk.
    (assets/"poses.js").write_text("const spritePoses = " + json.dumps(metadata) + ";\n",encoding="utf-8")
    for folder in (assets,output):
        (folder/"atlas.json").write_text(json.dumps(metadata,indent=2)+"\n",encoding="utf-8")


if __name__ == "__main__":
    main()
