#!/bin/sh
# 依序烘焙每一層：../qa/bake/L<f>/{in.glb,mats.json,lights.json} → Blender Cycles → public/baked/L<f>.*
BL=/Applications/Blender.app/Contents/MacOS/Blender
for f in ${FLOORS:-0 1 2 3 4 5 6}; do
  D=../qa/bake/L$f
  echo "=== L$f $(date +%T)"
  $BL -b --factory-startup --python scripts/bake_floor.py -- $D/in.glb $D/mats.json public $D ${RES:-2048} ${SPP:-256} $D/lights.json L$f${SUF} > $D/blender.log 2>&1 || { echo "L$f FAILED"; tail -20 $D/blender.log; continue; }
  grep -E "bake seconds|lights|scale k|denoise" $D/blender.log
  sh scripts/bake_install.sh $D L$f${SUF} > /dev/null && echo "installed L$f${SUF}"
done
echo ALLDONE
