"""套用第二關（竹林・帝・鈴仙 BOSS）與關卡系統到 dist/。

- 先備份成 *.bak_20261124_stage2（已存在就不覆蓋）。
- 每段都是精確字串替換，且必須剛好出現一次；已套用過會拒絕重跑。
- 保留各檔原本的換行（game.js / index.html / style.css 是 CRLF）。
- 有 dist/game.js.lock 就停手（其他代理正在改）；套用期間自己建立 lock，結束刪除。
"""
import os
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
DIST = ROOT / "dist"
BAK = ".bak_20261124_stage2"
MARK = "關卡系統與第二關"


def load(path):
    raw = path.read_bytes().decode("utf-8")
    crlf = "\r\n" in raw
    return raw.replace("\r\n", "\n"), crlf


def save(path, text, crlf):
    data = text.replace("\n", "\r\n") if crlf else text
    path.write_bytes(data.encode("utf-8"))


def sub(text, old, new, label):
    n = text.count(old)
    if n != 1:
        raise SystemExit(f"[{label}] expected exactly one match, found {n}: {old[:70]!r}")
    return text.replace(old, new)


def patch_game(text):
    block = (HERE / "stage2-block.js").read_text(encoding="utf-8").replace("\r\n", "\n")
    quick = (
        "const quickStageNo = Math.max(1, Math.round(Number(query?.get(\"stage\")) || 1));\n"
        "// 試玩：?route=tenshi&stage=2 直接進第二關；再加 &boss=1 約四秒後帝登場，&boss=2 約四秒後鈴仙登場。\n"
        "function quickEnterStage(index) {\n"
        "  // 當作第一關兩隻 BOSS 都打過：等級 8、拿到獎勵武器、武器 5 級（&lv 另有指定時以 &lv 為準）。\n"
        "  hero.level = Math.max(hero.level, 8);\n"
        "  grantWeapon(fighters[hero.character]?.reward);\n"
        "  if (!query.has(\"lv\")) for (const weapon of hero.weapons) weapon.level = Math.max(weapon.level, 5);\n"
        "  enterStage(index);\n"
        "  if (!query.has(\"boss\")) return;\n"
        "  if (Number(query.get(\"boss\")) === 2) { routeStage = bossesCleared = 1; nextBossAt = elapsed + 4; }\n"
        "  else stageStart = elapsed - currentStage().firstAt + 4;\n"
        "}\n")
    S = [
        ("block", "let dialogue = null;\n", "let dialogue = null;\n\n" + block + quick + "\n"),
        ("reset", "  routeStage = bossesCleared = endlessTurn = 0;\n  nextBossAt = Infinity;\n",
         "  routeStage = bossesCleared = endlessTurn = 0;\n  nextBossAt = Infinity;\n  stageIndex = stageStart = 0; stageBanner = null; cine = null; stage2Fx = [];\n"),
        ("gameOverText", "\" 秒，擊倒 \" + defeats + \" 隻殭屍。\";", "\" 秒，擊倒 \" + defeats + (stageIndex ? \" 隻發狂的兔子。\" : \" 隻殭屍。\");"),
        ("routeBoss", "  return bossRoutes[hero.character][stage % 2];", "  return stageBosses()[stage % 2];"),
        ("talk", "  const talk = bossTalks[`${hero.character}:${kit}`];", "  const talk = stageTalk(kit);"),
        ("cine", "    dialogue = { lines: talk, index: 0, onEnd: () => setMode(\"play\") };",
         "    prepareCine(talk);\n    dialogue = { lines: talk, index: 0, onEnd: () => { endCine(); setMode(\"play\"); } };"),
        ("cue", "  ui.action.textContent = dialogue.index + 1 === dialogue.lines.length ? \"開始戰鬥\" : \"下一句\";\n}",
         "  ui.action.textContent = dialogue.index + 1 === dialogue.lines.length ? \"開始戰鬥\" : \"下一句\";\n  cineCue(dialogue.lines[dialogue.index]);\n}"),
        ("frame", "  if (mode === \"play\") update(dt);\n  render();",
         "  if (mode === \"play\") update(dt);\n  else if (mode === \"intro\" && cine) updateCine(dt);\n  render();"),
        ("spawnX", "const x = stage === 0 ? 0 :", "const x = stage === 0 && stageIndex === 0 ? 0 :"),
        ("spawnY", "const y = stage === 0 ? 40 :", "const y = stage === 0 && stageIndex === 0 ? 40 :"),
        ("act", "const act = { meiling: meilingAct, tenshi: tenshiAct, sakuya: sakuyaAct }[enemy.kit];",
         "const act = { meiling: meilingAct, tenshi: tenshiAct, sakuya: sakuyaAct, tewi: tewiAct, reisen: reisenAct }[enemy.kit];"),
        ("start", "  if (name === \"hurt\") {\n    enemy.armor = 3.2;",
         "  if (enemy.kit === \"tewi\" || enemy.kit === \"reisen\") stage2Start(enemy, name);\n  if (name === \"hurt\") {\n    enemy.armor = 3.2;"),
        ("lift", "  if (e.gateBoss) {\n    drawGateBoss(e, x, y);\n    return;\n  }",
         "  if (e.gateBoss) {\n    if (e.lift > 0) { ctx.fillStyle = \"#15201a66\"; ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y), 26, 7, 0, 0, Math.PI * 2); ctx.fill(); }\n"
         "    drawGateBoss(e, x, y - (e.lift || 0));\n    return;\n  }"),
        ("rabbitDraw", "  const stride = Math.floor(elapsed * 7 + e.phase) % 2;\n  const bite = e.windup > 0 || e.snap > 0;",
         "  if (e.rabbit) { drawRabbit(e, x, y); return; }\n  const stride = Math.floor(elapsed * 7 + e.phase) % 2;\n  const bite = e.windup > 0 || e.snap > 0;"),
        ("spawnMob", "  clampPosition(enemy, 14);\n  enemies.push(enemy);\n}",
         "  if (currentStage().mob === \"rabbit\") makeRabbit(enemy);\n  clampPosition(enemy, 14);\n  enemies.push(enemy);\n}"),
        ("hop", "      e.x += x / distance * e.speed * dt;\n      e.y += y / distance * e.speed * dt;",
         "      e.x += x / distance * e.speed * hopGait(e) * dt;\n      e.y += y / distance * e.speed * hopGait(e) * dt;"),
        ("bite", "        if (distance < (e.boss ? 27 : 19)) damageHero();",
         "        if (distance < (e.boss ? 27 : 19)) { if (e.rabbit) sfx(\"bite\"); damageHero(); }"),
        ("squeak", "  if (enemy.hp <= 0) sfx(enemy.gateBoss ? \"explode\" : \"death\");",
         "  if (enemy.hp <= 0) sfx(enemy.gateBoss ? \"explode\" : \"death\");\n  if (enemy.hp <= 0 && enemy.rabbit) sfx(\"squeak\");"),
        ("updateTick", "function update(dt) {\n  updateCaption(dt);", "function update(dt) {\n  updateCaption(dt);\n  updateStage2(dt);"),
        ("firstAt", "} else if (routeStage === 0 && elapsed >= 180) {", "} else if (routeStage === 0 && elapsed - stageStart >= currentStage().firstAt) {"),
        ("gap", "else nextBossAt = elapsed + bossGap;", "else nextBossAt = elapsed + currentStage().gap;"),
        ("objective", "03:00 北門迎戰${bossNames[routeBoss(0)]}`", "${stageObjectiveTime()}${bossNames[routeBoss(0)]}`"),
        ("endlessHint", "名敵人迎戰${bossNames[routeBoss(endlessTurn)]}`", "名敵人迎戰${bossNames[routeBoss(endlessTurn)]}${nextStageHint()}`"),
        ("bgm", "FoglineAudio.syncForMode(mode, { kit: fighting ? gateBoss.kit : null });",
         "FoglineAudio.syncForMode(mode, { kit: fighting ? gateBoss.kit : null, map: currentStage().bgm });"),
        ("victory", "    ui.action.textContent = \"繼續無限模式\";\n  }",
         "    ui.action.textContent = \"繼續無限模式\";\n    stageVictoryText();\n  }"),
        ("buttons", "  syncBgm();\n}\n\nfunction showInventory", "  refreshStageButtons();\n  syncBgm();\n}\n\nfunction showInventory"),
        ("ground", "  if (!classicMap) drawMansionGround(left, top);",
         "  if (stageMap() === \"bamboo\") drawBambooGround(left, top);\n  else if (!classicMap) drawMansionGround(left, top);"),
        ("gate", "  drawGate(left, top);\n  if (!classicMap) drawDawnShadows(left, top);",
         "  if (stageMap() !== \"bamboo\") drawGate(left, top);\n  if (stageMap() === \"bamboo\") drawBambooShadows(left, top);\n  else if (!classicMap) drawDawnShadows(left, top);"),
        ("props", "  if (!classicMap) addMapProps(left, top, draws);", "  if (!classicMap && stageMap() !== \"bamboo\") addMapProps(left, top, draws);"),
        ("light", "  if (!classicMap) drawDawnLight(left, top);",
         "  if (stageMap() === \"bamboo\") drawBambooLight(left, top);\n  else if (!classicMap) drawDawnLight(left, top);"),
        ("fx", "  drawMeilingFx(left, top, \"over\");", "  drawMeilingFx(left, top, \"over\");\n  drawStage2Fx(left, top);"),
        ("banner", "  drawSpellCaption();\n}", "  drawSpellCaption();\n  drawStageBanner();\n}"),
        ("scenery", "function scenery(prop, x, y) {\n", "function scenery(prop, x, y) {\n  if (stageMap() === \"bamboo\") { bambooScenery(prop, x, y); return; }\n"),
        ("chunk", "      if (!classicMap && !mapClear(px, py)) continue;",
         "      if (stageMap() === \"bamboo\" ? !bambooClear(px, py) : !classicMap && !mapClear(px, py)) continue;"),
        ("shot", "function drawMeilingShot(shot, x, y) {\n", "function drawMeilingShot(shot, x, y) {\n  if (drawStage2Shot(shot, x, y)) return;\n"),
        ("quick", "  setMode(\"play\");\n}\nlet previous = performance.now();",
         "  setMode(\"play\");\n  if (quickStageNo > 1) quickEnterStage(quickStageNo - 1);\n}\nlet previous = performance.now();"),
    ]
    for label, old, new in S:
        text = sub(text, old, new, label)
    return text


