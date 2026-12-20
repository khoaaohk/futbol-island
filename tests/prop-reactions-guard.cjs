// stall-freeze (Dec 20 2026, live audit): kicking Rosa's stall on a phone froze the 3D view: the fishing world's sign + frame runs
// attached to the stall (propReactions.attach) were freed by phones' geometry freeing, so restore() threw `offset is out of bounds`
// every frame and the exception escaped update() into the frame loop. This test holds:
//  (1) ROOT CAUSE: attach() keeps the attached runs' CPU copy, so geometry freeing never empties them;
//  (2) a run freed anyway: the hit plays the sound only (no reaction starts), and one freed mid-reaction never throws;
//  (3) GUARD: an injected throw in a part write never escapes update() / hit(); the slot is released, that prop goes sound-only,
//      stats.errors counts it, and a normal prop still reacts and settles back bit for bit.
// usage: node tests/prop-reactions-guard.cjs   (PR_FILE=<path> loads another propReactions.ts, for an old-logic check)
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
const cache=new Map(),warns=[];
const context=vm.createContext({console:{...console,warn:(...a)=>warns.push(a.join(' '))},Math,Set,Map,WeakMap,WeakSet,Date,JSON,Promise,performance,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Array,Object,Number,String,Error,RangeError,Symbol,Infinity,NaN,
 process:{env:{NODE_ENV:'test'}},location:{search:''},window:{addEventListener(){},removeEventListener(){},matchMedia:()=>({matches:false})},localStorage:{getItem:()=>null,setItem(){},removeItem(){}}});
function load(name){
 let file=path.isAbsolute(name)?name:path.resolve(base,name);if(!fs.existsSync(file)||fs.statSync(file).isDirectory())for(const ext of ['.ts','.tsx','.js'])if(fs.existsSync(file+ext)){file+=ext;break;}
 if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const r=id=>id==='three'?T:id.startsWith('@/')?load(id.slice(2)):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):req(id);
 vm.runInContext('(function(exports,module,require){'+code+'\n})',context)(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;}
const G=load('lib/graphics/geometryCopies.ts'),R=load(process.env.PR_FILE||'lib/graphics/propReactions.ts');
G.installUploadMarks();

// A box of n vertices at (cx, cz), 1 m tall, as one static run (>= MIN_BYTES so geometry freeing would take it).
function box(cx,cz,n=600){const a=new Float32Array(n*3);for(let v=0;v<n;v++){a[v*3]=cx+((v*7)%11)/11-.5;a[v*3+1]=(v%13)/13;a[v*3+2]=cz+((v*5)%9)/9-.5;}
 return new T.BufferAttribute(a,3);}
const spec=(kind,attr,cx,cz)=>({kind,parts:[{attribute:attr,start:0,count:attr.count}],min:{x:cx-.5,y:0,z:cz-.5},max:{x:cx+.5,y:1,z:cz+.5}});
const meshOf=a=>{const g=new T.BufferGeometry();g.setAttribute('position',a);return new T.Mesh(g);};
const upload=a=>a.onUploadCallback();// what three does after its gl.bufferData (marks it uploaded)
function run(r,secs){for(let t=0;t<secs;t+=1/60)r.update(1/60);}

// ---- (1) Root cause: attached runs keep their CPU copy; the stall shakes and settles after geometry freeing has run.
{
 const own=box(0,0),sign=box(0,.2,400),frame=box(.1,-.2,500),r=R.createPropReactions([spec('stall',own,0,0)]);
 assert.equal(r.attach('stall',0,0,[{attribute:sign,start:0,count:sign.count},{attribute:frame,start:0,count:frame.count}]),true,'attached to the stall');
 for(const a of [own,sign,frame])upload(a);
 G.freeUploadedNow([meshOf(own),meshOf(sign),meshOf(frame)]);
 for(const a of [own,sign,frame])assert.equal(G.isFreed(a),false,'stall runs (own + attached) keep their CPU copy');
 const rest=[own,sign,frame].map(a=>a.array.slice());
 assert.equal(r.hit(0,.5,0,20,0),'stall','stall cue');assert.equal(r.stats.started,1,'reaction started');
 run(r,.3);assert(rest.some((x,k)=>x.some((v,j)=>v!==[own,sign,frame][k].array[j])),'the stall moves');
 run(r,1.5);assert.equal(r.active,false,'settled');assert.equal(r.stats.errors,0,'no errors');
 [own,sign,frame].forEach((a,k)=>assert.deepEqual(Array.from(a.array),Array.from(rest[k]),'originals back bit for bit'));
}

