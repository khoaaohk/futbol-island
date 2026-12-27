/**
 * The round map of the sea: its data, and how it is painted. No DOM and no three.js here (seaMapView.ts puts it on the screen), so the island
 * can use the same for the whole sea: one picture a piece of the floor (80 m), painted once when the piece is there, then only moved.
 * Depth in clear blue steps, sand at the shore, the reef gardens and rock in their own tone, a fine line at each step (the slope).
 */
import {depthOf,type Piece} from './tile';
import {BOW,GLOW,GOAL,STERN,VENTS} from './stretch';
/** From this depth (m) on: this colour. */
export const DEPTH_STEPS:readonly (readonly [number,string])[]=[[0,'#f2dfae'],[.35,'#d5f3e6'],[1.8,'#a5e4e6'],[4,'#70cbe0'],[8,'#46a9d3'],[13,'#2f83bb'],[18,'#26629d'],[23,'#214a80'],/* canyons, and the really deep: two tones of their own */[31,'#1a3566'],[44,'#12234a']];
export const REEF_TONE='#f6a98c',ROCK_TONE='#8f8fb8';
const hex=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)) as [number,number,number],STEPS=DEPTH_STEPS.map(([d,c])=>({d,c:hex(c)})),REEF=hex(REEF_TONE),ROCK=hex(ROCK_TONE);
export const stepOf=(depth:number)=>{let i=0;while(i<STEPS.length-1&&depth>=STEPS[i+1].d)i++;return i;};
export type MapPicture={w:number;h:number;data:Uint8ClampedArray};
/** Rock and growth without their small grain: gardens, not crumbs. */
function blurred(p:Piece){const w=p.n+1,rock=new Float32Array(w*w),grow=new Float32Array(w*w),R=Math.max(1,Math.round(1.6/p.step)),t=[new Float32Array(w*w),new Float32Array(w*w)];for(let j=0;j<w;j++)for(let i=0;i<w;i++)for(let c=0;c<2;c++){let s=0;for(let q=-R;q<=R;q++)s+=p.ground[(j*w+Math.max(0,Math.min(p.n,i+q)))*3+c];t[c][j*w+i]=s/255/(R*2+1);}
 for(let j=0;j<w;j++)for(let i=0;i<w;i++)for(let c=0;c<2;c++){let s=0;for(let q=-R;q<=R;q++)s+=t[c][Math.max(0,Math.min(p.n,j+q))*w+i];(c?grow:rock)[j*w+i]=s/(R*2+1);}return{rock,grow};}
/** One piece from above, north up. `px` = picture points a metre. Every edge (a step of depth, its fine line, rock, growth) is soft over one point: no stairs when the phone draws it larger. */
export function paintPiece(p:Piece,size:number,px=2):MapPicture{const n=Math.round(size*px),w=p.n+1,data=new Uint8ClampedArray(n*n*4),soft=blurred(p),A=new Int32Array(n),E=new Float32Array(n);
 for(let i=0;i<n;i++){const u=Math.min(p.n-.001,(i+.5)/n*p.n);A[i]=Math.floor(u);E[i]=u-A[i];}
 const row=(j:number,o:Float32Array)=>{const b=A[j],f=E[j];for(let i=0;i<n;i++){const a=A[i],e=E[i];o[i]=(depthOf(p,a,b)*(1-e)+depthOf(p,a+1,b)*e)*(1-f)+(depthOf(p,a,b+1)*(1-e)+depthOf(p,a+1,b+1)*e)*f;}return o;};
 const tone=(g:Float32Array,q:number,f:number,i:number)=>{const a=q+A[i],e=E[i];return(g[a]*(1-e)+g[a+1]*e)*(1-f)+(g[a+w]*(1-e)+g[a+w+1]*e)*f;};
 let over=new Float32Array(n),here=row(0,new Float32Array(n)),below=new Float32Array(n);
 for(let j=0;j<n;j++){if(j<n-1)row(j+1,below);const q0=A[j]*w,f=E[j];
  for(let i=0;i<n;i++){const d=here[i],s=stepOf(d),k=(j*n+i)*4,gx=i<n-1?here[i+1]-d:d-here[i-1],gy=j<n-1?below[i]-d:d-over[i],fall=Math.max(.02,Math.hypot(gx,gy));
   // how many points away the next step is, shallower or deeper
   const lo=s>0?(d-STEPS[s].d)/fall:9,hi=s<STEPS.length-1?(STEPS[s+1].d-d)/fall:9,near=Math.min(lo,hi),t=lo<hi?s-1:s+1,part=near<.5?.5-near:0,c=STEPS[s].c,m=part?STEPS[t].c:c,wet=s>0?part&&!t?1-part:1:part;
   let r=c[0]+(m[0]-c[0])*part,q=c[1]+(m[1]-c[1])*part,b=c[2]+(m[2]-c[2])*part;
   if(wet>0){const rock=Math.max(0,Math.min(1,(tone(soft.rock,q0,f,i)-.45)*5))*.4*wet,grow=Math.max(0,Math.min(1,(tone(soft.grow,q0,f,i)-.36)*7))*.62*wet;r+=(ROCK[0]-r)*rock;q+=(ROCK[1]-q)*rock;b+=(ROCK[2]-b)*rock;r+=(REEF[0]-r)*grow;q+=(REEF[1]-q)*grow;b+=(REEF[2]-b)*grow;}
   // the edge of a step: a fine darker line
   if(near<1){const l=1-near;r*=1-.20*l;q*=1-.16*l;b*=1-.12*l;}
   data[k]=r;data[k+1]=q;data[k+2]=b;data[k+3]=255;}
  const t=over;over=here;here=below;below=t;}
 return{w:n,h:n,data};}
