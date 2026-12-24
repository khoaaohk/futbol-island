/**
 * The round map of the sea: its data, and how it is painted. No DOM and no three.js here (seaMapView.ts puts it on the screen), so the island
 * can use the same for the whole sea: one picture a piece of the floor (80 m), painted once when the piece is there, then only moved.
 * Depth in clear blue steps, sand at the shore, the reef gardens and rock in their own tone, a fine line at each step (the slope).
 */
import {depthOf,type Piece} from './tile';
import {BOW,GLOW,GOAL,STERN,VENTS} from './stretch';
/** From this depth (m) on: this colour. */
export const DEPTH_STEPS:readonly (readonly [number,string])[]=[[0,'#f2dfae'],[.35,'#d5f3e6'],[1.8,'#a5e4e6'],[4,'#70cbe0'],[8,'#46a9d3'],[13,'#2f83bb'],[18,'#26629d'],[23,'#214a80']];
export const REEF_TONE='#f6a98c',ROCK_TONE='#8f8fb8';
const hex=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)) as [number,number,number],STEPS=DEPTH_STEPS.map(([d,c])=>({d,c:hex(c)})),REEF=hex(REEF_TONE),ROCK=hex(ROCK_TONE);
export const stepOf=(depth:number)=>{let i=0;while(i<STEPS.length-1&&depth>=STEPS[i+1].d)i++;return i;};
export type MapPicture={w:number;h:number;data:Uint8ClampedArray};
/** Rock and growth without their small grain: gardens, not crumbs. */
function blurred(p:Piece){const w=p.n+1,rock=new Float32Array(w*w),grow=new Float32Array(w*w),R=Math.max(1,Math.round(1.6/p.step)),t=[new Float32Array(w*w),new Float32Array(w*w)];for(let j=0;j<w;j++)for(let i=0;i<w;i++)for(let c=0;c<2;c++){let s=0;for(let q=-R;q<=R;q++)s+=p.ground[(j*w+Math.max(0,Math.min(p.n,i+q)))*3+c];t[c][j*w+i]=s/255/(R*2+1);}
 for(let j=0;j<w;j++)for(let i=0;i<w;i++)for(let c=0;c<2;c++){let s=0;for(let q=-R;q<=R;q++)s+=t[c][Math.max(0,Math.min(p.n,j+q))*w+i];(c?grow:rock)[j*w+i]=s/(R*2+1);}return{rock,grow};}
/** One piece from above, north up. `px` = picture points a metre. */
export function paintPiece(p:Piece,size:number,px=2):MapPicture{const n=Math.round(size*px),data=new Uint8ClampedArray(n*n*4),row=(j:number,o:Float32Array)=>{const v=Math.min(p.n-.001,(j+.5)/n*p.n),b=Math.floor(v),f=v-b;for(let i=0;i<n;i++){const u=Math.min(p.n-.001,(i+.5)/n*p.n),a=Math.floor(u),e=u-a;o[i]=(depthOf(p,a,b)*(1-e)+depthOf(p,a+1,b)*e)*(1-f)+(depthOf(p,a,b+1)*(1-e)+depthOf(p,a+1,b+1)*e)*f;}return o;};
 let here=row(0,new Float32Array(n)),below=new Float32Array(n);const w=p.n+1,soft=blurred(p);
 for(let j=0;j<n;j++){if(j<n-1)row(j+1,below);const gj=Math.min(p.n,Math.round((j+.5)/n*p.n));
  for(let i=0;i<n;i++){const d=here[i],s=stepOf(d),k=(j*n+i)*4,g=gj*w+Math.min(p.n,Math.round((i+.5)/n*p.n));let [r,q,b]=STEPS[s].c;
   if(s>0){const rock=Math.max(0,Math.min(1,(soft.rock[g]-.45)*5))*.4,grow=Math.max(0,Math.min(1,(soft.grow[g]-.36)*7))*.62;r+=(ROCK[0]-r)*rock;q+=(ROCK[1]-q)*rock;b+=(ROCK[2]-b)*rock;r+=(REEF[0]-r)*grow;q+=(REEF[1]-q)*grow;b+=(REEF[2]-b)*grow;}
   // the edge of a step: a fine darker line
   if(i<n-1&&stepOf(here[i+1])!==s||j<n-1&&stepOf(below[i])!==s){r*=.80;q*=.84;b*=.88;}
   data[k]=r;data[k+1]=q;data[k+2]=b;data[k+3]=255;}
  const t=here;here=below;below=t;}
 return{w:n,h:n,data};}
/** Everything with a place on the map: what always stands there, and what changes (`next` = where to go now, `found` = shown by the sonar). */
export type SeaMark={id:string;kind:'wreck'|'glow'|'goal'|'vent'|'ball'|'deep'|'find'|'flag';x:number;z:number;/** Stays at the rim when it is further away. */edge?:boolean;found?:boolean};
/** Local metres, as everything in stretch.ts. */
export const SEA_PLACES_MARKED:readonly SeaMark[]=[{id:'bow',kind:'wreck',x:BOW.x,z:BOW.z},{id:'stern',kind:'wreck',x:STERN.x,z:STERN.z},{id:'glow',kind:'glow',x:GLOW.x,z:GLOW.z},{id:'goal',kind:'goal',x:GOAL.x,z:GOAL.z},...VENTS.map((v,i)=>({id:'vent'+i,kind:'vent' as const,x:v.x,z:v.z}))];
