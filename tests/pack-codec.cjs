#!/usr/bin/env node
// Island pack v2 codec (scripts/island-pack-codec.cjs + bake-island-packs.cjs filter 'q1'; device decoder lib/town/islandPacks.ts),
// Nov 30 2026, lane pb-size. Checks: synthetic round trip (every kind, escapes, dedupe, raw fallbacks), the device (TS) decoder
// gives bit-identical arrays to the Node reference, the own dedupe of pack v3 changes no value, error bounds (position <= 2^-10 m, normal angle, palette exact, index exact),
// unknown pack / manifest versions are refused cleanly (version-mismatch), corrupt sections are 'integrity'. With a real bake
// (--dir=<packs dir of a v1 or v2 bake>, default public/island/current.json) it also re-encodes N packs and reports the max errors.
// usage: node tests/pack-codec.cjs [--dir=...] [--packs=6]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json');
const P=require(path.join(base,'scripts/bake-island-packs.cjs')),C=require(path.join(base,'scripts/island-pack-codec.cjs'));
function loadTs(file){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};new Function('exports','module','require',code)(mod.exports,mod,id=>id==='./islandPacks'?L:req(id));return mod.exports;}
const L=loadTs('lib/town/islandPacks.ts');
const args=process.argv.slice(2),arg=(k,d)=>{const a=args.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
const f32=a=>new Float32Array(a.bytes.buffer.slice(a.bytes.byteOffset,a.bytes.byteOffset+a.bytes.length));
const sec=(arr,t,itemSize)=>({t,itemSize,normalized:false,length:arr.length,bytes:new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength)});
const ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length);

/** Compares source chunks with the TS-decoded ones. Returns max errors. */
function compare(src,dec,err={pos:0,nrmDeg:0,uv:0,color:0,other:0}){
 assert.equal(dec.length,src.length);
 src.forEach((c,k)=>{const d=dec[k];assert.equal(d.key,c.key);assert.equal(d.count,c.count);
  for(const name in c.attributes){const a=c.attributes[name],b=d.attributes[name];assert.ok(b,name);assert.equal(b.array.length,a.length,c.key+' '+name+' length');assert.equal(b.itemSize,a.itemSize);
   if(a.t!=='f32'){assert.deepEqual(Buffer.from(b.array.buffer,b.array.byteOffset,b.array.byteLength),Buffer.from(a.bytes));continue;}
   const s=f32(a),o=b.array;assert.ok(o instanceof Float32Array);
   if(name==='normal'){for(let i=0;i<s.length;i+=3){const l=Math.hypot(s[i],s[i+1],s[i+2]);if(l<1e-6)continue;const dot=(s[i]*o[i]+s[i+1]*o[i+1]+s[i+2]*o[i+2])/l;err.nrmDeg=Math.max(err.nrmDeg,Math.acos(Math.min(1,dot))*180/Math.PI);}}
   else{const g=name==='position'?'pos':name==='uv'?'uv':name==='color'?'color':'other';for(let i=0;i<s.length;i++){if(Number.isNaN(s[i])&&Number.isNaN(o[i]))continue;const e=Math.abs(s[i]-o[i]);if(!(e<=err[g]))err[g]=e;}}}
  if(c.index){const want=c.index.t==='u16'?new Uint16Array(ab(Buffer.from(c.index.bytes))):new Uint32Array(ab(Buffer.from(c.index.bytes)));assert.deepEqual(Array.from(d.index.array),Array.from(want),c.key+' index');}
  assert.deepEqual(d.drawRange,c.draw?{start:c.draw[0],count:c.draw[1]}:null);});
 return err;
}
// ---- 1. synthetic
function synth(){const out=[];let seed=7;const rnd=()=>((seed=Math.imul(seed,1103515245)+12345>>>0)/4294967296);
 for(let k=0;k<5;k++){const n=k===4?5:2000+k*700,pos=new Float32Array(n*3),nrm=new Float32Array(n*3),col=new Float32Array(n*3),uv=new Float32Array(n*2),tree=new Float32Array(n),f16=new Uint16Array(n*2);
  for(let i=0;i<n;i++){const j=i%3===2&&i>10?i-7:i;// repeats -> dedupe
   const r=k===2&&i%97===0?900:30;pos[i*3]=(j*0.37%r)-r/2+(k===3?-600.123:0);pos[i*3+1]=Math.sin(j)*4;pos[i*3+2]=rnd()*0+((j*1.7)%r);
   let x=Math.sin(j*1.3),y=Math.cos(j*0.7),z=Math.sin(j*0.11)-0.3;const l=Math.hypot(x,y,z);nrm.set([x/l,y/l,z/l],i*3);
   col.set(k===1?[rnd(),rnd(),rnd()]:[(j%5)/5,0.2,Math.pow((j%7)/7,2.2)],i*3);uv.set([j*0.013%8,(j*0.71)%1],i*2);tree[i]=j%3;f16[i*2]=j;f16[i*2+1]=j*3;}
  if(k===4)pos[3]=NaN;// non-finite -> raw
  const idx=new Uint16Array(n*3).map((_,i)=>(i*7)%n);
  out.push({key:'s'+k,count:n,attributes:{position:sec(pos,'f32',3),normal:sec(nrm,'f32',3),color:sec(col,'f32',3),uv:sec(uv,'f32',2),aTree:sec(tree,'f32',1),uvh:sec(f16,'f16',2)},
   index:sec(idx,'u16',1),draw:k===1?[0,30]:undefined,sphere:[0,0,0,1],box:[0,0,0,1,1,1],meta:{i:k}});}
 return out;}
