"use strict";

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
let { width, height } = canvas;
const chunkSize = 256;
const tileSize = 16;
const keys = new Set();
const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 };
const chunks = new Map();
const ui = Object.fromEntries(["pause", "hud", "hearts", "timer", "score", "overlay", "headline", "description", "action", "level", "xp", "select", "upgrades", "joystick"].map(id => [id, document.getElementById(id)]));
const fighters = {
  sakuya: { name: "咲夜", weapon: "飛刀", damage: 1, cooldown: 0.42 },
  tenshi: { name: "天子", weapon: "緋想劍", damage: 2, cooldown: 0.68 }
};
const secondaryWeapons = [
  { name: "護身浮石", kind: "pulse", damage: 1, cooldown: 3.4 },
  { name: "追風刃", kind: "bolt", damage: 1, cooldown: 2.5 }
];
for (const [id, fighter] of Object.entries(fighters)) {
  fighter.atlas = new Image();
  fighter.atlas.src = `assets/${id}-attack.png`;
}
let mode = "ready";
let seed, hero, enemies, knives, sparks, drops, elapsed, defeats, spawnIn;

function reset(character = "sakuya") {
  seed = Math.floor(Math.random() * 2147483647);
  chunks.clear();
  hero = { x: 0, y: 0, hp: 5, angle: Math.PI / 2, attackAngle: Math.PI / 2,
    cooldown: 0, attack: 0, pending: false, invulnerable: 0, walking: false,
    character, xp: 0, level: 1, weaponLevel: 1, secondary: [] };
  enemies = [];
  knives = [];
  sparks = [];
  drops = [];
  elapsed = defeats = 0;
  spawnIn = 0.8;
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
  const atlas = fighters[hero.character].atlas;
  if (!atlas.complete || !atlas.naturalWidth) return;
  const angle = hero.attack > 0 ? hero.attackAngle : hero.angle;
  const row = (Math.round(angle / (Math.PI / 4)) + 8) % 8;
  const time = 0.29 - hero.attack;
  const column = hero.attack <= 0 || time < 0.075 ? 0 : time < 0.14 ? 1 : time < 0.195 ? 2 : 3;
  const bob = hero.walking && hero.attack <= 0 ? Math.floor(elapsed * 13) % 2 : 0;
  ctx.drawImage(atlas, column * 48, row * 48, 48, 48, Math.round(x) - 24, Math.round(y) - 35 - bob, 48, 48);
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
  for (const drop of drops) {
    const x = drop.x - left;
    const y = drop.y - top + Math.round(Math.sin(elapsed * 6 + drop.x) * 2);
    if (drop.heart) {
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
    for (let i = 0; i < 9; i++) rect(x - k.dx * i, y - k.dy * i, 2, 2, i < 5 ? "#fff0dc" : "#a986b8");
  }
  for (const s of sparks) rect(s.x - left, s.y - top - 8, 2, 2, s.color);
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
  if (enemy.hp > 0) return;
  defeats++;
  drops.push({ x: enemy.x, y: enemy.y, heart: false });
  if (Math.random() < 0.08) drops.push({ x: enemy.x + 7, y: enemy.y, heart: true });
}

function projectile(angle, distance, damage) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  knives.push({ x: hero.x, y: hero.y, dx, dy, life: distance / 330, damage });
}

function strike(slashRange, knifeRange) {
  const { character, weaponLevel, attackAngle } = hero;
  const damage = fighters[character].damage + (weaponLevel - 1);
  if (character === "sakuya") {
    projectile(attackAngle, knifeRange, damage);
    return;
  }
  for (const enemy of enemies) {
    const x = enemy.x - hero.x;
    const y = enemy.y - hero.y;
    const gap = Math.hypot(x, y);
    const relative = Math.atan2(y, x) - attackAngle;
    if (gap <= slashRange && (gap < 9 || Math.cos(relative) >= Math.cos(Math.PI / 3))) hitEnemy(enemy, damage);
  }
}

function xpNeeded() {
  return 4 + (hero.level - 1) * 3;
}

