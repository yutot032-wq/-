#!/bin/sh
# 設定の「あそびかた」に出す画面の絵（assets/howto/*.png、640×360）を撮り直す。画面を変えたら、これを回す。
# 先に、ゲームのフォルダで python3 -m http.server 8000 を動かしておくこと。Pillow（python3 の PIL）が要る。使い方: tools/shots_howto.sh
cd "$(dirname "$0")/.."
T=$(mktemp -d)
export CHROME_GL="--use-angle=metal"   # 街は立体の表示で撮る
tools/shot.sh "$T" full.js battle "&quiet=1" 1280,720 battle
tools/shot.sh "$T" trial.js battle0 "&quiet=1" 1280,720 trial
tools/shot.sh "$T" full.js townStock "&quiet=1" 1280,720 town
tools/shot.sh "$T" full.js training "&quiet=1" 1280,720 training
tools/shot.sh "$T" evolve.js zukan "&quiet=1" 1280,720 form
tools/shot.sh "$T" evolve.js confirm1 "&quiet=1" 1280,720 evolve
mkdir -p assets/howto
python3 - "$T" <<'PY'
import sys
from PIL import Image
for n in ['battle', 'trial', 'town', 'training', 'form', 'evolve']:
    im = Image.open(f'{sys.argv[1]}/{n}.png').convert('RGB').resize((640, 360), Image.LANCZOS)
    im.save(f'assets/howto/{n}.png', optimize=True)
    print('assets/howto/' + n + '.png')
PY
rm -rf "$T"
