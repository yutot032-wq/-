// 攻撃の動きと絵の表（追加仕様08 P5）。どれも見た目だけで、戦闘の計算には使わない。
// 絵は1体につき1枚のままなので、動きと攻撃の絵はコードで描く（部品は js/battleFx.js の PARTS、動きは js/battleMotion.js）。
//
// walk … 歩き方: hop=はねる / stomp=のしのし / slide=すべる / float=ふわふわ浮く / roll=転がる
// fx …… 攻撃の絵。[部品, 場所, 細かい指定] を並べる（上から順に重ねて描く）
//   場所: hit=相手の体 / self=自分の体 / fly=自分から相手へ飛ぶ / gnd=相手の足もと / gself=自分の足もと / line=自分から相手への線 / drop=相手の頭上
//   指定: c・c2=色 / s=大きさ / t0・t1=出ている間（攻撃の絵ぜんたいを0〜1として） / n=数 / arc=山なりの高さ / when=出す条件 / x=1 は画質「軽い」で省く
//   when: a0・a1=交互の表と裏 / s0〜s3=連続攻撃の何発目 / big=n回に1回の大きな一発 / flurry=連打 / behind=背後から / dive=急降下 / slam=大技
//         crit=超ダメージ / night=夜の姿（走れる像） / day=昼の姿 / full=尾がそろった
// f3・f4 … その形態から先の絵（無ければ fx を使う）

const FIRE = { c: '#ff7a3a', c2: '#ffe37a' };
const BLUE_FIRE = { c: '#3a8aff', c2: '#bfe6ff' };
const GREEN_FIRE = { c: '#4ac84a', c2: '#d8ffb0' };
const BLACK_FIRE = { c: '#17111f', c2: '#6a3aa8', edge: '#c9a0ff' };

