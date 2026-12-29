// 戦闘の中身（計算のみ。描画や操作は scenes/battleScene.js）。
// 特殊効果は 回復・足止め・吹き飛ばし・霊力増加 の4種類だけで、どれも下の stun / knock / heal と霊力の計算を通る。
// ハメ防止の決まり（仕様書7-2）は CONFIG.rules の値で動く。
import { CONFIG, levelMul, isNight } from '../data/config.js';
import { IDK_BY_ID } from '../data/idk.js';
import { ENEMY_BY_ID } from '../data/enemies.js';
import { ITEM_BY_ID } from '../data/items.js';
import { FIT } from '../data/fit.js';
import { carStats } from './state.js';
import { RULE_TYPES, RULE_KIND_NAMES, initRules } from './rules.js';
import { SHORT, fill, quote } from '../data/text.js';

const L = CONFIG.lane;
const R = CONFIG.rules;

export class Battle {
  // mode: 'trial'（腕試し。stage は data/trials.js の1体ぶん、bossId が相手）/ 'invasion'（侵攻。stage は data/stages.js）
  // party: 出撃できるIDK（state.unitDef の結果）/ items: [{id, count}] / car: { hp, cap, regen }
  // power: 敵の強さの補正（省略すると data/fit.js の値）
  // mods: その戦闘だけの条件（今日のうわさ）。regenMul=霊力の回復の倍率 / roleOnly=この役割しか出せない / fieldMax=場に出せる数 / enrageAfter=敵が強化されるまでの秒数
  constructor({ mode = 'trial', stage, bossId = null, party, items = [], car = carStats(), rng = Math.random, power, headless = false, mods = {}, bossShiny = false, night = isNight() }) {
    this.night = night; // 夜（18時〜6時）か。二宮金次郎像の腕試しは、昼と夜で相手もルールも変わる（stage.night で上書き）
    if (mode === 'trial' && night && stage.night) stage = { ...stage, ...stage.night };
    this.bossShiny = bossShiny; // 腕試しの相手が色違い（見た目だけ。能力は同じ）
    this.mods = mods;
    this.fieldMax = mods.fieldMax ?? car.fieldMax ?? R.fieldMax; // 場に同時にいられる味方（朧車の強化「乗りこみ」で増える）
    this.enemyMax = Math.min(40, stage.enemyMax ?? R.enemyMax); // 場に同時にいられる敵
    this.lantern = Math.min(CONFIG.lantern.max, car.lanterns || 0); // 灯っている提灯の数（その戦闘のあいだだけ）
    this.lanternLit = 0; // この戦闘で、自分で灯した数（検証用）
    this.fullTime = 0; // 場の上限に張りついていた秒数（検証用）
    this.enrageAfter = mods.enrageAfter ?? R.enrageAfter;
    this.headless = headless; // 画面なし（検証用）。演出を作らず、速く回す
    this.mode = mode;
    this.trial = mode === 'trial';
    this.stage = stage;
    this.bossId = bossId;
    this.bossDef = this.trial ? IDK_BY_ID[bossId] : stage.boss ? ENEMY_BY_ID[stage.boss] : null;
    const fit = this.trial ? (night && stage.nightKey ? FIT.trial[stage.nightKey] : null) ?? FIT.trial[bossId] : FIT.stage[stage.baseId || stage.id];
    this.scale = levelMul(stage.level) * (power ?? fit ?? 1) * (stage.powerMul || 1);
    // ボスとの相性（data/fit.js の boss）: そのボス戦でだけ、仲間ごとに体力と攻撃へ小さな補正がかかる。
    // 連れていく仲間による勝率の開きを小さくするための数値（tools/bosstest.mjs --fit が合わせる）。出撃前の画面に、得意・苦手として出す。
    const affinity = !this.trial && FIT.boss ? FIT.boss[stage.id] : null;
    if (affinity) party = party.map((p) => (affinity[p.id] ? { ...p, hp: Math.round(p.hp * affinity[p.id]), atk: Math.round(p.atk * affinity[p.id]) } : p));
    this.party = party;
    this.partyById = Object.fromEntries(party.map((p) => [p.id, p]));
    this.items = items.map((i) => ({ ...i, cd: 0 }));
    this.itemsUsed = {};
    this.rng = rng;
    this.time = 0;
    this.result = null; // 'win' | 'lose'
    this.befriend = false;
    this.carInfo = car;
    this.energy = CONFIG.energyStart;
    this.killEnergy = 0; // 敵を倒してもらった霊力の合計（1回の戦闘の上限まで）
    this.units = [];
    this.effects = []; // 描画用の一時的な演出
    this.texts = []; // 浮かぶ文字
    this.sounds = []; // 鳴らしたい音（画面側が取り出す）
    this.fx = []; // 見た目だけの出来事（命中の数字・撃破など。画面側が取り出す。計算には一切使わない。検証のときは作らない）
    this.cooldowns = {}; // IDKのid → 再出撃までの残り秒
    this.cooldownMax = {}; // その回の再出撃の長さ（続けて出すと延びる）
    this.lastDeploy = null;
    this.streak = 0;
    this.kills = 0;
    this.killed = {}; // 倒した敵の種類 → 数（図鑑用）
    this.allyDeaths = 0;
    this.knocks = 0;
    this.hitMul = 1;
    this.photoTaken = false;
    this.enraged = false;
    this.order = 'advance'; // 'advance'=進め / 'hold'=待て
    this.boss = null;
    this.bosses = []; // 腕試しの相手が何人もいるとき（小さいおじさん）の全員。this.boss は、そのうち生きている先頭
    this.webs = []; // 土蜘蛛の巣 { x, side, owner, stun, slow, slowT, dmg }
    this.pairOn = {}; // いっしょに場にいると攻撃が少し速くなる組（CONFIG.rules.pairs）のうち、いま効いているIDK
    this.bossSpawned = false;
    this.bossSpawnTime = 0;
    this.uid = 1;
    this.stats = { enemyAttacks: 0, poison: 0, bossDmg: 0, bossPoison: 0, critHeals: 0 }; // 検証用（毒のダメージ、ボスへのダメージ、人魚の回復の回数） // 検証用（敵が一度も攻撃できない＝ハメの検出）
    this.frontX = L.carX + (L.nestX - L.carX) * CONFIG.holdLineRatio;
    this.escort = !!stage.special?.escort;
    this.choice = stage.special?.openingChoice || null; // 答えるまで戦闘は始まらない
    this.rules = this.trial ? initRules(stage.rules, { night, party: party.map((p) => p.id) }) : [];
    this.nestName = this.trial ? stage.nestName : stage.fortName;
    this.car = this.makeBase('ally', L.carX, car.hp);
    this.nest = this.makeBase('enemy', L.nestX, Math.round(this.trial ? stage.nestHp * levelMul(stage.level) : stage.fortHp * this.scale));
    this.spawnMul = this.trial ? R.trialSpawnMul : 1; // 腕試しは、手下の出る間隔をまとめて縮める
    this.spawnTimer = stage.spawn.firstDelay;
    this.spawnInterval = stage.spawn.interval * this.spawnMul;
  }

  makeBase(side, x, hp) {
    return { side, kind: 'base', x, hp, maxHp: hp, radius: CONFIG.baseRadius, alive: true, hitFlash: 0 };
  }

  makeUnit(side, src, extra) {
    const ab = src.ability || {};
    const hp = Math.round(src.hp);
    return {
      uid: this.uid++, side, kind: 'unit',
      name: src.name, color: src.color, role: src.role, tags: src.tags || [], form: src.form || 1, shiny: !!src.shiny,
      large: (src.tags || []).includes('large'),
      x: side === 'ally' ? L.carX + L.spawnOffset : L.nestX - L.spawnOffset,
      row: rowOf(src, extra), yOff: rowY(rowOf(src, extra), extra && extra.defId), // 奥行きの段（見た目だけ。種類ごとに決まった段を歩く）
      hp, maxHp: hp, atk: src.atk * (ab.atkMul || 1), interval: src.interval * (ab.intervalMul || 1),
      rangeKey: src.range,
      range: CONFIG.range[src.range] + this.rng() * 6,
      speed: CONFIG.speed[src.speed] * (ab.speedMul || 1),
      radius: CONFIG.size[src.size],
      ab, flying: !!ab.flying, dashing: !!ab.dash,
      cd: 0.3, wrapCd: 0, sleepCd: ab.sleep ? (side === 'ally' ? 2 : ab.sleep.cooldown) : 0, ramp: 0, shot: 0, down: 0, windUsed: false, revived: false, stun: 0, stunKind: null, ccImmune: 0, healPool: hp * R.healCapPerSec,
      squad: 0, tails: 0, grown: 0, webCd: 1.5, stepCd: 0, contraryWeak: 0, hidden: false, mimic: null, // 追加仕様06: 組・尾の数・大きくなった回数・巣を張る間隔・像の一歩・あべこべの弱り・穴の中・化けている相手
      poisonT: 0, poisonDps: 0, poisonTick: 0, poisonBy: null, leapCd: 0, leapGuard: 0, tunnelUsed: false, abductCd: ab.abduct ? ab.abduct.first ?? 3 : 0, abductedAt: -99, charging: false, charge: 0, swampT: 0, ccChain: 0, // 追加仕様07: 毒・跳びこえ・トンネル・連れ去り・溜め・毒沼・続けて止められた回数
      slow: 0, slowT: 0, haste: 0, hasteT: 0, hasteGap: 0, combo: 0, atkCount: 0, freezeCd: 0, diving: !!ab.dive, // 鈍足・加速・連続攻撃の番号・凍らせる間隔・急降下の前か
      age: 0, dry: false, struck: false,
      alive: true, moving: true, hitFlash: 0, atkAnim: 0,
      isBoss: false, isMinion: false, human: false, state: 'normal', stateAge: 0, stateTimer: 0,
      ...extra,
    };
  }
  // 敵を1体つくる（レベルと補正の倍率をかける）
  makeEnemy(def, extra = {}) {
    const u = this.makeUnit('enemy', { ...def, hp: def.hp * this.scale, atk: def.atk * this.scale, color: def.color || '#2b2438' },
      { defId: def.id, isMinion: !def.color, human: !!def.color && !def.idkArt, soul: def.soul || 0, ...extra });
    if (this.enraged) this.enrageUnit(u);
    return u;
  }

  // ---- 見せ場の合図（追加仕様08 P5）。見た目だけで、画面なし（検証）では何もしない。乱数も、戦闘の数値も使わない ----
  // 顔の帯: 第3・第4形態の固有能力が出たとき（出すかどうかは、画面の側で決める）
  cutIn(u, what) { if (!this.headless) this.fx.push({ k: 'cut', what, id: u.defId, form: u.form, side: u.side, shiny: !!u.shiny, x: u.x, r: u.radius }); }
  // 攻撃の絵: だれが、どこから、どこへ攻撃したか（絵は data/battleFx.js の表で、キャラごとに決まる）
  atkFx(u, target, more) {
    if (this.headless) return;
    this.effects.push({ type: 'atk', by: u.defId, form: u.form, side: u.side, role: u.role, boss: u.isBoss, x: u.hidden ? target.x : u.x, x2: target.x, yo: u.yOff, yo2: target.yOff || 0, r: u.radius, r2: target.radius, fly: u.flying, fly2: !!target.flying, still: !!u.stationary, tails: u.tails, n: (u.fxN = (u.fxN || 0) + 1), step: -1, ...more, t: 0.45, max: 0.45 });
  }

