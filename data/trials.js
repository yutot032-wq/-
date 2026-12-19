// 腕試し: 相手になるIDK（ボス）と、そのルール・調査現場。数値はすべて仮値。
// nestHp … ねぐらの体力（レベル1のときの値。レベルの倍率がかかる）。
// level … この腕試しの強さ（ボスと手下にレベルの倍率がかかる。さらに data/fit.js の補正がかかる）。
// 足止めの秒数は、ボスには半分だけ効く（仕様書7-2）。ここに書くのは半分になる前の値。
//
// bossTrigger（ボスの出現条件）:
//   { type: 'time', seconds }                  … 開戦から一定時間（0 なら最初からいる）
//   { type: 'nestHp', ratio, failsafeSeconds } … 巣の体力がこの割合以下（念のため時間でも出現）
//   { type: 'kills', count }                   … 手下を一定数倒す
//   { type: 'call' }                           … 扉をたたいて呼ぶ（花子さん）
//   どの条件でも、巣が壊れたらその時点でボスが出る。
//
// boss: 体力などのほか、stationary（動かない）、submerge { down, up, damageMul }（潜る秒数・出ている秒数・潜っている間に受けるダメージの倍率）、
//       ability（data/idk.js と同じ書き方）を持てる。
//
// rules: [弱点, 禁じ手, 作法] の3つ。type が判定の種類（js/rules.js）。
//   text … ルールの文。trace … 調査で痕跡を見つけたときの文。
//   useItem          … item を使うと達成。effect がボスに起きること
//                       （stun: 止まる。stunKind は sleep/distract/flinch/happy。surface: 浮上）
//   hitBy            … role か tag に当てはまる仲間の攻撃が当たると達成。damageMul / flinch
//   banDeploy        … role か tag に当てはまる仲間を出すと失敗
//   maxOnField       … 同時に max 体より多く出すと失敗
//   timeLimit        … ボスが出てから seconds 秒を過ぎると失敗
//   minTime          … 開戦から seconds 秒より前に倒すと失敗
//   carHits          … ボスが車を max 回たたくと失敗
//   noNestAttack     … 巣を攻撃すると失敗
//   maxAllyDeaths    … 仲間が max 体より多く倒されると失敗（byBoss: true ならボスに倒された数だけ数える）
//   noAttackDuringState … ボスが state のあいだに攻撃すると失敗
//   openingChoice    … 開戦時の問いかけ（special.openingChoice）に正しく答えると達成
//   itemTiming       … ボスが state になって window 秒以内に item を使うと達成
//   escort           … 倒さずに仲間を1体だけ届けると達成
//   killDuringState  … ボスが state（sleep など）のあいだに倒すと達成
//   finishWindow     … 体力が ratio を切ってから seconds 秒以内に倒すと達成
//   knockCall        … ちょうど knocks 回たたいて呼ぶと達成
//   noDoorBreak      … 呼び出す前に扉（巣）を壊すと失敗
//   noLoneFront      … 前線に仲間が1体だけの状態が seconds 秒続くと失敗
//
// spawn（手下の出現）: firstDelay 秒後から interval 秒ごと。1体出るたび accel 倍して minInterval まで縮む。
//   table の weight は出やすさ、from は開戦から何秒後に解禁か。
const SMALL = (w, from = 0) => ({ id: 'kage_small', weight: w, from });
const MID = (w, from = 0) => ({ id: 'kage_mid', weight: w, from });
const BIG = (w, from = 0) => ({ id: 'kage_big', weight: w, from });
// どの腕試しにも、突進する速攻か遠距離の手下を必ず混ぜる（仕様書7-2）
const DASH = (w, from = 0) => ({ id: 'kage_dash', weight: w, from });
const SHOT = (w, from = 0) => ({ id: 'kage_shot', weight: w, from });

