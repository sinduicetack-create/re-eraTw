"use strict";

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const { width, height } = canvas;
const chunkSize = 192;
const tileSize = 16;
const keys = new Set();
const pointer = { x: 0, y: 0, down: false };
const aimKeys = ["Numpad6", "Numpad3", "Numpad2", "Numpad1", "Numpad4", "Numpad7", "Numpad8", "Numpad9"];
const chunks = new Map();
const ui = Object.fromEntries(["pause", "hud", "hearts", "timer", "score", "overlay", "headline", "description", "action"].map(id => [id, document.getElementById(id)]));
let mode = "ready";
let seed, hero, enemies, knives, sparks, elapsed, defeats, spawnIn;

function reset() {
  seed = Math.floor(Math.random() * 2147483647);
  chunks.clear();
  hero = { x: 0, y: 0, hp: 5, angle: Math.PI / 2, cooldown: 0, attack: 0, invulnerable: 0, walking: false };
  enemies = [];
  knives = [];
  sparks = [];
  elapsed = defeats = 0;
  spawnIn = 0.8;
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
      if (Math.hypot(px, py) > 24) props.push({ x: px, y: py, kind: Math.floor(hash(x, y, i * 3 + 3) * 5) });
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

function scenery(prop, x, y) {
  if (prop.kind <= 1) {
    rect(x - 10, y - 3, 23, 6, "#191923");
    rect(x - 2, y - 13, 5, 15, "#614a48");
    rect(x - 9, y - 20, 18, 12, "#272638");
    rect(x - 6, y - 23, 13, 14, "#46384c");
    rect(x - 9, y - 16, 15, 7, "#634453");
    rect(x - 5, y - 19, 5, 3, "#85555a");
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
  const cycle = hero.walking ? Math.floor(elapsed * 13) % 2 : 0;
  const face = Math.cos(hero.angle) < -0.2 ? -1 : 1;
  const back = Math.sin(hero.angle) < -0.55;
  rect(x - 8, y - 2, 16, 5, "#141420");
  rect(x - 6, y - 12, 12, 9, "#221931");
  rect(x - 5, y - 13, 10, 8, "#a13e66");
  rect(x - 3, y - 12, 6, 7, "#efadb2");
  rect(x - 5, y - 5, 4, 4 + cycle, "#473243");
  rect(x + 2, y - 5, 4, 5 - cycle, "#473243");
  rect(x - 7, y - 23, 14, 12, "#201a29");
  rect(x - 6, y - 22, 12, 11, "#c57252");
  rect(x - 5, y - 23, 10, 4, "#f0ae70");
  if (!back) {
    rect(x - 4, y - 18, 9, 6, "#f9c59f");
    rect(x + face * 2, y - 16, 2, 2, "#412e43");
  }
  rect(x - 7, y - 20, 14, 2, "#f6c376");
  rect(x - 5, y - 25, 4, 4, "#a13e66");
  if (hero.attack > 0) {
    const reach = hero.attack > 0.095 ? 7 : 11;
    const ax = Math.cos(hero.angle);
    const ay = Math.sin(hero.angle);
    rect(x + ax * reach - 2, y - 10 + ay * reach - 2, 5, 5, "#ffcb9e");
    rect(x + ax * (reach + 5) - 1, y - 10 + ay * (reach + 5), 3, 2, "#f7edf9");
  }
}

function zombie(e, x, y) {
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
      rect(x, y, tileSize, tileSize, road ? "#373140" : tiles[Math.floor(n * tiles.length)]);
      rect(x + 4, y + 7, 3, 1, road ? "#514252" : "#413447");
    }
  }
  const draws = [];
  for (let cy = Math.floor((top - 26) / chunkSize); cy <= Math.floor((top + height + 26) / chunkSize); cy++) {
    for (let cx = Math.floor((left - 26) / chunkSize); cx <= Math.floor((left + width + 26) / chunkSize); cx++) {
      for (const prop of chunk(cx, cy)) draws.push({ y: prop.y, draw: () => scenery(prop, prop.x - left, prop.y - top) });
    }
  }
  for (const e of enemies) draws.push({ y: e.y, draw: () => zombie(e, e.x - left, e.y - top) });
  draws.push({ y: hero.y, draw: () => runner(hero.x - left, hero.y - top) });
  draws.sort((a, b) => a.y - b.y);
  for (const item of draws) item.draw();
  for (const k of knives) {
    const x = Math.round(k.x - left);
    const y = Math.round(k.y - top - 10);
    for (let i = 0; i < 9; i++) rect(x - k.dx * i, y - k.dy * i, 2, 2, i < 5 ? "#fff0dc" : "#a986b8");
  }
  for (const s of sparks) rect(s.x - left, s.y - top - 8, 2, 2, s.color);
}

function burst(x, y, color) {
  for (let i = 0; i < 8; i++) {
    const angle = Math.random() * Math.PI * 2;
    sparks.push({ x, y, dx: Math.cos(angle) * 45, dy: Math.sin(angle) * 45, life: 0.28, color });
  }
}

function spawn() {
  const angle = Math.random() * Math.PI * 2;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const range = Math.min((width / 2 + 23) / Math.abs(dx), (height / 2 + 23) / Math.abs(dy));
  enemies.push({ x: hero.x + dx * range, y: hero.y + dy * range, angle, hp: 2, phase: Math.random() * 5, speed: 28 + Math.random() * 12 + Math.min(22, elapsed / 9), windup: 0, snap: 0, cooldown: 0 });
}

