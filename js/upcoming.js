// このあと: ホームに出す、近いうちに起きること（近い順に3件まで）。端末への通知は出さない。文は data/text.js の SOON。
import { CONFIG } from '../data/config.js';
import { IDK_BY_ID } from '../data/idk.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { ITEM_BY_ID } from '../data/items.js';
import { TIMED_RUMORS } from '../data/trials.js';
import { SOON, fill } from '../data/text.js';
import { timeOfDay } from './state.js';
import { activityAt, production, productionRate, townFacts } from './townLogic.js';
import { rumorPool } from './progress.js';
import { ensureDaily, tomorrowDaily } from './daily.js';

const STEP = 600000; // 10分きざみで先を見る
export const soonSpan = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); const h = Math.floor(m / 60); return h ? `${h}時間${m % 60 ? `${m % 60}分` : ''}` : `${m}分`; };

// [{ eta（ミリ秒）, text }] を近い順に。max 件まで（店がいっぱいになる知らせは2件まで）
export function upcoming(state, now = Date.now(), max = 3) {
  const out = [];
  const facts = townFacts(state);
  const date = new Date(now);
  // 1. 店の品物がいっぱいになる（店員の時間割と、いまの速さから）
  const fulls = [];
  for (const cell of state.town.cells) {
    const p = production(cell);
    if (!p || !cell.worker || cell.stock >= p.cap) continue;
    const rate = productionRate(state, cell, facts);
    if (rate <= 0) continue;
    let need = ((p.cap - cell.stock) * p.time - (cell.progress || 0)) / rate; // 残りの勤務の秒数
    let eta = null;
    for (let t = now; t < now + 72 * 3600000; t += STEP) {
      if (activityAt(cell.worker, true, new Date(t + STEP / 2)) !== 'work') continue;
      if (need <= STEP / 1000) { eta = t + need * 1000 - now; break; }
      need -= STEP / 1000;
    }
    if (eta != null) fulls.push({ eta, text: fill(SOON.full, { span: soonSpan(eta), shop: BUILDING_BY_ID[cell.type].name, item: ITEM_BY_ID[p.id].name }) });
  }
  out.push(...fulls.sort((a, b) => a.eta - b.eta).slice(0, 2));
  // 2. 店員が、もうすぐ出勤する（3時間以内で、いちばん近い1体）
  let soon = null;
  for (const cell of state.town.cells) {
    const id = cell.worker;
    if (!id || activityAt(id, true, date) === 'work') continue;
    for (let t = now + STEP; t <= now + 3 * 3600000; t += STEP) {
      if (activityAt(id, true, new Date(t)) !== 'work') continue;
      // 10分きざみで見つけた所から、1分きざみで戻って正確な時刻にする
      let s = t;
      while (s - 60000 > now && activityAt(id, true, new Date(s - 60000)) === 'work') s -= 60000;
      if (!soon || s - now < soon.eta) soon = { eta: s - now, id, cell };
      break;
    }
  }
  if (soon) out.push({ eta: soon.eta, text: fill(soon.eta < 15 * 60000 ? SOON.workSoon : SOON.work, { span: soonSpan(soon.eta), name: IDK_BY_ID[soon.id].name, shop: BUILDING_BY_ID[soon.cell.type].name }) });
  // 3. 時間かぎりのうわさ
  const tod = timeOfDay(date);
  const timed = (state.rumors || []).find((r) => r.time);
  if (timed) out.push({ eta: 0, text: timed.time === 'night' ? SOON.nightNow : SOON.dayNow });
  else if (tod !== 'night') {
    const pool = rumorPool(state);
    if (TIMED_RUMORS.some((t) => t.time === 'night' && pool.includes(t.idkId))) {
      const night = new Date(date.getFullYear(), date.getMonth(), date.getDate(), CONFIG.time.night).getTime();
      if (night > now) out.push({ eta: night - now, text: fill(SOON.nightLater, { span: soonSpan(night - now) }) });
    }
  }
  // 4. 今日のうわさ（まだなら、入れ替わるまでの時間）と、あしたのうわさ
  const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
  if (!ensureDaily(state, date).done) out.push({ eta: midnight - now - 1, text: fill(SOON.dailyLeft, { span: soonSpan(midnight - now) }) });
  out.push({ eta: midnight - now, text: fill(SOON.tomorrow, { name: IDK_BY_ID[tomorrowDaily(state, date).id].name, span: soonSpan(midnight - now) }) });
  return out.sort((a, b) => a.eta - b.eta).slice(0, max);
}
