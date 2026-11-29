"use strict";

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
let { width, height } = canvas;
const chunkSize = 256;
const tileSize = 16;
const arena = { left: -576, right: 576, top: 0, bottom: 1320 };
const keys = new Set();
const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 };
const chunks = new Map();
const plantHealth = new Map();
const ui = Object.fromEntries(["pause", "hud", "hearts", "timer", "score", "overlay", "headline", "description", "talkPortrait", "action", "level", "xp", "select", "upgrades", "joystick", "inventory", "weaponList", "weaponDetail", "backToSelect", "codex", "timeStop", "objective", "bossHealth"].map(id => [id, document.getElementById(id)]));
const maxWeaponLevel = 10;
// 音效：Kenney CC0
function sfx(name, opts) { if (typeof FoglineAudio !== "undefined") FoglineAudio.play(name, opts); }
const fighters = {
  reisen: { name: "鈴仙", primary: "lunar", reward: "bolt",
    intro: [["A", "門前的動靜，我在竹林裡都聽見了。先讓我看看，是誰的波長亂了。"]] },
  sakuya: { name: "咲夜", primary: "knife", reward: "fan",
    intro: [
      ["A", "這把銀刀？是切蛋糕用的。今天是。"],
      ["A", "本該不可能入侵的殭屍全都跑來了，源頭就是門口。"],
      ["B", "我不太清楚敵人是殭屍還是不乖乖守護門口的門番。"],
      ["C", "總之先一併清理吧。"]
    ] },
  tenshi: { name: "天子", primary: "sword", reward: "longSword",
    intro: [
      ["A", "你可別小看我。我認真起來，整座山都會搖。"],
      ["A", "這次可不是我當黑幕，但尋找黑幕不失為有趣之事。"],
      ["C", "這麼有趣的殭屍大爆發可不是年年都有呢。"]
    ] },
  meiling: { name: "美鈴", primary: "rainbowKick", reward: "tetsuzan",
    intro: [
      ["D", "居然在我打瞌睡的時候鬧出殭屍危機，門番失格!!!"]
    ] }
};
const weaponLore = {
  lunar: "鈴仙伸指瞄準，指尖凝出與紅瞳同色的波動。",
  sword: "天界之寶，比那名居一族世代相傳用以控制緋紅色氣質之物。威力不在於其鋒利，而是能控制並引發氣候災害。",
  longSword: "天人心所微細，想時非有想之為是作「非想」，但仍有想之態，故為「非非想」。此天為世之頂，是此世道修者所能及的最高境界。",
  knife: "咲夜的飛刀，你以為有很多把嗎？瀟灑女僕的心細，只有她自己知道。毫不浪費地撿回每一把並同時時停重新研磨洗滌、再次使用，才能避免浪費與疾病的交互感染。",
  fan: "咲夜一手壓低刀鋒，另一手從反側切回。兩道銀光交錯之際，第三道刀光已從正面切入。",
  mirror: "女僕長的最後一刀掠過敵陣，又從視野的另一端折回。",
  pulse: "鎮壓大地的靈石",
  bolt: "紅白巫女親手抄寫作為家計生計而販售。",
  rainbowKick: "門番的看家本領。氣息隨腿勢流轉，踢出的弧光會映出七種顏色。",
  tetsuzan: "八極拳的貼山靠。以肩背撞進對手懷裡，打瞌睡時被叫醒的怒氣也一起撞進去。",
  qiOrb: "把氣凝成一顆星的形狀推出去。慢，但很難躲。"
};
const weapons = {
  lunar: { name: "赤眼波動彈", kind: "bolt", text: "鈴仙從指尖向最近的敵人射出直線波動彈。", damage: 1, gain: 1, range: 0.85, reach: 0.05, viewport: true, cooldown: 0.48 },
  knife: { name: "飛刀", kind: "bolt", text: "瞄準最近敵人。Lv.5 開始可穿過一個目標。", damage: 1, gain: 1, range: 1.5, reach: 0.06, viewport: true, cooldown: 0.42 },
  sword: { name: "緋想劍", kind: "slash", text: "朝角色面向揮擊，命中正前方扇形內所有敵人。", damage: 2, gain: 1, range: 54, reach: 4, halfArc: Math.PI / 3, motion: 0.36, cooldown: 0.68 },
  fan: { name: "銀刃連舞", kind: "combo", text: "咲夜專屬。朝移動面向以三道銀光交錯連斬，收尾斬伸得更遠。取得後可在春度升級時進化。每段可命中範圍內的所有敵人。", damage: 2, gain: 1, range: 76, reach: 5, halfArc: Math.PI * 0.39, cooldown: 1.7 },
  mirror: { name: "銀刃迴廊", kind: "combo", text: "銀刃連舞的進化。收尾斬放出一把穿透飛刀，碰觸目前畫面邊緣時折返。每級增加一次反彈。", damage: 3, gain: 1, range: 80, reach: 5, halfArc: Math.PI * 0.39, cooldown: 1.7 },
  longSword: { name: "非想非非想天", kind: "slash", text: "緋想劍的進化型態。繼承等級，以更高傷害和更大半徑環斬周身敵人。", damage: 4, gain: 1, range: 96, reach: 7, halfArc: Math.PI, motion: 0.46, cooldown: 0.68 },
  pulse: { name: "要石", kind: "pulse", text: "天子專屬。近身有敵時召喚要石砸落，落地震波命中落點周圍的敵人。", damage: 1, gain: 1, range: 65, reach: 4, cooldown: 3.4 },
  bolt: { name: "靈符", kind: "talisman", text: "通用武器。自動追蹤半個畫面長邊內的最近敵人。", damage: 1, gain: 1, range: 0.5, reach: 0.045, viewport: true, cooldown: 1.9 },
  rainbowKick: { name: "虹色旋腿", kind: "slash", style: "rainbow", text: "美鈴的主武器。朝面向踢出七色月牙，命中正前方扇形內所有敵人。", damage: 2, gain: 1, range: 50, reach: 4, halfArc: Math.PI * 0.42, motion: 0.34, cooldown: 0.62 },
  tetsuzan: { name: "鉄山靠", kind: "dash", text: "美鈴專屬。以八極拳的貼山靠衝向最近的敵人，沿途撞開敵人，終點炸出一圈衝擊。衝刺中不會受傷。", damage: 3, gain: 1, range: 70, reach: 4, motion: 0.42, cooldown: 2.2 },
  qiOrb: { name: "星脈弾", kind: "orb", text: "美鈴專屬隨機武器。朝最近敵人推出一顆緩慢的氣彈，穿透沿途敵人，在射程盡頭炸開。", damage: 2, gain: 1, range: 0.45, reach: 0.03, viewport: true, cooldown: 2.6 }
};
const randomWeapons = ["pulse", "bolt", "qiOrb"];
const discovered = new Set();
try {
  const saved = JSON.parse(localStorage.getItem("fogline-discovered-weapons") ?? "[]");
  if (Array.isArray(saved)) for (const id of saved) if (Object.hasOwn(weapons, id)) discovered.add(id);
} catch { /* Saving is optional in private browsing. */ }

function rememberWeapon(weapon) {
  if (discovered.has(weapon.id)) return;
  discovered.add(weapon.id);
  try { localStorage.setItem("fogline-discovered-weapons", JSON.stringify([...discovered])); }
  catch { /* Keep this session's discoveries when storage is unavailable. */ }
}

function grantWeapon(id) {
  if (hero.weapons.some(weapon => weapon.id === id)) return;
  if (id === "longSword" || id === "mirror") {
    const sword = hero.weapons.find(w => w.id === (id === "mirror" ? "fan" : "sword"));
    if (!sword) return;
    sword.id = id;
    selectedWeapon = id;
    rememberWeapon(sword);
    return;
  }
  const weapon = { id, level: 1, timer: 0 };
  hero.weapons.push(weapon);
  rememberWeapon(weapon);
}
const weaponIcons = {};
for (const id of Object.keys(weapons)) {
  const image = new Image();
  image.src = `assets/weapon-${id}.png`;
  weaponIcons[id] = image;
}

function drawWeaponIcon(id, x, y, size) {
  const image = weaponIcons[id];
  if (image.complete && image.naturalWidth) ctx.drawImage(image, Math.round(x), Math.round(y), size, size);
}

function weaponStats(id, level) {
  const spec = weapons[id];
  const growth = level - 1;
  return {
    damage: spec.damage + growth * spec.gain,
    range: spec.range + growth * spec.reach,
    pierce: id === "knife" && level >= 5 ? 1 : 0
  };
}

function worldRange(id, stats) {
  return stats.range * (weapons[id].viewport ? Math.max(width, height) : 1);
}

function weaponSummary(id, level) {
  const stats = weaponStats(id, level);
  const spec = weapons[id];
  const range = spec.viewport ? `${stats.range.toFixed(2)} × 畫面長邊` : `${stats.range} px`;
  if (spec.kind === "combo") return `每段傷害 ${stats.damage} · 劈砍半徑 ${range} · 收尾斬 ${finisherRange(stats.range)} px · 共三段${id === "mirror" ? ` · 穿透飛刀反彈 ${level} 次` : ""}`;
  const extra = stats.pierce ? " · 穿透 1 個敵人" : "";
  if (spec.kind === "dash") return `傷害 ${stats.damage} · 衝刺 ${range} · 終點衝擊 ${stats.damage + 1}`;
  return `傷害 ${stats.damage} · ${spec.kind === "slash" || spec.kind === "pulse" ? "半徑" : "射程"} ${range}${extra}`;
}
// 第三階段：天子月牙依攻擊半徑畫出：圖集用拿掉固定月牙的版本，缺檔時退回原圖集。
function attackSheet(id, upper = false) {
  const file = `assets/${id}-attack${upper ? "-upper" : ""}`;
  return id === "tenshi" ? `${file}-noarc.png` : `${file}.png`;
}
function useSheet(image, id, upper = false) {
  image.onerror = () => { image.onerror = null; image.src = `assets/${id}-attack${upper ? "-upper" : ""}.png`; };
  image.src = attackSheet(id, upper);
}
for (const [id, fighter] of Object.entries(fighters)) {
  fighter.movement = new Image();
  fighter.upper = new Image();
  fighter.blink = new Image();
  fighter.eyeDrop = new Image();
  fighter.atlas = new Image();
  useSheet(fighter.atlas, id);
}
let mode = "ready";
// 試玩網址：index.html?route=<sakuya|tenshi|meiling>&boss=<1|2> 直接開局，約四秒後該路線第 1／2 位 BOSS 登場。
// 加 &ult 大招充能常滿，加 &notalk 略過對戰前對話。舊的 ?boss（不帶 route）照舊：選角後 02:56 開局。
const query = typeof location !== "undefined" ? new URLSearchParams(location.search) : null;
const quickRoute = query && Object.hasOwn(fighters, query.get("route") ?? "") ? query.get("route") : null;
const quickBossTest = Boolean(query?.has("boss")) && !quickRoute;
const quickStage = Number(query?.get("boss")) === 2 ? 2 : 1;
const quickUlt = Boolean(query?.has("ult"));
const quickNoTalk = Boolean(query?.has("notalk"));
// &hitbox：疊上真正的攻擊判定（[ ] 鍵可即時降／升武器等級）。&lv=1–10 設定武器等級，&evolve 直接進化主武器。
const showHitbox = Boolean(query?.has("hitbox"));
let seed, hero, enemies, knives, sparks, drops, sweeps, fallingStones, hostileShots, gateBoss, elapsed, defeats, spawnIn, selectedWeapon;
let smallDefeats, nextMiniAt, endless, nextMeilingAt;
let routeStage, bossesCleared, nextBossAt, endlessTurn;

function reset(character = "sakuya") {
  const fighter = fighters[character];
  if (!fighter.movement.src) {
    fighter.movement.src = `assets/${character}-movement.png`;
    fighter.blink.src = `assets/${character}-idle-blink.png`;
    fighter.eyeDrop.src = `assets/${character}-eye-drop.png`;
    useSheet(fighter.upper, character, true);
  }
  seed = Math.floor(Math.random() * 2147483647);
  chunks.clear();
  plantHealth.clear();
  hero = { x: 0, y: 126, hp: 5, angle: Math.PI / 2, attackAngle: Math.PI / 2,
    attack: 0, attackDuration: 0.29, activeWeapon: null, pending: false, invulnerable: 0, walking: false, poseClock: 0, blinkTime: -2.3, eyeDrop: null, gait: "walk", stridePhase: 0, moveHold: 0,
    character, xp: 0, level: 1, facing: Math.PI / 2, timeCharge: 0, frozen: 0, dustTimer: 0, guard: 0, hurtFace: 0, ultimate: null, dash: null,
    weapons: [{ id: fighters[character].primary, level: 1, timer: 0 }] };
  enemies = [];
  knives = [];
  sparks = [];
  drops = [];
  sweeps = [];
  fallingStones = [];
  rogueFx = [];
  hostileShots = [];
  gateBoss = null;
  meilingFx = [];
  spellCaption = null;
  meilingCam.x = meilingCam.y = 0;
  screenShake = bossStop = 0;
  dialogue = null;
  routeStage = bossesCleared = endlessTurn = 0;
  nextBossAt = Infinity;
  stageIndex = stageStart = 0; stageBanner = null; cine = null; stage2Fx = [];
  elapsed = defeats = smallDefeats = 0;
  // 試玩捷徑：網址加上 ?boss 會從 02:56 開局，四秒後該路線第一位 BOSS 登場。
  if (quickBossTest) elapsed = 176;
  spawnIn = 0.8;
  nextMiniAt = 50;
  endless = false;
  nextMeilingAt = Infinity;
  selectedWeapon = fighters[character].primary;
  document.getElementById("faceIcon").src = `assets/${character}-portrait.png`;
  ui.bossHealth.hidden = true;
  ui.objective.textContent = `守到 03:00 · 北門迎戰${bossNames[bossRoutes[character][0]]}`;
}

function clampPosition(actor, padding = 8) {
  actor.x = Math.max(arena.left + padding, Math.min(arena.right - padding, actor.x));
  actor.y = Math.max(arena.top + padding, Math.min(arena.bottom - padding, actor.y));
}

function resize() {
  const box = canvas.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const scale = Math.max(1, Math.round(Math.min(box.width, box.height) / 310));
  width = Math.max(1, Math.round(box.width / scale));
  height = Math.max(1, Math.round(box.height / scale));
  const density = Math.min(2, Math.ceil(scale * (window.devicePixelRatio || 1)));
  canvas.width = width * density;
  canvas.height = height * density;
  ctx.setTransform(density, 0, 0, density, 0, 0);
  ctx.imageSmoothingEnabled = false;
}

function hash(x, y, salt = 0) {
  let value = Math.imul(x ^ seed, 374761393) + Math.imul(y ^ salt, 668265263);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

function chunk(x, y) {
  const key = x + "," + y;
  if (!chunks.has(key)) {
    const props = [];
    for (let i = 0; i < 13; i++) {
      const px = x * chunkSize + 12 + Math.floor(hash(x, y, i * 3 + 1) * (chunkSize - 24));
      const py = y * chunkSize + 12 + Math.floor(hash(x, y, i * 3 + 2) * (chunkSize - 24));
      if (py < 63 || py >= arena.bottom || px < arena.left || px >= arena.right) continue;
      if (stageMap() === "sky" ? !skyClear(px, py) : stageMap() === "bamboo" ? !bambooClear(px, py) : !classicMap && !mapClear(px, py)) continue;
      const kind = Math.floor(hash(x, y, i * 3 + 3) * 5);
      props.push({ x: px, y: py, kind, id: key + ":" + i, maxHp: [4, 1][kind] ?? 0 });
    }
    if (chunks.size >= 100) chunks.delete(chunks.keys().next().value);
    chunks.set(key, props);
  }
  return chunks.get(key);
}

function rect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function* nearbyPlants(x, y, radius) {
  const minX = Math.max(x-radius, arena.left), maxX = Math.min(x+radius, arena.right);
  const minY = Math.max(y-radius, 63), maxY = Math.min(y+radius, arena.bottom);
  for (let cy = Math.floor(minY/chunkSize); cy <= Math.floor(maxY/chunkSize); cy++) {
    for (let cx = Math.floor(minX/chunkSize); cx <= Math.floor(maxX/chunkSize); cx++) {
      for (const prop of chunk(cx, cy)) {
        if (prop.maxHp && plantHealth.get(prop.id) !== 0 && Math.hypot(prop.x-x, prop.y-y) <= radius) yield prop;
      }
    }
  }
}

function hitPlant(prop, damage) {
  const hp = Math.max(0, (plantHealth.get(prop.id) ?? prop.maxHp) - damage);
  plantHealth.set(prop.id, hp);
  burst(prop.x, prop.y, prop.kind === 0 ? "#c6a272" : "#80ac77");
}

function scenery(prop, x, y) {
  if (stageMap() === "bamboo") { bambooScenery(prop, x, y); return; }
  if (stageMap() === "sky") { skyScenery(prop, x, y); return; }
  const hp = plantHealth.get(prop.id) ?? prop.maxHp;
  if (prop.kind === 0 && hp === 0) {
    rect(x-5,y-2,10,4,"#483c41");
    rect(x-3,y-4,7,4,"#805c53");
    rect(x-3,y-5,7,2,"#bc9977");
  } else if (prop.kind === 0) {
    rect(x - 10, y - 3, 23, 6, "#191923");
    rect(x - 2, y - 13, 5, 15, "#614a48");
    const leaf = classicMap ? ["#272638", "#46384c", "#634453", "#85555a"] : ["#1d3a2a", "#2f5c37", "#417a43", "#6aa25a"];
    rect(x - 9, y - 20, 18, 12, leaf[0]);
    rect(x - 6, y - 23, 13, 14, leaf[1]);
    rect(x - 9, y - 16, 15, 7, leaf[2]);
    rect(x - 5, y - 19, 5, 3, leaf[3]);
    if (hp < prop.maxHp) rect(x-2,y-5,3,2,"#ca9b76");
  } else if (prop.kind === 1) {
    rect(x-9,y-1,19,3,"#252c32");
    for (let i = 0; i < 5; i++) {
      const bx = x-8+i*4;
      const h = hp ? [5,9,7,10,4][i] : 2;
      rect(bx,y-h,3,h,"#41594e");
      rect(bx+(i%2?1:-1),y-h-1,2,hp?4:1,hp?"#739276":"#9ea17a");
    }
  } else if (prop.kind === 2) {
    rect(x - 6, y - 4, 15, 6, "#151621");
    rect(x - 6, y - 10, 13, 9, "#454453");
    rect(x - 4, y - 11, 8, 5, "#6e6470");
  } else if (prop.kind === 3) {
    rect(x - 1, y - 13, 3, 14, "#564653");
    rect(x - 4, y - 16, 9, 7, "#835963");
    rect(x - 2, y - 15, 5, 5, "#fdad80");
  } else {
    rect(x - 6, y - 6, 12, 5, "#332733");
    rect(x - 4, y - 8, 2, 5, "#a86776");
    rect(x + 3, y - 9, 2, 6, "#71627e");
  }
}

function runner(x, y) {
  if (hero.invulnerable > 0 && Math.floor(hero.invulnerable * 22) % 2 === 0) return;
  const { atlas } = fighters[hero.character];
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
    const clip = clips?.[hero.activeWeapon.id === "mirror" ? "fan" : hero.activeWeapon.id];
    if (clip && Math.max(...clip) < atlas.naturalWidth / cell) {
      const next = spritePoses.attackProgress.findIndex(start => start > progress);
      column = clip[next < 0 ? clip.length - 1 : Math.max(0, next - 1)];
    } else {
      column = progress < 0.26 ? 0 : progress < 0.48 ? 1 : progress < 0.67 ? 2 : 3;
    }
  } else if (atlas.naturalWidth >= 7 * cell) {
    if (hero.walking) column = 4 + Math.floor(hero.poseClock * 8) % 2;

  }
  const size = cell === 96 ? 60 : 48;
  const feet = cell === 96 ? 53 : 35;
  const left = Math.round(x) - size / 2;
  const top = Math.round(y) - feet;
  const { blink } = fighters[hero.character];
  if (!hero.walking && !hero.attack && hero.blinkTime >= 0 && hero.blinkTime < 0.315 && blink.naturalWidth) {
    const phase = hero.blinkTime;
    const eyelid = phase < 0.055 ? 0 : phase < 0.1 ? 1 : phase < 0.185 ? 2 : phase < 0.250 ? 1 : 0;
    ctx.drawImage(blink, eyelid*96, row*96, 96, 96, left, top, size, size);
    return;
  }
  const { movement, upper } = fighters[hero.character];
  if (hero.walking && cell === 96 && movement.naturalWidth && (!hero.attack || upper.naturalWidth)) {
    const mode = hero.gait === "ride" ? 2 : Number(hero.gait === "run");
    const step = Math.floor(hero.stridePhase * 8) % 8;
    const direction = (Math.round(hero.facing / (Math.PI / 4)) + 8) % 8;
    const sx = (mode * 8 + step) * cell;
    // Each row packs a whole gait frame and the lower 60 source pixels of its legs.
    const sy = direction * 156;
    if (hero.attack > 0) {
      ctx.drawImage(movement, sx, sy + cell + 4, cell, 56, left, top + 25, size, 35);
      const bob = mode === 2 ? 5 - Math.round(Math.sin(step * Math.PI / 4)) : Number(step % 4 < 2);
      ctx.drawImage(upper, column * cell, row * cell, cell, cell, left, top + bob, size, size);
    } else {
      ctx.drawImage(movement, sx, sy, cell, cell, left, top, size, size);
    }
    return;
  }
  ctx.drawImage(atlas, column * cell, row * cell, cell, cell, left, top, size, size);
}

function zombie(e, x, y) {
  if (e.obstacle) { drawRogueObstacle(e, x, y); return; }
  if (e.gateBoss) {
    if (e.lift > 0) { ctx.fillStyle = "#15201a66"; ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y), 26, 7, 0, 0, Math.PI * 2); ctx.fill(); }
    drawGateBoss(e, x, y - (e.lift || 0));
    return;
  }
  if (e.boss) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(1.55, 1.55);
    zombie({ ...e, boss: false }, 0, 0);
    ctx.restore();
    rect(x - 15, y - 39, 30, 4, "#23182b");
    rect(x - 14, y - 38, Math.round(28 * e.hp / e.maxHp), 2, "#ff925d");
    rect(x - 3, y - 34, 7, 2, "#f3bd69");
    return;
  }
  if (e.rabbit) { drawRabbit(e, x, y); return; }
  if (e.fairy) { drawGardenFairy(e, x, y); return; }
  const stride = Math.floor(elapsed * 7 + e.phase) % 2;
  const bite = e.windup > 0 || e.snap > 0;
  const face = Math.cos(e.angle) < 0 ? -1 : 1;
  rect(x - 7, y - 2, 14, 4, "#151420");
  rect(x - 6, y - 12, 12, 10, "#252231");
  rect(x - 5, y - 11, 10, 8, "#6d5063");
  rect(x - 4, y - 4, 3, 4 + stride, "#373143");
  rect(x + 2, y - 4, 3, 5 - stride, "#373143");
  rect(x + face * (bite ? 6 : 4) - 2, y - 11, 5, 4, "#9baf85");
  rect(x - 5, y - 20 + (e.snap > 0 ? 2 : 0), 11, 9, e.windup > 0 ? "#c8b18c" : "#78866f");
  rect(x + face * 2, y - 17, 2, 2, "#ffd49a");
  if (bite) rect(x + face * 2 - 1, y - 14, 4, 2, "#3c233d");
  if (e.snap > 0) rect(x + face * 9, y - 11, 3, 2, "#ffc58a");
}

function drawGardenFairy(enemy, x, y) {
  const beat = Math.sin(elapsed * 16 + enemy.phase);
  const bob = Math.round(2 * Math.sin(elapsed * 6 + enemy.phase));
  rect(x - 6, y, 12, 2, "#211c31");
  y += bob - 6;
  const wing = beat > 0 ? 7 : 4;
  for (const side of [-1, 1]) {
    const edge = side < 0 ? x - 4 - wing : x + 4;
    rect(edge, y - 12, wing, 5, "#344e69");
    rect(edge + 1, y - 13, wing - 1, 4, "#9cdddf");
    rect(edge + 1, y - 13, 2, 2, "#ecf8ee");
  }
  rect(x - 4, y - 16, 8, 8, "#45334d");
  rect(x - 3, y - 15, 6, 3, "#ce956a");
  rect(x - 2, y - 12, 5, 4, "#f6c6ab");
  rect(x + (Math.cos(enemy.angle) < 0 ? -2 : 1), y - 11, 1, 1, "#432a49");
  rect(x - 3, y - 8, 6, 4, "#b5a3d8");
  rect(x - 4, y - 4, 8, 3, enemy.windup > 0 ? "#ffe0a4" : "#8778ad");
}

function drawGate(left, top) {
  const y = -top;
  if (y < -2 || y > height + 65) return;
  const first = Math.max(arena.left, Math.floor(left / 24) * 24);
  const last = Math.min(arena.right, left + width + 24);
  for (let x = first; x < last; x += 24) {
    if (Math.abs(x) < 66) continue;
    rect(x - left, y - 27, 23, 28, "#492a3b");
    rect(x - left, y - 29, 24, 5, "#7a4351");
    rect(x - left + 3, y - 19, 18, 2, "#684251");
    rect(x - left + 6, y - 9, 16, 1, "#322435");
    for (let course = 0; course < 3; course++) {
      const joint = x - left + (course % 2 ? 15 : 7);
      rect(joint, y - 23 + course * 8, 1, 6, "#382536");
      rect(x - left + 1, y - 22 + course * 8, 5, 1, "#895569");
    }
  }
  for (const x of [-72, 59]) {
    rect(x - left, y - 39, 13, 40, "#693b4d");
    rect(x - left - 3, y - 40, 19, 6, "#b56c64");
    rect(x - left + 4, y - 28, 5, 6, "#ffd18b");
    rect(x - left + 2, y - 31, 9, 2, "#312838");
    rect(x - left + 2, y - 21, 9, 2, "#312838");
    rect(x - left + 6, y - 28, 1, 6, "#a66a59");
  }
  rect(-59 - left, y - 39, 118, 7, "#8d4d57");
  rect(-59 - left, y - 32, 118, 32, "#302438");
  for (let x = -55; x <= 55; x += 10) {
    rect(x - left, y - 30, 3, 30, "#674c58");
    rect(x - left, y - 30, 1, 29, "#b98c7a");
    rect(x - left - 1, y - 27, 5, 2, "#c39781");
  }
  rect(-59 - left, y - 15, 118, 3, "#76545b");
  rect(-4 - left, y - 16, 8, 8, "#dd9e62");
  if (y > -42 && y < height + 42) {
    ctx.fillStyle = "#ffe1bf";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("紅魔館", -left, y - 45);
  }
}

