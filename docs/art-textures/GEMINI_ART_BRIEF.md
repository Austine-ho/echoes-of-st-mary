# Texture batch: "St. Mary's Hospital" — abandoned 1960s hospital (horror game, photoreal)

You are making **seamless, tileable, photoreal surface textures** for a real-time 3D horror game set in an abandoned 1960s-80s hospital, decayed for ~35 years: peeling paint, water damage, rust, mold, grime, broken tiles. Think documentary photography of real urban-exploration (urbex) abandoned hospitals in Europe/Asia.

## Output rules (apply to every image)
- 16 images, each **1024 × 1024 px, JPG**, file names exactly as in the table, all in a folder `textures/`.
- **Seamless tileable** in both directions: left edge must continue into right edge, top into bottom. No visible seams, no vignette, no frame.
- **Orthographic, straight-on, flat view** of the surface (camera perpendicular to the surface). No perspective, no horizon, no objects in front, no people.
- **Flat, even, neutral lighting** (overcast/diffuse). No strong shadows, no highlights, no light gradient across the image — this is an albedo/base-color map, lighting is added by the game engine.
- Real-world scale stated in each prompt: respect it (tile sizes etc.).
- **No text, letters, numbers, signs, logos or watermarks** anywhere.
- Photoreal, high detail, natural material variation; decay should be uneven (some areas cleaner, some heavily damaged), never a uniform repeating pattern.
- Pack everything into one ZIP named `stmary-textures.zip` (≤ 28 MB; split into `-part1`, `-part2` if larger).

## Shared style tokens
`photoreal urbex photograph texture, abandoned hospital, decades of decay, flat diffuse lighting, orthographic top-down/straight-on, seamless tileable, albedo map, no shadows, no text`

## Images

| File | Used for | Prompt |
|---|---|---|
| textures/wall_tile_teal.jpg | lower walls of wards / bathrooms (wainscot) | Wall of small square ceramic tiles 10 cm, pale blue-teal glazed, dirty grey grout; several tiles cracked or missing exposing grey cement; rusty-brown water stains running down; grime and mold in grout. Covers 1.2 m × 1.2 m. |
| textures/wall_tile_white.jpg | operating rooms, bathrooms | Wall of 15 cm square white glazed ceramic tiles, yellowed and stained, dark grout, hairline cracks, a few chipped corners, brown drip stains. Covers 1.5 m × 1.5 m. |
| textures/wall_paint_green.jpg | ward / corridor upper walls | Institutional pale mint-green painted plaster wall, large areas of paint peeling and curling off in flakes revealing white and grey plaster underneath, black mold spots, brown water tide marks. Covers 2 m × 2 m. |
| textures/wall_paint_cream.jpg | offices, staff areas | Cream / off-white painted plaster wall, heavily water-stained with vertical brown drips from the top, blistered paint, cracks, dirty hand smudges. Covers 2 m × 2 m. |
| textures/wall_paint_blue.jpg | psychiatric wing | Faded pale blue painted concrete wall, paint peeling in big patches revealing older yellow paint layer and grey concrete, scratches, mold. Covers 2 m × 2 m. |
| textures/wall_concrete_raw.jpg | stairwells, basement | Raw grey poured concrete wall with formwork lines, efflorescence white salt stains, dark damp patches, rust streaks from rebar, chipped areas. Covers 2 m × 2 m. |
| textures/floor_tile_ward.jpg | ward / corridor floor | Floor of 30 cm square grey-beige vinyl/terrazzo tiles, very dirty, scuff marks, dust, dried puddle stains, some tiles cracked and lifted, debris dust in seams. Covers 2 m × 2 m. |
| textures/floor_checker.jpg | corridors | Black and white checkerboard vinyl floor tiles 30 cm, worn and dirty, white tiles yellowed grey, black tiles faded, several tiles missing showing black adhesive and concrete, dust and grime. Covers 2.4 m × 2.4 m. |
| textures/floor_hex_bath.jpg | bathroom / morgue floor | Small white hexagonal mosaic floor tiles 3 cm, filthy grey grout, brown stains, a few missing tiles, grime. Covers 1 m × 1 m. |
| textures/floor_terrazzo.jpg | lobby floor | Old terrazzo floor, grey with white and dark chips, polished but very dirty, dust, scattered dried mud stains, cracks. Covers 2 m × 2 m. |
| textures/floor_concrete_garage.jpg | basement parking | Underground parking concrete floor, dark grey, oil stains, tire marks, damp patches, cracks, dust. Covers 3 m × 3 m. |
| textures/ceiling_tile.jpg | suspended ceiling | Suspended ceiling, 60 cm mineral-fiber acoustic tiles with fissured texture in a thin off-white metal grid (2 × 2 tiles visible), yellow-brown water stain rings, sagging, dirt. Covers 1.2 m × 1.2 m. |
| textures/metal_white_rust.jpg | bed frames, cabinets, carts | White enamel painted metal heavily chipped, orange-brown rust blooming through, rust streaks, dirt. Covers 0.5 m × 0.5 m. |
| textures/metal_rust.jpg | pipes, shutters, railings | Heavily corroded steel, deep orange and dark brown rust, flaking layers, remnants of grey paint. Covers 0.5 m × 0.5 m. |
| textures/wood_door_paint.jpg | doors, wooden furniture | Painted wooden door surface, old pale grey-green paint cracked and peeling exposing weathered grey wood grain, dirt, scratches. Covers 1 m × 1 m. |
| textures/fabric_stained.jpg | mattresses, curtains | Old striped hospital mattress ticking fabric (faded blue-grey stripes on off-white), yellow-brown stains, dust, small tears. Covers 1 m × 1 m. |
