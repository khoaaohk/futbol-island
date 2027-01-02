/**
 * One ready-made piece of the sea floor (80 x 80 m), as bytes: heights, what the ground is made of, and everything that stands on it.
 * Written by scripts/bake-under.cjs (place.ts), read by the game. No three.js.
 *
 *   head   u16: magic, steps n, things count, version | u32: bytes of the floor | u8 x 4: how many steps the neighbour in the west, east, north, south has
 *          where that one is coarser, else 0
 *   floor  (n+3)^2 heights in 2^-6 m under the water line (one row more on each side, so the light matches the next piece): each is written as
 *          what it differs from the slope its three neighbours give and from how that slope just bent, small numbers in one byte (a quarter of what plain heights take)
 *   ground 3 x (n+1)^2 bytes: all of rock, then all of reef, then all of shade (alike beside alike packs an eighth smaller); in memory the three of a corner stand together
 *   things 14 bytes each: kind, hue A, hue B, yaw | x, z u16 (piece / 65535) | y i16 cm | tilt x, tilt z i8 | scale, stretch u8
 * What grows on the reefs is not in the file: it grows from the ground's reef byte when the piece is read (gardens.ts), the same every time.
 */
import {PIECE,PIECE_X0,PIECE_Z0} from './seaRegions';
import {GARDEN,growAll,type Garden,type Stand} from './gardens';
import {KINDS} from './kinds';
import {dye,DYE,looksNear} from './looks';
export const MAGIC=0x5EA1,THING=14,SCALE_STEP=1/30,STRETCH_STEP=1/16;
export type Thing={kind:number;a:number;b:number;x:number;y:number;z:number;yaw:number;tx:number;tz:number;s:number;/** y scale over s */st:number};
export type Piece={i:number;j:number;n:number;/** Island x, z of its corner. */x0:number;z0:number;step:number;h:Uint16Array;ground:Uint8Array;things:DataView;count:number;bytes:number;
 /** Steps of the neighbour in the west, east, north, south where it is coarser than this piece (else 0), and where along that side our corners stand (slideOf). */near:Near;slid:Slid;/** The colours of every corner (looks.ts dye): worked out while the piece is read. */dye?:Uint8Array};
export type Near=readonly [number,number,number,number];export type Slid=readonly (Float64Array|null)[]|null;
/** Digs a way out of a piece; answers where things may still stand in it (island x, z), or null = it has nothing to do there. */
export type Carve=(p:Piece)=>((x:number,z:number)=>boolean)|null;
export const pieceId=(i:number,j:number)=>`${i}_${j}`;
const HEAD=16,FINE=16,VERSION=5;/* a step of the file = 16 of the 2^-10 m kept in memory */
/** What the neighbours before it say a height is: the slope they lie in, bent on as it bent there (`bent` = by how much each one missed that slope; written for the next ones by `missed`). */
const plane=(h:Uint16Array,m:number,k:number)=>h[k-1]+h[k-m]-h[k-m-1];
const guess=(h:Uint16Array,m:number,k:number,bent:Int32Array)=>{const c=k%m,r=k>=m;if(c&&r)return plane(h,m,k)+Math.round(((c>1?bent[k-1]:0)+(k>=2*m?bent[k-m]:0))/2);if(c)return c>1?2*h[k-1]-h[k-2]:h[k-1];return r?k>=2*m?2*h[k-m]-h[k-2*m]:h[k-m]:0;};
const missed=(h:Uint16Array,m:number,k:number,bent:Int32Array)=>{if(k%m&&k>=m)bent[k]=h[k]-plane(h,m,k);};
/**
 * A side that meets a coarser piece. Two pieces of different fineness drew two different lines there, up to half a metre apart: a step in the sand (Dec 25 2026). Now the
 * corners of the finer one stand on the neighbour's own corners, and evenly on the straight lines between them, so that both draw one and the same line. Never moved by more
 * than half a step along the side; the height in the file is the one at that very place. Answer: where each of the n+1 corners stands, in our steps.
 */
