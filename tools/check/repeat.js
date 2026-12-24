// くり返しを楽にする: 3回仲間にした相手は調査を省ける（ルールは3つとも開示）、結果画面の「もう一度」、育成画面の存在進化までの進み具合、倍速の3倍。
// 画像: tools/shot.sh <出力先> repeat.js <止める場所> "&quiet=1"（detail / result / training / speed）
export default async function({g,ui,frames,tap,at,log,q}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true; st.orbs=5000;
  st.idk.zashiki={count:2,level:8,form:1}; st.zukan.zashiki={seen:true,rules:[true,false,false],wins:2,befriended:2};
  // 1. 2回までは、ふつうの確認（すぐ腕試しは出ない）
  tap('仲間を探す'); frames(2); Object.assign(st.rumors[0],{idkId:'zashiki',truth:'real'}); tap('噂0'); frames(2); log('2回仲間にした相手: すぐ腕試し '+ui.labels().includes('すぐ腕試し'));
  tap('やめる'); st.zukan.zashiki.befriended=3; tap('噂0'); frames(2); log('3回仲間にした相手: すぐ腕試し '+ui.labels().includes('すぐ腕試し')+' ルール開示 '+JSON.stringify(st.zukan.zashiki.rules)+' 調べにも行ける '+ui.labels().includes('出発')); at('detail');
  tap('すぐ腕試し'); frames(3); log('押すと → '+g.scene.constructor.name+'（'+g.scene.title+'）調査なし');
  // 2. 倍速 1→2→3→1
  const sp=[g.scene.speed]; for(let i=0;i<3;i++){ tap('速さ'); sp.push(g.scene.speed); } log('倍速 '+sp.join('→')); tap('速さ'); tap('速さ'); const t0=g.scene.battle.time; g.scene.update(1/30); log('3倍のとき、1コマで進む時間 '+((g.scene.battle.time-t0)*30).toFixed(1)+'倍'); frames(2); at('speed');
  // 3. 結果画面の「もう一度」（腕試し）
  let b=g.scene.battle; b.befriend=true; b.finish('win'); frames(40); tap('結果を見る'); frames(2); log('腕試しの結果に「もう一度」 '+ui.labels().includes('もう一度')+' 仲間にした回数 '+st.zukan.zashiki.befriended+' 重なり '+st.idk.zashiki.count); at('result');
  tap('もう一度'); frames(3); log('もう一度 → '+g.scene.constructor.name+'（'+g.scene.title+'）'); g.scene.battle.finish('lose'); frames(40); tap('結果を見る'); frames(2); tap('ホームへ'); frames(2);
  // 3回に満たない相手の腕試しには出ない
  st.idk.ittan={count:1,level:5,form:1}; st.zukan.ittan={seen:true,rules:[false,false,false],wins:0,befriended:1}; g.go('battle',{mode:'trial',rumor:{idkId:'ittan',orbs:100,truth:'real'},bossId:'ittan'}); frames(3); g.scene.battle.finish('lose'); frames(40); tap('結果を見る'); frames(2);
  log('1回しか仲間にしていない相手の結果に「もう一度」 '+ui.labels().includes('もう一度')); tap('ホームへ'); frames(2);
  // 侵攻
  tap('人間を攻める'); frames(3); if(g.scene.constructor.name==='StoryScene') tap('とばす'); frames(2); tap('章1'); tap('ステージ1-1'); tap('出撃'); frames(3); g.scene.battle.finish('lose'); frames(40); tap('結果を見る'); frames(2);
  log('侵攻の結果に「もう一度」 '+ui.labels().includes('もう一度')); tap('もう一度'); frames(3); log('もう一度 → '+g.scene.title); g.scene.retreat(); frames(2);
  // 4. 育成画面: 存在進化までの進み具合
  st.idk.kappa={count:8,level:33,form:3};
  const seen=()=>{ const out=[]; const ctx=document.getElementById('game').getContext('2d'); const f=ctx.fillText; ctx.fillText=function(s,...a){ out.push(String(s)); return f.call(this,s,...a); }; frames(1); ctx.fillText=f; return out; };
  tap('育成'); frames(2); tap('育成:kappa'); frames(2); log('育成（河童 Lv33・同じ仲間7体）: '+seen().filter(s=>/存在進化まで|レベル 33|あと\d+体/.test(s)).join(' / ')); at('training');
  tap('育成:jinmenken'); frames(2); log('育成（人面犬 第1形態）: '+seen().filter(s=>/存在進化まで|あと\d+体/.test(s)).join(' / '));
  st.idk.kappa.form=4; tap('育成:kappa'); frames(2); log('存在進化したあとは出ない '+!seen().some(s=>/存在進化まで/.test(s)));
}
