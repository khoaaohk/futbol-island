// Island pack v4 (Dec 29 2026, lane SLIM): the same chunks, written again for a smaller download. Input = chunks as pack v3 stores them (integer
// streams, scripts/island-pack-codec.cjs), so the whole bake before this step stays as it is; device decoder: lib/town/islandPackV4.ts
// (tests/pack-v4.cjs checks one against the other). Places, triangles, picture coordinates: the same values, bit for bit. Two things are rounded:
//  - colours: steps that are even to the eye (the square root in 1/724) instead of even in light: at most .2 of 255 on screen;
//  - normals: a corner whose normal is the one of its first triangle, to within one step of the 8 bit normal the phone keeps, is worked out there.
// FILE: 'FIP1' | u32 header bytes | header JSON | lanes. A LANE holds one kind of byte for all chunks of the pack, chunk after chunk (gzip sees like
// next to like); header `z` = the length of each. The decoder walks the chunks in order with one cursor a lane: nothing else needs an address.
//  numbers = u16 codes, low bytes in one lane, high bytes in the next; 0xFFFF = the number is the next u32 of lane `x`; signed ones zig-zag.
//  recent  = a byte a vertex: 0 the next new item, 1.. the place of its item in the list of the last 250 used (it moves to the front), 255 = further
//            back: the next number of lane `f` says how many items before the next new one. With a rule (normals) 1 = by the rule and the list starts at 2.
//  index   = a byte an entry: 0 the next new vertex, 1..16 one of the last 16 used, 255 = a number: its signed step from the next new one.
//  places  = the different ones, a byte an axis: 0 = a number follows (the step from the last value of this axis), 1..8 = one of its last 8 values.
//  colours = the different ones: a byte: which of the last 8 hues is nearest (8 none); green = the step from its green, red and blue = what its shade misses.
//  uv      = a palette in the order of v then u, in steps of 2^-e (exact, or 2^-14), and a number a vertex.
//  all else = its v3 section as it is, in lane `raw` (offsets from the lane's start).
const C=require('./island-pack-codec.cjs');
const V4=4,RECENT=250,NEAR=16,AXIS=8,HUES=8,SQ=724,MAGIC=0x31504946;
/** The order in the file. `x` and `box` hold u32 / f32 / f64, `raw` typed sections: those three come first, each on an 8 byte step. */
const LANES=['raw','x','box','flo','fhi','rm','ic','ilo','ihi','pc','px','py','pz','plo','phi','nc','nlo','nhi','cc','ch','clo','chi','glo','ghi','uclo','uchi','ulo','uhi'];
const ELEM={f32:4,u32:4,i32:4,f16:2,u16:2,i16:2,u8:1,i8:1},ALIGNED=new Set(['raw','x','box']);
const align4=n=>(n+3)&~3,zz=C.zz;
/** ids (0.. in the order of first use) -> bytes; `rule[i]` = found without being told. Returns the vertices that bring the new items. */
function recent(ids,n,out,x,rule){const list=new Int32Array(RECENT+1),first=[],S=rule?2:1;let len=0,nx=0;const push=v=>{list.copyWithin(1,0,Math.min(len,RECENT-1));list[0]=v;if(len<RECENT)len++;};
 for(let i=0;i<n;i++){if(rule&&rule[i]){out.push(1);continue;}const v=ids[i];if(v===nx){out.push(0);first.push(i);nx++;push(v);continue;}if(!(v<nx))throw new Error('v4: ids out of order');
  let q=-1;for(let k=0;k<len;k++)if(list[k]===v){q=k;break;}if(q>=0){out.push(q+S);list.copyWithin(1,0,q);list[0]=v;}else{out.push(255);x.push(nx-v);push(v);}}
 return first;}
