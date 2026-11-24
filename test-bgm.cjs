const fs = require("fs");
const path = require("path");

const root = path.join(__dirname);
const dist = path.join(root, "dist");
const errors = [];
function ok(cond, msg) {
  if (!cond) errors.push(msg);
  else console.log("ok  " + msg);
}

const manager = path.join(dist, "audio", "audio-manager.js");
const game = fs.readFileSync(path.join(dist, "game.js"), "utf8");
const index = fs.readFileSync(path.join(dist, "index.html"), "utf8");
const style = fs.readFileSync(path.join(dist, "style.css"), "utf8");
ok(fs.existsSync(manager), "audio-manager.js exists");
const man = fs.readFileSync(manager, "utf8");
ok(man.includes("function playBgm") || man.includes("playBgm("), "playBgm is defined");
ok(man.includes("function stopBgm") || man.includes("stopBgm("), "stopBgm is defined");
ok(man.includes("syncForMode"), "syncForMode is defined");
ok(index.includes('src="audio/audio-manager.js"'), "index loads audio-manager.js");
ok(index.includes('id="bgmMute"'), "mute button in header");
ok(index.includes("東方Project二次創作"), "fan-work credit in footer");
ok(style.includes("#bgmMute"), "mute button style");
ok(game.includes("function syncBgm"), "game.js has syncBgm");
ok(game.includes("FoglineAudio.syncForMode"), "game.js calls FoglineAudio");
ok(game.includes("FoglineAudio.toggleBgmMute"), "M key toggles mute");
ok(game.includes("if (mode === \"play\") syncBgm();"), "map BGM resumes after a boss falls");

const tracks = ["chinese_tea", "chinese_tea_battle", "pocket_watch", "septette"];
for (const name of tracks) {
  const file = path.join(dist, "audio", "bgm", name + ".ogg");
  const exists = fs.existsSync(file);
  ok(exists, name + ".ogg exists");
  if (exists) {
    const size = fs.statSync(file).size;
    ok(size > 80_000 && size < 2_500_000, name + ".ogg size " + size + " is compact");
  }
}

if (errors.length) {
  console.error("\nFAILED:\n" + errors.map((e) => " - " + e).join("\n"));
  process.exit(1);
}
console.log("\nall bgm checks passed");
