# Echoes of St. Mary — haunts: image brief (for Gemini, one batch)

> 中文說明：把遊戲裡用程式畫的靈體換成寫實圖。glow/ 是黑底發光圖（亮度轉透明），cut/ 是綠幕人物（去綠背），tex/ 是滿版布料與遺照。檔名固定，交件後由 Claude 處理放進 public/haunts/。

Please read this whole file and generate **all 15 images** listed below in this one task, then package them into **one ZIP file named `esm-haunts.zip` (under 28 MB total)** for download.
The 3 attached reference images are in-game screenshots of this browser game (a photorealistic first-person horror game in an abandoned 1980s hospital, filmed like a body-cam). The new images are sprites and textures that will be placed inside these scenes, so they must look photographic and match this dark, cold, desaturated mood:
`ref-1-p_ghost2.jpg` (2F ward corridor), `ref-2-p_candles.jpg` (a ring of lit candles on a dark floor), `ref-3-c_2f.jpg` (2F corridor).

## Output rules (very important)

1. **File names must be exactly as listed** (column "File"), including the folders `glow/`, `cut/`, `tex/` inside the ZIP.
2. Backgrounds and sizes:
   - every `glow/*.png` — **pure solid black background (#000000)** everywhere outside the subject, no vignette, no floor, no scenery. The subject itself is pale / glowing. Sizes as listed in each row. PNG, each ≤ 1.5 MB.
   - every `cut/*.png` — **pure flat chroma-key green background (#00FF00)** everywhere outside the subject, perfectly even, no shadow on the background, no floor, no scenery; nothing green on the subject itself. Sizes as listed. PNG, each ≤ 2 MB.
   - every `tex/*.jpg` — full bleed, sizes as listed, JPEG quality ~85, each ≤ 700 KB. Rows marked *seamless* must tile seamlessly in both directions (no visible seams, no vignette, even lighting, flat straight-on view).
3. Total ZIP ≤ 28 MB. **Never skip a file silently** — if one fails, list it at the end of your answer.
4. **No text, letters, numbers, Chinese characters, logos, watermarks or signatures anywhere in any image.**
5. Same style across all images: photorealistic, like a frame from a found-footage horror film, cold low light.
6. Scary is the goal, but **no gore, no blood pools, no wounds, no real people**. Faces of ghosts are pale and mostly hidden by long hair.

## Shared prompt parts (expand these tokens in every prompt)

- **[GHOST]** = `The same ghost in every image: a thin young woman, long straight wet black hair hanging over most of her face, very pale grey-white skin, a long loose off-white 1980s hospital gown that is dirty and torn at the hem, barefoot.`
- **[GLOW]** = `Photorealistic but ethereal and semi-transparent, softly glowing pale grey-white, edges dissolving into mist, centered, full subject inside the frame with margin, pure solid black background (#000000), nothing else in the image. No text, no watermark.`
- **[CUT]** = `Photorealistic, full body, centered, the whole figure inside the frame with margin on all sides, lit by a cold dim light from the front like a flashlight, film grain, pure flat chroma-key green background (#00FF00), no shadow on the background, no floor. No text, no watermark.`
- **[TEX]** = `Photorealistic texture photo, flat straight-on view, even soft lighting, no shadows from outside, no objects on it. No text, no watermark.`

## Image list (15)

### glow/ — 黑底發光圖（7）

| # | File | Used for | Prompt |
|---|---|---|---|
| 1 | `glow/figure_stand.png` | 窗內／門後站著的白衣人影 (512×1024) | Full body of the ghost standing still facing the viewer, arms hanging straight at her sides, head slightly lowered, feet fading into mist a little above the ground. [GHOST] [GLOW] |
| 2 | `glow/figure_walk.png` | 遠處跑過、窗外閃過的白影 (512×1024) | Full body of the ghost seen from the side (profile, facing right) moving fast in a long stride, hair and gown streaming behind her, slight horizontal motion blur. [GHOST] [GLOW] |
| 3 | `glow/figure_blur.png` | 毛玻璃後模糊的人影 (512×1024) | The ghost standing facing the viewer, but extremely blurred as if seen through frosted glass: only a soft pale human shape with a dark head of hair, no details. [GHOST] [GLOW] |
| 4 | `glow/wisp_a.png` | 鬼火 A (512×512) | A floating will-o'-the-wisp ghost fire: a ball of cold pale cyan-blue flame with a bright white core and thin flickering tongues of fire rising up, no candle, no source, floating in nothing. [GLOW] |
| 5 | `glow/wisp_b.png` | 鬼火 B (512×512) | Another will-o'-the-wisp: a teardrop-shaped ghost flame, blue-green outer flame, white-hot core, tail of the flame curling to one side, a few tiny sparks. [GLOW] |
| 6 | `glow/candle_flame.png` | 蠟燭火焰（貼在每支蠟燭上） (256×512) | Macro photo of one single real candle flame, warm yellow-orange with a faint blue base and a tiny dark wick at the bottom, nothing else visible (no wax, no candle body), perfectly upright, centered. Pure solid black background (#000000). No text, no watermark. |
| 7 | `glow/smoke.png` | 香的煙 (512×1024) | A thin ribbon of grey-white incense smoke rising from the bottom center of the image and curling softly upward, delicate wisps, photographed against pure solid black background (#000000), nothing else in the image. No text, no watermark. |

### cut/ — 綠幕人物（3）

| # | File | Used for | Prompt |
|---|---|---|---|
| 8 | `cut/apparition_a.png` | 具現化的鬼（正面，慢慢飄過來） (768×1536) | The ghost floating toward the viewer, facing the camera, body upright, arms hanging limp, toes pointing down and not touching anything, one dark hollow eye socket visible through a gap in the hair, mouth slightly open and dark, gown stained with grime. Solid, clearly visible (not transparent). [GHOST] [CUT] |
| 9 | `cut/apparition_b.png` | 具現化的鬼（變化版） (768×1536) | Same ghost as cut/apparition_a.png, facing the camera, head tilted unnaturally to one side, one arm slightly raised and reaching forward with long thin fingers, hair covering almost the whole face. Solid, clearly visible. [GHOST] [CUT] |
| 10 | `cut/crawler.png` | 天花板爬行人形（從下往上看） (1024×1024) | View from directly below looking up: an emaciated pale figure in a torn off-white hospital gown clinging to the ceiling on all fours like a spider, limbs bent at wrong angles, long black hair hanging straight down toward the viewer, face turned down toward the camera but hidden by hair, gown hanging down. [CUT] |

### tex/ — 布料與遺照（5）

| # | File | Used for | Prompt |
|---|---|---|---|
| 11 | `tex/fabric_quilt.jpg` | 鼓起的棉被布料 (1024×1024, seamless) | Old faded 1980s hospital quilt cover fabric: pale beige cotton with simple faded red and grey-blue stripes, yellowed stains, a few mildew spots, slightly wrinkled. Seamless tileable. [TEX] |
| 12 | `tex/fabric_gown.jpg` | 漂浮的病人服布料 (1024×1024, seamless) | Old hospital patient gown cotton fabric, pale blue-green with a small repeating dot print, faded, with brownish stains and grime. Seamless tileable. [TEX] |
| 13 | `tex/fabric_sheet.jpg` | 蓋屍體／飄浮白布 (1024×1024, seamless) | Dirty off-white linen bed sheet fabric, visible weave, yellow-brown water stains and grime, a few faint mildew spots. Seamless tileable. [TEX] |
| 14 | `tex/fabric_curtain.jpg` | 病房隔簾 (1024×1024, seamless) | Old hospital privacy curtain fabric, faded pale green polyester with vertical folds texture, dirty, mildew stains at the bottom edge area spread evenly. Seamless tileable. [TEX] |
| 15 | `tex/memorial_photo.jpg` | 香爐旁的遺照 (512×640) | An old faded black-and-white funeral portrait photograph in a simple dark wooden frame, a black cloth ribbon tied across the top corners of the frame, the portrait shows a fictional elderly woman in plain dark clothes, head and shoulders, soft focus, the photo is water-damaged and yellowed at the edges. Fill the whole image with the framed photo, straight-on. No text, no watermark. |

> 交件紀錄（2026-12-14）：15／15 張一次到齊，無重做；Gemini 任務模式約 6 分鐘。原始 zip 備份於 `~/Desktop/huge storage/app-factory/echoes-of-st-mary/raw/esm-haunts.zip`。處理：`python3 tools/haunt_art.py <解壓資料夾> public/haunts`（glow 亮度轉透明、cut 綠幕去背）。fabric_curtain 目前沒用到（隔簾已有材質）。網址加 `?procart` 可看回原本程式畫的版本。
