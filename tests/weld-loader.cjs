#!/usr/bin/env node
// WELD-1 (Dec 18 2026, lag_weld; _recovery-nov20/WELD-1.md): the pack loader keeps each stored vertex once (lib/town/islandPackWeld.ts).
// 1. synthetic: weldWith keeps segments apart (cross-piece shares split), keep ranges one vertex per corner, index width rule.
// 2. switch off: lib/town/islandPacks.ts decodes every real pack bit-identically to the base commit's decoder (af402486e).
// 3. every real pack of both live bakes (comic + s2), old path vs welded path: the same triangles IN THE SAME ORDER with bit-identical
//    attribute values at every corner (position, normal, colour, marker uv, extra), draw ranges / groups / bounds unchanged; every piece
//    and every prop / gashapon run of the baked data maps to its own contiguous welded range (no vertex shared with anything outside it);
//    big props keep their vertex counts; the expand path is bit-identical to today; neon / no-meta chunks expand; a phone's static
//    shadow batches take welded chunks (same proxy corners + bounds);
//    registered run objects are re-pointed (before and after the weld); late mode; memory before -> after; decode ms old vs new.
// usage: node tests/weld-loader.cjs [--src=<dir with public/island>] [--bake=comic,s2] [--packs=N]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),{execFileSync}=require('node:child_process');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript');
const args=process.argv.slice(2),arg=(k,d)=>{const a=args.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
function loadSrc(code,file,stubs={}){const js=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};new Function('exports','module','require',js)(mod.exports,mod,id=>id in stubs?stubs[id]:req(id));return mod.exports;}
const loadTs=(file,stubs)=>loadSrc(fs.readFileSync(path.join(base,file),'utf8'),file,stubs);
const L=loadTs('lib/town/islandPacks.ts');
const OLD=loadSrc(execFileSync('git',['-C',base,'show','af402486e:lib/town/islandPacks.ts'],{encoding:'utf8',maxBuffer:1e8}),'old');
const T=req('three');const MAXV=+/export const MAX_PROP_VERTICES=(\d+)/.exec(fs.readFileSync(path.join(base,'lib/graphics/propReactions.ts'),'utf8'))[1];
const plain=require('./lib/pack-plain.cjs');
let DATA=null,SLOTS=new Map();
const loadWeld=()=>loadTs('lib/town/islandPackWeld.ts',{'./islandPacks':L,'./prebuiltIsland':{prebuiltWorldData:()=>DATA,prebuiltChunkMap:()=>SLOTS},'../graphics/propReactions':{MAX_PROP_VERTICES:MAXV}});
let failed=0;const t=(name,fn)=>{try{fn();console.log('ok  ',name);}catch(e){failed++;console.log('FAIL',name,'\n ',e.message.split('\n').slice(0,6).join('\n  '));}};
const tq=(name,fn)=>{try{fn();}catch(e){failed++;console.log('FAIL',name,'\n ',e.message.split('\n').slice(0,6).join('\n  '));}};
const bits=a=>a instanceof Float32Array?new Uint32Array(a.buffer,a.byteOffset,a.length):a;

