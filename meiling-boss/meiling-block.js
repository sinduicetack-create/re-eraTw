// ===== 門番・紅美鈴（像素 BOSS）=====
// 圖集由 build-meiling.py 烘焙，格式同咲夜與天子：96 × 96 一格、腳底 (48, 84)、八方向。
// 遊戲中以主角顯示尺寸（60 px）的三倍繪製。
const meilingSpec = typeof meilingPoses === "undefined" ? null : meilingPoses;
const meilingScale = 3;
const meilingSize = 60 * meilingScale;
const meilingFeet = Math.round(84 * meilingSize / 96);
const meilingArt = { atlas: new Image(), movement: new Image(), blink: new Image(), cutIn: new Image() };
const meilingRainbow = ["#ff4d6d", "#ff9f43", "#ffe066", "#5ce08a", "#4fc3ff", "#6f7bff", "#c77dff"];
// 符卡宣言。名稱取自緋想天、紅魔鄉的紅美鈴符卡。
const meilingCards = {
  rainbow: { kind: "彩符", name: "彩光乱舞", reading: "さいふ「さいこうらんぶ」" },
  flower: { kind: "華符", name: "芳華絢爛", reading: "かふ「ほうかけんらん」" },
  orb: { kind: "気符", name: "星脈弾", reading: "きふ「せいみゃくだん」" }
};
// 每個動作六個關鍵姿勢的停留秒數：預備長、出手短、收勢再放慢。
const meilingMoves = {
  kick: [0.13, 0.24, 0.11, 0.09, 0.15, 0.32],
  dash: [0.10, 0.46, 0.20, 0.10, 0.17, 0.36],
  rainbow: [0.16, 0.50, 0.56, 0.20, 0.20, 0.42],
  orb: [0.14, 0.34, 0.30, 0.12, 0.26, 0.36],
  hurt: [0.16, 0.24, 0.40, 0.20, 0.18, 0.26]
};
let meilingFx = [], meilingCaption = null, screenShake = 0;
// 三倍大的門番放不進以主角為中心的畫面，交戰時鏡頭往她的胸口偏移。
const meilingCam = { x: 0, y: 0 };

function updateMeilingCamera(dt) {
  let tx = 0, ty = 0;
  if (gateBoss && hero) {
    tx = Math.max(-width * 0.3, Math.min(width * 0.3, (gateBoss.x - hero.x) * 0.42));
    // 先取兩人之間偏向她胸口的位置，再確保她的帽子與主角全身都在畫面內。
    ty = (gateBoss.y - meilingFeet * 0.45 - hero.y) * 0.45;
    ty = Math.min(ty, gateBoss.y - meilingFeet + 6 - hero.y + height / 2, height / 2 - 58);
    ty = Math.max(ty, -height / 2 + 10);
  }
  const k = Math.min(1, dt * 3.5);
  meilingCam.x += (tx - meilingCam.x) * k;
  meilingCam.y += (ty - meilingCam.y) * k;
}

function loadMeilingArt() {
  if (meilingArt.atlas.src) return;
  meilingArt.atlas.src = "assets/meiling-attack.png";
  meilingArt.movement.src = "assets/meiling-movement.png";
  meilingArt.blink.src = "assets/meiling-idle-blink.png";
  meilingArt.cutIn.src = "assets/meiling-talk-B.png";
}

function meilingClip(name, key) {
  const clip = meilingSpec?.clips[name];
  return clip ? clip[Math.min(key, clip.length - 1)] : 0;
}

function startMeilingMove(enemy, name) {
  enemy.move = { name, t: 0, key: 0, fired: new Set(), hold: 0 };
  enemy.lastMoves = [...(enemy.lastMoves || []).slice(-2), name];
  const dx = hero.x - enemy.x, dy = hero.y - enemy.y;
  enemy.angle = Math.atan2(dy, dx);
  if (name !== "rainbow" && name !== "orb") meilingCaption = null;
  if (name === "rainbow") {
    const card = enemy.hp <= enemy.maxHp / 2 ? meilingCards.flower : meilingCards.rainbow;
    enemy.card = card === meilingCards.flower ? "flower" : "rainbow";
    enemy.spellCooldown = 7 + Math.random() * 3;
    enemy.spin = enemy.angle;
    enemy.emit = 0;
    enemy.wave = 0;
    meilingCaption = { ...card, age: 0, life: 2.6 };
    // 彩光放射期間：2.3–2.9 秒，交替兩個出手姿勢並慢慢迴身。
    enemy.move.hold = 2.3 + Math.random() * 0.6;
  }
  if (name === "orb") meilingCaption = { ...meilingCards.orb, age: 0, life: 2.1 };
  if (name === "dash") {
    enemy.dash = { angle: enemy.angle, distance: 150, fromX: enemy.x, fromY: enemy.y, hit: false };
    meilingFx.push({ kind: "lane", x: enemy.x, y: enemy.y, angle: enemy.angle, length: 150 + 24, age: 0, life: 0.62 });
  }
  if (name === "hurt") {
    enemy.armor = 3.2;
    enemy.poise = 0;
    enemy.dash = null;
  }
}

