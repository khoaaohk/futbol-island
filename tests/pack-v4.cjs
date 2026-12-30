#!/usr/bin/env node
// Island pack v4 (Dec 29 2026, lane SLIM): scripts/island-pack-v4.cjs (writer) + lib/town/islandPackV4.ts (the page's decoder).
// 1. made-up shapes (boxes, smooth ground, far places, repeats, odd lists, raw fallbacks, 70,000 corners, one corner): what comes out against what went
//    in, with the page's decoders for v3 and v4 (scripts/pack-v4-check.cjs), on the phone's form (short lists, welded) and as floats (every corner);
// 2. the writer gives the same bytes twice; outline() says the same as a decode; 3. no list looks into the pack's buffer; in slices = in one go;
// 4. a damaged pack is 'integrity' (or decodes), never another error and never a hang; without the v4 part: 'version-mismatch';
// 5. packs of the bake on disk: v4 ones hold together (triangles inside, places in their box), v3 ones are written as v4 and compared.
// usage: node tests/pack-v4.cjs [--every=9]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const base=path.resolve(__dirname,'..'),P=require('../scripts/bake-island-packs.cjs'),S=require('../scripts/bake-island-stable.cjs'),V=require('../scripts/island-pack-v4.cjs'),{compareV4}=require('../scripts/pack-v4-check.cjs'),D=require('../scripts/pack-decoder.cjs');
const EVERY=Number((process.argv.find(a=>a.startsWith('--every='))||'=9').split('=')[1]),L=D.loadDecoder(),ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length);
const sec=(arr,t,itemSize,normalized=false)=>({t,itemSize,normalized,length:arr.length,bytes:new Uint8Array(arr.buffer,arr.byteOffset,arr.byteLength)});
let seed=11;const rnd=()=>(seed=Math.imul(seed,1103515245)+12345>>>0)/4294967296;
function chunk(key,pos,nrm,col,uv,idx,more={},rest={}){const n=pos.length/3;let b=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];for(let i=0;i<n;i++)for(let d=0;d<3;d++){const v=pos[i*3+d];if(v<b[d])b[d]=v;if(v>b[d+3])b[d+3]=v;}
 const c=[0,1,2].map(d=>(b[d]+b[d+3])/2);return {key,count:n,attributes:{position:sec(Float32Array.from(pos),'f32',3),...(nrm?{normal:sec(Float32Array.from(nrm),'f32',3)}:{}),...(col?{color:sec(Float32Array.from(col),'f32',3)}:{}),...(uv?{uv:sec(Float32Array.from(uv),'f32',2)}:{}),...more},
  index:idx?sec(n>65535?Uint32Array.from(idx):Uint16Array.from(idx),n>65535?'u32':'u16',1):null,sphere:[...c,1],box:b,meta:{i:key},...rest};}
function boxes(key,count,at=0){const pos=[],nrm=[],col=[],uv=[],idx=[],pal=[[.8,.2,.1],[.1,.1,.1],[1,1,1],[0,0,0],[.31,.52,.18]];const F=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
 for(let b=0;b<count;b++){const o=[at+(b%13)*2.7,(b%3)*1.1,Math.floor(b/13)*3.3],s=[1+(b%4)*.3,.8,1.4];for(let f=0;f<6;f++){const [a,u,v]=F[f],side=f%2?1:-1,k=pos.length/3;for(const [p,q] of [[0,0],[1,0],[1,1],[0,1]]){const x=[0,0,0];x[a]=side>0?s[a]:0;x[u]=p*s[u];x[v]=q*s[v];pos.push(o[0]+x[0],o[1]+x[1],o[2]+x[2]);const n=[0,0,0];n[a]=side;nrm.push(...n);col.push(...pal[(b+f)%5]);uv.push(p*(1+b%2),q);}idx.push(k,k+1,k+2,k,k+2,k+3);}}
 return chunk(key,pos,nrm,col,uv,idx,{aTree:sec(Float32Array.from({length:pos.length/3},(_,i)=>i%3),'f32',1)},{draw:[0,count*30],groups:[{start:0,count:30,materialIndex:0},{start:30,count:count*36-30,materialIndex:1}]});}
function ground(key,w,far=0){const pos=[],nrm=[],col=[],uv=[],idx=[];for(let z=0;z<w;z++)for(let x=0;x<w;x++){const h=Math.sin(x*.3)*Math.cos(z*.21);pos.push(far+x*1.7,h,z*1.7-far);const nx=-Math.cos(x*.3)*.3,nz=Math.sin(z*.21)*.2,l=Math.hypot(nx,1,nz);nrm.push(nx/l,1/l,nz/l);col.push(.2+rnd()*.1,.5+rnd()*.1,.1);uv.push(x*.37,z*9.13-40);if(x&&z){const k=z*w+x;idx.push(k,k-w,k-1,k-1,k-w,k-w-1);}}
 return chunk(key,pos,nrm,col,uv,idx,{uvh:sec(Uint16Array.from({length:w*w*2},(_,i)=>i%700),'f16',2)});}
