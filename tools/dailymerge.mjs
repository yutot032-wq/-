// tools/dailytest.mjs --part で分けて合わせた補正を、data/dailyFit.js にまとめる（前の補正は捨てて、まるごと置きかえる）。使い方: node tools/dailymerge.mjs ファイル1.json …
import fs from 'node:fs';
const all = {};
for (const f of process.argv.slice(2)) Object.assign(all, JSON.parse(fs.readFileSync(f, 'utf8')));
const sorted = Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1)));
fs.writeFileSync(new URL('../data/dailyFit.js', import.meta.url), `// 今日のうわさの、条件ごとの強さの補正（tools/dailytest.mjs --fit が書き出す）。
// 名前は「相手:条件:レベルの帯（0=Lv9まで / 1=Lv10〜33 / 2=Lv34から）」。値は、相手の体力と攻撃にかかる倍率。
// 載っていない組み合わせは、その帯では出ない（勝率を 50〜70% に合わせられなかったもの）。
export const DAILY_FIT = ${JSON.stringify(sorted, null, 2)};
`);
console.log(`${Object.keys(sorted).length}件を data/dailyFit.js にまとめました`);
