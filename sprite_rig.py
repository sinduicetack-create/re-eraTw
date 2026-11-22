"""Weapon pose keys in model space. The preview and voxel skin share these joints."""
import math
import numpy as np

LOADOUT = {"sakuya": ("knife", "fan", "bolt"), "tenshi": ("sword", "longSword", "pulse", "bolt")}
# Six keys: guard, gather, lead-in, release, overshoot, settle.
TURNS = {
    "knife": (3,-27,-16,22,29,10), "fan": (-29,32,21,-33,6,0),
    "sword": (-8,-57,-42,26,58,21), "longSword": (-12,-69,-27,83,179,280),
    "pulse": (5,-12,-18,9,18,5), "bolt": (0,-18,-12,14,22,6),
}
WEIGHT = ((0,0,0),(-2,-1,-3),(-1,1,-2),(3,4,-3),(4,3,-4),(1,1,-1))
GRIP = ((5,7,41),(6,6,52),(5,8,53),(1,12,44),(-5,9,39),(0,7,41))
EDGE = ((0.68,0.26,0.68),(0.48,-0.74,0.47),(0.71,-0.31,0.63),
        (-0.25,0.96,0.10),(-0.85,0.46,-0.24),(-0.54,0.55,0.63))
THROW = ((9,5,40),(9,2,51),(10,5,50),(6,16,46),(3,15,43),(7,8,40))
RIGHT_CUT = ((12,1,52),(-4,13,39),(5,6,38),(9,3,42),(4,19,44),(8,5,40))
LEFT_CUT = ((-7,5,41),(-10,2,43),(-13,1,50),(3,14,39),(-6,9,41),(-8,5,40))
CHARM = ((7,5,40),(2,7,48),(4,9,52),(6,14,47),(9,12,44),(8,5,42))
STONE = ((8,4,39),(8,3,53),(6,5,60),(5,10,47),(8,8,37),(8,6,40))


def unit(vector):
    return vector / max(np.linalg.norm(vector), 0.001)


def hinge(start, end, pole, length):
    axis = unit(end-start)
    outward = unit(pole - axis*np.dot(axis,pole))
    bend = math.sqrt(max(1.0, length**2-np.dot(end-start,end-start)/4))
    return (start+end)/2 + outward*bend


