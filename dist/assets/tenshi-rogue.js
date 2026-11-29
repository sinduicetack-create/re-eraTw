"use strict";
// 俠盜天子 — 疊層精靈的即時合成（走路／乘要石／揮劍／乘石御劍／搬要石砸落）與要石障礙物。
// 資料：assets/tenshi-rogue-data.js（TENSHI_ROGUE_DATA）+ assets/tenshi-rogue.png。格式見 p5rogue/NOTES.md。
// 劍臂、拳、劍與月牙由這裡依同一個揮劍角度即時畫出：月牙＝劍身掃過的帶狀殘影，判定＝同一個扇形。
const TenshiRogue = (() => {
  const D = typeof TENSHI_ROGUE_DATA === "undefined" ? null : TENSHI_ROGUE_DATA;
  const img = typeof Image === "undefined" || !D ? null : new Image();
  if (img) img.src = "assets/tenshi-rogue.png";
  const C = D ? D.cell : 152, SIZE = 76, FEET = 67, K = 0.5;
  const OUT = "#1e1630", SKIN = "#f8dcd0", SKIN_D = "#d6b0aa", CUFF = "#221c2c", GOLD = "#dec610", SLEEVE = "#f6f6fc";
  let enabled = true, cv = null, curScale = 1;
  const stones = [];
  function canvas(w, h) {
    if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
    const c = document.createElement("canvas"); c.width = w; c.height = h; return c;
  }
  function buffers() {
    if (cv) return cv;
    const mk = () => { const c = canvas(C, C); const x = c.getContext("2d"); x.imageSmoothingEnabled = false; return [c, x]; };
    const [a, ax] = mk(), [s, sx] = mk(), [f, fx] = mk();
    cv = { a, ax, s, sx, f, fx };
    return cv;
  }
  const ready = () => enabled && !!D && !!img && img.complete && img.naturalWidth > 0;
  const active = h => !!h && h.character === "tenshi" && ready();
  const dirOf = angle => {
    const row = (Math.round(angle / (Math.PI / 4)) + 8) % 8;
    const [view, flip] = D.dirs[D.order[row]];
    return { row, view, flip };
  };
  const total = anim => D.anims[anim].ms.reduce((a, b) => a + b, 0);
  function frameAt(anim, ms, loop) {
    const list = D.anims[anim].ms, T = total(anim);
    let t = loop ? ((ms % T) + T) % T : Math.max(0, Math.min(T - 1e-3, ms));
    for (let i = 0; i < list.length; i++) { if (t < list[i]) return { i, f: t / list[i] }; t -= list[i]; }
    return { i: list.length - 1, f: 1 };
  }
  const isSword = id => id === "sword" || id === "longSword";
  function animFor(id, riding) {
    if (isSword(id)) return riding ? "ridesword" : "sword";
    if (id === "pulse") return "smash";
    return null;
  }
  function startMs(anim, frame) { let s = 0; for (let i = 0; i < frame; i++) s += D.anims[anim].ms[i]; return s; }
  // 攻擊判定在動畫的哪個比例發生（劍：揮下的第一格；要石：砸出的那一格）。
  function strikeAt(id, riding) {
    const anim = animFor(id, riding);
    if (!anim || D.anims[anim].strike == null) return null;
    return startMs(anim, D.anims[anim].strike) / total(anim);
  }
  // 揮劍參數 u（0＝掃動起點、1＝終點）；揮下那幾格按時間連續插值，其餘逐格。
  function liveU(anim, ms) {
    const a = D.anims[anim], U = a.sw.S.map(e => e[2]);
    const { i, f } = frameAt(anim, ms, false);
    if (i >= a.sweep[0] && i < a.sweep[1]) return U[i] + (U[i + 1] - U[i]) * f;
    return U[i];
  }
  function bladeAngle(A, side, half, u) {
    const b = A + side * half * (1 - 2 * Math.max(0, u));
    if (u >= 0) return b;
    // windup: the blade is cocked up over the shoulder (edge leading), not pointed back like a spear
    const up = -Math.PI / 2 - side * 0.45;
    let d = up - b; d = Math.atan2(Math.sin(d), Math.cos(d));
    return b + d * Math.min(1, -u);
  }
  function drawEntries(x, entries, dx, dy, skip) {
    for (const e of entries) {
      const [idx, ex, ey, tag] = e;
      if (tag === "o" || (skip && skip(tag))) continue;
      const [sx, sy, w, h, ox, oy] = D.images[idx];
      x.drawImage(img, sx, sy, w, h, ox + ex + dx, oy + ey + dy, w, h);
    }
  }
  function drawArmCell(x, sh, hand) {
    const vx = hand[0] - sh[0], vy = hand[1] - sh[1], L = Math.hypot(vx, vy) || 1, ux = vx / L, uy = vy / L;
    const cuff = [hand[0] - ux * 4.2, hand[1] - uy * 4.2];
    x.lineCap = "round";
    const seg = (a, b, w, c) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); };
    seg(sh, hand, 6.2, OUT); seg(sh, cuff, 4, SKIN); seg(cuff, hand, 5, CUFF);
    x.fillStyle = GOLD; x.fillRect(Math.round(cuff[0]) - 1, Math.round(cuff[1]) - 1, 2, 2);
    x.fillStyle = OUT; x.beginPath(); x.arc(hand[0] + ux * 1.6, hand[1] + uy * 1.6, 3.6, 0, 7); x.fill();
    x.fillStyle = SKIN; x.beginPath(); x.arc(hand[0] + ux * 1.6, hand[1] + uy * 1.6, 2.5, 0, 7); x.fill();
    x.fillStyle = SKIN_D; x.fillRect(Math.round(hand[0] + ux * 1.6 - uy), Math.round(hand[1] + uy * 1.6 + ux), 1, 1);
    x.fillStyle = OUT; x.beginPath(); x.arc(sh[0], sh[1], 3.9, 0, 7); x.fill();
    x.fillStyle = SLEEVE; x.beginPath(); x.arc(sh[0], sh[1], 2.8, 0, 7); x.fill();
  }
  function drawSword(ctx, hx, hy, b, scale, glow) {
    scale *= curScale;
    const s = D.sprites.sword, [sx, sy, w, h, ox, oy] = D.images[s.img];
    ctx.save();
    ctx.translate(hx, hy); ctx.rotate(b + Math.PI / 2);
    if (glow) { ctx.globalAlpha = glow; }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, sx, sy, w, h, (ox - s.gx) * K * scale, (oy - s.gy) * K * scale, w * K * scale, h * K * scale);
    ctx.restore();
  }
  // The blade aura that reaches the hit radius while the slash is live (tip = crescent outer edge).
  function drawAura(ctx, px, py, b, r0, r1, alpha) {
    const c = Math.cos(b), s = Math.sin(b), nx = -s, ny = c;
    ctx.save(); ctx.globalAlpha = alpha;
    for (const [w, col] of [[2.6, "#ae2949"], [1.6, "#ff7444"], [0.7, "#fff1b7"]]) {
      ctx.beginPath();
      ctx.moveTo(px + c * r0 + nx * w * 0.6, py + s * r0 + ny * w * 0.6);
      ctx.lineTo(px + c * (r1 * 0.8) + nx * w, py + s * (r1 * 0.8) + ny * w);
      ctx.lineTo(px + c * r1, py + s * r1);
      ctx.lineTo(px + c * (r1 * 0.8) - nx * w, py + s * (r1 * 0.8) - ny * w);
      ctx.lineTo(px + c * r0 - nx * w * 0.6, py + s * r0 - ny * w * 0.6);
      ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    }
    ctx.restore();
  }
  function state(h) {
    const riding = h.gait === "ride" && h.walking;
    if (h.attack > 0 && h.activeWeapon) {
      const anim = animFor(h.activeWeapon.id, riding);
      if (anim) {
        const T = total(anim), ms = (1 - h.attack / h.attackDuration) * T;
        const mix = h.walking && !riding && anim !== "ridesword";
        return { anim, ms, mix, riding };
      }
    }
    if (h.walking) return riding ? { anim: "ride", ms: h.stridePhase * total("ride"), loop: true } : { anim: "walk", ms: h.stridePhase * total("walk"), loop: true };
    return { anim: "idle", ms: h.poseClock * 1000, loop: true };
  }
  function halfOf(id) {
    const w = typeof weapons !== "undefined" ? weapons[id] : null;
    return w?.halfArc ?? Math.PI / 3;
  }
  // 畫角色。x,y = 腳底的畫面座標（同 runner）；scale 2 = 第三關 BOSS 的兩倍體型。
  function drawHero(ctx, h, x, y, scale = 1) {
    curScale = scale;
    const B = buffers(), st = state(h);
    const angle = h.attack > 0 ? h.attackAngle : h.angle;
    const { view, flip } = dirOf(angle);
    const an = D.anims[st.anim];
    const { i } = frameAt(st.anim, st.ms, !!st.loop);
    const entries = an.views[view][i];
    const left = Math.round(x) - SIZE * scale / 2, top = Math.round(y) - FEET * scale;
    B.ax.clearRect(0, 0, C, C);
    let dh = [0, 0];
    // live sword arm (cell space, canonical/unflipped)
    let sw = null;
    if (an.sw) {
      const e = an.sw[view][i], id = h.activeWeapon.id, half = halfOf(id), side = flip ? -1 : 1;
      const u = liveU(st.anim, st.ms);
      const b = bladeAngle(angle, side, half === Math.PI ? Math.PI : half, u);
      const bc = flip ? Math.PI - b : b;
      sw = { e, b, bc, u, floating: !!an.floating, spin: half === Math.PI };
    }
    if (st.mix && an.dh) {
      dh = an.dh[view][i];
      const wf = frameAt("walk", h.stridePhase * total("walk"), true).i;
      drawEntries(B.ax, D.anims.walk.views[view][wf], 0, 0, t => t !== "legs");
    }
    const sx = -dh[0], sy = -dh[1];
    const shoulder = sw ? [sw.e[0] + sx, sw.e[1] + sy] : null;
    const hand = sw && !sw.floating ? [shoulder[0] + sw.e[3] * Math.cos(sw.bc), shoulder[1] + sw.e[3] * Math.sin(sw.bc) * 0.85 - sw.e[4]] : null;
    const behind = sw && Math.sin(sw.b) < -0.35;
    if (sw && hand && behind) drawArmCell(B.ax, shoulder, hand);
    drawEntries(B.ax, entries, sx, sy, st.mix ? t => t === "legs" : null);
    if (sw && hand && !behind) drawArmCell(B.ax, shoulder, hand);
    // outline: one cell-pixel ring around the union
    B.sx.clearRect(0, 0, C, C); B.sx.globalCompositeOperation = "source-over"; B.sx.drawImage(B.a, 0, 0);
    B.sx.globalCompositeOperation = "source-in"; B.sx.fillStyle = OUT; B.sx.fillRect(0, 0, C, C); B.sx.globalCompositeOperation = "source-over";
    B.fx.clearRect(0, 0, C, C);
    for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) B.fx.drawImage(B.s, ox, oy);
    B.fx.drawImage(B.a, 0, 0);
    const toScreen = p => [left + (flip ? C - p[0] : p[0]) * K * scale, top + p[1] * K * scale];
    let swordDraw = null;
    if (sw) {
      const live = sw.u >= 0 && sw.u <= 1.15 && st.ms >= startMs(st.anim, an.sweep[0]);
      if (sw.floating) {
        const p = toScreen(shoulder);
        swordDraw = () => {
          const hx = p[0] + Math.cos(sw.b) * 9 * scale, hy = p[1] + Math.sin(sw.b) * 9 * scale - 2 * scale;
          drawSword(ctx, hx, hy, sw.b, 1.05, 0.95);
        };
      } else {
        const p = toScreen(hand);
        swordDraw = () => drawSword(ctx, p[0], p[1], sw.b, 1, 1);
      }
      if (!behind) {
        ctx.save(); ctx.imageSmoothingEnabled = false;
        drawFinal(ctx, B.f, left, top, flip, scale, h.flash);
        ctx.restore(); swordDraw(); curScale = 1; return;
      }
      swordDraw();
    }
    drawFinal(ctx, B.f, left, top, flip, scale, h.flash);
    curScale = 1;
  }
  function drawFinal(ctx, c, left, top, flip, scale = 1, flash = 0) {
    const S = SIZE * scale;
    const blit = () => { if (flip) { ctx.translate(left + S, top); ctx.scale(-1, 1); ctx.drawImage(c, 0, 0, S, S); } else ctx.drawImage(c, left, top, S, S); };
    ctx.save(); ctx.imageSmoothingEnabled = false; if (h_alpha !== 1) ctx.globalAlpha = h_alpha; blit(); ctx.restore();
    if (flash > 0) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(1, flash * 4) * 0.55; blit(); ctx.restore(); }
  }
  let h_alpha = 1;
  function setAlpha(a) { h_alpha = a; }
  // ===== 劍：月牙＝劍身掃過區域的殘影；判定＝同一扇形（從劍柄半徑到劍尖半徑） =====
  function sweepSpec(h, id, range, bs = 1) {
    const riding = h.gait === "ride" && h.walking;
    const anim = animFor(id, riding), an = D.anims[anim];
    const { view, flip } = dirOf(h.attackAngle);
    const f0 = an.sweep[0], e = an.sw[view][f0 + 1];
    let dh = [0, 0];
    if (h.walking && !riding && an.dh) dh = an.dh[view][f0 + 1];
    const shx = ((flip ? C - (e[0] - dh[0]) : (e[0] - dh[0])) - C / 2) * K * bs, shy = ((e[1] - dh[1]) * K - FEET) * bs;
    const scale = h.attackDuration * 1000 / total(anim);
    const t0 = startMs(anim, f0);
    const tEnd = startMs(anim, an.sweep[1] + 1);
    const half = halfOf(id);
    return { anim, side: flip ? -1 : 1, A: h.attackAngle, half, spin: half === Math.PI, shx, shy,
      r0: Math.max(5, e[3] * K + 3) * bs, range, t0, scale, live: (tEnd - t0) * scale / 1000, floating: !!an.floating };
  }
  function sweepHead(R, p, duration) {
    const ms = R.t0 + p * duration * 1000 / R.scale;
    return Math.max(0, Math.min(1.12, liveU(R.anim, ms)));
  }
  function sweepTail(R, p, duration) {
    const ms = R.t0 + p * duration * 1000 / R.scale - 95;
    const fade = Math.max(0, (p * duration - R.live) / Math.max(0.05, duration - R.live));
    const head = sweepHead(R, p, duration);
    const t = ms < R.t0 ? 0 : Math.max(0, Math.min(1.12, liveU(R.anim, ms)));
    return t + (head - t) * fade * fade;
  }
  function inSwept(enemy, sweep) {
    const R = sweep.rogue, x = enemy.x - sweep.x, y = enemy.y - sweep.y, gap = Math.hypot(x, y);
    if (gap > R.range) return false;
    if (gap < 4) return true;
    const p = 1 - sweep.life / sweep.duration;
    const head = sweepHead(R, p, sweep.duration);
    if (R.spin && head >= 0.99) return true;
    return angWithin(Math.atan2(y, x), R, 0, head);
  }
  function angWithin(a, R, u0, u1) {
    const half = R.spin ? Math.PI : R.half;
    const b0 = bladeAngle(R.A, R.side, half, u0), b1 = bladeAngle(R.A, R.side, half, u1);
    // swept from b0 towards b1 in direction -side
    let d = (b0 - a) * R.side; d = ((d % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    let span = (b0 - b1) * R.side; span = Math.max(0, span);
    const pad = 0.12;
    return d <= span + pad || d >= 2 * Math.PI - pad;
  }
  function drawCrescent(ctx, sweep, x, y, progress) {
    const R = sweep.rogue, half = R.spin ? Math.PI : R.half;
    const head = sweepHead(R, progress, sweep.duration), tail = sweepTail(R, progress, sweep.duration);
    if (head - tail < 0.004) return;
    const cx = x + R.shx, cy = y + R.shy;
    const bh = bladeAngle(R.A, R.side, half, head), bt = bladeAngle(R.A, R.side, half, tail);
    const fade = Math.min(1, (1 - progress) * 3.2);
    const r1 = R.range, r0 = Math.min(R.r0, r1 * 0.4);
    const slices = Math.max(8, Math.ceil(Math.abs(bh - bt) * r1 / 4));
    ctx.save();
    // swept band (one path, conic gradient: dim at the tail, hot at the blade)
    const lo0 = Math.min(bt, bh), hi0 = Math.max(bt, bh), span = hi0 - lo0;
    const inner = r0 + (r1 - r0) * 0.08;
    const g = ctx.createConicGradient ? ctx.createConicGradient(lo0, cx, cy) : null;
    const f = Math.min(1, span / (2 * Math.PI));
    if (g) {
      const stops = [[0, "rgba(143,36,70,0.05)"], [0.45, "rgba(214,59,76,0.35)"], [0.85, "rgba(255,116,68,0.62)"], [1, "rgba(255,190,110,0.78)"]];
      for (const [k, c] of stops) g.addColorStop(Math.min(1, (bh > bt ? k : 1 - k) * f), c);
      if (f < 1) g.addColorStop(Math.min(1, f + 0.001), "rgba(0,0,0,0)");
    }
    ctx.globalAlpha = fade;
    ctx.fillStyle = g || "rgba(214,59,76,0.4)";
    ctx.beginPath(); ctx.arc(cx, cy, r1, lo0, hi0); ctx.arc(cx, cy, inner, hi0, lo0, true); ctx.closePath(); ctx.fill();
    // tip path rim (outer edge of the band) and the hot inner core near the blade
    const lo = Math.min(bt, bh), hi = Math.max(bt, bh);
    ctx.globalAlpha = fade * 0.95; ctx.lineWidth = 2; ctx.strokeStyle = "#fff1b7";
    const rimFrom = bt + (bh - bt) * 0.35;
    ctx.beginPath(); ctx.arc(cx, cy, r1 - 1, Math.min(rimFrom, bh), Math.max(rimFrom, bh)); ctx.stroke();
    ctx.globalAlpha = fade * 0.6; ctx.lineWidth = 1; ctx.strokeStyle = "#ffb347";
    ctx.beginPath(); ctx.arc(cx, cy, r1 - 3, lo, hi); ctx.stroke();
    ctx.restore();
    const live = progress * sweep.duration <= R.live + 0.02;
    if (live) drawAura(ctx, cx, cy, bh, r0, r1, fade * 0.9);
  }
  // ===== 要石：舉起砸落的大要石（落地範圍傷害）→ 短暫存在、有體力、擋路、可被敵人攻擊的障礙物 =====
  function stoneLevelSpec(level) {
    return { count: 1 + Math.floor((level - 1) / 3), scale: 0.8 + 0.05 * (level - 1), hp: 6 + level, life: 6 + 0.3 * level };
  }
  function smash(h, weapon, stats, range) {
    const S = stoneLevelSpec(weapon.level), A = h.attackAngle ?? h.facing ?? 0;
    const list = [];
    for (let k = 0; k < S.count; k++) {
      const a = k === 0 ? A : A + 2 * Math.PI * k / S.count;
      const r = 22 * S.scale, dist = k === 0 ? r + 20 : 2 * r + 34;
      list.push({ x: h.x + Math.cos(a) * dist, y: h.y + Math.sin(a) * dist, range: Math.round(range * (k === 0 ? 1 : 0.72)),
        damage: stats.damage, age: -0.05 * k, fallTime: 0.24, landed: false, rogue: true, scale: S.scale,
        hp: S.hp, life: S.life, level: weapon.level });
    }
    return list;
  }
  function land(stone) {
    stones.push({ x: stone.x, y: stone.y, r: 22 * stone.scale, scale: stone.scale, hp: stone.hp, maxHp: stone.hp,
      life: stone.life, maxLife: stone.life, flash: 0, age: 0, dying: 0 });
  }
  function update(dt) {
    for (const s of stones) {
      s.age += dt; s.flash = Math.max(0, s.flash - dt);
      if (s.dying > 0) { s.dying += dt; continue; }
      s.life -= dt;
      if (s.life <= 0 || s.hp <= 0) { s.dying = 1e-3; crumble(s); }
    }
    for (let k = stones.length - 1; k >= 0; k--) if (stones[k].dying > 0.32) stones.splice(k, 1);
  }
  function crumble(s) {
    if (typeof sparks === "undefined") return;
    for (let k = 0; k < 14; k++) {
      const a = k / 14 * Math.PI * 2, v = 40 + (k % 3) * 25;
      sparks.push({ x: s.x + Math.cos(a) * s.r * 0.6, y: s.y - 6 + Math.sin(a) * s.r * 0.3, dx: Math.cos(a) * v, dy: Math.sin(a) * v * 0.6 - 30,
        life: 0.35, color: k % 2 ? "#82738e" : "#bcb0c3" });
    }
  }
  // 敵人被要石擋住：推出到石頭邊緣；正面撞上時改打石頭。
  function block(list, h, dt) {
    if (!stones.length) return;
    for (const e of list) {
      if (e.hp <= 0 || e.gateBoss) continue;
      for (const s of stones) {
        if (s.dying > 0) continue;
        const rx = s.r + (e.boss ? 9 : 6), ry = rx * 0.62;
        const x = e.x - s.x, y = e.y - s.y, q = Math.hypot(x / rx, y / ry);
        if (q >= 1) continue;
        const n = q < 1e-3 ? [1, 0] : [x / q, y / q];
        e.x = s.x + n[0] * 1.001; e.y = s.y + n[1] * 1.001;
        const toward = (h.x - e.x) * (s.x - e.x) + (h.y - e.y) * (s.y - e.y) > 0;
        if (toward && (e.windup ?? 0) <= 0 && (e.cooldown ?? 0) <= 0) {
          e.cooldown = 0.85; e.snap = 0.16;
          s.hp -= e.boss ? 3 : 1; s.flash = 0.12;
          if (typeof sparks !== "undefined") sparks.push({ x: (e.x + s.x) / 2, y: (e.y + s.y) / 2, dx: 0, dy: -20, life: 0.18, color: "#e2c08b" });
        }
      }
    }
  }
  function stoneImage(cracked) { return D.sprites[cracked ? "stone_cracked" : "stone"]; }
  function blitStone(ctx, x, y, scale, cracked, alpha) {
    const s = stoneImage(cracked), [sx, sy, w, h, ox, oy] = D.images[s.img];
    const k = K * scale;
    ctx.save(); ctx.imageSmoothingEnabled = false; if (alpha != null) ctx.globalAlpha = alpha;
    ctx.drawImage(img, sx, sy, w, h, Math.round(x + (ox - s.ax) * k), Math.round(y + (oy - s.ay) * k), Math.round(w * k), Math.round(h * k));
    ctx.restore();
  }
  function shadow(ctx, x, y, rx, ry, a) {
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = "#281f34";
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); ctx.restore();
  }
  function drawFalling(stone, left, top) {
    if (!stone.rogue) return false;
    if (stone.landed || stone.age < 0) return true;
    const t = Math.min(1, stone.age / stone.fallTime), x = Math.round(stone.x - left), y = Math.round(stone.y - top);
    const lift = 170 * (1 - t) * (1 - t);
    shadow(ctx, x, y, 32 * stone.scale * (0.4 + 0.6 * t), 10 * stone.scale * (0.4 + 0.6 * t), 0.25 + 0.35 * t);
    blitStone(ctx, x, y - lift, stone.scale * (1.15 - 0.15 * t), false);
    if (t > 0.35) { ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = "#e9dcf0";
      ctx.fillRect(x - 22 * stone.scale, y - lift - 74 * stone.scale, 1, 22); ctx.fillRect(x + 20 * stone.scale, y - lift - 70 * stone.scale, 1, 18); ctx.restore(); }
    return true;
  }
  function drawStone(s, left, top) {
    const x = Math.round(s.x - left), y = Math.round(s.y - top);
    const sink = s.dying > 0 ? Math.min(1, s.dying / 0.32) : 0;
    const settle = s.age < 0.12 ? Math.round(3 * Math.sin(s.age / 0.12 * Math.PI)) : 0;
    shadow(ctx, x, y + 1, 31 * s.scale, 9 * s.scale, 0.45 * (1 - sink));
    blitStone(ctx, x, y + Math.round(sink * 10) - settle, s.scale, s.hp <= s.maxHp / 2, 1 - sink);
    if (s.flash > 0) { ctx.save(); ctx.globalAlpha = 0.5; ctx.globalCompositeOperation = "lighter"; blitStone(ctx, x, y - settle, s.scale, false, 0.45); ctx.restore(); }
    if (s.life < 1.2 && s.dying === 0 && Math.floor(s.life * 10) % 2 === 0) { ctx.save(); ctx.globalAlpha = 0.25; blitStone(ctx, x, y, s.scale, true, 0.3); ctx.restore(); }
  }
  function reset() { stones.length = 0; }
  return { data: D, image: img, ready, active, drawHero, setAlpha, startMs, strikeAt, sweepSpec, drawCrescent, inSwept, smash, land, update, block,
    drawFalling, drawStone, stones, reset, stoneLevelSpec, animFor, total, frameAt, liveU, dirOf, set enabled(v) { enabled = v; }, get enabled() { return enabled; } };
})();