// ---- (2) A run freed anyway: before the hit = sound only; mid-reaction = no throw, slot released.
{
 const own=box(5,5),extra=box(5,5.2,300),r=R.createPropReactions([spec('stall',own,5,5)]);
 r.attach('stall',5,5,[{attribute:extra,start:0,count:extra.count}]);
 Object.defineProperty(extra,'array',{configurable:true,value:new Float32Array(0)});// what geometryCopies' free() leaves
 assert.doesNotThrow(()=>assert.equal(r.hit(5,.5,5,20,0),'stall'),'hit on a freed run plays the sound');
 assert.equal(r.active,false,'no reaction on a freed run');assert.equal(r.stats.unfit,1,'counted unfit');
 const own2=box(9,9),extra2=box(9,9.2,300),r2=R.createPropReactions([spec('stall',own2,9,9)]);
 r2.attach('stall',9,9,[{attribute:extra2,start:0,count:extra2.count}]);
 assert.equal(r2.hit(9,.5,9,20,0),'stall');assert.equal(r2.active,true);run(r2,.2);
 Object.defineProperty(extra2,'array',{configurable:true,value:new Float32Array(0)});// freed mid-reaction
 assert.doesNotThrow(()=>run(r2,1.5),'restore onto a freed run never throws (the live freeze: offset is out of bounds)');
 assert.equal(r2.active,false,'slot released');
}

// ---- (3) Guard: an injected throw in a part write never escapes update / hit.
{
 const bad=box(20,20),good=box(30,30),r=R.createPropReactions([spec('bench',bad,20,20),spec('bench',good,30,30)]);
 const goodRest=good.array.slice();let throws=0;
 bad.addUpdateRange=()=>{throws++;throw new RangeError('injected: offset is out of bounds');};
 assert.doesNotThrow(()=>r.hit(20,.5,20,20,0),'hit never throws');
 assert.doesNotThrow(()=>run(r,.5),'update never throws');assert(throws>=1,'the injected throw fired');
 assert.equal(r.active,false,'the failing slot is released');assert.equal(r.stats.errors,1,'counted once');
 assert.equal(warns.filter(w=>w.includes('[propReactions]')).length,1,'logged once');
 const started=r.stats.started;
 assert.equal(r.hit(20,.5,20,20,0)!==undefined,true);run(r,1);
 assert.equal(r.stats.started,started,'the failing prop is sound-only for the session');
 assert.equal(r.hit(30,.5,30,20,0),'thunk','a normal prop still reacts');assert.equal(r.active,true);
 run(r,.2);assert(good.array.some((v,j)=>v!==goodRest[j]),'it moves');run(r,2);
 assert.equal(r.active,false);assert.deepEqual(Array.from(good.array),Array.from(goodRest),'and settles back bit for bit');
 // a throw inside hit() itself (the array getter) is caught: the cue only, nothing started
 const r3=R.createPropReactions([spec('bench',box(40,40),40,40)]),a3=r3.specs()[0].parts[0].attribute;
 Object.defineProperty(a3,'array',{configurable:true,get(){throw new Error('injected read');}});
 assert.doesNotThrow(()=>assert.equal(r3.hit(40,.5,40,20,0),'thunk'));assert.equal(r3.active,false);assert.equal(r3.stats.errors,1);
 assert.doesNotThrow(()=>{r3.update(1/60);r3.settle();r3.dispose();});
}
// the frame loop never sees an exception: the source wraps every slot step and every hit
{const src=fs.readFileSync(path.join(base,'lib/graphics/propReactions.ts'),'utf8');
 assert.match(src,/try\{step\(s,dt,reduced\);\}catch\(e\)\{fail\(i,e\);\}/,'update wraps each slot');
 assert.match(src,/try\{return start\(i,x,y,z,vx,vz,reduced\);\}catch\(e\)\{fail\(i,e\);/,'hit is wrapped');
 assert.match(src,/keepCpu\(q\.attribute as T\.BufferAttribute\)/,'attach keeps the attached runs');}
console.log('prop-reactions-guard: ok');
