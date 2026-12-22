// 立体の街の確認。?h=時刻（既定12） ?yaw=向き（度） ?pitch=傾き（度） ?dist=距離 ?real=1 で自分の街
export default async function({g,frames,tap,at,q,log}){
  const Real=Date; const fake=new Real(2026,11,15,Number(q.get('h')||12),0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; for(const id of ['zashiki','ittan','hanako','kuchisake','tsuchinoko','chupacabra','bigfoot','nessie']) st.idk[id]={count:1,level:5,form:1};
  g.go('settings'); frames(2); tap('街の表示:立体'); if(q.get('real')) st.settings.town3dReal=true;
  g.go('town'); if(g.scene.constructor.name!=='Town3DScene') throw new Error('立体の街が開かない');
  for(let i=0;i<200 && !g.scene.view && !g.scene.error;i++) await new Promise(r=>setTimeout(r,20));
  if(g.scene.error) throw new Error(g.scene.error);
  const c=g.scene.view.cam; if(q.get('yaw')) c.yaw=Number(q.get('yaw'))*Math.PI/180; if(q.get('pitch')) c.pitch=Number(q.get('pitch'))*Math.PI/180; if(q.get('dist')) c.dist=Number(q.get('dist'));
  frames(90); await new Promise(r=>setTimeout(r,300)); frames(30);
  log('描画 '+JSON.stringify(g.scene.view.info())+' 歩いている住民 '+g.scene.view.sprites.size);
  at('view');
  tap('90度回す'); frames(40); { const sc=g.scene, n=12, c=sc.game.state.town.cells.find(c=>c.type==='bathhouse'); const p=sc.view.project(c.x+1.5-n/2,0.6,c.y+1.5-n/2,1280,720); sc.onTap(p.x,p.y); frames(2); log('タップ '+(sc.picked?sc.picked.type:'なし')); if(!sc.picked||sc.picked.type!=='bathhouse') throw new Error('銭湯をタップしても名前が出ない'); } at('pick');
  tap('視点を戻す'); frames(40); tap('平面にもどす'); frames(3); if(g.scene.constructor.name!=='TownScene') throw new Error('平面にもどらない');
  log('OK end');
}
