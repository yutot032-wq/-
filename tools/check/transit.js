// D. 交通: 路線（駅を2つ以上つなぐ。3本まで・色分け）、通勤（遠い住民は駅まで歩いて電車に乗る）、踏切（電車が来ると待つ）、朝夕の行列、路線の無い街の電車、重さ。
// 画像: tools/shot.sh <出力先> transit.js <止める場所> "&quiet=1&h=8"（town / crossing）。立体は "&view=3d"
import { CITY } from '../../data/city.js';
import { buildLines, findCrossings, isRush, planCommute } from '../../js/transit.js';
import { moveIn, assignWorker, townFacts } from '../../js/townLogic.js';
import { loadState, newCell, newState } from '../../js/state.js';
import { IDKS } from '../../data/idk.js';
import { STAGES } from '../../data/stages.js';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  const Real=Date; let fake=new Real(2026,11,15,Number(q.get('h')||8),50,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true; st.settings.townView=q.get('view')||'2d'; st.orbs=99999;
  st.requests={day:'',made:0,orbs:0,nextAt:Infinity,list:[]}; for(const s of STAGES) st.invasion.cleared[s.id]=true; st.town.bought=6; for(const y of IDKS) st.idk[y.id]={count:1,level:5,form:1};
  st.town.cells=[]; const put=(t,x,y,e={})=>{ const c=newCell(st,t,x,y,e); st.town.cells.push(c); return c; };
  // 1. 駅が1つだけ: 路線にはならない（今までどおり、線路の端から端まで電車が走る）
  const s1=put('station',2,10,{worker:'suit_gaikotsu'}); for(let x=5;x<30;x++) put('rail',x,11);
  log('駅1つ: 路線 '+buildLines(st).length+'本');
  // 2. 駅を2つつなぐと、路線になる
  const s2=put('station',30,10,{worker:'turbo_baba'}); let L=buildLines(st); log('駅2つ: '+L.map(l=>l.name+'（'+l.color+'）長さ'+l.path.length+' 駅'+l.stops.length).join(' '));
  const s3=put('station',16,12,{worker:'nessie'}); L=buildLines(st); log('途中に駅を足す: 駅 '+L[0].stops.length+'つ（位置 '+L[0].stops.map(s=>s.pos).join('/')+'）');
  // 路線は3本まで、色で分ける
  for(let k=0;k<3;k++){ put('station',2,20+k*6); put('station',14,20+k*6); for(let x=5;x<14;x++) put('rail',x,21+k*6); }
  L=buildLines(st); log('駅をさらにつなぐ: 路線 '+L.length+'本（上限'+CITY.transit.maxLines+'）'+L.map(l=>l.name).join('・')+' 色 '+L.map(l=>l.color).join(' '));
  st.town.cells=st.town.cells.filter(c=>c.y<20);
  // 3. 通勤: 家から職場まで12マス以上なら電車
  for(let x=0;x<36;x++){ put('road',x,14); put('road',x,9); } put('road',10,10); put('road',10,12); // 道が線路をまたぐ → 踏切
  const home=put('house',3,15), work=put('butcher',31,15), nearShop=put('greengrocer',6,15);
  moveIn(st,home,'kappa'); moveIn(st,home,'zashiki'); assignWorker(st,work,'kappa',fake); assignWorker(st,nearShop,'zashiki',fake);
  L=buildLines(st); log('通勤の計画: 河童（家→肉屋 '+(31-3)+'マス）'+JSON.stringify(planCommute(L,4,17,32,17))+' / 座敷わらし（家→八百屋 3マス）'+planCommute(L,4,17,7,17));
  log('踏切 '+JSON.stringify(findCrossings(st)));
  // 街の画面で、朝9時の出勤を見る
  tap('街'); for(let i=0;i<300&&g.scene.constructor.name==='Town3DScene'&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20)); frames(10);
  const sc=g.scene; const w=()=>sc.walkers.kappa; sc.tick=1; sc.update(0);
  log('朝8時50分: 河童は '+w().act+' 路線 '+sc.lines.length+'本 電車 '+sc.trains.length+'本 ラッシュ '+isRush(new Date())+' 行列 '+sc.stationQueues(new Date()).map(q2=>q2.spots.length).join());
  fake=new Real(2026,11,15,9,0,30).getTime(); const log2=[]; let rode=false, waited=0, t=0;
  for(let i=0;i<60*90&&!(w().act==='work'&&!w().moving&&w().inside&&!w().riding&&!w().commute);i++){ sc.update(1/30); t+=1/30; const ph=w().commute?w().commute.phase:(w().moving?'歩く':'着いた'); if(log2[log2.length-1]!==ph) log2.push(ph); if(w().riding) rode=true; if(i%30===0) frames(1); if(stop==='town'&&w().commute&&w().commute.phase==='wait'&&i>40){ frames(2); at('town'); } }
  log('河童の出勤: '+log2.join(' → ')+'（'+Math.round(t)+'秒）電車に乗った '+rode+' 職場に着いた '+(Math.abs(w().x-32)<2.5));
  const z=sc.walkers.zashiki; log('座敷わらし（近い）は歩く: 電車に乗っていない '+(!z.commute&&!z.riding));
  // 4. 踏切: 電車が来ると、遮断機が下りて、住民が待つ
  const c=sc.crossings[0]; const tr=sc.trains[0]; tr.pos=c.x-5+0.5-0.5; tr.dir=1; tr.dwell=0; tr.stop=-1; sc.walkers.zashiki.x=c.x+0.5; sc.walkers.zashiki.y=c.y-0.9; Object.assign(sc.walkers.zashiki,{tx:c.x+0.5,ty:c.y+2.5,goal:null,field:null,near:true,inside:false,dest:{x:c.x,y:c.y+2}});
  let down=0, held=0, y0=sc.walkers.zashiki.y; for(let i=0;i<90;i++){ const wz=sc.walkers.zashiki; const before=wz.y; sc.runTrain(1/30); if(sc.downs.includes(c)){ down++; } /* 住民を1歩動かす */ const savedPlan=sc.tick; sc.tick=-99; sc.update(1/30); sc.tick=savedPlan; if(sc.downs.includes(c)&&Math.abs(wz.y-before)<1e-6&&Math.abs(wz.y-(c.y+0.5))>0.5) held++; if(stop==='crossing'&&down===8){ frames(1); at('crossing'); } }
  log('踏切: 遮断機が下りていたコマ '+down+' / そのあいだ住民が待っていたコマ '+held+' / 通ったあとは渡る '+(sc.walkers.zashiki.y>y0+0.5));
  // 5. 朝夕以外は行列なし
  fake=new Real(2026,11,15,13,0,0).getTime(); log('昼13時: ラッシュ '+isRush(new Date())+' 行列 '+sc.stationQueues(new Date()).length);
  // 6. 路線の無い街（駅1つと線路）は、今までどおり電車が走る。以前のセーブも読める
  st.town.cells=st.town.cells.filter(cc=>cc!==s2&&cc!==s3); sc.rev++; sc.runTrain(1/30); log('駅1つに戻す: 路線 '+sc.lines.length+'本 今までどおりの電車 '+sc.trainList().length+'本');
  const old=JSON.parse(JSON.stringify(newState())); localStorage.setItem('mikakunin-daitoshi-save-v2',JSON.stringify(old)); log('以前のセーブ: 読める '+!!loadState()+' 路線 '+buildLines(loadState()).length);
  // 7. 重さ: IDK100体・駅と路線3本のときの、1秒ごとの計算（行き先・通勤）と、路線を作り直す時間。経路の表は使い回す
  const t0=performance.now(); for(let i=0;i<50;i++) buildLines(st); const t1=performance.now(); log('路線を作り直す '+((t1-t0)/50).toFixed(2)+' ms（画面なしのブラウザでは時間が進まないので、重さは tools/perf.sh で測る）');
}
