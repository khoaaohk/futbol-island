// Island pack v4 (Dec 29 2026, lane SLIM): the same chunks, written again for a smaller download. Input = chunks as pack v3 stores them (integer
// streams, scripts/island-pack-codec.cjs), so the whole bake before this step stays as it is; device decoder: lib/town/islandPackV4.ts
// (tests/pack-v4.cjs checks one against the other). Every value comes back bit for bit: places, triangles, normals, colours (only a picture coordinate
// that is no whole number of 2^-14 steps goes to the nearest one). What the phone can work out is not sent, only what that misses:
//  - normals: the directions of a corner's triangles, added up by their size, say what the normal is; mostly that is it, to the last step.
//  - colours: the island paints with a base colour x its baked light (world.ts bakePiece): the green says how light, the normal how warm.
// FILE: 'FIP1' | u32 header bytes | header JSON | lanes. A LANE holds one kind of byte for all chunks of the pack, chunk after chunk (gzip sees like
// next to like); header `z` = the length of each. The decoder walks the chunks in order with one cursor a lane: nothing else needs an address.
//  numbers = u16 codes, low bytes in one lane, high bytes in the next; 0xFFFF = the number is the next u32 of lane `x`; signed ones zig-zag.
//  recent  = a byte a vertex: 0 the next new item, 1.. the place of its item in the list of the last 250 used (it moves to the front), 255 = further
//            back: the next number of lane `f` says how many items before the next new one.
//  index   = a byte an entry: 0 the next new vertex, 1..16 one of the last 16 used, 255 = a number: its signed step from the next new one.
//  places  = the different ones, a byte an axis: 0 = a number follows (the step from the last value of this axis), 1..8 = one of its last 8 values.
//  normals = the 10 bit steps of v3. A byte a vertex: 1 as its triangles say; 0 not: the two steps from there are numbers; 2 a small one: one byte of
//            lane `ns` (each -7..7); 3.. one of the last 250 used (which moves to the front). 0 and 2 may also start from the vertex before (a piece's choice).
//  colours = the different ones, whole steps of 2^-12 as in v3. A byte: which of the last 32 hues (32 none). Green, a byte: 0 the hue's own under this
//            light (tops x 1.03, undersides x .62), 1..8 one of the last 8 greens, 255 = a number: the step from the first. Red and blue follow from
//            hue, green and the warmth of the side: a byte for what that misses (each -7..7), 255 = two numbers.
//  uv      = a palette in the order of v then u, in steps of 2^-e (exact, or 2^-14), and a number a vertex.
//  all else = its v3 section as it is, in lane `raw` (offsets from the lane's start).
const C=require('./island-pack-codec.cjs'),zlib=require('node:zlib');
const V4=4,RECENT=250,COLOURS=120,NEAR=16,AXIS=8,HUES=32,GREENS=8,SMALL=7,OCT=511,STEPS=16384,MAGIC=0x31504946;
/** world.ts bakePiece: where the sun stands (islandLighting.ts ISLAND_SUN_POSITION), its warm side, the cool one. Another sun later: larger packs, not wrong ones. */
const SUN=Math.sqrt(288*288+198*198),SX=-288/SUN,SZ=198/SUN,WARM=.12,COOL=.06;
/** The order in the file. `x` and `box` hold u32 / f32 / f64, `raw` typed sections: those three come first, each on an 8 byte step. */
const LANES=['raw','x','box','flo','fhi','rm','ic','ilo','ihi','pc','px','py','pz','plo','phi','nc','ns','nlo','nhi','cc','ch','cg','cs','clo','chi','glo','ghi','uclo','uchi','ulo','uhi'];
const ELEM={f32:4,u32:4,i32:4,f16:2,u16:2,i16:2,u8:1,i8:1},ALIGNED=new Set(['raw','x','box']);
const align4=n=>(n+3)&~3,zz=C.zz;
/** ids (0.. in the order of first use) -> bytes, with a list of `most`. Returns the vertices that bring the new items. */
function recent(ids,n,out,x,most=RECENT){const list=new Int32Array(most+1),first=[];let len=0,nx=0;const push=v=>{list.copyWithin(1,0,Math.min(len,most-1));list[0]=v;if(len<most)len++;};
 for(let i=0;i<n;i++){const v=ids[i];if(v===nx){out.push(0);first.push(i);nx++;push(v);continue;}if(!(v<nx))throw new Error('v4: ids out of order');
  let q=-1;for(let k=0;k<len;k++)if(list[k]===v){q=k;break;}if(q>=0){out.push(q+1);list.copyWithin(1,0,q);list[0]=v;}else{out.push(255);x.push(nx-v);push(v);}}
 return first;}
