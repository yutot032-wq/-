// 倍速を覚えておく（追加仕様08 P1-1）: えらんだ倍速が、次の戦闘でも、読み直したセーブでも同じ。古いセーブ（倍速の記録なし）は1倍。
import { loadState, saveState } from '../../js/state.js';
export default async function({g,ui,frames,tap,at,log}){
  const ok=(n,c)=>{ log((c?'OK ':'NG ')+n); if(!c) throw new Error(n); };
  tap('はじめる'); frames(3); tap('次へ'); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.battleTip=true;
  g.go('battle',{mode:'invasion',stageId:'1-1'}); frames(3);
  ok('はじめは1倍', g.scene.speed===1 && ui.labels().includes('速さ'));
  tap('速さ'); tap('速さ'); ok('3倍にした', g.scene.speed===3 && st.settings.battleSpeed===3);
  at('battle');
  g.scene.retreat(); frames(3); g.go('home'); frames(2);
  g.go('battle',{mode:'invasion',stageId:'1-1'}); frames(3);
  ok('次の戦闘も3倍で始まる', g.scene.speed===3);
  saveState(st); const again=loadState(); ok('開き直しても3倍', again.settings.battleSpeed===3);
  delete st.settings.battleSpeed; saveState(st); const old=loadState(); ok('古いセーブは1倍', old.settings.battleSpeed===1);
  log('done');
}
