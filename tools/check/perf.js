// 速さの計測: 各画面を何度も描いて、1フレームあたりの時間（ミリ秒）を出す。
// 使い方: tools/check.sh perf.js
import { IDKS } from '../../data/idk.js';
import { BUILDINGS } from '../../data/buildings.js';
import { STAGES } from '../../data/stages.js';
import { newCell } from '../../js/state.js';
import { autoPlay } from '../sim.mjs';
export default function({g,ui,frames,tap,log}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); g.state.battleTip=true;
  const st=g.state; st.orbs=1e6;
  const time=(label,n,fn)=>{ for(let i=0;i<20;i++) fn(); const t0=performance.now(); for(let i=0;i<n;i++) fn(); log(label.padEnd(22,'　')+((performance.now()-t0)/n).toFixed(2)+' ms/フレーム'); };
  const step=()=>g.step(1/60);
  time('ホーム',300,step);
  // 大きな街: 48×48 マスに 700 個の設置物、全IDKが住んで働く
  for(const y of IDKS) st.idk[y.id]={count:1,level:30,form:1};
  for(const s of STAGES) st.invasion.cleared[s.id]=true; st.town.bought=40;
  st.town.cells=[]; const kinds=BUILDINGS.filter(b=>b.kind!=='shop'&&b.kind!=='house').map(b=>b.id); let k=0;
  for(let y=0;y<48;y+=2) for(let x=0;x<48;x++){ if((x*7+y*13)%3) st.town.cells.push(newCell(st,kinds[(k++)%kinds.length],x,y)); }
  const shops=BUILDINGS.filter(b=>b.kind==='shop'&&!b.unique);
  IDKS.forEach((y,i)=>{ st.town.cells.push(newCell(st,'house',i*2,1,{residents:[{id:y.id,movedIn:Date.now()-9e8,gifts:[]}]})); st.town.cells.push(newCell(st,shops[i%shops.length].id,i*2,3,{worker:y.id,stock:3})); });
  for(let i=0;i<120;i++) st.town.cells.push(newCell(st,shops[i%shops.length].id,(i%24)*2,5+2*Math.floor(i/24),{worker:IDKS[i%10].id,stock:2})); // 店を多めに（100体ぶんの負荷の代わり）
  log('街の設置物 '+st.town.cells.length);
  g.go('town'); time('街（全体が見える）',200,step);
  { const all=st.town.cells; const kind=(c)=>BUILDINGS.find(b=>b.id===c.type).kind;
    st.town.cells=all.filter(c=>kind(c)==='ground'); g.go('town'); time('　内訳: 地面だけ',200,step);
    st.town.cells=all.filter(c=>kind(c)==='ground'||kind(c)==='deco'); g.go('town'); time('　内訳: ＋木や施設',200,step);
    st.town.cells=all; g.go('town'); time('　内訳: ＋家と店',200,step); }
  g.scene.onZoom(3,640,360); time('街（拡大）',200,step);
  g.scene.selected=st.town.cells.find(c=>c.worker); time('街（店を選んだ状態）',200,step);
  g.go('interior',{uid:st.town.cells.find(c=>c.type==='diner').uid}); time('店の中',300,step);
  g.go('zukan'); time('図鑑',300,step); g.go('formation'); time('編成',300,step);
  st.party=['jinmenken','kappa','zashiki','hanako','bigfoot'];
  g.go('battle',{mode:'invasion',stageId:'5-4'}); const b=g.scene.battle; let n=0;
  while(!b.result && b.time<40){ g.scene.update(1/30); if(n++%6===0) autoPlay(b); }
  log('戦闘中のユニット '+b.units.length); g.scene.paused=true; time('戦闘（描画）',300,step); g.scene.paused=false;
  const t0=performance.now(); let u=0; while(!b.result && u<2000){ b.update(1/60); u++; } log('戦闘（計算だけ）　　　　'+((performance.now()-t0)/Math.max(1,u)).toFixed(3)+' ms/フレーム');
}
