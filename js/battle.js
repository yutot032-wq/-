// 戦闘の中身（計算のみ。描画や操作は scenes/battleScene.js）。
import { CONFIG } from '../data/config.js';
import { YOKAI_BY_ID } from '../data/yokai.js';
import { MINIONS } from '../data/enemies.js';
import { RULE_TYPES, RULE_KIND_NAMES, initRules } from './rules.js';

const L = CONFIG.lane;

export class Battle {
  // stage: data/bosses.js の1体ぶん / party: 出撃できる怪異（state.unitDef の結果）/ items: [{id, count}]
  constructor({ stage, bossId, party, items = [], carHp = CONFIG.car.baseHp, rng = Math.random }) {
    this.stage = stage;
    this.bossId = bossId;
    this.bossDef = YOKAI_BY_ID[bossId];
    this.party = party;
    this.partyById = Object.fromEntries(party.map((p) => [p.id, p]));
    this.items = items.map((i) => ({ ...i }));
    this.itemsUsed = {};
    this.rng = rng;
    this.time = 0;
    this.result = null; // 'win' | 'lose'
    this.befriend = false;
    this.energyLevel = 0;
    this.energy = CONFIG.energy.start;
    this.units = [];
    this.effects = []; // 描画用の一時的な演出
    this.texts = []; // 浮かぶ文字
    this.sounds = []; // 鳴らしたい音（画面側が取り出す）
    this.cooldowns = {}; // 怪異id → 再出撃までの残り秒
    this.kills = 0;
    this.allyDeaths = 0;
    this.knocks = 0;
    this.hitMul = 1;
    this.photoTaken = false;
    this.order = 'advance'; // 'advance'=進め / 'hold'=待て
    this.boss = null;
    this.bossSpawned = false;
    this.bossSpawnTime = 0;
    this.uid = 1;
    this.frontX = L.carX + (L.nestX - L.carX) * CONFIG.holdLineRatio;
    this.escort = !!stage.special?.escort;
    this.choice = stage.special?.openingChoice || null; // 答えるまで戦闘は始まらない
    this.rules = initRules(stage.rules);
    this.car = this.makeBase('ally', L.carX, carHp);
    this.nest = this.makeBase('enemy', L.nestX, stage.nestHp);
    this.spawnTimer = stage.spawn.firstDelay;
    this.spawnInterval = stage.spawn.interval;
  }

  makeBase(side, x, hp) {
    return { side, kind: 'base', x, hp, maxHp: hp, radius: CONFIG.baseRadius, alive: true, hitFlash: 0 };
  }

  makeUnit(side, src, extra) {
    const ab = src.ability || {};
    return {
      uid: this.uid++, side, kind: 'unit',
      name: src.name, color: src.color, role: src.role, tags: src.tags || [], form: src.form || 1,
      x: side === 'ally' ? L.carX + L.spawnOffset : L.nestX - L.spawnOffset,
      yOff: this.rng() * 18 - 9,
      hp: src.hp, maxHp: src.hp, atk: src.atk, interval: src.interval,
      range: CONFIG.range[src.range] + this.rng() * 6,
      speed: CONFIG.speed[src.speed],
      radius: CONFIG.size[src.size],
      ab, flying: !!ab.flying, dashing: !!ab.dash,
      cd: 0.3, wrapCd: 0, stun: 0, stunKind: null, age: 0, dry: false, struck: false,
      alive: true, moving: true, hitFlash: 0, atkAnim: 0,
      isBoss: false, isMinion: false, state: 'normal', stateAge: 0, stateTimer: 0,
      ...extra,
    };
  }

  say(text, x = 640, y = L.groundY - 200, big = false) {
    this.texts.push({ x, y, text, t: big ? 2.2 : 1.5, max: big ? 2.2 : 1.5, big });
  }

  // ---- ルール ----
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
  allyCount() {
    return this.units.filter((u) => u.alive && u.side === 'ally').length;
  }
  alliesInFront() {
    return this.units.filter((u) => u.alive && u.side === 'ally' && u.x > this.frontX + CONFIG.holdBand + 10).length;
  }
  stunBoss(kind, duration, knockback = 0) {
    const b = this.boss;
    b.stun = duration;
    b.stunKind = kind;
    if (knockback) b.x = clampX(b.x + knockback);
  }

