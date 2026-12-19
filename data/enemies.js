// 敵のデータ。数値はレベル1のときの値（仮値）。戦闘ではステージのレベルと強さの補正がかかる。
// 役割は味方と同じ4種類（wall=壁 / fast=速攻 / power=火力 / ranged=遠距離）。
// ability の書き方は data/idk.js と同じ（特殊効果は 回復・足止め・吹き飛ばし・霊力増加 の4種類だけ）。
// ボスだけ summon { every, ids } を持てる（every 秒ごとに ids の手下を呼ぶ。仮の「固有の動き」）。

// 腕試しでIDKのボスが連れている手下（IDKの影）
export const MINIONS = {
  kage_small: { id: 'kage_small', name: '小さな影', role: 'fast', hp: 70, atk: 9, interval: 1.0, range: 'near', speed: 'normal', size: 'small' },
  kage_mid: { id: 'kage_mid', name: '影', role: 'power', hp: 200, atk: 20, interval: 1.3, range: 'near', speed: 'slowish', size: 'normal', ability: { bonusVsRole: { wall: 1.5 } } },
  kage_big: { id: 'kage_big', name: '大きな影', role: 'wall', hp: 600, atk: 40, interval: 1.8, range: 'near', speed: 'slow', size: 'large' },
  kage_dash: { id: 'kage_dash', name: '走る影', role: 'fast', hp: 45, atk: 12, interval: 0.8, range: 'near', speed: 'fast', size: 'small', ability: { dash: true } },
  kage_shot: { id: 'kage_shot', name: '投げる影', role: 'ranged', hp: 40, atk: 12, interval: 1.8, range: 'far', speed: 'slow', size: 'small', ability: { projectile: true } },
};

// 人間（侵攻の敵）
export const HUMANS = [
  { id: 'villager', name: '村人', role: 'fast', hp: 60, atk: 8, interval: 1.0, range: 'near', speed: 'fastish', size: 'small', color: '#b8a888',
    desc: '最弱。くわを持って走ってくる。' },
  { id: 'dog', name: '猟犬', role: 'fast', hp: 38, atk: 9, interval: 0.7, range: 'near', speed: 'veryFast', size: 'small', color: '#a88868', ability: { dash: true },
    desc: 'とても速い。体力は低い。骨つき肉に弱い。' },
  { id: 'hunter', name: '猟師', role: 'ranged', hp: 45, atk: 9, interval: 2.2, range: 'far', speed: 'slow', size: 'normal', color: '#6a8a5a', ability: { stunOnHit: { duration: 1.5 }, projectile: true },
    desc: '網を撃つ。当たると足止めされる。' },
  { id: 'riot', name: '機動隊員', role: 'wall', hp: 320, atk: 9, interval: 1.4, range: 'near', speed: 'slowish', size: 'normal', color: '#5a6a8a',
    desc: '盾で硬い。' },
  { id: 'reporter', name: '記者', role: 'ranged', hp: 40, atk: 1, interval: 3.0, range: 'far', speed: 'slow', size: 'normal', color: '#c8c8d8', ability: { stunOnHit: { duration: 2 } },
    desc: 'カメラの閃光で足止めしてくる。攻撃力はほぼない。' },
  { id: 'scientist', name: '科学者', role: 'ranged', hp: 36, atk: 30, interval: 2.4, range: 'far', speed: 'slow', size: 'normal', color: '#e8e8f0', ability: { projectile: true },
    desc: '光線を撃つ。火力は高いが体力が低い。' },
  { id: 'soldier', name: '兵士', role: 'power', hp: 170, atk: 26, interval: 1.2, range: 'near', speed: 'normal', size: 'normal', color: '#6a7a4a', ability: { bonusVsRole: { wall: 1.5 } },
    desc: '標準的な強敵。壁役に強い。' },
  { id: 'robot', name: '捕獲ロボ', role: 'wall', hp: 850, atk: 36, interval: 2.4, range: 'near', speed: 'slow', size: 'large', color: '#8a9aaa', tags: ['large'], ability: { knockback: 50 },
    desc: '体力が非常に高く、吹き飛ばしてくる。' },
  // ---- ボス ----
  { id: 'boss_hunter', name: '猟友会の会長', role: 'ranged', boss: true, hp: 1500, atk: 22, interval: 1.8, range: 'far', speed: 'verySlow', size: 'large', color: '#4a6a3a',
    ability: { stunOnHit: { duration: 1.5 }, projectile: true }, summon: { every: 16, ids: ['dog', 'dog'] },
    desc: '村の猟友会をまとめる。口笛で猟犬を呼ぶ。' },
  { id: 'boss_police', name: '警察署長', role: 'wall', boss: true, hp: 3200, atk: 30, interval: 1.5, range: 'near', speed: 'verySlow', size: 'large', color: '#3a4a7a',
    ability: {}, summon: { every: 18, ids: ['riot', 'reporter'] },
    desc: '大きな盾を構える。号令で隊員と記者を呼ぶ。' },
  { id: 'boss_lab', name: '研究所の所長', role: 'ranged', boss: true, hp: 2000, atk: 42, interval: 2.2, range: 'far', speed: 'verySlow', size: 'large', color: '#d0d0e8',
    ability: { splashRadius: 70, projectile: true }, summon: { every: 22, ids: ['robot'] },
    desc: '広がる光線を撃つ。捕獲ロボを起動する。' },
  { id: 'boss_general', name: '将軍', role: 'power', boss: true, hp: 3800, atk: 55, interval: 1.4, range: 'near', speed: 'verySlow', size: 'large', color: '#5a5a3a',
    ability: { knockback: 40, bonusVsRole: { wall: 1.5 } }, summon: { every: 18, ids: ['soldier', 'soldier'] },
    desc: '基地の司令官。突撃の号令で兵士を呼ぶ。' },
  { id: 'boss_king', name: '人間の王', role: 'power', boss: true, hp: 5500, atk: 60, interval: 1.6, range: 'mid', speed: 'verySlow', size: 'huge', color: '#d8b84a',
    ability: { regen: 0.01, splashRadius: 60 }, summon: { every: 15, ids: ['soldier', 'scientist', 'riot'] },
    desc: '最初に裏切った者の末裔。王笏を振るい、少しずつ傷を治す。' },
];
export const HUMAN_BY_ID = Object.fromEntries(HUMANS.map((h) => [h.id, h]));
export const ENEMY_BY_ID = { ...MINIONS, ...HUMAN_BY_ID };
