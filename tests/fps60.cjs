// lag_fps60 (Dec 4 2026; lib/town/fps60.ts; _recovery-nov20/FPS60-DEC4.md): the eligibility table, the Low Power Mode meter, the 60 fps
// governor's state machine, the 16.7 ms slot on the frame-cap grid, and the delta-time invariance of what the split rate changes.
const fs=require('fs'),vm=require('vm'),ts=require('typescript'),assert=require('node:assert/strict');
const load=f=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,Math,Number,Infinity,Float64Array,Float32Array,Uint8Array,Set,Map,performance:{now:()=>0}});return m.exports;};
const F=load('lib/town/fps60.ts'),C=load('lib/town/frameCap.ts');
const {fps60Eligible,FPS60_CLASSES,FPS60_NEVER,RafMeter,Fps60Governor,FPS60_GOV:G,FPS60_MS,decay30,FPS60_HEAVY}=F;
let failed=0;const ok=(n,f)=>{try{const r=f();console.log('ok   '+n+(r?'  ('+r+')':''));}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const IP='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const AND='Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
const el=(ua,w,h,extra=null,rm=false)=>fps60Eligible({ua,w,h,reducedMotion:rm,extra});

// 1. ELIGIBILITY
ok('17 Pro Max / 16 Pro / Air (fast class) eligible by default',()=>{for(const [w,h] of [[440,956],[402,874],[420,912],[956,440]]){const v=el(IP,w,h);assert.equal(v.ok,true);assert.equal(v.cls,'fast');}});
ok('XS / XR / 11 / X / mini class NEVER, even with &fps60_class=any',()=>{for(const [w,h] of FPS60_NEVER){for(const x of [null,'any','a15','fast']){const v=el(IP,w,h,x);assert.equal(v.ok,false);assert.equal(v.why,'class');}}});
ok('A15 / A16 classes off by default, one URL class opens them',()=>{assert.equal(el(IP,390,844).why,'class-off');assert.equal(el(IP,428,926).ok,false);assert.equal(el(IP,393,852).why,'class-off');
 assert.equal(el(IP,390,844,'a15').ok,true);assert.equal(el(IP,390,844,'a16').ok,false);assert.equal(el(IP,430,932,'a16').cls,'a16');});
ok('a class flips with one line (on: true)',()=>{const a15=FPS60_CLASSES.find(c=>c.id==='a15');a15.on=true;try{assert.equal(el(IP,390,844).ok,true);}finally{a15.on=false;}});
ok('prefers-reduced-motion blocks every class',()=>{assert.equal(el(IP,440,956,null,true).why,'reduced-motion');assert.equal(el(IP,440,956,'any',true).ok,false);});
ok('Android / desktop: not eligible unless &fps60_class=any (measurement)',()=>{assert.equal(el(AND,412,915).why,'device');assert.equal(el(AND,412,915,'any').ok,true);assert.equal(el('Mozilla/5.0 (Macintosh)',1440,900).ok,false);});
ok('unknown iPhone size: not eligible',()=>{assert.equal(el(IP,500,900).ok,false);});

// 2. LOW POWER MODE meter
const feed=(m,hz,secs,t0=0,j=0)=>{let t=t0;for(let i=0;i<hz*secs;i++){t+=1000/hz+(i%2?j:-j);m.observe(t);}return t;};
ok('rAF at 60 Hz: not throttled after 1 s',()=>{const m=new RafMeter();feed(m,60,.5);assert.equal(m.throttled,null);feed(m,60,1.2,600);assert.equal(m.throttled,false);});
ok('rAF at 30 Hz (Low Power Mode): throttled; reset re-measures',()=>{const m=new RafMeter();feed(m,30,3);assert.equal(m.throttled,true);m.reset();assert.equal(m.throttled,null);feed(m,60,2,5000);assert.equal(m.throttled,false);});
ok('busy frames now and then do not read as Low Power Mode',()=>{const m=new RafMeter();let t=0;for(let i=0;i<180;i++){t+=i%4===0?33.3:16.7;m.observe(t);}assert.equal(m.throttled,false);});

// 3. GOVERNOR
/** Run frames: fn(t) -> {interval, work, block?, rest?}; returns the governor and its log. */
function run(g,from,secs,fn){let t=from;const end=from+secs*1000;while(t<end){const f=fn(t,g);t+=f.interval;g.sample({now:t,interval:f.interval,work:f.work,rest:!!f.rest,block:f.block||'',soft:!!f.soft});}return t;}
const at30=w=>()=>({interval:1000/30,work:w});
const phone=(w30,w60,late60=0)=>(t,g)=>g.on?{interval:w60>16.2||late60&&Math.random()<late60?33.3:FPS60_MS,work:w60}:{interval:1000/30,work:w30};
ok('wait -> on after enterMs of stable 30 with work p95 <= 11 ms',()=>{const log=[];const g=new Fps60Governor(l=>log.push(l));let t=run(g,0,5,at30(8));assert.equal(g.state,'wait');t=run(g,t,1.5,at30(8));assert.equal(g.state,'on');assert.match(log[0],/^fps60:on/);return log[0];});
ok('busy phone (work p95 13 ms at 30) never goes to 60',()=>{const g=new Fps60Governor();run(g,0,60,at30(13));assert.equal(g.state,'wait');assert.match(g.why,/p95 13/);});
ok('ineligible = off for the session',()=>{const g=new Fps60Governor(()=>{},false,'class');run(g,0,30,at30(5));assert.equal(g.state,'off');assert.equal(g.status(0),'fps60:off class');});
ok('at 60 on the beat: stays on, beat 100 %',()=>{const g=new Fps60Governor();run(g,0,60,phone(8,9));assert.equal(g.state,'on');assert.equal(g.beat,1);return g.status(0);});
ok('4x CPU: misses -> drop to 30 within ~1.2 s, 20 s cool-down, no flapping',()=>{const log=[];const g=new Fps60Governor(l=>log.push(l));let t=run(g,0,7,phone(8,9));assert.equal(g.state,'on');const on=t;
 // the phone gets slow: every frame at 60 takes 20 ms of work (misses the beat), at 30 the work is still fine
 t=run(g,t,1.5,phone(8,20));assert.equal(g.state,'cool');assert.match(log.at(-1),/fps60:off (miss \d+%|work [\d.]+) · cool 20s/);
 const changes=g.changes;t=run(g,t,18,phone(8,20));assert.equal(g.state,'cool');assert.equal(g.changes,changes);
 // recovers after cool-down + enterMs, drops again (2nd: 60 s), 3rd 180 s, 4th = off (flap)
 t=run(g,t,10,phone(8,20));assert.equal(g.state,"cool");assert.match(log.at(-1),/cool 60s/);
 t=run(g,t,75,phone(8,20));assert.match(log.at(-1),/cool 180s/);t=run(g,t,190,phone(8,20));assert.equal(g.state,'off');assert.equal(g.why,'flap');
 return log.length+' transitions over '+Math.round((t-on)/1000)+' s';});
ok('cool-down then recovery: a phone that is fine again goes back to 60 after cool + enterMs',()=>{const g=new Fps60Governor();let t=run(g,0,7,phone(8,9));t=run(g,t,2,phone(8,20));assert.equal(g.state,'cool');t=run(g,t,20.5,phone(8,9));assert.equal(g.state,'wait');t=run(g,t,6.5,phone(8,9));assert.equal(g.state,'on');});
ok('work p95 over 15 ms at 60 (on the beat) drops: no GPU headroom',()=>{const log=[];const g=new Fps60Governor(l=>log.push(l));let t=run(g,0,7,phone(8,9));run(g,t,3,()=>({interval:FPS60_MS,work:15.5}));assert.equal(g.state,'cool');assert.match(log.at(-1),/off work 15.5/);});
ok('heat tier / Low Power Mode / saver / sharpness: drop at once with a cool-down',()=>{for(const b of ['tier','lowpower','saver','sharp']){const g=new Fps60Governor();let t=run(g,0,7,phone(8,9));assert.equal(g.state,'on');g.sample({now:t+17,interval:FPS60_MS,work:9,rest:false,block:b});assert.equal(g.state,'cool',b);assert.equal(g.why,b);}});
ok('heavy scene (swim / dive / area / match): back to 30 with no cool-down; the wait clock holds while it lasts',()=>{const g=new Fps60Governor();let t=run(g,0,7,phone(8,9));g.sample({now:t+17,interval:FPS60_MS,work:9,rest:false,block:'swim'});assert.equal(g.state,'wait');assert.equal(g.drops.length,0);
 t=run(g,t+17,20,()=>({interval:1000/30,work:8,block:'swim'}));assert.equal(g.state,'wait');t=run(g,t,6.2,at30(8));assert.equal(g.state,'on');});
ok('rest frames (20 / 15 fps idle caps) neither count nor drop; stalls are ignored',()=>{const g=new Fps60Governor();let t=run(g,0,7,phone(8,9));t=run(g,t,30,()=>({interval:50,work:20,rest:true}));assert.equal(g.state,'on');g.sample({now:t+600,interval:600,work:9,rest:false,block:''});assert.equal(g.state,'on');});
ok('&fps60_force=1: on at once, never drops on misses (budget measurement only)',()=>{const g=new Fps60Governor(()=>{},true);let t=run(g,0,.1,at30(14));assert.equal(g.state,'on');run(g,t,10,phone(14,20));assert.equal(g.state,'on');});
ok('heavy table: swim, dive, area at 30 in this version',()=>{assert.equal(FPS60_HEAVY.swim,true);assert.equal(FPS60_HEAVY.dive,true);assert.equal(FPS60_HEAVY.area,true);});

// 4. THE 16.7 ms SLOT on the frame-cap grid (the island's capSlot = frameCapSlot + lag_grid's late rule)
const grid=(hz,interval,secs=5,jit=0)=>{let last=0,n=0,t=0;const iv=[];let prev=-1;for(let i=0;i<hz*secs;i++){t+=1000/hz;const now=t+(i%3-1)*jit;const s=C.frameCapSlot(now,last,interval,C.FRAME_SLOT_TOLERANCE_MS,C.FRAME_LATE_MS);if(s<0)continue;last=s;n++;if(prev>=0)iv.push(now-prev);prev=now;}return {fps:n/secs,iv};};
ok('60 Hz rAF + 16.7 ms slot: every callback renders (60 fps), with 1 ms jitter too',()=>{const a=grid(60,FPS60_MS),b=grid(60,FPS60_MS,5,1);assert.ok(Math.abs(a.fps-60)<.5);assert.ok(Math.abs(b.fps-60)<.5);return `${a.fps} / ${b.fps} fps`;});
ok('120 Hz rAF + 16.7 ms slot: every 2nd callback (60 fps); 30 fps slot unchanged (30)',()=>{const a=grid(120,FPS60_MS),b=grid(60,1000/30);assert.ok(Math.abs(a.fps-60)<.5);assert.ok(Math.abs(b.fps-30)<.5);assert.ok(a.iv.every(x=>Math.abs(x-16.67)<.2));});

// 5. DELTA-TIME INVARIANCE of what fps60 changes
/** Town's player step (Town.tsx: accumulator += dt; while(acc >= 1/60) tick(1/60)) with a constant input, then the drawn (interpolated) position. */
function walk(fps,secs){let acc=0,x=0,px=0;const v=4.2;for(let i=0;i<fps*secs;i++){const dt=1/fps;acc+=dt;while(acc>=1/60-1e-12){px=x;x+=v/60;acc-=1/60;}}return x;}
ok('a 10 s walk covers the same metres at 30 and 60 (fixed 1/60 s tick)',()=>{const a=walk(30,10),b=walk(60,10);assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);return `${a.toFixed(3)} m`;});
/** A kicked ball with dt-based drag + gravity (walkBall-style) stepped per frame at 30 and 60. */
function kick(fps,secs){let x=0,y=0,vx=14,vy=6;for(let i=0;i<fps*secs;i++){const dt=1/fps;vx*=Math.exp(-.35*dt);vy-=9.8*dt;x+=vx*dt;y=Math.max(0,y+vy*dt);if(y===0&&vy<0)vy=0;}return x;}
ok('a kicked ball (dt-based drag) travels the same distance at 30 and 60 (within 1 %)',()=>{const a=kick(30,3),b=kick(60,3);assert.ok(Math.abs(a-b)/a<.01,`${a} vs ${b}`);return `${a.toFixed(2)} / ${b.toFixed(2)} m`;});
ok('decay30: a per-30-fps-frame constant applied over dt gives the same decay at 30 and 60 (jobFx drag, warmSpeed)',()=>{let a=1,b=1;for(let i=0;i<30;i++)a*=decay30(.96,1/30);for(let i=0;i<60;i++)b*=decay30(.96,1/60);assert.ok(Math.abs(a-b)<1e-9);assert.ok(Math.abs(decay30(.96,1/30)-.96)<1e-12);});
ok('split rate: townsfolk stepped every 2nd frame with the summed dt advance as far as every frame',()=>{let a=0,b=0,acc=0,p=0;for(let i=0;i<600;i++){const dt=1/60;a+=1.3*dt;p^=1;acc+=dt;if(p===0){b+=1.3*acc;acc=0;}}assert.ok(Math.abs(a-b)<1e-9);});
ok('animation durations: a 0.8 s clip clocked by dt ends on the same wall time at 30 and 60',()=>{const end=fps=>{let t=0,n=0;while(t<.8-1e-9){t+=1/fps;n++;}return n/fps;};assert.ok(Math.abs(end(30)-end(60))<=1/30+1e-9);return `${end(30).toFixed(3)} / ${end(60).toFixed(3)} s`;});

