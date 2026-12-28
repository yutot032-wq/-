// 立体の街の模型と、光・地面の設定。模型（建物1つ＝部品の並び）は data/models3d/ の中のファイルに分けてある。
// 部品の書き方は data/models3d/base.js の先頭を見ること。
import { BASE_MODELS, DOOR } from './models3d/base.js';
import { MODELS_A } from './models3d/a.js';
import { MODELS_B } from './models3d/b.js';
import { MODELS_C } from './models3d/c.js';
import { MODELS_D } from './models3d/d.js'; // 追加仕様08: 新しい店14軒

// 人間資料館（3×3）: 石づくり、正面に柱が4本、三角の破風
const MUSEUM = [
  { s: 'box', p: [0, 0, -0.1], d: [2.4, 1.2, 1.9], c: '#c8c0b0' },
  { s: 'hip', p: [0, 1.2, -0.1], d: [2.6, 0.4, 2.1], ridge: 1.6, c: '#8a8478' },
  { s: 'box', p: [0, 0, -0.1], d: [2.5, 0.14, 2.0], c: '#9a9488' },
  { s: 'box', p: [0, 0, 1.0], d: [1.9, 0.1, 0.5], c: '#a8a296' }, // 段
  ...[-0.75, -0.25, 0.25, 0.75].map((x) => ({ s: 'cyl', p: [x, 0.1, 1.05], d: [0.09, 1.0], seg: 8, c: '#e4dece' })),
  { s: 'gable', p: [0, 1.1, 1.0], d: [2.0, 0.42, 0.5], c: '#8a8478', c2: '#d8d0c0', ry: Math.PI / 2 },
  { s: 'box', p: [0, 0.1, 0.86], d: [0.5, 0.74, 0.05], c: '#5a4c48' },
  { s: 'win', p: [-0.8, 0.5, 0.85], d: [0.34, 0.44] },
  { s: 'win', p: [0.8, 0.5, 0.85], d: [0.34, 0.44] },
  { s: 'win', p: [-1.2, 0.5, -0.1], d: [0.5, 0.44], face: 'l' },
  { s: 'win', p: [1.2, 0.5, -0.1], d: [0.5, 0.44], face: 'r' },
];
export const MODELS = { ...BASE_MODELS, ...MODELS_A, ...MODELS_B, ...MODELS_C, ...MODELS_D, museum: MUSEUM };

// 地面に敷くもの（1マス）。色は平面の街と同じ系統のくすんだ色。
export const GROUND = {
  road: { c: '#a39a8c', edge: '#8c8478' }, // edge = 道のふち
  soil: { c: '#8a6f55', edge: '#73593f' }, // edge = うね
  pond: { c: '#6f9fb4', rim: '#b9b08c', wave: '#a8cbd8' }, // rim = 岸、wave = 水面のゆらぎ
  rail: { c: '#8f8a7e', tie: '#6c5240', rail: '#55585e' }, // 砂利・枕木・レール
};
// 道の色は、街の段階で変わる（0=土の道 1=石畳 2=舗装路 3・4=白線のある道路）
export const ROADS = [
  { c: '#a48e6c', edge: '#8f7a5a' }, { c: '#9c9890', edge: '#7e7a72' }, { c: '#a39a8c', edge: '#8c8478' }, { c: '#77757a', edge: '#e8e6e0', line: '#f4f2ec' }, { c: '#6c6a70', edge: '#e8e6e0', line: '#f4f2ec' },
];
export const LAND = { grass: '#8cab78', patch: '#84a372', outside: '#6f8f68', edge: '#5d7a58' };

// ---- 季節（追加仕様04のF）: 葉と草地と屋根の色を変える。look = spring / sakura / summer / autumn / winter ----
export const LAND_SEASON = {
  spring: { grass: '#98b584', patch: '#90ad7c', outside: '#7a9a70', edge: '#66845e' },
  autumn: { grass: '#a8a674', patch: '#a09e6c', outside: '#8a8a5e', edge: '#74744e' },
  winter: { grass: '#d4dedb', patch: '#c8d3d0', outside: '#b4c2c0', edge: '#9aaaa8' },
};
LAND_SEASON.sakura = LAND_SEASON.spring;
const hex2 = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
// 緑の色（葉）だけを、季節の色にする。k は、赤と黄を交互にするための番号
export function seasonLeaf(c, look, k = 0) {
  if (typeof c !== 'string' || c[0] !== '#' || look === 'summer' || !look) return c;
  const r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16);
  if (!(g > r * 1.04 && g > b * 1.04)) return c;
  const l = (r + g + b) / 3;
  if (look === 'spring') return '#' + hex2(l * 1.3 + 110) + hex2(l * 1.1 + 78) + hex2(l * 1.1 + 92);
  if (look === 'sakura') return '#' + hex2(l * 1.3 + 130) + hex2(l * 1.1 + 84) + hex2(l * 1.1 + 104);
  if (look === 'autumn') return k % 2 ? '#' + hex2(l * 1.5 + 100) + hex2(l * 1.3 + 60) + hex2(l * 0.5) : '#' + hex2(l * 1.6 + 70) + hex2(l * 0.7 + 10) + hex2(l * 0.45);
  return '#' + hex2(l * 0.9 + 110) + hex2(l * 0.9 + 116) + hex2(l * 0.9 + 118); // 冬: 雪をかぶる
}
const snowMix = (c) => { if (typeof c !== 'string' || c[0] !== '#') return c; const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return '#' + v.map((x, i) => hex2(x + ([240, 243, 248][i] - x) * 0.62)).join(''); };
// 模型の部品を、季節の色にする（葉の色。冬は、屋根にうっすら雪）
const LEAFY = { tree: 1, forest: 1, grass: 1, park: 1 }; // 葉の色を変えるのは、木と草だけ（緑の屋根や壁は、そのまま）
export function seasonParts(parts, look, type) {
  if (!look || look === 'summer') return parts;
  return parts.map((p, i) => {
    if (p.bucket || p.s === 'win' || p.s === 'sign') return p;
    if (look === 'winter' && (p.s === 'gable' || p.s === 'hip')) return { ...p, c: snowMix(p.c) };
    if (!LEAFY[type] || p.s !== 'ball') return p;
    const c = seasonLeaf(p.c, look, i);
    return c === p.c ? p : { ...p, c };
  });
}