function update(dt) {
  elapsed += dt;
  const dx = Number(keys.has("KeyD") || keys.has("ArrowRight")) - Number(keys.has("KeyA") || keys.has("ArrowLeft"));
  const dy = Number(keys.has("KeyS") || keys.has("ArrowDown")) - Number(keys.has("KeyW") || keys.has("ArrowUp"));
  const speed = Math.hypot(dx, dy);
  hero.walking = speed > 0;
  if (speed) {
    hero.x += dx / speed * 91 * dt;
    hero.y += dy / speed * 91 * dt;
    hero.angle = Math.atan2(dy, dx);
  }
  hero.cooldown -= dt;
  hero.attack = Math.max(0, hero.attack - dt);
  hero.invulnerable = Math.max(0, hero.invulnerable - dt);
  const aimed = aimKeys.findIndex(code => keys.has(code));
  const locked = keys.has("Numpad5");
  if (aimed >= 0) hero.angle = aimed * Math.PI / 4;
  else if (locked && enemies.length) {
    const target = enemies.reduce((closest, enemy) => Math.hypot(enemy.x - hero.x, enemy.y - hero.y) < Math.hypot(closest.x - hero.x, closest.y - hero.y) ? enemy : closest);
    hero.angle = Math.atan2(target.y - hero.y, target.x - hero.x);
  } else if (pointer.down) hero.angle = Math.atan2(pointer.y - (height / 2 - 10), pointer.x - width / 2);
  if ((pointer.down || keys.has("Space") || aimed >= 0 || locked) && hero.cooldown <= 0) {
    const vx = Math.cos(hero.angle);
    const vy = Math.sin(hero.angle);
    knives.push({ x: hero.x + vx * 9, y: hero.y + vy * 9, dx: vx, dy: vy, life: 0.85 });
    hero.cooldown = 0.24;
    hero.attack = 0.16;
  }
  spawnIn -= dt;
  if (spawnIn <= 0) {
    if (enemies.length < 65) spawn();
    spawnIn = Math.max(0.36, 1.45 - elapsed / 100);
  }
  for (const k of knives) {
    k.x += k.dx * 255 * dt;
    k.y += k.dy * 255 * dt;
    k.life -= dt;
    const hit = enemies.find(e => e.hp > 0 && Math.hypot(e.x - k.x, e.y - k.y) < 9);
    if (hit) {
      hit.hp--;
      k.life = 0;
      burst(k.x, k.y, "#f6bc9f");
      if (!hit.hp) defeats++;
    }
  }
  knives = knives.filter(k => k.life > 0);
  enemies = enemies.filter(e => e.hp > 0 && Math.hypot(e.x - hero.x, e.y - hero.y) < 540);
  for (const e of enemies) {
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
        if (distance < 19 && hero.invulnerable <= 0) {
          hero.hp--;
          hero.invulnerable = 0.85;
          burst(hero.x, hero.y, "#ff8e8b");
          if (!hero.hp) {
            setMode("over");
            break;
          }
        }
      }
    } else if (distance <= 14 && e.cooldown <= 0) {
      e.windup = 0.34;
    } else if (distance > 11 && e.snap === 0) {
      e.x += x / distance * e.speed * dt;
      e.y += y / distance * e.speed * dt;
    }
  }
  for (const s of sparks) {
    s.x += s.dx * dt;
    s.y += s.dy * dt;
    s.life -= dt;
  }
  sparks = sparks.filter(s => s.life > 0);
  ui.hearts.textContent = "♥".repeat(hero.hp) + "♡".repeat(5 - hero.hp);
  ui.timer.textContent = Math.floor(elapsed / 60).toString().padStart(2, "0") + ":" + (Math.floor(elapsed) % 60).toString().padStart(2, "0");
  ui.score.textContent = defeats.toString().padStart(2, "0");
}

function setMode(next) {
  mode = next;
  ui.overlay.hidden = next === "play";
  ui.hud.hidden = next === "ready";
  ui.pause.disabled = next === "ready" || next === "over";
  ui.pause.textContent = next === "paused" ? "繼續" : "暫停";
  if (next !== "play") {
    keys.clear();
    pointer.down = false;
  }
  if (next === "paused") {
    ui.headline.textContent = "遊戲暫停";
    ui.description.textContent = "準備好就回到街區。";
    ui.action.textContent = "繼續遊戲";
  }
  if (next === "over") {
    ui.headline.textContent = "守線失守";
    ui.description.textContent = "存活 " + Math.floor(elapsed) + " 秒，擊倒 " + defeats + " 隻殭屍。";
    ui.action.textContent = "再玩一局";
  }
}

ui.action.addEventListener("click", () => {
  if (mode !== "paused") reset();
  setMode("play");
  ui.action.blur();
});
function togglePause() {
  if (mode === "play" || mode === "paused") setMode(mode === "play" ? "paused" : "play");
}
ui.pause.addEventListener("click", togglePause);
const inputKeys = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Numpad5", ...aimKeys]);
window.addEventListener("keydown", event => {
  if (event.code === "Escape" && !event.repeat) togglePause();
  if (mode !== "play" || !inputKeys.has(event.code)) return;
  event.preventDefault();
  keys.add(event.code);
});
window.addEventListener("keyup", event => keys.delete(event.code));
window.addEventListener("blur", () => { if (mode === "play") setMode("paused"); });
function movePointer(event) {
  const box = canvas.getBoundingClientRect();
  pointer.x = (event.clientX - box.left) / box.width * width;
  pointer.y = (event.clientY - box.top) / box.height * height;
}
canvas.addEventListener("pointermove", movePointer);
canvas.addEventListener("pointerdown", event => {
  if (event.button !== 0 || mode !== "play") return;
  movePointer(event);
  pointer.down = true;
  canvas.setPointerCapture(event.pointerId);
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  canvas.addEventListener(type, () => { pointer.down = false; });
}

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
