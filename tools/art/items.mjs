// 好物アイコン（追加の5個）の絵を作る: art_src/item/{id}.svg → assets/item/{id}.png（256×256 透過）
// 使い方: node tools/art/items.mjs [id ...]   （id を省くと、このファイルにある5個ぜんぶ）
// 絵柄は前からある assets/item/*.png に合わせる: 濃い色の輪郭線、明るい色、かんたんな影とつや、まわりに少し余白。
// このファイルで定義した id しか書き出さないので、前からあるアイコンは変わらない。
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pen, R, C, E, PG, PA, LN, G, tube, clipIn, svgDoc, renderSheet } from './lib.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
const TMP = process.env.ITEM_TMP || '/private/tmp/claude-501/-Users-yutotakemori/9683196e-1137-441b-b899-b6b060f5efc4/scratchpad/item';
const S = 256, SW = 5;

const D = {};
const def = (id, draw) => { D[id] = draw; };
const op = (inner, o) => G(inner, `opacity="${o}"`);
// 形を塗り、内側に影・つやを入れてから輪郭線を引く
const shaded = (p, fill, shape, inner) => [p.n(fill, shape), clipIn(shape, inner), p.l(shape)];
const paw = (x, y, s = 1) => [E(x, y + 1 * s, 8 * s, 6.5 * s), C(x - 10 * s, y - 6 * s, 3.6 * s), C(x - 3.8 * s, y - 11.5 * s, 3.6 * s), C(x + 3.8 * s, y - 11.5 * s, 3.6 * s), C(x + 10 * s, y - 6 * s, 3.6 * s)];

