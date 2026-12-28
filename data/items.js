// 道具・好物・証拠。数値はすべて仮値。
// tool: true … 戦闘で使える道具（編成で朧車に積める）
// invasion … 侵攻で使ったときの効果。足止めだけ（仕様書14章）。ids=効く人間の種類（省略で全種類）/ radius=先頭の敵からの範囲 / count=先頭から何体 / duration=秒
// food: true … だれかの好物
// time … 店で1個作るのにかかる秒数（得意な店員のとき。店員が勤務している時間だけ進む。店員がいない店は、ゆっくり作る）
//        道具は、どれも180秒（追加仕様08: 今までの半分以下にした）
import { TEMP_NAMES } from './names.js';

export const ITEMS = [
  { id: 'bone_meat', name: '骨つき肉', tool: true, invasion: { ids: ['ryoken'], duration: 6, text: '猟犬が骨つき肉に夢中' }, food: true, time: 180, color: '#c97b5a', desc: '人面犬が立ち止まる。人面犬の好物でもある。' },
  { id: 'cucumber', name: 'きゅうり', tool: true, invasion: { ids: ['murabito'], duration: 4, text: '村人がきゅうりに見とれている' }, food: true, time: 180, color: '#6fbf73', desc: '河童の気を引ける。河童の好物でもある。' },
  { id: 'candy', name: 'お菓子', tool: true, invasion: { ids: ['kisha'], duration: 5, text: '記者がお菓子を取材している' }, time: 180, color: '#f0a6c8', desc: '座敷わらしが喜ぶ。' },
  { id: 'pomade', name: 'ポマード', tool: true, invasion: { ids: ['kidotai'], duration: 4, text: '機動隊員がすべって転んだ' }, time: 180, color: '#d8d2b0', desc: '口裂け女が怯む。' },
  { id: 'flashlight', name: '懐中電灯', tool: true, invasion: { count: 1, duration: 4, text: '先頭の敵が目をくらませた' }, time: 180, color: '#f3e36a', desc: '花子さんが怯む。' },
  { id: 'sake', name: '地酒', tool: true, invasion: { ids: ['heishi'], duration: 5, text: '兵士が一杯やっている' }, food: true, time: 180, color: '#9fc7e8', desc: 'ツチノコが酔って眠る。ツチノコの好物でもある。' },
  { id: 'decoy', name: 'おとり人形', tool: true, invasion: { radius: 200, duration: 3, text: '人形に気を取られている' }, time: 180, color: '#c9a0e0', desc: 'チュパカブラが食いつく。' },
  { id: 'sonic', name: '音波装置', tool: true, invasion: { ids: ['robo'], duration: 6, text: '捕獲ロボが誤作動した' }, time: 180, color: '#7fd0d0', desc: 'ネッシーが水面に浮上する。' },
  { id: 'camera', name: 'カメラ', tool: true, invasion: { radius: 300, duration: 2.5, text: '閃光で目がくらんだ' }, time: 180, color: '#8a8a9a', desc: '腕試しでボスを撮ると証拠の「写真」が手に入る。侵攻では閃光で人間を足止め。' },
  { id: 'azuki_rice', name: '小豆飯', food: true, time: 600, color: '#b0606a', desc: '座敷わらしの好物。' },
  { id: 'bekko_ame', name: 'べっこう飴', food: true, time: 600, color: '#e8b040', desc: '口裂け女の好物。' },
  { id: 'tanmono', name: '上等な反物', food: true, time: 840, color: '#e8e0f0', desc: '一反木綿の好物（食べるわけではない）。' },
  { id: 'ohajiki', name: 'おはじき', food: true, time: 600, color: '#70b0e0', desc: '花子さんの好物（食べるわけではない）。' },
  { id: 'tomato_juice', name: 'トマトジュース', food: true, time: 600, color: '#e05a4a', desc: 'チュパカブラの好物。' },
  { id: 'apple', name: 'りんご', food: true, time: 600, color: '#e0404a', desc: 'ビッグフットの好物。' },
  { id: 'salmon', name: '鮭', food: true, time: 840, color: '#f09080', desc: 'ネッシーの好物。' },
  // 追加仕様02の好物（名前が仮のIDKは data/names.js を見る）
  { id: 'hoshigaki', name: '干し柿', food: true, time: 600, color: '#e08a3a', desc: 'ターボババアの好物。' },
  { id: 'can_coffee', name: '缶コーヒー', food: true, time: 600, color: '#8a5a3a', desc: `${TEMP_NAMES.suit_gaikotsu.name}の好物。` },
  { id: 'sasami', name: 'ささみ', food: true, time: 600, color: '#f0c8b8', desc: `${TEMP_NAMES.kinniku_neko.name}の好物。` },
  { id: 'oyatsu_can', name: 'おやつ缶', food: true, time: 720, color: '#f0c040', desc: `${TEMP_NAMES.nekoinu.name}の好物。2匹で分ける。` },
  { id: 'hot_milk', name: 'ホットミルク', food: true, time: 600, color: '#f4efe6', desc: '夢の男の好物。' },
  // 追加仕様05の好物（10体ぶん。作る店は data/buildings.js の products）
  { id: 'milk', name: 'ミルク', food: true, time: 600, color: '#f4f1ea', desc: '赤ちびの好物。' },
  { id: 'cotton_candy', name: 'わたあめ', food: true, time: 600, color: '#f4c8dc', desc: 'スカイフィッシュの好物。雲に似ているから、らしい。' },
  { id: 'ramune', name: 'ラムネ', food: true, time: 600, color: '#9fd8e0', desc: '妖怪っずの好物。4人で1本ずつ。' },
  { id: 'shiratama', name: '白玉', food: true, time: 600, color: '#f2efe6', desc: '雪女の好物。冷たいまま食べる。' },
  { id: 'onigiri', name: 'おにぎり', food: true, time: 600, color: '#e8e4d8', desc: 'ハンドの好物。にぎるのも得意。' },
  { id: 'wax', name: 'つや出しワックス', food: true, time: 720, color: '#e8d24a', desc: 'ドールの好物（食べるわけではない）。' },
  { id: 'kakigori', name: 'かき氷', food: true, time: 600, color: '#bfe4f0', desc: 'イエティの好物。' },
  { id: 'soba', name: 'そば', food: true, time: 720, color: '#b8a888', desc: '天狗の好物。' },
  { id: 'honey', name: 'はちみつ', food: true, time: 720, color: '#e8a830', desc: 'モスマンの好物。' },
  { id: 'oil_can', name: 'オイル缶', food: true, time: 840, color: '#6a7a8a', desc: 'メガの好物（食べるわけではない）。' },
  // 追加仕様06の好物（9つ。ドッペルゲンガーは同居人と同じ好物なので、品物は無い）と、新しい道具「油あげ」
  { id: 'mugicha', name: '麦茶', food: true, time: 600, color: '#b87a3a', desc: '小さいおじさんの好物。5人で順番に飲む。' },
  { id: 'karasen', name: '激辛せんべい', food: true, time: 600, color: '#c8402f', desc: '天邪鬼の好物。「からくない」と言いながら食べる。' },
  { id: 'new_book', name: '新しい本', food: true, time: 840, color: '#5a7ab8', desc: '二宮金次郎像の好物（食べるわけではない）。' },
  { id: 'umeboshi', name: '梅干し', food: true, time: 600, color: '#c8483e', desc: 'すっぱいの好物。' },
  { id: 'hoshiniku', name: '干し肉', food: true, time: 720, color: '#8a4a3a', desc: '土蜘蛛の好物。糸でつるして、ゆっくり食べる。' },
  { id: 'aburaage', name: '油あげ', tool: true, invasion: { ids: ['ryoshi'], duration: 5, text: '猟師が油あげで狐をさがしている' }, food: true, time: 180, color: '#e0b050', desc: '九尾の狐が気を取られる。九尾の狐の好物でもある。' },
  { id: 'bin_gyunyu', name: 'びんの牛乳', food: true, time: 600, color: '#f4f1ea', desc: 'がしゃどくろの好物。骨にいい。' },
  { id: 'konbu', name: '昆布', food: true, time: 720, color: '#3f5a3a', desc: 'クラーケンの好物。' },
  { id: 'bean_can', name: '豆の缶詰', food: true, time: 720, color: '#c86a3a', desc: 'ハッピーの好物。缶ごと温める。' },
  // 追加仕様07の好物（5つ）。笹だんごは、ポンダの腕試しの道具でもある
  { id: 'carrot_cake', name: 'にんじんケーキ', food: true, time: 720, color: '#e8964a', desc: 'バニーマンの好物。にんじんの所から食べる。' },
  { id: 'sasa_dango', name: '笹だんご', tool: true, invasion: { ids: ['kagakusha'], duration: 5, text: '科学者が笹だんごを調べている' }, food: true, time: 180, color: '#6aa85a', desc: 'ポンダが食べるのに夢中になる。ポンダの好物でもある。' },
  { id: 'pearl_candy', name: '真珠のあめ', food: true, time: 720, color: '#e8e4f0', desc: 'クリティカル人魚の好物。当たりが入っているかは、運しだい。' },
  { id: 'glow_jelly', name: '光るゼリー', food: true, time: 720, color: '#b8f08a', desc: '宇宙人の好物。暗い所で、ぼんやり光る。' },
  { id: 'pepper_meat', name: '黒こしょうの肉', food: true, time: 840, color: '#6a4a3a', desc: '漆黒ライオンの好物。王の食事、らしい。' },
];
export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

// 証拠（5種）。調査で手に入り、第3形態「真の姿」に使う。
export const EVIDENCE = [
  { id: 'photo', name: '写真', color: '#d0d0d8' },
  { id: 'footprint', name: '足跡', color: '#b09070' },
  { id: 'hair', name: '抜け毛・うろこ', color: '#90b080' },
  { id: 'recording', name: '録音', color: '#8090c0' },
  { id: 'tail', name: '尾ひれ', color: '#e0a0c0' },
];
export const EVIDENCE_BY_ID = Object.fromEntries(EVIDENCE.map((e) => [e.id, e]));
