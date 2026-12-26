// 「店の品物」（どの店で何を作るかの一覧）と、建てる画面・街の店の上の品物の絵の確認。
// 画像: tools/shot.sh <出力先> goods.js list|palette|map "&quiet=1"（立体は &view=3d と CHROME_GL="--use-angle=metal"）
import { BUILDINGS, shopOfItem } from '../../data/buildings.js';
import { IDKS } from '../../data/idk.js';
import { newCell } from '../../js/state.js';
import { production } from '../../js/townLogic.js';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.orbs=9999; st.town.bought=6; st.settings.townView=q.get('view')||'2d';
  // どの好物にも、作る店がある
  const none=IDKS.filter(y=>!shopOfItem(y.food)).map(y=>y.name); log('好物を作る店が無いIDK: '+(none.join('・')||'なし')); if(none.length) throw new Error('店が無い');
  let k=0; for(const id of ['diner','workshop','barber','greengrocer']){ if(st.town.cells.some(c=>c.type===id)) continue; const c=newCell(st,id,3+k*3,10,{product:BUILDINGS.find(b=>b.id===id).products[0]}); c.worker=null; st.town.cells.push(c); k++; }
  g.go('town'); for(let i=0;i<300&&g.scene.constructor.name==='Town3DScene'&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20)); for(let i=0;i<4;i++){ frames(10); await new Promise(r=>setTimeout(r,120)); }
  at('map');
  tap('店の品物'); frames(2); at('list');
  const diner=st.town.cells.find(c=>c.type==='diner'); const before=production(diner).id;
  tap('品物:soba'); frames(2); log('食堂の作るもの: '+before+' → '+production(diner).id); if(production(diner).id!=='soba') throw new Error('切り替わらない');
  at('list2'); tap('店の品物をとじる'); frames(2);
  tap('建てる'); frames(2); for(let i=0;i<2;i++){ tap('▶'); frames(1); } at('palette');
}
