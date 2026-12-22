#!/usr/bin/env node
// sand-sound (SAND-8, SAND-11, switch lag_sand): the sound of the sand castle game (lib/sand/sandSound.ts) in Node, on the small WebAudio of
// tests/sand-audio-mini.cjs (the real sim and sea drive it; what comes out is measured).
//  1. state -> sound: big waves are a little louder (never 6 dB), darker and longer than small ones; fast digging is quicker and brighter; wet is duller; water sloshes
//  2. a press is heard within one frame, a release fades in under 0.15 s, one voice per stroke
//  3. every wave of the sea is heard once; a sent wave by its strength; a cancelled press leaves nothing behind
//  4. after the room opened only a wave makes nodes, two at most, and they let go of themselves; none is left after it closed
//  5. silent + suspended after close, with the tab hidden, while muted (muted from the start: no context at all); locked sound waits for a touch
//  6. no steps in any envelope (the noise is swapped for a plain tone, so a jump cannot hide), nothing over the ceiling
//  8. the sea file: small, the clips lie inside it, the loop's seam is even; asked for once, not while muted, dropped after close; quiet until
//     it is there; without it the soft noise plays; swashes come in slowly, never the same twice running; much quieter and duller than SAND-8's
//  7. wiring: only the sand room loads it; every hook is in the room
// Run: node tests/sand-sound.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),Module=require('module'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..');
const orig=Module._resolveFilename;Module._resolveFilename=function(id,...r){if(id.startsWith('@/'))id=path.join(ROOT,id.slice(2));return orig.call(this,id,...r);};
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,f);
const mem=new Map();globalThis.localStorage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>{mem.set(k,String(v));},removeItem:k=>{mem.delete(k);}};
const target=()=>{const m=new Map();return {m,addEventListener(e,f){if(!m.has(e))m.set(e,new Set());m.get(e).add(f);},removeEventListener(e,f){m.get(e)?.delete(f);},fire(e,x={}){for(const f of [...m.get(e)??[]])f(x);},count(){let n=0;for(const s of m.values())n+=s.size;return n;}};};
const doc=globalThis.document=Object.assign(target(),{hidden:false}),win=globalThis.window=target();
const {MiniAudioContext}=require('./sand-audio-mini.cjs'),S=require(path.join(ROOT,'lib/sand/sandSound.ts')),A=require(path.join(ROOT,'lib/sand/sandSim.ts')),{seaRandom}=require(path.join(ROOT,'lib/sand/sandSea.ts'));
let passed=0;const ok=async(name,f)=>{try{await f();passed++;}catch(e){console.error('FAIL',name);throw e;}};
/** the recordings, decoded by ffmpeg; without ffmpeg (CI) smooth noise hills in the same places */
const FILE=path.join(ROOT,'public',S.SEA_FILE);let clips=null,realClips=true;try{const b=require('child_process').execFileSync('ffmpeg',['-v','error','-i',FILE,'-ac','1','-ar','24000','-f','f32le','-'],{maxBuffer:1e8});clips=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));}catch{realClips=false;console.log('   no ffmpeg: stand-in recordings');clips=new Float32Array(24000*51.2);const r=seaRandom(3);let q=0;for(const [k,[at,len,top]] of Object.entries(S.SEA_CLIPS))for(let i=at*24000|0;i<(at+len)*24000;i++){const t=i/24000-at;q+=(r()*2-1-q)*.15;clips[i]=q*(k==='bed'?.25:.5*Math.min(t/top,(len-t)/(len-top)));}}
const seaBuffer=()=>({d:clips,sampleRate:24000,length:clips.length,getChannelData:()=>clips}),settle=()=>new Promise(f=>setImmediate(f));
const DT=1/30,rms=(a,from=0,to=a.length)=>{let s=0;for(let i=from;i<to;i++)s+=a[i]*a[i];return Math.sqrt(s/Math.max(1,to-from));};
const hum=()=>{const d=new Float32Array(clips.length);for(let i=0;i<d.length;i++)d[i]=.12*Math.sin(2*Math.PI*i/128);return {d,sampleRate:24000,length:d.length,getChannelData:()=>d};};
/** a room: the sim + the sound; `sea:false` = the sim's waves are not shown to the sound */
function room({sea=true,ctx=new MiniAudioContext(24000),seed=5,tone=false,sea:load=async()=>tone?hum():seaBuffer(),look}={}){
 if(tone){const make=ctx.createBuffer;ctx.createBuffer=function(...a){const b=make.apply(this,a);ctx.bufs=(ctx.bufs??[]).concat(b);return b;};}
 const sim=A.createSandSim(A.GRID_LIGHT);sim.startWaves(3);const sound=S.createSandSound({context:()=>ctx,rnd:seaRandom(seed),sea:load,look});let cur=null;const all=[];
 if(tone)ctx.onOpen=()=>{for(const b of ctx.bufs)for(let i=0;i<b.length;i++)b.d[i]=.35*Math.sin(2*Math.PI*i/128);};
 const blind=Object.create(sim,{seaState:{value:null}}),o={sim,sound,ctx,all,async open(){sound.open();ctx.onOpen?.();await settle();return o;},press(tool,x=8,z=8){cur={tool,x,z};sound.press(cur,sim);},drag(v){if(cur)cur.x+=v*DT;if(cur&&cur.x>13)cur.x=3;},lift(){cur=null;sound.lift();},
  run(sec,each){const out=[];for(let i=0;i<Math.round(sec/DT);i++){each?.(i*DT,i);sim.step(DT);sound.frame(DT,sea?sim:blind,cur);const [l]=ctx.render(DT);out.push(l);}const a=new Float32Array(out.reduce((n,b)=>n+b.length,0));let k=0;for(const b of out){a.set(b,k);k+=b.length;}all.push(a);return a;}};return o;}
