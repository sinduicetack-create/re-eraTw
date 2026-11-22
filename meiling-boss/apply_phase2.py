"""第二階段補丁：三位 BOSS、三人大招與符卡、美鈴可操作、路線與對話、試玩網址參數、特效強化。

用法：python meiling-boss/apply_phase2.py   （在 fogline-survivor 資料夾執行；會先備份成 .bak_20261123）
輸入必須是第一階段完成時的 dist/game.js。
"""
from pathlib import Path
import shutil
import sys

ROOT = Path(__file__).resolve().parent.parent
GAME = ROOT/"dist"/"game.js"
BLOCK = Path(__file__).resolve().parent/"phase2-block.js"


def main():
    src = GAME.read_text(encoding="utf-8")
    if "const bossKits" in src:
        sys.exit("game.js 已經套用過第二階段補丁。")
    backup = GAME.with_name("game.js.bak_20261123")
    if not backup.exists():
        shutil.copy2(GAME, backup)
    s = src.replace("\r\n", "\n")
    block = BLOCK.read_text(encoding="utf-8").replace("\r\n", "\n")

    def sub(old, new, count=1):
        nonlocal s
        found = s.count(old)
        assert found == count, (found, old[:90])
        s = s.replace(old, new)

    start = s.index("// ===== 門番・紅美鈴（像素 BOSS）=====")
    end = s.index("function drawGateBossFallback(enemy, x, y) {\n") + len("function drawGateBossFallback(enemy, x, y) {\n")
    s = s[:start] + block + s[end:]

    # --- 角色、武器 ---
    sub('''      ["C", "這麼有趣的殭屍大爆發可不是年年都有呢。"]
    ] }
};''', '''      ["C", "這麼有趣的殭屍大爆發可不是年年都有呢。"]
    ] },
  meiling: { name: "美鈴", primary: "rainbowKick", reward: "tetsuzan",
    intro: [
      ["D", "居然在我打瞌睡的時候鬧出殭屍危機，門番失格!!!"]
    ] }
};''')
    sub('''  bolt: "紅白巫女親手抄寫作為家計生計而販售。"
};''', '''  bolt: "紅白巫女親手抄寫作為家計生計而販售。",
  rainbowKick: "門番的看家本領。氣息隨腿勢流轉，踢出的弧光會映出七種顏色。",
  tetsuzan: "八極拳的貼山靠。以肩背撞進對手懷裡，打瞌睡時被叫醒的怒氣也一起撞進去。",
  qiOrb: "把氣凝成一顆星的形狀推出去。慢，但很難躲。"
};''')
    sub('''  bolt: { name: "靈符", kind: "talisman", text: "通用武器。自動追蹤半個畫面長邊內的最近敵人。", damage: 1, gain: 1, range: 0.5, reach: 0.045, viewport: true, cooldown: 1.9 }
};
const randomWeapons = ["pulse", "bolt"];''', '''  bolt: { name: "靈符", kind: "talisman", text: "通用武器。自動追蹤半個畫面長邊內的最近敵人。", damage: 1, gain: 1, range: 0.5, reach: 0.045, viewport: true, cooldown: 1.9 },
  rainbowKick: { name: "虹色旋腿", kind: "slash", style: "rainbow", text: "美鈴的主武器。朝面向踢出七色月牙，命中正前方扇形內所有敵人。", damage: 2, gain: 1, range: 50, reach: 4, halfArc: Math.PI * 0.42, motion: 0.34, cooldown: 0.62 },
  tetsuzan: { name: "鉄山靠", kind: "dash", text: "美鈴專屬。以八極拳的貼山靠衝向最近的敵人，沿途撞開敵人，終點炸出一圈衝擊。衝刺中不會受傷。", damage: 3, gain: 1, range: 70, reach: 4, motion: 0.42, cooldown: 2.2 },
  qiOrb: { name: "星脈弾", kind: "orb", text: "美鈴專屬隨機武器。朝最近敵人推出一顆緩慢的氣彈，穿透沿途敵人，在射程盡頭炸開。", damage: 2, gain: 1, range: 0.45, reach: 0.03, viewport: true, cooldown: 2.6 }
};
const randomWeapons = ["pulse", "bolt", "qiOrb"];''')
    sub('''  return `傷害 ${stats.damage} · ${spec.kind === "slash" || spec.kind === "pulse" ? "半徑" : "射程"} ${range}${extra}`;''',
        '''  if (spec.kind === "dash") return `傷害 ${stats.damage} · 衝刺 ${range} · 終點衝擊 ${stats.damage + 1}`;
  return `傷害 ${stats.damage} · ${spec.kind === "slash" || spec.kind === "pulse" ? "半徑" : "射程"} ${range}${extra}`;''')

    # --- 試玩參數與狀態 ---
    sub('''const quickBossTest = typeof location !== "undefined" && new URLSearchParams(location.search).has("boss");
let seed, hero, enemies, knives, sparks, drops, sweeps, fallingStones, hostileShots, gateBoss, elapsed, defeats, spawnIn, selectedWeapon;
let smallDefeats, nextMiniAt, endless, nextMeilingAt;''', '''// 試玩網址：index.html?route=<sakuya|tenshi|meiling>&boss=<1|2> 直接開局，約四秒後該路線第 1／2 位 BOSS 登場。
// 加 &ult 大招充能常滿，加 &notalk 略過對戰前對話。舊的 ?boss（不帶 route）照舊：選角後 02:56 開局。
const query = typeof location !== "undefined" ? new URLSearchParams(location.search) : null;
const quickRoute = query && Object.hasOwn(fighters, query.get("route") ?? "") ? query.get("route") : null;
const quickBossTest = Boolean(query?.has("boss")) && !quickRoute;
const quickStage = Number(query?.get("boss")) === 2 ? 2 : 1;
const quickUlt = Boolean(query?.has("ult"));
const quickNoTalk = Boolean(query?.has("notalk"));
let seed, hero, enemies, knives, sparks, drops, sweeps, fallingStones, hostileShots, gateBoss, elapsed, defeats, spawnIn, selectedWeapon;
let smallDefeats, nextMiniAt, endless, nextMeilingAt;
let routeStage, bossesCleared, nextBossAt, endlessTurn;''')
    sub('''    character, xp: 0, level: 1, facing: Math.PI / 2, timeCharge: 0, frozen: 0, dustTimer: 0,''',
        '''    character, xp: 0, level: 1, facing: Math.PI / 2, timeCharge: 0, frozen: 0, dustTimer: 0, guard: 0, hurtFace: 0, ultimate: null, dash: null,''')
    sub('''  meilingFx = [];
  meilingCaption = null;
  meilingCam.x = meilingCam.y = 0;
  screenShake = 0;''', '''  meilingFx = [];
  spellCaption = null;
  meilingCam.x = meilingCam.y = 0;
  screenShake = bossStop = 0;
  dialogue = null;
  routeStage = bossesCleared = endlessTurn = 0;
  nextBossAt = Infinity;''')
    sub('''  // 試玩捷徑：網址加上 ?boss 會從 02:56 開局，四秒後紅美鈴登場。''', '''  // 試玩捷徑：網址加上 ?boss 會從 02:56 開局，四秒後該路線第一位 BOSS 登場。''')
    sub('''  ui.objective.textContent = "守到 03:00 · 北側是紅魔館大門";''', '''  ui.objective.textContent = `守到 03:00 · 北門迎戰${bossNames[bossRoutes[character][0]]}`;''')

    # --- 主角繪製：美鈴的動作欄位、受擊白眼 ---
    sub('''  const { atlas } = fighters[hero.character];
  if (!atlas.complete || !atlas.naturalWidth) return;
  const angle = hero.attack > 0 ? hero.attackAngle : hero.angle;
  const row = (Math.round(angle / (Math.PI / 4)) + 8) % 8;
  const cell = atlas.naturalHeight / 9;
  const progress = 1 - hero.attack / hero.attackDuration;
  let column = 0;
  if (hero.attack > 0) {
    const clip = spritePoses.characters[hero.character][hero.activeWeapon.id === "mirror" ? "fan" : hero.activeWeapon.id];''', '''  const { atlas } = fighters[hero.character];
  if (!atlas.complete || !atlas.naturalWidth) return;
  const angle = hero.attack > 0 ? hero.attackAngle : hero.angle;
  const row = (Math.round(angle / (Math.PI / 4)) + 8) % 8;
  const cell = atlas.naturalHeight / 9;
  const progress = 1 - hero.attack / hero.attackDuration;
  let column = 0;
  const clips = heroClips(hero.character);
  if (hero.hurtFace > 0 && clips?.hurt && !hero.attack) {
    // 美鈴被打中時翻白眼（受身第二格）。
    const size = 60, feet = 53;
    ctx.drawImage(atlas, clips.hurt[1] * cell, row * cell, cell, cell, Math.round(x) - size / 2, Math.round(y) - feet, size, size);
    return;
  }
  if (hero.attack > 0 && hero.activeWeapon) {
    const clip = clips?.[hero.activeWeapon.id === "mirror" ? "fan" : hero.activeWeapon.id];''')

    # --- 畫面：刀光輝光、飛刀拖光、美鈴氣彈、星形火花、時停、大招 ---
    sub('''  for (const k of knives) {
    const x = Math.round(k.x - left);
    const y = Math.round(k.y - top - 10);
    if (k.homing) {''', '''  for (const k of knives) {
    const x = Math.round(k.x - left);
    const y = Math.round(k.y - top - 10);
    if (k.orb) {
      drawMeilingShot({ kind: "orb", radius: 5 + Math.min(4, k.level / 2), friendly: true }, x, y);
      continue;
    }
    if (k.petal) {
      rect(x - 2, y - 2, 5, 5, "#2a1d33");
      rect(x - 1, y - 2, 3, 5, k.petal);
      rect(x - 2, y - 1, 5, 3, k.petal);
      rect(x, y, 1, 1, "#ffffff");
      continue;
    }
    if (!k.homing) {
      // 參考咲夜原作：飛刀後方拖一道藍白光。
      const tail = Math.min(26, (k.distance - k.remaining) / 1.6);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "rgba(70,130,255,0.45)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - k.dx * tail, y - k.dy * tail); ctx.lineTo(x + 1, y + 1); ctx.stroke();
      ctx.strokeStyle = "rgba(220,240,255,0.5)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x - k.dx * tail * 0.6, y - k.dy * tail * 0.6); ctx.lineTo(x + 1, y + 1); ctx.stroke();
      ctx.restore();
    }
    if (k.homing) {''')
    sub('''  for (const sweep of sweeps) drawSweep(sweep, left, top);
  drawMeilingFx(left, top, "over");''', '''  for (const sweep of sweeps) {
    drawSweep(sweep, left, top);
    if (!sweep.earth) drawSweepGlow(sweep, Math.round(sweep.x - left), Math.round(sweep.y - top - (sweep.lift || 0)), 1 - sweep.life / sweep.duration);
  }
  drawMeilingFx(left, top, "over");''')
    sub('''      const age = 1-s.life/0.18;
      if (s.size > 10 && age < 0.75) {
        ctx.strokeStyle = `rgba(155,207,255,${(1-age)*0.8})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0,0,s.size*(0.25+age),0,2*Math.PI); ctx.stroke();
      }
      ctx.rotate(-1.02);
      for (const [length, color] of [[span,"#78c7ff"],[span*0.68,"#fff"]]) {''', '''      const age = 1-s.life/0.18;
      const tint = s.tint ?? ["#78c7ff", "155,207,255"];
      // 命中閃光：白色圓心、外圈色環與放射細線（緋想天的打擊特效）。
      if (age < 0.5) {
        ctx.fillStyle = `rgba(255,255,255,${(0.5-age)*1.6})`;
        ctx.beginPath(); ctx.arc(0,0,s.size*0.45*(1-age),0,2*Math.PI); ctx.fill();
        ctx.strokeStyle = `rgba(${tint[1]},${(0.5-age)*1.8})`;
        ctx.lineWidth = 1;
        for (let i = 0; i < 8; i++) {
          const a = i*Math.PI/4 + 0.2;
          ctx.beginPath(); ctx.moveTo(Math.cos(a)*s.size*(0.5+age), Math.sin(a)*s.size*(0.5+age));
          ctx.lineTo(Math.cos(a)*s.size*(0.9+age*1.6), Math.sin(a)*s.size*(0.9+age*1.6)); ctx.stroke();
        }
      }
      if (s.size > 10 && age < 0.75) {
        ctx.strokeStyle = `rgba(${tint[1]},${(1-age)*0.8})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0,0,s.size*(0.25+age),0,2*Math.PI); ctx.stroke();
      }
      ctx.rotate(-1.02);
      for (const [length, color] of [[span,tint[0]],[span*0.68,"#fff"]]) {''')
    sub('''  if (hero.frozen > 0) rect(0, 0, width, height, "#9b8fd83d");
  drawSpellCaption();''', '''  drawUltimateFx(left, top);
  if (hero.frozen > 0 || bossStop > 0) drawTimeStop(left, top);
  drawSpellCaption();''')

    # --- 要石落地：裂痕與塵環 ---
    sub('''    for (const enemy of enemies) {
      if (Math.hypot(enemy.x - stone.x, enemy.y - stone.y) <= stone.range) hitEnemy(enemy, stone.damage);
    }''', '''    meilingFx.push({ kind: "cracks", x: stone.x, y: stone.y, radius: stone.range * 0.9, age: 0, life: 0.55, seed: stone.x % 7 });
    for (const enemy of enemies) {
      if (Math.hypot(enemy.x - stone.x, enemy.y - stone.y) <= stone.range) hitEnemy(enemy, stone.damage);
    }''')

    # --- 刀光：美鈴的七色版本 ---
    sub('''  ctx.fillStyle = fire ? "#ff596334" : "#c3e8f130";''', '''  ctx.fillStyle = fire ? "#ff596334" : style === "rainbow" ? "#ffd6e830" : "#c3e8f130";''')
    sub('''    for (const [lag, thickness, color] of [[0.13,0.15,"#78aff5"],[0.05,0.115,"#b5eaff"],[0,0.055,"#ffffff"]]) {''',
        '''    const layers = style === "rainbow" ?
      [[0.2,0.2,"#c77dff"],[0.16,0.17,"#4fc3ff"],[0.12,0.14,"#5ce08a"],[0.08,0.11,"#ffe066"],[0.04,0.08,"#ff9f43"],[0,0.05,"#ff4d6d"]] :
      [[0.13,0.15,"#78aff5"],[0.05,0.115,"#b5eaff"],[0,0.055,"#ffffff"]];
    for (const [lag, thickness, color] of layers) {''')

    # --- 命中 ---
    sub('''  if (silver) {
    const size = enemy.hp <= 0 || silver === "finish" ? 19 : 9;
    sparks.push({ x:enemy.x, y:enemy.y, dx:0, dy:0, life:0.18, size, color:"#eefaff" });
    burst(enemy.x, enemy.y, "#a7dfff");
  } else burst(enemy.x, enemy.y, "#f6bc9f");''', '''  if (silver === "flame") {
    // 天子的劍氣命中：橘色星形閃光與火星。
    sparks.push({ x:enemy.x, y:enemy.y, dx:0, dy:0, life:0.18, size: enemy.hp <= 0 ? 17 : 10, color:"#fff3c4", tint:["#ff7a3d","255,150,80"] });
    emberBurst(enemy.x, enemy.y, 5);
  } else if (silver === "rainbow") {
    sparks.push({ x:enemy.x, y:enemy.y, dx:0, dy:0, life:0.18, size: enemy.hp <= 0 ? 15 : 9, color:"#fff", tint:[meilingRainbow[Math.floor(Math.random()*7)],"255,200,240"] });
    burst(enemy.x, enemy.y, meilingRainbow[Math.floor(Math.random()*7)]);
  } else if (silver) {
    const size = enemy.hp <= 0 || silver === "finish" ? 19 : 9;
    sparks.push({ x:enemy.x, y:enemy.y, dx:0, dy:0, life:0.18, size, color:"#eefaff" });
    burst(enemy.x, enemy.y, "#a7dfff");
  } else burst(enemy.x, enemy.y, "#f6bc9f");''')
    sub('''      enemy.move = null;
      meilingCaption = null;
      hostileShots = [];''', '''      enemy.move = null;
      enemy.beam = enemy.dash = null;
      spellCaption = null;
      bossStop = 0;
      hostileShots = [];''')
    sub('''  if (hero.character === "sakuya" && hero.frozen <= 0) hero.timeCharge = Math.min(100, hero.timeCharge + (enemy.boss ? 18 : 5));''',
        '''  if (hero.frozen <= 0 && !hero.ultimate) hero.timeCharge = Math.min(100, hero.timeCharge + (enemy.boss ? 18 : 5));''')
    sub('''    hitEnemy(enemy, damage, sweep.style !== "flame" && sweep.style);''', '''    hitEnemy(enemy, damage, sweep.style);''')
    sub('''    lift: style === "flame" ? 0 : 10, angle, range, halfArc, damage, style, duration, life: duration, hit: new Set() };''',
        '''    lift: style === "flame" ? 0 : 10, angle, range, halfArc, damage, style, duration, life: duration, hit: new Set(), seed: Math.random() };''')

    # --- 出招 ---
    sub('''  if (spec.kind === "combo") {
    comboHit(weapon, angle, 0);
    return;
  }
  const halfArc = spec.halfArc ?? Math.PI;
  const duration = id === "longSword" ? 0.31 : 0.18;
  bladeHit(angle, range, halfArc, stats.damage, "flame", duration);''', '''  if (spec.kind === "combo") {
    comboHit(weapon, angle, 0);
    return;
  }
  if (spec.kind === "dash") {
    const { target } = nearestEnemy();
    const aim = target ? Math.atan2(target.y - hero.y, target.x - hero.x) : angle;
    hero.attackAngle = hero.angle = aim;
    hero.dash = { angle: aim, left: range, speed: range / 0.12, hit: new Set(), damage: stats.damage, level };
    return;
  }
  if (spec.kind === "orb") {
    const { target } = nearestEnemy();
    const aim = target ? Math.atan2(target.y - hero.y, target.x - hero.x) : angle;
    knives.push({ x: hero.x, y: hero.y, dx: Math.cos(aim), dy: Math.sin(aim), bounces: null, speed: 95, distance: range,
      remaining: range, life: range / 95, damage: stats.damage, remainingHits: Infinity, hit: new Set(), handle: "#000",
      homing: false, target: null, orb: true, level });
    return;
  }
  const halfArc = spec.halfArc ?? Math.PI;
  const duration = id === "longSword" ? 0.31 : 0.18;
  const style = spec.style ?? "flame";
  bladeHit(angle, range, halfArc, stats.damage, style, duration);
  if (style === "flame" && sparks.length < 400) {
    // 劍氣外緣飛出的火星。
    for (let i = 0; i < (halfArc === Math.PI ? 12 : 6); i++) {
      const a = angle - halfArc + 2 * halfArc * (i + Math.random()) / (halfArc === Math.PI ? 12 : 6);
      sparks.push({ x: hero.x + Math.cos(a) * range * 0.9, y: hero.y + Math.sin(a) * range * 0.9,
        dx: Math.cos(a) * 40, dy: Math.sin(a) * 40 - 25, life: 0.25 + Math.random() * 0.15, color: i % 2 ? "#ffb347" : "#fff3c4" });
    }
  }''')
    sub('''  const available = randomWeapons.filter(id => (id !== "pulse" || hero.character === "tenshi") &&
    !hero.weapons.some(item => item.id === id));''', '''  const available = randomWeapons.filter(id => (id !== "pulse" || hero.character === "tenshi") &&
    (id !== "qiOrb" || hero.character === "meiling") &&
    !hero.weapons.some(item => item.id === id));''')

    # --- BOSS 登場、受傷、大招 ---
    sub('''function spawnGateBoss() {
  const hp = 150;
  loadMeilingArt();
  gateBoss = { gateBoss: true, x: 0, y: 40, hp, maxHp: hp, angle: Math.PI / 2,
    volley: 1.1, pattern: 0, flash: 0, downed: 0, move: null, poise: 0, armor: 0,
    spellCooldown: 0, blink: 2.4, strafe: 0, strafeIn: 0.6, idleClock: 0, stride: 0 };
  enemies.push(gateBoss);
}''', '''function spawnGateBoss(kit = "meiling", stage = 0) {
  // 第一位 BOSS 從北門出現；第二位與無限模式的 BOSS 出現在主角北方約 150 px。體力隨出場次序提高兩成。
  const hp = Math.round(bossKits[kit].hp * (1 + stage * 0.2));
  loadBossArt(kit);
  const x = stage === 0 ? 0 : Math.max(arena.left + 60, Math.min(arena.right - 60, hero.x));
  const y = stage === 0 ? 40 : Math.max(40, hero.y - 150);
  gateBoss = { gateBoss: true, kit, x, y, hp, maxHp: hp, angle: Math.PI / 2,
    volley: 1.1, pattern: 0, flash: 0, downed: 0, move: null, poise: 0, armor: 0,
    spellCooldown: 0, blink: 2.4, strafe: 0, strafeIn: 0.6, idleClock: 0, stride: 0 };
  enemies.push(gateBoss);
}''')
    sub('''function damageHero() {
  if (hero.invulnerable > 0 || hero.hp <= 0) return;
  hero.hp--;
  hero.invulnerable = 0.85;''', '''function damageHero() {
  if (hero.invulnerable > 0 || hero.guard > 0 || hero.hp <= 0) return;
  hero.hp--;
  hero.invulnerable = 0.85;
  hero.hurtFace = 0.35;''')
    sub('''function activateTimeStop() {
  if (mode !== "play" || hero.character !== "sakuya" || hero.timeCharge < 100 || hero.frozen > 0) return;
  hero.timeCharge = 0;
  hero.frozen = 4;
  updateTimeStopLabel();
}

function updateTimeStopLabel() {
  if (hero.character !== "sakuya") return;
  const ready = hero.timeCharge >= 100 && hero.frozen <= 0;
  ui.timeStop.disabled = !ready || mode !== "play";
  ui.timeStop.dataset.ready = String(ready);
  ui.timeStop.textContent = hero.frozen > 0 ? `時停 ${Math.ceil(hero.frozen)}s` : ready ? "施放時停" : `時停 ${Math.floor(hero.timeCharge)}%`;
}''', '''function activateTimeStop() {
  // 舊名稱保留：Shift 與 HUD 按鈕都走這裡，依角色放出各自的大招。
  if (bossStop > 0) return;
  activateUltimate();
}

function updateTimeStopLabel() {
  const ult = ultimates[hero.character];
  if (!ult) return;
  const active = hero.frozen > 0 || Boolean(hero.ultimate);
  const ready = hero.timeCharge >= 100 && !active;
  ui.timeStop.disabled = !ready || mode !== "play";
  ui.timeStop.dataset.ready = String(ready);
  ui.timeStop.textContent = hero.frozen > 0 ? `時停 ${Math.ceil(hero.frozen)}s` : active ? `${ult.label}！` :
    ready ? `施放${ult.label}` : `${ult.label} ${Math.floor(hero.timeCharge)}%`;
}''')
    sub('''  return hero.character === "tenshi" ? 101 + Math.min(28, (hero.level - 1) * 2.5) : 91;''',
        '''  return hero.character === "tenshi" ? 101 + Math.min(28, (hero.level - 1) * 2.5) : hero.character === "meiling" ? 96 : 91;''')

    # --- update ---
    sub('''function update(dt) {
  if (gateBoss?.downed > 0) {''', '''function update(dt) {
  updateCaption(dt);
  if (gateBoss?.downed > 0) {''')
    sub('''    if (gateBoss.downed <= 0) {
      enemies = enemies.filter(enemy => enemy !== gateBoss);
      gateBoss = null;
      ui.bossHealth.hidden = true;
      if (!endless) setMode("victory");
    }
    return;
  }
  const stopped = hero.frozen > 0;
  const worldDt = stopped ? 0 : dt;
  updateMeilingFx(worldDt);
  elapsed += worldDt;
  hero.frozen = Math.max(0, hero.frozen - dt);
  if (hero.character === "sakuya" && !stopped) hero.timeCharge = Math.min(100, hero.timeCharge + dt * 1.25);''', '''    if (gateBoss.downed <= 0) {
      enemies = enemies.filter(enemy => enemy !== gateBoss);
      gateBoss = null;
      ui.bossHealth.hidden = true;
      if (!endless) {
        // 路線第一位倒下後 bossGap 秒第二位登場；兩位都倒下才算通關。
        bossesCleared++;
        if (bossesCleared >= 2) setMode("victory");
        else nextBossAt = elapsed + bossGap;
      }
    }
    return;
  }
  const stopped = hero.frozen > 0;
  // 咲夜 BOSS 的時符：主角與小怪被定住，只有她與飛刀在動。
  const locked = bossStop > 0;
  bossStop = Math.max(0, bossStop - dt);
  const worldDt = stopped ? 0 : dt;
  updateMeilingFx(worldDt);
  elapsed += worldDt;
  hero.frozen = Math.max(0, hero.frozen - dt);
  hero.guard = Math.max(0, hero.guard - dt);
  hero.hurtFace = Math.max(0, hero.hurtFace - dt);
  if (!stopped && !hero.ultimate) hero.timeCharge = Math.min(100, hero.timeCharge + dt * 1.25);
  if (quickUlt && !hero.ultimate && hero.frozen <= 0) hero.timeCharge = 100;''')
    sub('''  const speed = Math.hypot(dx, dy);
  hero.poseClock += dt;
  updateLocomotion(dx, dy, speed, dt);
  hero.attack = Math.max(0, hero.attack - dt);
  hero.invulnerable = Math.max(0, hero.invulnerable - dt);
  const combo = weapons[hero.activeWeapon?.id]?.kind === "combo";
  const progress = 1 - hero.attack / hero.attackDuration;
  if (hero.pending && progress >= spritePoses.attackProgress[combo ? 1 : 3]) {''', '''  const speed = Math.hypot(dx, dy);
  hero.poseClock += dt;
  const rooted = locked || hero.dash || hero.ultimate?.kind === "scarlet";
  updateLocomotion(rooted ? 0 : dx, rooted ? 0 : dy, rooted ? 0 : speed, dt);
  updateHeroDash(dt);
  hero.attack = Math.max(0, hero.attack - dt);
  hero.invulnerable = Math.max(0, hero.invulnerable - dt);
  updateUltimate(dt);
  const combo = weapons[hero.activeWeapon?.id]?.kind === "combo";
  const progress = 1 - hero.attack / hero.attackDuration;
  const lunge = weapons[hero.activeWeapon?.id]?.kind === "dash";
  if (hero.pending && progress >= spritePoses.attackProgress[combo ? 1 : lunge ? 2 : 3]) {''')
    sub('''    weapon.timer -= dt;
    if (hero.attack > 0 || weapon.timer > 0) continue;''', '''    weapon.timer -= dt;
    if (hero.attack > 0 || weapon.timer > 0 || locked || hero.dash) continue;''')
    sub('''  if (!stopped) {
    while (smallDefeats >= nextMiniAt) {
      spawn(wave, true);
      nextMiniAt += 50;
    }
    if (!gateBoss && (endless ? defeats >= nextMeilingAt : elapsed >= 180)) {
      spawnGateBoss();
      if (endless) nextMeilingAt += 100;
    }
  }
  spawnIn -= worldDt;
  if (!stopped && spawnIn <= 0) {''', '''  if (!stopped && !locked) {
    while (smallDefeats >= nextMiniAt) {
      spawn(wave, true);
      nextMiniAt += 50;
    }
    if (!gateBoss) {
      if (endless) {
        if (defeats >= nextMeilingAt) {
          // 無限模式：每 100 名敵人，路線上的兩位 BOSS 輪流重返。
          spawnGateBoss(routeBoss(endlessTurn), 2 + Math.floor(endlessTurn / 2));
          endlessTurn++;
          nextMeilingAt += 100;
        }
      } else if (routeStage === 0 && elapsed >= 180) {
        routeStage = 1;
        summonRouteBoss(0);
      } else if (routeStage === 1 && bossesCleared === 1 && elapsed >= nextBossAt) {
        routeStage = 2;
        summonRouteBoss(1);
      }
    }
  }
  spawnIn -= worldDt;
  if (!stopped && !locked && spawnIn <= 0) {''')
    sub('''      const distance = Math.hypot(dx, dy);
      if (distance > 0) {
        k.dx = dx / distance;
        k.dy = dy / distance;
      }
    }
    advanceKnife(k,dt);
  }
  knives = knives.filter(k => k.life > 0);''', '''      const distance = Math.hypot(dx, dy);
      if (distance > 0) {
        k.dx = dx / distance;
        k.dy = dy / distance;
      }
    }
    // 時停中射出的飛刀停在半空，時間恢復後一起飛出。
    if ((stopped || locked) && !k.homing && k.bounces === null && !k.petal) continue;
    advanceKnife(k,dt);
    if (k.orb && k.life <= 0) explodeOrb(k);
  }
  knives = knives.filter(k => k.life > 0);''')
    sub('''    if (e.gateBoss) {
      updateGateBoss(e, dt);
      continue;
    }''', '''    if (e.gateBoss) {
      updateGateBoss(e, dt);
      continue;
    }
    if (locked) continue;''')
    sub('''    hostileShots = hostileShots.filter(shot => {
      if (shot.turn) {''', '''    hostileShots = hostileShots.filter(shot => {
      if (shot.stopAt !== undefined) {
        // 殺人ドール：飛刀放射出去後停住。
        shot.stopAt -= dt;
        if (shot.stopAt <= 0) {
          shot.aim = Math.atan2(shot.dy, shot.dx);
          shot.dx = shot.dy = 0;
          delete shot.stopAt;
        }
      }
      if (shot.wait > 0 && !shot.dx && !shot.dy) {
        // 停住的飛刀：等待結束才出手；retarget 的刀在等待時一直轉向主角。
        shot.wait -= dt;
        shot.life -= dt;
        if (shot.retarget) shot.aim = Math.atan2(hero.y - shot.y, hero.x - shot.x);
        if (shot.wait <= 0) {
          shot.dx = Math.cos(shot.aim) * shot.speed;
          shot.dy = Math.sin(shot.aim) * shot.speed;
        }
        return shot.life > 0;
      }
      if (locked) return true;
      if (shot.turn) {''')
    sub('''      if (gap < 32 || stopped) {
        const travel = Math.min(gap, (stopped ? Math.max(380, gap * 2.5) : 140) * dt);''', '''      if (gap < 32 || stopped || drop.vacuum) {
        // 時停與緋想天都會把場上所有道具吸過來。
        const travel = Math.min(gap, (stopped || drop.vacuum ? Math.max(380, gap * 2.5) : 140) * dt);''')
    sub('''      if (!stopped && gap > 800 && !drop.weapon) return false;
      if (drop.heart && hero.hp === 5) return true;''', '''      if (!stopped && !drop.vacuum && gap > 800 && !drop.weapon) return false;
      if (drop.heart && hero.hp === 5 && !drop.vacuum) return true;''')
    sub('''        else if (drop.heart) hero.hp++;''', '''        else if (drop.heart) hero.hp = Math.min(5, hero.hp + 1);''')
    sub('''  if (gateBoss) {
    ui.bossHealth.hidden = false;
    ui.bossHealth.max = gateBoss.maxHp;
    ui.bossHealth.value = Math.max(0, gateBoss.hp);
    ui.objective.textContent = "門番・紅美鈴";
  } else {
    ui.objective.textContent = endless
      ? `無限模式 · 再擊倒 ${Math.max(0, nextMeilingAt - defeats)} 名敵人迎戰紅美鈴`
      : `再擊倒 ${Math.max(0, nextMiniAt-smallDefeats)} 隻小怪出現小王 · 03:00 北門迎戰紅美鈴`;
  }''', '''  if (gateBoss) {
    ui.bossHealth.hidden = false;
    ui.bossHealth.max = gateBoss.maxHp;
    ui.bossHealth.value = Math.max(0, gateBoss.hp);
    ui.objective.textContent = bossKits[gateBoss.kit].title;
  } else {
    ui.objective.textContent = endless
      ? `無限模式 · 再擊倒 ${Math.max(0, nextMeilingAt - defeats)} 名敵人迎戰${bossNames[routeBoss(endlessTurn)]}`
      : bossesCleared === 1
        ? `${Math.max(0, Math.ceil(nextBossAt - elapsed))} 秒後${bossNames[routeBoss(1)]}登場`
        : `再擊倒 ${Math.max(0, nextMiniAt-smallDefeats)} 隻小怪出現小王 · 03:00 北門迎戰${bossNames[routeBoss(0)]}`;
  }''')

    # --- 對話與畫面切換 ---
    sub('''let dialogueIndex = 0;

function showDialogueLine() {
  const fighter = fighters[hero.character];
  const [expression, line] = fighter.intro[dialogueIndex];
  ui.talkPortrait.src = dialogueIndex === 0 ? `assets/${hero.character}-portrait.png` :
    `assets/${hero.character}-talk-${expression}.webp`;
  ui.headline.textContent = fighter.name;
  ui.description.textContent = line;
  ui.action.textContent = dialogueIndex + 1 === fighter.intro.length ? "開始戰鬥" : "下一句";
}''', '''function showDialogueLine() {
  const [who, face, line] = dialogue.lines[dialogue.index];
  ui.talkPortrait.src = face === "P" ? `assets/${who}-portrait.png` : `assets/${who}-talk-${face}.webp`;
  ui.headline.textContent = speakers[who];
  ui.description.textContent = line;
  ui.action.textContent = dialogue.index + 1 === dialogue.lines.length ? "開始戰鬥" : "下一句";
}''')
    sub('''  ui.timeStop.hidden = next === "ready" || next === "codex" || hero.character !== "sakuya";''',
        '''  ui.timeStop.hidden = next === "ready" || next === "codex";''')
    sub('''    ui.description.textContent = "在紅魔館門前守到三分鐘，擊退門番。持續移動可加速，搖桿輕推可慢走。";''',
        '''    ui.description.textContent = "在紅魔館門前守到三分鐘，接連擊退兩位強敵。持續移動可加速，搖桿輕推可慢走。";''')
    sub('''  if (next === "intro") {
    dialogueIndex = 0;
    showDialogueLine();
  }''', '''  if (next === "intro") {
    if (!dialogue) dialogue = openingTalk();
    showDialogueLine();
  }''')
    sub('''    ui.headline.textContent = "紅魔館門前・通關";
    ui.description.textContent = `已擊倒 ${defeats} 名敵人。保留當局角色與武器繼續守線，每再擊倒 100 名敵人，紅美鈴會重返北門。`;''',
        '''    ui.headline.textContent = "紅魔館門前・通關";
    ui.description.textContent = `擊退${bossNames[routeBoss(0)]}與${bossNames[routeBoss(1)]}，共擊倒 ${defeats} 名敵人。保留當局角色與武器繼續守線，每再擊倒 100 名敵人，兩位會輪流重返。`;''')
    sub('''  if (mode === "intro") {
    if (dialogueIndex + 1 < fighters[hero.character].intro.length) {
      dialogueIndex++;
      showDialogueLine();
      return;
    }
    rememberWeapon(hero.weapons[0]);
    spawn(waveStats(0), true, true);
  }
  if (mode === "victory") {''', '''  if (mode === "intro") {
    if (dialogue.index + 1 < dialogue.lines.length) {
      dialogue.index++;
      showDialogueLine();
      return;
    }
    const done = dialogue.onEnd;
    dialogue = null;
    done();
    ui.action.blur();
    return;
  }
  if (mode === "victory") {''')
    sub('''reset();
let previous = performance.now();''', '''reset();
if (quickRoute) {
  // 試玩捷徑：略過選角與開場口白。
  reset(quickRoute);
  rememberWeapon(hero.weapons[0]);
  if (quickStage === 2) {
    routeStage = bossesCleared = 1;
    elapsed = 225;
    nextBossAt = elapsed + 4;
    hero.level = 6;
    grantWeapon(fighters[quickRoute].reward);
    for (const weapon of hero.weapons) weapon.level = 4;
  } else elapsed = 176;
  setMode("play");
}
let previous = performance.now();''')

    out = s.replace("\n", "\r\n")
    GAME.write_bytes(out.encode("utf-8"))
    print("game.js 已更新；備份：", backup.name)


if __name__ == "__main__":
    main()