export const IDK_FX = {
  // ---- はじめの10体 ----
  jinmenken: { walk: 'hop', label: 'かみつきの歯形', fx: [['teeth', 'hit', { s: 36 }], ['ring', 'hit', { t0: 0.25, s: 30, c: '#ffffff', x: 1 }]] },
  kappa: { walk: 'stomp', label: '張り手と水しぶき', fx: [['palm', 'hit', { s: 40, c: '#7ac86a' }], ['splash', 'hit', { t0: 0.12, s: 38 }], ['ring', 'hit', { t0: 0.1, s: 34, c: '#bfeaff', x: 1 }]] },
  zashiki: { walk: 'hop', label: 'お手玉', fx: [['ball', 'fly', { t1: 0.5, arc: 70, s: 34, c: '#e0483a', c2: '#fff2c0', line: 1, n: 2, gap: 0.16 }], ['star', 'hit', { t0: 0.5, s: 30, c: '#ffd35c' }]] },
  kuchisake: { walk: 'slide', label: '大きなハサミの弧', fx: [['scissors', 'hit', { s: 34 }], ['slash', 'hit', { t0: 0.18, s: 46, c: '#ff5a6a' }]] },
  ittan: { walk: 'float', label: '布が巻きつく', fx: [['cloth', 'line', { s: 30 }], ['swirl', 'hit', { t0: 0.3, s: 30, x: 1 }]] },
  hanako: { walk: 'float', label: '地面から白い手', fx: [['ghand', 'gnd', { s: 26 }], ['ring', 'gnd', { s: 34, flat: 1, c: '#f1e6ea' }], ['petals', 'hit', { t0: 0.3, s: 30, c: '#ffd0e0', x: 1 }]] },
  tsuchinoko: { walk: 'roll', label: '着地の衝撃の輪', fx: [['ring', 'gnd', { s: 70, flat: 1, w: 9 }], ['rock', 'gnd', { s: 34 }], ['dust', 'gnd', { s: 40, x: 1 }]] },
  chupacabra: { walk: 'hop', label: '赤い牙の跡', fx: [['fangs', 'hit', { s: 38 }], ['claws', 'hit', { t0: 0.3, s: 30, c: '#ff5a6a', x: 1 }]] },
  bigfoot: { walk: 'stomp', label: '大きな足あとの衝撃', fx: [['foot', 'gnd', { s: 46 }], ['ring', 'gnd', { t0: 0.1, s: 76, flat: 1, w: 9 }], ['rock', 'gnd', { t0: 0.1, s: 36, x: 1 }]] },
  nessie: { walk: 'slide', label: '首の振り下ろしと大波', fx: [['slash', 'hit', { s: 62, c: '#7ac8f0', rot: 0.5 }], ['tidal', 'gnd', { t0: 0.12, s: 52 }], ['splash', 'gnd', { t0: 0.3, s: 46, x: 1 }]] },
  // ---- 追加の5体 ----
  yumeotoko: { walk: 'float', label: '眠りの泡と羊', fx: [['bubbles', 'fly', { t1: 0.55, s: 26, c: 'rgba(190,220,255,0.75)', c2: '#5a78b8', n: 3 }], ['sheep', 'hit', { t0: 0.35, s: 34 }]] },
  turbo_baba: { walk: 'slide', label: '残像と土けむり', fx: [['after', 'self', { s: 40 }], ['dust', 'gself', { s: 44 }], ['slash', 'hit', { s: 40, c: '#fff6d8' }]] },
  kinniku_neko: { walk: 'stomp', label: '緑の炎のこぶし', fx: [['fist', 'hit', { s: 44, c: '#8ae86a' }], ['flame', 'hit', { t0: 0.1, s: 40, ...GREEN_FIRE }], ['ring', 'hit', { t0: 0.15, s: 40, c: '#b8ff8a', x: 1 }]] },
  suit_gaikotsu: { walk: 'stomp', label: '名刺を投げる・ひじ打ち', fx: [['paper', 'fly', { when: 'a0', t1: 0.45, s: 34, card: 1, c2: '#1d1826', n: 2, gap: 0.14 }], ['ring', 'hit', { when: 'a0', t0: 0.45, s: 28, c: '#ffffff' }], ['slash', 'hit', { when: 'a1', s: 38, c: '#f1ecd9', up: 1 }], ['star', 'hit', { when: 'a1', t0: 0.15, s: 30 }]] },
  nekoinu: { walk: 'hop', label: '青い炎と黄色い雷が交互', fx: [['flame', 'fly', { when: 'a0', t1: 0.5, s: 26, n: 1, ...BLUE_FIRE }], ['flame', 'hit', { when: 'a0', t0: 0.45, s: 40, ...BLUE_FIRE }], ['bolt', 'line', { when: 'a1', s: 30, line: 1, c: '#ffe23a' }], ['bolt', 'hit', { when: 'a1', t0: 0.1, s: 26, c: '#ffe23a' }], ['star', 'hit', { when: 'a1', t0: 0.15, s: 28, x: 1 }]] },
  // ---- 追加の10体（第2弾）----
  akachibi: { walk: 'hop', label: '金棒の大振り', fx: [['weapon', 'hit', { kind: 'club', s: 34, c: '#3a3038' }], ['ring', 'hit', { t0: 0.3, s: 36 }], ['star', 'hit', { when: 'crit', t0: 0.3, s: 46, n: 5 }]] },
  sky_fish: { walk: 'float', label: 'すり抜ける光の線', fx: [['lightline', 'line', { s: 30, c: '#bff4ff' }], ['star', 'hit', { t0: 0.2, s: 24, n: 2, c: '#dffaff', x: 1 }]] },
  yokaiz: { walk: 'hop', label: '4人が順に、4発目は全員でとびかかる', fx: [['slash', 'hit', { when: 's0', s: 38, c: '#ff6a5a' }], ['fist', 'hit', { when: 's1', s: 36, c: '#6ab8ff' }], ['slash', 'hit', { when: 's2', s: 38, c: '#7ad86a', up: 1 }], ['gang', 'hit', { when: 's3', s: 40 }], ['ring', 'hit', { when: 's3', t0: 0.35, s: 56, w: 9 }], ['star', 'hit', { when: 's3', t0: 0.35, s: 46, n: 4 }]] },
  yukionna: { walk: 'float', label: '吹雪と氷の柱', fx: [['blizzard', 'line', { s: 30 }], ['icepillar', 'gnd', { t0: 0.3, s: 30 }], ['ice', 'hit', { t0: 0.4, s: 34, x: 1 }]] },
  hand: { walk: 'float', label: '巨大な手が上から落ちる', fx: [['bighand', 'gnd', { s: 40 }], ['ring', 'gnd', { t0: 0.3, s: 70, flat: 1, w: 8 }], ['dust', 'gnd', { t0: 0.3, s: 40, x: 1 }]] },
  doll: { walk: 'slide', label: '丸い弾の連射、爆弾は大きな煙', fx: [['ball', 'fly', { t1: 0.42, s: 24, c: '#ffd35c', c2: '#ffffff', n: 3, gap: 0.14 }], ['ring', 'hit', { t0: 0.4, s: 24, c: '#ffe9a0', plain: 1 }], ['smoke', 'hit', { when: 'big', t0: 0.3, s: 70, core: '#ff9a3a' }], ['ring', 'gnd', { when: 'big', t0: 0.3, s: 110, flat: 1, w: 10 }]] },
  yeti: { walk: 'stomp', label: '雪玉と氷のかけら', fx: [['ball', 'fly', { t1: 0.45, arc: 40, s: 46, c: '#f4fbff', c2: '#ffffff', line: 1 }], ['ice', 'hit', { t0: 0.42, s: 40 }], ['ring', 'hit', { t0: 0.42, s: 34, c: '#dff6ff', x: 1 }]] },
  tengu: { walk: 'hop', label: 'うちわの風の渦', fx: [['fan', 'self', { s: 34 }], ['swirl', 'hit', { t0: 0.12, s: 56, w: 4, rise: 1 }], ['petals', 'hit', { t0: 0.2, s: 44, c: '#8ad88a', x: 1 }]] },
  mothman: { walk: 'float', label: '急降下の風と鱗粉', fx: [['swirl', 'hit', { s: 40 }], ['petals', 'hit', { s: 40, c: '#ffe08a' }], ['claws', 'hit', { s: 30, c: '#ff8a6a', x: 1 }], ['swirl', 'hit', { when: 'dive', s: 70, w: 5, rise: 1 }], ['ring', 'gnd', { when: 'dive', t0: 0.1, s: 90, flat: 1, w: 9 }]] },
  mega: { walk: 'stomp', label: '重力の輪で地面がへこむ', fx: [['gravity', 'gnd', { s: 44 }], ['ring', 'hit', { t0: 0.35, s: 34, c: '#c9a0ff', x: 1 }]] },
  // ---- 追加の10体（第3弾）----
  ojisan: { walk: 'hop', label: '5人がいっせいにぽかぽか', fx: [['poka', 'hit', { s: 34, n: 5 }]] },
  amanojaku: { walk: 'hop', label: '逆立ちのけり', fx: [['slash', 'hit', { s: 44, c: '#ffb04a', up: 1 }], ['star', 'hit', { t0: 0.18, s: 32 }]] },
  kinjiro: { walk: 'stomp', label: '本でたたく、夜は走って体当たり', fx: [['weapon', 'hit', { when: 'day', kind: 'book', s: 36, c: '#7a5230' }], ['star', 'hit', { when: 'day', t0: 0.3, s: 30 }], ['after', 'self', { when: 'night', s: 44, c: 'rgba(180,200,220,0.5)' }], ['ring', 'hit', { when: 'night', t0: 0.1, s: 50, w: 8 }], ['rock', 'gnd', { when: 'night', t0: 0.1, s: 30, x: 1 }]] },
  suppai: { walk: 'hop', label: 'ナイフの弧、5連のこぶし', fx: [['weapon', 'hit', { kind: 'knife', s: 26, c: '#e8e8f0' }], ['slash', 'hit', { t0: 0.1, s: 40, c: '#f4ff8a' }], ['poka', 'hit', { when: 'flurry', t0: 0.2, s: 44, n: 5, c: '#ffd0a0' }]] },
  tsuchigumo: { walk: 'slide', label: '糸と巣', fx: [['thread', 'line', { s: 30 }], ['web', 'hit', { t0: 0.3, s: 34 }]] },
  kyubi: { walk: 'hop', label: '狐火（尾の数だけ）', fx: [['foxfire', 'fly', { t1: 0.55, s: 22 }], ['flame', 'hit', { t0: 0.5, s: 38, ...FIRE }], ['ring', 'gnd', { when: 'full', t0: 0.5, s: 80, flat: 1, c: '#ffb04a' }]] },
  gashadokuro: { walk: 'stomp', label: '骨の手で地面をたたく', fx: [['bighand', 'gnd', { s: 46, c: '#f1ecd9', c2: '#5a5448' }], ['rock', 'gnd', { t0: 0.3, s: 40 }], ['bone', 'hit', { t0: 0.3, s: 30, x: 1 }], ['ring', 'gnd', { t0: 0.3, s: 80, flat: 1, w: 9 }]] },
  kraken: { walk: 'slide', label: '地面から触手', fx: [['splash', 'gnd', { s: 40, c: '#7fd0d0' }], ['ring', 'gnd', { s: 54, flat: 1, c: '#bfeaea' }]] },
  doppel: { walk: 'slide', label: '影がのびる', fx: [['shadow', 'line', { s: 34 }], ['claws', 'hit', { t0: 0.3, s: 34, c: '#8a6ac8' }]] },
  happy: { walk: 'hop', label: '二丁の弾と帽子の小人の光線', fx: [['ball', 'fly', { t1: 0.4, s: 22, c: '#ffd35c', c2: '#ffffff', n: 2, gap: 0.1, sp: 14 }], ['ring', 'hit', { t0: 0.38, s: 26, plain: 1 }], ['beam', 'line', { t0: 0.3, s: 30, from: 'hat', c: '#9dffb0', w: 5 }]] },
  // ---- 追加の5体（第4弾）----
  bunnyman: { walk: 'hop', label: 'とびこえて背後から斧（第4は杵）', fx: [['arcover', 'hit', { when: 'behind', s: 40 }], ['weapon', 'hit', { kind: 'axe', s: 34, c: '#c8ccd8' }], ['slash', 'hit', { t0: 0.25, s: 40, c: '#ff8a8a', x: 1 }]],
    f4: [['arcover', 'hit', { when: 'behind', s: 40 }], ['weapon', 'hit', { kind: 'kine', s: 36, c: '#c9a070' }], ['smoke', 'gnd', { t0: 0.3, s: 34, c: '#ffffff' }], ['ring', 'gnd', { t0: 0.3, s: 60, flat: 1 }]] },
  ponda: { walk: 'roll', label: '毒の泡と笹', fx: [['leaf', 'hit', { s: 34 }], ['bubbles', 'hit', { t0: 0.1, s: 36 }]] },
  ningyo: { walk: 'float', label: '貝がら・骨のやり', fx: [['shell', 'fly', { t1: 0.5, arc: 30, s: 36 }], ['splash', 'hit', { t0: 0.48, s: 30 }], ['star', 'hit', { when: 'crit', t0: 0.48, s: 48, n: 5 }]],
    f3: [['spear', 'fly', { t1: 0.4, s: 40 }], ['splash', 'hit', { t0: 0.38, s: 30 }], ['ring', 'hit', { t0: 0.38, s: 30, c: '#f1ecd9' }], ['star', 'hit', { when: 'crit', t0: 0.38, s: 50, n: 5 }]] },
  alien: { walk: 'float', label: '光線、連れ去りは上から光の柱', fx: [['beam', 'line', { s: 30, c: '#9dffb0', w: 7 }], ['ring', 'hit', { t0: 0.1, s: 30, c: '#c8ffbe' }]] },
  lion: { walk: 'stomp', label: '黒い炎、第4は頭上に集めてたたきつける', fx: [['ball', 'fly', { t1: 0.5, s: 40, c: '#17111f', c2: '#8a5ad8' }], ['flame', 'hit', { t0: 0.45, s: 44, ...BLACK_FIRE }], ['ring', 'gnd', { t0: 0.45, s: 70, flat: 1, c: '#b48af0', x: 1 }]],
    f3: [['claws', 'hit', { s: 40, c: '#c9a0ff', w: 5 }], ['flame', 'hit', { t0: 0.1, s: 46, ...BLACK_FIRE }], ['flame', 'self', { s: 44, n: 5, ...BLACK_FIRE }]],
    f4: [['ball', 'drop', { when: 'slam', t1: 0.28, s: 110, c: '#17111f', c2: '#8a5ad8' }], ['flame', 'gnd', { when: 'slam', t0: 0.25, s: 70, n: 7, ...BLACK_FIRE }], ['claws', 'hit', { when: 'noslam', s: 40, c: '#c9a0ff', w: 5 }], ['flame', 'hit', { when: 'noslam', t0: 0.1, s: 46, ...BLACK_FIRE }]] },
};