class Pose:
    def __init__(self, name, weapon, key, stride=0, gait=None, step=0):
        self.weapon, self.key = weapon, key
        self.turn = math.radians(TURNS[weapon][key])
        self.pivot = math.radians((0,-12,-8,57,145,253)[key]) if weapon=="longSword" else 0
        self.toe = np.array((-math.sin(self.pivot),math.cos(self.pivot),0))
        self.shift = np.array(WEIGHT[key]) * (1 if name=="tenshi" else 0.64)
        cycle = step / 8
        swing = math.sin(2 * math.pi * cycle)
        bounce = math.cos(4 * math.pi * cycle)
        if gait:
            lean, dip = {"walk": (1.1, 1.0), "run": (6.0, 2.0), "ride": (2.0, 1.0)}[gait]
            self.shift = np.array((1.2*swing, lean, -dip*(1+bounce)))
            if gait == "run":
                self.shift[2] -= 1.5
            self.turn += math.radians(swing * (11 if gait == "run" else 6))
            if gait == "ride":
                self.shift = np.array((swing, 2.8, -9.0 + swing))
        self.limbs = []
        self.hands = {}
        self.blade = unit(np.array(EDGE[key]))
        grip = np.array(GRIP[key],dtype=float)
        for side in (-1,1):
            hip = self.body((side*4,0,32))
            spread = 1.8 if name=="tenshi" else 0.8
            pivot = (0,1,1,3,4,1)[key] if weapon=="longSword" else 0
            ankle = np.array((side*(5+spread),side*(2+spread+4*stride+pivot),4+max(0,side*stride)*2))
            if gait in ("walk","run"):
                # During stance the foot travels backward at constant speed.
                # During swing it rises and returns in a smooth arc.
                t = (cycle + (0.5 if side < 0 else 0)) % 1
                stance, reach, height = (0.50,9.5,6) if gait=="walk" else (0.375,10.8,12)
                if t < stance:
                    travel = 1 - 2*t/stance
                    lift = 0
                else:
                    flight = (t-stance)/(1-stance)
                    travel = -math.cos(math.pi*flight)
                    lift = height*math.sin(math.pi*flight)
                ankle = np.array((side*4.3,reach*travel,4+lift))
            elif gait == "ride":
                ankle = np.array((side*12.5,11.8+side,10.5+swing))
            px,py=ankle[:2]
            ankle[:2] = (px*self.toe[1]+py*self.toe[0],-px*self.toe[0]+py*self.toe[1])
            knee = hinge(hip,ankle,self.toe+[side*0.25,0,0],15)
            if gait == "ride":
                knee = np.array((side*12.0,14.7,22+swing))
            self.limbs.append(("leg",side,hip,knee,ankle))
            shoulder = self.body((side*6,0,47))
            if weapon in ("sword","longSword"):
                wrist = grip + (0 if side==1 else -4)*self.blade
            elif weapon=="pulse":
                x,y,z = STONE[key]
                wrist = (side*x,y,z)
            elif weapon=="fan":
                wrist = RIGHT_CUT[key] if side==1 else LEFT_CUT[key]
            elif weapon=="knife":
                wrist = THROW[key] if side==1 else (-11,6+(key in (2,3)),40+int(key==1)*2)
            else:
                x,y,z = CHARM[key]
                wrist = (x,y,z) if side==1 else ((-4,7,45) if name=="sakuya" else (-10,2,42))
            wrist = np.array(wrist,dtype=float)
            if gait in ("walk","run"):
                arm_swing = math.cos(2*math.pi*cycle)
                if weapon=="knife":
                    wrist += (0, -side*arm_swing*(5 if gait=="run" else 3), 2 if gait=="run" else 0)
                else:
                    # Both sword hands move on one grip.
                    wrist += (2*swing, -2*arm_swing, 1)
            wrist = self.upper(wrist)
            elbow = hinge(shoulder,wrist,np.array((side*0.85,-0.35,-0.75)),8.5)
            self.hands[side]=wrist
            self.limbs.append(("arm",side,shoulder,elbow,wrist))

    def transform(self, z):
        weight = np.clip((z-15)/29,0,1)
        angle = self.pivot + (self.turn-self.pivot)*weight
        return np.cos(angle),np.sin(angle),self.shift*weight

    def body(self, point):
        x,y,z=point
        cs,sn,shift=self.transform(z)
        return np.array((cs*x-sn*y,sn*x+cs*y,z))+shift

    def upper(self, point):
        x,y,z=point
        cs,sn,shift=self.transform(48)
        return np.array((cs*x-sn*y,sn*x+cs*y,z))+shift

    def skin(self, volume):
        # Invert the spine transform separately for each output slice.
        out=np.zeros_like(volume)
        r=volume.shape[1]//2
        y,x=np.mgrid[-r:r+1,-r:r+1]
        for z in range(len(volume)):
            rest=np.interp(z,[0,15,44+self.shift[2],len(volume)+self.shift[2]],[0,15,44,len(volume)])
            cs,sn,shift=self.transform(rest)
            xx=x-shift[0]
            yy=y-shift[1]
            sx=np.rint(cs*xx+sn*yy).astype(int)+r
            sy=np.rint(-sn*xx+cs*yy).astype(int)+r
            valid=(sx>=0)&(sx<=2*r)&(sy>=0)&(sy<=2*r)
            if round(rest)<len(volume):
                out[z,valid]=volume[round(rest),sy[valid],sx[valid]]
        return out
