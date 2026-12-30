/**
 * Pre-baked island shore field (lag_shore, Dec 3 2026, _recovery-nov20/SHORE-PREBAKE-DEC3.md). The island bake (scripts/bake-town.cjs)
 * runs lib/graphics/islandShore.ts's own steps on the baked shore planes and writes what they produce, LOSSLESS, so a phone downloads
 * the finished field instead of running 7 distance transforms + the strip build on its main thread:
 *   lat      the sea exposure on its own 8 m points (f32): the 2 m texture's A (half float bits) is worked out from it, bit for bit (exposureRows;
 *            the bake checks it).
 *            The texture's R is h16(coarse) and G / B the two value noises: rebuilt on the device by islandShore.ts (same code).
 *   coarse   the CPU 2 m drawn-waterline distance (f32), high2 the 2 m highest ground (f32): 2D-predicted in value, the residual
 *            in float bit patterns (zigzag), byte planes
 *   quads    1 bit per 1 m cell: a strip quad starts here. Replaying them in row order rebuilds the tiles, their vertex order and
 *            indices exactly as the bake made them (first-seen order, tile = 128 m square)
 *   lift shore vis beach   per-vertex f32 (tile order), predicted from the vertex's already-decoded grid neighbours in its tile;
 *            ymode: 0 = y is the strip's level, 1 = y = water + lift + 2 cm (the bake's expression), 2 = y in `yraw`; open: 1 bit
 *   v3 (Dec 29 2026, lane SLIM): a list whose numbers all sit on whole steps of 2^-8 / 2^-10 / 2^-12 m (the bake rounds them) is written as whole
 *            numbers ('i'; 'j' = guessed with the bend of the field): 0.49 -> 0.30 MB, the same values out, bit for bit. Others as before.
 * Positions' x / z are rebuilt from the cell (MIN + k + .5, the bake's own expression). A checksum over every decoded array must
 * match the header's or the device computes the field itself. Pure (no three, no DOM): the decoder is a list of steps
 * (islandShore.ts runShoreSliced), the encoder runs in Node.
 */
export type ShoreTileData={positions:Float32Array;lifts:Float32Array;shores:Float32Array;viss:Float32Array;opens:Float32Array;beaches:Float32Array;indices:Uint16Array|Uint32Array};
export type ShoreFieldData={tex:Uint16Array;coarse:Float32Array;high2:Float32Array;tiles:ShoreTileData[];/** the exposure on its 8 m points (islandShore.ts seaExposureSteps) */lat?:ShoreLattice};
export type ShoreLattice={v:Float32Array;w:number;h:number;cell:number};
/** What the file holds before islandShore.ts rebuilds the texture: `expo` = the texture's A channel (u16). */
export type ShoreFileParts={expo:Uint16Array;coarse:Float32Array;high2:Float32Array;tiles:ShoreTileData[]};
export type ShoreGrid={readonly MIN_X:number;readonly MIN_Z:number;readonly NX:number;readonly NZ:number;readonly TX:number;readonly TZ:number;readonly STEP:number;readonly TILE:number};
type Job={n:number;run:(a:number,b:number)=>void};type Step=()=>Job|void;
export const SHORE_FILE_V=3;
/** The strip's two y levels (islandShore.ts WATER_Y / STRIP_Y): ymode 0 / 1. */
export type ShoreLevels={water:number;strip:number;/** three's toHalfFloat (it cuts, it does not round) */half:(v:number)=>number};
const MAGIC=0x31464853;// 'SHF1'
/** a section: [offset, bytes] + for whole numbers how they were guessed ('i' / 'j'), their step 2^-e and the bytes a number. */
type Sec=[number,number,('i'|'j')?,number?,number?];
type Header={v:number;grid:number[];tiles:[number,number][];sec:Record<string,Sec>;sum:string;src?:string;lat?:[number,number,number]};

/** 32-bit hash over the bytes of typed arrays (4 bytes at a time; the tail byte-wise). Order matters. */
export function shoreHashInit(){return {h:0x811c9dc5>>>0,n:0};}
export function shoreHashBytes(s:{h:number;n:number},b:Uint8Array,from=0,to=b.length){let h=s.h;const w=Math.floor((to-from)/4),dv=new DataView(b.buffer,b.byteOffset+from,to-from);
 for(let i=0;i<w;i++){h=Math.imul(h^dv.getUint32(i*4,true),0x01000193);h^=h>>>15;}for(let i=w*4;i<to-from;i++)h=Math.imul(h^dv.getUint8(i),0x01000193);s.h=h>>>0;s.n+=to-from;}
