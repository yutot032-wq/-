# 河童の第4形態の仮の絵: 第3形態の絵に金の輪（後光）を重ねる。本物の kappa_4.png が届いたら、同じ名前で上書きすればよい。
# 使い方: python3 tools/art/kappa4_temp.py   （assets/idk/kappa_4.png が無いときだけ作る）
import os, sys
from PIL import Image, ImageDraw, ImageFilter
src, out = 'assets/idk/kappa_3.png', 'assets/idk/kappa_4.png'
if os.path.exists(out) and '--force' not in sys.argv:
    sys.exit('すでにある: ' + out)
base = Image.open(src).convert('RGBA')
S = base.size[0]
k = 4
ring = Image.new('RGBA', (S * k, S * k), (0, 0, 0, 0))
d = ImageDraw.Draw(ring)
cx, cy, r = S * k * 0.5, S * k * 0.36, S * k * 0.33
d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(255, 205, 70, 255), width=int(S * k * 0.035))
d.ellipse([cx - r * 0.86, cy - r * 0.86, cx + r * 0.86, cy + r * 0.86], outline=(255, 236, 150, 255), width=int(S * k * 0.012))
ring = ring.resize((S, S), Image.LANCZOS)
glow = ring.filter(ImageFilter.GaussianBlur(S * 0.02))
small = base.resize((int(S * 0.86), int(S * 0.86)), Image.LANCZOS)  # 輪が画面に入るよう、少し小さくして下に寄せる
canvas = Image.new('RGBA', (S, S), (0, 0, 0, 0))
canvas.alpha_composite(glow)
canvas.alpha_composite(ring)
canvas.alpha_composite(small, ((S - small.size[0]) // 2, S - small.size[1]))
canvas.save(out)
print('作った: ' + out)
