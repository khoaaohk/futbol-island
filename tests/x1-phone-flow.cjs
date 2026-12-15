// x1-phone-flow (Dec 15 2026, WEEK-AUDIT-2 B3 / B4 / B5 / S6 / S7 / S9): node tests/x1-phone-flow.cjs
// 1 prompts on their own level: every store front + ring kiosk (grid of x, z along the walk-up x the levels above / below), the audit's
//   mid-concourse point and its Club Shop mirror, the globe kiosks' level gate, the held Sit prompt; 2 bench text by facing;
// 3 mini-map: the effect's state machine (new player / covers / hand fold / W6 yield rule untouched); 4 lastspot: the stadium resume guard
// (verified spot, arrival fallback, square last) for a seat / shop room / rooftop / tunnel / road; the hook hands the title's own set over;
// 5 first-load pins (Town's y on the prompt args, the dead-code trims).
var assert,fs=require('fs'),path=require('path');
eval(fs.readFileSync(path.join(__dirname,'stadium2-solid.cjs'),'utf8').split('// 2. the DECLARED openings')[0].replace(/^(const|let) /gm,'var '));
let fails=0;const ok=async(n,f)=>{try{await f();console.log('ok   '+n);}catch(e){fails++;console.log('FAIL '+n+'\n  '+String(e&&e.stack||e).split('\n').slice(0,4).join('\n  '));}};
const read=f=>fs.readFileSync(path.join(base,f),'utf8');
const SF=load(path.join(base,'lib/town/stadium2/storeFronts.ts')),SS=load(path.join(base,'lib/town/stadium2/standsSeats.ts'));
(async()=>{
await ok('1a store fronts + ring kiosks: the Enter prompt only on the door level (|dy| <= STORE_LEVEL) and outside the bay back',()=>{
 const mounts=[...SF.contractMounts(),...CD.concourseMounts()];assert.ok(mounts.length>=3,'fronts + kiosks');let shown=0,blocked=0;
 for(const m of mounts){const th=Math.PI-m.yaw,c=Math.cos(th),s=Math.sin(th),at=(lx,lz)=>[m.x+lx*c+lz*s,m.z-lx*s+lz*c],h=m.bay.width/2-1;
  for(let i=0;i<=6;i++)for(const out of [.5,2.8,5]){const [x,z]=at(-h+2*h*i/6,out);
   for(const dy of [-18.8,-7.5,-3,-1.6,-1.4,0,1.4,1.6,3,7.5,18.8]){const want=Math.abs(dy)<=SF.STORE_LEVEL;assert.equal(SF.storeSpotOk(m,x,z,m.y+dy),want,`${m.store} ${m.kind??'front'} out ${out} dy ${dy}`);want?shown++:blocked++;}
   assert.equal(SF.storeSpotOk(m,x,z),true,'no height given (older callers): unchanged');}
  const [bx,bz]=at(0,-1);assert.equal(SF.storeSpotOk(m,bx,bz,m.y),false,'1 m behind the bay back (inside the facade): never');}
 assert.ok(shown>0&&blocked>shown);});
await ok('1b the audit point (-225.5, -31.2, y 11.7) and its Club Shop mirror (-225.5, -75.8): within reach by x / z, now blocked by height',()=>{
 const fronts=SF.contractMounts();
 for(const p of [{x:-225.5,z:-31.2},{x:-225.5,z:-75.8}]){for(const m of fronts){assert.equal(SF.storeSpotOk(m,p.x,p.z,11.7),false,m.store+' from the mid concourse');}}
 for(const m of fronts){const th=Math.PI-m.yaw,c=Math.cos(th),s=Math.sin(th),x=m.x+0*c+2.8*s,z=m.z-0*s+2.8*c;assert.equal(SF.storeSpotOk(m,x,z,m.y),true,m.store+' at its walk-up');}});
await ok('1c globe kiosks + held Sit prompt: level gates in the source (globe: STORE_LEVEL; seats: SEAT_LEVEL on the hysteresis)',()=>{
 const g=read('lib/town/stadium2/globe/globe.ts');assert.match(g,/!globePanel\.get\(\)&&!\(Math\.abs\(\(c\.y\?\?G\.y\)-G\.y\)>STORE_LEVEL\)/);
 assert.match(read('lib/town/stadium2/standsSeats.ts'),/Math\.abs\(askH-prev\.y\)<=SEAT_LEVEL\)/);});
await ok('1d seats: from the row above / below (and walking down off a row) no Sit prompt is held',()=>{
 let tested=0;SS.s2EachSeat((x,z,yaw,h,carded,kind,row)=>{if(tested>=40||carded||(kind!=='lower'&&kind!=='upper'))return;
  const s=SS.s2NearestSeat(x,z,B+h);if(!s)return;tested++;
  for(const dy of [-7.5,-3,3,7.5]){const o=SS.s2NearestSeat(x,z,B+h+dy);assert.ok(!o||Math.abs(o.y-(B+h+dy))<=SS.SEAT_LEVEL+.5,`seat ${s.id} from dy ${dy}: offered ${o&&o.id} at y ${o&&o.y}`);}
  assert.equal(SS.s2NearestSeat(x+.3,z+.3,B+h).id!==undefined,true);});
 assert.ok(tested>=10,'seats tested '+tested);});
await ok('2 rooftop benches: decided per bench from its facing vs the pitch centre: every rim bench faces the pitch and its seated view looks at it, so "Sit and watch" is true (no text change)',()=>{
 const rim=SS.rimSeats();assert.ok(rim.length>0);let n=0;
 for(const r of rim){const f=[Math.sin(r.yaw),Math.cos(r.yaw)],c=[C0.x-r.x,C0.z-r.z];assert.ok(f[0]*c[0]+f[1]*c[1]>0,r.id+' faces the pitch');
  const s=SS.s2NearestSeat(r.x,r.z,TOP);if(!s)continue;const v=SS.s2SeatView(s,true),look=[v.lx-v.x,v.lz-v.z],toC=[C0.x-v.x,C0.z-v.z];
  assert.ok((look[0]*toC[0]+look[1]*toC[1])/Math.hypot(...look)/Math.hypot(...toC)>.9,r.id+' seated view looks at the pitch');n++;}
 assert.ok(n>=12,'views checked '+n);});
await ok('3 mini-map: covers hide it, it returns to its own state when they close, a hand fold stays (the effect run as written)',()=>{
 const t=read('components/Town.tsx'),m=/useEffect\(\(\)=>\{if\(window\.matchMedia\('\(max-width:600px\),\(pointer:coarse\)'\)\.matches\)setMinimapCollapsed\((v=>mapFoldNow\?\(mmWas\.current=v,true\):mmWas\.current)\);\},\[mapFoldNow\]\);/.exec(t);
 assert.ok(m,'the effect');assert.match(t,/const mmWas=useRef\(false\);/);assert.match(t,/const mapFoldNow=stackCovered\|\|jobCardShown;/);assert.match(t,/const stackCovered=calmBlocked\|\|/);assert.match(t,/const calmBlocked=[^;]*\|\|map\|\|/);
 const mk=()=>{const st={folded:false,mmWas:{current:false}};const run=cover=>{const f=new Function('mapFoldNow','mmWas','return '+m[1])(cover,st.mmWas);st.folded=f(st.folded);};return {st,run,hand:()=>{st.folded=!st.folded;}};};
 {const a=mk();a.run(true);assert.equal(a.st.folded,true,'welcome cards open on a new phone: hidden');a.run(false);assert.equal(a.st.folded,false,'cards closed: the new player SEES the mini-map');
  a.run(true);a.run(false);assert.equal(a.st.folded,false,'after the full map / a shop room: back');}
 {const a=mk();a.run(false);a.hand();assert.equal(a.st.folded,true);a.run(true);a.run(false);assert.equal(a.st.folded,true,'folded by hand: stays folded after a cover');}
 {const a=mk();a.run(true);a.hand();assert.equal(a.st.folded,false,'the toggle still opens it under a job card');a.run(false);assert.equal(a.st.folded,false,'returns to the pre-cover state (open)');}
 const css=read('components/stadium2/StadiumHud.module.css');assert.match(css,/town-minimap/,'W6: the mini-map yields to stadium prompts (CSS, independent of this state)');});
await ok('4 lastspot: the title hands its own set + cache test over (hook.rs); dead code trimmed; Town reads it unchanged',()=>{
 const src=read('lib/town/lastSpot.ts');assert.match(src,/rs=\[urlsAt,has\];/);assert.match(src,/rs:\(\)=>rs\}/);
 assert.match(src,/try\{return localStorage;\}catch\{return null;\}/);assert.match(read('lib/town/stadium2/mount.ts'),/s2ResumeGuard\(g,S2_ARRIVAL\)/);});