// ---- 1. synthetic ------------------------------------------------------------------------------------------------------------------
t('synthetic: segments apart, keep ranges, index width',()=>{const Wd=loadWeld();
 // stored 3 vertices; expanded 8: piece 0 = [0,4) uses stored 0,1,2,0; piece 1 = [4,8) uses 0 (cross-piece share), 1, 1, 2
 const pos=new Float32Array([0,0,0, 1,0,0, 0,1,0]),map=Int32Array.from([0,1,2,0, 0,1,1,2]);
 const c={key:'k',packId:'p',count:8,attributes:{position:{array:pos,type:'f32',itemSize:3,normalized:false}},index:{array:Uint16Array.from([0,1,2, 3,1,2, 4,5,7, 6,7,4]),type:'u16'},drawRange:null,groups:null,sphere:[0,0,0,1],box:[0,0,0,1,1,1],meta:null,w:map};
 const {chunk,f,nw}=Wd.weldWith(c,Int32Array.from([4]),new Int32Array(0));
 assert.deepEqual([...nw],[0,1,2,0, 3,4,4,5]);assert.equal(Wd.posOf(f,4),3);assert.equal(Wd.posOf(f,8),6);assert.equal(Wd.posOf(f,0),0);assert.equal(Wd.posOf(f,5),undefined);assert.equal(chunk.index.type,'u16');
 assert.deepEqual([...chunk.index.array],[0,1,2, 0,1,2, 3,4,5, 4,5,3]);
 const k2=Wd.weldWith(c,Int32Array.from([4]),Int32Array.from([4,6]));assert.deepEqual([...k2.nw],[0,1,2,0, 3,4,5,6]);// kept: 4,5 one each; 6 new segment-wise
 // width: 70,000 distinct stored vertices -> u32; a 70,000-vertex chunk welded to 3 -> u16
 const n=70000,big={...c,count:n,attributes:{position:{array:new Float32Array(n*3),type:'f32',itemSize:3,normalized:false}},index:{array:Uint32Array.from({length:n},(_,i)=>i),type:'u32'},w:Int32Array.from({length:n},(_,i)=>i)};
 assert.equal(Wd.weldWith(big,new Int32Array(0),new Int32Array(0)).chunk.index.type,'u32');
 const small={...c,count:n,attributes:{position:{array:pos,type:'f32',itemSize:3,normalized:false}},index:{array:Uint32Array.from({length:n},(_,i)=>i),type:'u32'},w:Int32Array.from({length:n},(_,i)=>i%3)};
 const sw=Wd.weldWith(small,new Int32Array(0),new Int32Array(0));assert.equal(sw.chunk.index.type,'u16');assert.ok(sw.chunk.index.array instanceof Uint16Array);assert.equal(sw.f.W,3);
});
t('welding defaults on and honours both off switches',()=>{const S=loadTs('lib/lagSwitches.ts',{'./graphics/pxClass':{strongIphonePage:()=>false,xsClassPage:()=>false}});
 /* REL-8: ON by default */assert.ok(!S.LAG_DEFAULT_OFF.includes('weld'));assert.equal(S.lagOn('weld',''),true);assert.equal(S.lagOn('weld','?lag_weld=0'),false);assert.equal(S.lagOn('weld','?lag_weld=1'),true);assert.equal(S.lagOn('weld','?lag_weld=1&lag=0'),false);});
