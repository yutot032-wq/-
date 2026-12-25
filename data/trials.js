// 腕試し: 相手になるIDK（ボス）と、そのルール・調査現場。数値はすべて仮値。
// nestHp … ねぐらの体力（レベル1のときの値。レベルの倍率がかかる）。
// level … この腕試しの強さ（ボスと手下にレベルの倍率がかかる。さらに data/fit.js の補正がかかる）。
// 足止めの秒数は、ボスには半分だけ効く（仕様書7-2）。ここに書くのは半分になる前の値。
//
// bossTrigger（ボスの出現条件）:
//   { type: 'time', seconds }                  … 開戦から一定時間（0 なら最初からいる）
//   { type: 'nestHp', ratio, failsafeSeconds } … ねぐらの体力がこの割合以下（念のため時間でも出現）
//   { type: 'kills', count }                   … 手下を一定数倒す
//   { type: 'call' }                           … 扉をたたいて呼ぶ（花子さん）
//   どの条件でも、ねぐらが壊れたらその時点でボスが出る。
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
//   noNestAttack     … ねぐらを攻撃すると失敗
//   maxAllyDeaths    … 仲間が max 体より多く倒されると失敗（byBoss: true ならボスに倒された数だけ数える）
//   noAttackDuringState … ボスが state のあいだに攻撃すると失敗
//   openingChoice    … 開戦時の問いかけ（special.openingChoice）に正しく答えると達成
//   itemTiming       … ボスが state になって window 秒以内に item を使うと達成
//   escort           … 倒さずに仲間を1体だけ届けると達成
//   killDuringState  … ボスが state（sleep など）のあいだに倒すと達成
//   finishWindow     … 体力が ratio を切ってから seconds 秒以内に倒すと達成
//   knockCall        … ちょうど knocks 回たたいて呼ぶと達成
//   noDoorBreak      … 呼び出す前に扉（ねぐら）を壊すと失敗
//   noLoneFront      … 前線に仲間が1体だけの状態が seconds 秒続くと失敗
//   bossStunBy       … ボスが stunKind（wrap=巻き付き など）の足止めを受けると達成
//   needDeploy       … role か tag に当てはまる仲間を1体以上出すと達成
//   reviveWindow     … ボスが一度立ち上がってから seconds 秒以内に倒すと達成（ボスは ability.secondWind を持つ）
//   pairOnKill       … 同じ種類の仲間を count 体、場に並べた状態で倒すと達成
//   maxSlept         … ボスに眠らされた仲間が合計 max 体になると失敗
//   killAfterItem    … item を使ってから seconds 秒以内に倒すと達成
//
// spawn（手下の出現）: firstDelay 秒後から interval 秒ごと。1体出るたび accel 倍して minInterval まで縮む。
//   table の weight は出やすさ、from は開戦から何秒後に解禁か。
import { OPENING_CHOICE } from './text.js';

const SMALL = (w, from = 0) => ({ id: 'kage_small', weight: w, from });
const MID = (w, from = 0) => ({ id: 'kage_mid', weight: w, from });
const BIG = (w, from = 0) => ({ id: 'kage_big', weight: w, from });
// どの腕試しにも、突進する速攻か遠距離の手下を必ず混ぜる（仕様書7-2）
const DASH = (w, from = 0) => ({ id: 'kage_dash', weight: w, from });
const SHOT = (w, from = 0) => ({ id: 'kage_shot', weight: w, from });