def patch_index(text):
    text = sub(text, '<button id="action" hidden>繼續遊戲</button>',
               '<button id="action" hidden>繼續遊戲</button><button id="nextStage" hidden>前往下一關</button>', "nextStage")
    text = sub(text, '<div id="stageInfo"><span id="objective"></span>',
               '<div id="stageInfo"><span id="objective"></span><button id="stageGo" type="button" hidden>▶ 下一關</button>', "stageGo")
    text = sub(text, '<script src="assets/reisen-poses.js" defer></script>',
               '<script src="assets/reisen-poses.js" defer></script>\n<script src="assets/tewi-poses.js" defer></script>', "tewiPoses")
    text = sub(text, '<span><kbd>M</kbd> 音樂開關</span>',
               '<span><kbd>M</kbd> 音樂開關</span><span><kbd>N</kbd> 無限模式中前往下一關</span>', "footer")
    return text


def patch_style(text):
    if not text.endswith("\n"):
        text += "\n"
    return text + ("/* 第二關：前往下一關的按鈕 */\n"
                   "#stageGo{pointer-events:auto;touch-action:manipulation;padding:.25em .6em;font-size:.75rem;color:#eaffdf;background:#2f5a3a;border-color:#8fcf92}"
                   "#nextStage{background:#2f5a3a;color:#eaffdf;border-color:#8fcf92}\n")


