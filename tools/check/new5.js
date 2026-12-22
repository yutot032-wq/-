// 追加仕様02（新しい5体）: 図鑑・編成・育成・ホーム・家の中（好みの家具）・街・腕試しの戦闘に、5体が出るかを見る。
// 止める場所: zukan / zukan2 / formation / training / home / room_{id} / town / battle_{id}
import { newCell, buildUnit } from '../../js/state.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { FURNITURE_BY_ID } from '../../data/furniture.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { TRIALS } from '../../data/trials.js';
import { IDK_LINES } from '../../data/text.js';
const NEW = ['turbo_baba', 'suit_gaikotsu', 'kinniku_neko', 'nekoinu', 'yumeotoko'];
export default async function({g,frames,tap,at,q,log}){
  const Real=Date; const fake=new Real(2026,11,15,Number(q.get('h')||12),0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.town.bought=4; st.orbs=99999;
  const form=Number(q.get('form')||1);
  // データのつながり
  for(const id of NEW){
    const y=IDK_BY_ID[id];
    const miss=[...y.likes.filter(f=>!FURNITURE_BY_ID[f]), ...(ITEM_BY_ID[y.food]?[]:[y.food]), ...(TRIALS[id]?[]:['trial']), ...(IDK_LINES[id]?[]:['lines'])];
    log(`${y.name} 役割${y.role} コスト${y.cost} 形態 ${y.forms.map(f=>f.name).join('→')} 足りないもの ${miss.length?miss.join(','):'なし'}`);
    st.idk[id]={count:1,level:form>=3?34:form>=2?12:5,form};
    st.zukan[id]={seen:true,rules:[true,true,true],wins:1,befriended:1};
  }
  for(const id of NEW){ const u=buildUnit(id,{count:1,level:34,form:3}); log(`第3形態 ${u.name} 体力${u.hp} 攻撃${u.atk} 速さ${u.speed} 能力 ${Object.keys(u.ability).join(',')}`); }
  // 家に住まわせる（5日前から住んでいることにして、好みの家具を全部出す）
  NEW.forEach((id,i)=>{ const c=newCell(st,'house',2+i*4,18,{residents:[{id,movedIn:fake-12*86400000,gifts:[]}]}); st.town.cells.push(c); });
  g.go('zukan'); frames(20); at('zukan');
  g.go('formation'); frames(20); at('formation');
  g.go('training'); frames(20); at('training');
  st.party=NEW.slice(); g.go('home'); frames(20); at('home');
  for(const id of NEW){ const c=st.town.cells.find(c=>c.residents&&c.residents.some(r=>r.id===id)); g.go('interior',{uid:c.uid}); for(let i=0;i<6;i++){ frames(5); await new Promise(r=>setTimeout(r,300)); } at('room_'+id); }
  g.go('town'); for(let i=0;i<6;i++){ frames(20); await new Promise(r=>setTimeout(r,300)); } at('town');
  for(const id of NEW){ g.go('battle',{mode:'trial',bossId:id}); frames(30); const b=g.scene.battle; log(`腕試し ${IDK_BY_ID[id].name}: ルール ${b.rules.map(r=>r.text).join(' / ')}`); for(const p of NEW) b.energy=9999, b.deploy(p); frames(200); at('battle_'+id); }
  g.go('home'); frames(3);
  log('OK end');
}
