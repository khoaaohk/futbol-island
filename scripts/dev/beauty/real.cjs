#!/usr/bin/env node
// Pictures of the REAL build (a running `next start`), the views of views.cjs, before / after from one server.
//   node scripts/dev/beauty/real.cjs OUT.jpg PORT[,PORTBEFORE] day|sunset|night view,view,... [phone] [on|off|both] [cols=2] [q=&more=1]
// off = &lag_walls=0 (the whole old island, built on the device). With two ports the first column comes from the second port.
const fs=require('node:fs'),path=require('node:path');
const L=require('../release/lib.cjs'),V=process.env.VIEWS?JSON.parse(fs.readFileSync(process.env.VIEWS,'utf8')):require('./views.cjs');
const [OUT,PORTS,SKY,LIST,...rest]=process.argv.slice(2),has=k=>rest.includes(k),opt=(k,d)=>{const r=rest.find(a=>a.startsWith(k+'='));return r?r.slice(k.length+1):d;};
const [PORT,OLD]=PORTS.split(','),phone=has('phone'),names=LIST.split(',').filter(n=>V[n]),modes=has('both')||OLD?['off','on']:has('off')?['off']:['on'],size=phone?{width:393,height:760}:{width:800,height:520},cols=+opt('cols',modes.length>1?2:Math.min(3,names.length)),wait=+opt('wait',2600);
(async()=>{const b=await L.launch('chrome'),shots=[],said=[];try{
 for(const mode of modes){const c=await b.newContext({viewport:size,deviceScaleFactor:phone?2:1,isMobile:phone,hasTouch:phone});
  await c.addInitScript(()=>{try{localStorage.setItem('fi-staff','1');localStorage.setItem('fi2-welcome-v1','completed');}catch{}});
  const p=await c.newPage();p.on('pageerror',e=>said.push(mode+' PAGE '+e.message.slice(0,200)));p.on('console',m=>{const t=m.text();if(m.type()==='error'&&!/favicon|net::|Failed to load/.test(t))said.push(mode+' '+t.slice(0,240));});
  await L.openTitle(p,'http://127.0.0.1:'+(mode==='off'&&OLD?OLD:PORT),'time='+SKY+(mode==='off'&&!OLD?'&lag_walls=0':'')+opt('q',''));await L.play(p);await p.waitForFunction(()=>!!window.__fi2,null,{timeout:90000});await p.waitForTimeout(3000);
  await p.addStyleTag({content:'main>*:not(:has(canvas)),button,[class*=hud],[class*=Hud]{opacity:0!important}'});
  await p.evaluate(()=>{const F=window.__fi2,cam=F.camera,o=cam.updateMatrixWorld;cam.updateMatrixWorld=function(f){const w=window.__cam;if(w){cam.position.set(w[0],w[1],w[2]);cam.up.set(0,1,0);if(w[6]&&cam.fov!==w[6]){cam.fov=w[6];cam.updateProjectionMatrix();}cam.lookAt(w[3],w[4],w[5]);}return o.call(cam,f);};});
  for(const n of names){const v=V[n];await p.evaluate(v=>{const F=window.__fi2;window.__cam=null;F.selectRide('walk');const dx=v[0]-v[3],dz=v[2]-v[5],l=Math.hypot(dx,dz)||1;F.teleport(v[0]+dx/l*4,v[2]+dz/l*4,Math.PI);window.__cam=v;},[...v.slice(0,6),phone?Math.min(75,(v[6]||50)*1.25):v[6]||50]);
   await p.waitForTimeout(wait);const info=await p.evaluate(()=>{const r=window.__fi2.renderer?.info?.render;return r?[r.calls,r.triangles]:null;});if(info)said.push(`${mode} ${n} draws ${info[0]} triangles ${info[1]}`);
   const f=OUT.replace(/\.jpg$/,`.${mode}.${n}.tmp.jpg`);await p.screenshot({path:f,type:'jpeg',quality:88});shots.push([mode,n,f]);}
  await c.close();}
 // the sheet
 const order=modes.length>1?names.flatMap(n=>modes.map(m=>shots.find(s=>s[0]===m&&s[1]===n))):shots,w=phone?300:800/Math.max(1,cols/2),q=await b.newPage({viewport:{width:Math.round(w*cols+8*(cols+1)),height:600}});
 await q.setContent('<body style="margin:8px;background:#222;display:grid;gap:8px;grid-template-columns:repeat('+cols+',1fr);font:13px sans-serif;color:#fff">'+order.filter(Boolean).map(([m,n,f])=>'<div style="position:relative"><img style="width:100%;display:block" src="data:image/jpeg;base64,'+fs.readFileSync(f).toString('base64')+'"><b style="position:absolute;left:6px;top:4px;text-shadow:0 0 4px #000">'+(modes.length>1?(m==='off'?'BEFORE ':'AFTER '):'')+n+'</b></div>').join('')+'</body>');
 await q.waitForTimeout(300);await q.screenshot({path:OUT,type:'jpeg',quality:84,fullPage:true});for(const s of shots)fs.rmSync(s[2],{force:true});console.log('wrote',path.basename(OUT));
}catch(e){console.log('STOP',e.message.slice(0,300));}finally{await b.close();console.log([...new Set(said)].slice(0,60).join('\n'));}})();