export const TRIALS = {
  zashiki: {
    level: 2, danger: 1, reward: { orbs: 100, rankExp: 30 },
    rumor: '古い旅館で、夜中に子どもの走る足音がするらしい。',
    site: { name: '古い旅館', spots: ['床の間', '押し入れ', '縁側', '台所', '階段の下'] },
    nestName: '座敷', nestHp: 500,
    bossTrigger: { type: 'time', seconds: 0 },
    special: { escort: true },
    boss: { hp: 1500, atk: 12, interval: 1.6, range: 'far', speed: 'none', size: 'small', stationary: true, ability: { projectile: true } },
    spawn: { firstDelay: 6, interval: 9, minInterval: 6, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(1)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'candy', effect: { kind: 'stun', stunKind: 'happy', duration: 24 },
        text: 'お菓子で喜ぶ（喜んでいる間は通してくれる）',
        trace: '畳の上に、お菓子の包み紙がきれいに並べてある。甘いものに目がないらしい。' },
      { kind: 'taboo', type: 'banDeploy', tag: 'large',
        text: '大型の仲間を出さない',
        trace: '柱に「おおきいの こわい」と、低い位置に落書きがある。' },
      { kind: 'manner', type: 'escort',
        text: '倒さず、仲間を1体だけ座敷まで届ける',
        trace: '座布団が1枚だけ敷いてある。お客はひとりずつ、がお好みらしい。' },
    ],
  },
  jinmenken: {
    level: 7, danger: 1, reward: { orbs: 110, rankExp: 30 },
    rumor: '夜中にゴミ箱をあさる、おじさん顔の犬がいるらしい。',
    site: { name: '路地裏', spots: ['ゴミ箱', '電柱の根元', '自動販売機の下', 'ブロック塀', '植え込み'] },
    nestName: 'ねぐら', nestHp: 375,
    bossTrigger: { type: 'time', seconds: 25 },
    boss: { hp: 1100, atk: 16, interval: 0.8, range: 'near', speed: 'fastish', size: 'normal' },
    spawn: { firstDelay: 5, interval: 8, minInterval: 5, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(4), MID(1, 70)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'bone_meat', effect: { kind: 'stun', stunKind: 'distract', duration: 16 },
        text: '骨つき肉で立ち止まる',
        trace: 'ゴミ袋から骨だけがきれいに抜き取られている。肉には目がないようだ。' },
      { kind: 'taboo', type: 'maxOnField', max: 2,
        text: '仲間を同時に3体以上出さない',
        trace: '「おおぜいで来るな」と、妙に達筆な張り紙がある。' },
      { kind: 'manner', type: 'timeLimit', seconds: 60,
        text: 'あらわれてから60秒以内に倒す',
        trace: 'ものすごい歩幅の足あと。のんびりしていると、飽きて帰ってしまいそうだ。' },
    ],
  },
  kappa: {
    level: 7, danger: 2, reward: { orbs: 130, rankExp: 35 },
    rumor: '川べりで、子どもくらいの緑色のものが相撲を挑んでくるらしい。',
    site: { name: '川べり', spots: ['橋の下', '岸の岩', '葦のしげみ', '古い桟橋', '浅瀬'] },
    nestName: 'ねぐら', nestHp: 625,
    bossTrigger: { type: 'time', seconds: 30 },
    boss: { hp: 3000, atk: 20, interval: 1.2, range: 'near', speed: 'slowish', size: 'normal' },
    spawn: { firstDelay: 5, interval: 8, minInterval: 5, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(3), MID(1, 40)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'cucumber', effect: { kind: 'stun', stunKind: 'distract', duration: 16 },
        text: 'きゅうりで気を引ける',
        trace: 'かじりかけのきゅうりが、岩の上に大事そうに置いてある。' },
      { kind: 'taboo', type: 'banDeploy', tag: 'water',
        text: '水に関わる仲間を出さない',
        trace: '「なわばり」と書いた板きれ。水の者どうしは張り合ってしまうらしい。' },
      { kind: 'manner', type: 'minTime', seconds: 90,
        text: '90秒以上経ってから倒す（皿を乾かす）',
        trace: '岩の上に丸い水のあと。乾くまで、わりと時間がかかるようだ。' },
    ],
  },
  ittan: {
    level: 4, danger: 2, reward: { orbs: 160, rankExp: 40 },
    rumor: '夕方、丘の上を白くて長い布がひとりでに飛んでいるらしい。',
    site: { name: '物干し台のある丘', spots: ['物干しざお', '古い井戸', '竹やぶ', '石段', 'お地蔵さん'] },
    nestName: 'ねぐら', nestHp: 550,
    bossTrigger: { type: 'time', seconds: 40 },
    boss: { hp: 2800, atk: 20, interval: 1.0, range: 'near', speed: 'fastish', size: 'normal',
      ability: { flying: true, wrap: { duration: 2.5, cooldown: 7, targets: 1 } } },
    spawn: { firstDelay: 5, interval: 8, minInterval: 4.5, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(3), MID(1, 50)] },
    rules: [
      { kind: 'weak', type: 'hitBy', tag: 'blade', damageMul: 1.5, flinch: 1.6,
        text: '刃物を持つ仲間に怯む',
        trace: '竹がすっぱり切られた所だけ、布きれがよけて通ったあとがある。刃物が苦手らしい。' },
      { kind: 'taboo', type: 'noLoneFront', seconds: 6,
        text: '仲間を1体だけで前線に出さない',
        trace: 'ひとつだけ残った靴。ひとりでいる者から、順にさらっていくようだ。' },
      { kind: 'manner', type: 'timeLimit', seconds: 120,
        text: 'あらわれてから120秒以内に倒す',
        trace: '風向きの記録が書いてある。風が変わると、どこかへ行ってしまうらしい。' },
    ],
  },
  hanako: {
    level: 9, danger: 3, reward: { orbs: 200, rankExp: 50 },
    rumor: '旧校舎の三番目の個室をノックすると、返事があるらしい。',
    site: { name: '旧校舎', spots: ['三番目の個室', '手洗い場', '掃除用具入れ', '廊下の鏡', '階段の踊り場'] },
    nestName: 'トイレの扉', nestHp: 750,
    bossTrigger: { type: 'call' },
    special: { knock: true },
    boss: { hp: 3000, atk: 36, interval: 1.5, range: 'far', speed: 'slow', size: 'small', ability: { remoteHand: true } },
    spawn: { firstDelay: 5, interval: 7, minInterval: 4.5, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(3), MID(2, 30)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'flashlight', effect: { kind: 'stun', stunKind: 'flinch', duration: 10 },
        text: '懐中電灯で怯む',
        trace: '電球が全部ゆるめてある。明るいのが、よほど苦手らしい。' },
      { kind: 'taboo', type: 'noDoorBreak',
        text: '呼び出す前に扉を壊さない',
        trace: '「とびらは だいじに」。標語のポスターが、ここだけ新しい。' },
      { kind: 'manner', type: 'knockCall', knocks: 3,
        text: '扉をちょうど3回たたいて呼び出す',
        trace: '扉に小さく正の字。どうやら「3回」に強いこだわりがある。' },
    ],
  },
  kuchisake: {
    level: 11, danger: 3, reward: { orbs: 250, rankExp: 55 },
    rumor: '夕暮れの通学路で、マスクの女の人に「わたし、きれい？」と聞かれるらしい。',
    site: { name: '夕暮れの通学路', spots: ['電話ボックス', '曲がり角', '街灯の下', 'バス停', '公園の入口'] },
    nestName: 'ねぐら', nestHp: 750,
    bossTrigger: { type: 'nestHp', ratio: 0.6, failsafeSeconds: 120 },
    special: {
      openingChoice: {
        question: '「わたし、きれい？」',
        options: ['きれいです', 'きれいじゃないです', 'まあまあです'],
        correct: 2,
      },
    },
    boss: { hp: 4200, atk: 55, interval: 0.9, range: 'near', speed: 'normal', size: 'normal', ability: { dash: true } },
    spawn: { firstDelay: 5, interval: 7, minInterval: 4, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(3), MID(2, 40), BIG(1, 150)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'pomade', effect: { kind: 'stun', stunKind: 'flinch', duration: 10, knockback: 160 },
        text: 'ポマードで怯む',
        trace: '床屋の前だけ、足あとが大きく遠回りしている。整髪料のにおいが苦手らしい。' },
      { kind: 'taboo', type: 'carHits', max: 3,
        text: '朧車に3回触れさせない',
        trace: '朧車の戸に、指のあとが2つ。3つ目がついたら、何かが起きそうだ。' },
      { kind: 'manner', type: 'openingChoice',
        text: '開戦時の問いかけに正しく答える',
        trace: '壁の落書き。「きれい、もだめ。きれいじゃない、もだめ。まあまあ、がいいらしい」' },
    ],
  },
  tsuchinoko: {
    level: 16, danger: 3, reward: { orbs: 300, rankExp: 60 },
    rumor: '山あいの畑で、ビール瓶のような形のヘビが跳ねていたらしい。',
    site: { name: '山あいの畑', spots: ['石垣のすきま', '草むら', '切り株', '用水路', '納屋の裏'] },
    nestName: 'ねぐら', nestHp: 875,
    bossTrigger: { type: 'kills', count: 8 },
    boss: { hp: 3200, atk: 36, interval: 1.8, range: 'near', speed: 'normal', size: 'normal', ability: { splashRadius: 70, hop: true } },
    spawn: { firstDelay: 5, interval: 6.5, minInterval: 4, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(3), MID(2, 30), BIG(1, 120)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'sake', effect: { kind: 'stun', stunKind: 'sleep', duration: 24 },
        text: '地酒で酔って眠る',
        trace: '空のとっくりが転がっている。飲んだあと、その場で寝たあとがある。' },
      { kind: 'taboo', type: 'banDeploy', role: 'fast',
        text: '速攻役の仲間を出さない（足音で逃げる）',
        trace: 'あわてて跳ねて逃げたあと。ばたばたした足音が、とにかく嫌いらしい。' },
      { kind: 'manner', type: 'killDuringState', state: 'sleep',
        text: '眠っている間に倒す',
        trace: '「ねているときは おこさないでください」の立て札。…つまり、そういうことだ。' },
    ],
  },
  chupacabra: {
    level: 18, danger: 4, reward: { orbs: 370, rankExp: 70 },
    rumor: '町はずれの牧場で、夜のうちに牛乳だけが減っているらしい。',
    site: { name: '町はずれの牧場', spots: ['柵のこわれた所', '干し草の山', '水飲み場', '納屋の屋根', '牛舎の裏'] },
    nestName: 'ねぐら', nestHp: 1000,
    bossTrigger: { type: 'time', seconds: 50 },
    boss: { hp: 6000, atk: 36, interval: 1.1, range: 'near', speed: 'normal', size: 'normal', ability: { lifesteal: 0.2 } },
    spawn: { firstDelay: 5, interval: 6, minInterval: 3.6, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(2), MID(3, 20), BIG(1, 70)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'decoy', effect: { kind: 'stun', stunKind: 'distract', duration: 20 },
        text: 'おとり人形に食いつく',
        trace: 'かかしが1体だけ、かじられてぼろぼろになっている。' },
      { kind: 'taboo', type: 'maxAllyDeaths', max: 2, byBoss: true,
        text: 'チュパカブラに仲間を3体以上倒されない',
        trace: '地面に線が3本。3つ数えたら、満足して帰ってしまうらしい。' },
      { kind: 'manner', type: 'finishWindow', ratio: 0.5, seconds: 20,
        text: '体力が半分を切ってから20秒以内に倒す',
        trace: '傷の手当てをしたあとがある。弱ると、すぐに回復しに戻るようだ。' },
    ],
  },
  bigfoot: {
    level: 24, danger: 4, reward: { orbs: 480, rankExp: 85 },
    rumor: '登山道に、長靴よりずっと大きい足あとが続いているらしい。',
    site: { name: '山奥の登山道', spots: ['大きな足あと', '折れた木', '岩かげ', '沢', '山小屋'] },
    nestName: 'ねぐら', nestHp: 1250,
    bossTrigger: { type: 'time', seconds: 45 },
    boss: { hp: 12000, atk: 125, interval: 2.2, range: 'near', speed: 'slow', size: 'large', ability: { knockback: 60 } },
    spawn: { firstDelay: 5, interval: 5.5, minInterval: 3.4, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(2), MID(3, 15), BIG(1, 60)] },
    rules: [
      { kind: 'weak', type: 'hitBy', role: 'ranged', damageMul: 1.5, flinch: 1.2,
        text: '遠距離攻撃に弱い',
        trace: '遠くから投げられた松ぼっくりに、大げさに驚いたあとがある。' },
      { kind: 'taboo', type: 'banDeploy', role: 'wall',
        text: '壁役の仲間を出さない',
        trace: '大岩が押しのけられている。立ちふさがるものを見ると、むきになるらしい。' },
      { kind: 'manner', type: 'noNestAttack',
        text: 'ねぐらに触れずに本体だけ倒す',
        trace: '木の実がきれいに並べてあるねぐら。荒らされるのを、とても嫌うようだ。' },
    ],
  },
  nessie: {
    level: 31, danger: 5, reward: { orbs: 700, rankExp: 110 },
    rumor: '霧の湖で、長い首のようなものが水面から出ていたらしい。',
    site: { name: '霧の湖', spots: ['桟橋', 'ボート小屋', '岸の泥', '展望台', '湖畔の売店'] },
    nestName: '湖', nestHp: 1500,
    bossTrigger: { type: 'time', seconds: 20 },
    boss: { hp: 15000, atk: 160, interval: 2.2, range: 'mid', speed: 'none', size: 'huge', stationary: true,
      submerge: { down: 16, up: 8, damageMul: 0.25 } },
    spawn: { firstDelay: 5, interval: 5, minInterval: 3.2, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(1), MID(3, 10), BIG(2, 50)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'sonic', effect: { kind: 'surface', duration: 20 },
        text: '音波装置で水面に浮上する',
        trace: 'ボートの魚群探知機を鳴らした日の日誌。「なにか大きいのが浮いてきた」とある。' },
      { kind: 'taboo', type: 'noAttackDuringState', state: 'submerged',
        text: '潜っている間に攻撃しない',
        trace: '湖に石を投げた人の反省文。潜っているときに手を出すと、機嫌をそこねるらしい。' },
      { kind: 'manner', type: 'itemTiming', item: 'camera', state: 'surfaced', window: 4,
        text: '首を出した瞬間にカメラを使う',
        trace: 'ぶれた写真ばかりのアルバム。首を出した直後の数秒が、唯一のシャッターチャンスだ。' },
    ],
  },
};

