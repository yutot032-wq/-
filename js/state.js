// セーブデータと、そこから読み取る値（レベル込みの能力、時間帯など）。
import { ITEMS, ITEM_BY_ID } from '../data/items.js';
import { TRIAL_PAR } from '../data/trialPar.js';
import { CONFIG, levelMul, isNight } from '../data/config.js';
import { IDKS, IDK_BY_ID, STARTERS } from '../data/idk.js';
import { INITIAL_TOWN, BUILDING_BY_ID } from '../data/buildings.js';
import { canPlace, townSize, foodOf } from './townLogic.js';
import { FIT } from '../data/fit.js';
import { STAGE_BY_ID } from '../data/stages.js';

const SAVE_KEY = 'mikakunin-daitoshi-save-v2';

export function newState() {
  const state = {
    version: 2,
    orbs: 150, // 霊玉
    idk: {}, // 仲間 id → { count, level, form }
    party: [...STARTERS],
    loadout: ['candy'],
    items: {}, // 持ち物。新しく始めたときは、すべての道具を3個ずつ（下の giveToolbox）
    toolbox: false, // はじめての道具箱を配ったか
    news: [], // まだ見せていないお知らせ（ホームで一度だけ出す）
    evidence: {},
    zukan: {}, // IDKの図鑑 id → { seen, rules:[弱点,禁じ手,作法], wins, befriended }
    humans: {}, // 人間の図鑑 id → 倒した数
    invasion: { cleared: {}, night: {}, ushi: {} }, // 落としたステージ（昼・深夜・丑三つ）
    story: {}, // 見た紙芝居
    carLevel: 0, // 前の作りの朧車の強化（0〜4）。いまは使わない（読みこむとき、car へ移す）
    car: {}, // 朧車の強化 { 項目のid: 段階 }（data/config.js の carUp）
    rumors: null,
    rumorsNew: true,
    town: { nextUid: 1, bought: 0, cells: [] }, // bought = 霊玉で買った土地の回数
    settings: { volume: 0.5, music: 0.5, sfxMute: false, musicMute: false, townView: '3d', quality3d: 'normal', shake: true, battleSpeed: 1, fx: 'normal', bigText: false, townNames: false }, // fx: 演出（rich=はで / normal=ふつう / calm=ひかえめ）、bigText: 文字を大きく、townNames: 街で名前をいつも表示 // battleSpeed: 戦闘の倍速（1〜3。えらんだものを覚えておく） // shake: 戦闘の画面の揺れ // volume: 効果音の音量、music: 音楽の音量（0〜1）、消音はそれぞれ別 // townView: 街の表示（3d=立体 / 2d=平面）、quality3d: 立体の画質（normal / light）
    tutorial: 0,
    battleTip: false, // 最初の戦闘の説明を見たか
    townName: null, // 市役所で付けた街の名前
    requests: null, // 住民のおねがい { day, made, orbs, nextAt, list }（js/requests.js）
    cheer: {}, // おねがいをかなえてもらって機嫌がいい住民 id → いつまで（ミリ秒）
    humanRumor: null, // 「人間を見た」うわさ { count=調べた回数, day=最後に調べた日, ev: { foot, photo, voice } }
    festSeen: '', // その日の行事の一言を見たか
    cityTalk: {}, // 「なんだか、人間みたいだね」を、その段階で言ったか
    diary: [], // るすのあいだの報告（新しい順に20件まで。js/away.js）
    lastSeen: 0, // 最後に遊んでいた時刻
    dailyNext: null, // 予告した、あしたのうわさ
    daily: null, // 今日のうわさ { day, id, cond, done }（js/daily.js）
    stats: {}, // 数えているもの（称号などに使う）
    titles: {}, // 取った称号（data/titles.js）
    guide: { done: false, flags: {}, tips: {} }, // はじめの案内（flags=済んだ一歩）と、初回の説明（tips=見たもの）
  };
  for (const id of STARTERS) {
    state.idk[id] = { count: 1, level: 1, form: 1 };
    const z = zukanEntry(state, id);
    z.seen = true;
    z.befriended = 1;
  }
  const now = Date.now();
  state.town.grid = 2;
  for (const c of INITIAL_TOWN) {
    state.town.cells.push(newCell(state, c.type, c.x, c.y, { residents: (c.residents || []).map((id) => ({ id, movedIn: now, gifts: [] })), worker: c.worker || null, product: c.product || null }));
  }
  giveToolbox(state, false);
  return state;
}