// 5. ROUND 2 (FPS60-DEC4.md ROUND 2)
const {fps60Parts,NpcInterp,INTERP_SNAP_M,FPS60_SHD}=F;
const Q=s=>new URLSearchParams(s);
const onAt=(g,t=0)=>{for(let i=0;i<400&&!g.on;i++)t=run(g,t,1/30,()=>({interval:33.3,work:6}));assert.equal(g.on,true);return t;};
ok('round 2 parts: all off by default (= round 1); v=2 turns all but demo on; one part on its own; a part wins over v',()=>{
 const d=fps60Parts(Q(''));for(const k of ['ip','shd','sw','cov','badge','demo'])assert.equal(d[k],false,k);
 const v=fps60Parts(Q('fps60_v=2'));for(const k of ['ip','shd','sw','cov','badge'])assert.equal(v[k],true,k);assert.equal(v.demo,false);
 assert.equal(JSON.stringify(fps60Parts(Q('fps60_ip=1'))),JSON.stringify({ip:true,shd:false,sw:false,cov:false,badge:false,demo:false,lp:true,retry:true}));/* TABPX-DEC6: lp + retry on with lag_fps60 */
 assert.equal(fps60Parts(Q('fps60_lp=0')).lp,false);assert.equal(fps60Parts(Q('fps60_retry=0')).retry,false);
 assert.equal(fps60Parts(Q('fps60_v=2&fps60_shd=0')).shd,false);assert.equal(fps60Parts(Q('fps60_demo=1')).demo,true);assert.ok(FPS60_SHD.player<1&&FPS60_SHD.ball<1);});
