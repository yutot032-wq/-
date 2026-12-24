// 追加仕様03（存在進化＝第4形態）: 条件・確認（2回押す）・素材が消える・演出・図鑑・戦闘・街・ホーム・編成で第4形態の絵になるか。
// 止める場所: panel / confirm1 / confirm2 / anim1 / anim2 / done / zukan / formation / home / battle / town / room
import { newCell, buildUnit, formCheck, unitDef, idkName } from '../../js/state.js';
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { CONFIG } from '../../data/config.js';
export default async function({g,ui,frames,tap,at,q,log}){
  const Real=Date; const fake=new Real(2026,11,15,Number(q.get('h')||12),0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.orbs=99999; st.town.bought=4; st.battleTip=true; const G=CONFIG.growth;
  const who=q.get('id')||'kuchisake';
  for(const y of IDKS){ st.idk[y.id]={count:1,level:40,form:3}; st.zukan[y.id]={seen:true,rules:[true,true,true],wins:1,befriended:1}; }
  // 条件
  const o=st.idk[who];
  o.level=39; o.count=21; log('レベル39・同じ仲間20体 → '+JSON.stringify(formCheck(st,who)));
  o.level=40; o.count=20; log('レベル40・同じ仲間19体 → '+JSON.stringify(formCheck(st,who)));
  o.count=24; const chk=formCheck(st,who); log('レベル40・同じ仲間23体 → '+JSON.stringify(chk)); if(!chk.ok||chk.next!==4) throw new Error('条件を満たしても進化できない');
  st.party=[who,'kappa','jinmenken']; const c=newCell(st,'house',2,18,{residents:[{id:who,movedIn:fake-12*86400000,gifts:[]}]}); st.town.cells.push(c);
  const before=unitDef(st,who);
  g.go('training'); frames(5); tap('育成:'+who); frames(5); at('panel');
  tap('形態変化'); frames(3); at('confirm1'); if(o.form!==3) throw new Error('1回目で進化してしまった');
  tap('進化をやめる'); frames(2); if(o.form!==3||o.count!==24) throw new Error('やめたのに変わった');
  tap('形態変化'); frames(2); tap('進化させる'); frames(3); at('confirm2'); if(o.form!==3) throw new Error('2回目の前に進化してしまった');
  tap('本当に進化させる'); frames(2);
  const after=unitDef(st,who);
  log(`進化: 形態 ${o.form} 同じ仲間 23→${o.count-1}体（${G.form4Need}体が消えた） 名前 ${idkName(st,who)} 体力 ${before.hp}→${after.hp} 攻撃 ${before.atk}→${after.atk} 編成 ${st.party.includes(who)} 家 ${c.residents.some(r=>r.id===who)} レベル ${o.level}`);
  if(o.form!==4||o.count!==4||after.hp<=before.hp) throw new Error('進化の結果がおかしい');
  frames(1); g.scene.anim.t=0.9; frames(1); at('anim1'); g.scene.anim.t=2.6; frames(1); at('anim2'); ui.tapLabel('演出を飛ばす'); frames(1); ui.tapLabel('演出を飛ばす'); frames(3); log('演出のあと 窓が閉じた '+(!g.scene.anim)); at('done');
  log('進化のあと '+JSON.stringify(formCheck(st,who)));
  // 全員を第4形態にして、絵と名前を見る
  for(const y of IDKS){ st.idk[y.id].form=4; const u=unitDef(st,y.id); log(`${y.name} → ${u.name} 体力${u.hp} 攻撃${u.atk} ${u.range}/${u.speed} 能力 ${Object.keys(u.ability).join(',')}`); }
  g.go('zukan'); frames(10); tap('図鑑:'+who); frames(10); at('zukan');
  g.go('formation'); frames(10); at('formation');
  st.party=['kappa',who,'jinmenken','hanako','yumeotoko']; g.go('home'); frames(20); at('home');
  g.go('interior',{uid:c.uid}); for(let i=0;i<6;i++){ frames(5); await new Promise(r=>setTimeout(r,300)); } at('room');
  st.settings.townView='2d'; g.go('town'); frames(30); at('town');
  g.go('battle',{mode:'invasion',stageId:'5-3'}); frames(30); const b=g.scene.battle; if(b){ b.energy=9999; for(const id of st.party){ b.deploy(id); frames(20); } frames(120); log('戦闘の味方の形態 '+[...new Set(b.units.filter(u=>u.side==='ally').map(u=>u.form))].join()); at('battle'); }
}
