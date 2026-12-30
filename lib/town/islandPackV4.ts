/**
 * Island pack v4 (Dec 29 2026, lane SLIM): decoder of what scripts/island-pack-v4.cjs writes (the format is described there): the same lists as v3,
 * bit for bit (places in a picture within 2^-15 of it), three tenths less to download and a third less to unpack. No three import: the pack worker uses it. Loaded with the worker module (islandPackDecode.ts) or on the first v4 pack (islandPacks.ts decodePackSliced): not first-load code.
 * Nothing it returns looks into the pack's buffer: that goes (back to the pool) as soon as the pack is decoded. Tests: tests/pack-v4.cjs.
 * The loops are small functions of their own, not closures of the generator: a phone's engine makes those fast within the first pack.
 */
import {PrebuiltUnavailable,packWeld,decodeQ1Attr,expandRemap,type AttrCodec,type ChunkAttribute,type ElemType,type PackChunk,type SmallSection,type ViewArray} from './islandPacks';
import {gridHalves} from './islandPackSmall';

/** The lanes in the order of the file (island-pack-v4.cjs LANES). */
const RAW=0,X=1,BOX=2,FLO=3,RM=5,IC=6,ILO=7,PC=9,PX=10,PLO=13,NC=15,NS=16,NLO=17,CC=19,CH=20,CG=21,CS=22,CLO=23,GLO=25,UC=27,ULO=29,LANES=31;
/** The writer's numbers (island-pack-v4.cjs): octahedral steps, hues and greens kept, colour steps, the sun of the baked light. */
const OCT=511,HUES=32,GREENS=8,STEPS=16384,SUN=Math.sqrt(288*288+198*198),SX=-288/SUN,SZ=198/SUN,WARM=.12,COOL=.06,U='u16',Q='u32';
type Raw={t:ElemType;s:number;n?:number;o:number;l:number;q?:AttrCodec};
type Chunk4={k:string;n:number;u?:number;x?:[number,number];a:Record<string,number[]|Raw>;draw?:[number,number];groups?:PackChunk['groups'];box?:PackChunk['box'];sphere?:PackChunk['sphere'];m?:Record<string,unknown>};
type Ints=Int32Array;
/** The pack being read: bytes, one cursor a lane, the big numbers and how many of them are used. */
type Rd={b:Uint8Array;c:Ints;x:Uint32Array;i:number;id:string};
const bad=(r:{id:string},what:string):never=>{throw new PrebuiltUnavailable('integrity',r.id+' v4 '+what);};

/** Room for the numbers of one LIST of one chunk: packs are read at the same time (three lanes in a flight), so nothing in here is good any more after a
 *  `yield`. What a later list needs (K) belongs to the pack being read. Gone 20 s after the last pack. */
type Pad={n:number;ids:Ints;list:Ints;a:Ints;b:Ints;g:Ints;f:Float32Array};
let pad:Pad|null=null,timer:ReturnType<typeof setTimeout>|undefined;
function room(n:number):Pad{
 if(!pad||pad.n<n){const m=Math.max(n,24576);pad={n:m,ids:new Int32Array(m),list:new Int32Array(3*m+3),a:new Int32Array(m),b:new Int32Array(m),g:new Int32Array(m),f:new Float32Array(3*m)};}
 return pad;}
function letGo(){if(typeof setTimeout!=='function'||typeof clearTimeout!=='function')return;clearTimeout(timer);timer=setTimeout(()=>{pad=null;},20000);(timer as unknown as {unref?:()=>void}).unref?.();}

/** n numbers of a lane pair; `sum` = signed steps, added up; else signed ones as they are. */
function nums(r:Rd,lane:number,n:number,out:Ints,sum:boolean){
 const b=r.b,lo=r.c[lane],hi=r.c[lane+1];let p=0;
 for(let i=0;i<n;i++){let v=b[lo+i]|(b[hi+i]<<8);if(v===0xffff){v=r.x[r.i++];v=v%2?-(v+1)/2:v/2;}else v=(v>>>1)^-(v&1);out[i]=p=sum?p+v:v;}
 r.c[lane]=lo+n;r.c[lane+1]=hi+n;}
