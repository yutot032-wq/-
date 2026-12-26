# -*- coding: utf-8 -*-
"""新キャラ10体の一覧（5列×4段、1コマ200点、背景は1色）から、assets/idk/{id}_{1..4}.png を切り分ける。
使い方: python3 tools/art/cut_new10.py 一覧a.png 一覧b.png [出力先]
すでにある画像は上書きしない（置きかえたいときは、先に自分で消す）。
ふつうは正方形（512×512、足元を下にそろえる）。WIDE の絵は、絵の幅に合わせた横長のまま出す。"""
import os
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

SHEETS = [['sky_fish', 'yeti', 'mothman', 'yukionna', 'tengu'], ['mega', 'yokaiz', 'akachibi', 'hand', 'doll']]
WIDE = {'yokaiz': (1, 2, 3, 4), 'sky_fish': (1, 2)}
CELL, SIZE, SCALE = 200, 512, 2.56


def cut(im):
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    bg = a[0, 0]
    d = np.sqrt(((a - bg) ** 2).sum(2))
    near = d < 34
    # 背景 = ふちからつながっている所 ＋ 囲まれた所（腕の間・輪の中）のうち、背景とほぼ同じ色のまとまり
    lab, _ = ndi.label(near)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    back = np.isin(lab, list(edge))
    lab2, n = ndi.label((d < 12) & ~back)
    if n:
        sizes = ndi.sum(np.ones_like(lab2), lab2, range(1, n + 1))
        back |= np.isin(lab2, [i + 1 for i, s in enumerate(sizes) if s >= 25])
    # ふちの1点は、背景との近さで半透明にする（色は背景の分を引く）
    alpha = np.where(back, 0.0, 1.0)
    rim = ndi.binary_dilation(back, iterations=1) & ~back
    t = np.clip(d / 90.0, 0.25, 1.0)
    alpha = np.where(rim, t, alpha)
    rgb = a.copy()
    k = alpha[..., None]
    rgb = np.where(rim[..., None], np.clip((a - bg * (1 - k)) / np.maximum(k, 0.01), 0, 255), rgb)
    out = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    ys, xs = np.nonzero(alpha > 0)
    return Image.fromarray(out, 'RGBA').crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def up(im):
    w, h = im.size
    im = im.convert('RGBa').resize((round(w * SCALE), round(h * SCALE)), Image.LANCZOS).convert('RGBA')
    r, g, b, al = im.split()
    rgb = Image.merge('RGB', (r, g, b)).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.UnsharpMask(radius=2, percent=70, threshold=2))
    return Image.merge('RGBA', (*rgb.split(), al))


if __name__ == '__main__':
    dst = sys.argv[3] if len(sys.argv) > 3 else 'assets/idk'
    for path, ids in zip(sys.argv[1:3], SHEETS):
        sheet = Image.open(path)
        for col, cid in enumerate(ids):
            for row in range(4):
                name = os.path.join(dst, f'{cid}_{row + 1}.png')
                if os.path.exists(name):
                    print('すでにあるので飛ばす', name)
                    continue
                fig = up(cut(sheet.crop((col * CELL, row * CELL, (col + 1) * CELL, (row + 1) * CELL))))
                w, h = fig.size
                if row + 1 in WIDE.get(cid, ()):
                    canvas = Image.new('RGBA', (w + 16, h + 16), (0, 0, 0, 0))
                    canvas.paste(fig, (8, 8))
                else:
                    k = min(1, (SIZE - 16) / max(w, h))
                    if k < 1:
                        fig = fig.resize((round(w * k), round(h * k)), Image.LANCZOS)
                        w, h = fig.size
                    canvas = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
                    canvas.paste(fig, ((SIZE - w) // 2, SIZE - 8 - h))
                canvas.save(name, optimize=True)
                print(name, canvas.size)
