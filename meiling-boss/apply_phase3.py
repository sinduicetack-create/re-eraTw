"""第三階段：天子揮劍月牙跟著緋想劍／非想非非想天的當級攻擊半徑變化，並加上 ?hitbox 判定疊圖。

用法（在 fogline-survivor 目錄）：python meiling-boss/apply_phase3.py
- 先把 dist/game.js 備份成 dist/game.js.bak_20261124（已存在就不覆蓋）。
- 每段替換都檢查原文只出現一次；已套用過會拒絕重跑。
- 寫回時保留 CRLF。
"""
import shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GAME = ROOT / "dist" / "game.js"
MARK = "// 第三階段：天子月牙依攻擊半徑"

raw = GAME.read_bytes()
crlf = b"\r\n" in raw
text = raw.decode("utf-8").replace("\r\n", "\n")
if MARK in text:
    sys.exit("already applied")

subs = []
def sub(old, new):
    subs.append((old, new))

# 1. 天子改用無月牙圖集（月牙改由程式畫）；缺檔退回原圖集。
sub("""for (const [id, fighter] of Object.entries(fighters)) {
  fighter.movement = new Image();""",
"""""" + MARK + """畫出：圖集用拿掉固定月牙的版本，缺檔時退回原圖集。
function attackSheet(id, upper = false) {
  const file = `assets/${id}-attack${upper ? "-upper" : ""}`;
  return id === "tenshi" ? `${file}-noarc.png` : `${file}.png`;
}
function useSheet(image, id, upper = false) {
  image.onerror = () => { image.onerror = null; image.src = `assets/${id}-attack${upper ? "-upper" : ""}.png`; };
  image.src = attackSheet(id, upper);
}
for (const [id, fighter] of Object.entries(fighters)) {
  fighter.movement = new Image();""")
sub("""  fighter.atlas.src = `assets/${id}-attack.png`;""", """  useSheet(fighter.atlas, id);""")
sub("""    fighter.upper.src = `assets/${character}-attack-upper.png`;""", """    useSheet(fighter.upper, character, true);""")
sub("""  art.atlas.src = `assets/${id}-attack.png`;""", """  useSheet(art.atlas, id);""")

# 2. 試玩參數：&hitbox 疊判定、&lv=1–10、&evolve。
sub("""const quickNoTalk = Boolean(query?.has("notalk"));""",
"""const quickNoTalk = Boolean(query?.has("notalk"));
// &hitbox：疊上真正的攻擊判定（[ ] 鍵可即時降／升武器等級）。&lv=1–10 設定武器等級，&evolve 直接進化主武器。
const showHitbox = Boolean(query?.has("hitbox"));""")
sub("""  } else elapsed = 176;
  setMode("play");""",
"""  } else elapsed = 176;
  if (query.has("evolve")) grantWeapon(fighters[quickRoute].reward);
  const quickLv = Math.round(Number(query.get("lv")));
  if (quickLv >= 1) for (const weapon of hero.weapons) weapon.level = Math.min(10, quickLv);
  setMode("play");""")
sub("""  if ((event.code === "ShiftLeft" || event.code === "ShiftRight") && !event.repeat) activateTimeStop();""",
"""  if ((event.code === "ShiftLeft" || event.code === "ShiftRight") && !event.repeat) activateTimeStop();
  if (showHitbox && mode === "play" && !event.repeat && (event.code === "BracketLeft" || event.code === "BracketRight")) {
    for (const weapon of hero.weapons) weapon.level = Math.max(1, Math.min(10, weapon.level + (event.code === "BracketRight" ? 1 : -1)));
  }""")

# 3. 月牙前端接上緋想之劍：劍長＝當級判定半徑，劍尖貼著月牙外緣。
sub("""      ctx.closePath();
      ctx.fillStyle = colors[layer];
      ctx.fill();
    }
  }
  ctx.restore();""",
"""      ctx.closePath();
      ctx.fillStyle = colors[layer];
      ctx.fill();
    }
    // 緋想之劍：從劍柄伸到判定半徑，劍尖就是月牙前端。等級升降時劍長與月牙一起伸縮。
    if (progress < 0.8) {
      const a = from + span, root = Math.min(range * 0.18, 12);
      const cs = Math.cos(a), sn = Math.sin(a), nx = -sn, ny = cs;
      ctx.globalAlpha = Math.min(1, (1 - progress) * 3) * Math.min(1, (0.8 - progress) / 0.25);
      for (const [w, color] of [[0.075, "#ae2949"], [0.045, "#ff7444"], [0.018, "#fff1b7"]]) {
        const half = Math.max(1, range * w);
        ctx.beginPath();
        ctx.moveTo(cs*root + nx*half*0.4, sn*root + ny*half*0.4);
        ctx.lineTo(cs*range*0.62 + nx*half, sn*range*0.62 + ny*half);
        ctx.lineTo(cs*range, sn*range);
        ctx.lineTo(cs*range*0.62 - nx*half, sn*range*0.62 - ny*half);
        ctx.lineTo(cs*root - nx*half*0.4, sn*root - ny*half*0.4);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
      }
    }
  }
  ctx.restore();""")

# 4. 輝光星點不超出判定半徑（原本最遠到 1.3 倍）。
sub("""      const r = range * (0.75 + 0.35 * progress + ((i * 0.37) % 0.2));
      ctx.fillStyle = i % 3 ? `rgba(255,170,70,${fade})` : `rgba(255,245,200,${fade})`;
      ctx.fillRect(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r - progress * 10), 2, 2);""",
"""      const r = range * Math.min(0.96, 0.62 + 0.28 * progress + ((i * 0.37) % 0.2) * 0.4);
      ctx.fillStyle = i % 3 ? `rgba(255,170,70,${fade})` : `rgba(255,245,200,${fade})`;
      ctx.fillRect(Math.round(Math.cos(a) * r - 1), Math.round(Math.sin(a) * r - 1), 2, 2);""")