// 以前のセーブ（斜め見下ろし・どれも1マス）を、いまの四角いマス目（建物は2×2〜4×4）に移す。
// 位置を2倍にして並びを保ち、大きくなって重なったものは近くの空いている所へずらす。置き場が無ければ、霊玉に戻す。
function migrateGrid(state) {
  const cells = state.town.cells;
  state.town.cells = [];
  state.town.grid = 2;
  const n = townSize(state);
  const big = (c) => -(BUILDING_BY_ID[c.type].size || 1);
  for (const c of [...cells].sort((a, b) => big(a) - big(b))) {
    const def = BUILDING_BY_ID[c.type];
    const x0 = c.x * 2;
    const y0 = c.y * 2;
    let spot = null;
    for (let r = 0; r <= n && !spot; r++) {
      for (let dx = -r; dx <= r && !spot; dx++) {
        for (let dy = -r; dy <= r && !spot; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) === r && canPlace(state, def, x0 + dx, y0 + dy)) spot = { x: x0 + dx, y: y0 + dy };
        }
      }
    }
    if (spot) state.town.cells.push(Object.assign(c, spot));
    else state.orbs += def.cost;
  }
}

// 街に置くもの1つ。worker=店の店員 / residents=家の住人（1軒に3体まで。1体に1部屋）
// 住人1体ぶん: { id, movedIn=住みはじめた時刻（家具は住んだ日数で増える）, gifts=贈られた家具 }
export function newCell(state, type, x, y, extra = {}) {
  // 新しく建てた店は、在庫が半分入った状態で開店する（追加仕様08: 建ててすぐ、受け取れる物がある）
  const def = BUILDING_BY_ID[type];
  const open = def && def.kind === 'shop' && def.products && def.products.length ? Math.floor(def.cap * CONFIG.town.openStock) : 0;
  return { uid: state.town.nextUid++, type, x, y, rot: 0, residents: [], worker: null, product: null, stock: open, progress: 0, last: Date.now(), ...extra };
}
// はじめての道具箱: すべての道具を、決まった数ずつ（新しく始めたときと、古いセーブを読んだときに一度だけ。古いセーブでは、1つも持っていない種類にだけ配る）
function giveToolbox(state, onlyEmpty) {
  for (const it of ITEMS) if (it.tool && !(onlyEmpty && (state.items[it.id] || 0) > 0)) state.items[it.id] = Math.max(state.items[it.id] || 0, CONFIG.town.toolboxEach);
  state.toolbox = true;
}
// 以前のセーブ: 店が作る品物の割り当てが変わった（道具は1店1品、好物は別の店）。前の割り当てで、品物を選んでいなかった店が作っていた物
const OLD_FIRST = { butcher: 'bone_meat', greengrocer: 'cucumber', candy_shop: 'candy', ame_shop: 'bekko_ame', kimono: 'tanmono', diner: 'azuki_rice', liquor: 'sake', craft: 'decoy', barber: 'pomade', fish_shop: 'salmon', workshop: 'flashlight' };

export function zukanEntry(state, id) {
  if (!state.zukan[id]) state.zukan[id] = { seen: false, rules: [false, false, false], wins: 0, befriended: 0 };
  return state.zukan[id];
}

// 腕試しの星（0〜3）: ★1=勝った / ★2=ルールを3つとも守って勝った（仲間にした）/ ★3=3つとも守って、目安の時間（data/trialPar.js）のうちに勝った。
// いちばん速かった時間は図鑑の z.best（秒）に残す。古いセーブには無いので、無ければ★2まで
export function trialStars(state, id) {
  const z = state.zukan[id];
  if (!z) return 0;
  if (z.best != null && z.best <= TRIAL_PAR[id]) return 3;
  return z.befriended > 0 ? 2 : z.wins > 0 ? 1 : 0;
}
export const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