// ===== 三位 BOSS（紅美鈴・十六夜咲夜・比那名居天子）與三人的大招 =====
// 圖集格式同主角：96 × 96 一格、腳底 (48, 84)、八方向。BOSS 以主角顯示尺寸（60 px）的三倍繪製。
const meilingSpec = typeof meilingPoses === "undefined" ? null : meilingPoses;
const meilingScale = 3;
const meilingSize = 60 * meilingScale;
const meilingFeet = Math.round(84 * meilingSize / 96);
const meilingRainbow = ["#ff4d6d", "#ff9f43", "#ffe066", "#5ce08a", "#4fc3ff", "#6f7bff", "#c77dff"];
const scarletPalette = ["#b02a4a", "#e0455e", "#ff3b2f", "#ff7a3d", "#ffb347", "#ffd27a", "#fff3c4"];
const silverPalette = ["#5f8fff", "#7ad0ff", "#8fc4ff", "#cfe8ff", "#e8f3ff", "#ffffff", "#9fb6ff"];
// 符卡宣言。名稱取自緋想天、紅魔鄉等原作符卡。
const spellCards = {
  rainbow: { kind: "彩符", name: "彩光乱舞", reading: "さいふ「さいこうらんぶ」", who: "meiling", palette: meilingRainbow },
  flower: { kind: "華符", name: "芳華絢爛", reading: "かふ「ほうかけんらん」", who: "meiling", palette: meilingRainbow },
  orb: { kind: "気符", name: "星脈弾", reading: "きふ「せいみゃくだん」", who: "meiling", palette: meilingRainbow },
  world: { kind: "幻世", name: "ザ・ワールド", reading: "げんせ「ザ・ワールド」", who: "sakuya", palette: silverPalette },
  square: { kind: "時符", name: "プライベートスクウェア", reading: "ときふ「プライベートスクウェア」", who: "sakuya", palette: silverPalette },
  doll: { kind: "メイド秘技", name: "殺人ドール", reading: "メイドひぎ「さつじんドール」", who: "sakuya", palette: silverPalette },
  scarlet: { kind: "", big: "緋想天", name: "全人類の緋想天", reading: "ぜんじんるいのひそうてん", who: "tenshi", palette: scarletPalette },
  press: { kind: "要石", name: "天地開闢プレス", reading: "かなめいし「てんちかいびゃくプレス」", who: "tenshi", palette: scarletPalette }
};
const bossArt = {};
let meilingFx = [], spellCaption = null, screenShake = 0, bossStop = 0;
// 三倍大的 BOSS 放不進以主角為中心的畫面，交戰時鏡頭往她的胸口偏移。
const meilingCam = { x: 0, y: 0 };

function loadBossArt(id) {
  if (bossArt[id]) return bossArt[id];
  const art = { atlas: new Image(), movement: new Image(), blink: new Image(), cutIn: new Image() };
  useSheet(art.atlas, id);
  art.movement.src = `assets/${id}-movement.png`;
  art.blink.src = `assets/${id}-idle-blink.png`;
  art.cutIn.src = `assets/${id}-talk-B.png`;
  bossArt[id] = art;
  return art;
}

function loadMeilingArt() { return loadBossArt("meiling"); }

function meilingClip(name, key) {
  const clip = meilingSpec?.clips[name];
  return clip ? clip[Math.min(key, clip.length - 1)] : 0;
}

function heroClip(id, weapon, key) {
  const clip = spritePoses.characters[id]?.[weapon];
  return clip ? clip[Math.min(key, clip.length - 1)] : 0;
}

function announce(card, life = 2.5) {
  const spec = spellCards[card];
  spellCaption = { ...spec, age: 0, life, portrait: loadBossArt(spec.who).cutIn };
}

// 每個動作六個關鍵姿勢的停留秒數：預備長、出手短、收勢再放慢。hold 為第 holdKey 格額外停留。
const bossKits = {
  meiling: {
    title: "門番・紅美鈴", hp: 150, opener: "rainbow",
    moves: {
      kick: [0.13, 0.24, 0.11, 0.09, 0.15, 0.32],
      dash: [0.10, 0.46, 0.20, 0.10, 0.17, 0.36],
      rainbow: [0.16, 0.50, 0.56, 0.20, 0.20, 0.42],
      orb: [0.14, 0.34, 0.30, 0.12, 0.26, 0.36],
      hurt: [0.16, 0.24, 0.40, 0.20, 0.18, 0.26]
    },
    column(move, key) { return meilingClip(move, key); },
    idle(key) { return meilingClip("idle", key); },
    pick(enemy, distance) {
      return distance < 85 ? { kick: 5, dash: 1.5, orb: 1.5, rainbow: 2 } :
        distance < 200 ? { kick: 0.5, dash: 4.5, orb: 3, rainbow: 2.5 } : { dash: 5, orb: 3, rainbow: 2 };
    },
    spells: ["rainbow"]
  },
  tenshi: {
    title: "緋想の天人・比那名居天子", hp: 170, opener: "press",
    moves: {
      sword: [0.14, 0.26, 0.10, 0.08, 0.16, 0.30],
      longSword: [0.12, 0.42, 0.22, 0.08, 0.22, 0.36],
      press: [0.14, 0.40, 0.30, 0.14, 0.60, 0.40],
      scarlet: [0.14, 0.70, 0.50, 0.15, 0.30, 0.45],
      hurt: [0.16, 0.24, 0.40, 0.20, 0.18, 0.26]
    },
    column(move, key) {
      if (move === "press") return heroClip("tenshi", "pulse", key);
      if (move === "scarlet") return heroClip("tenshi", "longSword", [0, 1, 2, 3, 3, 5][key]);
      if (move === "hurt") return heroClip("tenshi", "sword", [1, 5, 1, 0, 0, 0][key]);
      return heroClip("tenshi", move, key);
    },
    idle() { return 0; },
    pick(enemy, distance) {
      return distance < 100 ? { sword: 4, longSword: 2.5, press: 1 } :
        distance < 210 ? { sword: 1.5, longSword: 1, press: 2.5, scarlet: 1.6 } : { press: 3, scarlet: 2.5, sword: 1 };
    },
    spells: ["press", "scarlet"]
  },
  sakuya: {
    title: "完全瀟灑的從者・十六夜咲夜", hp: 160, opener: "square",
    moves: {
      knife: [0.10, 0.20, 0.08, 0.10, 0.14, 0.26],
      fan: [0.10, 0.26, 0.12, 0.12, 0.12, 0.30],
      square: [0.12, 0.50, 0.40, 0.20, 0.30, 0.40],
      doll: [0.12, 0.50, 0.30, 0.20, 0.30, 0.40],
      hurt: [0.16, 0.24, 0.40, 0.20, 0.18, 0.26]
    },
    column(move, key) {
      if (move === "square") return heroClip("sakuya", "knife", [0, 1, 1, 2, 4, 5][key]);
      if (move === "doll") return heroClip("sakuya", "fan", [0, 1, 2, 4, 4, 5][key]);
      if (move === "hurt") return heroClip("sakuya", "knife", [1, 5, 1, 0, 0, 0][key]);
      return heroClip("sakuya", move, key);
    },
    idle() { return 0; },
    pick(enemy, distance) {
      return distance < 95 ? { fan: 4, knife: 2, doll: 1 } :
        distance < 200 ? { knife: 3, fan: 2, doll: 1.5, square: 1.2 } : { knife: 3, doll: 2, square: 2 };
    },
    spells: ["square", "doll"]
  }
};

function updateMeilingCamera(dt) {
  let tx = 0, ty = 0;
  if (gateBoss && hero) {
    tx = Math.max(-width * 0.3, Math.min(width * 0.3, (gateBoss.x - hero.x) * 0.42));
    // 先取兩人之間偏向她胸口的位置，再確保她的頭頂與主角全身都在畫面內。
    ty = (gateBoss.y - meilingFeet * 0.45 - hero.y) * 0.45;
    ty = Math.min(ty, gateBoss.y - meilingFeet + 6 - hero.y + height / 2, height / 2 - 58);
    ty = Math.max(ty, -height / 2 + 10);
  }
  const k = Math.min(1, dt * 3.5);
  meilingCam.x += (tx - meilingCam.x) * k;
  meilingCam.y += (ty - meilingCam.y) * k;
}

function startMeilingMove(enemy, name) {
  const kit = bossKits[enemy.kit];
  enemy.move = { name, t: 0, key: 0, fired: new Set(), hold: 0, holdKey: 3 };
  enemy.lastMoves = [...(enemy.lastMoves || []).slice(-2), name];
  const dx = hero.x - enemy.x, dy = hero.y - enemy.y;
  enemy.angle = Math.atan2(dy, dx);
  if (!kit.spells.includes(name) && name !== "orb") spellCaption = null;
  if (kit.spells.includes(name)) enemy.spellCooldown = 7 + Math.random() * 3;
  if (enemy.kit === "meiling" && name === "rainbow") {
    const flower = enemy.hp <= enemy.maxHp / 2;
    enemy.card = flower ? "flower" : "rainbow";
    announce(enemy.card, 2.6);
    enemy.move.hold = 2.3 + Math.random() * 0.6;
    enemy.spin = enemy.angle;
    enemy.emit = 0;
    enemy.wave = 0;
  }
  if (enemy.kit === "meiling" && name === "orb") announce("orb", 2.1);
  if (name === "dash" || (enemy.kit === "sakuya" && name === "fan")) {
    const distance = name === "dash" ? 150 : 96;
    enemy.dash = { angle: enemy.angle, distance, hit: false };
    meilingFx.push({ kind: "lane", x: enemy.x, y: enemy.y, angle: enemy.angle, length: distance + 24, age: 0, life: name === "dash" ? 0.62 : 0.4,
      color: name === "dash" ? "#ff3d5a" : "#5f8fff" });
  }
  if (name === "press") announce("press", 2.4);
  if (name === "scarlet") {
    announce("scarlet", 2.6);
    enemy.move.hold = 0.95;
    enemy.beam = { angle: enemy.angle, hit: false };
  }
  if (name === "longSword") meilingFx.push({ kind: "warn", x: enemy.x, y: enemy.y, radius: 124, age: 0, life: 0.62, color: "#ff5a3d" });
  if (name === "square") { announce("square", 2.4); enemy.move.hold = 1.35; }
  if (name === "doll") { announce("doll", 2.4); enemy.move.hold = 0.9; enemy.wave = 0; enemy.emit = 0; }
  if (enemy.kit === "tewi" || enemy.kit === "reisen") stage2Start(enemy, name);
  if (enemy.kit === "rogue") rogueStart(enemy, name);
  if (name === "hurt") {
    enemy.armor = 3.2;
    enemy.poise = 0;
    enemy.dash = null;
    enemy.beam = null;
  }
}

function meilingMoveFrame(move, enemy = gateBoss) {
  const keys = bossKits[enemy?.kit ?? "meiling"].moves[move.name];
  let t = move.t;
  for (let i = 0; i < keys.length; i++) {
    let span = keys[i];
    if (i === move.holdKey) span += move.hold;
    if (t < span) return { key: i, local: t, span };
    t -= span;
  }
  return null;
}

function meilingHit(enemy, damage) {
  // 累積受擊值，超過門檻且不在護甲時間就進入受身。
  if (enemy.downed > 0 || enemy.hp <= 0) return;
  enemy.poise = (enemy.poise || 0) + damage;
  const dashing = (enemy.move?.name === "dash" || enemy.move?.name === "fan") && enemy.move.key >= 2 && enemy.move.key <= 3;
  if (enemy.poise >= 16 && enemy.armor <= 0 && enemy.move?.name !== "hurt" && !dashing) {
    if (bossKits[enemy.kit].spells.includes(enemy.move?.name) || enemy.move?.name === "orb") spellCaption = null;
    if (enemy.move?.name === "square") bossStop = 0;
    startMeilingMove(enemy, "hurt");
  }
}

function meilingShot(enemy, angle, speed, color, extra = {}) {
  hostileShots.push({ x: enemy.x + Math.cos(angle) * 14, y: enemy.y - 4 + Math.sin(angle) * 10,
    dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, color, life: 5.5, kind: "petal", ...extra });
  sfx("shoot");
}

function knifeShot(x, y, angle, speed, extra = {}) {
  hostileShots.push({ x, y, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, color: "#cfe8ff",
    life: 4, kind: "knife", ...extra });
  sfx("knife");
}

