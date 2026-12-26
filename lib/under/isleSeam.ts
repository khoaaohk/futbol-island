/**
 * UNDER-ISLE (Dec 24 2026): the sums of going under and coming up. Pure, no three.js (tests/under-isle.cjs).
 * The sea below is the island's own sea: x and z are the same metres, moved by ORIGIN, and y = 0 is the water line. So both worlds are drawn with
 * the SAME lens, and what parts them on the screen is the real water line on the glass.
 */
import {ORIGIN} from './stretch';
import {hasPiece} from './seaPieces';
import {pieceOf,SEA_LEVEL} from './seaRegions';
import {SEA_LIMIT} from './stretch';
import {edgeAt} from './swim';
export const DIP={/** s: the lens comes down with you, from the first moment (it stayed up for a second and fell in a quarter of one; Dec 25 2026) */in:1.4,/** s: you leave the surface */dive:.03,/** s, coming up: the island wakes behind the picture */settle:.2,/** m under the top: the island comes back behind the picture */meet:1.1,out:1.25,/** The top of the water grows clear before the lens is there, and dull again after it (s): the reef came all at once, in a tenth of a second (owner, Dec 25 2026) */veil:.5,veilIn:.42,veilOut:.38,/** m before the lens: where the water line is on the glass. The further, the slower it goes over it: a third of a second */glass:.72,/** m: how far off the line only one of the two worlds is drawn */clear:.045,/** m: the lens goes to just under the ceiling, not to where the sea's own eye is before you are down */low:-.46,/** s of the way in: the sea's buttons and stick are there; the island's go a little before */hands:.5,
 /** Coming up by itself: at the surface for so long (s), or a fresh press on up, or up held for so long at the top. */idle:2.4,hold:.35,/** m of water: less than this and you stand up */stand:1.25} as const;
const bend=(u:number,a:number,b:number,p:number,q:number,m:number,n:number)=>{const w=b-a,t=(u-a)/w,s=1-t;return p*(1+2*t)*s*s+q*(1+2*s)*t*t+w*t*s*(m*s-n*t);};
/** The lens's way: off at once and quick through the air, then the water takes it: slowly and evenly while the line lies on the glass (.43 .. .72 of the time), and to rest. */
export const sway=(u:number)=>u<=0?0:u>=1?1:u<.433?bend(u,0,.433,0,.655,0,.92):u<.725?bend(u,.433,.725,.655,.93,.92,.7):bend(u,.725,1,.93,1,.7,0);
export const ease=(u:number)=>u<=0?0:u>=1?1:u*u*u*(u*(u*6-15)+10);
export const toLocal=(x:number,z:number)=>({x:x-ORIGIN.x,z:z-ORIGIN.z});
export const toIsle=(x:number,z:number)=>({x:x+ORIGIN.x,z:z+ORIGIN.z});
export {ORIGIN,SEA_LEVEL};
const rim={q:0,nx:0,nz:0};
/** Is there a sea to dive into at this place of the island (island metres)? Everywhere one can swim, up to the very edge of the map. */
export function seaHere(x:number,z:number){const p=pieceOf(x,z);return hasPiece(p.i,p.j)&&edgeAt(SEA_LIMIT,x-ORIGIN.x,z-ORIGIN.z,rim).q<1.0005;}
/** Where you come up: here if it is free water, else the nearest free water (rings, 1 m apart, up to `far` m), or null. */
export function freeSpot(x:number,z:number,free:(x:number,z:number)=>boolean,far=90):{x:number;z:number}|null{if(free(x,z))return{x,z};
 for(let r=1;r<=far;r+=r<14?1:3){const n=Math.min(40,Math.ceil(r*2*Math.PI/1.6)),a0=r*.7;for(let i=0;i<n;i++){const a=a0+i/n*2*Math.PI,X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r;if(free(X,Z))return{x:X,z:Z};}}return null;}
/** The lowest and the highest height of the glass over the water line, for a lens at height `y`: `f`,`r`,`u` = the y parts of ahead, right, up; `tx`,`ty` = half the picture's width and height at 1 m. */
export function glass(y:number,f:number,r:number,u:number,tx:number,ty:number){const m=y+f*DIP.glass,e=(Math.abs(r)*tx+Math.abs(u)*ty)*DIP.glass;return{low:m-e,high:m+e};}
/** 0 = only the island is on the glass, 1 = only the sea below, between = both. */
export const shown=(g:{low:number;high:number}):0|.5|1=>g.low>DIP.clear?0:g.high<-DIP.clear?1:.5;
/** Is it time to come up? `top` = at the surface. Pure state: call once a picture. */
export function createRise(){let idle=0,held=0,last=0,wasTop=true;
 return(dt:number,s:{top:boolean;up:number;fast:boolean;shallow:boolean;steers:boolean;/** Close under the top and on the way up with Up held: he wants out. He hung there for .8 s before anything went on (owner, Dec 25 2026). */soon?:boolean})=>{const fresh=s.up>0&&last<=0&&wasTop&&s.top;held=s.top&&s.up>0?held+dt:0;/* a held way down, a quick racer or somebody steering along the top stays down there longer */idle=s.top&&s.up>=0&&!s.fast?idle+dt*(s.steers?.5:1):0;last=s.up;wasTop=s.top;
  return fresh||!!s.soon&&s.up>0&&!s.fast||held>=DIP.hold||idle>=DIP.idle||s.shallow;};}
/** From one place of the lens to another (0..1) going ROUND the player, never through: he stays in the middle all the way. Writes `o`. */
export function round(a:{x:number;y:number;z:number},b:{x:number;y:number;z:number},k:number,me:{x:number;z:number},o:{x:number;y:number;z:number}){const ax=a.x-me.x,az=a.z-me.z,bx=b.x-me.x,bz=b.z-me.z,ra=Math.hypot(ax,az),rb=Math.hypot(bx,bz);let p=Math.atan2(ax,az),q=Math.atan2(bx,bz);/* out of your own eyes there is no side */if(ra<.8)p=q;if(rb<.8)q=p;
 const t=p+Math.atan2(Math.sin(q-p),Math.cos(q-p))*k,r=ra+(rb-ra)*k;o.x=me.x+Math.sin(t)*r;o.y=a.y+(b.y-a.y)*k;o.z=me.z+Math.cos(t)*r;return o;}
