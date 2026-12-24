#!/usr/bin/env node
// camviews-fade (HOT-3, Dec 18 2026): the POP-1 unit fade (lib/town/camViews/content.ts) must NEVER leave an object at a wrong scale.
// Live bug: after a jump across the island the rooftop ramp's scale read 3.1e-10 and umbrella canopies were gone: a scene walk during a
// fade left the previous walk's Item in `fading` next to the new one, the node was scaled twice in one render and the second restore put
// back the first's faded scale (compounding each frame, for good).
//  a. 200 units, random sequences of move / jump / hide / show / untrack / re-add / view off+on / owner scale changes, 4000 frames:
//     after EVERY render each unit's scale equals its base (the owner's value) exactly; fades did happen (not vacuous)
//  b. a jump mid-fade: from the jump on no unit is drawn scaled (it is simply there / gone) for JUMP.snap s
//  c. the same random run against release 3's content.ts (origin c1b6ca26a) leaks (proof the test catches the live bug)
//  d. perf-dec23: the same runs with the scene walk cut at every step (a clock that is always over budget): same rules, and a still
//     camera ends with exactly the units drawn that a whole walk draws
// Run: node tests/camviews-fade.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),cp=require('child_process');const base=path.resolve(__dirname,'..');
const ts=require('typescript');
function loadSrc(src,file,extra={}){const m={exports:{}};const out=ts.transpileModule(src,{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{...extra,module:m,exports:m.exports,console,Math,require:id=>{if(id.startsWith('.')||id.startsWith('@/')){const f=id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id);for(const c of [f+'.ts',f])if(fs.existsSync(c)&&fs.statSync(c).isFile())return loadSrc(fs.readFileSync(c,'utf8'),c);}return require(id);}});return m.exports;}
const FILE=path.join(base,'lib/town/camViews/content.ts'),K=loadSrc(fs.readFileSync(FILE,'utf8'),FILE);
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const I=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function world(seed,n=200){let s=seed;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647;};
 const sc={name:'scene',visible:true,children:[],parent:null,matrixWorld:{elements:I()},userData:{}};const units=[];
 for(let i=0;i<n;i++){const x=(rnd()-.5)*1600,z=(rnd()-.5)*1600,r=.5+rnd()*2.5,b=.5+rnd()*1.5;
  const mesh={name:'m'+i,visible:true,isMesh:true,geometry:{boundingSphere:{center:{x:0,y:0,z:0},radius:r}},children:[],parent:null,matrixWorld:{elements:I()},userData:{}};
  const u={name:'unit-'+i,visible:true,scale:{x:b,y:b*1.1,z:b},matrixAutoUpdate:true,children:[mesh],parent:sc,matrixWorld:{elements:I()},userData:{},base:{x:b,y:b*1.1,z:b},anim:rnd()<.15};
  mesh.parent=u;for(const o of [u,mesh]){o.matrixWorld.elements[12]=x;o.matrixWorld.elements[14]=z;}sc.children.push(u);units.push(u);}
 return {sc,units,rnd};}
/** One random run; returns {bad, scaledRenders, snapScaled} */
function run(G,seed,frames=4000){const {sc,units,rnd}=world(seed);const cam={position:{x:0,y:2,z:0}};const cg=G.createContentGate({inStadium:()=>false,bowl:()=>true});
 let on=true,bad=[],scaledRenders=0,snapScaled=0,since=99,vx=12,vz=3;const out=[];
 const render=()=>{const undo=cg.before(sc,cam);try{if(since<1.4)for(const u of units)if(u.visible&&(u.scale.x!==u.base.x||u.scale.y!==u.base.y||u.scale.z!==u.base.z)){snapScaled++;break;}
   for(const u of units)if(u.scale.x!==u.base.x){scaledRenders++;break;}}finally{undo&&undo();}};
 for(let f=0;f<frames;f++){const dt=1/60;since+=dt;const q=rnd();
  if(q<.004){const k=Math.floor(rnd()*8);const ox=cam.position.x,oz=cam.position.z;cam.position.x=[0,600,-500,300,-200,700,-650,100][k];cam.position.z=[0,-300,400,600,-600,100,-50,500][k];/* REL-4B: a teleport to (nearly) where the camera already is (< JUMP.dist) is not a jump: the gate rightly fades */if(Math.hypot(cam.position.x-ox,cam.position.z-oz)>(G.JUMP?G.JUMP.dist:30))since=0;}/* a jump */
  else{cam.position.x+=vx*dt;cam.position.z+=vz*dt;if(rnd()<.01){vx=(rnd()-.5)*60;vz=(rnd()-.5)*60;}}
  if(q>.996){on=!on;}/* a low view off / on */
  if(rnd()<.01){const u=units[Math.floor(rnd()*units.length)];u.visible=!u.visible;}/* hidden / shown by its owner */
  if(rnd()<.004){const u=units[Math.floor(rnd()*units.length)];const i=sc.children.indexOf(u);if(i>=0){sc.children.splice(i,1);out.push(u);}}/* untracked */
  if(out.length&&rnd()<.004){const u=out.shift();sc.children.push(u);}
  for(const u of units)if(u.anim){const b=.8+.4*Math.abs(Math.sin(f*.05+u.base.x));u.scale.x=u.scale.z=b;u.scale.y=b*1.1;u.base={x:b,y:b*1.1,z:b};}/* owner-animated scale (absolute) */
  cg.frame(sc,cam,on,150,1400,dt);render();
  for(const u of units)if(u.scale.x!==u.base.x||u.scale.y!==u.base.y||u.scale.z!==u.base.z){bad.push(f+':'+u.name+' '+u.scale.x.toExponential(2)+' vs '+u.base.x.toFixed(3));if(!u.anim)u.scale={...u.base};}
 }
 return {bad,scaledRenders,snapScaled};}