const slides=new Map<number,Float64Array>();
export function slideOf(n:number,c:number){const k=n*256+c;let s=slides.get(k);if(!s){s=new Float64Array(n+1);for(let q=0;q<c;q++){const a=Math.round(q*n/c),b=Math.round((q+1)*n/c);for(let i=a;i<=b;i++)s[i]=(q+(i-a)/(b-a))*n/c;}slides.set(k,s);}return s;}
export const slidOf=(n:number,near:Near):Slid=>near.some(c=>c>0)?near.map(c=>c?slideOf(n,c):null):null;
export function encodePiece(n:number,h:Uint16Array,ground:Uint8Array,things:readonly Thing[],near:Near=[0,0,0,0]):ArrayBuffer{
 const m=n+3,q=h.map(v=>Math.round(v/FINE)),bent=new Int32Array(m*m),f:number[]=[];for(let k=0;k<q.length;k++){const d=q[k]-guess(q,m,k,bent);missed(q,m,k,bent);let v=d<0?-2*d-1:2*d;while(v>127){f.push(v&127|128);v>>=7;}f.push(v);}
 const a=HEAD+f.length,b=a+ground.length,out=new ArrayBuffer(b+things.length*THING),v=new DataView(out);
 v.setUint16(0,MAGIC,true);v.setUint16(2,n,true);v.setUint16(4,things.length,true);v.setUint16(6,VERSION,true);v.setUint32(8,f.length,true);near.forEach((c,k)=>v.setUint8(12+k,c));
 new Uint8Array(out,HEAD,f.length).set(f);{const g=new Uint8Array(out,a,ground.length),c=ground.length/3;for(let k=0;k<c;k++){g[k]=ground[k*3];g[c+k]=ground[k*3+1];g[2*c+k]=ground[k*3+2];}}things.forEach((t,k)=>writeThing(v,b+k*THING,t));
 return out;}
function writeThing(v:DataView,o:number,t:Thing){const q=(x:number,l:number,u:number,/** steps this coarse pack better: places to 2 cm, turns to 6 degrees */e=1)=>Math.max(l,Math.min(u,Math.round(x/e)*e));
  v.setUint8(o,t.kind);v.setUint8(o+1,t.a);v.setUint8(o+2,t.b);v.setUint8(o+3,q(((t.yaw/6.283185)%1+1)%1*256,0,256,4)&255);v.setUint16(o+4,q(t.x/PIECE*65535,0,65535,16),true);v.setUint16(o+6,q(t.z/PIECE*65535,0,65535,16),true);
  v.setInt16(o+8,q(t.y*100,-32000,32000),true);v.setInt8(o+10,q(t.tx*90,-127,127,5));v.setInt8(o+11,q(t.tz*90,-127,127,5));v.setUint8(o+12,q(t.s/SCALE_STEP,1,255));v.setUint8(o+13,q(t.st/STRETCH_STEP,1,255));}
