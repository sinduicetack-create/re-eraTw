# 霧夜守線｜交接文件：紅美鈴與三 BOSS

更新日期：2026-11-23（台北）。作者：Grok Bot。

本文件記錄兩輪工作。第一階段做出紅美鈴的像素 BOSS。第二階段加入三位 BOSS、三人大招與符卡字幕、可操作的美鈴、路線、劇情對話，並強化特效。Codex 或其他代理可以從這裡接手。

較早的武器、植被、發布流程見 [GROK-交接](./GROK-交接.md)，角色體素製作見 [角色像素製作流程](./角色像素製作流程.md)。兩階段各自的細節說明見 [紅美鈴-BOSS說明](./紅美鈴-BOSS說明.md) 與 [第二階段說明](./第二階段-三BOSS與美鈴可操作說明.md)。

---

## 1. 做了什麼

### 第一階段：紅美鈴像素 BOSS

- 規格與咲夜、天子相同：96 × 96 一格，腳底錨點 (48, 84)，八方向加一列備用列。
- 遊戲中顯示為主角的三倍，即 180 px，腳底在 158。
- 六組動作，每組六個關鍵格：待機、八極拳踢、鉄山靠衝刺、虹彩彈幕、氣彈、受身。
- 受身時翻大白眼，用頭部表情 D。
- 招式：
  - 彩符「彩光乱舞」：三螺旋七色彈幕。半血後改為華符「芳華絢爛」花形環彈。
  - 氣符「星脈弾」：追蹤氣彈，最後炸成一圈小彈。
  - 鉄山靠：有地面預告帶，衝刺 150 px。
  - 近身踢：七色月牙，收腳時放出一圈衝擊環。
- 符卡宣言是緋想天風格的字幕：暗色帶、巨大符種漢字、逐字浮現、角色近景與假名讀音。
- 鏡頭會往 BOSS 偏移，讓三倍大的她和主角同時入鏡。另有螢幕震動。
- 受擊值累積到門檻會進入受身，之後有護甲時間。

### 第二階段

1. 特效強化，參考資料夾中的兩支影片：
   - 咲夜：飛刀加藍白拖光；銀刃外圈加藍光與十字星點。
   - 命中閃光：白心、色環與放射線。
   - 天子：劍氣加放射狀橘光與火星；命中出現橘色星芒；要石落地有裂痕與塵環。
2. 三人大招，用 Shift 或 HUD 按鈕施放，三人共用充能條：
   - 咲夜・幻世「ザ・ワールド」：時停 4 秒。世界轉灰，咲夜保留原色，畫面浮出錶盤。時停中丟出的飛刀停在半空，時間恢復後一起飛出。
   - 天子・「全人類の緋想天」：聚氣 1.1 秒，然後落下緋紅光柱並放出全畫面衝擊波。畫面內的敵人與植物被清掉，敵彈消失，場上**所有**道具被吸過來並生效。
   - 美鈴・彩符「彩光乱舞」：迴身 3 秒，撒出七色氣彈。
3. 天子、咲夜也能當 BOSS，三倍大，沿用紅美鈴的 AI：
   - 天子：要石「天地開闢プレス」、「全人類の緋想天」追蹤光柱、緋想劍、非想非非想天環斬。
   - 咲夜：時符「プライベートスクウェア」（時停、定身、十六把刀圍殺）、メイド秘技「殺人ドール」、扇形飛刀、銀刃連舞衝刺三連斬。
4. 美鈴可以操作：
   - 主武器「虹色旋腿」。
   - 小王掉落「鉄山靠」。
   - 專屬隨機武器「星脈弾」。
   - 受擊時翻白眼。
   - 選角立繪、HUD 頭像與對話近景 webp。
5. 路線（每條路線兩位 BOSS），打完接無限模式：

   | 操作角色 | 第 1 位 | 第 2 位 |
   |---|---|---|
   | 天子 | 紅美鈴 | 十六夜咲夜 |
   | 咲夜 | 紅美鈴 | 比那名居天子 |
   | 美鈴 | 比那名居天子 | 十六夜咲夜 |