ok('a. 200 units x 4000 frames x 6 seeds: every scale equals its base after every render; fades happen',()=>{let sr=0;for(const seed of [3,11,29,47,83,131]){const r=run(K,seed);assert.equal(r.bad.length,0,'seed '+seed+': '+r.bad.slice(0,4).join(' | '));sr+=r.scaledRenders;}assert.ok(sr>200,'fades happened: '+sr);});
ok('b. a jump mid-fade: nothing is drawn scaled for JUMP.snap s after it',()=>{assert.ok(K.JUMP&&K.JUMP.dist<=30&&K.JUMP.snap>=1,'JUMP');for(const seed of [5,17,61]){const r=run(K,seed);assert.equal(r.snapScaled,0,'seed '+seed+' scaled renders after a jump: '+r.snapScaled);}});
ok('b2. a walk during fades (the live path): one Item per node in the fade, scale exact',()=>{const {sc,units}=world(9,60);const cam={position:{x:0,y:2,z:0}};const cg=K.createContentGate({inStadium:()=>false,bowl:()=>true});
 cg.frame(sc,cam,true,150,1400,1/60);for(let f=0;f<1200;f++){cam.position.x+=.5;if(f%20===0)sc.children.push(sc.children.shift());/* order change keeps count: force walks via a new child */
  if(f%37===0){const extra={name:'x'+f,visible:true,isMesh:true,geometry:{boundingSphere:{center:{x:0,y:0,z:0},radius:1}},children:[],parent:sc,matrixWorld:{elements:I()},userData:{}};sc.children.push(extra);}
  cg.frame(sc,cam,true,150,1400,1/60);const u=cg.before(sc,cam);u&&u();for(const x of units)assert.deepEqual([x.scale.x,x.scale.y,x.scale.z],[x.base.x,x.base.y,x.base.z],'frame '+f+' '+x.name);}});
ok('c. release 3 content.ts (c1b6ca26a) leaks in the same runs (the test catches the live bug)',()=>{let src;try{src=cp.execFileSync('git',['show','c1b6ca26a:lib/town/camViews/content.ts'],{cwd:base,encoding:'utf8',stdio:['ignore','pipe','ignore']});}catch{console.log('     (c1b6ca26a not reachable: skipped)');return;}
 const old=loadSrc(src,FILE);let n=0;for(const seed of [3,11,29])n+=run(old,seed).bad.length;assert.ok(n>0,'old code leaked '+n);console.log('     release 3 leaks: '+n+' wrong scales');});
ok('d. the walk cut into slices: every scale exact, fades happen, the same units hidden as after a whole walk',()=>{let t=0;const S=loadSrc(fs.readFileSync(FILE,'utf8'),FILE,{performance:{now:()=>(t+=5)}});let fades=0;
 for(const seed of [3,11,29]){const r=run(S,seed);assert.equal(r.bad.length,0,'seed '+seed+': '+r.bad[0]);fades+=r.scaledRenders;}assert.ok(fades>0,'fades happened');
 const hid=G=>{const {sc,units}=world(77,400),cam={position:{x:20,y:2,z:-30}},cg=G.createContentGate({inStadium:()=>false,bowl:()=>true});for(let f=0;f<600;f++){if(f===200)for(let k=0;k<40;k++){const [u]=sc.children.splice(k*3,1);sc.children.push(u);}cg.frame(sc,cam,true,150,1400,1/30);const u=cg.before(sc,cam);if(f===599){const h=units.filter(u=>!u.visible).map(u=>u.name).join();u&&u();return h;}u&&u();}};
 const a=hid(K),b=hid(S);assert.ok(a.length>0,'some units are hidden');assert.equal(b,a);});
console.log(failed?failed+' FAILED':'all ok');process.exit(failed?1:0);
