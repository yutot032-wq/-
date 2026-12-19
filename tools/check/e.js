// 段階E: 最初の1時間ぶんを、ゲームの画面を実際にたどって自動で遊ぶ（詰まらないかの確認）
import { SCENARIOS, brute } from '../sim.mjs';
import { levelCost } from '../../data/config.js';
import { BOSSES } from '../../data/bosses.js';
import { BUILDINGS, BUILDING_BY_ID } from '../../data/buildings.js';
import { storyTarget, nextHint } from '../../js/progress.js';
import { collectAll, tickTown, cellAt } from '../../js/townLogic.js';
import { formCheck } from '../../js/state.js';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  tap('はじめる'); for(let i=0;i<6;i++) tap('dialog');
  const st=g.state; let clock=0; const N=+(q.get('n')||16);
  const advance=(sec)=>{ clock+=sec; for(const c of st.town.cells) c.last-=sec*1000; tickTown(st); };
  const freeSpot=()=>{ for(let y=0;y<8;y++) for(let x=0;x<8;x++) if(!cellAt(st,x,y) && y!==4) return {x,y}; };
  const build=(type,owner,product)=>{ const def=BUILDING_BY_ID[type]; if(st.orbs<def.cost) return false; const p=freeSpot(); st.orbs-=def.cost; st.town.cells.push({uid:st.town.nextUid++,type,x:p.x,y:p.y,owner,product:product||(def.products?def.products[0]:null),stock:0,progress:0,last:Date.now()}); return true; };
  const owned=(id)=>!!st.yokai[id];
  const scParty=(id)=>SCENARIOS[id].ids.filter(owned).slice(0,5);
  // その怪異を「ルールを守って」仲間にしに行けるか
  const ready=(id)=>{ const sc=SCENARIOS[id], z=st.zukan[id]; return !!z && z.rules.every(Boolean) && sc.items.every(i=>(st.items[i]||0)>0) && (sc.require||[]).every(owned) && scParty(id).length>=3; };
  const producing=(item)=>st.town.cells.find(c=>c.owner && BUILDING_BY_ID[c.type].products?.includes(item) && c.product===item);
  let lost=0;
  for(let n=1;n<=N;n++){
    collectAll(st);
    const target=storyTarget(st);
    // 街: 弱点がわかっているのに道具が無い相手がいれば、その道具を作る店を用意する（ヒントのとおり）
    for(const id of Object.keys(BOSSES)){
      if(owned(id)) continue; const z=st.zukan[id]; const weak=BOSSES[id].rules[0];
      if(!z || !z.rules[0] || weak.type!=='useItem' || (st.items[weak.item]||0)>0 || producing(weak.item)) continue;
      let shop=st.town.cells.find(c=>BUILDING_BY_ID[c.type].products?.includes(weak.item));
      if(!shop){ const def=BUILDINGS.find(b=>b.products?.includes(weak.item)); if(st.orbs<def.cost) continue; const p=freeSpot(); st.orbs-=def.cost; shop={uid:st.town.nextUid++,type:def.id,x:p.x,y:p.y,owner:null,product:weak.item,stock:0,progress:0,last:Date.now()}; st.town.cells.push(shop); }
      if(!shop.owner){ const cand=Object.keys(st.yokai).find(y=>!st.town.cells.some(c=>c.owner===y)) || (st.town.cells.find(c=>c.owner && BUILDING_BY_ID[c.type].kind==='house')||{}).owner; if(cand){ for(const c of st.town.cells) if(c.owner===cand) c.owner=null; shop.owner=cand; } }
      if(shop.owner && shop.stock===0){ shop.product=weak.item; }
    }
    for(const id of Object.keys(st.yokai)){ if(st.town.cells.some(c=>c.owner===id)) continue; const empty=st.town.cells.find(c=>!c.owner && BUILDING_BY_ID[c.type].kind==='house'); if(empty) empty.owner=id; else build('house',id); }
    // 育成: 編成の仲間を低い順に、霊玉の7割まで
    st.party=Object.keys(st.yokai).sort((a,b)=>st.yokai[b].level-st.yokai[a].level).slice(0,5);
    let budget=st.orbs*0.7;
    for(let k=0;k<60;k++){ const id=[...st.party].sort((a,b)=>st.yokai[a].level-st.yokai[b].level)[0]; const c=levelCost(st.yokai[id].level); if(c>budget) break; st.orbs-=c; budget-=c; st.yokai[id].level++; }
    for(const id of Object.keys(st.yokai)){ const c=formCheck(st,id); if(c.ok && c.next===2) st.yokai[id].form=2; }
    g.go('home'); frames(2); const hint=nextHint(st);
    tap('調査に出る');
    // 噂を選ぶ: 1) 仲間にしに行ける相手 2) 物語の相手（まだ勝っていない） 3) まだ仲間でない相手 4) 先頭
    // 物語の相手に負けたあとは、まだ仲間でない別の相手を調べに行く（無ければ噂を集めなおす）
    let rs=st.rumors; const other=()=>rs.findIndex(r=>!owned(r.yokaiId) && r.yokaiId!==target);
    if(lost>0){ for(let k=0;k<3 && other()<0 && st.orbs>=20;k++){ tap('噂を集めなおす'); rs=st.rumors; } }
    let idx=lost>0 ? rs.findIndex(r=>!owned(r.yokaiId) && r.yokaiId!==target && ready(r.yokaiId)) : rs.findIndex(r=>!owned(r.yokaiId) && ready(r.yokaiId));
    if(idx<0 && lost>0) idx=other();
    if(idx<0) idx=rs.findIndex(r=>r.yokaiId===target);
    if(idx<0) idx=rs.findIndex(r=>!owned(r.yokaiId));
    if(idx<0) idx=0;
    const rumor=rs[idx]; const ideal=ready(rumor.yokaiId);
    if(ideal){ st.party=scParty(rumor.yokaiId); st.loadout=SCENARIOS[rumor.yokaiId].items.slice(); }
    else { const w=BOSSES[rumor.yokaiId].rules[0].item; st.loadout=(w && st.items[w]>0)?[w]:[]; }
    tap('噂'+idx); tap('出発'); frames(5); tap('スキップ');
    const order=[0,1,2,3,4].sort(()=>Math.random()-0.5).slice(0,3); for(const i of order) tap('場所'+i);
    tap('先へ進む');
    let guard=0; while(!ui.labels().includes('戦う') && !ui.labels().includes('帰る') && guard++<20){ frames(50); if(ui.labels().includes('スキップ')) tap('スキップ'); }
    frames(30);
    if(ui.labels().includes('帰る')){ tap('帰る'); tap('ホームへ'); advance(120); log(`${n}: ガセ（${rumor.yokaiId}）  霊玉${st.orbs}  [${Math.round(clock/60)}分]`); continue; }
    tap('戦う'); frames(2);
    const sc=g.scene,b=sc.battle,s={}; const boss=b.bossId; let k=0; const useIdeal=ideal && boss===rumor.yokaiId;
    while(!b.result && b.time<900){ sc.update(1/30); if(k++%6===0){ if(useIdeal) SCENARIOS[boss].play(b,s); else { if(b.choice) b.answerChoice(0); if(b.canKnock()) b.call(); brute(b); if(b.bossActive()) for(const it of b.items) if(b.boss.stun<=0) b.useItem(it.id); } } if(k%600===0) frames(1); }
    if(boss===target) lost = b.result==='win' ? 0 : lost+1; else if(b.result==='win' && lost>0) lost--;
    frames(40); tap('結果を見る'); tap('ホームへ'); advance(b.time+150);
    const lv=st.party.map(id=>st.yokai[id].level).join('/');
    log(`${n}: ${boss} ${b.result}${b.befriend?'+仲間':''} (${b.rules.map(r=>r.status==='ok'?'o':'x').join('')})${useIdeal?' 守':''} ${Math.round(b.time)}秒 Lv${lv} 霊玉${st.orbs} 仲間${Object.keys(st.yokai).length} [${Math.round(clock/60)}分] ヒント「${hint.slice(0,30)}」`);
  }
  log('進み '+st.progress+'/8  仲間 '+Object.keys(st.yokai).join(',')+'  ランク経験 '+st.rankExp+'  建物 '+st.town.cells.filter(c=>c.owner).map(c=>c.type+':'+c.owner).join(' '));
  g.go('home'); frames(3); at('homeEnd');
}
