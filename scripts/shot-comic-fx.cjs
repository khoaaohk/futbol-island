/* Comic effects review: before | after frame strips (dev server only; not part of any test run). Usage:
   node scripts/shot-comic-fx.cjs <outDir> [time=day|sunset|night] [groups=1,2,3,4,5,6] [tag=r1] [phone=1] [only=after] [off=3.2] [fwd=0] (stage offset from the player: right, forward)
   Loads /play?look=comic&fx=0 (the shipped effects inside the comic world = before) and /play?look=comic (after), holds the game
   loop, builds its OWN effect instances beside the player through the dev stage (lib/dev/fxStage.ts, window.__fxStage), steps
   each with a fixed dt and shoots 6 frames across its life. One PNG per group: for each effect a "before" row over an "after" row.
   phone=1: one 390 x 844 capture of a kick (trail + impact) and a goal burst instead. */
const {chromium}=require('playwright'),fs=require('node:fs'),os=require('node:os');
const arg=Object.fromEntries(process.argv.slice(3).map(a=>a.split('=')));
const out=process.argv[2]||'/tmp/fxshots',time=arg.time||'day',groups=(arg.groups||'1,2,3,4,5,6').split(',').map(Number),phone=!!arg.phone,tag=arg.tag?'-'+arg.tag:'';
const base=process.env.FUTBOL_BASE_URL||'http://localhost:9318/play';
const W=phone?390:960,H=phone?844:720,CW=240,CH=180;
const shell=(()=>{if(process.env.PW_CHROME)return process.env.PW_CHROME;const d=os.homedir()+'/Library/Caches/ms-playwright';try{for(const n of fs.readdirSync(d).filter(n=>n.startsWith('chromium_headless_shell-')).sort().reverse()){const f=`${d}/${n}/chrome-headless-shell-mac-arm64/chrome-headless-shell`;if(fs.existsSync(f))return f;}}catch{}return undefined;})();

