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
const fighters = {
  sakuya: { name: "咲夜", primary: "knife", reward: "fan",
    intro: [
      ["A", "本該不可能入侵的殭屍全都跑來了，源頭就是門口。"],
      ["B", "我不太清楚敵人是殭屍還是不乖乖守護門口的門番。"],
      ["C", "總之先一併清理吧。"]
    ] },
  tenshi: { name: "天子", primary: "sword", reward: "longSword",
    intro: [
      ["A", "這次可不是我當黑幕，但尋找黑幕不失為有趣之事。"],
      ["C", "這麼有趣的殭屍大爆發可不是年年都有呢。"]
    ] }
};
const weaponLore = {
  sword: "天界之寶，比那名居一族世代相傳用以控制緋紅色氣質之物。威力不在於其鋒利，而是能控制並引發氣候災害。",
  longSword: "天人心所微細，想時非有想之為是作「非想」，但仍有想之態，故為「非非想」。此天為世之頂，是此世道修者所能及的最高境界。",
  knife: "咲夜的飛刀，你以為有很多把嗎？瀟灑女僕的心細，只有她自己知道。毫不浪費地撿回每一把並同時時停重新研磨洗滌、再次使用，才能避免浪費與疾病的交互感染。",
  fan: "咲夜一手壓低刀鋒，另一手從反側切回。兩道銀光交錯之際，最後一刀已刺向正前方。",
  pulse: "鎮壓大地的靈石",
  bolt: "紅白巫女親手抄寫作為家計生計而販售。"
};
const weapons = {
  knife: { name: "飛刀", kind: "bolt", text: "瞄準最近敵人。Lv.5 開始可穿過一個目標。", damage: 1, gain: 1, range: 1.5, reach: 0.06, viewport: true, cooldown: 0.42 },
  sword: { name: "緋想劍", kind: "slash", text: "朝角色面向揮擊，命中正前方扇形內所有敵人。", damage: 2, gain: 1, range: 54, reach: 4, halfArc: Math.PI / 3, cooldown: 0.68 },
  fan: { name: "銀刃連舞", kind: "combo", text: "咲夜專屬。朝移動面向交替劈砍兩次，再向正中突刺。每段可命中範圍內的所有敵人。", damage: 2, gain: 1, range: 76, reach: 5, halfArc: Math.PI * 0.39, cooldown: 1.7 },
  longSword: { name: "非想非非想天", kind: "slash", text: "緋想劍的進化型態。繼承等級，以更高傷害和更大半徑環斬周身敵人。", damage: 4, gain: 1, range: 96, reach: 7, halfArc: Math.PI, cooldown: 0.68 },
  pulse: { name: "要石", kind: "pulse", text: "天子專屬。近身有敵時召喚要石砸落，落地震波命中落點周圍的敵人。", damage: 1, gain: 1, range: 65, reach: 4, cooldown: 3.4 },
  bolt: { name: "靈符", kind: "talisman", text: "通用武器。自動追蹤半個畫面長邊內的最近敵人。", damage: 1, gain: 1, range: 0.5, reach: 0.045, viewport: true, cooldown: 1.9 }
};
const randomWeapons = ["pulse", "bolt"];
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
  if (id === "longSword") {
    const sword = hero.weapons[0];
    if (sword.id !== "sword") return;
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
  if (spec.kind === "combo") return `每段傷害 ${stats.damage} · 劈砍半徑 ${range} · 突刺 ${thrustRange(stats.range)} px · 共三段`;
  const extra = stats.pierce ? " · 穿透 1 個敵人" : "";
  return `傷害 ${stats.damage} · ${spec.kind === "slash" || spec.kind === "pulse" ? "半徑" : "射程"} ${range}${extra}`;
}
for (const [id, fighter] of Object.entries(fighters)) {
  fighter.movement = new Image();
  fighter.upper = new Image();
  fighter.blink = new Image();
  fighter.eyeDrop = new Image();
  fighter.atlas = new Image();
  fighter.atlas.src = `assets/${id}-attack.png`;
}
let mode = "ready";
let seed, hero, enemies, knives, sparks, drops, sweeps, fallingStones, hostileShots, gateBoss, elapsed, defeats, spawnIn, nextBoss, selectedWeapon;

