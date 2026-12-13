# 幽影迴廊：廢棄聖瑪麗醫院（Echoes of St. Mary）

第一人稱 Body-Cam 視角的廢墟探險心理恐怖網頁遊戲。手機、桌機瀏覽器直接開啟即可遊玩。

**線上遊玩：** https://austine-ho.github.io/echoes-of-st-mary/

## 操作
- 桌機：WASD 移動、滑鼠環顧、Shift 快走、F 手電筒（長按聚焦）、E 萬用互動、Esc 暫停
- 手機（橫向）：左半螢幕拖曳移動（推到底快走）、右半螢幕滑動環顧、E／燈 按鈕

## 技術
- three.js + postprocessing（SSAO、Bloom、ACES Filmic、色差、暗角、底片顆粒）
- Poly Haven CC0：HDRI、4 通道 PBR 材質（Albedo / Normal / AO-Roughness-Metal）、3D 掃描模型（meshopt 壓縮＋減面）
- 手電筒：SpotLight + 程序生成 IES 光斑 Cookie + GLSL 體積光錐 + 光束內灰塵粒子
- 白衣靈體：Verlet 布料模擬 + 溶解 shader + 黑霧粒子
- 音效：Web Audio 即時合成（HRTF 空間定位、程序生成殘響）
- 畫質分級：極致寫實 / 高畫質 / 流暢（手機）

## 開發
```bash
npm install
npm run dev
```
原始素材下載與壓縮：`scripts/fetch_all.sh`、`node scripts/process_assets.mjs`。設計文件見 `ABANDONED_HOSPITAL_GDD.md`，素材出處見 `CREDITS.md`。