function meilingMoveFrame(move) {
  const keys = meilingMoves[move.name];
  let t = move.t;
  for (let i = 0; i < keys.length; i++) {
    let span = keys[i];
    if (move.name === "rainbow" && i === 3) span += move.hold;
    if (t < span) return { key: i, local: t, span };
    t -= span;
  }
  return null;
}

function meilingHit(enemy, damage) {
  // 累積受擊值，超過門檻且不在護甲時間就進入受身（翻白眼）。
  if (enemy.downed > 0 || enemy.hp <= 0) return;
  enemy.poise = (enemy.poise || 0) + damage;
  const dashing = enemy.move?.name === "dash" && enemy.move.key >= 2 && enemy.move.key <= 3;
  if (enemy.poise >= 16 && enemy.armor <= 0 && enemy.move?.name !== "hurt" && !dashing) {
    if (enemy.move?.name === "rainbow" || enemy.move?.name === "orb") meilingCaption = null;
    startMeilingMove(enemy, "hurt");
  }
}

function meilingShot(enemy, angle, speed, color, extra = {}) {
  hostileShots.push({ x: enemy.x + Math.cos(angle) * 14, y: enemy.y - 4 + Math.sin(angle) * 10,
    dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, color, life: 5.5, kind: "petal", ...extra });
}