const syn=synth(),buf=P.encodePack(syn,{filter:'q1'}),dec=L.decodePack(ab(buf),'syn');
const head=JSON.parse(buf.subarray(8,8+buf.readUInt32LE(4)));
const kinds=new Set();for(const c of head.chunks)for(const n in c.a)kinds.add(c.a[n].q?c.a[n].q.k+(c.a[n].q.x?'x':''):'raw');
assert.ok(head.chunks.some(c=>c.r),'dedupe used');for(const k of ['gx','o','p','raw'])assert.ok(kinds.has(k),'kind '+k+' covered: '+[...kinds]);
const e1=compare(syn,dec);
assert.ok(e1.pos<=2**-10+1e-9,'position error '+e1.pos);assert.ok(e1.nrmDeg<0.3,'normal error '+e1.nrmDeg);assert.ok(e1.color<=2**-13+1e-9,'colour error '+e1.color);assert.equal(e1.other,0);assert.ok(e1.uv<=2**-15+1e-9,'uv error '+e1.uv);
// Node reference decoder = TS decoder, bit for bit
{const u8=new Uint8Array(ab(buf)),start=8+buf.readUInt32LE(4);head.chunks.forEach((c,k)=>{for(const n in c.a)if(c.a[n].q){let r=C.decodeAttr(u8,start,c.a[n]);if(c.r)r=C.expand(r,c.a[n].s,u8,start+c.r.o,c.count);
 assert.deepEqual(Buffer.from(r.buffer),Buffer.from(dec[k].attributes[n].array.buffer,dec[k].attributes[n].array.byteOffset,dec[k].attributes[n].array.byteLength),'ref = device '+c.key+' '+n);}});}
// sliced decode = plain decode
L.decodePackSliced(ab(buf),'syn',0).then(sl=>{assert.equal(sl.length,dec.length);sl.forEach((c,k)=>assert.deepEqual(Array.from(c.attributes.position.array),Array.from(dec[k].attributes.position.array)));});
// v1 packs still decode exactly
{const b1=P.encodePack(syn,{filter:'index-delta'}),d1=L.decodePack(ab(b1),'v1');const e=compare(syn,d1);assert.ok(e.pos===0&&e.color===0&&e.uv===0&&e.nrmDeg<0.05,'v1 exact '+JSON.stringify(e));}
// unknown versions: refused cleanly
{const bad=Buffer.from(buf);const j=JSON.stringify({...head,v:4});const h=Buffer.alloc(buf.readUInt32LE(4),0x20);h.write(j);
 assert.ok(j.length<=h.length);h.copy(bad,8);assert.throws(()=>L.decodePack(ab(bad),'v4'),e=>e.reason==='version-mismatch');}
