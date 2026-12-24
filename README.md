# 幽影迴廊：廢棄聖瑪麗醫院（Echoes of St. Mary）

第一人稱 Body-Cam 視角的廢墟探險心理恐怖網頁遊戲。手機、桌機瀏覽器直接開啟即可遊玩。

**線上遊玩：** https://austine-ho.github.io/echoes-of-st-mary/

## 景點

標題畫面可以選景點，選擇會記在瀏覽器裡；也可以直接用網址 `?site=hospital` 或 `?site=hotel`。

| 景點 | 年份 | 故事 | 程式 |
|---|---|---|---|
| 聖瑪麗綜合醫院 | 1987 | 護理部、林雅婷 | `HospitalBuilder.js`、`Story.js` |
| 金悅大飯店 | 1992 | 平安夜婚宴、六樓大火、新娘沈婉清；口字形建築＋中庭泳池、北面鐵捲門、外掛逃生梯 | `GrandHotel.js`、`HotelExterior.js`、`GrandTasks.js`、`HotelStory.js` |

兩個景點共用同一套核心（移動、手電筒、鬼追逐、任務系統、靈異事件、串流載入），每個景點只有自己的建築、故事和樓層任務。景點設定在 `src/sites.js`。飯店的設計見 `docs/HOTEL_GDD.md`。

## 操作
- 桌機：WASD 移動、滑鼠環顧、Shift 快走、F 手電筒（長按聚焦）、E 萬用互動、Esc 暫停
- 手機（橫向）：左半螢幕拖曳移動（推到底快走）、右半螢幕滑動環顧、E／燈 按鈕

## 技術
- three.js + postprocessing（SSAO、Bloom、ACES Filmic、色差、暗角、底片顆粒）
- Poly Haven CC0：HDRI、4 通道 PBR 材質（Albedo / Normal / AO-Roughness-Metal）、3D 掃描模型（meshopt 壓縮＋減面）
- 手電筒：SpotLight + 程序生成 IES 光斑 Cookie + GLSL 體積光錐 + 光束內灰塵粒子
- 鬼影（`src/horror/Sightings.js`）：只在 11 公尺外、站得住又看得到的地方閃一下；靠近或看約一秒就消失，不飄不滑
- 音效：Web Audio 即時合成（HRTF 空間定位、程序生成殘響）
- 畫質分級：極致寫實 / 高畫質 / 流暢（手機）

## 開發
```bash
npm install
npm run dev
```
原始素材下載與壓縮：`scripts/fetch_all.sh`、`node scripts/process_assets.mjs`。設計文件見 `ABANDONED_HOSPITAL_GDD.md`，素材出處見 `CREDITS.md`。

## 烘焙光照流程（樣品走廊：2F）
1. `npm run dev` 後開 `http://localhost:5179/?nobake`，在 console 執行 `await __exportFloor(1)` 取得樓層網格與材質清單（`scripts` 內的 Playwright 腳本會存成 `assets_src/bake/f2_in.glb`、`f2_mats.json`）。
2. 烘焙：`Blender -b --factory-startup --python scripts/bake_floor.py -- assets_src/bake/f2_in.glb assets_src/bake/f2_mats.json public assets_src/bake/full 2048 256`（燈位寫在腳本內，需與 `HospitalBuilder.floor2` 的燈具一致）。
3. 安裝：`./scripts/bake_install.sh assets_src/bake/full f2` → `public/baked/f2.*`。
4. 程序貼圖：`python3 scripts/gen_textures.py`（棋盤格地磚、天花板、墨綠牆裙、黴斑灰泥）；手持手電筒：`scripts/build_hand.py`。

## 載入順序

開始鍵可以按之前只載必要的檔案：貼圖的小尺寸版（`textures/*/lo_*`）、路燈和門窗、天空與環境光、醫院的烘焙光照。按開始之後依序補上：附近的模型 → 目前樓層 → 遠處與靈異圖 → 其他樓層 → 原本畫質的貼圖（`src/main.js` 的 `streamRest`）。手機的模型先用小貼圖版（`props_lo/`），最後才換成 `props_m/` 的畫質。

新增或更換貼圖、模型後要重跑：

```bash
node scripts/make_lo_textures.mjs
```

```bash
node scripts/make_lo_models.mjs
```

`?nostream` 可以改回全部先下載（比對畫質用）。
