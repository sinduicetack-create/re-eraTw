/* 音效階段：Kenney CC0 檔案、Web Audio 管理器 API，以及 game.js 掛點。 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = __dirname;
const dist = path.join(root, "dist");
const sfxDir = path.join(dist, "audio", "sfx");

const expectedFiles = {
  "slash.ogg": "knifeSlice.ogg",
  "slash2.ogg": "knifeSlice2.ogg",
  "kick.ogg": "cloth2.ogg",
  "punch.ogg": "impactPunch_medium_000.ogg",
  "dash.ogg": "impactPunch_heavy_002.ogg",
  "knife.ogg": "drawKnife1.ogg",
  "shoot.ogg": "laserSmall_000.ogg",
  "shoot2.ogg": "laserSmall_001.ogg",
  "orb.ogg": "pepSound1.ogg",
  "hit.ogg": "impactGeneric_light_000.ogg",
  "hit_metal.ogg": "impactMetal_medium_002.ogg",
  "death.ogg": "impactSoft_heavy_000.ogg",
  "hurt.ogg": "impactSoft_medium_000.ogg",
  "ult.ogg": "powerUp1.ogg",
  "explode.ogg": "lowFrequency_explosion_001.ogg",
  "stone.ogg": "impactWood_heavy_000.ogg"
};

let total = 0;
for (const [name, origin] of Object.entries(expectedFiles)) {
  const file = path.join(sfxDir, name);
  assert(fs.existsSync(file), `missing ${name} (from ${origin})`);
  const size = fs.statSync(file).size;
  assert(size > 1000, `${name} too small`);
  const magic = fs.readFileSync(file).subarray(0, 4).toString("ascii");
  assert.equal(magic, "OggS", `${name} is not Ogg`);
  total += size;
}
assert(total < 200000, `sfx folder too large: ${total}`);
assert(fs.existsSync(path.join(root, "ATTRIBUTION.md")), "ATTRIBUTION.md");
assert(fs.existsSync(path.join(sfxDir, "LICENSE.txt")), "sfx LICENSE.txt");
const credit = fs.readFileSync(path.join(root, "ATTRIBUTION.md"), "utf8");
assert(credit.includes("Kenney"));
assert(credit.includes("CC0"));
assert(credit.includes("kenney.nl"));

const html = fs.readFileSync(path.join(dist, "index.html"), "utf8");
assert(html.includes('src="audio/sfx.js"'));
assert(html.includes('id="sfxMute"'));
assert(html.includes('id="bgmMute"')); // M 仍留給 BGM

const css = fs.readFileSync(path.join(dist, "style.css"), "utf8");
assert(css.includes("#sfxMute"));

const gameSrc = fs.readFileSync(path.join(dist, "game.js"), "utf8");
assert(gameSrc.includes("// 音效：Kenney CC0"));
assert(gameSrc.includes("function sfx(name, opts)"));
for (const hook of [
  'sfx("knife")',
  'sfx("shoot")',
  'sfx("dash")',
  'sfx("orb")',
  'sfx(style === "rainbow" ? "kick" : "slash")',
  'sfx("slash")',
  'sfx("ult")',
  'sfx("explode")',
  'sfx("punch")',
  'sfx("hurt")',
  'sfx("stone")',
  'sfx(enemy.gateBoss ? "explode" : "death")'
]) {
  assert(gameSrc.includes(hook), `missing hook ${hook}`);
}

class FakeGain {
  constructor() { this.gain = { value: 1 }; }
  connect(node) { this.dest = node; return this; }
}

class FakeSource {
  constructor(ctx) {
    this.ctx = ctx;
    this.playbackRate = { value: 1 };
    this.buffer = null;
    this.started = 0;
    this.onended = null;
  }
  connect(node) { this.dest = node; return this; }
  start() { this.started++; this.ctx.starts.push(this); }
  stop() { this.stopped = true; if (this.onended) this.onended(); }
}

class FakeAudioContext {
  constructor() {
    FakeAudioContext.latest = this;
    this.state = "running";
    this.currentTime = 10;
    this.destination = {};
    this.starts = [];
  }
  resume() { this.state = "running"; return Promise.resolve(); }
  createGain() { return new FakeGain(); }
  createBufferSource() { return new FakeSource(this); }
  createMediaElementSource(el) { this.media = el; return { connect() { return this; } }; }
  decodeAudioData() { return Promise.resolve({ duration: 0.2, length: 1024 }); }
}

class FakeAudio {
  constructor(src) { this.src = src; this.loop = false; this.paused = true; this.preload = ""; }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
  removeAttribute(name) { if (name === "src") this.src = ""; }
  load() {}
}

const local = {};

function loadAudio() {
  const context = {
    console, performance,
    localStorage: {
      getItem: key => local[key] ?? null,
      setItem: (key, value) => { local[key] = String(value); }
    },
    AudioContext: FakeAudioContext,
    Audio: FakeAudio,
    fetch: async href => {
      assert(href.startsWith("audio/sfx/"));
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
    },
    document: {
      readyState: "complete",
      getElementById: () => null,
      addEventListener() {}
    },
    window: { addEventListener() {}, AudioContext: FakeAudioContext },
    module: { exports: {} }
  };
  context.window = Object.assign(context.window, context);
  const sandbox = vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(dist, "audio", "sfx.js"), "utf8"), sandbox);
  return sandbox;
}

(async () => {
  const audioBox = loadAudio();
  const api = audioBox.FoglineAudio || audioBox.window.FoglineAudio || audioBox.globalThis.FoglineAudio;
  assert.equal(api.getSfxVolume(), 0.75, "first visit must have audible gain");
  api.setSfxVolume(0);
  const migrated = loadAudio().FoglineAudio;
  assert.equal(migrated.getSfxVolume(), 0);
  migrated.toggleSfxMute();
  assert.equal(migrated.getSfxVolume(), 0.75, "one click restores a saved zero volume");
  assert.equal(migrated.isSfxMuted(), false);
  api.setSfxVolume(0.75);
  assert.equal(typeof api.play, "function");
  assert.equal(typeof api.playBgm, "function");
  assert.equal(typeof api.stopBgm, "function");
  assert.equal(typeof api.toggleSfxMute, "function");
  assert.equal(typeof api.setSfxMuted, "function");
  assert.equal(typeof api.setSfxVolume, "function");
  assert.equal(typeof api.unlockSfx, "function");
  await api.loadSfx();
  api.unlockSfx();
  for (const state of ["suspended", "interrupted"]) {
    FakeAudioContext.latest.state = state;
    assert.equal(api.play("hurt"), false);
    api.unlockSfx();
    assert.equal(FakeAudioContext.latest.state, "running");
  }
  assert.equal(api.play("slash"), true);
  assert(api.sounds.slash.files.includes("slash.ogg"));

  let hits = 0;
  for (let i = 0; i < 20; i++) if (api.play("shoot")) hits++;
  assert(hits <= 3, `shoot rate limit failed: ${hits}`);

  assert.equal(api.playBgm("audio/bgm/test.ogg", { loop: true, volume: 0.3 }), true);
  api.stopBgm();
  assert.equal(api.playBgm("audio/bgm/test.ogg"), true);
  assert.equal(api.toggleSfxMute(), true);
  assert.equal(api.play("hurt"), false, "muted effects must not queue voices");
  assert.equal(api.isSfxMuted(), true);
  assert.equal(local["fogline-sfx-mute"], "1");
  assert.equal(api.toggleSfxMute(), false);

  const calls = [];
  const ui = { dataset: {}, style: {}, classList: { toggle() {} }, blur() {}, focus() {}, addEventListener() {} };
  const canvas = { ...ui, width: 480, height: 270, getBoundingClientRect() { return this; }, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) };
  const sandbox = vm.createContext({
    assert, console, performance, FoglineAudio: { play(name, opts) { calls.push([name, opts]); return true; }, syncForMode() {}, toggleBgmMute() {}, playBgm() {}, stopBgm() {} },
    document: { querySelector: () => canvas, getElementById: () => ({ ...ui, addEventListener(type, fn) { this["on" + type] = fn; } }) },
    window: ui, Image: class {}, ResizeObserver: class { observe() {} }, requestAnimationFrame() {},
    location: { search: "" }, URLSearchParams, localStorage: { getItem() { return null; }, setItem() {} }
  });
  for (const file of ["assets/poses.js", "assets/meiling-poses.js", "game.js"]) {
    vm.runInContext(fs.readFileSync(path.join(dist, file), "utf8"), sandbox);
  }
  vm.runInContext(`
    reset("tenshi"); setMode("play"); spawnIn = 1e9; enemies = []; sparks = [];
    strike(hero.weapons[0], 0);
    const grunt = { x: hero.x + 10, y: hero.y, hp: 2, boss: false };
    enemies.push(grunt);
    hitEnemy(grunt, 1);
    hitEnemy(grunt, 8);
    damageHero();
    hero.timeCharge = 100;
    activateUltimate();
  `, sandbox);
  const names = calls.map(c => c[0]);
  assert(names.includes("slash"), `tenshi strike should play slash, got ${names}`);
  assert(names.includes("hit_metal") || names.includes("hit"), `hit sound missing: ${names}`);
  assert(names.includes("death"), `death sound missing: ${names}`);
  assert(names.includes("hurt"), `hurt sound missing: ${names}`);
  assert(names.includes("ult"), `ult sound missing: ${names}`);

  vm.runInContext(`
    reset("sakuya"); setMode("play"); spawnIn = 1e9;
    strike(hero.weapons[0], 0);
  `, sandbox);
  assert(calls.some(c => c[0] === "knife"), `sakuya knife missing: ${calls.map(c => c[0])}`);

  vm.runInContext(`
    reset("meiling"); setMode("play"); spawnIn = 1e9;
    strike(hero.weapons[0], 0);
  `, sandbox);
  assert(calls.some(c => c[0] === "kick"), `meiling kick missing: ${calls.map(c => c[0])}`);

  console.log(`ok: ${Object.keys(expectedFiles).length} oggs, ${total} bytes, hooks + audio API`);
})().catch(err => {
  console.error(err);
  process.exit(1);
});