const bytesOf=(a:ArrayBufferView)=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
/** The field's checksum (what the header carries): tex, coarse, high2, then every tile's arrays in order. */
export function shoreFieldSum(f:ShoreFieldData|ShoreFileParts):string{const s=shoreHashInit();for(const a of fieldArrays(f))shoreHashBytes(s,bytesOf(a));return s.h.toString(16)+':'+s.n;}
function fieldArrays(f:{tex?:Uint16Array;expo?:Uint16Array;coarse:Float32Array;high2:Float32Array;tiles:ShoreTileData[]}):ArrayBufferView[]{const out:ArrayBufferView[]=[(f.tex??f.expo)!,f.coarse,f.high2];for(const t of f.tiles)out.push(t.positions,t.lifts,t.shores,t.viss,t.opens,t.beaches,t.indices);return out;}

// ---- lossless transforms ----
const FB=new Float32Array(1),UB=new Int32Array(FB.buffer);
const bitsOf=(v:number)=>{FB[0]=v;return UB[0];},fromBits=(b:number)=>{UB[0]=b;return FB[0];};
const zz=(d:number)=>((d<<1)^(d>>31))>>>0,unzz=(u:number)=>(u>>>1)^-(u&1);
/** u32 residuals -> 4 byte planes / back. */
function planes4(r:Uint32Array):Uint8Array{const n=r.length,o=new Uint8Array(n*4);for(let i=0;i<n;i++){const d=r[i];o[i]=d&255;o[n+i]=(d>>>8)&255;o[2*n+i]=(d>>>16)&255;o[3*n+i]=d>>>24;}return o;}
const at4=(s:Uint8Array,n:number,i:number)=>(s[i]|s[n+i]<<8|s[2*n+i]<<16|s[3*n+i]<<24)>>>0;
/** 2D prediction on a w-wide grid (left + up - up-left; left / up alone on the first row / column). */
const pred2=(a:ArrayLike<number>,i:number,w:number)=>{const x=i%w;if(i<w)return x?a[i-1]:0;if(!x)return a[i-w];return a[i-1]+a[i-w]-a[i-w-1];};
function gridF32Enc(a:Float32Array,w:number):Uint8Array{const r=new Uint32Array(a.length);for(let i=0;i<a.length;i++)r[i]=zz((bitsOf(a[i])-bitsOf(pred2(a,i,w)))|0);return planes4(r);}
function gridF32DecSteps(src:Uint8Array,n:number,w:number,set:(a:Float32Array)=>void):Step[]{let a:Float32Array;if(src.length!==n*4)return [()=>{throw new Error('f32 size');}];
 return [()=>{const A=a=new Float32Array(n);return {n:Math.ceil(n/w),run:(r0,r1)=>{for(let i=r0*w,e=Math.min(n,r1*w);i<e;i++)A[i]=fromBits((bitsOf(pred2(A,i,w))+unzz(at4(src,n,i)))|0);}};},()=>{set(a);}];}
const bitsEnc=(a:ArrayLike<number>)=>{const out=new Uint8Array(Math.ceil(a.length/8));for(let i=0;i<a.length;i++)if(a[i])out[i>>3]|=1<<(i&7);return out;};
function gridU16Enc(a:Uint16Array,w:number):Uint8Array{const n=a.length,o=new Uint8Array(n*2);for(let i=0;i<n;i++){const d=(a[i]-pred2(a,i,w))&0xffff;o[i]=d&255;o[n+i]=d>>>8;}return o;}
// ---- whole numbers ----
const MODES=[8,10,12];
/** The coarsest step 2^-e all numbers sit on, or 0. */
const wholeStep=(lists:readonly Float32Array[]):number=>MODES.find(e=>lists.every(a=>{for(let i=0;i<a.length;i++){const q=a[i]*2**e;if(q!==Math.round(q)||!(Math.abs(q)<2**28)||Object.is(q,-0))return false;}return true;}))??0;
/** Residuals -> as many byte planes as the largest needs. */
function planesN(r:ArrayLike<number>):[Uint8Array,number]{const n=r.length;let m=0;for(let i=0;i<n;i++)if(r[i]>m)m=r[i];const k=m<256?1:m<65536?2:m<2**24?3:4,o=new Uint8Array(n*k);for(let i=0;i<n;i++)for(let j=0;j<k;j++)o[j*n+i]=Math.floor(r[i]/2**(8*j))&255;return [o,k];}
const atN=(s:Uint8Array,n:number,i:number,k:number)=>(s[i]|(k>1?s[n+i]<<8:0)|(k>2?s[2*n+i]<<16:0)|(k>3?s[3*n+i]<<24:0))>>>0;
/** Where a smooth field bends, it bends on: the plane's guess and a third of how far it missed at the three cells before (whole numbers). */
const predBend=(q:ArrayLike<number>,i:number,w:number)=>{const x=i%w,p=pred2(q,i,w);if(i<w)return p;let m=x>1?q[i-1]-q[i-2]-q[i-w-1]+q[i-w-2]:0;
 if(i>=2*w){if(x)m+=q[i-w]-q[i-w-1]-q[i-2*w]+q[i-2*w-1];if(x+1<w)m+=q[i-w+1]-q[i-w]-q[i-2*w+1]+q[i-2*w];}return p+Math.round(m/3);};
