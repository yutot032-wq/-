// 段階C: 街（設置・割り当て・生産・拡張・中に入る）とセーブ・引き継ぎコード
import { exportCode, importCode, loadState } from '../../js/state.js';
import { wishOk, cellAt } from '../../js/townLogic.js';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  tap('はじめる'); for(let i=0;i<6;i++) tap('dialog');
  const st=g.state; st.orbs=5000;
  tap('街'); frames(3); at('town');
  let sc=g.scene; const tapCell=(x,y)=>{ sc=g.scene; const p=sc.toScreen(x,y); frames(1); if(!ui.tap(p.x,p.y+12*sc.cam.zoom)) sc.onTap(p.x,p.y+12*sc.cam.zoom); frames(1); };
  // 建てる
  tap('建てる'); at('palette'); tap('建物:pond'); tapCell(5,1); tapCell(6,1); tapCell(6,2);
  tap('▶'); tap('建物:house'); tapCell(1,3); tap('建物:old_house'); tapCell(6,3); at('built'); tap('おわる');
  log('cells '+st.town.cells.length+' orbs '+st.orbs);
  // 持ち主
  tapCell(2,3); at('panel'); tap('持ち主'); at('owner'); tap('持ち主:jinmenken');
  log('house owner '+cellAt(st,2,3).owner+' wish '+wishOk(st,cellAt(st,2,3)));
  tap('とじる');
  tapCell(4,3); log('shop owner '+cellAt(st,4,3).owner+' wish(pond near) '+wishOk(st,cellAt(st,4,3)));
  tap('作るもの'); at('product'); tap('作る:bekko_ame'); log('product '+cellAt(st,4,3).product);
  // 生産（時間を進める）
  for(const c of st.town.cells) c.last-=20*60*1000;
  sc.tick=1; frames(2); log('stock shop '+cellAt(st,4,3).stock+' house '+cellAt(st,2,3).stock);
  at('stock');
  tap('回収'); log('items '+JSON.stringify(st.items)); tap('とじる');
  tap('まとめて回収'); log('orbs after collect '+st.orbs);
  // 移動と撤去
  tapCell(0,1); tap('移動'); tapCell(0,6); log('moved tree '+!!cellAt(st,0,6));
  tapCell(0,6); tap('撤去'); at('confirm'); tap('撤去する'); log('removed '+!cellAt(st,0,6));
  // 拡張
  tap('土地を広げる'); log('size '+st.town.sizeIndex); frames(2); at('expanded');
  // ズームとドラッグ
  sc.onZoom(1.3,640,360); sc.onDrag(40,-20); frames(2); at('zoom');
  // 中に入る
  { const p=sc.toScreen(4,3); log('p '+JSON.stringify(p)+' cam '+JSON.stringify(sc.cam)+' grid '+JSON.stringify(sc.toGrid(p.x,p.y+12*sc.cam.zoom))+' mode '+sc.mode+' labels '+ui.labels().join()); }
  tapCell(4,3); log('sel '+!!sc.selected+' same '+(g.scene===sc)+' mode '+sc.mode+' labels '+ui.labels().join()); frames(1); log('sel2 '+!!sc.selected+' labels '+ui.labels().join()); tap('中に入る'); frames(3); at('interior'); tap('持ち主'); frames(2); at('interiorTalk');
  tap('街へ'); tapCell(2,3); tap('中に入る'); frames(3); at('interior2'); tap('ホーム'); at('homeAfter');
  // セーブと引き継ぎコード
  g.save(); const loaded=loadState(); log('save ok '+(loaded && loaded.town.cells.length===st.town.cells.length && loaded.orbs===st.orbs));
  const code=exportCode(st); const back=importCode(code); log('code len '+code.length+' roundtrip '+(JSON.stringify(back)===JSON.stringify(loadState())));
  log('bad code '+importCode('こわれたコード'));
  g.openTransfer(); document.getElementById('transfer-export').click(); log('transfer ui '+document.getElementById('transfer-code').value.slice(0,8));
  st.orbs=1; document.getElementById('transfer-import').click(); log('imported orbs '+g.state.orbs+' scene '+g.scene.constructor.name);
}
