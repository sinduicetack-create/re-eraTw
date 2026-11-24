# -*- coding: utf-8 -*-
"""Append the stage 2 sections to the handoff doc, 更新紀錄, ATTRIBUTION and BGM CREDITS (run once from the project root)."""
from pathlib import Path

MARK = "關卡系統與第二關"


def edit(path, fn):
    p = Path(path)
    raw = p.read_bytes().decode("utf-8")
    crlf = "\r\n" in raw
    text = raw.replace("\r\n", "\n")
    if MARK in text or "usa_banner" in text or "squeak.ogg" in text:
        print("skip (already has stage 2):", path)
        return
    out = fn(text)
    if crlf:
        out = out.replace("\n", "\r\n")
    p.write_bytes(out.encode("utf-8"))
    print("updated", path)


HANDOFF = """
## 9. 關卡系統與第二關「清晨的竹林兔子大發生」（2026-11-24）

### 9.1 關卡資料（之後六關 + Extra 照這個格式加）

`dist/game.js` 最前段的 `stages` 陣列，一個物件就是一關：

| 欄位 | 說明 |
|---|---|
| `id` / `name` / `title` | `mansion` 第一關「拂曉的紅魔館」、`bamboo` 第二關「清晨的竹林兔子大發生」 |
| `map` | 地圖鍵：`mansion` 走原本的拂曉紅魔館（`bakeMansionGround` 等），`bamboo` 走竹林（`bakeBambooGround`、`bambooScenery`、`drawBambooLight`） |
| `bgm` | 道中 BGM 鍵，對應 `audio-manager.js` 的 `TRACKS` |
| `firstAt` / `gap` | 第一隻 BOSS 在「本關時鐘」幾秒出現、打倒中 BOSS 後隔幾秒出下一隻。本關時鐘 = `elapsed - stageStart` |
| `bosses` | `{ default: [中BOSS, BOSS], <角色>: [...] }`，依操作角色挑；沒寫就用 `default` |
| `talks` | `talks[角色][BOSS]` 是登場對話。沒寫的組合就直接開打 |

主要函式：`currentStage()`、`stageBosses()`（取代舊的 `bossRoutes` 查表）、`stageTalk(kit)`、`enterStage(i)`（清場、主角回 5 血、放關卡標題）、`canAdvanceStage()`、`goNextStage()`。第一關資料完全沿用舊路線（`bossRoutes`、`bossTalks`），行為不變。

流程：第一關兩隻 BOSS 打完 → 勝利畫面多一顆「前往第二關」按鈕；也可以選繼續（無限模式），無限模式中右上目標列出現「▶ 第二關」，或按 `N` 鍵，隨時前往下一關（BOSS 戰中不能切）。第二關打完同樣接無限模式；最後一關時按鈕自動隱藏。

縱向射擊等其他玩法之後可以在 `stages` 加 `kind` 欄位分流，現在還沒做。

### 9.2 第二關內容

- **地圖**：日出竹林。烘焙地面（`bambooZone`：土地、小徑、邊緣、空地、密林），竹叢（4 血）、竹筍（1 擊）、石頭、高竹、蕨類；`drawBambooLight` 只用 Canvas2D：晨光底色、樹葉間的光斑、斜射光束、地面霧氣、飄落竹葉、暗角。
- **小怪**：發狂兔子（`makeRabbit`、`hopGait`、`drawRabbit`），沿用殭屍 AI，一蹦一停、速度約 1.25 倍，咬人有愛心與 `bite` 音效。
- **中 BOSS 因幡帝**（`tewi`，HP 110）：新像素角色，美鈴同流程（`stage2/build-tewi.py` + `stage2/draw-tewi-head.py`，42×43 手繪臉投影到頭部體積）。粉色及膝洋裝、紅邊、紅蘿蔔項鍊、白色垂耳、赤腳；小孩外型，全部動作非性化。招式：紅蘿蔔飛刀（carrot）、兔符「因幡の素兎」召喚一群兔子衝鋒（summon）、跳躍落地衝擊（hop）、「エンシェントデューパー」大型「兎詐」字彈（duper）、受身（hurt）。
- **BOSS 鈴仙**（`reisen`，HP 175）：直接用 Codex 做好的鈴仙圖集，沒有改圖，只另外切出對話近景 `reisen-talk-B.png`。招式：月兔彈（lunar）、相位閃身（phase）、狂符「幻視調律」（tuning，彈幕會隱形再現形）、散符「真実の月」（moon）、波符「赤眼催眠」（shaker，同心環狀波）。
- **劇情**：Joy 的對話原文照抄在 `stages[1].talks.tenshi`，天子第二句的「（一劍砍飛了一群白兔）」會真的演出：對話中先擺 7 隻白兔（`prepareCine`），播到那句時揮劍、兔子被砍飛（`cineCue`、`updateCine`）。
- **BGM**（自行編寫的 MIDI，GeneralUser GS 合成，方法同 `audio-src/`）：竹林道中 `usa_banner.ogg`（原曲「お宇佐さまの素い幡」）、因幡帝戰 `usa_banner_battle.ogg`（同曲戰鬥編曲）、鈴仙戰 `invisible_moon.ogg`（原曲「狂気の瞳 ～ Invisible Full Moon」）。旋律是憑印象重寫的近似版，不是採譜。
- **音效**（Kenney CC0）：`squeak`、`bite`、`hop`、`lunatic`，對應見 `ATTRIBUTION.md`。
- 非天子角色進第二關也能玩，但沒有對話；鈴仙自己當主角時，第二關 BOSS 改成帝 → 天子。

### 9.3 檔案與重建

| 檔案 | 用途 |
|---|---|
| `stage2/stage2-block.js` | 關卡系統＋第二關全部程式（插在 `let dialogue = null;` 後面） |
| `stage2/apply_stage2.py` | 套用腳本：35 個 game.js 精確補丁＋index.html／style.css／audio-manager.js／sfx.js／boss.html；會檢查 `dist/game.js.lock`、自己持鎖、檔案在套用中被改就中止、保留 CRLF、備份 `.bak_20261124_stage2`、已套用過就拒絕再跑 |
| `stage2/build-tewi.py`、`stage2/draw-tewi-head.py` | 因幡帝圖集（`dist/assets/tewi-*`）、頭像、對話近景、`tewi-poses.js`、`character-sprites/tewi-preview.gif`，另產生 `reisen-talk-B.png` |
| `audio-src/compose_bgm_stage2.py`、`audio-src/render_bgm_stage2.py` | 第二關三首 BGM 的 MIDI 與 OGG |
| `test-stage2.cjs` | 第二關測試 |

```powershell
python stage2\\build-tewi.py          # 重建因幡帝（約 30 秒）
cd audio-src; python compose_bgm_stage2.py; python render_bgm_stage2.py; cd ..
node test-stage2.cjs                 # 加上原本的 phase2/phase3/bgm/sfx/meiling-boss/weapon-poses 與 test-sprite-stacks.py
```

### 9.4 試玩網址

- `index.html?route=tenshi&stage=2`：直接從第二關開頭（當作第一關已打完：等級 8、拿到獎勵武器、武器 5 級；有 `&lv=` 時以它為準）
- `index.html?route=tenshi&stage=2&boss=1`：約 4 秒後因幡帝登場（含對話與砍兔演出）
- `index.html?route=tenshi&stage=2&boss=2`：約 4 秒後鈴仙登場
- 加 `&notalk` 略過對話；`boss.html` 也多了一列第二關連結
- 遊戲中：勝利畫面「前往第二關」、無限模式的「▶ 第二關」或 `N` 鍵

### 9.5 未解決

- 第二關平衡（兔子密度、帝／鈴仙血量與彈幕密度）只做過自動測試和無操作截圖，還沒實際手玩調整。
- 鈴仙沒有翻白眼受身圖，受身時沿用一般受擊動作。
- 三首新 BGM 的旋律是憑印象編寫，和原曲相似度有限。
- 非天子角色在第二關沒有對話；鈴仙主角第二關打的是天子。
"""

