// week-W6 O4 (the "watching" rest, prepared OFF): what does the seated view of a live exhibition look like at 30 / 24 / 20 rendered
// frames a second? One headless WebKit iPhone (390 x 844), seated in the lower west stand; every display frame for 8 s it records the
// match ball's and the 22 match players' screen positions (the game's own seat camera), then resamples them at each rate: the screen
// jump per rendered frame (px) is what reads as judder. node scripts/dev/stadium-watch-rate.cjs [base] [outJson]
const path=require('path'),fs=require('fs');const WT=path.resolve(__dirname,'../..');const L=require(path.join(WT,'scripts/dev/release/lib.cjs'));
const [base='http://127.0.0.1:10103',out=path.join(WT,'../_recovery-nov20/stadium/w6/watch-rate.json')]=process.argv.slice(2);
const ev=(p,fn,x)=>p.evaluate(fn,x).catch(e=>({__err:String(e.message||e).slice(0,300)}));
L.run('w6-watch-rate',async()=>{const b=await L.launch('webkit');const d={...L.pw().devices['iPhone 13']};delete d.defaultBrowserType;d.viewport={width:390,height:844};
 const ctx=await b.newContext(d);await ctx.addInitScript(L.MUTE);await ctx.addInitScript(()=>{try{localStorage.setItem('fi-staff','1');localStorage.setItem('fi2-welcome-v1','completed');}catch{}});
 const p=await ctx.newPage();await L.openTitle(p,base,'time=day');if(!(await L.play(p)).ok)throw new Error('no play');await p.waitForTimeout(6000);
 await ev(p,()=>{const F=window.__fi2;F.rideRef.current='walk';F.teleport(-330.1,-87.3,0);const y=F.rooftop.surface(-330.1,-87.3,6);F.rooftop.reset(-330.1,-87.3,y);});await p.waitForTimeout(4000);
 for(let i=0;i<8;i++){const r=await ev(p,()=>{const e=document.querySelector('[data-stadium-sit]');if(!e||e.hidden)return null;const q=e.getBoundingClientRect();return {x:q.x+q.width/2,y:q.y+q.height/2};});if(r){await p.touchscreen.tap(r.x,r.y);break;}await p.waitForTimeout(500);}
 await p.waitForTimeout(4000);
 const rec=await ev(p,()=>new Promise(res=>{const F=window.__fi2,c=F.camera,V=c.position.constructor,W=innerWidth,H=innerHeight;
  // the match's moving objects near the pitch (centre -287.5, -53.5): pick the ball + the players by name, else everything that moves
  const cand=[];F.scene.traverse(o=>{if(!o.visible||!o.name)return;const w=o.getWorldPosition(new V());if(Math.hypot(w.x+287.5,w.z+53.5)<70&&/ball|player|kid|bean|match/i.test(o.name))cand.push(o);});
  const t0=performance.now(),rows=[];const tick=()=>{const t=performance.now()-t0;const row=[t];for(const o of cand){const w=o.getWorldPosition(new V()).project(c);row.push(Math.round((w.x+1)*W/2*10)/10,Math.round((1-w.y)*H/2*10)/10);}rows.push(row);
   if(t<8000)requestAnimationFrame(tick);else res({names:cand.map(o=>o.name),rows,seated:!!(F.stadiumSit&&F.stadiumSit.seated)});};requestAnimationFrame(tick);}));
 if(rec.__err)throw new Error(rec.__err);
 // per object: interpolate the track, resample at each rate, the screen jump per rendered frame
 const names=rec.names,rows=rec.rows,T=rows[rows.length-1][0];const at=(k,t)=>{let i=1;while(i<rows.length-1&&rows[i][0]<t)i++;const a=rows[i-1],b=rows[i],f=(t-a[0])/((b[0]-a[0])||1);return [a[1+2*k]+(b[1+2*k]-a[1+2*k])*f,a[2+2*k]+(b[2+2*k]-a[2+2*k])*f];};
 const moving=names.map((n,k)=>{let d=0;for(let i=1;i<rows.length;i++)d+=Math.hypot(rows[i][1+2*k]-rows[i-1][1+2*k],rows[i][2+2*k]-rows[i-1][2+2*k]);return {n,k,d};}).filter(o=>o.d>20).sort((a,b)=>b.d-a.d);
 const res={seated:rec.seated,displayFrames:rows.length,seconds:+(T/1000).toFixed(1),objects:moving.length,rates:{}};
 for(const fps of [30,24,20]){const dt=1000/fps,steps=[];for(const o of moving.slice(0,12)){let prev=at(o.k,0);for(let t=dt;t<T;t+=dt){const q=at(o.k,t);steps.push(Math.hypot(q[0]-prev[0],q[1]-prev[1]));prev=q;}}
  steps.sort((a,b)=>a-b);const q=f=>+steps[Math.min(steps.length-1,Math.floor(f*steps.length))].toFixed(1);res.rates[fps]={framesPerMinute:fps*60,medianPx:q(.5),p95Px:q(.95),maxPx:q(1)};}
 res.fastest=moving.slice(0,4).map(o=>o.n);fs.writeFileSync(out,JSON.stringify(res,null,1));await ctx.close();await b.close();return {ok:true,line:'w6 watch-rate '+JSON.stringify(res.rates)};});