/** n vertices of a `recent` lane -> ids; returns how many different ones. The list grows at its end: the last one used is on top. */
function recent(r:Rd,lane:number,n:number,out:Ints,list:Ints):number{
 const b=r.b;let p=r.c[lane],f=r.c[FLO],g=r.c[FLO+1],top=0,nx=0,v=0;
 for(let i=0;i<n;i++){const c=b[p++];
  if(c===0)list[top++]=v=nx++;
  else if(c===255){let d=b[f++]|(b[g++]<<8);if(d===0xffff)d=r.x[r.i++];v=nx-d;if(!(v>=0&&d>0))bad(r,'far');list[top++]=v;}
  else{let q=top-c;if(q<0)bad(r,'recent');v=list[q];if(c>1){for(;++q<top;)list[q-1]=list[q];list[top-1]=v;}}
  out[i]=v;}
 r.c[lane]=p;r.c[FLO]=f;r.c[FLO+1]=g;return nx;}
/** The triangles: m entries, each a vertex below n. */
function indexOf(r:Rd,m:number,n:number,out:Uint16Array|Uint32Array,list:Ints){
 const b=r.b;let p=r.c[IC],lo=r.c[ILO],hi=r.c[ILO+1],top=0,nx=0,v=0;
 for(let i=0;i<m;i++){const c=b[p++];
  if(c===0)list[top++]=v=nx++;
  else if(c===255){let d=b[lo++]|(b[hi++]<<8);if(d===0xffff){d=r.x[r.i++];d=d%2?-(d+1)/2:d/2;}else d=(d>>>1)^-(d&1);v=nx+d;if(v>=nx)nx=v+1;list[top++]=v;}
  else{let q=top-c;if(q<0)bad(r,'index list');v=list[q];if(c>1){for(;++q<top;)list[q-1]=list[q];list[top-1]=v;}}
  if(!(v>=0&&v<n))bad(r,'index');out[i]=v;}
 r.c[IC]=p;r.c[ILO]=lo;r.c[ILO+1]=hi;}
/** One axis of u different places -> every third number of f. */
function axis(r:Rd,lane:number,u:number,b0:number,sc:number,f:Float32Array,d:number,list:Ints){
 const b=r.b;let p=r.c[lane],lo=r.c[PLO],hi=r.c[PLO+1],top=0,v=0;
 for(let i=0,o=d;i<u;i++,o+=3){const c=b[p++];
  if(c===0){let s=b[lo++]|(b[hi++]<<8);if(s===0xffff){s=r.x[r.i++];s=s%2?-(s+1)/2:s/2;}else s=(s>>>1)^-(s&1);v=top?list[top-1]+s:s;list[top++]=v;}
  else{let q=top-c;if(q<0)bad(r,'axis');v=list[q];if(c>1){for(;++q<top;)list[q-1]=list[q];list[top-1]=v;}}
  f[o]=(b0+v)*sc;}
 r.c[lane]=p;r.c[PLO]=lo;r.c[PLO+1]=hi;}
/** Row ids[i] of f -> row i of out, three numbers each. */
function rows3(ids:Ints,n:number,f:Float32Array,out:Float32Array){for(let i=0,o=0;i<n;i++,o+=3){const j=ids[i]*3;out[o]=f[j];out[o+1]=f[j+1];out[o+2]=f[j+2];}}
/** Per vertex the directions of its triangles added up (island-pack-v4.cjs sums: the same ones, in 32 bits) -> f. */
function sums(p:Float32Array,ix:Uint16Array|Uint32Array|null,nt:number,map:Ints|null,nv:number,f:Float32Array){
 f.fill(0,0,3*nv);
 for(let t=0;t+2<nt;t+=3){let a=ix?ix[t]:t,b=ix?ix[t+1]:t+1,c=ix?ix[t+2]:t+2;if(map){a=map[a];b=map[b];c=map[c];}a*=3;b*=3;c*=3;
  const ax=p[a],ay=p[a+1],az=p[a+2],ux=p[b]-ax,uy=p[b+1]-ay,uz=p[b+2]-az,vx=p[c]-ax,vy=p[c+1]-ay,vz=p[c+2]-az,x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  f[a]+=x;f[a+1]+=y;f[a+2]+=z;f[b]+=x;f[b+1]+=y;f[b+2]+=z;f[c]+=x;f[c+1]+=y;f[c+2]+=z;}}
/** (k - 511) / 511: one half of a normal's steps as a number of its square. */
const SQUARE=new Float64Array(2*OCT+1);for(let i=0;i<=2*OCT;i++)SQUARE[i]=(i-OCT)/OCT;
/** nv normals -> their steps in K (the colours ask for them) and the list itself: w = 8 bit numbers (as islandPackSmall.ts makes them) or o = floats.
 *  u = how many are written out; before = steps start from the vertex before, not from what the triangles say. */
