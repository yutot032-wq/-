// 住民のおねがい: 同時に3件・1日3件まで、3種類（品物・家具・近くに住みたい／働きたい）、かなえると機嫌と霊玉（1日の上限）、断っても放っておいても何も失わない、以前のセーブ。
// 画像: tools/shot.sh <出力先> request.js <止める場所> "&quiet=1"（mark / panel / done）
import { loadState, newState } from '../../js/state.js';
import { mood, moveIn, cellAt, homeOf } from '../../js/townLogic.js';
import { tickRequests, requestList, requestLine, requestState, fulfilRequest, declineRequest } from '../../js/requests.js';
import { CONFIG } from '../../data/config.js';
import { IDKS } from '../../data/idk.js';
import { REQUEST_LINES } from '../../data/text.js';
export default async function({g,ui,frames,tap,at,log,q}){
  const Real=Date; let fake=new Real(2026,11,15,10,0,0).getTime();
  globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true; st.settings.townView=q.get('view')||'2d';
  st.orbs=3000; st.idk.zashiki={count:1,level:5,form:1}; st.idk.kuchisake={count:1,level:5,form:1}; st.idk.nessie={count:1,level:5,form:1};
  moveIn(st,cellAt(st,2,4),'zashiki'); moveIn(st,cellAt(st,0,4),'kuchisake'); moveIn(st,cellAt(st,2,4),'nessie');
  let x=11; const rng=()=>{ x=(x*1664525+1013904223)>>>0; return x/4294967296; };
  // 1. 文は全IDK・4種類＋お礼
  log('おねがいの文 '+IDKS.filter(y=>['item','furniture','live','work','thanks'].every(k=>REQUEST_LINES[y.id]?.[k])).length+' / '+IDKS.length+'体ぶん');
  // 2. 同時に3件、1日3件まで。次の日はまた出る
  let made=0; for(let i=0;i<40;i++){ if(tickRequests(st,fake,rng)) made++; fake+=600000; }
  log('同じ日に40回進めて出た数 '+made+'（上限 '+CONFIG.requests.perDay+'）同時 '+requestList(st).length+' 種類 '+requestList(st).map(r=>r.id+':'+r.kind).join(' '));
  fake=new Real(2026,11,15,10,0,0).getTime();
  // 3. 3種類を1つずつ用意して、かなえる
  st.requests.list=[{uid:1,id:'kappa',kind:'item',what:'cucumber',n:2,t:fake},{uid:2,id:'zashiki',kind:'furniture',what:'otedama_box',t:fake},{uid:3,id:'jinmenken',kind:'live',who:'kuchisake',t:fake}];
  for(const r of requestList(st)) log(r.id+'「'+requestLine(r)+'」 '+JSON.stringify(requestState(st,r)));
  tap('街'); frames(40); at('mark'); log('街に印 '+ui.labels().filter(l=>l.startsWith('おねがい:')).join()+' / ボタン '+ui.labels().includes('おねがい'));
  tap('おねがい:kappa'); frames(2); at('panel');
  const m0=mood(st,'kappa').level, o0=st.orbs, c0=st.items.cucumber;
  tap('かなえる:kappa'); frames(2); log('品物: きゅうり '+c0+'→'+st.items.cucumber+' 霊玉 +'+(st.orbs-o0)+' 機嫌 '+m0+'→'+mood(st,'kappa').level+' / '+mood(st,'kappa').max);
  const o1=st.orbs; tap('かなえる:zashiki'); frames(2); log('家具: 霊玉 '+(st.orbs-o1)+'（家具代 -30 とお礼）部屋に置いた '+homeOf(st,'zashiki').residents.find(r=>r.id==='zashiki').gifts.join());
  log('近くに住みたい: まだ '+!ui.labels().includes('かなえる:jinmenken')+'（'+requestState(st,requestList(st)[0]).how+'）');
  moveIn(st,cellAt(st,0,4),'jinmenken'); frames(2); const o2=st.orbs; tap('かなえる:jinmenken'); frames(2); log('同じ家に住ませたあと: 霊玉 +'+(st.orbs-o2)+' のこり '+requestList(st).length+'件 かなえた数 '+st.stats.requests); at('done');
  tap('おねがいをとじる'); frames(2);
  // 4. 断っても、放っておいても、何も失わない
  st.requests.list=[{uid:4,id:'kappa',kind:'item',what:'cucumber',n:1,t:fake},{uid:5,id:'zashiki',kind:'work',shop:'candy_shop',t:fake}];
  const snap=()=>JSON.stringify({o:st.orbs,i:st.items,e:st.evidence,idk:st.idk,m:IDKS.filter(y=>st.idk[y.id]&&homeOf(st,y.id)).map(y=>mood(st,y.id).level)});
  const s0=snap(); frames(3); tap('おねがい'); frames(2); tap('ことわる:kappa'); frames(2); log('断る: 何も変わらない '+(s0===snap())+' のこり '+requestList(st).length);
  tap('おねがいをとじる'); fake+=CONFIG.requests.life*1000+1000; const cheer=st.cheer; st.cheer={}; const s1=snap(); tickRequests(st,fake,rng);
  log('放っておく（1日たつ）: 古いおねがいは消える '+!requestList(st).some(r=>r.uid===5)+' 何も変わらない '+(s1===snap()));
  // 5. 霊玉の1日の上限
  st.requests.orbs=CONFIG.requests.orbCap-10; st.requests.list=[{uid:9,id:'kappa',kind:'item',what:'cucumber',n:1,t:fake}]; st.items.cucumber=5; const o3=st.orbs; const res=fulfilRequest(st,requestList(st)[0],fake,rng);
  log('1日の上限 '+CONFIG.requests.orbCap+': あと10のときのお礼 +'+(st.orbs-o3)+' 上限に達した '+res.capped);
  // 6. セーブと読み込み、以前のセーブ
  g.save(); const re=loadState(); log('セーブと読み込み '+(JSON.stringify(re.requests)===JSON.stringify(st.requests)));
  const old=JSON.parse(JSON.stringify(newState())); delete old.requests; delete old.cheer; localStorage.setItem('mikakunin-daitoshi-save-v2',JSON.stringify(old)); const r2=loadState(); log('以前のセーブ: 読める '+!!r2+' おねがいが出る '+tickRequests(r2,fake,rng));
}
