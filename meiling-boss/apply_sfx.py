"""音效階段：接入 Kenney CC0 動作音效與 Web Audio 管理器。

用法（在 fogline-survivor 目錄）：python meiling-boss/apply_sfx.py
- 先把 dist/game.js 備份成 dist/game.js.bak_20261124_sfx（已存在就不覆蓋）。
- 寫入前會再讀一次檔案與 mtime；若期間被其他人改過就放棄寫入並重試。
- 每段替換都檢查原文只出現一次；已套用過會拒絕重跑。
- 寫回時保留原來的換行（CRLF 或 LF）。
- 同時補上 dist/index.html 的腳本與靜音鈕、dist/style.css 的按鈕樣式。
"""
from __future__ import annotations

import hashlib
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GAME = ROOT / "dist" / "game.js"
HTML = ROOT / "dist" / "index.html"
CSS = ROOT / "dist" / "style.css"
MARK = "// 音效：Kenney CC0"
HTML_MARK = "audio/sfx.js"


def snapshot(path: Path) -> tuple[bytes, float]:
    data = path.read_bytes()
    return data, path.stat().st_mtime


def decode(raw: bytes) -> tuple[str, bool]:
    crlf = b"\r\n" in raw
    return raw.decode("utf-8").replace("\r\n", "\n"), crlf


def encode(text: str, crlf: bool) -> bytes:
    if crlf:
        text = text.replace("\n", "\r\n")
    return text.encode("utf-8")


def apply_subs(text: str, subs: list[tuple[str, str]], label: str) -> str:
    for old, new in subs:
        n = text.count(old)
        if n != 1:
            raise SystemExit(f"{label}: expected 1 match, found {n}: {old[:80]!r}")
        text = text.replace(old, new, 1)
    return text