def patch_audio(text):
    text = sub(text, '    tenshi: "septette.ogg",\n',
               '    tenshi: "septette.ogg",\n    bamboo: "usa_banner.ogg",\n    tewi: "usa_banner_battle.ogg",\n    reisen: "invisible_moon.ogg",\n', "tracks")
    text = sub(text, "    const kit = info && info.kit;\n",
               "    const kit = info && info.kit;\n    const mapId = info && info.map && TRACKS[info.map] ? info.map : \"map\";\n", "mapId")
    text = sub(text, '    if (mode === "victory") {\n      playBgm("map", { fade: 1400 });',
               '    if (mode === "victory") {\n      playBgm(mapId, { fade: 1400 });', "victory")
    text = sub(text, '    const id = kit && TRACKS[kit] ? kit : "map";', '    const id = kit && TRACKS[kit] ? kit : mapId;', "fight")
    return text


def patch_sfx(text):
    return sub(text, '    stone: { files: ["stone.ogg"], throttle: 0.1, detune: 0.08, volume: 0.8, voices: 3 }\n',
               '    stone: { files: ["stone.ogg"], throttle: 0.1, detune: 0.08, volume: 0.8, voices: 3 },\n'
               '    squeak: { files: ["squeak.ogg"], throttle: 0.12, detune: 0.18, volume: 0.45, voices: 3 },\n'
               '    bite: { files: ["bite.ogg"], throttle: 0.08, detune: 0.15, volume: 0.6, voices: 3 },\n'
               '    hop: { files: ["hop.ogg"], throttle: 0.2, detune: 0.08, volume: 0.6, voices: 2 },\n'
               '    lunatic: { files: ["lunatic.ogg"], throttle: 0.15, detune: 0.06, volume: 0.5, voices: 2 }\n', "sfx")


