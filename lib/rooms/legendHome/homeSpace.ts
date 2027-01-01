import {HOME} from './homeLayout';
/**
 * Nando's home: which place in the room is taken by something that is really drawn. PURE (numbers only). The builder (homeKit.ts) reports every piece it makes as a turned box; the plants and the cloths report theirs; all are
 * written once, while the room is built, into a grid of small cells: a cell holds one bit for each part of the house that reaches into it. The camera (homeCamera.ts) asks one cell per question, so it costs nothing to ask
 * often. So the eye keeps clear of what is DRAWN, not of a second list that somebody has to keep up to date.
 */
export const CELL_M=.125,CLEAR=.2;
const NX=Math.round(HOME.hw*2/CELL_M),NY=Math.ceil(HOME.ridge/CELL_M),NZ=Math.round(HOME.hd*2/CELL_M);
/** A turned box: its middle, its three half axes (x, y, z of each, in metres). */
export type Turned={c:readonly [number,number,number];a:readonly [number,number,number];b:readonly [number,number,number];d:readonly [number,number,number]};
export function createSpace(){
 const cells=new Uint16Array(NX*NY*NZ),near=new Uint16Array(NX*NY*NZ);
 const write=(into:Uint16Array,t:Turned,bit:number,grow:number)=>{
  const ax=[t.a,t.b,t.d].map(v=>{const l=Math.hypot(v[0],v[1],v[2])||1e-6;return {x:v[0]/l,y:v[1]/l,z:v[2]/l,h:l+grow};}),ext=(k:'x'|'y'|'z')=>ax.reduce((s,v)=>s+Math.abs(v[k])*v.h,0);
  const ex=ext('x'),ey=ext('y'),ez=ext('z'),i0=Math.max(0,Math.floor((t.c[0]-ex+HOME.hw)/CELL_M)),i1=Math.min(NX-1,Math.floor((t.c[0]+ex+HOME.hw)/CELL_M)),j0=Math.max(0,Math.floor((t.c[1]-ey)/CELL_M)),j1=Math.min(NY-1,Math.floor((t.c[1]+ey)/CELL_M)),k0=Math.max(0,Math.floor((t.c[2]-ez+HOME.hd)/CELL_M)),k1=Math.min(NZ-1,Math.floor((t.c[2]+ez+HOME.hd)/CELL_M));
  for(let j=j0;j<=j1;j++)for(let k=k0;k<=k1;k++)for(let i=i0;i<=i1;i++){const x=(i+.5)*CELL_M-HOME.hw-t.c[0],y=(j+.5)*CELL_M-t.c[1],z=(k+.5)*CELL_M-HOME.hd-t.c[2];let inside=true;for(const v of ax)if(Math.abs(x*v.x+y*v.y+z*v.z)>v.h){inside=false;break;}if(inside)into[(j*NZ+k)*NX+i]|=bit;}};
 const at=(from:Uint16Array,x:number,y:number,z:number)=>{const i=Math.floor((x+HOME.hw)/CELL_M),j=Math.floor(y/CELL_M),k=Math.floor((z+HOME.hd)/CELL_M);return i<0||j<0||k<0||i>=NX||j>=NY||k>=NZ?0:from[(j*NZ+k)*NX+i];};
 return {
  /** `bit`: 1 << the number of the part it belongs to; `wide`: how much more room than CLEAR it wants before the lens, metres. */
  add(t:Turned,bit:number,_picture?:boolean,wide=0){write(cells,t,bit,CELL_M*.5);write(near,t,bit,CLEAR+wide+CELL_M*.5);},
  /** Parts that reach into this place. */
  on:(x:number,y:number,z:number)=>at(cells,x,y,z),
  /** Parts nearer than CLEAR: no place for the eye. */
  by:(x:number,y:number,z:number)=>at(near,x,y,z)};}
export type Space=ReturnType<typeof createSpace>;
