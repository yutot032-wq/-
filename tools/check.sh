#!/bin/sh
# 動作確認: 段階B〜Dの流れをヘッドレスのブラウザで自動操作し、結果の記録を出す。
# 先に、ゲームのフォルダで python3 -m http.server 8000 を動かしておくこと。
# 使い方: tools/check.sh [スクリプト名...]（省略すると b.js b2.js c.js d.js）
C="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
[ $# -eq 0 ] && set -- trial.js invasion.js town.js growth.js
for s in "$@"; do
  echo "== $s"
  "$C" --headless=new ${CHROME_GL:---disable-gpu} --virtual-time-budget=60000 --dump-dom "http://localhost:8000/tools/check/index.html?script=$s" 2>/dev/null | sed -n '/<pre id="log">/,/<\/pre>/p'
done