// 数えているものを増やす（state.stats）
export function bump(state, key, n = 1) {
  state.stats ||= {};
  state.stats[key] = (state.stats[key] || 0) + n;
  return state.stats[key];
}
// はじめの案内の一歩が済んだしるし（js/guide.js）
export function mark(state, key) {
  if (state.guide) state.guide.flags[key] = true;
}

// ---- 保存 ----
// 自動保存のほかに、控えを3世代残す。控えは「10分以上あいたとき、その時点で保存されていたもの」を1つ前として取っておく（古いものから消える）。
// 読み込みに失敗したら、新しい控えから順に試して戻す。設定の「控えから戻す」で、えらんで戻すこともできる。
const BACKUPS = 3;
const BACKUP_GAP = 10 * 60 * 1000;
const bakKey = (i) => `${SAVE_KEY}-bak${i}`;
function storage() {
  try { return globalThis.localStorage || null; } catch { return null; }
}
const parseSave = (raw) => { try { return normalize(JSON.parse(raw)); } catch { return null; } };
// 控え1つぶん { t=取った時刻, data=セーブデータの文字列 }。無ければ null
function readBackup(s, i) {
  try {
    const b = JSON.parse(s.getItem(bakKey(i)));
    return b && typeof b.data === 'string' ? b : null;
  } catch { return null; }
}
// いま保存されているもの（raw）を、1つ前の控えにする。それまでの控えは1つずつ古くなる
function rotate(s, raw, now) {
  try {
    for (let i = BACKUPS; i > 1; i--) {
      const prev = s.getItem(bakKey(i - 1));
      if (prev) s.setItem(bakKey(i), prev); else s.removeItem(bakKey(i));
    }
    s.setItem(bakKey(1), JSON.stringify({ t: now, data: raw }));
  } catch {
    // 容量が足りないときは、いちばん古い控えをあきらめる
    try { s.removeItem(bakKey(BACKUPS)); } catch { /* 何もできない */ }
  }
}
let lastBackupT; // いちばん新しい控えを取った時刻（まだ調べていなければ undefined、控えが無ければ null）
export let restoredFrom = null; // 読み込みに失敗して控えから戻したとき { gen=何世代前, t=控えを取った時刻 }
export function hasSave() {
  const s = storage();
  if (!s) return false;
  if (s.getItem(SAVE_KEY)) return true;
  for (let i = 1; i <= BACKUPS; i++) if (readBackup(s, i)) return true;
  return false;
}
export function saveState(state, now = Date.now()) {
  const s = storage();
  if (!s || !state) return;
  const json = JSON.stringify(state);
  try {
    // 前に控えを取った時刻は覚えておく（10秒ごとの自動保存のたびに、控えを読み直さない）
    if (lastBackupT === undefined) { const last = readBackup(s, 1); lastBackupT = last ? last.t : null; }
    if (lastBackupT === null || now - lastBackupT >= BACKUP_GAP) {
      const cur = s.getItem(SAVE_KEY);
      // こわれたデータを控えに回さないよう、読めるものだけを控えにする
      if (cur && cur !== json && parseSave(cur)) { rotate(s, cur, now); lastBackupT = now; }
    }
  } catch { /* 控えが取れなくても、保存は続ける */ }
  try { s.setItem(SAVE_KEY, json); } catch {
    // 容量不足: 控えを古いほうから消して、もう一度だけ試す
    try { for (let i = BACKUPS; i >= 1; i--) s.removeItem(bakKey(i)); s.setItem(SAVE_KEY, json); } catch { /* それでもだめなら、あきらめる */ }
  }
}
export function loadState() {
  const s = storage();
  restoredFrom = null;
  if (!s) return null;
  const st = parseSave(s.getItem(SAVE_KEY));
  if (st) return st;
  // 読めなかった: 控えを新しい順に試す
  for (let i = 1; i <= BACKUPS; i++) {
    const b = readBackup(s, i);
    const from = b && parseSave(b.data);
    if (from) { restoredFrom = { gen: i, t: b.t }; return from; }
  }
  return null;
}
// 控えの一覧（設定の「控えから戻す」用）: [{ gen, t, orbs, friends, cleared }]。読めない控えは出さない
export function listBackups() {
  const s = storage();
  const out = [];
  if (!s) return out;
  for (let i = 1; i <= BACKUPS; i++) {
    const b = readBackup(s, i);
    const st = b && parseSave(b.data);
    if (st) out.push({ gen: i, t: b.t, orbs: st.orbs, friends: Object.keys(st.idk).length, cleared: Object.keys(st.invasion.cleared).length });
  }
  return out;
}
// 控えから戻す。いまのデータは、戻す前に「1つ前の控え」として残す（まちがえて戻しても、もう一度戻せる）。できなければ null
export function restoreBackup(gen, current = null, now = Date.now()) {
  const s = storage();
  if (!s) return null;
  const b = readBackup(s, gen);
  const st = b && parseSave(b.data);
  if (!st) return null;
  if (current) rotate(s, JSON.stringify(current), now);
  lastBackupT = undefined;
  try { s.setItem(SAVE_KEY, JSON.stringify(st)); } catch { /* 次の自動保存にまかせる */ }
  return st;
}
export function deleteSave() {
  const s = storage();
  if (!s) return;
  s.removeItem(SAVE_KEY);
  for (let i = 1; i <= BACKUPS; i++) s.removeItem(bakKey(i));
  lastBackupT = undefined;
}
// 古いセーブや引き継ぎコードに足りない項目を補う
function normalize(data) {
  if (!data || typeof data !== 'object' || !data.idk || !data.town || !data.invasion) return null;
  const base = newState();
  const state = { ...base, ...data };
  state.settings = { ...base.settings, ...(data.settings || {}) };
  state.invasion = { cleared: {}, night: {}, ushi: {}, ...data.invasion };
  // 以前のセーブ: はじめの案内と初回の説明は、もう済んだものとして扱う
  state.guide = data.guide ? { done: false, flags: {}, tips: {}, ...data.guide } : { done: true, flags: {}, tips: { all: true } };
  state.stats = { ...(data.stats || {}) };
  state.party = (state.party || []).filter((id) => state.idk[id] && IDK_BY_ID[id]);
  if (!state.party.length) state.party = Object.keys(state.idk).slice(0, 1);
  state.town.bought ??= 0;
  state.items = { ...(data.items || {}) };
  if (!data.toolbox) { state.news = [...(data.news || []), 'shops08']; } // 店の割り当てが変わったお知らせ（一度だけ）
  // 以前のセーブ: 朧車の強化（1本・0〜4段階）を、新しい項目（霊力のわき・霊力のうつわ・車体）の段階へ移す。前より弱くならないよう、1段階を2段階ぶんにする
  if (!data.car) { const lv = Math.max(0, Math.min(4, data.carLevel || 0)) * 2; state.car = lv ? { regen: lv, cap: lv, body: lv } : {}; }
  // 以前のセーブ: 人間のidを新しい名前に読み替える
  const HUMAN_IDS = { villager: 'murabito', dog: 'ryoken', hunter: 'ryoshi', riot: 'kidotai', reporter: 'kisha', scientist: 'kagakusha', soldier: 'heishi', robot: 'robo', boss_hunter: 'boss_ryoyukai', boss_police: 'boss_keisatsu', boss_lab: 'boss_kenkyu', boss_general: 'boss_shogun', boss_king: 'boss_ou' };
  state.humans = Object.fromEntries(Object.entries(state.humans || {}).map(([k, v]) => [HUMAN_IDS[k] || k, v]));
  const now = Date.now();
  for (const c of state.town.cells) {
    c.worker ??= null;
    c.residents ??= [];
    const kind = BUILDING_BY_ID[c.type]?.kind;
    // 以前のセーブ: 店の「持ち主」は店員に読み替える。家は霊玉を作らなくなった。
    if (kind === 'shop' && c.owner && !c.worker) { c.worker = c.owner; c.owner = null; }
    if (kind === 'house') c.stock = 0;
    // 以前のセーブ: 家の「持ち主1体」は、1人目の住人に読み替える（贈られた家具はその住人の部屋へ）
    if (kind === 'house' && c.owner) { c.residents.push({ id: c.owner, movedIn: c.movedIn || now, gifts: c.gifts || [] }); delete c.gifts; }
    if (kind !== 'house') c.residents = [];
    // 以前のセーブ: その店がもう作らなくなった品物の在庫は、持ち物へ移す（何も失わない）。作る品物は、いまの店の最初の品に戻す
    if (kind === 'shop' && !data.toolbox) {
      const def = BUILDING_BY_ID[c.type];
      const was = c.product || OLD_FIRST[c.type];
      if (was && !(def.products || []).includes(was)) {
        if (c.stock > 0 && ITEM_BY_ID[was]) state.items[was] = (state.items[was] || 0) + c.stock;
        c.stock = 0; c.progress = 0; c.product = def.products && def.products.length ? def.products[0] : null;
      }
    }
    if (c.gifts && !c.gifts.length) delete c.gifts; // 住人のいない家に置いてある家具だけ、家に残す
    delete c.owner;
    delete c.movedIn;
    delete c.furnT;
  }
  state.town.cells = state.town.cells.filter((c) => BUILDING_BY_ID[c.type]);
  if (state.town.grid !== 2) migrateGrid(state);
  if (!data.toolbox) giveToolbox(state, true); // 以前のセーブ: 1つも持っていない道具にだけ、一度だけ3個ずつ配る
  return state;
}

