// tools/balance.mjs --part で分けて合わせた補正を、data/fit.js にまとめる。使い方: node tools/fitmerge.mjs ファイル1.json ファイル2.json …
import fs from 'node:fs';
import { FIT } from '../data/fit.js';
for (const f of process.argv.slice(2)) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); Object.assign(FIT.stage, j.stage || {}); Object.assign(FIT.trial, j.trial || {}); if (j.boss) Object.assign(FIT.boss, j.boss); if (j.idk) Object.assign(FIT.idk, j.idk); }
const p = new URL('../data/fit.js', import.meta.url);
const src = fs.readFileSync(p, 'utf8');
fs.writeFileSync(p, src.slice(0, src.indexOf('export const FIT')) + 'export const FIT = ' + JSON.stringify(FIT, null, 2) + ';\n');
console.log('data/fit.js にまとめました');
