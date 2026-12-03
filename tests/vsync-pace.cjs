// lag_vsync v2 (vsync2, Dec 3 2026; lib/town/frameCap.ts VsyncPacer; _recovery-nov20/VSYNC2-DEC2.md). v1 (pace-real) classified the
// display once from the heavy first 0.5 s after load: on the real iPhone XS (60 Hz) it read a ~33 ms tick and drew 17 / 67 ms frames.
// v2 measures continuously (rolling 120 deltas, known rates only, 1 s hysteresis), counts whole periods with a mid-period threshold, and
// falls back to the time grid when its own output is wrong. Simulated rAF streams (vsync-aligned timestamps + jitter; a callback cannot
// fire while the previous frame's work is running, it then fires on the next vsync); intervals are reported in display periods.
const fs=require('fs'),vm=require('vm'),ts=require('typescript'),assert=require('node:assert/strict');
const m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/town/frameCap.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module:m,exports:m.exports,Math,Number,Infinity,Float64Array,Uint8Array});
const {VsyncPacer,frameCapSlot,measureRate,ticksFor,displayTickMs,PHONE_FRAME_MS:I,FRAME_SLOT_TOLERANCE_MS:TOL,FRAME_LATE_MS:LATE}=m.exports;
let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
let failed=0;const ok=(n,f)=>{try{const r=f();console.log('ok   '+n+(r?'  ('+r+')':''));}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
/** Drive a loop. `hz(t)`: display rate at ideal time t; `jitter` ms on each timestamp; `interval(t)` the cap; `work(n,t)` main-thread ms of
 *  the n-th rendered frame (skipped callbacks cost ~1 ms); `gap` [from,to]: main thread blocked (no callbacks); `hidden` [from,to]: page
 *  hidden (pacer.reset() each callback, like Town). Returns {out: rendered frames {now, ideal, P}, pacer, logs}. */
function drive({hz=()=>60,jitter=0,secs=30,interval=()=>I,work=()=>8,gap=null,hidden=null,logs=[],pacer=new VsyncPacer(l=>logs.push(l)),old=false,stream=null}){
 const out=[];let last=0,free=0,n=0,t=0;
 const end=secs*1000;
 while(t<end){const P=1000/hz(t);t+=P;const ideal=t,now=stream?stream(ideal):ideal+(rnd()*2-1)*jitter;
  if(hidden&&ideal>=hidden[0]&&ideal<hidden[1]){pacer.reset();continue;}
  if(gap&&ideal>=gap[0]&&ideal<gap[1])continue;
  if(ideal<free)continue;pacer.observe(now);
  const iv=interval(ideal);const s=old?frameCapSlot(now,last,iv,TOL,LATE):pacer.slot(now,last,iv,TOL,LATE);
  if(s<0){free=ideal+1;continue;}
  last=s;n++;free=ideal+work(n,ideal);out.push({now,ideal,P,iv});}
 return {out,pacer,logs};
}
/** Presented intervals in display periods (of the period at that time). */
const ticks=(out,from=0,to=Infinity)=>{const t=[];for(let i=1;i<out.length;i++)if(out[i].ideal>=from&&out[i].ideal<to)t.push(Math.round((out[i].ideal-out[i-1].ideal)/out[i].P));return t;};
const share=(a,v)=>a.length?a.filter(x=>x===v).length/a.length:0;
const hist=a=>{const h={};for(const x of a)h[x]=(h[x]||0)+1;return JSON.stringify(h);};
/** long-run frame count vs the ideal (`fps` over [from,to]). */
const countWithin=(out,from,to,fps,pct=1)=>{const n=out.filter(o=>o.ideal>=from&&o.ideal<to).length,ideal=(to-from)/1000*fps;assert.ok(Math.abs(n-ideal)<=ideal*pct/100+1,`frames ${n} vs ideal ${ideal.toFixed(1)}`);return `${n} frames vs ideal ${ideal.toFixed(0)}`;};

ok('measureRate: 60 / 120 / 90 / 144 from regular streams; a load window of 33 / 50 ms deltas is NOT a rate (v1 read it as a 33 ms tick); fewer than 30 deltas: unknown',()=>{
 const mk=(f,n=120)=>{const a=[];for(let i=0;i<n;i++)a.push(f(i));return a;};
 assert.equal(measureRate(mk(i=>i%2?16.7:33.3),120,3000),60);assert.equal(measureRate(mk(i=>i%4?8.33:8.4),120,1000),120);assert.equal(measureRate(mk(()=>11.1),120,1300),90);assert.equal(measureRate(mk(()=>6.94),120,800),144);
 assert.equal(measureRate(mk(i=>i%2?33.3:50),120,5000),0);assert.equal(measureRate(mk(()=>33.3),120,4000),30);assert.equal(measureRate(mk(()=>33.3,59),59,2000),0,'30 Hz needs a long window');
 assert.equal(measureRate(mk(()=>16.7,29),29,500),0);assert.equal(measureRate(mk(()=>13.33),120,1600),0,'75 Hz: not a known rate');
 assert.equal(ticksFor(I,1000/60),2);assert.equal(ticksFor(50,1000/60),3);assert.equal(ticksFor(1000/24,1000/60),3);assert.equal(ticksFor(1000/24,1000/120),5);assert.equal(ticksFor(I,1000/120),4);assert.equal(ticksFor(50,1000/120),6);
});
ok('(a) THE XS CASE: 60 Hz, first 2 s heavy (each frame 20-40 ms of work), then normal: decides 60, ends at exactly 2 periods, ZERO 1-period (60 fps) or 4-period (15 fps) frames',()=>{
 const {out,pacer,logs}=drive({hz:()=>60,jitter:1,secs:30,work:(n,t)=>t<2000?20+rnd()*20:6+rnd()*6});
 assert.equal(pacer.hz,60);assert.ok(logs.some(l=>/^vs:rate 60 \d+$/.test(l)),logs.join('|'));assert.ok(!logs.some(l=>l.startsWith('vs:fallback')),logs.join('|'));
 const all=ticks(out);assert.equal(all.filter(x=>x===1).length,0,'60 fps frames '+hist(all));assert.equal(all.filter(x=>x>=4).length,0,'15 fps frames '+hist(all));
 assert.equal(share(ticks(out,3500),2),1,hist(ticks(out,3500)));return `whole run ${hist(all)}; after 3.5 s 100 % at 2; ${countWithin(out,5000,30000,30)}; ${logs.join(' ')}`;
});
ok('(a2) same heavy start with the rest slot (50 ms): 3 periods, never 4 (v1 drew 67 ms here)',()=>{
 const {out,pacer}=drive({hz:()=>60,jitter:1,interval:()=>50,work:(n,t)=>t<2000?20+rnd()*20:6+rnd()*6});assert.equal(pacer.hz,60);
 const all=ticks(out);assert.equal(all.filter(x=>x>=4||x===1).length,0,hist(all));assert.equal(share(ticks(out,3500),3),1);return countWithin(out,5000,30000,20);
});
ok('(b) 60 Hz with +-3 ms timestamp jitter: 100 % at 2 periods (the time grid under the same jitter: a 1 / 2 / 3 mix)',()=>{
 const {out,pacer}=drive({hz:()=>60,jitter:3});assert.equal(pacer.hz,60);const t=ticks(out,2000);assert.equal(share(t,2),1,hist(t));
 const g=ticks(drive({hz:()=>60,jitter:3.5,old:true}).out,2000);const v=ticks(drive({hz:()=>60,jitter:3.5}).out,2000);assert.equal(share(v,2),1,hist(v));
 return `+-3.5 ms: time grid ${(share(g,2)*100).toFixed(0)} % at 2, pacer ${(share(v,2)*100).toFixed(0)} %; ${countWithin(out,2000,30000,30)}; on target ${(pacer.onTarget()*100).toFixed(0)} %`;
});
ok('(c) 120 Hz (+-1.5 ms): 4 periods at 30 fps, 6 at the 20 fps rest, 5 at the 24 fps tier; displayTickMs = 8.33 while pacing',()=>{
 const a=drive({hz:()=>120,jitter:1.5});assert.equal(a.pacer.hz,120);assert.equal(share(ticks(a.out,2000),4),1,hist(ticks(a.out,2000)));assert.ok(Math.abs(displayTickMs()-8.333)<.01);
 const b=drive({hz:()=>120,jitter:1.5,interval:()=>50});assert.equal(share(ticks(b.out,2000),6),1);
 const c=drive({hz:()=>120,jitter:1,interval:()=>1000/24});assert.equal(share(ticks(c.out,2000),5),1);
 return countWithin(a.out,2000,30000,30)+'; '+countWithin(b.out,2000,30000,20);
});
ok('(d) 30 Hz Low Power (rAF throttled): decided 30 after >= 2 s, every callback at 30 fps AND at the rest (20 fps cannot be made: 30, never 15)',()=>{
 const a=drive({hz:()=>30,jitter:1});assert.equal(a.pacer.hz,30);assert.equal(share(ticks(a.out,3500),1),1);
 const b=drive({hz:()=>30,jitter:1,interval:()=>50});assert.equal(b.pacer.hz,30);const tb=ticks(b.out,5000);assert.equal(share(tb,1),1,hist(tb));/* before the verdict (~4.3 s: 60 deltas over 2 s + the 1 s hold) the time grid draws the rest at 67 ms */
 return countWithin(a.out,5000,30000,30)+'; rest '+countWithin(b.out,5000,30000,30)+'; '+a.logs.join(' ');
});
ok('(e) rate change mid-run (60 -> 120 Hz at 10 s, -> 60 at 20 s): re-decided after the 1 s hold; never a 60 fps or 15 fps stretch',()=>{
 const {out,pacer,logs}=drive({hz:t=>t>=10000&&t<20000?120:60,jitter:1});assert.equal(pacer.hz,60);
 assert.deepEqual(logs.filter(l=>l.startsWith('vs:rate')).map(l=>l.split(' ')[1]),['60','120','60'],logs.join('|'));
 const ms=[];for(let i=1;i<out.length;i++)if(out[i].ideal>2000)ms.push(out[i].ideal-out[i-1].ideal);const off=ms.filter(x=>x<=30||x>=37);assert.ok(off.length<=2&&off.every(x=>x>=24&&x<=42),'intervals '+JSON.stringify(off));/* at most one odd frame per change: the callbacks between the change and its detection (<= 10) are counted in the old period */
 return `${countWithin(out,2000,30000,30)}; ${off.length} odd frame(s) ${JSON.stringify(off.map(x=>Math.round(x)))}; ${logs.join(' ')}`;
});
ok('(f) blocked main thread (one 300 ms gap) then normal: the first callback after it renders, then 2 periods: no burst',()=>{
 const {out,pacer}=drive({hz:()=>60,jitter:2,gap:[10000,10300]});assert.equal(pacer.hz,60);
 const i=out.findIndex(o=>o.ideal>=10300);assert.ok(out[i].ideal-10300<17,'renders on the first callback');const after=ticks(out.slice(i));assert.equal(share(after,2),1,hist(after));
 return countWithin(out,10400,30000,30);
});
ok('(f2) every 10th frame overruns by 40 ms: it renders on the next callback it can, never a 1-period catch-up',()=>{
 const {out}=drive({hz:()=>60,jitter:3,work:n=>n%10===0?40:5});const t=ticks(out,2000);assert.equal(t.filter(x=>x<2).length,0,hist(t));assert.ok(share(t,2)>.85);return hist(t);
});
ok('(g) rest <-> active switches: 3 periods -> 2 from the next slot -> 3; no fallback',()=>{
 const sw=10000,back=20000;const {out,logs}=drive({hz:()=>60,jitter:3,interval:t=>t<sw||t>=back?50:I});
 assert.ok(ticks(out,2000,sw).every(k=>k===3));assert.ok(ticks(out,sw+60,back).every(k=>k===2));assert.ok(ticks(out,back+60).every(k=>k===3));
 assert.ok(!logs.some(l=>l.startsWith('vs:fallback')),logs.join('|'));return countWithin(out,sw+100,back,30)+'; '+countWithin(out,back+100,30000,20);
});
ok('(g2) hidden 5 s and back: time grid while re-measuring, then 2 periods again',()=>{
 const {out,pacer}=drive({hz:()=>60,jitter:3,secs:20,hidden:[8000,13000]});assert.equal(pacer.hz,60);assert.equal(share(ticks(out,15000),2),1);
 const first=out.find(o=>o.ideal>=13000);assert.ok(first&&first.ideal-13000<40);
});
ok('(h) fail-safe: a misread (forced 30 Hz on a 120 Hz stream, re-measure frozen) draws early frames -> vs:fallback early within ~1 s -> time grid 10 s -> re-measured 120, on target again',()=>{
 const logs=[];const p=new VsyncPacer(l=>logs.push(l));let frozen=true;const obs=p.observe.bind(p);
 p.observe=now=>{if(frozen&&now>=3000){p.hz=30;p.P=1000/30;return;}obs(now);};
 const {out}=drive({hz:()=>120,jitter:1,secs:30,pacer:p,stream:t=>{if(t>=6000)frozen=false;return t+(rnd()*2-1);}});
 const fb=logs.find(l=>l.startsWith('vs:fallback'));assert.ok(fb&&/^vs:fallback early \d+%$/.test(fb),logs.join('|'));
 const bad=ticks(out,3000,4500).filter(k=>k<4).length;assert.ok(bad<=16,'early frames before the trip '+bad);
 assert.equal(p.hz,120);assert.ok(logs.filter(l=>l.startsWith('vs:rate 120')).length>=2,logs.join('|'));
 assert.equal(share(ticks(out,16000),4),1,hist(ticks(out,16000)));return `${logs.join(' ')}; ${bad} early frames; ${countWithin(out,16000,30000,30)}`;
});
ok('(h2) fail-safe LATE: a misread that skips eligible callbacks (forced 15 Hz period on 60 Hz) trips vs:fallback late; 3 fallbacks -> off for the session',()=>{
 const logs=[];const p=new VsyncPacer(l=>logs.push(l));const obs=p.observe.bind(p);p.observe=now=>{obs(now);if(now>=3000){p.hz=15;p.P=1000/15;p.pend=-1;}};
 const {out}=drive({hz:()=>60,jitter:1,secs:60,pacer:p});assert.ok(logs.some(l=>/^vs:fallback late/.test(l)),logs.join('|'));assert.ok(logs.some(l=>/ off$/.test(l)),logs.join('|'));
 assert.equal(p.pacing(60000),false);const t=ticks(out,50000);assert.ok(share(t,2)>.95,hist(t));return logs.join(' ');
});
ok('75 Hz monitor: not a known rate -> stays on the time grid (no 60 / 15 fps modes)',()=>{
 const {out,pacer}=drive({hz:()=>75,jitter:.5});assert.equal(pacer.hz,0);const ms=ticks(out,2000);assert.ok(ms.every(k=>k===3),hist(ms));
});
ok('90 Hz: 3 periods',()=>{const {out,pacer}=drive({hz:()=>90,jitter:.5});assert.equal(pacer.hz,90);assert.equal(share(ticks(out,2000),3),1);});
ok('measuring (no verdict yet): the time grid exactly, displayTickMs 16.7',()=>{
 const p=new VsyncPacer();assert.equal(p.slot(100,0),100);assert.equal(p.slot(110,100),-1);assert.equal(p.slot(133.4,100),frameCapSlot(133.4,100,I,TOL,LATE));assert.equal(p.hz,0);assert.ok(Math.abs(displayTickMs()-1000/60)<1e-9);
});
ok('fallback / reset put displayTickMs back to 16.7 (lag_gov2 must never use a misread tick)',()=>{
 const {pacer}=drive({hz:()=>120,secs:3});assert.ok(displayTickMs()<9);pacer.reset();assert.ok(Math.abs(displayTickMs()-1000/60)<1e-9);
});
// Real phone rAF streams (the harness probe's own rAF loop: performance.now() at its callback, noisier than the rAF timestamp the game gets):
// iPhone XS push 1 / push 2, iPhone 13 Pro Max (120 Hz screen, Safari rAF 60 Hz), iPhone 17 Pro Max. Every 120-delta window's verdict
// must be 60, 30 (XS stretches where rAF itself came every ~33 ms) or unknown (-> time grid): never a fast rate. Skipped outside .claude/worktrees.
ok('real phone rAF streams: no 90 / 120 / 144 verdict in any window; the pacer only ever decides 60 or 30',()=>{
 const path=require('path'),R=path.join(__dirname,'..','..','_recovery-nov20');if(!fs.existsSync(R))return 'skipped';
 const src=[['real-xs/q2-vs-off-2.json'],['real-xs/q2-vs-on-1.json'],['real-xs/p6-p1.json'],['real-xs/p1a.json'],['real-13/p1-a.json'],['real-13/heat-1.json'],['real-17/s2-base-raw.json','walk'],['real-17/s2-base-raw.json','fly'],['real-17/s2-base-raw.json','stand']];
 const tot={};let files=0;
 for(const [f,leg] of src){const p=path.join(R,f);if(!fs.existsSync(p))continue;const j=JSON.parse(fs.readFileSync(p,'utf8'));const fr=leg?j[leg]:(j.all&&j.all.fr)||j.fr;if(!fr)continue;files++;
  const d=[];for(const r of fr)if(r[1]>=4&&r[1]<=250){d.push(r[1]);if(d.length>120)d.shift();if(d.length>=30){const c=measureRate(d,d.length,3000);tot[c]=(tot[c]||0)+1;}}
  const logs=[];const pc=new VsyncPacer(l=>logs.push(l));let last=0;for(const r of fr){pc.observe(r[0]);const s=pc.slot(r[0],last,I);if(s>=0)last=s;}
  for(const l of logs.filter(l=>l.startsWith('vs:rate')))assert.ok(/^vs:rate (60|30) /.test(l),f+': '+l);}
 assert.ok(files>=4,'only '+files+' traces');for(const k of Object.keys(tot))assert.ok(['0','30','60'].includes(k),JSON.stringify(tot));
 return `${files} traces, window verdicts ${JSON.stringify(tot)}`;
});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('vsync-pace ok');
