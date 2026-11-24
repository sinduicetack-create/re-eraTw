/* 第二階段：天子／咲夜 BOSS、三人大招與符卡、美鈴可操作、路線順序、對話、試玩網址參數。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function load(search) {
  const blits = [];
  const ui = { dataset: {}, style: {}, classList: { toggle() {} }, blur() {}, focus() {}, addEventListener() {} };
  const canvas = { ...ui, width: 480, height: 270, getBoundingClientRect() { return this; },
    getContext() { return { setTransform() {}, drawImage(...args) { blits.push(args); } }; } };
  const context = { assert, console, performance, blits,
    document: { querySelector: () => canvas, getElementById: () => ({ ...ui, addEventListener(type, fn) { this["on" + type] = fn; } }) },
    window: ui, Image: class {}, ResizeObserver: class { observe() {} }, requestAnimationFrame() {} };
  if (search !== undefined) Object.assign(context, { location: { search }, URLSearchParams });
  const sandbox = vm.createContext(context);
  for (const file of ["assets/poses.js", "assets/meiling-poses.js", "assets/reisen-poses.js", "game.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "dist", file), "utf8"), sandbox);
  }
  return sandbox;
}

const game = load();
vm.runInContext(`{
  // 路線與對話資料
  assert.deepEqual(bossRoutes, { reisen: ["meiling","sakuya"], tenshi: ["meiling", "sakuya"], sakuya: ["meiling", "tenshi"], meiling: ["tenshi", "sakuya"] });
  assert.equal(bossGap, 45);
  for (const [hero, route] of Object.entries(bossRoutes)) for (const boss of route) {
    const lines = bossTalks[hero + ":" + boss];
    assert(lines && lines.length, hero + ":" + boss);
    for (const [who, face] of lines) assert(speakers[who] && "PABCD".includes(face));
  }
  assert.equal(bossTalks["meiling:sakuya"][0][2], "門 番 失 格");
  assert.equal(fighters.meiling.intro[0][0], "D");

  reset("reisen"); setMode("intro");
  assert.equal(openingTalk().lines[0][0], "reisen");
  openingTalk().onEnd();
  assert.equal(hero.weapons[0].id, "lunar");
  assert.equal(heroClips("reisen").lunar.length, 6);
  assert(ui.timeStop.hidden);
  hero.timeCharge = 100; activateUltimate();
  assert.equal(hero.ultimate, null);
  for (let row = 0; row < 8; row++) {
    const angle = row*Math.PI/4, origin = gripOrigin("lunar",0,angle);
    strike(hero.weapons[0],angle);
    const shot = knives.pop();
    assert(shot.lunar && shot.x===origin.x && shot.y===origin.y);
    const target = {x:shot.x+shot.dx*8,y:shot.y+shot.dy*8,hp:4};
    enemies=[target]; advanceKnife(shot, 0.04);
    assert.equal(target.hp,3);
  }

  // 三組 BOSS 的每個動作都走完六個關鍵姿勢
  reset("sakuya"); setMode("play"); spawnIn = 1e9;
  for (const kit of ["tenshi", "sakuya"]) {
    enemies = []; hostileShots = []; meilingFx = [];
    spawnGateBoss(kit, 1);
    assert.equal(gateBoss.kit, kit);
    assert.equal(gateBoss.maxHp, Math.round(bossKits[kit].hp * 1.2));
    for (const name of Object.keys(bossKits[kit].moves)) {
      hero.x = 0; hero.y = 700; gateBoss.x = 0; gateBoss.y = 600;
      hero.invulnerable = 1e9; bossStop = 0;
      startMeilingMove(gateBoss, name);
      const seen = new Set();
      for (let tick = 0; tick < 1500 && gateBoss.move; tick++) { seen.add(gateBoss.move.key); update(1 / 120); hero.invulnerable = 1e9; }
      assert.equal(gateBoss.move, null, kit + " " + name);
      assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 4, 5], kit + " " + name);
      for (let key = 0; key < 6; key++) assert(Number.isInteger(bossKits[kit].column(name, key)), kit + name + key);
    }
    gateBoss.hp = 0; enemies = []; gateBoss = null;
  }

  // 天子 BOSS：要石雨砸中、緋想天光柱追蹤並命中
  reset("sakuya"); setMode("play"); spawnIn = 1e9;
  spawnGateBoss("tenshi", 1);
  hero.x = 0; hero.y = 700; gateBoss.x = 0; gateBoss.y = 600; hero.hp = 5; hero.invulnerable = 0;
  startMeilingMove(gateBoss, "press");
  assert.equal(spellCaption.kind + spellCaption.name, "要石天地開闢プレス");
  for (let tick = 0; tick < 600 && gateBoss.move; tick++) update(1 / 120);
  for (let tick = 0; tick < 300; tick++) update(1 / 120);
  assert(hero.hp < 5, "keystone under the hero lands");
  hero.hp = 5; hero.invulnerable = 0; gateBoss.move = null;
  hero.x = 80; hero.y = 700;
  startMeilingMove(gateBoss, "scarlet");
  assert.equal(spellCaption.name, "全人類の緋想天");
  assert.equal(spellCaption.kind, "");
  for (let tick = 0; tick < 900 && gateBoss.move; tick++) { update(1 / 120); hero.x = 80; hero.y = 700; }
  assert(hero.hp < 5, "scarlet beam tracks the hero");

  // 咲夜 BOSS：時符定住主角，十六把刀等時間恢復才飛；殺人ドール的刀停住後轉向
  reset("tenshi"); setMode("play"); spawnIn = 1e9;
  spawnGateBoss("sakuya", 1);
  hero.x = 0; hero.y = 700; gateBoss.x = 0; gateBoss.y = 560; hero.invulnerable = 1e9;
  startMeilingMove(gateBoss, "square");
  assert.equal(spellCaption.kind + spellCaption.name, "時符プライベートスクウェア");
  for (let tick = 0; tick < 600 && bossStop <= 0; tick++) update(1 / 120);
  assert(bossStop > 1);
  const ring = hostileShots.filter(s => s.kind === "knife" && s.wait > 0);
  assert.equal(ring.length, 16);
  keys.add("KeyD");
  const x0 = hero.x;
  for (let tick = 0; tick < 60; tick++) update(1 / 120);
  assert.equal(hero.x, x0, "hero frozen during the boss time stop");
  assert(ring.every(s => !s.dx && !s.dy), "knives wait during the stop");
  for (let tick = 0; tick < 120; tick++) update(1 / 120);
  keys.clear();
  assert.equal(bossStop, 0);
  assert(ring.some(s => s.dx || s.dy), "knives fly after the stop");
  for (let tick = 0; tick < 600 && gateBoss.move; tick++) update(1 / 120);
  hostileShots = [];
  startMeilingMove(gateBoss, "doll");
  assert.equal(spellCaption.kind + spellCaption.name, "メイド秘技殺人ドール");
  let paused = 0;
  for (let tick = 0; tick < 900 && (gateBoss.move || hostileShots.length); tick++) {
    update(1 / 120);
    paused = Math.max(paused, hostileShots.filter(s => s.retarget && s.wait > 0 && !s.dx).length);
  }
  assert(paused >= 12, "doll knives pause and retarget");
  // 受身：累積傷害打斷符卡並解除時停
  gateBoss.move = null; gateBoss.armor = 0; gateBoss.poise = 0;
  startMeilingMove(gateBoss, "square");
  for (let tick = 0; tick < 600 && bossStop <= 0; tick++) update(1 / 120);
  hitEnemy(gateBoss, 20);
  assert.equal(gateBoss.move.name, "hurt");
  assert.equal(bossStop, 0);
  assert.equal(spellCaption, null);
}`, game);
console.log("Tenshi and Sakuya bosses: every move hit all six keys; keystones, tracking beam, boss time stop, doll retarget and poise break passed.");

vm.runInContext(`{
  // 咲夜大招：幻世「ザ・ワールド」
  reset("sakuya"); setMode("play"); spawnIn = 1e9;
  hero.timeCharge = 100;
  activateTimeStop();
  assert.equal(hero.frozen, 4);
  assert.equal(spellCaption.kind + spellCaption.name, "幻世ザ・ワールド");
  strike({ id: "knife", level: 1 }, 0);
  const k = knives.at(-1), kx = k.x;
  update(1 / 60);
  assert.equal(k.x, kx, "knives hang in the air during the time stop");
  hero.frozen = 0.001; update(1 / 60); update(1 / 60);
  assert(k.x > kx, "knives fly when time resumes");

  // 天子大招：全人類の緋想天 清場＋吸收場上所有道具（升級選單需要 DOM，這裡先關掉）
  showUpgrade = () => {};
  reset("tenshi"); setMode("play"); spawnIn = 1e9;
  hero.weapons[0].timer = 1e9;
  const mobs = [[60, 0], [-150, 60], [100, -80]].map(([dx, dy]) => ({ x: hero.x + dx, y: hero.y + dy, hp: 6, maxHp: 6, speed: 0, snap: 0, cooldown: 10, windup: 0, angle: 0 }));
  const far = { x: hero.x + 900, y: hero.y, hp: 6, speed: 0, snap: 0, cooldown: 10, windup: 0, angle: 0 };
  enemies.push(...mobs, far);
  drops.push({ x: hero.x + 600, y: hero.y + 300, xp: 3 }, { x: hero.x - 200, y: hero.y, weapon: "pulse" }, { x: hero.x, y: hero.y - 120, heart: true });
  hero.hp = 4;
  hostileShots.push({ x: hero.x + 40, y: hero.y, dx: 0, dy: 0, life: 9, kind: "petal", color: "#fff" });
  hero.timeCharge = 100;
  activateTimeStop();
  assert.equal(spellCaption.name, "全人類の緋想天");
  assert.equal(hero.ultimate.kind, "scarlet");
  keys.add("KeyD");
  const x0 = hero.x;
  for (let tick = 0; tick < 150; tick++) update(1 / 120);
  keys.clear();
  assert.equal(hero.x, x0, "rooted while charging");
  assert(hero.ultimate.fired);
  assert(mobs.every(m => m.hp <= 0), "on-screen enemies cleared");
  assert(far.hp > 0, "off-screen enemy untouched");
  assert.equal(hostileShots.length, 0);
  for (let tick = 0; tick < 240; tick++) update(1 / 120);
  assert(hero.weapons.some(w => w.id === "pulse"), "weapon drop absorbed");
  assert.equal(hero.hp, 5, "heart absorbed");
  assert.equal(drops.filter(d => d.xp === 3).length, 0, "far xp absorbed");
  assert.equal(hero.ultimate, null);

  // 美鈴：可操作角色、三把武器、大招彩光乱舞
  reset("meiling"); setMode("play"); spawnIn = 1e9;
  assert.equal(hero.weapons[0].id, "rainbowKick");
  assert.equal(moveSpeed(), 96);
  const clips = heroClips("meiling");
  assert.deepEqual(clips.rainbowKick, meilingPoses.clips.kick);
  assert.deepEqual(clips.tetsuzan, meilingPoses.clips.dash);
  assert.equal(spritePoses.characters.meiling, undefined);
  const target = { x: hero.x + 30, y: hero.y, hp: 100, speed: 0, snap: 0, cooldown: 10, windup: 0, angle: 0 };
  enemies = [target];
  strike({ id: "rainbowKick", level: 1 }, 0);
  assert.equal(target.hp, 98);
  assert.equal(sweeps.at(-1).style, "rainbow");
  target.x = hero.x + 60; target.hp = 100;
  const startX = hero.x;
  strike({ id: "tetsuzan", level: 1 }, 0);
  for (let tick = 0; tick < 40; tick++) update(1 / 120);
  assert(hero.dash === null && hero.x - startX > 60, "dash travelled " + (hero.x - startX));
  assert(target.hp <= 100 - 3 - 4, "path hit and end impact");
  target.x = hero.x + 80; target.hp = 100;
  strike({ id: "qiOrb", level: 1 }, 0);
  const orb = knives.at(-1);
  assert(orb.orb);
  for (let tick = 0; tick < 600 && knives.includes(orb); tick++) update(1 / 120);
  assert(target.hp < 100, "qi orb hit");
  // 大招
  enemies = [target]; target.x = hero.x + 80; target.hp = 1000;
  hero.timeCharge = 100; hero.hp = 5;
  activateTimeStop();
  assert.equal(spellCaption.kind + spellCaption.name, "彩符彩光乱舞");
  hostileShots.push({ x: hero.x, y: hero.y, dx: 0, dy: 0, life: 9, kind: "petal", color: "#fff" });
  for (let tick = 0; tick < 380; tick++) update(1 / 120);
  assert.equal(hero.hp, 5, "guarded during the ultimate");
  assert(target.hp < 1000, "petals hit");
  assert.equal(hero.ultimate, null);
  hostileShots = [];
  // 受擊白眼
  hero.invulnerable = 0; hero.guard = 0;
  damageHero();
  assert(hero.hurtFace > 0);
  fighters.meiling.atlas.complete = true; fighters.meiling.atlas.naturalWidth = 34 * 96; fighters.meiling.atlas.naturalHeight = 864;
  hero.invulnerable = 0.05;
  runner(0, 126);
  assert.equal(blits.at(-1)[1], meilingPoses.clips.hurt[1] * 96);

  // 隨機武器：星脈弾只給美鈴，要石只給天子
  assert(randomWeapons.includes("qiOrb"));
}`, game);
console.log("Ultimates: The World freezes thrown knives, 全人類の緋想天 clears the screen and absorbs every drop, Meiling's kit, rainbow ultimate and white-eye hurt face passed.");

vm.runInContext(`{
  // 三條路線的 BOSS 順序與對話
  const order = {};
  for (const id of Object.keys(fighters)) {
    reset(id); setMode("intro");
    assert.equal(dialogue.lines[0][1], id === "meiling" ? "D" : "P");
    while (mode === "intro") ui.action.onclick();
    spawnIn = 1e9; hero.weapons[0].timer = 1e9; hero.invulnerable = 1e9;
    enemies = [];
    order[id] = [];
    elapsed = 180; update(1 / 60);
    order[id].push(gateBoss.kit);
    assert.equal(mode, "intro");
    assert.equal(ui.headline.textContent, speakers[bossTalks[id + ":" + gateBoss.kit][0][0]]);
    while (mode === "intro") ui.action.onclick();
    hitEnemy(gateBoss, gateBoss.hp); update(1.16);
    assert.equal(mode, "play");
    elapsed = nextBossAt; update(1 / 60);
    order[id].push(gateBoss.kit);
    while (mode === "intro") ui.action.onclick();
    hitEnemy(gateBoss, gateBoss.hp); update(1.16);
    assert.equal(mode, "victory");
  }
  assert.deepEqual(order, bossRoutes);
}`, game);
console.log("Route order for all four heroes, pre-fight dialogue and victory after the second boss passed.");

for (const [search, kit, stage] of [["?route=meiling&boss=1&notalk", "tenshi", 1], ["?route=sakuya&boss=2&notalk", "tenshi", 2], ["?route=tenshi&boss=2", "sakuya", 2]]) {
  const quick = load(search);
  vm.runInContext(`{
    assert.equal(mode, "play");
    spawnIn = 1e9; hero.invulnerable = 1e9;
    for (let t = 0; t < 5 * 60 && !gateBoss; t++) update(1 / 60);
    assert(gateBoss, "boss arrives within five seconds");
    assert.equal(gateBoss.kit, ${JSON.stringify(kit)});
    assert.equal(routeStage, ${stage});
    assert.equal(mode, ${JSON.stringify(search.includes("notalk") ? "play" : "intro")});
  }`, quick);
}
const ult = load("?route=tenshi&boss=1&ult&notalk");
vm.runInContext(`{ update(1 / 60); assert.equal(hero.timeCharge, 100); }`, ult);
const legacy = load("?boss");
vm.runInContext(`{ assert.equal(mode, "ready"); reset("tenshi"); assert.equal(elapsed, 176); }`, legacy);
console.log("Quick-test URLs (?route=&boss=1|2, &ult, &notalk) and the legacy ?boss passed.");
