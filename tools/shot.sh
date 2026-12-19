#!/bin/sh
# 動作確認用: ヘッドレスのブラウザで _test.html を動かし、画面を画像にする。
# 使い方: tools/shot.sh <出力先フォルダ> <スクリプト> <止める場所> [追加の指定]
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
OUT="$1"; SCRIPT="$2"; STOP="$3"; EXTRA="$4"
URL="http://localhost:8000/_test.html?script=$SCRIPT&stop=$STOP$EXTRA"
"$C" --headless=new --disable-gpu --hide-scrollbars --window-size=1280,720 --virtual-time-budget=8000 --screenshot="$OUT/$STOP.png" "$URL" >/dev/null 2>&1
