#!/bin/bash
# 第二批 Poly Haven CC0 模型（B1 停車場／垃圾場、員工休息室、各科室佈景）
cd "$(dirname "$0")/.."
F=scripts/polyhaven_fetch.py
for m in covered_car trashbag old_tyre Barrel_01 Barrel_02 concrete_road_barrier hand_truck plastic_crate_01 industrial_pastic_container power_box_01 utility_box_01 Sofa_01 ArmChair_01 CoffeeTable_01 WoodenChair_01 WoodenTable_01 painted_wooden_cabinet painted_wooden_nightstand vintage_microwave electric_stove wall_clock fire_alarm steel_frame_shelves_02 metal_tool_chest tool_cart plastic_broom bleach_bottle street_rat desk_lamp_arm_01 hanging_industrial_lamp portable_generator vintage_suitcase television_02 standing_chalkboard_01 ClassicNightstand_01 metal_stool_02 wooden_ladder propane_tank modular_industrial_pipes_01 cement_bag korean_public_payphone_01 plastic_jerrycan vintage_wooden_drawer_01 painted_wooden_shelves dining_chair_02 security_light industrial_wall_lamp multi_cleaner_5_litre vintage_radio_transceiver side_table_01 SchoolDesk_01 Shelf_01 wooden_stool_01 metal_jerrycan; do
  [ -d assets_src/models/$m ] || python3 -I $F get $m --res 1k --out assets_src/models &
  while [ $(jobs -r | wc -l) -ge 8 ]; do sleep 0.3; done
done
wait
echo DONE
