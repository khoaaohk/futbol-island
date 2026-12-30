/**
 * Island pack v4 (Dec 29 2026, lane SLIM): decoder of what scripts/island-pack-v4.cjs writes (the format is described there): the same places,
 * triangles and picture coordinates as v3, bit for bit, a quarter less to download and a third less to unpack. No three import: the pack worker
 * uses it. Loaded with the worker module (islandPackDecode.ts) or on the first v4 pack (islandPacks.ts decodePackSliced): not first-load code.
 * Nothing it returns looks into the pack's buffer: that goes (back to the pool) as soon as the pack is decoded. Tests: tests/pack-v4.cjs.
 * The loops are small functions of their own, not closures of the generator: a phone's engine makes those fast within the first pack.
 */
import {PrebuiltUnavailable,packWeld,decodeQ1Attr,expandRemap,type AttrCodec,type ChunkAttribute,type ElemType,type PackChunk,type SmallSection,type ViewArray} from './islandPacks';
import {halfOf} from './islandPackSmall';

/** The lanes in the order of the file (island-pack-v4.cjs LANES). */
const RAW=0,X=1,BOX=2,FLO=3,RM=5,IC=6,ILO=7,PC=9,PX=10,PLO=13,NC=15,NLO=16,CC=18,CH=19,CLO=20,GLO=22,UC=24,ULO=26,LANES=28;
const HUES=8,SQ=724,U='u16',Q='u32';
type Raw={t:ElemType;s:number;n?:number;o:number;l:number;q?:AttrCodec};
type Chunk4={k:string;n:number;u?:number;x?:[number,number];a:Record<string,number[]|Raw>;draw?:[number,number];groups?:PackChunk['groups'];box?:PackChunk['box'];sphere?:PackChunk['sphere'];m?:Record<string,unknown>};
type Ints=Int32Array;
/** The pack being read: bytes, one cursor a lane, the big numbers and how many of them are used. */
type Rd={b:Uint8Array;c:Ints;x:Uint32Array;i:number;id:string};
const bad=(r:{id:string},what:string):never=>{throw new PrebuiltUnavailable('integrity',r.id+' v4 '+what);};

/** Room for the numbers of one chunk, used between two yields only; gone 20 s after the last pack. */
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
/** n vertices of a `recent` lane -> ids (-1 = by the rule); returns how many different ones. The list grows at its end: the last one used is on top. */
function recent(r:Rd,lane:number,n:number,rule:boolean,out:Ints,list:Ints):number{
 const b=r.b;let p=r.c[lane],f=r.c[FLO],g=r.c[FLO+1],top=0,nx=0,v=0;const S=rule?1:0;
 for(let i=0;i<n;i++){const c=b[p++];
  if(c===0)list[top++]=v=nx++;
  else if(c===1&&rule){out[i]=-1;continue;}
  else if(c===255){let d=b[f++]|(b[g++]<<8);if(d===0xffff)d=r.x[r.i++];v=nx-d;if(!(v>=0&&d>0))bad(r,'far');list[top++]=v;}
  else{let q=top-c+S;if(q<0)bad(r,'recent');v=list[q];for(;++q<top;)list[q-1]=list[q];list[top-1]=v;}
  out[i]=v;}
 r.c[lane]=p;r.c[FLO]=f;r.c[FLO+1]=g;return nx;}
/** The triangles: m entries, each a vertex below n. */
function indexOf(r:Rd,m:number,n:number,out:Uint16Array|Uint32Array,list:Ints){
 const b=r.b;let p=r.c[IC],lo=r.c[ILO],hi=r.c[ILO+1],top=0,nx=0,v=0;
 for(let i=0;i<m;i++){const c=b[p++];
  if(c===0)list[top++]=v=nx++;
  else if(c===255){let d=b[lo++]|(b[hi++]<<8);if(d===0xffff){d=r.x[r.i++];d=d%2?-(d+1)/2:d/2;}else d=(d>>>1)^-(d&1);v=nx+d;if(v>=nx)nx=v+1;list[top++]=v;}
  else{let q=top-c;if(q<0)bad(r,'index list');v=list[q];for(;++q<top;)list[q-1]=list[q];list[top-1]=v;}
  if(!(v>=0&&v<n))bad(r,'index');out[i]=v;}
 r.c[IC]=p;r.c[ILO]=lo;r.c[ILO+1]=hi;}
/** One axis of u different places -> every third number of f. */
function axis(r:Rd,lane:number,u:number,b0:number,sc:number,f:Float32Array,d:number,list:Ints){
 const b=r.b;let p=r.c[lane],lo=r.c[PLO],hi=r.c[PLO+1],top=0,v=0;
 for(let i=0,o=d;i<u;i++,o+=3){const c=b[p++];
  if(c===0){let s=b[lo++]|(b[hi++]<<8);if(s===0xffff){s=r.x[r.i++];s=s%2?-(s+1)/2:s/2;}else s=(s>>>1)^-(s&1);v=top?list[top-1]+s:s;list[top++]=v;}
  else{let q=top-c;if(q<0)bad(r,'axis');v=list[q];for(;++q<top;)list[q-1]=list[q];list[top-1]=v;}
  f[o]=(b0+v)*sc;}
 r.c[lane]=p;r.c[PLO]=lo;r.c[PLO+1]=hi;}