function pickMeilingMove(enemy, distance) {
  const kit = bossKits[enemy.kit];
  const table = kit.pick(enemy, distance);
  if (enemy.spellCooldown > 0) for (const name of kit.spells) delete table[name];
  const recent = enemy.lastMoves || [];
  for (const name of Object.keys(table)) {
    if (recent.length >= 2 && recent.at(-1) === name && recent.at(-2) === name) delete table[name];
    else if (recent.at(-1) === name) table[name] *= 0.45;
  }
  const entries = Object.entries(table);
  if (!entries.length) return Object.keys(kit.pick(enemy, distance))[0];
  let roll = Math.random() * entries.reduce((a, [, w]) => a + w, 0);
  for (const [name, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return name;
  }
  return entries[0][0];
}

function hostileSweep(enemy, range, halfArc, style, damage = true) {
  const dx = hero.x - enemy.x, dy = hero.y - enemy.y;
  const gap = Math.hypot(dx, dy);
  meilingFx.push({ kind: "sweep", x: enemy.x, y: enemy.y, angle: enemy.angle, range, halfArc, style, age: 0, life: style === "flame" ? 0.42 : 0.28 });
  sfx(style === "rainbow" ? "kick" : "slash");
  if (damage && gap <= range && (halfArc >= Math.PI || Math.cos(Math.atan2(dy, dx) - enemy.angle) >= Math.cos(halfArc))) damageHero();
}

function updateGateBoss(enemy, dt) {
  enemy.flash = Math.max(0, enemy.flash - dt);
  enemy.armor = Math.max(0, (enemy.armor ?? 0) - dt);
  enemy.spellCooldown = Math.max(0, (enemy.spellCooldown ?? 0) - dt);
  enemy.poise = Math.max(0, (enemy.poise || 0) - dt * 1.2);
  enemy.blink = (enemy.blink ?? 2) - dt;
  if (enemy.blink < -0.33) enemy.blink = Math.random() < 0.16 ? 0.12 : 1.8 + Math.random() * 3.2;
  const dx = hero.x - enemy.x;
  const dy = hero.y - enemy.y;
  const distance = Math.hypot(dx, dy) || 1;
  const toHero = Math.atan2(dy, dx);
  const move = enemy.move;
  if (!move) {
    // 走位：保持約 100 px，偶爾換方向側移；停步時播放呼吸待機。
    enemy.idleClock = (enemy.idleClock || 0) + dt;
    enemy.strafeIn = (enemy.strafeIn ?? 0) - dt;
    if (enemy.strafeIn <= 0) {
      enemy.strafe = Math.random() < 0.35 ? 0 : (Math.random() < 0.5 ? -1 : 1);
      enemy.strafeIn = 0.7 + Math.random() * 1.3;
    }
    const want = distance > 120 ? 1 : distance < 80 ? -0.6 : 0;
    const mx = dx / distance * want - dy / distance * enemy.strafe * 0.55;
    const my = dy / distance * want + dx / distance * enemy.strafe * 0.55;
    const pace = Math.hypot(mx, my);
    enemy.angle = toHero;
    enemy.walking = pace > 0.05;
    if (enemy.walking) {
      const speed = (enemy.kit === "sakuya" ? 52 : 44) / Math.max(1, pace);
      enemy.x += mx * speed * dt;
      enemy.y += my * speed * dt;
      enemy.stride = ((enemy.stride || 0) + speed * pace * dt / 52) % 1;
      clampPosition(enemy, 26);
    }
    enemy.volley -= dt;
    if (enemy.volley <= 0) {
      startMeilingMove(enemy, enemy.opened ? pickMeilingMove(enemy, distance) : bossKits[enemy.kit].opener);
      enemy.opened = true;
      enemy.walking = false;
    }
    return;
  }
  enemy.walking = false;
  move.t += dt;
  const frame = meilingMoveFrame(move, enemy);
  if (!frame) {
    enemy.move = null;
    enemy.dash = null;
    enemy.beam = null;
    enemy.volley = 0.55 + Math.random() * 0.9;
    return;
  }
  const entered = !move.fired.has(frame.key);
  if (entered) move.fired.add(frame.key);
  move.key = frame.key;
  if (move.name === "hurt") {
    if (frame.key <= 1) {
      enemy.x -= dx / distance * 46 * dt;
      enemy.y -= dy / distance * 46 * dt;
      clampPosition(enemy, 26);
    }
    if (entered && frame.key === 0) meilingFx.push({ kind: "label", text: "！？", x: enemy.x, y: enemy.y - meilingFeet + 6, age: 0, life: 0.6 });
    return;
  }
  const act = { meiling: meilingAct, tenshi: tenshiAct, sakuya: sakuyaAct, tewi: tewiAct, reisen: reisenAct, rogue: rogueAct }[enemy.kit];
  act(enemy, move, frame, entered, dt, { dx, dy, distance, toHero });
}

function dashStep(enemy, frame, dt, travelKey, lunge) {
  const dash = enemy.dash;
  if (!dash) return;
  if (frame.key < travelKey) {
    // 蓄勢時仍微調方向，衝出後就鎖定。
    const want = Math.atan2(hero.y - enemy.y, hero.x - enemy.x);
    dash.angle += Math.max(-1.2 * dt, Math.min(1.2 * dt, Math.atan2(Math.sin(want - dash.angle), Math.cos(want - dash.angle))));
    enemy.angle = dash.angle;
    const lane = meilingFx.find(fx => fx.kind === "lane" && fx.age < fx.life);
    if (lane) { lane.angle = dash.angle; lane.x = enemy.x; lane.y = enemy.y; }
  }
  if (frame.key === travelKey) {
    const speed = dash.distance / lunge;
    enemy.x += Math.cos(dash.angle) * speed * dt;
    enemy.y += Math.sin(dash.angle) * speed * dt;
    clampPosition(enemy, 26);
    if ((enemy.ghostIn = (enemy.ghostIn ?? 0) - dt) <= 0) {
      meilingFx.push({ kind: "ghost", id: enemy.kit, x: enemy.x, y: enemy.y, row: meilingRow(enemy.angle),
        column: bossKits[enemy.kit].column(enemy.move.name, travelKey), age: 0, life: 0.22 });
      enemy.ghostIn = 0.045;
    }
  }
}

function meilingAct(enemy, move, frame, entered, dt, { dx, dy, distance, toHero }) {
  if (move.name === "kick") {
    if (frame.key < 3) enemy.angle = toHero;
    if (entered && frame.key === 3) {
      meilingFx.push({ kind: "crescent", x: enemy.x, y: enemy.y, angle: enemy.angle, range: 78, age: 0, life: 0.34, palette: meilingRainbow });
      if (distance < 82 && Math.cos(toHero - enemy.angle) > Math.cos(Math.PI * 0.42)) damageHero();
    }
    if (entered && frame.key === 5) {
      meilingFx.push({ kind: "ring", x: enemy.x, y: enemy.y, radius: 0, max: 118, age: 0, life: 0.55, hit: false, palette: meilingRainbow });
      screenShake = 0.18;
    }
  } else if (move.name === "dash") {
    dashStep(enemy, frame, dt, 2, bossKits.meiling.moves.dash[2]);
    const dash = enemy.dash;
    if (dash && !dash.hit && (frame.key === 2 || frame.key === 3) && distance < 30) { dash.hit = true; damageHero(); }
    if (entered && frame.key === 3) {
      screenShake = 0.26;
      meilingFx.push({ kind: "impact", x: enemy.x + Math.cos(enemy.angle) * 16, y: enemy.y + Math.sin(enemy.angle) * 10, age: 0, life: 0.38 });
      meilingFx.push({ kind: "label", text: "鉄山靠", x: enemy.x + Math.cos(enemy.angle) * 40, y: enemy.y - meilingFeet * 0.55, age: 0, life: 0.8 });
      for (let i = 0; i < 12; i++) {
        const a = enemy.angle + (i - 5.5) * 0.16;
        sparks.push({ x: enemy.x, y: enemy.y, dx: Math.cos(a) * (90 + i % 3 * 30), dy: Math.sin(a) * (90 + i % 3 * 30), life: 0.3, color: i % 2 ? "#ffd48a" : "#ff7a6b" });
      }
      if (dash && !dash.hit && Math.hypot(hero.x - enemy.x - Math.cos(enemy.angle) * 16, hero.y - enemy.y - Math.sin(enemy.angle) * 10) < 40) {
        dash.hit = true;
        damageHero();
      }
    }
  } else if (move.name === "rainbow") {
    if (frame.key === 3) {
      // 迴身撒出七色彈幕：第一階段三螺旋，半血後改為華符的花形環彈。
      enemy.spin = (enemy.spin ?? enemy.angle) + dt * (enemy.card === "flower" ? 1.1 : 1.6);
      enemy.angle = enemy.spin;
      enemy.emit = (enemy.emit ?? 0) - dt;
      if (enemy.emit <= 0) {
        enemy.wave = (enemy.wave || 0) + 1;
        if (enemy.card === "flower") {
          const count = 18, base = enemy.wave * 0.21;
          for (let i = 0; i < count; i++) {
            meilingShot(enemy, base + i * Math.PI * 2 / count, 62, meilingRainbow[(i + enemy.wave) % 7], { turn: (enemy.wave % 2 ? 0.55 : -0.55), accel: 0.32 });
          }
          enemy.emit = 0.46 + Math.random() * 0.12;
        } else {
          for (let arm = 0; arm < 3; arm++) {
            meilingShot(enemy, enemy.spin * 1.7 + arm * Math.PI * 2 / 3, 88, meilingRainbow[(enemy.wave + arm * 2) % 7], { turn: 0.22 });
          }
          enemy.emit = 0.085;
        }
      }
    } else if (frame.key < 3) enemy.angle = toHero;
    if (entered && frame.key === 2) meilingFx.push({ kind: "gather", x: enemy.x, y: enemy.y, age: 0, life: 0.6, palette: meilingRainbow });
  } else if (move.name === "orb") {
    if (frame.key < 3) enemy.angle = toHero;
    if (entered && frame.key === 1) meilingFx.push({ kind: "gather", x: enemy.x, y: enemy.y, age: 0, life: 0.64 });
    if (entered && frame.key === 3) {
      hostileShots.push({ x: enemy.x + Math.cos(enemy.angle) * 24, y: enemy.y + Math.sin(enemy.angle) * 16,
        dx: Math.cos(enemy.angle) * 74, dy: Math.sin(enemy.angle) * 74, color: "#8fd8ff", life: 2.6,
        kind: "orb", radius: 13, home: 0.9 });
      screenShake = 0.1;
    }
  }
}

function tenshiAct(enemy, move, frame, entered, dt, { distance, toHero }) {
  if (move.name === "sword") {
    if (frame.key < 3) enemy.angle = toHero;
    if (frame.key === 2 && distance > 70) {
      // 跨步壓肩：距離稍遠時往前踏一大步再揮。
      enemy.x += Math.cos(enemy.angle) * 220 * dt;
      enemy.y += Math.sin(enemy.angle) * 220 * dt;
      clampPosition(enemy, 26);
    }
    if (entered && frame.key === 3) {
      hostileSweep(enemy, 98, Math.PI / 3, "flame");
      emberBurst(enemy.x + Math.cos(enemy.angle) * 50, enemy.y + Math.sin(enemy.angle) * 34, 14, enemy.angle, 26);
      screenShake = 0.12;
    }
  } else if (move.name === "longSword") {
    if (frame.key < 2) enemy.angle = toHero;
    if (frame.key >= 3) enemy.angle += dt * 9;
    if (entered && frame.key === 3) {
      hostileSweep(enemy, 124, Math.PI, "flame");
      emberBurst(enemy.x, enemy.y, 22);
      screenShake = 0.2;
    }
  } else if (move.name === "press") {
    if (frame.key < 3) enemy.angle = toHero;
    if (entered && frame.key === 3) {
      // 要石雨：一顆落在主角腳下，其餘散落周圍，影子先長出來再砸下。
      const spots = [[hero.x, hero.y]];
      for (let i = 0; i < 5; i++) {
        const a = Math.random() * Math.PI * 2, r = 46 + Math.random() * 70;
        spots.push([hero.x + Math.cos(a) * r, hero.y + Math.sin(a) * r * 0.8]);
      }
      spots.forEach(([x, y], i) => meilingFx.push({ kind: "stone", x, y, age: -i * 0.12, life: 1.25, fall: 0.9, radius: i ? 30 : 38, hit: false }));
    }
  } else if (move.name === "scarlet") {
    const beam = enemy.beam;
    if (!beam) return;
    if (frame.key <= 2) {
      const turn = Math.atan2(Math.sin(toHero - beam.angle), Math.cos(toHero - beam.angle));
      beam.angle += Math.max(-1.5 * dt, Math.min(1.5 * dt, turn));
      if (entered && frame.key === 1) meilingFx.push({ kind: "gather", x: enemy.x, y: enemy.y, age: 0, life: 1.1, palette: scarletPalette });
    } else if (frame.key === 3) {
      // 緋紅光柱沿面向掃出，緩慢追向主角。
      const turn = Math.atan2(Math.sin(toHero - beam.angle), Math.cos(toHero - beam.angle));
      beam.angle += Math.max(-0.3 * dt, Math.min(0.3 * dt, turn));
      screenShake = Math.max(screenShake, 0.08);
      const along = (hero.x - enemy.x) * Math.cos(beam.angle) + (hero.y - enemy.y) * Math.sin(beam.angle);
      const across = -(hero.x - enemy.x) * Math.sin(beam.angle) + (hero.y - enemy.y) * Math.cos(beam.angle);
      if (along > 0 && Math.abs(across) < 26 && !beam.hit) { beam.hit = true; damageHero(); }
      if ((beam.embers = (beam.embers ?? 0) - dt) <= 0) {
        emberBurst(enemy.x + Math.cos(beam.angle) * (60 + Math.random() * 200), enemy.y + Math.sin(beam.angle) * (60 + Math.random() * 200), 3);
        beam.embers = 0.05;
      }
    }
    enemy.angle = beam.angle;
  }
}

function sakuyaAct(enemy, move, frame, entered, dt, { distance, toHero }) {
  const hand = { x: enemy.x + Math.cos(enemy.angle) * 18, y: enemy.y - 2 + Math.sin(enemy.angle) * 12 };
  if (move.name === "knife") {
    if (frame.key < 3) enemy.angle = toHero;
    if (entered && (frame.key === 3 || frame.key === 4)) {
      const count = frame.key === 3 ? 5 : 6;
      for (let i = 0; i < count; i++) {
        knifeShot(hand.x, hand.y, toHero + (i - (count - 1) / 2) * 0.16 + (frame.key === 4 ? 0.04 : 0), 175 + (i % 2) * 18);
      }
    }
  } else if (move.name === "fan") {
    dashStep(enemy, frame, dt, 2, bossKits.sakuya.moves.fan[2]);
    if (entered && frame.key >= 2 && frame.key <= 4) {
      const style = ["cut", "backhand", "finish"][frame.key - 2];
      hostileSweep(enemy, frame.key === 4 ? 96 : 78, Math.PI * 0.39, style);
      if (frame.key === 4) for (let i = 0; i < 3; i++) knifeShot(hand.x, hand.y, enemy.angle + (i - 1) * 0.22, 210);
    }
  } else if (move.name === "square") {
    if (frame.key < 3) enemy.angle = toHero;
    if (entered && frame.key === 2) meilingFx.push({ kind: "clock", x: enemy.x, y: enemy.y, age: 0, life: 0.9 });
    if (entered && frame.key === 3) {
      // 時間停止：主角定身、畫面轉灰，十六把飛刀圍住主角；時間恢復後才朝中心飛來。
      bossStop = 1.25;
      const count = 16;
      for (let i = 0; i < count; i++) {
        const a = i * Math.PI * 2 / count + Math.random() * 0.08;
        const x = hero.x + Math.cos(a) * 74, y = hero.y + Math.sin(a) * 74;
        knifeShot(x, y, a + Math.PI, 0, { wait: 1.45 + (i % 4) * 0.05, speed: 120, accel: 0.9, aim: a + Math.PI, life: 4 });
      }
    }
  } else if (move.name === "doll") {
    if (frame.key < 3) enemy.angle = toHero;
    if (frame.key === 3) {
      enemy.emit = (enemy.emit ?? 0) - dt;
      if (enemy.emit <= 0 && (enemy.wave || 0) < 3) {
        // 殺人ドール：一圈飛刀放射出去、停住，再一齊轉向主角。
        enemy.wave = (enemy.wave || 0) + 1;
        const count = 12, base = enemy.wave * 0.26;
        for (let i = 0; i < count; i++) {
          knifeShot(enemy.x, enemy.y - 6, base + i * Math.PI * 2 / count, 120, { stopAt: 0.55, wait: 0.5, speed: 200, retarget: true });
        }
        enemy.emit = 0.32;
      }
    }
  }
}

function emberBurst(x, y, count, angle = null, reach = Infinity) {
  for (let i = 0; i < count; i++) {
    const a = angle === null ? Math.random() * Math.PI * 2 : angle + (Math.random() - 0.5) * 1.6;
    const v = Math.min(50 + Math.random() * 110, reach / 0.6);
    sparks.push({ x, y, dx: Math.cos(a) * v, dy: Math.sin(a) * v - 30, life: 0.3 + Math.random() * 0.3,
      color: ["#fff3c4", "#ffd27a", "#ff7a3d", "#ff3b2f"][i % 4] });
  }
}

function updateMeilingFx(dt) {
  updateMeilingCamera(dt);
  screenShake = Math.max(0, screenShake - dt);
  for (const fx of meilingFx) {
    fx.age += dt;
    if (mode !== "play") continue;
    if (fx.kind === "ring" && !fx.hit) {
      fx.radius = fx.max * Math.sin(Math.min(1, fx.age / fx.life) * Math.PI / 2);
      const gap = Math.hypot(hero.x - fx.x, (hero.y - fx.y) / 0.68);
      if (Math.abs(gap - fx.radius) < 8) { fx.hit = true; damageHero(); }
    }
    if (fx.kind === "stone" && !fx.hit && fx.age >= fx.fall) {
      fx.hit = true;
      screenShake = Math.max(screenShake, 0.14);
      meilingFx.push({ kind: "cracks", x: fx.x, y: fx.y, radius: fx.radius * 1.5, age: 0, life: 0.7, seed: Math.random() * 9 });
      emberBurst(fx.x, fx.y, 6);
      if (Math.hypot(hero.x - fx.x, (hero.y - fx.y) / 0.8) < fx.radius) damageHero();
    }
  }
  meilingFx = meilingFx.filter(fx => fx.age < fx.life);
}

function updateCaption(dt) {
  // 符卡宣言用真實時間播放，時停中也照常滑入、淡出。
  if (!spellCaption) return;
  spellCaption.age += dt;
  if (spellCaption.age >= spellCaption.life) spellCaption = null;
}

function meilingRow(angle) {
  return ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
}

function drawGateBoss(enemy, x, y) {
  if (enemy.kit === "rogue" && typeof TenshiRogue !== "undefined") { drawRogueBoss(enemy, x, y); return; }
  const kit = bossKits[enemy.kit ?? "meiling"];
  const art = loadBossArt(enemy.kit ?? "meiling");
  const { atlas, movement, blink } = art;
  if (!atlas.naturalWidth || (enemy.kit === "meiling" && !meilingSpec)) {
    drawGateBossFallback(enemy, x, y);
    return;
  }
  const row = meilingRow(enemy.angle);
  const left = Math.round(x) - meilingSize / 2;
  const top = Math.round(y) - meilingFeet;
  let image = atlas, sx = 0, sy = row * 96;
  let dizzy = false;
  if (enemy.downed > 0) {
    // 倒下：踉蹌→跌坐（紅美鈴三格都翻白眼）。
    const key = enemy.downed > 0.85 ? 0 : enemy.downed > 0.55 ? 1 : 2;
    sx = kit.column("hurt", key) * 96;
    dizzy = true;
  } else if (enemy.move) {
    const frame = meilingMoveFrame(enemy.move, enemy);
    let key = frame ? frame.key : 5;
    if (enemy.kit === "meiling" && enemy.move.name === "rainbow" && key === 3) {
      // 放射期間兩個出手姿勢以不等長的節拍交替。
      const beat = enemy.move.t * 4.6 + Math.sin(enemy.move.t * 2.3) * 0.8;
      key = Math.floor(beat) % 2 ? 4 : 3;
    }
    sx = kit.column(enemy.move.name, key) * 96;
    dizzy = enemy.move.name === "hurt" && key <= 2;
  } else if (enemy.walking && movement.naturalWidth) {
    image = movement;
    sx = Math.floor(enemy.stride * 8) % 8 * 96;
    sy = row * 156;
  } else {
    // 待機：呼吸四格停留時間不同，再加上隨機眨眼（偶爾連眨兩下）。
    const clock = (enemy.idleClock || 0) + enemy.y * 0.01;
    const beat = clock * 2.1 + Math.sin(clock * 1.3) * 0.7;
    sx = kit.idle([0, 1, 2, 2, 3][Math.floor(beat) % 5]) * 96;
    if (enemy.blink < 0 && enemy.blink > -0.33 && blink.naturalWidth) {
      const t = -enemy.blink;
      const lid = t < 0.05 ? 0 : t < 0.1 ? 1 : t < 0.2 ? 2 : t < 0.27 ? 1 : 0;
      image = blink;
      sx = lid * 96;
    }
  }
  ctx.save();
  if (enemy.downed > 0 && Math.floor(enemy.downed * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.drawImage(image, sx, sy, 96, 96, left, top, meilingSize, meilingSize);
  if (enemy.flash > 0) {
    // 受擊時整個角色亮一下，不再整格消失。
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = Math.min(1, enemy.flash * 4) * 0.55;
    ctx.drawImage(image, sx, sy, 96, 96, left, top, meilingSize, meilingSize);
  }
  ctx.restore();
  if (dizzy) {
    // 頭頂繞圈的小星星。
    const hx = Math.round(x), hy = Math.round(y) - meilingFeet + 34 + (enemy.downed > 0 ? 18 : 0);
    for (let i = 0; i < 3; i++) {
      const a = performance.now() / 260 + i * Math.PI * 2 / 3;
      const sx2 = hx + Math.cos(a) * 22, sy2 = hy + Math.sin(a) * 7;
      rect(sx2 - 1, sy2 - 3, 3, 7, "#ffe066");
      rect(sx2 - 3, sy2 - 1, 7, 3, "#ffe066");
      rect(sx2, sy2, 1, 1, "#fffbe0");
    }
  }
}

function drawMeilingFx(left, top, layer) {
  const under = new Set(["lane", "ring", "ghost", "warn", "stone", "cracks", "clock"]);
  for (const fx of meilingFx) {
    const t = Math.max(0, Math.min(1, fx.age / fx.life));
    const x = Math.round(fx.x - left), y = Math.round(fx.y - top);
    if (fx.kind !== "stone" && under.has(fx.kind) !== (layer === "under")) continue;
    if (fx.age < 0) continue;
    ctx.save();
    if (fx.kind === "lane") {
      // 衝刺預告：地面帶由淡轉亮。
      ctx.translate(x, y);
      ctx.rotate(fx.angle);
      ctx.globalAlpha = 0.18 + 0.4 * t;
      ctx.fillStyle = fx.color ?? "#ff3d5a";
      ctx.fillRect(0, -13, fx.length * Math.min(1, t * 2.2), 26);
      ctx.globalAlpha = 0.55 + 0.4 * t;
      ctx.fillStyle = "#ffd0a0";
      for (let d = 18; d < fx.length * Math.min(1, t * 2.2); d += 22) {
        ctx.beginPath(); ctx.moveTo(d, -7); ctx.lineTo(d + 9, 0); ctx.lineTo(d, 7); ctx.lineTo(d + 3, 0); ctx.fill();
      }
    } else if (fx.kind === "warn") {
      ctx.globalAlpha = 0.2 + 0.5 * t;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.ellipse(x, y, fx.radius, fx.radius * 0.68, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = fx.color + "22";
      ctx.beginPath(); ctx.ellipse(x, y, fx.radius * t, fx.radius * 0.68 * t, 0, 0, Math.PI * 2); ctx.fill();
    } else if (fx.kind === "ring") {
      ctx.globalAlpha = 1 - t;
      const radius = fx.max * Math.sin(t * Math.PI / 2);
      (fx.palette ?? meilingRainbow).forEach((color, i) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x, y, Math.max(1, radius - i * 2), Math.max(1, (radius - i * 2) * 0.68), 0, 0, Math.PI * 2);
        ctx.stroke();
      });
    } else if (fx.kind === "ghost") {
      ctx.globalAlpha = 0.42 * (1 - t);
      ctx.drawImage(loadBossArt(fx.id ?? "meiling").atlas, fx.column * 96, fx.row * 96, 96, 96, x - meilingSize / 2, y - meilingFeet, meilingSize, meilingSize);
    } else if (fx.kind === "stone") {
      // 要石影子先長大，最後三成時間從天而降；影子畫在角色下層，石頭畫在上層。
      const fall = Math.min(1, fx.age / fx.fall);
      if (layer === "under") {
        ctx.globalAlpha = fx.hit ? Math.max(0, 1 - (fx.age - fx.fall) / (fx.life - fx.fall)) : 0.35 + 0.4 * fall;
        ctx.fillStyle = "#1b1020";
        ctx.beginPath(); ctx.ellipse(x, y, fx.radius * (0.4 + 0.6 * fall), fx.radius * 0.6 * (0.4 + 0.6 * fall), 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#ff5a3d";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(x, y, fx.radius, fx.radius * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (fall > 0.7 || fx.hit) {
        // 要石放大兩倍，配合三倍大的 BOSS。
        ctx.globalAlpha = 1;
        ctx.translate(x, y); ctx.scale(2, 2); ctx.translate(-x, -y);
        drawKeystone({ x: fx.x, y: fx.y, fallTime: 0.3, landed: fx.hit,
          age: fx.hit ? 0.3 + (fx.age - fx.fall) * 0.6 : (fall - 0.7) / 0.3 * 0.3 }, left, top);
      }
    } else if (fx.kind === "cracks") {
      // 落地裂痕與塵環。
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = "#ffb070";
      ctx.lineWidth = 1;
      for (let i = 0; i < 7; i++) {
        let a = i * 0.9 + fx.seed, r = 4, px = x, py = y;
        ctx.beginPath(); ctx.moveTo(px, py);
        while (r < fx.radius) {
          r += 6; a += Math.sin(r + i + fx.seed) * 0.35;
          px = x + Math.cos(a) * r; py = y + Math.sin(a) * r * 0.62;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = "#e2c08b";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y, fx.radius * (0.5 + t), fx.radius * 0.62 * (0.5 + t), 0, 0, Math.PI * 2); ctx.stroke();
    } else if (fx.kind === "clock") {
      // 時間停止前的錶盤：十二道刻度與兩根指針。
      ctx.globalAlpha = Math.sin(t * Math.PI);
      const r = 30 + 60 * t;
      ctx.strokeStyle = "#cfe8ff";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, y - 60, r, r * 0.9, 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.86, y - 60 + Math.sin(a) * r * 0.78);
        ctx.lineTo(x + Math.cos(a) * r, y - 60 + Math.sin(a) * r * 0.9); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(x, y - 60); ctx.lineTo(x + Math.cos(t * 9) * r * 0.7, y - 60 + Math.sin(t * 9) * r * 0.62); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y - 60); ctx.lineTo(x + Math.cos(t * 2) * r * 0.45, y - 60 + Math.sin(t * 2) * r * 0.4); ctx.stroke();
    } else if (fx.kind === "crescent") {
      // 七色月牙從腳尖掃過正前方。
      const cy = y - 58;
      const sweep = Math.PI * 0.84;
      const start = fx.angle - sweep / 2;
      const head = Math.min(1, t * 2.4), tail = Math.max(0, t * 1.6 - 0.6);
      ctx.globalAlpha = 1 - Math.max(0, t - 0.6) * 2.2;
      (fx.palette ?? meilingRainbow).forEach((color, i) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(x, cy, fx.range - i * 3, (fx.range - i * 3) * 0.72, 0, start + sweep * tail, start + sweep * head);
        ctx.stroke();
      });
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x, cy, fx.range + 2, (fx.range + 2) * 0.72, 0, start + sweep * tail, start + sweep * head);
      ctx.stroke();
    } else if (fx.kind === "sweep") {
      const sweep = { range: fx.range, angle: fx.angle, halfArc: fx.halfArc, style: fx.style, seed: fx.x % 1 };
      drawBladeSweep(sweep, x, y - (fx.style === "flame" ? 0 : 30), t);
      drawSweepGlow(sweep, x, y - (fx.style === "flame" ? 0 : 30), t);
    } else if (fx.kind === "impact") {
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = "#ffe2a8";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y, 10 + 46 * t, (10 + 46 * t) * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "#ff6b5a";
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + 0.3;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (8 + 30 * t), y - 30 + Math.sin(a) * (8 + 30 * t));
        ctx.lineTo(x + Math.cos(a) * (16 + 52 * t), y - 30 + Math.sin(a) * (16 + 52 * t)); ctx.stroke();
      }
    } else if (fx.kind === "gather") {
      // 聚氣：光點往胸前收攏。
      const cx = x, cy = y - (fx.small ? 32 : 92);
      const scale = fx.small ? 0.4 : 1;
      for (let i = 0; i < 10; i++) {
        const a = i * 0.63 + fx.age * 3;
        const r = (56 * (1 - t) + 4) * scale;
        rect(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, 3, 3, fx.palette ? fx.palette[i % fx.palette.length] : "#a8e4ff");
      }
      ctx.globalAlpha = 0.35 + 0.5 * t;
      ctx.fillStyle = fx.palette ? "#fff3c4" : "#c8f0ff";
      ctx.beginPath(); ctx.arc(cx, cy, (3 + 7 * t) * scale + 1, 0, Math.PI * 2); ctx.fill();
    } else if (fx.kind === "label") {
      ctx.globalAlpha = Math.min(1, (1 - t) * 3);
      ctx.font = "bold 13px 'Yu Mincho','Hiragino Mincho ProN','Noto Serif JP',serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#2a1020";
      ctx.strokeText(fx.text, x, y - 10 * t);
      ctx.fillStyle = "#ffd48a";
      ctx.fillText(fx.text, x, y - 10 * t);
    }
    ctx.restore();
  }
  if (layer === "over" && gateBoss?.beam && gateBoss.move?.name === "scarlet") drawScarletBeam(gateBoss, left, top);
}

