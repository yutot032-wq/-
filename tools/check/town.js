// 段階E: 街（設置・割り当て・昼夜・生産・家の中・自動内装・家具の贈り物・土地拡張）とセーブ・引き継ぎコード
import { exportCode, importCode, loadState } from '../../js/state.js';
import { wishOk, cellAt, townSize, furnitureOf, productionRate } from '../../js/townLogic.js';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  if(q.get('night')) Date.prototype.getHours=()=>22;
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.orbs=5000; st.idk.zashiki={count:1,level:5,form:1};
  tap('街'); frames(3); at('town');
  let sc=g.scene; const tapCell=(x,y)=>{ sc=g.scene; const p=sc.toScreen(x,y); frames(1); if(!ui.tap(p.x,p.y+12*sc.cam.zoom)) sc.onTap(p.x,p.y+12*sc.cam.zoom); frames(1); };
  log('size '+townSize(st)+' cells '+st.town.cells.length);
  tap('建てる'); at('palette'); tap('建物:pond'); tapCell(4,1); tapCell(4,0); tapCell(3,0); tapCell(9,9);
  tap('▶'); tap('建物:old_house'); tapCell(0,2); tap('建物:greengrocer'); tapCell(5,2); tap('おわる'); at('built');
  log('cells '+st.town.cells.length+' orbs '+st.orbs+' (枠の外には置けない)');
  // 割り当て: 河童を得意な八百屋へ、座敷わらしを古い家へ
  tapCell(5,2); tap('持ち主'); at('owner'); tap('持ち主:kappa'); const gg=cellAt(st,5,2);
  log('greengrocer owner '+gg.owner+' wish '+wishOk(st,gg)+' rate '+productionRate(st,gg)+' / candy shop owner '+cellAt(st,2,2).owner);
  tap('とじる'); tapCell(0,2); tap('持ち主'); tap('持ち主:zashiki'); log('old house wish '+wishOk(st,cellAt(st,0,2))); tap('とじる');
  tapCell(1,2); tap('持ち主'); tap('持ち主:jinmenken'); tap('とじる');
  // 工房（持ち主なし）
  tapCell(4,2); at('workshop'); tap('作るもの'); tap('作る:camera'); log('workshop product '+cellAt(st,4,2).product+' labels '+ui.labels().filter(l=>['移動','撤去','回収','持ち主'].includes(l)).join());
  tap('とじる');
  // 時間を進める: 生産と自動内装
  for(const c of st.town.cells) c.last-=95*60*1000;
  sc=g.scene; sc.tick=1; frames(2);
  log('stock workshop '+cellAt(st,4,2).stock+' greengrocer '+gg.stock+' house '+cellAt(st,1,2).stock+' furniture(old house) '+JSON.stringify(furnitureOf(cellAt(st,0,2))));
  at('stock'); tap('まとめて回収'); log('items '+JSON.stringify(st.items)+' orbs '+st.orbs);
  // 歩く住民
  for(let i=0;i<300;i++) g.scene.update(1/30); frames(2); log('walkers '+Object.entries(g.scene.walkers).map(([k,w])=>k+'@'+w.x.toFixed(1)+','+w.y.toFixed(1)).join(' ')); at('walk');
  // 移動・撤去
  tapCell(0,0); tap('移動'); tapCell(0,5); log('moved '+!!cellAt(st,0,5)); tapCell(0,5); tap('撤去'); tap('撤去する'); log('removed '+!cellAt(st,0,5));
  // 土地拡張: 侵攻でステージを落とすと広がる
  for(const id of ['1-1','1-2','1-3','1-4','1-5','2-1','2-2','2-3']) st.invasion.cleared[id]=true; frames(2); log('size after 8 stages '+townSize(st)); at('expanded');
  g.scene.onZoom(1.3,640,360); g.scene.onDrag(30,-20); frames(2);
  // 家の中: 自動内装と家具の贈り物
  tapCell(0,2); tap('中に入る'); frames(3); at('interior');
  tap('家具を贈る'); frames(2); at('giftList'); tap('家具:tv'); frames(2); log('gifts '+JSON.stringify(cellAt(st,0,2).gifts)+' orbs '+st.orbs); at('gifted');
  if(ui.labels().includes('持ち主')) tap('持ち主');
  tap('街へ'); tapCell(1,2); tap('中に入る'); frames(3); at('interior2'); tap('ホーム');
  // セーブと引き継ぎコード
  g.save(); const loaded=loadState(); log('save ok '+(loaded && loaded.town.cells.length===st.town.cells.length && loaded.orbs===st.orbs && loaded.town.cells.find(c=>c.x===0&&c.y===2).gifts.length===1));
  const code=exportCode(st); log('code '+code.slice(0,4)+' len '+code.length+' roundtrip '+(JSON.stringify(importCode(code))===JSON.stringify(loadState()))+' bad '+importCode('こわれたコード'));
  g.openTransfer(); document.getElementById('transfer-export').click(); st.orbs=1; document.getElementById('transfer-import').click(); log('imported orbs '+g.state.orbs+' scene '+g.scene.constructor.name);
}
