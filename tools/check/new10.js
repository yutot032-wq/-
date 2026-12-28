// 追加仕様05（新しい10体）: データのつながり、仮の絵、図鑑・編成・育成・ホーム・家の中（好みの家具）・街・腕試しの戦闘、3つの新しい効果の印、以前のセーブ。
// 止める場所: zukan / formation / training / home / room_{id} / town / battle_{id} / marks。&form=1〜4 で形態、&view=3d で立体の街
import { newCell, buildUnit, loadState, newState } from '../../js/state.js';
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { FURNITURE_BY_ID } from '../../data/furniture.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { BUILDINGS } from '../../data/buildings.js';
import { TRIALS } from '../../data/trials.js';
import { IDK_LINES, REQUEST_LINES } from '../../data/text.js';
import { LORE } from '../../data/lore.js';
import { SHINY } from '../../data/shiny.js';
import { ENEMY_BY_ID } from '../../data/enemies.js';
import { CONFIG } from '../../data/config.js';
import { isFriend } from '../../js/townLogic.js';
const NEW = ['akachibi', 'sky_fish', 'yokaiz', 'yukionna', 'hand', 'doll', 'yeti', 'tengu', 'mothman', 'mega'];
export default async function({g,ui,frames,tap,at,q,log,stop}){
  const Real=Date; const fake=new Real(2026,4,12,Number(q.get('h')||12),0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.town.bought=6; st.orbs=99999; st.battleTip=true; st.settings.townView=q.get('view')||'2d'; st.requests={day:'',made:0,orbs:0,nextAt:Infinity,list:[]};
  const form=Number(q.get('form')||1);
  log('IDK '+IDKS.length+'体（壁'+IDKS.filter(y=>y.role==='wall').length+' 速攻'+IDKS.filter(y=>y.role==='fast').length+' 火力'+IDKS.filter(y=>y.role==='power').length+' 遠距離'+IDKS.filter(y=>y.role==='ranged').length+'）');
  if(IDKS.length<25) throw new Error('25体より少ない');
  for(const id of NEW){
    const y=IDK_BY_ID[id];
    const miss=[...y.likes.filter(f=>!FURNITURE_BY_ID[f]), ...(ITEM_BY_ID[y.food]?[]:[y.food]), ...(BUILDINGS.some(b=>(b.products||[]).includes(y.food))?[]:['作る店']), ...(TRIALS[id]?[]:['trial']), ...(IDK_LINES[id]&&IDK_LINES[id].chat.length===2?[]:['lines']), ...(REQUEST_LINES[id]?[]:['request']), ...(LORE[id]?[]:['lore']), ...(SHINY.colors[id]?[]:['shiny']), ...(y.forms.length===4?[]:['forms']), ...(isFriend(id,y.friend)?[]:['friend'])];
    const shop=BUILDINGS.find(b=>(b.products||[]).includes(y.food)).name;
    log(`${y.name} ${y.role} コスト${y.cost} 噂${y.rumorChapter} ${y.forms.map(f=>f.name).join('→')} 好物 ${ITEM_BY_ID[y.food].name}（${shop}）証拠 ${Object.keys(y.forms[2].require.evidence).filter(k=>k!=='tail').join('+')} 足りないもの ${miss.length?miss.join(','):'なし'}`);
    if(miss.length) throw new Error('足りない: '+id+' '+miss);
    st.idk[id]={count:1,level:form>=4?42:form>=3?34:form>=2?12:5,form};
    st.zukan[id]={seen:true,rules:[true,true,true],wins:1,befriended:1};
  }
  // メガの口ぐせは、形態で変わる
  log('メガの口ぐせ: '+IDK_LINES.mega.homeForms.map(s=>s.slice(-5)).join(' / ')); if(!IDK_LINES.mega.homeForms[3].includes('ペタ良好')) throw new Error('口ぐせ');
  // 家に住まわせる（好みの家具を全部出す）
  NEW.forEach((id,i)=>{ const c=newCell(st,'house',2+(i%7)*4,18+Math.floor(i/7)*4,{residents:[{id,movedIn:fake-12*86400000,gifts:[]}]}); st.town.cells.push(c); });
  g.go('zukan'); frames(20); at('zukan');
  g.go('formation'); frames(20); at('formation');
  g.go('training'); frames(20); at('training');
  st.party=NEW.slice(0,5); g.go('home'); frames(20); at('home');
  st.party=NEW.slice(5); g.go('home'); frames(20); at('home2');
  for(const id of NEW){ if(stop&&stop!=='room_'+id&&stop.startsWith('room_')) continue; const c=st.town.cells.find(c=>c.residents&&c.residents.some(r=>r.id===id)); g.go('interior',{uid:c.uid}); for(let i=0;i<6;i++){ frames(5); await new Promise(r=>setTimeout(r,200)); } at('room_'+id); }
  g.go('town'); for(let i=0;i<300&&g.scene.constructor.name==='Town3DScene'&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20)); for(let i=0;i<6;i++){ frames(20); await new Promise(r=>setTimeout(r,200)); } at('town');
  // 3つの効果の印: 鈍足（足元に重り）・加速（足元に風）・超ダメージ（大きな数字）・凍結
  st.party=['mega','yukionna','akachibi','yokaiz','hand']; st.idk.mega.form=Math.max(2,form); g.go('battle',{mode:'invasion',stageId:'3-3'}); frames(3);
  { const s=g.scene, b=s.battle; b.energy=9999; for(const p of st.party) b.deploy(p); for(const [id,x] of [['heishi',420],['kidotai',440],['robo',470],['murabito',400]]){ const e=b.makeEnemy(ENEMY_BY_ID[id]); e.x=x; e.hp=e.maxHp=e.maxHp*30; b.units.push(e); }
    for(const u of b.units) if(u.side==='ally') u.x=300+Math.random()*60;
    let slow=0,haste=0,crit=0,freeze=0; const rnd=b.rng; let k=0; b.rng=()=>{ const v=rnd(); return (k++%7===0)?0.01:v; }; // 超ダメージが出やすいようにして、印を確かめる
    for(let i=0;i<1500&&(i<360||!(slow&&haste&&crit&&freeze));i++){ /* 6秒は必ず見る。超ダメージは確率なので、4つの印がそろうまで最長25秒まで待つ（6秒きっかりだと、6回に1回ほど超ダメージが出ずに落ちていた） */ s.update(1/60); for(const u of b.units){ if(u.slow>0) slow++; if(u.haste>0) haste++; if(u.stunKind==='freeze') freeze++; } crit+=s.nums.filter(n=>n.crit).length; if(stop==='marks'&&i===200){ frames(1); at('marks'); } }
    log('印: 鈍足 '+(slow>0)+' 加速 '+(haste>0)+' 超ダメージの大きな数字 '+(crit>0)+' 凍結 '+(freeze>0)+'（鈍足の強さ '+CONFIG.rules.slow.weak+'/'+CONFIG.rules.slow.strong+' 加速 '+CONFIG.rules.haste.weak+'/'+CONFIG.rules.haste.strong+' 超ダメージ ×'+CONFIG.rules.crit.mul+'・ボスには×'+CONFIG.rules.crit.bossMul+'）');
    if(!slow||!haste||!crit||!freeze) throw new Error('印が出ない'); s.retreat(); frames(3); }
  // 腕試し10件: ルール3つが出て、戦える
  for(const id of NEW){ g.go('home'); frames(2); g.go('battle',{mode:'trial',bossId:id}); frames(10); const b=g.scene.battle; if(b.choice){ log('問いかけ: '+b.choice.question+' / '+b.choice.options.join('・')); b.answerChoice(0); }
    log(`腕試し ${IDK_BY_ID[id].name}: ${b.rules.map(r=>r.text).join(' / ')}`); if(b.rules.length!==3) throw new Error('ルール'); st.party=['kappa','jinmenken','zashiki']; for(let i=0;i<8;i++){ b.energy=9999; b.deploy('kappa'); b.deploy('jinmenken'); frames(40); } if(!b.bossSpawned) for(let i=0;i<40&&!b.bossSpawned;i++) frames(30); if(!b.boss) throw new Error('ボスが出ない: '+id); at('battle_'+id); }
  g.go('home'); frames(3);
  // 以前のセーブ（新しい10体のいない記録）が、そのまま読める
  const old=newState(); old.idk={jinmenken:{count:1,level:9,form:1},kappa:{count:2,level:12,form:2}}; old.zukan={}; localStorage.setItem('mikakunin-daitoshi-save-v2',JSON.stringify(old)); const back=loadState(); log('以前のセーブ: 読める '+!!back+' 仲間 '+Object.keys(back.idk).join());
  if(!back||back.idk.kappa.level!==12) throw new Error('セーブ');
}
