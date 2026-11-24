"""天子無月牙圖集：沿用 build-sprite-atlases.py（不修改它），把烘入圖集的固定大小月牙拿掉。

遊戲改由 game.js 依緋想劍／非想非非想天當級攻擊半徑即時畫月牙，所以出劍第 4、5 幀（key 3、4）
只保留劍柄。輸出 dist/assets/tenshi-attack-noarc.png 與 tenshi-attack-upper-noarc.png。
Codex 重建 tenshi-attack.png 之後，請再跑一次本腳本，兩份圖集才會一致。
用法：python meiling-boss/build-tenshi-noarc.py
"""
import shutil, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
source = ROOT / "build-sprite-atlases.py"
g = {"__name__": "atlas_noarc", "__file__": str(source)}
exec(compile(source.read_text(encoding="utf-8"), str(source), "exec"), g)
Image = g["Image"]
g["sword_arc"] = lambda weapon, key, angle: Image.new("RGBA", (g["SIZE"], g["SIZE"]))
with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp)
    shutil.copytree(ROOT / "sprite-drafts", tmp / "sprite-drafts")
    # 其他步驟會讀既有素材（眨眼立繪等），整份複製到暫存資料夾，原檔不動。
    shutil.copytree(ROOT / "dist" / "assets", tmp / "dist" / "assets")
    (tmp / "character-sprites").mkdir()
    g["ROOT"] = tmp
    g["HEAD_STUDIES"] = tmp / "sprite-drafts" / "頭部試繪-01"
    g["main"]()
    assets = ROOT / "dist" / "assets"
    shutil.copyfile(tmp / "dist" / "assets" / "tenshi-attack.png", assets / "tenshi-attack-noarc.png")
    shutil.copyfile(tmp / "dist" / "assets" / "tenshi-attack-upper.png", assets / "tenshi-attack-upper-noarc.png")
print("wrote tenshi-attack-noarc.png and tenshi-attack-upper-noarc.png")
