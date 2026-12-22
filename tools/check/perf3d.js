// 立体の街の速さ: IDK100体・建物200個（全部の種類を順に並べる）で、1フレームの時間を測る。
// 使い方: tools/perf3d.sh （PCとスマホの大きさ、画質ふつう・軽いで測る）
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { BUILDINGS, BUILDING_BY_ID } from '../../data/buildings.js';
import { canPlace, townSize } from '../../js/townLogic.js';
import { STAGES } from '../../data/stages.js';
import { newCell } from '../../js/state.js';
export default async function({g,frames,tap,at,q,log}){
  const Real=Date; const setH=(h)=>{ const f=new Real(2026,11,15,h,0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(f); } static now(){ return f; } }; }; setH(Number(q.get('h')||15));
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.settings.townView='3d';
  const open=async(quality)=>{ st.settings.quality3d=quality; g.go('settings'); g.go('town'); for(let i=0;i<300 && !g.scene.view;i++) await new Promise(r=>setTimeout(r,20)); if(!g.scene.view) throw new Error('立体の表示が始まらない'); frames(60); await new Promise(r=>setTimeout(r,400)); frames(30); };
  const ctx=document.getElementById('game').getContext('2d');
  const time=(label,n=150)=>{ const v=g.scene.view; const one=()=>{ g.step(1/60); v.finish(); ctx.getImageData(0,0,1,1); }; for(let i=0;i<20;i++) one(); const t0=performance.now(); for(let i=0;i<n;i++) one(); const ms=(performance.now()-t0)/n; const inf=v.info(); log(label.padEnd(16,'　')+ms.toFixed(2)+' ms/フレーム（描く回数 '+inf.calls+'・三角形 '+inf.triangles+'・見えている住民 '+v.sprites.size+'）'); };
  // IDKは10体しかいないので、同じ中身の写しを90体ぶん足して100体にする
  for(let i=0;i<90;i++){ const base=IDKS[i%10]; const id='copy'+i; IDK_BY_ID[id]={...base,id,art:base.id,friend:'copy'+((i+10)%90)}; IDKS.push(IDK_BY_ID[id]); }
  const ids=IDKS.map(y=>y.id); for(const id of ids) st.idk[id]={count:1,level:30,form:1+(id.length%3)};
  for(const s of STAGES) st.invasion.cleared[s.id]=true; st.town.bought=14; st.town.cells=[]; const n=townSize(st);
  const put=(type,x,y,extra)=>{ if(!canPlace(st,BUILDING_BY_ID[type],x,y)) return null; const c=newCell(st,type,x,y,extra); st.town.cells.push(c); return c; };
  for(let y=5;y<n;y+=6) for(let x=0;x<n;x++) put('road',x,y); for(let x=5;x<n;x+=10) for(let y=0;y<n;y++) put('road',x,y);
  for(let x=10;x<50;x++) put('rail',x,n-1); for(let x=20;x<26;x++) for(let y=20;y<23;y++) put('pond',x,y);
  const shops=BUILDINGS.filter(b=>b.kind==='shop'&&!b.unique); const houses=['house','old_house','laundry']; const deco=BUILDINGS.filter(b=>b.kind==='deco').map(b=>b.id);
  let hi=0, si=0, count=0;
  for(let y=0;y+5<=n-1&&count<200;y+=6){ let x=0; while(x+4<=n&&count<200){ const k=hi<34?0:si<100?1:2;
      const type=k===0?houses[hi%3]:k===1?shops[si%shops.length].id:deco[count%deco.length]; const def=BUILDING_BY_ID[type]; const s=def.size||1;
      const col=Math.floor(x/10)*10+5; if(x<=col&&x+s>col){ x=col+1; continue; }
      const extra=k===0?{}:k===1?{worker:ids[si%ids.length],stock:si%4===0?2:0,product:def.products[0]||null}:{};
      const c=put(type,x,y+5-s,extra); if(c){ count++; if(k===0){ ids.slice(hi*3,hi*3+3).forEach(id=>c.residents.push({id,movedIn:Date.now(),gifts:[]})); hi++; } else if(k===1) si++; }
      x+=s+(s>1?1:0); } }
  log(`街: 土地${n}×${n}マス IDK ${ids.length}体 建物・置き物 ${count}個（家${hi}・店と施設${si}）地面 ${st.town.cells.length-count}個 画面 ${innerWidth}×${innerHeight}`);
  for(const quality of ['normal','light']){ const name=quality==='normal'?'ふつう':'軽い';
    setH(15); await open(quality); if(quality==='normal') at('big');
    time(name+'・全体'); g.scene.view.cam.dist=18; g.scene.view.cam.pitch=0.3; time(name+'・近く低い目線');
    setH(22); g.scene.tick=1; frames(5); time(name+'・夜'); }
  { const t0=performance.now(); for(let i=0;i<20;i++){ g.scene.tick=1; g.scene.update(0); } log('1秒ごとの計算（生産・行き先・道さがし）'.padEnd(16,'　')+((performance.now()-t0)/20).toFixed(2)+' ms/回'); }
  log('OK end');
}
