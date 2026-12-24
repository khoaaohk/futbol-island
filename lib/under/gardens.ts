/**
 * The coral gardens of the shallows (owner, Dec 24 2026: like the sea of the surf's duck dive): large layered tables and ruffled plates close
 * together, round heads, branches, tubes, a fan, small coloured pieces scattered over the pale sand round them, a lane of sand to the next one.
 * A piece's file holds one short line for a garden (kind GARDEN: where, which colours, a seed); the corals grow from it when the piece is read
 * (tile.ts) and when it is baked (their shade on the sand). Same line, same garden. No three.js.
 */
import {H,kindOf,type KindId} from './kinds';
import type {Thing} from './tile';
export const GARDEN=255,/** Corals stand at most this far from the middle (m): a garden lies whole in its piece. */REACH=6.4;
/** Colours that belong together: upper and lower tables, the head (two), branches, tubes, brain, what lies about (two). */
const LOOKS:readonly (readonly number[])[]=[
 [H.lemon,H.gold,H.violet,H.lilac,H.sky,H.lemon,H.teal,H.rose,H.violet],[H.pink,H.rose,H.sky,H.violet,H.orange,H.lilac,H.violet,H.lemon,H.pink],
 [H.orange,H.peach,H.rose,H.pink,H.lilac,H.gold,H.lime,H.violet,H.orange],[H.lime,H.teal,H.orange,H.gold,H.pink,H.peach,H.rose,H.sky,H.lemon],
 [H.lilac,H.violet,H.gold,H.orange,H.rose,H.sky,H.lemon,H.red,H.teal],
];
export const LOOKS_N=LOOKS.length;
/** How high a kind stands at scale 1. */
const TALL:Partial<Record<KindId,number>>={heap:1.3,table:.62,lettuce:.7,stag:1.1,tubes:1.05,fan:1.15,brain:.62,anemone:.6,buds:.12,star:.1,shell:.2};
/** `x`, `z` = its middle in piece metres, `depth` = metres of water there. */
export function growGarden(g:{x:number;z:number;look:number;seed:number},depth:(x:number,z:number)=>number):Thing[]{
 let q=(g.seed*7919+g.look*31+17)>>>0;const r=()=>{q=(Math.imul(q,1664525)+1013904223)>>>0;return q/4294967296;};for(let i=0;i<4;i++)r();
 const C=LOOKS[g.look%LOOKS.length],a0=r()*6.283,out:Thing[]=[];
 const put=(id:KindId,a:number,far:number,s:number,A:number,B:number,/** Stands on another: this high (m). */lift=0)=>{far=Math.min(far,REACH);const x=g.x+Math.cos(a0+a)*far,z=g.z+Math.sin(a0+a)*far,d=depth(x,z),tall=TALL[id]??1,room=d-.6-lift;if(d<1.3||room<.12)return 0;
  // little water: wide instead of tall, then smaller; the crowns stay under the line
  const st=Math.max(.45,Math.min(1,room/(tall*s)));s=Math.min(s,room/(tall*st));if(s<.25)return 0;
  const nx=(depth(x+.8,z)-depth(x-.8,z))/1.6,nz=(depth(x,z+.8)-depth(x,z-.8))/1.6,L=lift?0:.6,n=Math.hypot(nx,nz,1);
  out.push({kind:kindOf(id),a:A,b:B,x,z,y:-d+lift-(lift?0:.06*s),yaw:r()*6.283,/* it stands square to the slope */tx:nx/n*L,tz:nz/n*L,s,st});return s*st;};
 const [t1,t2,h1,h2,br,tu,bn,s1,s2]=C;
 // the head in the middle, tables in layers on one side, plates on the other
 put('heap',.4,.7,1.25+r()*.5,h1,h2);
 {const s=1.75+r()*.55,h=put('table',0,2.5,s,t1,t2);if(h){put('table',.10,2.35,s*.72,t2,t1,Math.min(.9,.40*h));if(r()<.7)put('table',.42,3.3,s*.55,t1,t2);}}
 {const s=1.5+r()*.5,h=put('lettuce',2.7,2.5,s,t2,s2);if(h)put('lettuce',2.6,2.5,s*.66,s2,t1,Math.min(.8,.34*h));put('lettuce',3.25,3.2,.8+r()*.3,s1,s2);}
 put('brain',1.35,2.5,1.15+r()*.4,bn,h2);put('brain',1.75,3.6,.55+r()*.3,s1,bn);
 put('stag',4.1,2.0,1.25+r()*.35,br,br);put('stag',4.55,2.9,.85+r()*.3,br,s2);put('tubes',5.05,2.3,1.25+r()*.4,tu,tu);put('tubes',5.35,3.1,.75+r()*.3,tu,s1);
 put('fan',5.8,2.9,1.15+r()*.4,s1,h2);put('anemone',3.7,3.3,1+r()*.3,s2,t1);
 for(let i=0;i<9;i++)put('buds',i*.72+r()*.5,3.4+r()*3,1.1+r()*1.1,i%3?i%2?s1:t1:s2,h2);
 put('star',r()*6.283,4.5+r()*1.5,1+r()*.4,H.orange,0);put('shell',r()*6.283,4.4+r()*1.6,1.1,H.peach,H.rose);
 return out;}
