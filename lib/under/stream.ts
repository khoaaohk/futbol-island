/**
 * Which pieces of the sea floor are wanted now. Pure (no three.js, no DOM, no clock): the world tells it where you are and how fast you go,
 * it answers what to fetch (most urgent first) and what to forget, and how near the nearest hole in the floor is. The world closes its haze in
 * front of a hole, so you never see one (underWorld.ts).
 */
import {PIECE,PIECE_X0,PIECE_Z0} from './seaRegions';
/** Past what you see: `round` metres on every side, `lead` seconds of travel ahead (never more than `most` metres); forgotten `slack` metres further out. */
export const STREAM={round:24,lead:2.6,most:52,slack:46,/** Requests at the same time. */lanes:4,/** After a failure (s). */again:2.5} as const;
/** In front of something that is not here yet you come to rest: so far before it (m), so hard (m/s2); the answer may be so old (s). */
export const HALT={gap:8,pull:20,old:.1} as const;
/** How fast you may go on (999 = as you like): `d` metres to it, at speed `v`, of which `to` brings you nearer. */
export const slowFor=(d:number,v:number,to:number)=>{if(d<=0)return 0;if(to<=.05)return 999;const may=Math.sqrt(2*HALT.pull*Math.max(0,d-HALT.gap-v*HALT.old));return to>may?v*may/to:999;};
/** Which way that is meant: the way you go; at rest, where the nose would take you (else you would crawl on, a little each time it is asked). */
export const course=(vx:number,vz:number,yaw:number,back:boolean):readonly [number,number]=>{if(vx*vx+vz*vz>1)return[vx,vz];const k=back?-1:1;return[Math.sin(yaw)*k,Math.cos(yaw)*k];};
export type PieceKey=string;
export const keyOf=(i:number,j:number)=>i+'_'+j;
/** Metres from a point to the piece (0 = in it). */
export const toPiece=(i:number,j:number,x:number,z:number)=>Math.hypot(Math.max(0,Math.abs(PIECE_X0+(i+.5)*PIECE-x)-PIECE/2),Math.max(0,Math.abs(PIECE_Z0+(j+.5)*PIECE-z)-PIECE/2));
export type Want={ask:{i:number;j:number;key:PieceKey}[];drop:PieceKey[];/** Metres to the nearest piece that should be here and is not. */hole:number;/** How fast you may go on this way without running into one (999 = as you like). */most:number};
/** x, z island metres; vx, vz metres a second; `here` = pieces that are drawn; `coming` = asked for (also failed ones that wait). */
export function wanted(x:number,z:number,vx:number,vz:number,sight:number,exists:(i:number,j:number)=>boolean,here:{has(k:PieceKey):boolean;keys():Iterable<PieceKey>},coming:{has(k:PieceKey):boolean;readonly size:number}):Want{
 const v=Math.hypot(vx,vz),far=Math.min(STREAM.most,v*STREAM.lead),ux=v>.5?vx/v:0,uz=v>.5?vz/v:0,R=sight+STREAM.round,near=(i:number,j:number)=>Math.min(toPiece(i,j,x,z),toPiece(i,j,x+ux*far*.5,z+uz*far*.5),toPiece(i,j,x+ux*far,z+uz*far)),reach=Math.ceil((R+far)/PIECE),I=Math.floor((x-PIECE_X0)/PIECE),J=Math.floor((z-PIECE_Z0)/PIECE);
 const ask:{i:number;j:number;key:PieceKey;d:number}[]=[];let hole=999,most=999;
 for(let j=J-reach;j<=J+reach;j++)for(let i=I-reach;i<=I+reach;i++){if(!exists(i,j))continue;const key=keyOf(i,j);if(here.has(key))continue;const d=toPiece(i,j,x,z);if(d<hole)hole=d;{const a=PIECE_X0+i*PIECE,b=PIECE_Z0+j*PIECE,px=Math.max(a,Math.min(a+PIECE,x))-x,pz=Math.max(b,Math.min(b+PIECE,z))-z;most=Math.min(most,slowFor(d,v,d>0?(vx*px+vz*pz)/d:0));}if(coming.has(key))continue;const n=near(i,j);if(n<R)ask.push({i,j,key,d:d+n*.6});}
 ask.sort((a,b)=>a.d-b.d);const drop:PieceKey[]=[];for(const k of here.keys()){const [i,j]=k.split('_').map(Number);if(near(i,j)>R+STREAM.slack)drop.push(k);}
 return{ask:ask.slice(0,Math.max(0,STREAM.lanes-coming.size)).map(({i,j,key})=>({i,j,key})),drop,hole,most};}
