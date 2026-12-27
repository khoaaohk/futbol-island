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
export const DIP={/** s: the lens is behind you again, where the sea's own eye has it (it stayed up for a second and fell in a quarter of one; Dec 25 2026) */in:1.35,/** s: from then on the sea's own eye alone has it */rest:2.6,/** s: you leave the surface */dive:.03,/** s, coming up: the island wakes behind the picture */settle:.2,/** m under the top: the island comes back behind the picture, and with Up held you are on your way out from here. So early that the lens need not wait under the ceiling (.6 s; Dec 27 2026), and no earlier: it was out half a second before you */meet:1.55,soon:1.55,/** s: from there to the island's own lens */out:1.45,/** m before the lens: where the water line is on the glass. The further, the slower it goes over it: a third of a second */glass:.72,/** m: how far off the line only one of the two worlds is drawn */clear:.045,/** m: the lens goes to just under the ceiling, not to where the sea's own eye is before you are down ... */low:-.46,/** ... and where there is water enough it goes through and a little on, as you do: with its rest just under the line it had to brake while the line lay on the glass (Dec 27 2026) */deep:-1.1,
 /** Coming up by itself: at the surface for so long (s), or a fresh press on up, or up held for so long at the top. */idle:2.4,hold:.35,/** m of water: less than this and you stand up */stand:1.25} as const;
/** How the lens goes through the water (Dec 27 2026: at .25 m a picture through the air and at .07 with the line on the glass; it hung in it for half a second, .9 s coming up): the same speed all the way through, slow only before and after. m/s; m over and under the water between which it never slows down; s until it is that fast; m/s2 of the push up. */
export const LINE={speed:3.1,over:1.1,under:-.36,off:.42,push:14} as const;
const bend=(u:number,a:number,b:number,p:number,q:number,m:number,n:number)=>{const w=b-a,t=(u-a)/w,s=1-t;return p*(1+2*t)*s*s+q*(1+2*s)*t*t+w*t*s*(m*s-n*t);};
/** The height of the lens on the way down, `t` s after the touch: from `y0` to `low`. `drop` = how far you have sunk (m): a lens as low as your own eyes goes with you, not after you. */
export function fall(t:number,y0:number,low:number,drop=0){const {speed:v,over,under}=LINE;if(t<=0)return y0;if(y0<over+.25)return Math.max(low,y0-Math.max(0,drop));
 const off=Math.min(.8,LINE.off+(y0-2)*(y0>2?.2:.03));if(t<off)return bend(t,0,off,y0,over,0,-v);const b=off+(over-under)/v;if(t<b)return over-(t-off)*v;const d=under-low,T=Math.min(.42,2.7*d/v);return t<b+T?bend(t,b,b+T,under,low,-v,0):low;}
/** ... and on the way up: it goes on as fast as it was (`v0`), is pushed out, and gets slower and slower to where the island's own lens is. */
export function climb(t:number,y0:number,y1:number,v0=0,up=0,all=0){const {speed:v}=LINE;/* your own eyes come up with you (`up` of `all` m so far): from rest they stood still for two pictures first */if(y1<LINE.over+.25)return y0+up+(y1-y0-all)*ease(t/.8)+Math.max(0,all-up)*ease((t-.55)/.7)/* the sea lets you float 5 cm lower than the island does: made up softly, it was made up in one picture at the end */;if(t<=0)return y0;
 v0=Math.max(0,Math.min(v*.9,v0));const a=LINE.push*(1-.6*Math.min(1,v0/2)),on=(v-v0)/a,s=y0+(v0+v)*on/2;if(t<on)return y0+v0*t+a*t*t/2;const top=.6,b=on+Math.max(0,top-s)/v;if(t<b)return s+(t-on)*v;const from=Math.max(top,s),T=Math.min(DIP.out-b,2.1*(y1-from)/v);return t<b+T?bend(t,b,b+T,from,y1,v,0):y1;}
