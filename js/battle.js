// 戦闘の中身（計算のみ。描画や操作は battleScene.js）。
import { CONFIG } from '../data/config.js';
import { YOKAI_BY_ID } from '../data/yokai.js';
import { MINIONS } from '../data/enemies.js';

const L = CONFIG.lane;

export class Battle {
  constructor(stage, rng = Math.random) {
    this.stage = stage;
    this.rng = rng;
    this.time = 0;
    this.result = null; // 'win' | 'lose'
    this.energyLevel = 0;
    this.energy = CONFIG.energy.start;
    this.units = [];
    this.effects = []; // 描画用の一時的な演出
    this.texts = []; // 浮かぶ文字
    this.cooldowns = {}; // 怪異id → 再出撃までの残り秒
    this.kills = 0;
    this.boss = null;
    this.bossSpawned = false;
    this.uid = 1;
    this.car = this.makeBase('ally', L.carX, stage.carHp);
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
      name: src.name, color: src.color,
      x: side === 'ally' ? L.carX + L.spawnOffset : L.nestX - L.spawnOffset,
      yOff: this.rng() * 18 - 9,
      hp: src.hp, maxHp: src.hp, atk: src.atk, interval: src.interval,
      range: CONFIG.range[src.range] + this.rng() * 6,
      speed: CONFIG.speed[src.speed],
      radius: CONFIG.size[src.size],
      ab, flying: !!ab.flying, dashing: !!ab.dash,
      holdX: ab.holdNearCar ? L.carX + CONFIG.holdDistance : null,
      cd: 0.3, wrapCd: 0, stun: 0, age: 0, dry: false,
      alive: true, moving: true, hitFlash: 0, atkAnim: 0,
      isBoss: false, isMinion: false,
      ...extra,
    };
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
    if (!next || this.result || this.energy < next.cost) return false;
    this.energy -= next.cost;
    this.energyLevel++;
    return true;
  }

  // ---- 出撃 ----
  // 出撃できない理由を返す。出撃できるなら null。
  deployBlock(id) {
    const def = YOKAI_BY_ID[id];
    if (this.result) return 'over';
    if ((this.cooldowns[id] || 0) > 0) return 'cooldown';
    if (def.ability.uniqueOnField && this.units.some((u) => u.alive && u.defId === id && u.side === 'ally')) return 'unique';
    if (this.units.filter((u) => u.alive && u.side === 'ally').length >= CONFIG.maxAllies) return 'full';
    if (this.energy < def.cost) return 'energy';
    return null;
  }
  deploy(id) {
    if (this.deployBlock(id)) return false;
    const def = YOKAI_BY_ID[id];
    this.energy -= def.cost;
    this.cooldowns[id] = def.redeploy;
    this.units.push(this.makeUnit('ally', def, { defId: id }));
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
    return false;
  }
  bossStatusText() {
    if (this.bossSpawned) return 'ボス出現中！';
    const t = this.stage.bossTrigger;
    if (t.type === 'time') return `ボス出現まで あと${Math.max(0, Math.ceil(t.seconds - this.time))}秒`;
    if (t.type === 'nestHp') return `巣の体力を${Math.round(t.ratio * 100)}%まで減らすとボス出現`;
    if (t.type === 'kills') return `手下をあと${Math.max(0, t.count - this.kills)}体倒すとボス出現`;
    return '';
  }
  spawnBoss() {
    const b = this.stage.boss;
    const ydef = YOKAI_BY_ID[b.yokaiId];
    this.boss = this.makeUnit('enemy', { ...b, color: ydef.color, ability: b.knockback ? { knockback: b.knockback } : {} },
      { defId: b.yokaiId, isBoss: true, yOff: 0 });
    this.units.push(this.boss);
    this.bossSpawned = true;
    this.texts.push({ x: L.nestX - 120, y: L.groundY - 190, text: `${b.name} があらわれた！`, t: 2.2, max: 2.2, big: true });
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
    if (this.result) return;

    this.time += dt;
    const info = this.energyInfo;
    this.energy = Math.min(info.cap, this.energy + info.regen * this.regenMul * dt);
    for (const id in this.cooldowns) if (this.cooldowns[id] > 0) this.cooldowns[id] -= dt;

    if (!this.bossSpawned && this.bossTriggered()) this.spawnBoss();
    if (this.nest.alive) {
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
    this.units = this.units.filter((u) => u.alive);
  }

  updateUnit(u, dt) {
    u.age += dt;
    if (u.ab.dryAfter && !u.dry && u.age >= u.ab.dryAfter) {
      u.dry = true;
      this.texts.push({ x: u.x, y: L.groundY - 90, text: '皿が乾いた…', t: 1.4, max: 1.4 });
    }
    if (u.stun > 0) { u.stun -= dt; u.moving = false; return; }
    u.cd -= dt;
    if (u.wrapCd > 0) u.wrapCd -= dt;

    const dir = u.side === 'ally' ? 1 : -1;
    if (u.holdX != null) {
      u.moving = u.x < u.holdX;
      if (u.moving) u.x = Math.min(u.holdX, u.x + u.speed * dt);
      return;
    }

    const target = this.findTarget(u);
    if (target) {
      u.moving = false;
      u.dashing = false;
      if (u.ab.wrap && u.wrapCd <= 0 && target.kind === 'unit' && target.stun <= 0) {
        target.stun = u.ab.wrap.duration;
        u.wrapCd = u.ab.wrap.cooldown;
        this.texts.push({ x: target.x, y: L.groundY - 100, text: 'ぐるぐる巻き！', t: 1.2, max: 1.2 });
      }
      if (u.cd <= 0 && u.atk > 0) {
        this.attack(u, target);
        u.cd = u.interval;
      }
    } else {
      u.moving = true;
      const sp = u.speed * (u.dashing ? CONFIG.dashSpeedMul : 1);
      u.x = clampX(u.x + dir * sp * dt);
    }
  }

  opponents(u) {
    const list = [];
    if (u.side === 'ally') {
      for (const e of this.units) if (e.alive && e.side === 'enemy') list.push(e);
      if (this.nest.alive) list.push(this.nest);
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
    let hits = [target];
    if (u.ab.splashRadius) {
      hits = this.opponents(u).filter((t) => Math.abs(t.x - target.x) - (t.kind === 'base' ? t.radius : 0) <= u.ab.splashRadius);
      if (!hits.includes(target)) hits.push(target);
      this.effects.push({ type: 'shock', x: target.x, r: u.ab.splashRadius, t: 0.35, max: 0.35 });
    }
    if (u.ab.remoteHand) this.effects.push({ type: 'hand', x: target.x, t: 0.45, max: 0.45 });
    let dealt = 0;
    for (const t of hits) {
      dealt += this.damage(t, u.atk);
      this.effects.push({ type: 'hit', x: t.x - dir * Math.min(t.radius, 30), y: L.groundY - t.radius, t: 0.18, max: 0.18 });
      if (u.ab.knockback && t.kind === 'unit' && t.alive) {
        t.x = clampX(t.x + dir * u.ab.knockback * (t.isBoss ? CONFIG.bossKnockbackResist : 1));
      }
    }
    if (u.ab.lifesteal && dealt > 0) u.hp = Math.min(u.maxHp, u.hp + dealt * u.ab.lifesteal);
  }

  damage(t, amount) {
    if (!t.alive) return 0;
    if (t.dry) amount *= t.ab.dryDamageMul;
    const dealt = Math.min(t.hp, amount);
    t.hp -= amount;
    t.hitFlash = 0.2;
    if (t.hp <= 0) {
      t.hp = 0;
      t.alive = false;
      this.effects.push({ type: 'poof', x: t.x, y: L.groundY - t.radius, r: t.radius, t: 0.4, max: 0.4 });
      if (t === this.car) this.result = 'lose';
      else if (t.isBoss) this.result = 'win';
      else if (t.isMinion) this.kills++;
    }
    return dealt;
  }
}

function clampX(x) {
  return Math.max(L.carX + 20, Math.min(L.nestX - 20, x));
}