6. 劇情：每位 BOSS 登場前有對話，美鈴開場也有一句。台詞照 Joy 的原文，只拿掉外層「」。表情代號：A 平靜、B 開口、C 閉眼／得意、D 翻白眼、P 頭像。
7. 時間軸：
   - 03:00：第 1 位從北門登場。
   - 第 1 位倒下後：倒數 45 秒，第 2 位出現在主角北方約 150 px。
   - 第 2 位倒下：通關，可選「繼續無限模式」。
   - 無限模式：每再擊倒 100 名敵人，兩位輪流重返。
   - BOSS 體力：第 1 位 ×1.0，第 2 位 ×1.2，之後依出場次數再往上加。

---

## 2. 製作方法

### 2.1 像素角色：3D 體素骨架 → 八方向算圖

沿用 Codex 的 `build-sprite-atlases.py`。`build-meiling.py` 用 `runpy` 載入這個檔，**不修改它**，直接取用以下工具：

- `Sculpt`：體素塑形。oval 畫橢球，stroke 畫圓柱。
- `bake`：輪廓色 #383047、三階光照、腳下陰影。
- `surface_normals`

製作步驟：

1. **骨架與關鍵姿勢**：在 `meiling_rig.py` 定義。
   - `MeiPose` 對應 Codex `sprite_rig.Pose` 的六個關鍵：guard、gather、lead-in、release、overshoot、settle。
   - 另有轉身角與重心參數；手肘、膝蓋由 `hinge` 反算。
   - `CLIPS` 列出 idle4、kick、dash、rainbow、orb、hurt 每格的姿勢與表情。
2. **塑形**：`build-meiling.py` 的 `sculpt()` 依姿勢組出軀幹、手腳、褲、鞋、綠色旗袍與辮子。
3. **算圖**：每格轉八個角度 `bake`，排成一張圖集。第 9 列複製朝南列。
   - 另輸出上半身層 `meiling-attack-upper.png`，供邊走邊出招使用。
   - 移動圖每列 156 px：96 px 全身加 60 px 腿部條。
   - 眨眼圖：三種眼皮 × 8 方向。
4. **頭部**：手繪 42 × 43 像素正臉，投影到頭部體積前側，後腦與帽子用體素塑形。
   - 原稿在 `sprite-drafts/頭部試繪-01/draw-meiling-head.py`，有 A–D 四種表情，D 為翻白眼。
   - lid 參數 0–3 控制眨眼。
5. **邊界檢查**：每格四周至少留 1 px，與 `test-sprite-stacks.py` 同一條規則，build 時用 assert 檢查。
6. **預覽**：輸出到 `character-sprites/`，包括 `meiling-*.gif` 與 `meiling-contact.png`。
7. **選角、頭像、對話、武器圖示**：用 `python build-meiling.py --ui` 單獨重做。
   - 來源是 era-touhou 的全年齡立繪 `sprite-drafts/立繪來源/meiling_calm.webp`（32 格眨眼）。
   - 頭像縮成 72 px、量化成 63 色，再用最近鄰放大成 144。

### 2.2 參考影片研究

用 OpenCV 從資料夾裡的影片抽格，排成縮圖表，對照時間點設計特效：

- 【東方緋想天】十六夜咲夜（354 秒）：
  - 11.8 s：藍框白心的命中閃光。
  - 99–174 s：藍白刀扇。
  - 309–312 s：「咲夜の世界」時停灰階與凍結刀牆。
  - 285–294 s：藍色放射符卡。
- 天子攻擊動作參考（528 s）：
  - 4、25.8 s：白熱核心的橘焰爆發。
  - 17.5 s：要石落下。
  - 324–328 s：地面火浪。
- 紅美玲參考動作與攻擊模式：第一階段的踢、衝刺、彈幕節奏。

### 2.3 程式：補丁區塊 + 套用腳本

`dist/game.js` 是單一檔案。改動集中在一個區塊，用腳本套用，方便重做與比對：

- 第一階段：`meiling-boss/meiling-block.js` + `meiling-boss/apply_patch.py`，套用到 Codex 原版。
- 第二階段：`meiling-boss/phase2-block.js` + `meiling-boss/apply_phase2.py`，套用到第一階段完成時的 `game.js`。
  - 腳本先備份成 `game.js.bak_20261123`。
  - 把整個美鈴區塊換成通用 BOSS 區塊。
  - 再對其他函式逐段做精確字串替換，每段都檢查只出現一次。
  - 已套用過會拒絕重跑。
- `game.js` 與 `index.html` 是 CRLF，腳本寫回時保留 CRLF。
- **現在 `dist/game.js` 已是最終版，之後直接改它即可**，不需要再跑套用腳本。腳本留作紀錄與重建用。