function normals(r:Rd,nv:number,u:number,before:boolean,f:Float32Array,K:Ints,A:Ints,B:Ints,list:Ints,w:Uint32Array|null,o:Float32Array|null){
 nums(r,NLO,u,A,false);nums(r,NLO,u,B,false);const b=r.b;let p=r.c[NC],s=r.c[NS],j=0,top=0,last=-1,k=0;/* last = K of the one on top */
 for(let i=0,t=0;i<nv;i++,t+=3){const c=b[p++];let from=-1;
  if(c>2){let q=top-c+2;if(q<0)bad(r,'normal list');from=list[q];if(++q<top){for(;q<top;q++)list[q-1]=list[q];list[top-1]=from;last=K[from];}k=last;}
  else{let e=OCT,g=OCT;/* steps from the corner of the square: 0 to 1022 */
   if(before&&c!==1){if(i){e=k>>10;g=k&1023;}}
   else{const x=f[t],y=f[t+1],l=Math.abs(x)+Math.abs(y)+Math.abs(f[t+2]);
    if(l>0){let m=x/l,n=y/l;if(f[t+2]<0){const h=(1-Math.abs(n))*(m>=0?1:-1);n=(1-Math.abs(m))*(n>=0?1:-1);m=h;}e=m*OCT+OCT+.5|0;g=n*OCT+OCT+.5|0;}}
   if(c!==1){if(c){const d=b[s++],h=d/15|0;e+=h-7;g+=d-h*15-7;}else{if(j>=u)bad(r,'normals');e+=A[j];g+=B[j++];}if(e<0||g<0||e>2*OCT||g>2*OCT)bad(r,'normal');}
   k=e<<10|g;if(k===last)from=list[top-1];else{list[top++]=i;last=k;}}
  K[i]=k;
  if(from>=0){if(w)w[i]=w[from];else{const q=from*3;o![t]=o![q];o![t+1]=o![q+1];o![t+2]=o![q+2];}continue;}
  let x=SQUARE[k>>10],y=SQUARE[k&1023];const z=1-Math.abs(x)-Math.abs(y);if(z<0){const m=(1-Math.abs(y))*(x>=0?1:-1);y=(1-Math.abs(x))*(y>=0?1:-1);x=m;}
  const l=Math.sqrt(x*x+y*y+z*z)||1;
  if(w){const m=127/l;w[i]=(x*m+256.5|0)&255|((y*m+256.5|0)&255)<<8|((z*m+256.5|0)&255)<<16;}else{o![t]=x/l;o![t+1]=y/l;o![t+2]=z/l;}}
 if(j!==u)bad(r,'normals');r.c[NC]=p;r.c[NS]=s;}
