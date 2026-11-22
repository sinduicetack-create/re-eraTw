"""紅美鈴的動作關鍵姿勢。與 sprite_rig.Pose 相同的模型空間：+y 為面向，+z 向上，side=1 為右側。

每個關鍵姿勢記錄：轉體 turn、整身轉軸 pivot（度）、重心 shift、兩踝 R/L、兩腕 hR/hL（上半身座標）、
臉部表情 expr、髮尾延遲 hair、前襬掀起 flap。烘焙器與 sprite_rig.Pose 共用骨架長度與蒙皮方式。
"""
import math

import numpy as np

from sprite_rig import hinge, unit

READY = dict(turn=16, pivot=0, shift=(0,0,0), R=(7,4,4), L=(-7,-3,4),
             hR=(5,13,45), hL=(-3,9,42), expr="A", hair=(0,0,0), flap=0)


def K(**changes):
    key = dict(READY)
    key.update(changes)
    return key


# 動作參考：本機《紅美玲參考動作與攻擊模式.mp4》。250 s 起腳帶出彩虹弧、252 s 彩光放射、
# 76 / 88 s 氣彈。八極拳鉄山靠依「沉身→墊步突進→震腳靠擊→餘勢→收勢」安排。
CLIPS = {
    # 待機：馬步呼吸，四格長短不一，在遊戲中以不規則節奏播放。
    "idle": [
        K(),
        K(shift=(0,0,-1), hR=(5,13,44), hL=(-3,9,41), hair=(0,-0.5,0)),
        K(shift=(0.4,0,-1.5), turn=14, hR=(5,12,44), hL=(-3,9,41), hair=(0.5,-1,0)),
        K(shift=(0.2,0,-0.6), turn=17, hR=(5,13,45), hL=(-3,10,42), hair=(0.3,-0.5,0)),
    ],
    # 氣符「地龍天龍脚」：右腳上踢劃出彩虹月牙，再落地震地。
    "kick": [
        K(),
        K(turn=-24, shift=(0,-1,-4), R=(6,-2,4), L=(-6,2,4), hR=(7,-2,39), hL=(-6,5,44), hair=(0,1,0)),
        K(turn=-42, shift=(0,1,-1), R=(5,7,19), L=(-4,1,4), hR=(9,-3,43), hL=(-7,7,47), hair=(1,-1,0)),
        K(turn=28, shift=(0,-4,0), R=(5,16,41), L=(-4,-1,4), hR=(11,-5,47), hL=(-12,6,49),
          expr="B", hair=(-2,-4,2), flap=7),
        K(turn=62, shift=(0,-3,0), R=(-3,13,44), L=(-4,-1,5), hR=(12,-4,49), hL=(-12,4,50),
          expr="B", hair=(-4,-3,3), flap=6),
        K(turn=10, shift=(0,1,-3), R=(6,8,4), L=(-7,-4,4), hR=(6,12,44), hL=(-4,8,41), hair=(1,2,-1), flap=1),
    ],
    # 八極拳「鉄山靠」：沉身、突進、震腳以肩背撞出。
    "dash": [
        K(),
        K(pivot=35, turn=70, shift=(0,-2,-6), R=(8,4,4), L=(-9,-4,4), hR=(5,6,38), hL=(-4,9,42), hair=(0,1,0)),
        K(pivot=55, turn=85, shift=(0,6,-3), R=(4,11,8), L=(-3,-10,10), hR=(4,3,40), hL=(-3,7,44),
          hair=(0,-6,3), flap=3),
        K(pivot=60, turn=98, shift=(0,7,-6), R=(3,10,4), L=(-4,-12,4), hR=(9,-3,42), hL=(-2,11,46),
          expr="B", hair=(0,-7,4), flap=2),
        K(pivot=60, turn=104, shift=(0,8,-5), R=(3,10,4), L=(-4,-12,5), hR=(10,-4,43), hL=(-1,12,47),
          expr="B", hair=(1,-5,2), flap=1),
        K(pivot=25, turn=40, shift=(0,2,-2), R=(7,6,4), L=(-7,-5,4), hR=(5,12,44), hL=(-3,8,41), hair=(1,2,-1)),
    ],
    # 彩符「彩光乱舞」：抱球聚氣、雙手展開、雙掌推出、迴身撒出彩光。
    "rainbow": [
        K(),
        K(turn=-10, shift=(0,-1,-2), hR=(2,8,46), hL=(-2,8,45), hair=(0,1,0)),
        K(turn=0, shift=(0,-2,1), R=(6,2,5), L=(-6,-1,5), hR=(13,2,57), hL=(-13,2,57), hair=(0,1,1)),
        K(turn=4, shift=(0,4,-3), R=(5,9,4), L=(-6,-8,4), hR=(4,16,47), hL=(-4,16,47),
          expr="B", hair=(0,-4,2), flap=2),
        K(turn=40, shift=(0,2,-2), R=(5,7,4), L=(-6,-7,4), hR=(14,8,49), hL=(-13,-4,50),
          expr="B", hair=(-4,-3,2), flap=4),
        K(turn=8, shift=(0,0,-1), hR=(7,6,40), hL=(-6,5,40), hair=(2,1,0), flap=1),
    ],
    # 気符「星脈弾」：腰間蓄氣，雙掌疊推出巨大氣彈。
    "orb": [
        K(),
        K(turn=-38, shift=(0,-2,-3), hR=(7,-1,38), hL=(5,0,41), hair=(0,1,0)),
        K(turn=-55, shift=(0,-3,-4), R=(8,5,4), L=(-8,-5,4), hR=(8,-3,39), hL=(6,-1,42), hair=(1,1,0)),
        K(turn=18, shift=(0,5,-3), R=(5,10,4), L=(-6,-8,4), hR=(1,17,45), hL=(-1,16,41),
          expr="B", hair=(-1,-4,2), flap=2),
        K(turn=24, shift=(0,6,-3), R=(5,10,4), L=(-6,-8,4), hR=(2,18,45), hL=(0,17,41),
          expr="B", hair=(-1,-5,2), flap=2),
        K(turn=12, shift=(0,1,-1), hR=(6,11,43), hL=(-4,8,40), hair=(1,1,0)),
    ],
    # 被打中→踉蹌→跌坐（三格翻白眼）→受身翻滾→起身→重新架式。
    "hurt": [
        K(turn=20, shift=(0,-6,0), R=(6,2,4), L=(-5,-3,7), hR=(10,-2,54), hL=(-11,0,52),
          expr="D", hair=(0,4,3), flap=3),
        K(turn=-15, shift=(2,-7,-3), R=(7,-2,4), L=(-4,-6,4), hR=(11,-3,40), hL=(-10,-4,42),
          expr="D", hair=(3,4,1), flap=2),
        K(turn=0, shift=(0,-4,-13), R=(5,10,9), L=(-5,9,7), hR=(9,-6,33), hL=(-9,-5,34),
          expr="D", hair=(0,3,-2), flap=4),
        K(turn=-5, shift=(0,1,-12), R=(5,2,4), L=(-5,-1,4), hR=(4,8,29), hL=(-4,8,29),
          expr="C", hair=(0,-2,-3), flap=1),
        K(turn=6, shift=(0,2,-5), R=(6,6,4), L=(-6,-5,6), hR=(9,4,40), hL=(-8,2,38),
          expr="A", hair=(0,-2,0)),
        K(turn=18, shift=(0,1,0), hR=(4,14,46), hL=(-3,9,42), expr="A", hair=(0,1,0)),
    ],
}
ORDER = ("idle", "kick", "dash", "rainbow", "orb", "hurt")


