#!/bin/bash
# 第三批 Poly Haven CC0 模型：醫院外場（枯樹、灌木、雜草、鐵絲網圍籬、鐵門、路燈、落水管、人孔蓋、水泥護欄）
cd "$(dirname "$0")/.."
F=scripts/polyhaven_fetch.py
for m in dead_tree_trunk_02 dead_tree_trunk shrub_03 shrub_04 weed_plant_02 nettle_plant dry_branches_medium_01 modular_chainlink_fence large_iron_gate street_lamp_01 modular_metal_gutter water_manhole_cover concrete_road_barrier_02 tree_stump_01; do
  [ -d assets_src/models/$m ] || python3 -I $F get $m --res 1k --out assets_src/models &
  while [ $(jobs -r | wc -l) -ge 6 ]; do sleep 0.3; done
done
wait
echo DONE
