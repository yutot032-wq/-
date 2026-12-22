# -*- coding: utf-8 -*-
"""screenshots/3d/each の1棟ずつの画像を、名前つきで並べて screenshots/3d/catalog_1.png … にする。"""
import json, os, subprocess
from PIL import Image, ImageDraw, ImageFont
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
items = json.loads(subprocess.check_output(['node', '-e', "import('./data/buildings.js').then(m=>console.log(JSON.stringify(m.BUILDINGS.filter(b=>b.kind!=='ground').map(b=>[b.id,b.name,b.size||1]))))"]))
font = None
for f in ['/System/Library/Fonts/ヒラギノ丸ゴ ProN W4.ttc', '/System/Library/Fonts/Hiragino Sans GB.ttc', '/System/Library/Fonts/ヒラギノ角ゴシック W6.ttc']:
    if os.path.exists(f):
        font = ImageFont.truetype(f, 26); break
CW, CH, COLS, ROWS = 480, 330, 4, 3
pages = [items[i:i + COLS * ROWS] for i in range(0, len(items), COLS * ROWS)]
for pi, page in enumerate(pages):
    sheet = Image.new('RGB', (CW * COLS, CH * ROWS), (30, 26, 40))
    d = ImageDraw.Draw(sheet)
    for i, (bid, name, size) in enumerate(page):
        path = 'screenshots/3d/each/%s.png' % bid
        x, y = (i % COLS) * CW, (i // COLS) * CH
        if os.path.exists(path):
            im = Image.open(path).convert('RGB').crop((280, 110, 1000, 560)).resize((CW, 300))
            sheet.paste(im, (x, y))
        d.rectangle([x, y + 292, x + CW - 1, y + CH - 1], fill=(30, 26, 40))
        d.text((x + 10, y + 294), '%s（%s・%d×%d）' % (name, bid, size, size), fill=(244, 239, 230), font=font)
        d.rectangle([x, y, x + CW - 1, y + CH - 1], outline=(90, 80, 110))
    sheet.save('screenshots/3d/catalog_%d.png' % (pi + 1))
    print('screenshots/3d/catalog_%d.png' % (pi + 1))