function drawScarletBeam(enemy, left, top) {
  const frame = meilingMoveFrame(enemy.move, enemy);
  if (!frame) return;
  const x = enemy.x - left, y = enemy.y - top - 50;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(enemy.beam.angle);
  if (frame.key <= 2) {
    // 預告：細紅線逐漸變粗。
    const t = frame.key === 2 ? 0.5 + frame.local / frame.span / 2 : frame.local / frame.span / 2;
    ctx.globalAlpha = 0.25 + 0.5 * t;
    ctx.fillStyle = "#ff3b2f";
    ctx.fillRect(10, -2 - 22 * t, 640, 4 + 44 * t);
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = "#ffd27a";
    ctx.fillRect(10, -1, 640, 2);
  } else if (frame.key === 3) {
    const wob = Math.sin(performance.now() / 40) * 2;
    for (const [w, color, a] of [[34 + wob, "#b02a4a", 0.55], [26 + wob, "#ff3b2f", 0.85], [16, "#ff9a3d", 0.95], [7, "#fff3c4", 1]]) {
      ctx.globalAlpha = a;
      ctx.fillStyle = color;
      ctx.fillRect(0, -w, 680, w * 2);
    }
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = "#fff3c4";
    ctx.beginPath(); ctx.arc(0, 0, 30 + wob * 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawMeilingShot(shot, x, y) {
  if (drawStage2Shot(shot, x, y)) return;
  if (shot.kind === "orb") {
    const pulse = 1 + Math.sin(performance.now() / 70) * 0.12;
    const r = shot.radius * pulse;
    ctx.save();
    ctx.fillStyle = shot.friendly ? "#ffb34755" : "#3d7dff55"; ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = shot.friendly ? "#ffd27a" : "#6fc2ff"; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fffbe8"; ctx.beginPath(); ctx.arc(x - 2, y - 2, r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = performance.now() / 90 + i * 2.1;
      ctx.moveTo(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4);
      ctx.lineTo(x + Math.cos(a + 0.5) * (r + 4), y + Math.sin(a + 0.5) * (r + 4));
    }
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (shot.kind === "knife") {
    // 銀刀：白色刀身、深色刀柄，移動時帶藍色拖光；時停中的刀微微發亮。
    const a = shot.wait > 0 || Math.hypot(shot.dx, shot.dy) < 1 ? (shot.aim ?? Math.atan2(shot.dy, shot.dx)) : Math.atan2(shot.dy, shot.dx);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    const moving = Math.hypot(shot.dx, shot.dy);
    if (moving > 20) {
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = "#3d7dff66";
      ctx.fillRect(-Math.min(26, moving / 7), -2, Math.min(26, moving / 7), 4);
      ctx.globalCompositeOperation = "source-over";
    } else if (shot.wait > 0) {
      ctx.fillStyle = "#cfe8ff55";
      ctx.fillRect(-7, -3, 16, 6);
    }
    ctx.fillStyle = "#2a2338"; ctx.fillRect(-6, -1, 4, 3);
    ctx.fillStyle = "#e8f3ff"; ctx.fillRect(-2, -1, 9, 2);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(1, -1, 6, 1);
    ctx.restore();
    return;
  }
  rect(x - 3, y - 3, 7, 7, "#24182e");
  rect(x - 2, y - 3, 5, 7, shot.color);
  rect(x - 3, y - 2, 7, 5, shot.color);
  rect(x - 1, y - 1, 2, 2, "#ffffff");
}

function drawSpellCaption() {
  const cap = spellCaption;
  if (!cap) return;
  // 緋想天式的符卡宣言：暗色帶滑入、巨大淡色的符種漢字、逐字浮現的符卡名與角色近景。
  const t = cap.age;
  const palette = cap.palette ?? meilingRainbow;
  const fadeIn = Math.min(1, t / 0.22);
  const fadeOut = Math.min(1, (cap.life - t) / 0.4);
  const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
  const bandY = Math.round(height * 0.17);
  const slide = (1 - Math.min(1, t / 0.28)) ** 2 * width;
  const serif = "'Yu Mincho','Hiragino Mincho ProN','Noto Serif JP','Noto Serif CJK JP',serif";
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#12091ccc";
  ctx.fillRect(slide, bandY, width, 46);
  const gradient = ctx.createLinearGradient(0, 0, width, 0);
  palette.forEach((color, i) => gradient.addColorStop(i / (palette.length - 1), color));
  ctx.fillStyle = gradient;
  ctx.fillRect(slide, bandY, width * Math.min(1, t / 0.5), 2);
  ctx.fillRect(width - width * Math.min(1, t / 0.5) + slide, bandY + 44, width, 2);
  ctx.globalAlpha = alpha * 0.22;
  const big = cap.big ?? cap.kind;
  ctx.font = `bold ${[...big].length > 3 ? 40 : 58}px ${serif}`;
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(big, slide + 10, bandY + 52);
  ctx.globalAlpha = alpha;
  const portrait = cap.portrait;
  if (portrait?.naturalWidth) {
    const px = Math.round(width - 92 + slide * 0.6 + Math.max(0, 0.35 - t) * 120);
    ctx.drawImage(portrait, 0, 0, portrait.naturalWidth, 46, px, bandY, portrait.naturalWidth, 46);
  }
  const text = cap.kind ? `${cap.kind}「${cap.name}」` : `「${cap.name}」`;
  ctx.font = `bold 17px ${serif}`;
  let cx = Math.round(width * 0.5 - ctx.measureText(text).width / 2) + slide;
  const prefix = cap.kind ? [...cap.kind].length : 0;
  [...text].forEach((ch, i) => {
    const show = Math.max(0, Math.min(1, (t - 0.18 - i * 0.055) / 0.16));
    const w = ctx.measureText(ch).width;
    if (show > 0) {
      ctx.globalAlpha = alpha * show;
      const lift = Math.round((1 - show) * 6);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#2b0f24";
      ctx.strokeText(ch, cx, bandY + 25 - lift);
      ctx.fillStyle = i < prefix ? "#ffd48a" : palette[(i + Math.floor(t * 6)) % palette.length];
      ctx.fillText(ch, cx, bandY + 25 - lift);
    }
    cx += w;
  });
  ctx.globalAlpha = alpha * Math.max(0, Math.min(1, (t - 0.6) / 0.3));
  ctx.font = `10px ${serif}`;
  ctx.textAlign = "center";
  ctx.fillStyle = "#e8d6f0";
  ctx.fillText(cap.reading, Math.round(width * 0.5) + slide, bandY + 39);
  ctx.restore();
}

// ===== 主角大招（Shift 或 HUD 按鈕；三人共用充能條）=====
const ultimates = {
  sakuya: { label: "時停", card: "world" },
  tenshi: { label: "緋想天", card: "scarlet" },
  meiling: { label: "彩光乱舞", card: "rainbow" }
};

function activateUltimate() {
  if (!ultimates[hero.character]) return;
  if (mode !== "play" || hero.timeCharge < 100 || hero.frozen > 0 || hero.ultimate) return;
  hero.timeCharge = 0;
  announce(ultimates[hero.character].card, hero.character === "sakuya" ? 2.3 : 2.6);
  if (hero.character === "sakuya") {
    hero.frozen = 4;
  } else if (hero.character === "tenshi") {
    hero.ultimate = { kind: "scarlet", t: 0, fired: false };
    meilingFx.push({ kind: "gather", x: hero.x, y: hero.y, age: 0, life: 1.1, palette: scarletPalette, small: true });
  } else {
    hero.ultimate = { kind: "rainbow", t: 0, emit: 0, spin: hero.angle, wave: 0 };
  }
  hero.pending = false;
  hero.dash = null;
  sfx("ult");
  updateTimeStopLabel();
}

function onScreen(actor, margin = 0) {
  const left = hero.x + meilingCam.x - width / 2, top = hero.y + meilingCam.y - height / 2;
  return actor.x >= left - margin && actor.x <= left + width + margin && actor.y >= top - margin && actor.y <= top + height + margin + 40;
}

function updateUltimate(dt) {
  const ult = hero.ultimate;
  if (!ult) return;
  ult.t += dt;
  // 大招期間不會受傷（不用 invulnerable，避免角色閃爍）。
  hero.guard = Math.max(hero.guard, 0.12);
  if (ult.kind === "scarlet") {
    // 全人類の緋想天：1.1 秒聚氣，接著緋紅光柱與全畫面衝擊波，清場並吸收場上所有道具。
    hero.attack = ult.fired ? 0.2 : 0.28;
    hero.attackDuration = 0.46;
    hero.activeWeapon = { id: "longSword", level: 1 };
    hero.attackAngle = hero.angle;
    if (!ult.fired && ult.t >= 1.1) {
      ult.fired = true;
      screenShake = 0.45;
      const level = hero.weapons[0]?.level ?? 1;
      const damage = 14 + level * 2;
      for (const enemy of [...enemies]) {
        if (enemy.hp > 0 && onScreen(enemy, 30)) hitEnemy(enemy, enemy.gateBoss ? Math.min(damage, 22) : damage);
      }
      for (let cy = -2; cy <= 2; cy++) for (let cx = -2; cx <= 2; cx++) {
        for (const plant of nearbyPlants(hero.x + cx * 120, hero.y + cy * 80, 140)) if (onScreen(plant)) hitPlant(plant, 99);
      }
      for (const drop of drops) drop.vacuum = true;
      hostileShots = [];
      meilingFx.push({ kind: "scarletWave", x: hero.x, y: hero.y, age: 0, life: 0.9 });
      emberBurst(hero.x, hero.y, 40);
      sfx("explode");
    }
    if (ult.t >= 2.0) { hero.ultimate = null; hero.attack = 0; }
  } else if (ult.kind === "rainbow") {
    // 彩光乱舞：原地迴身三秒，七色氣彈向外螺旋撒出。
    ult.spin += dt * 5.5;
    hero.attack = Math.floor(ult.t * 9) % 2 ? 0.14 : 0.2;
    hero.attackDuration = 0.4;
    hero.activeWeapon = { id: "ultSpin", level: 1 };
    hero.attackAngle = ult.spin;
    ult.emit -= dt;
    if (ult.emit <= 0) {
      ult.wave++;
      const level = hero.weapons[0]?.level ?? 1;
      for (let arm = 0; arm < 4; arm++) {
        const a = ult.spin * 0.6 + arm * Math.PI / 2;
        knives.push({ x: hero.x, y: hero.y, dx: Math.cos(a), dy: Math.sin(a), bounces: null, speed: 150,
          distance: 240, remaining: 240, life: 1.6, damage: 2 + Math.floor(level / 3), remainingHits: 3, hit: new Set(),
          petal: meilingRainbow[(ult.wave + arm) % 7], homing: false, target: null, handle: "#000" });
      }
      sfx("orb");
      ult.emit = 0.07;
    }
    if (ult.t >= 3.0) { hero.ultimate = null; hero.attack = 0; }
  }
}

function drawUltimateFx(left, top) {
  for (const fx of meilingFx) {
    if (fx.kind !== "scarletWave") continue;
    const t = Math.min(1, fx.age / fx.life);
    const x = fx.x - left, y = fx.y - top;
    ctx.save();
    // 從天而降的緋紅光柱。
    ctx.globalAlpha = Math.max(0, 1 - t * 1.4);
    for (const [w, color] of [[30, "#b02a4a"], [20, "#ff3b2f"], [11, "#ffb347"], [4, "#fff3c4"]]) {
      ctx.fillStyle = color;
      ctx.fillRect(x - w * (1 - t * 0.5), -10, w * 2 * (1 - t * 0.5), y + 10);
    }
    // 全畫面衝擊波。
    const r = Math.hypot(width, height) * (0.1 + t);
    ctx.globalAlpha = 1 - t;
    scarletPalette.forEach((color, i) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, r - i * 6), Math.max(1, (r - i * 6) * 0.7), 0, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.globalAlpha = Math.max(0, 0.55 - t);
    ctx.fillStyle = "#ffeadc";
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
  if (hero.ultimate?.kind === "scarlet" && !hero.ultimate.fired) {
    const t = hero.ultimate.t / 1.1;
    ctx.save();
    ctx.globalAlpha = 0.25 * t;
    ctx.fillStyle = "#ff2a3a";
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 0.6 + 0.4 * t;
    ctx.fillStyle = "#ff7a3d";
    const x = hero.x - left, y = hero.y - top;
    ctx.fillRect(x - 1 - t * 3, 0, 2 + t * 6, y - 40);
    ctx.restore();
  }
}


// ===== 路線：選定角色後依序迎戰兩位 BOSS，打完接無限模式 =====
const bossRoutes = { reisen: ["meiling", "sakuya"], tenshi: ["meiling", "sakuya"], sakuya: ["meiling", "tenshi"], meiling: ["tenshi", "sakuya"] };
const bossNames = { meiling: "紅美鈴", tenshi: "比那名居天子", sakuya: "十六夜咲夜" };
// 第一位 BOSS 被擊倒後，隔這麼多秒第二位登場（中間照常刷怪，可以撿經驗、升級）。
const bossGap = 45;
const speakers = { reisen: "鈴仙", sakuya: "咲夜", tenshi: "天子", meiling: "美鈴" };
// 對戰前的對話：[說話者, 表情, 台詞]。台詞照 Joy 提供的原文；表情 P＝頭像，A 平靜、B 開口、C 閉眼／得意、D 翻白眼。
const bossTalks = {
  "reisen:meiling": [["reisen", "P", "門番小姐，先停一下。隔著霧，我都能看見妳的氣在晃。"]],
  "reisen:sakuya": [["sakuya", "A", "永遠亭今天出診到紅魔館了嗎？"], ["reisen", "P", "嗯。請先把飛刀收起來，量個脈可用不到那個。"]],
  "tenshi:meiling": [["tenshi", "B", "殭屍化浪潮居然也對紅魔館門番有影響?...原來不是，是殭屍太弱太好欺負了，讓門番得意忘形暴走化了。也好，這樣就不無聊了！"]],
  "tenshi:sakuya": [
    ["sakuya", "A", "就算是暴走門番，還是得由我們自己家來處置，輪不到外人管教。"],
    ["tenshi", "C", "就算是外人，我也常常希望被人管教呀！"]],
  "sakuya:meiling": [
    ["sakuya", "A", "雖然殭屍非常弱小，但積累起來也會讓清掃的效率低落。"],
    ["sakuya", "C", "得意忘形的美玲呀，作為女僕的修行遠遠不足呢...還是一開始就不想進館當女僕?"]],
  "sakuya:tenshi": [
    ["sakuya", "A", "還以為哪裡躲著的老鼠，不良天人應該還不至於搞出生化危機吧。"],
    ["tenshi", "B", "躲在一旁被誤會是正常的，雖然不是黑幕，但看到你教訓門番時的模樣，我也想一起加入被教訓的行列呢!"]],
  "meiling:tenshi": [
    ["meiling", "B", "天界有許多寶物，區區的殭屍危機也是天人一時興起搞出來的吧!"],
    ["tenshi", "C", "天人的確讓人有這種印象，不過這次還真的不是天人的事呢。但要教訓的話我全然坦然接受喔!"]],
  "meiling:sakuya": [
    ["sakuya", "A", "門 番 失 格"],
    ["meiling", "D", "!!!(把女僕長打暈當作是一場夢還能挽救職業生涯！)"],
    ["sakuya", "C", "哎呀，居然有對我出手的意思。好吧，能打敗我就不算今天這場鬧劇的帳。"]]
};
let dialogue = null;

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
  enemies = []; knives = []; drops = []; sweeps = []; fallingStones = []; rogueFx = []; hostileShots = []; sparks = []; meilingFx = []; stage2Fx = [];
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

// ===== 第三關區塊（有頂天）=====
// 地圖、道具與光影全部程式繪製（無外部圖檔）。關底 BOSS「俠盜天子」使用 assets/tenshi-rogue.js 的疊層精靈，兩倍體型。
stages.push({ id: "bhavaagra", name: "第三關", title: "有頂天", map: "sky", mob: "mixed", firstAt: 150, gap: 20,
  // 小怪：第一關殭屍與第二關兔子混雜；中 BOSS 暫用因幡帝。之後再細部變更。
  bosses: { default: ["tewi", "rogue"] },
  bgm: "map", // TODO(Joy)：第三關 BGM（有頂天変 編曲待選），暫用第一關曲目。
  // TODO(Joy)：對白劇本待寫。格式同第二關：talks: { <主角 id>: { tewi: [[說話者, 表情, 台詞], ...], rogue: [...] } }
  talks: {} });
Object.assign(bossNames, { rogue: "比那名居天子" }); // TODO(Joy)：BOSS 稱號待定。
const rogueScale = 2;
const roguePalette = ["#fff6e0", "#ffd36b", "#ff9a5c", "#ff6f91", "#c58bff", "#7fd6ff", "#9fffc8"];
let rogueFx = [];
Object.assign(bossKits, {
  rogue: {
    title: "比那名居天子", hp: 260, opener: "rsmash", // TODO(Joy)：血條稱號待定。
    moves: {
      // 6 段：0-1 預備（預兆）、2-3 出招、4-5 收招。
      rslash: [0.30, 0.34, 0.045, 0.12, 0.24, 0.26],
      rsmash: [0.22, 0.22, 0.44, 0.06, 0.40, 0.32],
      rride: [0.42, 0.80, 0.045, 0.12, 0.24, 0.30],
      hurt: [0.16, 0.24, 0.40, 0.20, 0.18, 0.26]
    },
    column() { return 0; },
    idle() { return 0; },
    pick(enemy, distance) {
      return distance < 125 ? { rslash: 4, rsmash: 1.4, rride: 1 } :
        distance < 230 ? { rslash: 1.2, rride: 3, rsmash: 2 } : { rride: 3, rsmash: 2.5 };
    },
    spells: ["rsmash"]
  }
});
// 招式影格：BOSS 的 6 段時間對應到疊層精靈動畫的毫秒區間。
const rogueClips = {
  rslash: { anim: "sword", weapon: "sword", ranges: [[0, 110], [110, 180], [180, 210], [210, 290], [290, 360], [360, 410]] },
  rsmash: { anim: "smash", weapon: "pulse", ranges: [[0, 70], [70, 140], [140, 300], [300, 340], [340, 530], [530, 620]] },
  rride: { anim: "ridesword", weapon: "sword", ride: [0, 1], ranges: [[0, 0], [0, 0], [180, 210], [210, 290], [290, 360], [360, 410]] }
};
function roguePhase2(enemy) { return enemy.hp <= enemy.maxHp / 2; }
function rogueBody(enemy) {
  // 給疊層精靈用的假主角物件（欄位同 hero）。
  if (!enemy.body) enemy.body = { character: "tenshi", x: 0, y: 0, angle: 0, attackAngle: 0, attack: 0, attackDuration: 0,
    activeWeapon: null, walking: false, gait: "walk", stridePhase: 0, poseClock: 0, flash: 0 };
  return enemy.body;
}
function rogueStart(enemy, name) {
  if (name === "rsmash") {
    announce("press", 2.2);
    const count = roguePhase2(enemy) ? 5 : 3;
    const fall = 0.22 + 0.22 + 0.44 + 0.06;
    const spots = [[hero.x, hero.y, 1.25]];
    const base = Math.random() * Math.PI * 2;
    for (let i = 1; i < count; i++) {
      const a = base + i * Math.PI * 2 / (count - 1), r = 70 + Math.random() * 40;
      spots.push([hero.x + Math.cos(a) * r, hero.y + Math.sin(a) * r * 0.75, 1.0]);
    }
    spots.forEach(([x, y, scale], i) => {
      x = Math.max(arena.left + 30, Math.min(arena.right - 30, x));
      y = Math.max(arena.top + 40, Math.min(arena.bottom - 20, y));
      rogueFx.push({ kind: "keystone", x, y, scale, radius: 32 * scale, age: -i * 0.08, fall, life: fall + 0.1, hit: false });
    });
    sfx("dash");
  }
  if (name === "rride") {
    // 乘要石滑到主角側面，再以浮空劍橫掃。
    const side = Math.random() < 0.5 ? -1 : 1, a = Math.atan2(hero.y - enemy.y, hero.x - enemy.x) + side * Math.PI / 2;
    const tx = Math.max(arena.left + 40, Math.min(arena.right - 40, hero.x + Math.cos(a) * 95));
    const ty = Math.max(arena.top + 50, Math.min(arena.bottom - 30, hero.y + Math.sin(a) * 70));
    enemy.ride = { x0: enemy.x, y0: enemy.y, x1: tx, y1: ty, hit: false };
    meilingFx.push({ kind: "lane", x: enemy.x, y: enemy.y, angle: Math.atan2(ty - enemy.y, tx - enemy.x), length: Math.hypot(tx - enemy.x, ty - enemy.y) + 30,
      age: 0, life: 0.42, color: "#ffb347" });
  }
  if (name === "rslash") enemy.chain = enemy.chain ?? 0;
  if (name === "hurt") { enemy.ride = null; enemy.slash = null; }
}
function rogueSweep(enemy, range) {
  const h = rogueBody(enemy);
  const R = TenshiRogue.sweepSpec(h, "sword", range, rogueScale);
  // BOSS 的出招段比原動畫慢 1.5 倍：月牙的時間軸同步放慢。
  R.scale = 1.5; R.live = (TenshiRogue.startMs(R.anim, TenshiRogue.data.anims[R.anim].sweep[1] + 1) - R.t0) * 1.5 / 1000;
  const life = R.live + 0.14;
  const sweep = { x: enemy.x, y: enemy.y, owner: enemy, rogue: R, duration: life, life, hit: false };
  rogueFx.push({ kind: "crescent", sweep, age: 0, life });
  sfx("dash");
}
function rogueAct(enemy, move, frame, entered, dt, { dx, dy, distance, toHero }) {
  const name = move.name, p2 = roguePhase2(enemy);
  if (name === "rslash") {
    if (frame.key <= 1) {
      // 預兆：扇形警示跟著主角轉，進入出招段才鎖定。
      const want = toHero, d = Math.atan2(Math.sin(want - enemy.angle), Math.cos(want - enemy.angle));
      enemy.angle += Math.max(-2.4 * dt, Math.min(2.4 * dt, d));
      if (entered && frame.key === 0) rogueFx.push({ kind: "sector", enemy, range: 112, half: Math.PI / 3, age: 0, life: 0.64 });
      if (distance > 70) { enemy.x += dx / distance * 30 * dt; enemy.y += dy / distance * 30 * dt; clampPosition(enemy, 26); }
    }
    if (entered && frame.key === 2) {
      enemy.x += Math.cos(enemy.angle) * 10; enemy.y += Math.sin(enemy.angle) * 7; clampPosition(enemy, 26);
      rogueSweep(enemy, 112);
    }
    if (entered && frame.key === 5 && p2 && enemy.chain < 1) {
      // 第二階段：連斬一次。
      enemy.chain++;
      startMeilingMove(enemy, "rslash");
      enemy.move.t = 0.12;
      return;
    }
    if (entered && frame.key === 5) enemy.chain = 0;
  } else if (name === "rsmash") {
    if (entered && frame.key === 2) rogueFx.push({ kind: "gather", x: enemy.x, y: enemy.y, age: 0, life: 0.44 });
  } else if (name === "rride") {
    const ride = enemy.ride;
    if (!ride) return;
    if (frame.key === 1) {
      const t = Math.min(1, frame.local / frame.span), e = t * t * (3 - 2 * t);
      enemy.x = ride.x0 + (ride.x1 - ride.x0) * e;
      enemy.y = ride.y0 + (ride.y1 - ride.y0) * e;
      enemy.angle = Math.atan2(ride.y1 - ride.y0, ride.x1 - ride.x0);
      if (Math.random() < dt * 30) sparks.push({ x: enemy.x + (Math.random() - 0.5) * 30, y: enemy.y + 4, dx: (Math.random() - 0.5) * 30, dy: -20 - Math.random() * 30, life: 0.35, color: Math.random() < 0.5 ? "#ffd36b" : "#c9b8a4" });
      if (!ride.hit && Math.hypot(hero.x - enemy.x, (hero.y - enemy.y) / 0.7) < 26) { ride.hit = true; damageHero(); }
    }
    if (entered && frame.key === 2) {
      enemy.angle = toHero;
      rogueSweep(enemy, p2 ? 128 : 116);
    }
  }
}
function updateStage3(dt) {
  if (mode !== "play" || hero.frozen > 0 || bossStop > 0) return;
  if (gateBoss?.downed > 0 || !(gateBoss?.kit === "rogue" && gateBoss.hp > 0)) {
    rogueFx = rogueFx.filter(fx => fx.kind === "dust");
  }
  for (const fx of rogueFx) {
    fx.age += dt;
    if (fx.kind === "crescent") {
      const s = fx.sweep;
      s.life -= dt; s.x = s.owner.x; s.y = s.owner.y;
      if (!s.hit && s.life > 0 && TenshiRogue.inSwept(hero, s)) { s.hit = true; damageHero(); }
    }
    if (fx.kind === "keystone" && !fx.hit && fx.age >= fx.fall) {
      fx.hit = true;
      screenShake = Math.max(screenShake, 0.22);
      sfx("explode");
      meilingFx.push({ kind: "cracks", x: fx.x, y: fx.y, radius: fx.radius * 1.4, age: 0, life: 0.8, seed: Math.random() * 9 });
      emberBurst(fx.x, fx.y, 8);
      if (Math.hypot(hero.x - fx.x, (hero.y - fx.y) / 0.7) < fx.radius) damageHero();
      // 落地的要石留下短暫的障礙物（可打碎）。
      enemies.push({ obstacle: true, x: fx.x, y: fx.y, scale: fx.scale, hp: 30, maxHp: 30, life: 6.5, age: 0, dying: 0, flash: 0, angle: 0, speed: 0 });
      pushHeroOut();
    }
  }
  rogueFx = rogueFx.filter(fx => fx.age < fx.life);
}
function obstacleRadius(e) { return 24 * e.scale; }
function pushHeroOut() {
  for (const e of enemies) {
    if (!e.obstacle || e.hp <= 0) continue;
    const rx = obstacleRadius(e), ry = rx * 0.45;
    const x = hero.x - e.x, y = hero.y - e.y, d = Math.hypot(x / rx, y / ry);
    if (d < 1) {
      const k = 1 / Math.max(0.001, d);
      if (d < 0.05) { hero.y = e.y + ry + 1; continue; }
      hero.x = e.x + x * k; hero.y = e.y + y * k;
      clampPosition(hero);
    }
  }
}
function updateRogueObstacle(e, dt) {
  e.age += dt; e.flash = Math.max(0, e.flash - dt);
  e.life -= dt;
  if (e.life <= 0) { crumbleObstacle(e); e.hp = 0; return; }
  pushHeroOut();
}
function crumbleObstacle(e) {
  for (let i = 0; i < 10; i++) sparks.push({ x: e.x + (Math.random() - 0.5) * 40 * e.scale, y: e.y - Math.random() * 30 * e.scale,
    dx: (Math.random() - 0.5) * 90, dy: -30 - Math.random() * 60, life: 0.5, color: i % 3 ? "#9d8f9f" : "#d9cbb8" });
}
function hitRogueObstacle(e, damage) {
  e.hp -= damage; e.flash = 0.12;
  sfx("hit_metal");
  if (e.hp <= 0) { crumbleObstacle(e); screenShake = Math.max(screenShake, 0.06); }
}
function drawRogueObstacle(e, x, y) {
  if (typeof TenshiRogue === "undefined") return;
  TenshiRogue.drawStone(e, e.x - x, e.y - y);
}
function drawRogueBoss(enemy, x, y) {
  const h = rogueBody(enemy), move = enemy.move;
  // 走路相位：依實際移動距離推進（兩倍體型，步幅也兩倍）。
  const moved = Math.hypot(enemy.x - (enemy.lastX ?? enemy.x), enemy.y - (enemy.lastY ?? enemy.y));
  enemy.lastX = enemy.x; enemy.lastY = enemy.y;
  h.x = enemy.x; h.y = enemy.y; h.angle = enemy.angle; h.attackAngle = enemy.angle; h.poseClock = enemy.idleClock || 0;
  h.flash = enemy.flash; h.attack = 0; h.activeWeapon = null; h.walking = false; h.gait = "walk";
  const clip = move && rogueClips[move.name];
  if (clip) {
    const key = move.key, frame = meilingMoveFrame(move, enemy);
    if (clip.ride && clip.ride.includes(key)) {
      h.walking = true; h.gait = "ride"; h.stridePhase = ((h.stridePhase || 0) + moved / 80 + 0.01) % 1;
    } else {
      const [a, b] = clip.ranges[key], u = frame ? Math.min(1, frame.local / frame.span) : 1;
      const T = TenshiRogue.total(clip.anim), ms = a + (b - a) * u;
      h.activeWeapon = { id: clip.weapon }; h.attackDuration = T / 1000; h.attack = Math.max(1e-4, (T - ms) / 1000);
      if (clip.anim === "ridesword") { h.walking = true; h.gait = "ride"; }
    }
  } else if (enemy.walking) {
    h.walking = true; h.stridePhase = ((h.stridePhase || 0) + moved / 96) % 1;
  }
  const downed = enemy.downed > 0;
  TenshiRogue.setAlpha(downed ? Math.max(0.15, enemy.downed / 1.15) : 1);
  TenshiRogue.drawHero(ctx, h, x, y + (downed ? Math.round((1 - enemy.downed / 1.15) * 6) : 0), rogueScale);
  TenshiRogue.setAlpha(1);
}
function drawRogueFx(left, top, layer) {
  for (const fx of rogueFx) {
    const t = fx.age;
    if (t < 0) continue;
    if (layer === "under" && fx.kind === "keystone") {
      const x = fx.x - left, y = fx.y - top, k = Math.min(1, t / fx.fall);
      ctx.save();
      ctx.globalAlpha = 0.18 + 0.32 * k;
      ctx.fillStyle = "#ff4a5a";
      ctx.beginPath(); ctx.ellipse(x, y, fx.radius * k, fx.radius * 0.7 * k, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.85; ctx.strokeStyle = Math.floor(t * 10) % 2 ? "#fff0a8" : "#ff6f6f"; ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.ellipse(x, y, fx.radius, fx.radius * 0.7, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (layer === "under" && fx.kind === "sector") {
      const e = fx.enemy, x = e.x - left, y = e.y - top, k = Math.min(1, t / fx.life);
      ctx.save();
      ctx.translate(x, y); ctx.scale(1, 0.7);
      ctx.globalAlpha = 0.14 + 0.22 * k; ctx.fillStyle = "#ff8a3d";
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, fx.range * k, e.angle - fx.half, e.angle + fx.half); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.8; ctx.strokeStyle = "#ffd36b"; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, fx.range, e.angle - fx.half, e.angle + fx.half); ctx.closePath(); ctx.stroke();
      ctx.restore();
    }
    if (layer === "over" && fx.kind === "keystone") {
      const fallTime = 0.32;
      TenshiRogue.drawFalling({ rogue: true, x: fx.x, y: fx.y, age: t - (fx.fall - fallTime), fallTime, scale: fx.scale, landed: false }, left, top);
    }
    if (layer === "over" && fx.kind === "crescent") {
      const s = fx.sweep;
      TenshiRogue.drawCrescent(ctx, s, s.x - left, s.y - top, Math.min(1, 1 - s.life / s.duration));
    }
    if (layer === "over" && fx.kind === "gather") {
      const x = fx.x - left, y = fx.y - top - 60, k = t / fx.life;
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + t * 4, r = 50 * (1 - k);
        ctx.fillStyle = roguePalette[i % roguePalette.length];
        ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.6), 2, 2);
      }
      ctx.restore();
    }
  }
}

// ---- 有頂天地圖 ----
const skyBake = { canvas: null, x0: -704, y0: -340, w: 1408, h: 1750 };
const skyLagoons = [[-310, 780, 120, 78], [300, 470, 104, 66], [-250, 250, 80, 52], [330, 1040, 86, 56]];
function skyPathX(wy) { return 70 * Math.sin(wy / 230) + 24 * Math.sin(wy / 80 + 0.7); }
function skyEdgeNoise(wx, wy) { return 0.5 + 0.3 * Math.sin(wx / 47 + wy / 91) + 0.2 * Math.sin(wx / 23 - wy / 37 + 1.7); }
// 地面分區：0 天界草地、1 石板小徑、2 小徑邊、3 山頂要石廣場、4 雲海、5 浮岩崖邊
// 雲海上的小浮島（純裝飾，多在場地外）。
const skyIslets = [[-650, 300, 44, 22], [655, 700, 52, 26], [-660, 1080, 38, 20], [630, 140, 30, 15], [-90, -70, 70, 24], [200, -120, 34, 14], [660, 1240, 40, 18], [-640, 640, 26, 12], [-300, 1380, 46, 18]];
function skyZone(wx, wy) {
  for (const [cx, cy, rx, ry] of skyIslets) {
    const d = Math.hypot((wx - cx) / rx, (wy - cy) / ry) - 0.1 * skyEdgeNoise(wx * 2, wy * 2);
    if (d < 0.82) return 0;
    if (d < 1) return 5;
  }
  if (wx < arena.left || wx >= arena.right || wy < arena.top || wy >= arena.bottom) return 4;
  const e = Math.min(wx - arena.left, arena.right - wx, wy - arena.top + 10, arena.bottom - wy), n = skyEdgeNoise(wx, wy);
  if (e < 26 + 34 * n) return 4;
  if (e < 36 + 34 * n) return 5;
  for (const [cx, cy, rx, ry] of skyLagoons) {
    const d = Math.hypot((wx - cx) / rx, (wy - cy) / ry) - 0.12 * skyEdgeNoise(wy, wx);
    if (d < 0.86) return 4;
    if (d < 1) return 5;
  }
  if (Math.hypot(wx, (wy - 250) * 1.2) < 135) return 3;
  const off = Math.abs(wx - skyPathX(wy));
  if (wy > 250 && off < 18) return 1;
  if (wy > 250 && off < 23) return 2;
  return 0;
}
function skyClear(x, y) {
  return skyZone(x, y) === 0 && Math.abs(x - skyPathX(y)) > 34 && Math.hypot(x, (y - 250) * 1.2) > 150 && Math.hypot(x, y - 1180) > 60 &&
    skyZone(x, y - 14) === 0 && skyZone(x - 12, y) === 0 && skyZone(x + 12, y) === 0;
}
function bakeSkyGround() {
  const { x0, y0, w, h } = skyBake;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  const img = g.createImageData(w, h), d = img.data;
  const n16 = mapNoise(16, 61), n64 = mapNoise(64, 63), n6 = mapNoise(6, 67), n28 = mapNoise(28, 69);
  const zones = new Uint8Array(w * h);
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) zones[py * w + px] = skyZone(px + x0, py + y0);
  for (let py = 0; py < h; py++) {
    const wy = py + y0;
    for (let px = 0; px < w; px++) {
      const wx = px + x0, hv = mapHash(wx, wy, 13);
      let zone = zones[py * w + px], drop = 0;
      if (zone === 4) {
        // 島的下緣：雲層上方若是島，畫出岩壁厚度（浮在雲上的感覺）。
        for (let k = 1; k <= 18; k++) { const q = py - k; if (q < 0) break; const z = zones[q * w + px]; if (z !== 4) { drop = k; break; } }
        if (drop) zone = 6;
      }
      const n = n16(px, py) * 0.55 + n64(px, py) * 0.45;
      let r, gg, b;
      if (zone === 4) {
        // 雲海：白到淡紫的雲層，帶一點彩虹色暈。
        const m = n28(px, py) * 0.6 + n6(px, py) * 0.4, band = Math.sin((wx + wy) / 160 + m * 2);
        const v = 0.7 + 0.3 * m;
        r = 200 + 52 * v; gg = 200 + 48 * v; b = 228 + 27 * v;
        if (band > 0.8) { r += 6; gg -= 4; b -= 10; } else if (band < -0.84) { r -= 8; gg += 3; b += 2; }
        if (m < 0.5) { const k = (0.5 - m) * 2; r -= 34 * k; gg -= 30 * k; b -= 8 * k; }
      } else if (zone === 6) {
        // 岩壁：上亮下暗的地層，底部融進雲裡。
        const strata = Math.floor((wy + Math.floor(mapHash(Math.floor(wx / 6), 0, 81) * 4)) / 4) % 3;
        const t = drop / 18;
        r = 136 - 50 * t + 10 * n - strata * 6; gg = 118 - 46 * t + 10 * n - strata * 6; b = 150 - 30 * t + 10 * n - strata * 4;
        if (mapHash(Math.floor(wx / 2), Math.floor(wy / 5), 83) > 0.93) { r -= 18; gg -= 18; b -= 12; }
        if (t > 0.72) { const f = (t - 0.72) / 0.28; r += (226 - r) * f * 0.8; gg += (222 - gg) * f * 0.8; b += (240 - b) * f * 0.8; }
      } else if (zone === 5) {
        // 浮岩崖邊：淡紫灰岩，帶垂直裂紋。
        const crack = mapHash(Math.floor(wx / 3), Math.floor(wy / 9), 17);
        r = 118 + 34 * n; gg = 104 + 30 * n; b = 132 + 30 * n;
        if (crack > 0.9) { r -= 30; gg -= 28; b -= 24; } else if (hv > 0.9) { r += 26; gg += 24; b += 22; }
      } else if (zone === 3) {
        // 山頂廣場：要石般的灰白石磚。
        const tx = ((wx % 20) + 20) % 20, ty = (((wy + (Math.floor(wx / 20) % 2) * 10) % 20) + 20) % 20;
        const tile = mapHash(Math.floor(wx / 20), Math.floor((wy + (Math.floor(wx / 20) % 2) * 10) / 20), 19);
        r = 186 + 18 * n + 14 * tile; gg = 178 + 16 * n + 12 * tile; b = 192 + 16 * n + 10 * tile;
        if (tx === 0 || ty === 0) { r -= 46; gg -= 46; b -= 36; }
        else if (tx === 1 || ty === 1) { r += 12; gg += 12; b += 12; }
      } else if (zone === 1 || zone === 2) {
        const tile = mapHash(Math.floor(wx / 9), Math.floor(wy / 7), 23);
        r = 170 + 20 * n + 18 * tile; gg = 160 + 18 * n + 14 * tile; b = 170 + 14 * n + 12 * tile;
        if (zone === 2) { r = 120 + 20 * n; gg = 160 + 22 * n; b = 120 + 12 * n; }
        else if (((wx + 900) % 9) === 0 || ((wy + 900) % 7) === 0) { r -= 34; gg -= 34; b -= 26; }
      } else {
        // 天界草地：薄荷綠草，散落粉、紫、黃小花與淡色岩面。
        const m = n6(px, py);
        r = 116 + 30 * n + 8 * m; gg = 170 + 30 * n + 8 * m; b = 128 + 18 * n;
        const rock = n64(px, py);
        if (rock > 0.8) { r = 176 + 24 * n + 10 * m; gg = 170 + 22 * n + 8 * m; b = 186 + 20 * n; if (rock < 0.815) { r -= 30; gg -= 30; b -= 20; } else if (hv > 0.9) { r -= 22; gg -= 22; b -= 16; } }
        if (hv > 0.992) { r = 255; gg = 168; b = 196; }
        else if (hv > 0.986) { r = 206; gg = 172; b = 246; }
        else if (hv > 0.981) { r = 250; gg = 232; b = 140; }
        else if (hv < 0.05) { r -= 18; gg -= 22; b -= 10; }
      }
      const i = (py * w + px) * 4;
      d[i] = Math.max(0, Math.min(255, r)); d[i + 1] = Math.max(0, Math.min(255, gg)); d[i + 2] = Math.max(0, Math.min(255, b)); d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // 崖邊陰影：雲海一側的岩壁下緣加深，讓島看起來浮在雲上。
  return c;
}
function drawSkyGround(left, top) {
  if (!skyBake.canvas) skyBake.canvas = bakeSkyGround();
  ctx.fillStyle = "#e8e6f6";
  ctx.fillRect(0, 0, width, height);
  const sx = left - skyBake.x0, sy = top - skyBake.y0;
  const ax = Math.max(0, sx), ay = Math.max(0, sy);
  const bx = Math.min(skyBake.w, sx + width), by = Math.min(skyBake.h, sy + height);
  if (bx > ax && by > ay) ctx.drawImage(skyBake.canvas, ax, ay, bx - ax, by - ay, ax - sx, ay - sy, bx - ax, by - ay);
  // 山頂廣場中央的大要石注連繩圈（地面裝飾）。
  const cx = -left, cy = 250 - top;
  if (cx > -120 && cx < width + 120 && cy > -100 && cy < height + 100) {
    ctx.save();
    ctx.strokeStyle = "#c9a35a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy, 62, 40, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#7d5f2e"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(cx, cy, 64, 42, 0, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, x = cx + Math.cos(a) * 62, y = cy + Math.sin(a) * 40;
      rect(x - 1, y, 3, 2, "#fffaf0"); rect(x, y + 2, 2, 2, "#fffaf0"); rect(x - 1, y + 4, 2, 2, "#e8e2d8");
    }
    ctx.restore();
  }
}
const skyPillars = [[-150, 190], [150, 190], [-128, 352], [128, 352], [0, 118]];
function addSkyProps(left, top, draws) {
  for (const [wx, wy] of skyPillars) {
    const x = wx - left, y = wy - top;
    if (x < -40 || x > width + 40 || y < -60 || y > height + 60) continue;
    draws.push({ y: wy, draw: () => drawSkyPillar(x, y, wx) });
  }
}
function drawSkyPillar(x, y, seed) {
  // 浮空的大要石：注連繩＋紙垂，上下緩慢浮動。
  const bob = Math.round(Math.sin(elapsed * 1.2 + seed) * 2.5), top = y - 44 + bob;
  ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = "#3a2f4a"; ctx.beginPath(); ctx.ellipse(x, y, 12, 4, 0, 0, 7); ctx.fill(); ctx.restore();
  rect(x - 9, top, 19, 34, "#8f8696"); rect(x - 9, top, 19, 3, "#c4bccb"); rect(x + 7, top + 3, 3, 30, "#6d6478"); rect(x - 9, top + 31, 19, 3, "#5e566a");
  rect(x - 7, top + 6, 2, 8, "#a49cab"); rect(x + 2, top + 18, 3, 2, "#766d80");
  rect(x - 10, top + 11, 21, 3, "#c9a35a"); rect(x - 10, top + 14, 21, 1, "#7d5f2e");
  for (const ox of [-6, 0, 6]) { rect(x + ox - 1, top + 15, 3, 3, "#fffaf0"); rect(x + ox, top + 18, 3, 3, "#fffaf0"); rect(x + ox - 1, top + 21, 3, 2, "#e8e2d8"); }
}
// 道具：0 桃樹（可砍，4 下）、1 桃子灌木（1 下）、2 浮空小岩、3 小要石（注連繩）、4 雲絮
function skyScenery(prop, x, y) {
  const hp = plantHealth.get(prop.id) ?? prop.maxHp;
  const sway = Math.sin(elapsed * 1.1 + prop.x * 0.05);
  if (prop.kind === 0) {
    if (!hp) { rect(x - 4, y - 4, 9, 4, "#6b4a3a"); rect(x - 3, y - 5, 7, 1, "#c9a07a"); return; }
    rect(x - 2, y - 16, 5, 16, "#6b4a3a"); rect(x - 1, y - 16, 2, 16, "#8a6448");
    rect(x - 6, y - 14, 4, 2, "#6b4a3a"); rect(x + 3, y - 18, 4, 2, "#6b4a3a");
    const cx = x + sway * 0.8, cy = y - 26;
    const blobs = [[-9, 2, 9], [8, 1, 9], [0, -5, 11], [-4, 6, 8], [5, 6, 8]];
    for (const [ox, oy, r] of blobs) { ctx.fillStyle = "#3f7a46"; ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy + 1, r, r * 0.75, 0, 0, 7); ctx.fill(); }
    for (const [ox, oy, r] of blobs) { ctx.fillStyle = "#62a85a"; ctx.beginPath(); ctx.ellipse(cx + ox - 1, cy + oy - 1, r - 2, (r - 2) * 0.75, 0, 0, 7); ctx.fill(); }
    for (let i = 0; i < 7; i++) {
      const fx = cx + Math.round(mapHash(prop.x, i, 31) * 22 - 11), fy = cy + Math.round(mapHash(prop.y, i, 33) * 14 - 8);
      if (i < 4) { rect(fx, fy, 3, 3, "#ff9f7a"); rect(fx, fy, 1, 1, "#ffe0c8"); rect(fx + 1, fy + 2, 2, 1, "#e0685a"); }
      else rect(fx, fy, 2, 2, "#ffc8d8");
    }
    if (hp < prop.maxHp) rect(x - 2, y - 9, 5, 2, "#e8c8a0");
  } else if (prop.kind === 1) {
    if (!hp) { rect(x - 3, y - 2, 6, 2, "#4f7a45"); return; }
    rect(x - 6, y - 7, 12, 7, "#3f7a46"); rect(x - 5, y - 9, 10, 4, "#62a85a");
    rect(x - 3, y - 6, 3, 3, "#ff9f7a"); rect(x - 3, y - 6, 1, 1, "#ffe0c8");
    rect(x + 2, y - 8, 3, 3, "#ffb08a");
  } else if (prop.kind === 2) {
    const bob = Math.round(Math.sin(elapsed * 1.6 + prop.x) * 2), ry = y - 16 + bob;
    ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = "#3a2f4a"; ctx.beginPath(); ctx.ellipse(x, y, 8, 2.5, 0, 0, 7); ctx.fill(); ctx.restore();
    rect(x - 7, ry - 3, 14, 5, "#8a7f9a"); rect(x - 5, ry + 2, 10, 3, "#6d627c"); rect(x - 3, ry + 5, 5, 2, "#564c66");
    rect(x - 6, ry - 5, 12, 3, "#6fb05a"); rect(x - 4, ry - 6, 6, 1, "#9ad06e");
  } else if (prop.kind === 3) {
    rect(x - 6, y - 1, 13, 3, "#3a2f4a");
    rect(x - 5, y - 18, 11, 18, "#8f8696"); rect(x - 5, y - 18, 11, 2, "#b9b0c0"); rect(x + 4, y - 16, 2, 15, "#6d6478");
    rect(x - 6, y - 12, 13, 2, "#c9a35a"); rect(x - 6, y - 10, 13, 1, "#7d5f2e");
    rect(x - 3, y - 10, 2, 3, "#fffaf0"); rect(x - 2, y - 7, 2, 2, "#fffaf0"); rect(x + 2, y - 10, 2, 3, "#fffaf0"); rect(x + 3, y - 7, 2, 2, "#fffaf0");
  } else {
    const drift = Math.sin(elapsed * 0.7 + prop.y) * 2;
    ctx.save(); ctx.globalAlpha = 0.85;
    ctx.fillStyle = "#f4f2ff";
    ctx.beginPath(); ctx.ellipse(x + drift, y - 3, 9, 4, 0, 0, 7); ctx.ellipse(x - 6 + drift, y - 2, 6, 3, 0, 0, 7); ctx.ellipse(x + 7 + drift, y - 2, 5, 3, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#d8d2f0"; ctx.fillRect(Math.round(x - 9 + drift), Math.round(y - 1), 18, 1);
    ctx.restore();
  }
}
function drawSkyShadows(left, top) {
  ctx.save();
  ctx.fillStyle = "rgba(40,30,70,0.22)";
  ctx.beginPath();
  for (let cy = Math.floor((top - 26) / chunkSize); cy <= Math.floor((top + height + 26) / chunkSize); cy++) {
    for (let cx = Math.floor((left - 40) / chunkSize); cx <= Math.floor((left + width + 26) / chunkSize); cx++) {
      for (const prop of chunk(cx, cy)) {
        const x = prop.x - left, y = prop.y - top;
        if (x < -40 || x > width + 40 || y < -10 || y > height + 10 || prop.kind === 2 || prop.kind === 4) continue;
        const hp = plantHealth.get(prop.id) ?? prop.maxHp;
        // 天界陽光高掛：影子短，略往西北偏。
        const [dx, rx, ry] = prop.kind === 0 && hp ? [-3, 15, 4] : prop.kind === 3 ? [-2, 8, 2.5] : [-1, 6, 2];
        ctx.moveTo(x + dx + rx, y);
        ctx.ellipse(x + dx, y, rx, ry, 0, 0, Math.PI * 2);
      }
    }
  }
  ctx.fill();
  ctx.restore();
}
const skyLight = { cloud: null, glow: null, vignette: null, vw: 0, vh: 0 };
function drawSkyLight(left, top) {
  if (!skyLight.cloud) { skyLight.cloud = mapLightSprite(70, 60, 110, 0.5); skyLight.glow = mapLightSprite(255, 246, 220, 0.45); }
  if (skyLight.vw !== width || skyLight.vh !== height) {
    const v = document.createElement("canvas");
    v.width = width; v.height = height;
    const x = v.getContext("2d");
    const gr = x.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.42, width / 2, height / 2, Math.hypot(width, height) * 0.6);
    gr.addColorStop(0, "rgba(120,110,190,0)");
    gr.addColorStop(1, "rgba(120,110,190,0.28)");
    x.fillStyle = gr; x.fillRect(0, 0, width, height);
    skyLight.vignette = v; skyLight.vw = width; skyLight.vh = height;
  }
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  // 飄過的雲影。
  ctx.globalCompositeOperation = "multiply";
  for (let i = 0; i < 7; i++) {
    const wx = ((i * 331 + elapsed * (7 + i)) % 1500 + 1500) % 1500 - 750;
    const wy = 60 + ((i * 197) % 1260);
    const sx = wx - left, sy = wy - top;
    if (sx < -200 || sx > width + 200 || sy < -80 || sy > height + 80) continue;
    ctx.globalAlpha = 0.16;
    ctx.drawImage(skyLight.cloud, sx - 160, sy - 50, 320, 100);
  }
  // 彩虹：掛在北方雲海上空的大弧（世界座標固定）。
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = 0.16;
  const rcx = -left + 60, rcy = -40 - top;
  const bands = ["#ff6f6f", "#ffb35c", "#ffe27a", "#8fe08a", "#7fc8ff", "#8a8aff", "#c58bff"];
  ctx.lineWidth = 4;
  bands.forEach((c, i) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(rcx, rcy + 300, 380 - i * 4, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke(); });
  // 天界的柔光。
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.18;
  ctx.drawImage(skyLight.glow, width * 0.55, -height * 0.4, width * 0.8, height * 0.9);
  // 飄落的桃花瓣。
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 0.9;
  for (let i = 0; i < 16; i++) {
    const fx = ((mapHash(i, 1, 71) * width + elapsed * (8 + i % 5) * (i % 2 ? 1 : -1)) % width + width) % width;
    const fy = ((mapHash(i, 2, 73) * height + elapsed * (10 + i % 7)) % height + height) % height;
    const flip = Math.sin(elapsed * 3 + i) > 0;
    rect(fx, fy, flip ? 2 : 1, flip ? 1 : 2, i % 3 ? "#ffc8d8" : "#ffe6ee");
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(skyLight.vignette, 0, 0, width, height);
  ctx.restore();
}
// ===== 第三關區塊結束 =====
const quickStageNo = Math.max(1, Math.round(Number(query?.get("stage")) || 1));
// 試玩：?route=tenshi&stage=2 直接進第二關；再加 &boss=1 約四秒後帝登場，&boss=2 約四秒後鈴仙登場。
function quickEnterStage(index) {
  // 當作第一關兩隻 BOSS 都打過：等級 8、拿到獎勵武器、武器 5 級（&lv 另有指定時以 &lv 為準）。
  hero.level = Math.max(hero.level, 8);
  grantWeapon(fighters[hero.character]?.reward);
  if (!query.has("lv")) for (const weapon of hero.weapons) weapon.level = Math.max(weapon.level, 5);
  enterStage(index);
  if (!query.has("boss")) return;
  if (Number(query.get("boss")) === 2) { routeStage = bossesCleared = 1; nextBossAt = elapsed + 4; }
  else stageStart = elapsed - currentStage().firstAt + 4;
}


function openingTalk() {
  const id = hero.character;
  // 咲夜、天子的第一句沿用頭像；美鈴開場直接用翻白眼的 D。
  return { lines: fighters[id].intro.map(([face, text], i) => [id, i === 0 && face !== "D" ? "P" : face, text]), index: 0,
    onEnd() {
      rememberWeapon(hero.weapons[0]);
      spawn(waveStats(0), true, true);
      setMode("play");
    } };
}

function routeBoss(stage) {
  return stageBosses()[stage % 2];
}

function summonRouteBoss(stage) {
  const kit = routeBoss(stage);
  spawnGateBoss(kit, stage);
  const talk = stageTalk(kit);
  if (talk && !quickNoTalk && mode === "play") {
    prepareCine(talk);
    dialogue = { lines: talk, index: 0, onEnd: () => { endCine(); setMode("play"); } };
    setMode("intro");
  }
}

// ===== 美鈴可操作時的動作欄位（不寫進 spritePoses.characters，原本的咲夜／天子測試不受影響）=====
function heroClips(id) {
  if (id === "reisen") return reisenPoses.clips;
  if (spritePoses.characters[id]) return spritePoses.characters[id];
  if (id !== "meiling" || !meilingSpec) return null;
  const c = meilingSpec.clips;
  return { rainbowKick: c.kick, tetsuzan: c.dash, qiOrb: c.orb, bolt: c.orb, ultSpin: c.rainbow, hurt: c.hurt };
}

function updateHeroDash(dt) {
  const dash = hero.dash;
  if (!dash) return;
  // 鉄山靠：貼地衝刺，沿途撞開敵人，終點炸出一圈衝擊。
  const step = Math.min(dash.left, dash.speed * dt);
  hero.x += Math.cos(dash.angle) * step;
  hero.y += Math.sin(dash.angle) * step;
  clampPosition(hero);
  dash.left -= step;
  hero.guard = Math.max(hero.guard, 0.1);
  if ((dash.trail = (dash.trail ?? 0) - dt) <= 0) {
    sparks.push({ x: hero.x, y: hero.y + 4, dx: -Math.cos(dash.angle) * 40, dy: -Math.sin(dash.angle) * 40, life: 0.22, color: "#ffb48a" });
    dash.trail = 0.02;
  }
  for (const enemy of enemies) {
    if (enemy.hp <= 0 || dash.hit.has(enemy) || Math.hypot(enemy.x - hero.x, enemy.y - hero.y) > (enemy.gateBoss ? 30 : 16)) continue;
    dash.hit.add(enemy);
    hitEnemy(enemy, dash.damage);
  }
  if (dash.left > 0) return;
  hero.dash = null;
  const x = hero.x + Math.cos(dash.angle) * 10, y = hero.y + Math.sin(dash.angle) * 6;
  const radius = 34 + dash.level * 2;
  for (const enemy of enemies) {
    if (enemy.hp > 0 && Math.hypot(enemy.x - x, enemy.y - y) <= radius + (enemy.gateBoss ? 18 : 0)) hitEnemy(enemy, dash.damage + 1);
  }
  for (const plant of nearbyPlants(x, y, radius)) hitPlant(plant, dash.damage);
  meilingFx.push({ kind: "impact", x, y, age: 0, life: 0.34 });
  meilingFx.push({ kind: "label", text: "鉄山靠", x, y: y - 40, age: 0, life: 0.7 });
  screenShake = Math.max(screenShake, 0.12);
  sfx("punch");
}

function explodeOrb(k) {
  // 星脈弾在射程盡頭炸開。
  const radius = 30 + k.level * 2;
  for (const enemy of enemies) {
    if (enemy.hp > 0 && Math.hypot(enemy.x - k.x, enemy.y - k.y) <= radius + (enemy.gateBoss ? 20 : 0)) hitEnemy(enemy, k.damage);
  }
  for (const plant of nearbyPlants(k.x, k.y, radius)) hitPlant(plant, k.damage);
  meilingFx.push({ kind: "impact", x: k.x, y: k.y + 10, age: 0, life: 0.3 });
  burst(k.x, k.y, "#c8f0ff");
  sfx("explode");
}

function drawSweepGlow(sweep, x, y, progress) {
  // 參考影片：咲夜的刀光外圈帶藍色輝光與星點，天子的劍氣是白熱核心外包橘焰。
  const { range, angle, halfArc, style } = sweep;
  const fade = Math.max(0, 1 - progress);
  const seed = sweep.seed ?? 0.37;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = "lighter";
  if (style === "flame") {
    const glow = ctx.createRadialGradient(0, 0, range * 0.2, 0, 0, range);
    glow.addColorStop(0, `rgba(255,200,120,${0.32 * fade})`);
    glow.addColorStop(0.7, `rgba(255,90,40,${0.2 * fade})`);
    glow.addColorStop(1, "rgba(255,40,30,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    if (halfArc < Math.PI) ctx.moveTo(0, 0);
    ctx.arc(0, 0, range, angle - halfArc, angle + halfArc);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 10; i++) {
      const a = angle - halfArc + 2 * halfArc * ((i * 0.618 + seed) % 1);
      const r = range * Math.min(0.96, 0.62 + 0.28 * progress + ((i * 0.37) % 0.2) * 0.4);
      ctx.fillStyle = i % 3 ? `rgba(255,170,70,${fade})` : `rgba(255,245,200,${fade})`;
      ctx.fillRect(Math.round(Math.cos(a) * r - 1), Math.round(Math.sin(a) * r - 1), 2, 2);
    }
  } else {
    const palette = style === "rainbow" ? meilingRainbow : ["#5f8fff", "#8fc4ff", "#cfe8ff"];
    ctx.lineWidth = 4;
    ctx.strokeStyle = style === "rainbow" ? `rgba(255,190,230,${0.35 * fade})` : `rgba(80,140,255,${0.45 * fade})`;
    ctx.beginPath();
    ctx.arc(0, 0, range * 0.98, angle - halfArc, angle - halfArc + 2 * halfArc * Math.min(1, 0.16 + progress * 2.9));
    ctx.stroke();
    // 刀光尾端的十字星點。
    for (let i = 0; i < 6; i++) {
      const t = (i * 0.618 + seed) % 1;
      const a = angle - halfArc + 2 * halfArc * t * Math.min(1, 0.16 + progress * 2.9);
      const r = range * (0.7 + 0.3 * ((i * 0.43 + seed) % 1));
      const sx = Math.round(Math.cos(a) * r), sy = Math.round(Math.sin(a) * r);
      const size = 1 + ((i + Math.floor(progress * 8)) % 3);
      ctx.fillStyle = palette[i % palette.length];
      ctx.globalAlpha = fade;
      ctx.fillRect(sx - size, sy, size * 2 + 1, 1);
      ctx.fillRect(sx, sy - size, 1, size * 2 + 1);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(sx, sy, 1, 1);
    }
  }
  ctx.restore();
}

// ?hitbox：青色虛線＝主角揮劍的真實判定（淡線是下一刀的半徑），洋紅＝BOSS 揮劍判定，黃點＝敵人判定點，白點＝主角。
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

function drawTimeStop(left, top) {
  // 時間停止：整個世界褪成灰階並帶一點冷色，施術者（咲夜）保留原色，畫面中央浮出錶盤。
  const stop = hero.frozen > 0 ? hero.frozen : bossStop;
  const fade = Math.min(1, stop * 3, (hero.frozen > 0 ? 4 - hero.frozen : 1.25 - bossStop) * 6 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  ctx.globalCompositeOperation = "saturation";
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#7f9bd822";
  ctx.fillRect(0, 0, width, height);
  const cx = width / 2, cy = height / 2, r = Math.min(width, height) * 0.42;
  ctx.globalAlpha = Math.max(0, fade) * 0.35;
  ctx.strokeStyle = "#e8f3ff";
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r - 6, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
    ctx.lineTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6)); ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  if (hero.frozen > 0) runner(hero.x - left, hero.y - top);
  else if (gateBoss) drawGateBoss(gateBoss, gateBoss.x - left, gateBoss.y - top);
  ctx.restore();
}

function drawGateBossFallback(enemy, x, y) {

  if ((enemy.downed > 0 && Math.floor(enemy.downed * 20) % 2 === 0) ||
      (enemy.flash > 0 && Math.floor(enemy.flash * 32) % 2 === 0)) return;
  const falling = enemy.downed > 0;
  const lift = falling ? 18 : 0;
  rect(x - 19, y - 2, 38, 6, "#201824");
  rect(x - 15, y - 25 + lift, 30, 22 - lift / 2, "#29464a");
  rect(x - 13, y - 26 + lift, 26, 16, "#4e8880");
  rect(x - 16, y - 49 + lift, 32, 23, "#763247");
  rect(x - 11, y - 45 + lift, 22, 16, "#f0ba9c");
  rect(x - 15, y - 50 + lift, 30, 6, "#af5563");
  rect(x - 7, y - 40 + lift, 3, 3, "#432938");
  rect(x + 4, y - 40 + lift, 3, 3, "#432938");
  rect(x - 18, y - 26 + lift, 6, 10, "#efba97");
  rect(x + 12, y - 26 + lift, 6, 10, "#efba97");
  if (enemy.volley < 0.45 && !falling) {
    ctx.strokeStyle = "#ffab83";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y - 17, 23, 0, 2 * Math.PI);
    ctx.stroke();
  }
}

function updateBlink(dt) {
  const drop = hero.eyeDrop;
  if (drop) {
    drop.age += dt;
    if (drop.age >= 0.68) hero.eyeDrop = null;
  }
  if (hero.walking || hero.attack > 0) {
    hero.blinkTime = -2.3;
    return;
  }
  const before = hero.blinkTime;
  hero.blinkTime += dt;
  if (before < 0.1 && hero.blinkTime >= 0.1 && Math.sin(hero.angle) > -0.4) {
    const side = Math.cos(hero.angle) < -0.4 ? -1 : 1;
    hero.eyeDrop = { x: hero.x + side*5, y: hero.y - 34, side, age: 0 };
  }
  if (hero.blinkTime >= 0.85) hero.blinkTime = -2.3;
}

function drawEyeDrop(left, top) {
  const drop = hero.eyeDrop;
  const icon = fighters[hero.character].eyeDrop;
  if (!drop || !icon.naturalWidth) return;
  const t = drop.age / 0.68;
  const size = Math.max(2, Math.round(6 * Math.min(1, (1-t)*2.6)));
  const x = Math.round(drop.x - left + drop.side*(2+7*t) - size/2);
  const y = Math.round(drop.y - top + 13*t*t - size/2);
  ctx.drawImage(icon, x, y, size, size);
}

// ===== 紅魔館前庭・曙光地圖（2026-11-24）=====
// 構想參考 Torchlight Depths（kevin_t_ngo，100 KB 單檔 WebGL 地城）：靜態場景＋低解析光照圖＋暖色點光源＋霧與暗角。
// 原作沒有授權條款，所以這裡完全自行以 Canvas 2D 重寫，沒有複製任何原始碼。
// 地面一次烘焙成一張畫布（不需額外圖檔）；每格只畫 1/4 解析度的光照圖再以 multiply 疊上。
// 網址加 ?oldmap 可切回舊地圖對照。
const classicMap = Boolean(query?.has("oldmap"));
const mapBake = { canvas: null, x0: -704, y0: -340, w: 1408, h: 1750 };
const mapLamps = [];
for (const y of [130, 310, 490, 890, 1070, 1250]) for (const x of [-62, 62]) mapLamps.push({ x, y, p: mapLamps.length * 2.39 });
for (const x of [-112, 112]) mapLamps.push({ x, y: 700, p: x * 0.37 });
const mapWindows = [];
const mapGateLamps = [{ x: -66, y: -25, p: 0.4 }, { x: 62, y: -25, p: 3.1 }];

function mapHash(x, y, s = 0) {
  let v = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s, 1442695041);
  v = Math.imul(v ^ (v >>> 13), 1274126177);
  return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
}

