/**
 * lag_vfmt (Dec 27 2026, ON; `&lag_vfmt=0` = before): the island's pieces keep their normals and colours in compact lists. A pack
 * stores them small (10 bit octahedral normals, a palette or a 2^-13 grid of colours) and the decoder wrote both as three 32 bit
 * floats: 24 of a vertex's 44 bytes, 56 MB for the whole island, uploaded again with every tile that comes back during a flight.
 *  - normal: 4 x Int8, normalized (the 4th is spare): at most 0.38 degrees from the pack's own value (itself within 0.3 of the built
 *    one); walls and floors along an axis are exact. 12 -> 4 bytes.
 *  - colour: 3 half floats and a spare: 1 part in 2048 of the value (under 0.1 of 255 on screen), also above 1: the baked light lifts
 *    some tops to 1.74, which a 0..1 format would clamp. 12 -> 8 bytes. An attribute of three (not four) numbers on an 8 byte step
 *    (`step`; islandPacksThree.ts makes it an InterleavedBuffer with this one attribute), because three builds another program for a
 *    colour with four.
 * Every vertex starts on a 4 byte step: Metal cannot read a 6 byte one, ANGLE would keep a second, converted copy of the list.
 * The sections are decoded straight into these lists (no floats in between): the same streams and rules as islandPacks.ts decodeQ1Attr.
 * No three import: the pack worker uses it. Checked against the float decoder on every pack: tests/pack-small.cjs.
 */
import {streams,readStream,intLane,spread,itemsOf,type ChunkAttribute,type PackChunk,type SmallSection} from './islandPacks';
const F=new Float32Array(1),I=new Uint32Array(F.buffer);
/** The nearest half float of v (0 <= v < 65504), as its 16 bits. */
export function halfOf(v:number):number{F[0]=v;const x=I[0];return x<0x38800000?Math.round(F[0]*16777216):((x>>>13)-0x1c000)+((x>>>12)&1);}
/** The half floats of the first GRID steps of a colour grid (steps of 2^-e; the baked light ends at 1.74 = 14,254 steps of 2^-13): a look-up instead of a conversion for each corner. */
const GRID=16384,grids=new Map<number,Uint16Array>();
export function gridHalves(e:number):Uint16Array{let h=grids.get(e);if(!h){h=new Uint16Array(GRID);const sc=2**-e;for(let i=0;i<GRID;i++)h[i]=halfOf(i*sc);grids.set(e,h);}return h;}
/** The number behind 16 half float bits (positive ones: what halfOf makes). */
export const ofHalf=(h:number):number=>{const e=h>>>10;return e?(1024+(h&1023))*2**(e-25):(h&1023)*2**-24;};
/** packWeld.v: a normal / colour section in its compact form, or null (decodeQ1Attr then makes floats): another attribute, another
 *  codec, a colour below 0, and the leftovers pack (few vertices, its readers expect floats). */
export function decodeSmall(u8:Uint8Array,start:number,name:string,a:SmallSection,id:string):ChunkAttribute|null{
 const q=a.q,all=a.l/3;if(a.s!==3||id==='leftovers')return null;const n=itemsOf(q,all,id),z=all-n;/* pack v3: the different items go to the end first, `spread` puts them back */
 if(name==='normal'&&q.k==='o'){
  const st=streams(u8,start+a.o,2,n,q.x,id),t=intLane(n),t2=intLane(n,true),m=(1<<(q.bits-1))-1,o=new Int8Array(all*4),w=new Uint32Array(o.buffer);readStream(st,true,t,id);readStream(st,true,t2,id);
  let la=NaN,lb=NaN,v=0;// the corners of a flat face follow each other: the same direction is worked out once
  for(let i=0;i<n;i++){const a1=t[i],b1=t2[i];
   if(a1!==la||b1!==lb){la=a1;lb=b1;let x=a1/m,y=b1/m;const z=1-Math.abs(x)-Math.abs(y);
    if(z<0){const tx=(1-Math.abs(y))*(x>=0?1:-1),ty=(1-Math.abs(x))*(y>=0?1:-1);x=tx;y=ty;}
    const k=127/(Math.sqrt(x*x+y*y+z*z)||1);v=(Math.round(x*k)&255)|(Math.round(y*k)&255)<<8|(Math.round(z*k)&255)<<16;}
   w[z+i]=v;}
  if(q.r)spread(u8,start,q.r,w,1,all,id);
  return {array:o,type:'i8',itemSize:4,normalized:true};}
 if(name!=='color')return null;
 if(q.k==='p'&&!q.r){
  if(q.pl.o%4||q.pl.o<0||start+q.pl.o+q.pl.l*4>u8.length)return null;// decodeQ1Attr says what is wrong
  const pal=new Float32Array(u8.buffer,u8.byteOffset+start+q.pl.o,q.pl.l),h=new Uint16Array(pal.length),np=pal.length/3;for(let i=0;i<pal.length;i++){if(!(pal[i]>=0&&pal[i]<65504))return null;h[i]=halfOf(pal[i]);}
  const t=intLane(n),o=new Uint16Array(n*4),w=new Uint32Array(o.buffer);readStream(streams(u8,start+a.o,1,n,q.x,id),true,t,id);
  for(let i=0,p=0;i<n;i++,p+=2){const v=t[i];if(!(v>=0&&v<np))return null;const f=v*3;w[p]=h[f]|h[f+1]<<16;w[p+1]=h[f+2];}
  return {array:o,type:'f16',itemSize:3,normalized:false,step:4};}
 if(q.k==='g'){
  const st=streams(u8,start+a.o,3,n,q.x,id),sc=2**-q.e,t=intLane(n),o=new Uint16Array(all*4),H=gridHalves(q.e);
  for(let c=0;c<3;c++){readStream(st,true,t,id);const b=q.b[c];for(let i=0,p=z*4+c;i<n;i++,p+=4){const g=b+t[i];if(g>=0&&g<GRID){o[p]=H[g];continue;}const v=g*sc;if(!(v>=0&&v<65504))return null;o[p]=halfOf(v);}}
  if(q.r)spread(u8,start,q.r,new Uint32Array(o.buffer),2,all,id);
  return {array:o,type:'f16',itemSize:3,normalized:false,step:4};}
 return null;
}
/** packWeld.u: a piece for a reader of plain floats (the fishing backdrop's own copy, the arcade neon's colour rewrite). */
export function plainChunk(c:PackChunk):PackChunk{
 const attributes:PackChunk['attributes']={};let any=false;
 for(const k in c.attributes){const a=c.attributes[k],s=a.array;attributes[k]=a;
  if(k==='normal'&&a.type==='i8'&&a.itemSize===4){const n=s.length/4,o=new Float32Array(n*3);for(let i=0,p=0,q=0;i<n;i++,p+=3,q+=4){const l=Math.sqrt(s[q]*s[q]+s[q+1]*s[q+1]+s[q+2]*s[q+2])||1;o[p]=s[q]/l;o[p+1]=s[q+1]/l;o[p+2]=s[q+2]/l;}attributes[k]={array:o,type:'f32',itemSize:3,normalized:false};any=true;}
  else if(a.step){const n=s.length/a.step,o=new Float32Array(n*3);for(let i=0,p=0,q=0;i<n;i++,p+=3,q+=4)for(let j=0;j<3;j++)o[p+j]=ofHalf(s[q+j]);attributes[k]={array:o,type:'f32',itemSize:3,normalized:false};any=true;}}
 return any?{...c,attributes}:c;
}
