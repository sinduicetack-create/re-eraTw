/* 第三階段：天子揮劍月牙與緋想劍／非想非非想天的判定半徑一致（各等級、升降級），以及 ?hitbox 疊圖。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// 記錄繪圖：追蹤 translate／save／restore，把每次 fill／fillRect 的點換成相對位移後收起來。
function recorder() {
  let origin = [0, 0], stack = [], current = [];
  const log = { fills: [], rects: [], arcs: [] };
  const sampleArc = (x, y, r, a0, a1) => {
    const n = 48;
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; current.push([origin[0] + x + Math.cos(a) * r, origin[1] + y + Math.sin(a) * r]); }
  };
  const ctx = new Proxy({}, { get(target, key) {
    if (key in target) return target[key];
    switch (key) {
      case "log": return log;
      case "save": return () => stack.push(origin.slice());
      case "restore": return () => { origin = stack.pop() ?? [0, 0]; };
      case "translate": return (x, y) => { origin = [origin[0] + x, origin[1] + y]; };
      case "beginPath": return () => { current = []; };
      case "moveTo": case "lineTo": return (x, y) => current.push([origin[0] + x, origin[1] + y]);
      case "arc": return (x, y, r, a0, a1) => { log.arcs.push(r); sampleArc(x, y, r, a0, a1); };
      case "ellipse": return (x, y, rx, ry, rot, a0, a1) => sampleArc(x, y, rx, a0, a1);
      case "fill": return () => log.fills.push(current.slice());
      case "fillRect": return (x, y, w, h) => log.rects.push([origin[0] + x + w / 2, origin[1] + y + h / 2]);
      case "createRadialGradient": case "createLinearGradient": return () => ({ addColorStop() {} });
      case "measureText": return () => ({ width: 10 });
      default: return () => {};
    }
  }, set(target, key, value) { target[key] = value; return true; } });
  return ctx;
}

function load(search) {
  const ctx = recorder();
  const ui = { dataset: {}, style: {}, classList: { toggle() {} }, blur() {}, focus() {}, addEventListener() {} };
  const canvas = { ...ui, width: 480, height: 270, getBoundingClientRect() { return this; }, getContext: () => ctx };
  const context = { assert, console, performance, ctxLog: ctx.log,
    document: { querySelector: () => canvas, getElementById: () => ({ ...ui, addEventListener(type, fn) { this["on" + type] = fn; } }) },
    window: ui, Image: class {}, ResizeObserver: class { observe() {} }, requestAnimationFrame() {} };
  if (search !== undefined) Object.assign(context, { location: { search }, URLSearchParams });
  const sandbox = vm.createContext(context);
  for (const file of ["assets/poses.js", "assets/meiling-poses.js", "game.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "dist", file), "utf8"), sandbox);
  }
  return sandbox;
}

for (const file of ["tenshi-attack-noarc.png", "tenshi-attack-upper-noarc.png"]) {
  assert(fs.existsSync(path.join(__dirname, "dist", "assets", file)), file);
}

const game = load();
const report = vm.runInContext(`(() => {
  assert.equal(attackSheet("tenshi"), "assets/tenshi-attack-noarc.png");
  assert.equal(attackSheet("tenshi", true), "assets/tenshi-attack-upper-noarc.png");
  assert.equal(attackSheet("sakuya"), "assets/sakuya-attack.png");
  const dist = ([x, y]) => Math.hypot(x, y);
  // 量一刀：回傳所有填色點離圓心的最遠距離、月牙最薄處（外緣到內緣）與劍尖距離。
  function measure(sweep, progress) {
    ctxLog.fills.length = 0; ctxLog.rects.length = 0;
    drawBladeSweep(sweep, 0, 0, progress);
    const shapes = ctxLog.fills.slice(1); // 第一筆是判定扇形本身的淡色底
    const outer = Math.max(...shapes.flat().map(dist));
    ctxLog.rects.length = 0;
    drawSweepGlow(sweep, 0, 0, progress);
    const glow = Math.max(0, ...ctxLog.rects.map(dist));
    return { outer, glow, base: ctxLog.fills.length };
  }
  const rows = [];
  reset("tenshi"); setMode("play"); spawnIn = 1e9; enemies = [];
  const blade = hero.weapons[0];
  const expect = { sword: [54, 4, Math.PI / 3], longSword: [96, 7, Math.PI] };
  const levels = [1, 5, 10, 3];  // 最後一個是「降級」
  for (const id of ["sword", "longSword"]) {
    if (id === "longSword") grantWeapon("longSword");
    assert.equal(blade.id, id);
    let previous = null;
    for (const level of levels) {
      blade.level = level;
      sweeps = []; sparks = [];
      hero.x = 0; hero.y = 0;
      strike(blade, 0.4);
      const sweep = sweeps.at(-1);
      const [base, reach, halfArc] = expect[id];
      const range = base + reach * (level - 1);
      assert.equal(sweep.range, range, id + level);
      assert.equal(sweep.halfArc, halfArc);
      // 判定：剛好在半徑內會中，超出一點不會中。
      assert(inSweep({ x: Math.cos(0.4) * (range - 0.5), y: Math.sin(0.4) * (range - 0.5) }, 0.4, range, halfArc, { x: 0, y: 0 }));
      assert(!inSweep({ x: Math.cos(0.4) * (range + 0.5), y: Math.sin(0.4) * (range + 0.5) }, 0.4, range, halfArc, { x: 0, y: 0 }));
      let peak = 0, glowMax = 0;
      for (let p = 0.02; p < 1; p += 0.04) {
        const m = measure(sweep, p);
        assert(m.outer <= range + 0.01, id + " Lv" + level + " p" + p.toFixed(2) + " drawn " + m.outer + " > " + range);
        peak = Math.max(peak, m.outer); glowMax = Math.max(glowMax, m.glow);
      }
      assert(peak >= range - 0.01, id + " Lv" + level + " crescent edge " + peak + " never reaches " + range);
      assert(glowMax <= range, id + " glow " + glowMax);
      // 火星從月牙內側飄，整段壽命都留在判定內。
      const own = sparks.filter(s => Math.abs(Math.hypot(s.x, s.y) - range * 0.72) < 1e-6);  // 只看揮劍火星（植物碎屑另計）
      assert.equal(own.length, halfArc === Math.PI ? 12 : 6);
      for (const s of own) {
        const t = s.life;
        assert(Math.hypot(s.x + s.dx * t, s.y + s.dy * t) <= range, id + " spark");
      }
      if (previous) assert.notEqual(previous, range);
      previous = range;
      rows.push(id + " Lv" + level + ": 判定 " + range + " px, 月牙外緣 " + peak.toFixed(2) + " px");
    }
  }
  // BOSS 天子共用同一支月牙：98 px（緋想劍）與 124 px（非想非非想天）。
  for (const [range, halfArc] of [[98, Math.PI / 3], [124, Math.PI]]) {
    let peak = 0;
    for (let p = 0.02; p < 1; p += 0.04) {
      const m = measure({ range, angle: 1, halfArc, style: "flame", seed: 0.3 }, p);
      assert(m.outer <= range + 0.01); assert(m.glow <= range); peak = Math.max(peak, m.outer);
    }
    assert(peak >= range - 0.01);
    rows.push("BOSS " + range + " px: 月牙外緣 " + peak.toFixed(2) + " px");
  }
  return rows;
})()`, game);
for (const row of report) console.log(row);

// ?hitbox 疊圖、&lv、&evolve
const quick = load("?route=tenshi&hitbox&lv=7&evolve");
vm.runInContext(`{
  assert.equal(showHitbox, true);
  assert.equal(hero.weapons[0].id, "longSword");
  assert.equal(hero.weapons[0].level, 7);
  hero.weapons[0].timer = 0;
  strike(hero.weapons[0], 0);
  ctxLog.arcs.length = 0;
  drawHitboxes(hero.x - width / 2, hero.y - height / 2);
  assert(ctxLog.arcs.includes(96 + 7 * 6), "overlay draws the live radius");
}`, quick);
assert.equal(vm.runInContext("showHitbox", load("?route=tenshi")), false);
console.log("Tenshi crescent outer edge equals the 緋想劍/非想非非想天 hitbox at Lv1/5/10 and after a level drop; glow, sparks and boss sweeps stay inside; ?hitbox overlay, &lv and &evolve passed.");