CHANGELOG = """## 2026-11-24（台灣時間）｜第二關「清晨的竹林兔子大發生」

- 新增關卡系統：打完第一關可以前往第二關，也可以先接無限模式，途中按「▶ 第二關」或 `N` 鍵再前往。之後的關卡照同一格式加。
- 第二關地圖是日出竹林，有晨光、光束、霧氣與飄落竹葉；小怪換成發狂咬人的兔子。
- 中 BOSS 因幡帝（新像素角色）、BOSS 鈴仙・優曇華院・因幡，各有符卡；天子路線有登場劇情，「一劍砍飛了一群白兔」會實際演出。
- 新 BGM：お宇佐さまの素い幡（道中與帝戰兩個版本）、狂気の瞳 ～ Invisible Full Moon（鈴仙戰），皆為自行編曲。新增 Kenney CC0 兔子音效。
- 詳見 [交接文件 第 9 節](./交接文件-紅美鈴與三BOSS.md)。

"""

ATTR = """
## 第二關新增音效（2026-11-24）

| 遊戲內檔名 | 原始檔名 | 素材包 | 掛到何處 |
|---|---|---|---|
| squeak.ogg | highUp.ogg | Digital Audio | 兔子被召喚、被砍飛、被打倒時的叫聲 |
| bite.ogg | impactSoft_medium_001.ogg | Impact Sounds | 發狂兔子咬人 |
| hop.ogg | phaseJump1.ogg | Digital Audio | 因幡帝跳躍落地 |
| lunatic.ogg | phaserDown2.ogg | Digital Audio | 鈴仙相位閃身、狂符「幻視調律」、波符「赤眼催眠」 |
"""

CREDITS_ADD = """- usa_banner.ogg
  原曲：「お宇佐さまの素い幡」　用途：第二關竹林地圖
- usa_banner_battle.ogg
  同上原曲的戰鬥編曲（較快、打擊較重）　用途：因幡帝 BOSS
- invisible_moon.ogg
  原曲：「狂気の瞳 ～ Invisible Full Moon」　用途：鈴仙・優曇華院・因幡 BOSS
"""


def handoff(t):
    return t.rstrip("\n") + "\n" + HANDOFF


def changelog(t):
    head = "# 霧夜守線｜更新紀錄\n\n"
    assert t.startswith(head)
    return head + CHANGELOG + t[len(head):]


def attribution(t):
    return t.rstrip("\n") + "\n" + ATTR


def credits(t):
    anchor = "  原曲：「亡き王女の為のセプテット」　用途：比那名居天子 BOSS\n"
    assert t.count(anchor) == 1
    return t.replace(anchor, anchor + CREDITS_ADD)


edit("交接文件-紅美鈴與三BOSS.md", handoff)
edit("更新紀錄.md", changelog)
edit("ATTRIBUTION.md", attribution)
edit("dist/audio/CREDITS.txt", credits)
