// 写真モード（立体の街）: 「写真」でボタンや文字が消えて視点だけ動かせる、撮ると画像ができて隅に題名が入る、保存の仕方。
// 動かすには WebGL が要る: CHROME_GL="--use-angle=metal" tools/check.sh photo.js
// 画像: CHROME_GL="--use-angle=metal" tools/shot.sh <出力先> photo.js <止める場所> "&quiet=1"（before / mode / shot）
import { moveIn, cellAt } from '../../js/townLogic.js';
export default async function({g,ui,frames,tap,at,log,q}){
  const Real=Date; const fake=new Real(2026,11,15,Number(q.get('h')||12),0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.idk.zashiki={count:1,level:1,form:1}; moveIn(st,cellAt(st,0,4),'zashiki');
  tap('街'); for(let i=0;i<300&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20)); frames(30);
  const sc=g.scene; log('立体の街 '+sc.constructor.name+' / ボタン '+ui.labels().filter(Boolean).length+'個 「写真」あり '+ui.labels().includes('写真')); at('before');
  tap('写真'); frames(3); const labels=ui.labels().filter(Boolean); log('写真モード: のこるボタン '+labels.join('・')+'（ほかのボタンと文字は消える）');
  const y0=sc.view.cam.yaw, d0=sc.view.cam.dist, x0=sc.view.cam.x; sc.onDrag(40,0,{rotate:true}); sc.onZoom(1.3); sc.onDrag(30,10,{}); frames(2);
  log('視点は動かせる: 回転 '+(sc.view.cam.yaw!==y0)+' 拡大 '+(sc.view.cam.dist!==d0)+' 移動 '+(sc.view.cam.x!==x0)); const sel=sc.selected; sc.onTap(640,360); log('タップしても建物はえらばれない '+(sc.selected===sel)); at('mode');
  // 撮る: 保存の呼び出しを横取りして、できた画像を調べる
  let clicked=null; const orig=HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click=function(){ clicked=this.download; };
  tap('撮る'); for(let i=0;i<100&&!sc.lastPhoto?.how;i++) await new Promise(r=>setTimeout(r,20)); HTMLAnchorElement.prototype.click=orig;
  const p=sc.lastPhoto; const g2=p.canvas.getContext('2d');
  const px=(x,y,w,h)=>{ const d=g2.getImageData(x,y,w,h).data; let lit=0,kinds=new Set(); for(let i=0;i<d.length;i+=4){ if(d[i]>235&&d[i+1]>235&&d[i+2]>235) lit++; kinds.add((d[i]>>4)+','+(d[i+1]>>4)+','+(d[i+2]>>4)); } return {lit,kinds:kinds.size}; };
  const mark=px(p.w-260,p.h-60,250,55), mid=px(p.w/2-200,p.h/2-200,400,400), other=px(10,p.h-60,250,55);
  log('写真 '+p.w+'×'+p.h+' '+Math.round(p.bytes/1024)+'KB 保存の仕方 '+p.how+' ファイル名 '+clicked);
  log('街が写っている（色の種類 '+mid.kinds+'） 右下に題名の白い文字 '+mark.lit+'点（左下は '+other.lit+'点）');
  log('撮った数 '+st.stats.photos); frames(2);
  if(q.get('stop')==='shot'){ document.body.innerHTML='<img style="width:100vw;height:100vh;object-fit:contain;display:block" src="'+p.canvas.toDataURL()+'">'; document.title='STOP shot'; await new Promise(r=>setTimeout(r,300)); throw {stop:true}; }
  tap('写真をやめる'); frames(3); log('もどる: ボタンが戻る '+ui.labels().includes('建てる'));
}
