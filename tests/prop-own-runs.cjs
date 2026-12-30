// PLAY (Dec 27 2026): the island's pieces kept ALL their positions in the page (17.9 MB for the whole island) only because a ball may shake a lamp or a
// palm in them. propReactions.thin takes the things' own corners out (3.4 MB) and lets the piece's array go. This test holds, with the real
// geometryCopies on a stand-in chip:
//  (a) the same kick gives the same corners on the chip in every picture, and the same rest afterwards, as with the arrays kept; nothing is read back;
//  (b) a piece that is not on the chip yet, or that a capsule machine's swap needs, stays whole;
//  (c) area-load: a piece given back is not written to (its buffer is gone), a kick there makes its sound only and works again when the piece is back;
//  (d) the real island: which pieces go and how many bytes (skipped without public/island).
// usage: node tests/prop-own-runs.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
// ---- the stand-in chip: buffers by identity, ranges as WebGL2 does them
class GL{constructor(){this.ARRAY_BUFFER=1;this.ARRAY_BUFFER_BINDING=2;this.bound=null;this.reads=0;this.errors=0;}createBuffer(){return{data:null};}deleteBuffer(b){b.gone=true;b.data=null;}isBuffer(b){return !!b&&!b.gone;}
 bindBuffer(_,b){if(b&&b.gone){this.errors++;return;}this.bound=b;}getParameter(){return this.bound;}bufferData(_,a){this.bound.data=a.slice();}bufferSubData(_,byte,src,o=0,n=src.length){this.bound.data.set(src.subarray(o,o+n),byte/4);}getBufferSubData(_,byte,dst,o=0,n=dst.length){this.reads++;dst.set(this.bound.data.subarray(byte/4,byte/4+n),o);}}
const cache=new Map(),context=vm.createContext({console,Math,Set,Map,WeakMap,WeakSet,Date,JSON,Promise,performance,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Array,Object,Number,String,Error,RangeError,Symbol,Infinity,NaN,WebGL2RenderingContext:GL,
 process:{env:{NODE_ENV:'production'}},location:{search:''},window:{addEventListener(){},removeEventListener(){},matchMedia:()=>({matches:false})},localStorage:{getItem:()=>null,setItem(){},removeItem(){}}});
function load(name){let file=path.isAbsolute(name)?name:path.resolve(base,name);if(!fs.existsSync(file)||fs.statSync(file).isDirectory())for(const ext of ['.ts','.tsx','.js'])if(fs.existsSync(file+ext)){file+=ext;break;}
 if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInContext('(function(exports,module,require){'+code+'\n})',context)(mod.exports,mod,id=>id==='three'?T:id.startsWith('@/')?load(id.slice(2)):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):req(id));cache.set(file,mod.exports);return mod.exports;}
