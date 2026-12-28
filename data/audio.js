// 音の設定。どの画面でどの曲を流すか、どのキャラがどの攻撃音を使うか、音ごとの大きさ。
// ファイルは assets/audio（用途は assets/audio/一覧.md）。

// ---- 音楽 ----
// loopEnd: 曲の終わりの無音の手前。ここまで来たら最初に戻す（秒）。gain: 曲ごとの大きさ（効果音より小さくなるようにそろえた値）
export const BGM = {
  // ファイルの名前と中身が逆だったので、入れ替えて使う（bgm_battle.mp3 が街の曲、bgm_town.mp3 が戦闘の曲）
  town: { file: 'assets/audio/bgm/bgm_battle.mp3', loopEnd: 204.3, gain: 0.31 },
  battle: { file: 'assets/audio/bgm/bgm_town.mp3', loopEnd: 203.4, gain: 0.26 },
};
// 画面（js/scenes/index.js の名前）ごとの曲。[曲, 大きさの倍率]。書いていない画面は音楽なし。
// 紙芝居と調査は、街の曲をごく小さく流す。
export const SCENE_BGM = {
  title: ['town', 1], home: ['town', 1], town: ['town', 1], town3d: ['town', 1], interior: ['town', 1],
  formation: ['town', 1], training: ['town', 1], zukan: ['town', 1], settings: ['town', 1],
  rumor: ['town', 1], map: ['town', 1], result: ['town', 1],
  story: ['town', 0.22], investigate: ['town', 0.22],
  battle: ['battle', 1],
};
export const BGM_FADE = 1.0; // 画面が変わるときに、音を小さくしていく時間（秒）

// ---- 効果音（音声ファイル）----
// gain: 聞こえる大きさをそろえるための倍率（攻撃音は何度も鳴るので、少し控えめ）
export const SE = {
  ranged_spirit: { file: 'assets/audio/se/se_ranged_spirit.wav', gain: 0.5 }, // 霊力弾
  ranged_arrow: { file: 'assets/audio/se/se_ranged_arrow.wav', gain: 0.85 }, // 弓矢
  melee_slash: { file: 'assets/audio/se/se_melee_slash.wav', gain: 0.9 }, // スラッシュ
  melee_hit: { file: 'assets/audio/se/se_melee_hit.wav', gain: 0.42 }, // 打撃
  level_up: { file: 'assets/audio/se/se_level_up.wav', gain: 0.55 }, // レベルアップ・形態変化
  recruit: { file: 'assets/audio/se/se_recruit.wav', gain: 0.75 }, // 仲間になった
};
export const SE_RULES = {
  minGap: 0.08, // 同じ効果音を重ねて鳴らさない間隔（秒）
  maxVoices: 6, // 同時に鳴らす数の上限
  vary: 0.05, // 同じ音が続くとき、高さを変える幅（±5%）
  varyWithin: 0.7, // この秒数以内に同じ音が続いたら、高さを変える
};

// ---- 攻撃音: キャラ（IDK・人間の id）ごと。書いていないキャラは打撃 ----
export const ATTACK_SE = {
  // 霊力弾
  hanako: 'ranged_spirit', zashiki: 'ranged_spirit', kagakusha: 'ranged_spirit', nekoinu: 'ranged_spirit', yumeotoko: 'ranged_spirit', yukionna: 'ranged_spirit', mega: 'ranged_spirit', doppel: 'ranged_spirit', alien: 'ranged_spirit', lion: 'ranged_spirit', // 漆黒ライオンは、第3・第4形態だけスラッシュ（下の ATTACK_SE_FORM）
  // 弓矢
  ryoshi: 'ranged_arrow', kisha: 'ranged_arrow', doll: 'ranged_arrow', happy: 'ranged_arrow', tsuchigumo: 'ranged_arrow', ningyo: 'ranged_arrow',
  // スラッシュ
  kuchisake: 'melee_slash', ittan: 'melee_slash', chupacabra: 'melee_slash', ryoken: 'melee_slash', heishi: 'melee_slash', tengu: 'melee_slash', sky_fish: 'melee_slash', suppai: 'melee_slash', kyubi: 'melee_slash', bunnyman: 'melee_slash',
};
// 形態で攻撃の音が変わるIDK: { id: { 形態: 音 } }（漆黒ライオンは、近距離型になる第3形態からスラッシュ）
export const ATTACK_SE_FORM = { lion: { 3: 'melee_slash', 4: 'melee_slash' } };
