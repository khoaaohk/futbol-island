/** Where the garden's animals may go (Dec 31 2026): one small map of the garden, read once from the island's own solids and the garden's plan, and the way from
 *  here to there round beds, fences, flower borders and people. Heights are asked, never written down: the lawn as drawn, up with the raised town (?shore=1). */
import {BORDERS,FLOOR,STEPS} from '../../garden/plan';
import {lateLift} from '../../elevation';
import type {Solid} from '../life';
export const CELL=.35,X0=184.5,X1=234.5,Z0=-36.5,Z1=7.5;const NX=Math.ceil((X1-X0)/CELL),NZ=Math.ceil((Z1-Z0)/CELL),{floor,hypot,min,max,abs}=Math;
/** The lawn as drawn; with `foot`, the flat stones that lie in it too. */
export const lawn=(x:number,z:number)=>FLOOR.y+lateLift(x,z);
export function footing(x:number,z:number){let h=.004;for(let i=0;i<STEPS.length;i++){const s=STEPS[i],a=x-s[0],b=z-s[1];if(a*a+b*b<.16){h=.02;break;}}return FLOOR.y+h+lateLift(x,z);}
/** Things one does not see in the island's list of solids: tubs, crates and cans beside the bench, the lanterns, the flowers round the bird bath. x, z, half size. */
const LOOSE:readonly (readonly [number,number,number])[]=[[220.4,.7,.6],[223.8,.6,.75],[224.35,1.1,.3],[205.2,-9.6,.16],[208.9,-13.3,.16],[205.2,-22.2,.16],[208.9,.6,.16],[190.2,-9.9,.16],[225.3,-9.6,.16],[219.9,-13.2,.16],[217,-22.5,.86],[230.9,-30.3,.5],[231,-26.6,.45],[230.6,-25.9,.45],[186,-34,.45],[230,-34,.45],[230,4,.45]];
export type Ground=ReturnType<typeof createGround>;
export function createGround(solids:readonly (readonly Solid[])[],people?:readonly {position:{x:number;y:number;z:number}}[]){
 const open=new Uint8Array(NX*NZ).fill(1),PAD=.29/* a cell reaches half its width past its middle */,bar=(x0:number,x1:number,z0:number,z1:number)=>{for(let j=max(0,floor((z0-Z0)/CELL));j<=min(NZ-1,floor((z1-Z0)/CELL));j++)for(let i=max(0,floor((x0-X0)/CELL));i<=min(NX-1,floor((x1-X0)/CELL));i++){const x=X0+(i+.5)*CELL,z=Z0+(j+.5)*CELL;if(x>x0&&x<x1&&z>z0&&z<z1)open[j*NX+i]=0;}};
 for(let i=0;i<NX;i++)open[i]=open[(NZ-1)*NX+i]=0;for(let j=0;j<NZ;j++)open[j*NX]=open[j*NX+NX-1]=0;
 for(const l of solids)for(const s of l){if(s.x+s.w/2<X0||s.x-s.w/2>X1||s.z+s.d/2<Z0||s.z-s.d/2>Z1)continue;const y=lawn(s.x,s.z);if((s.floor??-99)>y+.7||(s.top??99)<y+.04)continue;/* a thin rail must not fall between two cells */const w=max(s.w/2+PAD,CELL*.51),d=max(s.d/2+PAD,CELL*.51);bar(s.x-w,s.x+w,s.z-d,s.z+d);}
 for(const [x,z,l,w,yaw] of BORDERS){const a=abs(Math.cos(yaw))>.5?l:w,b=abs(Math.cos(yaw))>.5?w:l;bar(x-a-PAD,x+a+PAD,z-b-PAD,z+b+PAD);}for(const [x,z,r] of LOOSE)bar(x-r-.2,x+r+.2,z-r-.2,z+r+.2);
 const cell=(x:number,z:number)=>{const i=floor((x-X0)/CELL),j=floor((z-Z0)/CELL);return i<0||j<0||i>=NX||j>=NZ?-1:j*NX+i;},free=(x:number,z:number)=>{const c=cell(x,z);return c>=0&&open[c]===1;};
 const clear=(x:number,z:number,tx:number,tz:number)=>{const n=Math.ceil(hypot(tx-x,tz-z)/.15);for(let k=1;k<=n;k++)if(!free(x+(tx-x)*k/n,z+(tz-z)*k/n))return false;return true;};
 const queue=new Int32Array(NX*NZ),STEP=[1,-1,NX,-NX],P=new Float64Array(2);
 return {free,clear,NX,NZ,
  /** Somebody of the island stands within r. */crowd(x:number,z:number,r:number){if(people)for(let k=0;k<people.length;k++){const p=people[k].position;if((p.x-x)**2+(p.z-z)**2<r*r)return true;}return false;},
  /** The nearest free place, into `out` (x, z). */nearest(x:number,z:number,out:Float64Array){for(let k=0;k<700;k++){const a=k*2.39996,r=.13*Math.sqrt(k),X=x+Math.sin(a)*r,Z=z+Math.cos(a)*r;if(free(X,Z)&&free(X+.2,Z)&&free(X-.2,Z)&&free(X,Z+.2)&&free(X,Z-.2)){out[0]=X;out[1]=Z;return true;}}return false;},
  /** Steps to (tx, tz) for every cell on the way from (x, z). Nobody goes within `ar` m of (ax, az). False: no way. */
  route(field:Uint16Array,x:number,z:number,tx:number,tz:number,ax=0,az=0,ar=0){const from=cell(x,z),to=cell(tx,tz);if(from<0||to<0||!open[to])return false;field.fill(65535);let a=0,b=0;queue[b++]=to;field[to]=0;
   while(a<b){const c=queue[a++],d=field[c];if(c===from)return true;for(let k=0;k<4;k++){const n=c+STEP[k];if(n<0||n>=field.length||field[n]!==65535||!open[n]&&n!==from)continue;if(ar>0&&n!==from){const X=X0+(n%NX+.5)*CELL-ax,Z=Z0+(floor(n/NX)+.5)*CELL-az;if(X*X+Z*Z<ar*ar)continue;}field[n]=d+1;queue[b++]=n;}}return false;},
  /** The furthest point of the way one can walk straight to; P[0], P[1]. */
  ahead(field:Uint16Array,x:number,z:number,tx:number,tz:number,far=16){let c=cell(x,z);P[0]=tx;P[1]=tz;if(clear(x,z,tx,tz))return P;P[0]=x;P[1]=z;if(c<0)return P;for(let n=0;n<far;n++){let best=-1,d=field[c];for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const q=c+j*NX+i;if(q<0||q>=field.length||field[q]>=d||i&&j&&(field[c+i]===65535||field[c+j*NX]===65535))continue;d=field[q];best=q;}if(best<0)break;c=best;const X=X0+(c%NX+.5)*CELL,Z=Z0+(floor(c/NX)+.5)*CELL;if(n>0&&!clear(x,z,X,Z))break;P[0]=X;P[1]=Z;}return P;}};}