t('first-load hooks are inert while off (packWeld empty)',()=>{assert.deepEqual(Object.keys(L.packWeld),[]);
 const src=fs.readFileSync(path.join(base,'lib/town/prebuiltData.ts'),'utf8');assert.match(src,/function weldRun<R>\(q:R,ref:unknown\):R\{packWeld\.r\?\.\(/);
 assert.match(fs.readFileSync(path.join(base,'lib/town/islandPacksThree.ts'),'utf8'),/if\(c\.w\)c=packWeld\.f!\(c,m\);/);
 assert.match(fs.readFileSync(path.join(base,'lib/town/prebuiltIsland.ts'),'utf8'),/let g=chunkToGeometry\(c,s\.meta\),meta=s\.meta;const old=s\.mesh\.geometry;/);});

t('a capsule machine can use the same vertices for a prop reaction and its hide/show swap',()=>{
 const W=loadWeld(),ref={c:'machine'},meta={pieces:{starts:[0,4]}};
 const c={key:ref.c,count:8,w:Int32Array.from([0,1,2,0,0,1,1,2]),attributes:{position:{array:new Float32Array(9),itemSize:3}}};
 const run=()=>({start:4,count:4}),prop=run(),swap=run(),want={start:3,count:3};
 DATA={};W.installPackWeld();
 W.register(prop,ref);W.register(swap,ref);W.finishChunk(c,meta);
 assert.deepEqual(prop,want);assert.deepEqual(swap,want);
 // A refill after prebuiltDone still needs both registrations. Registering the same object twice
 // must never reinterpret an already welded range as an expanded one.
 DATA=null;W.register(prop,ref);
 W.finishChunk(c,{...meta,neon:true});assert.deepEqual(prop,run());assert.deepEqual(swap,run());
 W.finishChunk(c,meta);assert.deepEqual(prop,want);assert.deepEqual(swap,want);
 const late=run();W.register(late,ref);assert.deepEqual(late,want);
 DATA={};const next=run();W.register(next,ref);assert.deepEqual(next,run());
 W.finishChunk(c,meta);assert.deepEqual(next,want);
 W.finishChunk(c,{...meta,neon:true});assert.deepEqual(next,run());
 for(const old of [prop,swap,late])assert.deepEqual(old,want,'the previous island must no longer be updated');
 L.packWeld.release();DATA=null;
 W.finishChunk(c,meta);assert.deepEqual(next,run(),'a discarded warm island keeps no registrations');
 assert.equal(W.weldStats.runMiss,0);
 DATA=null;
});

// ---- real bakes ---------------------------------------------------------------------------------------------------------------------
require('../scripts/pack-decoder.cjs').addV4(L);// pack v4: the part the worker brings on the page (not one of the weld's hooks)
const SRC=path.resolve(arg('src',fs.existsSync(path.join(base,'public/island/current.json'))?base:path.join(base,'../camp0-wt')));
const rd=f=>{let b=fs.readFileSync(f);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return b;};
const current=suffix=>{const f=path.join(SRC,'public/island/current'+suffix+'.json');return fs.existsSync(f)?JSON.parse(rd(f)).comic:null;};
const BAKES={comic:current(''),s2:current('-s2')},want=arg('bake',BAKES.s2?'comic,s2':'comic').split(','),maxPacks=+arg('packs','0');
if(!BAKES.comic&&!arg('bake','')){console.log('SKIP real bakes: no',path.join(SRC,'public/island'),'(--src=<worktree whose prebuild ran>)');}
else for(const which of want){const id=BAKES[which]??which,dir=path.join(SRC,'public/island',id,'packs');
 const man=JSON.parse(rd(dir+'/manifest5.json')),cm=JSON.parse(rd(dir+'/chunks-meta.json')),gd=JSON.parse(rd(dir+'/gameplay.json'));
 const meta=new Map(cm.chunks.map(c=>[c.key,c]));DATA=gd;SLOTS=new Map();
 L.packWeld.on=undefined;delete L.packWeld.f;delete L.packWeld.r;const Wd=loadWeld();Wd.installPackWeld();assert.equal(L.packWeld.on,true);
 // run objects as prebuiltData makes them: half registered before any weld, half after (both orders happen on the device)
 const runRows=[];for(const sp of gd.propSpecs){const parts=sp.parts||[],tot=parts.reduce((a,p)=>a+p.n,0);for(const p of parts)if(p.r&&p.r.c)runRows.push({key:p.r.c,s:p.s,n:p.n,big:tot>MAXV||sp.kind==='stall',kind:'prop:'+sp.kind});}
 for(const [gid,rs] of gd.gashapon)for(const r of rs)if(r.r&&r.r.c)runRows.push({key:r.r.c,s:r.s,n:r.n,big:false,kind:'gashapon:'+gid});
 // Reproduce the real load order as well as the alternating registrations below. A
 // machine can be far from spawn when both its prop and its hide/show swap are created.
 if(!maxPacks&&man.arrival?.spawn)t(which+': capsule machine ranges agree after the remaining packs arrive',()=>{
  const W=loadWeld(),near=new Set(man.arrival.spawn.packs),keys=new Set(),parts=new Map(),pairs=[];
  const key=r=>[r.key,r.s,r.n].join('|');
  for(const r of runRows)if(r.kind==='prop:gashapon')parts.set(key(r),r);
  for(const r of runRows)if(r.kind.startsWith('gashapon:')){
   const prop=parts.get(key(r));assert(prop,r.kind+' has no matching prop');
   keys.add(r.key);pairs.push({prop,swap:r});
  }
  assert(pairs.length>0);
  const fill=first=>{
   for(const p of man.packs)if(near.has(p.id)===first&&p.chunks.some(k=>keys.has(k))){
    const b=rd(path.join(SRC,'public',p.file));
    for(const c of L.decodePack(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),p.id))
     if(c.w&&keys.has(c.key))W.finishChunk(c,meta.get(c.key));
   }
  };
  const registered=new Map();
  try{
   fill(true);
   for(const r of runRows)if(keys.has(r.key)){
    const run={start:r.s,count:r.n};W.register(run,{c:r.key});registered.set(r,run);
   }
   DATA=null; // prebuiltDone frees the gameplay file before phase two
   fill(false);
   const bad=pairs.filter(({prop,swap})=>{const a=registered.get(prop),b=registered.get(swap);return a.start!==b.start||a.count!==b.count;});
   assert.deepEqual(bad.map(x=>x.swap.kind),[],'stale machine ranges: '+bad.length);
   assert.equal(W.weldStats.runMiss,0);
   assert(pairs.some(({prop})=>registered.get(prop).count<prop.n),'test must include a compacted prop');
   console.log('     matching prop and swap ranges:',pairs.length);
  }finally{DATA=gd;}
 });
 const runObj=runRows.map(r=>({attribute:null,start:r.s,count:r.n}));runObj.forEach((o,i)=>{if(i%2===0)Wd.register(o,{c:runRows[i].key});});
 const rowsOf=new Map();runRows.forEach((r,i)=>{(rowsOf.get(r.key)||rowsOf.set(r.key,[]).get(r.key)).push(i);});
 const tot={chunks:0,remapped:0,welded:0,vIn:0,vOut:0,aIn:0,aOut:0,iIn:0,iOut:0,u32In:0,u32Out:0,msOld:0,msNew:0,msFinish:0,packs:0,runs:0,keepRunsSame:0,neon:0,shadowExp:0};
 const perPack=[];const writers=new Set();const shadowSet=[],SHADOW_MAX=80;
 let packs=man.packs;if(maxPacks)packs=packs.slice(0,maxPacks);
 for(const p of packs){const gz=rd(path.join(SRC,'public',p.file)),ab=()=>gz.buffer.slice(gz.byteOffset,gz.byteOffset+gz.byteLength);
  // 2. off == base decoder, bit for bit
  L.packWeld.on=false;let t0=performance.now();const old=L.decodePack(ab(),p.id);const tOld=performance.now()-t0;
  if(gz[13]!==52){/* `{"v":4`: the old decoder cannot read a v4 pack; the bake compares each with what went in (scripts/pack-v4-check.cjs, tests/pack-v4.cjs) */const pv=plain(gz),base0=OLD.decodePack(pv.buffer.slice(pv.byteOffset,pv.byteOffset+pv.byteLength),p.id);// Dec 29 2026: a v3 pack in the old form for the old decoder, the same whole numbers
  tq(`${which} ${p.id}: off = base decoder`,()=>{assert.equal(old.length,base0.length);old.forEach((c,k)=>{const b=base0[k];assert.equal(c.key,b.key);assert.ok(!c.w);
   for(const n in b.attributes)assert.deepEqual(bits(c.attributes[n].array),bits(b.attributes[n].array),c.key+' '+n);assert.deepEqual(c.index.array,b.index.array);});});}
  L.packWeld.on=true;t0=performance.now();const lazy=L.decodePack(ab(),p.id);const tDec=performance.now()-t0;
  const fin=[];t0=performance.now();for(const c of lazy)fin.push(c.w?Wd.finishChunk(c,meta.get(c.key),null):c);const tFin=performance.now()-t0;
  tot.msOld+=tOld;tot.msNew+=tDec+tFin;tot.msFinish+=tFin;tot.packs++;perPack.push([p.id,+tOld.toFixed(1),+(tDec+tFin).toFixed(1)]);
  tq(`${which} ${p.id}: welded = same triangles, same corner bits; ranges hold`,()=>{
   lazy.forEach((lc,k)=>{const o=old[k],w=fin[k],m=meta.get(o.key);tot.chunks++;assert.equal(lc.key,o.key);
    assert.deepEqual([w.drawRange,w.groups,w.sphere,w.box,w.count,w.key],[o.drawRange,o.groups,o.sphere,o.box,o.count,o.key]);
    let aIn=0,aOut=0;for(const n in o.attributes){aIn+=o.attributes[n].array.byteLength;aOut+=w.attributes[n].array.byteLength;}
    const vIn=o.attributes.position.array.length/3,vOut=w.attributes.position.array.length/3;
    tot.vIn+=vIn;tot.vOut+=vOut;tot.aIn+=aIn;tot.aOut+=aOut;tot.iIn+=o.index.array.byteLength;tot.iOut+=w.index.array.byteLength;if(o.index.type==='u32')tot.u32In++;if(w.index.type==='u32')tot.u32Out++;
    if(m.neon)writers.add(o.key);
    if(!lc.w){for(const n in o.attributes)assert.deepEqual(bits(w.attributes[n].array),bits(o.attributes[n].array));return;}
    tot.remapped++;
    // corners: index order kept, every attribute bit-identical at every corner
    const oi=o.index.array,wi=w.index.array;assert.equal(wi.length,oi.length);assert.equal(w.index.type,vOut>65535?'u32':'u16');
    const nw=new Int32Array(vIn).fill(-1);
    for(const n in o.attributes){const A=bits(o.attributes[n].array),B=bits(w.attributes[n].array),s=o.attributes[n].itemSize;
     for(let q=0;q<oi.length;q++){const a=oi[q]*s,b=wi[q]*s;for(let j=0;j<s;j++)if(A[a+j]!==B[b+j])throw new Error(`${o.key} ${n} corner ${q} differs`);}}
    for(let q=0;q<oi.length;q++){const i=oi[q];if(nw[i]<0)nw[i]=wi[q];else if(nw[i]!==wi[q])throw new Error(o.key+' one expanded vertex -> two welded');}
    if(m.neon){tot.neon++;assert.equal(vOut,vIn,'neon expanded');return;}
    tot.welded++;
    // segments: every piece and every run of this chunk owns [f(a), f(b)) alone
    const ranges=[];const st=m.pieces.starts;for(let i=0;i<st.length;i++)ranges.push([st[i],i+1<st.length?st[i+1]:vIn,'piece']);
    for(const ri of rowsOf.get(o.key)??[]){const r=runRows[ri];ranges.push([r.s,r.s+r.n,r.kind,ri]);}
    // f from the index: welded range of [a,b) = [min nw, max nw]; owners: no welded vertex inside it may come from outside [a,b)
    const owner=new Int32Array(vOut).fill(-1);for(let i=0;i<vIn;i++)if(nw[i]>=0){if(owner[nw[i]]<0)owner[nw[i]]=i;}
    const firstAt=new Int32Array(vOut).fill(-1),lastAt=new Int32Array(vOut).fill(-1);for(let i=0;i<vIn;i++){const j=nw[i];if(j<0)continue;if(firstAt[j]<0)firstAt[j]=i;lastAt[j]=i;}
    for(const [a,b,kind,ri] of ranges){let lo=Infinity,hi=-1;for(let i=a;i<b;i++)if(nw[i]>=0){if(nw[i]<lo)lo=nw[i];if(nw[i]>hi)hi=nw[i];}
     if(hi<0)continue;// nothing of it is drawn
     for(let j=lo;j<=hi;j++)if(firstAt[j]>=0&&(firstAt[j]<a||lastAt[j]>=b))throw new Error(`${o.key} ${kind} [${a},${b}) shares welded ${j} with expanded ${firstAt[j]}..${lastAt[j]}`);
     if(ri!==undefined){tot.runs++;const ob=runObj[ri];
      if(ri%2===1&&ob.__reg!==true){Wd.register(ob,{c:o.key});ob.__reg=true;}// the other half: registered after the weld
      // the re-pointed run covers exactly the welded vertices of [a, b) (every one drawn there; a run's vertices are all referenced)
      if(ob.start>lo||ob.start+ob.count<=hi)throw new Error(`${o.key} ${kind} run ${ob.start}+${ob.count} does not cover welded [${lo},${hi}]`);
      for(let j=ob.start;j<ob.start+ob.count;j++)if(firstAt[j]>=0&&(firstAt[j]<a||lastAt[j]>=b))throw new Error(`${o.key} ${kind} run reaches outside`);
      if(runRows[ri].big){assert.equal(ob.count,b-a,kind+' big prop keeps its vertex count');tot.keepRunsSame++;}}}
    // static shadow batches on a phone (main stream `sp`): a chunk they plan by its expanded count stays expanded
    if(m.shadow&&m.shadow.key!=null&&shadowSet.length<SHADOW_MAX){shadowSet.push({w,m,o});tot.shadowExp++;}
   });});
 }
 // a phone's static shadow batches (planned by the EXPANDED counts, chunk meta 'shadow') take welded chunks: the same triangles, the
 // slot's unused tail repeats the chunk's first vertex (the batch's bounds stay the chunks')
 t(`${which}: static shadow batches take welded chunks (${shadowSet.length} planned casters)`,()=>{
  const S=loadTs('lib/graphics/staticShadowBatches.ts'),G=loadTs('lib/town/islandPacksThree.ts',{'./islandPacks':L});
  const plan=S.planStaticShadowBatches(shadowSet.map(x=>x.m.shadow));assert.ok(plan.groups.length>0);
  const mk=(c,x)=>{const ms=new T.Mesh(G.chunkToGeometry(c),new T.MeshStandardMaterial());ms.name='island-chunk-'+x.m.key;ms.userData.mergeIndex=x.m.i;if(x.m.shadowCount!==undefined)ms.userData.shadowCount=x.m.shadowCount;ms.updateMatrixWorld(true);return ms;};
  for(const fast of [true,false]){const bw=S.beginStaticShadowBatches(plan,fast),bo=S.beginStaticShadowBatches(plan,fast);let added=0;
   for(const x of shadowSet){const a=bw.addChunk(mk(x.w,x)),b=bo.addChunk(mk(x.o,x));assert.equal(a,b);if(a)added++;}
   assert.equal(bw.pending,0);assert.equal(bo.pending,0);
   const sw=new T.Scene(),so=new T.Scene();bw.finish({shadowMap:{render(){}}},sw,true);bo.finish({shadowMap:{render(){}}},so,true);
   const pw=sw.children.filter(c=>c.name==='static-shadow-batch'),po=so.children.filter(c=>c.name==='static-shadow-batch');assert.equal(pw.length,po.length);
   pw.forEach((m,k)=>{const A=m.geometry,B=po[k].geometry,ia=A.index.array,ib=B.index.array,pa=A.attributes.position.array,pb=B.attributes.position.array;assert.equal(ia.length,ib.length);
    for(let q=0;q<ia.length;q++)for(let j=0;j<3;j++)if(pa[ia[q]*3+j]!==pb[ib[q]*3+j])throw new Error('shadow proxy corner '+q+' differs');
    const s1=A.boundingSphere,s2=B.boundingSphere;assert.ok(s1.center.distanceTo(s2.center)<1e-3&&Math.abs(s1.radius-s2.radius)<1e-3,'bounds '+JSON.stringify([s1,s2]));});
   if(fast)console.log('     shadow proxies:',pw.length,'groups,',added,'casters: same corners + bounds');}
 });
 // the expand path (no meta: the lazy fishing backdrop, snapshot leftovers) = today
 t(`${which}: expand path = today, bit for bit (first 6 packs)`,()=>{for(const p of man.packs.slice(0,6)){const gz=rd(path.join(SRC,'public',p.file)),ab=()=>gz.buffer.slice(gz.byteOffset,gz.byteOffset+gz.byteLength);
  L.packWeld.on=false;const old=L.decodePack(ab(),p.id);L.packWeld.on=true;const lazy=L.decodePack(ab(),p.id);
  lazy.forEach((c,k)=>{if(!c.w)return;const e=Wd.finishChunk(c,undefined,null);for(const n in e.attributes){assert.equal(e.attributes[n].array.constructor,old[k].attributes[n].array.constructor);assert.deepEqual(bits(e.attributes[n].array),bits(old[k].attributes[n].array));}assert.equal(e.index.array,c.index.array);});}});
 t(`${which}: runs re-pointed, none missed; attribute writers = the neon chunk only (expanded)`,()=>{assert.equal(Wd.weldStats.runMiss,0);assert.ok(tot.runs>0);
  const onKeep=runRows.every(r=>meta.get(r.key)&&meta.get(r.key).keepCpu);assert.ok(onKeep,'every data run sits on a keepCpu chunk');
  assert.equal(writers.size,cm.chunks.filter(c=>c.neon).length);});
 t(`${which}: late mode expands chunks with runs, welds the rest`,()=>{SLOTS=new Map([['x',{}]]);L.packWeld.on=undefined;delete L.packWeld.f;delete L.packWeld.r;const W2=loadWeld();W2.installPackWeld();assert.equal(W2.weldStats.late,true);
  const p=man.packs[0],gz=rd(path.join(SRC,'public',p.file));const lazy=L.decodePack(gz.buffer.slice(gz.byteOffset,gz.byteOffset+gz.byteLength),p.id);let a=0,b=0;
  for(const c of lazy){if(!c.w)continue;const hasRuns=rowsOf.has(c.key),e=W2.finishChunk(c,meta.get(c.key),null);if(hasRuns){assert.equal(e.attributes.position.array.length/3,c.count);a++;}else b++;}
  console.log('     late: expanded',a,'welded',b);SLOTS=new Map();});
 const MB=x=>+(x/1048576).toFixed(1);
 console.log(`\n${which} ${id}: ${tot.chunks} chunks (${tot.remapped} remapped, ${tot.welded} welded, ${tot.neon} neon), ${tot.packs} packs`);
 console.log(`  vertices ${tot.vIn} -> ${tot.vOut} (${(100*tot.vOut/tot.vIn).toFixed(1)} %)`);
 console.log(`  vertex attributes ${MB(tot.aIn)} -> ${MB(tot.aOut)} MB; index ${MB(tot.iIn)} -> ${MB(tot.iOut)} MB (u32 chunks ${tot.u32In} -> ${tot.u32Out}); total ${MB(tot.aIn+tot.iIn)} -> ${MB(tot.aOut+tot.iOut)} MB (${MB(tot.aOut+tot.iOut-tot.aIn-tot.iIn)})`);
 console.log(`  runs checked ${tot.runs} (big props kept count ${tot.keepRunsSame}); static-shadow casters checked ${tot.shadowExp}`);
 console.log(`  decode ms (Node, this Mac): old ${tot.msOld.toFixed(0)} vs new ${tot.msNew.toFixed(0)} (finish ${tot.msFinish.toFixed(0)}); per pack old ${(tot.msOld/tot.packs).toFixed(2)} new ${(tot.msNew/tot.packs).toFixed(2)}; worst pack ${JSON.stringify(perPack.sort((a,b)=>b[2]-a[2])[0])}`);
}
if(failed){console.log(failed+' failed');process.exit(1);}console.log('weld-loader: all ok');