const together=(g:Uint8Array)=>{const o=new Uint8Array(g.length),c=g.length/3;for(let k=0,q=0;k<c;k++){o[q++]=g[k];o[q++]=g[c+k];o[q++]=g[2*c+k];}return o;};
/** Reads a piece, a step at a time: the floor, then what grows on it, row by row (nobody waits for a whole piece in one picture). */
export function* readPiece(i:number,j:number,buf:ArrayBuffer,/** digs the sea cave's way out of it, before anything is made of it (lib/cave/caveSea.ts carver) */carve?:Carve|null):Generator<void,Piece>{const v=new DataView(buf);if(buf.byteLength<HEAD||v.getUint16(0,true)!==MAGIC||v.getUint16(6,true)!==VERSION)throw new Error('under: not a sea piece '+i+'_'+j);
 let count=v.getUint16(4,true);const n=v.getUint16(2,true),near=[12,13,14,15].map(o=>v.getUint8(o)) as unknown as Near,m=n+3,f=new Uint8Array(buf,HEAD,v.getUint32(8,true)),h=new Uint16Array(m*m),g=(n+1)*(n+1)*3,a=HEAD+f.length;
 if(buf.byteLength!==a+g+count*THING)throw new Error('under: a sea piece is cut short '+i+'_'+j);
 const bent=new Int32Array(m*m);let at=0;for(let k=0;k<h.length;k++){let b=f[at++],d=b&127;for(let s=7;b>127;s+=7){b=f[at++];d|=(b&127)<<s;}h[k]=guess(h,m,k,bent)+(d&1?-(d+1)/2:d/2);missed(h,m,k,bent);}for(let k=0;k<h.length;k++)h[k]*=FINE;
 const p:Piece={i,j,n,x0:PIECE_X0+i*PIECE,z0:PIECE_Z0+j*PIECE,step:PIECE/n,h,ground:together(new Uint8Array(buf,a,g)),things:new DataView(buf,a+g),count,bytes:buf.byteLength,near,slid:slidOf(n,near)};const room=carve?.(p);if(room)count=p.count;yield;
 const t=p.things,lines:Garden[]=[],there:Stand[]=[];let kept=0;for(let k=0;k<count;k++){const o=k*THING;const x=t.getUint16(o+4,true)/65535*PIECE,z=t.getUint16(o+6,true)/65535*PIECE;if(t.getUint8(o)===GARDEN)lines.push({x:t.getUint16(o+4,true)/65535*PIECE,z:t.getUint16(o+6,true)/65535*PIECE,look:t.getUint8(o+1),seed:t.getUint8(o+3)});else{kept++;const id=KINDS[t.getUint8(o)];if(id.r>.4)there.push({x,z,r:id.r*t.getUint8(o+12)*SCALE_STEP});}}
 p.dye=yield* dyeing(p);yield;let grown=yield* growAll(p,lines,there);if(room)grown=grown.filter(q=>room(p.x0+q.x,p.z0+q.z));yield;
 if(grown.length||kept<count){const all=new Uint8Array((kept+grown.length)*THING),v=new DataView(all.buffer);let at=0;for(let k=0;k<count;k++)if(t.getUint8(k*THING)!==GARDEN){all.set(new Uint8Array(t.buffer,t.byteOffset+k*THING,THING),at);at+=THING;}/* by a side that lies on a coarser neighbour's line nothing sits deeper than elsewhere */const side=(x:number,z:number)=>near[0]&&x<8.2||near[1]&&PIECE-x<8.2||near[2]&&z<8.2||near[3]&&PIECE-z<8.2;for(const q of grown){if(side(q.x,q.z)){const f=depthIn(p,p.x0+q.x,p.z0+q.z),e=q.y+f;if(e<-.6&&e>-1.2)q.y=-f-.6;}writeThing(v,at,q);at+=THING;}p.things=v;p.count=kept+grown.length;}
 return p;}
/** The ground's colours, corner by corner, where each corner really stands; halfway between two corners of a coarser neighbour the mean of those two, as it is drawn over there. A few rows at a time. */
export function* dyeing(p:Piece):Generator<void,Uint8Array>{const n=p.n,w=n+1,o=new Uint8Array(w*w*DYE),near=looksNear(p.x0,p.z0,PIECE),/* how much the sand stands out here (a crest) or lies in (a trough): how it bends */bend=(i:number,j:number)=>Math.max(-1,Math.min(1,((depthOf(p,i+1,j)+depthOf(p,i-1,j)+depthOf(p,i,j+1)+depthOf(p,i,j-1))/4-depthOf(p,i,j))/(p.step*p.step)*11));for(let j=0;j<w;j++){if(j%12===11)yield;for(let i=0;i<w;i++)dye(near,p.x0+cornerX(p,i,j)*p.step,p.z0+cornerZ(p,i,j)*p.step,depthOf(p,i,j),o,(j*w+i)*DYE,bend(i,j));}
 if(p.slid)for(let k=0;k<4;k++)if(p.near[k])for(let t=1;t<n;t++)if(halfway(p,k,t)){const at=(q:number)=>(k===0?q*w:k===1?q*w+n:k===2?q:n*w+q)*DYE,b=at(t);for(let c=0;c<DYE;c++)o[b+c]=(o[at(t-1)+c]+o[at(t+1)+c])/2;}return o;}
