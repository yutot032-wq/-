#!/bin/sh
# 動作確認用: ヘッドレスのブラウザで tools/check/index.html を動かし、画面を画像にする。
# 先に、ゲームのフォルダで python3 -m http.server 8000 を動かしておくこと。
# 使い方: tools/shot.sh <出力先フォルダ> <スクリプト（b.js など）> <止める場所> [追加の指定]（"&quiet=1" で記録の文字を重ねない）
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
OUT="$1"; SCRIPT="$2"; STOP="$3"; EXTRA="$4"
URL="http://localhost:8000/tools/check/index.html?script=$SCRIPT&stop=$STOP$EXTRA"
"$C" --headless=new --disable-gpu --hide-scrollbars --window-size=1280,720 --virtual-time-budget=8000 --screenshot="$OUT/$STOP.png" "$URL" >/dev/null 2>&1
