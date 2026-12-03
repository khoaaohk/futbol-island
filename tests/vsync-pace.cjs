// lag_vsync (pace-real, Dec 2 2026; lib/town/frameCap.ts VsyncPacer; _recovery-nov20/REAL-17-DEC2.md + PACE-REAL-DEC2.md): at a measured
// ~60 / ~120 Hz rAF the island caps by counting whole display ticks, so +-3 ms timestamp jitter (the real iPhone 17 Pro Max) cannot
// split 33 ms frames into 50 / 17 pairs. Simulated rAF streams; every interval is reported in display ticks.
const fs=require('fs'),vm=require('vm'),ts=require('typescript'),assert=require('node:assert/strict');
const m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/town/frameCap.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module:m,exports:m.exports,Math,Number,Infinity});
const {VsyncPacer,frameCapSlot,classifyRate,ticksFor,PHONE_FRAME_MS:I,FRAME_SLOT_TOLERANCE_MS:TOL,FRAME_LATE_MS:LATE}=m.exports;
let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
/** Drive a loop: rAF at `hz` with +-jitter; `interval(t)` the cap in ms; `busy(n)` extra main-thread ms after the n-th rendered frame;
 *  `hidden` [from,to] ms with no callbacks + a reset (Town: document.hidden -> pacer.reset()). Returns rendered timestamps (after warm-up). */
function drive({hz,jitter=0,secs=30,interval=()=>I,busy=()=>0,hidden=null,pacer=new VsyncPacer(),warm=1000,old=false}){
 const P=1000/hz,out=[];let last=0,free=0,n=0;
 for(let v=1;v*P<secs*1000;v++){const ideal=v*P,now=ideal+(rnd()*2-1)*jitter;
  if(hidden&&ideal>=hidden[0]&&ideal<hidden[1]){pacer.reset();continue;}
  if(now<free)continue;pacer.observe(now);
  const s=old?frameCapSlot(now,last,interval(now),TOL,LATE):pacer.slot(now,last,interval(now),TOL,LATE);if(s<0)continue;last=s;n++;free=now+busy(n);if(ideal>=warm)out.push({now,ideal});}
 return {out,pacer};
}
const ticks=(out,hz)=>{const P=1000/hz,t=[];for(let i=1;i<out.length;i++)t.push(Math.round((out[i].ideal-out[i-1].ideal)/P));return t;};
const share=(arr,v)=>arr.filter(x=>x===v).length/arr.length;
assert.equal(classifyRate(16.7),60);assert.equal(classifyRate(8.33),120);assert.equal(classifyRate(11.1),90);assert.equal(classifyRate(13.33),'other');assert.equal(classifyRate(6.94),'other');
assert.equal(ticksFor(I,1000/60),2);assert.equal(ticksFor(50,1000/60),3);assert.equal(ticksFor(1000/24,1000/60),3);assert.equal(ticksFor(1000/24,1000/120),5);assert.equal(ticksFor(I,1000/120),4);assert.equal(ticksFor(50,1000/120),6);assert.equal(ticksFor(1000/15,1000/60),4);
// 1. perfect 60 Hz and +-3 ms jitter: 100 % of intervals = 2 ticks (the time grid it replaces: a 33 / 50 / 17 mix under the same jitter)
for(const j of [0,3]){const {out,pacer}=drive({hz:60,jitter:j});assert.equal(pacer.rate,60);const t=ticks(out,60);assert.equal(share(t,2),1,`60 Hz jitter ${j}: ${share(t,2)}`);}
{const t=ticks(drive({hz:60,jitter:3.5,old:true}).out,60);const t2=ticks(drive({hz:60,jitter:3.5}).out,60);console.log(`  60 Hz +-3.5 ms jitter: time grid ${(share(t,2)*100).toFixed(0)} % at 2 ticks, vsync count ${(share(t2,2)*100).toFixed(0)} %`);assert.equal(share(t2,2),1);assert.ok(share(t,2)<1);}
// 2. 120 Hz: every 4th tick at 30 fps, 6th at the 20 fps rest
{const {out,pacer}=drive({hz:120,jitter:1.5});assert.equal(pacer.rate,120);assert.equal(share(ticks(out,120),4),1);}
{const {out}=drive({hz:120,jitter:1.5,interval:()=>50});assert.equal(share(ticks(out,120),6),1);}
// 24 fps tier: 60 Hz -> every 3rd tick (20 fps, never a 2 / 3 alternation); 120 Hz -> every 5th
{const {out}=drive({hz:60,jitter:3,interval:()=>1000/24});assert.equal(share(ticks(out,60),3),1);}
{const {out}=drive({hz:120,jitter:1,interval:()=>1000/24});assert.equal(share(ticks(out,120),5),1);}
// 3. a 75 Hz monitor: 'other' -> the time grid snapped to whole ticks (33.3 ms -> 3 ticks = 40 ms, 25 fps), even
{const {out,pacer}=drive({hz:75,jitter:.5});assert.equal(pacer.rate,'other');assert.ok(Math.abs(pacer.tick-13.33)<.2);const t=ticks(out,75);assert.equal(share(t,3),1,String(share(t,3)));}
// 90 Hz: 3 ticks (33.3 ms) through the time grid
{const {out,pacer}=drive({hz:90,jitter:.5});assert.equal(pacer.rate,90);assert.equal(share(ticks(out,90),3),1);}
// 4. a missed frame (every 10th rendered frame overruns by 40 ms): it renders on the next tick it can, the count restarts there:
// no 1-tick catch-up frame ever
{const {out}=drive({hz:60,jitter:3,busy:n=>n%10===0?40:5});const t=ticks(out,60);assert.equal(t.filter(x=>x<2).length,0,'no catch-up frame');assert.ok(share(t,2)>.85);assert.ok(t.filter(x=>x===3).length>0);}
// 5. tab hidden 5 s and back: re-measures (time grid meanwhile), then 100 % at 2 ticks again
{const {out,pacer}=drive({hz:60,jitter:3,secs:20,hidden:[8000,13000]});assert.equal(pacer.rate,60);const after=out.filter(o=>o.ideal>=13700);assert.equal(share(ticks(after,60),2),1);
 const first=out.find(o=>o.ideal>=13000);assert.ok(first&&first.ideal-13000<40,'first frame after showing within 2 ticks');}
