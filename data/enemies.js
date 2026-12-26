// 敵のデータ。数値はレベル1のときの値（仮値）。戦闘ではステージのレベルと強さの補正がかかる。
// 役割は味方と同じ4種類（wall=壁 / fast=速攻 / power=火力 / ranged=遠距離）。
// ability の書き方は data/idk.js と同じ（特殊効果は 回復・足止め・吹き飛ばし・霊力増加 の4種類だけ）。
// soul … 倒したときにもらえる霊力（弱い敵5〜10・ふつう15〜25・大型40〜60）。ボスと腕試しの相手は、倒した時点で決着なので持たない。
// ボスだけ summon { every, ids } を持てる（every 秒ごとに ids の手下を呼ぶ）。
// 人間の画像は assets/human/{id}.png。置けばいつでも仮の絵と差し替わる（id は下の id と同じ）。

// 腕試しでIDKのボスが連れている手下（IDKの影）
export const MINIONS = {
  kage_small: { id: 'kage_small', soul: 6, name: '小さな影', role: 'fast', hp: 70, atk: 9, interval: 1.0, range: 'near', speed: 'normal', size: 'small' },
  kage_mid: { id: 'kage_mid', soul: 18, name: '影', role: 'power', hp: 200, atk: 20, interval: 1.3, range: 'near', speed: 'slowish', size: 'normal', ability: { bonusVsRole: { wall: 1.5 } } },
  kage_big: { id: 'kage_big', soul: 45, name: '大きな影', role: 'wall', hp: 600, atk: 40, interval: 1.8, range: 'near', speed: 'slow', size: 'large' },
  kage_dash: { id: 'kage_dash', soul: 6, name: '走る影', role: 'fast', hp: 45, atk: 12, interval: 0.8, range: 'near', speed: 'fast', size: 'small', ability: { dash: true } },
  kage_shot: { id: 'kage_shot', soul: 8, name: '投げる影', role: 'ranged', hp: 40, atk: 12, interval: 1.8, range: 'far', speed: 'slow', size: 'small', ability: { projectile: true } },
};

