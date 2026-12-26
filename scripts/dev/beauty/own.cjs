#!/usr/bin/env node
// The game's OWN camera (so the far stand-ins, the content distance and the haze are the player's), two builds or one:
//   node scripts/dev/beauty/own.cjs OUT.jpg PORT[,PORTBEFORE] day|sunset|night "name,x,z,lookx,lookz[,walk|jetpack];..." [phone] [cols=2] [wait=6000] [q=&x=1]
const fs=require('node:fs'),path=require('node:path'),L=require('../release/lib.cjs');
const [OUT,PORTS,SKY,LIST,...rest]=process.argv.slice(2),has=k=>rest.includes(k),opt=(k,d)=>{const r=rest.find(a=>a.startsWith(k+'='));return r?r.slice(k.length+1):d;};
const [PORT,OLD]=PORTS.split(','),phone=has('phone'),size=phone?{width:393,height:760}:{width:800,height:520},spots=LIST.split(';').map(s=>s.split(',')).map(([n,x,z,lx,lz,r])=>({n,x:+x,z:+z,lx:+lx,lz:+lz,r:r||'walk'})),cols=+opt('cols',OLD?2:Math.min(3,spots.length));
(async()=>{const b=await L.launch('chrome'),shots=[],said=[];try{
 for(const [label,port] of [...(OLD?[['before',OLD]]:[]),['after',PORT]]){const c=await b.newContext({viewport:size,deviceScaleFactor:phone?2:1,isMobile:phone,hasTouch:phone});
  await c.addInitScript(()=>{try{localStorage.setItem('fi-staff','1');localStorage.setItem('fi2-welcome-v1','completed');}catch{}});
  const p=await c.newPage();p.on('pageerror',e=>said.push(label+' PAGE '+e.message.slice(0,200)));p.on('console',m=>{const t=m.text();if(m.type()==='error'&&!/favicon|net::|Failed to load/.test(t))said.push(label+' '+t.slice(0,240));});
  await L.openTitle(p,'http://127.0.0.1:'+port,'time='+SKY+opt('q',''));await L.play(p);await p.waitForFunction(()=>!!window.__fi2,null,{timeout:90000});await p.waitForTimeout(3000);
  await p.addStyleTag({content:'main>*:not(:has(canvas)),button,[class*=hud],[class*=Hud]{opacity:0!important}'});
  for(const s of spots){await p.evaluate(s=>{const F=window.__fi2;F.selectRide(s.r);F.teleport(s.x,s.z,Math.atan2(s.lx-s.x,s.lz-s.z));},s);await p.waitForTimeout(+opt('wait',6000));
   const info=await p.evaluate(()=>{const r=window.__fi2.renderer?.info?.render;return r?[r.calls,r.triangles]:null;});if(info)said.push(`${label} ${s.n} draws ${info[0]} triangles ${info[1]}`);
   const f=OUT.replace(/\.jpg$/,`.${label}.${s.n}.tmp.jpg`);await p.screenshot({path:f,type:'jpeg',quality:88});shots.push([label,s.n,f]);}
  await c.close();}
 const order=OLD?spots.flatMap(s=>['before','after'].map(l=>shots.find(q=>q[0]===l&&q[1]===s.n))):shots,w=phone?300:800,q=await b.newPage({viewport:{width:Math.round(Math.min(1640,w*cols+8*(cols+1))),height:600}});
 await q.setContent('<body style="margin:8px;background:#222;display:grid;gap:8px;grid-template-columns:repeat('+cols+',1fr);font:13px sans-serif;color:#fff">'+order.filter(Boolean).map(([l,n,f])=>'<div style="position:relative"><img style="width:100%;display:block" src="data:image/jpeg;base64,'+fs.readFileSync(f).toString('base64')+'"><b style="position:absolute;left:6px;top:4px;text-shadow:0 0 3px #000">'+(OLD?l.toUpperCase()+' ':'')+n+'</b></div>').join(''));
 await q.waitForTimeout(300);await q.screenshot({path:OUT,type:'jpeg',quality:84,fullPage:true});for(const s of shots)fs.rmSync(s[2],{force:true});console.log('wrote',path.basename(OUT));
}catch(e){console.log('STOP',e.message.slice(0,300));}finally{await b.close();console.log([...new Set(said)].slice(0,40).join('\n'));}})();
