// IDK（妖怪・都市伝説・未確認生物）のデータ。数値はすべて仮値。range / speed / size のキーは data/config.js を参照。
//
// role … 役割。wall=壁 / fast=速攻 / power=火力 / ranged=遠距離 の4種類のみ（増やさない）。
// tags … ルール判定で使う属性。water=水に関わる / large=大型（足止め・吹き飛ばしが半減）/ blade=刃物 / fire=火を持つ
// 台詞 … data/text.js の IDK_LINES（id ごと）に書く。
// color … 差し色（第1・第2形態の仮の絵は白黒＋この1色。第3形態は多色＋光）
//
// 特殊効果は「回復・足止め・吹き飛ばし・霊力増加」の4種類だけ（仕様書7-1）。
// ability に書ける項目（どれも上の4種類か、数値・攻撃の形の違い）:
//   [数値・形]  dryAfter, dryDamageMul … 出撃から dryAfter 秒後、受けるダメージが dryDamageMul 倍
//               dash … 出撃直後、敵に出会うまで一気に走る ／ flying … 飛行（ボス以外の近接攻撃が届かない）
//               splashRadius … 攻撃が当たった所からこの半径の敵すべてに当たる ／ hop … 跳ねる（演出）
//               multiTarget … 射程内の敵をこの数まで同時に攻撃 ／ spawnCount … 1回の出撃で出る数
//               fullHpHaste … 体力が満タンのとき、攻撃間隔がこの倍率 ／ bonusVsRole {役割: 倍率}
//               remoteHand, projectile … 演出のみ
//               rampUp {per, max} … 攻撃するたびに攻撃力が per ずつ上がる（max まで。倒されると元に戻る）
//               echoHit … 攻撃のあと、この倍率でもう1回当たる（吹き飛ばしは付かない）。echoCount … その回数（無ければ1）
//               splashEcho … 範囲攻撃が当たった敵それぞれに、この倍率でもう1回当たる ／ warp … 出撃した瞬間に前線へ現れる
//               lastStrike.both … 足止めと吹き飛ばしの両方を、別々の敵に1体ずつ出す
//               altShot {fireMul, sparkMul, stun} … 炎（fireMul 倍）と電気（sparkMul 倍＋stun 秒の足止め）を交互に撃つ
//               sleepBonus … 自分が眠らせた敵への、自分の攻撃の倍率
//               lastStrike {mul, stun, knockback} … 倒されるとき、いちばん近い敵に一撃。半々で、足止め（stun 秒）か、吹き飛ばし＋ダメージ（攻撃の mul 倍）
//   [回復]      secondWind … 体力が尽きたとき、1回の出撃につき一度だけ、最大体力のこの割合で踏みとどまる
//               revive {delay} … 倒れても delay 秒後に一度だけ全回復して立ち上がる（倒れている間は狙われず、壁にもならない）。回復の上限の例外
//   [回復]      killHeal … 敵を倒すと、最大体力のこの割合を回復（毎秒の上限は守る）
//               lifesteal … 与えたダメージのこの割合を回復 ／ regen … 毎秒、最大体力のこの割合を回復
//               auraHeal {radius, rate} … まわりの味方を毎秒、最大体力の rate ずつ回復（重ならない）
//   [足止め]    sleep {duration, cooldown, targets} … cooldown 秒ごとに、いちばん後ろにいる敵を targets 体（無ければ1体）眠らせる（どこにいても届く）
//               entryStun … 出撃した瞬間、場の敵全体をこの秒数だけ足止め（1回の出撃で1度）
//               wrap {duration, cooldown, targets} … 敵に巻き付いて止める ／ dashStun … 走り込みの初撃で止める秒数
//               stunOnHit {duration} … 攻撃が当たると止める
//   [吹き飛ばし] knockback … 攻撃した敵を後ろへ飛ばす距離(px) ／ knockbackSplash … その範囲
//   [霊力増加]  energyRegenMul … 場にいる間、霊力の回復が何倍か（同時に1体分だけ有効）／ energyCapAdd … 上限の上乗せ
//
//   ---- 追加仕様05で足した3つの効果（鈍足・加速・超ダメージ。強さは data/config.js の rules.slow / haste / crit）と、新しい攻撃の形 ----
//   [鈍足]      slowAura {radius, power} … まわりの敵を遅くする（power は 'weak' か 'strong'）／ slowOnHit {chance, power, duration} … 攻撃が当たると、確率で遅くする
//   [加速]      hasteAura {radius, power} … まわりの味方を一時的に速くする（かけ直しまでに間がある）
//   [超ダメージ] crit {chance, first} … 確率で大きな一撃（first: true なら、連続攻撃の1発目だけ）
//   [数値・形]  combo {stunChance, stun, slowChance, slow, slowT, finalMul} … 4発でひとまわり（2発目=確率で足止め / 3発目=確率で鈍足 / 4発目=finalMul 倍）
//               pierce … いちばん前の敵をこの数だけすり抜けて、その後ろの敵を攻撃 ／ pierceAll … すり抜けた敵にも当たる
//               harden {below, mul} … 体力が below の割合を切ると、受けるダメージが mul 倍 ／ takenMul … 受けるダメージの倍率（防弾チョッキ）
//               intervalMul … 攻撃の間隔の倍率 ／ speedMul … 移動の速さの倍率 ／ everyN {n, radius, mul} … n 回攻撃するたびに、広い範囲に mul 倍
//               dive {mul, radius, stun} … 飛んで前線を越え、降りる所で mul 倍の一撃（radius=範囲、stun=先に足止めする秒数）。降りたあとは地上で戦う
//   [足止め]    freeze {duration, cooldown, radius} … cooldown 秒ごとに、攻撃が当たった相手を凍らせる（radius があれば、そのまわりも）／ freezeBonus … 凍っている相手への自分の攻撃の倍率
//   [吹き飛ばし] knockRadius … 攻撃した相手のまわりの敵も吹き飛ばす ／ deathKnock {radius, knockback} … 倒れるとき、近くの敵を吹き飛ばす
//
// active … 生活の型の名前（図鑑に出すだけ。実際の時間割は life に書く）。morning=朝型 / day=昼型 / night=夜型 / evening_night=夕方〜夜 / dawn_dusk=夜明けと夕方
// wish   … 住みたがる場所。type: near（tile が dist マス以内に count 個。diag=斜めも数える）
//          / building（その種類の建物に住む） / crossroad（道の交差点のとなり） / bigPond（size マス以上つながった池のとなり）
// shop   … 得意な店（そこで働くと生産が速い。2つあるときは並びで書く）。likes … 好みの家具（住んだ日数に応じて、この順で家に増えていく。data/furniture.js）
// hangout … 自由時間に行くお気に入りの場所（tiles は街に置くものの id。近いほうへ行く）
// dislike … 苦手な店（そこで働くと生産が遅い）。friend … 相性の良い仲間（街にいると機嫌が少し上がる）
// life   … 1日の生活。時刻は端末の時刻（0〜23時）。wake=起床 / work=勤務（[開始, 終了] の並び）/ nap=昼寝 / sleep=就寝 / holidays=休日の曜日（0=日…6=土）
//          勤務時間の途中に食事を1回とる（いちばん長い勤務のまんなかの1時間）。
// rumorChapter … 侵攻のこの章に入ると噂が出る（0 = 最初からの仲間。1章を越えると腕試しの噂に出る。6 = 第5章をすべて落としたあと）
// wide   … 絵の横幅が広い。数字のときは、横長の絵をふつうの何倍の幅まで広げて出すか（妖怪っず 1.7、スカイフィッシュ 1.5）
// float  … 空を飛ぶ。戦闘と街で、地面から浮かせて出す（半径の何倍ぶん浮かせるか。見た目だけ）
// forms  … [第1, 第2, 第3, 第4] 形態。第4形態（存在進化）は ability（上書き）と abilityText を持つ。数値は第3形態×growth.form4Mul（statMul があればそれ）。条件は data/config.js の growth.form4Level / form4Need。
//          look は見た目の説明（画像を作るときの手がかり）。第2形態も ability / abilityText を持てる（無ければ第1形態と同じ）。
//          第3形態は ability（上書き）、abilityText、statMul（数値の伸び。能力が強いほど小さく）、require を持つ。
// attracts … 住民になったとき、呼び寄せやすい噂のIDK
import { TEMP_NAMES } from './names.js';