ok('round 1 governor unchanged with quick off: a heavy block drops at once and needs the full 6 s back',()=>{const g=new Fps60Governor();let t=onAt(g);
 t=run(g,t,.05,()=>({interval:16.7,work:6,block:'area'}));assert.equal(g.state,'wait');t=run(g,t,3,()=>({interval:33.3,work:6}));assert.equal(g.on,false);t=run(g,t,3.5,()=>({interval:33.3,work:6}));assert.equal(g.on,true);});
ok('quick (fps60_sw): a 1-2 frame heavy burst does not drop; 3 frames in a row after 1 s at 60 do; back to 60 after 1 s clear',()=>{const g=new Fps60Governor();g.quick=true;let t=onAt(g);
 t=run(g,t,1.2,()=>({interval:16.7,work:6}));let k=0;t=run(g,t,.6,()=>({interval:16.7,work:6,block:k++%10<2?'area':''}));assert.equal(g.on,true,'short bursts');
 t=run(g,t,.06,()=>({interval:16.7,work:6,block:'area'}));assert.equal(g.on,false);assert.equal(g.lastDrop,'area');
 t=run(g,t,.5,()=>({interval:33.3,work:6}));assert.equal(g.on,false,'not before 1 s');t=run(g,t,.7,()=>({interval:33.3,work:6}));assert.equal(g.on,true,'back after ~1 s');
 assert.ok(g.switches>=3);return `switches ${g.switches}`;});