/** u different colours -> their steps in A, G, B (island-pack-v4.cjs colours: the same sums). ids: which one a vertex has; K: the normals' steps or null. */
const hue=new Float64Array((HUES+1)*4),greens=new Int32Array(GREENS);
function colours(r:Rd,ids:Ints,nv:number,u:number,ng:number,nb:number,K:Ints|null,A:Ints,G:Ints,B:Ints,list:Ints){
 nums(r,GLO,ng,G,false);nums(r,CLO,nb,A,false);nums(r,CLO,nb,B,false);
 // the numbers lie at the front of the lists the colours go to: they move to the end first
 G.copyWithin(u-ng,0,ng);A.copyWithin(u-nb,0,nb);B.copyWithin(u-nb,0,nb);
 const y=r.b;let ph=r.c[CH],pg=r.c[CG],ps=r.c[CS],ig=u-ng,ib=u-nb,j=0,top=0,ngr=0,kr=1,kb=1,F=1,was=-1;
 for(let i=0;i<nv&&j<u;i++){if(ids[i]!==j)continue;
  if(K&&K[i]!==was){const k=was=K[i];let x=SQUARE[k>>10],v=SQUARE[k&1023];const z=1-Math.abs(x)-Math.abs(v);if(z<0){const m=(1-Math.abs(v))*(x>=0?1:-1);v=(1-Math.abs(x))*(v>=0?1:-1);x=m;}
   const l=Math.sqrt(x*x+v*v+z*z)||1,s=(x*SX+z*SZ)/l,h=v/l;if(s>0){kr=1+WARM*s;kb=1-WARM*s;}else{kr=1;kb=1-COOL*s;}F=h<-.5?.62:h>.7?1.03:1;}
  const h=y[ph++],c=y[pg++];let at=-1,q=0,g=0;if(h<HUES){q=top-h-1;if(q<0)bad(r,'hue');at=list[q];g=hue[at*4+3]*F+.5|0;}
  let e=0;if(c&&c<=GREENS){e=c-1;if(e>=ngr)bad(r,'green');g=greens[e];}else{if(c){if(ig>=u)bad(r,'greens');g+=G[ig++];}while(e<ngr&&greens[e]!==g)e++;if(e===ngr){if(ngr<GREENS)ngr++;else e--;}}
  for(;e>0;e--)greens[e]=greens[e-1];greens[0]=g;
  const d=y[ps++];let a=0,b=0;if(d===255){if(ib>=u)bad(r,'colours');a=A[ib];b=B[ib++];}else{const m=d/15|0;a=m-7;b=d-m*15-7;}
  const near=at>=0&&Math.abs(a)+Math.abs(b);
  if(at>=0){const f=hue[at*4+1]?g/hue[at*4+1]:1;a+=hue[at*4]*f*kr+.5|0;b+=hue[at*4+2]*f*kb+.5|0;}
  if(!(a>=0&&g>=0&&b>=0&&a<STEPS&&g<STEPS&&b<STEPS))bad(r,'colour');
  // the hue used moves up as this colour (its place is free), or this one is a new hue in the place of the oldest
  if(near!==false&&near<6+((a+b)>>9)){for(;++q<top;)list[q-1]=list[q];list[top-1]=at;}else{at=top<HUES?top:list[top-HUES];list[top++]=at;}
  hue[at*4]=a/kr;hue[at*4+1]=g;hue[at*4+2]=b/kb;hue[at*4+3]=g/F;
  A[j]=a;G[j]=g;B[j++]=b;}
 if(j!==u||ig!==u||ib!==u)bad(r,'colours');r.c[CH]=ph;r.c[CG]=pg;r.c[CS]=ps;}
function colours4(ids:Ints,n:number,a:Ints,g:Ints,b:Ints,w:Uint32Array,h:Uint16Array){for(let i=0,o=0;i<n;i++,o+=2){const j=ids[i];w[o]=h[a[j]]|h[g[j]]<<16;w[o+1]=h[b[j]];}}
function colours3(ids:Ints,n:number,a:Ints,g:Ints,b:Ints,o:Float32Array){for(let i=0;i<n;i++){const j=ids[i];o[i*3]=a[j]/4096;o[i*3+1]=g[j]/4096;o[i*3+2]=b[j]/4096;}}
function uvs(r:Rd,ids:Ints,n:number,u:number,uu:Ints,vv:Ints,su:number,sv:number,o:Float32Array){for(let i=0;i<n;i++){const j=ids[i];if(!(j>=0&&j<u))bad(r,'uv');o[2*i]=uu[j]*su;o[2*i+1]=vv[j]*sv;}}