/** Whole numbers on a grid: 'i' the plane's guess, 'j' with the bend, whichever leaves less. */
function gridIntEnc(a:Float32Array,w:number,e:number):['i'|'j',[Uint8Array,number]]{const q=Float64Array.from(a,v=>v*2**e),r=new Float64Array(a.length),s=new Float64Array(a.length);let R=0,S=0;
 for(let i=0;i<a.length;i++){r[i]=zz(q[i]-pred2(q,i,w));s[i]=zz(q[i]-predBend(q,i,w));R+=Math.log2(1+r[i]);S+=Math.log2(1+s[i]);}return S<R?['j',planesN(s)]:['i',planesN(r)];}
function gridIntDecSteps(src:Uint8Array,n:number,w:number,s:Sec,set:(a:Float32Array)=>void):Step[]{const k=s[4]??0,f=2**-(s[3]??0),guess=s[2]==='j'?predBend:pred2;let a:Float32Array,q:Int32Array|null;if(!(k>=1&&k<=4)||src.length!==n*k)return [()=>{throw new Error('whole size');}];
 return [()=>{const A=a=new Float32Array(n),Q=q=new Int32Array(n);return {n:Math.ceil(n/w),run:(r0,r1)=>{for(let i=r0*w,e=Math.min(n,r1*w);i<e;i++)A[i]=(Q[i]=guess(Q,i,w)+unzz(atN(src,n,i,k)))*f;}};},()=>{q=null;set(a);}];}
/** Rows of the 2 m exposure (texel centres at 2i+1 m), bilinear from its lattice; `put` gets the number as a 32 bit float would hold it. One code for the build and the file. */
export function exposureRows(lat:ShoreLattice,tw:number,a:number,b:number,put:(i:number,v:number)=>void){const {v:L,w:gw,h:gh,cell}=lat,v=(i:number,j:number)=>{const q=L[j*gw+i];return Number.isNaN(q)?.6:q;};
 for(let y=a;y<b;y++)for(let x=0;x<tw;x++){const fx=(2*x+1)/cell,fz=(2*y+1)/cell,ix=Math.min(gw-2,Math.floor(fx)),iz=Math.min(gh-2,Math.floor(fz)),tx=fx-ix,ty=fz-iz;
  put(y*tw+x,Math.fround((v(ix,iz)*(1-tx)+v(ix+1,iz)*tx)*(1-ty)+(v(ix,iz+1)*(1-tx)+v(ix+1,iz+1)*tx)*ty));}}

/** Per-vertex prediction: the vertex's left / up / up-left grid neighbours in its tile, when already decoded (index below it). */
function vpred(v:ArrayLike<number>,o:number,i:number,k:number,nx:number,idxOf:(k:number)=>number){
 const l=idxOf(k-1),u=idxOf(k-nx),ul=idxOf(k-nx-1),L=l>=0&&l<i,U=u>=0&&u<i,UL=ul>=0&&ul<i;
 if(L&&U&&UL)return v[o+l]+v[o+u]-v[o+ul];if(L)return v[o+l];if(U)return v[o+u];return i?v[o+i-1]:0;}