function mapNoise(step, salt) {
  const gw = Math.ceil(mapBake.w / step) + 2, gh = Math.ceil(mapBake.h / step) + 2;
  const grid = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) grid[j * gw + i] = mapHash(i, j, salt);
  return (px, py) => {
    const fx = px / step, fy = py / step, i = fx | 0, j = fy | 0;
    const tx = fx - i, ty = fy - j, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = grid[j * gw + i], b = grid[j * gw + i + 1], c = grid[(j + 1) * gw + i], d = grid[(j + 1) * gw + i + 1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

// 地面分區：0 草地、1 石板路、2 路緣石、3 玫瑰花圃、4 林地、5 紅磚牆、6 屋頂、7 噴水池水面、8 池緣
function mapZone(wx, wy) {
  if (wy < -70) {
    if (Math.abs(wx) <= 420 && wy >= -300) return 5;
    if (Math.abs(wx) <= 46 && wy >= -340) return 5;
    if (Math.abs(wx) <= 430 && wy >= -318) return 6;
    return 4;
  }
  if (wx < arena.left || wx >= arena.right || wy >= arena.bottom) return 4;
  if (wy < 0) return 1;
  const dx = wx, dy = wy - 700, r = Math.hypot(dx, dy);
  if (r < 26) return 7;
  if (r < 32) return 8;
  if (r < 96) {
    if (r >= 46 && r < 58 && Math.abs(dx) > 16 && Math.abs(dy) > 16) return 3;
    return r >= 93 ? 2 : 1;
  }
  const half = wy < 56 ? 104 : wy < 96 ? 104 - (wy - 56) * 1.7 : 36;
  const ax = Math.abs(wx);
  if (ax < half - 3) return 1;
  if (ax < half) return 2;
  if (wy > 112 && wy < 1306 && Math.abs(wy - 700) > 112 && ((wy + 30) % 180) > 22 && ax >= half + 2 && ax < half + 10) return 3;
  return 0;
}

function bakeMansionGround() {
  const { x0, y0, w, h } = mapBake;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  const img = g.createImageData(w, h), d = img.data;
  const n16 = mapNoise(16, 7), n64 = mapNoise(64, 11), n6 = mapNoise(6, 13);
  for (let py = 0; py < h; py++) {
    const wy = py + y0;
    for (let px = 0; px < w; px++) {
      const wx = px + x0, zone = mapZone(wx, wy);
      const hv = mapHash(wx, wy, 1);
      let r, gg, b;
      if (zone === 0) {
        // 修剪過的草坪：兩層雜訊＋割草條紋＋草尖亮點與零星小花。
        const n = n16(px, py) * 0.55 + n64(px, py) * 0.45;
        const stripe = (Math.floor((wx + 2000) / 40) & 1) ? 7 : -3;
        r = 44 + 40 * n; gg = 92 + 52 * n + stripe; b = 40 + 22 * n;
        if (hv > 0.9) { r += 16; gg += 24; b += 6; }
        else if (hv < 0.1) { r -= 12; gg -= 18; b -= 8; }
        const f = mapHash(wx >> 1, wy >> 1, 5);
        if (f > 0.9978) { if (f > 0.9992) { r = 236; gg = 226; b = 214; } else { r = 236; gg = 206; b = 96; } }
      } else if (zone === 1 || zone === 2 || zone === 8) {
        // 石板：8 px 一列、12 px 一塊，錯縫排列；縫裡偶有青苔。
        const big = zone !== 1 ? 4 : 12;
        const row = Math.floor(wy / (zone === 1 ? 8 : 4)), off = (row & 1) * (big >> 1);
        const my = ((wy % (zone === 1 ? 8 : 4)) + 8) % (zone === 1 ? 8 : 4), mx = (((wx + off) % big) + big) % big;
        const stone = mapHash(Math.floor((wx + off) / big), row, 3);
        if (my === 0 || mx === 0) {
          const moss = mapHash(wx >> 1, wy >> 1, 4) > 0.62;
          r = moss ? 66 : 88; gg = moss ? 96 : 84; b = moss ? 54 : 80;
        } else {
          const wear = n6(px, py) * 14 + stone * 26;
          r = (zone === 1 ? 150 : 178) + wear; gg = (zone === 1 ? 142 : 168) + wear; b = (zone === 1 ? 132 : 152) + wear * 0.9;
          if (my === 1 || mx === 1) { r += 14; gg += 14; b += 12; }
          if (my === (zone === 1 ? 7 : 3)) { r -= 18; gg -= 18; b -= 14; }
          if (hv > 0.985) { r -= 30; gg -= 30; b -= 26; }
        }
      } else if (zone === 3) {
        // 紅魔館前的玫瑰花圃。
        const leaf = mapHash(wx >> 1, wy >> 1, 8);
        if (leaf > 0.78) { r = 196 + leaf * 40; gg = 34; b = 52; if (hv > 0.8) { r = 240; gg = 90; b = 100; } }
        else if (leaf > 0.25) { r = 40; gg = 86 + leaf * 30; b = 44; }
        else { r = 70; gg = 50; b = 40; }
      } else if (zone === 4) {
        // 外圍林地：深色樹冠。
        const n = n16(px, py) * 0.6 + mapHash(wx >> 2, wy >> 2, 6) * 0.4;
        r = 18 + 26 * n; gg = 40 + 44 * n; b = 28 + 18 * n;
        if (hv > 0.93) { r += 10; gg += 16; }
        if (wy < 0 && Math.abs(wx) > 440 + n64(px, py) * 26) {
          const ripple = mapHash(wx >> 4, wy >> 1, 17) > 0.87 ? 12 : 0;
          const mist = n64(px, py) * 23;
          r = 25 + mist + ripple;
          gg = 49 + mist + ripple;
          b = 66 + mist + ripple;
        }
      } else if (zone === 5) {
        // 紅磚：4 px 一列、8 px 一塊。
        const row = Math.floor(wy / 4), off = (row & 1) * 4;
        const my = ((wy % 4) + 4) % 4, mx = (((wx + off) % 8) + 8) % 8;
        const brick = mapHash(Math.floor((wx + off) / 8), row, 2);
        if (my === 0 || mx === 0) { r = 92; gg = 30; b = 38; }
        else { r = 140 + brick * 26; gg = 34 + brick * 10; b = 42 + brick * 8; }
      } else if (zone === 6) {
        r = 54 + hv * 10; gg = 46 + hv * 8; b = 66 + hv * 10;
        if (((wy % 4) + 4) % 4 === 0) { r -= 12; gg -= 12; b -= 12; }
      } else {
        const ripple = Math.sin((Math.hypot(wx, wy - 700)) * 0.9) * 10;
        r = 60 + ripple; gg = 110 + ripple; b = 150 + ripple;
      }
      const i = (py * w + px) * 4;
      d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const R = (x, y, ww, hh, color) => { g.fillStyle = color; g.fillRect(x - x0, y - y0, ww, hh); };
  // 林地與草坪交界的陰影。
  const edge = (x, y, ww, hh, x1, y1, x2, y2) => {
    const gr = g.createLinearGradient(x1 - x0, y1 - y0, x2 - x0, y2 - y0);
    gr.addColorStop(0, "rgba(10,24,16,0.55)"); gr.addColorStop(1, "rgba(10,24,16,0)");
    g.fillStyle = gr; g.fillRect(x - x0, y - y0, ww, hh);
  };
  edge(arena.left, 0, 26, arena.bottom, arena.left, 0, arena.left + 26, 0);
  edge(arena.right - 26, 0, 26, arena.bottom, arena.right, 0, arena.right - 26, 0);
  edge(arena.left, arena.bottom - 22, arena.right - arena.left, 22, 0, arena.bottom, 0, arena.bottom - 22);
  // 紅魔館正面：基座、腰線、窗、玄關、鐘樓。
  R(-420, -78, 840, 8, "#4a3a40");
  R(-420, -79, 840, 1, "#7b6a6a");
  for (const y of [-146, -218]) { R(-420, y, 840, 4, "#d9c7b0"); R(-420, y + 4, 840, 1, "#7a4a44"); }
  R(-424, -304, 848, 4, "#d9c7b0");
  for (const x of [-380, 380]) { R(x - 2, -300, 4, 222, "#7d2228"); }
  for (const [top, lower] of [[-132, true], [-204, false]]) {
    for (let x = -400; x <= 400; x += 40) {
      if (Math.abs(x) < 70) continue;
      const lit = mapHash(x, top, 21) > 0.55;
      R(x - 8, top, 16, 36, "#e6d6c0");
      R(x - 6, top - 3, 12, 3, "#e6d6c0");
      R(x - 6, top + 2, 12, 30, lit ? "#f2b46a" : "#2a3150");
      if (lit) R(x - 6, top + 2, 12, 6, "#ffd89a");
      else R(x - 5, top + 3, 3, 10, "#46507a");
      R(x - 1, top + 2, 2, 30, "#e6d6c0");
      R(x - 6, top + 15, 12, 2, "#e6d6c0");
      R(x - 9, top + 34, 18, 2, "#bfae98");
      if (lit && lower) mapWindows.push({ x, y: top + 18, p: x * 0.11 });
    }
  }
  // 玄關：柱、山牆、雙開門、階梯。
  R(-54, -170, 108, 6, "#e8dccb");
  for (let i = 0; i < 9; i++) R(-46 + i * 5, -178 + Math.abs(i - 4) * 2, 92 - i * 10 > 0 ? 6 : 6, 8 - Math.abs(i - 4) * 2, "#e8dccb");
  for (const x of [-44, -30, 30, 44]) { R(x - 3, -164, 6, 86, "#e8dccb"); R(x + 1, -164, 2, 86, "#b9aa98"); }
  R(-18, -122, 36, 44, "#2b1218");
  R(-15, -125, 30, 3, "#3a1a20");
  R(-15, -118, 13, 38, "#5a2a30"); R(2, -118, 13, 38, "#5a2a30");
  R(-1, -118, 2, 38, "#1c0c10");
  R(-12, -136, 24, 8, "#f2b46a");
  R(-12, -136, 24, 2, "#ffe1a8");
  R(-36, -74, 72, 4, "#c8beb0"); R(-44, -70, 88, 4, "#b2a89a");
  mapWindows.push({ x: 0, y: -100, p: 1.3, door: true });
  // 鐘樓的錶盤。
  g.fillStyle = "#e8dccb"; g.beginPath(); g.arc(-x0, -262 - y0, 17, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#f6efe2"; g.beginPath(); g.arc(-x0, -262 - y0, 14, 0, Math.PI * 2); g.fill();
  R(-1, -274, 2, 12, "#3a2a2e"); R(0, -263, 9, 2, "#3a2a2e");
  for (let i = 0; i < 12; i++) R(Math.round(Math.cos(i * Math.PI / 6) * 11) - 1, Math.round(-262 + Math.sin(i * Math.PI / 6) * 11) - 1, 2, 2, "#7a5a50");
  // 噴水池中央的水柱台座。
  R(-5, 695, 10, 10, "#cfc4b4"); R(-3, 693, 6, 4, "#e9e1d4"); R(-1, 690, 2, 3, "#bfe6ff");
  // Weathered paving joints and garden edging near the north entrance.
  for (let y = 12; y < 258; y += 18) {
    const offset = (Math.floor(y / 18) % 2) * 12;
    for (let x = -36 + offset; x < 38; x += 24) {
      if (mapZone(x, y) !== 1 || mapZone(x + 11, y) !== 1) continue;
      R(x, y, 12, 1, "#7a7275");
      R(x + 2, y - 1, 8, 1, "#c0ada0");
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const x = side * (93 + (i % 4) * 13);
      const y = 22 + Math.floor(i / 4) * 15;
      R(x - 3, y, 7, 2, "#425943");
      R(x, y - 4, 1, 5, "#789262");
      R(x - 1, y - 5, 3, 2, i % 3 === 0 ? "#e1ba90" : "#ad6c82");
    }
  }
  return c;
}

// 道具（樹、石、草叢）不長在石板路、花圃與噴水池上，讓通往正門的路保持乾淨。
function mapClear(x, y) {
  return mapZone(x, y) === 0 && mapZone(x - 12, y) === 0 && mapZone(x + 12, y) === 0 && mapZone(x, y + 6) === 0;
}

function drawMansionGround(left, top) {
  if (!mapBake.canvas) mapBake.canvas = bakeMansionGround();
  ctx.fillStyle = "#122016";
  ctx.fillRect(0, 0, width, height);
  const sx = left - mapBake.x0, sy = top - mapBake.y0;
  const ax = Math.max(0, sx), ay = Math.max(0, sy);
  const bx = Math.min(mapBake.w, sx + width), by = Math.min(mapBake.h, sy + height);
  if (bx > ax && by > ay) ctx.drawImage(mapBake.canvas, ax, ay, bx - ax, by - ay, ax - sx, ay - sy, bx - ax, by - ay);
}

function drawLampPost(x, y) {
  rect(x - 3, y - 1, 7, 2, "#1d1b24");
  rect(x - 1, y - 20, 2, 20, "#2c2a33");
  rect(x - 3, y - 27, 7, 7, "#2c2a33");
  rect(x - 2, y - 26, 5, 5, "#ffd58f");
  rect(x - 1, y - 25, 2, 2, "#fff3d0");
  rect(x - 4, y - 28, 9, 2, "#3b3843");
  rect(x, y - 30, 1, 2, "#3b3843");
}

function addMapProps(left, top, draws) {
  for (const lamp of mapLamps) {
    const x = lamp.x - left, y = lamp.y - top;
    if (x < -20 || x > width + 20 || y < -10 || y > height + 40) continue;
    draws.push({ y: lamp.y, draw: () => drawLampPost(x, y) });
  }
}

// 曙光由東方低角度照來：影子往西拉長。
function drawDawnShadows(left, top) {
  ctx.save();
  ctx.fillStyle = "rgba(10,16,32,0.34)";
  ctx.beginPath();
  for (let cy = Math.floor((top - 26) / chunkSize); cy <= Math.floor((top + height + 26) / chunkSize); cy++) {
    for (let cx = Math.floor((left - 60) / chunkSize); cx <= Math.floor((left + width + 26) / chunkSize); cx++) {
      for (const prop of chunk(cx, cy)) {
        const x = prop.x - left, y = prop.y - top;
        if (x < -50 || x > width + 20 || y < -10 || y > height + 10) continue;
        const hp = plantHealth.get(prop.id) ?? prop.maxHp;
        const [dx, rx, ry] = prop.kind === 0 ? (hp ? [-18, 20, 4.5] : [-6, 7, 2]) : prop.kind === 2 ? [-9, 10, 3] : prop.kind === 3 ? [-10, 10, 1.6] : [-6, 7, 2];
        ctx.moveTo(x + dx + rx, y);
        ctx.ellipse(x + dx, y, rx, ry, -0.06, 0, Math.PI * 2);
      }
    }
  }
  for (const lamp of mapLamps) {
    const x = lamp.x - left, y = lamp.y - top;
    if (x < -50 || x > width + 30 || y < -10 || y > height + 10) continue;
    ctx.moveTo(x - 2, y);
    ctx.ellipse(x - 17, y, 17, 1.8, -0.05, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}

const mapLight = { canvas: null, ctx: null, warm: null, cool: null, mist: null, vignette: null, vw: 0, vh: 0 };

function mapLightSprite(r, g, b, mid = 0.42) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d");
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
  gr.addColorStop(mid, `rgba(${r},${g},${b},0.42)`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  return c;
}

// 燈火的晃動：三個不成整數比的正弦相加，看起來不規則。
function mapFlicker(p) {
  const t = elapsed;
  return 1 + 0.06 * Math.sin(t * 7.3 + p) + 0.04 * Math.sin(t * 12.9 + p * 2.1) + 0.025 * Math.sin(t * 23.7 + p * 0.7);
}

function drawDawnLight(left, top) {
  const q = 4, lw = Math.ceil(width / q) + 1, lh = Math.ceil(height / q) + 1;
  if (!mapLight.canvas) {
    mapLight.canvas = document.createElement("canvas");
    mapLight.ctx = mapLight.canvas.getContext("2d");
    mapLight.warm = mapLightSprite(255, 168, 86);
    mapLight.cool = mapLightSprite(150, 150, 140, 0.55);
    mapLight.mist = mapLightSprite(170, 186, 215, 0.6);
  }
  if (mapLight.canvas.width !== lw || mapLight.canvas.height !== lh) {
    mapLight.canvas.width = lw; mapLight.canvas.height = lh;
    mapLight.vw = 0;
  }
  if (mapLight.vw !== width || mapLight.vh !== height) {
    const v = document.createElement("canvas");
    v.width = width; v.height = height;
    const x = v.getContext("2d");
    const gr = x.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.32, width / 2, height / 2, Math.hypot(width, height) * 0.56);
    gr.addColorStop(0, "rgba(6,8,22,0)");
    gr.addColorStop(1, "rgba(6,8,22,0.62)");
    x.fillStyle = gr; x.fillRect(0, 0, width, height);
    mapLight.vignette = v; mapLight.vw = width; mapLight.vh = height;
  }
  const L = mapLight.ctx;
  L.globalCompositeOperation = "source-over";
  L.globalAlpha = 1;
  // 環境光：黎明前的藍紫，越往東（右）越暖越亮。
  const amb = wx => { const t = Math.max(0, Math.min(1, (wx + 700) / 1400)); return `rgb(${88 + 76 * t | 0},${98 + 42 * t | 0},${156 - 4 * t | 0})`; };
  const ag = L.createLinearGradient(0, 0, lw, 0);
  ag.addColorStop(0, amb(left)); ag.addColorStop(1, amb(left + width));
  L.fillStyle = ag; L.fillRect(0, 0, lw, lh);
  // 館前與外圍林地擋住天光：靠北牆與兩側較暗。
  L.globalCompositeOperation = "multiply";
  const ny = (-20 - top) / q, sy = (110 - top) / q;
  if (sy > 0) {
    const mg = L.createLinearGradient(0, ny, 0, sy);
    mg.addColorStop(0, "rgb(120,120,160)"); mg.addColorStop(1, "rgb(255,255,255)");
    L.fillStyle = mg; L.fillRect(0, 0, lw, Math.min(lh, sy + 1));
  }
  // 點光源。
  L.globalCompositeOperation = "lighter";
  const pool = (sprite, x, y, r, a, squash = 0.72) => {
    const sx = (x - left) / q, sy2 = (y - top) / q, rr = r / q;
    if (sx < -rr || sx > lw + rr || sy2 < -rr || sy2 > lh + rr) return;
    L.globalAlpha = Math.max(0, Math.min(1, a));
    L.drawImage(sprite, sx - rr, sy2 - rr * squash, rr * 2, rr * 2 * squash);
  };
  for (const lamp of mapLamps) pool(mapLight.warm, lamp.x, lamp.y - 6, 84, 0.85 * mapFlicker(lamp.p));
  for (const lamp of mapGateLamps) pool(mapLight.warm, lamp.x, lamp.y + 6, 70, 0.7 * mapFlicker(lamp.p));
  for (const win of mapWindows) pool(mapLight.warm, win.x, win.y + 30, win.door ? 70 : 44, (win.door ? 0.55 : 0.4) * mapFlicker(win.p), 0.6);
  pool(mapLight.cool, hero.x, hero.y - 14, 104, 0.62, 0.8);
  if (gateBoss) pool(mapLight.cool, gateBoss.x, gateBoss.y - 60, 150, 0.4, 0.85);
  for (const e of enemies) if (e.boss && !e.gateBoss) pool(mapLight.cool, e.x, e.y - 12, 50, 0.25);
  L.globalAlpha = 1;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(mapLight.canvas, 0, 0, lw, lh, 0, 0, lw * q, lh * q);
  // 燈芯的光暈（加亮，比環境光更亮的部分）。
  ctx.globalCompositeOperation = "lighter";
  const halo = (x, y, r, a) => {
    const sx = x - left, sy3 = y - top;
    if (sx < -r || sx > width + r || sy3 < -r || sy3 > height + r) return;
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.drawImage(mapLight.warm, sx - r, sy3 - r, r * 2, r * 2);
  };
  for (const lamp of mapLamps) halo(lamp.x, lamp.y - 24, 13, 0.36 * mapFlicker(lamp.p + 1));
  for (const lamp of mapGateLamps) halo(lamp.x, lamp.y, 15, 0.4 * mapFlicker(lamp.p + 1));
  for (const win of mapWindows) halo(win.x, win.y, win.door ? 26 : 16, 0.16 * mapFlicker(win.p + 2));
  // 曙光的斜射光帶：從東北方林間透進來，緩慢明滅。
  for (let i = 0; i < 3; i++) {
    const base = ((i * 173 - left * 0.35) % (width + 160) + width + 160) % (width + 160) - 40;
    const breathe = 0.6 + 0.4 * Math.sin(elapsed * (0.31 + i * 0.07) + i * 2.1);
    const span = 22 + i * 14;
    const gr = ctx.createLinearGradient(base, 0, base - height * 0.55, height);
    gr.addColorStop(0, `rgba(255,178,140,${0.075 * breathe})`);
    gr.addColorStop(1, "rgba(255,178,140,0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(base, 0); ctx.lineTo(base + span, 0);
    ctx.lineTo(base + span - height * 0.55, height); ctx.lineTo(base - height * 0.55, height);
    ctx.fill();
  }
  // 低矮的晨霧：跟著世界座標慢慢往西飄。
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 5; i++) {
    const wx = ((i * 331 - elapsed * (5 + i)) % 1400 + 1400) % 1400 - 700;
    const wy = 120 + ((i * 257) % 1200);
    const sx = wx - left, sy4 = wy - top;
    if (sx < -200 || sx > width + 200 || sy4 < -80 || sy4 > height + 80) continue;
    ctx.globalAlpha = 0.11 + 0.04 * Math.sin(elapsed * 0.5 + i);
    ctx.drawImage(mapLight.mist, sx - 170, sy4 - 50, 340, 100);
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.drawImage(mapLight.vignette, 0, 0, width, height);
  ctx.restore();
}
// ===== 曙光地圖區塊結束 =====

function render() {
  const shake = screenShake > 0 ? screenShake * 14 : 0;
  const left = Math.round(hero.x + meilingCam.x - width / 2 + (Math.random() - 0.5) * shake);
  const top = Math.round(hero.y + meilingCam.y - height / 2 + (Math.random() - 0.5) * shake);
  if (stageMap() === "sky") drawSkyGround(left, top);
  else if (stageMap() === "bamboo") drawBambooGround(left, top);
  else if (!classicMap) drawMansionGround(left, top);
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
  if (stageMap() !== "bamboo" && stageMap() !== "sky") drawGate(left, top);
  if (stageMap() === "sky") drawSkyShadows(left, top);
  else if (stageMap() === "bamboo") drawBambooShadows(left, top);
  else if (!classicMap) drawDawnShadows(left, top);
  drawMeilingFx(left, top, "under");
  drawRogueFx(left, top, "under");
  const draws = [];
  if (!classicMap && stageMap() !== "bamboo" && stageMap() !== "sky") addMapProps(left, top, draws);
  if (stageMap() === "sky") addSkyProps(left, top, draws);
  for (let cy = Math.floor((top - 26) / chunkSize); cy <= Math.floor((top + height + 26) / chunkSize); cy++) {
    for (let cx = Math.floor((left - 26) / chunkSize); cx <= Math.floor((left + width + 26) / chunkSize); cx++) {
      for (const prop of chunk(cx, cy)) {
        draws.push({ y: prop.y, draw: () => scenery(prop, prop.x - left, prop.y - top) });
      }
    }
  }
  for (const e of enemies) draws.push({ y: e.y, draw: () => zombie(e, e.x - left, e.y - top) });
  if (gateBoss?.downed > 0) draws.push({ y: gateBoss.y, draw: () => drawGateBoss(gateBoss, gateBoss.x - left, gateBoss.y - top) });
  draws.push({ y: hero.y, draw: () => runner(hero.x - left, hero.y - top) });
  draws.sort((a, b) => a.y - b.y);
  for (const item of draws) item.draw();
  if (stageMap() === "sky") drawSkyLight(left, top);
  else if (stageMap() === "bamboo") drawBambooLight(left, top);
  else if (!classicMap) drawDawnLight(left, top);
  drawEyeDrop(left, top);
  for (const drop of drops) {
    const x = drop.x - left;
    const y = drop.y - top + Math.round(Math.sin(elapsed * 6 + drop.x) * 2);
    if (drop.weapon) {
      drawWeaponIcon(drop.weapon, x - 10, y - 10, 20);
      rect(x - 5, y + 10, 11, 2, "#ffd187");
    } else if (drop.heart) {
      rect(x - 3, y - 3, 3, 3, "#ff5c77");
      rect(x + 1, y - 3, 3, 3, "#ff5c77");
      rect(x - 2, y, 5, 2, "#ff8191");
      rect(x - 1, y + 2, 3, 1, "#ff8191");
    } else {
      rect(x - 2, y - 2, 5, 5, "#91436f");
      rect(x - 1, y - 1, 3, 3, "#ff9fd7");
      rect(x, y - 1, 1, 1, "#fff0fd");
    }
  }
  for (const k of knives) {
    const x = Math.round(k.x - left);
    const y = Math.round(k.y - top - 10);
    if (k.orb) {
      drawMeilingShot({ kind: "orb", radius: 5 + Math.min(4, k.level / 2), friendly: true }, x, y);
      continue;
    }
    if (k.lunar) {
      for (let i = 5; i >= 0; i--) {
        rect(Math.round(x-i*k.dx)-1, Math.round(y-i*k.dy)-1, 3, 3, i>2 ? "#c73d70" : "#ff95ac");
      }
      rect(x, y, 2, 2, "#fff2ec");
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
    if (k.homing) {
      rect(x - 2, y - 3, 5, 7, "#ffeccd");
      rect(x - 1, y - 2, 3, 2, "#e75d67");
      rect(x, y + 1, 1, 2, "#c85461");
    } else {
      const tail = Math.min(20, Math.floor((k.distance - k.remaining) / 2));
      for (let i = tail; i >= 0; i--) {
        const color = i > 11 ? "#adcede80" : i > 7 ? k.handle : i > 2 ? "#daeff4" : "#ffffff";
        const size = i >= 3 && i <= 7 ? 3 : 1;
        rect(x - k.dx * i, y - k.dy * i, size, size, color);
      }
    }
  }
  for (const shot of hostileShots) {
    if (shot.kind) {
      drawMeilingShot(shot, Math.round(shot.x - left), Math.round(shot.y - top));
      continue;
    }
    rect(shot.x - left - 3, shot.y - top - 3, 7, 7, shot.color);
    rect(shot.x - left - 1, shot.y - top - 1, 3, 3, "#fff1c7");
  }
  for (const sweep of sweeps) {
    drawSweep(sweep, left, top);
    if (!sweep.earth) drawSweepGlow(sweep, Math.round(sweep.x - left), Math.round(sweep.y - top - (sweep.lift || 0)), 1 - sweep.life / sweep.duration);
  }
  drawMeilingFx(left, top, "over");
  drawRogueFx(left, top, "over");
  drawStage2Fx(left, top);
  for (const stone of fallingStones) drawKeystone(stone, left, top);
  for (const s of sparks) {
    const x = s.x-left, y = s.y-top-8;
    if (s.size) {
      const span = s.size * Math.min(1, s.life*12);
      ctx.save();
      ctx.translate(x,y);
      const age = 1-s.life/0.18;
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
      for (const [length, color] of [[span,tint[0]],[span*0.68,"#fff"]]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(-length,0); ctx.lineTo(-1,-1); ctx.lineTo(0,-length*0.58); ctx.lineTo(2,-1);
        ctx.lineTo(length,0); ctx.lineTo(1,1); ctx.lineTo(0,length*0.58); ctx.lineTo(-1,1); ctx.fill();
      }
      ctx.restore();
    } else rect(x,y,2,2,s.color);
  }
  drawUltimateFx(left, top);
  if (hero.frozen > 0 || bossStop > 0) drawTimeStop(left, top);
  if (showHitbox) drawHitboxes(left, top);
  drawSpellCaption();
  drawStageBanner();
}

function drawKeystone(stone, left, top) {
  const x = Math.round(stone.x - left);
  const y = Math.round(stone.y - top);
  const progress = Math.min(1, stone.age / stone.fallTime);
  const lift = Math.round(76 * (1 - progress * progress));
  const base = y - lift;
  const fade = stone.landed ? Math.max(0, 1 - (stone.age - stone.fallTime) / 0.35) : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  rect(x - 12, y - 2, 24, 5, "#1b1829");
  rect(x - 7, y - 4, 14, 9, "#1b1829");
  const face = (points, color) => {
    ctx.beginPath();
    points.forEach(([dx, dy], i) => {
      if (i === 0) ctx.moveTo(x + dx, base + dy);
      else ctx.lineTo(x + dx, base + dy);
    });
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  face([[-13,-21],[-6,-28],[6,-26],[14,-17],[12,-5],[6,1],[-8,1],[-14,-7]], "#241d33");
  face([[-11,-20],[-5,-26],[5,-24],[12,-16],[10,-6],[5,-1],[-7,-1],[-12,-8]], "#82738e");
  face([[-11,-20],[-5,-26],[5,-24],[8,-18],[-4,-15]], "#bcb0c3");
  face([[8,-18],[12,-16],[10,-6],[5,-1],[2,-9]], "#534e67");
  rect(x - 7, base - 16, 3, 2, "#5c536c");
  rect(x - 6, base - 14, 2, 3, "#5c536c");
  rect(x - 9, base - 9, 17, 2, "#e2c797");
  rect(x + 3, base - 8, 2, 4, "#f1dbab");
  if (!stone.landed && progress > 0.4) {
    rect(x - 14, base - 29, 1, 12, "#b2a7bc");
    rect(x + 13, base - 29, 1, 9, "#b2a7bc");
  }
  ctx.restore();
}

function updateKeystones(dt) {
  for (const stone of fallingStones) {
    stone.age += dt;
    if (stone.landed || stone.age < stone.fallTime) continue;
    stone.landed = true;
    sfx("stone");
    const duration = 0.21;
    sweeps.push({ x: stone.x, y: stone.y, angle: 0, range: stone.range,
      halfArc: Math.PI, duration, life: duration, earth: true });
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8;
      const speed = i % 2 ? 75 : 113;
      sparks.push({ x: stone.x, y: stone.y + 8, dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed, life: 0.27, color: i % 2 ? "#a994a7" : "#e2c08b" });
    }
    meilingFx.push({ kind: "cracks", x: stone.x, y: stone.y, radius: stone.range * 0.9, age: 0, life: 0.55, seed: stone.x % 7 });
    for (const enemy of enemies) {
      if (Math.hypot(enemy.x - stone.x, enemy.y - stone.y) <= stone.range) hitEnemy(enemy, stone.damage);
    }
    for (const plant of nearbyPlants(stone.x, stone.y, stone.range)) hitPlant(plant, stone.damage);
  }
  fallingStones = fallingStones.filter(stone => stone.age < stone.fallTime + 0.35);
}

function drawSweep(sweep, left, top) {
  const x = Math.round(sweep.x - left);
  const y = Math.round(sweep.y - top - (sweep.lift || 0));
  const progress = 1 - sweep.life / sweep.duration;
  if (!sweep.earth) {
    drawBladeSweep(sweep, x, y, progress);
    return;
  }
  const fullCircle = sweep.halfArc === Math.PI;
  const start = sweep.angle - sweep.halfArc;
  const end = fullCircle ? start + 2 * Math.PI :
    start + 2 * sweep.halfArc * Math.min(1, progress * 1.45 + 0.15);
  ctx.save();
  ctx.globalAlpha = Math.min(1, sweep.life * 12);
  ctx.beginPath();
  if (!fullCircle) ctx.moveTo(x, y);
  ctx.arc(x, y, sweep.range, start, end);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = sweep.earth ? "#c3996d40" : sweep.large ? "#f342674d" : "#ff466436";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, sweep.range, start, end);
  ctx.strokeStyle = sweep.earth ? "#ae856c" : "#ff6580";
  ctx.lineWidth = sweep.large ? 8 : 5;
  ctx.stroke();
  ctx.strokeStyle = "#fff2be";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawBladeSweep(sweep, x, y, progress) {
  const { range, angle, halfArc, style } = sweep;
  const fire = style === "flame";
  const start = angle - halfArc, end = angle + halfArc;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, range, start, end);
  ctx.closePath();
  ctx.clip();
  ctx.globalAlpha = Math.min(1, (1 - progress) * 3);
  ctx.fillStyle = fire ? "#ff59631a" : style === "rainbow" ? "#ffd6e830" : "#c3e8f130";
  ctx.fill();

  if (!fire) {
    // Curve the leading blade out of the grip. Each previous stroke fades through the next contact.
    const reverse = style === "backhand";
    const fraction = Math.min(1, 0.16 + progress*2.9);
    const steps = Math.max(48, Math.ceil(range * halfArc));
    const layers = style === "rainbow" ?
      [[0.2,0.2,"#c77dff"],[0.16,0.17,"#4fc3ff"],[0.12,0.14,"#5ce08a"],[0.08,0.11,"#ffe066"],[0.04,0.08,"#ff9f43"],[0,0.05,"#ff4d6d"]] :
      [[0.13,0.15,"#78aff5"],[0.05,0.115,"#b5eaff"],[0,0.055,"#ffffff"]];
    for (const [lag, thickness, color] of layers) {
      const tip = Math.max(0,fraction-lag);
      const point = (i, inner) => {
        const t = i/steps;
        const a = reverse ? end-2*halfArc*tip*t : start+2*halfArc*tip*t;
        const r = range * (0.04 + 0.96*Math.sin(t*Math.PI/2) - (inner ? thickness*Math.sin(t*Math.PI) : 0));
        ctx.lineTo(Math.cos(a)*r, Math.sin(a)*r);
      };
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i=0;i<=steps;i++) point(i,false);
      for (let i=steps;i>=0;i--) point(i,true);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const spin = halfArc === Math.PI;
    // A moving crescent: the tip leads, the belly opens on contact, then the heel catches up.
    const swing = Math.min(1, progress / 0.78);
    const head = 0.1 + 0.9 * swing * (2 - swing);
    const tail = Math.max(0, head - (spin ? 0.46 : 0.86) * (1 - progress * progress));
    const sweepAngle = 2 * halfArc;
    const from = (spin ? angle : start) + tail * sweepAngle;
    const span = (head - tail) * sweepAngle;
    const steps = Math.max(12, Math.ceil(span * range / 3));
    const thickness = (spin ? 0.30 : 0.36) * Math.sin(Math.PI * (0.15 + 0.85*progress));
    const colors = progress < 0.70 ? ["#ae2949","#ff7444","#fff1b7"] : ["#842545","#c64350","#f29465"];
    for (const [layer, depth] of [1,0.65,0.23].entries()) {
      ctx.beginPath();
      for (let i=0; i<=steps; i++) {
        const t = i/steps, a = from + span*t;
        ctx.lineTo(Math.cos(a)*range, Math.sin(a)*range);
      }
      for (let i=steps; i>=0; i--) {
        const t = i/steps, a = from + span*t;
        const belly = Math.sin(Math.PI*t)**0.85 * (0.72+0.48*t);
        const radius = range*(1-depth*thickness*belly);
        ctx.lineTo(Math.cos(a)*radius, Math.sin(a)*radius);
      }
      ctx.closePath();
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
  ctx.restore();
}

function nearestEnemy() {
  let target = null;
  let distance = Infinity;
  for (const enemy of enemies) {
    if (enemy.hp <= 0 || enemy.obstacle) continue;
    const gap = Math.hypot(enemy.x - hero.x, enemy.y - hero.y);
    if (gap < distance) {
      target = enemy;
      distance = gap;
    }
  }
  return { target, distance };
}

function hitEnemy(enemy, damage, silver = false) {
  if (enemy.hp <= 0) return;
  if (enemy.obstacle) { hitRogueObstacle(enemy, damage); return; }
  enemy.hp -= damage;
  if (enemy.hp <= 0) sfx(enemy.gateBoss ? "explode" : "death");
  if (enemy.hp <= 0 && enemy.rabbit) sfx("squeak");
  else if (silver === "flame" || silver === "finish" || silver === "cut" || silver === "backhand") sfx("hit_metal");
  else sfx(silver === "rainbow" ? "hit" : (silver ? "hit_metal" : "hit"));
  if (silver === "flame") {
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
  } else burst(enemy.x, enemy.y, "#f6bc9f");
  if (enemy.gateBoss) {
    enemy.flash = 0.14;
    meilingHit(enemy, damage);
    if (enemy.hp <= 0) {
      enemy.downed = 1.15;
      enemy.move = null;
      enemy.beam = enemy.dash = null;
      spellCaption = null;
      bossStop = 0;
      hostileShots = [];
      defeats++;
      burst(enemy.x, enemy.y, "#ff6996");
      burst(enemy.x, enemy.y - 18, "#ffd099");
    }
    return;
  }
  if (enemy.hp > 0) return;
  defeats++;
  if (!enemy.boss) smallDefeats++;
  if (hero.frozen <= 0 && !hero.ultimate) hero.timeCharge = Math.min(100, hero.timeCharge + (enemy.boss ? 18 : 5));
  drops.push({ x: enemy.x, y: enemy.y, xp: enemy.boss ? 5 : 1 });
  const reward = fighters[hero.character].reward;
  if (enemy.boss && !hero.weapons.some(weapon => weapon.id === reward || weapon.id === "mirror") && !drops.some(drop => drop.weapon === reward)) {
    drops.push({ x: enemy.x + 13, y: enemy.y, weapon: reward });
  }
  if (Math.random() < 0.08) drops.push({ x: enemy.x + 7, y: enemy.y, heart: true });
}

function projectile(angle, distance, stats, target = null, origin = hero, bounces = null, lunar = false) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const handle = Math.random() < 0.5 ? "#742e42" : "#245545";
  const speed = bounces !== null ? 480 : target ? 205 : 330;
  knives.push({ x: origin.x, y: origin.y, bounces, dx, dy, life: distance / speed, distance, remaining: distance,
    speed, damage: stats.damage, remainingHits: bounces !== null ? Infinity : 1 + stats.pierce, hit: new Set(), handle,
    homing: Boolean(target), target, lunar });
}

function gripOrigin(clip, stage, angle) {
  const row = (Math.round(angle / (Math.PI / 4)) + 8) % 8;
  const grips = clip === "lunar" ? reisenPoses.grips : spritePoses.grips[clip];
  const [sx, sy] = grips[row][stage];
  const bob = hero.walking ? Number(Math.floor(hero.stridePhase * 8) % 4 < 2) : 0;
  // Combat points are located at the feet. Knife artwork is drawn 10 px higher.
  return {x: Math.round(hero.x)-30 + sx*60/96, y: Math.round(hero.y)-53 + sy*60/96 + bob + 10};
}

function traceKnife(k, travel) {
  const startX = k.x, startY = k.y;
  k.x += k.dx*travel;
  k.y += k.dy*travel;
  k.remaining -= travel;
  k.life = k.remaining/k.speed;
  for (const plant of nearbyPlants((startX+k.x)/2, (startY+k.y)/2, travel/2+8)) {
    if (k.hit.has(plant.id)) continue;
    const along = Math.max(0, Math.min(travel, (plant.x-startX)*k.dx + (plant.y-startY)*k.dy));
    if (Math.hypot(plant.x-startX-along*k.dx, plant.y-startY-along*k.dy) > 8) continue;
    k.hit.add(plant.id);
    hitPlant(plant, k.damage);
  }
  for (const enemy of enemies) {
    if (enemy.hp <= 0 || k.hit.has(enemy)) continue;
    const along = Math.max(0, Math.min(travel,(enemy.x-startX)*k.dx+(enemy.y-startY)*k.dy));
    if (Math.hypot(enemy.x-startX-along*k.dx, enemy.y-startY-along*k.dy) >= (enemy.gateBoss ? 34 : enemy.boss ? 15 : 9)) continue;
    k.hit.add(enemy);
    hitEnemy(enemy,k.damage,!k.homing);
    if (--k.remainingHits === 0) { k.life = 0; break; }
  }
}

function advanceKnife(k, dt) {
  let travel = Math.min(k.remaining,k.speed*dt);
  if (k.bounces === null) { traceKnife(k,travel); return; }
  // The visible blade is ten pixels above its combat point. Follow the live camera on every tick.
  const left = Math.round(hero.x+meilingCam.x-width/2), top = Math.round(hero.y+meilingCam.y-height/2)+10;
  const right = left+width-1, bottom = top+height-1;
  k.x = Math.max(left,Math.min(right,k.x));
  k.y = Math.max(top,Math.min(bottom,k.y));
  while (travel > 0 && k.life > 0) {
    const tx = k.dx > 0 ? (right-k.x)/k.dx : k.dx < 0 ? (left-k.x)/k.dx : Infinity;
    const ty = k.dy > 0 ? (bottom-k.y)/k.dy : k.dy < 0 ? (top-k.y)/k.dy : Infinity;
    const edge = Math.max(0,Math.min(tx,ty));
    const step = Math.min(travel,edge);
    traceKnife(k,step);
    travel -= step;
    if (step < edge || k.life <= 0) break;
    if (k.bounces === 0) { k.life = 0; break; }
    k.bounces--;
    if (tx <= ty + 1e-7) k.dx *= -1;
    if (ty <= tx + 1e-7) k.dy *= -1;
    k.hit.clear();
  }
}

function inSweep(enemy, angle, range, halfArc, origin = hero) {
  const x = enemy.x - origin.x;
  const y = enemy.y - origin.y;
  const gap = Math.hypot(x, y);
  return gap <= range && (halfArc === Math.PI || gap === 0 ||
    Math.cos(Math.atan2(y, x) - angle) >= Math.cos(halfArc));
}

function finisherRange(range) {
  return Math.round(range * 1.25);
}

function bladeHit(angle, range, halfArc, damage, style, duration, origin = hero) {
  const sweep = { x: origin.x, y: origin.y, owner: hero, offsetX: origin.x-hero.x, offsetY: origin.y-hero.y,
    lift: style === "flame" ? 0 : 10, angle, range, halfArc, damage, style, duration, life: duration, hit: new Set(), seed: Math.random() };
  sweeps.push(sweep);
  updateBladeContacts(sweep);
}

function updateBladeContacts(sweep) {
  const { owner, angle, range, halfArc, hit, damage } = sweep;
  sweep.x = owner.x+sweep.offsetX;
  sweep.y = owner.y+sweep.offsetY;
  for (const enemy of enemies) {
    if (enemy.hp <= 0 || hit.has(enemy) || !inSweep(enemy, angle, range, halfArc, sweep)) continue;
    hit.add(enemy);
    hitEnemy(enemy, damage, sweep.style);
  }
  for (const plant of nearbyPlants(sweep.x, sweep.y, range)) {
    if (hit.has(plant.id) || !inSweep(plant, angle, range, halfArc, sweep)) continue;
    hit.add(plant.id);
    hitPlant(plant, damage);
  }
}

function comboHit(weapon, angle, stage) {
  const stats = weaponStats(weapon.id, weapon.level);
  const origin = gripOrigin("fan", stage, angle);
  const reach = stage === 2 ? finisherRange(stats.range) : stats.range;
  bladeHit(angle, reach, weapons.fan.halfArc, stats.damage, ["cut","backhand","finish"][stage], 0.23, origin);
  sfx("slash");
  if (stage === 2 && weapon.id === "mirror") {
    const distance = (weapon.level+2) * Math.hypot(width,height);
    projectile(angle,distance,stats,null,origin,weapon.level);
  }
}

function strike(weapon, angle) {
  const { id, level } = weapon;
  const spec = weapons[id];
  const stats = weaponStats(id, level);
  const range = worldRange(id, stats);
  if (spec.kind === "pulse") {
    fallingStones.push({ x: hero.x, y: hero.y, range, damage: stats.damage,
      age: 0, fallTime: 0.3, landed: false });
    return;
  }
  if (spec.kind === "bolt") {
    const origin = gripOrigin(id,0,angle);
    const aim = weapon.target;
    const shot = aim ? Math.atan2(aim.y-origin.y, aim.x-origin.x) : angle;
    projectile(shot, range, stats, null, origin, null, id === "lunar");
    sfx(id === "lunar" ? "shoot" : "knife");
    return;
  }
  if (spec.kind === "talisman") {
    const { target, distance } = nearestEnemy();
    if (target && distance <= range) { projectile(angle, range, stats, target); sfx("shoot"); }
    return;
  }
  if (spec.kind === "combo") {
    comboHit(weapon, angle, 0);
    return;
  }
  if (spec.kind === "dash") {
    const { target } = nearestEnemy();
    const aim = target ? Math.atan2(target.y - hero.y, target.x - hero.x) : angle;
    hero.attackAngle = hero.angle = aim;
    hero.dash = { angle: aim, left: range, speed: range / 0.12, hit: new Set(), damage: stats.damage, level };
    sfx("dash");
    return;
  }
  if (spec.kind === "orb") {
    const { target } = nearestEnemy();
    const aim = target ? Math.atan2(target.y - hero.y, target.x - hero.x) : angle;
    knives.push({ x: hero.x, y: hero.y, dx: Math.cos(aim), dy: Math.sin(aim), bounces: null, speed: 95, distance: range,
      remaining: range, life: range / 95, damage: stats.damage, remainingHits: Infinity, hit: new Set(), handle: "#000",
      homing: false, target: null, orb: true, level });
    sfx("orb");
    return;
  }
  const halfArc = spec.halfArc ?? Math.PI;
  const duration = id === "longSword" ? 0.31 : 0.18;
  const style = spec.style ?? "flame";
  bladeHit(angle, range, halfArc, stats.damage, style, duration);
  sfx(style === "rainbow" ? "kick" : "slash");
  if (style === "flame" && sparks.length < 400) {
    // 劍氣外緣飛出的火星。
    for (let i = 0; i < (halfArc === Math.PI ? 12 : 6); i++) {
      const a = angle - halfArc + 2 * halfArc * (i + Math.random()) / (halfArc === Math.PI ? 12 : 6);
      sparks.push({ x: hero.x + Math.cos(a) * range * 0.72, y: hero.y + Math.sin(a) * range * 0.72,
        dx: -Math.sin(a) * 30, dy: Math.cos(a) * 30 - 12, life: 0.25 + Math.random() * 0.15, color: i % 2 ? "#ffb347" : "#fff3c4" });
    }
  }
}

function xpNeeded() {
  return 4 + Math.floor((hero.level - 1) * 2.2);
}

function showUpgrade() {
  const threshold = xpNeeded();
  if (hero.xp < threshold) return;
  hero.xp -= threshold;
  hero.level++;
  const available = randomWeapons.filter(id => (id !== "pulse" || hero.character === "tenshi") &&
    (id !== "qiOrb" || hero.character === "meiling") &&
    !hero.weapons.some(item => item.id === id));
  ui.upgrades.replaceChildren();
  const addChoice = (name, caption, apply) => {
    const button = document.createElement("button");
    const detail = document.createElement("small");
    button.type = "button";
    button.textContent = name;
    detail.textContent = caption;
    button.append(detail);
    button.addEventListener("click", () => {
      apply();
      setMode("play");
      showUpgrade();
    }, { once: true });
    ui.upgrades.append(button);
  };
  for (const weapon of hero.weapons.filter(item => item.level < maxWeaponLevel)) {
    addChoice(`${weapons[weapon.id].name} Lv.${weapon.level + 1}`, weaponSummary(weapon.id, weapon.level + 1), () => weapon.level++);
  }
  const fan = hero.weapons.find(w => w.id === "fan");
  if (fan) addChoice("進化為銀刃迴廊", `繼承 Lv.${fan.level}，收尾飛刀穿透並反彈 ${fan.level} 次`, () => grantWeapon("mirror"));
  if (available.length) {
    addChoice("取得隨機武器", "隨機取得一把尚未持有的次武裝", () => {
      grantWeapon(available[Math.floor(Math.random() * available.length)]);
    });
  } else {
    if (!hero.weapons.some(item => item.level < maxWeaponLevel)) {
      addChoice("繼續遊戲", "所有已持有的武器已達最高等級", () => {});
    }
  }
  setMode("upgrade");
}

function burst(x, y, color) {
  for (let i = 0; i < 8; i++) {
    const angle = Math.random() * Math.PI * 2;
    sparks.push({ x, y, dx: Math.cos(angle) * 45, dy: Math.sin(angle) * 45, life: 0.28, color });
  }
}

function waveStats(seconds) {
  const minute = Math.floor(seconds / 60);
  return { minute, hp: 2 + minute, count: Math.min(5, 1 + Math.floor((minute + 1) / 2)),
    interval: Math.max(0.38, 1.35 / (1 + 0.16 * minute)), cap: Math.min(130, 45 + minute * 12) };
}

function spawn(wave, boss = false, opening = false) {
  const angle = opening ? Math.PI / 2 : Math.random() * Math.PI * 2;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const range = opening ? Math.min(84, height * 0.30) :
    Math.min((width / 2 + 23) / Math.abs(dx), (height / 2 + 23) / Math.abs(dy));
  const hp = boss ? 18 + wave.minute * 4 : wave.hp;
  const enemy = { x: hero.x + dx * range, y: hero.y + dy * range, angle, hp, maxHp: hp, boss,
    phase: Math.random() * 5, speed: boss ? 45 : 28 + Math.random() * 12 + Math.min(22, elapsed / 9),
    windup: 0, snap: 0, cooldown: 0 };
  if (currentStage().mob === "rabbit" || (currentStage().mob === "mixed" && Math.random() < 0.5)) makeRabbit(enemy);
  else if (!boss && enemy.phase < 1) {
    enemy.fairy = true;
    enemy.speed *= 1.35;
  }
  clampPosition(enemy, 14);
  enemies.push(enemy);
}

function spawnGateBoss(kit = "meiling", stage = 0) {
  // 第一位 BOSS 從北門出現；第二位與無限模式的 BOSS 出現在主角北方約 150 px。體力隨出場次序提高兩成。
  const hp = Math.round(bossKits[kit].hp * (1 + stage * 0.2));
  if (kit !== "rogue") loadBossArt(kit);
  const x = stage === 0 && stageIndex === 0 ? 0 : Math.max(arena.left + 60, Math.min(arena.right - 60, hero.x));
  const y = stage === 0 && stageIndex === 0 ? 40 : Math.max(40, hero.y - 150);
  gateBoss = { gateBoss: true, kit, x, y, hp, maxHp: hp, angle: Math.PI / 2,
    volley: 1.1, pattern: 0, flash: 0, downed: 0, move: null, poise: 0, armor: 0,
    spellCooldown: 0, blink: 2.4, strafe: 0, strafeIn: 0.6, idleClock: 0, stride: 0 };
  enemies.push(gateBoss);
  syncBgm();
}

function damageHero() {
  if (hero.invulnerable > 0 || hero.guard > 0 || hero.hp <= 0) return;
  hero.hp--;
  sfx("hurt");
  hero.invulnerable = 0.85;
  hero.hurtFace = 0.35;
  burst(hero.x, hero.y, "#ff8e8b");
  if (!hero.hp) setMode("over");
}

function activateTimeStop() {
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
}

function moveSpeed() {
  return hero.character === "tenshi" ? 101 + Math.min(28, (hero.level - 1) * 2.5) : hero.character === "meiling" ? 96 : 91;
}

function updateLocomotion(dx, dy, strength, dt) {
  const previousX = hero.x;
  const previousY = hero.y;
  // Short taps and small stick deflections keep the deliberate walking pace.
  if (strength >= 0.75) hero.moveHold = Math.min(3, hero.moveHold + dt);
  else hero.moveHold = 0;
  const ramp = Math.min(1, Math.max(0, (hero.moveHold - 0.35) / 0.6));
  const riding = hero.character === "tenshi" ? Math.min(1, Math.max(0, (hero.moveHold - 2) / 0.65)) : 0;
  const pace = 0.75 + 0.45 * ramp + 0.45 * riding;
  if (strength > 0.08) {
    const travel = moveSpeed() * pace * dt / Math.max(1, strength);
    hero.x += dx * travel;
    hero.y += dy * travel;
    clampPosition(hero);
  }
  const mx = hero.x - previousX;
  const my = hero.y - previousY;
  const distance = Math.hypot(mx, my);
  hero.walking = distance > 0.0001;
  if (!hero.walking) {
    hero.moveHold = hero.stridePhase = 0;
    hero.gait = "walk";
    return;
  }
  hero.facing = hero.angle = Math.atan2(my, mx);
  hero.gait = riding >= 0.5 ? "ride" : ramp >= 0.5 ? "run" : "walk";
  // Project the physical sole travel into world pixels for this camera angle.
  const projection = Math.hypot(mx / distance, 0.68 * my / distance);
  const stride = hero.gait === "run" ? 36 : 23.75;
  const cycle = hero.gait === "ride" ? 105 : stride * projection;
  hero.stridePhase = (hero.stridePhase + distance / cycle) % 1;
  hero.dustTimer -= dt;
  if (hero.character === "tenshi" && hero.level >= 7 && hero.dustTimer <= 0) {
    sparks.push({ x: hero.x - dx * 5, y: hero.y + 7, dx: -dx * 14, dy: -dy * 14, life: 0.2, color: "#a99089" });
    hero.dustTimer = 0.08;
  }
}

function update(dt) {
  updateCaption(dt);
  updateStage2(dt);
  updateStage3(dt);
  if (gateBoss?.downed > 0) {
    updateMeilingFx(dt);
    gateBoss.downed -= dt;
    for (const spark of sparks) {
      spark.x += spark.dx * dt;
      spark.y += spark.dy * dt;
      spark.life -= dt;
    }
    sparks = sparks.filter(spark => spark.life > 0);
    if (gateBoss.downed <= 0) {
      enemies = enemies.filter(enemy => enemy !== gateBoss);
      gateBoss = null;
      ui.bossHealth.hidden = true;
      if (!endless) {
        // 路線第一位倒下後 bossGap 秒第二位登場；兩位都倒下才算通關。
        bossesCleared++;
        if (bossesCleared >= 2) setMode("victory");
        else nextBossAt = elapsed + currentStage().gap;
      }
      if (mode === "play") syncBgm();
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
  if (quickUlt && !hero.ultimate && hero.frozen <= 0) hero.timeCharge = 100;
  const keyX = Number(keys.has("KeyD") || keys.has("ArrowRight")) - Number(keys.has("KeyA") || keys.has("ArrowLeft"));
  const keyY = Number(keys.has("KeyS") || keys.has("ArrowDown")) - Number(keys.has("KeyW") || keys.has("ArrowUp"));
  const dx = stick.id === null ? keyX : stick.dx;
  const dy = stick.id === null ? keyY : stick.dy;
  const speed = Math.hypot(dx, dy);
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
  if (hero.pending && progress >= spritePoses.attackProgress[combo ? 1 : lunge ? 2 : 3]) {
    hero.pending = false;
    strike(hero.activeWeapon, hero.attackAngle);
  }
  if (combo) {
    while (hero.comboStage <= 2 && progress >= spritePoses.attackProgress[hero.comboStage + 2]) {
      comboHit(hero.activeWeapon, hero.attackAngle, hero.comboStage++);
    }
  }
  const { target, distance } = nearestEnemy();
  let chosen = null;
  let chosenAngle = 0;
  let chosenTarget;
  for (const weapon of hero.weapons) {
    weapon.timer -= dt;
    if (hero.attack > 0 || weapon.timer > 0 || locked || hero.dash) continue;
    if (chosen && chosen.timer <= weapon.timer) continue;
    const spec = weapons[weapon.id];
    const range = worldRange(weapon.id, weaponStats(weapon.id, weapon.level));
    const directional = spec.kind === "combo" || spec.kind === "slash";
    let aim = target;
    if (directional) {
      const areas = spec.kind === "combo" ? [0,1,2].map(stage => ({
        origin:gripOrigin("fan",stage,hero.facing), range:stage === 2 ? finisherRange(range) : range
      })) : [{origin:hero,range}];
      const reaches = actor => areas.some(area => inSweep(actor,hero.facing,area.range,spec.halfArc,area.origin));
      if (!enemies.some(enemy => enemy.hp > 0 && reaches(enemy)) &&
          !areas.some(area => [...nearbyPlants(area.origin.x,area.origin.y,area.range)].some(reaches))) continue;
    } else if (!target || distance > range) {
      if (weapon.id !== "knife") continue;
      let closest = Math.min(range, 120);
      aim = null;
      for (const plant of nearbyPlants(hero.x, hero.y, closest)) {
        const gap = Math.hypot(plant.x-hero.x, plant.y-hero.y);
        if (gap <= closest) { aim = plant; closest = gap; }
      }
      if (!aim) continue;
    }
    chosen = weapon;
    chosenTarget = aim;
    chosenAngle = directional ? hero.facing : Math.atan2(aim.y - hero.y, aim.x - hero.x);
  }
  if (chosen) {
    chosen.timer = weapons[chosen.id].cooldown;
    hero.activeWeapon = { id: chosen.id, level: chosen.level, target: chosenTarget };
    hero.attackDuration = weapons[chosen.id].motion ?? (weapons[chosen.id].kind === "combo" ? 0.58 : chosen === hero.weapons[0] ? 0.29 : 0.20);
    hero.comboStage = 1;
    hero.attack = hero.attackDuration;
    hero.angle = hero.attackAngle = chosenAngle;
    hero.pending = true;
  }
  updateBlink(dt);
  const wave = waveStats(elapsed);
  if (!stopped && !locked) {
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
      } else if (routeStage === 0 && elapsed - stageStart >= currentStage().firstAt) {
        routeStage = 1;
        summonRouteBoss(0);
      } else if (routeStage === 1 && bossesCleared === 1 && elapsed >= nextBossAt) {
        routeStage = 2;
        summonRouteBoss(1);
      }
    }
  }
  spawnIn -= worldDt;
  if (!stopped && !locked && spawnIn <= 0) {
    for (let i = 0; i < wave.count && enemies.length < wave.cap; i++) spawn(wave);
    spawnIn = wave.interval;
  }
  for (const sweep of sweeps) {
    sweep.life -= dt;
    if (sweep.owner && sweep.life > 0) updateBladeContacts(sweep);
  }
  sweeps = sweeps.filter(sweep => sweep.life > 0);
  updateKeystones(dt);
  for (const k of knives) {
    if (k.homing && k.target.hp > 0) {
      const dx = k.target.x - k.x;
      const dy = k.target.y - k.y;
      const distance = Math.hypot(dx, dy);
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
  knives = knives.filter(k => k.life > 0);
  enemies = enemies.filter(e => e.hp > 0 && (e.gateBoss || e.boss || Math.hypot(e.x - hero.x, e.y - hero.y) < Math.max(width, height) * 2.3));
  for (const e of enemies) {
    if (stopped || gateBoss?.downed > 0) break;
    if (e.obstacle) { if (!locked) updateRogueObstacle(e, dt); continue; }
    if (e.gateBoss) {
      updateGateBoss(e, dt);
      continue;
    }
    if (locked) continue;
    const x = hero.x - e.x;
    const y = hero.y - e.y;
    const distance = Math.hypot(x, y);
    e.angle = Math.atan2(y, x);
    e.snap = Math.max(0, e.snap - dt);
    e.cooldown -= dt;
    if (e.windup > 0) {
      e.windup -= dt;
      if (e.windup <= 0) {
        e.snap = 0.16;
        e.cooldown = 0.75;
        if (distance < (e.boss ? 27 : 19)) { if (e.rabbit) sfx("bite"); damageHero(); }
        if (mode === "over") break;
      }
    } else if (distance <= (e.boss ? 22 : 14) && e.cooldown <= 0) {
      e.windup = 0.34;
    } else if (distance > 11 && e.snap === 0) {
      e.x += x / distance * e.speed * hopGait(e) * dt;
      e.y += y / distance * e.speed * hopGait(e) * dt;
      clampPosition(e);
    }
  }
  if (!stopped && !gateBoss?.downed && mode === "play") {
    const released = [];
    hostileShots = hostileShots.filter(shot => {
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
      }
      return shot.life > 0 && shot.x >= arena.left && shot.x <= arena.right &&
        shot.y >= arena.top && shot.y <= arena.bottom;
    });
    hostileShots.push(...released);
  }
  for (const s of sparks) {
    s.x += s.dx * dt;
    s.y += s.dy * dt;
    s.life -= dt;
  }
  sparks = sparks.filter(s => s.life > 0);
  if (mode === "play" && !gateBoss?.downed) {
    drops = drops.filter(drop => {
      const dx = hero.x - drop.x;
      const dy = hero.y - drop.y;
      const gap = Math.hypot(dx, dy);
      if (!stopped && !drop.vacuum && gap > 800 && !drop.weapon) return false;
      if (drop.heart && hero.hp === 5 && !drop.vacuum) return true;
      if (gap <= 10) {
        if (drop.weapon) grantWeapon(drop.weapon);
        else if (drop.heart) hero.hp = Math.min(5, hero.hp + 1);
        else hero.xp += drop.xp;
        return false;
      }
      if (gap < 32 || stopped || drop.vacuum) {
        // 時停與緋想天都會把場上所有道具吸過來。
        const travel = Math.min(gap, (stopped || drop.vacuum ? Math.max(380, gap * 2.5) : 140) * dt);
        drop.x += dx / gap * travel;
        drop.y += dy / gap * travel;
      }
      return true;
    });
    showUpgrade();
  }
  ui.level.textContent = "Lv." + hero.level;
  ui.xp.max = xpNeeded();
  ui.xp.value = hero.xp;
  ui.hearts.textContent = "♥".repeat(hero.hp) + "♡".repeat(5 - hero.hp);
  ui.timer.textContent = Math.floor(elapsed / 60).toString().padStart(2, "0") + ":" + (Math.floor(elapsed) % 60).toString().padStart(2, "0");
  ui.score.textContent = defeats.toString().padStart(2, "0");
  if (gateBoss) {
    ui.bossHealth.hidden = false;
    ui.bossHealth.max = gateBoss.maxHp;
    ui.bossHealth.value = Math.max(0, gateBoss.hp);
    ui.objective.textContent = bossKits[gateBoss.kit].title;
  } else {
    ui.objective.textContent = endless
      ? `無限模式 · 再擊倒 ${Math.max(0, nextMeilingAt - defeats)} 名敵人迎戰${bossNames[routeBoss(endlessTurn)]}${nextStageHint()}`
      : bossesCleared === 1
        ? `${Math.max(0, Math.ceil(nextBossAt - elapsed))} 秒後${bossNames[routeBoss(1)]}登場`
        : `再擊倒 ${Math.max(0, nextMiniAt-smallDefeats)} 隻小怪出現小王 · ${stageObjectiveTime()}${bossNames[routeBoss(0)]}`;
  }
  updateTimeStopLabel();
}

function showDialogueLine() {
  const [who, face, line] = dialogue.lines[dialogue.index];
  ui.talkPortrait.src = face === "P" ? `assets/${who}-portrait.png` : `assets/${who}-talk-${face}.webp`;
  ui.headline.textContent = speakers[who];
  ui.description.textContent = line;
  ui.action.textContent = dialogue.index + 1 === dialogue.lines.length ? "開始戰鬥" : "下一句";
  cineCue(dialogue.lines[dialogue.index]);
}

// 紅魔館 BGM：地圖用紅茶館編曲，BOSS 依角色換曲；暫停會暫停音樂，M 鍵靜音。
function syncBgm() {
  if (typeof FoglineAudio === "undefined") return;
  const fighting = gateBoss && gateBoss.hp > 0 && !(gateBoss.downed > 0);
  // TODO(Joy)：俠盜天子暫用天子的 BOSS 曲。
  FoglineAudio.syncForMode(mode, { kit: fighting ? (gateBoss.kit === "rogue" ? "tenshi" : gateBoss.kit) : null, map: currentStage().bgm });
}

function setMode(next) {
  mode = next;
  ui.overlay.hidden = next === "play";
  ui.hud.hidden = next === "ready" || next === "intro";
  ui.pause.disabled = next !== "play" && next !== "paused";
  ui.select.hidden = next !== "ready";
  ui.upgrades.hidden = next !== "upgrade";
  ui.inventory.hidden = next !== "paused" && next !== "codex";
  ui.backToSelect.hidden = next !== "paused" && next !== "victory";
  ui.codex.hidden = next !== "ready";
  ui.action.hidden = !["paused", "over", "codex", "victory", "intro"].includes(next);
  ui.overlay.classList.toggle("intro", next === "intro");
  canvas.classList.toggle("cutIn", next === "intro");
  ui.talkPortrait.hidden = next !== "intro";
  ui.timeStop.hidden = next === "ready" || next === "codex" || !ultimates[hero.character];
  updateTimeStopLabel();
  ui.pause.textContent = next === "paused" ? "繼續" : "暫停";
  if (next !== "play") {
    keys.clear();
    releaseStick();
  }
  if (next === "paused") {
    ui.headline.textContent = "遊戲暫停";
    ui.description.textContent = "點選武器查看升級。下方測試選單可隨時選關、跳關、換人物。返回選角會結束本局。";
    ui.action.textContent = "繼續遊戲";
    showInventory();
  }
  if (next === "ready") {
    ui.headline.textContent = "選擇角色";
    ui.description.textContent = "在紅魔館門前守到三分鐘，接連擊退兩位強敵。持續移動可加速，搖桿輕推可慢走。";
  }
  if (next === "intro") {
    if (!dialogue) dialogue = openingTalk();
    showDialogueLine();
  }
  if (next === "codex") {
    ui.hud.hidden = true;
    ui.headline.textContent = "武器圖鑑";
    ui.description.textContent = "收錄曾經使用或取得的武器。";
    ui.action.textContent = "返回選角";
    showInventory([...discovered].map(id => ({ id })));
  }
  if (next === "upgrade") {
    ui.headline.textContent = "春度提升";
    ui.description.textContent = "選擇這一級的武裝。";
  }
  if (next === "victory") {
    ui.headline.textContent = "紅魔館門前・通關";
    ui.description.textContent = `擊退${bossNames[routeBoss(0)]}與${bossNames[routeBoss(1)]}，共擊倒 ${defeats} 名敵人。保留當局角色與武器繼續守線，每再擊倒 100 名敵人，兩位會輪流重返。`;
    ui.action.textContent = "繼續無限模式";
    stageVictoryText();
  }
  if (next === "over") {
    ui.headline.textContent = "守線失守";
    ui.description.textContent = "存活 " + Math.floor(elapsed) + " 秒，擊倒 " + defeats + (stageIndex === 2 ? " 名敵人。" : stageIndex ? " 隻發狂的兔子。" : " 隻殭屍。");
    ui.action.textContent = "再玩一局";
  }
  refreshStageButtons();
  refreshPauseTools();
  syncBgm();
}

function showInventory(items = hero.weapons) {
  ui.weaponList.replaceChildren();
  if (!items.length) {
    ui.weaponDetail.textContent = "選一位角色進場後，基礎武器會自動收入圖鑑。";
    return;
  }
  const current = items.find(weapon => weapon.id === selectedWeapon) ?? items[0];
  selectedWeapon = current.id;
  for (const weapon of items) {
    const button = document.createElement("button");
    const icon = document.createElement("img");
    icon.src = weaponIcons[weapon.id].src;
    icon.alt = "";
    button.type = "button";
    button.setAttribute("aria-pressed", String(weapon.id === selectedWeapon));
    button.append(icon, weapon.level ? `${weapons[weapon.id].name} Lv.${weapon.level}` : weapons[weapon.id].name);
    button.addEventListener("click", () => {
      selectedWeapon = weapon.id;
      for (const choice of ui.weaponList.children) choice.setAttribute("aria-pressed", String(choice === button));
      showWeaponDetails(weapon);
    });
    ui.weaponList.append(button);
  }
  showWeaponDetails(current);
}

function showWeaponDetails(weapon) {
  const title = document.createElement("h3");
  title.textContent = weapons[weapon.id].name;
  const lore = document.createElement("p");
  lore.className = "weaponLore";
  lore.textContent = weaponLore[weapon.id] ?? "";
  const line = document.createElement("p");
  line.textContent = weapons[weapon.id].text;
  const list = document.createElement("ol");
  list.setAttribute("aria-label", "各等級武器效果");
  for (let level = 1; level <= maxWeaponLevel; level++) {
    const entry = document.createElement("li");
    entry.textContent = weaponSummary(weapon.id, level);
    if (level === weapon.level) entry.setAttribute("aria-current", "true");
    list.append(entry);
  }
  ui.weaponDetail.replaceChildren(title, ...(lore.textContent ? [lore] : []), line, list);
}

ui.action.addEventListener("click", () => {
  if (mode === "intro") {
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
  if (mode === "victory") {
    endless = true;
    nextMeilingAt = defeats + 100;
    setMode("play");
  } else {
    setMode(mode === "paused" || mode === "intro" ? "play" : "ready");
  }
  ui.action.blur();
});
ui.backToSelect.addEventListener("click", () => {
  if (mode !== "paused" && mode !== "victory") return;
  reset();
  setMode("ready");
});
ui.codex.addEventListener("click", () => {
  if (mode === "ready") setMode("codex");
});
ui.timeStop.addEventListener("click", activateTimeStop);
ui.select.addEventListener("click", event => {
  const choice = event.target.closest("[data-character]");
  if (!choice || mode !== "ready") return;
  reset(choice.dataset.character);
  setMode("intro");
  choice.blur();
  ui.action.focus();
});
function togglePause() {
  if (mode === "play" || mode === "paused") setMode(mode === "play" ? "paused" : "play");
}
ui.pause.addEventListener("click", togglePause);
const inputKeys = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
window.addEventListener("keydown", event => {
  if (event.code === "Escape" && !event.repeat) togglePause();
  if ((event.code === "ShiftLeft" || event.code === "ShiftRight") && !event.repeat) activateTimeStop();
  if (showHitbox && mode === "play" && !event.repeat && (event.code === "BracketLeft" || event.code === "BracketRight")) {
    for (const weapon of hero.weapons) weapon.level = Math.max(1, Math.min(10, weapon.level + (event.code === "BracketRight" ? 1 : -1)));
  }
  if (!event.repeat && (event.code === "KeyM") && typeof FoglineAudio !== "undefined") FoglineAudio.toggleBgmMute();
  if (mode !== "play" || !inputKeys.has(event.code)) return;
  event.preventDefault();
  keys.add(event.code);
});
window.addEventListener("keyup", event => keys.delete(event.code));
window.addEventListener("blur", () => { if (mode === "play") setMode("paused"); });
function releaseStick() {
  stick.id = null;
  stick.dx = stick.dy = 0;
  ui.joystick.hidden = true;
}
canvas.addEventListener("pointerdown", event => {
  if (mode !== "play" || stick.id !== null || event.pointerType === "mouse") return;
  if (event.cancelable) event.preventDefault();
  const box = canvas.getBoundingClientRect();
  stick.id = event.pointerId;
  stick.x = event.clientX;
  stick.y = event.clientY;
  ui.joystick.style.left = `${stick.x - box.left}px`;
  ui.joystick.style.top = `${stick.y - box.top}px`;
  ui.joystick.firstElementChild.style.transform = "";
  ui.joystick.hidden = false;
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", event => {
  if (event.pointerId !== stick.id) return;
  if (event.cancelable) event.preventDefault();
  const dx = event.clientX - stick.x;
  const dy = event.clientY - stick.y;
  const scale = Math.max(36, Math.hypot(dx, dy));
  stick.dx = dx / scale;
  stick.dy = dy / scale;
  ui.joystick.firstElementChild.style.transform = `translate(${stick.dx * 36}px, ${stick.dy * 36}px)`;
});
for (const type of ["touchstart", "touchmove"]) {
  canvas.addEventListener(type, event => {
    if (mode === "play" && event.cancelable) event.preventDefault();
  }, { passive: false });
}
canvas.addEventListener("contextmenu", event => event.preventDefault());
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  canvas.addEventListener(type, event => { if (event.pointerId === stick.id) releaseStick(); });
}
new ResizeObserver(resize).observe(canvas);
resize();

reset();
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
  if (query.has("evolve")) grantWeapon(fighters[quickRoute].reward);
  const quickLv = Math.round(Number(query.get("lv")));
  if (quickLv >= 1) for (const weapon of hero.weapons) weapon.level = Math.min(10, quickLv);
  setMode("play");
  if (quickStageNo > 1) quickEnterStage(quickStageNo - 1);
}
// ===== 暫停選單：測試用選關、跳關、換人物 =====
// 選關版面固定 8 格（6 道主線＋2 道 EX）。stages 依序填入主線格；之後新增 { extra: true } 的關卡會自動填進 EX 格。
function stageSlots() {
  const names = ["第一關", "第二關", "第三關", "第四關", "第五關", "第六關", "EX 1", "EX 2"];
  const main = stages.filter(s => !s.extra), extra = stages.filter(s => s.extra);
  return names.map((name, i) => {
    const stage = i < 6 ? main[i] : extra[i - 6];
    return { name, extra: i >= 6, stage: stage ?? null, index: stage ? stages.indexOf(stage) : -1 };
  });
}
function runActive() { return ["play", "paused", "victory", "over"].includes(mode); }
// 跳到指定關卡：boss 0 = 開頭、1 = 直達中 BOSS、2 = 直達 BOSS。往後跳時比照 ?stage= 試玩網址補足等級與武器。
function jumpToStage(index, boss = 0) {
  if (!stages[index] || !runActive()) return false;
  if (index > 0) {
    hero.level = Math.max(hero.level, 8);
    grantWeapon(fighters[hero.character]?.reward);
    for (const weapon of hero.weapons) weapon.level = Math.max(weapon.level, 5);
  }
  enterStage(index);
  if (boss === 2) { routeStage = bossesCleared = 1; nextBossAt = elapsed + 2; }
  else if (boss === 1) stageStart = elapsed - currentStage().firstAt + 2;
  return true;
}
function skipStage() { return hasNextStage() && jumpToStage(stageIndex + 1); }
// 當下換人物：保留位置、體力、等級、經驗、大招量表與關卡進度；主武器換成新角色的（沿用等級），
// 原本拿到專屬獎勵武器就換成新角色的獎勵武器，通用次武器照留（天子要石、美鈴氣功彈只給本人）。
function switchCharacter(id) {
  const next = fighters[id];
  if (!next || !hero || id === hero.character || !runActive()) return false;
  const oldId = hero.character, old = fighters[oldId], primary = hero.weapons[0];
  const ownReward = hero.weapons.find(w => w !== primary && (w.id === old.reward || w.id === "mirror"));
  const hadReward = Boolean(ownReward) || primary.id === "longSword";
  const rewardLevel = ownReward?.level ?? primary.level;
  const keep = hero.weapons.filter(w => w !== primary && randomWeapons.includes(w.id) &&
    (w.id !== "pulse" || id === "tenshi") && (w.id !== "qiOrb" || id === "meiling"));
  if (!next.movement.src) {
    next.movement.src = `assets/${id}-movement.png`;
    next.blink.src = `assets/${id}-idle-blink.png`;
    next.eyeDrop.src = `assets/${id}-eye-drop.png`;
    useSheet(next.upper, id, true);
  }
  hero.character = id;
  hero.weapons = [{ id: next.primary, level: primary.level, timer: 0 }, ...keep];
  rememberWeapon(hero.weapons[0]);
  selectedWeapon = next.primary;
  if (hadReward) {
    grantWeapon(next.reward);
    const reward = hero.weapons.find(w => w.id === next.reward);
    if (reward && reward !== hero.weapons[0]) reward.level = Math.max(reward.level, rewardLevel);
  }
  hero.attack = 0; hero.pending = false; hero.activeWeapon = null; hero.dash = null; hero.ultimate = null;
  hero.frozen = 0; hero.gait = "walk"; hero.eyeDrop = null; hero.hurtFace = 0;
  const face = document.getElementById("faceIcon");
  if (face) face.src = `assets/${id}-portrait.png`;
  if (mode === "paused") setMode("paused");
  else { updateTimeStopLabel(); ui.timeStop.hidden = !ultimates[id]; }
  return true;
}
var pauseTools;
function buildPauseTools() {
  if (typeof document === "undefined" || typeof document.createElement !== "function") return false;
  // 放在武器清單上方，手機不用捲動就看得到。
  const anchor = document.getElementById("inventory");
  if (!anchor || typeof anchor.before !== "function") return false;
  const box = document.createElement("details");
  box.id = "pauseTools"; box.open = true; box.hidden = true;
  box.innerHTML = '<summary>測試選單（選關・跳關・換人物）</summary>' +
    '<h3>選關</h3><div id="stageSlots"></div>' +
    '<div class="toolRow"><button type="button" id="skipStage">⏭ 跳到下一關</button><button type="button" id="jumpMid">直達中 BOSS</button><button type="button" id="jumpBoss">直達 BOSS</button></div>' +
    '<h3>換人物（保留等級與進度）</h3><div id="charSwap" class="toolRow"></div>';
  anchor.before(box);
  box.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button || button.disabled) return;
    if (button.dataset.stage) jumpToStage(Number(button.dataset.stage));
    else if (button.id === "skipStage") skipStage();
    else if (button.id === "jumpMid") jumpToStage(stageIndex, 1);
    else if (button.id === "jumpBoss") jumpToStage(stageIndex, 2);
    else if (button.dataset.swap) switchCharacter(button.dataset.swap);
    refreshPauseTools();
  });
  return box;
}
function refreshPauseTools() {
  if (pauseTools === undefined) pauseTools = buildPauseTools();
  if (!pauseTools) return;
  const show = ["paused", "victory", "over"].includes(mode);
  pauseTools.hidden = !show;
  if (!show) return;
  const slots = pauseTools.querySelector("#stageSlots");
  slots.replaceChildren(...stageSlots().map(slot => {
    const button = document.createElement("button");
    button.type = "button";
    const small = document.createElement("small");
    if (slot.stage) {
      button.dataset.stage = String(slot.index);
      small.textContent = slot.stage.title;
      button.setAttribute("aria-current", String(slot.index === stageIndex));
    } else {
      button.disabled = true;
      small.textContent = "製作中";
    }
    button.append(slot.name, small);
    return button;
  }));
  pauseTools.querySelector("#skipStage").disabled = !hasNextStage();
  const swap = pauseTools.querySelector("#charSwap");
  swap.replaceChildren(...Object.keys(fighters).map(id => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.swap = id;
    button.textContent = fighters[id].name;
    button.setAttribute("aria-pressed", String(id === hero.character));
    return button;
  }));
}
// ===== 暫停選單區塊結束 =====
let previous = performance.now();
function frame(now) {
  const dt = Math.min((now - previous) / 1000, 1 / 30);
  previous = now;
  if (mode === "play") update(dt);
  else if (mode === "intro" && cine) updateCine(dt);
  render();
  requestAnimationFrame(frame);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => syncBgm());
else syncBgm();

requestAnimationFrame(frame);
