# 套用「紅魔館前庭・曙光地圖」到 dist/game.js。用法：python map-dawn/apply_map.py
# 先備份 game.js.bak_20261124_map；每段替換都要求只出現一次；已套用過會拒絕重跑；保留 CRLF。
import os, shutil, sys
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
target = os.path.join(root, "dist", "game.js")
raw = open(target, "rb").read().decode("utf-8")
crlf = "\r\n" in raw
src = raw.replace("\r\n", "\n")
if "曙光地圖區塊" in src:
    sys.exit("已套用過曙光地圖，停止。")
block = open(os.path.join(here, "map-block.js"), encoding="utf-8").read().replace("\r\n", "\n")

OLD_TILES = '''  const tiles = ["#242432", "#262534", "#292737", "#252631"];
  for (let gy = Math.floor(top / tileSize); gy <= Math.floor((top + height) / tileSize); gy++) {
    for (let gx = Math.floor(left / tileSize); gx <= Math.floor((left + width) / tileSize); gx++) {
      const x = gx * tileSize - left;
      const y = gy * tileSize - top;
      const n = hash(gx, gy);
      const road = ((gx % 12 + 12) % 12 < 2) || ((gy % 12 + 12) % 12 < 2);
      if (gx * tileSize < arena.left || gx * tileSize >= arena.right ||
          gy * tileSize < arena.top || gy * tileSize >= arena.bottom) {
        rect(x, y, tileSize, tileSize, "#1c1723");
        continue;
      }
      rect(x, y, tileSize, tileSize, road ? "#373140" : tiles[Math.floor(n * tiles.length)]);
      rect(x + 4, y + 7, 3, 1, road ? "#514252" : "#413447");
    }
  }
  drawGate(left, top);
  drawMeilingFx(left, top, "under");
  const draws = [];
'''
NEW_TILES = '''  if (!classicMap) drawMansionGround(left, top);
  else {
  const tiles = ["#242432", "#262534", "#292737", "#252631"];
  for (let gy = Math.floor(top / tileSize); gy <= Math.floor((top + height) / tileSize); gy++) {
    for (let gx = Math.floor(left / tileSize); gx <= Math.floor((left + width) / tileSize); gx++) {
      const x = gx * tileSize - left;
      const y = gy * tileSize - top;
      const n = hash(gx, gy);
      const road = ((gx % 12 + 12) % 12 < 2) || ((gy % 12 + 12) % 12 < 2);
      if (gx * tileSize < arena.left || gx * tileSize >= arena.right ||
          gy * tileSize < arena.top || gy * tileSize >= arena.bottom) {
        rect(x, y, tileSize, tileSize, "#1c1723");
        continue;
      }
      rect(x, y, tileSize, tileSize, road ? "#373140" : tiles[Math.floor(n * tiles.length)]);
      rect(x + 4, y + 7, 3, 1, road ? "#514252" : "#413447");
    }
  }
  }
  drawGate(left, top);
  if (!classicMap) drawDawnShadows(left, top);
  drawMeilingFx(left, top, "under");
  const draws = [];
  if (!classicMap) addMapProps(left, top, draws);
'''
OLD_DRAW = '''  for (const item of draws) item.draw();
  drawEyeDrop(left, top);
'''
NEW_DRAW = '''  for (const item of draws) item.draw();
  if (!classicMap) drawDawnLight(left, top);
  drawEyeDrop(left, top);
'''
OLD_TREE = '''    rect(x - 9, y - 20, 18, 12, "#272638");
    rect(x - 6, y - 23, 13, 14, "#46384c");
    rect(x - 9, y - 16, 15, 7, "#634453");
    rect(x - 5, y - 19, 5, 3, "#85555a");
'''
NEW_TREE = '''    const leaf = classicMap ? ["#272638", "#46384c", "#634453", "#85555a"] : ["#1d3a2a", "#2f5c37", "#417a43", "#6aa25a"];
    rect(x - 9, y - 20, 18, 12, leaf[0]);
    rect(x - 6, y - 23, 13, 14, leaf[1]);
    rect(x - 9, y - 16, 15, 7, leaf[2]);
    rect(x - 5, y - 19, 5, 3, leaf[3]);
'''
OLD_CHUNK = '''      if (py < 63 || py >= arena.bottom || px < arena.left || px >= arena.right) continue;
'''
NEW_CHUNK = '''      if (py < 63 || py >= arena.bottom || px < arena.left || px >= arena.right) continue;
      if (!classicMap && !mapClear(px, py)) continue;
'''
ANCHOR = "function render() {\n"
for old, new in [(OLD_TILES, NEW_TILES), (OLD_DRAW, NEW_DRAW), (OLD_TREE, NEW_TREE), (OLD_CHUNK, NEW_CHUNK), (ANCHOR, block + ANCHOR)]:
    count = src.count(old)
    if count != 1:
        sys.exit(f"替換目標出現 {count} 次（需要 1 次），停止：{old.splitlines()[0][:60]}")
    src = src.replace(old, new)
backup = target + ".bak_20261124_map"
if not os.path.exists(backup):
    shutil.copy2(target, backup)
out = src.replace("\n", "\r\n") if crlf else src
open(target, "wb").write(out.encode("utf-8"))
print("OK", len(out.encode("utf-8")), "bytes; backup", os.path.basename(backup))
