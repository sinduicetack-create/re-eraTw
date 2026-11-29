/* 暫停選單測試工具：8 格選關（6 主線＋2 EX）、跳關、直達中 BOSS／BOSS、當下換人物。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ui = { dataset: {}, style: {}, classList: { toggle() {} }, blur() {}, focus() {}, addEventListener() {} };
const canvas = { ...ui, width: 480, height: 270, getBoundingClientRect() { return this; },
  getContext() { return { setTransform() {}, drawImage() {} }; } };
const elements = {};
const context = { assert, console, performance,
  FoglineAudio: { play() { return true; }, syncForMode() {}, toggleBgmMute() {} },
  document: { querySelector: () => canvas, getElementById: id => elements[id] ??= { ...ui, id, hidden: false, textContent: "", addEventListener(type, fn) { this["on" + type] = fn; } } },
  window: ui, Image: class {}, ResizeObserver: class { observe() {} }, requestAnimationFrame() {} };
const game = vm.createContext(context);
for (const file of ["assets/poses.js", "assets/meiling-poses.js", "assets/reisen-poses.js", "assets/tewi-poses.js", "game.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "dist", file), "utf8"), game);
}
// 這個測試只驗證邏輯，不建 DOM：暫停畫面的武器清單換成空函式。
vm.runInContext("showInventory = () => {};", game);
vm.runInContext(`{
  // 選關版面：8 格，前三格可玩，其餘為製作中。
  const slots = stageSlots();
  assert.equal(slots.length, 8);
  assert.deepEqual(slots.map(s => s.name), ["第一關", "第二關", "第三關", "第四關", "第五關", "第六關", "EX 1", "EX 2"]);
  assert.deepEqual(slots.map(s => s.index), [0, 1, 2, -1, -1, -1, -1, -1]);
  assert.equal(slots.filter(s => s.extra).length, 2);

  // 暫停中直接選第三關（往後跳會補到 Lv8、武器 5 級）。
  reset("tenshi"); setMode("play"); setMode("paused");
  assert(jumpToStage(2));
  assert.equal(mode, "play"); assert.equal(stageIndex, 2); assert.equal(stageMap(), "sky");
  assert(hero.level >= 8 && hero.weapons.every(w => w.level >= 5));
  // 直達 BOSS／中 BOSS
  setMode("paused"); jumpToStage(2, 2); update(2.1);
  assert.equal(gateBoss?.kit, "rogue");
  setMode("paused"); jumpToStage(1, 1); update(2.1);
  while (mode === "intro") ui.action.onclick();
  assert.equal(stageIndex, 1); assert.equal(gateBoss?.kit, "tewi");
  // 跳到下一關；最後一關時不能再跳
  setMode("paused"); assert(skipStage()); assert.equal(stageIndex, 2);
  setMode("paused"); assert.equal(skipStage(), false); assert.equal(stageIndex, 2);
  // 選角畫面不能用
  setMode("ready"); assert.equal(jumpToStage(1), false);

  // 當下換人物：保留位置、等級、關卡；主武器沿用等級，專屬獎勵武器換成新角色的。
  reset("tenshi"); setMode("play"); jumpToStage(2); setMode("paused");
  grantWeapon("pulse"); hero.x = 33; hero.y = 444; const lv = hero.level;
  assert(switchCharacter("sakuya"));
  assert.equal(hero.character, "sakuya"); assert.equal(mode, "paused");
  assert.equal(hero.x, 33); assert.equal(hero.y, 444); assert.equal(hero.level, lv); assert.equal(stageIndex, 2);
  assert.deepEqual(hero.weapons.map(w => w.id), ["knife", "fan"], "tenshi-only keystone dropped, reward swapped");
  assert(hero.weapons.every(w => w.level >= 5));
  assert(switchCharacter("meiling")); assert.deepEqual(hero.weapons.map(w => w.id), ["rainbowKick", "tetsuzan"]);
  assert(switchCharacter("tenshi")); assert.deepEqual(hero.weapons.map(w => w.id), ["longSword"]);
  assert(switchCharacter("reisen")); assert.equal(hero.weapons[0].id, "lunar"); assert(hero.weapons.some(w => w.id === "bolt"));
  assert.equal(switchCharacter("reisen"), false);
  setMode("ready"); assert.equal(switchCharacter("sakuya"), false);
}`, game);
console.log("Pause tools: 8-slot stage select (3 playable, 5 coming soon), jump to stage / midboss / boss, skip stage and in-place character switch passed.");
