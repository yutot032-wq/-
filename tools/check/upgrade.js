// A. 建て替え: 家（定員3→4→6）、店（店員1→2→3・在庫の上限）、施設（増築）。条件（街の段階・霊玉・使い込み）、元に戻す、中の画面、以前のセーブ。
// 画像: tools/shot.sh <出力先> upgrade.js <止める場所> "&quiet=1"（panel / town / scaffold / house6 / shop3）。立体は "&view=3d" と CHROME_GL="--use-angle=metal"
import { CITY } from '../../data/city.js';
import { cityStage, humanity, houseCap, stageOf, upgradeCheck, upgrade, downgrade, downgradeBlock, workerMax, workersOf, giftCost, facilityStage } from '../../js/city.js';
import { cellAt, moveIn, production, productionRate, tickTown, toggleWorker, landCost, jobOf, vacancy } from '../../js/townLogic.js';
import { loadState, newCell, newState } from '../../js/state.js';
import { FURNITURE_BY_ID } from '../../data/furniture.js';
import { STAGES } from '../../data/stages.js';
export default async function({g,ui,frames,tap,at,log,q}){
  const Real=Date; let fake=new Real(2026,11,15,10,0,0).getTime();
  globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true; st.settings.townView=q.get('view')||'2d';
  for(const id of ['zashiki','hanako','ittan','kuchisake','turbo_baba','nessie']) st.idk[id]={count:1,level:5,form:1};
  st.requests={day:'',made:0,orbs:0,nextAt:Infinity,list:[]}; // おねがいの印が出ないようにする（タップの邪魔になるので）
  const house=cellAt(st,0,4), shop=cellAt(st,5,4);
  // 1. 条件: 街の段階・霊玉・使い込み
  let c=upgradeCheck(st,house,cityStage(st)); log('はじめの家: '+c.lacks.join(' ／ '));
  c=upgradeCheck(st,shop,cityStage(st)); log('はじめの店: '+c.lacks.join(' ／ '));
  // 町にする（道と店を足す）: にんげん度が上がる
  st.town.bought=8; for(const s of STAGES) st.invasion.cleared[s.id]=true; const put=(t,x,y,e)=>{ const cc=newCell(st,t,x,y,e); st.town.cells.push(cc); return cc; };
  for(let x=0;x<40;x++){ put('road',x,12); put('road',x,18); } for(let i=0;i<9;i++) put(['butcher','greengrocer','diner','liquor','craft','barber','fish_shop','kimono','ame_shop'][i],i*3,13,{product:null});
  const saw=put('sawmill',0,20,{worker:'ittan'}); put('post',3,20); put('station',6,20); const hall=put('cityhall',12,20,{worker:'nessie'}); put('factory',20,20); put('cinema',24,20);
  log('にんげん度 '+JSON.stringify(humanity(st))+' 段階 '+['隠れ里','村','町','都市','大都市'][cityStage(st)]);
  st.orbs=500; for(const r of house.residents) r.movedIn=fake-4*86400000; shop.made=70;
  c=upgradeCheck(st,house,cityStage(st)); log('町で、住んで4日・霊玉500: '+(c.ok?'できる':c.lacks.join(' ／ ')));
  st.orbs=50000; log('霊玉があれば: 家 '+upgradeCheck(st,house,cityStage(st)).ok+' 店 '+upgradeCheck(st,shop,cityStage(st)).ok+' / 3段階は都市から: '+(()=>{ const h2={...house,stage:2}; return upgradeCheck(st,h2,2).lacks.join(' ／ '); })());
  // 2. 街の画面から建て替える
  tap('街'); for(let i=0;i<300&&g.scene.constructor.name==='Town3DScene'&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20)); frames(30); const sc=g.scene; const tapCell=(x,y)=>{ const p=g.scene.toScreen(x+0.5,y+0.5); frames(1); if(!ui.tap(p.x,p.y)) g.scene.onTap(p.x,p.y); frames(1); };
  tapCell(1,5); tap('建て替え'); frames(2); at('panel'); const o0=st.orbs; tap('建て替える'); frames(2); at('scaffold');
  log('家を建て替えた: '+stageOf(house)+'段階 定員 '+houseCap(house)+' 霊玉 '+(st.orbs-o0)+' 空き '+vacancy(house)); for(let i=0;i<90;i++) frames(1);
  moveIn(st,house,'zashiki'); moveIn(st,house,'hanako'); log('4体目が住める '+moveIn(st,house,'ittan')+' 5体目は '+moveIn(st,house,'kuchisake'));
  // 3段階（都市にする）
  for(const cc of st.town.cells) if(['butcher','greengrocer','diner','liquor','craft','barber','fish_shop'].includes(cc.type)) cc.stage=2; log('建て替えが進むと、にんげん度 '+humanity(st).score+' '+['隠れ里','村','町','都市','大都市'][cityStage(st)]);
  for(const r of house.residents) r.movedIn=fake-11*86400000; upgrade(st,house,cityStage(st)); moveIn(st,house,'kuchisake'); moveIn(st,house,'turbo_baba');
  log('集合住宅: '+stageOf(house)+'段階 定員 '+houseCap(house)+' 住人 '+house.residents.map(r=>r.id).join());
  // 3. 店: 店員が増えると、店員ごとに生産する。在庫の上限も上がる
  const r1=productionRate(st,shop), cap1=production(shop).cap; upgrade(st,shop,cityStage(st)); tapCell(6,5); tap('店員'); frames(1); tap('店員:zashiki'); frames(1);
  log('店2段階: 店員 '+workersOf(shop).join('+')+'（上限'+workerMax(shop)+'）速さ '+r1.toFixed(2)+'→'+productionRate(st,shop).toFixed(2)+' 在庫の上限 '+cap1+'→'+production(shop).cap+' 3体目は '+toggleWorker(st,shop,'hanako')); tap('とじる');
  shop.made=400; upgrade(st,shop,cityStage(st)); toggleWorker(st,shop,'hanako'); shop.stock=0; shop.progress=0; shop.last=fake; const m0=shop.made; tickTown(st,fake+3600000);
  log('店3段階: 店員 '+workersOf(shop).join('+')+' 在庫の上限 '+production(shop).cap+' 1時間で '+shop.stock+'個（累計 +'+(shop.made-m0)+'）/ 働く店は1体1軒 '+(jobOf(st,'zashiki')===shop));
  frames(3); g.scene.selected=null; g.scene.upg=false; if(g.scene.view){ for(let i=0;i<50&&!g.scene.view.chunks.length;i++) await new Promise(r=>setTimeout(r,20)); Object.assign(g.scene.view.cam,{dist:15,x:-21,z:-17,pitch:0.62,yaw:0.5}); g.scene.camTo=null; } frames(4); at('town');
  // 4. 元に戻す
  log('元に戻す（集合住宅に5体）: '+downgradeBlock(house)); house.residents.length=4; const ob=st.orbs; log('4体にすると戻せる '+downgrade(house)+' → '+stageOf(house)+'段階 霊玉は返らない '+(st.orbs===ob));
  // 5. 施設の増築
  const f=FURNITURE_BY_ID.chair; const g0=giftCost(st,f), l0=landCost(st); saw.stage=2; hall.stage=3; log('製材所を増築: いすを贈る霊玉 '+g0+'→'+giftCost(st,f)+' / 市役所3段階: 土地 '+l0+'→'+landCost(st)+' / 工場は2段階まで '+(upgradeCheck(st,{...st.town.cells.find(x=>x.type==='factory'),stage:2},4).next===0));
  // 6. 中の画面
  upgrade(st,house,cityStage(st)); moveIn(st,house,'kuchisake'); moveIn(st,house,'turbo_baba'); g.go('interior',{uid:house.uid}); for(let i=0;i<20;i++){ frames(2); await new Promise(r=>setTimeout(r,20)); } log('家の中: 住人 '+house.residents.length+'（2段に並ぶ）'); at('house6');
  g.go('interior',{uid:shop.uid}); for(let i=0;i<20;i++){ frames(2); await new Promise(r=>setTimeout(r,20)); } at('shop3');
  // 7. セーブ、以前のセーブ
  g.save(); const re=loadState(); log('セーブと読み込み '+(JSON.stringify(re.town.cells.find(x=>x.uid===shop.uid))===JSON.stringify(shop)));
  const old=JSON.parse(JSON.stringify(newState())); localStorage.setItem('mikakunin-daitoshi-save-v2',JSON.stringify(old)); const r2=loadState(); log('以前のセーブ: 読める '+!!r2+' どの建物も1段階 '+r2.town.cells.every(x=>stageOf(x)===1)+' にんげん度 '+humanity(r2).score);
}