  // ---- 霊力 ----
  get energyInfo() {
    return CONFIG.energy.levels[this.energyLevel];
  }
  get nextEnergyLevel() {
    return CONFIG.energy.levels[this.energyLevel + 1] || null;
  }
  get regenMul() {
    let mul = 1;
    for (const u of this.units) {
      if (u.alive && u.side === 'ally' && u.ab.energyRegenMul) mul = Math.max(mul, u.ab.energyRegenMul);
    }
    return mul;
  }
  upgradeEnergy() {
    const next = this.nextEnergyLevel;
    if (!next || this.result || this.choice || this.energy < next.cost) return false;
    this.energy -= next.cost;
    this.energyLevel++;
    this.sounds.push('ok');
    return true;
  }

  // ---- 出撃 ----
  // 出撃できない理由を返す。出撃できるなら null。
  deployBlock(id) {
    const def = this.partyById[id];
    if (!def) return 'none';
    if (this.result || this.choice) return 'over';
    if ((this.cooldowns[id] || 0) > 0) return 'cooldown';
    if (def.ability.uniqueOnField && this.units.some((u) => u.alive && u.defId === id && u.side === 'ally')) return 'unique';
    if (this.allyCount() >= CONFIG.maxAllies) return 'full';
    if (this.energy < def.cost) return 'energy';
    return null;
  }
  deploy(id) {
    if (this.deployBlock(id)) return false;
    const def = this.partyById[id];
    this.energy -= def.cost;
    this.cooldowns[id] = def.redeploy;
    this.units.push(this.makeUnit('ally', def, { defId: id }));
    this.sounds.push('deploy');
    this.emit('onDeploy', def);
    return true;
  }
  toggleOrder() {
    this.order = this.order === 'advance' ? 'hold' : 'advance';
  }

  // ---- 道具 ----
  useItem(id) {
    const it = this.items.find((i) => i.id === id);
    if (!it || it.count <= 0 || this.result || this.choice) return false;
    if (!this.bossActive()) {
      this.say('まだ使う相手がいない');
      return false;
    }
    it.count--;
    this.itemsUsed[id] = (this.itemsUsed[id] || 0) + 1;
    this.sounds.push('item');
    const boss = this.boss;
    this.emit('onItem', id);
    const weak = this.rules.find((r) => r.type === 'useItem' && r.item === id);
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
    return true;
  }

  // ---- 開戦時の問いかけ ----
  answerChoice(index) {
    if (!this.choice) return;
    const correct = index === this.choice.correct;
    this.choice = null;
    this.emit('onChoice', correct);
  }

  // ---- 扉をたたいて呼ぶ（花子さん） ----
  canKnock() {
    if (!this.stage.special?.knock || this.bossSpawned || !this.nest.alive || this.result) return false;
    return this.units.some((u) => u.alive && u.side === 'ally' && L.nestX - u.x - u.radius - CONFIG.baseRadius <= 60);
  }
  knock() {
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

  // ---- ボス ----
  bossTriggered() {
    const t = this.stage.bossTrigger;
    if (!this.nest.alive) return true;
    if (t.type === 'time') return this.time >= t.seconds;
    if (t.type === 'nestHp') {
      return this.nest.hp <= this.nest.maxHp * t.ratio || (t.failsafeSeconds && this.time >= t.failsafeSeconds);
    }
    if (t.type === 'kills') return this.kills >= t.count;
    return false; // 'call' は call() で出る
  }
  bossStatusText() {
    if (this.bossSpawned) return 'ボス出現中！';
    const t = this.stage.bossTrigger;
    if (t.type === 'time') return `ボス出現まで あと${Math.max(0, Math.ceil(t.seconds - this.time))}秒`;
    if (t.type === 'nestHp') return `${this.stage.nestName}の体力を${Math.round(t.ratio * 100)}%まで減らすとボス出現`;
    if (t.type === 'kills') return `手下をあと${Math.max(0, t.count - this.kills)}体倒すとボス出現`;
    if (t.type === 'call') return '仲間が扉の前にいるとき、たたいて呼べる';
    return '';
  }
  spawnBoss() {
    const b = this.stage.boss;
    const ydef = this.bossDef;
    this.boss = this.makeUnit('enemy',
      { ...b, name: ydef.name, color: ydef.color, role: ydef.role, tags: ydef.tags, ability: b.ability || {} },
      { defId: this.bossId, isBoss: true, yOff: 0, stationary: !!b.stationary });
    if (b.stationary) this.boss.x = L.nestX - CONFIG.stationaryBossOffset;
    if (b.submerge) {
      this.boss.state = 'submerged';
      this.boss.stateTimer = b.submerge.down * 0.5;
    }
    this.units.push(this.boss);
    this.bossSpawned = true;
    this.bossSpawnTime = this.time;
    this.sounds.push('boss');
    if (this.time > 0.5) this.say(`${ydef.name} があらわれた！`, L.nestX - 220, L.groundY - 230, true);
  }

  spawnMinion() {
    const table = this.stage.spawn.table.filter((e) => this.time >= e.from);
    let r = this.rng() * table.reduce((s, e) => s + e.weight, 0);
    let pick = table[0];
    for (const e of table) {
      r -= e.weight;
      if (r <= 0) { pick = e; break; }
    }
    const def = MINIONS[pick.id];
    this.units.push(this.makeUnit('enemy', { ...def, color: '#2b2438' }, { defId: def.id, isMinion: true }));
  }

  finish(result) {
    if (this.result) return;
    this.result = result;
    if (result === 'win') {
      for (const r of this.rules) if (r.status === 'pending') r.status = 'broken';
      this.befriend = this.rules.every((r) => r.status === 'ok');
    }
    this.sounds.push(result === 'win' ? 'win' : 'lose');
  }

  // ---- 毎フレームの更新 ----
  update(dt) {
    for (const e of this.effects) e.t -= dt;
    this.effects = this.effects.filter((e) => e.t > 0);
    for (const t of this.texts) { t.t -= dt; t.y -= 18 * dt; }
    this.texts = this.texts.filter((t) => t.t > 0);
    for (const o of [this.car, this.nest, ...this.units]) {
      if (o.hitFlash > 0) o.hitFlash -= dt;
      if (o.atkAnim > 0) o.atkAnim -= dt;
    }
    if (this.result || this.choice) return;

    this.time += dt;
    const info = this.energyInfo;
    this.energy = Math.min(info.cap, this.energy + info.regen * this.regenMul * dt);
    for (const id in this.cooldowns) if (this.cooldowns[id] > 0) this.cooldowns[id] -= dt;

    if (!this.bossSpawned && this.bossTriggered()) this.spawnBoss();
    // ボスが喜んでいる間は、手下も出てこない
    if (this.nest.alive && !(this.boss && this.boss.stunKind === 'happy')) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnMinion();
        const s = this.stage.spawn;
        this.spawnInterval = Math.max(s.minInterval, this.spawnInterval * s.accel);
        this.spawnTimer = this.spawnInterval;
      }
    }