// 引き継ぎコード（セーブデータを文字列にしたもの）
export function exportCode(state) {
  const json = JSON.stringify(state);
  return 'MD2.' + btoa(unescape(encodeURIComponent(json)));
}
export function importCode(code) {
  try {
    const body = code.trim().replace(/^MD2\./, '').replace(/\s+/g, '');
    return normalize(JSON.parse(decodeURIComponent(escape(atob(body)))));
  } catch { return null; }
}

// ---- 朧車 ----
// 朧車の強化（data/config.js の carUp）。state.car = { 項目のid: 段階 }。
// carStats … 段階の組から、戦闘で使う数値をつくる（検証の道具も、これで朧車をつくる）
export function carStats(car = {}) {
  const v = {};
  for (const it of CONFIG.carUp.items) v[it.id] = it.base + it.per * Math.max(0, Math.min(CONFIG.carUp.max, car[it.id] || 0));
  return { hp: Math.round(v.body), cap: Math.round(v.cap), regen: Math.round(v.regen * 10) / 10, lanterns: Math.floor(v.lantern + 1e-9), fieldMax: Math.round(v.crew), rewardMul: v.reward, redeployMul: v.redeploy, levels: { ...car } };
}
export function carInfo(state) {
  return carStats(state.car);
}
// その章までに上げられる段階（章ごとの上限）
export function carCap(chapter) {
  const c = CONFIG.carUp.chapterCap;
  return c[Math.max(0, Math.min(c.length, chapter) - 1)];
}
// 1段階上げる。上げられない理由: 'max'（上限）/ 'chapter'（章が進むと上げられる）/ 'orbs'（霊玉が足りない）。上げられたら null
export function carUpBlock(state, id, chapter) {
  const lv = (state.car && state.car[id]) || 0;
  if (lv >= CONFIG.carUp.max) return 'max';
  if (lv >= carCap(chapter)) return 'chapter';
  if (state.orbs < CONFIG.carUp.cost(lv)) return 'orbs';
  return null;
}
export function carUpgrade(state, id, chapter) {
  if (carUpBlock(state, id, chapter)) return false;
  const lv = state.car[id] || 0;
  state.orbs -= CONFIG.carUp.cost(lv);
  state.car[id] = lv + 1;
  return true;
}
// 強化の合計（見た目の立派さ・称号に使う）
export const carTotal = (state) => CONFIG.carUp.items.reduce((s, it) => s + ((state.car && state.car[it.id]) || 0), 0);
// 前の作りの名残（育成の画面が使っていた）。新しい強化は「朧車」の画面で行う
export function nextCar() { return null; }

