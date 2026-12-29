// Island pack ATTRIBUTE codec (Nov 30 2026, lane "pb-size"). Pack format v2 (`filter: 'q1'`): float attributes are stored
// quantised and delta-coded so gzip can squeeze them; the device decodes them back to the SAME Float32 attribute types the
// shaders read today (lib/town/islandPacks.ts `decodeQ1Attr` / `expandRemap` mirror `decodeAttr` / `expand` below;
// tests/pack-codec.cjs checks both against each other and against the source floats).
// No dependency: meshoptimizer is only a transitive dev package here, and its wasm decoder would need CSP 'wasm-unsafe-eval'.
//
// STREAMS: every encoded section holds `ncomp` integer streams (de-interleaved), each value stored as an unsigned 16-bit code,
//   byte-planar (low bytes of the stream, then high bytes); a code of 0xFFFF is an ESCAPE whose real value is the next u32 of the
//   exception list stored after all the planar streams (`x` = how many). Signed streams are zig-zag delta-coded against the
//   previous value of the same component.
// ATTRIBUTE KINDS (header `a.q`, f32 attributes only):
//   {k:'g', e, b:[...], x}  grid: q = round(v * 2^e) (a power-of-two step shared by every chunk, so a vertex shared by two chunks
//                           lands on the same value: no cracks), stored as delta of q - b[c]; decode v = (b[c] + q) / 2^e.
//   {k:'o', bits, x}        octahedral normal (2 signed components of `bits`, delta-coded); decode = normalised float xyz.
//   {k:'p', x, pl:{o,l}}    exact palette: the unique items stored as raw f32 (pl = section offset / float count), then one
//                           delta-coded index per vertex. Lossless.
//   Attributes that are not f32, have non-finite values or too few vertices stay raw (as v1).
//   OWN DEDUPE (`r:{o,x,u}` on a 'g' or 'o' attribute; pack v3, Dec 29 2026; lossless): positions, normals and colours repeat far more often
//   on their own than whole vertices do (a flat-shaded corner shares its place with five others, a face its colour and normal). The
//   streams then hold only the `u` different items, in the order of first use, and the section at `r.o` says per vertex how many vertices
//   back the same item was used last (0 = the next new item). Same values out, bit for bit; the release's packs, written again: 9,328 -> 6,990 KB served.
// VERTEX DEDUPE (chunk header `r:{o,x,u}`, lossless): vertices whose bytes are identical in EVERY attribute are stored once
//   (`u` unique vertices, in first-occurrence order) and a remap stream rebuilds the original vertex order exactly: per vertex
//   0 = "the next new vertex", k > 0 = "the unique vertex k places before the next new one" (unsigned, no delta). The index
//   section is untouched (it still indexes the original vertex order).
const MAX_ABS=2**31,ESC=0xffff;
const zz=d=>d>=0?d*2:-d*2-1, unzz=u=>(u%2)?-(u+1)/2:u/2;
const DEFAULT_OPTS={posE:9,uvE:14,colorE:12,otherE:16,octBits:10,palMax:65536,dedupe:true,palQ:true,own:.8};// chosen from scripts/pack-size-report.cjs (Nov 30): pos err <= 0.98 mm, colour <= 1.2e-4 linear

/** `comps` = integer streams of length n. signed: zig-zag delta-coded; else stored as is (must be >= 0). -> {bytes, x}. */
function packStreams(comps,n,signed=true){
 const ex=[],buf=Buffer.alloc(comps.length*n*2);let o=0;
 for(const s of comps){let p=0;
  for(let i=0;i<n;i++){let z=signed?zz(s[i]-p):s[i];p=s[i];if(z<0||z>=2**32)throw new Error('stream overflow '+z);if(z>=ESC){ex.push(z);z=ESC;}buf[o+i]=z&255;buf[o+n+i]=z>>8;}
  o+=2*n;}
 if(!ex.length)return {bytes:buf,x:0};
 const e=Buffer.alloc(ex.length*4);ex.forEach((v,k)=>e.writeUInt32LE(v,k*4));return {bytes:Buffer.concat([buf,e]),x:ex.length};
}
/** Reverse of packStreams: put(c, i, value). */
function unpackStreams(u8,off,ncomp,n,signed,put){
 let o=off,e=off+ncomp*n*2;
 for(let c=0;c<ncomp;c++){let p=0;
  for(let i=0;i<n;i++){let z=u8[o+i]|(u8[o+n+i]<<8);if(z===ESC){z=(u8[e]|(u8[e+1]<<8)|(u8[e+2]<<16))+u8[e+3]*16777216;e+=4;}
   if(signed){p+=(z%2)?-(z+1)/2:z/2;put(c,i,p);}else put(c,i,z);}
  o+=2*n;}
}
function octEncode(x,y,z,bits){
 const l=Math.abs(x)+Math.abs(y)+Math.abs(z)||1;let u=x/l,v=y/l;
 if(z<0){const tu=(1-Math.abs(v))*(u>=0?1:-1),tv=(1-Math.abs(u))*(v>=0?1:-1);u=tu;v=tv;}
 const m=(1<<(bits-1))-1;return [Math.round(u*m),Math.round(v*m)];
}
function octDecode(qu,qv,bits,out,o){
 const m=(1<<(bits-1))-1;let u=qu/m,v=qv/m;const z=1-Math.abs(u)-Math.abs(v);
 if(z<0){const tu=(1-Math.abs(v))*(u>=0?1:-1),tv=(1-Math.abs(u))*(v>=0?1:-1);u=tu;v=tv;}
 const l=Math.sqrt(u*u+v*v+z*z)||1;out[o]=u/l;out[o+1]=v/l;out[o+2]=z/l;
}
/** The different items of n vertices (integer components `comps`), in the order of first use, and per vertex the way back to the last use of the
 *  same item (0 = a new one). null when more than `share` of them are different: the codes would cost more than they save. */