// the display changes while hidden (60 -> 120 Hz): measured again
{const p=new VsyncPacer();drive({hz:60,secs:3,pacer:p});assert.equal(p.rate,60);p.reset();drive({hz:120,secs:3,pacer:p});assert.equal(p.rate,120);}
// 6. rest <-> active within one frame: 20 fps (3 ticks) -> 30 fps (2 ticks) from the very next slot, and back
{const sw=10000,back=20000;const {out}=drive({hz:60,jitter:3,interval:t=>t<sw||t>=back?50:I});const t=[];for(let i=1;i<out.length;i++)t.push({at:out[i].ideal,k:Math.round((out[i].ideal-out[i-1].ideal)/(1000/60))});
 assert.ok(t.filter(x=>x.at<sw-100).every(x=>x.k===3));assert.ok(t.filter(x=>x.at>sw+60&&x.at<back-100).every(x=>x.k===2));assert.ok(t.filter(x=>x.at>back+100).every(x=>x.k===3));
 const firstActive=t.find(x=>x.at>=sw);assert.ok(firstActive.k<=3);}
// while measuring (first 0.5 s): the time grid; the rate never exceeds the cap
{const p=new VsyncPacer();assert.equal(p.slot(100,0),100);assert.equal(p.slot(110,100),-1);assert.equal(p.slot(133.4,100),frameCapSlot(133.4,100,I,TOL,LATE));assert.equal(p.rate,0);}
console.log('vsync-pace ok');