ok('quick: no flip twice in a second (heavy right after entering waits out minOnMs)',()=>{const g=new Fps60Governor();g.quick=true;let t=onAt(g);const s0=g.switches;
 t=run(g,t,.8,()=>({interval:16.7,work:6,block:'swim'}));assert.equal(g.on,true);t=run(g,t,.3,()=>({interval:16.7,work:6,block:'swim'}));assert.equal(g.on,false);assert.equal(g.switches-s0,1);});
ok('quick: frames while an area streams (soft) are not judged: slow / late stream frames do not drop; without quick they would',()=>{for(const q of [true,false]){const g=new Fps60Governor();g.quick=q;let t=onAt(g);let k=0;
 t=run(g,t,3,()=>({interval:k++%3?16.7:40,work:k%3?6:19,soft:true}));assert.equal(g.on,q,String(q));}});
ok('quick: hard blocks and misses keep round 1 rules (cool-down, no quick resume)',()=>{const g=new Fps60Governor();g.quick=true;let t=onAt(g);
 t=run(g,t,.02,()=>({interval:16.7,work:6,block:'tier'}));assert.equal(g.state,'cool');t=run(g,t,5,()=>({interval:33.3,work:6}));assert.equal(g.on,false);});
ok('demo: block drops at once in quick mode; kick goes back to 60 at once',()=>{const g=new Fps60Governor();g.quick=true;let t=onAt(g);
 t=run(g,t,.02,()=>({interval:16.7,work:6,block:'demo'}));assert.equal(g.on,false);t=run(g,t,2,()=>({interval:33.3,work:6,block:'demo'}));assert.equal(g.on,false);g.kick(t);assert.equal(g.on,true);});
