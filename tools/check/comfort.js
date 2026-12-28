// そのほかの快適さ（追加仕様08 P7）: ひとやすみ、出撃ボタンの長押し、結果画面のボタン、負けたときの手がかり、文字の大きさ、ホームのボタン、古いセーブのお知らせ。
// 止める場所: pause / info / home / result
import { loseHint } from '../../js/progress.js';
import { LOSE_HINTS } from '../../data/hints.js';
export default async function({g,ui,frames,tap,at,log}){
  const ok=(n,c)=>{ log((c?'OK ':'NG ')+n); if(!c) throw new Error(n); };
  tap('はじめる'); frames(3); tap('次へ'); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.battleTip=true; st.guide.done=true;
  g.go('home'); frames(3);
  ok('ホームに「生産」と「朧車」がある', ui.labels().includes('生産') && ui.labels().includes('朧車'));
  st.news=['shops08']; g.go('home'); frames(2); ok('古いセーブのお知らせは、一度だけ出る', g.toasts.length>0 && st.news.length===0); at('home');
  g.toasts=[];
  g.go('battle',{mode:'invasion',stageId:'1-1'}); frames(3);
  let s=g.scene, b=s.battle;
  tap('一時停止'); frames(2); ok('ひとやすみが開く', s.paused && ui.labels().includes('やり直す') && ui.labels().includes('撤退してホームへ') && ui.labels().includes('ひとやすみの速さ') && ui.labels().includes('ひとやすみの演出'));
  tap('ひとやすみの速さ'); ok('ひとやすみで倍速を変えられる', s.speed===2 && st.settings.battleSpeed===2);
  tap('ひとやすみの演出'); ok('ひとやすみで演出を変えられる', st.settings.fx==='rich');
  const v0=st.settings.volume; tap('ひとやすみvolume−'); ok('ひとやすみで音量を変えられる', Math.abs(st.settings.volume-(v0-0.1))<1e-6);
  at('pause');
  b.energy=500; b.deploy('kappa'); const used=b.time; tap('やり直す'); frames(3); s=g.scene; b=s.battle; ok('やり直すと、同じ戦いが最初から', b.time<0.5 && b.units.length===0 && s.stage.id==='1-1');
  // 長押し
  frames(2); const r=ui.regions ? null : null;
  ok('出撃ボタンの長押しで説明が出る', s.onHold(300, 570)===true && s.info===b.party[0].id); frames(2); at('info');
  ui.tapLabel('説明をとじる'); frames(1); ok('タップで閉じる', s.info===null);
  ok('戦場の長押しでは、何も出ない', s.onHold(600, 300)===false);
  // 負けたときの手がかり
  ok('壁役がいないと、その手がかり', loseHint({result:'lose',party:[{role:'fast'}],energy:0,energyCap:500,time:60,lantern:0,lanternLit:0,fullTime:0})===LOSE_HINTS.noWall);
  ok('提灯を灯していないと、その手がかり', loseHint({result:'lose',party:[{role:'wall'},{role:'ranged'}],energy:0,energyCap:500,time:60,lantern:0,lanternLit:0,fullTime:0})===LOSE_HINTS.noLantern);
  ok('霊力が余っていたら、その手がかり', loseHint({result:'lose',party:[{role:'wall'},{role:'ranged'}],energy:400,energyCap:500,time:60,lantern:2,lanternLit:2,fullTime:0})===LOSE_HINTS.energyLeft);
  ok('勝ったときは出ない', loseHint({result:'win',party:[]})===null);
  // 結果画面: つぎのステージ・もう一度・街へ・ホームへ
  g.go('result',{kind:'invasion',win:true,stageName:'あぜ道',orbs:10,first:true,nextStage:'1-2',again:{mode:'invasion',stageId:'1-1'}}); frames(2); ui.tapLabel('めくる'); frames(3);
  ok('勝つと「つぎのステージ」「もう一度」「街へ」「ホームへ」が並ぶ', ['つぎのステージ','もう一度','街へ','ホームへ'].every(l=>ui.labels().includes(l))); at('result');
  g.go('result',{kind:'invasion',win:false,stageName:'あぜ道',orbs:3,hint:LOSE_HINTS.noWall,again:{mode:'invasion',stageId:'1-1'}}); frames(2); ui.tapLabel('めくる'); frames(3); at('lose');
  // 文字の大きさ
  g.go('settings'); frames(2); tap('文字の大きさ'); ok('文字を大きくできる', st.settings.bigText===true); frames(2); at('bigtext'); tap('文字の大きさ');
  log('done');
}