(async()=>{
await ok('1 state to sound',()=>{const w=(height,speed,rise,hold,fall)=>S.waveSound({t0:0,height,speed,rise,hold,fall}),small=w(.2,3.2,.6,.2,1.3),big=w(.58,1.5,1.7,1,2.8),giant=w(.82,1.9,1.3,2.6,2.8);
 assert.ok(small.body<big.body&&big.body<giant.body&&giant.body<small.body*2,'the giant is under 6 dB over a small one');assert.ok(small.dark<big.dark&&big.dark<giant.dark);assert.ok(giant.giant&&!big.giant&&!small.giant);
 const order=q=>q.breakAt<q.peakAt&&q.peakAt<q.turnAt&&q.turnAt<q.endAt;assert.ok(big.endAt-big.breakAt>(small.endAt-small.breakAt)*1.4,'longer');for(const q of [small,big,giant])assert.ok(order(q));for(const l of Object.values(S.SEA_LOOKS))assert.ok(l.hz[0]>l.hz[1]&&l.soft>=.25&&l.swashes.length>1);
 const d=(v,wet=0,water=0)=>S.strokeSound('dig',v,wet,water);assert.ok(d(3).every<d(.3).every*.6&&d(3).hz>d(.3).hz&&d(3).peak>d(.3).peak);assert.ok(d(1,1).hz<d(1).hz*.6&&d(1,1).body>d(1).body);assert.equal(d(1).slosh,0);assert.ok(d(1,1,.1).slosh>.4&&d(1,1,.1).peak<d(1,1).peak);
 assert.equal(S.strokeSound('wall',0,0,0).peak,0,'a wall line that stands still is silent');assert.equal(S.strokeSound('tower',2,0,0),null);
 // the real sea: every wave's phases stay in order
 const E=require(path.join(ROOT,'lib/sand/sandSea.ts')),sea=E.createSea(4,96,16);let n=0;for(let t=0;t<600;t+=DT){sea.advance(t);if(sea.born>n){n=sea.born;const q=S.waveSound(sea.last);assert.ok(order(q));}}});

await ok('2 press and release',async()=>{for(const tool of ['dig','pile','smooth']){const r=await room({sea:false}).open();r.run(2);const before=rms(r.run(.3));r.press(tool);if(tool!=='smooth'){const first=r.run(DT);assert.ok(rms(first,first.length>>1)>before*1.25,tool+': heard in the first frame '+rms(first)/before);}
  r.run(.5,()=>r.drag(2));const on=rms(r.run(.4,()=>r.drag(2)));assert.ok(on>before*1.4,tool+' is heard over the bed: '+on/before);r.lift();r.run(.17);const after=rms(r.run(.3));assert.ok(after<before*1.6&&after<on*.75,tool+' is gone after the release');}});

await ok('3 waves',async()=>{const loud=async k=>{const r=await room({seed:9}).open();r.run(.3);r.sound.charge();r.run(.3+2.5*k);r.sim.bigWave(k);r.sound.send(k);return Math.max(...Array.from({length:12},()=>rms(r.run(.5))));};
 const [a,b,c]=[await loud(0),await loud(.35),await loud(1)];assert.ok(a<b*1.1&&b<c&&c<a*2.2,`tap ${a.toFixed(4)} < 1 s ${b.toFixed(4)} < giant ${c.toFixed(4)}`);
 // in step with the picture: a swash starts as the wave reaches the beach, its backwash as the sheet turns
 {const r=await room({seed:9}).open(),sent=A.createSandSim(A.GRID_LIGHT);sent.startWaves(3,1e9);let at=null,n=r.ctx.sources;const got=[];sent.bigWave(1);for(let i=0;i<30*16;i++){sent.step(DT);r.sound.frame(DT,sent,null);r.ctx.render(DT);at=at??sent.seaState.last;for(;n<r.ctx.sources;n++)got.push(sent.seaTime);}const s=S.waveSound(at);const near=t=>Math.min(...got.map(g=>Math.abs(g-t)));assert.ok(near(at.t0+.05)<.05&&near(s.turnAt)<.05,`swash ${near(at.t0+.05)}, backwash ${near(s.turnAt)} s off`);}
 const r=await room({sea:false}).open();r.run(2);const q=rms(r.run(.5));r.sound.charge();const up=[rms(r.run(1)),rms(r.run(1)),rms(r.run(1))];assert.ok(up[0]<up[1]&&up[1]<up[2],'the swell rises with the charge');r.sound.cancel();r.run(.4);assert.ok(rms(r.run(.5))<q*1.5,'a cancelled press fades out');});

await ok('4 a fixed set of nodes',async()=>{const r=await room().open(),made=r.ctx.made,src=r.ctx.sources;let heard=0,last=null;assert.ok(made<=80&&src<=18,`${made} nodes, ${src} sources`);console.log(`   ${made} nodes, ${src} of them sources`);
 const tools=['dig','pile','smooth','wall','tower'];for(let i=0;i<200;i++){r.press(tools[i%5],4+i%8,2+i%9);r.run(.1,()=>{r.drag(i%5);const w=r.sim.seaState.last;if(w!==last){last=w;heard++;}});r.lift();if(i%5===3)r.sound.built('wall',.5);if(i%5===4)r.sound.built('tower',.3);if(i%20===0){r.sound.charge();r.run(.1);r.sim.bigWave(.5);r.sound.send(.5);}}
 const extra=r.ctx.made-made;assert.ok(heard>2&&extra>0&&extra<=heard*2+2,`${extra} players for ${heard} waves`);assert.equal(r.ctx.sources-src,extra,'only players');
 const calm=Object.create(r.sim,{seaState:{value:null}});for(let i=0;i<60;i++){r.sound.frame(DT,calm,null);r.ctx.render(DT);await settle();}assert.equal(r.ctx.all.size,made,'they let go of themselves');});

await ok('5 silence',async()=>{const wait=ms=>new Promise(f=>setTimeout(f,ms));
 doc.m.clear();win.m.clear();/* the rooms above were never closed */let r=await room().open();assert.ok(doc.count()===2&&win.count()===1,'three listeners while it plays');r.run(3);r.sound.leave(.5);r.run(.6);assert.equal(rms(r.run(.3)),0,'quiet before the island is back');r.sound.close();await wait(120);assert.equal(r.ctx.state,'suspended');assert.equal(r.ctx.all.size,1,'every node is let go (the output stays)');assert.equal(doc.count()+win.count()+r.ctx.fns.size,0,'no listener stays');r.sound.close();r.press('dig');r.sound.built('wall');
 // closed without Done, in the middle of everything
 r=await room().open();r.run(1);r.press('dig');r.run(.3);r.sound.close();r.ctx.render(.05);await settle();assert.equal(rms(r.ctx.render(.05)[0]),0);await wait(120);assert.equal(r.ctx.all.size,1);
 // hidden
 r=await room().open();r.run(1);r.press('dig');r.sound.charge();doc.hidden=true;doc.fire('visibilitychange');assert.equal(r.ctx.state,'suspended');assert.equal(r.sound.live,false);r.press('dig');doc.hidden=false;doc.fire('visibilitychange');await wait(5);assert.equal(r.ctx.state,'running');r.lift();r.run(.7);assert.ok(rms(r.run(.4))>0,'back with the tab');
 // muted while playing (another tab), and from the start
 mem.set('fi2-sound-muted','true');win.fire('storage');assert.equal(r.ctx.state,'suspended');win.fire('pointerdown');assert.equal(r.ctx.state,'suspended','a touch does not wake a muted game');mem.delete('fi2-sound-muted');win.fire('storage');await wait(5);assert.equal(r.ctx.state,'running');r.sound.close();await wait(120);
 mem.set('fi2-sound-muted','true');let asked=0;const s=S.createSandSound({context:()=>{asked++;return new MiniAudioContext();},sea:async()=>{asked++;return seaBuffer();}});s.open();s.press({tool:'dig',x:8,z:8},r.sim);s.frame(DT,r.sim,null);s.close();assert.equal(asked,0,'muted: no context');mem.delete('fi2-sound-muted');
 // locked (iOS before the first touch): no error, nothing queued, the first touch starts it
 const ctx=new MiniAudioContext(24000,'suspended');ctx.locked=true;r=await room({ctx}).open();r.run(1);r.press('dig');r.lift();r.sound.built('wall');assert.equal(ctx.block,0);win.fire('pointerdown');await wait(5);assert.equal(ctx.state,'suspended');ctx.locked=false;win.fire('touchend');await wait(5);assert.equal(ctx.state,'running');assert.equal(win.count(),1,'the unlock listeners are gone');r.run(1);assert.ok(rms(r.run(.5))>0);r.sound.close();await wait(120);});

await ok('6 no steps, no clipping',async()=>{const r=await room({tone:true,ctx:new MiniAudioContext(48000)}).open();mem.set('fi2-sound-volume','1');
 let a=r.run(20,(t,i)=>{if(i===60)r.sound.charge();if(i===150){r.sim.bigWave(1);r.sound.send(1);}if(i>10&&i%23===0)r.press(['dig','pile','smooth','wall'][i%4]);if(i%23===17)r.lift();r.drag(i%6);if(i%70===5)r.sound.built('wall',.4);if(i%90===8)r.sound.built('tower',.3);if(i===300){r.sound.charge();}if(i===310)r.sound.cancel();});mem.delete('fi2-sound-volume');
 // tones only (up to ~1 kHz here): the third difference of smooth lines stays tiny, a step stands out
 let worst=0,at=0,peak=0;for(let i=3;i<a.length;i++){const d=Math.abs(a[i]-3*a[i-1]+3*a[i-2]-a[i-3]);if(d>worst){worst=d;at=i/48000;}peak=Math.max(peak,Math.abs(a[i]));}
 console.log(`   largest bend ${worst.toFixed(5)} at ${at.toFixed(2)} s, peak ${peak.toFixed(2)}`);assert.ok(worst<.002,'a step in the sound at '+at);assert.ok(peak<=S.SAND_MIX.ceiling*.64+1e-6);});

await ok('8 the sea file',async()=>{assert.ok(fs.statSync(FILE).size<=250*1024);assert.ok(fs.readFileSync(path.join(ROOT,'docs/third-party/sand-wave-audio.md'),'utf8').includes('CC0'));let end=0;for(const [at,len,top] of Object.values(S.SEA_CLIPS)){assert.ok(at>=end&&top<len);end=at+len;}assert.ok(end*24000<=clips.length+2400);
 const at=S.SEA_CLIPS.bed[0]*24000,n=S.SEA_CLIPS.bed[1]*24000;if(realClips){let jump=0,usual=0;for(let i=1;i<4800;i++)usual=Math.max(usual,Math.abs(clips[at+i]-clips[at+i-1]));jump=Math.abs(clips[at]-clips[at+n-1]);assert.ok(jump<=usual,'the seam');let e=0,d=0;for(let i=0;i<2400;i++){e+=clips[at+i]**2;d+=(clips[at+i]-clips[at+n+i])**2;}assert.ok(d<e*.1,'what follows the end is the start: '+d/e);}
 // silent until it is there, one request, a late answer after close does nothing
 let give,asked=0;const late=()=>{asked++;return new Promise(f=>{give=f;});};
 const mk=load=>{const ctx=new MiniAudioContext(24000),sim=A.createSandSim(A.GRID_LIGHT),sound=S.createSandSound({context:()=>ctx,rnd:seaRandom(4),sea:load});sim.startWaves(3);return {ctx,sim,sound,run(sec){const o=[];for(let i=0;i<sec*30;i++){sim.step(DT);sound.frame(DT,sim,null);o.push(...ctx.render(DT)[0]);}return o;}};};
 let q=mk(late);q.sound.open();assert.equal(rms(q.run(8)),0,'silent while it loads');give(seaBuffer());await settle();assert.ok(rms(q.run(8))>0);assert.equal(asked,1);q.sound.close();
 q=mk(late);q.sound.open();q.sound.close();const made=q.ctx.made;give(seaBuffer());await settle();assert.equal(q.ctx.made,made,'closed before it came');
 // no file: soft noise, no louder than the recordings by much, and nothing thrown
 q=mk(async()=>{throw new Error('offline');});q.sound.open();await settle();const soft=rms(q.run(20)),w=mk(async()=>seaBuffer());w.sound.open();await settle();const a=w.run(40),real=rms(a);assert.ok(soft>real*.3&&soft<real*2,`noise ${soft} recordings ${real}`);
 // level and colour against SAND-8 (same mini renderer, seed and scene class: rms .0056 there), and no step up faster than 1/4 s
 assert.ok(real<.004,'quiet: '+real);let lp=0,hi=0;for(const x of a){lp+=(x-lp)*.73;hi+=(x-lp)**2;}
 const e=[];for(let i=0;i+1200<=a.length;i+=1200)e.push(rms(a,i,i+1200));const top=Math.max(...e);for(let i=5;i<e.length;i++)assert.ok(e[i]-e[i-2]<top*.6,'a hard edge at '+i*.05);
 console.log(`   sea rms ${real.toFixed(5)}, noise instead ${soft.toFixed(5)}, high part ${(10*Math.log10(hi/a.length/real/real)).toFixed(1)} dB`);});

await ok('7 wiring',()=>{const room=fs.readFileSync(path.join(ROOT,'lib/sand/sandRoom.ts'),'utf8'),code=fs.readFileSync(path.join(ROOT,'lib/sand/sandSound.ts'),'utf8');for(const f of ['open','press','dab','lift','built','frame','charge','send','cancel','leave','close'])assert.ok(room.includes(`sound.${f}(`),'the room calls '+f);
 assert.ok(!/setInterval|requestAnimationFrame|createAnalyser|new AudioContext/.test(code));assert.equal(code.split('fetch(').length,2,'one request');
 const {execFileSync}=require('child_process');const users=execFileSync('grep',['-rlE','sand/sandSound|\\./sandSound','lib','components','app'],{cwd:ROOT,encoding:'utf8'}).trim().split('\n');assert.deepEqual(users,['lib/sand/sandRoom.ts']);});
console.log(`sand-sound: ${passed} groups passed`);
})().catch(e=>{console.error(e);process.exit(1);});