/** Node (the bake): the file bytes for `f` (+ `quads`, the strip's replay key from islandShore.ts shoreStepsFromPlanes({quads:true})). */
/** `old`: the file as v2 wrote it (32 bit floats, the exposure itself), for pages from before v3 (scripts/island-lists.cjs). */
export function encodeShoreField(f:ShoreFieldData,quads:Uint8Array,g:ShoreGrid,lv:ShoreLevels,src='',old=false):Uint8Array{
 const n2=g.TX*g.TZ,expo=new Uint16Array(n2);for(let i=0;i<n2;i++)expo[i]=f.tex[i*4+3];
 const verts=f.tiles.reduce((s,t)=>s+t.lifts.length,0),res:Record<string,Uint32Array>={lift:new Uint32Array(verts),shore:new Uint32Array(verts),vis:new Uint32Array(verts),beach:new Uint32Array(verts)};
 const ymode=new Uint8Array(verts),yraw:number[]=[],opens=new Uint8Array(verts);let o=0;
 const stepOf=old?()=>0:wholeStep,step={lift:stepOf(f.tiles.map(t=>t.lifts)),shore:stepOf(f.tiles.map(t=>t.shores)),vis:stepOf(f.tiles.map(t=>t.viss)),beach:stepOf(f.tiles.map(t=>t.beaches))};
 for(const t of f.tiles){const m=t.lifts.length,ks=new Int32Array(m),look=new Map<number,number>();
  for(let i=0;i<m;i++){const k=Math.round(t.positions[i*3+2]-.5-g.MIN_Z)*g.NX+Math.round(t.positions[i*3]-.5-g.MIN_X);ks[i]=k;look.set(k,i);}
  const idxOf=(k:number)=>look.get(k)??-1;
  for(const [name,arr] of [['lift',t.lifts],['shore',t.shores],['vis',t.viss],['beach',t.beaches]] as const){const e=step[name];if(e){const q=Float64Array.from(arr,v=>v*2**e);for(let i=0;i<m;i++)res[name][o+i]=zz(q[i]-vpred(q,0,i,ks[i],g.NX,idxOf));}else for(let i=0;i<m;i++)res[name][o+i]=zz((bitsOf(arr[i])-bitsOf(vpred(arr,0,i,ks[i],g.NX,idxOf)))|0);}
  for(let i=0;i<m;i++){const y=t.positions[i*3+1];opens[o+i]=t.opens[i];ymode[o+i]=y===Math.fround(lv.strip)?0:y===Math.fround(lv.water+t.lifts[i]+.02)?1:(yraw.push(y),2);}
  o+=m;}
 const lat=f.lat;if(!lat)throw new Error('shore: no points of the exposure');if(!old)exposureRows(lat,g.TX,0,g.TZ,(i,v)=>{if(lv.half(v)!==expo[i])throw new Error('shore: the exposure is not its points');});
 const how:Record<string,['i'|'j',number,number]>={},secs:[string,Uint8Array][]=[];const put=(k:string,mode:'i'|'j',e:number,[b,n]:[Uint8Array,number])=>{how[k]=[mode,e,n];secs.push([k,b]);};
 secs.push(old?['expo',gridU16Enc(expo,g.TX)]:['lat',gridF32Enc(Float32Array.from(lat.v,v=>Number.isNaN(v)?.6:v),lat.w)]);
 for(const [k,a] of [['coarse',f.coarse],['high2',f.high2]] as const){const e=stepOf([a]);if(e){const [m,b]=gridIntEnc(a,g.TX,e);put(k,m,e,b);}else secs.push([k,gridF32Enc(a,g.TX)]);}
 secs.push(['quads',bitsEnc(quads)]);for(const k of ['lift','shore','vis','beach'] as const)if(step[k])put(k,'i',step[k],planesN(res[k]));else secs.push([k,planes4(res[k])]);
 secs.push(['ymode',ymode],['yraw',new Uint8Array(Float32Array.from(yraw).buffer)],['open',bitsEnc(opens)]);
 const sec:Record<string,Sec>={};let off=0;for(const [k,b] of secs){sec[k]=[off,b.length,...(how[k]??[])] as Sec;off+=Math.ceil(b.length/4)*4;}
 const head:Header={v:old?2:SHORE_FILE_V,grid:[g.MIN_X,g.MIN_Z,g.NX,g.NZ,g.TX,g.TZ,g.STEP,g.TILE],tiles:f.tiles.map(t=>[t.lifts.length,t.indices.length]),sec,sum:shoreFieldSum({expo,coarse:f.coarse,high2:f.high2,tiles:f.tiles}),src,...(old?{}:{lat:[lat.w,lat.h,lat.cell]})};
 const hj=new TextEncoder().encode(JSON.stringify(head)),hp=Math.ceil(hj.length/4)*4,out=new Uint8Array(8+hp+off),dv=new DataView(out.buffer);
 dv.setUint32(0,MAGIC,true);dv.setUint32(4,hj.length,true);out.set(hj,8);for(const [k,b] of secs)out.set(b,8+hp+sec[k][0]);
 return out;
}
/** The file's header (src: what it was made from), or null. */
export function shoreFileHeader(b:Uint8Array):Header|null{try{const dv=new DataView(b.buffer,b.byteOffset,b.byteLength);if(b.length<8||dv.getUint32(0,true)!==MAGIC)return null;const n=dv.getUint32(4,true);return JSON.parse(new TextDecoder().decode(b.subarray(8,8+n))) as Header;}catch{return null;}}

