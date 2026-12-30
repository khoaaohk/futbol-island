// The bake writes the shore field on a grid of 1/1024 m (scripts/bake-town.cjs roundShore, Dec 26 2026): 0.3 MB less for every phone. It
// must stay the same shore: no number more than half a millimetre off, the same triangles, and the phone gets out exactly what went in.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),T=require(path.join(base,'node_modules/three'));
global.location={search:'?pb_town=1'};global.window={location,addEventListener(){},removeEventListener(){}};
const cache=new Map();
function load(file){file=path.resolve(file);for(const e of ['','.ts','.tsx','/index.ts'])if(fs.existsSync(file+e)&&fs.statSync(file+e).isFile()){file+=e;break;}
 if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
 const r=id=>id==='three'?T:id.startsWith('@/')?load(path.join(base,id.slice(2))):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):require(id);
 new Function('exports','module','require',code)(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;}
const S=load(path.join(base,'lib/graphics/islandShore.ts')),C=load(path.join(base,'lib/graphics/shoreFieldCodec.ts')),{roundShore}=require('../scripts/bake-town.cjs');
const G=S.SHORE_GRID,LV=S.SHORE_LEVELS;
/** A round island with a beach, a pier and a rock, as the bake's byte planes (height in two bytes, overhead, drawn). */
function planes(){const n=G.NX*G.NZ,P=new Uint8Array(n*4);
 for(let j=0;j<G.NZ;j++)for(let i=0;i<G.NX;i++){const x=G.MIN_X+i+.5,z=G.MIN_Z+G.NZ-j-.5,r=Math.hypot(x-120,z*1.1);
  let h=r<90?.3+Math.max(0,(80-r)*.05):r<96?.3-(r-90)*.12:null;if(x>200&&x<280&&Math.abs(z-10)<3)h=1.4;if(Math.hypot(x-40,z+70)<2.5)h=1.1;
  if(h===null)continue;const k=j*G.NX+i,v=Math.fround(Math.min(1,Math.max(0,(h+.5)/2))*255),lo=Math.floor(v);P[k]=lo;P[n+k]=Math.round((v-lo)*255);P[3*n+k]=255;}
 return P;}
const make=p=>{let field=null,quads=null;S.runShoreSync(S.shoreStepsFromPlanes(p,(f,q)=>{field=f;quads=q;},{quads:true}));return {field,quads};};
const file=(f,q)=>C.encodeShoreField(f,q,G,LV,'x'),gz=b=>zlib.gzipSync(b,{level:9}).length;
function check(p,name){
 const exact=make(p),{field,quads}=make(p),before=file(exact.field,exact.quads);assert(exact.field.tiles.length>0);
 assert.equal(roundShore(field,LV.water),field);const after=file(field,quads);
 const near=(a,b,what,most=1/2048)=>{assert.equal(a.length,b.length,what);let d=0;for(let i=0;i<a.length;i++)if(!Object.is(a[i],b[i]))d=Math.max(d,Math.abs(a[i]-b[i]));assert(d<=most+1e-6,`${what}: ${d} m off`);return d;};
 near(field.coarse,exact.field.coarse,'waterline distance');near(field.high2,exact.field.high2,'ground height');
 field.tiles.forEach((t,k)=>{const e=exact.field.tiles[k];for(const a of ['lifts','shores','viss','beaches'])near(t[a],e[a],a);near(t.positions,e.positions,'vertices');assert.deepEqual(t.indices,e.indices);assert.deepEqual(t.opens,e.opens);});
 const half=T.DataUtils.fromHalfFloat;for(let i=0;i<field.tex.length;i++)if(i%4)assert.equal(field.tex[i],exact.field.tex[i]);else if(field.tex[i]!==exact.field.tex[i])assert(Math.abs(half(field.tex[i])-half(exact.field.tex[i]))<=1/1024+Math.abs(half(exact.field.tex[i]))/1024,'texture');
 let out=null;S.runShoreSync(S.shoreFileSteps(after,f=>{out=f;}));assert.equal(C.shoreFieldSum(out),C.shoreFieldSum(field),'the phone gets out what went in');
 const how=C.shoreFileHeader(after);for(const k of ['coarse','high2','lift','shore','vis','beach'])assert.ok(how.sec[k][2]&&how.sec[k][3]<=10,k+' is written in whole steps');assert.ok(how.lat);
 const raw=b=>C.shoreFileHeader(b).sec.yraw[1];assert.equal(raw(after),raw(before),'every vertex over the water still follows from its lift');
 const [a,b]=[gz(before),gz(after)];assert(b<a*.8,`${name}: ${a} -> ${b} bytes`);console.log(`  ${name}: ${Math.round(a/1024)} -> ${Math.round(b/1024)} KB, at most half a millimetre off`);
}
check(planes(),'a small island');
const dir=path.join(base,'public/island/p'),real=fs.existsSync(dir)&&fs.readdirSync(dir).filter(f=>/^town-shore-.*\.bin\.gz$/.test(f)).map(f=>new Uint8Array(zlib.gunzipSync(fs.readFileSync(path.join(dir,f))))).find(b=>b.length===G.NX*G.NZ*4);
if(real)check(real,'the real island');
console.log('shore-round: ok');
