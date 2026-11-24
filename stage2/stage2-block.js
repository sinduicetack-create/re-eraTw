// ===== 關卡系統與第二關「清晨的竹林兔子大發生」（stage2/stage2-block.js，由 stage2/apply_stage2.py 套用）=====
// 關卡是資料：之後的第三〜六關與 Extra 只要在 stages 加一筆（地圖、小怪、BOSS、對話、BGM）。
// 對話照 Joy 的原文；第四欄 { fx: "slash" } 是舞台指示，該句出現時真的揮出一劍。
const stages = [
  { id: "mansion", name: "第一關", title: "紅魔館門前", map: "mansion", mob: "zombie", firstAt: 180, gap: bossGap, bosses: null, bgm: "map" },
  { id: "bamboo", name: "第二關", title: "清晨的竹林兔子大發生", map: "bamboo", mob: "rabbit", firstAt: 150, gap: 20,
    bosses: { default: ["tewi", "reisen"], reisen: ["tewi", "tenshi"] }, bgm: "bamboo",
    talks: { tenshi: {
      tewi: [
        ["tewi", "P", "這些兔子好端端地全部一起發情啦，明明今天也不是那個日子，我也跟著臉紅心跳了…"],
        ["tenshi", "C", "…姆咪姆咪心動動！（一劍砍飛了一群白兔）", { fx: "slash" }],
        ["tewi", "P", "怎麼這樣，難道妳就不會發情嗎？！"]],
      reisen: [
        ["tenshi", "B", "躁動的兔子，躁鬱的胸口。難道這就是愛嗎？"],
        ["reisen", "P", "這只是單純的異變啦，有人在看不見的月亮裏搞鬼，像我這種月兔才能不受影響。"],
        ["tenshi", "C", "妳手指尖端那些坐藥已經出賣興奮的妳了。屁股的話還是敬謝不敏。畢竟完全沒有生育能力呢，屁股的話。"],
        ["reisen", "P", "什麼爛黃段子，這是我的彈幕，不是坐藥！"]]
    } } }
];
let stageIndex = 0, stageStart = 0, stageBanner = null, cine = null, stage2Fx = [];
Object.assign(bossNames, { tewi: "因幡帝", reisen: "鈴仙・優曇華院・因幡" });
Object.assign(speakers, { tewi: "帝" });
const rabbitPalette = ["#ffffff", "#ffd6e2", "#ff9fbf", "#ff9a3c", "#ffe0a8", "#ff6f91", "#fff5f8"];
const lunaticPalette = ["#5b1840", "#a3214f", "#e0365e", "#ff6f8e", "#c58bff", "#7f5cff", "#ffd0dc"];
Object.assign(spellCards, {
  summon: { kind: "兎符", name: "因幡の素兎", reading: "とふ「いなばのしろうさぎ」", who: "tewi", palette: rabbitPalette },
  duper: { kind: "", big: "兎詐", name: "エンシェントデューパー", reading: "えんしぇんとでゅーぱー", who: "tewi", palette: rabbitPalette },
  tuning: { kind: "狂符", name: "幻視調律", reading: "きょうふ「ビジョナリチューニング」", who: "reisen", palette: lunaticPalette },
  moon: { kind: "散符", name: "真実の月", reading: "さんぷ「インビジブルフルムーン」", who: "reisen", palette: lunaticPalette },
  shaker: { kind: "波符", name: "赤眼催眠", reading: "はふ「マインドシェイカー」", who: "reisen", palette: lunaticPalette }
});

function currentStage() { return stages[stageIndex] ?? stages[0]; }
function stageMap() { return currentStage().map; }
function hasNextStage() { return stageIndex + 1 < stages.length; }
function stageBosses() {
  const list = currentStage().bosses;
  return list ? (list[hero.character] ?? list.default) : bossRoutes[hero.character];
}
function stageTalk(kit) {
  if (stageIndex === 0) return bossTalks[`${hero.character}:${kit}`];
  return currentStage().talks?.[hero.character]?.[kit] ?? null;
}
function clockText(seconds) {
  return Math.floor(seconds / 60).toString().padStart(2, "0") + ":" + (Math.floor(seconds) % 60).toString().padStart(2, "0");
}
function stageObjectiveTime() { return stageIndex ? `${clockText(stageStart + currentStage().firstAt)} 迎戰` : "03:00 北門迎戰"; }
function nextStageHint() { return hasNextStage() ? ` · N 鍵前往${stages[stageIndex + 1].name}` : ""; }

