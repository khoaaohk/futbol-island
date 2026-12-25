/**
 * The coral gardens of the shallows (owner, Dec 24 2026: like the sea of the surf's duck dive): large layered tables and ruffled plates close
 * together, round heads, branches, tubes, a fan, small coloured pieces scattered over the pale sand round them, a lane of sand to the next one.
 * A piece's file holds one short line for a garden (kind GARDEN: where, which colours, a seed); the corals grow from it when the piece is read
 * (tile.ts) and when it is baked (their shade on the sand). Same line, same garden. No three.js.
 */
import {H,kindOf,type KindId} from './kinds';
import {depthIn,type Piece,type Thing} from './tile';
import {PIECE} from './seaRegions';
import {growPlain,ran} from './plains';
export type Garden={x:number;z:number;look:number;seed:number};
export const GARDEN=255,/** Corals stand at most this far from the middle (m): a garden lies whole in its piece. */REACH=6.4;
/** Colours that belong together: upper and lower tables, the head (two), branches, tubes, brain, what lies about (two). */
const LOOKS:readonly (readonly number[])[]=[
 [H.pink,H.rose,H.violet,H.lilac,H.sky,H.lemon,H.orange,H.rose,H.violet],[H.orange,H.peach,H.sky,H.violet,H.orange,H.lilac,H.violet,H.lemon,H.pink],
 [H.lilac,H.violet,H.rose,H.pink,H.lilac,H.gold,H.orange,H.violet,H.peach],[H.rose,H.pink,H.orange,H.gold,H.pink,H.peach,H.violet,H.sky,H.lilac],
 [H.lemon,H.peach,H.violet,H.lilac,H.rose,H.orange,H.pink,H.red,H.teal],
];
export const LOOKS_N=LOOKS.length;
/** How high a kind stands at scale 1. */
const TALL:Partial<Record<KindId,number>>={heap:1.3,table:.62,lettuce:.7,stag:1.1,tubes:1.05,fan:1.15,brain:.62,anemone:.6,buds:.12,star:.1,shell:.2,turf:.9};
/** Yellow turns green on its way down: from 7 m on, what would be yellow is peach or orange. */
const warm=(h:number,d:number)=>d>7&&(h===H.lemon||h===H.lime)?H.peach:d>7&&h===H.gold?H.orange:h;
/** `x`, `z` = its middle in piece metres, `depth` = metres of water there. */
export function growGarden(g:{x:number;z:number;look:number;seed:number},depth:(x:number,z:number)=>number):Thing[]{
 let q=(g.seed*7919+g.look*31+17)>>>0;const r=()=>{q=(Math.imul(q,1664525)+1013904223)>>>0;return q/4294967296;};for(let i=0;i<4;i++)r();
 const C=LOOKS[g.look%LOOKS.length],a0=r()*6.283,out:Thing[]=[];
 const put=(id:KindId,a:number,far:number,s:number,A:number,B:number,/** Stands on another: this high (m). */lift=0)=>{far=Math.min(far,REACH);const x=g.x+Math.cos(a0+a)*far,z=g.z+Math.sin(a0+a)*far,d=depth(x,z),tall=TALL[id]??1,room=d-.6-lift;if(d<1.3||room<.12)return 0;
  // little water: wide instead of tall, then smaller; the crowns stay under the line
  const st=Math.max(.45,Math.min(1,room/(tall*s)));s=Math.min(s,room/(tall*st));if(s<.25)return 0;
  const nx=(depth(x+.8,z)-depth(x-.8,z))/1.6,nz=(depth(x,z+.8)-depth(x,z-.8))/1.6,L=lift?0:.6,n=Math.hypot(nx,nz,1);
  out.push({kind:kindOf(id),a:warm(A,d),b:warm(B,d),x,z,y:-d+lift-(lift?0:.06*s),yaw:r()*6.283,/* it stands square to the slope */tx:nx/n*L,tz:nz/n*L,s,st});return s*st;};
 const [t1,t2,h1,h2,br,tu,bn,s1,s2]=C;
 // the head in the middle, tables in layers on one side, plates on the other
 put('heap',.4,.7,1.25+r()*.5,h1,h2);
 {const s=1.75+r()*.55,h=put('table',0,2.5,s,t1,t2);if(h){put('table',.10,2.35,s*.72,t2,t1,Math.min(.9,.40*h));if(r()<.7)put('table',.42,3.3,s*.55,t1,t2);}}
 {const s=1.5+r()*.5,h=put('lettuce',2.7,2.5,s,t2,s2);if(h)put('lettuce',2.6,2.5,s*.66,s2,t1,Math.min(.8,.34*h));put('lettuce',3.25,3.2,.8+r()*.3,s1,s2);}
 put('brain',1.35,2.5,1.15+r()*.4,bn,h2);put('brain',1.75,3.6,.55+r()*.3,s1,bn);
 put('stag',4.1,2.0,1.25+r()*.35,br,br);put('stag',4.55,2.9,.85+r()*.3,br,s2);put('tubes',5.05,2.3,1.25+r()*.4,tu,tu);put('tubes',5.35,3.1,.75+r()*.3,tu,s1);
 put('fan',5.8,2.9,1.15+r()*.4,s1,h2);put('anemone',3.7,3.3,1+r()*.3,s2,t1);
 for(let i=0;i<9;i++)put('buds',i*.72+r()*.5,3.4+r()*3,1.1+r()*1.1,i%3?i%2?s1:t1:s2,h2);
 if(depth(g.x,g.z)>9){/* far from the light: something that shines by itself at night */put('glow',2.15,3.1,.75+r()*.5,r()<.5?H.glow:H.glowViolet,H.lilac);put('glow',4.95,3.9,.55+r()*.3,H.glowViolet,H.lilac);}
 put('star',r()*6.283,4.5+r()*1.5,1+r()*.4,H.orange,0);put('shell',r()*6.283,4.4+r()*1.6,1.1,H.peach,H.rose);
 return out;}

