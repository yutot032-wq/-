// tools/balance.mjs --pick で分けて数えた採用時勝率を足し合わせ、同じコスト帯の中でIDKの強さの補正（data/fit.js の idk）を寄せる。
// 使い方: node tools/pickmerge.mjs ファイル1.json …   [--dry] で、書きかえずに開きだけ出す
import fs from 'node:fs';
import { FIT } from '../data/fit.js';
import { COST_BANDS, IDK_BY_ID } from '../data/idk.js';
const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const dry = process.argv.includes('--dry');
const rec = {};
for (const f of files) for (const [id, r] of Object.entries(JSON.parse(fs.readFileSync(f, 'utf8')))) { const t = (rec[id] ||= { n: 0, w: 0, e: 0 }); t.n += r.n; t.w += r.w; t.e += r.e; }
const diff = (id) => (rec[id] ? (rec[id].w - rec[id].e) / rec[id].n : 0);
for (const band of COST_BANDS) {
  const d = band.ids.map(diff);
  const mean = d.reduce((a, c) => a + c, 0) / d.length;
  console.log(`${band.name}: 開き ${Math.round((Math.max(...d) - Math.min(...d)) * 100)}ポイント  ` + band.ids.map((id, i) => `${IDK_BY_ID[id].name} ${d[i] >= 0 ? '+' : ''}${Math.round(d[i] * 100)}`).join(' / '));
  if (!dry) band.ids.forEach((id, i) => { const cur = FIT.idk[id] ?? 1; FIT.idk[id] = Math.round(Math.max(0.5, Math.min(2.4, cur * (1 - (d[i] - mean) * 0.9))) * 100) / 100; });
}
if (!dry) {
  const p = new URL('../data/fit.js', import.meta.url);
  const src = fs.readFileSync(p, 'utf8');
  fs.writeFileSync(p, src.slice(0, src.indexOf('export const FIT')) + 'export const FIT = ' + JSON.stringify(FIT, null, 2) + ';\n');
  console.log('data/fit.js の idk を書きかえました');
}
