#!/bin/bash
# 第三批 Poly Haven CC0 素材：廢棄飯店（金悅大飯店）用的家具、燈具、擺設與材質
cd "$(dirname "$0")/.."
F=scripts/polyhaven_fetch.py
for m in GothicBed_01 GothicCabinet_01 GothicCommode_01 ClassicConsole_01 Chandelier_01 Chandelier_02 Chandelier_03 ornate_mirror_01 fancy_picture_frame_01 fancy_picture_frame_02 hanging_picture_frame_02 GreenChair_01 Ottoman_01 Rockingchair_01 bar_chair_round_01 coffee_table_round_01 round_wooden_table_01 dining_table gothic_coffee_table sofa_02 sofa_03 vintage_grandfather_clock_01 brass_candleholders wine_bottles_01 tea_set_01 ceramic_vase_02 standing_picture_frame_01 CoffeeCart_01 industrial_wall_sconce vintage_oil_lamp side_table_tall_01 wine_barrel_01 painted_wooden_chair_01 decorative_book_set_01 chess_set mantel_clock_01 wicker_basket_01 brass_goblets; do
  [ -d assets_src/models/$m ] || python3 -I $F get $m --res 1k --out assets_src/models &
  while [ $(jobs -r | wc -l) -ge 8 ]; do sleep 0.3; done
done
for t in herringbone_parquet marble_01 wood_floor_worn floral_jacquard marble_mosaic_tiles velour_velvet worn_tile_floor; do
  [ -d assets_src/textures/$t ] || python3 -I $F get $t --res 2k --out assets_src/textures &
  while [ $(jobs -r | wc -l) -ge 8 ]; do sleep 0.3; done
done
wait
echo DONE