主要程式結構，都在 `dist/game.js`：

| 名稱 | 用途 |
|---|---|
| `bossKits` | 三位 BOSS 的資料：名稱、體力、開場招、各招六關鍵停留秒數、動作欄位對應、選招權重、符卡清單 |
| `spellCards` / `announce()` / `drawSpellCaption()` | 符卡資料與字幕 |
| `startMeilingMove` / `updateGateBoss` / `meilingAct` / `tenshiAct` / `sakuyaAct` | BOSS 出招與 AI。名稱保留第一階段的寫法 |
| `meilingFx` / `drawMeilingFx` | 預告帶、衝擊環、要石、裂痕、錶盤、刀光等特效，分上下兩層 |
| `hostileShots` | 敵彈。種類有 petal、orb、knife。欄位：`wait`/`stopAt`/`retarget` 做停住後轉向，`turn`/`accel`/`home` 做彈道變化 |
| `bossStop` | 咲夜 BOSS 的時停：主角與小怪被定住 |
| `ultimates` / `activateUltimate` / `updateUltimate` / `drawUltimateFx` / `drawTimeStop` | 三人大招 |
| `heroClips()` | 美鈴可操作時的動作欄位。沒有寫進 `spritePoses.characters`，Codex 的姿勢測試不受影響 |
| `updateHeroDash` / `explodeOrb` | 鉄山靠衝刺、星脈弾爆炸 |
| `bossRoutes` / `summonRouteBoss` / `bossTalks` / `dialogue` / `openingTalk` | 路線與對話。對話格式為 `[說話者, 表情, 台詞]` |
| `drawSweepGlow` | 刀光、劍氣的輝光與星點 |

---

## 3. 檔案地圖

| 檔案 | 說明 |
|---|---|
| `dist/game.js` | 遊戲本體，含上述所有功能 |
| `dist/index.html` | 選角加入美鈴按鈕，載入 `assets/meiling-poses.js`，頁尾改寫大招說明 |
| `dist/style.css` | 末尾加上美鈴選角立繪樣式 |
| `dist/boss.html` | BOSS 試玩選單 |
| `dist/assets/meiling-*` | 美鈴的戰鬥圖、上半身層、移動、眨眼、星章、對話近景 A–D（png、webp）、選角立繪、頭像、`meiling-poses.js` 欄位表 |
| `dist/assets/weapon-rainbowKick.png`、`weapon-tetsuzan.png`、`weapon-qiOrb.png` | 美鈴武器圖示 |
| `build-meiling.py`、`meiling_rig.py` | 美鈴圖集建置與骨架 |
| `sprite-drafts/頭部試繪-01/draw-meiling-head.py`、`meiling-A–D.png`、`美鈴頭部試繪.png` | 手繪頭部 |
| `sprite-drafts/立繪來源/meiling_calm.webp` | 選角立繪來源 |
| `character-sprites/meiling-*` | 預覽 GIF、對照表、atlas json |
| `meiling-boss/` | 兩階段的補丁區塊與套用腳本 |
| `test-meiling-boss.cjs`、`test-phase2.cjs` | 新增測試 |
| `test-weapon-poses.cjs` | Codex 的測試。只改了最後的大門流程段落，改成兩位 BOSS 加 45 秒間隔 |
| `紅美鈴-BOSS說明.md`、`第二階段-三BOSS與美鈴可操作說明.md`、本文件 | 說明文件 |

---

## 4. 指令

需要 Python 3（Pillow、NumPy）與 Node.js。

```sh
# 重建美鈴圖集（約數十秒）
python build-meiling.py
# 只重做選角立繪、頭像、對話近景、武器圖示
python build-meiling.py --ui
# 咲夜、天子的圖集（Codex 原流程）
python build-sprite-atlases.py

# 測試（四項都要通過）
python test-sprite-stacks.py
node test-weapon-poses.cjs
node test-meiling-boss.cjs
node test-phase2.cjs

# 本地試玩
python -m http.server 8000 --directory dist
```

## 5. 試玩網址

可以開 `dist/boss.html` 選單，也可以直接輸入網址：

- `index.html?route=<tenshi|sakuya|meiling>&boss=<1|2>`：略過選角與開場口白，約 4 秒後該路線第 1 或第 2 位 BOSS 登場，先播對話。
  - `boss=2` 會模擬已擊倒第 1 位：Lv.6、取得專屬武器、武器 Lv.4。
