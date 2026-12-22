#!/bin/sh
# 立体の街の速さの計測（実時間）。先に python3 -m http.server 8000 を動かしておくこと。
# 使い方: tools/perf3d.sh          … PCのGPUで測る
#         tools/perf3d.sh soft     … GPUを使わない描画（ソフトウェア）で測る
cd "$(dirname "$0")/.."
if [ "$1" = "soft" ]; then node tools/realtime.mjs "http://localhost:8000/tools/check/index.html?script=perf3d.js" --use-angle=swiftshader --enable-unsafe-swiftshader
else node tools/realtime.mjs "http://localhost:8000/tools/check/index.html?script=perf3d.js" --use-angle=metal; fi