// 進入下一關：保留角色、等級與武器，清場、回滿體力，從竹林南端出發。
function enterStage(index) {
  stageIndex = Math.max(0, Math.min(stages.length - 1, index));
  stageStart = elapsed;
  routeStage = bossesCleared = endlessTurn = 0;
  endless = false;
  nextBossAt = nextMeilingAt = Infinity;
  enemies = []; knives = []; drops = []; sweeps = []; fallingStones = []; hostileShots = []; sparks = []; meilingFx = []; stage2Fx = [];
  gateBoss = null; spellCaption = null; dialogue = null; cine = null;
  bossStop = screenShake = 0;
  meilingCam.x = meilingCam.y = 0;
  chunks.clear(); plantHealth.clear();
  hero.x = 0; hero.y = stageIndex ? 1180 : 126;
  hero.hp = 5; hero.dash = null; hero.ultimate = null; hero.frozen = 0; hero.attack = 0; hero.pending = false;
  smallDefeats = 0; nextMiniAt = 50; spawnIn = 1.2;
  stageBanner = { age: 0, life: 4.2 };
  ui.bossHealth.hidden = true;
  setMode("play");
  for (let i = 0; i < 4; i++) spawn(waveStats(elapsed));
}
function canAdvanceStage() { return hasNextStage() && (mode === "victory" || (mode === "play" && endless && !gateBoss)); }
function goNextStage() { if (canAdvanceStage()) enterStage(stageIndex + 1); }
function refreshStageButtons() {
  const next = typeof document !== "undefined" ? document.getElementById("nextStage") : null;
  const go = typeof document !== "undefined" ? document.getElementById("stageGo") : null;
  const label = hasNextStage() ? `前往${stages[stageIndex + 1].name}：${stages[stageIndex + 1].title}` : "";
  if (next) { next.hidden = !(mode === "victory" && hasNextStage()); next.textContent = label; }
  if (go) { go.hidden = !(mode === "play" && endless && hasNextStage()); go.textContent = hasNextStage() ? `▶ ${stages[stageIndex + 1].name}` : ""; }
}
function stageVictoryText() {
  if (stageIndex > 0) {
    ui.headline.textContent = `${currentStage().name}・${currentStage().title}・通關`;
    ui.description.textContent = `擊退${bossNames[routeBoss(0)]}與${bossNames[routeBoss(1)]}，共擊倒 ${defeats} 名敵人。可以繼續無限模式，兩位會輪流重返。`;
  }
  if (hasNextStage()) ui.description.textContent += ` 也可以隨時前往${stages[stageIndex + 1].name}（無限模式中按 N 或右下的按鈕）。`;
}
if (typeof document !== "undefined") {
  document.getElementById("nextStage")?.addEventListener?.("click", () => goNextStage());
  document.getElementById("stageGo")?.addEventListener?.("click", () => goNextStage());
}
if (typeof window !== "undefined") window.addEventListener?.("keydown", event => {
  if (event.code === "KeyN" && !event.repeat) goNextStage();
});

// ===== 兔子小怪：成群蹦跳、狂暴啃咬 =====
const rabbitFurs = [["#fbf7f4", "#d9d0d4", "#f3b3c4"], ["#fbf7f4", "#d9d0d4", "#f3b3c4"], ["#b98b62", "#8a6446", "#e9b9a8"], ["#d8d2cc", "#a8a1a6", "#efb5c2"]];
function makeRabbit(enemy, white = false) {
  enemy.rabbit = true;
  enemy.fur = white ? rabbitFurs[0] : rabbitFurs[Math.floor(Math.random() * rabbitFurs.length)];
  enemy.speed *= 1.18;
  enemy.hopRate = 2.2 + Math.random() * 0.9;
  return enemy;
}
// 蹦跳：一跳的前半段衝刺、後半段幾乎停住；被帝召喚時先全速衝一段。
function hopGait(e) {
  if (!e.rabbit) return 1;
  if (e.rush > 0) return 2.6;
  const t = (elapsed * e.hopRate + e.phase) % 1;
  return t < 0.55 ? 1.75 : 0.22;
}
function rabbitLift(e) {
  if (e.fly) return e.fly.z;
  if (e.rush > 0) return Math.abs(Math.sin(elapsed * 14 + e.phase)) * 5;
  const t = (elapsed * e.hopRate + e.phase) % 1;
  return t < 0.55 ? Math.sin(t / 0.55 * Math.PI) * 6 : 0;
}
function drawRabbit(e, x, y) {
  const [fur, shade, inner] = e.fur ?? rabbitFurs[0];
  const lift = Math.round(rabbitLift(e));
  const face = Math.cos(e.angle) < 0 ? -1 : 1;
  const bite = e.windup > 0 || e.snap > 0;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  rect(-6, -1, 12, 3, "#15201a88");
  ctx.translate(0, -lift);
  if (e.fly) ctx.rotate(e.fly.rot);
  ctx.scale(face, 1);
  rect(-7, -9, 12, 8, "#2b2433");
  rect(-6, -8, 10, 7, fur);
  rect(-6, -3, 9, 2, shade);
  rect(-8, -8, 3, 3, "#ffffff");
  rect(1, -14, 7, 7, "#2b2433");
  rect(2, -13, 5, 5, fur);
  const ears = e.fly ? -1 : bite ? 1 : 0;
  rect(2, -20 + ears, 2, 7, "#2b2433"); rect(5, -21, 2, 8, "#2b2433");
  rect(2, -19 + ears, 1, 5, fur); rect(3, -18 + ears, 1, 4, inner);
  rect(5, -20, 1, 6, fur); rect(6, -19, 1, 5, inner);
  rect(5, -11, 1, 1, e.windup > 0 ? "#ffef9a" : "#e0284f");
  rect(4, -10, 1, 1, "#ff9fb4");
  rect(-5, -2 + (e.snap > 0 ? 1 : 0), 3, 2, shade);
  rect(1, -2, 3, 2, shade);
  if (bite) { rect(7, -10, 2, 2, "#3c233d"); rect(7, -10, 1, 1, "#ffffff"); }
  ctx.restore();
  // 發情中的兔子：頭上偶爾冒出小小的心形氣泡。
  if (!e.fly && Math.sin(elapsed * 1.7 + e.phase * 3) > 0.93) {
    const hx = Math.round(x + face * 4), hy = Math.round(y - 25 - lift);
    rect(hx - 2, hy, 2, 2, "#ff6f91"); rect(hx + 1, hy, 2, 2, "#ff6f91"); rect(hx - 1, hy + 2, 3, 1, "#ff6f91"); rect(hx, hy + 3, 1, 1, "#ff6f91");
  }
}