// 時間限定の噂（報酬が多く、珍しい証拠が出やすい）。time: night=夜だけ / day=朝と昼だけ
export const TIMED_RUMORS = [
  { id: 'night_jinmenken', idkId: 'jinmenken', time: 'night', rewardMul: 1.5, text: '【夜だけ】深夜の高速道路を、車と同じ速さで走る犬がいるらしい。' },
  { id: 'night_kuchisake', idkId: 'kuchisake', time: 'night', rewardMul: 1.5, text: '【夜だけ】終電のあとの駅前に、赤いコートの女が立っているらしい。' },
  { id: 'night_chupacabra', idkId: 'chupacabra', time: 'night', rewardMul: 1.5, text: '【夜だけ】真夜中の牧場で、赤い目が柵の上を歩いていたらしい。' },
  { id: 'night_hanako', idkId: 'hanako', time: 'night', rewardMul: 1.5, text: '【夜だけ】夜の旧校舎で、だれもいないのに水の流れる音がするらしい。' },
  { id: 'day_kappa', idkId: 'kappa', time: 'day', rewardMul: 1.5, text: '【昼だけ】昼の川原で、きゅうりの無人販売所が空になっていたらしい。' },
  { id: 'day_tsuchinoko', idkId: 'tsuchinoko', time: 'day', rewardMul: 1.5, text: '【昼だけ】ひなたの石垣で、太いヘビが昼寝をしていたらしい。' },
  { id: 'day_bigfoot', idkId: 'bigfoot', time: 'day', rewardMul: 1.5, text: '【昼だけ】昼の山小屋から、りんごの箱ごと消えていたらしい。' },
];

// 調査で「外れ」の場所を調べたときの文
export const MISS_TEXTS = [
  'ただの空き缶だった。',
  '猫が寝ているだけだった。起こしてごめん。',
  'だれかの忘れ物の傘。怪異とは関係なさそうだ。',
  'なにか光った。…10円玉だった。',
  '風で看板が揺れているだけだった。',
  'あやしい影の正体は、自分の影だった。',
];
