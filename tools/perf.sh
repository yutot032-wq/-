#!/bin/sh
# 速さの計測: 各画面の1フレームあたりの描画時間を出す。先に python3 -m http.server 8000 を動かしておくこと。
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$C" --headless=new ${CHROME_GL:---disable-gpu} --window-size=1280,720 --dump-dom "http://localhost:8000/tools/check/perf.html" 2>/dev/null | sed -n '/<pre id="log">/,/<\/pre>/p' | sed 's/<[^>]*>//g'