// ===== 帝登場的小劇場：一群白兔擠在天子與帝之間，「一劍砍飛了一群白兔」那句真的揮劍 =====
function prepareCine(talk) {
  cine = null;
  if (!talk?.some(line => line[3]?.fx === "slash") || !gateBoss) return;
  const angle = Math.atan2(gateBoss.y - hero.y, gateBoss.x - hero.x);
  const pack = [];
  for (let i = 0; i < 7; i++) {
    const a = angle + (Math.random() - 0.5) * 1.1, d = 24 + Math.random() * 28;
    const r = makeRabbit({ x: hero.x + Math.cos(a) * d, y: hero.y + Math.sin(a) * d * 0.8, angle: a + Math.PI, hp: 1, maxHp: 1, boss: false,
      phase: Math.random() * 5, speed: 0, windup: 0, snap: 0, cooldown: 99, cine: true }, true);
    enemies.push(r);
    pack.push(r);
  }
  hero.facing = hero.angle = angle;
  cine = { pack, angle, fired: false, t: 0 };
}
function cineCue(line) {
  if (!cine || cine.fired || line?.[3]?.fx !== "slash") return;
  cine.fired = true;
  const weapon = hero.weapons[0];
  hero.facing = hero.angle = hero.attackAngle = cine.angle;
  hero.activeWeapon = { id: weapon.id, level: weapon.level };
  hero.attackDuration = weapons[weapon.id].motion ?? 0.36;
  hero.attack = hero.attackDuration;
  meilingFx.push({ kind: "sweep", x: hero.x, y: hero.y, angle: cine.angle, range: 78, halfArc: Math.PI / 3, style: hero.character === "tenshi" ? "flame" : "cut", age: 0, life: 0.42 });
  sfx("slash");
  sfx("squeak");
  for (const r of cine.pack) {
    const away = Math.atan2(r.y - hero.y, r.x - hero.x) + (Math.random() - 0.5) * 0.5;
    const v = 150 + Math.random() * 110;
    r.fly = { vx: Math.cos(away) * v, vy: Math.sin(away) * v * 0.7, z: 0, vz: 170 + Math.random() * 120, rot: 0, spin: (Math.random() < 0.5 ? -1 : 1) * (9 + Math.random() * 8) };
    sparks.push({ x: r.x, y: r.y, dx: 0, dy: 0, life: 0.18, size: 11, color: "#fff3c4", tint: ["#ff7a3d", "255,150,80"] });
  }
  screenShake = 0.15;
}
function updateCine(dt) {
  cine.t += dt;
  hero.attack = Math.max(0, hero.attack - dt);
  updateMeilingFx(dt);
  for (const s of sparks) { s.x += s.dx * dt; s.y += s.dy * dt; s.life -= dt; }
  sparks = sparks.filter(s => s.life > 0);
  for (const r of cine.pack) {
    if (!r.fly || r.hp <= 0) continue;
    const f = r.fly;
    r.x += f.vx * dt; r.y += f.vy * dt;
    f.z += f.vz * dt; f.vz -= 520 * dt; f.rot += f.spin * dt;
    if (f.z < 0) {
      // 落地彈一下就化成一團白煙離場。
      burst(r.x, r.y, "#ffffff");
      r.hp = 0;
      enemies = enemies.filter(e => e !== r);
    }
  }
}
function endCine() {
  if (!cine) return;
  enemies = enemies.filter(e => !e.cine);
  cine = null;
}

// ===== 帝（中 BOSS）與鈴仙（BOSS）的招式 =====
function tewiClip(name, key) {
  const clips = typeof tewiPoses === "undefined" ? null : tewiPoses.clips;
  const clip = clips?.[name] ?? clips?.carrot;
  return clip ? clip[Math.min(key, clip.length - 1)] : 0;
}
function reisenClip(name, key) {
  const clips = typeof reisenPoses === "undefined" ? null : reisenPoses.clips;
  const clip = clips?.[name] ?? clips?.lunar;
  return clip ? clip[Math.min(key, clip.length - 1)] : 0;
}
Object.assign(bossKits, {
  tewi: {
    title: "幸運的素兔・因幡帝", hp: 110, opener: "summon",
    moves: {
      carrot: [0.12, 0.22, 0.12, 0.10, 0.14, 0.26],
      summon: [0.14, 0.40, 0.30, 0.16, 0.20, 0.36],
      hop: [0.10, 0.18, 0.42, 0.10, 0.14, 0.22],
      duper: [0.14, 0.46, 0.34, 0.18, 0.24, 0.36],
      hurt: [0.16, 0.24, 0.40, 0.20, 0.18, 0.26]
    },
    column(move, key) {
      if (move === "duper") return tewiClip("summon", [0, 1, 2, 3, 3, 5][key]);
      return tewiClip(move, key);
    },
    idle(key) { return tewiClip("carrot", 0); },
    pick(enemy, distance) {
      return distance < 90 ? { hop: 3, carrot: 2, summon: 1 } :
        distance < 200 ? { carrot: 3, hop: 2, summon: 1.6, duper: 1.2 } : { carrot: 2, summon: 2, duper: 2, hop: 1 };
    },
    spells: ["summon", "duper"]
  },
  reisen: {
    title: "狂氣的月兔・鈴仙・優曇華院・因幡", hp: 175, opener: "tuning",
    moves: {
      lunar: [0.12, 0.22, 0.10, 0.10, 0.16, 0.26],
      phase: [0.10, 0.20, 0.16, 0.10, 0.12, 0.22],
      tuning: [0.14, 0.44, 0.30, 0.16, 0.24, 0.36],
      moon: [0.14, 0.44, 0.30, 0.16, 0.24, 0.36],
      shaker: [0.14, 0.50, 0.30, 0.16, 0.24, 0.36],
      hurt: [0.16, 0.24, 0.40, 0.20, 0.18, 0.26]
    },
    column(move, key) {
      if (move === "phase") return reisenClip("bolt", key);
      if (move === "tuning") return reisenClip("bolt", [0, 1, 2, 3, 3, 5][key]);
      if (move === "moon") return reisenClip("lunar", [0, 1, 2, 3, 3, 5][key]);
      if (move === "shaker") return reisenClip("bolt", [0, 1, 2, 4, 4, 5][key]);
      if (move === "hurt") return reisenClip("lunar", [1, 5, 1, 0, 0, 0][key]);
      return reisenClip("lunar", key);
    },
    idle() { return reisenClip("lunar", 0); },
    pick(enemy, distance) {
      return distance < 100 ? { phase: 3, lunar: 2, shaker: 1 } :
        distance < 220 ? { lunar: 3, phase: 1.5, tuning: 1.4, moon: 1.2, shaker: 1 } : { lunar: 3, tuning: 2, moon: 2 };
    },
    spells: ["tuning", "moon", "shaker"]
  }
});