function showUpgrade() {
  const threshold = xpNeeded();
  if (hero.xp < threshold) return;
  hero.xp -= threshold;
  hero.level++;
  const available = secondaryWeapons.filter(weapon => !hero.secondary.some(item => item.kind === weapon.kind));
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
  addChoice("強化現有武器", `${fighters[hero.character].weapon} 傷害 +1`, () => hero.weaponLevel++);
  if (available.length) {
    addChoice("取得隨機武器", "隨機取得一把尚未持有的次武裝", () => {
      hero.secondary.push({ ...available[Math.floor(Math.random() * available.length)], timer: 0 });
    });
  } else {
    addChoice("強化次武裝", "隨機提升一把次武裝的傷害", () => {
      hero.secondary[Math.floor(Math.random() * hero.secondary.length)].damage++;
    });
  }
  setMode("upgrade");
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
  const keyX = Number(keys.has("KeyD") || keys.has("ArrowRight")) - Number(keys.has("KeyA") || keys.has("ArrowLeft"));
  const keyY = Number(keys.has("KeyS") || keys.has("ArrowDown")) - Number(keys.has("KeyW") || keys.has("ArrowUp"));
  const dx = stick.id === null ? keyX : stick.dx;
  const dy = stick.id === null ? keyY : stick.dy;
  const speed = Math.hypot(dx, dy);
  hero.walking = speed > 0.08;
  if (hero.walking) {
    hero.x += dx / Math.max(1, speed) * 91 * dt;
    hero.y += dy / Math.max(1, speed) * 91 * dt;
    hero.angle = Math.atan2(dy, dx);
  }
  hero.cooldown -= dt;
  hero.attack = Math.max(0, hero.attack - dt);
  hero.invulnerable = Math.max(0, hero.invulnerable - dt);
  const knifeRange = Math.max(width, height) * 1.5;
  const slashRange = 54;
  const { target, distance } = nearestEnemy();
  if (hero.pending && hero.attack <= 0.15) {
    strike(slashRange, knifeRange);
    hero.pending = false;
  }
  const fighter = fighters[hero.character];
  if (target && hero.cooldown <= 0 && distance <= (hero.character === "sakuya" ? knifeRange : slashRange)) {
    hero.attackAngle = Math.atan2(target.y - hero.y, target.x - hero.x);
    hero.angle = hero.attackAngle;
    hero.cooldown = fighter.cooldown;
    hero.attack = 0.29;
    hero.pending = true;
  }
  for (const weapon of hero.secondary) {
    weapon.timer -= dt;
    if (weapon.timer > 0 || !target) continue;
    if (weapon.kind === "pulse" && distance <= 65) {
      for (const enemy of enemies) {
        if (Math.hypot(enemy.x - hero.x, enemy.y - hero.y) <= 65) hitEnemy(enemy, weapon.damage);
      }
      burst(hero.x, hero.y, "#ffcf91");
      weapon.timer = weapon.cooldown;
    } else if (weapon.kind === "bolt" && distance <= 185) {
      projectile(Math.atan2(target.y - hero.y, target.x - hero.x), 185, weapon.damage);
      weapon.timer = weapon.cooldown;
    }
  }
  spawnIn -= dt;
  if (spawnIn <= 0) {
    if (enemies.length < 65) spawn();
    spawnIn = Math.max(0.36, 1.45 - elapsed / 100);
  }
  for (const k of knives) {
    k.x += k.dx * 330 * dt;
    k.y += k.dy * 330 * dt;
    k.life -= dt;
    const hit = enemies.find(e => e.hp > 0 && Math.hypot(e.x - k.x, e.y - k.y) < 9);
    if (hit) {
      hitEnemy(hit, k.damage);
      k.life = 0;
    }
  }
  knives = knives.filter(k => k.life > 0);
  enemies = enemies.filter(e => e.hp > 0 && Math.hypot(e.x - hero.x, e.y - hero.y) < Math.max(width, height) * 1.8);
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
  if (mode === "play") {
    drops = drops.filter(drop => {
      const dx = hero.x - drop.x;
      const dy = hero.y - drop.y;
      const gap = Math.hypot(dx, dy);
      if (gap > 800) return false;
      if (drop.heart && hero.hp === 5) return true;
      if (gap <= 10) {
        if (drop.heart) hero.hp++;
        else hero.xp++;
        return false;
      }
      if (gap < 32) {
        drop.x += dx / gap * 140 * dt;
        drop.y += dy / gap * 140 * dt;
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
}

function setMode(next) {
  mode = next;
  ui.overlay.hidden = next === "play";
  ui.hud.hidden = next === "ready";
  ui.pause.disabled = next !== "play" && next !== "paused";
  ui.select.hidden = next !== "ready";
  ui.upgrades.hidden = next !== "upgrade";
  ui.action.hidden = next !== "paused" && next !== "over";
  ui.pause.textContent = next === "paused" ? "繼續" : "暫停";
  if (next !== "play") {
    keys.clear();
    releaseStick();
  }
  if (next === "paused") {
    ui.headline.textContent = "遊戲暫停";
    ui.description.textContent = "準備好就回到街區。";
    ui.action.textContent = "繼續遊戲";
  }
  if (next === "ready") {
    ui.headline.textContent = "選擇角色";
    ui.description.textContent = "移動躲避殭屍，角色會自動攻擊最近的敵人。";
  }
  if (next === "upgrade") {
    ui.headline.textContent = "春度提升";
    ui.description.textContent = "選擇這一級的武裝。";
  }
  if (next === "over") {
    ui.headline.textContent = "守線失守";
    ui.description.textContent = "存活 " + Math.floor(elapsed) + " 秒，擊倒 " + defeats + " 隻殭屍。";
    ui.action.textContent = "再玩一局";
  }
}

ui.action.addEventListener("click", () => {
  setMode(mode === "paused" ? "play" : "ready");
  ui.action.blur();
});
ui.select.addEventListener("click", event => {
  const choice = event.target.closest("[data-character]");
  if (!choice || mode !== "ready") return;
  reset(choice.dataset.character);
  setMode("play");
  choice.blur();
});
function togglePause() {
  if (mode === "play" || mode === "paused") setMode(mode === "play" ? "paused" : "play");
}
ui.pause.addEventListener("click", togglePause);
const inputKeys = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
window.addEventListener("keydown", event => {
  if (event.code === "Escape" && !event.repeat) togglePause();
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
