// 立体の模型を1つだけ出して見る。?type=建物のid ?yaw=向き（度。0が正面） ?pitch=傾き（度） ?dist=距離 ?h=時刻
// 例: CHROME_GL="--use-angle=metal" tools/shot.sh <出力先> model3d.js view "&quiet=1&type=butcher&yaw=20&pitch=18" 1280,720 butcher
import { BUILDING_BY_ID } from '../../data/buildings.js';
import { newCell } from '../../js/state.js';
export default async function({g,frames,tap,at,q,log}){
  const Real=Date; const fake=new Real(2026,11,15,Number(q.get('h')||12),0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state, type=q.get('type')||'house', def=BUILDING_BY_ID[type], s=def.size||1;
  st.town.cells=[]; const x=6-Math.floor(s/2), y=6-Math.floor(s/2);
  const c=newCell(st,type,x,y); if(def.kind==='shop') c.worker='jinmenken'; if(def.kind==='house') c.residents.push({id:'kappa',movedIn:Date.now(),gifts:[]});
  st.town.cells.push(c); for(let i=0;i<12;i++) st.town.cells.push(newCell(st,'road',i,y+s));
  if(q.get('idk')!=='0'){ st.idk.zashiki={count:1,level:1,form:1}; }
  st.settings.townView='3d'; st.settings.town3dReal=true; g.go('town');
  for(let i=0;i<200 && !g.scene.view && !g.scene.error;i++) await new Promise(r=>setTimeout(r,20));
  if(g.scene.error) throw new Error(g.scene.error);
  const cam=g.scene.view.cam; cam.x=x+s/2-6; cam.z=y+s/2-6+0.2; cam.yaw=Number(q.get('yaw')||20)*Math.PI/180; cam.pitch=Number(q.get('pitch')||18)*Math.PI/180; cam.dist=Number(q.get('dist')||(3.5+s*2.2));
  frames(30); await new Promise(r=>setTimeout(r,400)); frames(10);
  log('三角形 '+g.scene.view.info().triangles);
  at('view'); log('OK end');
}