function stage2Start(enemy, name) {
  enemy.lift = 0;
  if (name === "summon" || name === "duper" || name === "tuning" || name === "moon" || name === "shaker") {
    announce(name, 2.5);
    enemy.move.hold = name === "summon" ? 0.9 : name === "duper" ? 1.5 : 1.6;
    enemy.emit = 0;
    enemy.wave = 0;
  }
  if (name === "hop") {
    const side = Math.random() < 0.5 ? -1 : 1;
    const a = Math.atan2(hero.y - enemy.y, hero.x - enemy.x) + side * (Math.PI / 2 + Math.random() * 0.5);
    const d = 90 + Math.random() * 60;
    enemy.hop = { fx: enemy.x, fy: enemy.y, tx: hero.x + Math.cos(a) * d, ty: hero.y + Math.sin(a) * d * 0.8 };
    enemy.hop.tx = Math.max(arena.left + 40, Math.min(arena.right - 40, enemy.hop.tx));
    enemy.hop.ty = Math.max(arena.top + 40, Math.min(arena.bottom - 40, enemy.hop.ty));
  }
  if (name === "phase") meilingFx.push({ kind: "warn", x: enemy.x, y: enemy.y, radius: 40, age: 0, life: 0.4, color: "#ff6f8e" });
}

function stage2Shot(enemy, angle, speed, kind, extra = {}) {
  hostileShots.push({ x: enemy.x + Math.cos(angle) * 14, y: enemy.y - 8 + Math.sin(angle) * 10,
    dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, color: kind === "carrot" ? "#ff9a3c" : "#ff4d6d",
    life: 5.5, kind, born: elapsed, spin: Math.random() * 6, ...extra });
}

function summonRabbits(enemy, count) {
  let made = 0;
  for (let i = 0; i < count && enemies.length < 150; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = makeRabbit({ x: enemy.x + Math.cos(a) * 30, y: enemy.y + Math.sin(a) * 20, angle: a, hp: 2 + Math.floor(waveStats(elapsed).minute / 2),
      maxHp: 2, boss: false, phase: Math.random() * 5, speed: 36, windup: 0, snap: 0, cooldown: 0.4, rush: 0.9 + Math.random() * 0.6 }, Math.random() < 0.7);
    r.maxHp = r.hp;
    clampPosition(r, 14);
    enemies.push(r);
    made++;
  }
  sfx("squeak");
  return made;
}

function tewiAct(enemy, move, frame, entered, dt, { distance, toHero }) {
  if (move.name === "carrot") {
    if (frame.key < 3) enemy.angle = toHero;
    if (entered && (frame.key === 3 || frame.key === 4)) {
      const count = frame.key === 3 ? 3 : 4;
      for (let i = 0; i < count; i++) stage2Shot(enemy, toHero + (i - (count - 1) / 2) * 0.22, 125 + i * 6, "carrot");
      sfx("knife");
    }
  } else if (move.name === "summon") {
    if (frame.key < 3) enemy.angle = toHero;
    if (entered && frame.key === 2) meilingFx.push({ kind: "warn", x: enemy.x, y: enemy.y, radius: 70, age: 0, life: 0.5, color: "#ff9fbf" });
    if (frame.key === 3) {
      enemy.emit -= dt;
      if (enemy.emit <= 0 && enemy.wave < 3) {
        enemy.wave++;
        summonRabbits(enemy, 4);
        enemy.emit = 0.32;
      }
    }
  } else if (move.name === "hop") {
    const hop = enemy.hop;
    if (!hop) return;
    if (entered && frame.key === 1) { sfx("hop"); meilingFx.push({ kind: "impact", x: enemy.x, y: enemy.y, age: 0, life: 0.3 }); }
    if (frame.key === 2) {
      const t = Math.min(1, frame.local / frame.span);
      enemy.x = hop.fx + (hop.tx - hop.fx) * t;
      enemy.y = hop.fy + (hop.ty - hop.fy) * t;
      enemy.lift = Math.sin(t * Math.PI) * 46;
      enemy.angle = toHero;
    } else enemy.lift = 0;
    if (entered && frame.key === 3) {
      enemy.x = hop.tx; enemy.y = hop.ty; enemy.lift = 0;
      screenShake = Math.max(screenShake, 0.12);
      meilingFx.push({ kind: "ring", x: enemy.x, y: enemy.y, radius: 0, max: 70, age: 0, life: 0.45, hit: false, palette: rabbitPalette });
      for (let i = 0; i < 10; i++) stage2Shot(enemy, i * Math.PI / 5 + Math.random() * 0.2, 95, "carrot");
      sfx("stone");
    }
  } else if (move.name === "duper") {
    if (frame.key < 3) enemy.angle = toHero;
    if (frame.key === 3) {
      enemy.emit -= dt;
      if (enemy.emit <= 0 && enemy.wave < 3) {
        // エンシェントデューパー：彈幕從四周圍成一圈，停一下再一齊收攏，每圈留一個缺口。
        enemy.wave++;
        const count = 20, gap = Math.floor(Math.random() * count), radius = 150 - enemy.wave * 12;
        for (let i = 0; i < count; i++) {
          if ((i - gap + count) % count < 3) continue;
          const a = i * Math.PI * 2 / count + enemy.wave * 0.1;
          hostileShots.push({ x: hero.x + Math.cos(a) * radius, y: hero.y + Math.sin(a) * radius * 0.8, dx: 0, dy: 0, kind: "bullet", color: "#ffb3c8",
            life: 4.5, born: elapsed, wait: 0.7, speed: 70, aim: a + Math.PI });
        }
        sfx("shoot");
        enemy.emit = 0.55;
      }
    }
  }
}