def patch_game(text: str) -> str:
    if MARK in text:
        raise SystemExit("already applied")
    subs: list[tuple[str, str]] = []

    subs.append((
        "const maxWeaponLevel = 10;\n",
        "const maxWeaponLevel = 10;\n"
        f"{MARK}\n"
        "function sfx(name, opts) { if (typeof FoglineAudio !== \"undefined\") FoglineAudio.play(name, opts); }\n",
    ))

    subs.append((
        """function meilingShot(enemy, angle, speed, color, extra = {}) {
  hostileShots.push({ x: enemy.x + Math.cos(angle) * 14, y: enemy.y - 4 + Math.sin(angle) * 10,
    dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, color, life: 5.5, kind: "petal", ...extra });
}""",
        """function meilingShot(enemy, angle, speed, color, extra = {}) {
  hostileShots.push({ x: enemy.x + Math.cos(angle) * 14, y: enemy.y - 4 + Math.sin(angle) * 10,
    dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, color, life: 5.5, kind: "petal", ...extra });
  sfx("shoot");
}""",
    ))

    subs.append((
        """function knifeShot(x, y, angle, speed, extra = {}) {
  hostileShots.push({ x, y, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, color: "#cfe8ff",
    life: 4, kind: "knife", ...extra });
}""",
        """function knifeShot(x, y, angle, speed, extra = {}) {
  hostileShots.push({ x, y, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, color: "#cfe8ff",
    life: 4, kind: "knife", ...extra });
  sfx("knife");
}""",
    ))

    subs.append((
        """  meilingFx.push({ kind: "sweep", x: enemy.x, y: enemy.y, angle: enemy.angle, range, halfArc, style, age: 0, life: style === "flame" ? 0.42 : 0.28 });
  if (damage && gap <= range && (halfArc >= Math.PI || Math.cos(Math.atan2(dy, dx) - enemy.angle) >= Math.cos(halfArc))) damageHero();
}""",
        """  meilingFx.push({ kind: "sweep", x: enemy.x, y: enemy.y, angle: enemy.angle, range, halfArc, style, age: 0, life: style === "flame" ? 0.42 : 0.28 });
  sfx(style === "rainbow" ? "kick" : "slash");
  if (damage && gap <= range && (halfArc >= Math.PI || Math.cos(Math.atan2(dy, dx) - enemy.angle) >= Math.cos(halfArc))) damageHero();
}""",
    ))

    subs.append((
        """  hero.pending = false;
  hero.dash = null;
  updateTimeStopLabel();
}""",
        """  hero.pending = false;
  hero.dash = null;
  sfx("ult");
  updateTimeStopLabel();
}""",
    ))

    subs.append((
        """      meilingFx.push({ kind: "scarletWave", x: hero.x, y: hero.y, age: 0, life: 0.9 });
      emberBurst(hero.x, hero.y, 40);
    }""",
        """      meilingFx.push({ kind: "scarletWave", x: hero.x, y: hero.y, age: 0, life: 0.9 });
      emberBurst(hero.x, hero.y, 40);
      sfx("explode");
    }""",
    ))

    subs.append((
        """          petal: meilingRainbow[(ult.wave + arm) % 7], homing: false, target: null, handle: "#000" });
      }
      ult.emit = 0.07;""",
        """          petal: meilingRainbow[(ult.wave + arm) % 7], homing: false, target: null, handle: "#000" });
      }
      sfx("orb");
      ult.emit = 0.07;""",
    ))

    subs.append((
        """  meilingFx.push({ kind: "impact", x, y, age: 0, life: 0.34 });
  meilingFx.push({ kind: "label", text: "鉄山靠", x, y: y - 40, age: 0, life: 0.7 });
  screenShake = Math.max(screenShake, 0.12);
}""",
        """  meilingFx.push({ kind: "impact", x, y, age: 0, life: 0.34 });
  meilingFx.push({ kind: "label", text: "鉄山靠", x, y: y - 40, age: 0, life: 0.7 });
  screenShake = Math.max(screenShake, 0.12);
  sfx("punch");
}""",
    ))

    subs.append((
        """  meilingFx.push({ kind: "impact", x: k.x, y: k.y + 10, age: 0, life: 0.3 });
  burst(k.x, k.y, "#c8f0ff");
}""",
        """  meilingFx.push({ kind: "impact", x: k.x, y: k.y + 10, age: 0, life: 0.3 });
  burst(k.x, k.y, "#c8f0ff");
  sfx("explode");
}""",
    ))

    subs.append((
        """function hitEnemy(enemy, damage, silver = false) {
  if (enemy.hp <= 0) return;
  enemy.hp -= damage;""",
        """function hitEnemy(enemy, damage, silver = false) {
  if (enemy.hp <= 0) return;
  enemy.hp -= damage;
  if (enemy.hp <= 0) sfx(enemy.gateBoss ? "explode" : "death");
  else if (silver === "flame" || silver === "finish" || silver === "cut" || silver === "backhand") sfx("hit_metal");
  else sfx(silver === "rainbow" ? "hit" : (silver ? "hit_metal" : "hit"));""",
    ))

    subs.append((
        """    projectile(shot, range, stats, null, origin, null, id === "lunar");
    return;
  }
  if (spec.kind === "talisman") {
    const { target, distance } = nearestEnemy();
    if (target && distance <= range) projectile(angle, range, stats, target);
    return;
  }""",
        """    projectile(shot, range, stats, null, origin, null, id === "lunar");
    sfx(id === "lunar" ? "shoot" : "knife");
    return;
  }
  if (spec.kind === "talisman") {
    const { target, distance } = nearestEnemy();
    if (target && distance <= range) { projectile(angle, range, stats, target); sfx("shoot"); }
    return;
  }""",
    ))

    subs.append((
        """    hero.dash = { angle: aim, left: range, speed: range / 0.12, hit: new Set(), damage: stats.damage, level };
    return;
  }
  if (spec.kind === "orb") {""",
        """    hero.dash = { angle: aim, left: range, speed: range / 0.12, hit: new Set(), damage: stats.damage, level };
    sfx("dash");
    return;
  }
  if (spec.kind === "orb") {""",
    ))

    subs.append((
        """      homing: false, target: null, orb: true, level });
    return;
  }""",
        """      homing: false, target: null, orb: true, level });
    sfx("orb");
    return;
  }""",
    ))

    subs.append((
        """  const style = spec.style ?? "flame";
  bladeHit(angle, range, halfArc, stats.damage, style, duration);
  if (style === "flame" && sparks.length < 400) {""",
        """  const style = spec.style ?? "flame";
  bladeHit(angle, range, halfArc, stats.damage, style, duration);
  sfx(style === "rainbow" ? "kick" : "slash");
  if (style === "flame" && sparks.length < 400) {""",
    ))

    subs.append((
        """  bladeHit(angle, reach, weapons.fan.halfArc, stats.damage, ["cut","backhand","finish"][stage], 0.23, origin);
  if (stage === 2 && weapon.id === "mirror") {""",
        """  bladeHit(angle, reach, weapons.fan.halfArc, stats.damage, ["cut","backhand","finish"][stage], 0.23, origin);
  sfx("slash");
  if (stage === 2 && weapon.id === "mirror") {""",
    ))

    subs.append((
        """  hero.hp--;
  hero.invulnerable = 0.85;""",
        """  hero.hp--;
  sfx("hurt");
  hero.invulnerable = 0.85;""",
    ))

    subs.append((
        """    stone.landed = true;
    const duration = 0.21;""",
        """    stone.landed = true;
    sfx("stone");
    const duration = 0.21;""",
    ))

    return apply_subs(text, subs, "game.js")