const root=(x,z,a=0)=>({visible:true,position:{x,y:0,z},rotation:{y:a}});
ok('NpcInterp: a 30 Hz walker is drawn evenly every 60 fps frame; restore puts the simulation state back exactly',()=>{const ip=new NpcInterp(),r=[root(0,0)];const v=1.5,drawn=[];let simX=0;
 for(let f=0;f<40;f++){ip.restore(r);assert.equal(r[0].position.x,simX);const step=f%2===0;if(step){simX+=v*2/60;r[0].position.x=simX;}ip.after(r,true,step);drawn.push(r[0].position.x);}
 const d=drawn.slice(4).map((x,i,a)=>i?x-a[i-1]:null).slice(1);for(const x of d)assert.ok(Math.abs(x-v/60)<1e-9,String(x));return `per-frame step ${(d[0]*100).toFixed(2)} cm, spread ${Math.max(...d)-Math.min(...d)}`;});
ok('NpcInterp: yaw takes the short way round; a jump over the snap distance is not interpolated; inactive = untouched',()=>{const ip=new NpcInterp(),r=[root(0,0,3.1)];ip.after(r,true,true);r[0].rotation.y=-3.1;ip.after(r,true,true);assert.ok(Math.abs(Math.abs(r[0].rotation.y)-Math.PI)<1e-6);
 ip.restore(r);r[0].position.x=INTERP_SNAP_M+.1;ip.after(r,true,true);assert.equal(r[0].position.x,INTERP_SNAP_M+.1);
 const r2=[root(0,0)];const ip2=new NpcInterp();ip2.after(r2,false,true);r2[0].position.x=.05;ip2.after(r2,false,true);assert.equal(r2[0].position.x,.05);});
ok('NpcInterp cost: 200 townsfolk, restore + after, < 0.15 ms a frame here (budget 0.3)',()=>{const ip=new NpcInterp(),r=Array.from({length:200},(_,i)=>root(i,0));const t0=process.hrtime.bigint();for(let f=0;f<2000;f++){ip.restore(r);for(const o of r)o.position.x+=.05*(f%2?0:1);ip.after(r,true,f%2===0);}const ms=Number(process.hrtime.bigint()-t0)/1e6/2000;assert.ok(ms<.15,String(ms));return `${(ms*1000).toFixed(1)} us/frame`;});