function reisenAct(enemy, move, frame, entered, dt, { distance, toHero }) {
  const tip = { x: enemy.x + Math.cos(enemy.angle) * 20, y: enemy.y - 10 + Math.sin(enemy.angle) * 12 };
  if (move.name === "lunar") {
    if (frame.key < 3) enemy.angle = toHero;
    if (entered && (frame.key === 3 || frame.key === 4)) {
      const count = frame.key === 3 ? 5 : 3;
      for (let i = 0; i < count; i++) {
        hostileShots.push({ x: tip.x, y: tip.y, dx: Math.cos(toHero + (i - (count - 1) / 2) * 0.12) * (170 + i * 8),
          dy: Math.sin(toHero + (i - (count - 1) / 2) * 0.12) * (170 + i * 8), kind: "bullet", color: "#ff4d6d", life: 4, born: elapsed });
      }
      sfx("shoot");
    }
  } else if (move.name === "phase") {
    // 波長偏移：殘影留在原地，本體橫移到主角側面。
    if (entered && frame.key === 2) {
      for (let i = 0; i < 3; i++) meilingFx.push({ kind: "ghost", id: "reisen", x: enemy.x, y: enemy.y, row: meilingRow(enemy.angle), column: reisenClip("bolt", 2), age: -i * 0.05, life: 0.35 });
      const side = Math.random() < 0.5 ? -1 : 1, a = toHero + side * Math.PI / 2;
      enemy.x += Math.cos(a) * 90; enemy.y += Math.sin(a) * 70;
      clampPosition(enemy, 26);
      enemy.angle = Math.atan2(hero.y - enemy.y, hero.x - enemy.x);
      sfx("lunatic");
    }
    if (entered && frame.key === 4) {
      const aim = Math.atan2(hero.y - enemy.y, hero.x - enemy.x);
      for (let i = 0; i < 7; i++) stage2Shot(enemy, aim + (i - 3) * 0.16, 150, "bullet");
    }
  } else if (move.name === "tuning") {
    if (frame.key < 3) enemy.angle = toHero;
    if (frame.key === 3) {
      enemy.emit -= dt;
      if (enemy.emit <= 0 && enemy.wave < 4) {
        // 幻視調律：一圈子彈射出後停住，再全部轉向主角。
        enemy.wave++;
        const count = 12, base = enemy.wave * 0.27;
        for (let i = 0; i < count; i++) {
          const a = base + i * Math.PI * 2 / count;
          hostileShots.push({ x: enemy.x, y: enemy.y - 10, dx: Math.cos(a) * 130, dy: Math.sin(a) * 130, kind: "bullet", color: "#ff6f8e",
            life: 5, born: elapsed, stopAt: 0.38, wait: 0.45 + i * 0.015, speed: 165, retarget: true });
        }
        sfx("lunatic");
        enemy.emit = 0.36;
      }
    }
  } else if (move.name === "moon") {
    if (frame.key < 3) enemy.angle = toHero;
    if (frame.key === 3) {
      enemy.emit -= dt;
      if (enemy.emit <= 0 && enemy.wave < 3) {
        // 真実の月：子彈飛出不久就「看不見」，一秒後才重新現形（仍保留淡淡輪廓，不至於無從閃避）。
        enemy.wave++;
        const count = 16;
        for (let i = 0; i < count; i++) {
          const a = i * Math.PI * 2 / count + enemy.wave * 0.2;
          stage2Shot(enemy, a, 88 + enemy.wave * 10, "bullet", { cloak: [0.3, 1.25], color: "#c58bff" });
        }
        stage2Fx.push({ kind: "moon", x: enemy.x, y: enemy.y, age: 0, life: 0.9 });
        sfx("shoot");
        enemy.emit = 0.5;
      }
    }
  } else if (move.name === "shaker") {
    if (frame.key < 3) enemy.angle = toHero;
    if (entered && frame.key === 2) stage2Fx.push({ kind: "eyes", x: enemy.x, y: enemy.y, age: 0, life: 1.4 });
    if (frame.key === 3) {
      enemy.emit -= dt;
      if (enemy.emit <= 0 && enemy.wave < 4) {
        // 赤眼催眠：一圈圈紅色波紋向外擴散，每圈缺口錯開。
        enemy.wave++;
        const count = 24, gap = (enemy.wave * 7 + Math.floor(Math.random() * 3)) % count;
        for (let i = 0; i < count; i++) {
          if ((i - gap + count) % count < 3) continue;
          stage2Shot(enemy, i * Math.PI * 2 / count, 92, "bullet", { color: "#e0365e", wave: true });
        }
        stage2Fx.push({ kind: "wave", x: enemy.x, y: enemy.y, age: 0, life: 1.2 });
        sfx("lunatic");
        enemy.emit = 0.45;
      }
    }
  }
}

function updateStage2(dt) {
  for (const fx of stage2Fx) fx.age += dt;
  stage2Fx = stage2Fx.filter(fx => fx.age < fx.life);
  if (stageBanner) { stageBanner.age += dt; if (stageBanner.age >= stageBanner.life) stageBanner = null; }
  for (const e of enemies) if (e.rush > 0) e.rush -= dt;
}

