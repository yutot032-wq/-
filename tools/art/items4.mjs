// 好物と道具のアイコン（追加仕様07の5個）の絵を作る: art_src/item/{id}.svg → assets/item/{id}.png（256×256 透過）
// 使い方: node tools/art/items4.mjs [id ...]   （id を省くと、このファイルにある5個ぜんぶ）
// 絵柄は tools/art/items3.mjs と同じ: 濃い色の輪郭線、明るい色、かんたんな影とつや、まわりに少し余白。
// このファイルで定義した id しか書き出さないので、前からあるアイコンは変わらない。
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pen, R, C, E, PG, PA, LN, G, clipIn, svgDoc, renderSheet } from './lib.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
const TMP = process.env.ITEM_TMP || '/private/tmp/claude-501/-Users-yutotakemori/9683196e-1137-441b-b899-b6b060f5efc4/scratchpad/art07/item4';
const S = 256, SW = 5;

const D = {};
const def = (id, draw) => { D[id] = draw; };
const op = (inner, o) => G(inner, `opacity="${o}"`);
const rot = (inner, deg, x, y) => G(inner, `transform="rotate(${deg} ${x} ${y})"`);
// 形を塗り、内側に影・つやを入れてから輪郭線を引く
const shaded = (p, fill, shape, inner) => [p.n(fill, shape), clipIn(shape, inner), p.l(shape)];
// きらっと光る印（4つのとがり）
const sparkle = (x, y, r, k = 0.28) => PA(`M${x} ${y - r} Q${x + r * k} ${y - r * k} ${x + r} ${y} Q${x + r * k} ${y + r * k} ${x} ${y + r} Q${x - r * k} ${y + r * k} ${x - r} ${y} Q${x - r * k} ${y - r * k} ${x} ${y - r}Z`);

