// 街づくり（追加仕様04）の重さの計測: 全部3段階・IDK100体・建物200個の街を、平面と立体で測る。建て替えなし（1段階）ともくらべる。
// 使い方: tools/perf.sh "cityperf.js&only=1" と "cityperf.js&only=3"（立体も測るときは CHROME_GL="--use-angle=metal" tools/perf.sh cityperf.js）
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { BUILDINGS, BUILDING_BY_ID } from '../../data/buildings.js';
import { canPlace, tickTown, townFacts, townSize } from '../../js/townLogic.js';
import { maxStage } from '../../js/city.js';
import { STAGES } from '../../data/stages.js';
import { newCell } from '../../js/state.js';
export default async function({g,ui,frames,tap,log}){
  const settle=async()=>{ for(let i=0;i<8;i++){ g.step(1/60); await new Promise(r=>setTimeout(r,60)); } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); g.state.battleTip=true;
  const st=g.state; st.orbs=1e6; st.requests={day:'',made:0,orbs:0,nextAt:Infinity,list:[]};
  const time=(label,n,fn)=>{ for(let i=0;i<20;i++) fn(); const t0=performance.now(); for(let i=0;i<n;i++) fn(); const v=(performance.now()-t0)/n; log(label.padEnd(26,'　')+v.toFixed(2)+' ms/フレーム'); return v; };
  const step=()=>g.step(1/60);
  for(let i=0;i<90;i++){ const base=IDKS[i%10]; const id='copy'+i; IDK_BY_ID[id]={...base,id,art:base.id,friend:'copy'+((i+10)%90)}; IDKS.push(IDK_BY_ID[id]); }
  const ids=IDKS.map(y=>y.id); for(const id of ids) st.idk[id]={count:1,level:30,form:1+(id.length%3)};
  for(const s of STAGES) st.invasion.cleared[s.id]=true; st.town.bought=22; st.humanRumor={count:3,day:'',ev:{}};
  const build=(stage)=>{
    st.town.cells=[]; const n=townSize(st);
    const put=(type,x,y,extra)=>{ const def=BUILDING_BY_ID[type]; if(!canPlace(st,def,x,y)) return null; const c=newCell(st,type,x,y,extra); st.town.cells.push(c); return c; };
    // 路線3本（駅を2つずつ線路でつなぐ）。道と交わる所は踏切になる
    for(let k=0;k<3;k++){ const y=n-4-k*14; put('station',0,y-1,{worker:ids[97+k]}); put('station',33,y-1); for(let x=3;x<33;x++) put('rail',x,y); }
    for(let y=6;y<n;y+=7) for(let x=0;x<n;x++) put('road',x,y); for(let x=6;x<n;x+=9) for(let y=0;y<n;y++) put('road',x,y);
    for(let x=20;x<26;x++) for(let y=20;y<23;y++) put('pond',x,y);
    const shops=BUILDINGS.filter(b=>b.kind==='shop'&&!b.unique&&b.id!=='station'); const houses=['house','old_house','laundry']; let hi=0, si=0, count=6;
    const spots=[]; for(let y=0;y+3<=n-3;y+=7) for(let x=0;x+3<n;x+=3){ if(x%9>=6-2&&x%9<=6) continue; spots.push([x,y],[x,y+3]); }
    for(const [x,y] of spots){ if(count>=200) break; let c=null;
      if(hi<34){ c=put(houses[hi%3],x,y); if(c){ ids.slice(hi*3,hi*3+3).forEach(id=>c.residents.push({id,movedIn:Date.now()-9e8,gifts:['plant']})); hi++; } }
      else if(si<94){ const def=shops[si%shops.length]; c=put(def.id,x,y,{worker:ids[si],stock:3,product:def.products[0]||null}); if(c) si++; }
      else { c=put(['tree','lamp','bench','grass','park','swing'][count%6],x,y); }
      if(c) count++; }
    let up=0; if(stage>1) for(const c of st.town.cells){ const m=Math.min(stage,maxStage(c)); if(m>1){ c.stage=m; up++; } }
    const f=townFacts(st);
    log(`--- ${stage}段階の街: 土地${n}×${n} IDK ${Object.keys(st.idk).length}体 建物・置き物 ${count}個（家${hi}・店と施設${si+6}）建て替えた数 ${up} にんげん度 ${f.human.total ?? f.human.score}（段階${f.city}）`);
  };
  const out={};
  const only=Number(new URLSearchParams(location.search).get('only')||0); // 記録が長いと途中で切れるので、段階ごとに分けて測れる（tools/perf.sh "cityperf.js&only=3"）
  for(const stage of only?[only]:[1,3]){
    build(stage);
    st.settings.townView='2d'; g.go('town'); frames(120); await settle();
    log('路線 '+g.scene.lines.length+'本 電車 '+g.scene.trains.length+'本 踏切 '+g.scene.crossings.length+' 歩いている住民 '+Object.values(g.scene.walkers).filter(w=>!w.inside||w.moving).length+'/'+Object.keys(g.scene.walkers).length);
    out['2d'+stage]=time('平面の街（全体）',300,step);
    { const t0=performance.now(); for(let i=0;i<20;i++){ g.scene.tick=1; g.scene.update(0); } log('1秒ごとの計算（生産・行き先・通勤・効果）'.padEnd(26,'　')+((performance.now()-t0)/20).toFixed(2)+' ms/回'); }
    { const t0=performance.now(); for(let i=0;i<10;i++){ g.scene.rev++; g.scene.runTrain(0); } log('路線と踏切を作り直す'.padEnd(26,'　')+((performance.now()-t0)/10).toFixed(2)+' ms/回'); }
    g.scene.showFx=true; time('平面の街（効果を見る）',200,step); g.scene.showFx=false;
    st.settings.townView='3d'; g.go('town');
    for(let i=0;i<300&&g.scene.constructor.name==='Town3DScene'&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20));
    if(g.scene.constructor.name!=='Town3DScene'||!g.scene.view){ log('立体の街: この環境では出せない（CHROME_GL="--use-angle=metal" をつけて測る）'); continue; }
    frames(60); await settle();
    { const t0=performance.now(); for(let i=0;i<5;i++){ g.scene.built=''; g.scene.rebuild(); } log('立体の街を組み立てる'.padEnd(26,'　')+((performance.now()-t0)/5).toFixed(1)+' ms/回'); }
    const info=g.scene.view.renderer.info; step();
    out['3d'+stage]=time('立体の街（全体）',300,step);
    log('　描く回数 '+info.render.calls+' 三角形 '+info.render.triangles);
    g.scene.view.cam.dist=18; await settle(); time('立体の街（寄る）',300,step);
  }
  { const t0=performance.now(); tickTown(st, Date.now()+86400000); log('24時間ぶんの生産をまとめて計算'.padEnd(26,'　')+(performance.now()-t0).toFixed(1)+' ms'); }
  if(!only) log('まとめ: 平面 '+out['2d1'].toFixed(2)+' → '+out['2d3'].toFixed(2)+' ms'+(out['3d1']?' / 立体 '+out['3d1'].toFixed(2)+' → '+out['3d3'].toFixed(2)+' ms（1段階 → 全部3段階）':''));
}
