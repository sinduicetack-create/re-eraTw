/* 門番・紅美鈴：圖集欄位、五種動作的六個關鍵姿勢、符卡宣言、彈幕、受身與倒下流程。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ui = { dataset: {}, style: {}, classList:{toggle(){}}, blur(){}, addEventListener() {} };
const canvas = { ...ui, width: 480, height: 270, getBoundingClientRect() { return this; },
  getContext() { return { setTransform(){}, drawImage(){} }; } };
const sandbox = vm.createContext({ assert, console, performance,
  document: { querySelector: () => canvas, getElementById: () => ({ ...ui, addEventListener(type, fn) { this["on"+type] = fn; } }) },
  window: ui, Image: class {}, ResizeObserver: class { observe() {} }, requestAnimationFrame() {} });
for (const file of ["assets/poses.js", "assets/meiling-poses.js", "game.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "dist", file), "utf8"), sandbox);
}
vm.runInContext(`{
  const columns = Object.values(meilingPoses.clips).flat();
  assert.equal(new Set(columns).size, columns.length);
  assert.equal(meilingPoses.frameSize, 96);
  assert.deepEqual(meilingPoses.anchor, [48, 84]);
  assert.deepEqual(meilingPoses.expressions.hurt.slice(0, 3), ["D", "D", "D"]);
  assert.equal(meilingSize, 180);
  reset("tenshi");
  setMode("play");
  spawnIn = 1e9;
  spawnGateBoss();
  const run = (name, setup = () => {}) => {
    hero.invulnerable = 1e9;
    setup();
    startMeilingMove(gateBoss, name);
    const seen = new Set();
    for (let tick = 0; tick < 1200 && gateBoss.move; tick++) {
      seen.add(gateBoss.move.key);
      update(1 / 120);
    }
    assert.equal(gateBoss.move, null, name);
    assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 4, 5], name);
  };
  hero.x = 0; hero.y = 900; gateBoss.x = 0; gateBoss.y = 600;
  hostileShots = [];
  startMeilingMove(gateBoss, "rainbow");
  assert.equal(spellCaption.kind + spellCaption.name, "彩符彩光乱舞");
  gateBoss.move = null;
  run("rainbow");
  assert(hostileShots.length > 40, "rainbow danmaku");
  assert.equal(new Set(hostileShots.map(s => s.color)).size, 7);
  hostileShots = [];
  gateBoss.hp = 70;
  startMeilingMove(gateBoss, "rainbow");
  assert.equal(spellCaption.kind + spellCaption.name, "華符芳華絢爛");
  gateBoss.move = null; gateBoss.hp = 150;
  hostileShots = [];
  run("orb", () => { hero.y = gateBoss.y + 400; });
  for (let i = 0; i < 400; i++) update(1 / 120);
  assert(hostileShots.filter(s => s.kind === "petal").length >= 12, "orb burst");
  hostileShots = [];
  gateBoss.x = 0; gateBoss.y = 300; hero.x = 0; hero.y = 900;
  run("dash");
  assert(Math.abs(gateBoss.y - 300 - 150) < 8, "dash distance " + gateBoss.y);
  hostileShots = [];
  hero.x = 0; hero.y = gateBoss.y + 45; hero.hp = 5;
  hero.invulnerable = 0;
  startMeilingMove(gateBoss, "kick");
  for (let tick = 0; tick < 200 && gateBoss.move; tick++) { update(1 / 120); hero.x = 0; hero.y = gateBoss.y + 45; }
  assert(hero.hp < 5, "kick connects");
  hero.hp = 5;
  gateBoss.move = null; gateBoss.armor = 0;
  hitEnemy(gateBoss, 20);
  assert.equal(gateBoss.move?.name, "hurt");
  gateBoss.move = null;
  run("hurt");
  assert(gateBoss.armor > 0);
  gateBoss.move = null; gateBoss.volley = 0;
  update(1 / 120);
  assert(gateBoss.move, "AI picks a move");
  hitEnemy(gateBoss, gateBoss.hp);
  assert.equal(spellCaption, null);
  update(1.16);
  assert.equal(gateBoss, null);
}`, sandbox);
console.log("Meiling: atlas clips, five six-key moves, both spell captions, rainbow and orb danmaku, dash distance, kick hit, poise hurt and defeat passed.");
