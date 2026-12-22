// 必要な画像の一覧を assets/一覧.md に書き出す（仕様書15章）。データを足したら実行し直す。
// 使い方: node tools/assets.mjs
import fs from 'node:fs';
import { IDKS } from '../data/idk.js';
import { HUMANS } from '../data/enemies.js';
import { BUILDINGS } from '../data/buildings.js';
import { FURNITURE, SHOP_FIXTURES } from '../data/furniture.js';
import { ITEMS, EVIDENCE } from '../data/items.js';
import { CHAPTERS } from '../data/stages.js';
import { STORY } from '../data/story.js';

const root = new URL('../assets/', import.meta.url);
const exists = (path) => fs.existsSync(new URL(path, root));
// 1行 = [ファイル, id, 名前, 用途, 推奨の大きさ]
const groups = [];
const group = (title, note, rows) => groups.push({ title, note, rows });

group('IDK（assets/idk/）', `全${IDKS.length}体 × 3形態。透過PNG・正方形・全身・右向き。第1・第2形態は白黒基調＋差し色1色、第3形態は派手な色。`, IDKS.flatMap((y) => y.forms.map((f, i) => [
  `idk/${y.id}_${i + 1}.png`, `${y.id}_${i + 1}`, `${y.name} 第${i + 1}形態「${f.name}」`, `戦闘・街・ホーム・図鑑・育成。${f.look}（差し色 ${y.color}）`, '512×512 透過',
])));
group('人間（assets/human/）', '侵攻の敵。右向きに描く（ゲームでは左右反転して左向きに出す）。ボスは大きく表示される。', HUMANS.map((h) => [`human/${h.id}.png`, h.id, `${h.name}${h.boss ? '（ボス）' : ''}`, `戦闘・図鑑・地図。${h.desc}`, '512×512 透過']));
const parts = (b) => (typeof b.img === 'string' ? [b.img] : (b.img || []).map((p) => p[0]));
const artUse = {};
for (const b of BUILDINGS) for (const name of parts(b)) (artUse[name] ||= []).push(b);
group('建物・置き物（assets/building/）', '街（まっすぐな四角のマス目。1マス48点）に置く。透過PNG・正方形・絵は左右中央で下端そろえ。窓と明かりは黄色（#FFD84A 付近）で描く（昼は水色、夜は明かり、とコードで色を変える）。道・土・池・線路・草地は画像を使わない。', [
  ...Object.entries(artUse).map(([name, bs]) => [`building/${name}.png`, name, bs.map((b) => b.name).join('・'), `街の${bs[0].kind === 'house' ? '家' : bs[0].kind === 'shop' ? (bs[0].facility ? '施設' : '店') : '置き物'}（${bs[0].size}×${bs[0].size}マス）`, '512×512 透過']),
  ['building/train.png', 'train', '電車', '線路の上を走る（右向きに描く。左へ進むときは反転）', '512×512 透過（下半分に車体）'],
]);
group('内装（assets/interior/）', '家・店の中の背景。窓は黄色（#FFD84A 付近）で描く。', [
  ...BUILDINGS.filter((b) => b.kind === 'shop').map((b) => [`interior/${b.id}.png`, b.id, `${b.name}の中`, '店・施設の中（画面いっぱい。IDKの足元は高さの93%、店員は左16%、客は右84%あたりに立つ）', '1280×720']),
  ...BUILDINGS.filter((b) => b.room).map((b) => [`interior/${b.room}.png`, b.room, `${b.name}の部屋`, '家の中（住人の数だけ横に並ぶ。家具と寝床は別の絵を重ねる）', '720×720']),
]);
const likedBy = (id) => IDKS.filter((y) => y.likes.includes(id)).map((y) => y.name);
const MATERIAL = { basic: 'いつでも贈れる', wood: '製材所で作れる', cloth: '仕立て屋で作れる', machine: '工場で作れる' };
group('家具（assets/furniture/）', '家の部屋の絵に重ねる。透過PNG。住人の好みの家具は住んだ日数で増え、ほかは贈り物として置く。', [
  ['furniture/bed.png', 'bed', '寝床', 'どの部屋にもある', '500×124 透過'],
  ['furniture/pillow.png', 'pillow', 'まくら', '寝床の上', '124×56 透過'],
  ['furniture/blanket.png', 'blanket', '掛け布団', '寝ているIDKに掛かる', '340×100 透過'],
  ...FURNITURE.map((f) => [`furniture/${f.id}.png`, f.id, f.name, `${f.place === 'floor' ? '床に置く' : '壁に掛ける'}・${MATERIAL[f.material]}${likedBy(f.id).length ? `・${likedBy(f.id).join('と')}の好み` : ''}`, `${Math.round(f.w * 2.6)}×${Math.round(f.h * 2.6)} 透過`]),
  ...Object.entries(SHOP_FIXTURES).map(([id, f]) => [`furniture/${id}.png`, id, f.name, '店の設備（内装の絵が無い店でだけ使う仮の設備。内装の絵があれば不要）', `${f.w * 2}×${f.h * 2} 透過`]),
]);
group('道具・好物・証拠（assets/item/）', '戦闘のボタン、店、育成、結果などに出る小さな絵。透過PNG。', [
  ...ITEMS.map((i) => [`item/${i.id}.png`, i.id, i.name, `${IDKS.some((y) => y.food === i.id) ? `好物（${IDKS.filter((y) => y.food === i.id).map((y) => y.name).join('・')}）` : '道具'}。${i.desc}`, '128×128 透過']),
  ...EVIDENCE.map((e) => [`item/${e.id}.png`, e.id, e.name, '証拠（第3形態への形態変化に使う）', '128×128 透過']),
]);
group('朧車（assets/car/）', '戦闘の自陣、ホーム、調査の地図に出る。', [['car/car.png', 'car', '朧車', '顔のついた牛車。右向き', '360×260 透過']]);
group('背景（assets/bg/）', '戦闘の背景。下の操作欄をのぞいた部分に表示される。地面は下から約90pxの位置。IDKは白、人間は暗い灰色なので、中間の明るさで描く。', [
  ...CHAPTERS.map((c) => [`bg/${c.bg}.png`, c.bg, `第${c.n}章「${c.name}」`, '侵攻の戦闘の背景', '1280×528']),
  ...IDKS.map((y) => [`bg/${y.id}.png`, y.id, `${y.name}の現場`, '腕試しの戦闘の背景', '1280×528']),
]);
group('紙芝居（assets/story/）', '文章の上に出る1枚絵。', Object.entries(STORY).flatMap(([key, slides]) => slides.map((s) => [`story/${s.image}.png`, s.image, key === 'opening' ? '冒頭' : key === 'ending' ? '結末' : key.replace('ch', '第').replace('_start', '章のはじめ').replace('_end', '章のおわり'), s.lines.join('').slice(0, 36) + '…', '1800×840'])));

