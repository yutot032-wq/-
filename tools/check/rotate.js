// 建物の向き（置く前に決める・置いたあと回す・1マスの物も回せる）と、入口で住民が揺れないことを見る。
// 止める場所: build / selected
import { newCell } from '../../js/state.js';
import { cellAt, doorOf } from '../../js/townLogic.js';
export default async function({g,ui,frames,tap,at,log}){
  const Real=Date; const fake=new Real(2026,11,15,23,30,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.orbs=99999; st.town.bought=3; st.settings.townView='2d'; // 向きの決まりは平面の街で確かめる（立体は town3d.js）
  tap('街'); frames(20);
  const sc=()=>g.scene; const tapCell=(x,y)=>{ const p=sc().toScreen(x+0.5,y+0.5); frames(1); if(!ui.tap(p.x,p.y)) sc().onTap(p.x,p.y); frames(1); };
  // 1. 置く前に向きを決める
  tap('建てる'); tap('▶'); tap('▶'); tap('建物:old_house'); frames(1);
  tap('向き'); tap('向き'); frames(2); at('build');
  tapCell(1,14); const h=cellAt(st,1,14); log('奥向きで置けた '+(h&&h.rot===2));
  tap('向き'); tapCell(5,14); log('左向きで置けた '+(cellAt(st,5,14)?.rot===3));
  tap('おわる');
  // 2. 置いたあと回す（1マスの物も）
  tapCell(1,14); tap('回す'); log('回す → '+h.rot); frames(2); at('selected');
  tap('移動'); frames(1); tap('向き'); log('移動中に回す → '+h.rot); tap('やめる');
  const one=st.town.cells.find(c=>c.type==='tree'); if(one){ tapCell(one.x,one.y); log('1マスの物にも「回す」 '+ui.labels().includes('回す')); tap('とじる'); }
  // 3. 入口で揺れない: 4つの向きの家へ、夜に帰らせる
  let bad=0;
  for(let rot=0;rot<4;rot++){
    const c=newCell(st,'house',8+rot*4,14,{rot,residents:[{id:'kappa',movedIn:fake,gifts:[]}]});
    for(const o of st.town.cells) o.residents=o.residents.filter(r=>o===c||r.id!==c.residents[0].id);
    st.town.cells.push(c); const s=sc(); s.rev++; s.tick=1; s.update(0.016);
    const w=s.walkers[c.residents[0].id]; w.x=2; w.y=2; s.tick=1;
    let flips=0, last=0, arrived=-1;
    for(let i=0;i<3000;i++){ const px=w.x, py=w.y; s.update(1/60); const d=Math.sign(w.x-px)||Math.sign(w.y-py); if(d&&last&&d!==last&&Math.abs(w.x-px)+Math.abs(w.y-py)>0) flips++; if(d) last=d; if(!w.moving&&w.dest===c){ arrived=i; break; } }
    const door=doorOf(c);
    const ok=arrived>=0&&flips<12&&w.inside; if(!ok) bad++;
    log(`向き${rot}: 着いた ${arrived>=0?(arrived/60).toFixed(1)+'秒':'着かない'} 向きの切り替え ${flips}回 中に入った ${!!w.inside&&!w.moving} 入口からの距離 ${Math.hypot(w.x-door.x,w.y-door.y).toFixed(2)}`);
  }
  if(bad) throw new Error('入口で揺れる・着かない: '+bad);
}
