#!/bin/sh
# 立体の街の確認用の画像: 建物が全部入った街を、朝・昼・夕・夜 × 4方向と低い目線 で、
# PC（1280×720）とスマホ横持ち（844×390）の大きさで screenshots/3d に保存する。
# 先に python3 -m http.server 8000 を動かしておくこと。使い方: tools/shots3d.sh
cd "$(dirname "$0")/.."
export CHROME_GL="--use-angle=metal"
shot() { # 撮り損ね（ほぼ真っ黒の小さい画像）は撮り直す
  for try in 1 2 3; do
    tools/shot.sh "$1" town3d.js view "$2" "$3" "$4"
    [ "$(wc -c < "$1/$4.png")" -gt 30000 ] && return
  done
}
for t in "asa:7" "hiru:12" "yu:17" "yoru:22"; do
  name=${t%%:*}; h=${t#*:}
  for v in "mae:0:42:46:0:0" "migi:90:42:46:0:0" "ushiro:180:42:46:0:0" "hidari:270:42:46:0:0" "hikui:25:15:14:-5:-3"; do
    IFS=: read vn yaw pitch dist x z <<X
$v
X
    q="&quiet=1&h=$h&yaw=$yaw&pitch=$pitch&dist=$dist&x=$x&z=$z"
    shot screenshots/3d/pc "$q" 1280,720 "${name}_${vn}"
    shot screenshots/3d/phone "$q" 844,390 "${name}_${vn}"
  done
done
ls screenshots/3d/pc | wc -l; ls screenshots/3d/phone | wc -l
