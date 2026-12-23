#!/bin/bash
# 第四批 Poly Haven CC0 模型：金悅大飯店改用中式家具
cd "$(dirname "$0")/.."
F=scripts/polyhaven_fetch.py
for m in chinese_armchair chinese_sofa chinese_commode chinese_cabinet chinese_console_table chinese_tea_table chinese_stool chinese_screen_panels chinese_chandelier antique_ceramic_vase_01 hanging_picture_frame_03 CashRegister_01 exterior_aircon_unit vintage_day_bed; do
  [ -d assets_src/models/$m ] || python3 -I $F get $m --res 1k --out assets_src/models &
  while [ $(jobs -r | wc -l) -ge 8 ]; do sleep 0.3; done
done
wait
echo DONE