// own dedupe (pack v3, Dec 29 2026): the same values as without it, bit for bit, as floats and in the compact form; v2 packs (no own dedupe) still
// decode; a damaged section is refused, never a wrong island
{assert.equal(head.v,3);assert.equal(P.PACK_V,3);
 const withHead=(b,edit)=>{const h=JSON.parse(b.subarray(8,8+b.readUInt32LE(4)));edit(h);const j=Buffer.from(JSON.stringify(h)),n=(j.length+3)&~3,pre=Buffer.alloc(8);pre.writeUInt32LE(P.MAGIC,0);pre.writeUInt32LE(n,4);return Buffer.concat([pre,j,Buffer.alloc(n-j.length,0x20),b.subarray(8+b.readUInt32LE(4))]);};
 const {decodeSmall}=loadTs('lib/town/islandPackSmall.ts'),bytes=a=>Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength);
 const n=4000,flat={position:new Float32Array(n*3),normal:new Float32Array(n*3),color:new Float32Array(n*3)};// a flat-shaded sheet: every corner its own vertex, places, directions and colours repeat
 for(let i=0;i<n;i++){const f=Math.floor(i/3),q=(i%3)+f%50;flat.position.set([q*.5,Math.floor(f/50)*.25,(q*q)%7],i*3);flat.normal.set([[0,1,0],[.6,.8,0],[0,.6,.8]][f%3],i*3);flat.color.set([(f%11)/11,(f%5)/5,.25],i*3);}
 const rows=[...syn,{key:'flat',count:n,attributes:Object.fromEntries(Object.entries(flat).map(([k,a])=>[k,sec(a,'f32',3)])),index:null,sphere:[0,0,0,1],box:[0,0,0,1,1,1]}];
 const plain=withHead(P.encodePack(rows,{filter:'q1',codec:{own:0}}),h=>{h.v=2;assert.ok(!JSON.stringify(h.chunks).includes('"u":')||h.chunks.every(c=>Object.values(c.a).every(a=>!a.q||!a.q.r)));}),own=P.encodePack(rows,{filter:'q1'});
 const oh=JSON.parse(own.subarray(8,8+own.readUInt32LE(4))),used=oh.chunks.flatMap(c=>Object.keys(c.a).filter(k=>c.a[k].q&&c.a[k].q.r));for(const k of ['position','normal','color'])assert.ok(used.includes(k),'own dedupe used for '+k);
 {const one=o=>P.encodePack(rows.slice(-1),{filter:'q1',codec:o}).length,b=one({own:0}),c=one({});assert.ok(c<b*.8,'a flat-shaded chunk gets smaller: '+b+' -> '+c);}
 for(const compact of [false,true]){L.packWeld.v=compact?decodeSmall:undefined;const a=L.decodePack(ab(plain),'v2'),b=L.decodePack(ab(own),'v3');assert.equal(a.length,b.length);
  a.forEach((c,i)=>{for(const k in c.attributes){assert.equal(b[i].attributes[k].type,c.attributes[k].type);assert.ok(bytes(c.attributes[k]).equals(bytes(b[i].attributes[k])),`${c.key} ${k} the same ${compact?'compact':'floats'}`);}assert.deepEqual(b[i].index&&Array.from(b[i].index.array),c.index&&Array.from(c.index.array));});
  if(compact)assert.ok(Object.values(b[b.length-1].attributes).some(x=>x.type==='i8')&&Object.values(b[b.length-1].attributes).some(x=>x.type==='f16'),'the compact form is really used');}
 const at=oh.chunks.findIndex(c=>c.key==='flat'),refused=(edit,what)=>{for(const compact of [false,true]){L.packWeld.v=compact?decodeSmall:undefined;assert.throws(()=>L.decodePack(ab(withHead(own,h=>edit(h.chunks[at].a))),what),e=>e.reason==='integrity',what);}};
 for(const k of ['position','normal','color']){refused(a=>{a[k].q.r.u-=1;},k+': one item too few');refused(a=>{a[k].q.r.u+=1;},k+': one item too many');refused(a=>{a[k].q.r.u=1e9;},k+': more items than vertices');refused(a=>{a[k].q.r.o=1e9;},k+': section outside');}
 L.packWeld.v=undefined;console.log(`own dedupe: ${used.length} attributes, ${plain.length} -> ${own.length} B raw, the same values bit for bit (floats + compact), 12 damaged packs refused`);}
{const h2=JSON.parse(JSON.stringify(head));h2.chunks[0].a.position.q.k='z';const j=Buffer.from(JSON.stringify(h2));const pre=Buffer.alloc(8);pre.writeUInt32LE(P.MAGIC,0);pre.writeUInt32LE((j.length+3)&~3,4);
 const pad=Buffer.alloc(((j.length+3)&~3)-j.length,0x20);const b=Buffer.concat([pre,j,pad,buf.subarray(8+buf.readUInt32LE(4))]);assert.throws(()=>L.decodePack(ab(b),'kz'),e=>e.reason==='version-mismatch');}
{const bad=Buffer.from(buf.subarray(0,buf.length-200));assert.throws(()=>L.decodePack(ab(bad),'short'),e=>e.reason==='integrity');}
const mf=v=>({ok:true,status:200,arrayBuffer:async()=>ab(Buffer.from(JSON.stringify({format:'fi-island-packs',v,packs:[]})))});
const manifestChecks=Promise.all([
 L.loadManifest('/x/',{fetchImpl:async()=>mf(6),retries:0}).then(()=>assert.fail('v6 accepted'),e=>assert.equal(e.reason,'version-mismatch')),
 L.loadManifest('/x/',{fetchImpl:async()=>mf(3),retries:0}).then(m=>assert.equal(m.v,3)),/* packs-stable: manifest v3 (pack headers v1 / v2) */
 L.loadManifest('/x/',{fetchImpl:async()=>mf(4),retries:0}).then(m=>assert.equal(m.v,4)),/* the same with pack headers v3 */
 L.loadManifest('/x/',{fetchImpl:async()=>mf(2),retries:0}).then(m=>assert.equal(m.v,2)),
 L.loadManifest('/x/',{fetchImpl:async()=>mf(1),retries:0}).then(m=>assert.equal(m.v,1))]);