    for (const u of this.units) {
      if (u.alive && !this.result) this.updateUnit(u, dt);
    }
    if (!this.result) this.emit('tick', dt);
    this.units = this.units.filter((u) => u.alive);
  }

  updateBossState(u, dt) {
    const sub = this.stage.boss.submerge;
    u.stateAge += dt;
    u.stateTimer -= dt;
    if (u.stateTimer > 0) return;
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

  updateUnit(u, dt) {
    u.age += dt;
    if (u.ab.dryAfter && !u.dry && u.age >= u.ab.dryAfter) {
      u.dry = true;
      this.say('皿が乾いた…', u.x, L.groundY - 90);
    }
    if (u.ab.regen) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * u.ab.regen * dt);
    if (u.isBoss && this.stage.boss.submerge) this.updateBossState(u, dt);
    if (u.stun > 0) {
      u.stun -= dt;
      u.moving = false;
      if (u.stun <= 0) u.stunKind = null;
      return;
    }
    u.stunKind = null;
    if (u.state === 'submerged') { u.moving = false; return; }
    u.cd -= dt;
    if (u.wrapCd > 0) u.wrapCd -= dt;

    const dir = u.side === 'ally' ? 1 : -1;
    const target = this.findTarget(u);
    if (target) {
      u.moving = false;
      u.dashing = false;
      if (u.ab.wrap && u.wrapCd <= 0 && target.kind === 'unit' && target.stun <= 0) {
        target.stun = u.ab.wrap.duration;
        target.stunKind = 'wrap';
        u.wrapCd = u.ab.wrap.cooldown;
        this.say('ぐるぐる巻き！', target.x, L.groundY - 100);
      }
      if (u.cd <= 0 && u.atk > 0) {
        this.attack(u, target);
        u.cd = u.interval;
      }
      return;
    }
    // 「待て」: 手前の線で止まる（すでに線より先へ出ている仲間は、そのまま進む）
    if (u.stationary || (u.side === 'ally' && this.order === 'hold' && u.x >= this.frontX && u.x <= this.frontX + CONFIG.holdBand)) {
      u.moving = false;
      return;
    }
    u.moving = true;
    const sp = u.speed * (u.dashing ? CONFIG.dashSpeedMul : 1);
    u.x = clampX(u.x + dir * sp * dt);
    // 「届ける」作法: 仲間が座敷まで着いたら勝ち
    if (this.escort && u.side === 'ally' && u.x >= L.nestX - CONFIG.escortArriveOffset) {
      const count = this.units.filter((a) => a.alive && a.side === 'ally' && a.x >= L.nestX - CONFIG.escortCountZone).length;
      this.say(`${u.name}が${this.stage.nestName}に着いた！`, L.nestX - 200, L.groundY - 230, true);
      this.emit('onArrive', count);
      this.finish('win');
    }
  }

  opponents(u) {
    const list = [];
    if (u.side === 'ally') {
      // 喜んでいるボスには手を出さない（通してくれる）
      for (const e of this.units) if (e.alive && e.side === 'enemy' && e.stunKind !== 'happy') list.push(e);
      if (this.nest.alive && !this.escort) list.push(this.nest);
    } else {
      // 飛行中の仲間には手下の攻撃が届かない（ボスは届く）
      for (const a of this.units) if (a.alive && a.side === 'ally' && !(a.flying && !u.isBoss)) list.push(a);
      list.push(this.car);
    }
    return list;
  }

  findTarget(u) {
    let best = null;
    let bestGap = Infinity;
    for (const t of this.opponents(u)) {
      const gap = Math.abs(t.x - u.x) - t.radius - u.radius;
      if (gap <= u.range && gap < bestGap) { best = t; bestGap = gap; }
    }
    return best;
  }

  attack(u, target) {
    u.atkAnim = 0.28;
    const dir = u.side === 'ally' ? 1 : -1;
    let amount = u.atk;
    if (u.ab.dashStrikeMul && !u.struck) {
      amount *= u.ab.dashStrikeMul;
      if (target.kind === 'unit' && target.stun <= 0 && u.ab.dashStun) {
        target.stun = u.ab.dashStun;
        target.stunKind = 'flinch';
      }
      this.say('ずばっ！', target.x, L.groundY - 110);
    }
    u.struck = true;
    let hits = [target];
    if (u.ab.splashRadius) {
      hits = this.opponents(u).filter((t) => Math.abs(t.x - target.x) - (t.kind === 'base' ? t.radius : 0) <= u.ab.splashRadius);
      if (!hits.includes(target)) hits.push(target);
      this.effects.push({ type: 'shock', x: target.x, r: u.ab.splashRadius, t: 0.35, max: 0.35 });
    }
    if (u.ab.remoteHand) this.effects.push({ type: 'hand', x: target.x, t: 0.45, max: 0.45 });
    if (u.ab.projectile) this.effects.push({ type: 'ball', x: u.x, x2: target.x, t: 0.3, max: 0.3 });
    let dealt = 0;
    for (const t of hits) {
      dealt += this.damage(t, amount, u);
      this.effects.push({ type: 'hit', x: t.x - dir * Math.min(t.radius, 30), y: L.groundY - t.radius, t: 0.18, max: 0.18 });
      if (u.ab.knockback && t.kind === 'unit' && t.alive && !t.stationary) {
        t.x = clampX(t.x + dir * u.ab.knockback * (t.isBoss ? CONFIG.bossKnockbackResist : 1));
      }
    }
    if (u.ab.lifesteal && dealt > 0) u.hp = Math.min(u.maxHp, u.hp + dealt * u.ab.lifesteal);
    this.sounds.push('hit');
  }

  damage(t, amount, attacker) {
    if (!t.alive || this.result) return 0;
    if (t.dry) amount *= t.ab.dryDamageMul;
    if (t.isBoss && attacker.side === 'ally') {
      if (t.state === 'submerged') amount *= this.stage.boss.submerge.damageMul ?? 1; // 潜っている間は、ほとんど効かない
      this.hitMul = 1;
      this.emit('onBossHit', attacker);
      amount *= this.hitMul;
    }
    if (t === this.nest) this.emit('onNestHit', attacker);
    if (t === this.car) this.emit('onCarHit', attacker);
    const dealt = Math.min(t.hp, amount);
    t.hp -= amount;
    t.hitFlash = 0.2;
    if (t.hp <= 0) {
      t.hp = 0;
      t.alive = false;
      this.effects.push({ type: 'poof', x: t.x, y: L.groundY - t.radius, r: t.radius, t: 0.4, max: 0.4 });
      if (t === this.car) this.finish('lose');
      else if (t === this.nest) this.emit('onNestDestroyed');
      else if (t.isBoss) { this.emit('onBossDefeated'); this.finish('win'); }
      else if (t.isMinion) this.kills++;
      else { this.allyDeaths++; this.emit('onAllyDeath', t, attacker); }
    }
    return dealt;
  }
}

function clampX(x) {
  return Math.max(L.carX + 20, Math.min(L.nestX - 20, x));
}
