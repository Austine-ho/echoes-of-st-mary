#!/bin/bash
# 下載全部 Poly Haven CC0 素材到 assets_src/（原始檔，未壓縮）
cd "$(dirname "$0")/.."
F=scripts/polyhaven_fetch.py
mkdir -p assets_src/{textures,models,hdri}
for t in peeling_painted_wall worn_plaster_wall worn_cracked_plaster decrepit_wallpaper rounded_square_tiled_wall worn_tile_floor old_linoleum_flooring_01 dirty_tiles concrete_floor_worn_001 white_plaster_rough_01 rough_plaster_broken rusty_metal_02 painted_metal_shutter wood_peeling_paint_weathered concrete_debris dirty_carpet marble_tiles; do
  python3 -I $F get $t --res 2k --out assets_src/textures &
done
wait
for m in wheelchair_01 old_bed_frame Television_01 mounted_fluorescent_lights metal_office_desk medical_box WetFloorSign_01 drawer_cabinet steel_frame_shelves_01 industrial_storage_cart vintage_crutches_01 vintage_cabinet_01 metal_trash_can cardboard_box_01 old_gas_mask clipboard chemistry_set vintage_microscope SchoolChair_01 plastic_monobloc_chair_01 ceiling_fan caged_hanging_light security_camera_01 korean_fire_extinguisher_01 binder_notebook wooden_crate_01 metal_stool_01 modular_airduct_rectangular_01 vintage_telephone_wall_clock office_notepads worn_metal_rack wooden_bookshelf_worn rollershutter_door; do
  python3 -I $F get $m --res 1k --out assets_src/models &
done
wait
for h in debris_basement_corridor abandoned_tiled_room rogland_moonlit_night; do
  python3 -I $F get $h --res 1k --out assets_src/hdri &
done
wait
echo DONE