const nan=ground('nan',9);{const p=new Float32Array(nan.attributes.position.bytes.buffer);p[4]=NaN;}nan.box=[0,-1,0,14,1,14];
const one=chunk('one',[3,4,5],[0,0,1],[.5,.5,.5],[.25,.75],[0,0,0]),bare=chunk('bare',[0,0,0,1,0,0,0,1,0,1,0,0,0,1,0,1,1,0],null,null,null,null);
/** Boxes and slopes in the light the bake paints in (world.ts bakePiece): the colours that go into the lanes. */
function lit(key,count){const c=boxes(key,count),f=a=>new Float32Array(a.bytes.buffer.slice(0)),n=f(c.attributes.normal),k=f(c.attributes.color),l=Math.hypot(288,198);for(let i=0;i<c.count;i++){if(i%24===0)for(let j=0;j<24;j++){const a=rnd()*6.28;if(j%8<4){n[(i+j)*3]=Math.cos(a)*.8;n[(i+j)*3+1]=.6;n[(i+j)*3+2]=Math.sin(a)*.8;}}
  const s=(-288*n[i*3]+198*n[i*3+2])/l,y=n[i*3+1],F=y<-.5?.62:y>.7?1.03:1;k[i*3]*=F*(s>0?1+.12*s:1);k[i*3+1]*=F;k[i*3+2]*=F*(s>0?1-.12*s:1-.06*s);}
 return {...c,attributes:{...c.attributes,normal:sec(n,'f32',3),color:sec(k,'f32',3)}};}
const src=[boxes('boxes',60),lit('lit',120),lit('lit too',90),ground('ground',40),ground('far',30,612.345),boxes('again',60,40),nan,one,bare,ground('big',265)];
const v3=P.encodePack(src,{filter:'q1'}),split=S.splitPack(v3),v4=V.encodeV4(split.chunks).buf,wrong=(a,b,id)=>{const r=compareV4(a,b,id);assert.deepEqual(r.wrong,[],id);return r;};
{const r=wrong(v3,v4,'made up'),z=b=>zlib.gzipSync(b,{level:9}).length;assert.ok(z(v4)<z(v3)*.95,'smaller: '+z(v3)+' -> '+z(v4));console.log(`1. ${src.length} shapes, ${src.reduce((n,c)=>n+c.count,0)} corners: ${z(v3)} -> ${z(v4)} bytes; the same bits, picture places to ${r.uv}: ok`);
 for(const c of split.chunks)wrong(S.buildPack([c],3,'q1'),V.encodeV4([c]).buf,'alone '+c.key);}
{assert.ok(V.encodeV4(S.splitPack(v3).chunks).buf.equals(v4),'the same bytes twice');const head=JSON.parse(v4.subarray(8,8+v4.readUInt32LE(4)));L.packWeld.on=true;const dec=L.decodePack(ab(v4),'o'),out=V.outline(v4,head);
 assert.deepEqual(out.map(c=>[c.key,c.head.count,c.sphere,c.box.map(Math.fround)]),dec.map(c=>[c.key,c.count,c.sphere,c.box.map(Math.fround)]));assert.deepEqual(S.splitPack(v4).chunks.map(c=>c.key),src.map(c=>c.key));console.log('2. writer: the same bytes twice; the outline says what a decode says: ok');}
