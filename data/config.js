// ゲーム全体の設定（すべて仮値）。ここを書き換えるだけで調整できる。
export const CONFIG = {
  title: '未確認大都市',
  screen: { w: 1280, h: 720 },

  // ---- 戦闘 ----
  lane: {
    carX: 120, // 朧車の中心
    nestX: 1576, // 敵の拠点（ねぐら・砦）の中心（追加仕様08: 戦場の長さを1.4倍にした。もとは 1160）
    worldW: 1696, // 戦場ぜんたいの横幅（朧車の左の余白 120 ＋ 道のり 1456 ＋ 拠点の右の余白 120）。画面には、このうち 1280 ぶんが映る
    groundY: 440, // 地面の高さ
    spawnOffset: 50, // 朧車・拠点からどれだけ離れた所に出現するか
  },
  // 戦闘中の見た目の大きさ（見た目だけ。当たり判定・射程・速さ・位置の計算は変えない）
  battleView: {
    unitScale: 1.3, // IDKと人間を描く倍率（第3・第4形態、大型、ボスの比率はそのまま）
    baseScale: 1.2, // 朧車と敵の拠点を描く倍率
    rowTop: -4, rowBottom: 50, // 同じ場所にいるキャラを、足元の高さで上下にずらす幅（地面からの点。手前=下のものを後から描く）
  },
  // 敵を倒すと、その場で霊力がもらえる（量は data/enemies.js の soul）。霊力の上限は超えない。「霊力増加」の倍率は掛けない。
  killEnergy: {
    capPerBattle: 2400, // 追加仕様08: 敵が増えたので、上限も上げた（もとは 800）
    capPerBattleOld: 800, // 1回の戦闘でもらえる合計の上限（拠点やボスをわざと残して、湧く敵で稼ぎ続けるのを防ぐ）
  },
  energyStart: 100, // 霊力の開始値（上限と回復は朧車の強化で決まる）
  range: { none: 0, near: 14, mid: 170, far: 320 }, // 射程（相手との隙間、px）
  speed: { none: 0, verySlow: 18, slow: 30, slowish: 38, normal: 50, fastish: 62, fast: 80, veryFast: 110 }, // 移動速度（px/秒）
  size: { small: 20, normal: 26, large: 42, huge: 64 }, // 当たり判定の半径
  baseRadius: 55, // 朧車・拠点の当たり判定の半径
  dashSpeedMul: 4, // 「一気に走る」の速度倍率
  flyHeight: 56, // 飛行するIDKが浮く高さ
  holdLineRatio: 0.42, // 「待て」のとき仲間が止まる位置（朧車→拠点の何割の所か）
  holdBand: 40, // 「待て」の線の幅。これより先へ出た仲間は「待て」でも止まらない
  stationaryBossOffset: 130, // 動かないボスが拠点からどれだけ手前に立つか
  escortArriveOffset: 110, // 「届ける」作法で、拠点からこの距離まで来たら到着
  escortCountZone: 140, // 到着の瞬間、拠点からこの距離にいる仲間を「届いた数」に数える

  // ---- バランスの決まり（仕様書7-2） ----
  rules: {
    fieldMax: 20, // 場に同時にいられる味方（朧車の強化「乗りこみ」で、最大40まで増える。小さいおじさんは1組で1体ぶん）
    enemyMax: 30, // 場に同時にいられる敵（ステージごとに enemyMax で変えられる。最大40）。これを超えるあいだは、新しい敵は出てこない
    damageSpread: 0.1, // 攻撃の強さのばらつき（±1割）。「あと1回で倒せるか」の境目で勝敗が決まりきるのを防ぐ
    sameDelay: Number(globalThis.process?.env?.SAMEDELAY ?? 0.5), // 場に同じ仲間が1体いるごとに、その仲間の再出撃がこの割合ずつ延びる（1種類だけを出し続けて押し切れないように。追加仕様08 P6-3）
    sameMax: 99, // 同じIDKを場に出せる数（追加仕様08: 何体でも出せる。例外はクラーケンと昼の二宮金次郎像の1体まで＝ability.maxSame）
    repeatAdd: 0, // 同じIDKを続けて出すたびに、再出撃の時間がこの割合ずつ延びる（0で無効）
    repeatMax: 3, // 延びる上限（倍）
    ccImmune: 5, // 足止め・吹き飛ばしを受けたあと、両方とも受けない秒数
    ccBigMul: 0.5, // ボスと大型は、足止めの時間・吹き飛ばしの距離がこの倍率
    healCapPerSec: 0.03, // 回復は1体につき毎秒、最大体力のこの割合まで
    healBossMul: 0.5, // ボスの回復はこの倍率
    // ---- 追加仕様05で足した3つの効果（これ以外は増やさない）----
    // 鈍足: 敵の移動と攻撃を遅くする。同じ敵には常に1つだけ（強い方が勝つ）。ボスと大型は半分。足止めの「5秒の決まり」とは別枠
    slow: { weak: 0.2, strong: 0.4, bigMul: 0.5 },
    // 加速: 味方の移動と攻撃を一時的に速くする。同じ味方には常に1つだけ。duration 秒つづき、切れてから gap 秒はかけ直せない
    haste: { weak: 0.15, strong: 0.3, duration: 5, gap: 5 },
    // 超ダメージ: 確率で出る大きな一撃（確率は能力ごと）。ふつうの mul 倍、ボスには bossMul 倍まで
    crit: { mul: 3, bossMul: 2 },
    // ---- 追加仕様06（戦い方そのものが違う10体）。効果は今までの7種類の範囲内 ----
    squadGrowGap: 28, // 組（小さいおじさん）が倒れても、がしゃどくろが大きくなるのは、この秒数に1回まで
    statueRegen: Number(globalThis.process?.env?.SREGEN || 1.15), // 昼の二宮金次郎像が立っている間、霊力の回復にかかる倍率
    statueGuard: 0.5, // 昼の二宮金次郎像が立っている間、朧車が受けるダメージにかかる倍率
    statueOffset: 220, // 昼の二宮金次郎像が立つ場所（朧車の中心から）
    contraryWeak: { seconds: 3, mul: 0.75, speedShare: 0.5 }, // 天邪鬼: 回復を受けたあと seconds 秒は mul 倍に弱る。攻撃の速さは、攻撃力の上がり幅の speedShare ぶんだけ上がる
    pairs: [{ ids: ['suppai', 'doll'], rate: 1.1 }], // いっしょに場にいると、攻撃が少し速くなる組（加速とは別枠。重ならない）
    mimicShape: ['projectile', 'remoteHand', 'splashRadius', 'multiTarget'], // ドッペルゲンガーがまねる「攻撃の形」
    mimicNumeric: ['rampUp', 'echoHit', 'echoCount', 'splashEcho', 'bonusVsRole', 'fullHpHaste', 'pierce', 'pierceAll', 'takenMul', 'harden', 'everyN', 'dash'], // 第4形態がまねる、数値だけの固有能力（特殊効果を含まないもの）
    // ---- 追加仕様07 ----
    // 毒: 受けた敵が、しばらくの間じわじわダメージを受け続ける（時間と強さは能力ごと。data/idk.js の poison）。同じ敵には常に1つだけ。ボスと大型は半分
    // noKill … true にすると、毒だけでは体力を1より下に減らさない（検証で比べて、false にした。docs/バランス検証_追加仕様07.md）
    poison: { bigMul: 0.5, tick: 0.5, noKill: !!Number(globalThis.process?.env?.POISON_NOKILL || 0) },
    abduct: { push: 90, back: 70, minGap: 260, repeatWindow: 30, repeatMul: 0.5 }, // 連れ去り（宇宙人）: push=ボス・大型を押す距離 / back=拠点の前のどこへ戻すか / minGap=拠点にこれより近い相手は連れ去らない / 30秒以内に続けて受けると半分
    leapRange: 70, // バニーマンが、いちばん前の相手を飛び越える距離（相手との隙間）
    // ハメを0にする決まり: 足止め・吹き飛ばし・連れ去りを、一度も攻撃できないまま続けて受けると、「受けない時間」が add 秒ずつ延びる（max まで。攻撃できたら元に戻る）
    ccChain: { add: Number(globalThis.process?.env?.CCCHAIN ?? 4), max: 20 },
    trialSpawnMul: 0.6, // 腕試しの手下が出る間隔の倍率（追加仕様08: 仲間を何体でも出せる分、手下も増やす）
    itemCooldown: 10, // 道具は種類ごとに、使ったあとこの秒数は使えない
    itemCarry: 3, // 1回の戦闘で使える、道具1種類あたりの個数
    enrageAfter: 300, // この秒数を過ぎると敵が大幅に強化される
    enrageAtkMul: 3,
    enrageSpeedMul: 1.5,
    enrageSpawnMul: 0.4,
  },

  // ---- 編成 ----
  partyMax: 5, // 出撃するIDKの数
  loadoutMax: 3, // 朧車に積む道具の種類

  // ---- 育成 ----
  growth: {
    maxLevel: 50,
    perLevel: 0.06, // レベル1つごとの体力・攻撃の伸び（敵のレベルも同じ式）
    costA: 20, costB: 10, costC: 0.6, // レベルを上げる霊玉 = A + B*Lv + C*Lv*Lv
    form2Level: 10,
    form3Scale: 1.18, // 第3形態を戦闘で大きく見せる倍率（見た目だけ）
    form3Level: 30,
    form2Mul: 1.2, // 第2形態の体力・攻撃の倍率
    form3Mul: 1.2, // 第3形態で更にかかる倍率の基本（IDKごとに forms[2].statMul で上書き。能力が強いほど小さくする）
    // 存在進化（第4形態）。条件: 第3形態・レベル form4Level 以上・同じ種類を本人のほかに form4Need 体（素材として消える）
    form4Level: 40,
    form4Need: 20,
    form4Mul: 1.25, // 第3形態の数値に、さらにかかる倍率
    dupBonus: 0.03, // 同じIDKを重ねて仲間にしたときの伸び（1体ごと）
    dupMax: 10,
    foodPerLevel: 2, // 好物をこの数あげると、霊玉なしでレベルが1上がる
  },
  // 朧車の強化。levels[0] が最初。cost の霊玉で次の段階へ。
  car: {
    levels: [
      { hp: 1000, cap: 500, regen: 10 },
      { cost: 300, hp: 1200, cap: 650, regen: 11 },
      { cost: 900, hp: 1450, cap: 800, regen: 12 },
      { cost: 2200, hp: 1750, cap: 1000, regen: 13 },
      { cost: 5000, hp: 2100, cap: 1200, regen: 14 },
    ],
  },

  // ---- 提灯（追加仕様08 P4-3）: 戦闘中に霊力を払うと、朧車の提灯が1つ灯り、その戦闘のあいだ、霊力の回復と上限が上がる ----
  lantern: {
    max: 8,
    cost: (globalThis.process?.env?.LCOST || '50,80,120,180,270,400,600,900').split(',').map(Number), // 何個目を灯すのに要る霊力（あとの提灯ほど高い。途中まで灯すのが、いちばん得になるように）
    regen: Number(globalThis.process?.env?.LREGEN || 0.2), // 1つ灯すごとに、霊力の回復がこの割合ずつ上がる（足し算）
    cap: 80, // 1つ灯すごとに、霊力の上限がこれだけ上がる
  },
  // ---- 朧車の強化（追加仕様08 P4-4）: 霊玉を払って、項目ごとに1段階ずつ上げる。ずっと残る ----
  // base … 強化0のときの値。per … 1段階ごとの伸び。段階の上限は max。章ごとの上限は chapterCap（その章までに上げられる段階）。
  carUp: {
    max: 10,
    chapterCap: [2, 4, 6, 8, 10], // 第1章のあいだは2段階まで … 第5章で10段階まで
    cost: (lv) => Math.round(120 * (lv + 1) ** 1.55 / 10) * 10, // lv → lv+1 にする霊玉（120, 350, 660, …, 約4300）
    items: [
      { id: 'regen', name: '霊力のわき', text: '戦闘中の霊力の回復が速くなる', base: 10, per: 0.8 },
      { id: 'cap', name: '霊力のうつわ', text: '霊力の上限が上がる', base: 500, per: 70 },
      { id: 'lantern', name: '提灯', text: '戦闘開始時に、提灯が最初からいくつか灯っている', base: 0, per: 0.4 }, // 0.4 × 段階（切り捨て）＝最大4つ
      { id: 'crew', name: '乗りこみ', text: '場に同時にいられる仲間の数が増える', base: 20, per: 2 },
      { id: 'body', name: '車体', text: '朧車の体力が上がる', base: 1000, per: 120 },
      { id: 'reward', name: 'ごほうび', text: '敵を倒したときにもらえる霊力が増える', base: 1, per: 0.06 },
      { id: 'redeploy', name: '出なおし', text: '再出撃までの時間が少し短くなる', base: 1, per: -0.015 }, // 最大15%
    ],
  },

  // ---- 報酬 ----
  rewards: {
    loseRatio: 0.25, // 負けたときにもらえる霊玉の割合（手間賃）
    befriendBonus: 1.5, // 仲間にできたときの霊玉の倍率
    firstClearMul: 2, // 侵攻のステージを初めて落としたときの倍率
    trialEvidenceChance: 0.5, // 腕試しに勝ったとき証拠が出る確率
    nightMul: 2, // 深夜の侵攻の報酬倍率
    ushiMul: 4, // 丑三つの侵攻の報酬倍率
    tailTrial: 0.15, // 腕試しでルール3つを守って勝ったとき、尾ひれが出る確率
    tailBoss: 0.25, // 章のボスを倒したとき、尾ひれが出る確率
  },

  // ---- 噂と調査 ----
  rumor: {
    realChance: { 3: 1, 2: 0.85, 1: 0.55 }, // 信憑度ごとの「本物」の確率
    rewardMul: { 3: 1, 2: 1.15, 1: 1.4 }, // 信憑度が低いほど報酬は多い
    credWeights: { 3: 3, 2: 4, 1: 3 }, // 信憑度の出やすさ
    refreshCost: 20, // 噂を集めなおす霊玉
    nothingOrbs: 15, // ガセだったときの手間賃
    residentWeight: 2, // 住民が呼ぶ噂の出やすさの上乗せ
    ambushChance: 0.5, // ガセのうち「人間の待ち伏せ」になる割合
    quickAfter: 3, // 同じIDKをこの回数仲間にすると、調査を省いてすぐ腕試しができる（ルールは3つとも開示）
  },
  investigate: {
    spots: 5,
    picks: 3,
    evidenceChanceHit: 0.5, // 当たりの場所で証拠が出る確率
    evidenceChanceMiss: 0.12,
    missOrbs: [5, 15],
    evidenceWeights: { photo: 30, footprint: 30, hair: 25, recording: 20, tail: 0 }, // 尾ひれは rewards の tailTrial / tailBoss の場面でだけ出る
  },

  // ---- 街 ----
  town: {
    tile: 48, // 1マスの大きさ（画面の点。拡大率1のとき）
    baseSize: 12, // 最初の土地の広さ（マス）
    perStage: 1, // 侵攻でステージを1つ落とすごとに広がるマス数（端数切り捨て）
    landStep: 2, // 土地を1回買うと広がるマス数
    maxSize: 96, // 土地の広さの上限（取り戻した土地＋買った土地）
    landCostBase: 200, // 土地を買う霊玉（1回で縦横2マスずつ広がる）
    landCostGrowth: 1.3, // 買うたびに値段がこの倍率で上がる
    offlineMaxDays: 14, // 閉じていた間の生産を計算する上限（日）
    noWorkerRate: 0.7 / 3, // 店員がいない店も、ゆっくり作る（普通の店員の3分の1の速さ。追加仕様08）
    openStock: 0.5, // 新しく建てた店は、在庫がこの割合だけ入った状態で開店する
    yorozuPrice: 90, // よろず屋で、道具を1個買う霊玉（ふつうに作れば安く済む、とわかる程度に高め）
    toolboxEach: 3, // はじめての道具箱: 新しく始めたとき、すべての道具をこの数ずつ持っている
    affinity: { good: 1.0, normal: 0.7, bad: 0.4 }, // 店との相性ごとの生産の速さ（得意・普通・苦手）
    moodSpeed: 0.08, // 機嫌1つごとの、仕事（生産）の速さの上乗せ
    friendDistance: 8, // この距離（マス）以内にほかの住民の家があると「話し相手がいる」
    refundRatio: 0.5, // 撤去で戻る霊玉
    furnitureStart: 3, // 住みはじめた日から置いてある、好みの家具の数
    furnitureDays: 2, // 住んで何日ごとに、好みの家具が1つ増えるか
    walkSpeed: 1.8, // 住民が歩く速さ（マス/秒）
    farDistance: 16, // 駅が営業しているとき、これより遠い行き先へは速く移動する（電車に乗ったことにする）
    farSpeed: 8, // そのときの速さ（マス/秒）
    trainSpeed: 3, // 線路の上を走る電車の速さ（マス/秒）
    chatDistance: 2.2, // この距離（マス）以内にいると立ち話をする
  },
  // ---- 住民のおねがい ----
  requests: {
    max: 3, // 同時に出ている数
    perDay: 3, // 1日に新しく出る数
    gap: [120, 420], // 次のおねがいが出るまでの秒数（この間のどこか）
    life: 86400, // 放っておくと消えるまでの秒数（何も失わない）
    baseOrbs: 30, // お礼の霊玉 = baseOrbs + perChapter × いまの章
    perChapter: 12,
    orbCap: 300, // 1日にもらえる霊玉の合計の上限（育成が速くなりすぎないように）
    evidenceChance: 0.15, // たまに証拠ももらえる
    cheer: 86400, // かなえたあと、機嫌が1つ上がっている秒数
  },
  // 時間帯の境目（時）
  time: { morning: 5, day: 10, evening: 16, night: 19 },
};

