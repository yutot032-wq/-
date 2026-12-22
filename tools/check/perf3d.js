// 立体の街の速さ: IDK100体・建物200個（模型のある家・八百屋・銭湯・木・街灯・ベンチだけ）で、1フレームの時間を測る。
// 使い方: CHROME_GL="--use-angle=metal" tools/check.sh perf3d.js   （?stop=big で画像用に止まる）
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { BUILDING_BY_ID } from '../../data/buildings.js';
import { canPlace, townSize } from '../../js/townLogic.js';
import { STAGES } from '../../data/stages.js';
import { newCell } from '../../js/state.js';
export default async function({g,frames,tap,at,q,log}){
  const Real=Date; const fake=new Real(2026,11,15,Number(q.get('h')||15),0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state;
  const open=async(real)=>{ st.settings.townView='3d'; st.settings.town3dReal=real; g.go('town'); for(let i=0;i<200 && !g.scene.view && !g.scene.error;i++) await new Promise(r=>setTimeout(r,20)); if(g.scene.error) throw new Error(g.scene.error); frames(60); await new Promise(r=>setTimeout(r,300)); frames(30); };
  const time=(label,n)=>{ const v=g.scene.view; const ctx=document.getElementById('game').getContext('2d'); const one=()=>{ g.step(1/60); v.finish(); ctx.getImageData(0,0,1,1); }; for(let i=0;i<20;i++) one(); const t0=performance.now(); for(let i=0;i<n;i++) one(); const ms=(performance.now()-t0)/n; const inf=v.info(); log(label.padEnd(20,'　')+ms.toFixed(2)+' ms/フレーム（描く回数 '+inf.calls+'・三角形 '+inf.triangles+'・見えている住民 '+v.sprites.size+'）'); };
  await open(false); time('試作の街（12×12）',200);
  // IDKは10体しかいないので、同じ中身の写しを90体ぶん足して100体にする
  for(let i=0;i<90;i++){ const base=IDKS[i%10]; const id='copy'+i; IDK_BY_ID[id]={...base,id,art:base.id,friend:'copy'+((i+10)%90)}; IDKS.push(IDK_BY_ID[id]); }
  const ids=IDKS.map(y=>y.id); for(const id of ids) st.idk[id]={count:1,level:30,form:1};
  for(const s of STAGES) st.invasion.cleared[s.id]=true; st.town.bought=12; st.town.cells=[]; const n=townSize(st);
  const put=(type,x,y,extra)=>{ if(!canPlace(st,BUILDING_BY_ID[type],x,y)) return null; const c=newCell(st,type,x,y,extra); st.town.cells.push(c); return c; };
  for(let y=6;y<n;y+=7) for(let x=0;x<n;x++) put('road',x,y); for(let x=6;x<n;x+=9) for(let y=0;y<n;y++) put('road',x,y);
  for(let x=20;x<26;x++) for(let y=20;y<23;y++) put('pond',x,y);
  let hi=0, si=0, count=0; const spots=[]; for(let y=0;y+3<=n-3;y+=7) for(let x=0;x+3<n;x+=3){ if(x%9>=4&&x%9<=6) continue; spots.push([x,y],[x,y+3]); }
  for(const [x,y] of spots){ if(count>=200) break; let c=null;
    if(hi<34){ c=put('house',x,y); if(c){ ids.slice(hi*3,hi*3+3).forEach(id=>c.residents.push({id,movedIn:Date.now(),gifts:[]})); hi++; } }
    else if(si<66){ const type=si%3===2?'bathhouse':'greengrocer'; c=put(type,x,y,{worker:ids[si]}); if(c) si++; }
    else c=put(['tree','lamp','bench'][count%3],x,y);
    if(c) count++; }
  log(`大きな街: 土地${n}×${n}マス IDK ${ids.length}体 建物・置き物 ${count}個（家${hi}・店${si}）地面 ${st.town.cells.length-count}個`);
  await open(true); time('大きな街（全体）',200); at('big');
  g.scene.view.cam.dist=18; g.scene.view.cam.pitch=0.35; time('大きな街（近く・低い目線）',200); at('bigLow');
  { const R=Date; const f2=new Real(2026,11,15,22,0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(f2); } static now(){ return f2; } }; g.scene.tick=1; frames(5); time('大きな街（夜）',200); }
  log('OK end');
}
