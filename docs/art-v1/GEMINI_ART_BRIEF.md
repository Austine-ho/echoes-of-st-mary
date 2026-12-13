# Echoes of St. Mary — art v1: image brief (for Gemini, one batch)

> 中文說明：檔名固定（程式已照這些檔名寫），交件後由 Claude 縮圖放進 public/（title-bg.jpg、icons/、og-image.jpg）。

Please read this whole file and generate **all 4 images** listed below in this one task, then package them into **one ZIP file named `esm-art-v1.zip` (under 28 MB total)** for download.
The 2 attached reference images are in-game screenshots of this browser game (a photorealistic first-person horror game set in an abandoned 1980s hospital, filmed like a body-cam). Match their mood: dark, cold, desaturated, a single flashlight beam, grime and decay:
`ref-1-b_corridor1f.jpg` (flooded ground-floor corridor), `ref-2-c_2f.jpg` (second-floor ward corridor).

## Output rules (very important)

1. **File names must be exactly as listed** (column "File"), including the folder `icons/`.
2. Sizes and formats:
   - `title-bg.jpg` — landscape 16:9, **1920×1080**, JPEG quality ~85, ≤ 900 KB.
   - `og-image.jpg` — landscape **1200×630**, JPEG quality ~85, ≤ 400 KB.
   - `icons/icon-512.png` and `icons/icon-maskable-512.png` — square **512×512** PNG, full bleed (dark background fills the whole square, no transparency, no white margin), ≤ 500 KB each.
3. Total ZIP ≤ 28 MB. **Never skip a file silently** — if one fails, list it at the end of your answer.
4. **No text, letters, numbers, Chinese characters, signs with readable writing, logos, watermarks or signatures anywhere in any image.** (The game title is added by the app.)
5. Keep the same style across all images: photorealistic, cinematic, like a still from a found-footage horror film.
6. Horror atmosphere is fine, but **no gore, no blood pools, no faces shown clearly, no real people**.

## Shared prompt parts (expand these tokens in every prompt)

- **[STYLE]** = `Photorealistic, cinematic, found-footage body-cam look, very dark low-key lighting, cold blue-green moonlight plus one warm white flashlight beam with visible dust in the air, peeling paint, water stains, mold, grime, 1980s abandoned hospital, subtle film grain, desaturated colors. No text, no letters, no numbers, no signage writing, no watermark.`
- **[ICON]** = `Square app icon, full bleed dark background, one bold simple silhouette readable at small sizes, strong contrast, centered composition, no border, no text.` + [STYLE]

## Image list (4)

| # | File | Used for | Prompt |
|---|---|---|---|
| 1 | `title-bg.jpg` | 標題畫面背景（中間會疊遊戲標題與按鈕） | Long dark abandoned hospital corridor seen from eye level, one-point perspective, a flashlight beam pointing down the hall, an old wheelchair and a tipped-over IV stand, rows of half-open ward doors, shallow water on the floor reflecting the light, far at the end of the corridor a very faint blurred pale figure in a white gown standing in darkness (barely visible, ambiguous). Keep the center and left-center area dark and calm for the game title overlay. [STYLE] |
| 2 | `og-image.jpg` | 分享連結預覽圖 | Same scene and mood as title-bg.jpg but cropped wider for a 1200×630 link preview: the corridor, the flashlight beam, the faint pale figure at the far end. [STYLE] |
| 3 | `icons/icon-512.png` | App 圖示（手機桌面） | A single rusted old hospital ward door slightly ajar, cold pale light leaking from the gap, the faint silhouette of a white gown figure behind frosted glass in the door window, dark green-black background. [ICON] |
| 4 | `icons/icon-maskable-512.png` | Android 可裁切圖示 | Same design as icons/icon-512.png but the door and figure are smaller, fully inside the central 60% circle (safe zone), background extends to all edges. [ICON] |

> 交件紀錄（2026-12-14）：4／4 張一次到齊，無重做；Gemini 任務模式約 3 分鐘。原始 zip 存於 `~/Desktop/huge storage/app-factory/echoes-of-st-mary/raw/esm-art-v1.zip`。圖示改名為 `public/icons/app-*.png`（不覆蓋原本的暫用圖示）。
