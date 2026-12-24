# 食堂の内装の絵（assets/interior/diner.png）の、壁の短冊にある「文字のように見える線」を消して、無地の短冊にした絵を別名で作る。
# 元の絵は消さない・書き換えない。できた絵は assets/interior/diner_clean.png（data/buildings.js の interiorImg で、こちらを使う）。
# 使い方: python3 tools/art/diner_clean.py（Pillow が要る）
from PIL import Image
SRC = 'assets/interior/diner.png'
DST = 'assets/interior/diner_clean.png'
from PIL import ImageDraw, ImageFilter
im = Image.open(SRC).convert('RGB')
# 短冊の場所（左の6枚と右の7枚。絵の上で測った、左端と右端）。上下はどれも同じ
STRIPS = [(237, 263), (269, 291), (297, 321), (329, 352), (357, 382), (388, 412),
          (528, 553), (560, 583), (589, 613), (619, 643), (649, 672), (677, 701), (708, 732)]
TOP, BOTTOM = 166, 222
out = im.copy()
# 紙の色: 短冊の内側の明るい点（線でない所）の、まんなかの色。13枚とも同じ色で塗る
pts = sorted((p for a, b in STRIPS for p in im.crop((a + 4, TOP, b - 4, BOTTOM)).getdata() if sum(p) > 500), key=sum)
color = pts[len(pts) // 2]
for a, b in STRIPS:
    box = (a + 4, TOP, b - 4, BOTTOM)  # ふちを残して、内側だけ塗る
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle(box, radius=2, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(0.8))  # 塗った境目を、まわりになじませる
    out.paste(Image.new('RGB', im.size, color), (0, 0), mask)
out.save(DST, optimize=True)
print(f'短冊 {len(STRIPS)}枚を無地にして {DST} に書き出した（{out.size[0]}×{out.size[1]}）')
