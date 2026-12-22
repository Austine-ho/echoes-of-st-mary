# Echoes of the Grand Golden Hotel — hotel haunts: image brief (for Gemini, one batch)

Generate **all 17 images** below in this one task and package them into **one ZIP named `esm-hotel-haunts.zip` (under 28 MB)**, keeping the folders `glow/`, `cut/`, `tex/` inside the ZIP. Do not ask questions first, just make them all.
These are sprites and textures for a photorealistic first-person horror browser game set in an abandoned 1990s luxury hotel in Taiwan, filmed like a body-cam at night. A fire broke out on Christmas Eve 1992 during a wedding banquet; the bride vanished.

## Output rules (very important)
1. File names exactly as listed, inside the folders `glow/`, `cut/`, `tex/`.
2. `glow/*.png`: pure solid black background (#000000) everywhere outside the subject, no floor, no scenery. PNG ≤ 1.5 MB each.
3. `cut/*.png`: pure flat chroma-key green background (#00FF00) everywhere outside the subject, perfectly even, no shadow on the background, no floor; nothing green on the subject. PNG ≤ 2 MB each.
4. `tex/*.jpg`: full bleed, JPEG ~85, ≤ 700 KB each. Rows marked seamless must tile seamlessly.
5. No text, letters, numbers, Chinese characters, logos, watermarks anywhere.
6. Same style across all images: photorealistic, like a frame from a found-footage horror film, cold low light, film grain.
7. Scary but no gore, no blood, no wounds, no real people. Never skip a file silently: list failures at the end.

## Shared prompt parts (expand these tokens in every prompt)
- [BRIDE] = The same ghost in every image: a thin young Asian bride, long straight wet black hair hanging over most of her face, very pale grey-white skin, wearing a long fitted 1990s red silk qipao wedding dress with faded gold phoenix embroidery, the dress scorched and stained with black soot, burnt ragged hem, a torn sheer red veil on her head, barefoot.
- [GLOW] = Photorealistic but ethereal and semi-transparent, softly glowing deep red and pale grey, edges dissolving into dark mist, centered, full subject inside the frame with margin, pure solid black background (#000000), nothing else in the image.
- [CUT] = Photorealistic, the whole subject inside the frame with margin on all sides, lit by a cold dim light from the front like a flashlight, film grain, pure flat chroma-key green background (#00FF00), no shadow on the background, no floor.
- [TEX] = Photorealistic texture photo, flat straight-on view, even soft lighting, no objects on it.

## Image list (17)

### glow/ (4)
| # | File | Size | Prompt |
|---|---|---|---|
| 1 | glow/bride_figure_stand.png | 512×1024 | Full body of the ghost standing still facing the viewer, arms hanging straight, head lowered, feet fading into mist above the ground. [BRIDE] [GLOW] |
| 2 | glow/bride_figure_walk.png | 512×1024 | Full body of the ghost seen from the side (profile, facing right) moving fast in a long stride, hair, veil and dress streaming behind her, slight horizontal motion blur. [BRIDE] [GLOW] |
| 3 | glow/bride_figure_blur.png | 512×1024 | The ghost standing facing the viewer but extremely blurred as if seen through frosted glass: only a soft dark-red human shape with a dark head of hair, no details. [BRIDE] [GLOW] |
| 4 | glow/red_veil.png | 512×512 | A torn sheer red bridal veil floating alone in the air, rippling as if underwater, faintly glowing, no person. [GLOW] |

### cut/ (10)
| # | File | Size | Prompt |
|---|---|---|---|
| 5 | cut/bride_a.png | 768×1536 | Full body. The ghost floating toward the viewer, facing the camera, upright, arms limp, toes pointing down not touching anything, one dark hollow eye visible through a gap in the hair, mouth slightly open and dark. Solid, clearly visible, not transparent. [BRIDE] [CUT] |
| 6 | cut/bride_b.png | 768×1536 | Full body. Same ghost facing the camera, head tilted unnaturally to one side, one arm raised and reaching forward with long thin grey fingers, hair covering almost the whole face. Solid, clearly visible. [BRIDE] [CUT] |
| 7 | cut/bride_crawler.png | 1024×1024 | View from directly below looking up: the ghost clinging to the ceiling on all fours like a spider, limbs bent at wrong angles, long black hair and the red veil hanging straight down toward the viewer, face hidden by hair, the red dress hanging down. [BRIDE] [CUT] |
| 8 | cut/bride_hanging.png | 768×1536 | Full body. The ghost suspended high in the air, completely limp, seen from the front-side, head bowed forward with hair hanging over the face, arms dangling, bare feet dangling with toes pointing down, a long red silk wedding sash rising from behind her neck straight up out of the top edge of the frame. [BRIDE] [CUT] |
| 9 | cut/bride_bed_a.png | 1536×768 | Seen from directly above: the ghost lying still on her back, horizontal across the image with her head on the left, eyes closed, arms straight at her sides, long black hair spread out around her head, the soot-stained red dress smoothed down to her bare feet on the right. Nothing under her (no bed). [BRIDE] [CUT] |
| 10 | cut/bride_bed_b.png | 1536×768 | Exactly the same as cut/bride_bed_a.png, same pose and position, but her head is turned toward the camera and her eyes are wide open, staring straight at the viewer, pale grey irises. [BRIDE] [CUT] |
| 11 | cut/bride_mirror.png | 768×768 | Head and shoulders of the ghost standing very still and close, face tilted down, torn red veil over her head, hair covering most of her face, one pale eye visible through the hair looking at the viewer. [BRIDE] [CUT] |
| 12 | cut/burnt_guest.png | 768×1536 | Full body of a ghostly hotel guest standing still and facing the viewer, entirely covered in black soot and grey ash from head to toe so no face or features can be seen, wearing the burnt remains of a white hotel bathrobe, thin wisps of grey smoke rising from the shoulders. Not gory. [CUT] |
| 13 | cut/handprints.png | 1024×1024 | Five or six black soot handprints of adult hands, smeared and dragged downward as if someone slid down a wall, some overlapping, flat straight-on view, only the soot marks, nothing else. [CUT] |
| 14 | cut/red_shoes.png | 768×512 | A pair of small red satin embroidered Chinese wedding shoes standing side by side, toes toward the viewer, slightly scorched, seen from a low three-quarter angle. [CUT] |

### tex/ (3)
| # | File | Size | Prompt |
|---|---|---|---|
| 15 | tex/fabric_red.jpg | 1024×1024 seamless | Old red silk brocade fabric with faded gold phoenix and cloud embroidery, discoloured, black soot smudges and scorch marks spread evenly. Seamless tileable. [TEX] |
| 16 | tex/tub_hair.jpg | 1024×512 | Seen from directly above: the surface of still, dark, murky brown-black water filling the whole image, long strands of wet black human hair floating and spreading across the water, a few drifting flakes of ash. [TEX] |
| 17 | tex/wedding_photo.jpg | 512×640 | An old faded early-1990s color wedding portrait photograph in a gilded frame: a fictional young Asian couple, the bride in a red qipao with a red veil and the groom in a dark suit, standing side by side; the photo is scorched and blistered by fire so the bride's face is burnt away into a dark hole, edges curled and blackened. Fill the whole image with the framed photo. |

> 交件紀錄（2026-12-22）：17/17 張一次到齊，約 6 分鐘。另外在同一個對話重做 2 張：bride_bed_b 的眼睛要明顯睜開，bride_hanging 要看得到紅綢。原始 zip 在 `~/Downloads/esm-hotel-haunts.zip`、`esm-hotel-haunts-fix.zip`。處理指令：`python3 tools/haunt_art.py <解壓資料夾> public/haunts`。
