#!/usr/bin/env node
// w2b (Dec 15 2026): the deferred bowl mount, sliced all through (NIGHT-A: one 307-319 ms s2Parts task ~0.5 s after control; an open map
// stopped the idle build so arrival built it in ONE 511 ms frame). Pinned in Node:
//  T1 the sliced build is bit-identical to the synchronous one (every mesh's attributes hashed, names, order, materials, userData, the roof
//     lawn child, stats; the label atlas + fascia canvases' draw-call logs), also with other builds run between its slices (module memos);
//     every builder's __steps generator gives exactly what its synchronous wrapper gives;
//  T2 per-step costs (this process's first, cold run; Node ms x PHONE = the iPhone profile estimate): the largest indivisible step; a fake
//     clock: idle slices (S2_SLICE_MS), cover slices (2 x), a map ask (S2_COVER_SLICE_MS): no slice over its budget by more than one step,
//     none over 50 ms;
//  T3 the driver (s2SliceDriver) on a fake clock + timers: the square start builds in idle slices from S2_DEFER_WAIT_MS; an open map (Town's
//     loop asleep: no frames) keeps building; a hidden tab stops it (and it resumes when shown); a map ask mid-build finishes in <= 30 ms
//     slices; the NIGHT-A case (map open at +0.3 s, pin at +2.3 s) is done before the tap; a jetpack flight from the square is done before
//     150 m; the approach budget (s2ApproachBudget) arithmetic;
//  T4 source pins: the bake / Node path stays synchronous (mountStadium2 drains; no browser = no defer), S2_DEFER is on (d67b0e532, the
//     faster start), no rAF chain, the hidden check, the sync wrappers drain their generators.
// usage: node tests/stadium2-w2b.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),crypto=require('crypto'),ts=require('typescript');
const base=path.resolve(__dirname,'..');
const box={console,Math,performance,setTimeout,clearTimeout,URLSearchParams,Float32Array,Float64Array,Uint16Array,Uint32Array,Int32Array,Uint8Array,Uint8ClampedArray,Int8Array,Int16Array,Array,Object,Map,Set,WeakMap,Promise,Error,JSON,Number,String,Symbol};
function loader(extra){const cache=new Map();const load=file=>{for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{...box,...(extra||{}),module:m,exports:m.exports,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;};return load;}
const T=require(require.resolve('three',{paths:[base]}));
const S='lib/town/stadium2/',read=f=>fs.readFileSync(path.join(base,f),'utf8');
let failed=0;const tests=[];const ok=(n,f)=>tests.push([n,f]);
/** the iPhone profile / Node cost ratio: NIGHT-A measured the s2Parts task at 307-319 ms on the WebKit iPhone profile, NIGHT-B ~130 ms for it
 *  in Node (JSC cold ~2.4x Node). Applied to THIS run's Node numbers (a loaded machine makes them larger: conservative). */
const PHONE=2.4;

// ---------- the recording canvas (labels atlas, fascia): every 2d call logged ----------
function fakeDoc(log0){const st={off:false},log={push:x=>{if(!st.off)log0.push(x);}};const mk=()=>{const cv={width:300,height:150,_log:log,getContext(){return ctx;}};const ctx=new Proxy({canvas:cv},{get(o,k){if(k in o)return o[k];return (...a)=>{log.push(String(k)+'('+a.map(x=>typeof x==='object'?'obj':String(x)).join(',')+')');if(k==='measureText')return {width:String(a[0]).length*10,actualBoundingBoxAscent:8,actualBoundingBoxDescent:2};if(k==='getImageData'||k==='createImageData')return {data:new Uint8ClampedArray(16),width:2,height:2};if(k==='createLinearGradient'||k==='createRadialGradient'||k==='createPattern')return {addColorStop(){}};};},
 set(o,k,v){log.push(String(k)+'='+String(v));o[k]=v;return true;}});return cv;};return {createElement:()=>mk(),mk,st};}
const hash=a=>crypto.createHash('sha1').update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex').slice(0,16);
const meshSig=x=>({name:x.name,ud:JSON.stringify(x.userData),cs:x.castShadow,rs:x.receiveShadow,mau:x.matrixAutoUpdate,vis:x.visible,
 kids:x.children.map(c=>c.name+':'+c.visible+':'+hash(c.geometry.getAttribute('position').array)),idx:!!x.geometry.index,dr:[x.geometry.drawRange.start,x.geometry.drawRange.count],
 attrs:Object.keys(x.geometry.attributes).map(k=>k+':'+x.geometry.attributes[k].itemSize+':'+x.geometry.attributes[k].normalized+':'+hash(x.geometry.attributes[k].array)),
 bs:x.geometry.boundingSphere?[x.geometry.boundingSphere.radius,...x.geometry.boundingSphere.center.toArray()].join(','):null});
/** one build in its own module set (own memos) with a recording document: sync (mountStadium2) or drained step by step (with `between` run
 *  every `every` steps: other builds touching the same module memos) */
function build(mode,between,every=997){const log=[],doc=fakeDoc(log),L=loader({document:doc}),M=L(path.join(base,S+'mount.ts'));
 const paint=new T.MeshStandardMaterial(),signCv=doc.mk(),sign=new T.MeshStandardMaterial({map:new T.CanvasTexture(signCv)}),textures=[],materials=[];
 const o={paintMaterial:paint,platform:false,textures,materials,gateSign:sign};let m,steps=0;
 if(mode==='sync')m=M.mountStadium2(o);else{const g=M.mountStadium2__steps(o);for(;;){const r=g.next();if(r.done){m=r.value;break;}if(between&&++steps%every===0){doc.st.off=true;between(L);doc.st.off=false;}}}
 const all=[...m.meshes,...(m.labels?[m.labels]:[]),...(m.fascia?[m.fascia]:[])];
 return {meshes:all.map(meshSig),mats:all.map(x=>x.material===paint?'paint':x.material===sign?'sign':x.material===materials[0]?'labels':'other'),stats:JSON.stringify(m.stats),
  log:crypto.createHash('sha1').update(log.join('\n')).digest('hex'),logN:log.length,tex:textures.length,matN:materials.length,colliders:m.colliders.length,M,L};}

// ---------- T2 first: the per-step costs of this process's first (cold) run ----------
const L0=loader(),M0=L0(path.join(base,S+'mount.ts'));
L0(path.join(base,S+'dress.ts')).s2Dress();/* the land's memos (s2PlazaJoints / the west ground grid): built by the land before the bowl in the browser; Node-only cost here */
const COST=[];{const g=M0.mountStadium2__steps({paintMaterial:new T.MeshStandardMaterial(),platform:false});let t=performance.now();for(;;){const r=g.next(),t1=performance.now();COST.push(t1-t);t=t1;if(r.done)break;}}
const NODE_TOTAL=COST.reduce((a,b)=>a+b,0),PH=COST.map(c=>c*PHONE),BIG=PH.reduce((b,c,i)=>c>PH[b]?i:b,0);
/** replay the recorded steps on a fake clock (each step advances it by its phone estimate) */
function replay(clock,slow=1,/** the whole build in ms: the measured costs brought to this sum, so that a busy Mac changes nothing */sum=0){const k=sum?sum/PH.reduce((a,b)=>a+b,0):1;return (function*(){for(const c of PH){clock.t+=c*k*slow;yield;}})();}

ok('T1 sliced = synchronous, bit for bit (meshes, materials, userData, roof lawn, stats, label atlas + fascia draw logs)',()=>{
 const a=build('sync'),b=build('steps');
 assert.ok(a.meshes.length>=9,'meshes '+a.meshes.length+' (7 bowl + labels + fascia)');assert.ok(a.logN>50,'canvas calls recorded: '+a.logN);
 assert.deepEqual(b.meshes,a.meshes);assert.deepEqual(b.mats,a.mats);assert.equal(b.stats,a.stats);assert.equal(b.log,a.log,'atlas / fascia draw-call log');
 assert.equal(b.tex,a.tex);assert.equal(b.matN,a.matN);assert.equal(b.colliders,a.colliders);
 console.log('     '+a.meshes.length+' meshes, '+a.meshes.reduce((n,m)=>n+m.attrs.length,0)+' attributes, '+a.logN+' canvas calls: identical');});
ok('T1 sliced with other builds run between its slices (module memos: roof garden, lawn, card pairs, paint caches) = synchronous',()=>{
 const a=build('sync');let n=0;
 const b=build('steps',L=>{n++;const P=L(path.join(base,S+'parts.ts')),St=L(path.join(base,S+'standsParts.ts'));
  if(n%3===0)L(path.join(base,S+'mount.ts')).mountStadium2({paintMaterial:new T.MeshStandardMaterial(),platform:false});else if(n%3===1){P.s2Parts({platform:false});St.s2RoofGarden();}else{St.s2RooftopParts();St.s2StandCards();P.s2Colliders();}},797);
 assert.ok(n>=5,'interleaved builds '+n);assert.deepEqual(b.meshes,a.meshes);assert.equal(b.stats,a.stats);assert.equal(b.log,a.log);});
ok('T1 every builder\'s __steps generator = its synchronous function (JSON of the result)',()=>{
 const L=loader(),j=o=>JSON.stringify(o),drain=g=>{for(;;){const r=g.next();if(r.done)return r.value;}};
 const P=L(path.join(base,S+'parts.ts')),C=L(path.join(base,S+'corners.ts')),St=L(path.join(base,S+'standsParts.ts')),D=L(path.join(base,S+'dress.ts')),E=L(path.join(base,S+'entrances.ts'));
 const pairs=[['s2Parts',()=>P.s2Parts({platform:false}),()=>drain(P.s2Parts__steps({platform:false}))],['s2Parts platform',()=>P.s2Parts({platform:true}),()=>drain(P.s2Parts__steps({platform:true}))],
  ['s2LowerCards',P.s2LowerCards,()=>drain(P.s2LowerCards__steps())],['s2CornerParts',C.s2CornerParts,()=>drain(C.s2CornerParts__steps())],['s2StandsParts',St.s2StandsParts,()=>drain(St.s2StandsParts__steps())],
  ['s2RooftopParts',St.s2RooftopParts,()=>drain(St.s2RooftopParts__steps())],['s2StandCards',St.s2StandCards,()=>drain(St.s2StandCards__steps())],['s2RoofGarden',St.s2RoofGarden,()=>drain(St.s2RoofGarden__steps())],
  ['s2Dress',D.s2Dress,()=>drain(D.s2Dress__steps())],['entranceQuads',E.entranceQuads,()=>drain(E.entranceQuads__steps())],
  ['concourseArrays',L(path.join(base,S+'concourse.ts')).concourseArrays,()=>drain(L(path.join(base,S+'concourse.ts')).concourseArrays__steps())]];
 for(const [n,a,b] of pairs)assert.equal(j(b()),j(a()),n);
 const e1=E.buildEntrances(T,new T.MeshStandardMaterial()),e2=drain(E.buildEntrances__steps(T,new T.MeshStandardMaterial()));assert.deepEqual(meshSig(e2),meshSig(e1),'buildEntrances');
 const CC=L(path.join(base,S+'concourse.ts')),mc=g=>{const town=new T.Group();const c=g(town);return town.children.map(meshSig).concat([JSON.stringify(c.meshes.map(x=>x.name))]);};
 assert.deepEqual(mc(town=>drain(CC.mountConcourse__steps({town,paint:new T.MeshStandardMaterial(),labels:null,withBand:f=>f(null)}))),mc(town=>CC.mountConcourse({town,paint:new T.MeshStandardMaterial(),labels:null,withBand:f=>f(null)})),'mountConcourse');
 {const town=new T.Group(),g=CC.mountConcourse__steps({town,paint:new T.MeshStandardMaterial(),labels:null,withBand:f=>f(null)});let n=0;for(;;){const r=g.next();if(r.done)break;assert.equal(town.children.length,0,'nothing joins the town before the last step');n++;}assert.ok(n>5,'concourse steps '+n);}});

ok('T2 per-step costs: the largest indivisible step (Node x '+PHONE+' = the iPhone profile estimate) <= 20 ms; total; step count',()=>{
 const sorted=PH.map((c,i)=>[c,i]).sort((a,b)=>b[0]-a[0]);
 console.log('     '+COST.length+' steps, Node total '+NODE_TOTAL.toFixed(0)+' ms (x'+PHONE+' = '+(NODE_TOTAL*PHONE).toFixed(0)+' ms est.); largest steps (phone est. ms @ step): '+sorted.slice(0,6).map(([c,i])=>c.toFixed(1)+'@'+i).join(', '));
 assert.ok(COST.length>2000,'steps '+COST.length);
 assert.ok(PH[BIG]<=20*1.6,'largest step '+PH[BIG].toFixed(1)+' ms est. at '+BIG+' (> 32: a new indivisible piece)');/* 20 ms target with a loaded-machine margin; the hand-back names it */
 assert.ok(sorted.filter(([c])=>c>20).length<=3,'steps over 20 ms est.: '+sorted.filter(([c])=>c>20).length);});
ok('T2 fake clock: idle 8 ms / cover 16 ms / map ask 30 ms slices: none over its budget by more than its own last step; none over 50 ms',()=>{
 for(const b of [8,16,30]){const clock={t:0},s=M0.s2Slicer(replay(clock),()=>clock.t,b);const lens=[];let prev=0,over=0,worst=0;
  for(;;){const t0=clock.t,d=s.slice();const len=clock.t-t0;lens.push(len);if(len>b){over++;worst=Math.max(worst,len);}if(d)break;}
  const longest=Math.max(...lens);assert.ok(longest<=Math.max(b,PH[BIG])+b,'budget '+b+': longest '+longest.toFixed(1));assert.ok(longest<50,'budget '+b+': '+longest.toFixed(1)+' ms');
  console.log('     budget '+b+' ms: '+lens.length+' slices, longest '+longest.toFixed(1)+' ms, '+over+' over the budget (worst '+worst.toFixed(1)+')');void prev;}});

// ---------- T3 the driver on a fake clock ----------
/** a fake page: clock, timers (run in time order), visibility; frames every `f` ms while `framesOn(t)`; the slicer replays PH on the same clock */
function page(opts){const clock={t:0},timers=[];let id=0,hidden=false,shows=[];
 const C={now:()=>clock.t,setTimeout:(fn,ms)=>{const h={id:++id,at:clock.t+ms,fn};timers.push(h);return h;},clearTimeout:h=>{const i=timers.indexOf(h);if(i>=0)timers.splice(i,1);},hidden:()=>hidden,onShow:fn=>{shows.push(fn);}};
 const run=M0.s2Slicer(replay(clock),()=>clock.t),drv=M0.s2SliceDriver(run,C),slices=[];const s0=run.slice;
 run.slice=(b)=>{const t0=clock.t,r=s0(b);slices.push({at:t0,len:clock.t-t0,b,why:drv.why()});return r;};
 let near=null,frames=0;
 const step=(tEnd,{f=33,framesOn=()=>true,dist=()=>308,onFrame}={})=>{let nextFrame=clock.t;
  while(clock.t<tEnd&&!run.done){const tm=timers.length?Math.min(...timers.map(x=>x.at)):Infinity,fr=framesOn(Math.max(nextFrame,clock.t))&&!hidden?Math.max(nextFrame,clock.t):Infinity;
   if(tm===Infinity&&fr===Infinity){clock.t=tEnd;break;}
   if(fr<=tm){clock.t=fr;frames++;onFrame?.(clock.t);const d=dist(clock.t);if(drv.frame(d)){near={t:clock.t,d};break;}nextFrame=clock.t+f;}
   else{clock.t=Math.max(clock.t,tm);const h=timers.find(x=>x.at===tm);timers.splice(timers.indexOf(h),1);h.fn();}}};
 return {clock,run,drv,slices,step,get near(){return near;},get frames(){return frames;},hide:v=>{hidden=v;if(!v){const s=shows;shows=[];for(const f of s)f();}},timers};}
const doneAt=p=>p.slices.length?p.slices[p.slices.length-1].at+p.slices[p.slices.length-1].len:NaN;

ok('T3 square start, standing still at 30 fps: nothing before S2_DEFER_WAIT_MS, then idle slices one a frame; mounted within ~3 s; none > 50 ms',()=>{
 const p=page();p.step(20000);assert.ok(p.run.done,'done');assert.equal(p.near,null,'never the near finish');
 assert.ok(p.slices[0].at>=M0.S2_DEFER_WAIT_MS-1,'first slice at '+p.slices[0].at.toFixed(0));const longest=Math.max(...p.slices.map(s=>s.len));assert.ok(longest<50,'longest '+longest.toFixed(1));
 assert.ok(p.slices.every(s=>s.why==='idle'));const at=doneAt(p);
 console.log('     idle: '+p.slices.length+' slices, longest '+longest.toFixed(1)+' ms est., mounted at +'+(at/1000).toFixed(2)+' s after the first frame (est. phone cost x'+PHONE+')');
 assert.ok(at<M0.S2_DEFER_WAIT_MS+NODE_TOTAL*PHONE/M0.S2_SLICE_MS*33*1.6,'mounted by +'+(at/1000).toFixed(2)+' s');});
ok('T3 an open map (Town\'s loop asleep: no frames) keeps building (timer slices, 2 x S2_SLICE_MS); the NIGHT-A case (map at +0.3 s, pin at +2.3 s) is done before the tap',()=>{
 const p=page();p.step(2300,{framesOn:t=>t<300});assert.ok(p.run.done,'done under the map before the pin at +2.3 s: '+(p.run.done?'yes':'no, '+p.slices.length+' slices'));
 const covered=p.slices.filter(s=>s.why==='cover');assert.ok(covered.length>0);assert.ok(Math.max(...covered.map(s=>s.len))<=2*M0.S2_SLICE_MS+PH[BIG]+1e-9);
 console.log('     map open at +0.3 s: '+covered.length+' cover slices from +'+(covered[0].at/1000).toFixed(2)+' s, done at +'+(doneAt(p)/1000).toFixed(2)+' s (longest '+Math.max(...covered.map(s=>s.len)).toFixed(1)+' ms)');});
ok('T3 a hidden tab runs nothing (heat) and resumes when shown',()=>{
 const p=page();p.step(1500);const n0=p.slices.length;p.hide(true);p.step(30000,{framesOn:()=>false});assert.equal(p.slices.length,n0,'no slice while hidden');assert.equal(p.timers.length,0,'no timer left armed while hidden');
 assert.ok(!p.run.done);p.hide(false);p.step(60000);assert.ok(p.run.done,'resumed and finished');});
ok('T3 a map ask mid-build (travel to the stadium) finishes in <= 30 ms slices (frames on: the pill / hold), well inside the 6 s hold; the near finish then has nothing left',()=>{
 const p=page();p.step(1400);const before=p.slices.length;p.drv.hurry('map');p.step(8000);
 const after=p.slices.slice(before),longest=Math.max(...after.map(s=>s.len));assert.ok(p.run.done);assert.ok(after.every(s=>s.why==='map'));
 assert.ok(longest<=M0.S2_COVER_SLICE_MS+PH[BIG],'longest '+longest.toFixed(1));assert.ok(longest<50);const took=doneAt(p)-1400;
 console.log('     ask at +1.4 s: '+after.length+' slices of <= '+longest.toFixed(1)+' ms est., done '+took.toFixed(0)+' ms later');assert.ok(took<6000,'within the area hold (6 s)');});
ok('T3 approach: a jetpack flight from the square (0 -> 34 m/s at 5 m/s2, from ready) is built before 150 m; a 150 m/s hop: the near finish is small',()=>{
 const fly=(vmax,acc,f=33)=>{const p=page();let x=308;let v=0,last=0;p.step(30000,{f,dist:t=>{const dt=(t-last)/1000;last=t;v=Math.min(vmax,v+acc*dt);x-=v*dt;return x;}});return {p,x};};
 const a=fly(34,5);assert.equal(a.p.near,null,'jetpack: never the near finish');assert.ok(a.p.run.done);const la=Math.max(...a.p.slices.map(s=>s.len));assert.ok(la<50);
 console.log('     jetpack: built at +'+(doneAt(a.p)/1000).toFixed(2)+' s ('+a.p.slices.length+' slices, longest '+la.toFixed(1)+' ms est.)');
 const b=fly(150,1e6);const lb=Math.max(...b.p.slices.map(s=>s.len)),left=b.p.run.done?0:(()=>{let n=0;const clock=b.p.clock,t0=clock.t;b.p.run.finish();return clock.t-t0;})();void lb;
 console.log('     150 m/s hop from ready: '+(b.p.near?'near at +'+(b.p.near.t/1000).toFixed(2)+' s, ':'built first, ')+b.p.slices.length+' approach slices (longest '+lb.toFixed(1)+' ms est.), left for the near frame '+left.toFixed(0)+' ms est.');
 assert.ok(lb<50,'approach slices < 50 ms');
 // jetpack DASH spam from ready (jetpackActions.ts: 128 m/s for 0.45 s; re-armed when idle: one every ~0.55 s) = the fastest real approach
 {const p=page();let x=308,last=0;p.step(30000,{dist:t=>{const dt=(t-last)/1000;last=t;if(t%550<450)x-=128*dt;return x;}});const l=Math.max(...p.slices.map(s=>s.len));
  const left=p.run.done?0:(()=>{const t0=p.clock.t;p.run.finish();return p.clock.t-t0;})();assert.ok(l<50,'dash: slices < 50 ms');
  console.log('     jetpack dash spam from ready: '+(p.near?'150 m at +'+(p.near.t/1000).toFixed(2)+' s, ':'built first, ')+p.slices.length+' slices (longest '+l.toFixed(1)+' ms est.), left for the near frame '+left.toFixed(0)+' ms est.');}
 const s=M0.s2ApproachBudget;const J=JSON.stringify;assert.equal(J(s(308,0,33,0,0)),J({budget:M0.S2_SLICE_MS,urgent:false}),'standing: idle');
 const j=s(250,34,33,0,1000);assert.ok(j.budget>=M0.S2_SLICE_MS&&j.budget<=M0.S2_COVER_SLICE_MS);
 const fast=s(250,150,33,0,0);assert.equal(fast.urgent,true);assert.equal(fast.budget,M0.S2_COVER_SLICE_MS);
 const done=s(250,150,33,M0.S2_BUILD_EST_MS,0);assert.equal(J(done),J({budget:M0.S2_SLICE_MS,urgent:false}));
 // "by 150 m at flight speed there are several seconds": the square is 308 m from the wall; the jetpack needs (34/5)/2*... to cover 158 m
 let x=0,v=0,t=0;while(x<308-M0.S2_MOUNT_NOW_M){v=Math.min(34,v+5*.01);x+=v*.01;t+=.01;}console.log('     the jetpack needs '+t.toFixed(1)+' s from the square to 150 m');assert.ok(t>5);});

const settle=async()=>{for(let i=0;i<5;i++)await null;};
// ---------- T5 end to end: s2World deferred (S2_DEFER on, and off for the one built at once, in THIS test's copies only), fake clock / timers / page ----------
/** a module set where mount.ts sees fake browser globals and S2_DEFER as asked, lastSpot's start point = the square */
function worldRun(defer,clock,timers,vis){const cache=new Map();const fakeWin={};const doc={visibilityState:'visible',_ls:[],addEventListener(t,f){this._ls.push(f);},removeEventListener(t,f){this._ls=this._ls.filter(x=>x!==f);},createElement(){return {getContext(){return null;}};}};
 vis.doc=doc;let id=0;
 const glob={window:fakeWin,location:{search:''},document:doc,performance:{now:()=>{const r=performance.now();if(clock.r!==undefined)clock.t+=(r-clock.r)*PHONE;clock.r=r;return clock.t;}},/* the fake clock runs at the phone estimate while code runs */setTimeout:(fn,ms)=>{const h={id:++id,at:clock.t+(ms||0),fn};timers.push(h);return h;},clearTimeout:h=>{const i=timers.indexOf(h);if(i>=0)timers.splice(i,1);}};
 const load=file=>{for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
  if(/lib\/town\/lastSpot\.ts$/.test(file)){m.exports={setLastSpotGuard(){},startPointNow:()=>({x:103,z:-20})};return m.exports;}
  let src=fs.readFileSync(file,'utf8');const isMount=/stadium2\/mount\.ts$/.test(file),onClock=isMount||/lib\/conductor\.ts$/.test(file);if(isMount){const as=src.replace(/export const S2_DEFER=(?:true|false);/,`export const S2_DEFER=${!!defer};`);assert.ok(as.includes(`export const S2_DEFER=${!!defer};`));src=as;}
  const out=ts.transpileModule(src,{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(out,{...box,...(onClock?glob:{}),module:m,exports:m.exports,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;};
 const M=load(path.join(base,S+'mount.ts'));{const r=clock.r;clock.r=undefined;load(path.join(base,S+'dress.ts')).s2Dress();clock.t=0;clock.r=r;}/* the land's memos (Node-only cost: the browser's land built them) */const scene=new T.Scene(),town=new T.Group();town.name='town';scene.add(town);const paint=new T.MeshStandardMaterial(),beacons=[],roofs={roofs:[],update(){}},obstacles=[];
 M.s2World(town,new Map([['p',paint]]),[],[],null,roofs,obstacles,b=>beacons.push(b),{baked:true});return {M,town,roofs,beacons,obstacles,C:load(path.join(base,'lib/conductor.ts')).conductor};}
ok('T5 end to end: the deferred s2World (square start) builds the whole bowl from the frame + timer driver; the town then equals the synchronous s2World\'s, child for child; beacons',async()=>{
 const sync=(()=>{const c={t:0},tm=[];return worldRun(false,c,tm,{});})();
 const clock={t:0},timers=[],vis={},w=worldRun(true,clock,timers,vis);assert.ok(w.beacons.includes('s2:defer 308'),'deferred at build: '+w.beacons.join(' | '));
 const before=w.town.children.length;assert.ok(sync.town.children.length>before,'sync built at once: '+sync.town.children.length+' vs '+before);
 // 30 fps frames standing at the square; timers run between frames in time order. The island's conductor (calm-start, Dec 26 2026) hands out the slices, on the same fake clock: control now, told of each picture.
 w.C.control();let frames=0;const px=103,pz=-20;while(clock.t<20000&&!w.beacons.some(b=>b.startsWith('s2:mounted'))){const next=clock.t+33;
  for(;;){const due=timers.filter(h=>h.at<=next).sort((a,b)=>a.at-b.at)[0];if(!due)break;timers.splice(timers.indexOf(due),1);clock.t=Math.max(clock.t,due.at);clock.r=undefined;due.fn();await settle();}
  clock.t=Math.max(clock.t,next);clock.r=undefined;frames++;w.roofs.update(.033,px,0,pz,px+16,23,pz+33,false);w.C.frame(false);await settle();}
 for(const h of timers.filter(h=>h.at<=clock.t+1).sort((a,b)=>a.at-b.at)){timers.splice(timers.indexOf(h),1);h.fn();await settle();}/* the beacon (a task after the last slice) */
 const mounted=w.beacons.find(b=>b.startsWith('s2:mounted'));assert.ok(mounted,'mounted');assert.match(mounted,/^s2:mounted \d+ draws late idle \d+ \d+ms$/);
 for(let k=0;k<3;k++){sync.roofs.update(.033,px,0,pz,px+16,23,pz+33,false);w.roofs.update(.033,px,0,pz,px+16,23,pz+33,false);}/* the same frames after the mount on both (LOD draw ranges, the O5 keeper drops the concourse at the square) */
 const sig=t=>t.children.map(c=>c.isMesh?JSON.stringify(meshSig(c)):c.type+':'+c.name);assert.deepEqual(sig(w.town),sig(sync.town),'the same town, child for child');
 for(const end=clock.t+2000;;){const due=timers.filter(h=>h.fn.name==='tick'&&h.at<=end).sort((a,b)=>a.at-b.at)[0];if(!due)break;timers.splice(timers.indexOf(due),1);clock.t=Math.max(clock.t,due.at);clock.r=undefined;due.fn();await settle();}/* the conductor's last look: nobody waits, it sets no other */assert.equal(w.C.waiting.length,0,'nobody waits for a turn');
 assert.equal(timers.filter(h=>h.fn.name==='tick').length,0,'no driver timer left once mounted (others: '+timers.map(h=>(h.fn.name||'anon')+'@'+Math.round(h.at-clock.t)+'ms').join(',')+')');// O5 on the way back: the concourse (dropped at the square) is made again under 230 m in slices (w2b), joins the town in its last step
 const cc=()=>w.town.children.filter(c=>c.name==='stadium2-concourse').length;assert.equal(cc(),0,'dropped at the square');const back0=w.M.s2Rel.ccBack;
 const qx=-205+82.5+200,qz=-53.5;let k=0;for(;k<200&&cc()===0;k++){const next=clock.t+33;for(;;){const due=timers.filter(h=>h.at<=next).sort((a,b)=>a.at-b.at)[0];if(!due)break;timers.splice(timers.indexOf(due),1);clock.t=Math.max(clock.t,due.at);clock.r=undefined;due.fn();await settle();}
  clock.t=Math.max(clock.t,next);clock.r=undefined;w.roofs.update(.033,qx-120,0,qz,qx-120+16,23,qz+33,false);w.C.frame(false);await settle();}
 assert.equal(cc(),1,'made again on approach');assert.equal(w.M.s2Rel.ccBack,back0+1);console.log('     concourse made again at '+w.M.s2WallDist(qx-120,qz).toFixed(0)+' m from the wall in '+k+' frames (sliced)');
 console.log('     '+mounted+' at frame '+frames+' (fake clock: frames every 33 ms + the code\'s own Node time x'+PHONE+')');});
// ---------- T4 source pins ----------
// ---------- T6 the driver with the island's conductor (calm-start, Dec 26 2026) ----------
/** pictures every `f` ms from the first one; control comes `card` ms after it; `dist(t)`: metres to the wall t ms after control */
async function calmRun({slow=1,f=16.7,card=300,dist=()=>308,map=()=>false,until=40000,ask=-1}={}){
 const N=M0.load?M0.load('lib/conductor.ts'):loader()(path.join(base,'lib/conductor.ts')),clock={t:0},timers=[];let seq=0;
 const setT=(fn,ms)=>{const h={at:clock.t+ms,n:seq++,fn};timers.push(h);return h;},clearT=h=>{const i=timers.indexOf(h);if(i>=0)timers.splice(i,1);};
 const c=N.createConductor({now:()=>clock.t,setTimer:setT,clearTimer:clearT,hidden:()=>false});
 const C={now:()=>clock.t,setTimeout:setT,clearTimeout:clearT,hidden:()=>false,onShow(){}},run=M0.s2Slicer(replay(clock,slow,M0.S2_BUILD_EST_MS),()=>clock.t),drv=M0.s2SliceDriver(run,C,c),slices=[],s0=run.slice;let pic=0,near=null,done=NaN,asked=false;
 run.slice=b=>{const t0=clock.t,r=s0(b);slices.push({at:t0-card,len:clock.t-t0,b,why:drv.why(),pic});if(r)done=clock.t-card;return r;};
 let next=0;while(clock.t<until&&!run.done&&!near){timers.sort((a,b)=>a.at-b.at||a.n-b.n);const tm=timers[0]?timers[0].at:Infinity,open=map(clock.t-card),fr=open?Infinity:Math.max(next,clock.t);
  if(fr===Infinity&&tm===Infinity){clock.t+=50;continue;}if(fr===Infinity&&tm>clock.t+50){clock.t+=50;continue;}
  if(tm<fr){clock.t=Math.max(clock.t,tm);timers.shift().fn();}
  else{clock.t=fr;pic++;if(clock.t>=card)c.control();const d=dist(clock.t-card);if(drv.frame(d)){const t0=clock.t;s0(Infinity);near={at:t0-card,d,rest:clock.t-t0};break;}if(ask>=0&&!asked&&clock.t-card>=ask){asked=true;drv.hurry('ask');}if(clock.t<card)c.card();/* the card waits */else c.frame(false);next=clock.t+f;}
  await settle();}
 return {slices,done,near,hold:N.HOLD_MS,turn:N.TURN_MS,N};}
ok('T6 the square, with the conductor: nothing in the first four seconds, then one small slice a picture; the walk that is due at the station does not hurry it; mounted in the end',async()=>{
 for(const ask of [-1,200]){const r=await calmRun({ask});assert.ok(r.done>0&&!r.near,'mounted');const play=r.slices.filter(s=>s.at>=20);assert.ok(r.slices.length>play.length,'a few under the card');assert.ok(play[0].at>=r.hold,'first slice at '+play[0].at.toFixed(0));assert.equal(new Set(play.map(s=>s.pic)).size,play.length,'one a picture');
  assert.ok(play.every(s=>s.b===r.turn&&(s.why==='idle'||s.why==='ask')));assert.ok(r.done<r.hold+12000,'by '+r.done.toFixed(0));if(ask<0)console.log('     calm: '+play.length+' slices of '+r.turn+' ms, longest '+Math.max(...play.map(s=>s.len)).toFixed(1)+' ms est., mounted '+(r.done/1000).toFixed(1)+' s after control');}});
ok('T6 a flight or a drive to the stadium straight after control is still built before the wall is near (150 m): the slices start at once, sized to the time left',async()=>{
 for(const v of [12,20,34,60]){const r=await calmRun({dist:t=>Math.max(0,308-v*Math.max(0,t)/1000)});if(v<60)assert.ok(!r.near&&r.done>0,v+' m/s: '+JSON.stringify(r.near));else assert.ok(!r.near||r.near.rest<100,'faster than anything flies here from a standing start: only a small rest is left: '+JSON.stringify(r.near));const play=r.slices.filter(s=>s.at>=20/* one from under the card may still be on its way */),now=play.filter(s=>s.why==='approach');if(v>=20)assert.ok(now.length>0,v+' m/s: approach');if(v>=34)assert.ok(play[0].at<r.hold,v+' m/s: in the quiet seconds, at '+play[0].at.toFixed(0));assert.ok(play.every(s=>s.at>=r.hold||s.why==='approach'),v+' m/s: nothing else in them');if(v===20)assert.ok(play.slice(0,20).every(s=>s.b<M0.S2_SLICE_MS*.75),v+' m/s: small ones while there is time: '+play.slice(0,20).map(s=>s.b.toFixed(1)));
  assert.ok(Math.max(...r.slices.map(s=>s.b))<=M0.S2_COVER_SLICE_MS);}
 {const r=await calmRun({slow:1.7,f:30,dist:t=>Math.max(0,308-20*Math.max(0,t)/1000)});assert.ok(!r.near||r.near.rest<100,'a phone 1.7 x slower than the estimate, 33 pictures a second: '+JSON.stringify(r.near));}});
ok('T6 the map opened in the first second (the island sleeps): it goes on building from the timer and is there before the pin is tapped at +4 s',async()=>{
 const r=await calmRun({map:t=>t>=300});assert.ok(r.done>0&&r.done<4000,'at '+r.done);const late=r.slices.filter(s=>s.at>300+M0.S2_COVER_GAP_MS+20);assert.ok(late.length>5&&late.every(s=>s.why==='cover'&&s.b===2*M0.S2_SLICE_MS),JSON.stringify(late.slice(0,3)));});

ok('T4 bake / Node path synchronous; S2_DEFER on; no rAF chain; hidden check; sync wrappers drain',()=>{
 const m=read(S+'mount.ts');assert.equal(M0.S2_DEFER,true,'the faster start (d67b0e532)');
 assert.equal(M0.s2DeferWanted({x:103,z:-20},'',false),false,'no browser (bake / Node) = sync');
 assert.match(m,/export function mountStadium2\(o:MountOpts\):Stadium2Mount\{const g=mountStadium2__steps\(o\);for\(;;\)\{const r=g\.next\(\);if\(r\.done\)return r\.value;\}\}/);
 assert.match(m,/deferredNow=deferred;if\(!deferred\)run\.finish\(\);/,'not deferred: built in the world build as before');
 const drv=m.slice(m.indexOf('export function s2SliceDriver'),m.indexOf('export function s2World('));assert.ok(drv.length>500);
 assert.doesNotMatch(drv,/requestAnimationFrame|setInterval/,'timers only, while not done');assert.match(drv,/if\(C\.hidden\(\)\)/);assert.match(drv,/if\(run\.done\)return;/);
 for(const [f,names] of [['parts.ts',['s2Parts','s2LowerCards']],['corners.ts',['s2CornerParts']],['standsParts.ts',['s2StandsParts','s2RooftopParts','s2StandCards']],['dress.ts',['s2Dress']],['entrances.ts',['entranceQuads','buildEntrances']]]){
  const src=read(S+f);for(const n of names){assert.match(src,new RegExp('export function '+n+'\\([^\\n]*?\\{return s2Drain\\('+n+'__steps\\('),f+' '+n);assert.match(src,new RegExp('export function\\* '+n+'__steps\\('),f+' '+n+'__steps');}}
 const g=read(S+'standsParts.ts');assert.match(g,/export function s2RoofGarden\(\):RoofGarden\{const P=s2Params\(\);if\(gardenMemo\.P===P&&gardenMemo\.g\)return gardenMemo\.g;return s2Drain\(s2RoofGarden__steps\(\)\);\}/);
 const w=read('lib/town/world.ts');assert.match(w,/s2m\.s2World\(town,paintMaterials,textures,materials,stadiumGateSign,stadiumRoofs,obstacles,beacon,bakedData\)/,'world.ts call site unchanged');});

(async()=>{for(const [n,f] of tests){try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+String(e&&e.stack||e).split('\n').slice(0,3).join('\n  '));}}
 if(failed){console.log(failed+' failed');process.exit(1);}console.log('stadium2-w2b: all '+tests.length+' passed');})();
