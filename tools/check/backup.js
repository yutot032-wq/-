// セーブを守る: 自動保存の控えを3世代、読み込みに失敗したら1つ前に戻す、設定から控えをえらんで戻す、データを消すと控えも消える、以前のセーブ。
// 画像: tools/shot.sh <出力先> backup.js <止める場所> "&quiet=1"（list / confirm）
import { listBackups, loadState, newState, restoredFrom, saveState } from '../../js/state.js';
import * as S from '../../js/state.js';
export default async function({g,ui,frames,tap,at,log,q}){
  const KEY='mikakunin-daitoshi-save-v2';
  const Real=Date; let fake=new Real(2026,11,15,10,0,0).getTime();
  globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  const min=(n)=>{ fake+=n*60000; };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true;
  // 1. 控えは10分以上あいたときに1つ。3つまで
  st.orbs=100; g.save(); log('最初の保存のあと 控え '+listBackups().length);
  const steps=[]; for(let i=1;i<=6;i++){ min(i===2?3:11); st.orbs=100+i*100; g.save(); steps.push((i===2?'3分後':'11分後')+'→'+listBackups().map(b=>b.orbs).join('/')); }
  log('保存するたびの控え（霊玉で見分ける。新しい順）: '+steps.join('  '));
  log('控えは3つまで '+(listBackups().length===3)+' / いまのデータ 霊玉 '+JSON.parse(localStorage.getItem(KEY)).orbs);
  // 2. 読み込みに失敗したら、1つ前に戻る
  const good=localStorage.getItem(KEY); localStorage.setItem(KEY,good.slice(0,200)); let re=loadState();
  log('こわれたデータ: 控えから読めた '+!!re+' 霊玉 '+re.orbs+' 何世代前 '+S.restoredFrom.gen);
  localStorage.setItem(KEY+'-bak1','{こわれた'); re=loadState(); log('1つ前の控えもこわれている: 霊玉 '+re.orbs+' 何世代前 '+S.restoredFrom.gen);
  // こわれたデータを、控えに回さない
  min(11); saveState(re); log('こわれたデータは控えに回らない: 控え '+listBackups().map(b=>b.orbs).join('/'));
  // タイトルの「つづきから」でも戻る
  localStorage.setItem(KEY,'{'); g.go('title'); frames(2); log('こわれていても「つづきから」が押せる '+ui.labels().includes('つづきから')); tap('つづきから'); frames(3); if(g.scene.constructor.name==='AwayScene'){ tap('るすをとじる'); frames(2); } // 時刻を進めているので、先に「るすのあいだ」が出る
  log('つづきから → '+g.scene.constructor.name+' 霊玉 '+g.state.orbs+' お知らせ「'+(g.toasts[0]?.msg||'')+'」');
  // 3. 設定から、控えをえらんで戻す
  min(11); g.state.orbs=7777; g.save(); min(11); g.state.orbs=8888; g.save(); tap('設定'); frames(2); tap('控えから戻す'); frames(2); const list=listBackups(); log('設定の一覧 '+list.map(b=>b.gen+'つ前=霊玉'+b.orbs).join(' ')); at('list');
  tap('控え'+list[list.length-1].gen); frames(2); at('confirm'); tap('戻す'); frames(3);
  log('戻したあと: 霊玉 '+g.state.orbs+' 画面 '+g.scene.constructor.name+' / 戻す前のデータ（8888）は1つ前の控えに残る '+(listBackups()[0].orbs===8888));
  // 4. データを消すと、控えも消える
  g.go('settings'); frames(2); tap('データを消す'); frames(2); tap('消す'); frames(2); log('データを消す: セーブ '+!!localStorage.getItem(KEY)+' 控え '+listBackups().length+' つづきから '+S.hasSave());
  // 5. 以前のセーブ（控えなし）はそのまま読める
  const old=JSON.parse(JSON.stringify(newState())); old.orbs=4321; delete old.guide; delete old.stats; localStorage.setItem(KEY,JSON.stringify(old)); const r2=loadState(); log('以前のセーブ: 読める '+(r2.orbs===4321)+' 控えから戻した扱いにならない '+(S.restoredFrom===null));
}
