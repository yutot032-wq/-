// 追加仕様07（新しい5体・毒）: データのつながりと、戦闘での見た目と動きを1体ずつ確かめる。
// 止める場所: zukan / formation / training / home / room_{id} / town / b_{id}（その1体が戦っている所）/ trial_{id}
// &form=1〜4 で形態
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { ENEMY_BY_ID } from '../../data/enemies.js';
import { TRIALS } from '../../data/trials.js';
import { TRIAL_PAR } from '../../data/trialPar.js';
import { newCell } from '../../js/state.js';
import { FURNITURE_BY_ID } from '../../data/furniture.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { BUILDINGS } from '../../data/buildings.js';
import { IDK_LINES, REQUEST_LINES, OPENING_CHOICE } from '../../data/text.js';
import { LORE } from '../../data/lore.js';
import { SHINY } from '../../data/shiny.js';
import { CHAR_COLOR } from '../../data/charColor.js';
import { ATTACK_SE, ATTACK_SE_FORM } from '../../data/audio.js';
import { isFriend, townFacts } from '../../js/townLogic.js';
const NEW = ['bunnyman', 'ponda', 'ningyo', 'alien', 'lion'];
export default async function({g,ui,frames,tap,at,q,log,stop}){
  const Real=Date; const fake=new Real(2026,4,12,12,0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.orbs=99999; st.battleTip=true; st.requests={day:'',made:0,orbs:0,nextAt:Infinity,list:[]};
  const form=Number(q.get('form')||1);
  if(IDKS.length!==40) throw new Error('40体でない: '+IDKS.length);
  for(const y of IDKS){ const n=NEW.includes(y.id); st.idk[y.id]={count:1,level:form>=4?42:form>=3?34:form>=2?12:8,form:n?form:Math.min(form,3)}; st.zukan[y.id]={seen:true,rules:[true,true,true],wins:1,befriended:1}; }
  for(const id of ['candy','flashlight','pomade','sonic','camera','decoy','sasa_dango']) st.items[id]=9;
  // データのつながり: 好物・作る店・家具5つ・腕試し・台詞・言い伝え・色違い・相性・音・星3つの目安
  for(const id of NEW){
    const y=IDK_BY_ID[id];
    const pals=[].concat(y.friend);
    const miss=[...y.likes.filter(f=>!FURNITURE_BY_ID[f]), ...(ITEM_BY_ID[y.food]?[]:[y.food]), ...(BUILDINGS.some(b=>(b.products||[]).includes(y.food))?[]:['作る店']), ...(TRIALS[id]?[]:['trial']), ...(IDK_LINES[id]&&IDK_LINES[id].home&&IDK_LINES[id].enter&&IDK_LINES[id].join?[]:['台詞']), ...(REQUEST_LINES[id]?[]:['おねがい']), ...(LORE[id]?[]:['言い伝え']), ...(SHINY.colors[id]?[]:['色違い']), ...(CHAR_COLOR[id]?[]:['キャラクターの色']), ...(y.likes.length===5?[]:['家具5つ']), ...(pals.every(f=>isFriend(id,f))?[]:['相性']), ...(ATTACK_SE[id]||id==='ponda'?[]:['攻撃音']), ...(TRIAL_PAR[id]>0?[]:['星3つの目安']), ...(y.forms.length===4?[]:['形態4つ'])];
    log(`${y.name} ${y.role} コスト${y.cost} 噂${y.rumorChapter} ${y.forms.map(f=>f.name).join('→')} 好物 ${ITEM_BY_ID[y.food].name}（${BUILDINGS.find(b=>(b.products||[]).includes(y.food)).name}）証拠 ${Object.keys(y.forms[2].require.evidence).filter(k=>k!=='tail').join('+')} 相性 ${pals.map(f=>IDK_BY_ID[f].name).join('・')} 足りないもの ${miss.length}`);
    if(miss.length) throw new Error('足りない: '+id+' '+miss);
  }
  if(!ITEM_BY_ID.sasa_dango.tool) throw new Error('笹だんごが道具でない');
  if(ATTACK_SE_FORM.lion[3]!=='melee_slash'||ATTACK_SE.lion!=='ranged_spirit') throw new Error('漆黒ライオンの攻撃音');
  if(OPENING_CHOICE.bunnyman.options[TRIALS.bunnyman.special.openingChoice.correct]!=='いっしょに渡ろう') throw new Error('問いかけの正解');
  log('台詞（仕様書どおり）: '+[IDK_LINES.bunnyman.home,IDK_LINES.ponda.enter,IDK_LINES.ningyo.join,IDK_LINES.alien.home,IDK_LINES.lion.join].join(' ／ '));
  st.town.bought=6;
  NEW.forEach((id,i)=>{ const c=newCell(st,'house',2+i*4,18,{residents:[{id,movedIn:fake-12*86400000,gifts:[]}]}); st.town.cells.push(c); }); townFacts(st);
  const showScene=async(name,fn)=>{ if(stop!=='end'&&stop!==name) return; await fn(); frames(20); at(name); };
  await showScene('zukan',()=>g.go('zukan'));
  await showScene('zukan2',()=>{ g.go('zukan'); frames(2); g.scene.open=q.get('pick')||'ponda'; });
  await showScene('formation',()=>{ st.party=NEW.slice(); g.go('formation'); });
  await showScene('training',()=>{ g.go('training',{focus:q.get('pick')||'lion'}); });
  await showScene('home',()=>{ st.party=NEW.slice(0,5); g.go('home'); });
  for(const id of NEW){ if(stop!=='end'&&stop!=='room_'+id) continue; const c=st.town.cells.find(c=>c.residents&&c.residents.some(r=>r.id===id)); g.go('interior',{uid:c.uid}); for(let i=0;i<6;i++){ frames(20); await new Promise(r=>setTimeout(r,60)); } at('room_'+id); }
  if(stop==='end'||stop==='town'){ st.settings.townView=q.get('view')||'2d'; g.go('town'); for(let i=0;i<300&&g.scene.constructor.name==='Town3DScene'&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20)); for(let i=0;i<6;i++){ frames(20); await new Promise(r=>setTimeout(r,200)); } at('town'); }
  // 前回の直し: 昼の二宮金次郎像は、寝ている時間も、外に石像として立っている（Zzz は出さない）
  if(stop==='end'||stop==='statue'){ const c=newCell(st,'house',22,18,{residents:[{id:'kinjiro',movedIn:fake-12*86400000,gifts:[]}]}); st.town.cells.push(c); townFacts(st); st.settings.townView='2d'; g.go('town'); for(let i=0;i<40;i++){ frames(30); await new Promise(r=>setTimeout(r,20)); }
    const w=g.scene.walkers.kinjiro; log('昼の二宮金次郎像（街）: 外に立っている '+!!(w&&w.statue&&!w.inside)+' / していること '+(w&&w.act)); if(!(w&&w.statue&&!w.inside)) throw new Error('像が昼に立っていない'); at('statue'); }
  g.go('home'); frames(3);
  const foe=(b,id,x,extra={})=>{ const e=b.makeEnemy({...ENEMY_BY_ID[id],...extra}); e.x=x; b.units.push(e); return e; };
  const show=async(id,party,setup,secs=4,check=null)=>{
    if(stop!=='end'&&stop!=='b_'+id) return;
    st.party=party; g.go('home'); frames(2); g.go('battle',{mode:'invasion',stageId:'3-3'}); frames(3);
    const s=g.scene,b=s.battle; b.energy=9999; b.spawnTimer=999;
    const seen={poison:0,charge:0,behind:0};
    setup(b,s);
    if(stop==='b_'+id) for(let i=0;i<8;i++){ frames(1); await new Promise(r=>setTimeout(r,80)); } // 絵が読みこまれるのを待つ（画像を撮るときだけ）
    for(let i=0;i<secs*60;i++){ b.energy=9999; b.spawnTimer=999; s.update(1/60); if(b.units.some(u=>u.side==='enemy'&&u.poisonT>0)) seen.poison++; if(b.units.some(u=>u.charging)) seen.charge++; if(i===Math.round(secs*60*Number(q.get('at')||1))-1&&stop==='b_'+id){ frames(1); at('b_'+id); } }
    const mine=b.units.filter(u=>u.side==='ally'&&u.defId===id);
    const note=check?check(b,mine,seen):'';
    log(`${IDK_BY_ID[id].name}（第${form}形態）: 場に${mine.length} ${note}`);
    frames(1); s.retreat(); frames(3);
  };
  const line=(b,ids,x0=520)=>ids.map((e,i)=>foe(b,e,x0+i*34));
  await show('bunnyman',['bunnyman','kappa'],(b)=>{ b.deploy('kappa'); b.deploy('bunnyman'); line(b,['kidotai','heishi','murabito'],420); },4,(b,m)=>'跳びこえの待ち '+(m[0]?m[0].leapCd.toFixed(1):'-')+' トンネル '+(m[0]?m[0].tunnelUsed:'-'));
  await show('ponda',['ponda','hanako'],(b)=>{ b.deploy('ponda'); line(b,['kidotai','heishi','murabito','heishi'],330); },6,(b,m,seen)=>{ if(!seen.poison) throw new Error('毒がかからない'); return '毒がかかっていたコマ '+seen.poison; });
  await show('ningyo',['ningyo','kappa'],(b)=>{ b.deploy('kappa'); b.deploy('ningyo'); line(b,['heishi','kidotai'],560); },5);
  await show('alien',['alien','kappa'],(b)=>{ b.deploy('kappa'); b.deploy('alien'); line(b,['heishi','murabito','murabito'],520); },6,(b)=>'連れ去られた敵 '+b.units.filter(u=>u.side==='enemy'&&u.abductedAt>0).length);
  await show('lion',['lion','kappa'],(b)=>{ b.deploy('lion'); line(b,['kidotai','heishi','murabito','heishi'],360); },6,(b,m,seen)=>{ if(form>=4&&!seen.charge) throw new Error('溜めない'); return '溜めていたコマ '+seen.charge; });
  // 腕試し5件: ルール3つが出て、戦える。バニーマンは問いかけ
  for(const id of NEW){
    if(stop!=='end'&&stop!=='trial_'+id&&!(id==='bunnyman'&&stop==='choice')) continue;
    st.party=['kappa','jinmenken','zashiki','kuchisake','chupacabra']; st.loadout=['flashlight','camera','sonic']; g.go('home'); frames(2); g.go('battle',{mode:'trial',rumor:{idkId:id,truth:'real',cred:3,danger:1,orbs:100,text:TRIALS[id].rumor,time:null,chapter:1},bossId:id}); frames(10);
    const s=g.scene,b=s.battle;
    if(id==='bunnyman'){ if(!b.choice) throw new Error('問いかけが出ない'); if(stop==='choice') at('choice'); b.answerChoice(2); frames(3); log('問いかけ: 作法 '+b.rules[2].status); if(b.rules[2].status!=='ok') throw new Error('問いかけ'); }
    if(b.rules.length!==3) throw new Error('ルール');
    for(let i=0;i<2400&&!b.result;i++){ b.energy=9999; for(const p of st.party) b.deploy(p); s.update(1/30); if(i===Number(q.get('ti')||1300)) { frames(1); at('trial_'+id); } }
    log(`腕試し ${IDK_BY_ID[id].name}: ${b.rules.map(r=>r.text+'='+r.status).join(' / ')} → ${b.result||'つづく'} ${Math.round(b.time)}秒`);
    g.go('home'); frames(2);
  }
}