const AREA=(()=>{const ts=require('typescript'),code=ts.transpileModule(read('lib/town/stadium2Area.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,m={exports:{}};
 new Function('exports','module','require',code)(m.exports,m,id=>{if(id==='./stadium2Gate')return {onStadiumView:()=>()=>{},stadiumPrepare:()=>{}};throw new Error('unmocked '+id);});return m.exports;})();/* this realm: its globalThis hook + timers */
const ARR={x:-184,z:-95,yaw:-2.356};
const setHook=(cached)=>{const urls=p=>[`/island/p/${Math.round(p.x/30)}_${Math.round(p.z/30)}.bin`,'/island/p/global.bin'];
 globalThis.__fiStartHook={rs:()=>[urls,async u=>cached(u)]};return urls;};
const vmGlobal=()=>{};void vmGlobal;
const wait=async()=>{for(let i=0;i<5;i++)await new Promise(r=>setTimeout(r,60));};
const SPOTS={seat:{x:-239.9,z:-34.1,inBowl:true},'shop room (its door)':{x:-204.46,z:-29.71},rooftop:{x:-211.3,z:-87.4,inBowl:true},'NE tunnel':{x:-249.7,z:-111.9,inBowl:true},road:{x:-114.3,z:-103.8}};
await ok('4b resume guard: a verified spot is saved as is; an unverified one falls back to the stadium arrival when ITS set is cached; else the spot (square last)',async()=>{
 const G=AREA;if(typeof G.s2ResumeGuard!=='function')throw new Error('no guard');
 for(const [name,s] of Object.entries(SPOTS)){G._resetResume();
  // the bowl's own guard (mount.ts) sends a spot inside the bowl to the arrival first: that one is returned as is
  const g=s.inBowl?{...ARR}:{x:s.x,z:s.z,yaw:1};
  // (a) all cached: first call schedules a check (idle) and keeps the spot (arrival not known yet); after the check it is verified
  const all=new Set();setHook(()=>true);let r=G.s2ResumeGuard(g,ARR,1000);
  if(s.inBowl){assert.deepEqual(r,ARR,name+': inside the bowl -> the stadium arrival (mount.ts R12a), unchanged by the guard');continue;}assert.equal(r.x,g.x,name+': unknown + no arrival = the spot');await wait();
  r=G.s2ResumeGuard({...g,x:g.x+2},ARR,1100);assert.equal(r.x,g.x,name+': within 6 m of a verified spot = that spot (its set is cached)');
  // (b) nothing cached for the spot, arrival known good: the arrival
  G._resetResume(true);setHook(u=>u.includes('global')||u===`/island/p/${Math.round(ARR.x/30)}_${Math.round(ARR.z/30)}.bin`);
  await G.resumeSetCached(ARR).then(v=>assert.equal(v,true,'the arrival set is complete'));
  r=G.s2ResumeGuard(g,ARR,5000);await wait();r=G.s2ResumeGuard(g,ARR,9000);
  if(!s.inBowl)assert.deepEqual([r.x,r.z],[ARR.x,ARR.z],name+': its own set missing -> the stadium arrival (its set cached), not the square');
  // (c) neither: the spot itself (the title's rule decides; the square stays the last resort)
  G._resetResume(false);setHook(()=>false);r=G.s2ResumeGuard(g,ARR,20000);await wait();r=G.s2ResumeGuard(g,ARR,30000);assert.deepEqual([r.x,r.z],[g.x,g.z],name+': nothing known -> the spot');
  assert.ok(Math.hypot(r.x-g.x,r.z-g.z)<1||(r.x===ARR.x&&r.z===ARR.z),name+': never the town square');void all;}});
await ok('4c resumeSetCached = every url of the title set (null without the hook)',async()=>{delete globalThis.__fiStartHook;assert.equal(await AREA.resumeSetCached({x:0,z:0}),null);
 setHook(u=>!u.includes('global'));assert.equal(await AREA.resumeSetCached({x:0,z:0}),false);setHook(()=>true);assert.equal(await AREA.resumeSetCached({x:0,z:0}),true);});
await ok('5 first-load pins: Town hands the feet y to the stadium prompts; the dead window test and the doubled map term are gone',()=>{
 const t=read('components/Town.tsx');assert.match(t,/const pa=\{x:location\.x,z:location\.z,y:groundY/);
 assert.match(t,/lastSpotRef\.current=!returningFromArcade\?takeLastSpotStart\(\):null;/);
 assert.match(read('lib/audio/islandMusic.ts'),/else\{lastInput=clock\(\);play\(\);\}/);assert.match(read('lib/audio/islandSound.ts'),/debug\.hidden=hidden;if\(hidden\)\{silence\(hidden\);/);});
console.log(fails?`${fails} FAILED`:'x1-phone-flow: all passed');process.exit(fails?1:0);
})();
