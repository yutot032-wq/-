// B. となり同士の効果: 商店街・同業のとなり・緑のそば・煙のそば・資材のそば・駅前・湯のそば。生産の合計は±30%まで。下見（＋／−）と「効果を見る」。
// 画像: tools/shot.sh <出力先> near.js <止める場所> "&quiet=1"（fx / preview）。立体は "&view=3d" と CHROME_GL="--use-angle=metal"
import { CITY } from '../../data/city.js';
import { nearEffects, nearLabel, nearOf, previewNear } from '../../js/city.js';
import { mood, production, productionRate, townFacts, moveIn } from '../../js/townLogic.js';
import { loadState, newCell, newState } from '../../js/state.js';
import { STAGES } from '../../data/stages.js';
export default async function({g,ui,frames,tap,at,log,q}){
  const Real=Date; const fake=new Real(2026,11,15,10,0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true; st.settings.townView=q.get('view')||'2d'; st.orbs=99999;
  st.requests={day:'',made:0,orbs:0,nextAt:Infinity,list:[]}; for(const s of STAGES) st.invasion.cleared[s.id]=true; st.town.bought=6;
  for(const id of ['zashiki','hanako','ittan','kuchisake','turbo_baba','nessie','tsuchinoko','bigfoot']) st.idk[id]={count:1,level:5,form:1};
  st.town.cells=[]; const put=(t,x,y,e={})=>{ const c=newCell(st,t,x,y,e); st.town.cells.push(c); return c; };
  const names=(c)=>(nearEffects(st).get(c)?.list||[]).map(nearLabel).join(' ')||'なし';
  // 1. 商店街: 道沿いに3軒 → +10%、5軒 → +20%
  for(let x=0;x<30;x++) put('road',x,4);
  const s1=put('butcher',0,2,{worker:'jinmenken'}), s2=put('greengrocer',2,2,{worker:'kappa'}); log('道沿いに2軒: '+names(s1));
  const s3=put('diner',4,2,{worker:'hanako'}); log('3軒: '+names(s1)+'（生産 '+nearEffects(st).get(s1).prod+'）');
  put('liquor',6,2); const s5=put('craft',8,2); log('5軒: '+names(s1)+'（生産 '+nearEffects(st).get(s1).prod+'）');
  const far=put('barber',20,9); log('道から離れた店: '+names(far));
  // 2. 同業のとなり: −10%
  const b2=put('butcher',10,2); log('同じ種類でも離れていれば付かない: '+!names(b2).includes('同業')); const b3=put('butcher',10,0); log('同じ種類がとなり: '+names(b3)+'（生産 '+nearEffects(st).get(b3).prod.toFixed(2)+'）/ 相手にも付く '+names(b2).includes('同業')); st.town.cells.pop();
  // 3. 資材のそば（店）と、煙のそば（家）
  const saw=put('sawmill',12,5,{worker:'ittan'}); const h1=put('house',15,5); moveIn(st,h1,'zashiki'); log('製材所のそばの店: '+names(b2)+' / そばの家: '+names(h1));
  // 生産の合計は ±30% まで
  put('factory',12,7,{worker:'nessie'}); const fx=nearEffects(st).get(s5); log('商店街+資材: '+names(s5)+' 生産 '+fx.prod+'（上限 '+CITY.near.prodMax+'）');
  // 4. 緑のそば・湯のそば
  const h2=put('house',22,12); moveIn(st,h2,'kuchisake'); log('まわりに何もない家: '+names(h2));
  put('tree',24,12); put('tree',24,13); log('木2本: '+names(h2)); put('tree',21,12); log('木3本: '+names(h2));
  const h3=put('house',22,20); moveIn(st,h3,'turbo_baba'); put('pond',24,20); log('池のそば: '+names(h3)); const bath=put('bathhouse',17,19); log('銭湯（店員なし）: '+names(h3)); bath.worker='bigfoot'; log('銭湯（営業）: '+names(h3));
  // 機嫌に効く
  let f=townFacts(st); const m1=mood(st,'kuchisake',f), m2=mood(st,'zashiki',f); log('機嫌: 緑のそばの口裂け女 '+m1.items.filter(i=>i.ok).map(i=>i.label.slice(0,4)).join('・')+' = '+m1.level+'/'+m1.max+' / 煙のそばの座敷わらし '+m2.level+'（煙で−1: '+m2.items.some(i=>i.bad&&i.ok)+'）');
  // 5. 駅前: 在庫の上限+50%（駅を増築すると広さ6マス、駅ビルは+100%）
  const sta=put('station',0,6,{worker:'tsuchinoko'}); f=townFacts(st); log('駅前の店: '+names(s1)+' 在庫の上限 '+production(s1).cap+' / 5マス先の店 '+names(s5)+' '+production(s5).cap);
  sta.stage=2; f=townFacts(st); log('駅を増築: 5マス先の店 '+names(s5)+' '+production(s5).cap); sta.stage=3; f=townFacts(st); log('駅ビル: '+names(s1)+' 在庫の上限 '+production(s1).cap);
  // 生産の速さに効く
  log('生産の速さ: 商店街の肉屋 '+productionRate(st,s1,f).toFixed(2)+' / 効果を消すと '+(productionRate(st,s1,f)/(1+nearOf(s1).prod)).toFixed(2));
  // 6. 下見: 置く前に、その場所で付く効果が出る
  let p=previewNear(st,'fish_shop',12,2); log('魚屋を商店街の端に置くと: '+p.own.map(nearLabel).join(' ')+' / まわり '+p.around.map(e=>e.n+'軒に'+nearLabel(e)).join(' '));
  p=previewNear(st,'factory',20,12); log('工場を家のそばに置くと: 自分 '+(p.own.map(nearLabel).join(' ')||'なし')+' / まわり '+p.around.map(e=>e.n+'軒に'+nearLabel(e)).join(' '));
  p=previewNear(st,'house',22,12,h3); log('池のそばの家を動かすと: '+p.own.map(nearLabel).join(' '));
  // 7. 画面: 「効果を見る」と、建てるときの下見
  tap('街'); for(let i=0;i<300&&g.scene.constructor.name==='Town3DScene'&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20)); frames(20);
  tap('効果を見る'); frames(3); log('効果を見る: '+g.scene.showFx+' 効果の付いた建物 '+st.town.cells.filter(c=>nearOf(c).list.length).length+'軒'); at('fx');
  tap('効果を見る'); tap('建てる'); frames(1); g.scene.buildType='fish_shop'; const sp=g.scene.toScreen(12.5,2.5); g.scene.onHover(sp.x,sp.y); frames(2); log('建てるときの下見: '+(g.scene.pre?g.scene.pre.text:'')); at('preview');
  const n0=st.town.cells.length; if(!ui.tap(sp.x,sp.y)) g.scene.onTap(sp.x,sp.y); frames(2); log('置いたあとのお知らせ: '+(g.toasts.slice(-1)[0]?.msg||'')+'（置けた '+(st.town.cells.length>n0)+'）');
  // 8. 以前のセーブ
  const old=JSON.parse(JSON.stringify(newState())); localStorage.setItem('mikakunin-daitoshi-save-v2',JSON.stringify(old)); const re=loadState(); const fr=townFacts(re);
  log('以前のセーブ: 読める '+!!re+' はじめの街の効果 '+re.town.cells.filter(c=>nearOf(c).list.length).map(c=>c.type+':'+nearOf(c).list.map(nearLabel).join('')).join(' ')+' 機嫌 '+mood(re,'kappa',fr).level+'/'+mood(re,'kappa',fr).max);
}
