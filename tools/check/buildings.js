// 建物と置き物の見え方: すべての種類を街に並べる。?h=時刻（既定は11時）で昼・夕・夜を切り替える。
import { BUILDINGS } from '../../data/buildings.js';
import { newCell } from '../../js/state.js';
import { canPlace, moveIn } from '../../js/townLogic.js';
export default async function({g,frames,tap,at,q}){
  const Real=Date; const fake=new Real(2026,11,15,Number(q.get('h')||11),0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.town.bought=6; st.town.cells=[]; st.invasion.cleared={}; const n=24;
  for(let x=0;x<n;x++){ st.town.cells.push(newCell(st,'road',x,11)); if(x>2&&x<20) st.town.cells.push(newCell(st,'rail',x,22)); }
  for(let y=12;y<22;y++) st.town.cells.push(newCell(st,'road',12,y));
  for(const [x,y] of [[20,14],[21,14],[20,15],[21,15],[22,15],[21,16]]) st.town.cells.push(newCell(st,'pond',x,y));
  for(const [x,y] of [[15,18],[16,18],[15,19]]) st.town.cells.push(newCell(st,'soil',x,y));
  // 残りを、空いている所へ順に詰めて置く
  let i=0; for(const b of BUILDINGS){ if(b.kind==='ground') continue; let done=false; for(let y=0;y<n&&!done;y++) for(let x=0;x<n&&!done;x++){ if(canPlace(st,b,x,y) && (y+b.size<=11||y>=12) && !(x<=12&&x+b.size>12&&y>=11) && (x%(b.size+1)===0) && (y%5===0||y===13||y===17)){ st.town.cells.push(newCell(st,b.id,x,y)); done=true; } } }
  // 家に住ませ、店で働かせる（夜の窓の明かりを見るため）
  const house=st.town.cells.find(c=>c.type==='house'); moveIn(st,house,'kappa'); st.town.cells.find(c=>c.type==='candy_shop').worker='kappa'; st.town.cells.find(c=>c.type==='workshop').worker='jinmenken'; moveIn(st,st.town.cells.find(c=>c.type==='old_house'),'jinmenken');
  g.go('town'); frames(60); g.scene.showAll(); frames(2); /* 街は自分の家の近くから始まるので、ここでは全体を見る */ at('town'); g.scene.onZoom(2.0,640,140); frames(30); at('zoom'); tap('建てる'); frames(3); at('build');
}
