# -*- coding: utf-8 -*-
"""キャラクターの色を、第1形態の絵（assets/idk/{id}_1.png）から拾って表示する。
いちばん目立つ差し色（白・黒・グレー・肌色をのぞいた、いちばん広い色合い）を選ぶ。
使い方: python3 tools/art/charcolor.py … 拾った色と、色の付いた部分の割合を出す（data/charColor.js には、これを見て手で書き写す）
割合が小さい（2%未満）キャラは、うまく拾えていないので、絵に合う色を手で決める。"""
import colorsys
import glob
import os
import numpy as np
from PIL import Image

for f in sorted(glob.glob('assets/idk/*_1.png')):
    cid = os.path.basename(f)[:-6]
    a = np.asarray(Image.open(f).convert('RGBA')).astype(np.float32) / 255
    px = a[a[..., 3] > 0.8][:, :3]
    mx, mn = px.max(1), px.min(1)
    l = (mx + mn) / 2
    d = mx - mn
    s = np.where(d < 1e-3, 0, d / (1 - np.abs(2 * l - 1) + 1e-6))
    r, g, b = px[:, 0], px[:, 1], px[:, 2]
    h = np.where(mx == r, ((g - b) / (d + 1e-6)) % 6, np.where(mx == g, (b - r) / (d + 1e-6) + 2, (r - g) / (d + 1e-6) + 4)) * 60 % 360
    skin = (h >= 10) & (h <= 38) & (l >= 0.6)
    ok = (s > 0.3) & (d > 0.12) & (l > 0.2) & (l < 0.88) & ~skin
    share = ok.mean()
    if ok.sum() < 20:
        print(f"{cid:14s} -        色の付いた部分 0%")
        continue
    hist, _ = np.histogram(h[ok], bins=24, range=(0, 360), weights=s[ok])
    k = int(np.argmax(hist + np.roll(hist, 1) + np.roll(hist, -1)))
    sel = ok & (np.abs(((h - (k * 15 + 7.5)) + 180) % 360 - 180) <= 22.5)
    c = np.median(px[sel], axis=0)
    hh, ll, ss = colorsys.rgb_to_hls(*c)
    print(f"{cid:14s} #{int(c[0]*255):02x}{int(c[1]*255):02x}{int(c[2]*255):02x}  色の付いた部分 {share*100:4.1f}%  色合い {hh*360:3.0f} 明るさ {ll:.2f} あざやかさ {ss:.2f}")