def patch_boss(text):
    row = ('<tr><td>美鈴</td><td><a href="index.html?route=meiling&amp;boss=1">比那名居天子</a></td>')
    i = text.find(row)
    if i < 0:
        raise SystemExit("[boss.html] row not found")
    end = text.index("</tr>", i) + len("</tr>")
    extra = ('\n<tr><td>天子・第二關竹林</td><td><a href="index.html?route=tenshi&amp;stage=2&amp;boss=1">因幡帝（中BOSS）</a></td>'
             '<td><a href="index.html?route=tenshi&amp;stage=2&amp;boss=2">鈴仙・優曇華院・因幡</a></td>'
             '<td><a href="index.html?route=tenshi&amp;stage=2">從第二關開頭</a></td></tr>')
    return text[:end] + extra + text[end:]


def main():
    lock = DIST / "game.js.lock"
    if lock.exists():
        raise SystemExit(f"{lock} exists ({lock.read_text(errors='ignore').strip()}); another agent is editing, stop.")
    game_text, _ = load(DIST / "game.js")
    if MARK in game_text:
        raise SystemExit("stage 2 already applied; refusing to run twice")
    lock.write_text(f"user=美術(Grok stage2) time={time.strftime('%Y-%m-%dT%H:%M:%S+08:00')} pid={os.getpid()}\n", encoding="utf-8")
    try:
        jobs = [("game.js", patch_game), ("index.html", patch_index), ("style.css", patch_style),
                ("audio/audio-manager.js", patch_audio), ("audio/sfx.js", patch_sfx), ("boss.html", patch_boss)]
        results = []
        for name, fn in jobs:
            path = DIST / name
            text, crlf = load(path)  # 套用前重新讀取，避免覆蓋別人剛存的內容
            results.append((path, fn(text), crlf, path.stat().st_mtime))
        for path, text, crlf, mtime in results:
            if path.stat().st_mtime != mtime:
                raise SystemExit(f"{path} changed while patching; aborting without writing")
        for path, text, crlf, _ in results:
            backup = path.with_name(path.name + BAK)
            if not backup.exists():
                backup.write_bytes(path.read_bytes())
            save(path, text, crlf)
            print("patched", path.relative_to(ROOT))
    finally:
        lock.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
