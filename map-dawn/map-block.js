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