  say(text, x = 640, y = L.groundY - 200, big = false) {
    this.texts.push({ x, y, text, t: big ? 2.2 : 1.5, max: big ? 2.2 : 1.5, big });
  }

  // ================= 追加の効果（鈍足・加速） =================
  // 鈍足: 移動と攻撃を遅くする。同じ相手には常に1つだけ（強い方が残る。同じ強さなら時間を延ばす）。ボスと大型は半分。足止めの耐性とは別枠
  applySlow(t, power, duration) {
    if (!t.alive || t.kind !== 'unit' || t.down > 0) return false;
    let v = R.slow[power] ?? power;
    if (t.isBoss || t.large) v *= R.slow.bigMul;
    if (v < t.slow) return false;
    if (v > t.slow) { t.slow = v; t.slowT = duration; } else t.slowT = Math.max(t.slowT, duration);
    return true;
  }
  // 加速: 移動と攻撃を速くする。同じ味方には常に1つだけ。かかっている間と、切れてから gap 秒は、かけ直せない
  applyHaste(t, power) {
    if (!t.alive || t.kind !== 'unit' || t.down > 0 || t.hasteT > 0 || t.hasteGap > 0) return false;
    t.haste = R.haste[power] ?? power;
    t.hasteT = R.haste.duration;
    return true;
  }

  // ================= 特殊効果（4種類） =================
  // 足止め。耐性中は効かない。ボスと大型は時間が半分。受けると、切れてから5秒は足止めも吹き飛ばしも受けない。
  stun(target, duration, kind) {
    if (!target.alive || target.kind !== 'unit' || target.ccImmune > 0 || target.down > 0 || target.hidden) return false;
    if (target.isBoss || target.large) duration *= R.ccBigMul;
    target.stun = duration;
    target.stunKind = kind;
    target.ccImmune = duration + R.ccImmune + this.ccChain(target);
    this.breakCharge(target);
    if (target.isBoss && this.trial) this.emit('onBossStun', kind);
    return true;
  }
  // 吹き飛ばし。耐性中は効かない。ボスと大型は距離が半分。
  knock(target, dist, dir) {
    if (!target.alive || target.kind !== 'unit' || target.ccImmune > 0 || target.stationary || target.down > 0 || target.hidden) return false;
    if (target.isBoss || target.large) dist *= R.ccBigMul;
    target.x = clampX(target.x + dir * dist);
    target.ccImmune = R.ccImmune + this.ccChain(target);
    target.knockT = 0.4; // 見た目用（伸びて、着地でつぶれる）
    this.breakCharge(target);
    return true;
  }
  // ハメを0にする決まり: 足止め・吹き飛ばし・連れ去りを、一度も攻撃できないまま続けて受けると、そのたびに「受けない時間」が延びる（攻撃できたら元に戻る）。
  // 腕試しのボスは、弱点の道具の効き方が変わってしまうので、この決まりの外
  ccChain(t) {
    if (t.isBoss && this.trial) return 0;
    const n = t.ccChain++;
    return Math.min(R.ccChain.max, R.ccChain.add * n);
  }
  // 溜めている途中に足止め・吹き飛ばしを受けると、溜めはやり直し（漆黒ライオン）
  breakCharge(t) {
    if (!t.charging) return;
    t.charging = false;
    t.charge = 0;
    t.cd = 0.3;
    this.say('炎が消えた', t.x, L.groundY - t.radius * 2 - 40);
    if (t.isBoss && this.trial) this.emit('onBossChargeBreak');
  }
  // 毒: しばらくの間、じわじわダメージ。同じ相手には常に1つだけ（かけ直すと時間が元に戻るだけで、重ならない。強さは強い方）。ボスと大型は半分
  applyPoison(t, by, p) {
    if (!t.alive || t.kind !== 'unit' || t.down > 0 || t.hidden) return false;
    let dps = by.atk * p.rate;
    if (t.isBoss || t.large) dps *= R.poison.bigMul;
    const fresh = !(t.poisonT > 0);
    t.poisonDps = fresh ? dps : Math.max(t.poisonDps, dps);
    t.poisonT = p.duration;
    t.poisonBy = by;
    if (fresh) t.poisonTick = R.poison.tick;
    if (t.side === 'ally' && by.isBoss && this.trial && !t.wasPoisoned) { t.wasPoisoned = true; this.emit('onAllyPoisoned', t); }
    return true;
  }
  // 連れ去り（宇宙人）: いちばん前の相手を count 体、相手の拠点の前まで戻す。吹き飛ばしの大きいものとして扱う（耐性中は効かない。受けたあと5秒は足止めも吹き飛ばしも受けない。
  // 30秒以内に続けて受けると、戻す距離は半分）。ボス・大型・動かない相手は、少し押し返すだけ。ダメージは無い
  abduct(u, count) {
    const dir = u.side === 'ally' ? 1 : -1;
    const home = u.side === 'ally' ? this.nest : this.car;
    const list = [];
    for (const t of this.units) {
      if (!t.alive || t.side === u.side || t.down > 0 || t.hidden || t.ccImmune > 0 || t.stunKind === 'happy') continue;
      if ((home.x - t.x) * dir < R.abduct.minGap) continue; // もう拠点の近くにいる相手は、連れ去っても意味がない
      if (t.abducted && !(t.isBoss && this.trial)) continue; // 一度連れ去られた相手は、攻撃できるまで、もう連れ去られない（ハメを0にする決まり）
      list.push(t);
    }
    list.sort((a, b) => (a.x - b.x) * dir);
    let n = 0;
    for (const t of list) {
      if (n >= count) break;
      if (t.isBoss || t.large || t.stationary) { if (this.knock(t, R.abduct.push, dir)) n++; continue; }
      let dist = (home.x - dir * (home.radius + t.radius + R.abduct.back) - t.x) * dir;
      if (this.time - t.abductedAt < R.abduct.repeatWindow) dist *= R.abduct.repeatMul;
      if (dist <= 0) continue;
      this.effects.push({ type: 'abduct', x: t.x, x2: clampX(t.x + dir * dist), t: 0.6, max: 0.6 });
      t.x = clampX(t.x + dir * dist);
      t.ccImmune = R.ccImmune + this.ccChain(t);
      t.abductedAt = this.time;
      t.abducted = true;
      t.knockT = 0.4;
      this.breakCharge(t);
      n++;
      if (t.side === 'ally' && u.isBoss && this.trial) this.emit('onAllyAbducted', t);
    }
    if (n) this.say('ふわっ…', u.x, L.groundY - 170);
    if (n) this.cutIn(u, 'abduct'); // 見た目だけ（P5）
    return n;
  }
  // 溜め技（漆黒ライオンの第4形態）: 前の地面にたたきつける。前方の広い範囲に大きなダメージ
  slam(u) {
    const c = u.ab.charge;
    const dir = u.side === 'ally' ? 1 : -1;
    u.atkAnim = 0.28;
    if (u.side === 'enemy') this.stats.enemyAttacks++;
    u.ccChain = 0;
    this.effects.push({ type: 'shock', x: u.x + dir * c.radius * 0.5, r: c.radius * 0.55, t: 0.45, max: 0.45 });
    this.say('どごぉん！', u.x + dir * 60, L.groundY - 150);
    this.cutIn(u, 'slam'); this.atkFx(u, { x: u.x + dir * c.radius * 0.5, radius: u.radius, yOff: u.yOff }, { slam: true, rad: c.radius * 0.55 }); // 見た目だけ（P5）
    for (const t of this.opponents(u)) {
      const gap = (t.x - u.x) * dir - (t.kind === 'base' ? t.radius : 0);
      if (gap < -40 || gap > c.radius) continue;
      this.damage(t, u.atk * c.mul * (1 - R.damageSpread + this.rng() * R.damageSpread * 2), u);
    }
    this.sounds.push(`attack:${u.defId}:${u.form}`);
  }
  // 回復。1体につき毎秒「最大体力の3%」まで。ボスは半分。
  heal(u, amount) {
    if (!u.alive || amount <= 0 || u.down > 0) return 0;
    if (u.isBoss) amount *= R.healBossMul;
    const got = Math.min(amount, u.healPool, u.maxHp - u.hp);
    if (got <= 0) return 0;
    u.hp += got;
    u.healPool -= got;
    if (u.ab.contrary) u.contraryWeak = R.contraryWeak.seconds; // 天邪鬼は、回復を受けると弱くなる（あべこべ）
    return got;
  }
  // 霊力増加は、同時に1体分だけ有効（いちばん大きいものを使う）
  get regenMul() {
    let mul = 1;
    let statue = 1; // 昼の二宮金次郎像が立っている間は、霊力の回復が上がる（読書で知恵がつく。霊力増加とは別に掛かる）
    for (const u of this.units) {
      if (!u.alive || u.side !== 'ally') continue;
      if (u.ab.energyRegenMul) mul = Math.max(mul, u.ab.energyRegenMul);
      if (u.stationary && u.ab.statue) statue = R.statueRegen;
    }
    return mul * statue * (1 + CONFIG.lantern.regen * this.lantern) * (this.mods.regenMul ?? 1); // 提灯のぶんは足し算
  }
  get energyCap() {
    let add = 0;
    for (const u of this.units) if (u.alive && u.side === 'ally' && u.ab.energyCapAdd) add = Math.max(add, u.ab.energyCapAdd);
    return this.carInfo.cap + add + CONFIG.lantern.cap * this.lantern;
  }
  // ================= 提灯 =================
  // 次の1つを灯すのに要る霊力（もう灯せないなら null）
  lanternCost() {
    return this.lantern >= CONFIG.lantern.max ? null : CONFIG.lantern.cost[this.lantern];
  }
  // 霊力を払って、提灯を1つ灯す。その戦闘のあいだ、霊力の回復と上限が上がる
  lightLantern() {
    const cost = this.lanternCost();
    if (cost == null || this.result || this.choice || this.energy < cost) return false;
    this.energy -= cost;
    this.lantern++;
    this.lanternLit++;
    this.sounds.push('ok');
    if (!this.headless) this.say(`提灯 ${this.lantern}つめ`, L.carX + 40, L.groundY - 210);
    return true;
  }

  // ================= ルール（腕試し） =================
  emit(event, ...args) {
    for (const r of this.rules) {
      const before = r.status;
      RULE_TYPES[r.type][event]?.(r, this, ...args);
      if (r.status !== before) {
        const kind = RULE_KIND_NAMES[r.kind];
        if (r.status === 'broken') {
          this.say(r.kind === 'taboo' ? `${kind}を破ってしまった…` : `${kind}：失敗…`, 640, 200, true);
          this.sounds.push('ng');
        } else if (r.status === 'ok') {
          this.say(`${kind}：よし！`, 640, 200, true);
          this.sounds.push('ok');
        }
      }
    }
  }
  bossActive() {
    return !!(this.boss && this.boss.alive);
  }
  // 場にいる敵の数（ボスも数える）
  enemyCount() {
    let n = 0;
    for (const u of this.units) if (u.alive && u.side === 'enemy') n++;
    return n;
  }
  // 場にいる味方の数。組で出るIDK（小さいおじさん）は、1組で1体ぶんと数える
  allyCount(id) {
    let n = 0;
    let seen = null;
    for (const u of this.units) {
      if (!u.alive || u.side !== 'ally' || (id && u.defId !== id)) continue;
      if (u.squad) { if ((seen ||= new Set()).has(u.squad)) continue; seen.add(u.squad); }
      n++;
    }
    return n;
  }
  // 同じ組の仲間が、まだ場に残っているか
  squadAlive(t) {
    if (!t.squad) return false;
    for (const u of this.units) if (u !== t && u.alive && u.squad === t.squad) return true;
    return false;
  }
  alliesInFront() {
    const squads = new Set(); // 組（小さいおじさん）は、1組で1体と数える
    return this.units.filter((u) => u.alive && u.side === 'ally' && u.x > this.frontX + CONFIG.holdBand + 10 && !(u.squad && (squads.has(u.squad) || !squads.add(u.squad)))).length;
  }
  // 弱点の道具などでボスを止める（腕試し）。吹き飛ばしが付く道具は、同じ効果の一部として動かす。
  stunBoss(kind, duration, knockback = 0) {
    let any = false;
    for (const b of this.bosses) {
      if (!b.alive || !this.stun(b, duration, kind)) continue;
      if (knockback && !b.stationary) b.x = clampX(b.x + knockback * R.ccBigMul);
      any = true;
    }
    return any;
  }

