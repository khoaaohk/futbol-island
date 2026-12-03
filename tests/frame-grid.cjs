// lag_grid (first-step, Dec 2 2026; lib/town/frameCap.ts FRAME_LATE_MS): a late frame restarts the 33.3 ms grid instead of
// presenting the next frame a vsync early. Simulated 60 / 90 / 120 Hz vsync with jitter: on-time pacing is unchanged (even 33.3 ms),
// after a miss no catch-up frame (every gap >= 33.3 - tolerance), and the long-run frame count drops by no more than the misses.
const fs=require('fs'),vm=require('vm'),ts=require('typescript'),assert=require('node:assert/strict');
const m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync('lib/town/frameCap.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module:m,exports:m.exports});
const {frameCapSlot,PHONE_FRAME_MS:I,FRAME_SLOT_TOLERANCE_MS:TOL,FRAME_LATE_MS:LATE}=m.exports;
assert.equal(LATE,4);
let seed=1;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
const cap=late=>(now,st)=>{const s=frameCapSlot(now,st.l,I,TOL,late);if(s<0)return false;st.l=s;return true;};
/** `lateEvery`: every n-th rendered frame costs `lateCost` ms of main thread (a frame that misses its next slot). */
function run(c,hz,{jitter=0,secs=60,s0=1,lateEvery=0,lateCost=0,cost=0}={}){seed=s0;const P=1000/hz,st={l:0},gaps=[];let n=0,prev=null,busy=0,late=0;
 for(let v=1;v*P<secs*1000;v++){const now=1000+v*P+(rnd()*2-1)*jitter;if(now<busy)continue;if(!c(now,st))continue;n++;if(prev!==null)gaps.push(now-prev);prev=now;
  const heavy=lateEvery&&n%lateEvery===0;if(heavy)late++;busy=now+(heavy?lateCost:cost);}
 return {n,fps:n/secs,gaps,late};}
// Defaults unchanged: no `late` argument = the old grid (every other caller).
assert.equal(frameCapSlot(9040,9000),9000+I);assert.equal(frameCapSlot(9040,9000,I,TOL,LATE),9040);
assert.equal(frameCapSlot(9035,9000,I,TOL,LATE),9000+I,'1.7 ms of jitter keeps the grid');assert.equal(frameCapSlot(9070,9000,I,TOL,LATE),9070);
assert.equal(frameCapSlot(9016.7,9000,I,TOL,LATE),-1);
for(const hz of [60,90,120])for(const jitter of [0,.3,1])for(const s0 of [1,2,3]){
 const label=JSON.stringify({hz,jitter,s0});
 // On time: identical pacing to the old grid.
 const a=run(cap(LATE),hz,{jitter,s0}),b=run(cap(Infinity),hz,{jitter,s0});
 assert(Math.abs(a.fps-30)<=.1,label+' fps '+a.fps);assert.equal(a.n,b.n,label+' same frame count on time');
 for(const g of a.gaps)assert(g>I-1-2*jitter&&g<I+1+2*jitter,label+' uneven on-time gap '+g);
 // One late frame in 10 (a 40 ms frame): the old grid shows a catch-up gap of one vsync; the new one never goes under I - tolerance.
 const P=1000/hz,lc=I+P*.5+4;
 const L=run(cap(LATE),hz,{jitter,s0,lateEvery:10,lateCost:lc}),O=run(cap(Infinity),hz,{jitter,s0,lateEvery:10,lateCost:lc});
 const minL=Math.min(...L.gaps),minO=Math.min(...O.gaps);
 assert(minL>=I-TOL-2*jitter,label+' catch-up frame with lag_grid: '+minL.toFixed(1));
 assert(minO<I-P+1+2*jitter,label+' old grid reference no longer shows the catch-up: '+minO.toFixed(1));
 assert(L.n>=O.n-L.late,label+` frames ${L.n} vs old ${O.n} (misses ${L.late})`);
}
console.log('PASS frame grid: on-time pacing identical at 60/90/120 Hz; after a late frame no catch-up (gaps >= '+(I-TOL).toFixed(1)+' ms); frame count >= old - misses');
