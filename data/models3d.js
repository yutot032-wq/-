// 立体の街の模型と、光・地面の設定。模型（建物1つ＝部品の並び）は data/models3d/ の中のファイルに分けてある。
// 部品の書き方は data/models3d/base.js の先頭を見ること。
import { BASE_MODELS, DOOR } from './models3d/base.js';
import { MODELS_A } from './models3d/a.js';
import { MODELS_B } from './models3d/b.js';
import { MODELS_C } from './models3d/c.js';

export const MODELS = { ...BASE_MODELS, ...MODELS_A, ...MODELS_B, ...MODELS_C };

// 地面に敷くもの（1マス）。色は平面の街と同じ系統のくすんだ色。
export const GROUND = {
  road: { c: '#a39a8c', edge: '#8c8478' }, // edge = 道のふち
  soil: { c: '#8a6f55', edge: '#73593f' }, // edge = うね
  pond: { c: '#6f9fb4', rim: '#b9b08c', wave: '#a8cbd8' }, // rim = 岸、wave = 水面のゆらぎ
  rail: { c: '#8f8a7e', tie: '#6c5240', rail: '#55585e' }, // 砂利・枕木・レール
};
export const LAND = { grass: '#8cab78', patch: '#84a372', outside: '#6f8f68', edge: '#5d7a58' };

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
};
export const WINDOW = { lit: '#ffd84a', day: '#c4e6f2', dark: '#2b3350', lampOff: '#d8d4c0' };
