// 追加仕様08 P3（仲間集めの整理）: なかま手帳、一覧の並べ替え・絞り込み・お気に入り、同じ種類の内わけ、おすすめ編成、編成の保存。
// 止める場所: book_role / book_lineage / book_down / book_detail / formation / formation_few / strip / strip_filter / units
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { IDK_HINTS } from '../../data/hints.js';
import { TRIALS } from '../../data/trials.js';
import { CONFIG } from '../../data/config.js';
import { autoParty, breaksRule, knownRules, sortedOwned } from '../../js/party.js';
export default async function({g,ui,frames,tap,at,log}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.orbs=99999; st.battleTip=true;
  const ok=(name,v)=>{ log((v?'ok ':'FAIL ')+name); if(!v) throw new Error(name); };
  const wait=async(n=6)=>{ for(let i=0;i<n;i++){ frames(3); await new Promise(r=>setTimeout(r,60)); } }; // 絵が読みこまれるのを待つ
  const has=(l)=>ui.labels().includes(l);

  // ---- 以前のセーブ（fav / listView / parties が無い）でも、編成と育成が開ける
  delete st.fav; delete st.listView; delete st.parties;
  g.go('formation'); frames(2); ok('以前のセーブで編成が開く', Array.isArray(st.parties)&&st.parties.length===3&&st.listView.sort==='book');
  await wait(3); g.toasts.length=0; at('formation_few');
  tap('おすすめ'); ok('仲間が少なくても、おすすめが組める', st.party.length>=1&&g.scene.reason.length>0);
  g.go('training'); frames(2); ok('以前のセーブで育成が開く', has('一覧のならび'));

  // ---- 40体のうち、30体を仲間に、34体に会ったことにする
  IDKS.forEach((y,i)=>{ if(i<30) st.idk[y.id]=st.idk[y.id]||{count:1+(i%4===0?i:0),level:3+(i*7)%35,form:1+(i%3)}; if(i<34) st.zukan[y.id]={seen:true,rules:[true,true,true],wins:1,befriended:i<30?1:0}; });
  for(const t of Object.values(TRIALS)) for(const r of t.rules) if(r.item) st.items[r.item]=3;
  st.idk.hanako={count:12,level:40,form:3,shiny:3,shinyOn:false}; st.party=['kappa','zashiki'];

  // ---- なかま手帳
  ok('一言は40体ぶんある', IDKS.every(y=>IDK_HINTS[y.id]));
  g.go('zukan'); frames(2); tap('図鑑なかま手帳'); frames(2); let s=g.scene;
  ok('手帳: 役割ごと・系統ごとのボタン', has('手帳:役割ごと')&&has('手帳:系統ごと'));
  ok('手帳: 会った仲間は押せる', has('手帳:kappa'));
  await wait(); g.toasts.length=0; at('book_role');
  ok('手帳: 40体は1画面に入らないので、たてに動かせる', s.bookMax>0);
  s.onDrag(0,-200); frames(1); ok('手帳: 指で引くと動く', s.bookScroll===200); s.onDrag(-300,5); ok('手帳: よこの動きでは動かない', s.bookScroll===200);
  s.onDrag(0,99999); frames(1); ok('手帳: 上の端で止まる', s.bookScroll===0);
  // 全員の札が、送っていけば出てくる（会っていない仲間は押せない）
  const seenCards=new Set(); for(let i=0;i<12;i++){ ui.labels().filter(l=>l.startsWith('手帳:')&&IDK_BY_ID[l.slice(3)]).forEach(l=>seenCards.add(l.slice(3))); if(!has('手帳を下へ')) break; tap('手帳を下へ'); frames(1); if(i===0){ await wait(3); g.toasts.length=0; at('book_down'); } }
  ok(`手帳: 会った34体の札がすべて出る（${seenCards.size}）`, seenCards.size===34&&!seenCards.has(IDKS[39].id));
  ok('手帳: 下の端まで送れる', s.bookScroll===s.bookMax);
  tap('手帳:系統ごと'); frames(2); ok('手帳: 系統ごとに並べ替え', st.listView.book==='lineage'&&s.bookScroll===0); await wait(3); g.toasts.length=0; at('book_lineage');
  tap('手帳:kappa'); frames(2); ok('手帳: 押すと、くわしい画面が開く', s.open==='kappa'&&has('言い伝え')); await wait(2); g.toasts.length=0; at('book_detail');
  s.onDrag(0,-100); ok('くわしい画面のあいだは、手帳は動かない', s.bookScroll===0); tap('とじる'); ok('くわしい画面が閉じる', !s.open);
  tap('図鑑IDK'); frames(1); ok('IDKの見方にもどれる', has('図鑑:kappa')); tap('図鑑人間'); tap('図鑑称号'); tap('図鑑にっき'); tap('図鑑なかま手帳'); frames(1);

  // ---- 編成: 一覧（×N・並べ替え・絞り込み・お気に入り）
  g.go('formation'); frames(2); s=g.scene;
  const cards=()=>ui.labels().filter(l=>l.startsWith('仲間:')).map(l=>l.slice(3));
  ok('編成: 一覧は持っている仲間だけ（1種類1枠）', cards().length===Object.keys(st.idk).length&&new Set(cards()).size===cards().length);
  tap('一覧のならび'); ok('編成: ならび=役割', st.listView.sort==='role'); tap('一覧のならび'); frames(1);
  { const c=cards(); ok('編成: ならび=レベル（高い順）', st.listView.sort==='level'&&c.every((id,i)=>!i||st.idk[c[i-1]].level>=st.idk[id].level)); }
  tap('一覧のならび'); frames(1); { const c=cards(); ok('編成: ならび=コスト（安い順）', c.every((id,i)=>!i||IDK_BY_ID[c[i-1]].cost<=IDK_BY_ID[id].cost)); }
  tap('一覧のならび'); frames(1); { const c=cards(); const keys=Object.keys(st.idk); ok('編成: ならび=新しい順', st.listView.sort==='new'&&c[0]===keys[keys.length-1]); }
  tap('一覧のならび'); ok('編成: ならびが一周する', st.listView.sort==='book');
  tap('一覧の役割'); frames(1); ok('編成: 役割で絞り込み', cards().length>0&&cards().every(id=>IDK_BY_ID[id].role===st.listView.role));
  for(let i=0;i<4;i++) tap('一覧の役割'); ok('編成: 役割の絞り込みが一周する', st.listView.role===null);
  tap('一覧の系統'); frames(1); ok('編成: 系統で絞り込み', cards().every(id=>IDK_BY_ID[id].lineage===st.listView.lineage)); for(let i=0;i<4;i++) tap('一覧の系統'); ok('編成: 系統の絞り込みが一周する', st.listView.lineage===null);
  tap('仲間:hanako'); tap('お気に入り'); ok('編成: お気に入りの印', st.fav.hanako===true); tap('仲間:hanako');
  tap('一覧のお気に入り'); frames(1); ok('編成: お気に入りだけ', cards().join()==='hanako'); tap('一覧のお気に入り'); frames(1);

  // ---- おすすめ編成
  ok('おすすめの相手がある', s.targets.length>=2&&s.targets[s.targets.length-1]===null);
  for(const bossId of Object.keys(TRIALS)){
    const p=autoParty(st,{mode:'trial',bossId}); const rules=knownRules(st,bossId);
    if(!p.ids.every(id=>!breaksRule(rules,id))) ok('ルールを破る仲間が入った: '+bossId, false);
    for(const role of ['wall','ranged']) if(!rules.some(r=>r.type==='banDeploy'&&r.role===role)&&!p.ids.some(id=>IDK_BY_ID[id].role===role)) ok(role+' がいない: '+bossId, false);
    for(const r of rules) if(r.item&&!p.loadout.includes(r.item)) ok('弱点の道具を積んでいない: '+bossId, false);
  }
  ok('おすすめ: どの腕試しでも、開示ずみのルールを破らず、壁と遠距離が入り、道具を積む', true);
  g.go('formation',{target:{mode:'trial',bossId:'kappa'}}); frames(2); s=g.scene; ok('相手を指定して開ける', s.target.bossId==='kappa');
  st.loadout=[]; tap('おすすめ'); frames(1); log('理由: '+s.reason+' ／ '+st.party.join(','));
  ok('おすすめ: 5体', st.party.length===CONFIG.partyMax); ok('おすすめ: 水に関わる仲間は入らない', st.party.every(id=>!IDK_BY_ID[id].tags.includes('water')));
  ok('おすすめ: 弱点の道具を積む', st.loadout.includes(TRIALS.kappa.rules.find(r=>r.item).item)); ok('おすすめ: 理由が出る', s.reason.includes('外した'));
  st.zukan.kappa.rules=[false,false,false]; st.party=['kappa']; tap('おすすめ'); ok('開示していないルールは使わない', !s.reason.includes('外した')); st.zukan.kappa.rules=[true,true,true];
  tap('相手を変える'); ok('相手を変えられる', !(s.target&&s.target.bossId==='kappa')); g.go('formation',{target:{mode:'trial',bossId:'kappa'}}); frames(2); s=g.scene; tap('おすすめ');

  // ---- 編成の保存
  const p1=st.party.slice(), l1=st.loadout.slice();
  ok('保存の前は、呼び出せない', !has('呼び出す:1')); tap('保存:1'); ok('編成を保存', st.parties[0].ids.join()===p1.join()&&st.parties[0].loadout.join()===l1.join());
  st.party=['zashiki']; st.loadout=[]; tap('保存:2'); tap('呼び出す:1'); ok('編成を呼び出す', st.party.join()===p1.join()&&st.loadout.join()===l1.join());
  tap('呼び出す:2'); ok('2つめを呼び出す', st.party.join()==='zashiki');
  { const gone=p1[1]; const keep=st.idk[gone]; delete st.idk[gone]; st.items[l1[0]]=0; frames(1); tap('呼び出す:1'); ok('呼び出し: いまは無い仲間・道具は外す', !st.party.includes(gone)&&st.party.length===p1.length-1&&!st.loadout.includes(l1[0])); st.idk[gone]=keep; st.items[l1[0]]=3; tap('呼び出す:1'); }
  st.parties[2]={name:'x',ids:['nobody'],loadout:[]}; frames(1); tap('呼び出す:3'); ok('呼び出し: 仲間が残らなければ、変えない', st.party.join()===p1.join()); st.parties[2]=null;
  tap('おすすめ'); frames(2); await wait(4); g.toasts.length=0; at('formation');
  tap('大きく見る'); tap('大きい絵をとじる');

  // ---- 育成: 帯の並べ替え・絞り込み、お気に入り、同じ種類の内わけ
  g.go('training',{focus:'hanako'}); frames(2); s=g.scene;
  const slots=()=>ui.labels().filter(l=>l.startsWith('育成:')).map(l=>l.slice(3));
  ok('育成: 帯は1種類1枠', slots().length===Object.keys(st.idk).length);
  tap('一覧のならび'); tap('一覧のならび'); frames(1); { const c=slots(); ok('育成: ならび=レベル', st.listView.sort==='level'&&c.every((id,i)=>!i||st.idk[c[i-1]].level>=st.idk[id].level)); }
  await wait(3); g.toasts.length=0; at('strip');
  tap('一覧の役割'); frames(1); ok('育成: 役割で絞り込み', slots().length>0&&slots().every(id=>IDK_BY_ID[id].role==='wall')); ok('育成: 絞り込むと帯が短くなる', s.listN===slots().length);
  tap('一覧の系統'); frames(1); await wait(2); g.toasts.length=0; at('strip_filter');
  tap('一覧の役割'); tap('一覧の役割'); tap('一覧の役割'); tap('一覧の役割'); tap('一覧の系統'); tap('一覧の系統'); tap('一覧の系統'); tap('一覧の系統'); frames(1); ok('育成: 絞り込みを外す', slots().length===Object.keys(st.idk).length);
  ok('育成: お気に入りの印が残っている', st.fav.hanako===true); tap('お気に入り'); ok('育成: お気に入りを外す', !st.fav.hanako); tap('お気に入り');
  tap('一覧のお気に入り'); frames(1); ok('育成: お気に入りだけ', slots().join()==='hanako'); tap('一覧のお気に入り'); frames(1);
  ok('見方をおぼえている', (g.go('formation'), frames(2), st.listView.sort==='level')); g.go('training',{focus:'hanako'}); frames(2); s=g.scene;
  ok('育成: ×Nを押せる', has('同じ種類の内わけ')); tap('同じ種類の内わけ'); frames(1); ok('育成: 内わけの窓が開く', s.units&&has('内わけをとじる')); await wait(3); g.toasts.length=0; at('units');
  tap('内わけをとじる'); ok('内わけの窓が閉じる', !s.units);
  tap('育成:kappa'); frames(1); ok('1体だけの仲間には、内わけは無い', st.idk.kappa.count>1||!has('同じ種類の内わけ'));
  // 朧車: 専用の画面があればそちらへ、無ければこの画面の窓
  if(g.hasScene('car')){ tap('朧車の強化'); frames(1); ok('朧車の画面へ移る', g.scene!==s); }
  else { tap('朧車の強化'); ok('朧車の窓が開く', s.car); tap('朧車をとじる'); }
  st.listView.sort='book'; ok('並べ替えは持っている仲間を全部返す', sortedOwned(st).length===Object.keys(st.idk).length);
}
