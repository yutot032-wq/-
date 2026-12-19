// 建物と置き物の画像の見え方: すべての種類を街に並べる
import { BUILDINGS } from '../../data/buildings.js';
import { newCell } from '../../js/state.js';
export default async function({g,frames,tap,at}){
  const Real=Date; const fake=new Real(2026,11,15,11,0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.town.bought=6; st.town.cells=[];
  BUILDINGS.forEach((b,i)=>st.town.cells.push(newCell(st,b.id,(i%6)*2,1+Math.floor(i/6)*2)));
  for(let x=0;x<12;x++) st.town.cells.push(newCell(st,'road',x,0));
  g.go('town'); frames(30); at('town'); tap('建てる'); frames(3); at('build');
}
