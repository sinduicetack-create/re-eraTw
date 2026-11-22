# 門番・紅美鈴（像素 BOSS）

2026-11-22（台北）由 Grok Bot 製作，本機尚未發布到 GitHub 與 Cloudflare Pages。

## 試玩

直接開啟 `dist/boss.html`，它會轉到 `index.html?boss`。選角、按完開場口白後從 02:56 開局，約四秒後紅美鈴登場。正常開 `dist/index.html` 時仍是 03:00 登場。

## 規格

與咲夜、天子相同：96 × 96 一格，腳底錨點 (48, 84)，八方向加一列朝南備用列，用同一套體素塑形、投影、描邊與光照（`build-sprite-atlases.py` 的 `Sculpt`、`bake`）。遊戲中以主角顯示尺寸 60 px 的三倍（180 px）繪製。

| 動作 | 欄位 | 關鍵姿勢 | 說明 |
|---|---|---|---|
| idle 待機 | 0–3 | 4 | 馬步呼吸，停留時間不等長，加隨機眨眼（偶爾連眨） |
| kick 気符「地龍天龍脚」 | 4–9 | 6 | 近身上踢，七色月牙判定正前方，落地放出彩虹震地環 |
| dash 鉄山靠 | 10–15 | 6 | 0.46 秒紅色地面預告，突進固定 150 px，震腳以肩背撞擊 |
| rainbow 彩符「彩光乱舞」／華符「芳華絢爛」 | 16–21 | 6 | 符卡宣言字幕後迴身撒七色螺旋彈；半血後換成花形環彈 |
| orb 気符「星脈弾」 | 22–27 | 6 | 聚氣後推出緩慢追蹤的大氣彈，消失時炸成 12 顆小氣彈 |
| hurt 受身 | 28–33 | 6 | 被打中翻大白眼（前三格），跌坐後受身翻起；頭上繞小星星 |

步行與奔跑（`meiling-movement.png`）、上半身層（`meiling-attack-upper.png`）、眨眼（`meiling-idle-blink.png`）的格式與兩位主角一致，之後要做成可操作角色時可直接沿用。對話近景 `meiling-talk-A/B/C/D.png`，D 為翻白眼。

## 檔案

- `sprite-drafts/頭部試繪-01/draw-meiling-head.py`：手繪 42 × 43 頭部，A 從容、B 喝聲、C 受身用力、D 白眼。
- `meiling_rig.py`：六組動作的關鍵姿勢，骨架與 `sprite_rig.Pose` 相同。
- `build-meiling.py`：烘焙全部圖集與預覽（`character-sprites/meiling-*.gif`、`meiling-contact.png`）。
- `meiling-boss/meiling-block.js`、`meiling-boss/apply_patch.py`：接進 `dist/game.js` 的 BOSS 程式。已套用；修改前的檔案為 `dist/game.js.bak_20261122`、`dist/index.html.bak_20261122`。
- `test-meiling-boss.cjs`：BOSS 流程測試。

## 重建與測試

```powershell
python "sprite-drafts\頭部試繪-01\draw-meiling-head.py"
python build-meiling.py
node test-meiling-boss.cjs
python test-sprite-stacks.py
node test-weapon-poses.cjs
```

調整動作改 `meiling_rig.py` 的 `CLIPS`，調整出招節奏改 `game.js` 的 `meilingMoves`，受身門檻在 `meilingHit`（累積 16 點傷害，受身後 3.2 秒護甲）。三倍大的她放不進以主角為中心的畫面，交戰時鏡頭會往她的胸口偏移（`updateMeilingCamera`）。
