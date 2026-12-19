// 段階A用の試作ステージ。数値はすべて仮値。
//
// bossTrigger（ボス怪異の出現条件）はステージごとに次のどれか:
//   { type: 'time', seconds }               … 開戦から一定時間で出現
//   { type: 'nestHp', ratio, failsafeSeconds } … 巣の体力がこの割合以下で出現（念のため時間でも出現）
//   { type: 'kills', count }                … 手下を一定数倒すと出現
// どの条件でも、巣が壊れたらその時点でボスが出る。
//
// spawn（手下の出現）:
//   firstDelay … 最初の1体が出るまでの秒数
//   interval → minInterval … 出現間隔。1体出るごとに accel 倍して縮める
//   table … 出る手下。weight は出やすさ、from は開戦から何秒後に解禁か
export const STAGES = [
  {
    id: 'stage1', name: '路地裏のうわさ', difficulty: 'やさしい',
    description: '夜中にゴミ箱をあさる、おじさん顔の犬がいるらしい。',
    carHp: 1000, nestHp: 1500,
    bossTrigger: { type: 'time', seconds: 60 },
    boss: {
      yokaiId: 'jinmenken', name: '人面犬',
      hp: 1300, atk: 20, interval: 0.8, range: 'near', speed: 'fastish', size: 'normal',
    },
    spawn: {
      firstDelay: 5, interval: 8, minInterval: 5, accel: 0.97,
      table: [
        { id: 'kage_small', weight: 4, from: 0 },
        { id: 'kage_mid', weight: 1, from: 70 },
      ],
    },
  },
  {
    id: 'stage2', name: '夕暮れの通学路', difficulty: 'ふつう',
    description: 'マスクの女の人に「わたし、きれい？」と聞かれるらしい。',
    carHp: 1200, nestHp: 3000,
    bossTrigger: { type: 'nestHp', ratio: 0.6, failsafeSeconds: 180 },
    boss: {
      yokaiId: 'kuchisake', name: '口裂け女',
      hp: 3000, atk: 50, interval: 1.0, range: 'near', speed: 'normal', size: 'normal',
    },
    spawn: {
      firstDelay: 5, interval: 7, minInterval: 4, accel: 0.97,
      table: [
        { id: 'kage_small', weight: 3, from: 0 },
        { id: 'kage_mid', weight: 2, from: 40 },
        { id: 'kage_big', weight: 1, from: 150 },
      ],
    },
  },
  {
    id: 'stage3', name: '山奥の足あと', difficulty: 'むずかしい',
    description: '登山道に、長靴よりずっと大きい足あとが続いているらしい。',
    carHp: 1500, nestHp: 5000,
    bossTrigger: { type: 'kills', count: 12 },
    boss: {
      yokaiId: 'bigfoot', name: 'ビッグフット',
      hp: 6500, atk: 110, interval: 2.2, range: 'near', speed: 'slow', size: 'large',
      knockback: 60,
    },
    spawn: {
      firstDelay: 5, interval: 6, minInterval: 3.5, accel: 0.97,
      table: [
        { id: 'kage_small', weight: 3, from: 0 },
        { id: 'kage_mid', weight: 3, from: 30 },
        { id: 'kage_big', weight: 1, from: 100 },
      ],
    },
  },
];
