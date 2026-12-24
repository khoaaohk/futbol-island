/**
 * PADDLE-OUT (Dec 24 2026; owner: "it needs to have a better animation of getting on the board and going out to water"): the sums of the
 * way from The Point into the ride and back. Pure, no three.js (tests/surf-paddle.cjs). World metres of the island; the surfer is told as
 * one place `root` (the soles on the deck, the middle of the board on the water), the camera as a place beside that and a look.
 *
 *  in    take the board out of the backpack, run down the ramp, leap, land on the belly, paddle, sit up. The island's sea hands over
 *        to the ride's while you paddle: along the swell, from the horizon towards you (the overlay in islandRoom.ts)
 *  out   turn on the board, paddle to the ramp, get up, jog to where you stood, board away
 */
import {SEAM,ease,part,turnFor,yawOf} from './islandSeam';
import {POINT} from './islandArea';
const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v,mix=(a:number,b:number,k:number)=>a+(b-a)*k;
export type P2={x:number;z:number};
/** Seconds. [first time in a session, after that]. */
export const OUT={take:[.8,.45],run:[4.3,5.4]/* m/s, middle */,leap:[.46,.4],/** after the landing: the seas change */blend:[.95,.4],over:[1.1,.85],/** hands off the water */rest:[1.85,.8],/** the ride begins */play:[3.22,1.5],/** m the leap carries over the water; s from the first picture of the ride to its first wave, at least */glide:1.9,/** m the swell lifts you */swell:.24,calmSea:4.5,/** a tap from here on skips */skip:1,fade:.4,calm:.5} as const;
/** The way back. `dry` = the picture of the ride fades. */
export const BACK={dry:.45,turn:.5,swim:.55,climb:.5,walk:4.4/* m/s */,away:.38} as const;
/** The ramp off the deck's north edge (islandLook.ts: 3 m long, down to the water) and the places on it. */
export const RAMP={x:81,top:-436.87,foot:-439.7,high:.86,slope:.3096,off:-439.45} as const;
/** Where the belly lands, and the way out to the waves from there: SURF_PLACE's own bearing. The board that waits in the water is a metre east of it. */
export const LAND={x:81.05,z:-441.9} as const,HOME={x:80.95,z:-442.5} as const;
export function floorAt(z:number){if(z>=RAMP.top)return mix(RAMP.high,POINT.y,ease((z-RAMP.top)/.35));return Math.max(RAMP.high-RAMP.slope*(RAMP.top-z),SEAM.sea);}
/** The way over the deck: from where you stand to the middle of the gate, down the ramp; the corner is walked round. */
export function deckWay(from:P2){const gate={x:RAMP.x,z:Math.abs(from.x-RAMP.x)<1.3?Math.min(from.z-.9,-435.4):-435.4},foot={x:RAMP.x,z:RAMP.off},a=Math.hypot(gate.x-from.x,gate.z-from.z),b=Math.hypot(foot.x-gate.x,foot.z-gate.z),len=a+b;
 const at=(s:number,o:P2)=>{if(s<=a&&a>1e-6){const k=Math.max(0,s)/a;o.x=mix(from.x,gate.x,k);o.z=mix(from.z,gate.z,k);}else{const k=Math.min(1,(s-a)/b);o.x=mix(gate.x,foot.x,k);o.z=mix(gate.z,foot.z,k);}return o;},q={x:0,z:0};
 return{len,at(s:number,o:P2){const w=Math.min(.8,s,len-s);o.x=o.z=0;for(let i=-3;i<=3;i++){at(s+w*i/3,q);o.x+=q.x/7;o.z+=q.z/7;}return o;}};}
export type Root={x:number;y:number;z:number;yaw:number;/** m gone over the deck, m/s */gone:number;speed:number;/** which part, 0..1 of it */part:'take'|'run'|'leap'|'water'|'turn'|'swim'|'climb'|'walk';u:number;/** s since the landing (or to it: below 0) */wet:number};
const root=():Root=>({x:0,y:0,z:0,yaw:0,gone:0,speed:0,part:'take',u:0,wet:-9});
/** The board goes under as you land on it, comes up, rocks out. m, rad. */
export const dip=(t:number)=>t<=0?0:-.42*Math.exp(-5.2*t)*Math.sin(8.5*t),nod=(t:number)=>t<=0?0:-.32*Math.exp(-4.6*t)*Math.sin(7.4*t+.35)*ease(t/.08);
const near=(a:number,b:number,k:number)=>a+turnFor(a,b)*k;
/** In: where you are at `t` until the landing; from there the ride's own place takes over (islandRoom.ts). `out` = yaw of the way to the waves. */
export function planOut(stood:{x:number;y:number;z:number},faced:number,out:number,again:boolean){const i=again?1:0,way=deckWay(stood),take=OUT.take[i],run=clamp(way.len/OUT.run[i],again?.55:.7,again?1.8:2.3),leap=OUT.leap[i],land=take+run+leap,o=root(),b:P2={x:0,z:0},v=way.len/run,early=.22/* s: the first step is taken while the board comes down */;
 const go=(t:number)=>{const T=run+early,u=clamp((t-take+early)/T,0,1);/* one step to get going, then an even run */const g=.35,s=u<g?u*u/(2*g):u-g/2;return way.len*s/(1-g/2);};
 return{take,run,leap,land,blend:land+OUT.blend[i],over:OUT.over[i],rest:land+OUT.rest[i],play:land+OUT.play[i],
  at(t:number):Root{o.wet=t-land;const s=go(t);way.at(s,o);o.gone=s;o.speed=(go(t+.02)-go(t-.02))/.04;way.at(Math.min(way.len,s+.3),b);const d=Math.hypot(b.x-o.x,b.z-o.z),want=d>.05?yawOf(b.x-o.x,b.z-o.z):Math.PI;o.yaw=near(faced,want,ease(part(t,[take-.45,take+.15])));o.y=mix(stood.y,floorAt(o.z),ease(s/.3));
   if(t<take){o.part='take';o.u=t/take;}else if(t<take+run){o.part='run';o.u=(t-take)/run;}
   else{const u=o.u=clamp((t-take-run)/leap,0,1),y0=floorAt(RAMP.off);o.part=t<land?'leap':'water';o.x=mix(RAMP.x,LAND.x,u);o.z=mix(RAMP.off,LAND.z,u);o.y=mix(y0,SEAM.sea,u)+4*.62*u*(1-u);o.yaw=near(Math.PI,out,ease(u));o.speed=v;}
   return o;}};}
