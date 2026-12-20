# -*- coding: utf-8 -*-
"""内装の絵（assets/interior）を4倍に引きのばして、線と色のにじみを整える。
使い方: python3 tools/upscale.py assets/interior_small assets/interior
元の小さい絵は assets/interior_small に残してある。
2倍 → なめらかに → 線をはっきり、を2回くり返す。"""
import sys
import glob
import os
from PIL import Image, ImageFilter


def step(im):
    w, h = im.size
    im = im.resize((w * 2, h * 2), Image.LANCZOS)
    im = im.filter(ImageFilter.MedianFilter(3))
    return im.filter(ImageFilter.UnsharpMask(radius=1.6, percent=85, threshold=2))


def upscale(im):
    im = im.convert('RGB')
    im = step(step(im))
    im = im.filter(ImageFilter.MedianFilter(3))
    return im.filter(ImageFilter.UnsharpMask(radius=2.2, percent=45, threshold=3))


if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]
    os.makedirs(dst, exist_ok=True)
    for f in sorted(glob.glob(os.path.join(src, '*.png'))):
        upscale(Image.open(f)).quantize(256).save(os.path.join(dst, os.path.basename(f)), optimize=True)
        print(os.path.basename(f))
