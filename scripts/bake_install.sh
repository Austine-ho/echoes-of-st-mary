#!/bin/sh
# 把烘焙結果放進 public/baked/<name>：GLB 以 meshopt 壓縮、光照貼圖轉 JPG（桌機原尺寸、手機 1/2）
set -e
SRC=$1; NAME=$2; DST=public/baked; mkdir -p $DST
npx gltf-transform meshopt "$SRC/${NAME}_baked.glb" "$DST/$NAME.glb" >/dev/null
RES=$(python3 -c "import json;print(json.load(open('$SRC/lightmap.json'))['res'])")
sips -s format jpeg -s formatOptions 90 "$SRC/lightmap.png" --out "$DST/${NAME}_lm.jpg" >/dev/null
sips -s format jpeg -s formatOptions 88 -Z $((RES / 2)) "$SRC/lightmap.png" --out "$DST/${NAME}_lm_1k.jpg" >/dev/null
cp "$SRC/lightmap.json" "$DST/$NAME.json"
ls -l $DST