function ownItems(comps,n,share){
 if(!share)return null;const last=new Map(),first=[],code=new Int32Array(n),max=n*share;
 for(let i=0;i<n;i++){let k=comps[0][i];for(let c=1;c<comps.length;c++)k+=','+comps[c][i];const h=last.get(k);if(h===undefined){if(first.length>=max)return null;first.push(i);}else code[i]=i-h;last.set(k,i);}
 return {u:first.length,comps:comps.map(s=>Int32Array.from(first,i=>s[i])),code:module.exports.packStreams([code],n,false)};
}
const gridE=(name,O)=>name==='position'?O.posE:/^uv\d*$/.test(name)?O.uvE:name==='color'?O.colorE:O.otherE;
/** One f32 attribute (`f`, itemSize `s`) -> {q, main:Buffer, pal?:Buffer} or null = keep raw. */
function encodeAttr(name,f0,s,opts={}){
 let f=f0;
 const O={...DEFAULT_OPTS,...opts},n=f.length/s,P=module.exports;
 for(let i=0;i<f.length;i++)if(!Number.isFinite(f[i]))return null;
 if(n<8)return null;
 if(name==='color'&&O.palQ&&O.own){// the same snapped colours, each one once
  const e=gridE(name,O),sc=2**e,comps=[];for(let c=0;c<s;c++){const q=new Int32Array(n);for(let i=0;i<n;i++)q[i]=Math.round(f[i*s+c]*sc);comps.push(q);}
  const own=ownItems(comps,n,O.own);if(own){const b=own.comps.map(q=>q.reduce((m,v)=>v<m?v:m,Infinity)),{bytes,x}=P.packStreams(own.comps.map((q,c)=>q.map(v=>v-b[c])),own.u);return {q:{k:'g',e,b,x,r:{o:-1,x:own.code.x,u:own.u}},main:bytes,own:own.code.bytes};}
 }
 if(name!=='position'&&name!=='normal'){// palette when it is clearly smaller than the grid (exact, or of grid-snapped values: palQ)
  if(O.palQ&&name==='color'){const sc=2**gridE(name,O),g=new Float32Array(f.length);for(let i=0;i<f.length;i++)g[i]=Math.round(f[i]*sc)/sc;f=g;}
  const map=new Map(),idx=new Int32Array(n),items=[];let ok=true;
  for(let i=0;i<n;i++){let k=String(f[i*s]);for(let c=1;c<s;c++)k+=','+f[i*s+c];let v=map.get(k);
   if(v===undefined){v=map.size;if(v>=O.palMax||v>=n/3){ok=false;break;}map.set(k,v);for(let c=0;c<s;c++)items.push(f[i*s+c]);}idx[i]=v;}
  if(ok){const {bytes,x}=P.packStreams([idx],n);return {q:{k:'p',x,pl:{o:-1,l:items.length}},main:bytes,pal:Buffer.from(new Float32Array(items).buffer)};}
 }
 if(name==='normal'&&s===3){const qu=new Int32Array(n),qv=new Int32Array(n);
  for(let i=0;i<n;i++){const [a,b]=octEncode(f[i*3],f[i*3+1],f[i*3+2],O.octBits);qu[i]=a;qv[i]=b;}
  const own=ownItems([qu,qv],n,O.own),{bytes,x}=P.packStreams(own?own.comps:[qu,qv],own?own.u:n);return {q:{k:'o',bits:O.octBits,x,...(own?{r:{o:-1,x:own.code.x,u:own.u}}:{})},main:bytes,...(own?{own:own.code.bytes}:{})};}
 const e=gridE(name,O),sc=2**e,comps=[],b=[];
 for(let c=0;c<s;c++){const q=new Float64Array(n);let mn=Infinity,mx=-Infinity;
  for(let i=0;i<n;i++){const v=Math.round(f[i*s+c]*sc);q[i]=v;if(v<mn)mn=v;if(v>mx)mx=v;}
  if(Math.abs(mn)>=MAX_ABS||Math.abs(mx)>=MAX_ABS)return null;for(let i=0;i<n;i++)q[i]-=mn;comps.push(q);b.push(mn);}
 const own=name==='position'?ownItems(comps,n,O.own):null;
 const {bytes,x}=P.packStreams(own?own.comps:comps,own?own.u:n);return {q:{k:'g',e,b,x,...(own?{r:{o:-1,x:own.code.x,u:own.u}}:{})},main:bytes,...(own?{own:own.code.bytes}:{})};
}
/** Reference decoder (Node): u8 = pack binary, start = binary start, a = header attribute (l = floats of the STORED vertices). */
function decodeAttr(u8,start,a){
 const q=a.q,s=a.s;if(q.r){const {r,...plain}=q,items=decodeAttr(u8,start,{...a,l:r.u*s,q:plain}),n=a.l/s,out=new Float32Array(a.l);let j=0;// own dedupe
  unpackStreams(u8,start+r.o,1,n,false,(_c,i,d)=>{for(let k=0;k<s;k++)out[i*s+k]=d===0?items[j*s+k]:out[(i-d)*s+k];if(d===0)j++;});return out;}
 const n=a.l/s,out=new Float32Array(a.l);
 if(q.k==='g'){const sc=2**-q.e;unpackStreams(u8,start+a.o,s,n,true,(c,i,v)=>{out[i*s+c]=(q.b[c]+v)*sc;});}
 else if(q.k==='o'){const qq=new Int32Array(2*n);unpackStreams(u8,start+a.o,2,n,true,(c,i,v)=>{qq[c*n+i]=v;});for(let i=0;i<n;i++)octDecode(qq[i],qq[n+i],q.bits,out,i*3);}
 else if(q.k==='p'){const pal=new Float32Array(u8.buffer.slice(u8.byteOffset+start+q.pl.o,u8.byteOffset+start+q.pl.o+q.pl.l*4));
  unpackStreams(u8,start+a.o,1,n,true,(c,i,v)=>{for(let k=0;k<s;k++)out[i*s+k]=pal[v*s+k];});}
 else throw new Error('codec kind '+q.k);
 return out;
}
/** Vertex dedupe over every attribute's bytes. attrs = [{bytes:Uint8Array, length, itemSize, t}]. -> null (not worth it) or
 *  {first:Int32Array (unique vertex -> source vertex), u, remap:{bytes,x}}. */