def('carrot_cake', (p) => { // にんじんケーキ（切った1切れ。上に小さなにんじんの飾り）
  const side = PA('M28 124 L232 106 V198 Q232 206 224 206 L36 216 Q28 216 28 208Z');
  return [
    p.f('#c9d6e4', E(128, 218, 114, 26)),
    p.f('#f4f6f8', E(128, 210, 114, 26)),
    shaded(p, '#d8904a', side, [
      p.n('#fff3dc', PG(20, 166, 240, 150, 240, 164, 20, 180)),
      p.n('#b8702e', R(196, 90, 50, 140)),
      op(p.n('#e8d8bc', PG(196, 153, 240, 150, 240, 164, 196, 167)), 0.9),
      p.n('#f08a2e', C(60, 152, 5), C(98, 144, 4.5), C(140, 142, 5), C(176, 136, 4.5), C(52, 196, 5), C(92, 190, 4.5), C(132, 192, 5), C(170, 184, 4.5), C(210, 186, 4)),
      p.n('#8a5a34', C(78, 198, 4), C(152, 178, 4), C(118, 150, 3.5), C(214, 138, 3.5)),
    ]),
    p.f('#fff3dc', PA('M28 124 L190 62 Q234 76 232 106 V124 Q220 140 206 126 Q192 112 178 128 Q164 146 148 130 Q134 116 120 132 Q106 148 90 134 Q76 122 62 136 Q46 148 28 138Z')),
    op(p.n('#ffffff', PA('M70 112 L176 72 Q184 72 186 76 L80 116Z')), 0.9),
    p.fw(0.7, '#6fae4a', PA('M184 86 Q188 64 206 62 Q204 80 190 90Z'), PA('M186 90 Q204 80 216 90 Q204 100 188 94Z')),
    p.fw(0.8, '#f08a2e', PA('M134 106 Q158 76 186 82 Q194 96 178 102 Q156 110 134 106Z')),
    p.lc('#c05e1a', 0.6, LN(160, 90, 164, 98), LN(172, 86, 176, 94)),
  ];
});
def('sasa_dango', (p) => { // 笹だんご（笹の葉でくるんで、ひもでしばった緑のだんご。はしから中が見える）
  const body = PA('M40 128 C56 78 150 76 188 92 Q178 128 188 164 C150 180 56 178 40 128Z');
  return rot([
    p.f('#5c8a3c', PG(54, 128, 16, 102, 26, 128, 14, 154)),
    p.f('#86b25a', PA('M168 98 Q196 58 240 66 Q226 96 194 110Z'), PA('M168 158 Q196 198 240 190 Q226 160 194 146Z')),
    shaded(p, '#3f8a52', C(200, 128, 32), [
      p.n('#2e6e40', PA('M240 110 C236 150 214 166 170 164 H250Z')),
      op(p.n('#ffffff', E(206, 112, 9, 5, 20)), 0.55),
    ]),
    shaded(p, '#6f9c48', body, [
      p.n('#557e36', PA('M30 132 Q110 150 200 132 V200 H30Z')),
      p.lc('#44682c', 0.6, PA('M46 128 Q110 120 184 128'), PA('M56 108 Q110 94 180 104'), PA('M56 148 Q110 164 180 154')),
      op(p.n('#ffffff', PA('M72 98 Q104 88 140 90 L140 96 Q104 94 74 104Z')), 0.4),
      p.fw(0.6, '#e8d8a8', R(74, 60, 9, 140), R(112, 60, 9, 140), R(150, 60, 9, 140)),
    ]),
    p.fw(0.7, '#e8d8a8', PA('M116 84 C102 72 104 58 116 62 C122 64 116 76 116 84 C116 76 112 64 118 62 C130 58 132 72 118 84Z')),
  ], -18, 128, 128);
});
def('pearl_candy', (p) => { // 真珠のあめ（貝がらにのった、真珠のように光る白いあめ）
  const back = PA('M128 200 L28 124 Q22 88 50 74 Q64 48 92 52 Q110 30 128 38 Q146 30 164 52 Q192 48 206 74 Q234 88 228 124Z');
  const front = PA('M22 166 Q128 148 234 166 Q230 230 128 240 Q26 230 22 166Z');
  const pearl = C(128, 138, 46);
  return [
    shaded(p, '#f2b8b0', back, [
      p.n('#dc9a98', PA('M128 200 L164 52 Q192 48 206 74 Q234 88 228 124Z')),
      p.lc('#c87a7c', 0.7, LN(128, 200, 50, 74), LN(128, 200, 92, 52), LN(128, 200, 128, 38), LN(128, 200, 164, 52), LN(128, 200, 206, 74)),
    ]),
    shaded(p, '#fbf8f0', pearl, [
      p.n('#d8d4ec', PA('M176 104 C176 156 150 184 96 180 H190Z')),
      p.n('#f6dcd8', E(112, 164, 20, 8, -10)),
      op(p.n('#ffffff', E(108, 114, 13, 8, -35)), 1),
      p.n('#eaf2fb', C(128, 132, 5)),
    ]),
    shaded(p, '#f8d0c4', front, [
      p.n('#e4aaa4', PA('M240 166 C236 220 190 244 110 244 H250Z')),
      p.lc('#d08c8a', 0.7, LN(128, 240, 52, 166), LN(128, 240, 90, 158), LN(128, 240, 128, 154), LN(128, 240, 166, 158), LN(128, 240, 204, 166)),
      op(p.n('#ffffff', PA('M42 172 Q84 162 116 160 L116 166 Q84 168 44 178Z')), 0.6),
    ]),
    p.fw(0.6, '#fff6d2', sparkle(186, 96, 22)),
    p.fw(0.5, '#fff6d2', sparkle(40, 44, 13)),
    p.fw(0.5, '#fff6d2', sparkle(222, 38, 10)),
  ];
});
def('glow_jelly', (p) => { // 光るゼリー（うすい黄緑に光る。まわりに小さな光）
  const jelly = PA('M58 198 L80 92 Q84 66 108 66 H148 Q172 66 176 92 L198 198Z');
  return [
    op(p.n('#eaffa0', C(128, 132, 112)), 0.3),
    op(p.n('#f4ffc4', C(128, 132, 88)), 0.35),
    p.f('#c9d6e4', E(128, 212, 108, 26)),
    p.f('#f4f6f8', E(128, 204, 108, 26)),
    shaded(p, '#c8f078', jelly, [
      p.n('#a4d85a', PA('M150 60 H200 V200 H168Z')),
      p.n('#e2ffa4', PA('M84 60 H104 L88 200 H60Z')),
      p.n('#f4ffd0', E(128, 76, 40, 9)),
      p.lc('#8cc04a', 0.6, LN(108, 90, 96, 196), LN(128, 90, 128, 198), LN(148, 90, 160, 196)),
      p.n('#fbffe8', C(114, 138, 6), C(140, 162, 4.5), C(120, 176, 3.5), C(144, 122, 3.5)),
      op(p.n('#ffffff', R(90, 100, 8, 40, 4)), 0.8),
    ]),
    p.fw(0.6, '#f6ffb0', sparkle(214, 70, 22)),
    p.fw(0.5, '#f6ffb0', sparkle(40, 92, 15)),
    p.fw(0.5, '#f6ffb0', sparkle(64, 36, 10)),
    p.fw(0.5, '#f6ffb0', C(226, 132, 6), C(26, 150, 5), C(180, 32, 5)),
  ];
});
def('pepper_meat', (p) => { // 黒こしょうの肉（骨つきの焼いた肉に、黒こしょうの粒）
  const meat = PA('M58 128 C58 72 98 52 134 52 C176 52 206 82 206 128 C206 174 176 204 134 204 C98 204 58 184 58 128Z');
  return rot([
    p.u('#f4eee0', R(16, 118, 224, 20, 10), C(22, 114, 14), C(22, 142, 14), C(234, 114, 14), C(234, 142, 14)),
    shaded(p, '#b4603a', meat, [
      p.n('#8f4428', PA('M40 150 Q130 190 220 140 V220 H40Z')),
      p.n('#cc7c4c', E(118, 88, 46, 20, -8)),
      p.lc('#6a2e1a', 1.3, LN(84, 96, 104, 170), LN(118, 78, 140, 184), LN(154, 76, 174, 168)),
      p.n('#2a2228', C(96, 86, 4.5), C(136, 70, 4), C(170, 96, 4.5), C(150, 124, 5), C(110, 122, 4), C(78, 132, 4.5), C(126, 160, 4.5), C(162, 158, 4), C(186, 130, 4), C(96, 172, 4), C(150, 190, 3.5), C(124, 100, 3.5), C(188, 108, 3)),
      op(p.n('#ffffff', E(98, 72, 16, 5, -24)), 0.5),
    ]),
  ], -24, 128, 128);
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