function pickMeilingMove(enemy, distance) {
  const table = distance < 85 ? { kick: 5, dash: 1.5, orb: 1.5, rainbow: 2 } :
    distance < 200 ? { kick: 0.5, dash: 4.5, orb: 3, rainbow: 2.5 } : { dash: 5, orb: 3, rainbow: 2 };
  if (enemy.spellCooldown > 0) delete table.rainbow;
  const recent = enemy.lastMoves || [];
  for (const name of Object.keys(table)) {
    if (recent.length >= 2 && recent.at(-1) === name && recent.at(-2) === name) delete table[name];
    else if (recent.at(-1) === name) table[name] *= 0.45;
  }
  let roll = Math.random() * Object.values(table).reduce((a, b) => a + b, 0);
  for (const [name, weight] of Object.entries(table)) {
    roll -= weight;
    if (roll <= 0) return name;
  }
  return "dash";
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
    enemy.angle = Math.atan2(dy, dx);
    enemy.walking = pace > 0.05;
    if (enemy.walking) {
      const speed = 44 / Math.max(1, pace);
      enemy.x += mx * speed * dt;
      enemy.y += my * speed * dt;
      enemy.stride = ((enemy.stride || 0) + 44 * dt / 52) % 1;
      clampPosition(enemy, 26);
    }
    enemy.volley -= dt;
    if (enemy.volley <= 0) {
      startMeilingMove(enemy, enemy.opened ? pickMeilingMove(enemy, distance) : "rainbow");
      enemy.opened = true;
      enemy.walking = false;
    }
    return;
  }
  enemy.walking = false;
  move.t += dt;
  const frame = meilingMoveFrame(move);
  if (!frame) {
    enemy.move = null;
    enemy.dash = null;
    enemy.volley = 0.55 + Math.random() * 0.9;
    return;
  }
  const entered = !move.fired.has(frame.key);
  if (entered) move.fired.add(frame.key);
  move.key = frame.key;
  if (move.name === "kick") {
    if (frame.key < 3) enemy.angle = Math.atan2(dy, dx);
    if (entered && frame.key === 3) {
      meilingFx.push({ kind: "crescent", x: enemy.x, y: enemy.y, angle: enemy.angle, range: 78, age: 0, life: 0.34 });
      const gap = Math.cos(Math.atan2(dy, dx) - enemy.angle);
      if (distance < 82 && gap > Math.cos(Math.PI * 0.42)) damageHero();
    }
    if (entered && frame.key === 5) {
      meilingFx.push({ kind: "ring", x: enemy.x, y: enemy.y, radius: 0, max: 118, age: 0, life: 0.55, hit: false });
      screenShake = 0.18;
    }
  } else if (move.name === "dash") {
    const dash = enemy.dash;
    if (frame.key <= 1 && dash) {
      // 蓄勢時仍微調方向，衝出後就鎖定。
      dash.angle = enemy.angle = dash.angle + Math.max(-1.2 * dt, Math.min(1.2 * dt, Math.atan2(Math.sin(Math.atan2(dy, dx) - dash.angle), Math.cos(Math.atan2(dy, dx) - dash.angle))));
      const lane = meilingFx.find(fx => fx.kind === "lane" && fx.age < fx.life);
      if (lane) { lane.angle = dash.angle; lane.x = enemy.x; lane.y = enemy.y; }
    }
    if (frame.key === 2 && dash) {
      const speed = dash.distance / meilingMoves.dash[2];
      enemy.x += Math.cos(dash.angle) * speed * dt;
      enemy.y += Math.sin(dash.angle) * speed * dt;
      clampPosition(enemy, 26);
      if ((enemy.ghostIn = (enemy.ghostIn ?? 0) - dt) <= 0) {
        meilingFx.push({ kind: "ghost", x: enemy.x, y: enemy.y, row: meilingRow(enemy.angle), column: meilingClip("dash", 2), age: 0, life: 0.22 });
        enemy.ghostIn = 0.045;
      }
    }
    if (dash && !dash.hit && (frame.key === 2 || frame.key === 3) && distance < 30) {
      dash.hit = true;
      damageHero();
    }
    if (entered && frame.key === 3) {
      screenShake = 0.26;
      meilingFx.push({ kind: "impact", x: enemy.x + Math.cos(enemy.angle) * 16, y: enemy.y + Math.sin(enemy.angle) * 10, age: 0, life: 0.38 });
      meilingFx.push({ kind: "label", text: "鉄山靠", x: enemy.x + Math.cos(enemy.angle) * 40, y: enemy.y - meilingFeet * 0.55, age: 0, life: 0.8 });
      for (let i = 0; i < 12; i++) {
        const a = enemy.angle + (i - 5.5) * 0.16;
        sparks.push({ x: enemy.x, y: enemy.y, dx: Math.cos(a) * (90 + i % 3 * 30), dy: Math.sin(a) * (90 + i % 3 * 30), life: 0.3, color: i % 2 ? "#ffd48a" : "#ff7a6b" });
      }
      if (!dash.hit && Math.hypot(hero.x - enemy.x - Math.cos(enemy.angle) * 16, hero.y - enemy.y - Math.sin(enemy.angle) * 10) < 40) {
        dash.hit = true;
        damageHero();
      }
    }
  } else if (move.name === "rainbow") {
    if (frame.key === 3) {
      // 迴身撒出七色彈幕：第一階段雙螺旋，半血後改為華符的花形環彈。
      enemy.spin = (enemy.spin ?? enemy.angle) + dt * (enemy.card === "flower" ? 1.1 : 1.6);
      enemy.angle = enemy.spin;
      enemy.emit = (enemy.emit ?? 0) - dt;
      if (enemy.emit <= 0) {
        enemy.wave = (enemy.wave || 0) + 1;
        if (enemy.card === "flower") {
          const count = 18, base = enemy.wave * 0.21;
          for (let i = 0; i < count; i++) {
            const color = meilingRainbow[(i + enemy.wave) % meilingRainbow.length];
            meilingShot(enemy, base + i * Math.PI * 2 / count, 62, color, { turn: (enemy.wave % 2 ? 0.55 : -0.55), accel: 0.32 });
          }
          enemy.emit = 0.46 + Math.random() * 0.12;
        } else {
          for (let arm = 0; arm < 3; arm++) {
            const a = enemy.spin * 1.7 + arm * Math.PI * 2 / 3;
            meilingShot(enemy, a, 88, meilingRainbow[(enemy.wave + arm * 2) % 7], { turn: 0.22 });
          }
          enemy.emit = 0.085;
        }
      }
    } else if (frame.key < 3) enemy.angle = Math.atan2(dy, dx);
    if (entered && frame.key === 2) meilingFx.push({ kind: "gather", x: enemy.x, y: enemy.y, age: 0, life: 0.6, rainbow: true });
  } else if (move.name === "orb") {
    if (frame.key < 3) enemy.angle = Math.atan2(dy, dx);
    if (entered && frame.key === 1) meilingFx.push({ kind: "gather", x: enemy.x, y: enemy.y, age: 0, life: 0.64 });
    if (entered && frame.key === 3) {
      const speed = 74;
      hostileShots.push({ x: enemy.x + Math.cos(enemy.angle) * 24, y: enemy.y + Math.sin(enemy.angle) * 16,
        dx: Math.cos(enemy.angle) * speed, dy: Math.sin(enemy.angle) * speed, color: "#8fd8ff", life: 2.6,
        kind: "orb", radius: 13, home: 0.9 });
      screenShake = 0.1;
    }
  } else if (move.name === "hurt") {
    if (frame.key <= 1) {
      enemy.x -= dx / distance * 46 * dt;
      enemy.y -= dy / distance * 46 * dt;
      clampPosition(enemy, 26);
    }
    if (entered && frame.key === 0) meilingFx.push({ kind: "label", text: "！？", x: enemy.x, y: enemy.y - meilingFeet + 6, age: 0, life: 0.6 });
  }
}

