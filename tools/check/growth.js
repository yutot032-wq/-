// 段階F: レベル、第2・第3形態（全10体）、朧車の強化、図鑑（IDKと人間）
import { unitDef, zukanPercent, formCheck, carInfo, carCap, carTotal, carUpBlock } from '../../js/state.js';
import { CONFIG } from '../../data/config.js';
import { Battle } from '../../js/battle.js';
import { IDKS } from '../../data/idk.js';
import { STAGES } from '../../data/stages.js';
import { autoPlay } from '../sim.mjs';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); g.state.battleTip=true;
  const st=g.state; st.orbs=1000000;
  tap('育成'); frames(2); at('training');
  tap('育成:kappa'); const before=unitDef(st,'kappa');
  for(let i=0;i<9;i++) tap('レベルを上げる');
  log('kappa lv '+st.idk.kappa.level+' hp '+before.hp+'→'+unitDef(st,'kappa').hp+' check '+JSON.stringify(formCheck(st,'kappa')));
  tap('形態変化'); frames(4); at('form2'); log('form '+st.idk.kappa.form+' '+unitDef(st,'kappa').name+' ability same '+(JSON.stringify(unitDef(st,'kappa').ability)===JSON.stringify(before.ability)));
  for(let i=0;i<20;i++) tap('レベルを上げる');
  log('lv '+st.idk.kappa.level+' check '+JSON.stringify(formCheck(st,'kappa'))); frames(2); at('need3');
  // 全10体を真の姿に
  st.evidence={photo:999,footprint:999,hair:999,recording:999,tail:999}; // 25体ぶん
  for(const y of IDKS){ st.idk[y.id]=st.idk[y.id]||{count:1,level:1,form:1}; st.idk[y.id].level=Math.max(30,st.idk[y.id].level); st.idk[y.id].form=2; st.items[y.food]=(st.items[y.food]||0)+15; } // 好物が同じIDK（ドッペルゲンガーは、ひとり暮らしだとおにぎり）のぶんも足す
  for(const y of IDKS){ frames(1); tap('育成:'+y.id); tap('形態変化'); const u=unitDef(st,y.id); log(`${y.name} → ${u.name}（第${st.idk[y.id].form}形態）${u.abilityText} ${JSON.stringify(u.ability)} 好物残り${st.items[y.food]}`); }
  frames(4); at('form3'); log('evidence left '+JSON.stringify(st.evidence));
  for(let i=0;i<20;i++) tap('レベルを上げる'); frames(1); log('max level '+st.idk.nessie.level+' labels has レベルを上げる: '+ui.labels().includes('レベルを上げる'));
  // 朧車の強化
  // 朧車の強化（追加仕様08: 「朧車」の画面で、7つの項目を1段階ずつ。第1章のあいだは、どの項目も2段階まで）
  tap('朧車の強化'); frames(2); if(g.scene.constructor.name!=='CarScene') throw new Error('育成の「朧車の強化」で、朧車の画面が開かない: '+g.scene.constructor.name);
  { const base=carInfo(st), cap=carCap(1), ids=CONFIG.carUp.items.map(it=>it.id);
    for(const id of ids){ for(let i=0;i<cap+1;i++){ const r=ui.regions.find(x=>x.label==='強化:'+id); if(r&&r.enabled!==false) tap('強化:'+id); } } // 上限より1回多く押してみる
    if(ids.some(id=>st.car[id]!==cap)) throw new Error('朧車を強化できない（第1章は'+cap+'段階まで）: '+JSON.stringify(st.car));
    if(carUpBlock(st,'regen',1)!=='chapter') throw new Error('章の上限で止まらない');
    const now=carInfo(st); if(!(now.hp>base.hp&&now.cap>base.cap&&now.regen>base.regen&&now.fieldMax>base.fieldMax)) throw new Error('強化しても朧車の数値が伸びない');
    log('car '+JSON.stringify(now)+' 合計 '+carTotal(st)+' carLevel（前の作り。使わない） '+st.carLevel); }
  frames(2); at('car'); g.go('training',{focus:'nessie'}); frames(2);
  // 真の姿の能力が戦闘でエラーなく動くか（深夜の侵攻で全員を使う）
  const b=new Battle({mode:'invasion',stage:STAGES[24],party:['kappa','zashiki','ittan','hanako','jinmenken'].map(id=>unitDef(st,id)),car:carInfo(st),headless:true});
  let n=0; while(!b.result && b.time<300){ b.update(1/15); if(n++%3===0) autoPlay(b); } log('form3 battle A '+b.result+' t='+Math.round(b.time)+' cap '+b.energyCap+' regenMul '+b.regenMul);
  const b2=new Battle({mode:'invasion',stage:STAGES[24],party:['tsuchinoko','kuchisake','nessie','bigfoot','chupacabra'].map(id=>unitDef(st,id)),car:carInfo(st),headless:true});
  n=0; while(!b2.result && b2.time<300){ b2.update(1/15); if(n++%3===0) autoPlay(b2); } log('form3 battle B '+b2.result+' t='+Math.round(b2.time));
  // 図鑑
  tap('ホーム'); tap('図鑑'); frames(2); at('zukan'); log('zukan kappa '+zukanPercent(st,'kappa')+'% nessie '+zukanPercent(st,'nessie')+'%');
  tap('図鑑:kappa'); frames(2); at('zukanDetail'); tap('とじる');
  st.humans={murabito:12,ryoken:3,ryoshi:0,boss_ryoyukai:1}; tap('図鑑人間'); frames(2); at('zukanHuman'); tap('図鑑IDK');
  tap('ホーム'); tap('街'); frames(3); at('townForm');
}
