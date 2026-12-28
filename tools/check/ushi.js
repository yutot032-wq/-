// 追加仕様03: 以前の版（追加仕様02まで）のセーブがそのまま読めるか、丑三つの侵攻（深夜をすべて落とすと開く）が出て、勝つと記録されるか。
// 止める場所: night / ushi / detail
import { unitDef, formCheck, exportCode, importCode } from '../../js/state.js';
import { nightCleared } from '../../js/progress.js';
export default async function({g,ui,frames,tap,at,log}){
  const old=await (await fetch('tools/check/old_save_v02.json')).text(); // 追加仕様03を入れる前のコードで作ったセーブ（全クリア・深夜も全部・15体が第3形態・河童25体）
  localStorage.setItem('kaii_check_tmp', old);
  const st=importCode('MD2.'+btoa(unescape(encodeURIComponent(old))));
  if(!st){ let why=''; try{ JSON.parse(old); }catch(e){ why=String(e); } throw new Error('以前のセーブが読めない: '+old.length+'文字 '+old.slice(0,60)+' '+why); }
  log(`以前のセーブ: 霊玉 ${st.orbs} 仲間 ${Object.keys(st.idk).length}体 編成 ${st.party.join()} 丑三つの記録 ${JSON.stringify(st.invasion.ushi)} 深夜を全部落とした ${nightCleared(st)}`);
  log('河童（25体・Lv42・第3形態） '+JSON.stringify(formCheck(st,'kappa'))+' / 口裂け女（3体） '+JSON.stringify(formCheck(st,'kuchisake')));
  const u=unitDef(st,'kappa'); log(`河童の能力値はそのまま計算できる 体力${u.hp} 攻撃${u.atk}`);
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++){ try{ tap('dialog'); }catch{} }
  Object.assign(g.state, st); g.state.battleTip=true; g.save();
  g.go('map'); frames(5); tap('深夜切替'); frames(3); at('night');
  if(!ui.labels().includes('深夜切替')) throw new Error('切替ボタンが無い');
  tap('深夜切替'); frames(3); log('丑三つの侵攻が開いた '+(g.scene.ushi===true)); if(!g.scene.ushi) throw new Error('丑三つが開かない'); at('ushi');
  tap('章5'); frames(2); tap('ステージ5-1'); frames(3); at('detail');
  tap('出撃'); frames(20); const b=g.scene.battle; log(`丑三つの戦闘: ${b.stage.name} レベル${b.stage.level} 敵の倍率×${b.stage.powerMul} 同じ仲間は${b.stage.sameMax}体まで`);
  // 追加仕様08 4-1: 丑三つでも、同じ仲間を何体でも出せる。そのかわり、続けて出すと再出撃までの時間が延びる
  { b.energy=9999; b.deploy('kappa'); const cd1=b.cooldownMax.kappa; if(b.deployBlock('kappa')!=='cooldown') throw new Error('出した直後は、再出撃を待つはず: '+b.deployBlock('kappa'));
    b.cooldowns={}; const block=b.deployBlock('kappa'); const second=b.deploy('kappa'); const cd2=b.cooldownMax.kappa;
    log('同じ仲間の2体目も出せる '+(block===null&&second&&b.allyCount('kappa')===2)+' / 続けて出すと再出撃が延びる '+cd1.toFixed(1)+'秒→'+cd2.toFixed(1)+'秒');
    if(block!==null||!second||b.allyCount('kappa')!==2) throw new Error('丑三つで、同じ仲間の2体目が出せない: '+block); if(!(cd2>cd1)) throw new Error('続けて出しても、再出撃が延びない'); }
  b.finish('win'); for(let i=0;i<40&&!ui.labels().includes('結果を見る');i++) frames(10); tap('結果を見る'); frames(20);
  log('勝つと丑三つの記録に残る '+JSON.stringify(g.state.invasion.ushi)+' 霊玉 '+g.state.orbs);
  if(!g.state.invasion.ushi['5-1']) throw new Error('丑三つの記録が付かない');
  const back=importCode(exportCode(g.state)); log('書き出して読み直しても同じ '+(JSON.stringify(back.invasion)===JSON.stringify(g.state.invasion)));
}