function updateMeilingFx(dt) {
  updateMeilingCamera(dt);
  screenShake = Math.max(0, screenShake - dt);
  if (meilingCaption) {
    meilingCaption.age += dt;
    if (meilingCaption.age >= meilingCaption.life) meilingCaption = null;
  }
  for (const fx of meilingFx) {
    fx.age += dt;
    if (fx.kind === "ring" && !fx.hit && mode === "play") {
      fx.radius = fx.max * Math.sin(Math.min(1, fx.age / fx.life) * Math.PI / 2);
      const gap = Math.hypot(hero.x - fx.x, (hero.y - fx.y) / 0.68);
      if (Math.abs(gap - fx.radius) < 8) { fx.hit = true; damageHero(); }
    }
  }
  meilingFx = meilingFx.filter(fx => fx.age < fx.life);
}

function meilingRow(angle) {
  return ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
}

function drawGateBoss(enemy, x, y) {
  const { atlas, movement, blink } = meilingArt;
  if (!meilingSpec || !atlas.naturalWidth) {
    drawGateBossFallback(enemy, x, y);
    return;
  }
  const row = meilingRow(enemy.angle);
  const left = Math.round(x) - meilingSize / 2;
  const top = Math.round(y) - meilingFeet;
  let image = atlas, sx = 0, sy = row * 96;
  let dizzy = false;
  if (enemy.downed > 0) {
    // 倒下：踉蹌→跌坐，三格都翻白眼。
    const key = enemy.downed > 0.85 ? 0 : enemy.downed > 0.55 ? 1 : 2;
    sx = meilingClip("hurt", key) * 96;
    dizzy = true;
  } else if (enemy.move) {
    const frame = meilingMoveFrame(enemy.move);
    let key = frame ? frame.key : 5;
    if (enemy.move.name === "rainbow" && key === 3) {
      // 放射期間兩個出手姿勢以不等長的節拍交替。
      const beat = enemy.move.t * 4.6 + Math.sin(enemy.move.t * 2.3) * 0.8;
      key = Math.floor(beat) % 2 ? 4 : 3;
    }
    sx = meilingClip(enemy.move.name, key) * 96;
    dizzy = enemy.move.name === "hurt" && key <= 2;
  } else if (enemy.walking && movement.naturalWidth) {
    image = movement;
    sx = Math.floor(enemy.stride * 8) % 8 * 96;
    sy = row * meilingSpec.movement.rowHeight;
  } else {
    // 待機呼吸：四格停留時間不同，再加上隨機眨眼（偶爾連眨兩下）。
    const clock = (enemy.idleClock || 0) + enemy.y * 0.01;
    const beat = clock * 2.1 + Math.sin(clock * 1.3) * 0.7;
    const key = [0, 1, 2, 2, 3][Math.floor(beat) % 5];
    sx = meilingClip("idle", key) * 96;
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
    // 頭頂繞圈的小星星，配合翻白眼。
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
  for (const fx of meilingFx) {
    const t = Math.min(1, fx.age / fx.life);
    const x = Math.round(fx.x - left), y = Math.round(fx.y - top);
    if ((fx.kind === "lane" || fx.kind === "ring" || fx.kind === "ghost") !== (layer === "under")) continue;
    ctx.save();
    if (fx.kind === "lane") {
      // 鉄山靠的衝刺預告：紅色地面帶由淡轉亮。
      ctx.translate(x, y);
      ctx.rotate(fx.angle);
      ctx.globalAlpha = 0.18 + 0.4 * t;
      ctx.fillStyle = "#ff3d5a";
      ctx.fillRect(0, -13, fx.length * Math.min(1, t * 2.2), 26);
      ctx.globalAlpha = 0.55 + 0.4 * t;
      ctx.fillStyle = "#ffd0a0";
      for (let d = 18; d < fx.length * Math.min(1, t * 2.2); d += 22) {
        ctx.beginPath(); ctx.moveTo(d, -7); ctx.lineTo(d + 9, 0); ctx.lineTo(d, 7); ctx.lineTo(d + 3, 0); ctx.fill();
      }
    } else if (fx.kind === "ring") {
      ctx.globalAlpha = 1 - t;
      const radius = fx.max * Math.sin(t * Math.PI / 2);
      meilingRainbow.forEach((color, i) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x, y, Math.max(1, radius - i * 2), Math.max(1, (radius - i * 2) * 0.68), 0, 0, Math.PI * 2);
        ctx.stroke();
      });
    } else if (fx.kind === "ghost") {
      ctx.globalAlpha = 0.42 * (1 - t);
      ctx.drawImage(meilingArt.atlas, fx.column * 96, fx.row * 96, 96, 96, x - meilingSize / 2, y - meilingFeet, meilingSize, meilingSize);
    } else if (fx.kind === "crescent") {
      // 地龍天龍脚：七色月牙從腳尖掃過正前方。
      const cy = y - 58;
      const sweep = Math.PI * 0.84;
      const start = fx.angle - sweep / 2;
      const head = Math.min(1, t * 2.4), tail = Math.max(0, t * 1.6 - 0.6);
      ctx.globalAlpha = 1 - Math.max(0, t - 0.6) * 2.2;
      meilingRainbow.forEach((color, i) => {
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
      const cx = x, cy = y - 92;
      for (let i = 0; i < 10; i++) {
        const a = i * 0.63 + fx.age * 3;
        const r = 56 * (1 - t) + 4;
        rect(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, 3, 3, fx.rainbow ? meilingRainbow[i % 7] : "#a8e4ff");
      }
      ctx.globalAlpha = 0.35 + 0.5 * t;
      ctx.fillStyle = fx.rainbow ? "#fff3c4" : "#c8f0ff";
      ctx.beginPath(); ctx.arc(cx, cy, 3 + 7 * t, 0, Math.PI * 2); ctx.fill();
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
}

function drawMeilingShot(shot, x, y) {
  if (shot.kind === "orb") {
    const pulse = 1 + Math.sin(performance.now() / 70) * 0.12;
    const r = shot.radius * pulse;
    ctx.save();
    ctx.fillStyle = "#3d7dff55"; ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#6fc2ff"; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e8fbff"; ctx.beginPath(); ctx.arc(x - 2, y - 2, r * 0.55, 0, Math.PI * 2); ctx.fill();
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
  rect(x - 3, y - 3, 7, 7, "#24182e");
  rect(x - 2, y - 3, 5, 7, shot.color);
  rect(x - 3, y - 2, 7, 5, shot.color);
  rect(x - 1, y - 1, 2, 2, "#ffffff");
}

function drawSpellCaption() {
  const cap = meilingCaption;
  if (!cap) return;
  // 緋想天式的符卡宣言：暗色帶滑入、巨大淡色的符種漢字、逐字浮現的符卡名與紅美鈴近景。
  const t = cap.age;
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
  meilingRainbow.forEach((color, i) => gradient.addColorStop(i / 6, color));
  ctx.fillStyle = gradient;
  ctx.fillRect(slide, bandY, width * Math.min(1, t / 0.5), 2);
  ctx.fillRect(width - width * Math.min(1, t / 0.5) + slide, bandY + 44, width, 2);
  ctx.globalAlpha = alpha * 0.22;
  ctx.font = `bold 58px ${serif}`;
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(cap.kind, slide + 10, bandY + 52);
  ctx.globalAlpha = alpha;
  const portrait = meilingArt.cutIn;
  if (portrait.naturalWidth) {
    const px = Math.round(width - 92 + slide * 0.6 + Math.max(0, 0.35 - t) * 120);
    ctx.drawImage(portrait, 0, 0, portrait.naturalWidth, 46, px, bandY, Math.round(portrait.naturalWidth * 1), 46);
  }
  const text = `${cap.kind}「${cap.name}」`;
  ctx.font = `bold 17px ${serif}`;
  ctx.textAlign = "left";
  let cx = Math.round(width * 0.5 - ctx.measureText(text).width / 2) + slide;
  const chars = [...text];
  chars.forEach((ch, i) => {
    const show = Math.max(0, Math.min(1, (t - 0.18 - i * 0.055) / 0.16));
    const w = ctx.measureText(ch).width;
    if (show > 0) {
      ctx.globalAlpha = alpha * show;
      const lift = Math.round((1 - show) * 6);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#2b0f24";
      ctx.strokeText(ch, cx, bandY + 25 - lift);
      ctx.fillStyle = i < 2 ? "#ffd48a" : meilingRainbow[(i + Math.floor(t * 6)) % 7];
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

function drawGateBossFallback(enemy, x, y) {
