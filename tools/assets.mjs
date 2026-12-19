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
const has = (path) => (fs.existsSync(new URL(path, root)) ? 'あり' : '—');
const L = [];
const table = (title, note, rows) => {
  L.push(`## ${title}`, '', note, '', '| ファイル | 用途 | 推奨サイズ | いま |', '|---|---|---|---|');
  for (const [file, use, size] of rows) L.push(`| ${file} | ${use} | ${size} | ${has(file)} |`);
  L.push('');
};

L.push('# 必要な画像の一覧', '', 'このファイルは `node tools/assets.mjs` が自動で書き出す。手で書き換えない。',
  '画像が無いものは仮の絵（色付きの図形＋名前の文字）で表示される。「いま」の列が「あり」のものは差し替え済み。', '',
  '共通の決まり: キャラは透過PNG・正方形・全身・右向き（左向きは反転して表示）。動きはコード側で付けるので、コマ割りは不要。',
  '色の決まり: IDKの第1・第2形態は白黒基調＋差し色1色まで。第3形態（真の姿）は派手な色・光る表現を解禁。', '');

table('IDK（assets/idk/）', `全${IDKS.length}体 × 3形態。`, IDKS.flatMap((y) => y.forms.map((f, i) => [
  `idk/${y.id}_${i + 1}.png`, `${y.name} 第${i + 1}形態「${f.name}」: ${f.look}（差し色 ${y.color}）`, '512×512 透過',
])));
table('人間（assets/human/）', '侵攻の敵。ボスは大きく表示される。', HUMANS.map((h) => [`human/${h.id}.png`, `${h.name}${h.boss ? '（ボス）' : ''}: ${h.desc}`, '512×512 透過']));
table('建物（assets/building/）', '斜め見下ろしのマス（横96×縦48のひし形）に、下の角を合わせて置かれる。地面に敷くもの（道・池・草むら）はひし形そのもの。',
  BUILDINGS.map((b) => [`building/${b.id}.png`, `${b.name}`, b.kind === 'ground' ? '192×96 透過（ひし形）' : '192×240 透過（下端がマスの手前の角）']));
table('家具と店の設備（assets/furniture/）', '家・店の中（横からの断面図）に置かれる。寝床は家だけにあり、店には店の種類ごとの設備が置かれる。', [
  ['furniture/bed.png', '寝床（どの家にもある）', '480×120 透過'],
  ['furniture/pillow.png', 'まくら', '120×52 透過'],
  ['furniture/blanket.png', 'ふとん（寝ているときに掛かる）', '320×88 透過'],
  ...FURNITURE.map((f) => [`furniture/${f.id}.png`, `家の家具: ${f.name}（${f.place === 'floor' ? '床' : '壁'}）`, `${f.w * 2}×${f.h * 2} 透過`]),
  ...Object.entries(SHOP_FIXTURES).map(([id, f]) => [`furniture/${id}.png`, `店の設備: ${f.name}`, `${f.w * 2}×${f.h * 2} 透過`]),
]);
table('道具・好物・証拠（assets/item/）', '戦闘のボタン、店、育成、結果などに出る小さな絵。', [
  ...ITEMS.map((i) => [`item/${i.id}.png`, `${i.name}: ${i.desc}`, '128×128 透過']),
  ...EVIDENCE.map((e) => [`item/${e.id}.png`, `証拠「${e.name}」`, '128×128 透過']),
]);
table('内装（assets/interior/）', '家・店の中の背景。店は建物のidと同じ名前。家の部屋は room_house / room_house_b / room_old_house。', [...BUILDINGS.filter((b) => b.kind === 'shop').map((b) => [`interior/${b.id}.png`, `${b.name}の中`, '横長（約16:9）']), ['interior/room_house.png', '家の部屋（1つ目）', '正方形くらい'], ['interior/room_house_b.png', '家の部屋（2つ目。部屋ごとに交互に使う）', '正方形くらい'], ['interior/room_old_house.png', '古い家の部屋', '正方形くらい']]);
table('背景（assets/bg/）', '戦闘の背景。下の操作欄をのぞいた部分に表示される。地面は下から約90pxの位置。', [
  ...CHAPTERS.map((c) => [`bg/${c.bg}.png`, `侵攻 第${c.n}章「${c.name}」`, '1280×528']),
  ...IDKS.map((y) => [`bg/${y.id}.png`, `腕試し「${y.name}」の現場`, '1280×528']),
]);
table('朧車（assets/car/）', '戦闘の自陣、ホーム、調査の地図に出る。', [['car/car.png', '朧車（顔のついた牛車。右向き）', '360×260 透過']]);
table('紙芝居（assets/story/）', '文章の上に出る1枚絵。', Object.values(STORY).flat().map((s) => [`story/${s.image}.png`, s.text.slice(0, 40) + '…', '1800×840']));

fs.writeFileSync(new URL('一覧.md', root), L.join('\n') + '\n');
console.log(`assets/一覧.md に書き出しました（${L.filter((l) => l.startsWith('| ') && !l.startsWith('| ファイル') && !l.startsWith('|---')).length}件）`);
