// 称号: 一覧（30個ほど）、取ると霊玉、未取得は条件だけ、ホームの「もうすこし」、以前のセーブ。
// 画像: tools/shot.sh <出力先> titles.js <止める場所> "&quiet=1"（home / list / list2）
import { TITLES } from '../../data/titles.js';
import { checkTitles, nearestTitle, titleList } from '../../js/titles.js';
import { loadState, newState } from '../../js/state.js';
import { STAGES } from '../../data/stages.js';
import { IDKS } from '../../data/idk.js';
export default async function({g,ui,frames,tap,at,log,q}){
  globalThis.__noTitles=false;
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true;
  log('称号の数 '+TITLES.length+' / 霊玉の合計 '+TITLES.reduce((s,t)=>s+t.orbs,0)+' / はじめに取れているもの '+Object.keys(st.titles).length);
  const n0=nearestTitle(st); log('もうすこし（はじめ）: '+n0.cond+' '+n0.cur+'/'+n0.goal); frames(3); at('home');
  // 仲間が3体になると「はじめての仲間」
  let o=st.orbs; st.idk.zashiki={count:1,level:1,form:1}; g.save(); frames(2); log('3体目: 称号 '+Object.keys(st.titles).join()+' 霊玉 +'+(st.orbs-o)+' お知らせ '+g.toasts.map(t=>t.msg).join(' / '));
  o=st.orbs; g.save(); log('二度はもらえない +'+(st.orbs-o));
  tap('もうすこし'); frames(2); log('もうすこし → '+g.scene.constructor.name+' の '+g.scene.tab); at('list');
  // いろいろ満たす
  st.idk.kappa.level=30; st.idk.kappa.form=3; st.stats.bestClean=5; st.stats.dailyWins=1; st.stats.requests=1; for(const s of STAGES.filter(s=>s.chapter===1)) st.invasion.cleared[s.id]=true;
  o=st.orbs; g.save(); frames(2); log('まとめて: '+Object.keys(st.titles).length+'個 霊玉 +'+(st.orbs-o)+' お知らせ '+g.toasts.slice(-1)[0].msg); at('list2');
  const l=titleList(st); log('未取得は条件だけ（名前は出さない）: 取った '+l.filter(t=>t.done).length+' まだ '+l.filter(t=>!t.done).length);
  // ぜんぶ満たせるか（条件が書きまちがいでないか）: 進み具合が目標に届くと取れる
  const all=newState(); for(const y of IDKS) all.idk[y.id]={count:30,level:50,form:4}; all.stats={bestClean:9,dailyWins:9,requests:99,photos:1,lateNight:1};
  const got=checkTitles(all).map(t=>t.id); log('数えるだけで取れるもの '+got.length+'個（のこりは街や侵攻の進み具合しだい: '+TITLES.filter(t=>!got.includes(t.id)).map(t=>t.name).join('・')+'）');
  // セーブと読み込み、以前のセーブ
  g.save(); const re=loadState(); log('セーブと読み込み '+(JSON.stringify(re.titles)===JSON.stringify(st.titles)));
  const old=JSON.parse(JSON.stringify(newState())); delete old.titles; delete old.stats; old.idk.zashiki={count:1,level:12,form:2}; localStorage.setItem('mikakunin-daitoshi-save-v2',JSON.stringify(old)); const r2=loadState();
  const o2=r2.orbs; const g2=checkTitles(r2); log('以前のセーブ: 読める '+!!r2+' 読んだあと、すでに満たしている称号がもらえる '+g2.map(t=>t.name).join('・')+' 霊玉 +'+(r2.orbs-o2));
}
