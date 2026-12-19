// 段階D: レベル、第2形態、3体の第3形態、図鑑の解明度
import { unitDef, zukanPercent, formCheck } from '../../js/state.js';
import { Battle } from '../../js/battle.js';
import { BOSSES } from '../../data/bosses.js';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  tap('はじめる'); for(let i=0;i<6;i++) tap('dialog');
  const st=g.state; st.orbs=100000;
  log('zukan kappa before '+zukanPercent(st,'kappa')+'% zashiki '+zukanPercent(st,'zashiki')+'%');
  tap('育成'); frames(2); at('training');
  tap('育成:kappa'); const before=unitDef(st,'kappa');
  for(let i=0;i<9;i++) tap('レベルを上げる');
  log('kappa lv '+st.yokai.kappa.level+' hp '+before.hp+'→'+unitDef(st,'kappa').hp+' form check '+JSON.stringify(formCheck(st,'kappa')));
  frames(2); at('lv10');
  tap('形態変化'); frames(5); at('form2');
  log('form '+st.yokai.kappa.form+' name '+unitDef(st,'kappa').name+' hp '+unitDef(st,'kappa').hp);
  for(let i=0;i<10;i++) tap('レベルを上げる');
  log('lv '+st.yokai.kappa.level+' check '+JSON.stringify(formCheck(st,'kappa')));
  frames(2); at('need3');
  st.evidence={footprint:2,hair:2,photo:5,recording:2,tail:1}; st.items.cucumber=7;
  frames(1); tap('好物をあげる'); log('fed lv '+st.yokai.kappa.level+' cucumber '+st.items.cucumber);
  tap('形態変化'); frames(5); at('form3');
  const k=unitDef(st,'kappa'); log('form '+st.yokai.kappa.form+' '+k.name+' ability '+JSON.stringify(k.ability)+' text '+k.abilityText+' ev '+JSON.stringify(st.evidence)+' cucumber '+st.items.cucumber);
  // ほかの2体の真の姿
  for(const id of ['kuchisake','nessie']){ st.yokai[id]={count:1,level:20,form:2}; st.items.bekko_ame=5; st.items.salmon=5; frames(1); tap('育成:'+id); tap('形態変化'); const u=unitDef(st,id); log(id+' form '+st.yokai[id].form+' '+u.name+' '+JSON.stringify(u.ability)); }
  // 真の姿が無い怪異は第2形態まで
  st.yokai.jinmenken.level=25; st.yokai.jinmenken.form=2; log('jinmenken check '+JSON.stringify(formCheck(st,'jinmenken')));
  // 水神は皿が乾かず回復する（戦闘で確認）
  const b=new Battle({stage:BOSSES.jinmenken,bossId:'jinmenken',party:[unitDef(st,'kappa')],items:[]});
  b.energy=500; b.deploy('kappa'); const u=b.units[0]; u.hp-=100; const hp0=u.hp; for(let i=0;i<30*25;i++){ b.update(1/30); if(!u.alive) break; }
  log('suijin after 25s dry='+u.dry+' alive '+u.alive);
  tap('ホーム'); tap('図鑑'); frames(2); at('zukan');
  log('zukan kappa after '+zukanPercent(st,'kappa')+'%');
  tap('図鑑:kappa'); frames(2); at('zukanDetail'); tap('とじる');
  tap('ホーム'); tap('街'); frames(3); at('townForm');
}
