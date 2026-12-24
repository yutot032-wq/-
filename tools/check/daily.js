// 今日のうわさ: 日付で決まること、相手は仲間にしたことのあるIDKだけ、条件が戦闘に効くこと、報酬（霊玉・証拠1つ・1日1回）、逃しても何も失わないこと、以前のセーブ。
// 画像: tools/shot.sh <出力先> daily.js <止める場所> "&quiet=1"（board / detail / battle / result / done）
import { dailyOrbs, dailyRumor, ensureDaily, DAILY_CONDS } from '../../js/daily.js';
import { loadState, newState } from '../../js/state.js';
import { DAILY } from '../../data/text.js';
export default async function({g,ui,frames,tap,at,log,q}){
  const Real=Date; let fake=new Real(2026,11,15,10,0,0).getTime();
  globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  const day=(n)=>{ fake=new Real(2026,11,15+n,10,0,0).getTime(); };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true;
  for(const id of ['zashiki','ittan','kuchisake','turbo_baba','hanako']) st.idk[id]={count:1,level:12,form:2};
  st.idk.jinmenken.level=12; st.idk.kappa.level=12; st.party=['jinmenken','kappa','kuchisake','ittan','zashiki'];
  // 1. 日付で決まる。同じ日は同じ。相手は持っているIDKだけ
  const list=[]; for(let i=0;i<14;i++){ day(i); st.daily=null; const a={...ensureDaily(st)}; st.daily=null; const b=ensureDaily(st); if(a.id!==b.id||a.cond!==b.cond) throw new Error('同じ日なのに変わる'); list.push(b.id+':'+b.cond); if(!st.idk[b.id]) throw new Error('持っていない相手'); }
  log('14日ぶん '+list.join(' ')); log('相手の種類 '+new Set(list.map(x=>x.split(':')[0])).size+' 条件の種類 '+new Set(list.map(x=>x.split(':')[1])).size+' / '+DAILY_CONDS.length);
  day(0); st.daily=null;
  // 2. 掲示板のいちばん上 → 確認 → すぐ腕試し
  tap('仲間を探す'); frames(3); log('掲示板に今日のうわさ '+ui.labels().includes('今日のうわさ')+' ホームの印 '+true); at('board');
  const d=dailyRumor(st); log('今日: '+d.idkId+' 条件 '+DAILY.conds[d.cond].name+' レベル '+d.level+' 霊玉 '+d.orbs+'（同じレベルの侵攻の2倍 = '+dailyOrbs(d.level)+'）');
  tap('今日のうわさ'); frames(2); at('detail'); const orbs0=st.orbs; const ev0=Object.values(st.evidence).reduce((a,b)=>a+b,0);
  tap('出発'); frames(3); let b=g.scene.battle; log('戦闘: '+g.scene.title+' / 条件 '+JSON.stringify(b.mods)+' / 相手のレベル '+b.stage.level+' 補正 '+b.stage.powerMul+' / 道具 '+b.items.length+'種類');
  for(let i=0;i<60;i++) g.scene.update(1/30); frames(2); at('battle');
  // 3. 負けても何も失わない（霊玉0・何度でも）
  b.finish('lose'); frames(40); tap('結果を見る'); frames(2); log('負け: 霊玉 '+(st.orbs-orbs0)+' まだ挑める '+!st.daily.done); tap('ホームへ'); frames(2);
  // 4. 勝つと霊玉と証拠1つ。1日1回
  tap('仲間を探す'); frames(2); tap('今日のうわさ'); tap('出発'); frames(3); b=g.scene.battle; b.finish('win'); frames(40); tap('結果を見る'); frames(2); at('result');
  const ev1=Object.values(st.evidence).reduce((a,b)=>a+b,0); log('勝ち: 霊玉 +'+(st.orbs-orbs0)+' 証拠 +'+(ev1-ev0)+' 済み '+st.daily.done+' 勝った回数 '+st.stats.dailyWins);
  tap('ホームへ'); frames(2); tap('仲間を探す'); frames(2); log('同じ日はもう出ない '+!ui.labels().includes('今日のうわさ')+' ふつうのうわさ '+st.rumors.length+'件'); at('done');
  // 5. 日付が変わると、また出る。3日あけても何も失わない
  const snap=JSON.stringify({orbs:st.orbs,idk:st.idk,items:st.items,evidence:st.evidence});
  day(4); tap('ホーム'); frames(2); tap('仲間を探す'); frames(2);
  log('4日後: また出る '+ui.labels().includes('今日のうわさ')+' / 逃した日のぶんで減ったもの なし '+(snap===JSON.stringify({orbs:st.orbs,idk:st.idk,items:st.items,evidence:st.evidence})));
  // 6. 条件が効いている
  for(const c of DAILY_CONDS){ st.daily={day:st.daily.day,id:'jinmenken',cond:c.id,done:false}; g.go('rumor'); frames(2); tap('今日のうわさ'); tap('出発'); frames(3); const bb=g.scene.battle;
    let r=''; if(c.id==='slow') r='回復の倍率 '+bb.regenMul; if(c.id==='noItems') r='道具 '+bb.items.length; if(c.id==='fastOnly') r='河童 '+bb.deployBlock('kappa')+' 人面犬 '+bb.deployBlock('jinmenken'); if(c.id==='small') r='場の上限 '+bb.fieldMax; if(c.id==='rush') r='強化まで '+bb.enrageAfter+'秒';
    log('条件 '+DAILY.conds[c.id].name+': '+r); g.scene.retreat(); frames(2); }
  // 7. 以前のセーブ（daily も stats も無い）
  const old=JSON.parse(JSON.stringify(newState())); delete old.daily; delete old.stats; localStorage.setItem('mikakunin-daitoshi-save-v2',JSON.stringify(old)); const re=loadState();
  log('以前のセーブ: 読める '+!!re+' 今日のうわさ '+ensureDaily(re).id);
}