/** Device: decode `b` in steps; `set(parts)` at the end (islandShore.ts rebuilds the texture from them). A bad file throws (in a step):
 *  the caller falls back to computing. */
export function decodeShoreSteps(b:Uint8Array,g:ShoreGrid,lv:ShoreLevels,set:(f:ShoreFileParts)=>void):Step[]{
 try{return decodeSteps(b,g,lv,set);}catch(e){return [()=>{throw e;}];}
}
function decodeSteps(b:Uint8Array,g:ShoreGrid,lv:ShoreLevels,set:(f:ShoreFileParts)=>void):Step[]{
 const head=shoreFileHeader(b),want=[g.MIN_X,g.MIN_Z,g.NX,g.NZ,g.TX,g.TZ,g.STEP,g.TILE];
 if(!head||head.v!==SHORE_FILE_V)return [()=>{throw new Error('header');}];
 if(!Array.isArray(head.grid)||head.grid.length!==want.length||head.grid.some((v,i)=>v!==want[i]))return [()=>{throw new Error('grid');}];
 const base=8+Math.ceil(new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(4,true)/4)*4,verts=head.tiles.reduce((s,t)=>s+t[0],0),n2=g.TX*g.TZ;
 const S=(k:string)=>{const s=head.sec[k];if(!s||base+s[0]+s[1]>b.length)throw new Error('section '+k);return b.subarray(base+s[0],base+s[0]+s[1]);};
 let expo:Uint16Array,coarse:Float32Array,high2:Float32Array;
 type Acc={x0:number;z0:number;look:Int32Array;ks:number[];idx:number[]};let accs:Acc[]=[],tiles:ShoreTileData[]=[];
 const hs=shoreHashInit(),TL=g.TILE,W=TL+2,grid=(k:string,n:number,w:number,to:(a:Float32Array)=>void)=>head.sec[k]?.[2]?gridIntDecSteps(S(k),n,w,head.sec[k],to):gridF32DecSteps(S(k),n,w,to);
 const LT=head.lat!;let lat:ShoreLattice;/* none or a wrong one: the size or the sum below refuses the file */
 return [
  ...gridF32DecSteps(S('lat'),LT[0]*LT[1],LT[0],a=>{lat={v:a,w:LT[0],h:LT[1],cell:LT[2]};}),()=>{const E=expo=new Uint16Array(n2);return {n:g.TZ,run:(a:number,c:number)=>exposureRows(lat,g.TX,a,c,(i,v)=>{E[i]=lv.half(v);})};},
  ...grid('coarse',n2,g.TX,a=>{coarse=a;}),
  ...grid('high2',n2,g.TX,a=>{high2=a;}),
  // the strip: replay the quads in row order (tile = 128 m square, vertices in first-seen order, 6 indices a quad: the bake's order)
  ()=>{const q=S('quads');if(q.length!==Math.ceil(g.NX*g.NZ/8))throw new Error('quads');const keyed=new Map<number,number>();accs=[];
   return {n:g.NZ-1,run:(z0,z1)=>{for(let z=z0;z<z1;z++)for(let x=0;x<g.NX-1;x++){const c0=z*g.NX+x;if(!(q[c0>>3]&(1<<(c0&7))))continue;
    const key=Math.floor(x/TL)*1000+Math.floor(z/TL);let ti=keyed.get(key);
    if(ti===undefined){ti=accs.length;keyed.set(key,ti);accs.push({x0:Math.floor(x/TL)*TL,z0:Math.floor(z/TL)*TL,look:new Int32Array(W*W).fill(-1),ks:[],idx:[]});}
    const A=accs[ti];
    const v=(k:number)=>{const kx=k%g.NX,kz=(k-kx)/g.NX,l=(kz-A.z0)*W+(kx-A.x0);let i=A.look[l];if(i<0){i=A.ks.length;A.look[l]=i;A.ks.push(k);}return i;};
    const a=v(c0),bb=v(c0+1),c=v(c0+g.NX),d=v(c0+g.NX+1);A.idx.push(a,c,bb,bb,c,d);}}};},
  ()=>{if(accs.length!==head.tiles.length)throw new Error('tiles '+accs.length+'/'+head.tiles.length);let off=0;
   const offs=accs.map((A,i)=>{if(A.ks.length!==head.tiles[i][0]||A.idx.length!==head.tiles[i][1])throw new Error('tile '+i);const o=off;off+=A.ks.length;return o;});
   if(off!==verts)throw new Error('verts');tiles=new Array(accs.length);
   const R={lift:S('lift'),shore:S('shore'),vis:S('vis'),beach:S('beach')},ym=S('ymode'),yr=S('yraw'),op=S('open');
   for(const k in R)if(R[k as keyof typeof R].length!==verts*(head.sec[k][4]??4))throw new Error('stream '+k);if(ym.length!==verts||yr.length%4)throw new Error('ymode');
   const yraw=new Float32Array(yr.slice().buffer);let yi=0;
   return {n:accs.length,run:(a,c)=>{for(let t=a;t<c;t++){const A=accs[t],m=A.ks.length,o=offs[t],pos=new Float32Array(m*3),opens=new Float32Array(m);
    const idxOf=(k:number)=>{const kx=k%g.NX,kz=(k-kx)/g.NX,lx=kx-A.x0,lz=kz-A.z0;return lx<0||lz<0||lx>=W||lz>=W?-1:A.look[lz*W+lx];};
    const out:Record<'lift'|'shore'|'vis'|'beach',Float32Array>={lift:new Float32Array(m),shore:new Float32Array(m),vis:new Float32Array(m),beach:new Float32Array(m)};
    for(const name of ['lift','shore','vis','beach'] as const){const arr=out[name],src=R[name],w=head.sec[name];if(w[2]==='i'){const q=new Int32Array(m),k=w[4]!,f=2**-w[3]!;for(let i=0;i<m;i++)arr[i]=(q[i]=vpred(q,0,i,A.ks[i],g.NX,idxOf)+unzz(atN(src,verts,o+i,k)))*f;}else for(let i=0;i<m;i++)arr[i]=fromBits((bitsOf(vpred(arr,0,i,A.ks[i],g.NX,idxOf))+unzz(at4(src,verts,o+i)))|0);}
    for(let i=0;i<m;i++){const k=A.ks[i],kx=k%g.NX,kz=(k-kx)/g.NX,j=o+i,md=ym[j];pos[i*3]=g.MIN_X+kx+.5;pos[i*3+1]=md===0?lv.strip:md===1?lv.water+out.lift[i]+.02:yraw[yi++];pos[i*3+2]=g.MIN_Z+kz+.5;opens[i]=op[j>>3]&(1<<(j&7))?1:0;}
    const idx=A.idx;let big=false;for(let i=idx.length-1;i>=0;--i)if(idx[i]>=65535){big=true;break;}
    tiles[t]={positions:pos,lifts:out.lift,shores:out.shore,viss:out.vis,opens,beaches:out.beach,indices:big?Uint32Array.from(idx):Uint16Array.from(idx)};
    accs[t]=null as unknown as Acc;}}};},
  // checksum over everything decoded, in pieces of 256 KB
  ()=>{const arrs=fieldArrays({expo,coarse,high2,tiles}).map(bytesOf),CH=1<<18,parts:[number,number,number][]=[];arrs.forEach((a,i)=>{for(let o=0;o<a.length;o+=CH)parts.push([i,o,Math.min(a.length,o+CH)]);});
   return {n:parts.length,run:(a,c)=>{for(let p=a;p<c;p++){const [i,o,e]=parts[p];shoreHashBytes(hs,arrs[i],o,e);}}};},
  ()=>{const sum=hs.h.toString(16)+':'+hs.n;if(sum!==head.sum)throw new Error('sum');set({expo,coarse,high2,tiles});}];
}
