// index.html に、ゲーム本体のファイルの先読み（modulepreload）を書きこむ。
// ファイルを足したり消したりしたら回す: node tools/preload.mjs
// これが無いと、ブラウザは「読んだファイルが次に何を読むか」を1段ずつたどるので、はじめの読みこみが遅くなる。
// 立体の街（js/town3d、vendor、data/models3d）は、街を開いたときに読むので、ここには入れない。
import fs from 'node:fs';
import path from 'node:path';
const root = new URL('..', import.meta.url).pathname;
const seen = new Set();
const walk = (file) => {
  if (seen.has(file)) return;
  seen.add(file);
  const src = fs.readFileSync(path.join(root, file), 'utf8');
  for (const m of src.matchAll(/^import\s[^'"]*['"](\.[^'"]+)['"]/gm)) walk(path.normalize(path.join(path.dirname(file), m[1])));
};
walk('js/main.js');
const list = [...seen].filter((f) => f !== 'js/main.js').sort();
const block = `<!-- 先読み（node tools/preload.mjs が書く。手で直さない） -->\n${list.map((f) => `<link rel="modulepreload" href="${f}">`).join('\n')}\n<!-- 先読みここまで -->`;
const p = path.join(root, 'index.html');
let html = fs.readFileSync(p, 'utf8');
html = /<!-- 先読み（/.test(html) ? html.replace(/<!-- 先読み（[\s\S]*?<!-- 先読みここまで -->/, block) : html.replace('<title>', `${block}\n<title>`);
fs.writeFileSync(p, html);
console.log(`index.html に ${list.length}個の先読みを書いた`);