// ---- IDK ----
export function formDef(def, form) {
  return def.forms[Math.min(form, def.forms.length) - 1];
}
// 図鑑や一覧で使う表示名
export function idkName(state, id) {
  const o = state.idk[id];
  return o ? formDef(IDK_BY_ID[id], o.form).name + (o.shinyOn ? '★' : '') : IDK_BY_ID[id].name; // 色違いは、名前の横に小さな星
}
// レベル・形態・重なりから、戦闘で使う能力をつくる（o = { count, level, form }）
export function buildUnit(id, o, night = isNight()) {
  let def = IDK_BY_ID[id];
  // 昼と夜で別のキャラになるIDK（二宮金次郎像）: 夜は def.night の内容で上書きする
  const nv = night && def.night ? def.night : null;
  if (nv) def = { ...def, role: nv.role, hp: def.hp * nv.hpMul, atk: def.atk * nv.atkMul, interval: nv.interval, speed: nv.speed, ability: nv.ability, abilityText: nv.abilityText, nightForm: true };
  const g = CONFIG.growth;
  const f = formDef(def, o.form);
  let mul = levelMul(o.level) * (FIT.idk[id] ?? 1);
  if (o.form >= 2) mul *= g.form2Mul;
  if (o.form >= 3) mul *= def.forms[2].statMul ?? g.form3Mul;
  if (o.form >= 4) mul *= f.statMul ?? g.form4Mul;
  // 存在進化で素材にした仲間のぶんは、重なりの伸びとして残る（進化で弱くならないように）
  mul *= 1 + g.dupBonus * (o.form >= 4 && !f.evolveBy ? g.dupMax : Math.min(g.dupMax, (o.count || 1) - 1)); // 特別ステージで進化するIDKは素材を使わないので、持っている数のまま
  const third = o.form >= 3;
  return {
    ...def,
    name: f.name + (o.shinyOn ? '★' : ''),
    shiny: !!o.shinyOn, // 色違い（見た目だけ）
    form: o.form,
    level: o.level,
    hp: Math.round(def.hp * mul),
    atk: Math.round(def.atk * mul),
    range: (third && f.range) || def.range,
    speed: (o.form >= 2 && f.speed) || def.speed,
    // 第2・第3形態が自分の能力を持っていれば、それを使う（無ければ第1形態と同じ）
    ability: nv ? nv.ability : (o.form >= 2 && f.ability) || def.ability,
    abilityText: nv ? nv.abilityText : (o.form >= 2 && f.abilityText) || def.abilityText,
  };
}
export function unitDef(state, id) {
  return buildUnit(id, state.idk[id] || { count: 1, level: 1, form: 1 });
}
export function ownedIds(state) {
  return IDKS.map((y) => y.id).filter((id) => state.idk[id]);
}
// 本人のほかに持っている、同じ種類の仲間の数
export const spareCount = (o) => Math.max(0, (o.count || 1) - 1);
// 存在進化（第4形態）。素材の仲間を消して、本人を第4形態にする。できなければ false。
// 同じ種類の仲間は「数」だけで持っているので（1体ずつのレベル・家・店は無い）、街に住み、編成に入り、レベルを持つのは残る本人だけ。
// 素材の選び方: 自動では、色違いは選ばない（ふつうの個体から先に使う）。ふつうの個体だけでは足りないときは、
// useShiny=true（確認を出して、手でえらんだとき）だけ、足りない分を色違いから出す。色違いの本人は、進化後も色違いのまま。
export function evolve(state, id, useShiny = false) {
  const chk = formCheck(state, id);
  if (!chk.ok || chk.next !== 4) return false;
  const o = state.idk[id];
  if (IDK_BY_ID[id].forms[3].evolveBy) { o.form = 4; return true; } // 特別ステージで進化するIDKは、素材を使わない
  const short = shinyShort(o);
  if (short > 0 && !useShiny) return false;
  o.count -= CONFIG.growth.form4Need;
  if (short > 0) o.shiny -= short;
  o.form = 4;
  return true;
}
// 本人のほかにいる、ふつうの個体と色違いの個体の数
export function spareKinds(o) {
  const shinySpare = Math.max(0, (o.shiny || 0) - (o.shinyOn ? 1 : 0));
  return { shiny: shinySpare, normal: Math.max(0, spareCount(o) - shinySpare) };
}
// 存在進化で、ふつうの個体だけでは足りない数（＝色違いを素材にしないと進化できない数）
export function shinyShort(o) {
  return Math.max(0, CONFIG.growth.form4Need - spareKinds(o).normal);
}
// 本人の姿を、色違いとふつうで切り替える（色違いを1体でも持っているとき）。ふつうの個体が1体もいなければ、色違いのまま
export function toggleShiny(state, id) {
  const o = state.idk[id];
  if (!o || !(o.shiny > 0)) return false;
  if (o.shinyOn && o.shiny >= (o.count || 1)) return false;
  o.shinyOn = !o.shinyOn;
  return true;
}
// 形態を解放できるか。できないときは理由を返す。
export function formCheck(state, id) {
  const def = IDK_BY_ID[id];
  const o = state.idk[id];
  const g = CONFIG.growth;
  if (!o) return { ok: false, reason: '' };
  if (o.form === 1) {
    if (o.level >= g.form2Level) return { ok: true, next: 2 };
    return { ok: false, next: 2, reason: `レベル${g.form2Level}で第2形態になれる` };
  }
  if (o.form === 2) {
    const req = def.forms[2].require;
    const lacks = [];
    if (o.level < g.form3Level) lacks.push(`レベル${g.form3Level}`);
    if (Object.entries(req.evidence).some(([ev, n]) => (state.evidence[ev] || 0) < n)) lacks.push('証拠');
    if ((state.items[foodOf(state, id)] || 0) < req.food) lacks.push('好物');
    if (!lacks.length) return { ok: true, next: 3 };
    return { ok: false, next: 3, reason: `足りないもの: ${lacks.join('・')}` };
  }
  if (o.form === 3 && def.forms[3]) {
    // 存在進化: レベルと、本人のほかに同じ種類の仲間（素材として消える）
    const lacks = [];
    if (o.level < g.form4Level) lacks.push(`レベル${g.form4Level}`);
    // 特別ステージで進化するIDK（data/idk.js の forms[3].evolveBy）は、同じ仲間は要らない。そのステージのクリアが条件
    const by = def.forms[3].evolveBy;
    if (by) { if (!(state.invasion.special || {})[by.stage]) lacks.push(`特別ステージ「${STAGE_BY_ID[by.stage].name}」のクリア`); }
    else if (spareCount(o) < g.form4Need) lacks.push(`同じ仲間${g.form4Need}体`);
    if (!lacks.length) return { ok: true, next: 4 };
    return { ok: false, next: 4, reason: `足りないもの: ${lacks.join('・')}` };
  }
  return { ok: false, reason: o.form >= 4 ? 'うわさではなくなった姿' : 'これが真の姿' };
}