function reset(character = "sakuya") {
  const fighter = fighters[character];
  if (!fighter.movement.src) {
    fighter.movement.src = `assets/${character}-movement.png`;
    fighter.blink.src = `assets/${character}-idle-blink.png`;
    fighter.eyeDrop.src = `assets/${character}-eye-drop.png`;
    fighter.upper.src = `assets/${character}-attack-upper.png`;
  }
  seed = Math.floor(Math.random() * 2147483647);
  chunks.clear();
  plantHealth.clear();
  hero = { x: 0, y: 126, hp: 5, angle: Math.PI / 2, attackAngle: Math.PI / 2,
    attack: 0, attackDuration: 0.29, activeWeapon: null, pending: false, invulnerable: 0, walking: false, poseClock: 0, blinkTime: -2.3, eyeDrop: null, gait: "walk", stridePhase: 0, moveHold: 0,
    character, xp: 0, level: 1, facing: Math.PI / 2, timeCharge: 0, frozen: 0, dustTimer: 0,
    weapons: [{ id: fighters[character].primary, level: 1, timer: 0 }] };
  enemies = [];
  knives = [];
  sparks = [];
  drops = [];
  sweeps = [];
  fallingStones = [];
  hostileShots = [];
  gateBoss = null;
  elapsed = defeats = 0;
  spawnIn = 0.8;
  nextBoss = 60;
  selectedWeapon = fighters[character].primary;
  ui.bossHealth.hidden = true;
  ui.objective.textContent = "守到 03:00 · 北側是紅魔館大門";
}

function clampPosition(actor, padding = 8) {
  actor.x = Math.max(arena.left + padding, Math.min(arena.right - padding, actor.x));
  actor.y = Math.max(arena.top + padding, Math.min(arena.bottom - padding, actor.y));
}

