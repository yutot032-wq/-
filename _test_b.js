// 段階B: タイトル→ホーム→噂→調査→遭遇→戦闘→結果→ホーム
import { SCENARIOS } from './tools/sim.mjs';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  at('title');
  tap('はじめる');
  at('tutorial');
  for(let i=0;i<5;i++) tap('dialog');
  at('home');
  tap('先頭の怪異'); frames(5); at('speech');
  tap('編成'); at('formation'); tap('ホーム');
  tap('設定'); at('settings'); tap('音量−'); tap('ホーム');
  tap('調査に出る'); at('rumor');
  tap('噂0'); at('detail');
  tap('出発'); frames(10); at('travel');
  tap('スキップ'); at('site0');
  tap('場所0'); tap('場所2'); tap('場所4'); at('site');
  tap('先へ進む'); frames(20); at('enc0');
  tap('スキップ'); frames(20); at('enc1'); tap('スキップ'); frames(30); at('enc2'); tap('スキップ'); frames(30); at('enc3');
  tap('戦う'); frames(3); at('battle0');
  const sc=g.scene, b=sc.battle, s={}; const id=b.bossId; log('boss '+id+' known '+sc.known.join());
  let n=0; const mid=+(q.get('mid')||12);
  while(!b.result && b.time<600){ sc.update(1/30); if(n++%6===0) SCENARIOS[id].play(b,s); if(stop==='battle' && b.time>mid){ at('battle'); } }
  log('result '+b.result+' befriend '+b.befriend+' rules '+b.rules.map(r=>r.status).join()+' t='+Math.round(b.time));
  frames(40); at('battleEnd');
  tap('結果を見る'); at('result');
  log('owned '+Object.keys(g.state.yokai).join()+' orbs '+g.state.orbs+' progress '+g.state.progress+' items '+JSON.stringify(g.state.items));
  tap('ホームへ'); at('home2');
  tap('調査に出る'); at('rumor2');
  log('rumors '+g.state.rumors.map(r=>r.yokaiId+':'+r.cred+':'+r.truth).join(' '));
}