function drawStage2Shot(shot, x, y) {
  if (shot.kind === "carrot") {
    const a = Math.atan2(shot.dy, shot.dx) + (shot.spin ?? 0) + elapsed * 9;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = "#2b2433"; ctx.fillRect(-6, -3, 11, 6);
    ctx.fillStyle = "#ff9a3c"; ctx.fillRect(-5, -2, 9, 4);
    ctx.fillStyle = "#d8661f"; ctx.fillRect(-2, -2, 1, 4); ctx.fillRect(1, -1, 1, 3);
    ctx.fillStyle = "#5cbf5a"; ctx.fillRect(4, -3, 3, 2); ctx.fillRect(4, 1, 3, 2);
    ctx.restore();
    return true;
  }
  if (shot.kind === "bullet") {
    // 鈴仙的子彈型彈幕：細長膠囊、白芯、帶色外框。
    const age = elapsed - (shot.born ?? elapsed);
    let alpha = 1;
    if (shot.cloak && age > shot.cloak[0] && age < shot.cloak[1]) alpha = 0.1 + 0.08 * Math.sin(age * 30);
    const moving = Math.hypot(shot.dx, shot.dy) > 1;
    const a = moving ? Math.atan2(shot.dy, shot.dx) : (shot.aim ?? 0);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = shot.color ?? "#ff4d6d";
    ctx.beginPath(); ctx.ellipse(0, 0, 6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff4f6";
    ctx.beginPath(); ctx.ellipse(1, 0, 3.6, 1.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return true;
  }
  return false;
}

function drawStage2Fx(left, top) {
  for (const fx of stage2Fx) {
    const t = Math.max(0, Math.min(1, fx.age / fx.life));
    const x = Math.round(fx.x - left), y = Math.round(fx.y - top) - 40;
    ctx.save();
    if (fx.kind === "eyes") {
      // 赤眼：整個畫面泛紅，正中浮出一隻紅瞳。
      ctx.globalAlpha = 0.22 * Math.sin(t * Math.PI);
      ctx.fillStyle = "#c0143c";
      ctx.fillRect(0, 0, width, height);
      ctx.globalAlpha = 0.75 * Math.sin(t * Math.PI);
      ctx.fillStyle = "#ff3d63";
      ctx.beginPath(); ctx.ellipse(x, y, 34, 13 * Math.sin(t * Math.PI), 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#5b0f2a";
      ctx.beginPath(); ctx.arc(x, y, 8 * Math.sin(t * Math.PI), 0, Math.PI * 2); ctx.fill();
    } else if (fx.kind === "wave" || fx.kind === "moon") {
      ctx.globalAlpha = (1 - t) * 0.7;
      ctx.strokeStyle = fx.kind === "wave" ? "#ff3d63" : "#c58bff";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, y + 40, 20 + t * 140, (20 + t * 140) * 0.68, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
}

function drawStageBanner() {
  const b = stageBanner;
  if (!b) return;
  const stage = currentStage();
  const alpha = Math.max(0, Math.min(1, b.age / 0.5, (b.life - b.age) / 0.8));
  const serif = "'Yu Mincho','Hiragino Mincho ProN','Noto Serif JP','Noto Serif CJK JP',serif";
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#0d1a12aa";
  ctx.fillRect(0, Math.round(height * 0.36), width, 48);
  ctx.textAlign = "center";
  ctx.fillStyle = "#e7f6d8";
  ctx.font = `12px ${serif}`;
  ctx.fillText(stage.name, Math.round(width / 2), Math.round(height * 0.36) + 15);
  ctx.font = `bold 18px ${serif}`;
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#1a2a16";
  ctx.strokeText(stage.title, Math.round(width / 2), Math.round(height * 0.36) + 37);
  ctx.fillStyle = "#fff6d8";
  ctx.fillText(stage.title, Math.round(width / 2), Math.round(height * 0.36) + 37);
  ctx.restore();
}

// ===== 竹林地圖：清晨日出，陽光穿過竹葉、地面晨霧（與曙光地圖同一套低解析光照）=====
const bambooBake = { canvas: null, x0: -704, y0: -340, w: 1408, h: 1750 };
function bambooPathX(wy) { return 54 * Math.sin(wy / 190) + 22 * Math.sin(wy / 61 + 1.3); }
// 地面分區：0 林床（苔與落葉）、1 泥土小徑、2 小徑邊、3 林間空地、4 密竹林
function bambooZone(wx, wy) {
  if (wx < arena.left || wx >= arena.right || wy < arena.top || wy >= arena.bottom) return 4;
  const clearing = Math.hypot(wx - 10, (wy - 640) * 1.25);
  if (clearing < 120) return 3;
  const off = Math.abs(wx - bambooPathX(wy));
  if (off < 20) return 1;
  if (off < 25) return 2;
  return 0;
}
function bambooClear(x, y) {
  return bambooZone(x, y) === 0 && Math.abs(x - bambooPathX(y)) > 34 && Math.hypot(x - 10, (y - 640) * 1.25) > 140 && Math.hypot(x, y - 1180) > 60;
}
function bakeBambooGround() {
  const { x0, y0, w, h } = bambooBake;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  const img = g.createImageData(w, h), d = img.data;
  const n16 = mapNoise(16, 21), n64 = mapNoise(64, 23), n5 = mapNoise(5, 29);
  for (let py = 0; py < h; py++) {
    const wy = py + y0;
    for (let px = 0; px < w; px++) {
      const wx = px + x0, zone = bambooZone(wx, wy), hv = mapHash(wx, wy, 3);
      const n = n16(px, py) * 0.55 + n64(px, py) * 0.45;
      let r, gg, b;
      if (zone === 4) {
        // 密竹林：深綠底色上排滿直立竹竿。
        const col = ((wx % 11) + 11) % 11, node = ((wy + Math.floor(mapHash(Math.floor(wx / 11), 0, 5) * 40)) % 37 + 37) % 37;
        r = 22 + 16 * n; gg = 40 + 22 * n; b = 28 + 10 * n;
        if (col < 3) { r = 66 + 30 * n; gg = 104 + 34 * n; b = 58 + 14 * n; if (col === 0) { r -= 18; gg -= 22; b -= 12; } if (node < 2) { r += 30; gg += 30; b += 14; } }
      } else if (zone === 1 || zone === 3) {
        // 踩實的泥土小徑與空地，零星小石頭。
        const m = n5(px, py);
        r = 116 + 26 * n + 10 * m; gg = 94 + 20 * n + 8 * m; b = 66 + 12 * n;
        if (zone === 3) { r -= 6; gg += 4; }
        if (hv > 0.985) { r += 40; gg += 36; b += 30; } else if (hv < 0.02) { r -= 30; gg -= 26; b -= 18; }
      } else if (zone === 2) {
        r = 74 + 20 * n; gg = 100 + 26 * n; b = 52 + 10 * n;
        if (hv > 0.6) { r += 18; gg += 26; }
      } else {
        // 林床：苔綠，夾著乾掉的竹葉（細長黃褐斑）與嫩草。
        r = 50 + 28 * n; gg = 78 + 40 * n; b = 42 + 16 * n;
        const leaf = mapHash(Math.floor(wx / 4), wy, 7);
        if (leaf > 0.955) { r = 150 + 30 * n; gg = 130 + 20 * n; b = 70; }
        else if (hv > 0.93) { r += 20; gg += 32; b += 6; }
        else if (hv < 0.06) { r -= 14; gg -= 20; b -= 10; }
      }
      const i = (py * w + px) * 4;
      d[i] = Math.max(0, Math.min(255, r)); d[i + 1] = Math.max(0, Math.min(255, gg)); d[i + 2] = Math.max(0, Math.min(255, b)); d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}
function drawBambooGround(left, top) {
  if (!bambooBake.canvas) bambooBake.canvas = bakeBambooGround();
  ctx.fillStyle = "#16281b";
  ctx.fillRect(0, 0, width, height);
  const sx = left - bambooBake.x0, sy = top - bambooBake.y0;
  const ax = Math.max(0, sx), ay = Math.max(0, sy);
  const bx = Math.min(bambooBake.w, sx + width), by = Math.min(bambooBake.h, sy + height);
  if (bx > ax && by > ay) ctx.drawImage(bambooBake.canvas, ax, ay, bx - ax, by - ay, ax - sx, ay - sy, bx - ax, by - ay);
}
// 道具：0 竹叢（可砍，4 下）、1 竹筍（1 下）、2 青苔石、3 單根高竹、4 蕨類
function bambooScenery(prop, x, y) {
  const hp = plantHealth.get(prop.id) ?? prop.maxHp;
  const sway = Math.sin(elapsed * 1.3 + prop.x * 0.05) * 1.5;
  if (prop.kind === 0 || prop.kind === 3) {
    if (prop.kind === 0 && hp === 0) {
      for (let i = 0; i < 3; i++) { rect(x - 7 + i * 5, y - 5, 4, 5, "#4f7a45"); rect(x - 7 + i * 5, y - 6, 4, 1, "#d9e7a8"); }
      return;
    }
    const stalks = prop.kind === 3 ? 1 : 3 + (prop.id.length % 2);
    for (let i = 0; i < stalks; i++) {
      const bx = x - (stalks - 1) * 3 + i * 6 + (i % 2), tall = 64 + ((i * 17 + prop.x) % 30);
      ctx.fillStyle = "#24361f";
      ctx.fillRect(Math.round(bx - 2), Math.round(y - tall), 5, tall);
      for (let s = 0; s < tall; s += 2) {
        const lean = sway * (s / tall);
        rect(bx - 1 + lean, y - s - 2, 3, 2, s % 14 < 2 ? "#a9cf7f" : i % 2 ? "#5f9a4c" : "#6fae55");
        if (s % 14 < 2) rect(bx - 2 + lean, y - s - 2, 5, 1, "#2e4a28");
      }
      const tx = bx + sway, ty = y - tall;
      for (let k = 0; k < 5; k++) {
        const a = -1.4 + k * 0.7;
        rect(tx + Math.cos(a) * 7 - 3, ty - 2 + Math.sin(a) * 3 + Math.abs(k - 2), 7, 2, k % 2 ? "#3f7a3a" : "#5c9e4a");
      }
    }
    if (prop.kind === 0 && hp < prop.maxHp) rect(x - 3, y - 6, 6, 2, "#d9e7a8");
  } else if (prop.kind === 1) {
    if (!hp) { rect(x - 3, y - 2, 6, 2, "#7a5a3a"); return; }
    rect(x - 4, y - 2, 9, 3, "#3a2a22");
    rect(x - 3, y - 9, 7, 8, "#8a6040");
    rect(x - 2, y - 13, 5, 5, "#a87a4c");
    rect(x - 1, y - 16, 3, 4, "#c99a5a");
    rect(x - 3, y - 7, 2, 4, "#c9a06a");
  } else if (prop.kind === 2) {
    rect(x - 7, y - 4, 15, 6, "#152018");
    rect(x - 6, y - 9, 13, 8, "#5d6658");
    rect(x - 5, y - 10, 9, 4, "#6e9c5a");
    rect(x - 2, y - 7, 4, 2, "#89a77a");
  } else {
    for (let k = 0; k < 4; k++) {
      const a = -2.6 + k * 0.75;
      for (let s = 0; s < 8; s++) rect(x + Math.cos(a) * s, y - 2 + Math.sin(a) * s * 0.7, 2, 1, s > 5 ? "#8cc46a" : "#4f8a40");
    }
  }
}
function drawBambooShadows(left, top) {
  ctx.save();
  ctx.fillStyle = "rgba(14,30,20,0.32)";
  ctx.beginPath();
  for (let cy = Math.floor((top - 26) / chunkSize); cy <= Math.floor((top + height + 26) / chunkSize); cy++) {
    for (let cx = Math.floor((left - 90) / chunkSize); cx <= Math.floor((left + width + 26) / chunkSize); cx++) {
      for (const prop of chunk(cx, cy)) {
        const x = prop.x - left, y = prop.y - top;
        if (x < -100 || x > width + 20 || y < -10 || y > height + 10) continue;
        const hp = plantHealth.get(prop.id) ?? prop.maxHp;
        // 日出從東方低角度照進竹林：竹子的影子往西拉得很長。
        const [dx, rx, ry] = (prop.kind === 0 && hp) || prop.kind === 3 ? [-44, 46, 3.2] : prop.kind === 2 ? [-9, 10, 3] : [-5, 6, 1.6];
        ctx.moveTo(x + dx + rx, y);
        ctx.ellipse(x + dx, y, rx, ry, -0.04, 0, Math.PI * 2);
      }
    }
  }
  ctx.fill();
  ctx.restore();
}
const bambooLight = { canvas: null, ctx: null, sun: null, fog: null, vignette: null, vw: 0, vh: 0 };
function drawBambooLight(left, top) {
  const q = 4, lw = Math.ceil(width / q) + 1, lh = Math.ceil(height / q) + 1;
  if (!bambooLight.canvas) {
    bambooLight.canvas = document.createElement("canvas");
    bambooLight.ctx = bambooLight.canvas.getContext("2d");
    bambooLight.sun = mapLightSprite(255, 214, 140, 0.5);
    bambooLight.fog = mapLightSprite(226, 240, 222, 0.6);
  }
  if (bambooLight.canvas.width !== lw || bambooLight.canvas.height !== lh) { bambooLight.canvas.width = lw; bambooLight.canvas.height = lh; }
  if (bambooLight.vw !== width || bambooLight.vh !== height) {
    const v = document.createElement("canvas");
    v.width = width; v.height = height;
    const x = v.getContext("2d");
    const gr = x.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.38, width / 2, height / 2, Math.hypot(width, height) * 0.58);
    gr.addColorStop(0, "rgba(10,24,14,0)");
    gr.addColorStop(1, "rgba(10,24,14,0.5)");
    x.fillStyle = gr; x.fillRect(0, 0, width, height);
    bambooLight.vignette = v; bambooLight.vw = width; bambooLight.vh = height;
  }
  const L = bambooLight.ctx;
  L.globalCompositeOperation = "source-over";
  L.globalAlpha = 1;
  // 環境光：竹葉濾過的晨光，西側偏綠偏暗、東側偏暖。
  const amb = wx => { const t = Math.max(0, Math.min(1, (wx + 700) / 1400)); return `rgb(${168 + 60 * t | 0},${196 + 34 * t | 0},${168 + 10 * t | 0})`; };
  const ag = L.createLinearGradient(0, 0, lw, 0);
  ag.addColorStop(0, amb(left)); ag.addColorStop(1, amb(left + width));
  L.fillStyle = ag; L.fillRect(0, 0, lw, lh);
  // 葉隙光斑：以世界座標固定的光點，隨竹葉擺動緩慢明滅。
  L.globalCompositeOperation = "lighter";
  const cell = 96;
  for (let gy = Math.floor(top / cell) - 1; gy <= Math.floor((top + height) / cell) + 1; gy++) {
    for (let gx = Math.floor(left / cell) - 1; gx <= Math.floor((left + width) / cell) + 1; gx++) {
      const hx = mapHash(gx, gy, 41), hy = mapHash(gx, gy, 43);
      if (hx < 0.35) continue;
      const wx = gx * cell + hx * cell, wy = gy * cell + hy * cell;
      const a = 0.35 + 0.3 * Math.sin(elapsed * (0.6 + hx) + hy * 9);
      const rr = (26 + hy * 30) / q, sx = (wx - left) / q, sy = (wy - top) / q;
      L.globalAlpha = Math.max(0, a);
      L.drawImage(bambooLight.sun, sx - rr, sy - rr * 0.7, rr * 2, rr * 1.4);
    }
  }
  L.globalAlpha = 1;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(bambooLight.canvas, 0, 0, lw, lh, 0, 0, lw * q, lh * q);
  // 日出的斜射光柱：從東北方竹梢間穿下來。
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 4; i++) {
    const base = ((i * 151 - left * 0.4) % (width + 200) + width + 200) % (width + 200) - 40;
    const breathe = 0.55 + 0.45 * Math.sin(elapsed * (0.27 + i * 0.06) + i * 1.7);
    const span = 14 + i * 9;
    const gr = ctx.createLinearGradient(base, 0, base - height * 0.7, height);
    gr.addColorStop(0, `rgba(255,226,150,${0.12 * breathe})`);
    gr.addColorStop(1, "rgba(255,226,150,0)");
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(base, 0); ctx.lineTo(base + span, 0);
    ctx.lineTo(base + span - height * 0.7, height); ctx.lineTo(base - height * 0.7, height);
    ctx.fill();
  }
  // 貼地晨霧，往西慢慢飄。
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 6; i++) {
    const wx = ((i * 287 - elapsed * (4 + i)) % 1400 + 1400) % 1400 - 700;
    const wy = 80 + ((i * 263) % 1240);
    const sx = wx - left, sy = wy - top;
    if (sx < -220 || sx > width + 220 || sy < -80 || sy > height + 80) continue;
    ctx.globalAlpha = 0.13 + 0.05 * Math.sin(elapsed * 0.4 + i);
    ctx.drawImage(bambooLight.fog, sx - 190, sy - 50, 380, 100);
  }
  // 飄落的竹葉。
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 0.85;
  for (let i = 0; i < 14; i++) {
    const fx = ((mapHash(i, 1, 51) * width + elapsed * (6 + i % 5) * (i % 2 ? 1 : -1)) % width + width) % width;
    const fy = ((mapHash(i, 2, 53) * height + elapsed * (12 + i % 7)) % height + height) % height;
    const flip = Math.sin(elapsed * 3 + i) > 0;
    rect(fx, fy, flip ? 3 : 2, 1, i % 3 ? "#9cc46a" : "#d8c873");
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(bambooLight.vignette, 0, 0, width, height);
  ctx.restore();
}
// ===== 第二關區塊結束 =====