console.log(`synthetic: ${syn.length} chunks, kinds ${[...kinds].join(' ')}, raw ${buf.length} B; max error pos ${(e1.pos*1000).toFixed(3)} mm, normal ${e1.nrmDeg.toFixed(4)} deg, uv ${e1.uv.toExponential(2)}, colour ${e1.color}`);
// ---- 2. a real bake: re-encode N packs as q1 and compare
manifestChecks.then(()=>{
 let dir=arg('dir');if(!dir){try{const cur=JSON.parse(fs.readFileSync(path.join(base,'public/island/current.json'),'utf8'));dir=path.join(base,'public/island',cur.comic,'packs');}catch{}}
 if(!dir||!fs.existsSync(path.join(dir,'manifest.json'))){console.log('real bake: none (skipped)');console.log('pack-codec: OK');return;}
 const {readPacks}=require(path.join(base,'scripts/pack-size-report.cjs'));const {manifest,packs}=readPacks(dir);const N=Number(arg('packs','6'));
 const err={pos:0,nrmDeg:0,uv:0,color:0,other:0};let v1=0,v2=0,t1=0,t2=0;
 for(const p of packs.filter((_,i)=>i%Math.max(1,Math.floor(packs.length/N))===0).slice(0,N)){
  const b1=P.encodePack(p.chunks,{filter:'index-delta'}),b2=P.encodePack(p.chunks,{filter:'q1'});v1+=zlib.gzipSync(b1,{level:9}).length;v2+=zlib.gzipSync(b2,{level:9}).length;
  let t=process.hrtime.bigint();L.decodePack(ab(b1),'1');t1+=Number(process.hrtime.bigint()-t)/1e6;t=process.hrtime.bigint();const d2=L.decodePack(ab(b2),'2');t2+=Number(process.hrtime.bigint()-t)/1e6;
  compare(p.chunks,d2,err);}
 if(manifest.v===1){assert.ok(err.pos<=2**-10+1e-6,'real position error '+err.pos);assert.ok(err.nrmDeg<0.3,'real normal error '+err.nrmDeg);}
 console.log(`real bake (${manifest.bakeId} v${manifest.v}, ${N} packs vs their source): gzip v1 ${v1} -> q1 ${v2} B (${(100*v2/v1).toFixed(0)} %); decode ${t1.toFixed(0)} -> ${t2.toFixed(0)} ms (node)`);
 console.log(`  max error: position ${(err.pos*1000).toFixed(3)} mm, normal ${err.nrmDeg.toFixed(4)} deg, uv ${err.uv.toExponential(2)}, colour ${err.color.toExponential(2)}, other ${err.other.toExponential(2)}`);
 console.log('pack-codec: OK');
}).catch(e=>{console.error(e);process.exit(1);});