function resize() {
  const box = canvas.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const scale = Math.max(1, Math.round(Math.min(box.width, box.height) / 310));
  width = canvas.width = Math.max(1, Math.round(box.width / scale));
  height = canvas.height = Math.max(1, Math.round(box.height / scale));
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
  const hp = plantHealth.get(prop.id) ?? prop.maxHp;
  if (prop.kind === 0 && hp === 0) {
    rect(x-5,y-2,10,4,"#483c41");
    rect(x-3,y-4,7,4,"#805c53");
    rect(x-3,y-5,7,2,"#bc9977");
  } else if (prop.kind === 0) {
    rect(x - 10, y - 3, 23, 6, "#191923");
    rect(x - 2, y - 13, 5, 15, "#614a48");
    rect(x - 9, y - 20, 18, 12, "#272638");
    rect(x - 6, y - 23, 13, 14, "#46384c");
    rect(x - 9, y - 16, 15, 7, "#634453");
    rect(x - 5, y - 19, 5, 3, "#85555a");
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
  if (hero.attack > 0) {
    const clip = spritePoses.characters[hero.character][hero.activeWeapon.id];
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
  if (e.gateBoss) {
    drawGateBoss(e, x, y);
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

function drawGate(left, top) {
  const y = -top;
  const first = Math.max(arena.left, Math.floor(left / 24) * 24);
  const last = Math.min(arena.right, left + width + 24);
  for (let x = first; x < last; x += 24) {
    if (Math.abs(x) < 66) continue;
    rect(x - left, y - 27, 23, 28, "#492a3b");
    rect(x - left, y - 29, 24, 5, "#7a4351");
    rect(x - left + 3, y - 19, 18, 2, "#684251");
    rect(x - left + 6, y - 9, 16, 1, "#322435");
  }
  for (const x of [-72, 59]) {
    rect(x - left, y - 39, 13, 40, "#693b4d");
    rect(x - left - 3, y - 40, 19, 6, "#b56c64");
    rect(x - left + 4, y - 28, 5, 6, "#ffd18b");
  }
  rect(-59 - left, y - 39, 118, 7, "#8d4d57");
  rect(-59 - left, y - 32, 118, 32, "#302438");
  for (let x = -55; x <= 55; x += 10) rect(x - left, y - 30, 3, 30, "#997267");
  rect(-59 - left, y - 15, 118, 3, "#76545b");
  rect(-4 - left, y - 16, 8, 8, "#dd9e62");
  if (y > -42 && y < height + 42) {
    ctx.fillStyle = "#ffe1bf";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("紅魔館", -left, y - 45);
  }
}

function drawGateBoss(enemy, x, y) {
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

function render() {
  const left = Math.round(hero.x - width / 2);
  const top = Math.round(hero.y - height / 2);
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
  drawGate(left, top);
  const draws = [];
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
    rect(shot.x - left - 3, shot.y - top - 3, 7, 7, shot.color);
    rect(shot.x - left - 1, shot.y - top - 1, 3, 3, "#fff1c7");
  }
  for (const sweep of sweeps) drawSweep(sweep, left, top);
  for (const stone of fallingStones) drawKeystone(stone, left, top);
  for (const s of sparks) rect(s.x - left, s.y - top - 8, 2, 2, s.color);
  if (hero.frozen > 0) rect(0, 0, width, height, "#9b8fd83d");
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
    const duration = 0.21;
    sweeps.push({ x: stone.x, y: stone.y, angle: 0, range: stone.range,
      halfArc: Math.PI, duration, life: duration, earth: true });
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8;
      const speed = i % 2 ? 75 : 113;
      sparks.push({ x: stone.x, y: stone.y + 8, dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed, life: 0.27, color: i % 2 ? "#a994a7" : "#e2c08b" });
    }
    for (const enemy of enemies) {
      if (Math.hypot(enemy.x - stone.x, enemy.y - stone.y) <= stone.range) hitEnemy(enemy, stone.damage);
    }
    for (const plant of nearbyPlants(stone.x, stone.y, stone.range)) hitPlant(plant, stone.damage);
  }
  fallingStones = fallingStones.filter(stone => stone.age < stone.fallTime + 0.35);
}

function drawSweep(sweep, left, top) {
  const x = Math.round(sweep.x - left);
  const y = Math.round(sweep.y - top);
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
  ctx.fillStyle = fire ? "#ff596334" : "#c3e8f130";
  ctx.fill();

  if (style === "thrust") {
    ctx.rotate(angle);
    const breadth = range * Math.sin(halfArc);
    for (const [scale, color] of [[1, "#8ab8cc"], [0.48, "#e3fffa"], [0.17, "#fff"]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(range * 0.55, -breadth * scale);
      ctx.lineTo(range, 0);
      ctx.lineTo(range * 0.45, breadth * scale);
      ctx.fill();
    }
  } else {
    const steps = halfArc === Math.PI ? 72 : 32;
    const point = (a, r) => ctx.lineTo(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r));
    const reverse = style === "backhand";
    const head = Math.min(1, 0.22 + progress * 2.4);
    for (const [depth, color] of (fire
      ? [[0.35, "#bd334c"], [0.24, "#ff643b"], [0.13, "#ffbd54"], [0.05, "#fff3b0"]]
      : [[0.22, "#789bae"], [0.15, "#cbe8e5"], [0.07, "#fbffff"]])) {
      ctx.beginPath();
      const polar = t => reverse ? end - t * (end - start) : start + t * (end - start);
      for (let i = 0; i <= steps; i++) point(polar(head*i/steps), range);
      for (let i = steps; i >= 0; i--) {
        const t = i/steps;
        const flame = fire ? 0.55 + 0.65 * ((i * 7) % 9) / 8 : 1;
        point(polar(head*t), range * (1 - depth * flame * Math.sin(Math.PI*t)));
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  ctx.restore();
}

function nearestEnemy() {
  let target = null;
  let distance = Infinity;
  for (const enemy of enemies) {
    if (enemy.hp <= 0) continue;
    const gap = Math.hypot(enemy.x - hero.x, enemy.y - hero.y);
    if (gap < distance) {
      target = enemy;
      distance = gap;
    }
  }
  return { target, distance };
}

function hitEnemy(enemy, damage) {
  if (enemy.hp <= 0) return;
  enemy.hp -= damage;
  burst(enemy.x, enemy.y, "#f6bc9f");
  if (enemy.gateBoss) {
    enemy.flash = 0.14;
    if (enemy.hp <= 0) {
      enemy.downed = 1.15;
      hostileShots = [];
      defeats++;
      burst(enemy.x, enemy.y, "#ff6996");
      burst(enemy.x, enemy.y - 18, "#ffd099");
    }
    return;
  }
  if (enemy.hp > 0) return;
  defeats++;
  if (hero.character === "sakuya" && hero.frozen <= 0) hero.timeCharge = Math.min(100, hero.timeCharge + (enemy.boss ? 18 : 5));
  drops.push({ x: enemy.x, y: enemy.y, xp: enemy.boss ? 5 : 1 });
  const reward = fighters[hero.character].reward;
  if (enemy.boss && !hero.weapons.some(weapon => weapon.id === reward) && !drops.some(drop => drop.weapon === reward)) {
    drops.push({ x: enemy.x + 13, y: enemy.y, weapon: reward });
  }
  if (Math.random() < 0.08) drops.push({ x: enemy.x + 7, y: enemy.y, heart: true });
}

function projectile(angle, distance, stats, target = null) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const handle = Math.random() < 0.5 ? "#742e42" : "#245545";
  const speed = target ? 205 : 330;
  knives.push({ x: hero.x, y: hero.y, dx, dy, life: distance / speed, distance, remaining: distance,
    speed, damage: stats.damage, remainingHits: 1 + stats.pierce, hit: new Set(), handle,
    homing: Boolean(target), target });
}

function inSweep(enemy, angle, range, halfArc) {
  const x = enemy.x - hero.x;
  const y = enemy.y - hero.y;
  const gap = Math.hypot(x, y);
  return gap <= range && (halfArc === Math.PI || gap === 0 ||
    Math.cos(Math.atan2(y, x) - angle) >= Math.cos(halfArc));
}

function thrustRange(range) {
  return Math.round(range * 1.25);
}

function bladeHit(angle, range, halfArc, damage, style, duration) {
  sweeps.push({ x: hero.x, y: hero.y, angle, range, halfArc, style, duration, life: duration });
  for (const enemy of enemies) {
    if (inSweep(enemy, angle, range, halfArc)) hitEnemy(enemy, damage);
  }
  for (const plant of nearbyPlants(hero.x, hero.y, range)) {
    if (inSweep(plant, angle, range, halfArc)) hitPlant(plant, damage);
  }
}

function comboHit(weapon, angle, stage) {
  const stats = weaponStats(weapon.id, weapon.level);
  if (stage === 2) bladeHit(angle, thrustRange(stats.range), Math.PI / 9, stats.damage, "thrust", 0.17);
  else bladeHit(angle, stats.range, weapons.fan.halfArc, stats.damage, stage ? "backhand" : "cut", 0.15);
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
    projectile(angle, range, stats);
    return;
  }
  if (spec.kind === "talisman") {
    const { target, distance } = nearestEnemy();
    if (target && distance <= range) projectile(angle, range, stats, target);
    return;
  }
  if (spec.kind === "combo") {
    comboHit(weapon, angle, 0);
    return;
  }
  const halfArc = spec.halfArc ?? Math.PI;
  const duration = id === "longSword" ? 0.31 : 0.18;
  bladeHit(angle, range, halfArc, stats.damage, "flame", duration);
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

function spawn(wave, boss = false) {
  const angle = Math.random() * Math.PI * 2;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const range = Math.min((width / 2 + 23) / Math.abs(dx), (height / 2 + 23) / Math.abs(dy));
  const hp = boss ? 18 + wave.minute * 4 : wave.hp;
  const enemy = { x: hero.x + dx * range, y: hero.y + dy * range, angle, hp, maxHp: hp, boss,
    phase: Math.random() * 5, speed: boss ? 45 : 28 + Math.random() * 12 + Math.min(22, elapsed / 9),
    windup: 0, snap: 0, cooldown: 0 };
  clampPosition(enemy, 14);
  enemies.push(enemy);
}

function spawnGateBoss() {
  const hp = 150;
  gateBoss = { gateBoss: true, x: 0, y: 40, hp, maxHp: hp, angle: Math.PI / 2,
    volley: 1.5, pattern: 0, flash: 0, downed: 0 };
  enemies.push(gateBoss);
}

function updateGateBoss(enemy, dt) {
  enemy.flash = Math.max(0, enemy.flash - dt);
  const dx = hero.x - enemy.x;
  const dy = hero.y - enemy.y;
  const distance = Math.hypot(dx, dy);
  if (distance > 105) {
    enemy.x += dx / distance * 40 * dt;
    enemy.y += dy / distance * 40 * dt;
    clampPosition(enemy, 26);
  }
  enemy.volley -= dt;
  if (enemy.volley > 0) return;
  const angle = Math.atan2(dy, dx);
  const ring = enemy.pattern++ % 2 === 0;
  const count = ring ? 16 : 9;
  for (let i = 0; i < count; i++) {
    const aim = ring ? angle + (i + 0.5) * 2 * Math.PI / count : angle + (i - 4) * 0.17;
    const speed = ring ? 96 : 132;
    hostileShots.push({ x: enemy.x, y: enemy.y, dx: Math.cos(aim) * speed,
      dy: Math.sin(aim) * speed, color: ring ? "#ff6b94" : "#ff9c6e", life: 5 });
  }
  enemy.volley = 2.45;
}

function damageHero() {
  if (hero.invulnerable > 0 || hero.hp <= 0) return;
  hero.hp--;
  hero.invulnerable = 0.85;
  burst(hero.x, hero.y, "#ff8e8b");
  if (!hero.hp) setMode("over");
}

function activateTimeStop() {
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
}

function moveSpeed() {
  return hero.character === "tenshi" ? 101 + Math.min(28, (hero.level - 1) * 2.5) : 91;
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
  if (gateBoss?.downed > 0) {
    gateBoss.downed -= dt;
    for (const spark of sparks) {
      spark.x += spark.dx * dt;
      spark.y += spark.dy * dt;
      spark.life -= dt;
    }
    sparks = sparks.filter(spark => spark.life > 0);
    if (gateBoss.downed <= 0) {
      enemies = enemies.filter(enemy => enemy !== gateBoss);
      setMode("victory");
    }
    return;
  }
  const stopped = hero.frozen > 0;
  const worldDt = stopped ? 0 : dt;
  elapsed += worldDt;
  hero.frozen = Math.max(0, hero.frozen - dt);
  if (hero.character === "sakuya" && !stopped) hero.timeCharge = Math.min(100, hero.timeCharge + dt * 1.25);
  const keyX = Number(keys.has("KeyD") || keys.has("ArrowRight")) - Number(keys.has("KeyA") || keys.has("ArrowLeft"));
  const keyY = Number(keys.has("KeyS") || keys.has("ArrowDown")) - Number(keys.has("KeyW") || keys.has("ArrowUp"));
  const dx = stick.id === null ? keyX : stick.dx;
  const dy = stick.id === null ? keyY : stick.dy;
  const speed = Math.hypot(dx, dy);
  hero.poseClock += dt;
  updateLocomotion(dx, dy, speed, dt);
  hero.attack = Math.max(0, hero.attack - dt);
  hero.invulnerable = Math.max(0, hero.invulnerable - dt);
  const combo = hero.activeWeapon?.id === "fan";
  const progress = 1 - hero.attack / hero.attackDuration;
  if (hero.pending && progress >= spritePoses.attackProgress[combo ? 1 : 3]) {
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
  for (const weapon of hero.weapons) {
    weapon.timer -= dt;
    if (hero.attack > 0 || weapon.timer > 0) continue;
    if (chosen && chosen.timer <= weapon.timer) continue;
    const spec = weapons[weapon.id];
    const range = worldRange(weapon.id, weaponStats(weapon.id, weapon.level));
    const directional = spec.kind === "combo" || spec.kind === "slash";
    let aim = target;
    if (directional) {
      const reaches = actor => inSweep(actor, hero.facing, range, spec.halfArc) ||
        (spec.kind === "combo" && inSweep(actor, hero.facing, thrustRange(range), Math.PI / 9));
      if (!enemies.some(enemy => enemy.hp > 0 && reaches(enemy))) {
        const reach = spec.kind === "combo" ? thrustRange(range) : range;
        if (![...nearbyPlants(hero.x, hero.y, reach)].some(reaches)) continue;
      }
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
    chosenAngle = directional ? hero.facing : Math.atan2(aim.y - hero.y, aim.x - hero.x);
  }
  if (chosen) {
    chosen.timer = weapons[chosen.id].cooldown;
    hero.activeWeapon = { id: chosen.id, level: chosen.level };
    hero.attackDuration = chosen.id === "fan" ? 0.58 : chosen === hero.weapons[0] ? 0.29 : 0.20;
    hero.comboStage = 1;
    hero.attack = hero.attackDuration;
    hero.angle = hero.attackAngle = chosenAngle;
    hero.pending = true;
  }
  updateBlink(dt);
  const wave = waveStats(elapsed);
  if (!gateBoss && elapsed >= 180) spawnGateBoss();
  if (!gateBoss && !stopped && elapsed >= nextBoss && !enemies.some(enemy => enemy.boss && enemy.hp > 0)) {
    spawn(wave, true);
    nextBoss = elapsed + 120;
  }
  spawnIn -= worldDt;
  if (!stopped && spawnIn <= 0) {
    for (let i = 0; i < wave.count && enemies.length < wave.cap; i++) spawn(wave);
    spawnIn = wave.interval;
  }
  for (const sweep of sweeps) sweep.life -= dt;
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
    const travel = Math.min(k.remaining, k.speed * dt);
    const startX = k.x, startY = k.y;
    k.x += k.dx * travel;
    k.y += k.dy * travel;
    k.remaining -= travel;
    k.life = k.remaining / k.speed;
    for (const plant of nearbyPlants((startX+k.x)/2, (startY+k.y)/2, travel/2+8)) {
      if (k.hit.has(plant.id)) continue;
      const along = Math.max(0, Math.min(travel, (plant.x-startX)*k.dx + (plant.y-startY)*k.dy));
      if (Math.hypot(plant.x-startX-along*k.dx, plant.y-startY-along*k.dy) > 8) continue;
      k.hit.add(plant.id);
      hitPlant(plant, k.damage);
    }
    for (const enemy of enemies) {
      if (enemy.hp <= 0 || k.hit.has(enemy) || Math.hypot(enemy.x - k.x, enemy.y - k.y) >= (enemy.gateBoss ? 22 : enemy.boss ? 15 : 9)) continue;
      k.hit.add(enemy);
      hitEnemy(enemy, k.damage);
      if (--k.remainingHits === 0) {
        k.life = 0;
        break;
      }
    }
  }
  knives = knives.filter(k => k.life > 0);
  enemies = enemies.filter(e => e.hp > 0 && (e.gateBoss || e.boss || Math.hypot(e.x - hero.x, e.y - hero.y) < Math.max(width, height) * 2.3));
  for (const e of enemies) {
    if (stopped || gateBoss?.downed > 0) break;
    if (e.gateBoss) {
      updateGateBoss(e, dt);
      continue;
    }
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
        if (distance < (e.boss ? 27 : 19)) damageHero();
        if (mode === "over") break;
      }
    } else if (distance <= (e.boss ? 22 : 14) && e.cooldown <= 0) {
      e.windup = 0.34;
    } else if (distance > 11 && e.snap === 0) {
      e.x += x / distance * e.speed * dt;
      e.y += y / distance * e.speed * dt;
      clampPosition(e);
    }
  }
  if (!stopped && !gateBoss?.downed && mode === "play") {
    hostileShots = hostileShots.filter(shot => {
      shot.x += shot.dx * dt;
      shot.y += shot.dy * dt;
      shot.life -= dt;
      if (Math.hypot(shot.x - hero.x, shot.y - hero.y) < 10) {
        damageHero();
        return false;
      }
      return shot.life > 0 && shot.x >= arena.left && shot.x <= arena.right &&
        shot.y >= arena.top && shot.y <= arena.bottom;
    });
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
      if (!stopped && gap > 800 && !drop.weapon) return false;
      if (drop.heart && hero.hp === 5) return true;
      if (gap <= 10) {
        if (drop.weapon) grantWeapon(drop.weapon);
        else if (drop.heart) hero.hp++;
        else hero.xp += drop.xp;
        return false;
      }
      if (gap < 32 || stopped) {
        const travel = Math.min(gap, (stopped ? Math.max(380, gap * 2.5) : 140) * dt);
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
    ui.objective.textContent = "門番・紅美鈴";
  }
  updateTimeStopLabel();
}

let dialogueIndex = 0;

function showDialogueLine() {
  const fighter = fighters[hero.character];
  const [expression, line] = fighter.intro[dialogueIndex];
  ui.talkPortrait.src = `assets/${hero.character}-talk-${expression}.webp`;
  ui.headline.textContent = fighter.name;
  ui.description.textContent = line;
  ui.action.textContent = dialogueIndex + 1 === fighter.intro.length ? "開始戰鬥" : "下一句";
}

function setMode(next) {
  mode = next;
  ui.overlay.hidden = next === "play";
  ui.hud.hidden = next === "ready" || next === "intro";
  ui.pause.disabled = next !== "play" && next !== "paused";
  ui.select.hidden = next !== "ready";
  ui.upgrades.hidden = next !== "upgrade";
  ui.inventory.hidden = next !== "paused" && next !== "codex";
  ui.backToSelect.hidden = next !== "paused";
  ui.codex.hidden = next !== "ready";
  ui.action.hidden = !["paused", "over", "codex", "victory", "intro"].includes(next);
  ui.overlay.classList.toggle("intro", next === "intro");
  canvas.classList.toggle("cutIn", next === "intro");
  ui.talkPortrait.hidden = next !== "intro";
  ui.timeStop.hidden = next === "ready" || next === "codex" || hero.character !== "sakuya";
  updateTimeStopLabel();
  ui.pause.textContent = next === "paused" ? "繼續" : "暫停";
  if (next !== "play") {
    keys.clear();
    releaseStick();
  }
  if (next === "paused") {
    ui.headline.textContent = "遊戲暫停";
    ui.description.textContent = "點選武器查看升級。返回選角會結束本局。";
    ui.action.textContent = "繼續遊戲";
    showInventory();
  }
  if (next === "ready") {
    ui.headline.textContent = "選擇角色";
    ui.description.textContent = "在紅魔館門前守到三分鐘，擊退門番。持續移動可加速，搖桿輕推可慢走。";
  }
  if (next === "intro") {
    dialogueIndex = 0;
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
    ui.description.textContent = "紅美鈴倒下了。擊倒 " + defeats + " 名敵人。";
    ui.action.textContent = "返回選角";
  }
  if (next === "over") {
    ui.headline.textContent = "守線失守";
    ui.description.textContent = "存活 " + Math.floor(elapsed) + " 秒，擊倒 " + defeats + " 隻殭屍。";
    ui.action.textContent = "再玩一局";
  }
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
    if (dialogueIndex + 1 < fighters[hero.character].intro.length) {
      dialogueIndex++;
      showDialogueLine();
      return;
    }
    rememberWeapon(hero.weapons[0]);
  }
  setMode(mode === "paused" || mode === "intro" ? "play" : "ready");
  ui.action.blur();
});
ui.backToSelect.addEventListener("click", () => {
  if (mode !== "paused") return;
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
let previous = performance.now();
function frame(now) {
  const dt = Math.min((now - previous) / 1000, 1 / 30);
  previous = now;
  if (mode === "play") update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