  // ================= 出撃 =================
  // 出撃できない理由を返す。出撃できるなら null。
  deployBlock(id) {
    const def = this.partyById[id];
    if (!def) return 'none';
    if (this.result || this.choice) return 'over';
    if ((this.cooldowns[id] || 0) > 0) return 'cooldown';
    const n = def.ability.squad ? 1 : def.ability.spawnCount || 1; // 組で出るIDKは、1組で1体ぶん
    if (this.allyCount(id) + n > Math.max(Math.min(this.stage.sameMax ?? R.sameMax, def.ability.maxSame ?? (def.ability.hidden ? 1 : 99)), n)) return 'same'; // 一度に3体出るIDKは、場に同じ仲間がいないときだけ出せる
    if (this.mods.roleOnly && def.role !== this.mods.roleOnly) return 'role';
    if (this.allyCount() + n > this.fieldMax) return 'full';
    if (this.energy < def.cost) return 'energy';
    return null;
  }
  deploy(id) {
    if (this.deployBlock(id)) return false;
    const def = this.partyById[id];
    this.energy -= def.cost;
    // 同じIDKを続けて出すと、再出撃までの時間が延びる（ほかのIDKを出すと元に戻る）
    this.streak = this.lastDeploy === id ? this.streak + 1 : 1;
    this.lastDeploy = id;
    this.cooldowns[id] = this.cooldownMax[id] = def.redeploy * (this.carInfo.redeployMul ?? 1) * (1 + R.sameDelay * this.allyCount(id) / (def.ability.squad ? 1 : def.ability.spawnCount || 1)) * Math.min(R.repeatMax, 1 + (this.stage.repeatAdd ?? R.repeatAdd) * (this.streak - 1)); // 深夜・丑三つの侵攻はステージ側で延びを指定する
    const n = def.ability.spawnCount || 1;
    const squad = def.ability.squad ? this.uid++ : 0;
    const lead = squad ? 0 : Math.max(0, (n - 1) * 24 - (L.spawnOffset - 20)); // 一度に3体出るIDK: いちばん後ろが朧車にめりこまないよう、列ごと少し前に出す
    for (let i = 0; i < n; i++) {
      const u = this.makeUnit('ally', def, { defId: id });
      u.x += lead - i * (squad ? 13 : 24);
      if (squad) { u.squad = squad; u.crowd = [i, n]; }
      if (u.ab.statue) { u.x = L.carX + R.statueOffset; u.stationary = true; u.stepCd = u.ab.statueStep ? u.ab.statueStep.every : 0; } // 昼の二宮金次郎像: 朧車の少し前に立ち、動かない
      if (u.ab.hidden) { u.x = L.carX; u.yOff = 0; u.stationary = true; u.hidden = true; u.life = u.ab.hidden.life; u.range = u.ab.hidden.reach; u.liftsLeft = u.ab.multiTarget || 1; } // クラーケン: 本体は朧車の下の穴
      if (u.ab.mimic) this.mimicAlly(u);
      // 出撃した瞬間に前線へ現れる（いちばん手前の敵の少し手前まで）
      if (u.ab.warp) {
        let front = this.nest.x - this.nest.radius;
        for (const t of this.units) if (t.alive && t.side === 'enemy' && t.down <= 0 && t.x - t.radius < front) front = t.x - t.radius;
        u.x = clampX(Math.max(u.x, front - u.range - u.radius - 30 - i * 24));
        this.effects.push({ type: 'poof', x: u.x, y: L.groundY - u.radius, r: u.radius, t: 0.4, max: 0.4 });
      }
      this.units.push(u);
    }
    // 出撃した瞬間、場の敵全体を短く足止め（1回の出撃で1度。足止めの決まり＝耐性5秒・ボスと大型は半分 はそのまま）
    if (def.ability.entryStun) {
      let hit = 0;
      for (const t of this.units) if (t.alive && t.side === 'enemy' && this.stun(t, def.ability.entryStun, 'flinch')) hit++;
      if (hit) this.say('わたし、きれい？', L.carX + 260, L.groundY - 190, true);
    }
    this.sounds.push('deploy');
    this.emit('onDeploy', def);
    return true;
  }
  toggleOrder() {
    this.order = this.order === 'advance' ? 'hold' : 'advance';
  }

  // ================= 道具 =================
  // 使えない理由を返す。使えるなら null。
  itemBlock(id) {
    const it = this.items.find((i) => i.id === id);
    if (!it || this.result || this.choice) return 'over';
    if (it.count <= 0) return 'empty';
    if (it.cd > 0) return 'cooldown';
    if (this.trial && !this.bossActive()) return 'noboss';
    return null;
  }
  useItem(id) {
    const block = this.itemBlock(id);
    if (block) {
      if (block === 'noboss') this.say('まだ使う相手がいない');
      return false;
    }
    const it = this.items.find((i) => i.id === id);
    const weak = this.rules.find((r) => r.type === 'useItem' && r.item === id);
    // 足止めの耐性中のボスには、弱点の道具も効かない（むだ使いを防ぐため、使わせない）
    if (weak && weak.effect.kind === 'stun' && (this.bosses.length ? this.bosses.every((m) => !m.alive || m.ccImmune > 0) : this.boss.ccImmune > 0)) { // 組のボスは、全員が耐性中のときだけ
      this.say(`いまは効かない（あと${Math.ceil(this.boss.ccImmune)}秒）`, this.boss.x, L.groundY - 150);
      return false;
    }
    it.count--;
    it.cd = R.itemCooldown;
    this.itemsUsed[id] = (this.itemsUsed[id] || 0) + 1;
    this.sounds.push('item');
    this.emit('onItem', id);
    if (this.trial) {
      const boss = this.boss;
      if (weak) {
        const e = weak.effect;
        if (e.kind === 'stun') this.stunBoss(e.stunKind, e.duration, e.knockback);
        if (e.kind === 'unmask') this.unmaskBoss(e.duration);
        if (e.kind === 'surface') {
          boss.state = 'surfaced';
          boss.stateAge = 0;
          boss.stateTimer = e.duration;
        }
        this.say('効いている！', boss.x, L.groundY - 150);
      } else if (id === 'camera') {
        this.say('パシャッ', boss.x, L.groundY - 150);
      } else {
        this.say('効果はないようだ…', boss.x, L.groundY - 150);
      }
      if (id === 'camera') this.photoTaken = true;
    } else {
      this.useItemOnHumans(id);
    }
    return true;
  }
  // 侵攻での道具: 効果は足止めだけ（data/items.js の invasion）
  useItemOnHumans(id) {
    const e = ITEM_BY_ID[id].invasion;
    const enemies = this.units.filter((u) => u.alive && u.side === 'enemy').sort((a, b) => a.x - b.x);
    let targets = enemies;
    if (e.ids) targets = targets.filter((u) => e.ids.includes(u.defId));
    if (e.radius && enemies.length) targets = targets.filter((u) => u.x - enemies[0].x <= e.radius);
    if (e.count) targets = targets.slice(0, e.count);
    let n = 0;
    for (const t of targets) if (this.stun(t, e.duration, 'distract')) n++;
    this.say(n ? `${e.text}（${n}体）` : '効く相手がいなかった…', enemies.length ? enemies[0].x : 640, L.groundY - 150);
  }

  // ================= 腕試しの特別な操作 =================
  answerChoice(index) {
    if (!this.choice) return;
    const correct = index === this.choice.correct;
    this.choiceFx = this.choice.effects ? this.choice.effects[index] : null; // 答えごとの効果（data/trials.js。ボスが出るときにかかる）
    if (this.choiceFx && this.boss) { const b = this.boss; const fx = this.choiceFx; if (fx.atkMul) b.atk *= fx.atkMul; if (fx.freezeMul) b.freezeMul = fx.freezeMul; if (fx.ease) { b.easeMul = fx.ease.mul; b.easeUntil = this.time + fx.ease.seconds; } this.bossChoiceFx(b, fx); }
    this.choice = null;
    this.emit('onChoice', correct);
  }
  // 問いかけの答えの効果（バニーマン）: speedMul=怒って速くなる / rush=朧車へまっすぐ跳んでくる / pause=しばらく立ち止まる
  bossChoiceFx(b, fx) {
    if (fx.speedMul) { b.speed *= fx.speedMul; b.interval /= fx.speedMul; }
    if (fx.rush) b.x = clampX(L.carX + CONFIG.baseRadius + b.radius + fx.rush);
    if (fx.pause) { b.stun = fx.pause; b.stunKind = 'pause'; }
  }
  canKnock() {
    if (!this.stage.special?.knock || this.bossSpawned || !this.nest.alive || this.result) return false;
    return this.units.some((u) => u.alive && u.side === 'ally' && L.nestX - u.x - u.radius - CONFIG.baseRadius <= 60);
  }
  knockDoor() {
    if (!this.canKnock()) return false;
    this.knocks++;
    this.say('コン', L.nestX - 60, L.groundY - 150 - (this.knocks % 3) * 22);
    this.sounds.push('knock');
    return true;
  }
  call() {
    if (!this.canKnock()) return false;
    this.emit('onCall', this.knocks);
    this.spawnBoss();
    return true;
  }