# 5. 主角揮劍火星：從月牙內側沿切線飄，不飛出判定半徑。
sub("""      sparks.push({ x: hero.x + Math.cos(a) * range * 0.9, y: hero.y + Math.sin(a) * range * 0.9,
        dx: Math.cos(a) * 40, dy: Math.sin(a) * 40 - 25, life: 0.25 + Math.random() * 0.15, color: i % 2 ? "#ffb347" : "#fff3c4" });""",
"""      sparks.push({ x: hero.x + Math.cos(a) * range * 0.72, y: hero.y + Math.sin(a) * range * 0.72,
        dx: -Math.sin(a) * 30, dy: Math.cos(a) * 30 - 12, life: 0.25 + Math.random() * 0.15, color: i % 2 ? "#ffb347" : "#fff3c4" });""")

# 6. BOSS 天子：緋想劍的火星不飛出 98 px 判定。
sub("""function emberBurst(x, y, count, angle = null) {
  for (let i = 0; i < count; i++) {
    const a = angle === null ? Math.random() * Math.PI * 2 : angle + (Math.random() - 0.5) * 1.6;
    const v = 50 + Math.random() * 110;""",
"""function emberBurst(x, y, count, angle = null, reach = Infinity) {
  for (let i = 0; i < count; i++) {
    const a = angle === null ? Math.random() * Math.PI * 2 : angle + (Math.random() - 0.5) * 1.6;
    const v = Math.min(50 + Math.random() * 110, reach / 0.6);""")
sub("""      hostileSweep(enemy, 98, Math.PI / 3, "flame");
      emberBurst(enemy.x + Math.cos(enemy.angle) * 50, enemy.y + Math.sin(enemy.angle) * 34, 14, enemy.angle);""",
"""      hostileSweep(enemy, 98, Math.PI / 3, "flame");
      emberBurst(enemy.x + Math.cos(enemy.angle) * 50, enemy.y + Math.sin(enemy.angle) * 34, 14, enemy.angle, 26);""")

# 7. 判定疊圖。
sub("""  if (hero.frozen > 0 || bossStop > 0) drawTimeStop(left, top);
  drawSpellCaption();""",
"""  if (hero.frozen > 0 || bossStop > 0) drawTimeStop(left, top);
  if (showHitbox) drawHitboxes(left, top);
  drawSpellCaption();""")
sub("""function drawTimeStop(left, top) {""",
"""// ?hitbox：青色虛線＝主角揮劍的真實判定（淡線是下一刀的半徑），洋紅＝BOSS 揮劍判定，黃點＝敵人判定點，白點＝主角。
function drawHitboxes(left, top) {
  ctx.save();
  ctx.lineWidth = 1;
  ctx.font = "8px monospace";
  const sector = (x, y, range, angle, halfArc, color) => {
    ctx.strokeStyle = color;
    ctx.beginPath();
    if (halfArc < Math.PI) ctx.moveTo(x, y);
    ctx.arc(x, y, range, angle - halfArc, angle + halfArc);
    if (halfArc < Math.PI) ctx.closePath();
    ctx.stroke();
  };
  const hx = Math.round(hero.x - left), hy = Math.round(hero.y - top);
  ctx.setLineDash([3, 2]);
  let line = 0;
  for (const weapon of hero.weapons) {
    const spec = weapons[weapon.id];
    if (spec.kind !== "slash") continue;
    const range = worldRange(weapon.id, weaponStats(weapon.id, weapon.level));
    ctx.globalAlpha = 0.4;
    sector(hx, hy, range, hero.attack > 0 ? hero.attackAngle : hero.facing, spec.halfArc ?? Math.PI, "#7cf7ff");
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#7cf7ff";
    ctx.fillText(`${spec.name} Lv.${weapon.level} 半徑 ${range}`, hx - 36, hy + 16 + 10 * line++);
  }
  ctx.setLineDash([]);
  for (const sweep of sweeps) {
    if (sweep.earth) continue;
    sector(Math.round(sweep.x - left), Math.round(sweep.y - top), sweep.range, sweep.angle, sweep.halfArc, "#00e5ff");
  }
  for (const fx of meilingFx) {
    if (fx.kind === "sweep") sector(Math.round(fx.x - left), Math.round(fx.y - top), fx.range, fx.angle, fx.halfArc, "#ff4dff");
  }
  ctx.fillStyle = "#ffe14d";
  for (const enemy of enemies) if (enemy.hp > 0) ctx.fillRect(Math.round(enemy.x - left) - 1, Math.round(enemy.y - top) - 1, 3, 3);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(hx - 1, hy - 1, 3, 3);
  ctx.restore();
}

function drawTimeStop(left, top) {""")

for old, new in subs:
    n = text.count(old)
    assert n == 1, f"expected 1 match, found {n}: {old[:70]!r}"
    text = text.replace(old, new, 1)

backup = GAME.with_name("game.js.bak_20261124")
if not backup.exists():
    shutil.copyfile(GAME, backup)
if crlf:
    text = text.replace("\n", "\r\n")
GAME.write_bytes(text.encode("utf-8"))
print(f"applied {len(subs)} edits; backup {backup.name}")
