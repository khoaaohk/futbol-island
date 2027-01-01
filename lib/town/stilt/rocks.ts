/** Old rocks at the house's north-east corner, off every ladder and off the boats' way (Khoa, Dec 31 2026: the house looked as if it floated): low, mossy on top, wet and dark at the water, a young bent palm on the largest. Pure places first
 *  (plan.ts: a swimmer goes round them; lib/under/rocksBelow.ts: the same rocks for a diver), then how they are drawn. Local metres. */
import {ROCK,add,cross,mix,rgb,sub,unit,type C3,type Kit,type V3} from './kit';
import {ROCKS,WATER} from './plan';
import {palm} from './palm';
/* the west cliffs' honey and ochre (shoreWest/look.ts); what is greener than it is red is moss: look.ts draws its torn edge, the beds of the stone and the wet foot */const STONE=rgb('#b1875f'),WARM=rgb('#d8b688'),MOSS=rgb('#5f8f3c'),MOSS2=rgb('#86ad4c');
/** How a rock bulges at an angle and a height. */
const lump=(a:number,y:number,s:number)=>1+.17*Math.sin(a*2+s*2.1+y)+.11*Math.sin(a*3-s+y*2.3)+.05*Math.sin(a*5+s*4);
export function rocks(K:Kit,far=false){for(const [i,r] of ROCKS.entries()){const N=far?7:r.r>1?10:7,low=WATER-(far?.6:2.3),H=r.top-low,wl=(WATER-low)/H,up=(f:number)=>wl+(1-wl)*f,/* shares of the height: the foot, the water line, a worn step over it, the shoulder */ring=far?[0,wl,up(.6)]:[0,wl-.02,up(.34),up(.42),up(.86)],b=K.n;
  const WIDE=far?[1.1,1,.66]:[1.3,1,.97,.83,.60],at=(k:number,a:number):V3=>{const w=r.r*WIDE[k]*lump(a,ring[k]*2.2,i*1.7+1),f=ring[k]+(k>1?(.10*Math.sin(a*2+i*2)+.05*Math.sin(a*5+i))*(1-wl):0);return [r.u+Math.cos(a)*w+ring[k]*.08*r.r,low+H*f,r.v+Math.sin(a)*w*.84];};
  const tone=(p:V3,n:V3):C3=>{const m=p[1]>WATER+.12?Math.max(0,Math.min(1,(n[1]-.58)*2.6+.35*Math.sin(p[0]*2.1+p[2]*1.7))):0;return K.lit(mix(mix(STONE,WARM,.5+.5*Math.sin(p[0]*2.3+p[2]*1.9)),mix(MOSS,MOSS2,.5+.5*Math.sin(p[0]*3.1-p[2]*2.3)),m),add(p,n,.2));},T=(p:V3):[number,number,number,number]=>[p[0]*.8+p[2]*.6,p[1],ROCK,0];
  for(let k=0;k<ring.length;k++)for(let j=0;j<=N;j++){const a=j/N*Math.PI*2,p=at(k,a),e=.5/N*Math.PI,n=unit(cross(sub(at(Math.min(ring.length-1,k+1),a),at(Math.max(0,k-1),a)),sub(at(k,a+e),at(k,a-e))));K.v(p,n,tone(p,n),T(p));}
  const t:V3=[r.u+.08*r.r,r.top,r.v],c=K.v(t,[0,1,0],tone(t,[0,1,0]),T(t)),l=ring.length-1;for(let j=0;j<N;j++){for(let k=0;k<l;k++){const q=b+k*(N+1)+j;K.quad(q,q+N+1,q+N+2,q+1);}K.tri(b+l*(N+1)+j,c,b+l*(N+1)+j+1);}}
 const r=ROCKS[0];palm(K,{foot:[r.u+.1,r.top-.12,r.v-.1],to:[.9,-.42],length:3.3,up:[38,84],seed:5.3,thick:.12,fronds:9,long:1.75,leaflets:far?3:5,nuts:far?0:3});
 if(!far)K.small(()=>{/* tufts in the cracks */for(let i=0;i<6;i++){const q=ROCKS[i%3],a=i*2.4,p:V3=[q.u+Math.cos(a)*q.r*.5,q.top-.10*q.r-.12,q.v+Math.sin(a)*q.r*.45];for(let j=0;j<4;j++){const e=a+j*1.6,s=.2+.06*(j%3);K.face([add(p,[Math.sin(e)*.03,0,-Math.cos(e)*.03]),add(p,[-Math.sin(e)*.03,0,Math.cos(e)*.03]),add(p,[Math.cos(e)*.13,s,Math.sin(e)*.13])],mix(MOSS,MOSS2,j/3),{m:[.02,i,2,0]});}}});}