def patch_html(text: str) -> str:
    if HTML_MARK in text:
        return text
    subs = [
        (
            '<button id="bgmMute" type="button" aria-pressed="false" title="關閉背景音樂">音樂 開</button><button id="pause" disabled>暫停</button>',
            '<button id="bgmMute" type="button" aria-pressed="false" title="關閉背景音樂">音樂 開</button><button id="sfxMute" type="button" aria-pressed="false" title="關閉音效">音效 開</button><button id="pause" disabled>暫停</button>',
        ),
        (
            '<script src="audio/audio-manager.js" defer></script>\n<script src="game.js" defer></script>',
            '<script src="audio/audio-manager.js" defer></script>\n<script src="audio/sfx.js" defer></script>\n<script src="game.js" defer></script>',
        ),
    ]
    return apply_subs(text, subs, "index.html")


def patch_css(text: str) -> str:
    if "#sfxMute" in text:
        return text
    old = "#bgmMute{padding:.45em .85em;background:#2a2230;color:#f3c9b6;border-color:#8a6a72}"
    if old not in text:
        return text.rstrip() + "\n#sfxMute{padding:.45em .85em;background:#2a2230;color:#f3c9b6;border-color:#8a6a72}\n"
    return apply_subs(text, [(old, "#bgmMute,#sfxMute{padding:.45em .85em;background:#2a2230;color:#f3c9b6;border-color:#8a6a72}")], "style.css")


def backup(path: Path, suffix: str) -> None:
    dest = path.with_name(path.name + suffix)
    if not dest.exists():
        shutil.copyfile(path, dest)


def write_if_unchanged(path: Path, expected: bytes, expected_mtime: float, output: bytes) -> bool:
    current, mtime = snapshot(path)
    if current != expected or mtime != expected_mtime:
        return False
    path.write_bytes(output)
    return True


def main() -> None:
    if not GAME.exists():
        raise SystemExit(f"missing {GAME}")

    raw_game, m_game = snapshot(GAME)
    raw_html, m_html = snapshot(HTML)
    raw_css, m_css = snapshot(CSS)

    game_text, game_crlf = decode(raw_game)
    html_text, html_crlf = decode(raw_html)
    css_text, css_crlf = decode(raw_css)

    new_game = encode(patch_game(game_text), game_crlf)
    new_html = encode(patch_html(html_text), html_crlf)
    new_css = encode(patch_css(css_text), css_crlf)

    backup(GAME, ".bak_20261124_sfx")
    backup(HTML, ".bak_20261124_sfx")
    backup(CSS, ".bak_20261124_sfx")

    if not write_if_unchanged(GAME, raw_game, m_game, new_game):
        raise SystemExit("game.js changed during apply; refusing to overwrite")
    if not write_if_unchanged(HTML, raw_html, m_html, new_html):
        raise SystemExit("index.html changed during apply; game.js already written — inspect before retrying")
    if not write_if_unchanged(CSS, raw_css, m_css, new_css):
        raise SystemExit("style.css changed during apply; inspect before retrying")

    print("applied sfx hooks; backup game.js.bak_20261124_sfx")
    print(f"game.js {len(raw_game)} -> {len(new_game)} sha {hashlib.sha256(new_game).hexdigest()[:12]}")


if __name__ == "__main__":
    main()