class MeiPose:
    """與 sprite_rig.Pose 相同的關節鏈、蒙皮與轉體；關鍵值改由 CLIPS 指定。"""

    def __init__(self, spec, gait=None, step=0):
        spec = dict(spec)
        self.spec = spec
        self.turn = math.radians(spec["turn"])
        self.pivot = math.radians(spec["pivot"])
        self.toe = np.array((-math.sin(self.pivot), math.cos(self.pivot), 0))
        self.shift = np.array(spec["shift"], dtype=float)
        cycle = step / 8
        swing = math.sin(2*math.pi*cycle)
        bounce = math.cos(4*math.pi*cycle)
        if gait:
            lean, dip = {"walk": (1.1, 1.0), "run": (6.0, 2.0)}[gait]
            self.shift = np.array((1.2*swing, lean, -dip*(1+bounce)))
            if gait == "run":
                self.shift[2] -= 1.5
            self.turn = math.radians(swing*(11 if gait == "run" else 6))
        self.limbs, self.hands = [], {}
        for side in (-1, 1):
            hip = self.body((side*4, 0, 32))
            ankle = np.array(spec["R"] if side == 1 else spec["L"], dtype=float)
            if gait:
                t = (cycle + (0.5 if side < 0 else 0)) % 1
                stance, reach, height = (0.50, 9.5, 6) if gait == "walk" else (0.375, 10.8, 12)
                if t < stance:
                    travel, lift = 1-2*t/stance, 0
                else:
                    flight = (t-stance)/(1-stance)
                    travel = -math.cos(math.pi*flight)
                    lift = height*math.sin(math.pi*flight)
                ankle = np.array((side*4.3, reach*travel, 4+lift))
            px, py = ankle[:2]
            ankle[:2] = (px*self.toe[1]+py*self.toe[0], -px*self.toe[0]+py*self.toe[1])
            knee = hinge(hip, ankle, self.toe+[side*0.25, 0, 0], 15)
            self.limbs.append(("leg", side, hip, knee, ankle))
            shoulder = self.body((side*6, 0, 47))
            wrist = np.array(spec["hR"] if side == 1 else spec["hL"], dtype=float)
            if gait:
                arm = math.cos(2*math.pi*cycle)
                wrist = np.array((side*7, 4, 40), dtype=float)
                wrist += (0, -side*arm*(5 if gait == "run" else 3), 3 if gait == "run" else 0)
            wrist = self.upper(wrist)
            elbow = hinge(shoulder, wrist, np.array((side*0.85, -0.35, -0.75)), 8.5)
            self.hands[side] = wrist
            self.limbs.append(("arm", side, shoulder, elbow, wrist))

    def transform(self, z):
        weight = np.clip((z-15)/29, 0, 1)
        angle = self.pivot + (self.turn-self.pivot)*weight
        return np.cos(angle), np.sin(angle), self.shift*weight

    def body(self, point):
        x, y, z = point
        cs, sn, shift = self.transform(z)
        return np.array((cs*x-sn*y, sn*x+cs*y, z)) + shift

    def upper(self, point):
        x, y, z = point
        cs, sn, shift = self.transform(48)
        return np.array((cs*x-sn*y, sn*x+cs*y, z)) + shift

    def skin(self, volume):
        out = np.zeros_like(volume)
        r = volume.shape[1]//2
        y, x = np.mgrid[-r:r+1, -r:r+1]
        for z in range(len(volume)):
            rest = np.interp(z, [0, 15, 44+self.shift[2], len(volume)+self.shift[2]], [0, 15, 44, len(volume)])
            cs, sn, shift = self.transform(rest)
            xx, yy = x-shift[0], y-shift[1]
            sx = np.rint(cs*xx+sn*yy).astype(int)+r
            sy = np.rint(-sn*xx+cs*yy).astype(int)+r
            valid = (sx >= 0) & (sx <= 2*r) & (sy >= 0) & (sy <= 2*r)
            if round(rest) < len(volume):
                out[z, valid] = volume[round(rest), sy[valid], sx[valid]]
        return out