const L = ['# 必要な画像の一覧', '', 'このファイルは `node tools/assets.mjs` が自動で書き出す。手で書き換えない。',
  '画像が無いものは仮の絵（色付きの図形＋名前の文字）で表示される。同じ名前のPNGを置けば、いつでも切り替わる（コードは触らなくてよい）。', ''];
const all = groups.flatMap((g) => g.rows);
const missing = all.filter((r) => !exists(r[0]));
L.push(`全 ${all.length} 件のうち、あるもの ${all.length - missing.length} 件・まだ無いもの ${missing.length} 件。`, '');
L.push('# 1. まだ足りない画像', '');
for (const g of groups) {
  const rows = g.rows.filter((r) => !exists(r[0]));
  if (!rows.length) continue;
  L.push(`## ${g.title}（あと ${rows.length} 件）`, '', g.note, '', '| id | 名前 | 用途 | 推奨の大きさ | 置く場所 |', '|---|---|---|---|---|');
  for (const [file, id, name, use, size] of rows) L.push(`| ${id} | ${name} | ${use} | ${size} | assets/${file} |`);
  L.push('');
}
L.push('# 2. すでにある画像', '');
for (const g of groups) {
  const rows = g.rows.filter((r) => exists(r[0]));
  if (!rows.length) continue;
  L.push(`## ${g.title}（${rows.length} 件）`, '', '| id | 名前 | 用途 | 推奨の大きさ |', '|---|---|---|---|');
  for (const [, id, name, use, size] of rows) L.push(`| ${id} | ${name} | ${use} | ${size} |`);
  L.push('');
}
// どの設置物にも使っていない画像（置いてあるだけ）
const used = new Set(all.map((r) => r[0]));
const extra = [];
for (const dir of fs.readdirSync(root)) {
  if (dir.includes('.')) continue; // フォルダだけを見る
  const d = new URL(`${dir}/`, root);
  for (const f of fs.readdirSync(d)) if (f.endsWith('.png') && !used.has(`${dir}/${f}`)) extra.push(`assets/${dir}/${f}`);
}
if (extra.length) L.push('# 3. 置いてあるが、いまは使っていない画像', '', ...extra.map((f) => `- ${f}`), '');

fs.writeFileSync(new URL('一覧.md', root), L.join('\n') + '\n');
console.log(`assets/一覧.md に書き出しました（全${all.length}件・まだ無いもの${missing.length}件）`);
