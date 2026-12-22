#!/bin/sh
# 画面の形ごとの確認用の画像: 全部の画面を、いろいろな大きさで screenshots/fit/{大きさ}/ に保存する。
# 先に python3 -m http.server 8000 を動かしておくこと。
# 使い方: tools/shots_fit.sh [大きさ...]（省略すると 844,390 932,430 800,360 1280,720 1024,768）
#         tools/shots_fit.sh 932,430 -- home battle … 画面をしぼる
cd "$(dirname "$0")/.."
export CHROME_GL="--use-angle=metal"
SIZES=""; STOPS=""
for a in "$@"; do if [ "$a" = "--" ]; then SIZES="$SIZES "; STOPS=" "; elif [ -n "$STOPS" ]; then STOPS="$STOPS $a"; else SIZES="$SIZES $a"; fi; done
[ -z "$(echo $SIZES)" ] && SIZES="844,390 932,430 800,360 1280,720 1024,768"
[ -z "$(echo $STOPS)" ] && STOPS="title opening tutorial home map stageDetail battleTip battle result rumor rumorDetail investigate encounter trialResult town houseChooser workerChooser townStock shop house houseDetail build training form2 formation zukan settings"
for size in $SIZES; do
  out="screenshots/fit/$(echo $size | tr ',' 'x')"
  for s in $STOPS; do
    for try in 1 2 3; do
      tools/shot.sh "$out" full.js $s "&quiet=1&safe=${SAFE:-0}" $size $s
      [ "$(wc -c < "$out/$s.png")" -gt 12000 ] && break
    done
  done
  ls "$out" | wc -l
done
