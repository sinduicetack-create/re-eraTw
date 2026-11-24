"""接上紅魔館 BGM：地圖與 BOSS 換曲、淡入淡出、暫停與靜音。

用法（在 fogline-survivor 目錄）：python meiling-boss/apply_bgm.py
- 先把 dist/game.js、index.html、style.css 備份成 *.bak_20261124_bgm（已存在就不覆蓋）。
- 每段替換都檢查原文只出現一次；已套用過會拒絕重跑。
- 寫回時保留原本的換行。
"""
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
GAME = DIST / "game.js"
INDEX = DIST / "index.html"
STYLE = DIST / "style.css"
MARK = "// 紅魔館 BGM："
BACKUP = "bak_20261124_bgm"


def load(path: Path):
    raw = path.read_bytes()
    crlf = b"\r\n" in raw
    text = raw.decode("utf-8").replace("\r\n", "\n")
    return text, crlf


def save(path: Path, text: str, crlf: bool):
    if crlf:
        text = text.replace("\n", "\r\n")
    path.write_bytes(text.encode("utf-8"))


def backup(path: Path):
    bak = path.with_name(path.name + "." + BACKUP)
    if not bak.exists():
        shutil.copyfile(path, bak)
    return bak


def apply_subs(text: str, subs):
    for old, new in subs:
        n = text.count(old)
        if n != 1:
            raise SystemExit(f"expected 1 match, found {n}: {old[:80]!r}")
        text = text.replace(old, new, 1)
    return text


def main():
    game, game_crlf = load(GAME)
    if MARK in game:
        sys.exit("already applied")

    game_subs = []

    game_subs.append((
        "function setMode(next) {",
        MARK + """地圖用紅茶館編曲，BOSS 依角色換曲；暫停會暫停音樂，M 鍵靜音。
function syncBgm() {
  if (typeof FoglineAudio === "undefined") return;
  const fighting = gateBoss && gateBoss.hp > 0 && !(gateBoss.downed > 0);
  FoglineAudio.syncForMode(mode, { kit: fighting ? gateBoss.kit : null });
}

function setMode(next) {""",
    ))

    game_subs.append((
        """  if (next === "over") {
    ui.headline.textContent = "守線失守";
    ui.description.textContent = "存活 " + Math.floor(elapsed) + " 秒，擊倒 " + defeats + " 隻殭屍。";
    ui.action.textContent = "再玩一局";
  }
}""",
        """  if (next === "over") {
    ui.headline.textContent = "守線失守";
    ui.description.textContent = "存活 " + Math.floor(elapsed) + " 秒，擊倒 " + defeats + " 隻殭屍。";
    ui.action.textContent = "再玩一局";
  }
  syncBgm();
}""",
    ))

    game_subs.append((
        """  gateBoss = { gateBoss: true, kit, x, y, hp, maxHp: hp, angle: Math.PI / 2,
    volley: 1.1, pattern: 0, flash: 0, downed: 0, move: null, poise: 0, armor: 0,
    spellCooldown: 0, blink: 2.4, strafe: 0, strafeIn: 0.6, idleClock: 0, stride: 0 };
  enemies.push(gateBoss);
}""",
        """  gateBoss = { gateBoss: true, kit, x, y, hp, maxHp: hp, angle: Math.PI / 2,
    volley: 1.1, pattern: 0, flash: 0, downed: 0, move: null, poise: 0, armor: 0,
    spellCooldown: 0, blink: 2.4, strafe: 0, strafeIn: 0.6, idleClock: 0, stride: 0 };
  enemies.push(gateBoss);
  syncBgm();
}""",
    ))

    game_subs.append((
        """      enemies = enemies.filter(enemy => enemy !== gateBoss);
      gateBoss = null;
      ui.bossHealth.hidden = true;
      if (!endless) {
        // 路線第一位倒下後 bossGap 秒第二位登場；兩位都倒下才算通關。
        bossesCleared++;
        if (bossesCleared >= 2) setMode("victory");
        else nextBossAt = elapsed + bossGap;
      }""",
        """      enemies = enemies.filter(enemy => enemy !== gateBoss);
      gateBoss = null;
      ui.bossHealth.hidden = true;
      if (!endless) {
        // 路線第一位倒下後 bossGap 秒第二位登場；兩位都倒下才算通關。
        bossesCleared++;
        if (bossesCleared >= 2) setMode("victory");
        else nextBossAt = elapsed + bossGap;
      }
      if (mode === "play") syncBgm();""",
    ))

    game_subs.append((
        """  if (showHitbox && mode === "play" && !event.repeat && (event.code === "BracketLeft" || event.code === "BracketRight")) {
    for (const weapon of hero.weapons) weapon.level = Math.max(1, Math.min(10, weapon.level + (event.code === "BracketRight" ? 1 : -1)));
  }""",
        """  if (showHitbox && mode === "play" && !event.repeat && (event.code === "BracketLeft" || event.code === "BracketRight")) {
    for (const weapon of hero.weapons) weapon.level = Math.max(1, Math.min(10, weapon.level + (event.code === "BracketRight" ? 1 : -1)));
  }
  if (!event.repeat && (event.code === "KeyM") && typeof FoglineAudio !== "undefined") FoglineAudio.toggleBgmMute();""",
    ))

    # Start map BGM once the page is ready (autoplay may wait for the first click).
    game_subs.append((
        "  requestAnimationFrame(frame);\n}",
        "  requestAnimationFrame(frame);\n}\nif (document.readyState === \"loading\") document.addEventListener(\"DOMContentLoaded\", () => syncBgm());\nelse syncBgm();\n",
    ))

    game = apply_subs(game, game_subs)

    index, index_crlf = load(INDEX)
    index_subs = [
        (
            '<header><div><span class="brand">FOGLINE SURVIVOR</span><h1>霧夜守線</h1></div><button id="pause" disabled>暫停</button></header>',
            '<header><div><span class="brand">FOGLINE SURVIVOR</span><h1>霧夜守線</h1></div><div class="header-actions"><button id="bgmMute" type="button" aria-pressed="false" title="關閉背景音樂">音樂 開</button><button id="pause" disabled>暫停</button></div></header>',
        ),
        (
            '<span><kbd>Esc</kbd> 暫停</span></footer>',
            '<span><kbd>Esc</kbd> 暫停</span><span><kbd>M</kbd> 音樂開關</span><span class="credit">東方Project二次創作　BGM 為原曲編曲（作曲：ZUN／上海アリス幻樂団）</span></footer>',
        ),
        (
            '<script src="game.js" defer></script>',
            '<script src="audio/audio-manager.js" defer></script>\n<script src="game.js" defer></script>',
        ),
    ]
    index = apply_subs(index, index_subs)

    style, style_crlf = load(STYLE)
    style_subs = [
        (
            "header,footer,#hud{display:flex;justify-content:space-between;align-items:center;gap:14px}header{margin-bottom:14px}",
            "header,footer,#hud{display:flex;justify-content:space-between;align-items:center;gap:14px}header{margin-bottom:14px}.header-actions{display:flex;gap:8px;align-items:center}#bgmMute{padding:.45em .85em;background:#2a2230;color:#f3c9b6;border-color:#8a6a72}.credit{opacity:.85;font-size:.78rem}",
        ),
    ]
    style = apply_subs(style, style_subs)

    backups = [backup(GAME), backup(INDEX), backup(STYLE)]
    save(GAME, game, game_crlf)
    save(INDEX, index, index_crlf)
    save(STYLE, style, style_crlf)
    print("applied bgm hook; backups " + ", ".join(b.name for b in backups))


if __name__ == "__main__":
    main()