/** On the way up the lens trails a little. Its own place is well over you: it came to the ceiling first and stood there for .35 s until you were near enough (real film, Dec 27 2026). So with Up held it goes just as fast as it needs to be `LOW` when you are `DIP.soon` under the top (`me` m, rising at `rise` m/s), and you break through one after the other. Never over its own place, never down. */
export const LOW=-1;
/** Out of your own eyes: at the surface the swimmer levels off at a stroke (19 degrees in a quarter of a second) and the look went with them, 2.6 degrees in one picture, just as your head
 *  came out (Dec 27 2026). On the way out it goes after them slowly, with the speed it had; the island's own look takes over meanwhile. */
export function createTilt(){let x=0,v=0;return{/** Below: this is how you look now. */is(to:number,dt:number){if(dt>.004){v+=((to-x)/dt-v)*.5;x=to;}},/** On the way out. */after(to:number,dt:number){const e=Math.exp(-3*dt),d=x-to,t=(v+3*d)*dt;v=(v-3*t)*e;return x=to+(d+t)*e;}};}
export function createTrail(){let on=false,y=0,v=0,was=0;return{get on(){return on;},drop(){on=false;},
 /** `own` = where the lens would be, `up` = Up is held and you are on your way. Gives where it is. */
 step(dt:number,own:number,me:number,rise:number,up:boolean){if(dt<=0)return on?y:own;const mine=(own-was)/dt;was=own;if(!on){if(!up)return own;on=true;y=own;v=Math.max(0,Math.min(3,mine));return own;}
  const left=(-DIP.soon-me)/Math.max(.6,rise),to=up?left>.15?Math.max(0,Math.min(3,(LOW-y)/left)):v/* nearly there: it does not brake for the last hand */:Math.max(0,mine)+(own-y)*4;v+=(to-v)*(1-Math.exp(-dt*9));y=Math.min(own,y+v*dt);if(!up&&own-y<.004)on=false;return y;}};}
type Node={name:string;visible:boolean;parent:Node|null;children:Node[];material?:unknown};
/** The island's own splash: white drops with a dark rim and striped rings, meshes of its ball (lib/graphics/ballEffects.ts). There is more than one set of them (the match's flying ball has its own, and that one comes
 *  first): all of them, those of a set that is seen before the others. */
export function inked(island:Node):Node[]{const sets:Node[]=[],look=(o:Node,deep:number)=>{for(const c of o.children){if(c.name==='ball-trail-ribbon')sets.push(o);else if(deep)look(c,deep-1);}},seen=(o:Node|null):boolean=>!o||o.visible&&seen(o.parent);look(island,3);
 return sets.sort((a,b)=>+seen(b)-+seen(a)).flatMap(s=>s.children.filter(o=>/^comic-fx-ball-(ghost|energy|ring)$/.test((o.material as {name?:string}|undefined)?.name??'')));}
/** How clear the top of the water is for a lens so high over it: one looks into it from close by, and hardly from two metres up. By height, not by time: so it is the same on both ways and stands still when you do. */
export const clearAt=(y:number)=>{const u=Math.max(0,Math.min(1,(1.3-y)/1.05));return .82*u*u*(3-2*u);};
/** How much of the glass is under water: 0 .. 1. Sound and light go by it. */
export const share=(g:{low:number;high:number})=>g.high<=0?1:g.low>=0?0:-g.low/(g.high-g.low);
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
/** How far the lens is from its place on the island to the one in the sea (round you, and what it looks at): softly off, softly there. */
export const sway=(u:number)=>ease(u);
/** From one place of the lens to another (0..1) going ROUND the player, never through: he stays in the middle all the way. Writes `o`. */
export function round(a:{x:number;y:number;z:number},b:{x:number;y:number;z:number},k:number,me:{x:number;z:number},o:{x:number;y:number;z:number}){const ax=a.x-me.x,az=a.z-me.z,bx=b.x-me.x,bz=b.z-me.z,ra=Math.hypot(ax,az),rb=Math.hypot(bx,bz);let p=Math.atan2(ax,az),q=Math.atan2(bx,bz);/* out of your own eyes there is no side */if(ra<.8)p=q;if(rb<.8)q=p;
 const t=p+Math.atan2(Math.sin(q-p),Math.cos(q-p))*k,r=ra+(rb-ra)*k;o.x=me.x+Math.sin(t)*r;o.y=a.y+(b.y-a.y)*k;o.z=me.z+Math.cos(t)*r;return o;}
