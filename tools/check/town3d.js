// 立体の街の確認。全部の建物を並べた街を作り、視点・建てる・回す・動かす・撤去・受け取り・土地の購入を確かめる。
// ?h=時刻（既定12） ?yaw=向き（度） ?pitch=傾き（度） ?dist=距離 ?q=light で画質「軽い」
import { BUILDINGS, BUILDING_BY_ID } from '../../data/buildings.js';
import { newCell } from '../../js/state.js';
import { canPlace, moveIn, townSize } from '../../js/townLogic.js';
export default async function({g,frames,tap,at,q,log}){
  const Real=Date; const fake=new Real(2026,11,15,Number(q.get('h')||12),0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.orbs=99999; for(const id of ['zashiki','ittan','hanako','kuchisake','tsuchinoko','chupacabra','bigfoot','nessie']) st.idk[id]={count:1,level:5,form:1};
  if(st.settings.townView!=='3d') throw new Error('最初の設定が立体になっていない');
  if(q.get('q')) st.settings.quality3d=q.get('q');
  // 全部の建物を並べた街（32×32マス。店が33軒に増えたので、5段に並べる）
  st.town.bought=10; st.town.cells=[]; const n=townSize(st);
  const put=(type,x,y,extra)=>{ if(!canPlace(st,BUILDING_BY_ID[type],x,y)) return null; const c=newCell(st,type,x,y,extra); st.town.cells.push(c); return c; };
  for(let x=0;x<n;x++){ put('road',x,5); put('road',x,11); put('road',x,17); put('road',x,23); if(x>1&&x<n-2) put('rail',x,n-2); }
  for(let y=0;y<n-2;y++) put('road',11,y);
  for(const [x,y] of [[27,24],[28,24],[29,24],[27,25],[28,25],[29,25],[28,26]]) put('pond',x,y);
  for(const [x,y] of [[22,24],[23,24],[22,25],[23,25]]) put('soil',x,y);
  const rows=[2,8,14,20,26]; let ri=0, cx=0;
  for(const b of BUILDINGS){ if(b.kind==='ground') continue; const s=b.size||1; let placed=null;
    for(let tries=0;tries<60&&!placed;tries++){ const y=rows[ri]+ (s===1?2:3-s) + (s===4?-1:0); if(cx+s>n){ cx=0; ri++; if(ri>=rows.length) break; continue; } if(cx<=11&&cx+s>11){ cx=12; continue; } placed=put(b.id,cx,Math.max(0,y),{product:b.products?b.products[0]:null}); cx+=s+(s===1?0:1); }
    if(!placed) log('置けなかった: '+b.id); }
  const ids=Object.keys(st.idk); let k=0;
  for(const c of st.town.cells){ const d=BUILDING_BY_ID[c.type]; if(d.kind==='house') for(let i=0;i<2&&k<ids.length;i++) moveIn(st,c,ids[k++]); }
  k=0; for(const c of st.town.cells){ const d=BUILDING_BY_ID[c.type]; if(d.kind==='shop'&&k<ids.length){ c.worker=ids[k++]; if(d.products&&d.products.length) c.stock=3; } }
  g.go('town'); if(g.scene.constructor.name!=='Town3DScene') throw new Error('立体の街が開かない');
  const sc=g.scene; for(let i=0;i<200 && !sc.view;i++) await new Promise(r=>setTimeout(r,20));
  if(!sc.view) throw new Error('立体の表示が始まらない');
  const c=sc.view.cam; c.dist=Number(q.get('dist')||60); if(q.get('yaw')) c.yaw=Number(q.get('yaw'))*Math.PI/180; if(q.get('pitch')) c.pitch=Number(q.get('pitch'))*Math.PI/180; c.x=Number(q.get('x')||0); c.z=Number(q.get('z')||0); /* 街は自分の家の近くから始まるので、ここでは街のまんなかから全体を見る */
  frames(120); await new Promise(r=>setTimeout(r,500)); frames(30);
  log('描画 '+JSON.stringify(sc.view.info())+' 見えている住民 '+sc.view.sprites.size+' 電車 '+(sc.train&&sc.train.path?'走っている':'なし'));
  at('view');
  // タップでえらぶ → 回す → 移動 → 撤去
  const scr=(gx,gy,h=0.3)=>sc.view.project(gx-n/2,h,gy-n/2,1280,720);
  // 並べた建物が増えると、手前の大きな建物に隠れる家もあるので、隠れていない家をさがしてタップする
  let house=null, p=null; for(const c of st.town.cells.filter(c=>['house','old_house','laundry'].includes(c.type))){ p=scr(c.x+1,c.y+1,0.6); sc.selected=null; sc.onTap(p.x,p.y); frames(2); if(sc.selected===c){ house=c; break; } }
  if(!house) throw new Error('家をタップしてもえらべない: '+(sc.selected&&sc.selected.type));
  tap('回す'); if(house.rot!==1) throw new Error('回せない'); frames(3); at('rotated');
  // 空いている2×2の場所をさがして、そこへ動かす（並べた建物が増えても動くように）
  let fx=16, fy=20; out: for(let y=n-3;y>=0;y--) for(let x=2;x<n-3;x++) if(canPlace(st,BUILDING_BY_ID.house,x,y,house)&&canPlace(st,BUILDING_BY_ID.house,x,y)){ fx=x; fy=y; break out; }
  tap('移動'); p=scr(fx+0.5,fy+0.5,0); sc.onTap(p.x,p.y); frames(3); if(house.x!==fx||house.y!==fy) throw new Error('移動できない '+house.x+','+house.y); log('移動 OK');
  p=scr(house.x+1,house.y+1,0.6); sc.onTap(p.x,p.y); frames(2); tap('撤去'); frames(1); if(sc.confirmRemove) tap('撤去する'); if(st.town.cells.includes(house)) throw new Error('撤去できない'); log('撤去 OK');
  // 建てる: 置けない場所（道の上）は赤、置ける場所は緑で置ける
  tap('建てる'); sc.buildType='tree'; frames(2); p=scr(11.5,5.5,0); sc.onTap(p.x,p.y); frames(2); const before=st.town.cells.length;
  p=scr(fx+0.5,fy+0.5,0); sc.onHover(p.x,p.y); frames(2); at('build'); sc.onTap(p.x,p.y); frames(2); if(st.town.cells.length!==before+1) throw new Error('建てられない'); tap('おわる'); log('建てる OK');
  // たまった品物を受け取る、土地を買う
  const shop=st.town.cells.find(c=>c.stock>0); frames(2); const lab='受け取る:'+shop.type; if(!window.__ui.tapLabel(lab)) throw new Error('品物のアイコンが無い'); frames(1); if(shop.stock) throw new Error('受け取れない'); log('受け取り OK');
  tap('土地を買う'); frames(5); if(townSize(st)!==n+2) throw new Error('土地が広がらない'); log('土地 '+townSize(st)+' OK');
  // 中に入る → 街へ戻る
  const any=st.town.cells.find(c=>c.type==='greengrocer'); p=scr(any.x+1,any.y+1,0.6); sc.onTap(p.x,p.y); frames(2); tap('中に入る'); frames(3); if(g.scene.constructor.name!=='InteriorScene') throw new Error('中に入れない'); tap('街へ'); frames(3);
  if(g.scene.constructor.name!=='Town3DScene') throw new Error('立体の街へ戻らない');
  // 平面への切り替え
  g.go('settings'); frames(2); tap('街の表示:平面'); g.go('town'); frames(3); if(g.scene.constructor.name!=='TownScene') throw new Error('平面にならない');
  log('OK end');
}
