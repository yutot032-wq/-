// 戦闘の中身（計算のみ。描画や操作は scenes/battleScene.js）。
// 特殊効果は 回復・足止め・吹き飛ばし・霊力増加 の4種類だけで、どれも下の stun / knock / heal と霊力の計算を通る。
// ハメ防止の決まり（仕様書7-2）は CONFIG.rules の値で動く。
import { CONFIG, levelMul } from '../data/config.js';
import { IDK_BY_ID } from '../data/idk.js';
import { ENEMY_BY_ID } from '../data/enemies.js';
import { ITEM_BY_ID } from '../data/items.js';
import { FIT } from '../data/fit.js';
import { RULE_TYPES, RULE_KIND_NAMES, initRules } from './rules.js';
import { SHORT, fill, quote } from '../data/text.js';

const L = CONFIG.lane;
const R = CONFIG.rules;

export class Battle {
  // mode: 'trial'（腕試し。stage は data/trials.js の1体ぶん、bossId が相手）/ 'invasion'（侵攻。stage は data/stages.js）
  // party: 出撃できるIDK（state.unitDef の結果）/ items: [{id, count}] / car: { hp, cap, regen }
  // power: 敵の強さの補正（省略すると data/fit.js の値）
  // mods: その戦闘だけの条件（今日のうわさ）。regenMul=霊力の回復の倍率 / roleOnly=この役割しか出せない / fieldMax=場に出せる数 / enrageAfter=敵が強化されるまでの秒数
  constructor({ mode = 'trial', stage, bossId = null, party, items = [], car = CONFIG.car.levels[0], rng = Math.random, power, headless = false, mods = {}, bossShiny = false }) {
    this.bossShiny = bossShiny; // 腕試しの相手が色違い（見た目だけ。能力は同じ）
    this.mods = mods;
    this.fieldMax = mods.fieldMax ?? R.fieldMax;
    this.enrageAfter = mods.enrageAfter ?? R.enrageAfter;
    this.headless = headless; // 画面なし（検証用）。演出を作らず、速く回す
    this.mode = mode;
    this.trial = mode === 'trial';
    this.stage = stage;
    this.bossId = bossId;
    this.bossDef = this.trial ? IDK_BY_ID[bossId] : stage.boss ? ENEMY_BY_ID[stage.boss] : null;
    const fit = this.trial ? FIT.trial[bossId] : FIT.stage[stage.baseId || stage.id];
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
    this.bossSpawned = false;
    this.bossSpawnTime = 0;
    this.uid = 1;
    this.stats = { enemyAttacks: 0 }; // 検証用（敵が一度も攻撃できない＝ハメの検出）
    this.frontX = L.carX + (L.nestX - L.carX) * CONFIG.holdLineRatio;
    this.escort = !!stage.special?.escort;
    this.choice = stage.special?.openingChoice || null; // 答えるまで戦闘は始まらない
    this.rules = this.trial ? initRules(stage.rules) : [];
    this.nestName = this.trial ? stage.nestName : stage.fortName;
    this.car = this.makeBase('ally', L.carX, car.hp);
    this.nest = this.makeBase('enemy', L.nestX, Math.round(this.trial ? stage.nestHp * levelMul(stage.level) : stage.fortHp * this.scale));
    this.spawnTimer = stage.spawn.firstDelay;
    this.spawnInterval = stage.spawn.interval;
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
      yOff: this.rng() * 18 - 9,
      hp, maxHp: hp, atk: src.atk, interval: src.interval * (ab.intervalMul || 1),
      rangeKey: src.range,
      range: CONFIG.range[src.range] + this.rng() * 6,
      speed: CONFIG.speed[src.speed] * (ab.speedMul || 1),
      radius: CONFIG.size[src.size],
      ab, flying: !!ab.flying, dashing: !!ab.dash,
      cd: 0.3, wrapCd: 0, sleepCd: ab.sleep ? (side === 'ally' ? 2 : ab.sleep.cooldown) : 0, ramp: 0, shot: 0, down: 0, windUsed: false, revived: false, stun: 0, stunKind: null, ccImmune: 0, healPool: hp * R.healCapPerSec,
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
      { defId: def.id, isMinion: !def.color, human: !!def.color, soul: def.soul || 0, ...extra });
    if (this.enraged) this.enrageUnit(u);
    return u;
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
    if (!target.alive || target.kind !== 'unit' || target.ccImmune > 0 || target.down > 0) return false;
    if (target.isBoss || target.large) duration *= R.ccBigMul;
    target.stun = duration;
    target.stunKind = kind;
    target.ccImmune = duration + R.ccImmune;
    if (target.isBoss && this.trial) this.emit('onBossStun', kind);
    return true;
  }
  // 吹き飛ばし。耐性中は効かない。ボスと大型は距離が半分。
  knock(target, dist, dir) {
    if (!target.alive || target.kind !== 'unit' || target.ccImmune > 0 || target.stationary || target.down > 0) return false;
    if (target.isBoss || target.large) dist *= R.ccBigMul;
    target.x = clampX(target.x + dir * dist);
    target.ccImmune = R.ccImmune;
    target.knockT = 0.4; // 見た目用（伸びて、着地でつぶれる）
    return true;
  }
  // 回復。1体につき毎秒「最大体力の3%」まで。ボスは半分。
  heal(u, amount) {
    if (!u.alive || amount <= 0 || u.down > 0) return 0;
    if (u.isBoss) amount *= R.healBossMul;
    const got = Math.min(amount, u.healPool, u.maxHp - u.hp);
    if (got <= 0) return 0;
    u.hp += got;
    u.healPool -= got;
    return got;
  }
  // 霊力増加は、同時に1体分だけ有効（いちばん大きいものを使う）
  get regenMul() {
    let mul = 1;
    for (const u of this.units) if (u.alive && u.side === 'ally' && u.ab.energyRegenMul) mul = Math.max(mul, u.ab.energyRegenMul);
    return mul * (this.mods.regenMul ?? 1);
  }
  get energyCap() {
    let add = 0;
    for (const u of this.units) if (u.alive && u.side === 'ally' && u.ab.energyCapAdd) add = Math.max(add, u.ab.energyCapAdd);
    return this.carInfo.cap + add;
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
  allyCount(id) {
    let n = 0;
    for (const u of this.units) if (u.alive && u.side === 'ally' && (!id || u.defId === id)) n++;
    return n;
  }
  alliesInFront() {
    return this.units.filter((u) => u.alive && u.side === 'ally' && u.x > this.frontX + CONFIG.holdBand + 10).length;
  }
  // 弱点の道具などでボスを止める（腕試し）。吹き飛ばしが付く道具は、同じ効果の一部として動かす。
  stunBoss(kind, duration, knockback = 0) {
    const b = this.boss;
    if (!this.stun(b, duration, kind)) return false;
    if (knockback && !b.stationary) b.x = clampX(b.x + knockback * R.ccBigMul);
    return true;
  }

  // ================= 出撃 =================
  // 出撃できない理由を返す。出撃できるなら null。
  deployBlock(id) {
    const def = this.partyById[id];
    if (!def) return 'none';
    if (this.result || this.choice) return 'over';
    if ((this.cooldowns[id] || 0) > 0) return 'cooldown';
    const n = def.ability.spawnCount || 1;
    if (this.allyCount(id) + n > Math.max(this.stage.sameMax ?? R.sameMax, n)) return 'same'; // 一度に3体出るIDKは、場に同じ仲間がいないときだけ出せる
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
    this.cooldowns[id] = this.cooldownMax[id] = def.redeploy * Math.min(R.repeatMax, 1 + (this.stage.repeatAdd ?? R.repeatAdd) * (this.streak - 1)); // 深夜・丑三つの侵攻はステージ側で延びを指定する
    const n = def.ability.spawnCount || 1;
    for (let i = 0; i < n; i++) {
      const u = this.makeUnit('ally', def, { defId: id });
      u.x -= i * 24;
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
    if (weak && weak.effect.kind === 'stun' && this.boss.ccImmune > 0) {
      this.say(`いまは効かない（あと${Math.ceil(this.boss.ccImmune)}秒）`, this.boss.x, L.groundY - 150);
      return false;
    }
    it.count--;
    it.cd = R.itemCooldown;
    this.itemsUsed[id] = (this.itemsUsed[id] || 0) + 1;
    this.sounds.push('item');
    this.lastItem = { id, time: this.time };
    this.emit('onItem', id);
    if (this.trial) {
      const boss = this.boss;
      if (weak) {
        const e = weak.effect;
        if (e.kind === 'stun') this.stunBoss(e.stunKind, e.duration, e.knockback);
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
    if (this.choiceFx && this.boss) { const b = this.boss; const fx = this.choiceFx; if (fx.atkMul) b.atk *= fx.atkMul; if (fx.freezeMul) b.freezeMul = fx.freezeMul; if (fx.ease) { b.easeMul = fx.ease.mul; b.easeUntil = this.time + fx.ease.seconds; } }
    this.choice = null;
    this.emit('onChoice', correct);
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
        { defId: this.bossId, isBoss: true, yOff: 0, stationary: !!b.stationary });
      if (b.stationary) this.boss.x = L.nestX - CONFIG.stationaryBossOffset;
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
      }
    } else {
      this.boss = this.makeEnemy(d, { isBoss: true, yOff: 0, summonT: d.summon ? d.summon.every * 0.6 : 0, stationary: !!d.stationary, takenMul: d.takenMul || 1, closeWeak: d.closeWeak || 1, baseAtk: d.atk * this.scale, phase: -1 });
      if (d.stationary) this.boss.x = L.nestX - CONFIG.stationaryBossOffset;
    }
    if (this.enraged) this.enrageUnit(this.boss);
    this.units.push(this.boss);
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
      if (this.spawnTimer <= 0) {
        this.spawnEnemy();
        const s = this.stage.spawn;
        this.spawnInterval = Math.max(s.minInterval, this.spawnInterval * s.accel);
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
    const count = this.units.length; // このフレームで呼ばれた手下は、次のフレームから動く
    for (let i = 0; i < count; i++) {
      const u = this.units[i];
      if (u.alive && !this.result) this.updateUnit(u, dt);
    }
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
        for (const a of this.units) if (a.alive && a.side === 'ally' && a.down <= 0 && (!near || a.x > near.x)) near = a;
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
    if (u.stun > 0) {
      u.stun -= dt;
      u.moving = false;
      if (u.stun <= 0) u.stunKind = null;
      return;
    }
    u.stunKind = null;
    if (u.state === 'submerged' || u.state === 'flying') { u.moving = false; return; }
    const rate = (1 - u.slow) * (1 + u.haste); // 鈍足と加速（どちらも無ければ 1）
    u.cd -= dt * rate;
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
            if (!t.alive || t.side === u.side || t.down > 0 || t.ccImmune > 0 || t.stunKind === 'happy' || used.includes(t)) continue;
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
      if (u.cd <= 0 && u.atk > 0) {
        for (const t of targets) this.attack(u, t);
        if (u.ab.pierceAll) for (const t of passed) if (t.alive) this.damage(t, u.atk, u); // すり抜けた敵にも当たる
        u.cd = u.interval * (u.ab.fullHpHaste && u.hp >= u.maxHp ? u.ab.fullHpHaste : 1) * (u.easeUntil > this.time ? u.easeMul : 1);
      }
      return;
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
    if (!t.alive || t.side === u.side || t.down > 0) return false;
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
    let hits = [target];
    if (u.ab.splashRadius) {
      hits = this.opponents(u).filter((t) => Math.abs(t.x - target.x) - (t.kind === 'base' ? t.radius : 0) <= u.ab.splashRadius);
      if (!hits.includes(target)) hits.push(target);
      this.effects.push({ type: 'shock', x: target.x, r: u.ab.splashRadius, t: 0.35, max: 0.35 });
    }
    if (u.ab.remoteHand) this.effects.push({ type: 'hand', x: target.x, t: 0.45, max: 0.45 });
    if (u.ab.projectile) this.effects.push({ type: 'ball', x: u.x, x2: target.x, t: 0.3, max: 0.3 });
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
      if (u.ab.killHeal && !t.alive && t.kind === 'unit') this.heal(u, u.maxHp * u.ab.killHeal); // 倒すと回復（毎秒の上限は heal が守る）
      if (spark && t.alive && t.kind === 'unit') this.stun(t, alt.stun, 'flinch');
      this.effects.push({ type: 'hit', x: t.x - dir * Math.min(t.radius, 30), y: L.groundY - t.radius, t: 0.18, max: 0.18 });
      if (!t.alive || t.kind !== 'unit') continue;
      if (u.ab.knockback) this.knock(t, u.ab.knockback, dir);
      if (u.ab.stunOnHit) this.stun(t, u.ab.stunOnHit.duration, 'flinch');
      if (freeze) this.stun(t, freeze.duration, 'freeze');
      if (step === 1 && this.rng() < combo.stunChance) this.stun(t, combo.stun, 'flinch');
      if (step === 2 && this.rng() < combo.slowChance) this.applySlow(t, combo.slow, combo.slowT);
      if (u.ab.slowOnHit && this.rng() < u.ab.slowOnHit.chance) this.applySlow(t, u.ab.slowOnHit.power, u.ab.slowOnHit.duration);
      if (u.ab.dashStun && first && this.stun(t, u.ab.dashStun, 'flinch')) this.say('ずばっ！', t.x, L.groundY - 110);
    }
    if (freeze) u.freezeCd = freeze.cooldown * (u.freezeMul || 1);
    // まとめて吹き飛ばす（天狗）: 当たった相手のまわりの敵も、吹き飛ばす（ダメージは無い）
    if (u.ab.knockRadius && target.kind === 'unit') for (const t of this.opponents(u)) if (t.kind === 'unit' && t.alive && !hits.includes(t) && Math.abs(t.x - target.x) <= u.ab.knockRadius) this.knock(t, u.ab.knockback, dir);
    if (u.ab.rampUp) u.ramp = Math.min(u.ab.rampUp.max, u.ramp + u.ab.rampUp.per);
    if (u.ab.lifesteal && dealt > 0) this.heal(u, dealt * u.ab.lifesteal);
    this.sounds.push(`attack:${u.defId}`); // 攻撃音はキャラごと（data/audio.js の ATTACK_SE）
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
    for (const t of hits) {
      if (d.stun && t.kind === 'unit') this.stun(t, d.stun, 'flinch');
      this.damage(t, u.atk * d.mul, u);
    }
    this.sounds.push(`attack:${u.defId}`);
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

  damage(t, amount, attacker) {
    if (!t.alive || this.result || t.down > 0) return 0;
    if (t.dry) amount *= t.ab.dryDamageMul;
    if (t.takenMul) amount *= t.takenMul; // 硬いボス
    if (t.ab) {
      if (t.ab.takenMul) amount *= t.ab.takenMul; // 防弾チョッキなど
      if (t.ab.harden && t.hp < t.maxHp * t.ab.harden.below) amount *= t.ab.harden.mul; // 体力が減ると硬くなる
    }
    if (t.closeWeak && attacker.rangeKey === 'near') amount *= t.closeWeak; // 近づかれると弱いボス
    if (t.isBoss && this.trial && attacker.side === 'ally') {
      if (t.state === 'submerged' || t.state === 'flying') amount *= this.stage.boss.submerge.damageMul ?? 1; // 潜っている間は、ほとんど効かない
      this.hitMul = 1;
      this.emit('onBossHit', attacker);
      amount *= this.hitMul;
    }
    if (t === this.nest) this.emit('onNestHit', attacker);
    if (t === this.car) this.emit('onCarHit', attacker);
    const dealt = Math.min(t.hp, amount);
    t.hp -= amount;
    t.hitFlash = 0.2;
    if (!this.headless) this.fx.push({ k: 'dmg', x: t.x, r: t.radius, n: amount, side: t.side, base: t.kind === 'base', heavy: !!(attacker && (attacker.large || attacker.isBoss)), crit: !!this.critNow, strong: t.kind === 'unit' && amount >= t.maxHp * 0.3 });
    if (t.hp <= 0 && t.kind === 'unit') {
      // 踏みとどまる: 1回の出撃につき一度だけ、体力の一部で立ち続ける
      if (t.ab.secondWind && !t.windUsed) {
        t.windUsed = true;
        t.hp = Math.max(1, Math.round(t.maxHp * t.ab.secondWind));
        this.say('まだまだ！', t.x, L.groundY - 110);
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
          const gain = Math.max(0, Math.min(t.soul, CONFIG.killEnergy.capPerBattle - this.killEnergy, this.energyCap - this.energy));
          if (gain > 0) {
            this.energy += gain;
            this.killEnergy += gain;
            if (!this.headless) this.fx.push({ k: 'soul', x: t.x, r: t.radius, n: Math.round(gain) });
          }
        }
        if (t.isBoss && this.trial) {
          this.say(quote(SHORT.giveUp), t.x, L.groundY - 150, true);
          this.emit('onBossDefeated');
          this.finish('win');
        } else if (t.isBoss) this.say(fill(SHORT.bossFled, { name: t.name }), t.x, L.groundY - 150, true);
        else this.kills++;
      } else {
        this.allyDeaths++;
        this.emit('onAllyDeath', t, attacker);
        if (t.ab.lastStrike) this.lastStrike(t);
        if (t.ab.deathKnock) { // 雪崩（イエティ）: 倒れるとき、近くの敵を吹き飛ばす
          for (const o of this.units) if (o.alive && o.side !== t.side && o.down <= 0 && Math.abs(o.x - t.x) <= t.ab.deathKnock.radius) this.knock(o, t.ab.deathKnock.knockback, t.side === 'ally' ? 1 : -1);
          this.effects.push({ type: 'shock', x: t.x, r: t.ab.deathKnock.radius, t: 0.35, max: 0.35 });
          this.say('ごごご…', t.x, L.groundY - 130);
        }
      }
    }
    return dealt;
  }
}

const NONE = [];
function clampX(x) {
  return Math.max(L.carX + 20, Math.min(L.nestX - 20, x));
}