function dedupe(attrs,n,minGain=0.05){
 const bufs=attrs.map(a=>Buffer.from(a.bytes.buffer,a.bytes.byteOffset,a.bytes.length)),vb=attrs.map(a=>a.bytes.length/n);
 const map=new Map(),first=[],code=new Int32Array(n);
 for(let i=0;i<n;i++){let k='';for(let j=0;j<bufs.length;j++)k+=bufs[j].toString('latin1',i*vb[j],(i+1)*vb[j]);const u=map.get(k);
  if(u===undefined){map.set(k,first.length);code[i]=0;first.push(i);}else code[i]=first.length-u;}
 if(first.length>n*(1-minGain))return null;
 return {first:Int32Array.from(first),u:first.length,remap:module.exports.packStreams([code],n,false)};
}
/** Rebuilds the full vertex order: `src` holds u unique vertices of itemSize s; returns a new array of n vertices. */
function expand(src,s,u8,off,n){
 const out=new src.constructor(n*s);let next=0;
 unpackStreams(u8,off,1,n,false,(_c,i,k)=>{const from=k===0?next++:next-k;for(let j=0;j<s;j++)out[i*s+j]=src[from*s+j];});
 return out;
}
/** What the device decodes for one f32 attribute (encode + decode; the source array itself when it stays raw). */
function roundTrip(name,f,s,opts={}){
 const e=encodeAttr(name,f,s,opts);if(!e)return f;const pal=e.pal||e.own||Buffer.alloc(0),u8=new Uint8Array(Buffer.concat([pal,e.main]));
 if(e.q.pl)e.q.pl.o=0;if(e.q.r)e.q.r.o=0;return decodeAttr(u8,0,{s,o:pal.length,l:f.length,q:e.q});
}
module.exports={DEFAULT_OPTS,ESC,roundTrip,encodeAttr,decodeAttr,dedupe,expand,packStreams,unpackStreams,octEncode,octDecode,zz,unzz};
