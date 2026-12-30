/** What hangs under the flags of the seven dive spots (the island's own buoys, lib/graphics/diveBuoys.ts: the same float, the same place): its wet half, a line with small corks and the
 *  weight on the sand that holds it. So from below you see where you came in, and the way back up. What stands over the water is the island's. No solid things: a swimmer goes through a line. */
import {Shape,rgb,type V3} from './shapes';
import {none,type Floor,type Steps} from './stones';
import type {Mark} from './seaPlaces';
import {ORIGIN} from './stretch';
import {diveSpotById} from '../town/water/diveSpots';
import {diveLayout} from '../town/water/diveLayout';
const ORANGE=rgb('#ff8a1f'),WHITE=rgb('#fbf7ea'),ROPE=rgb('#f6e8c8'),BLOCK=rgb('#8f8bb0'),RING=rgb('#e0a63c'),SPOT=rgb('#2a2f45');
/** The float of diveBuoys.ts BUOY (radius .62, its lower edge .25 m under the water line), as far as it is wet and a hand higher: the swell. tests/dive-match.cjs holds the two together. */
export const FLOAT={r:.62,low:-.25,band:[-.07,.11] as const,top:.27} as const;
/** The footballs afloat over the ball crates (divePreview.ts buildDiveTells: the same four, the same places), from below: white, with dark patches. */
const PATCH:V3[]=[[0,-1,0],[.89,-.45,0],[.28,-.45,.85],[-.72,-.45,.53],[-.72,-.45,-.53],[.28,-.45,-.85],[.72,.45,.53],[-.28,.45,.85],[-.28,.45,-.85]];
export const afloat=(id:string)=>{const p=diveSpotById(id),L=p&&diveLayout(p);return p&&L?.tell.kind==='balls'?L.tell.pts.map(q=>[p.x+q.x*L.scale-ORIGIN.x,.06,p.z+q.z*L.scale-ORIGIN.z] as V3):[];};
function football(s:Shape,at:V3,r:number,turn:number){s.blob(at,[r,r,r],{c:WHITE,ao:[.9,1]},{seg:10,rings:7});const c=Math.cos(turn),n=Math.sin(turn);
 for(const [a,y,b] of PATCH){const d:V3=[a*c+b*n,y,-a*n+b*c],h=Math.hypot(d[0],d[2]),A:V3=h>.1?[-d[2]/h,0,d[0]/h]:[1,0,0],B:V3=[d[1]*A[2]-d[2]*A[1],d[2]*A[0]-d[0]*A[2],d[0]*A[1]-d[1]*A[0]];
  s.sheet(5,1,(u,v)=>{const w=u*6.2832,q=(1-v)*.36,p=[0,1,2].map(k=>d[k]+(A[k]*Math.cos(w)+B[k]*Math.sin(w))*q),l=Math.hypot(...p)/(r*1.02);return[at[0]+p[0]/l,at[1]+p[1]/l,at[2]+p[2]/l];},{c:SPOT});}}
export function* buoy(m:Mark,floor:Floor):Steps{const b=none(),s=b.shape,x=m.x-ORIGIN.x,z=m.z-ORIGIN.z,y=floor(x,z),{r,low,band,top}=FLOAT,at:V3=[x,0,z];
 s.lathe(at,[[0,low-.02],[r*.75,low],[r,band[0]]],16,{c:ORANGE,ao:[.8,1]});s.lathe(at,[[r,band[0]],[r,band[1]]],16,{c:WHITE});s.lathe(at,[[r,band[1]],[r,top]],16,{c:ORANGE});
 // the line hangs a little slack, so it is seen as a line from every side; a cork every metre or so
 const deep=low-.02-(y+.52),n=10,P:V3[]=[];for(let i=0;i<=n;i++){const t=i/n;P.push([x+.42*Math.sin(t*3.14)*Math.min(1,deep/3)+.10*t,low-.02-deep*t,z+.22*Math.sin(t*6.28)*Math.min(1,deep/3)]);}
 s.tube(P,P.map(()=>.032),5,{c:ROPE,tip:[.15,.15]});for(let i=2;i<n;i+=2)s.blob(P[i],[.11,.13,.11],{c:i%4?ORANGE:WHITE,tip:[0,.2]},{seg:8,rings:5});yield;
 const o=new Shape();o.pad([0,.10,0],[.86,.56,.86],{c:BLOCK,ao:[.6,1],pat:.30,ps:.5,tip:[0,.12]},14,5);const R:V3[]=[];for(let i=0;i<=8;i++){const a=i/8*6.2832;R.push([Math.cos(a)*.13,.50+Math.sin(a)*.13,0]);}o.tube(R,R.map(()=>.035),6,{c:RING,tip:[.2,.2]});s.add(o,[x+.10,y,z],.5,1,.05,-.04);
 b.round.push(x,0,z,r*.8,0,x+.10,y+.16,z,.42,0);/* what you see keeps you out: the float and the weight, not the line */
 for(const [i,q] of afloat(m.id.slice(5)).entries()){football(s,q,.32,i*2.1);b.round.push(q[0],q[1],q[2],.30,0);}return b;}