// ---- The reefs of the open sea. Nothing of it is in the files: the ground says how much of a point is reef, the slope says what lives there.
/** What stands together: tables, branches, heads, plates, tubes, fans; two or three colours a colony. */
const BEDS:readonly (readonly [KindId,KindId,number,number,number])[]=[
 ['table','stag',H.pink,H.rose,H.lilac],['stag','brain',H.violet,H.lilac,H.orange],['lettuce','table',H.orange,H.peach,H.rose],['heap','anemone',H.rose,H.violet,H.pink],
 ['brain','tubes',H.lilac,H.rose,H.gold],['table','fan',H.peach,H.orange,H.violet],['tubes','heap',H.violet,H.sky,H.pink],['stag','table',H.pink,H.lemon,H.rose],
 ['heap','lettuce',H.orange,H.gold,H.lilac],['lettuce','fan',H.lilac,H.sky,H.rose],['anemone','stag',H.red,H.pink,H.peach],['table','brain',H.violet,H.teal,H.orange],
];
const STEP=2.15,BED=7.4;
/** Something the file has put into a piece: metres in the piece, how wide. */
export type Stand={x:number;z:number;r:number};
/** Everything that grows in a piece: the gardens of its lines, the reef, and the open sand between them. */
export function* growAll(p:Piece,lines:readonly Garden[],there:readonly Stand[]=[]):Generator<void,Thing[]>{const out:Thing[]=[],dep=(x:number,z:number)=>depthIn(p,p.x0+x,p.z0+z),w=p.n+1,
  reef=(x:number,z:number)=>{const u=Math.min(p.n-.001,x/p.step),v=Math.min(p.n-.001,z/p.step),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=(j*w+i)*3+1,g=p.ground;return((g[k]*(1-a)+g[k+3]*a)*(1-b)+(g[k+w*3]*(1-a)+g[k+w*3+3]*a)*b)/255;};
 for(const g of lines)for(const q of growGarden(g,dep))out.push(q);
 const put=(id:KindId,x:number,z:number,d:number,s:number,A:number,B:number,yaw:number,nx:number,nz:number,o:{st?:number;sink?:number;lean?:number}={})=>{const tall=(TALL[id]??1)*(id==='rock'?1.2:1),room=d-.7;s=Math.min(s,room/(tall*(o.st??1)));if(s<.3)return;const n=Math.hypot(nx,nz,1),L=o.lean??.6;out.push({kind:kindOf(id),a:id==='grass'||id==='turf'?A:warm(A,d),b:id==='grass'||id==='turf'?B:warm(B,d),x,z,y:-d-(o.sink??.06)*s,yaw,tx:nx/n*L,tz:nz/n*L,s,st:o.st??1});};
 const i0=Math.floor(p.x0/STEP)-1,j0=Math.floor(p.z0/STEP)-1,N=Math.ceil(PIECE/STEP)+2;
 for(let b=0;b<N;b++){if(b%6===5)yield;for(let a=0;a<N;a++){const ci=i0+a,cj=j0+b,x=(ci+.03+.94*ran(ci,cj,1))*STEP-p.x0,z=(cj+.03+.94*ran(ci,cj,2))*STEP-p.z0;if(x<0||z<0||x>=PIECE||z>=PIECE)continue;const m=reef(x,z);if(m<.40)continue;
   if(lines.some(g=>Math.abs(g.x-x)<5&&Math.abs(g.z-z)<5))continue;
   const d=dep(x,z);if(d<1.6)continue;const nx=(dep(x+.8,z)-dep(x-.8,z))/1.6,nz=(dep(x,z+.8)-dep(x,z-.8))/1.6,steep=Math.hypot(nx,nz),r=ran(ci,cj,3),q=ran(ci,cj,4),k=ran(ci,cj,5),yaw=ran(ci,cj,6)*6.283;
   // the colony it belongs to: the nearest of the beds round it
   const X=(x+p.x0)/BED,Z=(z+p.z0)/BED,I=Math.floor(X),J=Math.floor(Z);let best=9,bi=0,bj=0;for(let e=-1;e<2;e++)for(let c=-1;c<2;c++){const l=Math.hypot(I+c+.08+.84*ran(I+c,J+e,7)-X,J+e+.08+.84*ran(I+c,J+e,8)-Z);if(l<best){best=l;bi=I+c;bj=J+e;}}
   const [k1,k2,h1,h2,h3]=BEDS[Math.floor(ran(bi,bj,9)*BEDS.length)],full=ran(bi,bj,10),mid=Math.max(0,1-best/.62);
   if(steep>.95){/* a wall: shelves that stand out level, fans across the water, tubes, a stone that sticks out */
    if(r<.09)put('rock',x,z,d,1.3+1.5*k*k,h1,h3,yaw,nx,nz,{sink:.42,st:.42+.3*q,lean:.3});else if(r<.36)put('table',x,z,d,1.15+1.0*k,h1,h2,yaw,nx,nz,{sink:-.10,lean:.12});else if(r<.52)put('fan',x,z,d,1.2+1.0*k,q<.5?h2:h3,h1,yaw,nx,nz,{lean:.9});else if(r<.62)put('tubes',x,z,d,1.1+.8*k,h3,h2,yaw,nx,nz,{lean:.8});else if(r<.72)put('lettuce',x,z,d,1.1+.7*k,h2,h1,yaw,nx,nz,{lean:.7});else if(r<.80)put('stag',x,z,d,1.0+.6*k,h1,h2,yaw,nx,nz,{lean:.7});continue;}
   if(m<.74){/* the hem of the reef on the sand: round heads, small pieces, room between */if(r<.16)put('brain',x,z,d,.8+.9*k,h1,h3,yaw,nx,nz);else if(r<.27)put('anemone',x,z,d,.9+.6*k,h2,h1,yaw,nx,nz);else if(r<.52)put('buds',x,z,d,1.3+1.2*k,q<.5?h1:h3,h2,yaw,nx,nz);else if(r<.58)put('rock',x,z,d,.7+1.1*k*k,h3,h1,yaw,nx,nz,{sink:.2});else if(r<.63)put('grass',x,z,d,1+.6*k,H.lime,H.kelp,yaw,nx,nz);continue;}
   // the top: beds of one kind and its neighbour, thick in their middle, lanes of bare reef between them
   if(full<.16||r>.22+.62*mid+.18*full){if(q<.20)put('buds',x,z,d,1.4+1.2*k,k<.5?h2:h3,h1,yaw,nx,nz);continue;}
   const id=q<.70?k1:k2,big=.75+.55*mid+.45*k;put(id,x,z,d,id==='table'?big*1.35:id==='heap'?big*1.05:big*1.1,q<.70?h1:h3,h2,yaw,nx,nz,{sink:id==='heap'?.14:.06});}}
 yield;/* the open sand: what stands already, in squares of two metres */const Q=2,W=PIECE/Q,full_=new Uint8Array(W*W),mark=(x:number,z:number,r:number)=>{for(let b=Math.max(0,Math.floor((z-r)/Q));b<=Math.min(W-1,Math.floor((z+r)/Q));b++)for(let a=Math.max(0,Math.floor((x-r)/Q));a<=Math.min(W-1,Math.floor((x+r)/Q));a++)full_[b*W+a]=1;};
 for(const g of lines)mark(g.x,g.z,REACH+2);for(const t of there)mark(t.x,t.z,t.r+.6);for(let b=0;b<W;b++)for(let a=0;a<W;a++)if(reef(a*Q+1,b*Q+1)>.10)full_[b*W+a]=1;yield;
 yield* growPlain(p.x0,p.z0,(x,z)=>dep(Math.max(0,Math.min(PIECE,x)),Math.max(0,Math.min(PIECE,z))),(x,z,r)=>{for(let b=Math.max(0,Math.floor((z-r)/Q));b<=Math.min(W-1,Math.floor((z+r)/Q));b++)for(let a=Math.max(0,Math.floor((x-r)/Q));a<=Math.min(W-1,Math.floor((x+r)/Q));a++)if(full_[b*W+a])return false;return true;},
  (id,x,z,s,a,b,yaw,o={})=>{const d=dep(x,z);put(id,x,z,d,s,a,b,yaw,(dep(x+.8,z)-dep(x-.8,z))/1.6,(dep(x,z+.8)-dep(x,z-.8))/1.6,o);});
 return out;}