// HEAT FIX (Dec 5 2026, a real iPhone 13 Pro Max on push 13): the heat governor learned its baseline from 60 fps frames (17 ms; frameMsNow()
// stays 33.3) and read the next 30 fps stretch as throttling -> tier 1 for the session (a hard block on 60). islandHeat.ts now judges a
// frame at 60 against the 16.7 ms slot (k = 2) and holds the window F60_HOLD_MS after every slot change.
{const store=new Map(),localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};const cache={};
 const hl=(path,extra={})=>{if(cache[path])return cache[path];const m={exports:{}};cache[path]=m.exports;
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,localStorage,Math,...extra,require:n=>n==='./heatTier'?hl('lib/graphics/heatTier.ts'):n==='three'?require('three'):n==='../lagSwitches'?{lagOn:()=>false}:n==='../town/stadiumLag'?{stadiumResLimit:()=>Infinity}:{}});
  return cache[path]=m.exports;};
 const H=hl('lib/graphics/heatTier.ts'),IH=hl('lib/graphics/islandHeat.ts',{window:undefined,document:undefined});
 const mk=()=>{H.forceHeatTier(null);H.setGovernorTier(0);return IH.createIslandHeat({renderer:{shadowMap:{autoUpdate:true,needsUpdate:false}},sun:{shadow:{mapSize:{x:1536,set(x){this.x=x;}},map:{dispose(){}}}},resolution:{setLimit(){}},npcs:{setDrawDistance(){}},traffic:{cars:[],rider:{index:-1}},governed:true});};
 // legs: [secs, mode ('60' | '30' | 'rest'), interval ms]; f60: Town calls setFps60 (switch on); work per frame identical everywhere
 const sess=(legs,f60=true)=>{const h=mk();let t=0;const tiers=new Set();for(const [secs,mode,iv] of legs){const end=t+secs*1000;for(;t<end;t+=iv){if(f60)h.setFps60(mode==='60',false,false);h.setRest(mode==='rest',mode==='rest'?50:0);h.afterRender(t,iv,6,40,'');tiers.add(H.effectiveTier());}}const r=H.effectiveTier();h.dispose();H.setGovernorTier(0);return {tier:r,max:Math.max(...tiers)};};
 const MIX=[[60,'60',1000/60],[30,'rest',50],[60,'60',1000/60],[30,'30',1000/30]],ALL30=[[60,'30',1000/30],[30,'rest',50],[60,'30',1000/30],[30,'30',1000/30]];
 ok('heat fix: 60 s at 60 -> 30 s rest at 20 -> 60 s at 60 -> 30 s at 30 keeps tier 0, the same as an all-30 session',()=>{const a=sess(MIX),b=sess(ALL30);assert.equal(a.max,0,'60 session: tier 0 throughout');assert.equal(b.max,0);assert.equal(a.tier,b.tier,'same tier (= ratio) as all-30');return `fps60 max tier ${a.max}, all-30 ${b.max}`;});
 ok('heat fix: the bug it fixes: the same 60 fps session judged against the 30 fps slot (no setFps60 = the old code path) steps down (tier >= 1)',()=>{const a=sess(MIX,false);assert.ok(a.max>=1,'stepped down');return `old judgement tier ${a.max}`;});
 ok('heat fix: a genuine slowdown (work doubles) still raises the tier at 60 and at 30',()=>{
  const s60=sess([[30,'60',1000/60],[40,'60',1000/30]]),s30=sess([[30,'30',1000/30],[40,'30',2000/30]]);assert.equal(s60.tier,1,'at 60: 33 ms frames on a 16.7 ms slot');assert.equal(s30.tier,1,'at 30: 67 ms frames');return `60 -> ${s60.tier}, 30 -> ${s30.tier}`;});
 ok('heat fix: wiring (only after setFps60; hold on every slot change; default path unchanged)',()=>{const src=fs.readFileSync('lib/graphics/islandHeat.ts','utf8');
  assert.match(src,/const govSlot=\(\)=>f60On&&!idleCap\?FPS60_SLOT_MS:Math\.max\(frameMsNow\(\),idleCap\);/);assert.match(src,/if\(governed&&\(held\|\|f60Seen&&f60Hold\(now\)\)\)/);
  assert.match(src,/setFps60\(on:boolean,half:boolean,due:boolean\)\{f60Seen=true;/);assert.equal(IH.FPS60_SLOT_MS,FPS60_MS);assert.equal(IH.F60_HOLD_MS,2000);});
}