/** Rows of integers -> an id each, in the order of first use. */
function idsOf(cols,n){const m=new Map(),ids=new Int32Array(n);for(let i=0;i<n;i++){let k=cols[0][i];for(let c=1;c<cols.length;c++)k+=','+cols[c][i];let v=m.get(k);if(v===undefined)m.set(k,v=m.size);ids[i]=v;}return ids;}
/** Per stored vertex the directions of its triangles added up, a large one counts more. In 32 bits: the device does the same sums. */
function sums(ix,map,p,nv){const F=new Float32Array(nv*3);for(let t=0;t+2<ix.length;t+=3){const a=(map?map[ix[t]]:ix[t])*3,b=(map?map[ix[t+1]]:ix[t+1])*3,c=(map?map[ix[t+2]]:ix[t+2])*3,
  ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  F[a]+=x;F[a+1]+=y;F[a+2]+=z;F[b]+=x;F[b+1]+=y;F[b+2]+=z;F[c]+=x;F[c+1]+=y;F[c+2]+=z;}
 return F;}
/** The octahedral steps of a direction of any length (0, 0 when it has none). */
function hint(x,y,z){const l=Math.abs(x)+Math.abs(y)+Math.abs(z);if(!(l>0))return [0,0];let u=x/l,v=y/l;if(z<0){const a=(1-Math.abs(v))*(u>=0?1:-1),b=(1-Math.abs(u))*(v>=0?1:-1);u=a;v=b;}return [Math.floor(u*OCT+OCT+.5)-OCT,Math.floor(v*OCT+OCT+.5)-OCT];}
/** The light of a corner by the steps of its normal: [how much of the red, of the blue, of all]. No normal = as it is. */
function light(u,v){let x=u/OCT,y=v/OCT,z=1-Math.abs(x)-Math.abs(y);if(z<0){const a=(1-Math.abs(y))*(x>=0?1:-1),b=(1-Math.abs(x))*(y>=0?1:-1);x=a;y=b;}
 const l=Math.sqrt(x*x+y*y+z*z)||1,s=(x*SX+z*SZ)/l,h=y/l;return [s>0?1+WARM*s:1,s>0?1-WARM*s:1-COOL*s,h<-.5?.62:h>.7?1.03:1];}
/** nv normals (steps u, v) -> bytes `y`, small steps, the others. F = sums() or null; before = steps from the vertex before. */
function normals(u,v,nv,F,before){const list=[],y=Buffer.alloc(nv),small=[],A=[],B=[],push=k=>{list.unshift(k);if(list.length>RECENT)list.pop();};
 for(let i=0;i<nv;i++){const k=u[i]*2048+v[i],p=F?hint(F[i*3],F[i*3+1],F[i*3+2]):[0,0];let a=u[i]-p[0],b=v[i]-p[1];if(!a&&!b){y[i]=1;if(list[0]!==k)push(k);continue;}
  if(before){a=u[i]-(i?u[i-1]:0);b=v[i]-(i?v[i-1]:0);}const q=list.indexOf(k);if(q>=0){y[i]=q+3;list.splice(q,1);}else if(Math.abs(a)<=SMALL&&Math.abs(b)<=SMALL){y[i]=2;small.push((a+SMALL)*15+b+SMALL);}else{y[i]=0;A.push(a);B.push(b);}push(k);}
 return {y,small,A,B};}
/** The different colours, in steps: K = [reds, greens, blues] a vertex, first = the vertices that bring them, N = the normals' steps or null. */
function colours(K,first,N){const H=[],greens=[],ch=[],cg=[],cs=[],G=[],R=[],B=[];
 for(const i of first){const r=K[0][i],g=K[1][i],b=K[2][i],[kr,kb,F]=N?light(N[0][i],N[1][i]):[1,1,1];let best=-1,cost=1e18,dr=r,db=b,dg=g;
  H.forEach((p,t)=>{const f=p.g?g/p.g:1,x=r-Math.floor(p.r*f*kr+.5),z=b-Math.floor(p.b*f*kb+.5),y=g-Math.floor(p.g0*F+.5),w=Math.abs(x)+Math.abs(z)+Math.abs(y)*.02+t*.6;if(w<cost&&Math.abs(x)+Math.abs(z)<=(r+b)*.5){cost=w;best=t;dr=x;db=z;dg=y;}});
  const q=greens.indexOf(g);if(dg===0)cg.push(0);else if(q>=0)cg.push(q+1);else{cg.push(255);G.push(dg);}if(q>=0)greens.splice(q,1);greens.unshift(g);if(greens.length>GREENS)greens.pop();
  ch.push(best<0?HUES:best);if(best>=0&&Math.abs(dr)<=SMALL&&Math.abs(db)<=SMALL)cs.push((dr+SMALL)*15+db+SMALL);else{cs.push(255);R.push(dr);B.push(db);}
  if(best>=0&&Math.abs(dr)+Math.abs(db)<6+((r+b)>>9))H.splice(best,1);H.unshift({r:r/kr,g,b:b/kb,g0:g/F});if(H.length>HUES)H.pop();}
 return {ch,cg,cs,G,R,B};}