/* Runs in the page: the stage. */
function stage(){
 const F=window.__fi2,S=window.__fxStage,T=S.T,scene=F.scene,cam=F.camera,r=F.renderer;
 const pp=F.player.root.position.clone(),right=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0);right.y=0;right.normalize();
 const fwd=new T.Vector3().subVectors(pp,cam.position);fwd.y=0;fwd.normalize();
 const G=pp.y,P=pp.clone().addScaledVector(right,window.__fxOff||3.2).addScaledVector(fwd,window.__fxFwd||0);P.y=G+1;
 const inst={},roots={};
 const get=(name,add,a,b)=>{if(!inst[name]){inst[name]=S.make[name](a,b);roots[name]=inst[name].root||inst[name].mesh;}if(add&&roots[name])scene.add(roots[name]);return inst[name];};
 const yawR=Math.atan2(right.x,right.z),yawCam=Math.atan2(-fwd.x,-fwd.z),C='#fff1b3';
 const BE=()=>get('createBallEffects',true);
 const D={
  trail:{g:1,d:10,times:[.1,.18,.26,.34,.42,.5],init(){const o=BE();o.shape.ribbon=.14;o.shape.ghosts=14;this.o=o;this.p=new T.Vector3();o.update(.016,P,false,false,cam,0,-1,C,'classic');},
   step(t,dt){this.p.copy(P).addScaledVector(right,-3.4+t*13);this.p.y=P.y-.4+Math.sin(Math.min(1,t/.55)*Math.PI)*1.3;this.o.update(dt,this.p,true,false,cam,.8,-1,C,'classic');},end(){this.o.shape.ribbon=0;this.o.update(.016,P,false,false,cam,0,-1,C,'classic');}},
  walktrail:{g:1,d:8,times:[.1,.2,.3,.4,.5,.6],init(){const o=BE();o.shape.ribbon=0;this.o=o;this.p=new T.Vector3();o.update(.016,P,false,false,cam,0,-1,C,'classic');},
   step(t,dt){this.p.copy(P).addScaledVector(right,-2.5+t*8);this.p.y=G+.3+Math.abs(Math.sin(t*9))*.5;this.o.update(dt,this.p,true,false,cam,.3,-1,C,'classic');},end(){this.o.update(.016,P,false,false,cam,0,-1,C,'classic');}},
  impact:{g:1,d:5,times:[.02,.07,.13,.2,.27,.33],init(){this.o=BE();this.o.impact(P.x,P.y,P.z);},step(t,dt){this.o.update(dt,P,false,false,cam,0,-1,C,'classic');}},
  launch:{g:1,d:7,times:[.03,.1,.2,.3,.4,.5],init(){this.o=BE();this.o.launch(P.x,P.y,P.z,.9);},step(t,dt){this.o.update(dt,P,false,false,cam,0,-1,C,'classic');}},
  charge:{g:1,d:4,times:[.1,.3,.5,.7,.9,1],init(){this.o=BE();},step(t,dt){this.o.update(dt,P,false,false,cam,0,Math.min(1,t),C,'classic');},end(){this.o.update(.016,P,false,false,cam,0,-1,C,'classic');}},
  goal:{g:1,d:4.5,times:[.02,.08,.15,.22,.3,.38],init(){this.o=get('createGoalFrameBurst',true);this.o.trigger(P.x,P.y,P.z);},step(t,dt){this.o.update(dt,cam,false);}},
  hit:{g:1,d:7,times:[.05,.15,.3,.45,.62,1.2],init(){this.o=get('createBallReactions',false,scene);this.o.hit({id:'s'+(this.n=(this.n||0)+1),x:P.x,y:G,z:P.z},3,0,'classic');},step(t,dt){this.o.update(dt,cam,false,true);},end(){this.o.update(5,cam,false,true);}},
  arrival:{g:1,d:9,times:[.2,.6,1.1,1.7,2.3,2.9],init(){this.o=get('createCharacterArrival',false,scene);this.o.restart();},step(t,dt){this.o.update(dt,P.x,G,P.z,false,true);},end(){this.o.update(4,P.x,G,P.z,false,false);}},
  dust:{g:2,d:6,times:[.03,.1,.2,.3,.42,.55],init(){this.o=get('createLandingDust',true);this.o.trigger(P.x,G,P.z,.9,false,false);},step(t,dt){this.o.update(dt);}},
  ridetrail:{g:2,d:8,times:[.15,.3,.45,.6,.75,.9],init(){this.o=get('createRideTrail',true);},step(t,dt){const x=P.x+right.x*(-3+t*8),z=P.z+right.z*(-3+t*8);this.o.update(x,G,z,yawR,14,dt,true,false,'comet',false);},end(){this.o.update(P.x,G,P.z,yawR,0,1,false,true,'comet',false);}},
  jet:{g:2,d:8,times:[.1,.2,.3,.4,.5,.6],init(){this.o=get('createJetExhaust',true);},step(t,dt){this.o.update(P.x,G+2.4,P.z,yawCam,G,dt,true,true,false);},end(){this.o.update(P.x,G,P.z,0,G,1,false,false,true);}},
  sonic:{g:2,d:11,times:[.05,.15,.25,.35,.45,.58],init(){this.o=get('createSonicBurst',true);this.o.trigger(P.x,G+.8,P.z,yawR+.5,false,'#b8fff0',false,'classic');},step(t,dt){this.o.update(dt,false);}},
  flight:{g:2,d:10,times:[.15,.3,.45,.6,.75,.9],init(){this.o=get('createFlightTrail',true);},step(t,dt){const x=P.x+right.x*(-4+t*10),z=P.z+right.z*(-4+t*10);this.o.update(x,G+1.6,z,yawR,14,dt,'classic',true,true,false);},end(){this.o.update(P.x,G,P.z,0,0,1,'classic',false,false,true);}},
  heli:{g:2,d:10,times:[.15,.3,.45,.6,.75,.9],init(){this.o=get('createFlightTrail',true);},step(t,dt){const x=P.x+right.x*(-2+t*4),z=P.z+right.z*(-2+t*4);this.o.update(x,G+1.2,z,yawR,6,dt,'helicopter',true,true,false);},end(){this.o.update(P.x,G,P.z,0,0,1,'helicopter',false,false,true);}},
  boundary:{g:2,d:8,times:[.08,.2,.35,.5,.65,.76],init(){this.o=get('createBoundaryFeedback',true);this.o.update(.3,false,cam);this.o.hit(P.x,G,P.z,-fwd.x,-fwd.z,1);},step(t,dt){this.o.update(dt,false,cam);}},
  splash:{g:2,d:9,times:[.05,.15,.3,.45,.65,.85],init(){this.o=BE();this.o.splashDown(P.x,G+.03,P.z,1.2,false);},step(t,dt){this.o.update(dt,P,false,false,cam,0,-1,C,'classic');}},
  glide:{g:2,d:14,times:[.15,.3,.45,.6,.75,.9],init(){this.o=get('createParachuteTrail',true);},step(t,dt){this.o.update(P.x,G-3.5,P.z,yawCam+Math.PI/2,dt,true,false);},end(){this.o.update(P.x,G,P.z,0,2,false,true);}},
  pickup:{g:3,d:7,times:[.05,.2,.45,.7,1,1.4],init(){this.o=get('createCoinEffects',true,new T.SphereGeometry(.3,12,8));this.o.collect({x:P.x,y:G,z:P.z});},step(t,dt){this.o.update(dt,false);}},
  rings:{g:5,d:9,times:[.03,.1,.18,.26,.36,.46],init(){const o=this.o=get('createFxRings',true);o.update(0,false);const c=new T.Color('#ffd257'),b=new T.Color('#6ad0ff'),w=new T.Color('#ffffff');o.spawn('flare',P.x-2,G+.3,P.z,c);o.spawn('impact',P.x,G+.3,P.z,w);o.spawn('got',P.x+2.2,G+.3,P.z,b);o.spawn('poke',P.x,G+.3,P.z+2.2,c);o.landing(true,P.x-1.5,G+.3,P.z+2.2,b);},step(t,dt){this.o.update(dt,true);},end(){this.o.update(0,false);}},
  hover:{g:4,d:10,ly:1.3,times:[.03,.08,.15,.4,.7,1],init(){this.o=get('createNpcHover',false,scene,'fx-stage-hover');scene.add(this.o.root);this.o.update(null,1,false);this.T={id:'stage'+(this.n=(this.n||0)+1),x:P.x,y:G+(window.__fxLift||0),z:P.z};},step(t,dt){this.o.update(this.T,dt,false);},end(){this.o.update(null,0,true);}},
  marker:{g:4,d:8,ly:.2,times:[.1,.3,.5,.7,.9,1.1],init(){this.o=get('createLandingMarker',true);},step(t,dt){this.o.update({x:P.x,z:P.z},G+6,()=>G,true,t,false,1.6);},end(){this.o.update(null,G,()=>G,false,9,true,1);}},
  field:{g:4,d:7,times:[.1,.3,.5,.6,.7,.9],init(){this.o=get('createForceFields',true,4);},step(t,dt){const o=this.o;o.begin();o.add(P.x,G,P.z,Math.min(1,t*5),1,0,t>.5?(t-.5)/.4:1,-fwd.x,.3,-fwd.z,.3);o.end(dt,false);},end(){this.o.begin();this.o.end(0,true);}},
  danger:{g:5,d:8,times:[.1,.25,.4,.55,.7,.85],init(){this.o=get('createKnockoutTelegraphs',false,scene,4,4);this.h=[{x:P.x+2,z:P.z,time:.2,ko:false},{x:P.x-2,z:P.z+1,time:.3,ko:true}];},step(t,dt){this.o.update([],this.h,t,Math.min(1,t*1.5),{x:P.x,z:P.z},false);},end(){this.o.update([],[],9,0,null,false);}},
  change:{g:6,d:7,times:[.05,.15,.25,.35,.45,.55],init(){this.o=get('createRideChange',true);this.o.trigger(1.2);},step(t,dt){this.o.update(dt,P.x,G+(window.__fxLift||0),P.z,false);}},
  crater:{g:6,d:9,ly:.3,times:[.05,.2,.5,2,4.4,5.2],init(){this.o=get('createCraterEffect',true);this.o.trigger(P.x,G+(window.__fxLift||0),P.z);},step(t,dt){this.o.update(dt,false);},end(){this.o.update(9,false);}},
  join:{g:6,d:9,ly:.8,times:[.1,.3,.5,.7,.9,1.1],init(){this.o=get('createJoinMarkers',false,scene);this.o.setColour('#ff5a4d');this.pts=new Float32Array(15);for(let i=0;i<5;i++){this.pts[i*3]=P.x+right.x*(i-2)*.9+fwd.x*2;this.pts[i*3+1]=G+.6+(i%2)*.9;this.pts[i*3+2]=P.z+right.z*(i-2)*.9+fwd.z*2;}},
   step(t,dt){const L=window.__fxLift||0;this.o.passTarget(P.x,G+L,P.z,t,false,P.x-right.x*5,P.z-right.z*5);this.o.aim(this.pts,1,cam,t,false);this.o.callPing(0,P.x+right.x*2.4,G,P.z+right.z*2.4,1,t,false);this.o.you(P.x-right.x*2.4,G+L,P.z-right.z*2.4,yawR);},end(){this.o.hide();}},
  keeper:{g:6,d:10,ly:.3,times:[.1,.3,.5,.7,.9,1.1],init(){this.o=get('createKeeperMarkers',false,scene);},step(t,dt){this.o.show(P.x,G+(window.__fxLift||0),P.z,yawCam,2.2,{x:P.x+fwd.x*2,z:P.z+fwd.z*2,yaw:yawCam,width:6},1,t,false,dt);},end(){this.o.hide();}},
  count:{g:6,d:16,ly:7,times:[.05,.15,.3,.45,.6,.75],init(){if(!this.grp){this.grp=new T.Group();scene.add(this.grp);}this.grp.position.set(P.x,G,P.z);this.o=get('createKnockoutCountdown',false,this.grp);},step(t,dt){this.o.update(0,t,false);},end(){this.o.update(0,5,false);}},
  rjet:{g:6,d:8,times:[.1,.2,.3,.4,.5,.6],init(){this.o=get('createRemoteJets',true);},step(t,dt){this.o.begin();this.o.emit(0,P.x,G+2.4,P.z,yawCam,G,true);this.o.end(dt,false);},end(){this.o.begin();this.o.end(2,false);}},
  ...(window.__fxStageMore?window.__fxStageMore({T,scene,cam,P,G,right,fwd,get,yawR,yawCam}):{}),
 };
 const view=(d,look)=>{const a=look||P;cam.position.copy(a).addScaledVector(fwd,-d*.86);cam.position.y=a.y+d*.5;cam.lookAt(a.x,a.y-.1,a.z);cam.updateMatrixWorld(true);};
 let cur=null,t=0;
 return {names:g=>Object.keys(D).filter(k=>D[k].g===g),times:k=>D[k].times,
  start(k){for(const n in roots)if(roots[n]&&roots[n].parent===scene&&!/Reactions|Arrival/.test(n))scene.remove(roots[n]);cur=D[k];t=0;cur.init();view(cur.d,cur.ly!=null?new T.Vector3(P.x,G+cur.ly,P.z):undefined);},
  to(tt){const dt=1/60;while(t<tt-1e-6){t+=dt;cur.step(t,dt);}r.render(scene,cam);},
  end(){if(cur&&cur.end)cur.end();cur=null;},
  combo(){/* phone: a kick trail arriving, its impact and a goal-frame burst in one frame */const o=BE();o.shape.ribbon=.14;const p=new T.Vector3(),A=pp.clone().addScaledVector(right,1.6);A.y=G+1.6;o.update(.016,A,false,false,cam,0,-1,C,'classic');
   for(let i=1;i<=22;i++){const tt=i/60;p.copy(A).addScaledVector(right,-2.6+tt*7).addScaledVector(fwd,-1+tt*3);p.y=A.y-.6+Math.sin(tt*2.6)*1.2;o.update(1/60,p,true,false,cam,.9,-1,C,'classic');}
   o.impact(p.x,p.y,p.z);const g=get('createGoalFrameBurst',true);g.trigger(p.x+.4,p.y+.9,p.z);for(let i=0;i<6;i++){o.update(1/60,p,true,false,cam,.9,-1,C,'classic');g.update(1/60,cam,false);}
   const d=get('createLandingDust',true);d.trigger(pp.x-1.4,G,pp.z+.6,.9,false,false);for(let i=0;i<7;i++)d.update(1/60);r.render(scene,cam);},
  stats:()=>({fx:S.fxStats,calls:r.info.render.calls,tris:r.info.render.triangles}),
 };
}