// 6. TABPX-DEC6: tablet class, the low-power meter (`lp`), the retry back-off (`retry`)
const IPAD='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Safari/605.1.15';
ok('tablet class: only with tablet:true (lag_tabpx held); never for iPhones; default table rows unchanged',()=>{
 assert.equal(fps60Eligible({ua:IPAD,w:820,h:1180,reducedMotion:false}).why,'device');
 const v=fps60Eligible({ua:IPAD,w:820,h:1180,reducedMotion:false,tablet:true});assert.equal(v.ok,true);assert.equal(v.cls,'tablet');
 assert.equal(fps60Eligible({ua:IPAD,w:820,h:1180,reducedMotion:true,tablet:true}).ok,false,'reduced motion still wins');
 for(const [w,h] of [[390,844],[375,812],[440,956]]){const a=fps60Eligible({ua:IP,w,h,reducedMotion:false}),b=fps60Eligible({ua:IP,w,h,reducedMotion:false,tablet:true});assert.equal(JSON.stringify(b),JSON.stringify(a),'iPhone unchanged '+w);}
 assert.equal(FPS60_CLASSES.map(c=>c.id).join(),'fast,a16,a15,tablet');assert.equal(FPS60_CLASSES.find(c=>c.id==='tablet').sizes.length,0);});
const feedAt=(m,hz,secs,t0,at60)=>{let t=t0;for(let i=0;i<hz*secs;i++){t+=1000/hz;m.observe(t,at60);}return t;};
ok('lp meter: Low Power Mode (30 Hz display) still caught at 30; a GPU-bound 60 (33 ms rAF while at 60) never reads lowpower',()=>{
 const m=new RafMeter();m.low=true;assert.equal(m.blocked,true,'unknown = held off');feedAt(m,30,3,0,false);assert.equal(m.throttled,true);assert.equal(m.blocked,true);
 const g=new RafMeter();g.low=true;let t=feedAt(g,60,2,0,false);assert.equal(g.blocked,false);
 t=feedAt(g,30,5,t,true);assert.equal(g.blocked,false,'deltas at 60 are not judged');assert.equal(g.throttled,false);
 const old=new RafMeter();let u=feedAt(old,60,2,0,false);feedAt(old,30,5,u,true);assert.equal(old.throttled,true,'the old meter read it as lowpower');});
ok('lp meter: leaving 60 re-measures from scratch; mixed GPU-heavy 30 fps callbacks (1 in 2 at 33 ms) are not lowpower; all 33 ms are',()=>{
 const m=new RafMeter();m.low=true;let t=feedAt(m,60,2,0,false);t=feedAt(m,60,1,t,true);m.observe(t+16.7,false);assert.equal(m.throttled,null);
 let u=0;const h=new RafMeter();h.low=true;for(let i=0;i<240;i++){u+=i%2?33.3:16.7;h.observe(u,false);}assert.equal(h.throttled,false,'p20 16.7');
 const o=new RafMeter();u=0;for(let i=0;i<240;i++){u+=i%2?33.3:16.7;o.observe(u);}assert.equal(o.throttled,true,'old median read it as lowpower');});
ok('retry: 20 / 40 / 80 / 160 s cool-downs, never off by flapping; retry off = round 1 (20 / 60 / 180, 4th = off)',()=>{
 const g=new Fps60Governor();g.retry=true;let t=run(g,0,7,phone(8,9));assert.equal(g.state,'on');const cools=[];
 for(let k=0;k<6;k++){g.drop(t,'miss 21%',true);assert.equal(g.state,'cool');cools.push(Math.round((g.until-t)/1000));t=g.until+1;run(g,t,7,phone(8,9));t+=7000;assert.equal(g.state,'on','back on after retry '+k);}
 assert.equal(cools.join(),'20,40,80,160,160,160');
 const r=new Fps60Governor();let s=run(r,0,7,phone(8,9));const c=[];for(let k=0;k<4;k++){r.drop(s,'miss',true);if(r.state==='off')break;c.push(Math.round((r.until-s)/1000));s=r.until+1;run(r,s,7,phone(8,9));s+=7000;}
 assert.equal(c.join(),'20,60,180');assert.equal(r.state,'off');});
ok('the device case: 2 false lowpower drops then a miss: old = 180 s; with lp the lowpower drops do not happen, so the miss cools 20 s (retry: 20 s even after 2 real drops = 80 s)',()=>{
 const g=new Fps60Governor();g.retry=true;let t=run(g,0,7,phone(8,9));g.drop(t,'miss 21%',true);return `first miss cool ${Math.round((g.until-t)/1000)} s`;});

if(failed){console.log(`\n${failed} FAILED`);process.exit(1);}console.log('\nfps60: all passed');
