// 食堂の中の絵: 短冊を無地に塗り直した絵（assets/interior/diner_clean.png）が使われているか。元の絵（diner.png）は残っているか。
// 画像: tools/shot.sh <出力先> diner.js inside "&quiet=1"
import { newCell } from '../../js/state.js';
import { BUILDING_BY_ID } from '../../data/buildings.js';
export default async function({g,frames,tap,at,log}){
  const Real=Date; const fake=new Real(2026,11,15,12,0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state;
  const c=newCell(st,'diner',5,8,{worker:'kappa',product:'azuki_rice'}); st.town.cells.push(c);
  const loaded=[]; const src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src'); Object.defineProperty(HTMLImageElement.prototype,'src',{ set(v){ loaded.push(String(v)); src.set.call(this,v); }, get(){ return src.get.call(this); } });
  g.go('interior',{uid:c.uid}); for(let i=0;i<60;i++){ frames(2); await new Promise(r=>setTimeout(r,20)); }
  const ok=async(p)=>(await fetch(p,{method:'HEAD'})).ok;
  log('食堂の中の絵の指定 '+BUILDING_BY_ID.diner.interiorImg+' / 読みこんだ絵 '+loaded.filter(s=>s.includes('interior/')).map(s=>s.split('/').pop()).join());
  log('塗り直した絵がある '+await ok('assets/interior/diner_clean.png')+' 元の絵も残っている '+await ok('assets/interior/diner.png'));
  at('inside');
}
