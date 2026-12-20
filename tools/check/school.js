// 学校・牧場の小屋の中と、家で寝ているIDKの見え方。?h=時刻（既定は15時＝自由時間）
import { newCell } from '../../js/state.js';
import { moveIn } from '../../js/townLogic.js';
export default async function({g,frames,tap,at,q,log}){
  const Real=Date; const fake=new Real(2026,11,15,Number(q.get('h')||15),0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.town.bought=4;
  const school=newCell(st,'school',14,14); st.town.cells.push(school);
  const house=st.town.cells.find(c=>c.type==='house');
  g.go('interior',{uid:school.uid}); frames(30); at('school'); log('school guests '+g.scene.guests.length);
  g.go('interior',{uid:house.uid}); frames(30); at('sleep');
  log('OK end');
}