// 人間の敵・ボス・影の手下
export const ENEMY_FX = {
  murabito: { walk: 'hop', label: 'くわ', fx: [['weapon', 'hit', { kind: 'hoe', s: 28, c: '#8a9098' }], ['dust', 'gnd', { t0: 0.3, s: 26, x: 1 }]] },
  ryoken: { walk: 'hop', label: 'かみつき', fx: [['teeth', 'hit', { s: 28, c: '#f4efe6' }]] },
  ryoshi: { walk: 'slide', label: '網', fx: [['net', 'fly', { t1: 0.5, arc: 30, s: 40 }], ['web', 'hit', { t0: 0.48, s: 34, c: '#e8e0c8' }]] },
  kidotai: { walk: 'stomp', label: '盾で押す', fx: [['shield', 'hit', { s: 34 }], ['ring', 'hit', { t0: 0.2, s: 30, c: '#bcd0f0' }]] },
  kisha: { walk: 'slide', label: 'カメラの閃光', fx: [['flashb', 'self', { s: 40 }], ['flashb', 'hit', { t0: 0.1, s: 30 }]] },
  kagakusha: { walk: 'slide', label: '光線', fx: [['beam', 'line', { s: 30, c: '#7ae8ff', w: 6 }], ['ring', 'hit', { t0: 0.1, s: 28, c: '#bff4ff' }]] },
  heishi: { walk: 'stomp', label: '銃剣', fx: [['weapon', 'hit', { kind: 'knife', s: 30, c: '#c8ccd8' }], ['slash', 'hit', { t0: 0.1, s: 40, c: '#dfe6f0' }]] },
  robo: { walk: 'stomp', label: '鉄のこぶしと火花', fx: [['fist', 'hit', { s: 52, c: '#9aa4b0' }], ['bolt', 'hit', { t0: 0.15, s: 26, c: '#7ae8ff' }], ['ring', 'gnd', { t0: 0.15, s: 70, flat: 1, w: 8 }]] },
  boss_ryoyukai: { walk: 'stomp', label: '大きな網', fx: [['net', 'fly', { t1: 0.5, arc: 50, s: 60 }], ['web', 'hit', { t0: 0.48, s: 50, c: '#e8e0c8' }], ['wave', 'self', { s: 40, x: 1 }]] },
  boss_keisatsu: { walk: 'stomp', label: '大盾の体当たり', fx: [['shield', 'hit', { s: 54 }], ['ring', 'hit', { t0: 0.2, s: 56, c: '#bcd0f0', w: 9 }], ['star', 'hit', { t0: 0.2, s: 40 }]] },
  boss_kenkyu: { walk: 'slide', label: '太い光線', fx: [['beam', 'line', { s: 30, c: '#9dffb0', w: 12 }], ['bolt', 'hit', { t0: 0.1, s: 34, c: '#9dffb0' }], ['ring', 'hit', { t0: 0.1, s: 40, c: '#c8ffbe' }]] },
  boss_shogun: { walk: 'stomp', label: '軍刀の二連', fx: [['slash', 'hit', { s: 66, c: '#ff6a5a' }], ['slash', 'hit', { t0: 0.18, s: 60, c: '#ffd0c8', up: 1 }], ['rock', 'gnd', { t0: 0.2, s: 36 }]] },
  boss_ou: { walk: 'stomp', label: '王の光', fx: [['beam', 'line', { s: 30, c: '#ffd35c', w: 12 }], ['ring', 'gnd', { t0: 0.1, s: 90, flat: 1, c: '#ffe9a0', w: 9 }], ['star', 'hit', { t0: 0.1, s: 50, n: 5 }]] },
  boss_mad_happy: { walk: 'float', label: '色の反転した弾', fx: [['ball', 'fly', { t1: 0.4, s: 28, c: '#3a70c8', c2: '#101020', n: 2, gap: 0.1, sp: 16 }], ['beam', 'line', { t0: 0.3, s: 30, from: 'hat', c: '#c86aff', w: 6 }], ['ring', 'hit', { t0: 0.38, s: 30, c: '#9ab8ff' }]] },
  kage_small: { walk: 'hop', label: '影のつめ', fx: [['claws', 'hit', { s: 26, c: '#b48af0' }]] },
  kage_mid: { walk: 'stomp', label: '影の一振り', fx: [['slash', 'hit', { s: 42, c: '#8a6ac8', c2: '#d8c8ff' }]] },
  kage_big: { walk: 'stomp', label: '影の大きなこぶし', fx: [['fist', 'hit', { s: 50, c: '#4a3a68', c2: '#c9a0ff' }], ['ring', 'gnd', { t0: 0.15, s: 66, flat: 1, c: '#b48af0' }]] },
  kage_dash: { walk: 'slide', label: '影の体当たり', fx: [['after', 'self', { s: 30, c: 'rgba(120,90,180,0.5)' }], ['claws', 'hit', { s: 26, c: '#b48af0' }]] },
  kage_shot: { walk: 'slide', label: '影の弾', fx: [['ball', 'fly', { t1: 0.5, s: 30, c: '#2b2438', c2: '#b48af0' }], ['ring', 'hit', { t0: 0.48, s: 26, c: '#b48af0', plain: 1 }]] },
};

