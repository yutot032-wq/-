// このあと: ホームに近い順に2〜3件。店がいっぱいになる時刻は実際に進めて確かめる。あしたのうわさは、予告どおりに出る。通知は出さない。
// 画像: tools/shot.sh <出力先> soon.js home "&quiet=1"
import { upcoming } from '../../js/upcoming.js';
import { ensureDaily, tomorrowDaily } from '../../js/daily.js';
import { activityAt, cellAt, production, tickTown } from '../../js/townLogic.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { loadState, newState } from '../../js/state.js';
export default async function({g,ui,frames,tap,at,log,q}){
  const Real=Date; let fake=new Real(2026,11,15,7,30,0).getTime(); // 火曜の朝7時半
  globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true;
  for(const c of st.town.cells){ c.last=fake; c.stock=0; c.progress=0; }
  const list=upcoming(st,fake,9); for(const e of list) log('  '+Math.round(e.eta/60000)+'分後: '+e.text);
  const home=upcoming(st,fake); log('ホームに出すのは '+home.length+'件（近い順）: '+(home.every((e,i)=>!i||home[i-1].eta<=e.eta)));
  g.go('home'); frames(3); at('home');
  // 店がいっぱいになる時刻: 言われた時間だけ進めると、ちょうどいっぱいになる
  const shop=cellAt(st,5,4), p=production(shop); const full=list.find(e=>e.text.includes('駄菓子屋')&&e.text.includes('いっぱい'));
  const before=JSON.parse(JSON.stringify(shop)); tickTown(st,fake+full.eta-11*60000); const a=shop.stock; tickTown(st,fake+full.eta+60000); log('駄菓子屋: 予告は '+Math.round(full.eta/60000)+'分後。その11分前は '+a+'/'+p.cap+' → 予告の時刻には '+shop.stock+'/'+p.cap);
  Object.assign(shop,before);
  // 出勤: 言われた時刻に、働きはじめる
  const w=list.find(e=>e.text.includes('出勤')); if(w){ const id=Object.keys(IDK_BY_ID).find(k=>w.text.includes(IDK_BY_ID[k].name)); log('出勤: '+w.text+' → その1分前 '+activityAt(id,true,new Real(fake+w.eta-60000))+' その時刻 '+activityAt(id,true,new Real(fake+w.eta+1000))); }
  // あしたのうわさ: 予告したとおりに出る（そのあと仲間が増えても変わらない）
  const tm={...tomorrowDaily(st)}; st.idk.zashiki={count:1,level:9,form:1}; st.idk.ittan={count:1,level:9,form:1}; fake=new Real(2026,11,16,8,0,0).getTime(); const d=ensureDaily(st);
  log('あしたのうわさの予告 '+tm.id+':'+tm.cond+' → 次の日に出たもの '+d.id+':'+d.cond+' 同じ '+(tm.id===d.id&&tm.cond===d.cond));
  // 夜だけのうわさ
  st.rumors=[{idkId:'jinmenken',time:'night',text:'x',orbs:1,cred:3,danger:1,truth:'real',chapter:1}]; log('夜だけのうわさが出ているとき: '+upcoming(st,fake,9).find(e=>e.eta===0)?.text);
  log('端末への通知は使っていない '+!/Notification|showNotification|PushManager/.test(await (await fetch('js/upcoming.js')).text()+await (await fetch('js/main.js')).text()));
  const old=JSON.parse(JSON.stringify(newState())); delete old.dailyNext; localStorage.setItem('mikakunin-daitoshi-save-v2',JSON.stringify(old)); const re=loadState(); log('以前のセーブ: 読める '+!!re+' このあと '+upcoming(re,fake).length+'件');
}
