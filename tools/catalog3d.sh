#!/bin/sh
# 立体の建物の一覧: 建物・置き物を1つずつ正面から撮り、名前つきで並べた画像を screenshots/3d/catalog_*.png に作る。
# 先に python3 -m http.server 8000 を動かしておくこと。使い方: tools/catalog3d.sh [建物のid...]（省略すると全部）
cd "$(dirname "$0")/.."
export CHROME_GL="--use-angle=metal"
OUT=screenshots/3d/each
mkdir -p $OUT
IDS="$@"
[ -z "$IDS" ] && IDS=$(node -e "import('./data/buildings.js').then(m=>console.log(m.BUILDINGS.filter(b=>b.kind!=='ground').map(b=>b.id).join(' ')))")
for id in $IDS; do
  for try in 1 2 3; do
    tools/shot.sh $OUT model3d.js view "&quiet=1&type=$id&yaw=12&pitch=14&idk=0" 1280,720 $id
    [ "$(wc -c < "$OUT/$id.png")" -gt 30000 ] && break
  done
done
python3 tools/catalog3d.py
