// 季節と行事の計算（data/season.js）。見た目は js/seasonArt.js。
import { EVENTS, EVENT_GIFT_PRICE, SEASONS } from '../data/season.js';

export function seasonOf(date = new Date()) {
  const m = date.getMonth() + 1;
  return Object.keys(SEASONS).find((k) => SEASONS[k].months.includes(m));
}
// いまの行事（無ければ null）
export function eventOf(date = new Date()) {
  const v = (date.getMonth() + 1) * 100 + date.getDate();
  return EVENTS.find((e) => v >= e.from[0] * 100 + e.from[1] && v <= e.to[0] * 100 + e.to[1]) || null;
}
// 木の見た目: 花見の間は桜、そのほかは四季
export function treeLook(date = new Date()) {
  const e = eventOf(date);
  return e && e.id === 'hanami' ? 'sakura' : seasonOf(date);
}
// 記念の家具の値段の倍率（その行事の間だけ安い。終わっても、ふつうの値段で手に入る）
export function eventGiftMul(furnitureId, date = new Date()) {
  const e = eventOf(date);
  return e && e.gift === furnitureId ? EVENT_GIFT_PRICE : 1;
}
