// 速さの計測: 各画面を何度も描いて、1フレームあたりの時間（ミリ秒）を出す。
// 使い方: tools/check.sh perf.js
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { BUILDINGS, BUILDING_BY_ID } from '../../data/buildings.js';
import { canPlace, tickTown, townSize } from '../../js/townLogic.js';
import { STAGES } from '../../data/stages.js';
import { newCell } from '../../js/state.js';
import { autoPlay } from '../sim.mjs';
export default async function({g,ui,frames,tap,log}){
  // 絵が読みこまれてから測る（読みこむ前は仮の絵なので、軽く出てしまう）
  const settle=async()=>{ for(let i=0;i<8;i++){ g.step(1/60); await new Promise(r=>setTimeout(r,60)); } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); g.state.battleTip=true;
  const st=g.state; st.orbs=1e6;
  const time=(label,n,fn)=>{ for(let i=0;i<20;i++) fn(); const t0=performance.now(); for(let i=0;i<n;i++) fn(); log(label.padEnd(22,'　')+((performance.now()-t0)/n).toFixed(2)+' ms/フレーム'); };
  const step=()=>g.step(1/60);
  await settle(); time('ホーム',300,step);
  // 【負荷の確認】IDK100体・建物200個の街。IDKは10体しかいないので、同じ中身の写しを90体ぶん足して数える。
  for(let i=0;i<90;i++){ const base=IDKS[i%10]; const id='copy'+i; IDK_BY_ID[id]={...base,id,art:base.id,friend:'copy'+((i+10)%90)}; IDKS.push(IDK_BY_ID[id]); }
  const ids=IDKS.map(y=>y.id);
  for(const id of ids) st.idk[id]={count:1,level:30,form:1+(id.length%3)};
  for(const s of STAGES) st.invasion.cleared[s.id]=true; st.town.bought=22; st.town.cells=[]; const n=townSize(st);
  const put=(type,x,y,extra)=>{ const def=BUILDING_BY_ID[type]; if(!canPlace(st,def,x,y)) return null; const c=newCell(st,type,x,y,extra); st.town.cells.push(c); return c; };
  for(let y=6;y<n;y+=7) for(let x=0;x<n;x++) put('road',x,y); for(let x=6;x<n;x+=9) for(let y=0;y<n;y++) put('road',x,y);
  for(let x=10;x<50;x++) put('rail',x,n-2); for(let x=20;x<26;x++) for(let y=20;y<23;y++) put('pond',x,y);
  const shops=BUILDINGS.filter(b=>b.kind==='shop'&&!b.unique); const houses=['house','old_house','laundry']; let hi=0, si=0, count=0;
  // 家34軒（3体ずつ同居）と店・施設100軒、残りは木や街灯などで、建物200個にする
  const spots=[]; for(let y=0;y+3<=n-3;y+=7) for(let x=0;x+3<n;x+=3){ if(x%9>=6-2&&x%9<=6) continue; spots.push([x,y],[x,y+3]); }
  for(const [x,y] of spots){ if(count>=200) break; let c=null;
    if(hi<34){ c=put(houses[hi%3],x,y); if(c){ ids.slice(hi*3,hi*3+3).forEach(id=>c.residents.push({id,movedIn:Date.now()-9e8,gifts:['plant']})); hi++; } }
    else if(si<100){ const def=shops[si%shops.length]; c=put(def.id,x,y,{worker:ids[si],stock:3,product:def.products[0]||null}); if(c) si++; }
    else { c=put(['tree','lamp','bench','grass','park','swing'][count%6],x,y); }
    if(c) count++; }
  log(`街: 土地${n}×${n}マス IDK ${Object.keys(st.idk).length}体 建物・置き物 ${count}個（家${hi}軒・店と施設${si}軒）地面に敷くもの ${st.town.cells.length-count}個`);
  st.settings.townView='2d'; g.go('town'); frames(120); log('歩いている住民 '+Object.values(g.scene.walkers).filter(w=>!w.inside||w.moving).length+' / '+Object.keys(g.scene.walkers).length);
  await settle(); time('街（全体が見える）',300,step);
  { const t0=performance.now(); for(let i=0;i<20;i++){ g.scene.tick=1; g.scene.update(0); } log('街の1秒ごとの計算（生産・行き先・立ち話）'.padEnd(22,'　')+((performance.now()-t0)/20).toFixed(2)+' ms/回'); }
  g.scene.onZoom(3,640,360); await settle(); time('街（拡大）',300,step);
  g.scene.selected=st.town.cells.find(c=>c.worker); time('街（店を選んだ状態）',300,step);
  g.scene.selected=null; g.scene.mode='build'; time('街（建てる画面）',300,step);
  { const t0=performance.now(); tickTown(st, Date.now()+86400000); log('24時間ぶんの生産をまとめて計算'.padEnd(22,'　')+(performance.now()-t0).toFixed(1)+' ms'); }
  g.go('interior',{uid:st.town.cells.find(c=>c.residents.length===3).uid}); await settle(); time('家の中（3部屋）',300,step);
  g.go('interior',{uid:st.town.cells.find(c=>c.type==='diner').uid}); await settle(); time('店の中',300,step);
  g.go('zukan'); await settle(); time('図鑑',300,step); g.go('formation'); await settle(); time('編成',300,step);
  st.party=['jinmenken','kappa','zashiki','hanako','bigfoot'];
  g.go('battle',{mode:'invasion',stageId:'5-4'}); const b=g.scene.battle; let bn=0;
  while(!b.result && b.time<40){ g.scene.update(1/30); if(bn++%6===0) autoPlay(b); }
  log('戦闘中のユニット '+b.units.length); g.scene.paused=true; await settle(); time('戦闘（描画）',300,step); g.scene.paused=false;
  const t0=performance.now(); let u=0; while(!b.result && u<2000){ b.update(1/60); u++; } log('戦闘（計算だけ）　　　　'+((performance.now()-t0)/Math.max(1,u)).toFixed(3)+' ms/フレーム');
}