export function levelCost(lv) {
  const g = CONFIG.growth;
  return Math.round(g.costA + g.costB * lv + g.costC * lv * lv);
}
// レベルによる体力・攻撃の倍率（味方も敵も同じ式）
export function levelMul(lv) {
  return 1 + CONFIG.growth.perLevel * (lv - 1);
}

// 強さの予算（仕様書7-3）。tools/balance.mjs が、コストあたりの点数が揃っているかを確かめるのに使う。
// コスト1あたりの点数 = （体力点 + 攻撃点 + 再出撃の速さ）÷ コスト + 固有能力の点
// 攻撃点は射程・速さで増える。固有能力は点数に換算して足す＝能力が強いIDKほど、素の数値は低くてよい。
// 重みは、検証機能の採用時勝率と大きくずれないように合わせてある。
export const BUDGET = {
  hp: 0.12, // 体力1あたり
  dps: 1.8, // 1秒あたりの攻撃1あたり
  rangeMul: { none: 1, near: 1, mid: 1.6, far: 3.8 }, // 射程が長いほど攻撃点が増える
  speedMul: { none: 0.8, verySlow: 0.85, slow: 0.92, slowish: 0.96, normal: 1, fastish: 1.05, fast: 1.1, veryFast: 1.15 },
  redeploy: 20, // 再出撃が早いほど加点（この値 ÷ 再出撃秒）
  // 固有能力の点（コスト1あたり）
  ability: {
    poison: 0.35, leap: 0.15, tunnel: 0.1, abduct: 0.3, selfSplash: 0.35, charge: 0.3, // 追加仕様07（毒は強さの予算に入れ、そのぶん素の数値を下げる）
    energyRegenMul: 0.5, energyCapAdd: 0.1, wrap: 0.4, knockback: 0.2, lifesteal: 0.2, splashRadius: 0.35, regen: 0.2,
    flying: 0.1, dash: 0.05, dryAfter: -0.1, stunOnHit: 0.25, dashStun: 0.15, auraHeal: 0.25, multiTarget: 0.4, spawnCount: 0.5, fullHpHaste: 0.1,
    echoHit: 0.15, rampUp: 0.25, altShot: 0.2, lastStrike: 0.15, sleep: 0.35, sleepBonus: 0.15, secondWind: 0.15, revive: 0.5,
    entryStun: 0.3, splashEcho: 0.3, killHeal: 0.1, warp: 0.1, echoCount: 0.1, // 第4形態の能力
    // 追加仕様05（鈍足・加速・超ダメージと、新しい10体の攻撃の形）
    slowAura: 0.3, hasteAura: 0.25, crit: 0.1, combo: 0.3, slowOnHit: 0.1, pierce: 0.15, pierceAll: 0.15, harden: 0.15, deathKnock: 0.1,
    // 追加仕様06（戦い方そのものが違う10体）
    squad: 1.2, contrary: 0.5, statue: 0.2, statueStep: 0.05, flurry: 0.2, web: 0.45, tails: 0.4, grow: 0.4, hidden: 0.5, lift: 0.2, mimic: 0.6, lastShot: 0.1,
    dive: 0.3, freeze: 0.3, freezeBonus: 0.15, knockRadius: 0.15, everyN: 0.2, takenMul: 0.2, intervalMul: 0.2, speedMul: 0.05,
  },
};

// 夜（18時〜6時）か。端末の時刻で決まる（二宮金次郎像）。検証や確認では globalThis.__hour で時刻を決められる
export function isNight(date = new Date()) {
  const h = globalThis.__hour ?? date.getHours();
  return h >= 18 || h < 6;
}
