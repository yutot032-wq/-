// 追加仕様06（戦い方そのものが違う10体）: 戦闘での見た目と動きを1体ずつ確かめる。
// 止める場所: b_{id}（その1体が戦っている所）/ duel（早撃ち勝負）/ trial_{id} / wild（特別ステージ）/ evolve（ハッピーの進化の条件）
// &form=1〜4 で形態、&h=0〜23 で端末の時刻（二宮金次郎像の昼と夜）
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { ENEMY_BY_ID } from '../../data/enemies.js';
import { TRIALS } from '../../data/trials.js';
import { formCheck, newCell } from '../../js/state.js';
import { FURNITURE_BY_ID } from '../../data/furniture.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { BUILDINGS } from '../../data/buildings.js';
import { IDK_LINES, REQUEST_LINES } from '../../data/text.js';
import { LORE } from '../../data/lore.js';
import { SHINY } from '../../data/shiny.js';
import { CHAR_COLOR } from '../../data/charColor.js';
import { STAGES } from '../../data/stages.js';
import { isFriend, lifeText, foodOf, townFacts } from '../../js/townLogic.js';
const NEW = ['ojisan', 'amanojaku', 'kinjiro', 'suppai', 'tsuchigumo', 'kyubi', 'gashadokuro', 'kraken', 'doppel', 'happy'];
export default async function({g,ui,frames,tap,at,q,log,stop}){
  const hour=Number(q.get('h')||12); globalThis.__hour=hour;
  const Real=Date; const fake=new Real(2026,4,12,hour,0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.orbs=99999; st.battleTip=true; st.requests={day:'',made:0,orbs:0,nextAt:Infinity,list:[]};
  const form=Number(q.get('form')||1);
  if(IDKS.length!==35) throw new Error('35体でない: '+IDKS.length);
  for(const y of IDKS){ const n=NEW.includes(y.id); st.idk[y.id]={count:1,level:form>=4?42:form>=3?34:form>=2?12:8,form:n?form:Math.min(form,3)}; st.zukan[y.id]={seen:true,rules:[true,true,true],wins:1,befriended:1}; }
  for(const id of ['candy','flashlight','pomade','sonic','camera','decoy','aburaage']) st.items[id]=9;
  // データのつながり: 好物・作る店・家具5つ・腕試し・台詞・言い伝え・色違い・相性
  for(const id of NEW){
    const y=IDK_BY_ID[id];
    const miss=[...y.likes.filter(f=>!FURNITURE_BY_ID[f]), ...(ITEM_BY_ID[y.food]?[]:[y.food]), ...(BUILDINGS.some(b=>(b.products||[]).includes(y.food))?[]:['作る店']), ...(TRIALS[id]?[]:['trial']), ...(IDK_LINES[id]&&IDK_LINES[id].home&&IDK_LINES[id].enter&&IDK_LINES[id].join?[]:['台詞']), ...(REQUEST_LINES[id]?[]:['おねがい']), ...(LORE[id]?[]:['言い伝え']), ...(SHINY.colors[id]?[]:['色違い']), ...(CHAR_COLOR[id]?[]:['キャラクターの色']), ...(y.likes.length===5?[]:['家具5つ']), ...(isFriend(id,y.friend)?[]:['相性'])];
    log(`${y.name} ${y.role} コスト${y.cost} 噂${y.rumorChapter} ${y.forms.map(f=>f.name).join('→')} 好物 ${ITEM_BY_ID[y.food].name}（${BUILDINGS.find(b=>(b.products||[]).includes(y.food)).name}）証拠 ${Object.keys(y.forms[2].require.evidence).filter(k=>k!=='tail').join('+')} 足りないもの ${miss.length}`);
    if(miss.length) throw new Error('足りない: '+id+' '+miss);
  }
  if(!ITEM_BY_ID.aburaage.tool) throw new Error('油あげが道具でない');
  // 家に住まわせる（好みの家具を全部出す）。ドッペルゲンガーは九尾の狐と同居させて、時間割と好物が同じになることを確かめる
  st.town.bought=6;
  NEW.filter(id=>id!=='doppel').forEach((id,i)=>{ const c=newCell(st,'house',2+(i%7)*4,18+Math.floor(i/7)*4,{residents:[{id,movedIn:fake-12*86400000,gifts:[]}]}); st.town.cells.push(c); });
  log('ドッペルゲンガー（ひとり）: '+lifeText('doppel')+' 好物 '+ITEM_BY_ID[foodOf(st,'doppel')].name);
  st.town.cells.find(c=>c.residents&&c.residents.some(r=>r.id==='kyubi')).residents.push({id:'doppel',movedIn:fake-12*86400000,gifts:[]}); townFacts(st);
  log('ドッペルゲンガー（九尾の狐と同居）: '+lifeText('doppel')+' 好物 '+ITEM_BY_ID[foodOf(st,'doppel')].name);
  if(lifeText('doppel')!==lifeText('kyubi')||foodOf(st,'doppel')!=='aburaage') throw new Error('同居人に合わせていない');
  const showScene=async(name,fn)=>{ if(stop!=='end'&&stop!==name) return; await fn(); frames(20); at(name); };
  await showScene('zukan',()=>g.go('zukan'));
  await showScene('formation',()=>g.go('formation'));
  await showScene('training',()=>{ g.go('training'); frames(3); if(q.get('pick')) tap('育成:'+q.get('pick')); });
  await showScene('home',()=>{ st.party=NEW.slice(0,5); g.go('home'); });
  await showScene('home2',()=>{ st.party=NEW.slice(5); g.go('home'); });
  for(const id of NEW){ if(stop!=='end'&&stop!=='room_'+id) continue; const c=st.town.cells.find(c=>c.residents&&c.residents.some(r=>r.id===id)); g.go('interior',{uid:c.uid}); for(let i=0;i<6;i++){ frames(20); await new Promise(r=>setTimeout(r,60)); } at('room_'+id); }
  if(stop==='end'||stop==='town'){ st.settings.townView=q.get('view')||'2d'; g.go('town'); for(let i=0;i<300&&g.scene.constructor.name==='Town3DScene'&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20)); for(let i=0;i<6;i++){ frames(20); await new Promise(r=>setTimeout(r,200)); } at('town'); }
  // クラーケンは、池では触手だけ出す（平面・立体）
  if(stop==='end'||stop==='pond'){ const pond=newCell(st,'pond',5,20); st.town.cells.push(pond); townFacts(st); st.settings.townView=q.get('view')||'2d'; g.go('town'); for(let i=0;i<300&&g.scene.constructor.name==='Town3DScene'&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20));
    let ok=false; for(let i=0;i<60&&!ok;i++){ frames(30); await new Promise(r=>setTimeout(r,30)); const w=g.scene.walkers.kraken; ok=!!(w&&!w.moving&&!w.inside&&w.dest&&w.dest.type==='pond'); }
    log('池のクラーケン '+(ok?'ok':'NG')); if(!ok) throw new Error('クラーケンが池に着かない'); const sc=g.scene; const n=24; if(sc.view){ Object.assign(sc.view.cam,{x:pond.x+0.5-n/2,z:pond.y+0.5-n/2,dist:6}); } else { sc.cam.zoom=1.3; const t0=sc.ts; sc.cam.x=(n/2-pond.x-0.5)*t0; sc.cam.y=(n/2-pond.y-0.5)*t0; } frames(4); await new Promise(r=>setTimeout(r,300)); frames(2); at('pond'); }
  if(stop==='end'||stop==='map'){ for(const s of STAGES) st.invasion.cleared[s.id]=true; g.go('map'); frames(5); tap('特別wild'); frames(5); at('map'); for(const s of STAGES) delete st.invasion.cleared[s.id]; }
  g.go('home'); frames(3);
  const foe=(b,id,x,extra={})=>{ const e=b.makeEnemy({...ENEMY_BY_ID[id],...extra}); e.x=x; b.units.push(e); return e; };
  // 1体ずつ: 侵攻のステージで、その1体と相手を並べて、しばらく動かす
  const show=(id,party,setup,secs=4)=>{
    if(stop!=='end'&&stop!=='b_'+id) return;
    st.party=party; g.go('home'); frames(2); g.go('battle',{mode:'invasion',stageId:'3-3'}); frames(3);
    const s=g.scene,b=s.battle; b.energy=9999; b.spawnTimer=999;
    const note=setup(b,s)||'';
    for(let i=0;i<secs*60;i++){ b.energy=9999; s.update(1/60); }
    const mine=b.units.filter(u=>u.side==='ally'&&u.defId===id);
    log(`${IDK_BY_ID[id].name}（第${form}形態）: 場に${mine.length} ${note} ${typeof setup.after==='function'?setup.after(b,mine):''}`);
    frames(1); at('b_'+id); s.retreat(); frames(3);
  };
  const line=(b,ids,x0=520)=>ids.map((e,i)=>foe(b,e,x0+i*34));
  show('ojisan',['ojisan','kappa'],(b)=>{ b.deploy('ojisan'); line(b,['murabito','murabito','kidotai'],560); },3.4);
  show('amanojaku',['amanojaku','kappa'],(b)=>{ b.deploy('amanojaku'); line(b,['kidotai','heishi'],330); },5);
  show('kinjiro',['kinjiro','jinmenken'],(b)=>{ b.deploy('kinjiro'); b.deploy('jinmenken'); line(b,['murabito','heishi','murabito'],380); return b.partyById.kinjiro.nightForm?'夜の姿':'昼の姿'; },3);
  show('suppai',['suppai','doll'],(b)=>{ b.deploy('doll'); b.deploy('suppai'); line(b,['kidotai','heishi'],400); },4);
  show('tsuchigumo',['tsuchigumo','kappa'],(b)=>{ b.deploy('tsuchigumo'); b.deploy('kappa'); line(b,['heishi','murabito','kidotai'],640); },9);
  show('kyubi',['kyubi','kappa'],(b)=>{ b.deploy('kyubi'); for(let i=0;i<6;i++) foe(b,'murabito',300+i*40,{hp:3}); foe(b,'kidotai',620); },6);
  show('gashadokuro',['gashadokuro','jinmenken','ojisan'],(b,s)=>{ b.deploy('gashadokuro'); b.deploy('jinmenken'); b.deploy('ojisan'); line(b,['heishi','heishi','robo'],330); },9);
  show('kraken',['kraken','kappa'],(b)=>{ b.deploy('kraken'); b.deploy('kappa'); line(b,['murabito','heishi','kidotai','murabito','heishi','murabito','kidotai','heishi'],300); },2.1);
  show('doppel',['bigfoot','doppel','kappa'],(b)=>{ b.deploy('bigfoot'); b.deploy('doppel'); b.cooldowns.doppel=0; line(b,['heishi','kidotai'],520); },3.5);
  show('happy',['happy','kappa'],(b)=>{ b.deploy('kappa'); b.deploy('happy'); line(b,['heishi','kidotai','murabito'],640); },5);
  // 腕試し10件: ルール3つが出て、戦える。早撃ち勝負
  for(const id of NEW){
    if(stop!=='end'&&stop!=='trial_'+id&&!(id==='happy'&&stop==='duel')) continue;
    st.party=['kappa','jinmenken','zashiki','kuchisake','chupacabra']; st.loadout=['candy','camera','sonic']; g.go('home'); frames(2); g.go('battle',{mode:'trial',bossId:id}); frames(10);
    const s=g.scene,b=s.battle;
    if(b.choice&&b.choice.duel){ frames(20); if(stop==='duel'){ for(let i=0;i<200&&!(s.duel&&s.duel.t>=s.duel.at);i++) frames(1); at('duel'); } for(let i=0;i<200&&!(s.duel&&s.duel.t>=s.duel.at);i++) frames(1); ui.tapLabel('dialog'); frames(2); log('早撃ち勝負: '+(b.choice?'まだ':'答えた')+' / 作法 '+b.rules[2].status); if(b.rules[2].status!=='ok') throw new Error('早撃ち'); }
    if(b.rules.length!==3) throw new Error('ルール');
    for(let i=0;i<2400&&!b.result;i++){ b.energy=9999; for(const p of st.party) b.deploy(p); s.update(1/30); if(i===1500) { frames(1); at('trial_'+id); } }
    log(`腕試し ${IDK_BY_ID[id].name}（${b.night?'夜':'昼'}）: ${b.rules.map(r=>r.text+'='+r.status).join(' / ')} → ${b.result||'つづく'} ${Math.round(b.time)}秒`);
    g.go('home'); frames(2);
  }
  // 特別ステージと、ハッピーの進化の条件
  if(stop==='end'||stop==='wild'||stop==='evolve'){
    st.idk.happy={count:1,level:42,form:3};
    const c0=formCheck(st,'happy'); log('ハッピーの進化（クリア前）: '+c0.ok+' '+(c0.reason||'')); if(c0.ok) throw new Error('進化できてしまう');
    st.party=['happy','kappa','bigfoot','kuchisake','nekoinu']; g.go('home'); frames(2); g.go('battle',{mode:'invasion',stageId:'wild'}); frames(5);
    const s=g.scene,b=s.battle; for(let i=0;i<900;i++){ b.energy=9999; for(const p of st.party) b.deploy(p); s.update(1/30); } frames(1); log('狂った荒野: ボス '+(b.boss?b.boss.name:'まだ')+' / '+Math.round(b.time)+'秒'); at('wild');
    b.finish('win'); log('結果 '+b.result); frames(200); if(ui.labels().includes('結果を見る')) tap('結果を見る'); frames(30);
    const c1=formCheck(st,'happy'); log('ハッピーの進化（クリア後）: '+c1.ok+' 次='+c1.next+' special='+JSON.stringify(st.invasion.special)); if(!c1.ok||c1.next!==4) throw new Error('進化できない');
    if(Object.keys(st.invasion.cleared).includes('wild')) throw new Error('昼の記録に入っている');
  }
}