  // ================= ボス =================
  bossTrigger() {
    return this.trial ? this.stage.bossTrigger : { type: 'time', seconds: 12 };
  }
  bossTriggered() {
    if (!this.bossDef) return false;
    const t = this.bossTrigger();
    if (!this.nest.alive) return true;
    if (t.type === 'time') return this.time >= t.seconds;
    if (t.type === 'nestHp') return this.nest.hp <= this.nest.maxHp * t.ratio || (t.failsafeSeconds && this.time >= t.failsafeSeconds);
    if (t.type === 'kills') return this.kills >= t.count;
    return false; // 'call' は call() で出る
  }
  statusText() {
    if (this.enraged) return '時間切れ！ 敵が大幅に強くなった';
    if (this.bossSpawned && this.bossActive()) return this.trial ? 'ボス出現中！' : `${this.boss.name}を倒さないと、砦に攻撃が通らない`;
    if (!this.bossDef) return `${this.nestName}を落とせば勝ち`;
    if (this.bossSpawned) return this.trial ? '' : `${this.nestName}を落とせば勝ち`;
    const t = this.bossTrigger();
    if (t.type === 'time') return `ボス出現まで あと${Math.max(0, Math.ceil(t.seconds - this.time))}秒`;
    if (t.type === 'nestHp') return `${this.nestName}の体力を${Math.round(t.ratio * 100)}%まで減らすとボス出現`;
    if (t.type === 'kills') return `手下をあと${Math.max(0, t.count - this.kills)}体倒すとボス出現`;
    if (t.type === 'call') return '仲間が扉の前にいるとき、たたいて呼べる';
    return '';
  }
  spawnBoss() {
    const d = this.bossDef;
    if (this.trial) {
      const b = this.stage.boss;
      this.boss = this.makeUnit('enemy',
        { ...b, hp: b.hp * this.scale, atk: b.atk * this.scale, name: d.name + (this.bossShiny ? '★' : ''), shiny: this.bossShiny, color: d.color, role: d.role, tags: d.tags, ability: b.ability || {} },
        { defId: this.bossId, isBoss: true, stationary: !!b.stationary });
      if (b.stationary) this.boss.x = L.nestX - CONFIG.stationaryBossOffset;
      this.boss.baseAtk = this.boss.atk;
      this.bosses = [this.boss];
      // 何人もで1体の相手（小さいおじさん）: 全員を倒すまで終わらない
      for (let i = 1; i < (b.squad || 1); i++) {
        const m = this.makeUnit('enemy', { ...b, hp: b.hp * this.scale, atk: b.atk * this.scale, name: this.boss.name, shiny: this.bossShiny, color: d.color, role: d.role, tags: d.tags, ability: b.ability || {} },
          { defId: this.bossId, isBoss: true, x: this.boss.x + i * 16, squad: -1 });
        this.bosses.push(m);
      }
      if (b.squad) { this.boss.squad = -1; this.bosses.forEach((m, i) => { m.crowd = [i, b.squad]; }); }
      if (b.submerge) {
        this.boss.state = b.submerge.air ? 'flying' : 'submerged';
        if (b.submerge.air) this.boss.flying = true;
        this.boss.stateTimer = b.submerge.down * 0.5;
      }
      // 開戦時の問いかけの答えで、ボスの様子が変わる（雪女: 手がゆるむ / 凍らせる間隔が短くなる / 怒って強くなる）
      const fx = this.choiceFx;
      if (fx) {
        if (fx.atkMul) this.boss.atk *= fx.atkMul;
        if (fx.freezeMul) this.boss.freezeMul = fx.freezeMul;
        if (fx.ease) { this.boss.easeMul = fx.ease.mul; this.boss.easeUntil = this.time + fx.ease.seconds; }
        this.bossChoiceFx(this.boss, fx);
      }
    } else {
      this.boss = this.makeEnemy(d, { isBoss: true, summonT: d.summon ? d.summon.every * 0.6 : 0, stationary: !!d.stationary, takenMul: d.takenMul || 1, closeWeak: d.closeWeak || 1, baseAtk: d.atk * this.scale, phase: -1 });
      if (d.stationary) this.boss.x = L.nestX - CONFIG.stationaryBossOffset;
    }
    if (!this.trial) this.bosses = [this.boss];
    for (const m of this.bosses) { if (this.enraged) this.enrageUnit(m); this.units.push(m); }
    this.bossSpawned = true;
    this.bossSpawnTime = this.time;
    this.sounds.push('boss');
    if (this.time > 0.5) this.say(fill(SHORT.bossAppear, { name: d.name }), L.nestX - 220, L.groundY - 230, true);
  }

  spawnEnemy() {
    const table = this.stage.spawn.table.filter((e) => this.time >= e.from);
    let r = this.rng() * table.reduce((s, e) => s + e.weight, 0);
    let pick = table[0];
    for (const e of table) {
      r -= e.weight;
      if (r <= 0) { pick = e; break; }
    }
    this.units.push(this.makeEnemy(ENEMY_BY_ID[pick.id]));
  }
  // 5分を過ぎたら敵を大幅に強くする（壁を出し続けて前線が動かない、を防ぐ）
  enrageUnit(u) {
    u.atk *= R.enrageAtkMul;
    u.speed *= R.enrageSpeedMul;
  }

  finish(result) {
    if (this.result) return;
    this.result = result;
    if (result === 'win' && this.trial) {
      for (const r of this.rules) if (r.status === 'pending') r.status = 'broken';
      this.befriend = this.rules.every((r) => r.status === 'ok');
    }
    this.sounds.push(result === 'win' ? 'win' : 'lose');
  }

