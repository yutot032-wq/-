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
      if (r.flinch) b.stunBoss('flinch', r.flinch); // 足止めの耐性（仕様書7-2）がかかる
      if (r.weaken) b.boss.contraryWeak = r.weaken; // 天邪鬼: 回復の効果を当てると、しばらく弱る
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
  // 朧車への接触回数
  carHits: {
    init: 'ok',
    onCarHit(r, b, attacker) {
      if (!attacker.isBoss) return;
      if (r.lastT === b.time) return; // 1回の攻撃で2発あたる相手（ハッピー）でも、1回と数える
      r.lastT = b.time;
      r.count = (r.count || 0) + 1;
      if (r.count >= r.max) setBroken(r);
    },
    detail: (r) => `${r.count || 0}回`,
  },
  // ねぐらへの攻撃禁止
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
  // 呼び出す前に扉（ねぐら）を壊さない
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
  // ボスが、決まった種類の足止め（巻き付きなど）を受けると達成
  bossStunBy: {
    init: 'pending',
    onBossStun(r, b, kind) { if (kind === r.stunKind) setOk(r); },
  },
  // 決まった役割・属性の仲間を1体以上出すと達成
  needDeploy: {
    init: 'pending',
    onDeploy(r, b, def) { if (matches(r, def)) setOk(r); },
  },
  // ボスが一度立ち上がってから、時間内にもう一度倒す
  reviveWindow: {
    init: 'pending',
    onBossRevive(r, b) { r.since = b.time; },
    tick(r, b) { if (r.since != null && b.bossActive() && b.time - r.since > r.seconds) setBroken(r); },
    onBossDefeated(r) { if (r.since != null) setOk(r); else setBroken(r); },
    detail: (r, b) => (r.since != null && r.status !== 'broken' ? `あと${Math.max(0, Math.ceil(r.seconds - (b.time - r.since)))}秒` : ''),
  },
  // 同じ種類の仲間を count 体、場に並べた状態で倒す
  pairOnKill: {
    init: 'pending',
    onBossDefeated(r, b) { if (hasPair(b, r.count)) setOk(r); else setBroken(r); },
    detail: (r, b) => (hasPair(b, r.count) ? '並んでいる' : 'まだ並んでいない'),
  },
  // 道具を使ってから、時間内に倒す（スカイフィッシュ: カメラで写してから10秒以内）
  killAfterItem: {
    init: 'pending',
    onItem(r, b, id) { if (id === r.item && b.bossActive()) r.since = b.time; },
    onBossDefeated(r, b) { if (r.since != null && b.time - r.since <= r.seconds) setOk(r); else setBroken(r); },
    detail: (r, b) => (r.since != null && b.time - r.since <= r.seconds ? `あと${Math.max(0, Math.ceil(r.seconds - (b.time - r.since)))}秒` : r.since != null ? 'もう一度使う' : ''),
  },
  // ボスに眠らされた仲間が、合計 max 体になると失敗
  maxSlept: {
    init: 'ok',
    onAllySlept(r) {
      r.count = (r.count || 0) + 1;
      if (r.count >= r.max) setBroken(r);
    },
    detail: (r) => `${r.count || 0}体`,
  },
  // ---- 追加仕様06 ----
  // 何もしなくても守れている（昼の二宮金次郎像の「弱点なし」）
  none: { init: 'ok' },
  // 昼に挑んだら day 秒以上経ってから、夜に挑んだら night 秒以内に倒す（二宮金次郎像）
  dayNightTime: {
    init: 'pending',
    tick(r, b) { if (b.night && b.bossSpawned && b.time - b.bossSpawnTime > r.night) setBroken(r); },
    onBossDefeated(r, b) { if (b.night || b.time >= r.day) setOk(r); else setBroken(r); },
    detail: (r, b) => (b.night ? (b.bossSpawned ? `夜: あと${Math.max(0, Math.ceil(r.night - (b.time - b.bossSpawnTime)))}秒` : '夜') : b.time < r.day ? `昼: あと${Math.ceil(r.day - b.time)}秒待つ` : '昼: もう倒してよい'),
  },
  // 決まった仲間を編成に入れない（すっぱい: ドールを入れずに勝つ）
  banParty: {
    init: (r, ctx) => (ctx.party.includes(r.id) ? 'broken' : 'ok'),
  },
  // 仲間が巣にかかった回数（土蜘蛛）
  maxWebbed: {
    init: 'ok',
    onAllyWebbed(r) { r.count = (r.count || 0) + 1; if (r.count >= r.max) setBroken(r); },
    detail: (r) => `${r.count || 0}回`,
  },
  // 相手の尾が max 本になる前に倒す（九尾の狐）
  maxTails: {
    init: 'ok',
    onBossTail(r, b, n) { if (n >= r.max) setBroken(r); },
    detail: (r, b) => (b.boss ? `尾 ${b.boss.tails}本` : ''),
  },
  // 相手が state のあいだに倒す（ドッペルゲンガー: まねが解けている間）
  killInState: {
    init: 'pending',
    onBossDefeated(r, b) { if (b.boss.state === r.state) setOk(r); else setBroken(r); },
    detail: (r, b) => (b.boss && b.boss.state === r.state ? `あと${Math.max(0, Math.ceil(b.boss.stateTimer))}秒` : ''),
  },
  // ---- 追加仕様07 ----
  // 近接の仲間を、同時に max 体より多く出さない（ポンダ: まとめて毒にかかる）。組（小さいおじさん）は1体と数える
  maxNearOnField: {
    init: 'ok',
    onDeploy(r, b) { if (nearCount(b) > r.max) setBroken(r); },
    detail: (r, b) => `近接 いま${nearCount(b)}体`,
  },
  // ボスの毒にかかった仲間が、合計 max 体になると失敗
  maxPoisoned: {
    init: 'ok',
    onAllyPoisoned(r) { r.count = (r.count || 0) + 1; if (r.count >= r.max) setBroken(r); },
    detail: (r) => `${r.count || 0}体`,
  },
  // ボスの超ダメージで仲間を倒されると失敗（クリティカル人魚）
  noCritKill: {
    init: 'ok',
    onAllyDeath(r, b, victim, attacker, crit) { if (crit && attacker && attacker.isBoss) setBroken(r); },
  },
  // 連れ去られた仲間が、合計 max 体になると失敗（宇宙人）
  maxAbducted: {
    init: 'ok',
    onAllyAbducted(r) { r.count = (r.count || 0) + 1; if (r.count >= r.max) setBroken(r); },
    detail: (r) => `${r.count || 0}体`,
  },
  // ボスの溜めを、足止めか吹き飛ばしで1回以上止めると達成（漆黒ライオン）
  chargeBreak: {
    init: 'pending',
    onBossChargeBreak(r) { setOk(r); },
    detail: (r, b) => (r.status === 'ok' ? '' : b.boss && b.boss.charging ? '溜めている！' : ''),
  },
};
function nearCount(b) {
  let n = 0;
  const squads = new Set();
  for (const u of b.units) {
    if (!u.alive || u.side !== 'ally' || u.rangeKey !== 'near') continue;
    if (u.squad) { if (squads.has(u.squad)) continue; squads.add(u.squad); }
    n++;
  }
  return n;
}
function hasPair(b, count = 2) {
  const n = {};
  const squads = new Set(); // 組（小さいおじさん）は、1組で1体と数える
  for (const u of b.units) {
    if (!u.alive || u.side !== 'ally' || u.down > 0) continue;
    if (u.squad) { if (squads.has(u.squad)) continue; squads.add(u.squad); }
    if ((n[u.defId] = (n[u.defId] || 0) + 1) >= count) return true;
  }
  return false;
}

// ctx: { night（夜か）, party（編成のIDKの id） }。when: 'night' / 'day' を持つルールは、その時間帯でなければ、はじめから守れている扱い（文は textOff）
export function initRules(defs, ctx = { night: false, party: [] }) {
  return defs.map((d) => {
    if (d.when && d.when !== (ctx.night ? 'night' : 'day')) return { ...d, type: 'none', text: d.textOff || d.text, status: 'ok' };
    const init = RULE_TYPES[d.type].init;
    return { ...d, status: typeof init === 'function' ? init(d, ctx) : init };
  });
}
export function ruleDetail(r, b) {
  const f = RULE_TYPES[r.type].detail;
  return f ? f(r, b) : '';
}
export const RULE_KIND_NAMES = { weak: '弱点', taboo: '禁じ手', manner: '作法' };
