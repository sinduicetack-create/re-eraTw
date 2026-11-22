# 霧夜守線｜Grok Bot 開發交接

交接日期為 2026-11-22（台北）。目前可玩到紅魔館大門的三分鐘門番戰。最新玩法版本為 `3d99fcc`，已逐位元組核對正式站的 `game.js`。接手後從 GitHub 的 `main` 取得最新文件與原始檔。[正式遊戲](https://fogline-survivor.pages.dev/) · [玩法版本](https://github.com/sinduicetack-create/re-eraTw/commit/3d99fccb9e8ea232b03156ca564446f9c174604b)

## 在另一台電腦啟動

以有權讀取私人儲存庫的 GitHub 帳號執行下列命令。已有正常 checkout 時，在該 checkout 執行 `git pull --ff-only`。本機 OneDrive 的製作目錄目前透過 GitHub 連接器發布，當地的 Git 分支尚無提交歷史；需要命令列 Git 時，把遠端複製到另一個空目錄。

```sh
git clone https://github.com/sinduicetack-create/re-eraTw.git
cd re-eraTw
python -m http.server 8000 --directory dist
```

瀏覽器開啟 `http://localhost:8000/` 即可選角與開戰，也可直接開啟 `dist/index.html`。遊戲使用原生 Canvas 2D。已產生的角色與武器素材全部放在 `dist/assets/`。修改玩法後重新整理即可試玩。

## 這版的武器手感

| 武器 | 玩家看到的動作 | 程式與平衡入口 |
|---|---|---|
| 咲夜・飛刀 | 自動投向最近敵人，銀白拖影、暗紅或深綠柄。沒有射程內敵人時會清理附近 120 px 內的植被 | `weapons.knife`、`projectile`。初始射程為畫面長邊 1.5 倍，Lv.5 起穿透一名敵人 |
| 咲夜・銀刃連舞 | 小頭目掉落。鎖定起手面向，左右兩刀劈砍，正中突刺收尾。角色移動時，每段由當時的位置出手 | 保留舊圖鑑 ID `fan`。總長 0.58 秒，第 17%、48%、65% 各判定一次。Lv.1 劈砍半徑 76 px，突刺 95 px；Lv.10 分別是 121 和 151 px |
| 天子・緋想劍 | 正前方 120° 緋焰斬，有效邊緣亮黃，火舌往內翻 | `weapons.sword`，Lv.1 半徑 54 px，每級加 4 px |
| 天子・非想非非想天 | 拾取進化道具後替換緋想劍並繼承等級。全周 360° 火焰環斬 | `weapons.longSword`，Lv.1 半徑 96 px，每級加 7 px |

武器數值、圖鑑、暫停詳情都在 `dist/game.js`。修改 `weaponStats`、`thrustRange` 或武器設定後，用 `bladeHit` 的同一組半徑、角度交給 `inSweep` 判定和 `drawBladeSweep` 繪製。刀光與火焰裁切在命中區內，底色顯示該段完整範圍。銀刃連舞的兩腕由 `sprite_rig.py` 的 `RIGHT_CUT`、`LEFT_CUT` 控制。

## 紅魔館庭園

每局由種子生成 256 px 的地圖區塊。樹木有 4 HP，草叢有 1 HP。植物可通行，受擊時飛出木屑或草葉。樹木砍倒留下樁，草叢割除留下短茬。清除植物不計擊倒數，也不掉落春度或愛心。飛刀與靈符可沿途傷害植物，每枚投射物對同株只命中一次，穿透次數用於敵人。

調整分布看 `chunk`，像素外觀在 `scenery`。武器從 `nearbyPlants` 查詢附近區塊，呼叫 `hitPlant` 記錄剩餘 HP。植物 ID 由區塊座標與區塊內序號組成。`plantHealth` 跟隨當局，即使地圖區塊移出快取也會保留；開新局時由 `reset` 清空。要石的傷害以砸下的落點為中心。

## 驗收與發布

從儲存庫根目錄執行以下測試。像素檢查使用 Python、NumPy、Pillow，遊戲迴圈檢查使用 Node.js。

```sh
python test-sprite-stacks.py
node test-weapon-poses.cjs
```

兩項測試在交接時通過，涵蓋 432 格出招圖、320 格移動圖、眨眼、七組武器動作、Lv.1–10 命中邊界、三段命中時間，以及植被破壞、折返和開新局。改了骨架或角色像素時，先執行 `python build-sprite-atlases.py` 再跑測試，將重建結果一起提交。[角色像素製作流程](./角色像素製作流程.md)

仍待實機驗收的是 iPad 11 吋 Edge 與 iPhone 的觸控及三分鐘平衡。可以用咲夜拿到小頭目掉落後，背對敵群走再轉身，比對遠投自瞄與副武器面向。用天子朝草叢轉身揮劍，觀察正前方草葉、身後植被和進化後的環斬差異。

依專案約定，平常先累積本地變更，使用者提出上傳時才發布，當日結束時統整更新紀錄。發布目標是 GitHub `main`，Cloudflare Pages 專案是 `fogline-survivor`，建置命令為 `exit 0`，輸出目錄為 `dist`。部署後比對正式站的 `game.js` 與這次有改的素材，並從選角走到可操作畫面。[歷次更新](./更新紀錄.md)