/** All of it at once (tests, a floor made by hand). */
export const dyeOf=(p:Piece)=>{const w=dyeing(p);let r=w.next();while(!r.done)r=w.next();return r.value;};
/** All of it at once (tests, the bake, the first piece before anybody swims). */
export function decodePiece(i:number,j:number,buf:ArrayBuffer):Piece{const w=readPiece(i,j,buf);let r=w.next();while(!r.done)r=w.next();return r.value;}
export const depthOf=(p:Piece,ix:number,iz:number)=>p.h[(iz+1)*(p.n+3)+ix+1]/1024;
/** Where corner (ix, iz) of the floor is drawn, in steps from the piece's own corner: on the plain grid, but along a side with a coarser neighbour. */
export const cornerX=(p:Piece,ix:number,iz:number)=>p.slid&&(iz===0||iz===p.n)?p.slid[iz?3:2]?.[ix]??ix:ix;
export const cornerZ=(p:Piece,ix:number,iz:number)=>p.slid&&(ix===0||ix===p.n)?p.slid[ix?1:0]?.[iz]??iz:iz;
/** How much the depth changes along side `k` (west, east, north, south) over two steps at its corner t: what the coarser neighbour has there, so the light runs on over the side as well. */
export function alongSide(p:Piece,k:number,t:number){const n=p.n,c=p.near[k],d=(i:number)=>k===0?depthOf(p,0,i):k===1?depthOf(p,n,i):k===2?depthOf(p,i,0):depthOf(p,i,n),at=(q:number)=>Math.round(q*n/c),bend=(q:number)=>q<=0?d(1)-d(-1):q>=c?d(n+1)-d(n-1):(d(at(q+1))-d(at(q-1)))*c/n;
 let q=Math.min(c-1,Math.floor(t*c/n));while(at(q)>t)q--;while(at(q+1)<=t&&q<c-1)q++;const f=(t-at(q))/(at(q+1)-at(q));return bend(q)*(1-f)+(f?bend(q+1)*f:0);}
/** Does corner t of side `k` stand halfway between two corners of the coarser neighbour (and not on one)? There are never two between them: no piece is twice as fine as another. */
export function halfway(p:Piece,k:number,t:number){const n=p.n,c=p.near[k];if(!c)return false;const q=Math.round(t*c/n);return Math.round(q*n/c)!==t&&Math.round((q-1)*n/c)!==t&&Math.round((q+1)*n/c)!==t;}
/** The depth on side `k` as it is drawn, at a plain step t of it. */
export function sideDepth(p:Piece,k:number,t:number){const n=p.n,s=p.slid?.[k],d=(i:number)=>k===0?depthOf(p,0,i):k===1?depthOf(p,n,i):k===2?depthOf(p,i,0):depthOf(p,i,n);if(!s||t<=0||t>=n)return d(t);const a=s[t]>t?t-1:t,f=(t-s[a])/(s[a+1]-s[a]);return d(a)*(1-f)+(f?d(a+1)*f:0);}
/** Metres of water over the floor at an island point inside this piece. */
export function depthIn(p:Piece,x:number,z:number){const u=Math.max(0,Math.min(p.n-.0001,(x-p.x0)/p.step)),v=Math.max(0,Math.min(p.n-.0001,(z-p.z0)/p.step)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
 if(p.slid&&(i===0||j===0||i===p.n-1||j===p.n-1))return byTheSide(p,u,v,i,j);
 // the same two triangles the ground is drawn with
 const h00=depthOf(p,i,j),h11=depthOf(p,i+1,j+1);return a>b?h00+(depthOf(p,i+1,j)-h00)*a+(h11-depthOf(p,i+1,j))*b:h00+(depthOf(p,i,j+1)-h00)*b+(h11-depthOf(p,i,j+1))*a;}
/** The outermost row: its corners may stand askew, so the triangle is looked for (this square, or the one before or after it). */
function byTheSide(p:Piece,u:number,v:number,i:number,j:number){let best=-9,h=0;for(let q=0;q<5&&best<-1e-5;q++){const a=q===3?i-1:q===4?i+1:i,b=q===1?j-1:q===2?j+1:j;if(a<0||b<0||a>=p.n||b>=p.n)continue;
  const x0=cornerX(p,a,b),z0=cornerZ(p,a,b),x3=cornerX(p,a+1,b+1)-x0,z3=cornerZ(p,a+1,b+1)-z0;for(let s=0;s<2;s++){const c=a+1-s,d=b+s,x1=cornerX(p,c,d)-x0,z1=cornerZ(p,c,d)-z0,D=x1*z3-x3*z1,l=((u-x0)*z3-x3*(v-z0))/D,m=(x1*(v-z0)-(u-x0)*z1)/D,k=Math.min(l,m,1-l-m);if(k>best){best=k;h=depthOf(p,a,b)*(1-l-m)+depthOf(p,c,d)*l+depthOf(p,a+1,b+1)*m;}}}return h;}