/** Row ids[i] of f -> row i of out, three numbers each. */
function rows3(ids:Ints,n:number,f:Float32Array,out:Float32Array){for(let i=0,o=0;i<n;i++,o+=3){const j=ids[i]*3;out[o]=f[j];out[o+1]=f[j+1];out[o+2]=f[j+2];}}
/** The 8 bit form of a direction of any length (Math.round of each number, in whole numbers: this runs for every flat corner). */
function pack8(x:number,y:number,z:number):number{const k=127/(Math.sqrt(x*x+y*y+z*z)||1);return ((x*k+256.5|0)&255)|((y*k+256.5|0)&255)<<8|((z*k+256.5|0)&255)<<16;}
/** u octahedral normals (a, b): compact ones into a, or floats into f. */
function octs(u:number,m:number,a:Ints,b:Ints,f:Float32Array|null){
 for(let i=0;i<u;i++){let x=a[i]/m,y=b[i]/m;const z=1-Math.abs(x)-Math.abs(y);if(z<0){const tx=(1-Math.abs(y))*(x>=0?1:-1),ty=(1-Math.abs(x))*(y>=0?1:-1);x=tx;y=ty;}
  if(f){const l=Math.sqrt(x*x+y*y+z*z)||1;f[i*3]=x/l;f[i*3+1]=y/l;f[i*3+2]=z/l;}else a[i]=pack8(x,y,z);}}
/** The vertices with id -1: each gets the direction of the first triangle that uses it (scripts/island-pack-v4.cjs firstFaces, the same sums). */
function faces(ids:Ints,p:Float32Array,ix:Uint16Array|Uint32Array|null,nt:number,map:Ints|null,w:Uint32Array|null,f:Float32Array|null){
 for(let t=0;t+2<nt;t+=3){let a=ix?ix[t]:t,b=ix?ix[t+1]:t+1,c=ix?ix[t+2]:t+2;if(map){a=map[a];b=map[b];c=map[c];}
  const da=ids[a]===-1,db=ids[b]===-1,dc=ids[c]===-1;if(!da&&!db&&!dc)continue;
  const A=a*3,B=b*3,C=c*3,ax=p[A],ay=p[A+1],az=p[A+2],ux=p[B]-ax,uy=p[B+1]-ay,uz=p[B+2]-az,vx=p[C]-ax,vy=p[C+1]-ay,vz=p[C+2]-az,x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  if(da)ids[a]=0;if(db)ids[b]=0;if(dc)ids[c]=0;
  if(w){const v=pack8(x,y,z);if(da)w[a]=v;if(db)w[b]=v;if(dc)w[c]=v;}
  else if(f){const l=Math.sqrt(x*x+y*y+z*z)||1;if(da){f[A]=x/l;f[A+1]=y/l;f[A+2]=z/l;}if(db){f[B]=x/l;f[B+1]=y/l;f[B+2]=z/l;}if(dc){f[C]=x/l;f[C+1]=y/l;f[C+2]=z/l;}}}}
/** u colours: a, g, b hold what their hue misses and get the steps themselves. h: rows of three, the last one used on top. */
function hues(r:Rd,u:number,a:Ints,g:Ints,b:Ints,h:Ints){
 const y=r.b;let p=r.c[CH],top=0;
 for(let i=0;i<u;i++){const c=y[p++];let r0=a[i],g0=g[i],b0=b[i];
  if(c<HUES){let q=top-3*c-3;if(q<0)bad(r,'hue');const pg=h[q+1],near=Math.abs(r0)+Math.abs(b0)<4;g0+=pg;const f=pg?g0/pg:1;r0+=Math.round(h[q]*f);b0+=Math.round(h[q+2]*f);
   if(near){for(;q+3<top;q++)h[q]=h[q+3];top-=3;}}
  if(!(r0>=0&&g0>=0&&b0>=0&&r0<4096&&g0<4096&&b0<4096))bad(r,'colour');
  h[top]=a[i]=r0;h[top+1]=g[i]=g0;h[top+2]=b[i]=b0;top+=3;}
 r.c[CH]=p;}