def('hoshigaki', (p) => { // 干し柿（ひもでつるした形）
  const body = PA('M128 66 C84 62 62 104 52 158 C44 214 90 246 128 246 C166 246 212 214 204 158 C194 104 172 62 128 66Z');
  return [
    tube(p, 'M128 46 V12', 7, '#d8c49a'),
    shaded(p, '#bf6428', body, [
      p.n('#9c4c1e', PA('M210 120 C214 190 170 250 110 250 L220 260Z')),
      op(p.n('#f6e6d0', E(96, 128, 22, 34, 18), E(150, 196, 26, 14, -20), C(160, 116, 9), C(84, 190, 8), E(120, 216, 16, 8, 10), C(176, 160, 7), C(112, 96, 6)), 0.6),
    ]),
    p.lc('#9a4a1c', 0.9, PA('M128 84 C120 120 122 170 128 226'), PA('M96 92 C78 124 76 170 90 210'), PA('M160 92 C178 124 180 170 166 210')),
    p.f('#7a6040', PA('M128 50 C150 42 176 56 180 76 C160 74 146 80 128 90 C110 80 96 74 76 76 C80 56 106 42 128 50Z')),
    p.f('#5f4a34', R(119, 34, 18, 26, 5)),
  ];
});
def('can_coffee', (p) => { // 缶コーヒー
  const body = PA('M72 40 V214 A56 16 0 0 0 184 214 V40Z');
  return [
    shaded(p, '#6a4030', body, [
      p.n('#e2b84e', PA('M60 58 A56 16 0 0 0 196 58 V78 A56 16 0 0 1 60 78Z'), PA('M60 184 A56 16 0 0 0 196 184 V200 A56 16 0 0 1 60 200Z')),
      p.n('#4f2e22', R(160, 30, 30, 210)),
      op(p.n('#ffffff', R(84, 30, 12, 210)), 0.28),
    ]),
    p.f('#f4e6c8', E(124, 142, 34, 36)),
    p.f('#6a4030', E(124, 142, 15, 22, 24)),
    p.lc('#f4e6c8', 0.7, PA('M130 124 Q118 142 120 160')),
    p.f('#cfd6da', E(128, 40, 56, 16)),
    p.t(0.6, E(128, 40, 45, 11)),
    p.f('#9aa4ac', E(132, 41, 14, 5)),
  ];
});
def('hot_milk', (p) => { // マグカップのホットミルク
  const body = PA('M44 96 V184 Q44 240 100 240 H132 Q188 240 188 184 V96Z');
  return [
    tube(p, 'M96 62 C82 46 110 36 96 16', 9, '#fff6e6'),
    tube(p, 'M140 66 C126 50 154 40 140 20', 9, '#fff6e6'),
    tube(p, 'M186 124 C236 116 238 200 180 200', 15, '#e9836f'),
    shaded(p, '#f09a84', body, [
      p.n('#d9705c', R(150, 90, 50, 160)),
      op(p.n('#ffffff', R(58, 112, 13, 96, 6)), 0.4),
    ]),
    p.n('#fff6e6', PA('M116 176 C102 160 82 172 94 190 L116 212 L138 190 C150 172 130 160 116 176Z')),
    p.f('#f7b3a0', E(116, 96, 72, 22)),
    p.f('#fffaf0', E(116, 98, 58, 14)),
    p.lc('#f0e2cc', 0.8, PA('M84 100 Q104 108 126 104')),
  ];
});
def('sasami', (p) => { // ささみ2本（しその葉を添えて）
  const back = PA('M70 150 C70 112 116 66 170 44 C200 32 232 30 244 40 C236 70 212 104 172 132 C136 158 84 180 70 150Z');
  const meat = PA('M22 208 C12 176 50 124 112 94 C150 76 196 66 222 76 C216 110 186 150 140 184 C100 214 36 240 22 208Z');
  return [
    p.f('#5f9a52', PA('M160 240 C112 238 80 214 72 180 C124 166 184 180 236 222 C216 236 190 242 160 240Z')),
    p.lc('#3f6e3a', 0.8, PA('M88 188 C136 194 180 208 222 226'), LN(150, 204, 146, 228), LN(186, 214, 186, 234)),
    shaded(p, '#f0b4a6', back, [op(p.n('#ffffff', E(170, 70, 50, 8, -32)), 0.5)]),
    shaded(p, '#f6c6b8', meat, [
      p.n('#e3a094', PA('M10 226 C80 250 190 180 232 96 L240 256 H10Z')),
      op(p.n('#ffffff', E(112, 122, 56, 9, -30)), 0.6),
    ]),
    p.lc('#fbe6dc', 1, PA('M52 196 C86 160 130 130 190 104')),
    p.lc('#d98e84', 0.7, PA('M44 172 Q52 180 50 192'), PA('M176 96 Q184 102 182 112')),
  ];
});
def('oyatsu_can', (p) => { // おやつ缶（猫と犬の足あと模様）
  const body = PA('M28 94 V188 A100 36 0 0 0 228 188 V94Z');
  return [
    shaded(p, '#f0a23c', body, [
      p.n('#fbf0d8', PA('M20 122 A100 36 0 0 0 236 122 V172 A100 36 0 0 1 20 172Z')),
      op(p.n('#b06a1c', R(196, 80, 40, 160)), 0.45),
      op(p.n('#ffffff', R(44, 90, 14, 130)), 0.35),
      p.n('#e0707a', paw(82, 178, 1.5)),
      p.n('#8a5a3a', paw(134, 190, 1.7)),
      p.n('#e0707a', paw(186, 176, 1.5)),
    ]),
    p.l(PA('M28 122 A100 36 0 0 0 228 122'), PA('M28 172 A100 36 0 0 0 228 172')),
    p.f('#f7d27a', E(128, 94, 100, 36)),
    p.f('#fbe6a8', E(128, 92, 82, 26)),
    p.n('#e0707a', paw(104, 96, 1.2)),
    p.n('#8a5a3a', paw(152, 96, 1.2)),
  ];
});

const args = process.argv.slice(2);
for (const id of args) if (!D[id]) throw new Error(`このファイルに絵の定義が無い: ${id}`);
const ids = args.length ? args : Object.keys(D);
mkdirSync(`${ROOT}/art_src/item`, { recursive: true });
const jobs = ids.map((id) => {
  const svg = `${ROOT}/art_src/item/${id}.svg`;
  writeFileSync(svg, svgDoc(S, S, D[id](pen({ sw: SW }))));
  return { svg, out: `${ROOT}/assets/item/${id}.png`, w: S, h: S };
});
console.log(`${await renderSheet(jobs, TMP)} 件を書き出した`);