// ---- 持ち物 ----
export function addItem(state, id, n = 1) {
  state.items[id] = Math.max(0, (state.items[id] || 0) + n);
}
export function addEvidence(state, id, n = 1) {
  state.evidence[id] = Math.max(0, (state.evidence[id] || 0) + n);
}

// ---- 時間帯（端末の時刻） ----
export function timeOfDay(date = new Date()) {
  const h = date.getHours() + date.getMinutes() / 60;
  const t = CONFIG.time;
  if (h >= t.night || h < t.morning) return 'night';
  if (h >= t.evening) return 'evening';
  if (h >= t.day) return 'day';
  return 'morning';
}
export const TIME_NAMES = { morning: '朝', day: '昼', evening: '夕方', night: '夜' };
export const ACTIVE_NAMES = { morning: '朝', day: '昼', night: '夜', evening_night: '夕方〜夜', dawn_dusk: '夜明けと夕方' };
// 時間限定の噂が今の時間帯に合うか
export function rumorTimeOk(time, tod = timeOfDay()) {
  if (!time) return true;
  if (time === 'night') return tod === 'night';
  return tod === 'morning' || tod === 'day';
}

// ---- 図鑑の解明度 ----
// 項目: 遭遇、ルール3つ、仲間にした、第2形態、真の姿
export function zukanItems(state, id) {
  const z = zukanEntry(state, id);
  const o = state.idk[id];
  return [
    { label: '遭遇した', done: z.seen },
    { label: '弱点がわかった', done: z.rules[0] },
    { label: '禁じ手がわかった', done: z.rules[1] },
    { label: '作法がわかった', done: z.rules[2] },
    { label: '仲間にした', done: !!o },
    { label: '第2形態を見た', done: !!o && o.form >= 2 },
    { label: '真の姿を見た', done: !!o && o.form >= 3 },
    { label: '存在進化を見た', done: !!o && o.form >= 4 },
  ];
}
export function zukanPercent(state, id) {
  const items = zukanItems(state, id);
  return Math.round((items.filter((i) => i.done).length / items.length) * 100);
}