/** Half floats of the colour steps, (k / 724) squared. */
let halves:Uint16Array|undefined;
const halfTable=()=>{if(!halves){halves=new Uint16Array(4096);for(let k=0;k<4096;k++)halves[k]=halfOf((k/SQ)*(k/SQ));}return halves;};
function colours4(ids:Ints,n:number,a:Ints,g:Ints,b:Ints,w:Uint32Array,h:Uint16Array){for(let i=0,o=0;i<n;i++,o+=2){const j=ids[i];w[o]=h[a[j]]|h[g[j]]<<16;w[o+1]=h[b[j]];}}
function colours3(ids:Ints,n:number,a:Ints,g:Ints,b:Ints,o:Float32Array){for(let i=0;i<n;i++){const j=ids[i],x=a[j]/SQ,y=g[j]/SQ,z=b[j]/SQ;o[i*3]=x*x;o[i*3+1]=y*y;o[i*3+2]=z*z;}}
function uvs(r:Rd,ids:Ints,n:number,u:number,uu:Ints,vv:Ints,su:number,sv:number,o:Float32Array){for(let i=0;i<n;i++){const j=ids[i];if(!(j>=0&&j<u))bad(r,'uv');o[2*i]=uu[j]*su;o[2*i+1]=vv[j]*sv;}}

export function* decodeV4(buffer:ArrayBuffer,head:{v:number;z?:number[];chunks:unknown[]},start:number,len:number,id:string):Generator<PackChunk|null>{
 const b=new Uint8Array(buffer,0,len),z=head.z??[],at=new Int32Array(LANES+1),chunks=head.chunks as Chunk4[],r:Rd={b,c:at,x:new Uint32Array(0),i:0,id};let end=start;
 if(z.length!==LANES||start%8)bad(r,'lanes');
 for(let i=0;i<LANES;i++){at[i]=end;if(!(z[i]>=0))bad(r,'lane');end+=z[i];}at[LANES]=end;if(end!==len||z[RAW]%8||z[X]%8||z[BOX]%8)bad(r,'length');
 r.c=at.slice();r.x=new Uint32Array(buffer,at[X],z[X]>>2);const bf=new Float32Array(buffer,at[BOX],z[BOX]>>2),bd=new Float64Array(buffer,at[BOX],z[BOX]>>3),raw=at[RAW];let bi=0,most=0;
 for(const c of chunks)most=Math.max(most,c.n,c.x?c.x[0]:0,...Object.values(c.a).map(a=>Array.isArray(a)?a[0]:0));
 for(const c of chunks){
  const n=c.n,nv=c.u??n,attributes:Record<string,ChunkAttribute>={},{ids,list,a:A,b:B,g:G,f:F}=room(most);let map:Ints|null=null,index:PackChunk['index']=null,P:Float32Array|null=null;
  if(c.u!==undefined){map=new Int32Array(n);if(recent(r,RM,n,false,map,list)!==nv)bad(r,'vertices');}
  if(c.x){const m=c.x[0],out=c.x[1]?new Uint32Array(m):new Uint16Array(m);indexOf(r,m,n,out,list);index={array:out,type:c.x[1]?Q:U};}
  const W=packWeld.on&&map,small=!!packWeld.v;
  for(const name in c.a){const a=c.a[name];let g:ChunkAttribute;
   if(!Array.isArray(a)){const sm=a.q&&packWeld.v?packWeld.v(b,raw,name,a as SmallSection,id):null;
    g=sm??{array:a.q?decodeQ1Attr(b,raw,a as Parameters<typeof decodeQ1Attr>[2],id):plain(buffer,a.t,raw+a.o,a.l,at[X]),type:a.t,itemSize:a.s,normalized:!!a.n};
   }else if(name==='position'){const [u,e]=a,out=P=new Float32Array(nv*3);if(recent(r,PC,nv,false,ids,list)!==u)bad(r,'places');
    for(let d=0;d<3;d++)axis(r,PX+d,u,a[2+d],2**-e,F,d,list);
    rows3(ids,nv,F,out);g={array:out,type:'f32',itemSize:3,normalized:false};
   }else if(name==='normal'){const [u,bits,rule]=a;if(recent(r,NC,nv,!!rule,ids,list)!==u)bad(r,'normals');nums(r,NLO,u,A,true);nums(r,NLO,u,B,true);octs(u,(1<<(bits-1))-1,A,B,small?null:F);
    const o8=small?new Int8Array(nv*4):null,w=o8?new Uint32Array(o8.buffer):null,out=o8?null:new Float32Array(nv*3);
    if(w)for(let i=0;i<nv;i++){const j=ids[i];if(j>=0)w[i]=A[j];}else for(let i=0;i<nv;i++){const j=ids[i]*3;if(j>=0){out![i*3]=F[j];out![i*3+1]=F[j+1];out![i*3+2]=F[j+2];}}
    if(rule){if(!P)bad(r,'rule');faces(ids,P!,index?.array??null,index?index.array.length:n,map,w,out);}
    g=o8?{array:o8,type:'i8',itemSize:4,normalized:true}:{array:out!,type:'f32',itemSize:3,normalized:false};
   }else if(name==='color'){const u=a[0];if(recent(r,CC,nv,false,ids,list)!==u)bad(r,'colours');nums(r,GLO,u,G,false);nums(r,CLO,u,A,false);nums(r,CLO,u,B,false);hues(r,u,A,G,B,list);
    if(small){const out=new Uint16Array(nv*4);colours4(ids,nv,A,G,B,new Uint32Array(out.buffer),halfTable());g={array:out,type:'f16',itemSize:3,normalized:false,step:4};}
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