/** Everything with a place on the map: what always stands there, and what changes (`next` = where to go now, `found` = shown by the sonar). */
export type SeaMark={id:string;kind:'wreck'|'glow'|'goal'|'vent'|'ball'|'deep'|'find'|'flag'|'stop'|'life'|/* a place you have not seen, one you have */'new'|'been'|/* the nearest shore */'home'|/* somebody of your party */'friend';x:number;z:number;/** Stays at the rim when it is further away. */edge?:boolean;found?:boolean;/** A friend's colour and letter. */mate?:{hex:string;initial:string;dim:boolean}};
/** Local metres, as everything in stretch.ts. */
export const SEA_PLACES_MARKED:readonly SeaMark[]=[{id:'bow',kind:'wreck',x:BOW.x,z:BOW.z},{id:'stern',kind:'wreck',x:STERN.x,z:STERN.z},{id:'glow',kind:'glow',x:GLOW.x,z:GLOW.z},{id:'goal',kind:'goal',x:GOAL.x,z:GOAL.z}];
/** Bubbles from the sea floor fill your air: on the map while you are short of it. */
export const AIR_SPRINGS:readonly SeaMark[]=VENTS.map((v,i)=>({id:'vent'+i,kind:'vent' as const,x:v.x,z:v.z}));
/** How far round you the map shows (m): a little more than the sonar reaches (actions.ts PING), more when you travel fast. */
export const MAP_REACH={swim:62,manta:72,sub:84,sailfish:104,/** Carried by the Current. */ride:125} as const;
/** The place to go to next: the nearest you have not seen. It does not change its mind for a few metres: another must be clearly nearer than `was`. */
export function nextPlace<P extends {id:string;x:number;z:number}>(list:readonly P[],seen:(p:P)=>boolean,at:{x:number;z:number},was:string|null):P|null{let best:P|null=null,m=1e9,keep:P|null=null,k=1e9;for(const p of list){if(seen(p))continue;const d=Math.hypot(p.x-at.x,p.z-at.z);if(d<m){m=d;best=p;}if(p.id===was){keep=p;k=d;}}return keep&&m>k*.62?keep:best;}
/** Room for one more sign on the round map? `kept` = x, y (screen points from you) of the signs that stand already, you first; a sign that finds room is added. */
export const SIGN_GAP={you:9,sign:13} as const;
export function roomFor(kept:number[],x:number,y:number){for(let i=0;i<kept.length;i+=2)if(Math.hypot(kept[i]-x,kept[i+1]-y)<(i?SIGN_GAP.sign:SIGN_GAP.you))return false;kept.push(x,y);return true;}
/** Signs that stay at the rim step aside for each other: angles (rad) in the order of their weight, never nearer than `gap`; each goes to the nearest free place. Writes `a`. */
export function apart(a:number[],gap:number){const off=(p:number,q:number)=>Math.abs(Math.atan2(Math.sin(p-q),Math.cos(p-q)));for(let i=1;i<a.length;i++){const free=(v:number)=>{for(let j=0;j<i;j++)if(off(v,a[j])<gap-1e-6)return false;return true;};if(free(a[i]))continue;let best=a[i],m=9;for(let j=0;j<i;j++)for(const v of [a[j]-gap,a[j]+gap]){const d=off(v,a[i]);if(d<m&&free(v)){m=d;best=v;}}a[i]=best;}return a;}
