// ルール（弱点・禁じ手・作法）の判定。種類を増やすときは RULE_TYPES に足す。
// status: 'ok'=守れている・達成 / 'pending'=まだ / 'broken'=破った・失敗
// 各種類は、戦闘から呼ばれる出来事（tick, onDeploy, onItem, onBossHit …）のうち必要なものだけ持つ。
// detail は、戦闘画面でルールの横に出す補足（残り時間など）。
const setOk = (r) => { if (r.status !== 'broken') r.status = 'ok'; };
const setBroken = (r) => { r.status = 'broken'; };
const matches = (r, who) => (r.role ? who.role === r.role : (who.tags || []).includes(r.tag));

export const RULE_TYPES = {
  // 特定道具の使用
  useItem: {
    init: 'pending',
    onItem(r, b, id) { if (id === r.item && b.bossActive()) setOk(r); },
  },
  // 特定の属性・役割の仲間の攻撃を当てる
  hitBy: {
    init: 'pending',
    onBossHit(r, b, attacker) {
      if (!matches(r, attacker)) return;
      setOk(r);
      b.hitMul *= r.damageMul || 1;
      if (r.flinch && b.time - (r.lastFlinch ?? -99) >= (r.flinchCooldown || 4) && b.boss.stun <= 0) {
        r.lastFlinch = b.time;
        b.stunBoss('flinch', r.flinch);
      }
    },
  },
  // 特定の属性・大きさ・役割の仲間の出撃禁止
  banDeploy: {
    init: 'ok',
    onDeploy(r, b, def) { if (matches(r, def)) setBroken(r); },
  },
  // 同時出撃数の上限
  maxOnField: {
    init: 'ok',
    onDeploy(r, b) { if (b.allyCount() > r.max) setBroken(r); },
    detail: (r, b) => `いま${b.allyCount()}体`,
  },
  // 制限時間（ボスが出てから）
  timeLimit: {
    init: 'ok',
    tick(r, b) { if (b.bossSpawned && b.time - b.bossSpawnTime > r.seconds) setBroken(r); },
    detail: (r, b) => (b.bossSpawned ? `あと${Math.max(0, Math.ceil(r.seconds - (b.time - b.bossSpawnTime)))}秒` : ''),
  },
  // 最低経過時間（開戦から）
  minTime: {
    init: 'pending',
    tick(r, b) { if (b.time >= r.seconds) setOk(r); },
    detail: (r, b) => (b.time < r.seconds ? `あと${Math.ceil(r.seconds - b.time)}秒待つ` : ''),
  },
  // 車への接触回数
  carHits: {
    init: 'ok',
    onCarHit(r, b, attacker) {
      if (!attacker.isBoss) return;
      r.count = (r.count || 0) + 1;
      if (r.count >= r.max) setBroken(r);
    },
    detail: (r) => `${r.count || 0}回`,
  },
  // 巣への攻撃禁止
  noNestAttack: {
    init: 'ok',
    onNestHit(r) { setBroken(r); },
  },
  // 倒された仲間の数
  maxAllyDeaths: {
    init: 'ok',
    // byBoss: true なら、ボスに倒された数だけを数える
    onAllyDeath(r, b, victim, attacker) {
      if (r.byBoss && !attacker.isBoss) return;
      r.count = (r.count || 0) + 1;
      if (r.count > r.max) setBroken(r);
    },
    detail: (r) => `${r.count || 0}体`,
  },
  // 特定状態中の攻撃禁止
  noAttackDuringState: {
    init: 'ok',
    onBossHit(r, b) { if (b.boss.state === r.state) setBroken(r); },
  },
  // 開戦時の選択肢
  openingChoice: {
    init: 'pending',
    onChoice(r, b, correct) { if (correct) setOk(r); else setBroken(r); },
  },
  // 特定タイミングでの道具使用
  itemTiming: {
    init: 'pending',
    onItem(r, b, id) {
      if (id === r.item && b.bossActive() && b.boss.state === r.state && b.boss.stateAge <= r.window) setOk(r);
    },
  },
  // 倒さずに目的地へ到達
  escort: {
    init: 'pending',
    onArrive(r, b, count) { if (count === 1) setOk(r); else setBroken(r); },
    onBossDefeated(r) { setBroken(r); },
  },
  // 特定状態中に倒す
  killDuringState: {
    init: 'pending',
    onBossDefeated(r, b) { if (b.boss.stunKind === r.state) setOk(r); else setBroken(r); },
  },
  // 体力が一定を切ってから、時間内に倒す
  finishWindow: {
    init: 'pending',
    tick(r, b) {
      if (!b.bossActive() || b.boss.hp > b.boss.maxHp * r.ratio) return;
      r.since ??= b.time;
      if (b.time - r.since > r.seconds) setBroken(r);
    },
    onBossDefeated(r) { setOk(r); },
    detail: (r, b) => (r.since != null && r.status !== 'broken' ? `あと${Math.max(0, Math.ceil(r.seconds - (b.time - r.since)))}秒` : ''),
  },
  // ちょうど決まった回数たたいて呼ぶ
  knockCall: {
    init: 'pending',
    onCall(r, b, knocks) { if (knocks === r.knocks) setOk(r); else setBroken(r); },
    detail: (r, b) => (b.bossSpawned ? '' : `${b.knocks}回たたいた`),
  },
  // 呼び出す前に扉（巣）を壊さない
  noDoorBreak: {
    init: 'ok',
    onNestDestroyed(r, b) { if (!b.bossSpawned) setBroken(r); },
  },
  // 仲間を1体だけで前線に出さない
  noLoneFront: {
    init: 'ok',
    tick(r, b, dt) {
      if (!b.bossActive()) return;
      r.t = b.alliesInFront() === 1 ? (r.t || 0) + dt : 0;
      if (r.t > r.seconds) setBroken(r);
    },
  },
};

export function initRules(defs) {
  return defs.map((d) => ({ ...d, status: RULE_TYPES[d.type].init }));
}
export function ruleDetail(r, b) {
  const f = RULE_TYPES[r.type].detail;
  return f ? f(r, b) : '';
}
export const RULE_KIND_NAMES = { weak: '弱点', taboo: '禁じ手', manner: '作法' };