export const ROLES = {
  wall: { name: '壁', color: '#4a90d9' },
  fast: { name: '速攻', color: '#e8c23a' },
  power: { name: '火力', color: '#d9534f' },
  ranged: { name: '遠距離', color: '#5cb85c' },
};

// 真の姿に必要なもの: 縁のある証拠2種を各8個＋尾ひれ1個＋好物15個（レベル30以上）
const need = (a, b) => ({ evidence: { [a]: 8, [b]: 8, tail: 1 }, food: 15 });

export const IDKS = [
  {
    id: 'jinmenken', name: '人面犬', lineage: '都市伝説', role: 'fast',
    cost: 50, hp: 120, atk: 15, interval: 0.8, range: 'near', speed: 'fast', redeploy: 2,
    size: 'small', color: '#c9a36b', tags: [],
    abilityText: '足が速く再出撃が早い',
    ability: {},
    description: '顔だけおじさんの犬。話しかけると「ほっといてくれ」と言うが、ついてくる。',
    active: 'night', food: 'bone_meat', shop: 'butcher', rumorChapter: 0, hangout: { tiles: ['road'], text: '道路沿い、路地' }, dislike: 'barber', friend: 'kuchisake',
    life: { wake: 18, work: [[20, 3]], sleep: 9, holidays: [1, 4] },
    wish: { type: 'near', tile: 'road', dist: 1, count: 1, text: '道路沿い' },
    likes: ['cardboard_bed', 'old_radio', 'yunomi', 'newspaper', 'kotatsu'],
    attracts: ['kuchisake', 'chupacabra'],
    forms: [
      { name: '人面犬', look: 'おじさんの顔をした中型犬' },
      { name: '高速人面犬', look: '残像が出るほど速い' },
      { name: 'はじまりの人面犬', look: '噂の元になった一匹。古い首輪', abilityText: '1回の出撃で2体同時に出る',
        ability: { spawnCount: 2 }, statMul: 1.0, require: need('photo', 'hair') },
      { name: '狛犬', look: '社を守る石の犬。金の後光', abilityText: '1回の出撃で3体同時に出る',
        ability: { spawnCount: 3 }, statMul: 1.1 },
    ],
  },
  {
    id: 'kappa', name: '河童', lineage: '妖怪', role: 'wall',
    cost: 75, hp: 400, atk: 12, interval: 1.2, range: 'near', speed: 'slowish', redeploy: 4,
    size: 'normal', color: '#6fbf73', tags: ['water'],
    abilityText: '出撃20秒後に皿が乾き、防御が下がる',
    ability: { dryAfter: 20, dryDamageMul: 1.5 },
    description: '川に住む。相撲ときゅうりが好き。皿が乾くと急に弱気になる。',
    active: 'day', food: 'cucumber', shop: 'greengrocer', rumorChapter: 0, hangout: { tiles: ['pond'], text: '池' }, dislike: 'kimono', friend: 'nessie',
    life: { wake: 6, work: [[9, 17]], sleep: 22, holidays: [3, 0] },
    wish: { type: 'near', tile: 'pond', dist: 1, diag: true, count: 1, text: '池のそば' },
    likes: ['tub_bath', 'pickle_barrel', 'sudare', 'mawashi_rack', 'water_jar'],
    attracts: ['nessie', 'tsuchinoko'],
    forms: [
      { name: '河童', look: '緑の体、頭に皿、背に甲羅' },
      { name: '大河童', look: '甲羅が大きく、皿に水草' },
      { name: '水神', look: '衣をまとい、水の輪を背負う', abilityText: '皿が乾かなくなる。周囲の味方を少しずつ回復',
        ability: { dryAfter: 0, auraHeal: { radius: 130, rate: 0.012 } }, statMul: 1.1, require: need('footprint', 'hair') },
      { name: '龍神', look: '水の龍の姿。金の後光', abilityText: '皿が乾かない。場の味方全員を少しずつ回復',
        ability: { dryAfter: 0, auraHeal: { radius: 9999, rate: 0.012 } }, statMul: 1.46 },
    ],
  },
  {
    id: 'zashiki', name: '座敷わらし', lineage: '妖怪', role: 'ranged',
    cost: 100, hp: 80, atk: 8, interval: 1.5, range: 'far', speed: 'slow', redeploy: 15,
    size: 'small', color: '#e58a8a', tags: [],
    abilityText: '場にいる間、霊力の回復+50%（同時1体分のみ）',
    ability: { energyRegenMul: 1.5, projectile: true },
    description: '古い家に住みつく子ども。いると家が栄える。人間の家からは、もう出ていった。',
    active: 'day', food: 'azuki_rice', shop: 'candy_shop', rumorChapter: 1, hangout: { tiles: ['park', 'old_house'], text: '遊び場、古い家' }, dislike: 'liquor', friend: 'hanako',
    life: { wake: 7, work: [[10, 15]], sleep: 20, holidays: [6, 0] },
    wish: { type: 'building', building: 'old_house', text: '古い家' },
    likes: ['zabuton', 'otedama_box', 'kokeshi', 'chabudai', 'kamidana'],
    attracts: ['hanako', 'ittan'],
    forms: [
      { name: '座敷わらし', look: 'おかっぱの子ども、着物' },
      { name: '蔵わらし', look: '着物が上等に、手に鍵' },
      { name: '福の神', look: '小さな小槌を持つ', abilityText: '霊力の回復がさらに増え、上限も上がる',
        ability: { energyRegenMul: 1.8, energyCapAdd: 200, projectile: true }, statMul: 1.0, require: need('recording', 'photo') },
      { name: '宝船のわらし', look: '宝船に乗る。金の後光', abilityText: '場にいる間、霊力の回復+100%・上限+350（同時1体分のみ）',
        ability: { energyRegenMul: 2.0, energyCapAdd: 350, projectile: true }, statMul: 1.18 },
    ],
  },
  {
    id: 'kuchisake', name: '口裂け女', lineage: '都市伝説', role: 'fast',
    cost: 200, hp: 220, atk: 70, interval: 0.9, range: 'near', speed: 'fast', redeploy: 12,
    size: 'normal', color: '#d9534f', tags: ['blade'],
    abilityText: '出撃直後に前線まで一気に走る',
    ability: { dash: true },
    description: 'マスクの女の人。足がとても速い。質問の答えには、こだわりがある。',
    active: 'night', food: 'bekko_ame', shop: 'ame_shop', rumorChapter: 2, hangout: { tiles: ['road', 'school'], text: '街角、通学路' }, dislike: 'barber', friend: 'jinmenken',
    life: { wake: 16, work: [[18, 1]], sleep: 7, holidays: [2, 5] },
    wish: { type: 'crossroad', text: '街角（道の交差点）' },
    likes: ['dresser', 'mask_box', 'scissors_stand', 'coat_rack', 'red_sofa'],
    attracts: ['jinmenken', 'hanako'],
    forms: [
      { name: '口裂け女', look: '長い髪、大きなマスク' },
      { name: '赤いコートの口裂け女', look: '赤いコートを着ている' },
      { name: '素顔の口裂け女', look: 'マスクを外した姿', abilityText: '走り込みで最初に当たった敵を足止め',
        ability: { dash: true, dashStun: 3 }, statMul: 1.15, require: need('recording', 'photo') },
      { name: '噂の女王', look: '冠をかぶった女王。金の後光', abilityText: '出撃した瞬間、場の敵全体を短く足止め（1回の出撃で1度）。走り込みの初撃でも足止め',
        ability: { dash: true, dashStun: 3, entryStun: 1.5 }, statMul: 1.2 },
    ],
  },
  {
    id: 'ittan', name: '一反木綿', lineage: '妖怪', role: 'fast',
    cost: 180, hp: 150, atk: 10, interval: 1.0, range: 'near', speed: 'fastish', redeploy: 10,
    size: 'normal', color: '#b8c8e8', tags: [],
    abilityText: '飛行。敵1体に巻き付き3秒足止め',
    ability: { flying: true, wrap: { duration: 3, cooldown: 8, targets: 1 } },
    description: '空を飛ぶ白い布。洗濯物にまぎれていることがある。たたむと怒る。',
    active: 'evening_night', food: 'tanmono', shop: 'kimono', rumorChapter: 1, hangout: { tiles: ['laundry', 'house'], text: '物干し場、屋根の上' }, dislike: 'diner', friend: 'chupacabra',
    life: { wake: 14, work: [[16, 23]], sleep: 5, holidays: [1, 2] },
    wish: { type: 'building', building: 'laundry', text: '物干し場のある家' },
    likes: ['clothes_pole', 'tansu', 'iron_board', 'tanmono_shelf', 'furin'],
    attracts: ['zashiki', 'tsuchinoko'],
    forms: [
      { name: '一反木綿', look: '細長い白い布に目' },
      { name: '二反木綿', look: '布が2枚に' },
      { name: '百反木綿', look: '空を覆う布の群れ', abilityText: '敵3体に同時に巻き付く',
        ability: { flying: true, wrap: { duration: 3, cooldown: 8, targets: 3 } }, statMul: 1.05, require: need('photo', 'hair') },
      { name: '天の羽衣', look: '光る羽衣。金の後光', abilityText: '飛行。敵5体に同時に巻き付き3秒足止め',
        ability: { flying: true, wrap: { duration: 3, cooldown: 8, targets: 5 } }, statMul: 1.93 },
    ],
  },
  {
    id: 'hanako', ghost: true, name: '花子さん', lineage: '都市伝説', role: 'ranged',
    cost: 220, hp: 100, atk: 40, interval: 1.6, range: 'far', speed: 'slow', redeploy: 9,
    size: 'small', color: '#e0607e', tags: [],
    abilityText: '離れた敵の足元から手を伸ばす',
    ability: { remoteHand: true },
    description: '学校の三番目の個室にいる。ノックの回数にうるさい。',
    active: 'day', food: 'ohajiki', shop: 'diner', rumorChapter: 2, hangout: { tiles: ['school'], text: '学校' }, dislike: 'liquor', friend: 'zashiki',
    life: { wake: 7, work: [[15, 19]], sleep: 21, holidays: [6, 0] },
    wish: { type: 'near', tile: 'school', dist: 2, diag: true, count: 1, text: '学校のそば' },
    likes: ['study_desk', 'randoseru_hook', 'bookshelf', 'door_mirror', 'blackboard'],
    attracts: ['kuchisake', 'zashiki'],
    forms: [
      { name: '花子さん', look: 'おかっぱ、赤い吊りスカート' },
      { name: '三番目の花子さん', look: '扉を背負う' },
      { name: '旧校舎の主', look: '無数の手を従える', abilityText: '手が3本になり3体を同時に攻撃',
        ability: { remoteHand: true, multiTarget: 3 }, statMul: 1.0, require: need('recording', 'footprint') },
      { name: '七不思議の主', look: '7本の手を従える。金の後光', abilityText: '7本の手で、7体を同時に攻撃する',
        ability: { remoteHand: true, multiTarget: 7 }, statMul: 1.06 },
    ],
  },
  {
    id: 'tsuchinoko', name: 'ツチノコ', lineage: '妖怪', role: 'power',
    cost: 250, hp: 200, atk: 45, interval: 1.8, range: 'near', speed: 'normal', redeploy: 10,
    size: 'normal', color: '#a8894f', tags: [],
    abilityText: '跳ねて着地し周囲を攻撃',
    ability: { splashRadius: 85, hop: true },
    description: '胴の太いヘビのようなもの。酒に弱い。見つけた人間には賞金が出たらしいが、本人は知らない。',
    active: 'day', food: 'sake', shop: 'liquor', rumorChapter: 3, hangout: { tiles: ['grass'], text: '草むら' }, dislike: 'craft', friend: 'bigfoot',
    life: { wake: 9, work: [[10, 13], [14, 16]], nap: [[13, 14]], sleep: 21, holidays: [4, 0] },
    wish: { type: 'near', tile: 'grass', dist: 1, diag: true, count: 1, text: '草むら' },
    likes: ['straw_bed', 'sake_shelf', 'irori', 'round_zabuton', 'hyotan'],
    attracts: ['bigfoot', 'kappa'],
    forms: [
      { name: 'ツチノコ', look: '胴の太い短いヘビ' },
      { name: '跳ねツチノコ', look: '胴がさらに太く、目つきが鋭い' },
      { name: '野槌', look: '口だけの大蛇', abilityText: '攻撃範囲が広がり、転がって突進',
        ability: { splashRadius: 120, hop: true, dash: true }, statMul: 1.1, require: need('footprint', 'hair') },
      { name: '八つ頭のツチノコ', look: '頭が八つ。金の後光', abilityText: '広い範囲に当たり、当たった敵それぞれに2回ずつ当たる（2回目は威力半分）',
        ability: { splashRadius: 160, hop: true, dash: true, splashEcho: 0.5 }, statMul: 0.83 },
    ],
  },
  {
    id: 'chupacabra', name: 'チュパカブラ', lineage: '未確認生物', role: 'power',
    cost: 240, hp: 260, atk: 35, interval: 1.1, range: 'near', speed: 'normal', redeploy: 9,
    size: 'normal', color: '#7d8f5a', tags: [],
    abilityText: '与えたダメージの一部を回復',
    ability: { lifesteal: 0.25 },
    description: '牧場に出る吸血の生き物。最近はトマトジュースで手を打っている。',
    active: 'night', food: 'tomato_juice', shop: 'craft', rumorChapter: 3, hangout: { tiles: ['pasture'], text: '牧場のそば' }, dislike: 'greengrocer', friend: 'ittan',
    life: { wake: 19, work: [[21, 4]], sleep: 10, holidays: [3, 6] },
    wish: { type: 'near', tile: 'pasture', dist: 2, diag: true, count: 1, text: '牧場のそば' },
    likes: ['blackout_curtain', 'goat_plush', 'mini_fridge', 'hammock', 'star_model'],
    attracts: ['bigfoot', 'jinmenken'],
    forms: [
      { name: 'チュパカブラ', look: '背にトゲ、赤い目の小柄な生き物' },
      { name: '赤目のチュパカブラ', look: '背のトゲが伸びる' },
      { name: '星のチュパカブラ', look: '宇宙から来た姿', abilityText: '回復量が増え、体力満タン時は攻撃が速い',
        ability: { lifesteal: 0.4, fullHpHaste: 0.7 }, statMul: 1.1, require: need('footprint', 'hair') },
      { name: '銀河のチュパカブラ', look: '星空をまとう。金の後光', abilityText: '与えたダメージの55%を回復。敵を倒すとさらに回復（毎秒の上限は同じ）',
        ability: { lifesteal: 0.55, fullHpHaste: 0.7, killHeal: 0.12 }, statMul: 1.33 },
    ],
  },
  {
    id: 'bigfoot', name: 'ビッグフット', lineage: '未確認生物', role: 'wall',
    cost: 450, hp: 900, atk: 90, interval: 1.8, range: 'near', speed: 'slow', redeploy: 20,
    size: 'large', color: '#8a6648', tags: ['large'],
    abilityText: '敵を後ろへ吹き飛ばす',
    ability: { knockback: 55 },
    description: '山に住む大きな毛むくじゃら。足あとだけ有名で、顔は知られていない。',
    active: 'day', food: 'apple', shop: 'barber', rumorChapter: 4, hangout: { tiles: ['forest'], text: '森' }, dislike: 'ame_shop', friend: 'tsuchinoko',
    life: { wake: 5, work: [[8, 16]], sleep: 21, holidays: [6, 0] },
    wish: { type: 'near', tile: 'forest', dist: 1, diag: true, count: 1, text: '森の端' },
    likes: ['log_chair', 'giant_bed', 'firewood', 'foot_statue', 'fur_rug'],
    attracts: ['chupacabra', 'nessie'],
    forms: [
      { name: 'ビッグフット', look: '毛むくじゃらの大きな二足歩行' },
      { name: 'サスカッチ', look: '毛が白く、体が大きい' },
      { name: 'ギガントピテクス', look: '太古の巨大な類人猿', abilityText: '吹き飛ばしが範囲攻撃に。岩を投げる',
        ability: { knockback: 55, splashRadius: 80, projectile: true }, range: 'mid', statMul: 1.05, require: need('footprint', 'hair') },
      { name: '山の神', look: '山そのもののような巨体。金の後光', abilityText: '岩を中距離まで投げ、当たった敵をまとめて吹き飛ばす（範囲が少し広がる）。歩みはとても遅い',
        ability: { knockback: 55, splashRadius: 90, projectile: true }, range: 'mid', speed: 'verySlow', statMul: 0.6 },
    ],
  },
  {
    id: 'nessie', name: 'ネッシー', lineage: '未確認生物', role: 'power',
    cost: 900, hp: 2500, atk: 120, interval: 1.6, range: 'mid', speed: 'verySlow', redeploy: 45,
    size: 'huge', color: '#4f8fa8', tags: ['water', 'large'],
    abilityText: '高体力、長い首で中距離攻撃',
    ability: {},
    description: '湖の首長。写真に写るのが苦手で、いつもぶれる。',
    active: 'dawn_dusk', food: 'salmon', shop: 'fish_shop', rumorChapter: 5, hangout: { tiles: ['pond'], text: '大きな池' }, dislike: 'craft', friend: 'kappa',
    life: { wake: 4, work: [[5, 9], [16, 19]], nap: [[10, 15]], sleep: 21, holidays: [1, 5] },
    wish: { type: 'bigPond', size: 4, text: '大きな池（4マス以上つながった池）' },
    likes: ['giant_tub', 'lake_painting', 'float_ring', 'shell_decor', 'mini_lighthouse'],
    attracts: ['kappa', 'tsuchinoko'],
    forms: [
      { name: 'ネッシー', look: '長い首の水棲の生き物' },
      { name: '首長ネッシー', look: '首がさらに長い' },
      { name: '太古の首長竜', look: '太古の姿', abilityText: '水しぶきで周囲をまとめて攻撃',
        ability: { splashRadius: 110 }, statMul: 1.05, require: need('photo', 'recording') },
      { name: '湖の竜王', look: '角のある竜。金の後光', abilityText: '水しぶきの範囲が広がり、当たった敵を吹き飛ばす',
        ability: { splashRadius: 160, knockback: 30 }, statMul: 2.11 },
    ],
  },

  // ================= 追加仕様02（新しい5体） =================
  {
    id: 'turbo_baba', name: 'ターボババア', lineage: '都市伝説', role: 'fast',
    cost: 150, hp: 130, atk: 26, interval: 0.9, range: 'near', speed: 'veryFast', redeploy: 8,
    size: 'normal', color: '#3a4a8a', tags: [],
    abilityText: '全IDKで最速。体当たりで敵を少し押し返す',
    ability: { knockback: 18 },
    description: '峠道を、車より速く走るおばあさん。追い抜かれるのが何よりきらい。',
    active: 'morning', food: 'hoshigaki', shop: 'post', rumorChapter: 2, hangout: { tiles: ['road', 'station'], text: '道（走っている）、駅' }, dislike: 'barber', friend: 'jinmenken',
    life: { wake: 4, work: [[5, 11]], sleep: 20, holidays: [3] },
    wish: { type: 'near', tile: 'road', dist: 1, count: 1, text: '道路沿い' },
    likes: ['chabudai', 'yutanpo', 'umeboshi_jar', 'shoe_shelf', 'trophy'],
    attracts: ['jinmenken', 'kuchisake'],
    forms: [
      { name: 'ターボババア', look: '紺のもんぺで走るおばあさん' },
      { name: 'ジェットババア', look: 'ゴーグルと背中のジェット', abilityText: '全IDKで最速。体当たりがさらに強く押し返す', ability: { knockback: 26 } },
      { name: '光速ババア', look: '残像を引いて走る、黄色い着物', abilityText: '残像が続いて当たり、体当たりが2回当たる（2回目は威力半分）',
        ability: { knockback: 26, echoHit: 0.5 }, statMul: 1.05, require: need('photo', 'footprint') },
      { name: '時を超えるババア', look: '時計の輪をくぐって走る。金の後光', abilityText: '出撃した瞬間に前線へ現れ、体当たりが3回当たる（2回目以降は威力半分。吹き飛ばしは1回分）',
        ability: { knockback: 26, echoHit: 0.5, echoCount: 2, warp: true }, statMul: 1.59 },
    ],
  },
  {
    id: 'suit_gaikotsu', name: TEMP_NAMES.suit_gaikotsu.name, lineage: 'オリジナル', role: 'wall',
    cost: 220, hp: 380, atk: 18, interval: 1.3, range: 'near', speed: 'slowish', redeploy: 12,
    size: 'normal', color: '#5a6a8a', tags: [],
    abilityText: '諦めない。体力が尽きても、一度だけ体力2割で踏みとどまる',
    ability: { secondWind: 0.2 },
    description: 'スーツを着た骸骨。定刻どおりに現れ、倒れてもなかなか帰らない。',
    active: 'day', food: 'can_coffee', shop: 'cityhall', rumorChapter: 2, hangout: { tiles: ['station', 'cityhall'], text: '駅、市役所' }, dislike: 'candy_shop', friend: 'hanako',
    life: { wake: 6, work: [[8, 20]], sleep: 23, holidays: [0] },
    wish: { type: 'crossroad', text: '街角（道の交差点）' },
    likes: ['office_desk', 'file_shelf', 'suit_rack', 'alarm_clock', 'kanyo_plant'],
    attracts: ['hanako', 'yumeotoko'],
    forms: [
      { name: TEMP_NAMES.suit_gaikotsu.name, look: '黒いスーツの骸骨。かばんを持つ' },
      { name: TEMP_NAMES.suit_gaikotsu.form2, look: '骨が太くなり、目が光る', abilityText: '踏みとどまるときの回復が体力4割になる', ability: { secondWind: 0.4 } },
      { name: TEMP_NAMES.suit_gaikotsu.form3, look: '緑の肌のゾンビ。紺のスーツに赤いネクタイ', abilityText: '倒れても、10秒後に一度だけ体力を全回復して立ち上がる',
        ability: { revive: { delay: 10 } }, statMul: 0.85, require: need('photo', 'recording') },
      { name: TEMP_NAMES.suit_gaikotsu.form4, look: '金の骨に黒いスーツ。金の後光', abilityText: '倒れても、5秒後に一度だけ体力を全回復して立ち上がる',
        ability: { revive: { delay: 5 } }, statMul: 1.4 },
    ],
  },
  {
    id: 'kinniku_neko', name: TEMP_NAMES.kinniku_neko.name, lineage: 'オリジナル', role: 'power',
    cost: 300, hp: 150, atk: 58, interval: 1.2, range: 'near', speed: 'normal', redeploy: 28,
    size: 'normal', color: '#5fc83a', tags: ['fire'],
    abilityText: '攻撃するたびに肩の炎が大きくなり、攻撃力が上がる（最大+50%）',
    ability: { rampUp: { per: 0.05, max: 0.5 } },
    description: '筋肉のかたまりのような白ネコ。肩の緑の炎は、気合いで燃えているらしい。',
    active: 'day', food: 'sasami', shop: 'sawmill', rumorChapter: 3, hangout: { tiles: ['park', 'swing'], text: '遊び場（ブランコで懸垂）' }, dislike: 'craft', friend: 'bigfoot',
    life: { wake: 6, work: [[9, 17]], sleep: 22, holidays: [0] },
    wish: { type: 'near', tile: 'park', dist: 2, diag: true, count: 1, text: '遊び場のそば' },
    likes: ['dumbbell', 'scratch_post', 'sandbag', 'protein_shelf', 'big_mirror'],
    attracts: ['bigfoot', 'nekoinu'],
    forms: [
      { name: TEMP_NAMES.kinniku_neko.name, look: '筋肉質の白ネコ。肩に緑の炎' },
      { name: TEMP_NAMES.kinniku_neko.form2, look: '緑の炎のボクシンググローブ' },
      { name: TEMP_NAMES.kinniku_neko.form3, look: '黒い体に緑の炎、炎のバイクに乗る', abilityText: '炎のバイクで足が速くなる。攻撃するたびに攻撃力が上がる（最大+50%）',
        speed: 'fast', statMul: 1.1, require: need('footprint', 'hair') },
      { name: TEMP_NAMES.kinniku_neko.form4, look: '腕が4本。金の炎。金の後光', abilityText: '足が速い。攻撃するたびに攻撃力が上がる（最大+100%）',
        ability: { rampUp: { per: 0.05, max: 1.0 } }, speed: 'fast', statMul: 1.58 },
    ],
  },
  {
    id: 'nekoinu', name: TEMP_NAMES.nekoinu.name, lineage: 'オリジナル', role: 'ranged', wide: true,
    cost: 320, hp: 140, atk: 44, interval: 1.5, range: 'far', speed: 'slow', redeploy: 19,
    size: 'normal', color: '#4a9ae8', tags: ['fire'],
    abilityText: '青い炎と電気を交互に飛ばす。炎は強め、電気は弱めで短く足止め',
    ability: { projectile: true, altShot: { fireMul: 1.3, sparkMul: 0.6, stun: 0.8 } },
    description: '白い猫と白い犬の2匹組。2匹で1体ぶん。けんかは、したことがない。',
    active: 'day', food: 'oyatsu_can', shop: ['fish_shop', 'butcher'], rumorChapter: 4, hangout: { tiles: ['park', 'grass'], text: '遊び場、草むら' }, dislike: 'bathhouse', friend: 'zashiki',
    life: { wake: 8, work: [[10, 16]], sleep: 21, holidays: [6, 0] },
    wish: { type: 'near', tile: 'grass', dist: 1, diag: true, count: 1, text: '草むら' },
    likes: ['bunk_bed', 'kotatsu', 'cat_tower', 'doghouse_shelf', 'twin_bowls'],
    attracts: ['zashiki', 'kinniku_neko'],
    forms: [
      { name: TEMP_NAMES.nekoinu.name, look: '白い猫（青い炎のしっぽ）と白い犬（電気）' },
      { name: TEMP_NAMES.nekoinu.form2, look: '白い虎と灰色の狼' },
      { name: TEMP_NAMES.nekoinu.form3, look: '子猫と子犬、その上に炎の虎と電気の狼の精霊', abilityText: '倒されるとき、精霊がいちばん近い敵に最後の一撃（足止めか、吹き飛ばし＋ダメージ）',
        ability: { projectile: true, altShot: { fireMul: 1.3, sparkMul: 0.6, stun: 0.8 }, lastStrike: { mul: 2, stun: 2, knockback: 40 } }, statMul: 1.1, require: need('hair', 'recording') },
      { name: TEMP_NAMES.nekoinu.form4, look: '炎の虎と雷の狼。金の後光', abilityText: '倒されるとき、足止めと吹き飛ばしの両方が出る（別々の敵に1体ずつ）',
        ability: { projectile: true, altShot: { fireMul: 1.3, sparkMul: 0.6, stun: 0.8 }, lastStrike: { mul: 2, stun: 2, knockback: 40, both: true } }, statMul: 1.67 },
    ],
  },
  {
    id: 'yumeotoko', name: '夢の男', lineage: '都市伝説', role: 'ranged',
    cost: 260, hp: 110, atk: 14, interval: 1.6, range: 'far', speed: 'slow', redeploy: 14,
    size: 'normal', color: '#7a8ac0', tags: [],
    abilityText: 'いちばん後ろにいる敵の夢に現れ、眠らせる（足止め）',
    ability: { projectile: true, sleep: { duration: 3, cooldown: 10 } },
    description: 'だれの夢にも出てくる、見おぼえのある顔。起きているときに会うと、少し気まずい。',
    active: 'night', food: 'hot_milk', shop: 'cinema', rumorChapter: 6, hangout: { tiles: ['bench'], text: 'ベンチ（うとうとしている）' }, dislike: 'diner', friend: 'nessie',
    life: { wake: 20, work: [[22, 5]], sleep: 10, holidays: [0, 1] },
    wish: { type: 'near', tile: 'bench', dist: 2, diag: true, count: 1, text: 'ベンチのそば' },
    likes: ['fluffy_bed', 'pillow_pile', 'sheep_plush', 'music_box', 'moon_lamp'],
    attracts: ['nessie', 'suit_gaikotsu'],
    forms: [
      { name: '夢の男', look: 'ナイトキャップとしま模様の寝間着' },
      { name: '正夢の男', look: '枕を抱え、頭の上に羊', abilityText: '眠らせる間隔が短くなる', ability: { projectile: true, sleep: { duration: 3, cooldown: 8 } } },
      { name: '獏（ばく）', look: '紺色の獏。星と月が回る', abilityText: '眠っている敵への自分の攻撃が大きくなる（夢を食べる）',
        ability: { projectile: true, sleep: { duration: 3, cooldown: 8 }, sleepBonus: 2.5 }, statMul: 1.1, require: need('recording', 'photo') },
      { name: '夢の王', look: '夢の冠と外套。金の後光', abilityText: '敵2体を同時に眠らせる。眠らせた敵への攻撃が2.5倍',
        ability: { projectile: true, sleep: { duration: 3, cooldown: 8, targets: 2 }, sleepBonus: 2.5 }, statMul: 1.44 },
    ],
  },
  // ================= 追加仕様05の10体（絵はまだ無い。assets/idk/{id}_1.png〜_4.png を置けば切り替わる。それまでは仮の絵） =================
  {
    id: 'akachibi', name: '赤ちび', lineage: 'オリジナル', role: 'fast',
    cost: 160, hp: 135, atk: 24, interval: 0.85, range: 'near', speed: 'fast', redeploy: 8,
    size: 'small', color: '#d9534f', tags: [],
    abilityText: '5%で超ダメージ（ふつうの3倍）',
    ability: { crit: { chance: 0.05 } },
    description: '赤鬼の赤ちゃん。はいはいが、もう速い。泣くと、だれよりも声が大きい。',
    active: 'day', food: 'milk', shop: 'candy_shop', rumorChapter: 2, hangout: { tiles: ['park', 'swing'], text: '遊び場' }, dislike: 'liquor', friend: 'nekoinu',
    life: { wake: 7, work: [[10, 14]], sleep: 19, holidays: [6, 0] },
    wish: { type: 'near', tile: 'park', dist: 2, diag: true, count: 1, text: '遊び場のそば' },
    likes: ['cradle', 'toy_blocks', 'rattle_stand', 'tiger_pants_rack', 'bottle_shelf'],
    attracts: ['nekoinu', 'yokaiz'],
    forms: [
      { name: '赤ちび', look: '赤鬼の赤ちゃん。おしゃぶりと小さな角' },
      { name: '赤ちび（小学生）', look: 'ランドセルを背負った赤鬼の子', abilityText: '8%で超ダメージ', ability: { crit: { chance: 0.08 } } },
      { name: '赤鬼の若衆', look: '学ランの赤鬼。金棒をかつぐ', abilityText: '攻撃と足が速くなる。8%で超ダメージ',
        ability: { crit: { chance: 0.08 }, intervalMul: 0.8, speedMul: 1.2 }, statMul: 1.1, require: need('footprint', 'recording') },
      { name: '赤鬼', look: '大人の赤鬼。虎柄と金棒。金の後光', abilityText: '攻撃と足が速い。10%で超ダメージ',
        ability: { crit: { chance: 0.1 }, intervalMul: 0.8, speedMul: 1.2 }, statMul: 1.45 },
    ],
  },
  {
    id: 'sky_fish', name: 'スカイフィッシュ', lineage: '未確認生物', role: 'fast', wide: 1.5, float: 0.7,
    cost: 120, hp: 70, atk: 20, interval: 0.8, range: 'near', speed: 'veryFast', redeploy: 6,
    size: 'small', color: '#7fd0e8', tags: [],
    abilityText: 'いちばん前の敵をすり抜けて、その後ろの敵を攻撃する',
    ability: { pierce: 1 },
    description: '速すぎて、写真にしか写らない。本人は、ふつうに泳いでいるつもりでいる。',
    active: 'day', food: 'cotton_candy', shop: 'post', rumorChapter: 2, hangout: { tiles: ['lamp', 'rail'], text: '街灯の上、線路ぞい' }, dislike: 'fish_shop', friend: 'ittan',
    life: { wake: 6, work: [[9, 15]], sleep: 21, holidays: [2] },
    wish: { type: 'near', tile: 'lamp', dist: 2, diag: true, count: 1, text: '街灯のそば' },
    likes: ['windsock', 'perch_pole', 'speed_meter', 'cloud_cushion', 'blurry_photo'],
    attracts: ['ittan', 'mothman'],
    forms: [
      { name: 'スカイフィッシュ', look: '細長い体に、波打つひれ。ぶれて見える' },
      { name: '大スカイフィッシュ', look: '体が長くなり、ひれが増える', speed: 'veryFast' },
      { name: '太古の空魚', look: 'よろいのような頭。虹色のひれ', abilityText: '2体すり抜けて、その後ろの敵を攻撃する',
        ability: { pierce: 2 }, statMul: 1.15, require: need('photo', 'recording') },
      { name: '流星魚', look: '尾を引く光。金の後光', abilityText: '2体すり抜ける。すり抜けた敵にも当たる',
        ability: { pierce: 2, pierceAll: true }, statMul: 1.15 },
    ],
  },
  {
    id: 'yokaiz', name: '妖怪っず', lineage: 'オリジナル', role: 'power',
    cost: 320, hp: 300, atk: 42, interval: 1.0, range: 'near', speed: 'normal', redeploy: 34,
    size: 'normal', color: '#e8943a', tags: [], wide: 1.7,
    abilityText: '4人で順に攻撃する。2発目は25%で足止め、3発目は50%で鈍足、4発目は強い攻撃',
    ability: { combo: { stunChance: 0.25, stun: 1.2, slowChance: 0.5, slow: 'weak', slowT: 4, finalMul: 2 } },
    description: '一つ目・二つ目・三つ目・四つ目の4人組。4人で1体ぶん。怒りっぽいのと、きっちりしたのと、せっかちなのと、やさしいの。',
    active: 'day', food: 'ramune', shop: 'candy_shop', rumorChapter: 2, hangout: { tiles: ['school', 'park'], text: '学校、遊び場' }, dislike: 'liquor', friend: 'zashiki',
    life: { wake: 7, work: [[15, 18]], sleep: 21, holidays: [6, 0] },
    wish: { type: 'near', tile: 'school', dist: 2, diag: true, count: 1, text: '学校のそば' },
    likes: ['quad_bunk', 'four_chairs', 'sunglasses_rack', 'height_pillar', 'toy_chest'],
    attracts: ['zashiki', 'akachibi'],
    forms: [
      { name: '妖怪っず', look: '一つ目（小）・二つ目（中）・三つ目（やや大）・四つ目（大）の4人' },
      { name: '大きくなった妖怪っず', look: '全員が少し大きくなる' },
      { name: 'おしゃれな妖怪っず', look: '全員がおしゃれになる', abilityText: '1発目が5%で超ダメージ。2発目は足止め、3発目は鈍足、4発目は強い攻撃',
        ability: { combo: { stunChance: 0.25, stun: 1.2, slowChance: 0.5, slow: 'weak', slowT: 4, finalMul: 2 }, crit: { chance: 0.05, first: true } }, statMul: 1.1, require: need('footprint', 'photo') },
      { name: 'サングラスの妖怪っず', look: '全員がサングラス。金の後光', abilityText: '攻撃の間隔がとても短い。1発目が5%で超ダメージ',
        ability: { combo: { stunChance: 0.25, stun: 1.2, slowChance: 0.5, slow: 'weak', slowT: 4, finalMul: 2 }, crit: { chance: 0.05, first: true }, intervalMul: 0.6 }, statMul: 1.2 },
    ],
  },
  {
    id: 'yukionna', name: '雪女', lineage: '妖怪', role: 'ranged',
    cost: 260, hp: 105, atk: 10, interval: 1.6, range: 'far', speed: 'slow', redeploy: 14,
    size: 'normal', color: '#a8d8f0', tags: [],
    abilityText: '息で1体を凍らせる（足止め）',
    ability: { projectile: true, freeze: { duration: 2.5, cooldown: 8 } },
    description: '吹雪の夜に戸をたたく。約束を守る者には、とてもやさしい。守らない者のことは、話したがらない。',
    active: 'night', food: 'shiratama', shop: 'ame_shop', rumorChapter: 3, hangout: { tiles: ['pond', 'tree'], text: '池、木かげ' }, dislike: 'bathhouse', friend: 'yeti',
    life: { wake: 16, work: [[18, 0]], sleep: 6, holidays: [3] },
    wish: { type: 'near', tile: 'pond', dist: 1, diag: true, count: 1, text: '池のそば' },
    likes: ['ice_dresser', 'fridge', 'snow_lantern', 'white_kimono_rack', 'icicle_chime'],
    attracts: ['yeti', 'kuchisake'],
    forms: [
      { name: '雪女', look: '白い着物。長い黒髪。息が白い' },
      { name: '吹雪の雪女', look: '雪の結晶のかんざし。袖から吹雪', abilityText: '凍らせる間隔が短くなる', ability: { projectile: true, freeze: { duration: 2.5, cooldown: 6 } } },
      { name: '氷の姫', look: '氷の冠と、氷の打掛', abilityText: '小さな範囲をまとめて凍らせる',
        ability: { projectile: true, freeze: { duration: 2.5, cooldown: 6, radius: 60 } }, statMul: 1.1, require: need('recording', 'footprint') },
      { name: '永久凍土の女王', look: '氷の玉座と冠。金の後光', abilityText: '範囲をまとめて凍らせる。凍っている敵への攻撃が2.5倍',
        ability: { projectile: true, freeze: { duration: 2.5, cooldown: 6, radius: 60 }, freezeBonus: 2.5 }, statMul: 1.41 },
    ],
  },
  {
    id: 'hand', name: 'ハンド', lineage: 'オリジナル', role: 'ranged',
    cost: 280, hp: 130, atk: 34, interval: 1.7, range: 'mid', speed: 'slow', redeploy: 12,
    size: 'normal', color: '#e8c0a0', tags: [],
    abilityText: '離れた所から腕を振り下ろす（小さな範囲に当たる）',
    ability: { remoteHand: true, splashRadius: 40 },
    description: '足のかわりに、長い腕と大きな手で立っている。握手が好きで、相手の手は、たいてい見えなくなる。',
    active: 'day', food: 'onigiri', shop: 'craft', rumorChapter: 3, hangout: { tiles: ['swing', 'park'], text: '遊び場（ブランコ）' }, dislike: 'barber', friend: 'kinniku_neko',
    life: { wake: 7, work: [[9, 17]], sleep: 22, holidays: [4] },
    wish: { type: 'near', tile: 'swing', dist: 2, diag: true, count: 1, text: 'ブランコのそば' },
    likes: ['mitten_rack', 'hand_cream_shelf', 'handprint_frame', 'small_piano', 'glove_box'],
    attracts: ['kinniku_neko', 'doll'],
    forms: [
      { name: 'ハンド', look: '小さな体に、長い腕と大きな手。手で立つ' },
      { name: 'グローブハンド', look: '大きなグローブをはめる' },
      { name: 'トゲハンド', look: 'グローブにトゲが付く', abilityText: '攻撃力が大きく上がる',
        ability: { remoteHand: true, splashRadius: 40 }, statMul: 1.3, require: need('footprint', 'photo') },
      { name: 'ゴッドハンド', look: '金色の手。金の後光', abilityText: '攻撃のたびに、3%で超ダメージ、15%で相手を遅くする（鈍足）',
        ability: { remoteHand: true, splashRadius: 40, crit: { chance: 0.03 }, slowOnHit: { chance: 0.15, power: 'weak', duration: 4 } }, statMul: 1.04 },
    ],
  },
  {
    id: 'doll', name: 'ドール', lineage: 'オリジナル', role: 'ranged',
    cost: 240, hp: 100, atk: 16, interval: 1.5, range: 'far', speed: 'slow', redeploy: 12,
    size: 'normal', color: '#e8d24a', tags: [],
    abilityText: 'おもちゃのピストルで、1発ずつ撃つ',
    ability: { projectile: true },
    description: '黄色いマネキン。飾り窓から、いつのまにか居なくなる。表情は、ありません。',
    active: 'day', food: 'wax', shop: ['tailor', 'kimono'], rumorChapter: 3, hangout: { tiles: ['tailor'], text: '仕立て屋の前' }, dislike: 'diner', friend: 'kuchisake',
    life: { wake: 8, work: [[10, 19]], sleep: 23, holidays: [2] },
    wish: { type: 'near', tile: 'tailor', dist: 2, diag: true, count: 1, text: '仕立て屋のそば' },
    likes: ['full_mirror', 'costume_rack', 'display_stand', 'toy_gun_shelf', 'wax_shelf'],
    attracts: ['kuchisake', 'hand'],
    forms: [
      { name: 'ドール', look: '黄色いマネキン。丸っこいおもちゃのピストル' },
      { name: '武装ドール', look: 'おもちゃのライフルと、防弾チョッキ', abilityText: '連射する（攻撃の間隔が短い）。防弾チョッキで硬くなる', ability: { projectile: true, intervalMul: 0.55, takenMul: 0.85 } },
      { name: '重装ドール', look: 'ヘルメットと、ひじ・ひざ当て', abilityText: '連射する。装備が増えて、さらに硬くなる',
        ability: { projectile: true, intervalMul: 0.55, takenMul: 0.7 }, statMul: 1.1, require: need('photo', 'hair') },
      { name: '爆弾ドール', look: '丸っこい爆弾を背負う。金の後光', abilityText: '連射する。10回攻撃するたびに、広い範囲に当たる爆弾を投げる',
        ability: { projectile: true, intervalMul: 0.55, takenMul: 0.7, everyN: { n: 10, radius: 110, mul: 4 } }, statMul: 0.82 },
    ],
  },
  {
    id: 'yeti', name: 'イエティ', lineage: '未確認生物', role: 'wall',
    cost: 280, hp: 560, atk: 22, interval: 1.4, range: 'near', speed: 'slowish', redeploy: 12,
    size: 'large', color: '#cfe4ec', tags: ['large'],
    abilityText: '体力が半分を切ると硬くなる',
    ability: { harden: { below: 0.5, mul: 0.6 } },
    description: '雪山の白い大男。足あとばかり有名で、本人はあまり知られていない。寒いほど、きげんがいい。',
    active: 'day', food: 'kakigori', shop: 'fish_shop', rumorChapter: 4, hangout: { tiles: ['forest'], text: '森' }, dislike: 'bathhouse', friend: 'bigfoot',
    life: { wake: 6, work: [[8, 16]], sleep: 21, holidays: [6, 0] },
    wish: { type: 'near', tile: 'forest', dist: 1, diag: true, count: 1, text: '森の端' },
    likes: ['ice_bed', 'snowman', 'dried_fish_pole', 'snow_rug', 'ice_block'],
    attracts: ['bigfoot', 'yukionna'],
    forms: [
      { name: 'イエティ', look: '白い毛の大男。青い顔' },
      { name: '氷よろいのイエティ', look: '肩と胸に氷のよろい' },
      { name: '雪山の主', look: '氷の角と、つららのたてがみ', abilityText: '硬くなる。少しずつ回復する',
        ability: { harden: { below: 0.5, mul: 0.6 }, regen: 0.015 }, statMul: 1.05, require: need('footprint', 'hair') },
      { name: '氷河の王', look: '氷の冠。金の後光', abilityText: '硬くなり、回復する。倒れるとき、雪崩で近くの敵を吹き飛ばす',
        ability: { harden: { below: 0.5, mul: 0.6 }, regen: 0.015, deathKnock: { radius: 130, knockback: 90 } }, statMul: 1.47 },
    ],
  },
  {
    id: 'tengu', name: '天狗', lineage: '妖怪', role: 'power',
    cost: 340, hp: 250, atk: 62, interval: 1.5, range: 'near', speed: 'normal', redeploy: 30,
    size: 'normal', color: '#c0443a', tags: [],
    abilityText: 'うちわで1体を吹き飛ばす',
    ability: { knockback: 60 },
    description: '山の上から、えらそうに見ている。鼻が高い。じつは、ほめられると弱い。',
    active: 'morning', food: 'soba', shop: 'sawmill', rumorChapter: 4, hangout: { tiles: ['forest', 'cityhall'], text: '森、高い建物のそば' }, dislike: 'fish_shop', friend: 'turbo_baba',
    life: { wake: 4, work: [[6, 14]], sleep: 20, holidays: [0] },
    wish: { type: 'near', tile: 'tree', dist: 1, diag: true, count: 1, text: '木のそば' },
    likes: ['geta_shelf', 'fan_stand', 'training_scroll', 'pine_bonsai', 'tall_zabuton'],
    attracts: ['turbo_baba', 'yeti'],
    forms: [
      { name: '天狗', look: '赤い顔と高い鼻。山伏の姿。うちわ' },
      { name: '烏天狗', look: '黒い翼と、くちばし', speed: 'fastish' },
      { name: '大天狗', look: '大きな翼。羽うちわ', abilityText: '小さな範囲をまとめて吹き飛ばす', speed: 'fastish',
        ability: { knockback: 60, knockRadius: 70 }, statMul: 1.1, require: need('hair', 'recording') },
      { name: '天狗の長', look: '金の翼。竜巻をまとう。金の後光', abilityText: '竜巻。範囲を吹き飛ばし、範囲にダメージ', speed: 'fastish',
        ability: { knockback: 60, knockRadius: 70, splashRadius: 70 }, statMul: 1.01 },
    ],
  },
  {
    id: 'mothman', name: 'モスマン', lineage: '未確認生物', role: 'power',
    cost: 300, hp: 230, atk: 44, interval: 1.3, range: 'near', speed: 'fastish', redeploy: 12,
    size: 'normal', color: '#8a5ac0', tags: [],
    abilityText: '飛んで前線を越え、急降下して大きな一撃。降りたあとは地上で戦う',
    ability: { flying: true, dive: { mul: 3 } },
    description: '赤い目の、蛾のような人。見た者には何かが起きる、と言われている。本人は、心配しているだけらしい。',
    active: 'night', food: 'honey', shop: 'cinema', rumorChapter: 5, hangout: { tiles: ['lamp'], text: '街灯' }, dislike: 'kimono', friend: 'chupacabra',
    life: { wake: 18, work: [[20, 3]], sleep: 9, holidays: [1] },
    wish: { type: 'near', tile: 'lamp', dist: 1, diag: true, count: 1, text: '街灯のそば' },
    likes: ['bulb_garland', 'shade_lamp', 'cocoon_hammock', 'red_glasses_stand', 'omen_calendar'],
    attracts: ['chupacabra', 'sky_fish'],
    forms: [
      { name: 'モスマン', look: '灰色の体に大きな羽。赤く光る目' },
      { name: '大羽のモスマン', look: '羽が大きくなり、目の模様が付く' },
      { name: '凶兆の主', look: '黒い羽に赤い模様', abilityText: '急降下が範囲攻撃になる',
        ability: { flying: true, dive: { mul: 3, radius: 70 } }, statMul: 1.1, require: need('photo', 'hair') },
      { name: '月光のモスマン', look: '月の光をまとう羽。金の後光', abilityText: '急降下の前に赤い目でにらみ、降りる先の敵を短く足止めする。急降下は範囲攻撃',
        ability: { flying: true, dive: { mul: 3, radius: 70, stun: 1.5 } }, statMul: 1.63 },
    ],
  },
  {
    id: 'mega', name: 'メガ', lineage: 'オリジナル', role: 'wall',
    cost: 300, hp: 620, atk: 16, interval: 1.6, range: 'near', speed: 'slowish', redeploy: 14,
    size: 'normal', color: '#6a8ac0', tags: [],
    abilityText: '重力で、近くの敵を少し遅くする（鈍足）',
    ability: { slowAura: { radius: 150, power: 'weak' } },
    description: '重力を操るロボット。単位で話す。気分は、だいたい良好。',
    active: 'day', food: 'oil_can', shop: 'factory', rumorChapter: 6, hangout: { tiles: ['factory'], text: '工場' }, dislike: 'bathhouse', friend: 'suit_gaikotsu',
    life: { wake: 6, work: [[8, 20]], sleep: 23, holidays: [0] },
    wish: { type: 'near', tile: 'factory', dist: 3, diag: true, count: 1, text: '工場のそば' },
    likes: ['charging_dock', 'tool_box', 'weight_set', 'unit_chart', 'oil_shelf'],
    attracts: ['suit_gaikotsu', 'doll'],
    forms: [
      { name: 'メガ', look: '丸っこい青いロボット。胸に重りの印' },
      { name: 'ギガ', look: '肩が大きくなり、背中に輪', abilityText: '近くの敵を少し遅くし、近くの味方を一時的に少し速くする（加速）',
        ability: { slowAura: { radius: 150, power: 'weak' }, hasteAura: { radius: 150, power: 'weak' } } },
      { name: 'テラ', look: '黒い装甲。まわりに小石が浮く', abilityText: '近くの敵をさらに遅くする（鈍足・強）。味方は速くできない',
        ability: { slowAura: { radius: 150, power: 'strong' } }, statMul: 1.1, require: need('recording', 'photo') },
      { name: 'ペタ', look: '金の輪が回る。金の後光', abilityText: '近くの敵をさらに遅くし、近くの味方をさらに速くする（加速・強）',
        ability: { slowAura: { radius: 150, power: 'strong' }, hasteAura: { radius: 150, power: 'strong' } }, statMul: 1.56 },
    ],
  },
];

export const IDK_BY_ID = Object.fromEntries(IDKS.map((y) => [y.id, y]));
// 最初からの仲間
export const STARTERS = ['jinmenken', 'kappa'];
// コスト帯（検証機能で、同じ帯どうしの強さを比べる）
export const COST_BANDS = [
  { name: '低コスト', ids: ['jinmenken', 'kappa', 'zashiki'] },
  { name: '中コスト', ids: ['kuchisake', 'ittan', 'hanako', 'tsuchinoko', 'chupacabra', 'turbo_baba', 'suit_gaikotsu', 'yumeotoko', 'akachibi', 'sky_fish', 'doll', 'yukionna'] },
  { name: '高コスト', ids: ['bigfoot', 'nessie', 'kinniku_neko', 'nekoinu', 'hand', 'yeti', 'tengu', 'mothman', 'mega', 'yokaiz'] },
];
