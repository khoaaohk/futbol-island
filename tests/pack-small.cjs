#!/usr/bin/env node
// PLAY (Dec 27 2026, lag_vfmt): the island's pieces keep normals and colours in compact lists (lib/town/islandPackSmall.ts).
// 1. halfOf / ofHalf: every value three.js's own tables give, and the error bound. 2. every pack of the baked island, the float decoder
// beside the compact one: the same corners (position, uv, extras and the remap byte for byte; normals within 0.5 degrees and exact on the
// axes; colours within 1 part in 2048, never clamped at 1), every vertex on a 4 byte step, half the bytes. 3. through the weld and
// chunkToGeometry: three reads three numbers per colour (no program of its own), the page's copy can be freed, a reader without the
// slot's meta and the arcade neon get floats. 4. the leftovers pack stays floats.
// usage: node tests/pack-small.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const base=path.resolve(__dirname,'..'),HOME=base,root=base,req=require('node:module').createRequire(HOME+'/package.json'),ts=req('typescript'),T=req('three');
const loadTs=(f,stubs={})=>{const js=ts.transpileModule(fs.readFileSync(path.join(root,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,m={exports:{}};new Function('exports','module','require',js)(m.exports,m,id=>id in stubs?stubs[id]:req(id));return m.exports;};
const L=require('../scripts/pack-decoder.cjs').addV4(loadTs('lib/town/islandPacks.ts')),S=loadTs('lib/town/islandPackSmall.ts',{'./islandPacks':L}),G=loadTs('lib/town/islandPacksThree.ts',{'./islandPacks':L}),MAXV=8000;
let failed=0;const t=(n,f)=>{try{const r=f();console.log('ok  ',n,r||'');}catch(e){failed++;console.log('FAIL',n,'\n ',e.message.split('\n').slice(0,5).join('\n  '));}};
t('half floats: the same number as three.js within a rounding step, the bound, no clamp above 1',()=>{let worst=0;for(let i=0;i<=400000;i++){const v=i/200000,h=S.halfOf(v),b=S.ofHalf(h);assert.equal(b,T.DataUtils.fromHalfFloat(h));const e=v?Math.abs(b-v)/v:0;if(v>1e-3&&e>worst)worst=e;if(v<=1e-3)assert.ok(Math.abs(b-v)<=2**-21,'small '+v);}
 assert.ok(worst<=2**-11,'worst '+worst);assert.equal(S.ofHalf(S.halfOf(1)),1);assert.equal(S.ofHalf(S.halfOf(0)),0);assert.ok(S.ofHalf(S.halfOf(1.743))>1.742);return 'worst 1 in '+Math.round(1/worst);});
const isl=path.join(HOME,'public/island');let cur=null;try{cur=JSON.parse(fs.readFileSync(path.join(isl,'current.json'),'utf8')).comic;}catch{}
if(!cur){console.log('SKIPPED the real packs: no public/island (npm run prebuild)');process.exit(failed?1:0);}
const dir=path.join(isl,cur,'packs'),man=JSON.parse(fs.readFileSync(path.join(dir,'manifest5.json'),'utf8')),wi=JSON.parse(fs.readFileSync(path.join(dir,'world-index5.json'),'utf8')),file=f=>f.startsWith('/')?path.join(HOME,'public',f):path.join(dir,f);
const raw=f=>{let b=fs.readFileSync(file(f));if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length);};const packs=man.packs.map(p=>[p.id,raw(p.file)]);
const same=(a,b)=>a.length===b.length&&Buffer.compare(Buffer.from(a.buffer,a.byteOffset,a.byteLength),Buffer.from(b.buffer,b.byteOffset,b.byteLength))===0;
const dec=(on,buf,id)=>{L.packWeld.on=true;L.packWeld.v=on?S.decodeSmall:undefined;try{return L.decodePack(buf.slice(0),id);}finally{L.packWeld.v=undefined;L.packWeld.on=undefined;}};
t('every pack: compact beside floats',()=>{let ang=0,axis=0,rel=0,over=0,nb=0,na=0,cb=0,ca=0,floatN=0,floatC=0,verts=0,top=0;
 for(const[id,buf]of packs){const A=dec(false,buf,id),B=dec(true,buf,id);assert.equal(A.length,B.length);
  for(let i=0;i<A.length;i++){const a=A[i],b=B[i];assert.equal(a.key,b.key);assert.equal(!!a.w,!!b.w);if(a.w)assert.ok(same(a.w,b.w));if(a.index)assert.ok(same(a.index.array,b.index.array));assert.deepEqual(Object.keys(a.attributes),Object.keys(b.attributes));verts+=a.attributes.position.array.length/3;
   for(const k in a.attributes){const x=a.attributes[k],y=b.attributes[k];if(k!=='normal'&&k!=='color'){assert.ok(same(x.array,y.array),a.key+' '+k);continue;}
    assert.equal((y.step??y.itemSize)*y.array.BYTES_PER_ELEMENT%4,0,'a vertex off the 4 byte step');const n=x.array.length/3,X=x.array,Y=y.array;
    if(k==='normal'){nb+=X.byteLength;na+=Y.byteLength;if(y.type==='f32'){floatN+=n;continue;}assert.equal(Y.length,n*4);assert.ok(y.normalized&&y.itemSize===4&&!y.step);
     for(let v=0;v<n;v++){const p=v*3,q=v*4,l=Math.hypot(Y[q],Y[q+1],Y[q+2]);assert.ok(l>100);const c=(X[p]*Y[q]+X[p+1]*Y[q+1]+X[p+2]*Y[q+2])/l/Math.hypot(X[p],X[p+1],X[p+2]),d=Math.acos(Math.min(1,c))*180/Math.PI;if(d>ang)ang=d;
      if(Math.abs(X[p])===1||Math.abs(X[p+1])===1||Math.abs(X[p+2])===1){axis++;assert.ok(Y[q]/127===X[p]&&Y[q+1]/127===X[p+1]&&Y[q+2]/127===X[p+2]);}}}
    else{cb+=X.byteLength;ca+=Y.byteLength;if(y.type==='f32'){floatC+=n;continue;}assert.equal(Y.length,n*4);assert.ok(y.step===4&&y.itemSize===3&&!y.normalized);
     for(let v=0;v<n;v++)for(let c=0;c<3;c++){const f=X[v*3+c],h=S.ofHalf(Y[v*4+c]),d=Math.abs(h-f);if(f>1)over++;if(f>top)top=f;if(f>1e-4){if(d/f>rel)rel=d/f;}else assert.ok(d<1e-7);}}}}}
 assert.ok(ang<.5,'normal '+ang);assert.ok(rel<=2**-11,'colour '+rel);assert.ok(axis>1e5);assert.ok(over>2e4&&top>1.5,'the island has colours above 1: '+over);assert.ok(floatN<verts*.02&&floatC===0,'left as floats: '+floatN+' normals, '+floatC+' colours');assert.ok(na<nb*.36&&ca<cb*.68);
 return `${packs.length} packs, ${verts} vertices: normals ${(nb/1048576).toFixed(1)} -> ${(na/1048576).toFixed(1)} MB (at most ${ang.toFixed(2)} degrees), colours ${(cb/1048576).toFixed(1)} -> ${(ca/1048576).toFixed(1)} MB (at most 1 in ${Math.round(1/rel)}, up to ${top.toFixed(2)})`;});
t('the decode does not get slower',()=>{const time=on=>{const s=performance.now();for(const[id,b]of packs)dec(on,b,id);return performance.now()-s;};time(false);time(true);const a=[],b=[];for(let i=0;i<5;i++){a.push(time(false));b.push(time(true));}const m=x=>Math.min(...x);/* the quickest of five: other work on the Mac only ever adds */assert.ok(m(b)<m(a)*1.15,m(a).toFixed(0)+' -> '+m(b).toFixed(0));return m(a).toFixed(0)+' -> '+m(b).toFixed(0)+' ms for the whole island (Node, this Mac)';});
t('three: three numbers per colour on an 8 byte step, plain signed bytes for the normal; floats without the meta and for the neon',()=>{L.packWeld.v=undefined;L.packWeld.u=S.plainChunk;let seen=0;
 const c=dec(true,packs[0][1],packs[0][0]).map(c=>c.w?{...c,w:null,index:{array:new Uint16Array(3),type:'u16'}}:c).find(c=>c.attributes.color&&c.attributes.color.step),g=G.chunkToGeometry(c,{pieces:{starts:[0]}}),col=g.attributes.color,nor=g.attributes.normal;
 assert.ok(col.isInterleavedBufferAttribute&&col.itemSize===3&&col.data.stride===4&&col.data.isFloat16BufferAttribute&&col.data.solo&&!col.normalized);assert.equal(col.count,g.attributes.position.count);assert.ok(nor.isBufferAttribute&&nor.itemSize===4&&nor.normalized&&nor.array instanceof Int8Array);seen++;
 for(const m of [undefined,{neon:true,pieces:{starts:[0]}}]){const f=G.chunkToGeometry(c,m);assert.ok(f.attributes.color.array instanceof Float32Array&&f.attributes.color.itemSize===3&&f.attributes.normal.array instanceof Float32Array&&f.attributes.normal.itemSize===3);assert.equal(f.attributes.color.count,col.count);
  for(let i=0;i<30;i++)assert.ok(Math.abs(f.attributes.color.getX(i)-S.ofHalf(col.data.array[i*4]))<1e-7);}
 L.packWeld.u=undefined;return '';});
t('the leftovers stay floats',()=>{const e=wi.files.leftovers;if(!e)return 'no leftovers pack';for(const c of dec(true,raw(e.file),'leftovers'))for(const k in c.attributes)assert.ok(!c.attributes[k].step&&c.attributes[k].type!=='i8');return '';});
console.log(failed?`pack-small: ${failed} FAILED`:'pack-small: ok');process.exit(failed?1:0);
