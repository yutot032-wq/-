#!/bin/sh
# 速さの計測: 各画面の1フレームあたりの描画時間を出す。先に python3 -m http.server 8000 を動かしておくこと。
# 使い方: tools/perf.sh [スクリプト]（省くと perf.js。戦闘の手触りの重さは feelperf.js）
# 実時間で測るため、画面なしのブラウザを開いたままにして、終わったら記録を取り出して閉じる。
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PORT=9347
D=$(mktemp -d)
"$C" --headless=new ${CHROME_GL:---disable-gpu} --window-size=1280,720 --remote-debugging-port=$PORT --user-data-dir="$D" "http://localhost:8000/tools/check/perf.html?script=${1:-perf.js}" >/dev/null 2>&1 &
PID=$!
i=0
while [ $i -lt 120 ]; do
  sleep 1; i=$((i+1))
  T=$(curl -s "http://localhost:$PORT/json" | grep -o '"title": *"[^"]*"' | head -1)
  case "$T" in *done*) break;; esac
done
# 記録は、ページが題名に入れて返す（done のあとに続けて書いてある）
curl -s "http://localhost:$PORT/json" | python3 -c "
import sys, json, urllib.parse
for p in json.load(sys.stdin):
    t = p.get('title', '')
    if t.startswith('done'): print(urllib.parse.unquote(t[4:]))
"
kill $PID 2>/dev/null
rm -rf "$D" 2>/dev/null