const SMALL=D.loadTs('lib/town/islandPackSmall.ts',{'./islandPacks':L}),lists=c=>[...Object.values(c.attributes).map(a=>a.array),...(c.index?[c.index.array]:[]),...(c.w?[c.w]:[])];
(async()=>{
 {const buf=ab(v4),a=L.decodePack(buf,'s'),long=new ArrayBuffer(v4.length+70000);new Uint8Array(long).fill(7);new Uint8Array(long).set(v4);const b=await L.decodePackSliced(long,'s',2,v4.length);
  for(const c of a)for(const l of lists(c))assert.notEqual(l.buffer,buf);assert.equal(b.length,a.length);a.forEach((c,k)=>{const x=lists(c),y=lists(b[k]);assert.equal(x.length,y.length);x.forEach((l,i)=>assert.ok(Buffer.from(l.buffer,l.byteOffset,l.byteLength).equals(Buffer.from(y[i].buffer,y[i].byteOffset,y[i].byteLength)),c.key));});
  console.log('3. nothing looks into the pack; in slices out of a longer buffer = in one go: ok');}
/** Packs read at the same time (the packs of a flight: three at once, each gives way in the middle of a chunk) = one after the other. */
async function atOnce(bufs,what){for(const phone of [true,false]){L.packWeld.on=phone;L.packWeld.v=phone?SMALL.decodeSmall:undefined;const alone=bufs.map(b=>L.decodePack(ab(b),'a')),all=await Promise.all(bufs.map((b,i)=>L.decodePackSliced(ab(b),'p'+i,-1/* gives way at every place it can */)));
 alone.forEach((A,p)=>A.forEach((c,i)=>{const d=all[p][i];assert.equal(c.key,d.key);const x=lists(c),y=lists(d);assert.equal(x.length,y.length);x.forEach((l,k)=>assert.ok(Buffer.from(l.buffer,l.byteOffset,l.byteLength).equals(Buffer.from(y[k].buffer,y[k].byteOffset,y[k].byteLength)),`${what} ${c.key}: list ${k} is another one when packs are read at the same time`));}));}L.packWeld.on=true;L.packWeld.v=undefined;}
{const c=split.chunks;await atOnce([v4,V.encodeV4([...c].reverse()).buf,V.encodeV4([c[2],c[0],c[9],c[1],c[3]]).buf],'made up');console.log('3b. three packs read at the same time = one after the other: ok');}
 {const hl=v4.readUInt32LE(4),head=()=>JSON.parse(v4.subarray(8,8+hl)),wh=h=>{const j=Buffer.from(JSON.stringify(h)),p=Buffer.alloc(((j.length+3)&~3)-j.length,32),l=Buffer.alloc(8);l.writeUInt32LE(P.MAGIC,0);l.writeUInt32LE(j.length+p.length,4);return Buffer.concat([l,j,p,v4.subarray(8+hl)]);};
  const refused=(b,why,d=L)=>assert.throws(()=>d.decodePack(ab(b),'x'),e=>e.reason==='integrity',why);let n=0;
  refused(v4.subarray(0,v4.length-200),'cut short');for(let i=0;i<V.LANES.length;i++)for(const d of [-1,1]){const h=head();h.z[i]+=d;refused(wh(h),'lane '+V.LANES[i]+(d>0?' longer':' shorter'));n++;}
  for(const d of [-1,1,1e6]){const h=head();h.chunks[0].n+=d;refused(wh(h),'corner count '+d);const g=head();if(g.chunks[1].u!==undefined){g.chunks[1].u+=d;refused(wh(g),'stored corners '+d);}const x=head();x.chunks[0].x[0]+=d*3;refused(wh(x),'triangles '+d);n+=3;}
  let went=0,held=0;const t=Date.now();for(let k=0;k<160;k++){const b=Buffer.from(v4);for(let q=0;q<1+k%3;q++)b[8+hl+Math.floor(rnd()*(b.length-8-hl))]^=1+Math.floor(rnd()*255);try{L.decodePack(ab(b),'f');went++;}catch(e){assert.equal(e.reason,'integrity',String(e&&e.stack).slice(0,300));held++;}}
  assert.throws(()=>D.loadTs('lib/town/islandPacks.ts').decodePack(ab(v4),'n'),e=>e.reason==='version-mismatch');
  console.log(`4. ${n} broken headers and a cut pack refused; 160 with wrong bytes: ${held} refused, ${went} decoded, no other error, ${Date.now()-t} ms; without the v4 part 'version-mismatch': ok`);}
 const root=path.join(base,'public/island');let real=0;for(const ptr of ['current.json','current-s2.json']){if(!fs.existsSync(path.join(root,ptr)))continue;const dir=path.join(root,JSON.parse(fs.readFileSync(path.join(root,ptr),'utf8')).comic,'packs'),m=JSON.parse(fs.readFileSync(path.join(dir,'manifest5.json'),'utf8'));let corners=0,n=0;
  for(let i=real%2;i<m.packs.length;i+=EVERY){const p=m.packs[i],raw=zlib.gunzipSync(fs.readFileSync(path.join(root,p.file.slice(8))));n++;let b=raw;if(m.v<5){const q=S.splitPack(raw);b=V.encodeV4(q.chunks).buf;wrong(raw,b,p.id);}
   L.packWeld.on=true;const dec=L.decodePack(ab(b),p.id);assert.deepEqual(dec.map(c=>c.key),p.chunks);for(const c of dec){corners+=c.count;const pos=c.attributes.position.array,nv=pos.length/3;for(const v of c.w??c.index.array)if(v>=nv)assert.fail(c.key+' corner '+v+' of '+nv);for(let v=0;v<pos.length;v++)if(pos[v]<c.box[v%3]-.002||pos[v]>c.box[v%3+3]+.002)assert.fail(c.key+' out of its box');}}
  if(m.v>=5){const some=m.packs.filter((_,i)=>i%7===real).map(p=>zlib.gunzipSync(fs.readFileSync(path.join(root,p.file.slice(8)))));for(let i=0;i<some.length;i+=3)await atOnce(some.slice(i,i+3),ptr);}
  real++;console.log(`5. ${ptr}: ${n} packs of manifest v${m.v}, ${corners} corners${m.v<5?', written as v4 and compared':' hold together'}: ok`);}
 if(!real)console.log('5. SKIPPED (no bake here)');console.log('pack-v4: ok');
})().catch(e=>{console.error(e);process.exit(1);});