// 表に無い相手は、役割で決める
export const ROLE_FX = {
  wall: { walk: 'stomp', fx: [['ring', 'hit', { s: 34 }], ['dust', 'gnd', { s: 30, x: 1 }]] },
  fast: { walk: 'hop', fx: [['claws', 'hit', { s: 28 }]] },
  power: { walk: 'stomp', fx: [['slash', 'hit', { s: 44 }], ['ring', 'hit', { t0: 0.15, s: 34 }]] },
  ranged: { walk: 'slide', fx: [['ball', 'fly', { t1: 0.5, s: 30, c: '#f0e0c8' }], ['ring', 'hit', { t0: 0.48, s: 26, plain: 1 }]] },
};

// 攻撃の動き（役割ごと）。ため → 一気に出る → 当たる → もどる
// wind=ための長さ（秒）/ back=ためで後ろへ引く / lean=ためで後ろへ傾く / squash=ためで縮む / dist=踏みこむ / tilt=出るときの傾き / kind=動きの型
export const MOTION = {
  wall: { kind: 'heavy', wind: 0.3, back: 7, lean: 0.1, squash: 0.12, dist: 12, tilt: 0.14 }, // 壁: 重くどっしり
  fast: { kind: 'quick', wind: 0.1, back: 4, lean: 0.1, squash: 0.06, dist: 13, tilt: 0.26 }, // 速攻: 小さく速く、2度つく
  power: { kind: 'swing', wind: 0.38, back: 12, lean: 0.26, squash: 0.16, dist: 22, tilt: 0.4 }, // 火力: 大きくためて大きく振る
  ranged: { kind: 'shoot', wind: 0.26, back: 3, lean: -0.06, squash: -0.04, dist: 9, tilt: 0.12 }, // 遠距離: 構えてから撃つ（撃った反動で下がる）
};

