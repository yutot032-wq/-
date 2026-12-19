#!/bin/sh
# 主な画面の画像を、PC（1280×720）とスマホ横持ち（844×390）の大きさで screenshots フォルダに保存する。
# 先に、ゲームのフォルダで python3 -m http.server 8000 を動かしておくこと。使い方: tools/shots.sh
cd "$(dirname "$0")/.."
i=0
for s in title opening tutorial home map stageDetail battleTip battle result rumor rumorDetail investigate encounter trialResult town houseChooser workerChooser townStock shop house houseDetail build training form2 formation zukan settings; do
  i=$((i+1)); n=$(printf "%02d_%s" $i $s)
  tools/shot.sh screenshots/pc full.js $s "&quiet=1" 1280,720 $n
  tools/shot.sh screenshots/phone full.js $s "&quiet=1" 844,390 $n
done
# 時刻を変えた街とホーム（朝・昼・夕・夜・休日）
for t in "asa:15:7" "hiru:15:12" "yu:15:17" "yoru:15:22" "kyujitsu:20:12"; do
  name=${t%%:*}; rest=${t#*:}; d=${rest%%:*}; h=${rest#*:}
  tools/shot.sh screenshots/pc full.js townEnd "&quiet=1&d=$d&h=$h" 1280,720 "time_${name}_town"
  tools/shot.sh screenshots/pc full.js homeEnd "&quiet=1&d=$d&h=$h" 1280,720 "time_${name}_home"
  tools/shot.sh screenshots/phone full.js townEnd "&quiet=1&d=$d&h=$h" 844,390 "time_${name}_town"
done
ls screenshots/pc | wc -l; ls screenshots/phone | wc -l
