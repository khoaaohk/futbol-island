/**
 * One ready-made piece of the sea floor (80 x 80 m), as bytes: heights, what the ground is made of, and everything that stands on it.
 * Written by scripts/bake-under.cjs (place.ts), read by the game. No three.js.
 *
 *   head   u16: magic, steps n, things count, version
 *   floor  (n+3)^2 heights, u16, 2^-10 m under the water line (one row more on each side, so the light matches the next piece)
 *   ground (n+1)^2 x 3 bytes: rock, growth, shade
 *   things 14 bytes each: kind, hue A, hue B, yaw | x, z u16 (piece / 65535) | y i16 cm | tilt x, tilt z i8 | scale, stretch u8
 */
import {PIECE,PIECE_X0,PIECE_Z0} from './seaRegions';
import {GARDEN,growGarden} from './gardens';
export const MAGIC=0x5EA1,THING=14,SCALE_STEP=1/30,STRETCH_STEP=1/16;
export type Thing={kind:number;a:number;b:number;x:number;y:number;z:number;yaw:number;tx:number;tz:number;s:number;/** y scale over s */st:number};
export type Piece={i:number;j:number;n:number;/** Island x, z of its corner. */x0:number;z0:number;step:number;h:Uint16Array;ground:Uint8Array;things:DataView;count:number;bytes:number};
export const pieceId=(i:number,j:number)=>`${i}_${j}`;
export function encodePiece(n:number,h:Uint16Array,ground:Uint8Array,things:readonly Thing[]):ArrayBuffer{
 const a=8+h.length*2,b=a+ground.length,out=new ArrayBuffer(b+things.length*THING),v=new DataView(out);
 v.setUint16(0,MAGIC,true);v.setUint16(2,n,true);v.setUint16(4,things.length,true);v.setUint16(6,2,true);
 for(let i=0;i<h.length;i++)v.setUint16(8+i*2,h[i],true);new Uint8Array(out,a,ground.length).set(ground);
 things.forEach((t,k)=>writeThing(v,b+k*THING,t));
 return out;}
function writeThing(v:DataView,o:number,t:Thing){const q=(x:number,l:number,u:number,/** steps this coarse pack better: places to 2 cm, turns to 6 degrees */e=1)=>Math.max(l,Math.min(u,Math.round(x/e)*e));
  v.setUint8(o,t.kind);v.setUint8(o+1,t.a);v.setUint8(o+2,t.b);v.setUint8(o+3,q(((t.yaw/6.283185)%1+1)%1*256,0,256,4)&255);v.setUint16(o+4,q(t.x/PIECE*65535,0,65535,16),true);v.setUint16(o+6,q(t.z/PIECE*65535,0,65535,16),true);
  v.setInt16(o+8,q(t.y*100,-32000,32000),true);v.setInt8(o+10,q(t.tx*90,-127,127,5));v.setInt8(o+11,q(t.tz*90,-127,127,5));v.setUint8(o+12,q(t.s/SCALE_STEP,1,255));v.setUint8(o+13,q(t.st/STRETCH_STEP,1,255));}
export function decodePiece(i:number,j:number,buf:ArrayBuffer):Piece{
 const v=new DataView(buf);if(buf.byteLength<8||v.getUint16(0,true)!==MAGIC||v.getUint16(6,true)!==2)throw new Error('under: not a sea piece '+i+'_'+j);
 const n=v.getUint16(2,true),count=v.getUint16(4,true),m=(n+3)*(n+3),h=new Uint16Array(buf.slice(8,8+m*2)),g=(n+1)*(n+1)*3,a=8+m*2;
 if(buf.byteLength!==a+g+count*THING)throw new Error('under: a sea piece is cut short '+i+'_'+j);
 const p:Piece={i,j,n,x0:PIECE_X0+i*PIECE,z0:PIECE_Z0+j*PIECE,step:PIECE/n,h,ground:new Uint8Array(buf,a,g),things:new DataView(buf,a+g),count,bytes:buf.byteLength};
 // the gardens grow from their one line each
 const t=p.things,grown:Thing[]=[];let kept=0;for(let k=0;k<count;k++){const o=k*THING;if(t.getUint8(o)!==GARDEN){kept++;continue;}for(const q of growGarden({x:t.getUint16(o+4,true)/65535*PIECE,z:t.getUint16(o+6,true)/65535*PIECE,look:t.getUint8(o+1),seed:t.getUint8(o+3)},(x,z)=>depthIn(p,p.x0+x,p.z0+z)))grown.push(q);}
 if(grown.length||kept<count){const all=new Uint8Array((kept+grown.length)*THING),v=new DataView(all.buffer);let at=0;for(let k=0;k<count;k++)if(t.getUint8(k*THING)!==GARDEN){all.set(new Uint8Array(buf,a+g+k*THING,THING),at);at+=THING;}for(const q of grown){writeThing(v,at,q);at+=THING;}p.things=v;p.count=kept+grown.length;}
 return p;}
export const depthOf=(p:Piece,ix:number,iz:number)=>p.h[(iz+1)*(p.n+3)+ix+1]/1024;
/** Metres of water over the floor at an island point inside this piece. */
export function depthIn(p:Piece,x:number,z:number){const u=Math.max(0,Math.min(p.n-.0001,(x-p.x0)/p.step)),v=Math.max(0,Math.min(p.n-.0001,(z-p.z0)/p.step)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
 // the same two triangles the ground is drawn with
 const h00=depthOf(p,i,j),h11=depthOf(p,i+1,j+1);return a>b?h00+(depthOf(p,i+1,j)-h00)*a+(h11-depthOf(p,i+1,j))*b:h00+(depthOf(p,i,j+1)-h00)*b+(h11-depthOf(p,i,j+1))*a;}