  // ================= 毎フレームの更新 =================
  update(dt) {
    if (this.headless) {
      this.effects.length = 0;
      this.texts.length = 0;
      this.sounds.length = 0;
    } else {
      for (const e of this.effects) e.t -= dt;
      this.effects = this.effects.filter((e) => e.t > 0);
      for (const t of this.texts) { t.t -= dt; t.y -= 18 * dt; }
      this.texts = this.texts.filter((t) => t.t > 0);
      for (const o of [this.car, this.nest, ...this.units]) {
        if (o.hitFlash > 0) o.hitFlash -= dt;
        if (o.atkAnim > 0) o.atkAnim -= dt;
      }
    }
    if (this.result || this.choice) return;

    this.time += dt;
    if (this.allyCount() >= this.fieldMax) this.fullTime += dt;
    this.energy = Math.min(this.energyCap, this.energy + this.carInfo.regen * this.regenMul * dt);
    for (const id in this.cooldowns) if (this.cooldowns[id] > 0) this.cooldowns[id] -= dt;
    for (const it of this.items) if (it.cd > 0) it.cd -= dt;

    if (!this.enraged && this.time >= this.enrageAfter) {
      this.enraged = true;
      for (const u of this.units) if (u.side === 'enemy') this.enrageUnit(u);
      this.say('時間切れ！ 敵が本気を出した', 640, 200, true);
      this.sounds.push('boss');
    }
    if (!this.bossSpawned && this.bossTriggered()) this.spawnBoss();
    // ボスが喜んでいる間は、手下も出てこない
    if (this.nest.alive && !(this.boss && this.boss.stunKind === 'happy')) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.enemyCount() >= this.enemyMax) this.spawnTimer = 0.5; // 敵の側の上限: いっぱいのあいだは、新しい敵は出てこない
      if (this.spawnTimer <= 0) {
        this.spawnEnemy();
        const s = this.stage.spawn;
        this.spawnInterval = Math.max(s.minInterval * this.spawnMul, this.spawnInterval * s.accel);
        this.spawnTimer = this.spawnInterval * (this.enraged ? R.enrageSpawnMul : 1);
      }
    }

    // まわりを回復する味方（同じ種類の回復は重ならない＝いちばん強いものだけ効く）
    let auras = null;
    for (const u of this.units) if (u.alive && u.ab.auraHeal) (auras ||= []).push(u);
    for (const u of this.units) {
      if (!u.alive) continue;
      const cap = u.maxHp * R.healCapPerSec;
      if (u.healPool < cap) u.healPool = Math.min(cap, u.healPool + cap * dt);
      let rate = u.ab.regen || 0;
      if (auras) for (const a of auras) if (a.side === u.side && Math.abs(a.x - u.x) <= a.ab.auraHeal.radius) rate = Math.max(rate, a.ab.auraHeal.rate);
      if (rate > 0) this.heal(u, u.maxHp * rate * dt);
    }
    // いっしょに場にいると、攻撃が少し速くなる組（すっぱいとドール。加速とは別枠で、重ならない）
    for (const pr of R.pairs) {
      const on = pr.ids.every((id) => this.units.some((u) => u.alive && u.side === 'ally' && u.defId === id && u.down <= 0));
      for (const id of pr.ids) this.pairOn[id] = on ? pr.rate : 0;
    }
    const count = this.units.length; // このフレームで呼ばれた手下は、次のフレームから動く
    for (let i = 0; i < count; i++) {
      const u = this.units[i];
      if (u.alive && !this.result) this.updateUnit(u, dt);
    }
    if (this.webs.length && !this.result) this.updateWebs();
    if (!this.result && this.rules.length) this.emit('tick', dt);
    let dead = false;
    for (const u of this.units) if (!u.alive) { dead = true; break; }
    if (dead) this.units = this.units.filter((u) => u.alive);
  }

  updateBossState(u, dt) {
    const sub = this.stage.boss.submerge;
    u.stateAge += dt;
    u.stateTimer -= dt;
    if (u.stateTimer > 0) return;
    if (sub.air) {
      // 飛ぶボス（モスマン）: 舞い上がっている間は攻撃してこない。羽ばたきの風で、前に出ていた仲間は押し戻される。降りるとき、近くの仲間に急降下
      if (u.state === 'flying') {
        u.state = 'landed';
        u.flying = false;
        u.stateAge = 0;
        u.stateTimer = sub.up;
        let near = null;
        for (const a of this.units) if (a.alive && a.side === 'ally' && a.down <= 0 && !a.hidden && (!near || a.x > near.x)) near = a;
        if (near && u.x - near.x < 420) {
          u.x = clampX(near.x + near.radius + u.radius + 6);
          this.effects.push({ type: 'shock', x: near.x, r: 70, t: 0.35, max: 0.35 });
          for (const a of this.units) if (a.alive && a.side === 'ally' && a.down <= 0 && Math.abs(a.x - near.x) <= 70) this.damage(a, u.atk * (sub.diveMul || 2), u);
          this.say('急降下！', near.x, L.groundY - 190);
        } else this.say('降りてきた', u.x, L.groundY - 190);
      } else {
        u.state = 'flying';
        u.flying = true;
        u.stateAge = 0;
        u.stateTimer = sub.down;
        u.x = clampX(L.nestX - CONFIG.stationaryBossOffset);
        this.say('ばさばさっ！', u.x - 120, L.groundY - 190);
        for (const a of this.units) if (a.alive && a.side === 'ally' && a.x > this.frontX) a.x = this.frontX - this.rng() * 30;
      }
      return;
    }
    if (u.state === 'submerged') {
      u.state = 'surfaced';
      u.stateAge = 0;
      u.stateTimer = sub.up;
      this.say('首を出した！', u.x, L.groundY - 190);
    } else {
      u.state = 'submerged';
      u.stateAge = 0;
      u.stateTimer = sub.down;
      // 潜るときの波で、前に出ていた仲間は押し戻される
      this.say('ざぶーん！', u.x - 120, L.groundY - 170);
      for (const a of this.units) {
        if (a.alive && a.side === 'ally' && a.x > this.frontX) a.x = this.frontX - this.rng() * 30;
      }
    }
  }

  // 切り替え型のボス: 体力が減るごとに戦い方（射程・速さ・攻撃・硬さ・能力）が変わる
  updatePhase(u) {
    const phases = this.bossDef.phases;
    const ratio = u.hp / u.maxHp;
    const i = phases.findIndex((p) => ratio > p.above);
    if (i === u.phase || i < 0) return;
    const p = phases[i];
    u.phase = i;
    u.rangeKey = p.range;
    u.range = CONFIG.range[p.range];
    u.speed = CONFIG.speed[p.speed] * (this.enraged ? R.enrageSpeedMul : 1);
    u.stationary = p.speed === 'none';
    u.atk = u.baseAtk * p.atkMul * (this.enraged ? R.enrageAtkMul : 1);
    u.takenMul = p.takenMul;
    u.ab = p.ability;
    u.dashing = !!p.ability.dash;
    u.struck = false;
    if (i > 0) { this.say(`${u.name}が${p.type}に変わった！`, 640, 200, true); this.sounds.push('boss'); }
  }

  updateUnit(u, dt) {
    // 倒れて復活を待っている間は、何もしない（狙われず、壁にもならない）。時間が来たら全回復して立ち上がる
    if (u.down > 0) {
      u.down -= dt;
      u.moving = false;
      if (u.down <= 0) {
        u.down = 0;
        u.hp = u.maxHp; // 回復の上限（毎秒3%）の例外。そのぶん素の体力を低くしてある
        u.cd = 0.5;
        this.say('立ち上がった！', u.x, L.groundY - 110);
        this.cutIn(u, 'revive'); // 見た目だけ（P5）
        this.sounds.push('ok');
      }
      return;
    }
    u.age += dt;
    if (u.ccImmune > 0) u.ccImmune -= dt;
    if (u.slowT > 0 && (u.slowT -= dt) <= 0) u.slow = 0;
    if (u.hasteT > 0) { if ((u.hasteT -= dt) <= 0) { u.haste = 0; u.hasteGap = R.haste.gap; } } else if (u.hasteGap > 0) u.hasteGap -= dt;
    if (u.ab.dryAfter && !u.dry && u.age >= u.ab.dryAfter) {
      u.dry = true;
      this.say('皿が乾いた…', u.x, L.groundY - 90);
    }
    if (u.isBoss && this.trial && this.stage.boss.submerge) this.updateBossState(u, dt);
    if (u.isBoss && !this.trial && this.bossDef.phases) this.updatePhase(u);
    // 足止めの間も進む時間（止めても、まねが解けている時間や、あべこべの弱りは延びない）
    if (u.contraryWeak > 0) u.contraryWeak -= dt;
    if (u.isBoss && u.ab.mimicBoss) this.updateMimicBoss(u, dt);
    // 毒: 足止めの間も進む
    if (u.poisonT > 0) {
      u.poisonT -= dt;
      if ((u.poisonTick -= dt) <= 0) {
        u.poisonTick += R.poison.tick;
        let amount = u.poisonDps * R.poison.tick;
        if (R.poison.noKill) amount = Math.min(amount, u.hp - 1); // 毒だけでは倒れない（設定で切り替え）
        if (amount > 0) this.damage(u, amount, u.poisonBy, true);
        if (!u.alive || u.down > 0) return;
      }
      if (u.poisonT <= 0) { u.poisonT = 0; u.poisonDps = 0; }
    }
    if (u.leapGuard > 0) u.leapGuard -= dt;
    if (u.leapCd > 0) u.leapCd -= dt;
    if (u.stun > 0) {
      u.stun -= dt;
      u.moving = false;
      if (u.stun <= 0) u.stunKind = null;
      return;
    }
    u.stunKind = null;
    if (u.state === 'submerged' || u.state === 'flying') { u.moving = false; return; }
    let rate = (1 - u.slow) * (1 + u.haste); // 鈍足と加速（どちらも無ければ 1）
    if (u.side === 'ally' && this.pairOn[u.defId]) rate *= this.pairOn[u.defId];
    if (u.ab.contrary) rate *= 1 + (this.contraryMul(u) - 1) * R.contraryWeak.speedShare; // 天邪鬼: 体力が減るほど攻撃が速い
    u.cd -= dt * rate;
    // 溜めている間は動かない。溜め終わったら、たたきつける
    if (u.charging) {
      u.moving = false;
      if ((u.charge -= dt * rate) <= 0) { u.charging = false; this.slam(u); u.cd = u.interval; }
      return;
    }
    // 毒沼（ポンダの第4形態）: まわりの敵全員に、毒を与え続ける
    if (u.ab.poison && u.ab.poison.swamp && (u.swampT -= dt) <= 0) {
      u.swampT = 0.5;
      for (const t of this.units) if (t.alive && t.side !== u.side && Math.abs(t.x - u.x) <= u.ab.poison.swamp + t.radius) this.applyPoison(t, u, u.ab.poison);
    }
    // 連れ去り（宇宙人）
    if (u.ab.abduct && (u.abductCd -= dt) <= 0) u.abductCd = this.abduct(u, u.ab.abduct.targets) ? u.ab.abduct.cooldown : 1;
    // クラーケン: 出撃から一定時間で穴に帰る（倒されたわけではないので、倒れた数には数えない）
    if (u.hidden && (u.life -= dt) <= 0) {
      u.alive = false;
      this.say('穴に帰った', u.x + 60, L.groundY - 60);
      return;
    }
    // 土蜘蛛: 少し前の地面に巣を張る（同時に max 個まで）
    if (u.ab.web && (u.webCd -= dt) <= 0) {
      let own = 0;
      for (const w of this.webs) if (w.owner === u.uid) own++;
      if (own < u.ab.web.max) {
        const d = u.side === 'ally' ? 1 : -1;
        const w = u.ab.web;
        let slot = 0; // 空いている場所に張る（同じ場所に重ねない）
        while (slot < w.max && this.webs.some((o) => o.owner === u.uid && Math.abs(o.x - clampX(u.x + d * (w.ahead + slot * 46))) < 20)) slot++;
        this.webs.push({ x: clampX(u.x + d * (w.ahead + slot * 46)), side: u.side, owner: u.uid, stun: w.stun, slow: w.slow, slowT: w.slowT, dmg: (w.dmg || 0) * u.atk, by: u });
        u.webCd = w.cooldown;
        u.atkAnim = 0.28;
      } else u.webCd = 0.5;
    }
    // 腕試しの九尾の狐: かぞえているうちに、尾が増える
    if (u.isBoss && u.ab.tails && u.ab.tails.every && u.tails < u.ab.tails.max && (u.tailT = (u.tailT ?? u.ab.tails.every) - dt) <= 0) { u.tailT = u.ab.tails.every; u.tails++; this.say(`尾が${u.tails}本`, u.x, L.groundY - 150); if (this.trial) this.emit('onBossTail', u.tails); }
    // 腕試しのドッペルゲンガー: 場でいちばんコストの高い仲間に化け直す
    if (u.freezeCd > 0) u.freezeCd -= dt;
    // 重力（メガ）: 近くの敵を遅くし、近くの味方を速くする
    if (u.ab.slowAura || u.ab.hasteAura) {
      for (const t of this.units) {
        if (t === u || !t.alive) continue;
        const d = Math.abs(t.x - u.x);
        if (u.ab.slowAura && t.side !== u.side && d <= u.ab.slowAura.radius) this.applySlow(t, u.ab.slowAura.power, 0.6);
        if (u.ab.hasteAura && t.side === u.side && d <= u.ab.hasteAura.radius) this.applyHaste(t, u.ab.hasteAura.power);
      }
    }
    if (u.wrapCd > 0) u.wrapCd -= dt;
    // 眠らせる（足止め）: いちばん後ろにいる相手を、どこにいても眠らせる。足止めの決まり（耐性5秒、ボスと大型は半分）はそのまま
    if (u.ab.sleep) {
      u.sleepCd -= dt;
      if (u.sleepCd <= 0) {
        // 後ろから順に targets 体まで（無ければ1体）
        let slept = 0;
        const used = [];
        for (let k = 0; k < (u.ab.sleep.targets || 1); k++) {
          let back = null;
          for (const t of this.units) {
            if (!t.alive || t.side === u.side || t.down > 0 || t.hidden || t.ccImmune > 0 || t.stunKind === 'happy' || used.includes(t)) continue;
            if (!back || (u.side === 'ally' ? t.x > back.x : t.x < back.x)) back = t;
          }
          if (!back) break;
          used.push(back);
          if (this.stun(back, u.ab.sleep.duration, 'dream')) {
            slept++;
            this.say('すやぁ…', back.x, L.groundY - 100);
            if (u.isBoss && this.trial) this.emit('onAllySlept', back);
          }
        }
        u.sleepCd = slept ? u.ab.sleep.cooldown : 1;
      }
    }
    // ボスの号令（手下を呼ぶ）
    if (u.isBoss && !this.trial && this.bossDef.summon) {
      u.summonT -= dt;
      if (u.summonT <= 0) {
        u.summonT = this.bossDef.summon.every;
        for (const id of this.bossDef.summon.ids) this.units.push(this.makeEnemy(ENEMY_BY_ID[id], { x: u.x + 30 + this.rng() * 30 }));
        this.say('号令！', u.x, L.groundY - 170);
      }
    }

    const dir = u.side === 'ally' ? 1 : -1;
    // 急降下（モスマン）: 飛んで前線を越え、いちばん前の相手の少し後ろへ降りて、大きな一撃。降りたあとは地上で戦う
    if (u.diving) {
      let front = null;
      for (const t of this.units) if (t.alive && t.side !== u.side && t.down <= 0 && t.kind === 'unit' && (!front || (t.x - front.x) * dir < 0)) front = t;
      const base = u.side === 'ally' ? this.nest : this.car;
      const goal = front ? front.x + dir * 30 : base.x - dir * (base.radius + u.radius + 10);
      if ((u.x - goal) * dir < 0) {
        u.moving = true;
        u.x = clampX(u.x + dir * u.speed * rate * dt);
        return;
      }
      this.diveStrike(u);
      return;
    }
    // 跳びこえ（バニーマン）: いちばん前の相手が近づいたら、飛び越えて背後に降りる（着地からしばらくは、受けるダメージが半分）
    if (u.ab.leap && u.leapCd <= 0) {
      let front = null;
      for (const t of this.units) if (t.alive && t.side !== u.side && t.down <= 0 && !t.hidden && (t.x - u.x) * dir > 0 && (!front || (t.x - front.x) * dir < 0)) front = t;
      if (front && (front.x - u.x) * dir - front.radius - u.radius <= R.leapRange) {
        const lp = u.ab.leap;
        this.effects.push({ type: 'poof', x: u.x, y: L.groundY - u.radius, r: u.radius * 0.7, t: 0.3, max: 0.3 });
        u.x = clampX(front.x + dir * (front.radius + u.radius + 4));
        u.leapCd = lp.cooldown;
        u.leapGuard = lp.guard || 0;
        u.leapT = 0.35; // 見た目用（跳ねる）
        u.cd = Math.min(u.cd, 0.2);
        u.dashing = false;
        this.say('ぴょん', u.x, L.groundY - 120);
      }
    }
    let targets = this.findTargets(u, u.ab.multiTarget || 1);
    // すり抜け（スカイフィッシュ）: いちばん前の敵を pierce 体すり抜けて、その後ろの敵を攻撃する
    let passed = NONE;
    if (u.ab.pierce && targets.length) {
      const list = this.findTargets(u, u.ab.pierce + 1, 110).filter((t) => t.kind === 'unit');
      if (list.length > 1) { targets = [list[list.length - 1]]; passed = list.slice(0, -1); }
    }
    if (targets.length) {
      const target = targets[0];
      u.moving = false;
      u.dashing = false;
      if (u.ab.wrap && u.wrapCd <= 0) {
        // 巻き付き（足止め）: 近い順に targets 体まで
        let n = 0;
        for (const t of this.findTargets(u, 9, 70)) {
          if (n >= (u.ab.wrap.targets || 1)) break;
          if (t.kind === 'unit' && this.stun(t, u.ab.wrap.duration, 'wrap')) n++;
        }
        if (n) {
          u.wrapCd = u.ab.wrap.cooldown;
          this.say('ぐるぐる巻き！', target.x, L.groundY - 100);
        }
      }
      if (u.cd <= 0 && u.atk > 0 && u.ab.charge) { u.charging = true; u.charge = u.ab.charge.time; this.say('ごごご…', u.x, L.groundY - u.radius * 2 - 40); return; } // 溜めはじめる（漆黒ライオンの第4形態）
      if (u.cd <= 0 && u.atk > 0) {
        for (const t of targets) this.attack(u, t);
        if (u.ab.pierceAll) for (const t of passed) if (t.alive) this.damage(t, u.atk, u); // すり抜けた敵にも当たる
        u.cd = u.interval * (u.ab.fullHpHaste && u.hp >= u.maxHp ? u.ab.fullHpHaste : 1) * (u.easeUntil > this.time ? u.easeMul : 1);
      }
      return;
    }
    // 第4形態の二宮金次郎像: 昼でも、決まった間隔で短く走って前へ進む（敵が射程にいないときだけ）
    if (u.ab.statueStep && u.stationary && !u.isBoss) {
      u.stepCd -= dt;
      if (u.stepCd <= 0) { u.stepCd = u.ab.statueStep.every; u.x = Math.min(u.x + u.ab.statueStep.dist, this.frontX + CONFIG.holdBand); u.stepT = 0.3; }
    }
    // 「待て」: 手前の線で止まる（すでに線より先へ出ている仲間は、そのまま進む）
    if (u.stationary || (u.side === 'ally' && this.order === 'hold' && u.x >= this.frontX && u.x <= this.frontX + CONFIG.holdBand)) {
      u.moving = false;
      return;
    }
    u.moving = true;
    const sp = u.speed * (u.dashing ? CONFIG.dashSpeedMul : 1) * rate;
    u.x = clampX(u.x + dir * sp * dt);
    // 「届ける」作法: 仲間が座敷まで着いたら勝ち
    if (this.escort && u.side === 'ally' && u.x >= L.nestX - CONFIG.escortArriveOffset) {
      const count = this.units.filter((a) => a.alive && a.side === 'ally' && a.x >= L.nestX - CONFIG.escortCountZone).length;
      this.say(`${u.name}が${this.nestName}に着いた！`, L.nestX - 200, L.groundY - 230, true);
      this.emit('onArrive', count);
      this.finish('win');
    }
  }

  // u が狙える相手か
  canTarget(u, t) {
    if (!t.alive || t.side === u.side || t.down > 0 || t.hidden) return false;
    if (u.side === 'ally') {
      if (t === this.nest) {
        // 侵攻のボス戦では、ボスがいる間は砦に攻撃が通らない
        const guarded = !this.trial && this.bossDef && (!this.bossSpawned || this.bossActive());
        return !this.escort && !guarded;
      }
      return t.stunKind !== 'happy'; // 喜んでいるボスには手を出さない（通してくれる）
    }
    // 飛行中の仲間には、近接の攻撃が届かない（ボスと遠距離は届く）
    return t === this.car || !t.flying || u.isBoss || u.rangeKey !== 'near';
  }
  opponents(u) {
    const list = this.units.filter((t) => this.canTarget(u, t));
    const base = u.side === 'ally' ? this.nest : this.car;
    if (this.canTarget(u, base)) list.push(base);
    return list;
  }
  // 射程内の相手を近い順に n 体まで返す（extra は射程の上乗せ）
  findTargets(u, n = 1, extra = 0) {
    const reach = u.range + extra + u.radius;
    if (n === 1) {
      let best = null;
      let bestGap = Infinity;
      const units = this.units;
      for (let i = 0; i < units.length; i++) {
        const t = units[i];
        const gap = Math.abs(t.x - u.x) - t.radius;
        if (gap <= reach && gap < bestGap && this.canTarget(u, t)) { best = t; bestGap = gap; }
      }
      const base = u.side === 'ally' ? this.nest : this.car;
      const gap = Math.abs(base.x - u.x) - base.radius;
      if (gap <= reach && gap < bestGap && this.canTarget(u, base)) best = base;
      return best ? [best] : NONE;
    }
    const found = [];
    for (const t of this.opponents(u)) {
      const gap = Math.abs(t.x - u.x) - t.radius;
      if (gap <= reach) found.push({ t, gap });
    }
    found.sort((a, b) => a.gap - b.gap);
    return found.slice(0, n).map((f) => f.t);
  }

  attack(u, target) {
    u.atkAnim = 0.28;
    if (u.side === 'enemy') this.stats.enemyAttacks++;
    const dir = u.side === 'ally' ? 1 : -1;
    const first = !u.struck;
    u.struck = true;
    u.ccChain = 0; // 攻撃できたら、「続けて止められた回数」は元に戻る
    u.abducted = false;
    u.face = target.x >= u.x ? 1 : -1; // 見た目用（背後に降りたバニーマンは、ふり向いて攻撃する）
    const behind = !!u.ab.leap && target.kind === 'unit' && (u.x - target.x) * dir > 0; // 相手の背後から攻撃している
    let hits = [target];
    // 自分のまわりの広い範囲（漆黒ライオンの第3形態）
    if (u.ab.selfSplash) {
      hits = this.opponents(u).filter((t) => Math.abs(t.x - u.x) - (t.kind === 'base' ? t.radius : 0) <= u.ab.selfSplash);
      if (!hits.includes(target)) hits.push(target);
      this.effects.push({ type: 'shock', x: u.x, r: u.ab.selfSplash, t: 0.35, max: 0.35 });
    }
    // 背後からの攻撃が、小さな範囲攻撃になる（バニーマンの第4形態）
    if (behind && u.ab.leap.splash) {
      hits = this.opponents(u).filter((t) => Math.abs(t.x - target.x) - (t.kind === 'base' ? t.radius : 0) <= u.ab.leap.splash);
      if (!hits.includes(target)) hits.push(target);
      this.effects.push({ type: 'shock', x: target.x, r: u.ab.leap.splash, t: 0.35, max: 0.35 });
    }
    if (u.ab.splashRadius) {
      hits = this.opponents(u).filter((t) => Math.abs(t.x - target.x) - (t.kind === 'base' ? t.radius : 0) <= u.ab.splashRadius);
      if (!hits.includes(target)) hits.push(target);
      this.effects.push({ type: 'shock', x: target.x, r: u.ab.splashRadius, t: 0.35, max: 0.35 });
    }
    // 九尾の狐: 尾が上限までそろうと、攻撃が狐火の範囲攻撃になる
    if (u.ab.tails && u.ab.tails.fullSplash && u.tails >= u.ab.tails.max) {
      hits = this.opponents(u).filter((t) => Math.abs(t.x - target.x) - (t.kind === 'base' ? t.radius : 0) <= u.ab.tails.fullSplash);
      if (!hits.includes(target)) hits.push(target);
      this.effects.push({ type: 'shock', x: target.x, r: u.ab.tails.fullSplash, t: 0.35, max: 0.35 });
    }
    if (u.hidden) this.effects.push({ type: 'tentacle', x: target.x, t: 0.7, max: 0.7 }); // クラーケンの触手は、敵の足元から出る
    if (u.ab.remoteHand) this.effects.push({ type: 'hand', x: target.x, t: 0.45, max: 0.45 });
    if (u.ab.projectile) this.effects.push({ type: 'ball', by: u.defId, x: u.x, x2: target.x, t: 0.3, max: 0.3 });
    // 連続攻撃（妖怪っず）: 4発でひとまわり。1発目=ふつう / 2発目=確率で足止め / 3発目=確率で鈍足 / 4発目=強い攻撃
    const combo = u.ab.combo;
    const step = combo ? u.combo++ % 4 : -1;
    // 10回に1回の爆弾（ドール）など: n 回攻撃するたびに、広い範囲に強く当たる
    const big = u.ab.everyN && ++u.atkCount % u.ab.everyN.n === 0 ? u.ab.everyN : null;
    if (big) {
      hits = this.opponents(u).filter((t) => Math.abs(t.x - target.x) - (t.kind === 'base' ? t.radius : 0) <= big.radius);
      if (!hits.includes(target)) hits.push(target);
      this.effects.push({ type: 'shock', x: target.x, r: big.radius, t: 0.35, max: 0.35 });
      this.say('ぽいっ', u.x, L.groundY - 110);
      this.cutIn(u, 'bomb'); // 見た目だけ（P5）
    }
    // 超ダメージ: 確率で出る大きな一撃（first: true なら、連続攻撃の1発目だけ）
    const critOn = u.ab.crit && (!u.ab.crit.first || step === 0) && this.rng() < u.ab.crit.chance;
    // 凍らせる（雪女）: cooldown 秒ごとに、攻撃が当たった相手を止める
    const freeze = u.ab.freeze && u.freezeCd <= 0 ? u.ab.freeze : null;
    if (freeze && freeze.radius) for (const t of this.opponents(u)) if (t.kind === 'unit' && !hits.includes(t) && Math.abs(t.x - target.x) <= freeze.radius) this.stun(t, freeze.duration, 'freeze');
    let dealt = 0;
    // 炎と電気を交互に撃つ（炎は強め、電気は弱めで短い足止め）
    const alt = u.ab.altShot;
    const spark = alt && u.shot++ % 2 === 1;
    for (const t of hits) {
      let amount = u.atk * (1 - R.damageSpread + this.rng() * R.damageSpread * 2); // 攻撃ごとに少しだけばらつく
      if (u.ab.bonusVsRole && t.kind === 'unit' && u.ab.bonusVsRole[t.role]) amount *= u.ab.bonusVsRole[t.role];
      if (u.ramp) amount *= 1 + u.ramp; // 攻撃するたびに上がった分
      if (u.tails) amount *= 1 + u.ab.tails.per * u.tails; // 尾の数だけ強い
      if (u.ab.contrary) amount *= this.contraryMul(u); // あべこべ: 体力が減るほど強い
      if (behind) amount *= u.ab.leap.mul; // 背後からの攻撃
      if (alt) amount *= spark ? alt.sparkMul : alt.fireMul;
      if (u.ab.sleepBonus && t.stunKind === 'dream') amount *= u.ab.sleepBonus; // 眠っている相手の夢を食べる
      if (u.ab.freezeBonus && t.stunKind === 'freeze') amount *= u.ab.freezeBonus; // 凍っている相手への攻撃
      if (step === 3) amount *= combo.finalMul;
      if (big) amount *= big.mul;
      if (critOn) { amount *= t.isBoss ? R.crit.bossMul : R.crit.mul; this.critNow = true; }
      dealt += this.damage(t, amount, u);
      this.critNow = false;
      for (let k = 0; k < (u.ab.echoHit ? u.ab.echoCount || 1 : 0) && t.alive; k++) dealt += this.damage(t, amount * u.ab.echoHit, u); // 残像の2回目以降（吹き飛ばしは1回分だけ）
      if (u.ab.splashEcho && t.alive) dealt += this.damage(t, amount * u.ab.splashEcho, u); // 八つの頭の2回目（威力半分）
      if (u.ab.tails && !t.alive && t.kind === 'unit' && !this.squadAlive(t) && u.tails < u.ab.tails.max) { u.tails++; if (u.isBoss && this.trial) this.emit('onBossTail', u.tails); } // 倒すたびに尾が増える（組の相手は、全員倒して1体ぶん）
      if (u.ab.killHeal && !t.alive && t.kind === 'unit') this.heal(u, u.maxHp * u.ab.killHeal); // 倒すと回復（毎秒の上限は heal が守る）
      if (spark && t.alive && t.kind === 'unit') this.stun(t, alt.stun, 'flinch');
      this.effects.push({ type: 'hit', x: t.x - dir * Math.min(t.radius, 30), y: L.groundY - t.radius, t: 0.18, max: 0.18 });
      if (!t.alive || t.kind !== 'unit') continue;
      if (u.ab.poison) this.applyPoison(t, u, u.ab.poison);
      if (u.ab.knockback) this.knock(t, u.ab.knockback, dir);
      if (u.ab.stunOnHit) this.stun(t, u.ab.stunOnHit.duration, 'flinch');
      if (u.ab.lift && u.liftsLeft > 0 && this.stun(t, u.ab.lift, 'lift')) { u.liftsLeft--; this.cutIn(u, 'lift'); } // 触手が持ち上げる（1回の出撃で各触手1度だけ）
      if (freeze) this.stun(t, freeze.duration, 'freeze');
      if (step === 1 && this.rng() < combo.stunChance) this.stun(t, combo.stun, 'flinch');
      if (step === 2 && this.rng() < combo.slowChance) this.applySlow(t, combo.slow, combo.slowT);
      if (u.ab.slowOnHit && this.rng() < u.ab.slowOnHit.chance) this.applySlow(t, u.ab.slowOnHit.power, u.ab.slowOnHit.duration);
      if (u.ab.dashStun && first && this.stun(t, u.ab.dashStun, 'flinch')) this.say('ずばっ！', t.x, L.groundY - 110);
    }
    if (freeze) u.freezeCd = freeze.cooldown * (u.freezeMul || 1);
    // クリティカル人魚の第4形態: 自分の超ダメージが出たとき、場の味方全員を少し回復する（毎秒の上限は heal が守る）
    if (critOn && u.ab.crit.heal) {
      for (const a of this.units) if (a.alive && a.side === u.side) this.heal(a, a.maxHp * u.ab.crit.heal);
      this.say('ツイてる！', u.x, L.groundY - 130);
      this.cutIn(u, 'critheal'); // 見た目だけ（P5）
      this.stats.critHeals++;
    }
    // すっぱいの第4形態: ナイフで n 回攻撃するたびに、高速のパンチを hits 回たたき込む
    const fl = u.ab.flurry;
    if (fl && ++u.atkCount % fl.n === 0) {
      for (let k = 0; k < fl.hits && target.alive; k++) dealt += this.damage(target, u.atk * fl.mul, u);
      this.say('だだだだだっ！', u.x, L.groundY - 110);
      this.cutIn(u, 'flurry'); // 見た目だけ（P5）
    }
    // まとめて吹き飛ばす（天狗）: 当たった相手のまわりの敵も、吹き飛ばす（ダメージは無い）
    if (u.ab.knockRadius && target.kind === 'unit') for (const t of this.opponents(u)) if (t.kind === 'unit' && t.alive && !hits.includes(t) && Math.abs(t.x - target.x) <= u.ab.knockRadius) this.knock(t, u.ab.knockback, dir);
    if (u.ab.rampUp) u.ramp = Math.min(u.ab.rampUp.max, u.ramp + u.ab.rampUp.per);
    if (u.ab.lifesteal && dealt > 0) this.heal(u, dealt * u.ab.lifesteal);
    this.atkFx(u, target, { step, alt: alt ? !!spark : null, big: !!big, crit: !!critOn, behind, flurry: !!(fl && u.atkCount % fl.n === 0), full: !!(u.ab.tails && u.ab.tails.fullSplash && u.tails >= u.ab.tails.max), rad: u.ab.splashRadius || (big && big.radius) || u.ab.selfSplash || 0 }); // 見た目だけ（P5）
    this.sounds.push(`attack:${u.defId}:${u.form}`); // 攻撃音はキャラごと（data/audio.js の ATTACK_SE）
  }

  // 急降下の一撃: 降りた所でいちばん近い相手に、攻撃の mul 倍。radius があれば範囲。stun があれば、先ににらんで足止め
  diveStrike(u) {
    const d = u.ab.dive;
    u.diving = false;
    u.flying = false;
    u.cd = u.interval;
    let near = null;
    for (const t of this.opponents(u)) if (!near || Math.abs(t.x - u.x) - t.radius < Math.abs(near.x - u.x) - near.radius) near = t;
    if (!near || Math.abs(near.x - u.x) - near.radius > 160) return;
    let hits = [near];
    if (d.radius) hits = this.opponents(u).filter((t) => t === near || Math.abs(t.x - near.x) - (t.kind === 'base' ? t.radius : 0) <= d.radius);
    u.atkAnim = 0.28;
    this.effects.push({ type: 'shock', x: near.x, r: d.radius || 50, t: 0.35, max: 0.35 });
    this.say('どーん！', near.x, L.groundY - 130);
    this.cutIn(u, 'dive'); this.atkFx(u, near, { dive: true, rad: d.radius || 50 }); // 見た目だけ（P5）
    for (const t of hits) {
      if (d.stun && t.kind === 'unit') this.stun(t, d.stun, 'flinch');
      this.damage(t, u.atk * d.mul, u);
    }
    this.sounds.push(`attack:${u.defId}:${u.form}`);
  }

  // 倒されるときの最後の一撃: いちばん近い敵に、半々で「足止め」か「少し吹き飛ばしてダメージ」。足止め・吹き飛ばしの決まり（耐性5秒など）はそのまま
  lastStrike(u) {
    let near = null;
    for (const t of this.units) {
      if (t.alive && t.side !== u.side && t.down <= 0 && (!near || Math.abs(t.x - u.x) < Math.abs(near.x - u.x))) near = t;
    }
    if (!near) return;
    const ls = u.ab.lastStrike;
    this.effects.push({ type: 'ball', x: u.x, x2: near.x, t: 0.3, max: 0.3 });
    this.cutIn(u, 'last'); // 見た目だけ（P5）
    if (ls.both) {
      // 両方が出る: いちばん近い敵を足止め、その次に近い敵を吹き飛ばす（別々の敵に1体ずつ。敵が1体だけなら足止めだけ）
      let second = null;
      for (const t of this.units) {
        if (t !== near && t.alive && t.side !== u.side && t.down <= 0 && (!second || Math.abs(t.x - u.x) < Math.abs(second.x - u.x))) second = t;
      }
      this.stun(near, ls.stun, 'flinch');
      this.say('びりびり！', near.x, L.groundY - 120);
      if (second) {
        this.effects.push({ type: 'ball', x: u.x, x2: second.x, t: 0.3, max: 0.3 });
        this.knock(second, ls.knockback, u.side === 'ally' ? 1 : -1);
        this.damage(second, u.atk * ls.mul, u);
        this.say('ぼうっ！', second.x, L.groundY - 140);
      }
      return;
    }
    if (this.rng() < 0.5) {
      this.stun(near, ls.stun, 'flinch');
      this.say('びりびり！', near.x, L.groundY - 120);
    } else {
      this.knock(near, ls.knockback, u.side === 'ally' ? 1 : -1);
      this.damage(near, u.atk * ls.mul, u);
      this.say('ぼうっ！', near.x, L.groundY - 120);
    }
  }

  // ================= 追加仕様06の仕組み =================
  // 天邪鬼（あべこべ）: 満タンのとき min 倍、残り2割以下で max 倍。回復を受けた直後は弱る
  contraryMul(u) {
    const c = u.ab.contrary;
    const k = Math.max(0, Math.min(1, (1 - u.hp / u.maxHp) / 0.8));
    return (c.min + (c.max - c.min) * k) * (u.contraryWeak > 0 ? R.contraryWeak.mul : 1);
  }
  // がしゃどくろ: 場で味方が1体倒れるたびに、最大体力と攻撃が上がる（上限あり。倒されると元に戻る）。腕試しの相手は、こちらの仲間が倒れると大きくなる
  growOthers(dead) {
    for (const g of this.units) {
      const gr = g.ab.grow;
      if (!gr || !g.alive || g === dead || g.down > 0 || g.grown >= gr.max) continue;
      if (gr.onFoe ? g.side === dead.side : g.side !== dead.side) continue;
      if (dead.squad) { if (this.time < (g.squadGrowAt || 0)) continue; g.squadGrowAt = this.time + R.squadGrowGap; } // 組（小さいおじさん）は倒れやすいので、続けて倒れても間をあけてしか大きくならない（稼ぎの防止）
      g.grown++;
      const k = (1 + gr.per * g.grown) / (1 + gr.per * (g.grown - 1));
      const add = g.maxHp * (k - 1);
      g.maxHp += add;
      g.hp += add;
      g.atk *= k;
      if (gr.heal) this.heal(g, g.maxHp * gr.heal);
      if (!this.headless) this.say('がしゃ…', g.x, L.groundY - g.radius * 2 - 30);
    }
  }
  // 土蜘蛛の巣: 踏んだ相手1体を足止めして消える（足止めの決まり＝耐性5秒・ボスと大型は半分 はそのまま。耐性中の相手は素通りし、巣は残る）。張った本人が倒れると、巣も消える
  updateWebs() {
    let used = false;
    for (const w of this.webs) {
      if (!w.by.alive) { w.gone = used = true; continue; }
      for (const t of this.units) {
        if (!t.alive || t.side === w.side || t.down > 0 || t.hidden || t.flying || !t.moving || Math.abs(t.x - w.x) > t.radius + 6) continue; // 踏んだ（歩いて入った）相手だけ。立ち止まっている相手の足もとに張っても、かからない
        if (!this.stun(t, w.stun, 'web')) continue;
        if (w.slow) this.applySlow(t, w.slow, w.stun + w.slowT);
        if (w.dmg) this.damage(t, w.dmg, w.by);
        this.say('ねばっ', t.x, L.groundY - 100);
        if (t.side === 'ally' && this.trial) this.emit('onAllyWebbed', t);
        w.gone = used = true;
        break;
      }
    }
    if (used) this.webs = this.webs.filter((w) => !w.gone);
  }
  // ドッペルゲンガー: 化ける相手（場の味方のうち、出撃コストがいちばん高い1体）。ドッペルゲンガーどうし、クラーケン、小さいおじさん、昼の二宮金次郎像には化けない
  mimicTarget(self) {
    let best = null;
    for (const a of this.units) {
      if (a === self || !a.alive || a.side !== 'ally' || a.down > 0 || a.hidden || a.squad || a.ab.statue || a.ab.mimic || a.mimic) continue;
      const def = this.partyById[a.defId];
      if (def && (!best || def.cost > best.cost)) best = def;
    }
    return best;
  }
  // まねるのは体力・攻撃・射程・速さ・攻撃の形だけ。強さは本物の ratio 倍。増えた分（尾・大きさ）は引き継がない。numeric なら、数値だけの固有能力もまねる
  mimicAlly(u) {
    const src = this.mimicTarget(u);
    if (!src) return;
    const m = u.ab.mimic;
    const sa = src.ability || {};
    u.maxHp = u.hp = Math.round(src.hp * m.ratio);
    u.atk = src.atk * m.ratio; // 攻撃力の倍率（atkMul）や形の変わる能力は、まねない
    u.interval = src.interval * (sa.intervalMul || 1);
    u.rangeKey = src.range;
    u.range = CONFIG.range[src.range] + this.rng() * 6;
    u.speed = CONFIG.speed[src.speed] * (sa.speedMul || 1);
    u.radius = CONFIG.size[src.size];
    u.healPool = u.maxHp * R.healCapPerSec;
    const ab = {};
    for (const k of R.mimicShape) if (sa[k] != null) ab[k] = sa[k];
    if (m.numeric) for (const k of R.mimicNumeric) if (sa[k] != null) ab[k] = sa[k];
    u.ab = ab;
    u.dashing = !!ab.dash;
    u.mimic = { id: src.id, form: src.form, shiny: src.shiny };
    this.effects.push({ type: 'poof', x: u.x, y: L.groundY - u.radius, r: u.radius, t: 0.4, max: 0.4 });
  }
  // 腕試しのドッペルゲンガー: every 秒ごとに、場でいちばんコストの高い仲間に化け直す（射程・速さ・攻撃の間隔をまね、攻撃はコストに応じて上下する）。カメラで正体が写っている間は、影のまま
  updateMimicBoss(u, dt) {
    const mb = u.ab.mimicBoss;
    if (u.state === 'unmasked') {
      if ((u.stateTimer -= dt) <= 0) { u.state = 'normal'; u.takenMul = 1; u.mimicCd = 0; this.say('また化けた', u.x, L.groundY - 150); }
      else return;
    }
    if ((u.mimicCd = (u.mimicCd ?? 0) - dt) > 0) return;
    u.mimicCd = mb.every;
    const src = this.mimicTarget(u);
    this.setBossShape(u, src);
  }
  setBossShape(u, src) {
    const b = this.stage.boss;
    const mb = u.ab.mimicBoss;
    const en = this.enraged ? R.enrageAtkMul : 1;
    if (!src) {
      u.mimic = null;
      u.atk = u.baseAtk * en;
      u.rangeKey = b.range; u.range = CONFIG.range[b.range]; u.interval = b.interval; u.speed = CONFIG.speed[b.speed] * (this.enraged ? R.enrageSpeedMul : 1);
      return;
    }
    const sa = src.ability || {};
    u.mimic = { id: src.id, form: src.form, shiny: src.shiny };
    u.atk = u.baseAtk * en * Math.max(mb.min, Math.min(mb.max, src.cost / mb.cost));
    u.rangeKey = src.range === 'near' ? 'near' : 'mid'; // 遠くから撃ち続けられると近づけないので、まねる射程は中距離まで
    u.range = CONFIG.range[u.rangeKey];
    u.interval = Math.max(0.8, src.interval * (sa.intervalMul || 1));
    u.speed = Math.min(CONFIG.speed.fastish, CONFIG.speed[src.speed] || CONFIG.speed.normal) * (this.enraged ? R.enrageSpeedMul : 1);
  }
  unmaskBoss(duration) {
    const u = this.boss;
    u.state = 'unmasked';
    u.stateAge = 0;
    u.stateTimer = duration;
    u.takenMul = this.stage.boss.unmaskTaken || 1.3;
    this.setBossShape(u, null);
  }
  // ハッピーの第4形態: 倒れるとき、頭の上の小人が一度だけ光線銃を撃つ。確定で超ダメージ（ボスには2倍まで、の決まりは守る）
  lastShot(u) {
    let near = null;
    for (const t of this.units) if (t.alive && t.side !== u.side && t.down <= 0 && !t.hidden && (!near || Math.abs(t.x - u.x) < Math.abs(near.x - u.x))) near = t;
    if (!near) return;
    this.effects.push({ type: 'beam', x: u.x, x2: near.x, t: 0.4, max: 0.4 });
    this.say('びーっ！', u.x, L.groundY - 150);
    this.cutIn(u, 'last'); // 見た目だけ（P5）
    this.critNow = true;
    this.damage(near, u.atk * (near.isBoss ? R.crit.bossMul : R.crit.mul), u);
    this.critNow = false;
  }

  // poison=true は毒のダメージ（ルールの「攻撃が当たった」には数えない。近づかれると弱い、などの補正もかからない）
  damage(t, amount, attacker, poison = false) {
    if (!t.alive || this.result || t.down > 0 || t.hidden) return 0;
    if (t.leapGuard > 0) amount *= 0.5; // 跳びこえた直後（バニーマン）
    if (t.dry) amount *= t.ab.dryDamageMul;
    if (t.takenMul) amount *= t.takenMul; // 硬いボス
    if (t.ab) {
      if (t.ab.takenMul) amount *= t.ab.takenMul; // 防弾チョッキなど
      if (t.ab.harden && t.hp < t.maxHp * t.ab.harden.below) amount *= t.ab.harden.mul; // 体力が減ると硬くなる
    }
    if (t.closeWeak && attacker.rangeKey === 'near' && !poison) amount *= t.closeWeak; // 近づかれると弱いボス
    // 自分を攻撃した近接の相手にも、毒を与える（ポンダの第3形態から）
    if (!poison && t.ab && t.ab.poison && t.ab.poison.thorns && attacker.kind === 'unit' && attacker.alive && attacker.side !== t.side && attacker.rangeKey === 'near') this.applyPoison(attacker, t, t.ab.poison);
    if (t.isBoss && this.trial && attacker.side === 'ally' && !poison) {
      if (t.state === 'submerged' || t.state === 'flying') amount *= this.stage.boss.submerge.damageMul ?? 1; // 潜っている間は、ほとんど効かない
      this.hitMul = 1;
      this.emit('onBossHit', attacker);
      amount *= this.hitMul;
    }
    if (t === this.nest) this.emit('onNestHit', attacker);
    if (t === this.car && this.units.some((u) => u.alive && u.side === 'ally' && u.stationary && u.ab.statue)) amount *= R.statueGuard; // 昼の二宮金次郎像が立っている間は、朧車が受けるダメージが減る（像が見張っている）
    if (t === this.car) this.emit('onCarHit', attacker);
    const dealt = Math.min(t.hp, amount);
    t.hp -= amount;
    if (this.headless) { if (poison) this.stats.poison += dealt; if (t.isBoss) { this.stats.bossDmg += dealt; if (poison) this.stats.bossPoison += dealt; } if (attacker && attacker.kind === 'unit') attacker.dealt = (attacker.dealt || 0) + dealt; } // 検証用の記録
    t.hitFlash = 0.2;
    if (!this.headless && !(poison && amount < 1)) this.fx.push({ k: 'dmg', poison, x: t.x, r: t.radius, n: amount, side: t.side, base: t.kind === 'base', heavy: !!(attacker && (attacker.large || attacker.isBoss)), crit: !!this.critNow, strong: t.kind === 'unit' && amount >= t.maxHp * 0.3 });
    if (t.hp <= 0 && t.kind === 'unit') {
      // 踏みとどまる: 1回の出撃につき一度だけ、体力の一部で立ち続ける
      // トンネルの影に消えて、朧車の前に戻る（バニーマンの第3形態から。1回の出撃で1度だけ）
      if (t.ab.tunnel && !t.tunnelUsed) {
        t.tunnelUsed = true;
        t.hp = Math.max(1, Math.round(t.maxHp * t.ab.tunnel));
        this.effects.push({ type: 'poof', x: t.x, y: L.groundY - t.radius, r: t.radius, t: 0.4, max: 0.4 });
        t.x = t.side === 'ally' ? L.carX + L.spawnOffset : L.nestX - L.spawnOffset;
        t.stun = 0; t.stunKind = null; t.poisonT = 0; t.poisonDps = 0; t.leapCd = 2;
        this.say('トンネルへ…', t.x, L.groundY - 110);
        this.cutIn(t, 'tunnel'); // 見た目だけ（P5）
        return dealt;
      }
      if (t.ab.secondWind && !t.windUsed) {
        t.windUsed = true;
        t.hp = Math.max(1, Math.round(t.maxHp * t.ab.secondWind));
        this.say('まだまだ！', t.x, L.groundY - 110);
        this.cutIn(t, 'wind'); // 見た目だけ（P5）
        if (t.isBoss && this.trial) this.emit('onBossRevive');
        return dealt;
      }
      // 倒れても、しばらくして一度だけ立ち上がる。倒れた数には数えない（最後に倒れたときだけ数える）
      if (t.ab.revive && !t.revived) {
        t.revived = true;
        t.hp = 0;
        t.down = t.ab.revive.delay;
        t.stun = 0;
        t.stunKind = null;
        this.say('ばたり…', t.x, L.groundY - 90);
        return dealt;
      }
    }
    if (t.hp <= 0) {
      t.hp = 0;
      t.alive = false;
      if (!this.headless) this.fx.push({ k: 'kill', x: t.x, r: t.radius, side: t.side, base: t.kind === 'base', boss: !!t.isBoss });
      // 人間は、その場にぱたりと倒れてから消える。それ以外は煙になって消える。
      if (t.human) this.effects.push({ type: 'fall', x: t.x, r: t.radius, defId: t.defId, name: t.name, color: t.color, t: 1.1, max: 1.1 });
      else this.effects.push({ type: 'poof', x: t.x, y: L.groundY - t.radius, r: t.radius, t: 0.4, max: 0.4 });
      if (t === this.car) this.finish('lose');
      else if (t === this.nest) {
        this.emit('onNestDestroyed');
        if (!this.trial) this.finish('win');
      } else if (t.side === 'enemy') {
        this.killed[t.defId] = (this.killed[t.defId] || 0) + 1;
        // 倒した敵のぶんの霊力を、その場でもらう（ボスは対象外。霊力の上限と、1回の戦闘の合計の上限まで。「霊力増加」は掛けない）
        if (t.soul && !t.isBoss) {
          const gain = Math.max(0, Math.min(t.soul * (this.carInfo.rewardMul ?? 1), CONFIG.killEnergy.capPerBattle - this.killEnergy, this.energyCap - this.energy)); // 朧車の強化「ごほうび」で増える
          if (gain > 0) {
            this.energy += gain;
            this.killEnergy += gain;
            if (!this.headless) this.fx.push({ k: 'soul', x: t.x, r: t.radius, n: Math.round(gain) });
          }
        }
        if (t.isBoss && this.trial && this.bosses.some((m) => m.alive)) {
          this.boss = this.bosses.find((m) => m.alive); // まだ残っている（全員を倒すまで終わらない）
        } else if (t.isBoss && this.trial) {
          this.say(quote(SHORT.giveUp), t.x, L.groundY - 150, true);
          this.emit('onBossDefeated');
          this.finish('win');
        } else if (t.isBoss) this.say(fill(SHORT.bossFled, { name: t.name }), t.x, L.groundY - 150, true);
        else this.kills++;
      } else {
        // 組で出るIDK（小さいおじさん）は、全員が倒れて1体と数える
        if (!this.squadAlive(t)) {
          this.allyDeaths++;
          this.emit('onAllyDeath', t, attacker, !!this.critNow);
          this.growOthers(t);
        }
        if (t.ab.lastStrike) this.lastStrike(t);
        if (t.ab.lastShot) this.lastShot(t);
        if (t.ab.deathKnock) { // 雪崩（イエティ）: 倒れるとき、近くの敵を吹き飛ばす
          for (const o of this.units) if (o.alive && o.side !== t.side && o.down <= 0 && Math.abs(o.x - t.x) <= t.ab.deathKnock.radius) this.knock(o, t.ab.deathKnock.knockback, t.side === 'ally' ? 1 : -1);
          this.effects.push({ type: 'shock', x: t.x, r: t.ab.deathKnock.radius, t: 0.35, max: 0.35 });
          this.say('ごごご…', t.x, L.groundY - 130);
          this.cutIn(t, 'avalanche'); // 見た目だけ（P5）
        }
      }
    }
    return dealt;
  }
}

// 奥行きの段（0=いちばん奥 … 4=いちばん手前）。見た目だけで、計算には使わない。
// ボスと大型はいちばん奥（手前のキャラで隠れないように）、遠距離は奥、火力はまんなか、速攻はその手前、壁はいちばん手前。飛ぶものは、段とは別に空に描く
const ROW_BY_ROLE = { ranged: 1, power: 2, fast: 3, wall: 4 };
function rowOf(src, extra) {
  if ((extra && extra.isBoss) || (src.tags || []).includes('large') || src.size === 'huge') return 0;
  return ROW_BY_ROLE[src.role] ?? 2;
}
// 段の中での足元の高さ（-9〜9。画面側が上下に広げて描く）。同じ段の違う種類は、少しだけ上下にずらす（同じ種類は同じ高さ）
function rowY(row, id = '') {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 7;
  return -9 + row * 4.5 + (h - 3) * 0.45;
}
const NONE = [];
function clampX(x) {
  return Math.max(L.carX + 20, Math.min(L.nestX - 20, x));
}
