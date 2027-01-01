// THE STADIUM AT NIGHT (Dec 31 2026, only with the new island, fetched with face.ts): a football lit from inside, the landmark of the island from the sea.
// No light, pass, texture, material or draw: each corner of the bowl's outside carries how much it glows in the uv the shared paint already reads (machineNightGlow.ts: weight, flag), so it is 0 by day and at
// sunset and costs nothing a frame. Everything is a function of the PLACE (height, nearness to a gate), never of the piece: the near and the far pieces of one wall glow alike and nothing changes at 230 or 430 m.
//  - the black pentagons are the ball's windows: warm cream, each with its own light, a little less in the upper row; the seams stay dark, as on a paper lantern
//  - the white skin glows faintly from behind, most at the curtain's edge, nothing at the rim; its underside is lit
//  - the sea-green wall behind the struts is lit from the ground, more by the gates; the struts stand before it almost dark
// In the air: a haze over the open roof, a point at each floodlight (shoreAll/lampWays.ts addNightGlows), all in the island's one draw of glow spots.
import {s2Params,s2Gates,s2RoofMasts} from './layout';
import {stadiumBright} from '../../graphics/nightLight';
import type {Part} from './parts';
const OWN=1000,WARM=2000,cl=(v:number)=>Math.max(0,Math.min(1,v)),r2=(v:number)=>Math.round(v*100)/100;
export const FACE_NIGHT={/** the white skin: at the curtain's lowest edge, at the rim. Under 0 = dark from about 22 m on: a fall within one face, without a corner more */skin:[.44,-.17],skinH:[10,26.65],/** under the curtain's edge */under:.42,/** the sea-green wall: on the ground, 9 m up; the share of it far from any gate */wall:[2.1,.3],wallFar:.6,
 /** behind the curtain */behind:.5,strut:.07,/** the windows: lower and upper row, and how much they differ */pane:[2.1,1.3],vary:.22,/** the green line on the rim (was .15) */rim:.03} as const;
/** 0-1: how near a way in is (1 before it, gone some 30 m along the wall) */
let G:{x:number;z:number;r:number}[]|null=null;
export const gateGlow=(x:number,z:number):number=>{G??=s2Gates().map(g=>({x:g.x,z:g.z,r:g.id==='main'?19:14}));let k=0;for(const g of G)k=Math.max(k,Math.exp(-((x-g.x)**2+(z-g.z)**2)/(g.r*g.r)));return k;};
const TILE='#4f9f98',DEEP='#2c6f72',DADO='#22585c',SHELL='#fbf8f1',BALL='#22303a',BEVEL='#3a4c58',BRAND='#5fbf4e',OLD='#bdb39d';
/** How much one place of the outside glows, [weight, flag]; null = it keeps what it has. h: m over the plaza, ny: the face's own direction, id: the piece's. */
export function faceGlow(c:string,x:number,h:number,z:number,ny:number,id=''):[number,number]|null{const F=FACE_NIGHT,b=stadiumBright(),g=gateGlow(x,z),out=(w:number,f:number):[number,number]=>[r2(w*b),f];
 if(c===BRAND)return out(F.rim,OWN);
 if(c===TILE||c===DEEP||c===DADO||c===OLD){if(h>27.2)return null;const t=cl(h/9),k=F.wallFar+(1-F.wallFar)*g;return h>8.6&&c===TILE?out(F.behind*(1-.8*cl((h-8.7)/9))*(.75+.25*k),OWN):out((F.wall[0]+(F.wall[1]-F.wall[0])*Math.sqrt(t))*k*(c===OLD?.5:1),OWN);}
 if(c===BEVEL)return out(.2,WARM);
 if(c!==SHELL)return null;
 if(id==='strut')return out(F.strut*(1+g),WARM);
 if(ny<-.6)return h>7.5?out(F.under*(1+.35*g),WARM):null;
 if(h<8.7)return out(.06+.1*g,WARM);
 const t=cl((h-F.skinH[0])/(F.skinH[1]-F.skinH[0]));return h>27.3?out(.03,WARM):out(F.skin[0]+(F.skin[1]-F.skin[0])*t,WARM);}
/** The light in one pentagon: its height and its own number. */
export const paneNight=(h:number,i:number):[number,number]=>{const F=FACE_NIGHT,t=cl((h-12)/12);return [r2((F.pane[0]+(F.pane[1]-F.pane[0])*t)*(1-F.vary*((i*7)%5)/4)),WARM];};
/** mount.ts paint(): the marks of the outside's pieces, corner by corner, after all others. */
export function faceNight(p:Part,P:ArrayLike<number>,N:ArrayLike<number>,uv:Float32Array,outside:(x:number,z:number,nx:number,nz:number,deep:number)=>boolean){const q=p as {sh?:number[];id?:string;c:string;night?:readonly [number,number]},B=s2Params().baseY,old=q.c===OLD;
 if(!q.sh&&!old)return;
 if(q.c===BALL){if(q.night&&q.night[0]>0)for(let v=0;v<uv.length/2;v++)uv[v*2]=r2(uv[v*2]*stadiumBright());return;}
 for(let v=0;v+2<uv.length/2;v+=3){if(old){if(Math.abs(N[v*3+1])>.5)continue;const x=(P[v*3]+P[v*3+3]+P[v*3+6])/3,z=(P[v*3+2]+P[v*3+5]+P[v*3+8])/3;if(!outside(x,z,N[v*3],N[v*3+2],.2))continue;}
  for(let e=v;e<v+3;e++){const g=faceGlow(q.c,P[e*3],P[e*3+1]-B,P[e*3+2],N[v*3+1],q.id);if(g){uv[e*2]=g[0];uv[e*2+1]=g[0]!==0?g[1]:0;}}}}

/** Over the open roof and on the floodlight banks (lampWays.ts Glow). From the rooftop, the seats and the gates below the haze is gone (`from`). */
export function roofGlows(){const P=s2Params(),c=P.centre,top=P.baseY+P.outer.top,b=stadiumBright();return [{x:c.x,y:top+13,z:c.z,w:116,h:60,k:.42*b,core:0,from:105},...s2RoofMasts().map(m=>({x:m.hx,y:m.hy+1.6,z:m.hz,w:3.6,h:3.6,k:.62*b,core:1,from:40}))];}
/* No light of its own on the sea: strokes of gold off the beach with no lamp over them looked wrong (Khoa, Dec 31 2026: "why is there gold yellow reflection in the ocean?"). */
