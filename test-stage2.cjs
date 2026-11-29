/* 第二關：關卡系統、竹林兔子、帝（中 BOSS）與鈴仙（BOSS）、Joy 的原文對話、揮劍小劇場、試玩網址、BGM。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function load(search) {
  const bgm = [], sounds = [];
  const ui = { dataset: {}, style: {}, classList: { toggle() {} }, blur() {}, focus() {}, addEventListener() {} };
  const canvas = { ...ui, width: 480, height: 270, getBoundingClientRect() { return this; },
    getContext() { return { setTransform() {}, drawImage() {} }; } };
  const elements = {};
  const context = { assert, console, performance, bgm, sounds,
    FoglineAudio: { play(name) { sounds.push(name); return true; }, syncForMode(mode, info) { bgm.push([mode, info]); }, toggleBgmMute() {} },
    document: { querySelector: () => canvas, getElementById: id => elements[id] ??= { ...ui, id, hidden: false, textContent: "", addEventListener(type, fn) { this["on" + type] = fn; } } },
    window: ui, Image: class {}, ResizeObserver: class { observe() {} }, requestAnimationFrame() {} };
  if (search !== undefined) Object.assign(context, { location: { search }, URLSearchParams });
  const sandbox = vm.createContext(context);
  for (const file of ["assets/poses.js", "assets/meiling-poses.js", "assets/reisen-poses.js", "assets/tewi-poses.js", "game.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "dist", file), "utf8"), sandbox);
  }
  return sandbox;
}

// Joy 的原文（不可改動標點）
const joy = {
  tewi: [
    ["tewi", "這些兔子好端端地全部一起發情啦，明明今天也不是那個日子，我也跟著臉紅心跳了…"],
    ["tenshi", "…姆咪姆咪心動動！（一劍砍飛了一群白兔）"],
    ["tewi", "怎麼這樣，難道妳就不會發情嗎？！"]],
  reisen: [
    ["tenshi", "躁動的兔子，躁鬱的胸口。難道這就是愛嗎？"],
    ["reisen", "這只是單純的異變啦，有人在看不見的月亮裏搞鬼，像我這種月兔才能不受影響。"],
    ["tenshi", "妳手指尖端那些坐藥已經出賣興奮的妳了。屁股的話還是敬謝不敏。畢竟完全沒有生育能力呢，屁股的話。"],
    ["reisen", "什麼爛黃段子，這是我的彈幕，不是坐藥！"]]
};

const game = load();
game.joyJson = JSON.stringify(joy);
vm.runInContext(`{
  const joy = JSON.parse(joyJson);
  // 關卡資料
  assert.equal(stages.length, 3);
  assert.deepEqual(stages.map(s => s.id), ["mansion", "bamboo", "bhavaagra"]);
  assert.equal(stages[1].title, "清晨的竹林兔子大發生");
  assert.deepEqual([...stages[1].bosses.default], ["tewi", "reisen"]);
  for (const kit of ["tewi", "reisen"]) {
    const lines = stages[1].talks.tenshi[kit];
    assert.deepEqual(lines.map(l => [l[0], l[2]]), joy[kit], kit + " dialogue must be Joy's text verbatim");
  }
  assert.equal(speakers.tewi, "帝"); assert.equal(speakers.tenshi, "天子"); assert.equal(speakers.reisen, "鈴仙");

  // 第一關照舊：通關後可前往第二關
  reset("tenshi"); setMode("intro");
  while (mode === "intro") ui.action.onclick();
  assert.equal(stageIndex, 0); assert.equal(stageMap(), "mansion");
  spawnIn = 1e9; hero.invulnerable = 1e9; enemies = [];
  elapsed = 180; update(1 / 60);
  while (mode === "intro") ui.action.onclick();
  hitEnemy(gateBoss, gateBoss.hp); update(1.16);
  elapsed = nextBossAt; update(1 / 60);
  while (mode === "intro") ui.action.onclick();
  hitEnemy(gateBoss, gateBoss.hp); update(1.16);
  assert.equal(mode, "victory");
  assert(canAdvanceStage());
  assert.equal(document.getElementById("nextStage").hidden, false);
  assert(ui.description.textContent.includes("第二關"));
  // 也可以先進無限模式，中途再前往
  ui.action.onclick();
  assert.equal(mode, "play"); assert(endless);
  assert.equal(document.getElementById("stageGo").hidden, false);
  update(1 / 60);
  assert(ui.objective.textContent.includes("N 鍵前往第二關"));
  hero.level = 7; const weaponsBefore = hero.weapons.map(w => w.id + w.level).join();
  hero.hp = 2;
  document.getElementById("stageGo").onclick();
  assert.equal(stageIndex, 1); assert.equal(stageMap(), "bamboo"); assert.equal(mode, "play");
  assert.equal(hero.level, 7); assert.equal(hero.weapons.map(w => w.id + w.level).join(), weaponsBefore);
  assert.equal(hero.hp, 5); assert.equal(endless, false); assert.equal(gateBoss, null);
  assert(enemies.length > 0 && enemies.every(e => e.rabbit), "stage 2 mobs are rabbits");
  assert(stageBanner && stageBanner.life > 3);
  assert.equal(bgm.at(-1)[1].map, "bamboo");
  assert.equal(document.getElementById("stageGo").hidden, true);

  // 竹林道具不長在小徑與空地上
  for (let cy = 0; cy < 6; cy++) for (let cx = -3; cx < 3; cx++) for (const prop of chunk(cx, cy)) {
    assert(bambooClear(prop.x, prop.y), "bamboo prop on the path at " + prop.x + "," + prop.y);
  }
  assert.equal(bambooZone(bambooPathX(900), 900), 1);
  assert.equal(bambooZone(10, 640), 3);

  // 兔子蹦跳：一跳前半段快、後半段幾乎停
  const bunny = enemies[0];
  const speeds = new Set();
  for (let i = 0; i < 40; i++) { elapsed += 0.03; speeds.add(hopGait(bunny)); }
  assert(speeds.has(1.75) && speeds.has(0.22));
  // 咬人有音效
  sounds.length = 0;
  hero.invulnerable = 0; hero.guard = 0; hero.hp = 5; hero.weapons.forEach(w => w.timer = 1e9);
  enemies = [makeRabbit({ x: hero.x + 8, y: hero.y, angle: 0, hp: 3, maxHp: 3, boss: false, phase: 0, speed: 30, windup: 0, snap: 0, cooldown: 0 })];
  spawnIn = 1e9;
  for (let i = 0; i < 60; i++) update(1 / 60);
  assert(hero.hp < 5 && sounds.includes("bite"), "a frenzied rabbit bites");
  hitEnemy(enemies[0], 99);
  assert(sounds.includes("squeak") && sounds.includes("death"));

  // 2:30 後帝登場，先播對話；第二句真的揮劍砍飛一群白兔
  enemies = []; hero.hp = 5; hero.invulnerable = 1e9;
  elapsed = stageStart + 150; update(1 / 60);
  assert.equal(gateBoss.kit, "tewi");
  assert.equal(mode, "intro");
  assert.equal(ui.headline.textContent, "帝");
  assert.equal(ui.description.textContent, joy.tewi[0][1]);
  assert(cine && cine.pack.length >= 6 && !cine.fired);
  const pack = cine.pack;
  ui.action.onclick();
  assert.equal(ui.headline.textContent, "天子");
  assert.equal(ui.description.textContent, joy.tewi[1][1]);
  assert(cine.fired, "the stage direction plays a slash");
  assert(hero.attack > 0 && meilingFx.some(fx => fx.kind === "sweep"));
  assert(pack.every(r => r.fly && r.fly.vz > 0), "rabbits are knocked flying");
  for (let i = 0; i < 90; i++) updateCine(1 / 60);
  assert(pack.every(r => r.hp <= 0), "rabbits land and vanish");
  ui.action.onclick();
  assert.equal(ui.description.textContent, joy.tewi[2][1]);
  ui.action.onclick();
  assert.equal(mode, "play"); assert.equal(cine, null);
  assert(!enemies.some(e => e.cine));
  assert.equal(bgm.at(-1)[1].kit, "tewi");

  // 帝的每個動作都走完六個關鍵姿勢
  spawnIn = 1e9;
  for (const kit of ["tewi", "reisen"]) {
    if (gateBoss?.kit !== kit) { enemies = []; spawnGateBoss(kit, 1); }
    for (const name of Object.keys(bossKits[kit].moves)) {
      hero.x = 0; hero.y = 700; gateBoss.x = 0; gateBoss.y = 600; hero.invulnerable = 1e9; bossStop = 0;
      hostileShots = []; enemies = [gateBoss];
      startMeilingMove(gateBoss, name);
      const seen = new Set(); let lifted = 0;
      for (let tick = 0; tick < 2000 && gateBoss.move; tick++) { seen.add(gateBoss.move.key); lifted = Math.max(lifted, gateBoss.lift || 0); update(1 / 120); hero.invulnerable = 1e9; }
      assert.equal(gateBoss.move, null, kit + " " + name);
      assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 4, 5], kit + " " + name);
      for (let key = 0; key < 6; key++) assert(Number.isInteger(bossKits[kit].column(name, key)), kit + name + key);
      if (name === "hop") { assert(lifted > 30, "Tewi hops"); assert.equal(gateBoss.lift, 0); }
      if (name === "summon") assert(enemies.filter(e => e.rabbit).length >= 8, "rabbit swarm summoned");
    }
  }
  console.log("ok");
}`, game);
console.log("Stage data, Joy's dialogue verbatim, stage 1 → 2 transition (victory and endless), rabbits, slash cutscene and both bosses' six-key moves passed.");

vm.runInContext(`{
  const joy = JSON.parse(joyJson);
  // 符卡：帝兩張、鈴仙三張；子彈型彈幕的停住轉向、隱形與波紋
  reset("tenshi"); setMode("play"); enterStage(1); spawnIn = 1e9;
  enemies = []; spawnGateBoss("tewi", 0);
  assert(gateBoss.y > 900, "stage 2 bosses appear near the hero, not at the mansion gate");
  hero.invulnerable = 1e9;
  startMeilingMove(gateBoss, "summon");
  assert.equal(spellCaption.kind + spellCaption.name, "兎符因幡の素兎");
  gateBoss.move = null;
  startMeilingMove(gateBoss, "duper");
  assert.equal(spellCaption.name, "エンシェントデューパー");
  for (let t = 0; t < 600 && !hostileShots.some(s => s.wait > 0); t++) update(1 / 120);
  const ring = hostileShots.filter(s => s.wait > 0);
  assert(ring.length >= 14 && ring.length <= 17, "ring with a gap: " + ring.length);
  gateBoss.move = null; hostileShots = [];
  enemies = []; spawnGateBoss("reisen", 1);
  hero.x = 0; hero.y = 700; gateBoss.x = 0; gateBoss.y = 600;
  startMeilingMove(gateBoss, "tuning");
  assert.equal(spellCaption.kind + spellCaption.name, "狂符幻視調律");
  for (let t = 0; t < 600 && !hostileShots.length; t++) update(1 / 120);
  assert(hostileShots.every(s => s.kind === "bullet" && s.retarget && s.stopAt > 0));
  gateBoss.move = null; hostileShots = [];
  startMeilingMove(gateBoss, "moon");
  assert.equal(spellCaption.reading, "さんぷ「インビジブルフルムーン」");
  for (let t = 0; t < 600 && !hostileShots.length; t++) update(1 / 120);
  assert(hostileShots.every(s => s.cloak));
  gateBoss.move = null; hostileShots = [];
  startMeilingMove(gateBoss, "shaker");
  assert.equal(spellCaption.kind, "波符");
  for (let t = 0; t < 600 && !hostileShots.length; t++) update(1 / 120);
  assert(hostileShots.length === 21, "24-bullet wave with a 3-bullet gap");
  hero.invulnerable = 0; hero.hp = 5; hero.guard = 0;
  hostileShots = [{ x: hero.x, y: hero.y, dx: 0, dy: 0, kind: "bullet", life: 1, born: elapsed, cloak: [0, 9] }];
  update(1 / 60);
  assert.equal(hero.hp, 4, "an invisible bullet still hits");

  // 打倒帝 → 20 秒後鈴仙登場（天子有對話）→ 打倒 → 第二關通關，沒有下一關
  reset("tenshi"); setMode("play"); enterStage(1); spawnIn = 1e9; hero.invulnerable = 1e9;
  enemies = [];
  elapsed = stageStart + 150; update(1 / 60);
  while (mode === "intro") ui.action.onclick();
  hitEnemy(gateBoss, gateBoss.hp); update(1.16);
  assert.equal(gateBoss, null); assert(Math.abs(nextBossAt - elapsed - 20) < 1.2, "Reisen comes 20 s later");
  elapsed = nextBossAt; update(1 / 60);
  assert.equal(gateBoss.kit, "reisen");
  assert.equal(mode, "intro");
  const said = [];
  while (mode === "intro") { said.push([dialogue.lines[dialogue.index][0], ui.description.textContent]); ui.action.onclick(); }
  assert.deepEqual(said, joy.reisen);
  assert.equal(bgm.at(-1)[1].kit, "reisen");
  hitEnemy(gateBoss, gateBoss.hp); update(1.16);
  assert.equal(mode, "victory");
  assert.equal(ui.headline.textContent, "第二關・清晨的竹林兔子大發生・通關");
  assert(canAdvanceStage()); // stage 3 now follows
  ui.action.onclick();
  assert(endless);
  defeats = nextMeilingAt; update(1 / 60);
  assert.equal(gateBoss.kit, "tewi", "endless rematches use the stage's bosses");

  // 非天子角色：沒有天子台詞，鈴仙主角改由天子當第二位
  reset("reisen"); setMode("play"); enterStage(1);
  assert.deepEqual([...stageBosses()], ["tewi", "tenshi"]);
  assert.equal(stageTalk("tewi"), null);
}`, game);
console.log("Spell cards (兎符・エンシェントデューパー・狂符・散符・波符), invisible bullets, Tewi → Reisen order, stage 2 victory and endless rematches passed.");

for (const [search, kit, talk] of [["?route=tenshi&stage=2&boss=1", "tewi", true], ["?route=tenshi&stage=2&boss=2&notalk", "reisen", false]]) {
  const quick = load(search);
  vm.runInContext(`{
    assert.equal(stageIndex, 1); assert.equal(mode, "play");
    spawnIn = 1e9; hero.invulnerable = 1e9;
    for (let t = 0; t < 5 * 60 && !gateBoss; t++) update(1 / 60);
    assert(gateBoss, "boss arrives within five seconds");
    assert.equal(gateBoss.kit, ${JSON.stringify(kit)});
    assert.equal(mode, ${JSON.stringify(talk ? "intro" : "play")});
  }`, quick);
}
const fromStart = load("?route=tenshi&stage=2");
vm.runInContext(`{ assert.equal(stageIndex, 1); for (let t = 0; t < 60; t++) update(1 / 60); assert.equal(gateBoss, null); assert(ui.objective.textContent.includes("迎戰因幡帝")); }`, fromStart);
console.log("Quick-test URLs ?route=tenshi&stage=2[&boss=1|2][&notalk] passed.");

// 素材
const assets = path.join(__dirname, "dist", "assets");
for (const file of ["tewi-attack.png", "tewi-attack-upper.png", "tewi-movement.png", "tewi-idle-blink.png", "tewi-portrait.png", "tewi-talk-B.png", "tewi-poses.js", "reisen-talk-B.png"]) {
  assert(fs.existsSync(path.join(assets, file)), file);
}
const html = fs.readFileSync(path.join(__dirname, "dist", "index.html"), "utf8");
assert(html.includes('src="assets/tewi-poses.js"') && html.includes('id="nextStage"') && html.includes('id="stageGo"'));
const audio = fs.readFileSync(path.join(__dirname, "dist", "audio", "audio-manager.js"), "utf8");
for (const track of ["usa_banner.ogg", "usa_banner_battle.ogg", "invisible_moon.ogg"]) {
  assert(audio.includes(track), track);
  const file = path.join(__dirname, "dist", "audio", "bgm", track);
  assert(fs.existsSync(file), "missing " + track + " (run audio-src/compose_bgm_stage2.py + render_bgm_stage2.py)");
  assert.equal(fs.readFileSync(file).subarray(0, 4).toString("ascii"), "OggS", track);
  assert(fs.statSync(file).size < 2_500_000, track + " compact");
}
const sfx = fs.readFileSync(path.join(__dirname, "dist", "audio", "sfx.js"), "utf8");
for (const name of ["squeak", "bite", "hop", "lunatic"]) {
  assert(sfx.includes(name + ".ogg"), name);
  const file = path.join(__dirname, "dist", "audio", "sfx", name + ".ogg");
  assert(fs.existsSync(file), "missing sfx " + name);
  assert.equal(fs.readFileSync(file).subarray(0, 4).toString("ascii"), "OggS");
}
console.log("Tewi atlas, Reisen cut-in, page buttons, stage 2 BGM and rabbit SFX wiring passed.");