// まだ模型の無い建物は、仮の箱（建物の色の壁と屋根）で出す。
export function fallbackModel(def) {
  const n = def.size || 1;
  if (n === 1) return [{ s: 'box', p: [0, 0, 0], d: [0.5, 0.4, 0.5], c: def.color || '#999999' }];
  const w = n * 0.8, d = n * 0.66, h = 0.7 + n * 0.12;
  return [
    { s: 'box', p: [0, 0, 0], d: [w, h, d], c: '#c9bdb4' },
    { s: 'hip', p: [0, h, 0], d: [w + 0.3, 0.3 + n * 0.1, d + 0.3], ridge: w * 0.5, c: def.color || '#777777' },
    { s: 'box', p: [0, 0, d / 2], d: [0.36, 0.6, 0.05], c: DOOR },
    { s: 'win', p: [-w * 0.3, 0.34, d / 2], d: [0.3, 0.3] },
    { s: 'win', p: [w * 0.3, 0.34, d / 2], d: [0.3, 0.3] },
  ];
}

// 時間帯ごとの光と色。amb=全体の明るさ、sun=日の当たる面の上乗せ、sky=空、sprite=IDKの絵に掛ける色
export const LIGHTS = {
  morning: { amb: ['#fff0dc', 0.66], sun: ['#ffe6c0', 0.4], sky: '#cfe3e6', sprite: '#fff6ea', dir: [-0.6, 0.7, 0.5] },
  day: { amb: ['#ffffff', 0.68], sun: ['#ffffff', 0.4], sky: '#a9d3e6', sprite: '#ffffff', dir: [0.4, 1, 0.6] },
  evening: { amb: ['#ffe6d4', 0.64], sun: ['#ffb888', 0.34], sky: '#e6b896', sprite: '#ffeadc', dir: [0.8, 0.5, 0.4] },
  night: { amb: ['#7080c8', 0.3], sun: ['#8494d8', 0.12], sky: '#141a33', sprite: '#7e88b8', dir: [0.4, 1, 0.6] },
  nightCity: { amb: ['#8f96d0', 0.42], sun: ['#9aa2dc', 0.14], sky: '#2c2a44', sprite: '#9aa0c8', dir: [0.4, 1, 0.6] }, // 大都市の夜は、もう暗くならない（空が明るく、星が見えない）
};
export const WINDOW = { lit: '#ffd84a', day: '#c4e6f2', dark: '#2b3350', lampOff: '#d8d4c0' };

// 建て替え（追加仕様04）: 同じ場所で上へ育てた建物の模型。元の模型の壁を上へ伸ばし、屋根・煙突など壁より上にあるものを持ち上げ、
// 階ごとに帯と窓を足す。1階の看板・のれん・入口はそのまま残るので、元の建物の特徴（屋根の色、看板、のれん、煙突）が残る。
export function stackedModel(parts, stage) {
  const body = parts[0];
  if (stage <= 1 || !body || (body.s !== 'box' && body.s !== 'rbox')) return parts;
  const [w, h, d] = body.d;
  const [bx, y0, bz] = body.p;
  const top = y0 + h;
  const fh = Math.max(0.62, h * 0.8); // 1階ぶんの高さ
  const add = fh * (stage - 1);
  const out = parts.map((p, i) => {
    if (i === 0) return { ...p, d: [w, h + add, d] };
    if (p.p[1] >= top - 0.03 && p.s !== 'flat' && p.s !== 'disc' && p.bucket !== 'shadow') return { ...p, p: [p.p[0], p.p[1] + add, p.p[2]] };
    return p;
  });
  for (let k = 1; k < stage; k++) {
    const fy = top + (k - 1) * fh;
    out.push({ s: 'box', p: [bx, fy - 0.03, bz], d: [w + 0.07, 0.07, d + 0.07], c: '#8a6f68' }); // 階の境の帯
    const n = Math.max(2, Math.round(w / 0.6));
    for (let i = 0; i < n; i++) {
      const x = bx - w / 2 + (i + 0.5) * (w / n);
      out.push({ s: 'win', p: [x, fy + fh * 0.28, bz + d / 2], d: [0.26, fh * 0.44] });
      out.push({ s: 'win', p: [x, fy + fh * 0.28, bz - d / 2], d: [0.26, fh * 0.44], face: 'b', detail: true });
    }
    out.push({ s: 'win', p: [bx - w / 2, fy + fh * 0.28, bz], d: [0.3, fh * 0.44], face: 'l' }, { s: 'win', p: [bx + w / 2, fy + fh * 0.28, bz], d: [0.3, fh * 0.44], face: 'r' });
  }
  return out;
}
