// F. 季節: 日付を変えて、四季と8つの行事が全部出るか。行事の一言・立ち話・るすのあいだ・記念の家具（期間中は安い、あとでも買える）・梅雨の河童。
// 画像: tools/shot.sh <出力先> season.js town "&quiet=1&d=2026-08-10&h=20"（&view=3d で立体）
import { EVENTS, SEASONS, EVENT_GIFT_PRICE } from '../../data/season.js';
import { eventOf, seasonOf, treeLook, eventGiftMul } from '../../js/season.js';
import { FURNITURE_BY_ID } from '../../data/furniture.js';
import { giftCost } from '../../js/city.js';
import { mood as moodOf, townFacts } from '../../js/townLogic.js';
import { buildAway } from '../../js/away.js';
import { seasonLookNow } from '../../js/buildingArt.js';
import { loadState, newState } from '../../js/state.js';
import { IDKS } from '../../data/idk.js';
import { makeTown } from './citystage.js';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  const Real=Date; const [Y,M,D]=(q.get('d')||'2026-05-05').split('-').map(Number); let fake=new Real(Y,M-1,D,Number(q.get('h')||12),0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  const set=(m,d,h=12)=>{ fake=new Real(2026,m-1,d,h,0,0).getTime(); };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true; st.settings.townView=q.get('view')||'2d'; st.orbs=99999;
  st.requests={day:'',made:0,orbs:0,nextAt:Infinity,list:[]}; for(const y of IDKS) st.idk[y.id]={count:1,level:5,form:1};
  makeTown(st, Number(q.get('lv')||2));
  if(stop==='town'){ tap('街'); for(let i=0;i<300&&g.scene.constructor.name==='Town3DScene'&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20)); frames(40); at('town'); }
  // 1. 四季: 12か月すべて
  const seen={}; for(let m=1;m<=12;m++){ set(m,15); const s=seasonOf(new Date()); (seen[s] ||= []).push(m); }
  log('四季: '+Object.keys(SEASONS).map(k=>SEASONS[k].name+'='+seen[k].join('・')+'月').join(' / ')); if(Object.keys(seen).length!==4) throw new Error('四季がそろわない');
  // 2. 8つの行事: 1年の毎日を調べて、期間の初日と最終日、その前後
  const days={}; for(let d=new Real(2026,0,1);d.getFullYear()===2026;d=new Real(d.getTime()+86400000)){ const e=eventOf(d); if(e) (days[e.id] ||= []).push((d.getMonth()+1)+'/'+d.getDate()); }
  for(const e of EVENTS){ const l=days[e.id]; if(!l) throw new Error('行事が出ない: '+e.name); if(l[0]!==e.from.join('/')||l[l.length-1]!==e.to.join('/')) throw new Error('期間がちがう: '+e.name+' '+l[0]+'〜'+l[l.length-1]); }
  log('行事: '+EVENTS.map(e=>e.name+' '+days[e.id][0]+'〜'+days[e.id][days[e.id].length-1]+'（'+days[e.id].length+'日）').join(' / '));
  // 3. 街の画面で、行事ごとに: 見た目の切り替え・一言（1日に1回）・立ち話・記念の家具の値段
  globalThis.__noFest=false;
  for(const e of EVENTS){
    set(e.from[0],e.from[1],14); g.toasts=[]; tap('街'); for(let i=0;i<300&&g.scene.constructor.name==='Town3DScene'&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20)); frames(4);
    const sc=g.scene; const toast=(g.toasts||[]).map(t=>t.msg).join('|'); if(!sc.fest||sc.fest.id!==e.id) throw new Error('街が行事を知らない: '+e.name); if(!toast.includes(e.irony)) throw new Error('一言が出ない: '+e.name+' / '+toast);
    g.toasts=[]; tap('ホーム'); frames(2); tap('街'); frames(4); const again=(g.toasts||[]).some(t=>t.msg.includes(e.irony)); if(again) throw new Error('一言が2回出た: '+e.name);
    const f=FURNITURE_BY_ID[e.gift]; const cheap=giftCost(st,f); set(e.to[0]===12?1:e.to[0]+1, e.to[0]===12?15:20); const later=giftCost(st,f); set(e.from[0],e.from[1],14);
    if(cheap!==Math.round(f.cost*EVENT_GIFT_PRICE)||later!==f.cost) throw new Error('記念の家具の値段: '+e.name+' '+cheap+' / '+later);
    log(e.name+': 見た目 '+seasonLookNow()+' / 一言 1回 / 立ち話 '+e.chat.length+' るす '+e.away.length+' / '+f.name+' 霊玉'+cheap+'（あとでは'+later+'）'); tap('ホーム'); frames(2);
  }
  // 4. 四季の見た目（行事の無い日）
  for(const [m,d] of [[5,5],[7,20],[11,10],[2,15]]){ set(m,d); tap('街'); frames(4); log(m+'/'+d+': '+SEASONS[g.scene.season].name+' 見た目 '+seasonLookNow()+' 行事 '+(g.scene.fest?g.scene.fest.name:'なし')); tap('ホーム'); frames(2); }
  // 5. 梅雨の河童
  const facts=()=>townFacts(st); set(6,20); const rainy=moodOf(st,'kappa',facts()); set(5,20); const dry=moodOf(st,'kappa',facts()); log('河童の機嫌: 梅雨 '+rainy.level+' / ふだん '+dry.level+'（'+(rainy.items.find(i=>i.label.includes('梅雨'))||{}).label+'）'); if(!(rainy.level>dry.level)||!rainy.items.some(i=>i.label.includes('梅雨'))) throw new Error('梅雨の河童');
  // 6. るすのあいだ: 行事の出来事が混ざる（行事の無い日は混ざらない）
  const count=(m,d)=>{ let n=0,all=0; for(let k=0;k<40;k++){ set(m,d,20); const to=Date.now(); const ev=buildAway(st,to-8*3600000,to).lines; for(const e of ev){ all++; if(String(e.key||'').startsWith('ev:')) n++; } } return n+'/'+all; };
  log('るすのあいだ（40回）: 夏祭りの出来事 '+count(8,10)+' / 行事の無い日 '+count(5,5));
  // 7. 見逃しても何も失わない: 記念の家具は8つとも、いつでも贈れる一覧にある。以前のセーブも読める
  log('記念の家具: '+EVENTS.map(e=>FURNITURE_BY_ID[e.gift].name).join('・')+'（どれも、いつでも霊玉'+FURNITURE_BY_ID.ev_dango.cost+'）');
  localStorage.setItem('mikakunin-daitoshi-save-v2',JSON.stringify(newState())); log('以前のセーブ: 読める '+!!loadState());
}