export function* decodeV4(buffer:ArrayBuffer,head:{v:number;z?:number[];chunks:unknown[]},start:number,len:number,id:string):Generator<PackChunk|null>{
 const b=new Uint8Array(buffer,0,len),z=head.z??[],at=new Int32Array(LANES+1),chunks=head.chunks as Chunk4[],r:Rd={b,c:at,x:new Uint32Array(0),i:0,id};let end=start;
 if(z.length!==LANES||start%8)bad(r,'lanes');
 for(let i=0;i<LANES;i++){at[i]=end;if(!(z[i]>=0))bad(r,'lane');end+=z[i];}at[LANES]=end;if(end!==len||z[RAW]%8||z[X]%8||z[BOX]%8)bad(r,'length');
 r.c=at.slice();r.x=new Uint32Array(buffer,at[X],z[X]>>2);const bf=new Float32Array(buffer,at[BOX],z[BOX]>>2),bd=new Float64Array(buffer,at[BOX],z[BOX]>>3),raw=at[RAW];let bi=0,most=0;
 for(const c of chunks)most=Math.max(most,c.n,c.x?c.x[0]:0,...Object.values(c.a).map(a=>Array.isArray(a)?a[0]:0));
 const K=new Int32Array(most);/* the steps of a chunk's normals, for its colours */
 for(const c of chunks){
  const n=c.n,nv=c.u??n,attributes:Record<string,ChunkAttribute>={},{ids,list,a:A,b:B,g:G,f:F}=room(most);let map:Ints|null=null,index:PackChunk['index']=null,P:Float32Array|null=null,seen=false;
  if(c.u!==undefined){map=new Int32Array(n);if(recent(r,RM,n,map,list)!==nv)bad(r,'vertices');}
  if(c.x){const m=c.x[0],out=c.x[1]?new Uint32Array(m):new Uint16Array(m);indexOf(r,m,n,out,list);index={array:out,type:c.x[1]?Q:U};}
  const W=packWeld.on&&map,small=!!packWeld.v;
  for(const name in c.a){const a=c.a[name];let g:ChunkAttribute;
   if(!Array.isArray(a)){const sm=a.q&&packWeld.v?packWeld.v(b,raw,name,a as SmallSection,id):null;
    g=sm??{array:a.q?decodeQ1Attr(b,raw,a as Parameters<typeof decodeQ1Attr>[2],id):plain(buffer,a.t,raw+a.o,a.l,at[X]),type:a.t,itemSize:a.s,normalized:!!a.n};
   }else if(name==='position'){const [u,e]=a,out=P=new Float32Array(nv*3);if(recent(r,PC,nv,ids,list)!==u)bad(r,'places');
    for(let d=0;d<3;d++)axis(r,PX+d,u,a[2+d],2**-e,F,d,list);
    rows3(ids,nv,F,out);g={array:out,type:'f32',itemSize:3,normalized:false};
   }else if(name==='normal'){const o8=small?new Int8Array(nv*4):null,out=o8?null:new Float32Array(nv*3);
    if(P)sums(P,index?.array??null,index?index.array.length:n,map,nv,F);else F.fill(0,0,3*nv);
    normals(r,nv,a[0],!!a[1],F,K,A,B,list,o8?new Uint32Array(o8.buffer):null,out);seen=true;
    g=o8?{array:o8,type:'i8',itemSize:4,normalized:true}:{array:out!,type:'f32',itemSize:3,normalized:false};
   }else if(name==='color'){const [u,ng,nb]=a;if(!(ng<=u&&nb<=u)||recent(r,CC,nv,ids,list)!==u)bad(r,'colours');colours(r,ids,nv,u,ng,nb,seen?K:null,A,G,B,list);
    if(small){const out=new Uint16Array(nv*4);colours4(ids,nv,A,G,B,new Uint32Array(out.buffer),gridHalves(12));g={array:out,type:'f16',itemSize:3,normalized:false,step:4};}
    else{const out=new Float32Array(nv*3);colours3(ids,nv,A,G,B,out);g={array:out,type:'f32',itemSize:3,normalized:false};}
   }else{const [u,e0,e1]=a,out=new Float32Array(nv*2);nums(r,ULO,u,B,true);nums(r,ULO,u,A,true);nums(r,UC,nv,ids,true);uvs(r,ids,nv,u,A,B,2**-e0,2**-e1,out);g={array:out,type:'f32',itemSize:2,normalized:false};}
   if(map&&!W)g={...g,array:expandRemap(g.array,g.step??g.itemSize,map,nv,id)};
   attributes[name]=g;yield null;/* a place to give way: a list is done and nothing of the shared room is needed any more */}
  let box=c.box,sphere=c.sphere;
  if(!box||!sphere){const o=bi*8;if(o+8>bf.length)bad(r,'box');box=[bf[o],bf[o+1],bf[o+2],bf[o+3],bf[o+4],bf[o+5]];sphere=[(box[0]+box[3])*.5,(box[1]+box[4])*.5,(box[2]+box[5])*.5,bd[bi*4+3]];bi++;}
  yield {key:c.k,packId:id,count:n,attributes,index,drawRange:c.draw?{start:c.draw[0],count:c.draw[1]}:null,groups:c.groups??null,sphere,box,meta:c.m??null,w:W};}
 // every lane was read to its end, or the pack is not what its header says
 r.c[X]+=r.i*4;r.c[BOX]+=bi*32;for(let i=X;i<LANES;i++){const left=at[i+1]-r.c[i];if(left<0||left>(i<=BOX?7:0))bad(r,'lane '+i+' has '+left+' left');}
 letGo();
}
/** A plain section, copied: the pack's buffer must not live on for it. */
function plain(b:ArrayBuffer,t:ElemType,o:number,n:number,end:number):ViewArray{
 const K={f32:Float32Array,u32:Uint32Array,i32:Int32Array,f16:Uint16Array,u16:Uint16Array,i16:Int16Array,u8:Uint8Array,i8:Int8Array}[t];
 if(!K||o%4||o+n*K.BYTES_PER_ELEMENT>end)throw new PrebuiltUnavailable('integrity','v4 section '+t);return new K(b,o,n).slice();
}
