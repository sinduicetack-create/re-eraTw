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
  art.atlas.src = `assets/${id}-attack.png`;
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
}

function knifeShot(x, y, angle, speed, extra = {}) {
  hostileShots.push({ x, y, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, color: "#cfe8ff",
    life: 4, kind: "knife", ...extra });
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
  const act = { meiling: meilingAct, tenshi: tenshiAct, sakuya: sakuyaAct }[enemy.kit];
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
      emberBurst(enemy.x + Math.cos(enemy.angle) * 50, enemy.y + Math.sin(enemy.angle) * 34, 14, enemy.angle);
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

function emberBurst(x, y, count, angle = null) {
  for (let i = 0; i < count; i++) {
    const a = angle === null ? Math.random() * Math.PI * 2 : angle + (Math.random() - 0.5) * 1.6;
    const v = 50 + Math.random() * 110;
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
const bossRoutes = { tenshi: ["meiling", "sakuya"], sakuya: ["meiling", "tenshi"], meiling: ["tenshi", "sakuya"] };
const bossNames = { meiling: "紅美鈴", tenshi: "比那名居天子", sakuya: "十六夜咲夜" };
// 第一位 BOSS 被擊倒後，隔這麼多秒第二位登場（中間照常刷怪，可以撿經驗、升級）。
const bossGap = 45;
const speakers = { sakuya: "咲夜", tenshi: "天子", meiling: "美鈴" };
// 對戰前的對話：[說話者, 表情, 台詞]。台詞照 Joy 提供的原文；表情 P＝頭像，A 平靜、B 開口、C 閉眼／得意、D 翻白眼。
const bossTalks = {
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
  return bossRoutes[hero.character][stage % 2];
}

function summonRouteBoss(stage) {
  const kit = routeBoss(stage);
  spawnGateBoss(kit, stage);
  const talk = bossTalks[`${hero.character}:${kit}`];
  if (talk && !quickNoTalk && mode === "play") {
    dialogue = { lines: talk, index: 0, onEnd: () => setMode("play") };
    setMode("intro");
  }
}

// ===== 美鈴可操作時的動作欄位（不寫進 spritePoses.characters，原本的咲夜／天子測試不受影響）=====
function heroClips(id) {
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
      const r = range * (0.75 + 0.35 * progress + ((i * 0.37) % 0.2));
      ctx.fillStyle = i % 3 ? `rgba(255,170,70,${fade})` : `rgba(255,245,200,${fade})`;
      ctx.fillRect(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r - progress * 10), 2, 2);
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
