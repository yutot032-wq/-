#!/bin/sh
# 立体の街の速さの計測（実時間。IDK100体・建物200個）。先に python3 -m http.server 8000 を動かしておくこと。
# 使い方: tools/perf3d.sh          … PCのGPUで、PC（1280×720）とスマホ横持ち（844×390）の大きさで測る
#         tools/perf3d.sh soft     … GPUを使わない描画（ソフトウェア）で測る
cd "$(dirname "$0")/.."
GL="--use-angle=metal"; [ "$1" = "soft" ] && GL="--use-angle=swiftshader --enable-unsafe-swiftshader"
for size in 1280,807 844,477; do
  echo "== 画面 $size"
  node tools/realtime.mjs "http://localhost:8000/tools/check/index.html?script=perf3d.js" $GL --window-size=$size
done
