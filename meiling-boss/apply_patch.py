"""把紅美鈴 BOSS 接進 dist/game.js 與 dist/index.html。每段替換都先確認原文只出現一次。"""
import re, sys
from pathlib import Path

root = Path(sys.argv[1])
here = Path(__file__).resolve().parent
game = root/"dist"/"game.js"
src = game.read_text(encoding="utf-8")
assert "meilingSpec" not in src, "already patched"

def once(old, new):
    global src
    assert src.count(old) == 1, old[:80]
    src = src.replace(old, new)

# 舊的追擊＋兩種環彈改由新的狀態機處理。
m = re.search(r"function updateGateBoss\(enemy, dt\) \{.*?\n\}\n\n(?=function damageHero)", src, re.S)
assert m
src = src[:m.start()] + src[m.end():]
block = (here/"meiling-block.js").read_text(encoding="utf-8")
once("function drawGateBoss(enemy, x, y) {\n", block + "\n")
once("""  gateBoss = { gateBoss: true, x: 0, y: 40, hp, maxHp: hp, angle: Math.PI / 2,
    volley: 1.5, pattern: 0, flash: 0, downed: 0 };""",
"""  loadMeilingArt();
  gateBoss = { gateBoss: true, x: 0, y: 40, hp, maxHp: hp, angle: Math.PI / 2,
    volley: 1.1, pattern: 0, flash: 0, downed: 0, move: null, poise: 0, armor: 0,
    spellCooldown: 0, blink: 2.4, strafe: 0, strafeIn: 0.6, idleClock: 0, stride: 0 };""")
once("""  if (enemy.gateBoss) {
    enemy.flash = 0.14;
    if (enemy.hp <= 0) {
      enemy.downed = 1.15;""","""  if (enemy.gateBoss) {
    enemy.flash = 0.14;
    meilingHit(enemy, damage);
    if (enemy.hp <= 0) {
      enemy.downed = 1.15;
      enemy.move = null;
      meilingCaption = null;""")
once("(enemy.gateBoss ? 22 : enemy.boss ? 15 : 9)", "(enemy.gateBoss ? 34 : enemy.boss ? 15 : 9)")
once("""  if (gateBoss?.downed > 0) {
    gateBoss.downed -= dt;""","""  if (gateBoss?.downed > 0) {
    updateMeilingFx(dt);
    gateBoss.downed -= dt;""")
once("""  const worldDt = stopped ? 0 : dt;
""","""  const worldDt = stopped ? 0 : dt;
  updateMeilingFx(worldDt);
""")
once("""    hostileShots = hostileShots.filter(shot => {
      shot.x += shot.dx * dt;
      shot.y += shot.dy * dt;
      shot.life -= dt;
      if (Math.hypot(shot.x - hero.x, shot.y - hero.y) < 10) {
        damageHero();
        return false;
      }""","""    const released = [];
    hostileShots = hostileShots.filter(shot => {
      if (shot.turn) {
        const c = Math.cos(shot.turn * dt), s = Math.sin(shot.turn * dt);
        [shot.dx, shot.dy] = [shot.dx * c - shot.dy * s, shot.dx * s + shot.dy * c];
      }
      if (shot.accel) {
        shot.dx *= 1 + shot.accel * dt;
        shot.dy *= 1 + shot.accel * dt;
      }
      if (shot.home) {
        // 星脈弾緩慢追蹤，壽命結束時炸成一圈小氣彈。
        const speed = Math.hypot(shot.dx, shot.dy);
        const want = Math.atan2(hero.y - shot.y, hero.x - shot.x);
        const now = Math.atan2(shot.dy, shot.dx);
        const turn = Math.max(-shot.home * dt, Math.min(shot.home * dt, Math.atan2(Math.sin(want - now), Math.cos(want - now))));
        shot.dx = Math.cos(now + turn) * speed;
        shot.dy = Math.sin(now + turn) * speed;
      }
      shot.x += shot.dx * dt;
      shot.y += shot.dy * dt;
      shot.life -= dt;
      if (shot.kind === "orb" && shot.life <= 0) {
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6 + Math.random() * 0.2;
          released.push({ x: shot.x, y: shot.y, dx: Math.cos(a) * 92, dy: Math.sin(a) * 92, color: "#8fd8ff", life: 3, kind: "petal" });
        }
        burst(shot.x, shot.y, "#c8f0ff");
      }
      if (Math.hypot(shot.x - hero.x, shot.y - hero.y) < 10 + (shot.radius || 0)) {
        damageHero();
        return false;
      }""")
once("""        shot.y >= arena.top && shot.y <= arena.bottom;
    });""","""        shot.y >= arena.top && shot.y <= arena.bottom;
    });
    hostileShots.push(...released);""")
once("""function render() {
  const left = Math.round(hero.x - width / 2);
  const top = Math.round(hero.y - height / 2);""","""function render() {
  const shake = screenShake > 0 ? screenShake * 14 : 0;
  const left = Math.round(hero.x + meilingCam.x - width / 2 + (Math.random() - 0.5) * shake);
  const top = Math.round(hero.y + meilingCam.y - height / 2 + (Math.random() - 0.5) * shake);""")
once("""  drawGate(left, top);
  const draws = [];""","""  drawGate(left, top);
  drawMeilingFx(left, top, "under");
  const draws = [];""")
once("""  for (const shot of hostileShots) {
    rect(""","""  for (const shot of hostileShots) {
    if (shot.kind) {
      drawMeilingShot(shot, Math.round(shot.x - left), Math.round(shot.y - top));
      continue;
    }
    rect(""")
once("""  for (const sweep of sweeps) drawSweep(sweep, left, top);""","""  for (const sweep of sweeps) drawSweep(sweep, left, top);
  drawMeilingFx(left, top, "over");""")
once("""  if (hero.frozen > 0) rect(0, 0, width, height, "#9b8fd83d");
}""","""  if (hero.frozen > 0) rect(0, 0, width, height, "#9b8fd83d");
  drawSpellCaption();
}""")
once("""  gateBoss = null;
  elapsed = defeats = smallDefeats = 0;""","""  gateBoss = null;
  meilingFx = [];
  meilingCaption = null;
  meilingCam.x = meilingCam.y = 0;
  screenShake = 0;
  elapsed = defeats = smallDefeats = 0;
  // 試玩捷徑：網址加上 ?boss 會從 02:56 開局，四秒後紅美鈴登場。
  if (quickBossTest) elapsed = 176;""")
once("""let mode = "ready";""","""let mode = "ready";
const quickBossTest = typeof location !== "undefined" && new URLSearchParams(location.search).has("boss");""")
once("const left = Math.round(hero.x-width/2), top = Math.round(hero.y-height/2)+10;",
     "const left = Math.round(hero.x+meilingCam.x-width/2), top = Math.round(hero.y+meilingCam.y-height/2)+10;")
game.write_bytes(src.replace("\n", "\r\n").encode("utf-8"))

html = root/"dist"/"index.html"
h = html.read_text(encoding="utf-8")
old = '<script src="assets/poses.js" defer></script>\n'
assert h.count(old) == 1
if "meiling-poses.js" not in h:
    h = h.replace(old, old + '<script src="assets/meiling-poses.js" defer></script>\n')
html.write_bytes(h.replace("\n", "\r\n").encode("utf-8"))
print("patched", game, html)
