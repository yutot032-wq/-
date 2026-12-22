#!/bin/sh
# 立体の街の確認用の画像: 朝・昼・夕・夜 × 4方向と低い目線 を、PC（1280×720）とスマホ横持ち（844×390）で screenshots/3d に保存する。
# 先に python3 -m http.server 8000 を動かしておくこと。使い方: tools/shots3d.sh
cd "$(dirname "$0")/.."
export CHROME_GL="--use-angle=metal"
for t in "asa:7" "hiru:12" "yu:17" "yoru:22"; do
  name=${t%%:*}; h=${t#*:}
  for v in "mae:0:47:25" "migi:90:47:25" "ushiro:180:47:25" "hidari:270:47:25" "hikui:35:14:12"; do
    vn=${v%%:*}; r=${v#*:}; yaw=${r%%:*}; r=${r#*:}; pitch=${r%%:*}; dist=${r#*:}
    tools/shot.sh screenshots/3d/pc town3d.js view "&quiet=1&h=$h&yaw=$yaw&pitch=$pitch&dist=$dist" 1280,720 "${name}_${vn}"
    tools/shot.sh screenshots/3d/phone town3d.js view "&quiet=1&h=$h&yaw=$yaw&pitch=$pitch&dist=$dist" 844,390 "${name}_${vn}"
  done
done
ls screenshots/3d/pc | wc -l; ls screenshots/3d/phone | wc -l