- `&ult`：大招充能常滿。
- `&notalk`：略過對話。
- `index.html?boss`：舊捷徑，照常選角，從 02:56 開局。

## 6. 可調數值（行號以 2026-11-23 版 `dist/game.js` 為準，之後修改可能位移，請用名稱搜尋）

| 數值 | 位置 |
|---|---|
| 第 1 位登場時間 180 秒 | `update` 中 `routeStage === 0 && elapsed >= 180`（約 2445 行） |
| 兩位 BOSS 間隔 45 秒 | `const bossGap`（約 1418 行） |
| 路線順序 | `const bossRoutes`（約 1415 行） |
| BOSS 體力 150／170／160 | `bossKits.*.hp`（約 459–500 行） |
| 依出場次序加成 ×(1+0.2×次序) | `spawnGateBoss`（約 2250 行） |
| 無限模式間隔 100 擊倒 | `nextMeilingAt += 100`（`update` 內，約 2443 行）與通關按鈕事件 |
| 各招節奏（六關鍵秒數） | `bossKits.*.moves` |
| 選招權重 | `bossKits.*.pick` |
| 符卡冷卻 7–10 秒 | `startMeilingMove` 的 `spellCooldown` |
| 受身門檻（受擊值 16）、受身後護甲 3.2 秒 | `meilingHit`（約 595 行）、`startMeilingMove`（約 571 行） |
| 咲夜 BOSS 時停 1.25 秒 | `sakuyaAct` 的 `bossStop = 1.25`（約 871 行） |
| 天子光柱持續 0.95 秒 | `startMeilingMove` 的 scarlet `hold` |
| 大招充能：每秒 1.25%，小怪 +5%，小王 +18% | `update`（約 2362 行）、`hitEnemy`（約 2002 行） |
| 咲夜大招 4 秒 | `activateUltimate` 的 `hero.frozen = 4` |
| 緋想天：聚氣 1.1 秒，傷害 14＋2×Lv，BOSS 上限 22 | `updateUltimate`（約 1334–1340 行） |
| 彩光乱舞 3 秒 | `updateUltimate` 的 `ult.t >= 3.0` |
| 美鈴武器數值 | `weapons.rainbowKick`、`weapons.tetsuzan`、`weapons.qiOrb`（約 54–56 行） |
| 美鈴移速 96 | `moveSpeed` |
| BOSS 顯示倍率 | `meilingScale = 3` |
| 字幕文字、配色 | `spellCards` |
| 對話台詞與表情 | `bossTalks`、`fighters.*.intro` |

## 7. 備份

本機覆寫前都有留舊版。這些備份已加入 `.gitignore`，不上傳 GitHub。

- `.bak_20261122`（第一階段前）：`dist/game.js`、`dist/index.html`
- `.bak_20261123`（第二階段前）：
  - `dist/game.js`、`dist/index.html`、`dist/style.css`、`dist/boss.html`
  - `build-meiling.py`
  - `test-weapon-poses.cjs`、`test-meiling-boss.cjs`

## 8. 未解決與待決定

- 天子、咲夜沒有翻白眼的受身圖，目前用揮劍或投刀的預備格加頭頂小星星。要做專屬受身圖，需要在 `build-sprite-atlases.py` 加欄位。那是 Codex 的檔案，這兩輪都沒動。
- 美鈴的對話近景 D（翻白眼）是單張，不眨眼。
- BOSS 站在大門附近主角正北方時，頭頂可能超出畫面。第一階段的美鈴也一樣。
- 平衡尚未實機調整：45 秒間隔、BOSS 體力、大招充能速度、天子大招對 BOSS 的傷害。
- 說話者標籤用「美鈴」。台詞內的「美玲」照 Joy 原文保留。
- 美鈴選角立繪使用 era-touhou 的手繪全年齡立繪，HUD 頭像是由同一張縮成像素風；風格和咲夜、天子的選角圖可能略有差異。
- 尚未在 iPad、iPhone 實機測試觸控下的大招按鈕與 BOSS 戰。
- Headless 擷圖時曾出現一次 runner 讀取 null 的錯誤，之後重跑無法重現，已在 runner 加防護。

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
python stage2\build-tewi.py          # 重建因幡帝（約 30 秒）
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
