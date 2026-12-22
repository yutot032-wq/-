#!/bin/sh
# 動作確認用: ヘッドレスのブラウザで tools/check/index.html を動かし、画面を画像にする。
# 先に、ゲームのフォルダで python3 -m http.server 8000 を動かしておくこと。
# 使い方: tools/shot.sh <出力先フォルダ> <スクリプト（town.js など）> <止める場所> [追加の指定] [画面の大きさ] [保存する名前]
#   追加の指定: "&quiet=1" で記録の文字を重ねない。画面の大きさ: 既定は 1280,720（スマホ横持ちは 844,390）
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
OUT="$1"; SCRIPT="$2"; STOP="$3"; EXTRA="$4"; SIZE="${5:-1280,720}"; NAME="${6:-$STOP}"
URL="http://localhost:8000/tools/check/index.html?script=$SCRIPT&stop=$STOP$EXTRA"
mkdir -p "$OUT"
"$C" --headless=new ${CHROME_GL:---disable-gpu} --hide-scrollbars --window-size=$SIZE --virtual-time-budget=30000 --screenshot="$OUT/$NAME.png" "$URL" >/dev/null 2>&1