export const TRIALS = {
  zashiki: {
    level: 2, danger: 1, reward: { orbs: 90 },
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
    level: 7, danger: 1, reward: { orbs: 240 },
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
    level: 7, danger: 2, reward: { orbs: 240 },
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
    level: 4, danger: 2, reward: { orbs: 140 },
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
    level: 9, danger: 3, reward: { orbs: 320 },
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
    level: 11, danger: 3, reward: { orbs: 400 },
    rumor: '夕暮れの通学路で、マスクの女の人に「わたし、きれい？」と聞かれるらしい。',
    site: { name: '夕暮れの通学路', spots: ['電話ボックス', '曲がり角', '街灯の下', 'バス停', '公園の入口'] },
    nestName: 'ねぐら', nestHp: 750,
    bossTrigger: { type: 'nestHp', ratio: 0.6, failsafeSeconds: 120 },
    special: {
      // 問い・選択肢・返事の文は data/text.js の OPENING_CHOICE。correct は正解の番号（0から。「ふつう」）
      openingChoice: { ...OPENING_CHOICE.kuchisake, correct: 2 },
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
        trace: OPENING_CHOICE.kuchisake.trace },
    ],
  },
  tsuchinoko: {
    level: 16, danger: 3, reward: { orbs: 660 },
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
    level: 18, danger: 4, reward: { orbs: 780 },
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
    level: 24, danger: 4, reward: { orbs: 1200 },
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
    level: 31, danger: 5, reward: { orbs: 1800 },
    rumor: '霧の湖で、長い首のようなものが水面から出ていたらしい。',
    site: { name: '霧の湖', spots: ['桟橋', 'ボート小屋', '岸の泥', '展望台', '湖畔の売店'] },
    nestName: '湖', nestHp: 1500,
    bossTrigger: { type: 'time', seconds: 20 },
    boss: { hp: 15000, atk: 160, interval: 2.2, range: 'mid', speed: 'none', size: 'huge', stationary: true,
      submerge: { down: 10, up: 9, damageMul: 0.25 } },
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
  // ================= 追加仕様02（新しい5体） =================
  turbo_baba: {
    level: 10, danger: 3, reward: { orbs: 360 },
    rumor: '夜の峠道で、車を追い抜いていくおばあさんがいるらしい。',
    site: { name: '夜の峠道', spots: ['カーブミラー', 'ガードレール', '道ばたの祠', 'トンネルの入口', '自動販売機'] },
    nestName: 'ねぐら', nestHp: 700,
    bossTrigger: { type: 'time', seconds: 30 },
    boss: { hp: 3400, atk: 34, interval: 0.9, range: 'near', speed: 'fast', size: 'normal', ability: { knockback: 18 } },
    spawn: { firstDelay: 5, interval: 7, minInterval: 4.5, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(3), MID(2, 40)] },
    rules: [
      { kind: 'weak', type: 'bossStunBy', stunKind: 'wrap',
        text: '一反木綿に巻き付かれると止まる',
        trace: 'ガードレールに白い布の切れはし。風で飛んできた布にからまって、派手に転んだあとがある。' },
      { kind: 'taboo', type: 'carHits', max: 2,
        text: '朧車に2回触れさせない（追い抜かれない）',
        trace: '道ばたに「追い抜き禁止」の手書きの札。追い抜くと、勝ったと思って帰ってしまうらしい。' },
      { kind: 'manner', type: 'needDeploy', role: 'fast',
        text: '速攻役の仲間を1体以上出して、競走に付き合ってから倒す',
        trace: '路面に、並んで走った2本のすじ。いっしょに走ってくれる相手を、ずっと探しているようだ。' },
    ],
  },
  suit_gaikotsu: {
    level: 12, danger: 3, reward: { orbs: 430 },
    rumor: '終電のあとの駅のベンチに、スーツ姿の、やけに白くて細い人が座っているらしい。',
    site: { name: '終電のあとの駅', spots: ['ベンチ', '改札', '自動販売機', '忘れ物の棚', '時刻表'] },
    nestName: 'ねぐら', nestHp: 750,
    bossTrigger: { type: 'time', seconds: 35 },
    boss: { hp: 3600, atk: 30, interval: 1.3, range: 'near', speed: 'slowish', size: 'normal', ability: { secondWind: 0.35 } },
    spawn: { firstDelay: 5, interval: 7, minInterval: 4.5, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(3), MID(2, 35)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'sake', effect: { kind: 'stun', stunKind: 'distract', duration: 14 },
        text: '地酒で一杯付き合うと動きが鈍る',
        trace: 'ベンチに、おちょこが2つ。だれかと一杯やるのを、楽しみにしているらしい。' },
      { kind: 'taboo', type: 'banDeploy', tag: 'large',
        text: '大型の仲間を出さない（威圧は失礼）',
        trace: '「威圧的な態度はご遠慮ください」の貼り紙。やけに、ていねいな字だ。' },
      { kind: 'manner', type: 'reviveWindow', seconds: 30,
        text: '一度立ち上がらせてから、30秒以内にもう一度倒す',
        trace: '手帳に「一度であきらめない。ただし残業は30秒まで」とある。' },
    ],
  },
  kinniku_neko: {
    level: 17, danger: 4, reward: { orbs: 720 },
    rumor: '夜の公園で、鉄棒がひとりでに曲がるほど懸垂をしている、なにかがいるらしい。',
    site: { name: '夜の公園', spots: ['鉄棒', 'ブランコ', '砂場', '水飲み場', 'ベンチの下'] },
    nestName: 'ねぐら', nestHp: 950,
    bossTrigger: { type: 'time', seconds: 40 },
    boss: { hp: 5200, atk: 38, interval: 1.2, range: 'near', speed: 'normal', size: 'normal', ability: { rampUp: { per: 0.04, max: 0.5 } } },
    spawn: { firstDelay: 5, interval: 6.5, minInterval: 4, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(3), MID(2, 30), BIG(1, 120)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'decoy', effect: { kind: 'stun', stunKind: 'distract', duration: 16 },
        text: 'おとり人形にじゃれつく',
        trace: 'ぼろぼろになるまで遊ばれた人形。動くものを見ると、がまんできないらしい。' },
      { kind: 'taboo', type: 'banDeploy', role: 'ranged',
        text: '遠距離の仲間を出さない（正々堂々でないと怒る）',
        trace: '地面に太い字で「正面から来い」。遠くから手を出されるのが、いちばん嫌いなようだ。' },
      { kind: 'manner', type: 'timeLimit', seconds: 60,
        text: '炎が最大になる前に、あらわれてから60秒以内に倒す',
        trace: '焦げたあとが、だんだん大きくなって続いている。長引くほど、手がつけられなくなるらしい。' },
    ],
  },
  nekoinu: {
    level: 26, danger: 4, reward: { orbs: 1350 },
    rumor: '原っぱで、青い火の玉と小さな雷が、追いかけっこをしているらしい。',
    site: { name: '町はずれの原っぱ', spots: ['土管', '草の輪', '古いボール', '水たまり', '切り株'] },
    nestName: 'ねぐら', nestHp: 1300,
    bossTrigger: { type: 'time', seconds: 40 },
    boss: { hp: 8000, atk: 125, interval: 1.5, range: 'far', speed: 'slow', size: 'normal', ability: { projectile: true, altShot: { fireMul: 1.3, sparkMul: 0.6, stun: 0.8 }, bonusVsRole: { wall: 1.8 } } }, // 壁役には炎と電気がよく通る（壁1種類だけで押し切れないように）
    spawn: { firstDelay: 5, interval: 5.5, minInterval: 3.4, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(2), MID(3, 15), BIG(1, 60)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'bone_meat', effect: { kind: 'stun', stunKind: 'distract', duration: 14 },
        text: '骨つき肉で犬が気を取られ、電気が止まる',
        trace: '骨が1本、きれいになめてある。片方は、食べ物に目がないらしい。' },
      { kind: 'taboo', type: 'banDeploy', tag: 'water',
        text: '水に関わる仲間を出さない',
        trace: '水たまりを、大きくよけて通ったあと。火も電気も、ぬれるのは困るようだ。' },
      { kind: 'manner', type: 'pairOnKill', count: 2,
        text: '同じ種類の仲間を2体、場に並べた状態で倒す（コンビにはコンビで）',
        trace: '足あとが、いつも2つずつ並んでいる。「ふたりぐみ」が、こだわりらしい。' },
    ],
  },
  yumeotoko: {
    level: 36, danger: 5, reward: { orbs: 2200 },
    rumor: '町じゅうの者が、同じ顔の男を夢で見たと言っているらしい。',
    site: { name: '眠れない町', spots: ['公園のベンチ', '布団屋の店先', '時計台', '路地の猫', '閉まった喫茶店'] },
    nestName: 'ねぐら', nestHp: 1600,
    bossTrigger: { type: 'time', seconds: 30 },
    boss: { hp: 12500, atk: 155, interval: 1.6, range: 'far', speed: 'slow', size: 'normal', ability: { projectile: true, sleep: { duration: 4, cooldown: 16 }, bonusVsRole: { wall: 2.5 } } }, // 壁役は夢に落ちやすい（壁1種類だけで押し切れないように）
    spawn: { firstDelay: 5, interval: 5, minInterval: 3.2, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(1), MID(3, 10), BIG(2, 50)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'sonic', effect: { kind: 'stun', stunKind: 'flinch', duration: 12 },
        text: '音波装置の大きな音で目を覚まし、怯む',
        trace: '目覚まし時計が、全部止めてある。大きな音が、よほど苦手らしい。' },
      { kind: 'taboo', type: 'maxOnField', max: 4,
        text: '仲間を同時に5体以上出さない（夢に大勢は入れない）',
        trace: 'ベンチに「定員4名」の落書き。夢の中は、あまり広くないようだ。' },
      { kind: 'manner', type: 'maxSlept', max: 3,
        text: '眠らされた仲間が合計3体になる前に倒す',
        trace: '地面に「正」の字の書きかけが、3画で止まっている。3人眠らせたら、満足して帰るらしい。' },
    ],
  },
  // ================= 追加仕様05（新しい10体） =================
  akachibi: {
    level: 8, danger: 2, reward: { orbs: 280 },
    rumor: '山のふもとの空き家から、夜どおし、とても大きな泣き声がするらしい。',
    site: { name: '山のふもとの空き家', spots: ['縁側', 'こわれた乳母車', '物置', '井戸のふた', '柿の木の下'] },
    nestName: 'ねぐら', nestHp: 650,
    bossTrigger: { type: 'time', seconds: 25 },
    boss: { hp: 2600, atk: 26, interval: 0.85, range: 'near', speed: 'fast', size: 'small', ability: { crit: { chance: 0.05 } } },
    spawn: { firstDelay: 5, interval: 7.5, minInterval: 4.5, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(3), MID(2, 40)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'decoy', effect: { kind: 'stun', stunKind: 'distract', duration: 16 },
        text: 'おとり人形で遊びはじめる',
        trace: '縁側に、よだれでべとべとの人形がある。よほど気に入ったらしい。' },
      { kind: 'taboo', type: 'banDeploy', tag: 'large',
        text: '大型の仲間を出さない（泣く）',
        trace: '大きな足あとの前で、小さな足あとが引き返している。そこから先は、涙のあとだ。' },
      { kind: 'manner', type: 'minTime', seconds: 60,
        text: '60秒以上あやしてから倒す',
        trace: '柱に「ねかしつけ いっぷん」と書いた紙。すぐに終わらせると、ぐずるらしい。' },
    ],
  },
  sky_fish: {
    level: 9, danger: 2, reward: { orbs: 320 },
    rumor: '谷の上の空を、棒のようなものが、目にも止まらぬ速さで飛んでいるらしい。',
    site: { name: '風の谷', spots: ['つり橋', '見晴らし台', '洞穴の入口', '古い看板', '川原の石'] },
    nestName: 'ねぐら', nestHp: 700,
    bossTrigger: { type: 'time', seconds: 25 },
    boss: { hp: 2200, atk: 24, interval: 0.8, range: 'near', speed: 'veryFast', size: 'small', ability: { pierce: 1 } },
    spawn: { firstDelay: 5, interval: 7.5, minInterval: 4.5, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(3), MID(2, 40)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'camera', effect: { kind: 'stun', stunKind: 'flinch', duration: 12 },
        text: 'カメラを向けると姿が写り、動きが止まる',
        trace: '落ちていた写真にだけ、細長いものが写っている。写された瞬間、止まるらしい。' },
      { kind: 'taboo', type: 'carHits', max: 3,
        text: '朧車に3回触れさせない',
        trace: '見晴らし台の柵に、細い切り傷が2本。3本目は、まだ無い。' },
      { kind: 'manner', type: 'killAfterItem', item: 'camera', seconds: 10,
        text: 'カメラを使ってから10秒以内に倒す',
        trace: '写真の裏に走り書き。「写ってから十数えるうちが勝負」。' },
    ],
  },
  yokaiz: {
    level: 12, danger: 3, reward: { orbs: 430 },
    rumor: '放課後の空き地で、目の数がちがう4人の子どもが、ずっと遊んでいるらしい。',
    site: { name: '放課後の空き地', spots: ['土管', '秘密基地', 'ひっくり返ったバケツ', 'ジャングルジム', '水たまり'] },
    nestName: '秘密基地', nestHp: 750,
    bossTrigger: { type: 'time', seconds: 35 },
    boss: { hp: 4000, atk: 34, interval: 1.0, range: 'near', speed: 'normal', size: 'normal', ability: { combo: { stunChance: 0.25, stun: 1.2, slowChance: 0.5, slow: 'weak', slowT: 4, finalMul: 2 } } },
    spawn: { firstDelay: 5, interval: 7, minInterval: 4.5, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(3), MID(2, 35)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'candy', effect: { kind: 'stun', stunKind: 'distract', duration: 14 },
        text: 'お菓子に気を取られる',
        trace: '土管の中に、お菓子の包み紙が4枚。きっちり4等分したあとがある。' },
      { kind: 'taboo', type: 'maxOnField', max: 4,
        text: '仲間を同時に5体以上出さない（4対4が礼儀）',
        trace: '地面に線が引いてあり、こちら側に丸が4つ。5つ目を描こうとして、消したあとがある。' },
      { kind: 'manner', type: 'timeLimit', seconds: 120,
        text: '120秒以内に倒す',
        trace: '基地の壁に「5じのチャイムでかえる」。長くは遊べないらしい。' },
    ],
  },
  yukionna: {
    level: 15, danger: 3, reward: { orbs: 600 },
    rumor: '吹雪の晩、峠の小屋の戸を、白い着物の女がたたくらしい。',
    site: { name: '峠の小屋', spots: ['戸口', '凍った水おけ', 'いろり', '窓の霜', '雪に埋もれたわらじ'] },
    nestName: '雪の小屋', nestHp: 850,
    bossTrigger: { type: 'time', seconds: 30 },
    special: {
      // 問い・選択肢・返事は data/text.js の OPENING_CHOICE。correct は正解の番号（0から。「言わない」）
      // effects は、答えごとにボスに起きること（options と同じ並び）: 手がゆるむ / 凍らせる間隔が短くなる / 怒って強くなる
      openingChoice: { ...(OPENING_CHOICE.yukionna || {}), correct: 0, effects: [{ ease: { mul: 1.6, seconds: 40 } }, { freezeMul: 0.6 }, { atkMul: 1.3 }] },
    },
    boss: { hp: 3000, atk: 26, interval: 1.6, range: 'far', speed: 'slow', size: 'normal', ability: { projectile: true, freeze: { duration: 2.5, cooldown: 9 } } },
    spawn: { firstDelay: 5, interval: 6.5, minInterval: 4, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(3), MID(2, 30), BIG(1, 120)] },
    rules: [
      { kind: 'weak', type: 'hitBy', tag: 'fire', damageMul: 1.5, flinch: 1.6,
        text: '火を持つ仲間に怯む',
        trace: 'いろりの灰だけ、きれいによけて雪が積もっている。火が、苦手らしい。' },
      { kind: 'taboo', type: 'maxOnField', max: 4,
        text: '仲間を同時に5体以上出さない（吹雪で見失う）',
        trace: '雪の上の足あとを数えると、5人目から先が消えている。吹雪の中では、4人までしか見えないようだ。' },
      { kind: 'manner', type: 'openingChoice',
        text: '開戦時の問いかけに正しく答える',
        trace: (OPENING_CHOICE.yukionna || {}).trace || '' },
    ],
  },
  hand: {
    level: 16, danger: 3, reward: { orbs: 660 },
    rumor: '夜の公園のブランコを、大きな手だけがこいでいるらしい。',
    site: { name: '夜の公園', spots: ['ブランコ', '砂場の手形', '鉄棒', '水飲み場', '落とし物の手袋'] },
    nestName: 'ねぐら', nestHp: 875,
    bossTrigger: { type: 'time', seconds: 35 },
    boss: { hp: 4400, atk: 44, interval: 1.7, range: 'mid', speed: 'slow', size: 'normal', ability: { remoteHand: true, splashRadius: 40 } },
    spawn: { firstDelay: 5, interval: 6.5, minInterval: 4, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(3), MID(2, 30), BIG(1, 120)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'pomade', effect: { kind: 'stun', stunKind: 'flinch', duration: 10, knockback: 120 },
        text: 'ポマードで手がすべる',
        trace: '鉄棒の一本だけ、ぬるぬるしている。その下に、大きな手形がすべったあと。' },
      { kind: 'taboo', type: 'banDeploy', role: 'ranged',
        text: '遠距離の仲間を出さない（手の届かない所からは卑怯）',
        trace: '砂場に「とおくからは ずるい」と、指で書いてある。字が、とても大きい。' },
      { kind: 'manner', type: 'timeLimit', seconds: 90,
        text: '90秒以内に倒す',
        trace: '公園の時計に、手あかがびっしり。長い握手は、手がつかれるらしい。' },
    ],
  },
  doll: {
    level: 17, danger: 4, reward: { orbs: 720 },
    rumor: '閉まった洋品店の飾り窓で、黄色いマネキンの向きが、毎晩ちがうらしい。',
    site: { name: '閉まった洋品店', spots: ['飾り窓', '試着室', 'レジ台', '倉庫の箱', '裏口'] },
    nestName: '飾り窓', nestHp: 950,
    bossTrigger: { type: 'time', seconds: 35 },
    boss: { hp: 3600, atk: 17, interval: 0.8, range: 'far', speed: 'slow', size: 'normal', ability: { projectile: true, takenMul: 0.8 } },
    spawn: { firstDelay: 5, interval: 6.5, minInterval: 4, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(3), MID(2, 30), BIG(1, 120)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'camera', effect: { kind: 'stun', stunKind: 'flinch', duration: 12 },
        text: 'カメラを向けている間は動かない',
        trace: '防犯カメラの映像では、マネキンは一度も動いていない。見られている間は、動かないらしい。' },
      { kind: 'taboo', type: 'maxAllyDeaths', max: 2,
        text: '仲間を3体以上倒されない',
        trace: '床に、おもちゃの弾が転がっている。倒れた人形が、2体まで、きちんと並べてある。' },
      { kind: 'manner', type: 'noNestAttack',
        text: 'ねぐら（飾り窓）に触れずに本体だけ倒す',
        trace: '飾り窓のガラスに「おさわり禁止」の札。ガラスだけは、ぴかぴかに磨いてある。' },
    ],
  },
  yeti: {
    level: 22, danger: 4, reward: { orbs: 1050 },
    rumor: '雪の山道に、ひとの倍はある裸足の足あとが、どこまでも続いているらしい。',
    site: { name: '雪の山道', spots: ['大きな足あと', '折れた枝', '雪洞', '凍った滝', '山小屋の軒先'] },
    nestName: '雪洞', nestHp: 1150,
    bossTrigger: { type: 'time', seconds: 45 },
    boss: { hp: 11000, atk: 100, interval: 2.0, range: 'near', speed: 'slow', size: 'large', ability: { harden: { below: 0.5, mul: 0.6 } } },
    spawn: { firstDelay: 5, interval: 5.5, minInterval: 3.4, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(2), MID(3, 15), BIG(1, 60)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'bone_meat', effect: { kind: 'stun', stunKind: 'distract', duration: 14 },
        text: '骨つき肉に気を取られる',
        trace: '雪洞の奥に、きれいにしゃぶった骨が積んである。肉には、目がないらしい。' },
      { kind: 'taboo', type: 'banDeploy', tag: 'water',
        text: '水に関わる仲間を出さない（凍る）',
        trace: '滝が、流れた形のまま凍っている。水のものは、ここでは動けなくなるようだ。' },
      { kind: 'manner', type: 'minTime', seconds: 90,
        text: '90秒以上経ってから倒す（雪がゆるむのを待つ）',
        trace: '軒先のつららから、しずくが落ちはじめている。雪がゆるむまで、待つのが山の決まりらしい。' },
    ],
  },
  tengu: {
    level: 24, danger: 4, reward: { orbs: 1200 },
    rumor: '山のいちばん高い杉の上から、夜な夜な、大きな笑い声が降ってくるらしい。',
    site: { name: '大杉の山', spots: ['大杉の根元', '石段', '修行の滝', '落ちた羽', '古いお堂'] },
    nestName: 'お堂', nestHp: 1250,
    bossTrigger: { type: 'time', seconds: 45 },
    boss: { hp: 8000, atk: 110, interval: 1.5, range: 'near', speed: 'normal', size: 'normal', ability: { knockback: 60, knockRadius: 70 } },
    spawn: { firstDelay: 5, interval: 5.5, minInterval: 3.4, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(2), MID(3, 15), BIG(1, 60)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'sake', effect: { kind: 'stun', stunKind: 'distract', duration: 14 },
        text: '地酒で上きげんになり、動きが鈍る',
        trace: 'お堂の前に、からのとっくりが並んでいる。横に、鼻歌のような字で「うまい」。' },
      { kind: 'taboo', type: 'banDeploy', role: 'fast',
        text: '速攻役の仲間を出さない（生意気だと怒る）',
        trace: '石段に「走るな」の立て札。走ったらしい者の下駄が、片方だけ木の上にある。' },
      { kind: 'manner', type: 'minTime', seconds: 90,
        text: '90秒以上、修行に付き合ってから倒す',
        trace: '滝のそばに線香が1本。燃えつきるまでが、修行の一区切りらしい。' },
    ],
  },
  mothman: {
    level: 29, danger: 5, reward: { orbs: 1600 },
    rumor: '橋の上の街灯に、赤い目をした大きな影がとまっているらしい。見た者は、足を止めるという。',
    site: { name: '川にかかる橋', spots: ['街灯の下', '橋のたもと', '欄干', '止まった時計', '公衆電話'] },
    nestName: '橋の塔', nestHp: 1400,
    bossTrigger: { type: 'time', seconds: 30 },
    boss: { hp: 9500, atk: 120, interval: 1.3, range: 'near', speed: 'fastish', size: 'normal',
      // 飛んでいる間（down 秒）は攻撃してこず、降りるとき（そのあと up 秒は地上）に急降下。air: true は「潜る」ではなく「飛ぶ」
      submerge: { down: 6, up: 14, damageMul: 1, air: true, diveMul: 2 } },
    spawn: { firstDelay: 5, interval: 5, minInterval: 3.2, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(1), MID(3, 10), BIG(2, 50)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'flashlight', effect: { kind: 'stun', stunKind: 'distract', duration: 12 },
        text: '懐中電灯の光に引き寄せられる',
        trace: '街灯のまわりだけ、鱗粉が積もっている。明かりを見ると、寄らずにはいられないらしい。' },
      { kind: 'taboo', type: 'noAttackDuringState', state: 'flying',
        text: '飛んでいる間に攻撃しない',
        trace: '欄干に、石を投げた者の書き置き。「飛んでいるときに手を出して、ひどい目にあった」。' },
      { kind: 'manner', type: 'maxAllyDeaths', max: 2,
        text: '倒された仲間が2体以内のうちに倒す',
        trace: '橋のたもとに、花が2本だけ供えてある。3本目を置く場所は、あけてある。' },
    ],
  },
  mega: {
    level: 34, danger: 5, reward: { orbs: 2000 },
    rumor: '町はずれの古い工場で、石や鉄くずが、ゆっくり宙に浮いているらしい。',
    site: { name: '古い工場', spots: ['浮いた鉄くず', '制御盤', 'へこんだ床', 'さびたクレーン', '計器の針'] },
    nestName: '格納庫', nestHp: 1550,
    bossTrigger: { type: 'time', seconds: 30 },
    boss: { hp: 16000, atk: 120, interval: 1.6, range: 'near', speed: 'slowish', size: 'normal', ability: { slowAura: { radius: 150, power: 'weak' } } },
    spawn: { firstDelay: 5, interval: 5, minInterval: 3.2, accel: 0.97, table: [DASH(1, 15), SHOT(1, 30), SMALL(1), MID(3, 10), BIG(2, 50)] },
    rules: [
      { kind: 'weak', type: 'useItem', item: 'sonic', effect: { kind: 'stun', stunKind: 'flinch', duration: 12 },
        text: '音波装置で機械が狂う',
        trace: '制御盤のそばで笛を吹いた日の記録。「針がぜんぶ、でたらめを指した」とある。' },
      { kind: 'taboo', type: 'banDeploy', tag: 'large',
        text: '大型の仲間を出さない（重力でつぶれる）',
        trace: 'へこんだ床の形が、大きな足あとと同じ。大きいものほど、重くなるらしい。' },
      { kind: 'manner', type: 'carHits', max: 1,
        text: '朧車に一度も触れさせずに倒す',
        trace: 'クレーンの下に、ぺしゃんこの荷車。一度さわられたら、おしまいのようだ。' },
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

// 調査で「外れ」の場所を調べたときの文は data/text.js
export { MISS_TEXTS } from './text.js';