async function load(browser,fx){
 const ctx=await browser.newContext({viewport:{width:W,height:H},deviceScaleFactor:phone?2:1,hasTouch:phone,isMobile:phone});const p=await ctx.newPage();
 p.on('pageerror',e=>console.log('PAGEERROR',String(e).slice(0,300)));p.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|THREE/i.test(m.text()))console.log('CONSOLE',m.text().slice(0,400));});
 await p.addInitScript(()=>{localStorage.setItem('fi-staff','1');sessionStorage.setItem('fi2-in-game','1');localStorage.setItem('fi2-welcome-v1','completed');
  const raf=window.requestAnimationFrame.bind(window);window.__raf=raf;window.__hold=false;window.requestAnimationFrame=cb=>raf(t=>{if(window.__hold)return;cb(t);});});
 await p.goto(`${base}?look=comic&time=${time}&from=arcade${fx?'':'&fx=0'}`,{timeout:600000,waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__fi2&&window.__fi2.renderer&&window.__fi2.world&&window.__fi2.player&&window.__fxStage&&!document.querySelector('[data-island-return-loading]'),null,{timeout:600000});await p.waitForTimeout(7000);
 if(arg.at){const [x,z,yaw]=arg.at.split(',').map(Number);await p.evaluate(([x,z,yaw])=>window.__fi2.teleport&&window.__fi2.teleport(x,z,yaw||0),[x,z,yaw]);await p.waitForTimeout(4000);}
 await p.evaluate(`window.__fxOff=${Number(arg.off)||3.2};window.__fxFwd=${Number(arg.fwd)||0};window.__fxLift=${Number(arg.lift)||0};window.__hold=true;window.__st=(${stage.toString()})();`);await p.waitForTimeout(300);
 return {ctx,p};
}
const present=p=>p.evaluate(()=>new Promise(r=>window.__raf(()=>window.__raf(r))));