/** chunks = [{key, head (v3 header entry), bin, lo (the offset its sections start at)}] -> {buf: the pack before gzip, lanes, json, stat}. */
function encodeV4(chunks,opts={}){
 const O={uv:true,...opts},L={},X=[],farCodes=[],far={push:v=>{if(v>=0xffff){X.push(v);v=0xffff;}farCodes.push(v);}};for(const k of LANES)L[k]=[];const head=[],stat={vertices:0,told:0,colours:[0,0]};let rawLen=0;
 const bytes=(k,b)=>L[k].push(Buffer.from(b)),split=(vals,x)=>{const n=vals.length,a=Buffer.alloc(n),b=Buffer.alloc(n);for(let i=0;i<n;i++){let z=zz(vals[i]);if(!(z>=0&&z<2**32))throw new Error('v4: number '+z);if(z>=0xffff){x.push(z);z=0xffff;}a[i]=z&255;b[i]=z>>8;}return [a,b];},
  nums=(k,vals)=>{const [a,b]=split(vals,X);L[k+'lo'].push(a);L[k+'hi'].push(b);},size=(...l)=>l.reduce((n,b)=>n+(b.length?zlib.deflateRawSync(Buffer.from(b)).length:0),0);
 const raw=b=>{const o=rawLen,p=align4(b.length)-b.length;L.raw.push(b);if(p)L.raw.push(Buffer.alloc(p));rawLen+=b.length+p;return o;};
 for(const c of chunks){const h=c.head,at=o=>c.bin.subarray(o-c.lo),n=h.count,nv=h.r?h.r.u:n,e={k:h.key,n};if(h.r)e.u=nv;
  const ints=(o,nc,m,signed)=>{const r=Array.from({length:nc},()=>new Float64Array(m));C.unpackStreams(at(o),0,nc,m,signed,(k,i,v)=>{r[k][i]=v;});return r;};
  /** a v3 attribute -> its integer columns, one row a stored vertex */
  const columns=a=>{const q=a.q,m=q.r?q.r.u:nv,nc=q.k==='g'?a.s:q.k==='o'?2:1,it=ints(a.o,nc,m,true);if(!q.r)return it;const d=ints(q.r.o,1,nv,false)[0],id=new Int32Array(nv);let j=0;for(let i=0;i<nv;i++)id[i]=d[i]?id[i-d[i]]:j++;return it.map(s=>Float64Array.from(id,k=>s[k]));};
  let map=null;if(h.r){const d=ints(h.r.o,1,n,false)[0];map=new Int32Array(n);let nx=0;for(let i=0;i<n;i++)map[i]=d[i]?nx-d[i]:nx++;const y=[];recent(map,n,y,far);bytes('rm',y);}
  let ix=null;if(h.x){const m=h.x.l,k=ELEM[h.x.t],b=at(h.x.o);ix=new Uint32Array(m);if(h.x.f==='d'){let p=0;for(let i=0;i<m;i++){let d=0;for(let j=0;j<k;j++)d+=b[j*m+i]*2**(8*j);p=k===2?(p+d)&0xffff:(p+d)%4294967296;ix[i]=p;}}else for(let i=0;i<m;i++)ix[i]=k===2?b.readUInt16LE(i*2):b.readUInt32LE(i*4);
   const list=[],y=Buffer.alloc(m),steps=[];let nx=0;for(let i=0;i<m;i++){const v=ix[i],q=v===nx?-1:list.indexOf(v);if(v===nx)nx++;else if(q>=0){y[i]=q+1;list.splice(q,1);}else{y[i]=255;steps.push(v-nx);if(v>nx)nx=v+1;}list.unshift(v);if(list.length>NEAR)list.pop();}
   bytes('ic',y);nums('i',steps);e.x=[m,h.x.t==='u32'?1:0];}
  e.a={};let pos=null,N=null;const names=Object.keys(h.a),FIRST=['position','normal','color'];for(const name of [...FIRST.filter(k=>names.includes(k)),...names.filter(k=>!FIRST.includes(k))]){const a=h.a[name],q=a.q;e.a[name]=null;
   if(name==='position'&&q&&q.k==='g'&&a.s===3){const cols=columns(a),ids=idsOf(cols,nv),y=[],first=recent(ids,nv,y,far);bytes('pc',y);const lit=[];
     ['px','py','pz'].forEach((k,d)=>{const list=[],w=Buffer.alloc(first.length);first.forEach((i,j)=>{const v=cols[d][i],r=list.indexOf(v);if(r>=0){w[j]=r+1;list.splice(r,1);}else{lit.push(v-(list.length?list[0]:0));if(list.length>=AXIS)list.pop();}list.unshift(v);});bytes(k,w);});nums('p',lit);
     e.a[name]=[first.length,q.e,...q.b];pos=new Float32Array(nv*3);for(let i=0;i<nv;i++)for(let d=0;d<3;d++)pos[i*3+d]=(q.b[d]+cols[d][i])*2**-q.e;continue;}
   if(name==='normal'&&q&&q.k==='o'&&(1<<(q.bits-1))-1===OCT){N=columns(a);const F=pos&&sums(ix||Uint32Array.from({length:n},(_,i)=>i),map,pos,nv),two=[false,true].map(b=>normals(N[0],N[1],nv,F,b)),cost=two.map(r=>size(r.y,r.small,...split(r.A,[]),...split(r.B,[]))),t=cost[1]<cost[0]?1:0,r=two[t];stat.vertices+=nv;stat.told+=r.small.length+r.A.length;
     bytes('nc',r.y);bytes('ns',r.small);nums('n',r.A);nums('n',r.B);e.a[name]=[r.A.length,t];continue;}
   if(name==='color'&&q&&a.s===3&&(q.k==='g'||q.k==='p')){let K=columns(a);if(q.k==='g')K=K.map((s,d)=>s.map(v=>(q.b[d]+v)*2**(12-q.e)));else{const p=at(q.pl.o),s0=K[0];K=[0,1,2].map(d=>s0.map(v=>p.readFloatLE((v*3+d)*4)*4096));}
     if(K.every(s=>s.every(v=>Number.isInteger(v)&&v>=0&&v<STEPS))){const y=[],fars=[],first=recent(idsOf(K,nv),nv,y,{push:v=>fars.push(v)},COLOURS),r=colours(K,first,N),m=q.r?q.r.u:nv,x=[];
      // colours that follow no light (none on the island so far) stay as v3 has them
      if(size(y,r.ch,r.cg,r.cs,...split(r.G,x),...split(r.R,x),...split(r.B,x))+x.length*4+fars.length*2<=size(at(a.o).subarray(0,(q.k==='g'?3:1)*m*2+q.x*4),q.r?at(q.r.o).subarray(0,nv*2+q.r.x*4):[],q.pl?at(q.pl.o).subarray(0,q.pl.l*4):[])){
       fars.forEach(far.push);bytes('cc',y);for(const k of ['ch','cg','cs'])bytes(k,r[k]);nums('g',r.G);nums('c',r.R);nums('c',r.B);e.a[name]=[first.length,r.G.length,r.R.length];stat.colours[0]+=m;stat.colours[1]+=first.length;continue;}}}
   if(/^uv\d*$/.test(name)&&O.uv&&q&&q.k==='p'&&a.s===2){const [s]=columns(a),p=at(q.pl.o),np=q.pl.l/2,val=[0,1].map(d=>Array.from({length:np},(_,i)=>p.readFloatLE((i*2+d)*4)));
     const ex=val.map(v=>{for(let g=0;g<=14;g++)if(v.every(x=>Number.isInteger(x*2**g)))return g;return 14;}),q2=val.map((v,d)=>v.map(x=>Math.round(x*2**ex[d])));
     if(q2.every(v=>v.every(x=>Math.abs(x)<2**31))){const m=new Map(),row=q2[0].map((u,i)=>{const k=u+','+q2[1][i];if(!m.has(k))m.set(k,[u,q2[1][i]]);return k;}),order=[...m.keys()].sort((x,y)=>m.get(x)[1]-m.get(y)[1]||m.get(x)[0]-m.get(y)[0]),rank=new Map(order.map((k,i)=>[k,i]));
      const step=d=>{let p=0;return order.map(k=>{const v=m.get(k)[d],s=v-p;p=v;return s;});},sv=step(1),su=step(0);if(sv.every(d=>Math.abs(d)<2**31)&&su.every(d=>Math.abs(d)<2**31)){nums('u',sv);nums('u',su);let z=0;nums('uc',Array.from(s,v=>{const r=rank.get(row[v]),d=r-z;z=r;return d;}));e.a[name]=[order.length,...ex];continue;}}}
   // all else as it is
   const E={t:a.t,s:a.s,l:a.l};if(a.n)E.n=1;if(q){const nc=q.k==='g'?a.s:q.k==='o'?2:1,m=q.r?q.r.u:a.l/a.s;E.q={...q};if(q.pl)E.q.pl={o:raw(at(q.pl.o).subarray(0,q.pl.l*4)),l:q.pl.l};if(q.r)E.q.r={...q.r,o:raw(at(q.r.o).subarray(0,(a.l/a.s)*2+q.r.x*4))};E.o=raw(at(a.o).subarray(0,nc*m*2+q.x*4));}else E.o=raw(at(a.o).subarray(0,a.l*ELEM[a.t]));e.a[name]=E;}
  // bounds: the box as it is, the sphere sits in its middle
  const bx=Buffer.alloc(32),b=h.box,s=h.sphere,mid=d=>(b[d]+b[d+3])*.5;b.forEach((v,i)=>bx.writeFloatLE(v,i*4));bx.writeDoubleLE(s[3],24);if(b.every(v=>Math.fround(v)===v)&&[0,1,2].every(d=>mid(d)===s[d])){L.box.push(bx);}else{e.box=b;e.sphere=s;}
  if(h.draw)e.draw=h.draw;if(h.groups)e.groups=h.groups;if(h.m)e.m=h.m;head.push(e);}
 L.flo=[Buffer.from(farCodes.map(v=>v&255))];L.fhi=[Buffer.from(farCodes.map(v=>v>>8))];const xb=Buffer.alloc(X.length*4);X.forEach((v,i)=>xb.writeUInt32LE(v,i*4));L.x=[xb];
 const lanes=LANES.map(k=>{const b=Buffer.concat(L[k]),p=ALIGNED.has(k)?(8-b.length%8)%8:0;return p?Buffer.concat([b,Buffer.alloc(p)]):b;});
 let json=Buffer.from(JSON.stringify({v:V4,filter:'q1',z:lanes.map(b=>b.length),chunks:head}),'utf8');const pad=(8-(json.length+8)%8)%8;if(pad)json=Buffer.concat([json,Buffer.alloc(pad,0x20)]);
 const pre=Buffer.alloc(8);pre.writeUInt32LE(MAGIC,0);pre.writeUInt32LE(json.length,4);return {buf:Buffer.concat([pre,json,...lanes]),lanes:Object.fromEntries(LANES.map((k,i)=>[k,lanes[i]])),json,stat};
}
/** What a v4 pack says about its chunks without decoding them: v3-like header entries (counts, types, sizes), the box and the sphere. */
function outline(buf,head){let at=8+buf.readUInt32LE(4);const L={};LANES.forEach((k,i)=>{L[k]=at;at+=head.z[i];});let b=0;const SIZE={position:3,normal:3,color:3};
 return head.chunks.map(c=>{const nv=c.u??c.n,a={};for(const k in c.a){const e=c.a[k];a[k]=Array.isArray(e)?{t:'f32',s:SIZE[k]??2,l:nv*(SIZE[k]??2)}:{t:e.t,s:e.s,l:e.l,...(e.n?{n:1}:{})};}
  let box=c.box,sphere=c.sphere;if(!box){const o=L.box+32*b++;box=[0,1,2,3,4,5].map(i=>buf.readFloatLE(o+i*4));sphere=[0,1,2].map(d=>(box[d]+box[d+3])*.5).concat(buf.readDoubleLE(o+24));}
  return {key:c.k,head:{key:c.k,count:c.n,a,...(c.u!==undefined?{r:{u:c.u}}:{}),x:c.x?{t:c.x[1]?'u32':'u16',l:c.x[0]}:null,...(c.draw?{draw:c.draw}:{}),...(c.groups?{groups:c.groups}:{}),sphere,box,...(c.m?{m:c.m}:{})},sphere,box};});}
/** Where the lanes of a v4 pack begin and end (for the gzip: scripts/island-gzip.cjs). */
function cutsOf(buf){const hl=buf.readUInt32LE(4);let o=8+hl;return [o,...JSON.parse(buf.subarray(8,8+hl).toString('utf8')).z.map(n=>o+=n)];}
module.exports={outline,cutsOf,idsOf,V4,LANES,recent,encodeV4};
