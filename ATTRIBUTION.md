# 霧夜守線｜音效出處與授權

更新日期：2026-11-24（台北）。整理：美術／Grok Bot。

本遊戲的動作音效取自 [Kenney](https://kenney.nl/assets) 公開素材庫，對應 Joy 提供的貼文：
https://x.com/ai_suxiaole/status/2124794561725858060

## 授權

- 網站：Kenney（https://kenney.nl/assets）
- 許可：Creative Commons CC0 1.0 Universal（公共領域獻出）
- 法律全文：https://creativecommons.org/publicdomain/zero/1.0/
- 是否可免費用於網頁小遊戲：可以，含個人、教育與商業專案。
- 是否必須署名：不必。各包內的 `License.txt` 都寫「Support us by crediting Kenney or www.kenney.nl (this is not mandatory)」或「Credit (Kenney or www.kenney.nl) would be nice but is not mandatory。」
- 本專案仍自願署名 Kenney / www.kenney.nl。
- 下載不需登入。檔案從官方 `kenney.nl/media/pages/assets/…` 取得，並以官方 zip 的 SHA-256 核對。

來源 zip（僅本機工作目錄 `_audio_work/` 保留，不上傳遊戲目錄）：

| 素材包 | 官方頁面 | SHA-256 |
|---|---|---|
| RPG Audio | https://kenney.nl/assets/rpg-audio | `6dbeaf8544da958d8f2adcb4a4a4b76c1ade34a05f8ab9edccd327da7375f38b` |
| Impact Sounds | https://kenney.nl/assets/impact-sounds | `029d734af1582474edf3a694d1b0cebc97c1c152f2f39fa34d4c2bafc5de77f8` |
| Digital Audio | https://kenney.nl/assets/digital-audio | `24e6ce28b76a6d8c89cff4d331e0965ff5c3de8a73c612028e9d363cc64e4f06` |
| Sci-fi Sounds | https://kenney.nl/assets/sci-fi-sounds | `119340f351a5098ad814f78719438c0da355a9ce8a4c8a3af6a8d48aa3d49e04` |

## 選用音效與掛載位置

遊戲內檔案都在 `dist/audio/sfx/`，維持原始 OGG（已很小，未再轉碼）。

| 遊戲內檔名 | 原始檔名 | 素材包 | 掛到何處 |
|---|---|---|---|
| slash.ogg | knifeSlice.ogg | RPG Audio | 天子緋想劍／非想非非想天揮擊；咲夜銀刃連舞各段；BOSS 揮劍（非七色） |
| slash2.ogg | knifeSlice2.ogg | RPG Audio | 同上，與 slash 隨機輪替 |
| kick.ogg | cloth2.ogg | RPG Audio | 美鈴虹色旋腿；BOSS 七色 sweep |
| punch.ogg | impactPunch_medium_000.ogg | Impact Sounds | 鉄山靠衝刺終點衝擊 |
| dash.ogg | impactPunch_heavy_002.ogg | Impact Sounds | 鉄山靠開始衝刺 |
| knife.ogg | drawKnife1.ogg | RPG Audio | 咲夜飛刀；BOSS 飛刀 |
| shoot.ogg | laserSmall_000.ogg | Sci-fi Sounds | 靈符、敵彈幕 |
| shoot2.ogg | laserSmall_001.ogg | Sci-fi Sounds | 同上，與 shoot 隨機輪替 |
| orb.ogg | pepSound1.ogg | Digital Audio | 星脈弾發出；美鈴大招彩光乱舞撒彈 |
| hit.ogg | impactGeneric_light_000.ogg | Impact Sounds | 一般命中（含七色命中） |
| hit_metal.ogg | impactMetal_medium_002.ogg | Impact Sounds | 劍氣／飛刀／銀刃命中 |
| death.ogg | impactSoft_heavy_000.ogg | Impact Sounds | 小敵死亡 |
| hurt.ogg | impactSoft_medium_000.ogg | Impact Sounds | 主角受傷 |
| ult.ogg | powerUp1.ogg | Digital Audio | 大招宣言（時停／緋想天／彩光乱舞） |
| explode.ogg | lowFrequency_explosion_001.ogg | Sci-fi Sounds | 緋想天爆發、星脈弾爆炸、BOSS 倒下 |
| stone.ogg | impactWood_heavy_000.ogg | Impact Sounds | 要石落地 |

音效管理器：`dist/audio/sfx.js`（Web Audio、物件池、音量、靜音、單音節流、輕微隨機音高），會掛到既有的 `FoglineAudio`（`dist/audio/audio-manager.js`）上，不覆蓋對方的 `playBgm`／`stopBgm`。若該檔不存在，sfx.js 會自行提供 `playBgm`／`stopBgm` 後備。畫面上「音效 開／關」只關動作音效；`M` 與「音樂」按鈕仍由 BGM 管理器使用。

## 第二關新增音效（2026-11-24）

| 遊戲內檔名 | 原始檔名 | 素材包 | 掛到何處 |
|---|---|---|---|
| squeak.ogg | highUp.ogg | Digital Audio | 兔子被召喚、被砍飛、被打倒時的叫聲 |
| bite.ogg | impactSoft_medium_001.ogg | Impact Sounds | 發狂兔子咬人 |
| hop.ogg | phaseJump1.ogg | Digital Audio | 因幡帝跳躍落地 |
| lunatic.ogg | phaserDown2.ogg | Digital Audio | 鈴仙相位閃身、狂符「幻視調律」、波符「赤眼催眠」 |