// 顔の帯に出す言葉（第3・第4形態の固有能力）
export const CUT_NAMES = {
  revive: '復活！', wind: 'ふんばる！', tunnel: 'トンネルへ！', abduct: '連れ去り！', slam: '大技！', last: '最後の一撃！',
  lift: 'つかまえた！', critheal: 'ツイてる！', dive: '急降下！', bomb: '爆弾！', flurry: '5連のこぶし！', avalanche: '雪崩！', full: '尾がそろった！',
};

// 演出の設定（設定画面の「演出」）: rich=はで / normal=ふつう / calm=ひかえめ
export const FX_MODES = {
  rich: { name: 'はで', size: 1.45, flash: 0.4, cut: true },
  normal: { name: 'ふつう', size: 1.25, flash: 0.28, cut: true },
  calm: { name: 'ひかえめ', size: 1, flash: 0, cut: false }, // 顔の帯と、画面の白い光を出さない
};
export const SHOW = {
  flashT: 0.14, flashGap: 0.8, // 白い光の長さと、次に光るまでの間（続けて光らせない）
  cutT: [0.1, 0.4, 0.15], cutGap: 10, // 顔の帯: すべりこむ・止まる・出ていく秒数。同じ帯は10秒に1回まで
  introT: 1.6, // ボスの登場の長さ（倍速のときは、そのぶん短い）
  multi: 3, // この数以上をまとめて倒すと「3体まとめて！」
  critSe: 'get', // 超ダメージの音（js/sfx.js の TONES にある名前）
};