(async()=>{fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true,executablePath:shell,args:['--mute-audio','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']});
 try{
  if(phone){const {ctx,p}=await load(browser,true);await p.evaluate(()=>window.__st.combo());await present(p);await p.screenshot({path:`${out}/fx-phone-kick-goal-${time}${tag}.png`});console.log('phone',JSON.stringify(await p.evaluate(()=>window.__st.stats())));await ctx.close();return;}
  const shots={};// name -> {before:[b64],after:[b64]}
  for(const fx of (arg.only==='after'?[true]:[false,true])){const {ctx,p}=await load(browser,fx);
   for(const g of groups)for(const k of await p.evaluate(g=>window.__st.names(g),g)){const times=await p.evaluate(k=>{window.__st.start(k);return window.__st.times(k);},k),row=[];
    for(const t of times){await p.evaluate(t=>window.__st.to(t),t);await present(p);row.push((await p.screenshot({clip:{x:W/2-CW/2*1.5,y:H/2-CH/2*1.5,width:CW*1.5,height:CH*1.5}})).toString('base64'));}
    await p.evaluate(()=>window.__st.end());(shots[k]=shots[k]||{g,times})[fx?'after':'before']=row;}
   console.log(fx?'after':'before',JSON.stringify(await p.evaluate(()=>window.__st.stats())));await ctx.close();}
  const sp=await (await browser.newContext({viewport:{width:CW*6+70,height:800}})).newPage();
  for(const g of groups){const rows=Object.entries(shots).filter(([,v])=>v.g===g);if(!rows.length)continue;const n=rows.reduce((s,[,v])=>s+(v.before?1:0)+(v.after?1:0),0);
   await sp.setViewportSize({width:CW*6+70,height:n*CH});await sp.setContent('<body style="margin:0;background:#222"><canvas id="c"></canvas>');
   await sp.evaluate(async({rows,CW,CH,n})=>{const c=document.getElementById('c');c.width=CW*6+70;c.height=n*CH;const g=c.getContext('2d');g.fillStyle='#222';g.fillRect(0,0,c.width,c.height);let y=0;
    for(const [name,v] of rows)for(const side of ['before','after']){if(!v[side])continue;g.fillStyle=side==='after'?'#ffd257':'#bbb';g.font='bold 12px sans-serif';g.fillText(name,4,y+CH/2-8);g.fillText(side,4,y+CH/2+8);
     for(let i=0;i<v[side].length;i++){const im=new Image();im.src='data:image/png;base64,'+v[side][i];await im.decode();g.drawImage(im,70+i*CW,y,CW,CH);g.fillStyle='rgba(0,0,0,.55)';g.fillRect(70+i*CW,y,38,13);g.fillStyle='#fff';g.font='10px sans-serif';g.fillText(v.times[i].toFixed(2)+'s',72+i*CW,y+10);}y+=CH;}},{rows,CW,CH,n});
   await sp.locator('#c').screenshot({path:`${out}/fx-g${g}-${time}${tag}.png`});console.log('wrote',`${out}/fx-g${g}-${time}${tag}.png`);}
 }finally{await browser.close();}})().catch(e=>{console.error(String(e).slice(0,900));process.exit(1);});