/** Rows of integers -> an id each, in the order of first use among the vertices `rule` leaves. */
function idsOf(cols,n,rule){const m=new Map(),ids=new Int32Array(n);for(let i=0;i<n;i++){if(rule&&rule[i])continue;let k=cols[0][i];for(let c=1;c<cols.length;c++)k+=','+cols[c][i];let v=m.get(k);if(v===undefined)m.set(k,v=m.size);ids[i]=v;}return ids;}
/** The exact values of 10 bit octahedral normals as the device makes them. */
const oct=(qu,qv,bits)=>{const o=[0,0,0];C.octDecode(qu,qv,bits,o,0);return o;};
/** Per stored vertex the direction of the first triangle that uses it (0,0,0: none, or no area). The device does the same sums. */
function firstFaces(ix,map,pos,nv){const F=new Float64Array(nv*3),seen=new Uint8Array(nv);for(let t=0;t+2<ix.length;t+=3){const a=map?map[ix[t]]:ix[t],b=map?map[ix[t+1]]:ix[t+1],c=map?map[ix[t+2]]:ix[t+2];if(seen[a]&&seen[b]&&seen[c])continue;
  const A=a*3,B=b*3,D=c*3,ux=pos[B]-pos[A],uy=pos[B+1]-pos[A+1],uz=pos[B+2]-pos[A+2],vx=pos[D]-pos[A],vy=pos[D+1]-pos[A+1],vz=pos[D+2]-pos[A+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.sqrt(nx*nx+ny*ny+nz*nz);
  for(const v of [a,b,c])if(!seen[v]){seen[v]=1;if(l>0){F[v*3]=nx/l;F[v*3+1]=ny/l;F[v*3+2]=nz/l;}}}
 return F;}
/** chunks = [{key, head (v3 header entry), bin, lo (the offset its sections start at)}] -> {buf: the pack before gzip, lanes, json, stat}. */
function encodeV4(chunks,opts={}){
 const O={tol:1,colour:true,rule:true,uv:true,bits:9,...opts},L={},X=[],farCodes=[],far={push:v=>{if(v>=0xffff){X.push(v);v=0xffff;}farCodes.push(v);}};for(const k of LANES)L[k]=[];const head=[],stat={vertices:0,byRule:0,colours:[0,0]};let rawLen=0;
 const bytes=(k,b)=>L[k].push(Buffer.from(b)),nums=(k,vals,signed)=>{const n=vals.length,a=Buffer.alloc(n),b=Buffer.alloc(n);for(let i=0;i<n;i++){let z=signed?zz(vals[i]):vals[i];if(!(z>=0&&z<2**32))throw new Error('v4: number '+z);if(z>=0xffff){X.push(z);z=0xffff;}a[i]=z&255;b[i]=z>>8;}L[k+'lo'].push(a);L[k+'hi'].push(b);};
 const raw=b=>{const o=rawLen,p=align4(b.length)-b.length;L.raw.push(b);if(p)L.raw.push(Buffer.alloc(p));rawLen+=b.length+p;return o;};
 for(const c of chunks){const h=c.head,at=o=>c.bin.subarray(o-c.lo),n=h.count,nv=h.r?h.r.u:n,e={k:h.key,n};if(h.r)e.u=nv;
  const ints=(o,nc,m,signed)=>{const r=Array.from({length:nc},()=>new Float64Array(m));C.unpackStreams(at(o),0,nc,m,signed,(k,i,v)=>{r[k][i]=v;});return r;};
  /** a v3 attribute -> its integer columns, one row a stored vertex */
  const columns=a=>{const q=a.q,m=q.r?q.r.u:nv,nc=q.k==='g'?a.s:q.k==='o'?2:1,it=ints(a.o,nc,m,true);if(!q.r)return it;const d=ints(q.r.o,1,nv,false)[0],id=new Int32Array(nv);let j=0;for(let i=0;i<nv;i++)id[i]=d[i]?id[i-d[i]]:j++;return it.map(s=>Float64Array.from(id,k=>s[k]));};
  let map=null;if(h.r){const d=ints(h.r.o,1,n,false)[0];map=new Int32Array(n);let nx=0;for(let i=0;i<n;i++)map[i]=d[i]?nx-d[i]:nx++;const y=[];recent(map,n,y,far);bytes('rm',y);}
  let ix=null;if(h.x){const m=h.x.l,k=ELEM[h.x.t],b=at(h.x.o);ix=new Uint32Array(m);if(h.x.f==='d'){let p=0;for(let i=0;i<m;i++){let d=0;for(let j=0;j<k;j++)d+=b[j*m+i]*2**(8*j);p=k===2?(p+d)&0xffff:(p+d)%4294967296;ix[i]=p;}}else for(let i=0;i<m;i++)ix[i]=k===2?b.readUInt16LE(i*2):b.readUInt32LE(i*4);
   const list=[],y=Buffer.alloc(m),steps=[];let nx=0;for(let i=0;i<m;i++){const v=ix[i],q=v===nx?-1:list.indexOf(v);if(v===nx)nx++;else if(q>=0){y[i]=q+1;list.splice(q,1);}else{y[i]=255;steps.push(v-nx);if(v>nx)nx=v+1;}list.unshift(v);if(list.length>NEAR)list.pop();}
   bytes('ic',y);nums('i',steps,true);e.x=[m,h.x.t==='u32'?1:0];}
  e.a={};let pos=null;const names=Object.keys(h.a);for(const name of names.includes('position')?['position',...names.filter(k=>k!=='position')]:names){const a=h.a[name],q=a.q;e.a[name]=null;
   if(name==='position'&&q&&q.k==='g'&&a.s===3){const cols=columns(a),ids=idsOf(cols,nv),y=[],first=recent(ids,nv,y,far);bytes('pc',y);const lit=[];
     ['px','py','pz'].forEach((k,d)=>{const list=[],w=Buffer.alloc(first.length);first.forEach((i,j)=>{const v=cols[d][i],r=list.indexOf(v);if(r>=0){w[j]=r+1;list.splice(r,1);}else{lit.push(v-(list.length?list[0]:0));if(list.length>=AXIS)list.pop();}list.unshift(v);});bytes(k,w);});nums('p',lit,true);
     e.a[name]=[first.length,q.e,...q.b];pos=new Float64Array(nv*3);for(let i=0;i<nv;i++)for(let d=0;d<3;d++)pos[i*3+d]=(q.b[d]+cols[d][i])*2**-q.e;continue;}
   if(name==='normal'&&q&&q.k==='o'){let cols=columns(a),bits=q.bits;let rule=null;stat.vertices+=nv;
     if(O.rule&&pos&&(ix||n%3===0)){const F=firstFaces(ix||Uint32Array.from({length:n},(_,i)=>i),map,pos,nv),r8=v=>Math.round(v*127);rule=new Uint8Array(nv);for(let i=0;i<nv;i++){const o=oct(cols[0][i],cols[1][i],q.bits);let w=0;for(let d=0;d<3;d++)w=Math.max(w,Math.abs(r8(o[d])-r8(F[i*3+d])));if(w<=(o.some(v=>Math.abs(v)===1)?0:O.tol)/* a wall or a floor along an axis stays exact */&&(F[i*3]||F[i*3+1]||F[i*3+2])){rule[i]=1;stat.byRule++;}}}
     if(O.bits&&O.bits<bits){const u=new Float64Array(nv),v=new Float64Array(nv);for(let i=0;i<nv;i++){const o=oct(cols[0][i],cols[1][i],bits),r=C.octEncode(o[0],o[1],o[2],O.bits);u[i]=r[0];v[i]=r[1];}cols=[u,v];bits=O.bits;}
     const ids=idsOf(cols,nv,rule),y=[],first=recent(ids,nv,y,far,rule);bytes('nc',y);for(const s of cols){let p=0;nums('n',first.map(i=>{const d=s[i]-p;p=s[i];return d;}),true);}e.a[name]=[first.length,bits,rule?1:0];continue;}
   if(name==='color'&&O.colour&&q&&a.s===3&&(q.k==='g'||q.k==='p')){let cols=columns(a);if(q.k==='g')cols=cols.map((s,d)=>s.map(v=>(q.b[d]+v)*2**-q.e));else{const p=at(q.pl.o),s0=cols[0];cols=[0,1,2].map(d=>s0.map(v=>p.readFloatLE((v*3+d)*4)));}
     if(cols.every(s=>s.every(v=>v>=0&&v<30))){const K=cols.map(s=>s.map(v=>Math.round(Math.sqrt(v)*SQ))),ids=idsOf(K,nv),y=[],first=recent(ids,nv,y,far);bytes('cc',y);const H=[],w=Buffer.alloc(first.length),R=[],G=[],B=[];
      first.forEach((i,j)=>{const r=K[0][i],g=K[1][i],b=K[2][i];let best=-1,cost=1e18;for(let t=0;t<H.length;t++){const p=H[t],f=p[1]?g/p[1]:1,z=Math.abs(r-Math.round(p[0]*f))+Math.abs(b-Math.round(p[2]*f))+t*.6;if(z<cost){cost=z;best=t;}}
       if(best<0){w[j]=HUES;R.push(r);G.push(g);B.push(b);}else{const p=H[best],f=p[1]?g/p[1]:1,dr=r-Math.round(p[0]*f),db=b-Math.round(p[2]*f);w[j]=best;R.push(dr);G.push(g-p[1]);B.push(db);if(Math.abs(dr)+Math.abs(db)<4)H.splice(best,1);}
       if(H.length>=HUES)H.pop();H.unshift([r,g,b]);});
      bytes('ch',w);nums('g',G,true);nums('c',R,true);nums('c',B,true);e.a[name]=[first.length];stat.colours[0]+=q.r?q.r.u:nv;stat.colours[1]+=first.length;continue;}}
   if(/^uv\d*$/.test(name)&&O.uv&&q&&q.k==='p'&&a.s===2){const [s]=columns(a),p=at(q.pl.o),np=q.pl.l/2,val=[0,1].map(d=>Array.from({length:np},(_,i)=>p.readFloatLE((i*2+d)*4)));
     const ex=val.map(v=>{for(let g=0;g<=14;g++)if(v.every(x=>Number.isInteger(x*2**g)))return g;return 14;}),q2=val.map((v,d)=>v.map(x=>Math.round(x*2**ex[d])));
     if(q2.every(v=>v.every(x=>Math.abs(x)<2**31))){const m=new Map(),row=q2[0].map((u,i)=>{const k=u+','+q2[1][i];if(!m.has(k))m.set(k,[u,q2[1][i]]);return k;}),order=[...m.keys()].sort((x,y)=>m.get(x)[1]-m.get(y)[1]||m.get(x)[0]-m.get(y)[0]),rank=new Map(order.map((k,i)=>[k,i]));
      const step=d=>{let p=0;return order.map(k=>{const v=m.get(k)[d],s=v-p;p=v;return s;});},sv=step(1),su=step(0);if(sv.every(d=>Math.abs(d)<2**31)&&su.every(d=>Math.abs(d)<2**31)){nums('u',sv,true);nums('u',su,true);let z=0;nums('uc',Array.from(s,v=>{const r=rank.get(row[v]),d=r-z;z=r;return d;}),true);e.a[name]=[order.length,...ex];continue;}}}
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
module.exports={outline,cutsOf,idsOf,V4,RECENT,NEAR,AXIS,HUES,SQ,LANES,recent,firstFaces,encodeV4};