/** Back: from the board on the water (HOME, looking out) to where you stood. */
export function planBack(stood:{x:number;y:number;z:number},faced:number,out:number,again:boolean){const way=deckWay(stood),k=again?.85:1,A=BACK.turn*k,B=A+BACK.swim*k,C=B+BACK.climb*k,walk=clamp(way.len/BACK.walk,.6,2.2)*k,total=C+walk,o=root(),b:P2={x:0,z:0},ashore=RAMP.foot-.95;
 const go=(u:number)=>{const g=.24,a=u<g?u*u/(2*g):u>1-g?1-g-(1-u)*(1-u)/(2*g):u-g/2;return a/(1-g);};
 return{total,turn:A,swim:B,climb:C,at(t:number):Root{o.gone=0;o.wet=-9;const south=yawOf(RAMP.x-HOME.x,ashore-HOME.z);
   const s=t<B?ease(part(t,[A*.55,B+.1])):1,slide=mix(HOME.z,ashore,s);o.x=mix(HOME.x,RAMP.x,s);o.z=slide;o.y=SEAM.sea;o.yaw=near(out,south,ease(t/(A*1.25)));o.speed=t<B?3:1;
   if(t<A){o.part='turn';o.u=t/A;}else if(t<B){o.part='swim';o.u=(t-A)/(B-A);}
   else if(t<C){const u=o.u=(t-B)/(C-B),e=ease(u);o.part='climb';o.z=mix(ashore,RAMP.off,e);o.x=RAMP.x;o.y=mix(SEAM.sea,floorAt(RAMP.off),ease(u*1.3));o.yaw=south;}
   else{const u=o.u=clamp((t-C)/walk,0,1),s=way.len*(1-go(u));o.part='walk';way.at(s,o);o.gone=way.len-s;o.speed=way.len*(go(Math.min(1,u+.01))-go(Math.max(0,u-.01)))/.02/walk;o.y=mix(floorAt(o.z),stood.y,ease(1-s/.3));way.at(Math.max(0,s-.3),b);const d=Math.hypot(b.x-o.x,b.z-o.z),want=d>.05?yawOf(b.x-o.x,b.z-o.z):yawOf(stood.x-RAMP.x,stood.z-RAMP.off);o.yaw=near(near(south,want,ease(u*4)),faced,ease(part(u*walk,[walk-.42,walk])));}
   return o;}};}
export type Lens={x:number;y:number;z:number;yaw:number;pitch:number;roll:number;fov:number};
export const lens=():Lens=>({x:0,y:0,z:0,yaw:0,pitch:0,roll:0,fov:60});
/**
 * One camera move from lens A to lens B, told round the surfer: the way round, the distance, the height and the look each go over softly.
 * A is where the lens stood beside `at0`; B is given anew in every picture (it floats with the ride). A run is followed a little late.
 */
export function createMove(A:Lens,at0:P2,/** s: from, to; the height is down (or up) at `high` of it */span:readonly [number,number],high=1,/** from this part of the span on the lens stands where the surfer is, not a little behind */late=.25,/** rad/s of the follower */quick=4.6){
 const f={x:at0.x,z:at0.z,vx:0,vz:0},a=Math.hypot(A.x-at0.x,A.z-at0.z),az=yawOf(A.x-at0.x,A.z-at0.z),o=lens();let last=at0,t0=0;void last;
 return(t:number,at:P2,B:Lens,bx:number,bz:number/* B beside the surfer */):Lens=>{let dt=Math.max(0,Math.min(.1,t-t0));t0=t;while(dt>1e-6){const h=Math.min(dt,.01);dt-=h;for(const k of ['x','z'] as const){const v=k==='x'?'vx':'vz';f[v]+=((at[k]-f[k])*quick*quick-2*quick*f[v])*h;f[k]+=f[v]*h;}}
  const k=ease(part(t,span)),ky=ease(part(t,[span[0],span[0]+(span[1]-span[0])*high])),b=Math.hypot(bx,bz),round=turnFor(A.yaw,B.yaw),bz_=yawOf(bx,bz);/* the way round goes with the look, so the surfer stays in the picture */let da=turnFor(az,bz_);if(Math.abs(round)>1.6&&da*round<0)da+=Math.sign(round)*2*Math.PI;
  const c=az+da*k,r=mix(a,b,k),hold=ease(part(t,[mix(span[0],span[1],late),span[1]]))/* the steps and the leap reach the lens only through the follower: no jolt */,cx=mix(f.x,at.x,hold),cz=mix(f.z,at.z,hold);o.x=cx+Math.sin(c)*r;o.z=cz+Math.cos(c)*r;o.y=mix(A.y,B.y,ky);o.yaw=A.yaw+round*k;o.pitch=mix(A.pitch,B.pitch,k);o.roll=mix(A.roll,B.roll,k);o.fov=mix(A.fov,B.fov,k);return o;};}