const G=load('lib/graphics/geometryCopies.ts'),R=load('lib/graphics/propReactions.ts');G.installUploadMarks();const gl=new GL(),onChip=new Map();
const up=a=>{const b=gl.createBuffer();gl.bindBuffer(1,b);gl.bufferData(1,a.array);onChip.set(a,b);a.version=0;a.onUploadCallback();};// three createBuffer
const flush=a=>{if(!a.updateRanges||!a.updateRanges.length)return;gl.bindBuffer(1,onChip.get(a));for(const r of a.updateRanges)gl.bufferSubData(1,r.start*4,a.array,r.start,r.count);a.clearUpdateRanges();};// three updateBuffer
const gone=a=>gl.deleteBuffer(onChip.get(a));
const gpu={...G.gpuVertexAccess,freed:G.isFreed,drop:a=>G.freeUploadedAttribute(a,'test')};
// one piece with a lamp, a palm, a planter (dressing) and 1,000 corners of house around them
const sizes=[300,420,90,1000],piece=seed=>{let r=seed;const rnd=()=>(r=(r*16807)%2147483647)/2147483647,a=new Float32Array(sizes.reduce((x,y)=>x+y)*3);let v=0;sizes.forEach((n,k)=>{for(let i=0;i<n;i++,v++){a[v*3]=k*6+rnd()-.5+seed*40;a[v*3+1]=rnd()*(k===1?5:3);a[v*3+2]=rnd()-.5;}});return new T.BufferAttribute(a,3);};
const spec=(kind,a,s,n,x,dress)=>({kind,...(dress?{dress:true}:{}),parts:[{attribute:a,start:s,count:n}],min:{x:x-.5,y:0,z:-.5},max:{x:x+.5,y:3,z:.5}}),specsOf=(a,seed)=>[spec('lamp',a,0,300,seed*40),spec('palm',a,300,420,6+seed*40),spec('planter',a,720,90,12+seed*40,true)];
const kicks=[[0,1,0,18,4],[6,1.4,.2,-22,7],[12,.6,0,14,-9]];
{// (a)
 const whole=piece(1),own=piece(1),A=R.createPropReactions(specsOf(whole,1),{gpu}),B=R.createPropReactions(specsOf(own,1),{gpu});for(const a of[whole,own])up(a);const rest=own.array.slice();
 const freed=B.thin([own]);assert.equal(freed,rest.byteLength);assert.ok(G.isFreed(own)&&!G.isFreed(whole));assert.equal(own.array.length,0);assert.equal(B.stats.ownBytes,(300+420+90)*12);assert.equal(own.count,whole.count,'the count stays');gl.reads=0;let moved=0;
 for(const [x,y,z,vx,vz] of kicks){assert.equal(A.hit(x+40,y,z,vx,vz),B.hit(x+40,y,z,vx,vz));assert.ok(A.active&&B.active,'both react');
  for(let i=0;i<150;i++){A.update(1/60);flush(whole);B.update(1/60);const p=onChip.get(whole).data,q=onChip.get(own).data;assert.deepEqual(q,p,'the same corners on the chip, picture '+i);if(i===6&&q.some((v,k)=>v!==rest[k]))moved++;}
  assert.ok(!A.active&&!B.active);assert.deepEqual(onChip.get(own).data,rest,'at rest again, bit for bit');}
 assert.equal(moved,3,'each of them moved');assert.equal(gl.reads,0,'nothing is read back');assert.equal(B.stats.unfit+B.stats.gpuMissing+B.stats.errors,0);
 B.hit(40,1,0,18,4);B.update(.05);B.settle();assert.deepEqual(onChip.get(own).data,rest,'settle in the middle of a shake');}
{// (b) and (c)
 const a=piece(2),r=R.createPropReactions(specsOf(a,2),{gpu});assert.equal(r.thin([a]),0,'not on the chip yet: stays');assert.ok(a.array.length>0&&!r.specs()[0].parts[0].rest);
 up(a);const data=a.array.slice();assert.ok(r.thin([a])>0);
 // given back in the middle of a shake: count 0, buffer deleted (three's dispose); another buffer is bound: nothing may land in it
 assert.ok(r.hit(80,1,0,18,4));r.update(.05);const other={data:new Float32Array(data.length)};gone(a);a.array=new Float32Array(0);a.count=0;gl.bound=other;gl.errors=0;
 for(let i=0;i<150;i++)r.update(1/60);assert.equal(gl.errors,0,'a buffer that is gone was touched');assert.ok(other.data.every(v=>v===0),'written into somebody else’s buffer');assert.equal(r.active,false);
 r.update(5);assert.equal(r.hit(80,1,0,18,4),r.specs()[0].style.cue,'the sound');assert.equal(r.active,false,'nothing to shake');assert.equal(r.stats.gpuMissing,1);
 // it comes again
 a.array=data.slice();a.count=data.length/3;up(a);const before=r.stats.ownBytes;assert.equal(r.thin([a]),data.byteLength);assert.equal(a.array.length,0);assert.equal(r.stats.ownBytes,before,'the corners were here already');r.update(5);
 assert.ok(r.hit(80,1,0,18,4)&&r.active);r.update(.1);assert.notDeepEqual(onChip.get(a).data,data);r.update(5);assert.deepEqual(onChip.get(a).data,data);
 // without the chip's ranges (&gpuread=0) nothing changes
 const c=piece(3),plain=R.createPropReactions(specsOf(c,3),{gpu:null});up(c);assert.equal(plain.thin([c]),0);assert.ok(c.array.length>0);}
{// who may be thinned, and that a piece only goes after its upload: the source
 const src=fs.readFileSync(path.join(base,'lib/town/prebuiltIsland.ts'),'utf8');
 assert.match(src,/if\(swapKeys&&!swapKeys\.has\(s\.meta\.key\)\)g\.userData\.ownRuns=true;/,'not the pieces with a capsule machine');
 assert.match(src,/if\(upload\(meshes\)\)\{freeUploadedNow\([^;]*\);freeGpuOnly\(meshes\);ownRuns\?\.\(ownRunsOf\(meshes\)\);\}/,'an arriving piece: after its upload');
 assert.match(fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8'),/disposers\.add\(onOwnRuns\(scene,propReactions\.thin\)\)/);}
{// Dec 29 2026: corners on the packs' grid (1/1024 m) are kept in 6 bytes, others as they are; what comes back is the same, bit for bit
 const bits=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength),grid=Float32Array.from({length:900},(_,i)=>Math.round(Math.sin(i*1.7)*16000+(i%3)*300000)/1024);const r=R.packRest(grid,90,690),out=new Float32Array(700);assert.ok(r.d.constructor.name==='Int16Array'&&r.d.byteLength===1200);R.readRest(r,out,30);assert.ok(bits(out.subarray(30,630)).equals(bits(grid.subarray(90,690))));
 for(const odd of [grid.map((v,i)=>i===100?v+1/4096:v),grid.map((v,i)=>i===101?-0:v),grid.map((v,i)=>i===102?v+70:v)]){const q=R.packRest(odd,90,690),o2=new Float32Array(600);assert.ok(q instanceof Float32Array,'off the grid, a minus zero or too wide: as it is');R.readRest(q,o2,0);assert.ok(bits(o2).equals(bits(odd.subarray(90,690))));}}
console.log('PASS kicked things keep only their own corners: same pictures, same rest, nothing read back, pieces that go and come');
const isl=path.join(base,'public/island');let cur=null;try{cur=JSON.parse(fs.readFileSync(path.join(isl,'current.json'),'utf8')).comic;}catch{}
if(!cur){console.log('SKIPPED the real island: no public/island (npm run prebuild)');process.exit(0);}
{const rd=f=>{let b=fs.readFileSync(f);if(b[0]===31&&b[1]===139)b=zlib.gunzipSync(b);return JSON.parse(b);},dir=path.join(isl,cur,'packs'),gd=rd(path.join(dir,'gameplay.json')),meta=new Map(rd(path.join(dir,'chunks-meta.json')).chunks.map(c=>[c.key,c]));
 const swap=new Set(),keep=new Set();for(const [,rs] of gd.gashapon)for(const r of rs)if(r.r?.c)swap.add(r.r.c);let runs=0;for(const s of gd.propSpecs)if(!s.dress)for(const p of s.parts)if(p.r?.c){keep.add(p.r.c);if(!swap.has(p.r.c))runs+=p.n;}
 const go=[...keep].filter(k=>!swap.has(k));let bytes=0;for(const k of go){const m=meta.get(k);assert.ok(m&&m.keepCpu,k+' is a piece whose positions are kept');bytes+=(m.shadow?.vertexCount??0)*12;}
 assert.ok(go.length>150&&runs*12<bytes*.4,'the things are a small part of their pieces: '+runs*12+' of '+bytes);
 console.log(`PASS the real island: ${go.length} of ${keep.size} pieces go, their things need ${(runs*12/1048576).toFixed(1)} MB before the weld (pieces ${(bytes/1048576).toFixed(1)} MB)`);}