// 人間（侵攻の敵）
export const HUMANS = [
  { id: 'murabito', soul: 6, name: '村人', role: 'fast', hp: 60, atk: 8, interval: 1.0, range: 'near', speed: 'fastish', size: 'small', color: '#8a9098',
    desc: '最弱。くわを持って走ってくる。' },
  { id: 'ryoken', soul: 5, name: '猟犬', role: 'fast', hp: 38, atk: 9, interval: 0.7, range: 'near', speed: 'veryFast', size: 'small', color: '#8a9098', ability: { dash: true },
    desc: 'とても速い。体力は低い。骨つき肉に弱い。' },
  { id: 'ryoshi', soul: 15, name: '猟師', role: 'ranged', hp: 45, atk: 9, interval: 2.2, range: 'far', speed: 'slow', size: 'normal', color: '#8a9098', ability: { stunOnHit: { duration: 1.5 }, projectile: true },
    desc: '網を撃つ。当たると足止めされる。' },
  { id: 'kidotai', soul: 20, name: '機動隊員', role: 'wall', hp: 320, atk: 9, interval: 1.4, range: 'near', speed: 'slowish', size: 'normal', color: '#8a9098',
    desc: '盾で硬い。' },
  { id: 'kisha', soul: 15, name: '記者', role: 'ranged', hp: 40, atk: 1, interval: 3.0, range: 'far', speed: 'slow', size: 'normal', color: '#8a9098', ability: { stunOnHit: { duration: 2 } },
    desc: 'カメラの閃光で足止めしてくる。攻撃力はほぼない。' },
  { id: 'kagakusha', soul: 18, name: '科学者', role: 'ranged', hp: 36, atk: 30, interval: 2.4, range: 'far', speed: 'slow', size: 'normal', color: '#8a9098', ability: { projectile: true },
    desc: '光線を撃つ。火力は高いが体力が低い。' },
  { id: 'heishi', soul: 25, name: '兵士', role: 'power', hp: 170, atk: 26, interval: 1.2, range: 'near', speed: 'normal', size: 'normal', color: '#8a9098', ability: { bonusVsRole: { wall: 1.5 } },
    desc: '標準的な強敵。壁役に強い。' },
  { id: 'robo', soul: 50, name: '捕獲ロボ', role: 'wall', hp: 850, atk: 36, interval: 2.4, range: 'near', speed: 'slow', size: 'large', color: '#8a9098', tags: ['large'], ability: { knockback: 50 },
    desc: '体力が非常に高く、吹き飛ばしてくる。' },
  // ---- ボス（足止め・吹き飛ばし・回復は半分だけ効く）。どれも特殊効果4種類の範囲で作る ----
  // stationary=砦の前から動かない / closeWeak=近接の攻撃で受けるダメージの倍率 / takenMul=受けるダメージの倍率
  // phases=体力が減ると戦い方が変わる（above の割合より上のあいだ、その型。上から順に書く）
  // 遠距離型: 後方から網を撃ち足止め。近づかれると弱い。猟犬を呼ぶ
  { id: 'boss_ryoyukai', name: '猟友会の会長', role: 'ranged', boss: true, type: '遠距離型', hp: 520, atk: 14, interval: 1.8, range: 'far', speed: 'none', size: 'large', color: '#7a8088',
    stationary: true, closeWeak: 1.6, ability: { stunOnHit: { duration: 1.5 }, projectile: true }, summon: { every: 14, ids: ['ryoken', 'ryoken'] },
    desc: '後ろから網を撃ってくる。近づかれると弱い。口笛で猟犬を呼ぶ。' },
  // 耐久型: 大盾で非常に硬い。動きは遅い。機動隊員を前に並べる
  { id: 'boss_keisatsu', name: '警察署長', role: 'wall', boss: true, type: '耐久型', hp: 2200, atk: 14, interval: 1.6, range: 'near', speed: 'verySlow', size: 'large', color: '#7a8088',
    takenMul: 0.7, ability: {}, summon: { every: 15, ids: ['kidotai', 'kidotai'] },
    desc: '大盾を構えていて、とても硬い。動きは遅い。機動隊員を前に並べる。' },
  // 召喚型: 本人は弱いが、捕獲ロボを一定間隔で出し続ける
  { id: 'boss_kenkyu', name: '研究所の所長', role: 'ranged', boss: true, type: '召喚型', hp: 480, atk: 9, interval: 2.4, range: 'far', speed: 'none', size: 'large', color: '#7a8088',
    stationary: true, ability: { projectile: true }, summon: { every: 11, ids: ['robo'] },
    desc: '本人は弱い。捕獲ロボを次々に起動する。ロボを放っておくと押し切られる。' },
  // 近距離型: 突進して吹き飛ばす高火力。体力は中程度。兵士が横に並ぶ
  { id: 'boss_shogun', name: '将軍', role: 'power', boss: true, type: '近距離型', hp: 1300, atk: 44, interval: 1.3, range: 'near', speed: 'normal', size: 'large', color: '#7a8088',
    ability: { dash: true, knockback: 50, bonusVsRole: { wall: 1.4 } }, summon: { every: 17, ids: ['heishi', 'heishi'] },
    desc: '突進してきて吹き飛ばす。火力が高い。兵士を横に並べる。' },
  // 切り替え型: 体力が減るごとに 遠距離型 → 耐久型 → 近距離型
  { id: 'boss_ou', name: '人間の王', role: 'power', boss: true, type: '切り替え型', hp: 2400, atk: 34, interval: 1.6, range: 'far', speed: 'none', size: 'huge', color: '#7a8088',
    ability: { projectile: true, splashRadius: 60 }, summon: { every: 16, ids: ['heishi', 'kagakusha'] },
    phases: [
      { above: 0.66, type: '遠距離型', range: 'far', speed: 'none', atkMul: 1, takenMul: 1, ability: { projectile: true, splashRadius: 60 } },
      { above: 0.33, type: '耐久型', range: 'near', speed: 'verySlow', atkMul: 0.7, takenMul: 0.5, ability: {} },
      { above: 0, type: '近距離型', range: 'near', speed: 'normal', atkMul: 1.5, takenMul: 1, ability: { dash: true, knockback: 45 } },
    ],
    desc: '最初に裏切った者の末裔。体力が減ると、遠距離型 → 耐久型 → 近距離型 と戦い方を変える。' },
];
export const HUMAN_BY_ID = Object.fromEntries(HUMANS.map((h) => [h.id, h]));
// 特別ステージのボス（人間ではない。図鑑の「人間」には載らない）。idkArt … IDKの絵を借りて描く（invert: true は色を反転）
export const SPECIAL_ENEMIES = {
  // 狂ったハッピー: 第3形態の姿（羽の生えた骨の馬）で、色が反転している。空から2発ずつ撃ち、影の手下を呼ぶ
  boss_mad_happy: { id: 'boss_mad_happy', name: '狂ったハッピー', role: 'ranged', boss: true, type: '早撃ち型', hp: 2600, atk: 22, interval: 1.2, range: 'far', speed: 'verySlow', size: 'large', color: '#3a70c8',
    idkArt: { id: 'happy', form: 3, invert: true }, ability: { projectile: true, echoHit: 1 }, summon: { every: 13, ids: ['kage_dash', 'kage_shot', 'kage_mid'] },
    desc: '色の反転したハッピー。空から2発ずつ撃ち、影の手下を呼ぶ。' },
};
export const ENEMY_BY_ID = { ...MINIONS, ...HUMAN_BY_ID, ...SPECIAL_ENEMIES };
