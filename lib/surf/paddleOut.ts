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
export const OUT={take:[.8,.45],run:[4.3,5.4]/* m/s, middle */,leap:[.46,.4],/** after the landing: the seas change */blend:[.95,.4],over:[1.1,.85],/** hands off the water */rest:[1.85,.8],/** the ride begins: as the glide ends (you lay there for a second and nothing answered; Dec 27 2026) */play:[2.35,1.35],/** m the leap carries over the water; s from the first picture of the ride to its first wave, at least */glide:1.9,/** m the swell lifts you */swell:.24,calmSea:4.5,/** a tap from here on skips */skip:1,fade:.4,calm:.5} as const;
/** The way back. `dry` = the picture of the ride fades. */
export const BACK={dry:.45,turn:.5,swim:.55,climb:.5,walk:4.4/* m/s */,away:.38} as const;
/** The wave that takes you home. s: it runs up the glass, covers it, runs off. m: how high the lens stands over it (the glass is .7 m off: lib/under/isleSeam.ts DIP.glass). */
export const WASH={up:.42,full:.1,down:.46,high:.66,low:-.68} as const;
/** ... and that height `t` s after it began. It comes and goes softly: at one speed it stood in the picture from one frame to the next (Dec 27 2026). */
export function washed(t:number){const u=t<WASH.up+WASH.full?clamp(t/WASH.up,0,1):1-clamp((t-WASH.up-WASH.full)/WASH.down,0,1);return mix(WASH.high,WASH.low,.65*u+.35*ease(u));}
/** The ramp off the deck's north edge (islandLook.ts: 3 m long, down to the water) and the places on it. */
export const RAMP={x:81,top:-436.87,foot:-439.7,high:.86,slope:.3096,off:-439.45} as const;
/** Where the belly lands, and the way out to the waves from there: SURF_PLACE's own bearing. The board that waits in the water lies beside the ramp. */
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
/** s it takes at least to get the board out of the backpack on the run. */
const ROLL=.62;
/** In: where you are at `t` until the landing; from there the ride's own place takes over (islandRoom.ts). `out` = yaw of the way to the waves. */
export function planOut(stood:{x:number;y:number;z:number},faced:number,out:number,again:boolean,/** m/s: they come running, through the gate: no stop, the board comes out on the way */running=0){const i=again?1:0,way=deckWay(stood),rolls=running>1,all=Math.max(ROLL,way.len/clamp(running,3.6,7)),take=rolls?all*.72:OUT.take[i],run=rolls?all*.28:clamp(way.len/OUT.run[i],again?.55:.7,again?1.8:2.3),leap=OUT.leap[i],land=take+run+leap,o=root(),b:P2={x:0,z:0},v=way.len/run,early=rolls?take:.22/* s: the first step is taken while the board comes down */;
 const go=(t:number)=>{const T=run+early,u=clamp((t-take+early)/T,0,1);/* one step to get going, then an even run; who comes running keeps their speed */const g=.35,q=rolls?Math.min(1,running/3.6):0,s=u<g?q*u+(1-q)*u*u/(2*g):u-(1-q)*g/2;return way.len*s/(1-(1-q)*g/2);};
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
/** m: nearer than this a lens looks out of your own eyes; so much higher it goes over your head. */
export const OWN=1.2,OVER=.8;
/**
 * One camera move from lens A to lens B, told round the surfer: the way round, the distance, the height and the look each go over softly.
 * A is where the lens stood beside `at0`; B is given anew in every picture (it floats with the ride). A run is followed a little late.
 */
export function createMove(A:Lens,at0:P2,/** s: from, to */span:readonly [number,number],/** the height at `t` between the first lens's and the last one's; without it both go over together */tall?:(t:number,a:number,b:number)=>number,/** from this part of the span on the lens stands where the surfer is, not a little behind */late=.25,/** rad/s of the follower */quick=4.6,/** m/s: how the surfer moves already */going:P2={x:0,z:0}){
 const f={x:at0.x-going.x*2/quick,z:at0.z-going.z*2/quick/* as far behind a runner as it always is: it neither brakes nor jumps */,vx:going.x,vz:going.z},ax=A.x-f.x,ay=A.z-f.z,/* out of one's own eyes the lens does not go round the body but up and back, over the head */inA=Math.hypot(A.x-at0.x,A.z-at0.z)<OWN,az=inA?A.yaw:yawOf(ax,ay),a=ax*Math.sin(az)+ay*Math.cos(az),rx=ax-a*Math.sin(az),rz=ay-a*Math.cos(az),o=lens();let t0=0;
 return(t:number,at:P2,B:Lens,bx:number,bz:number/* B beside the surfer */):Lens=>{let dt=Math.max(0,Math.min(.1,t-t0));t0=t;while(dt>1e-6){const h=Math.min(dt,.01);dt-=h;for(const k of ['x','z'] as const){const v=k==='x'?'vx':'vz';f[v]+=((at[k]-f[k])*quick*quick-2*quick*f[v])*h;f[k]+=f[v]*h;}}
  const k=ease(part(t,span)),round=turnFor(A.yaw,B.yaw),inB=Math.hypot(bx,bz)<OWN,bz_=inB?B.yaw:yawOf(bx,bz),b=bx*Math.sin(bz_)+bz*Math.cos(bz_),qx=bx-b*Math.sin(bz_),qz=bz-b*Math.cos(bz_);/* the way round goes with the look, so the surfer stays in the picture */let da=turnFor(az,bz_);if(Math.abs(round)>1.6&&da*round<0)da+=Math.sign(round)*2*Math.PI;
  const c=az+da*k,r=inB?mix(mix(a,Math.min(a,4.4),k),b,ease(part(t,[span[1]-1.15,span[1]])))/* into your own eyes only when you stand again */:mix(a,b,k),hold=ease(part(t,[mix(span[0],span[1],late),span[1]]))/* the steps and the leap reach the lens only through the follower: no jolt */,cx=mix(f.x,at.x,hold),cz=mix(f.z,at.z,hold);o.x=cx+Math.sin(c)*r+rx*(1-k)+qx*k;o.z=cz+Math.cos(c)*r+rz*(1-k)+qz*k;o.y=tall?tall(t,A.y,B.y):mix(A.y,B.y,k);
  if(inA||inB){const d=(o.x-at.x)*Math.sin(c)+(o.z-at.z)*Math.cos(c);o.y+=OVER*(1-ease(part(d,[.9,5.4])))*(inA?ease(part(t,[0,Math.max(.45,.15*(span[1]-span[0]))])):ease(part(span[1]+.05-t,[0,.36])));}o.yaw=A.yaw+round*k;o.pitch=mix(A.pitch,B.pitch,k);o.roll=mix(A.roll,B.roll,k);o.fov=mix(A.fov,B.fov,k);return o;};}
/** The lens over the deck's edge (m): under the sign of the gate (its lower edge is 3.03), and high enough that the edge never hides who lands behind it. */
export const EDGE={y:2.45,/** ... and on the way home, until it is well inside the gate */back:2.35} as const;
/** However far back the lens still is (the Original view comes from 33 m), the edge of the deck never hides who is in the water behind it. */
const inSight=(move:ReturnType<typeof createMove>)=>(t:number,at:P2,B:Lens,bx:number,bz:number):Lens=>{const o=move(t,at,B,bx,bz),d=o.z-RAMP.top,s=RAMP.top-at.z;if(d>-.5&&s>.3){const need=RAMP.high+.3+(RAMP.high-.3-SEAM.sea)*Math.max(0,d)/4.4/* m from the edge to them */,e=o.y-need;o.y+=ease(part(t,[0,.6]))*ease(part(s,[.3,4.4]))*ease(part(d,[-.5,.8]))*.5*(Math.sqrt(e*e+.09)-e);}return o;};
/** The gate's sign: a lens that starts on the deck's side of it goes under it; one that already hangs in it sees it dissolve as anything near a lens does. It opens like a gate while the board comes out of the backpack: with the lens on its way below it, its letters filled a third of the picture (main, Dec 27 2026). s, out and home. */
export const SIGN={z:-435.9,low:3.03,under:(A:P2)=>A.z>-434.2,opens:[.2,.8],shuts:[.75,.1]} as const;
/** The football: your first step sends it ahead, it rolls to a post of the gate and waits there: the right one, or the left one if you come from the right (never across your way). */
export const POST={right:82.75,left:79.25,z:-435.75,/** from nearer than this (m): further off it would be a shot */from:5} as const;
export const postFor=(stood:P2)=>stood.x>81.3?POST.left:POST.right;
/** `u` 0..1 of its way to the post at `x`; gives how far it has rolled (m). */
export function roll(from:P2,x:number,u:number,o:P2){const k=1-Math.pow(1-clamp(u,0,1),2.6);o.x=mix(from.x,x,k);o.z=mix(from.z,POST.z,k);return k*Math.hypot(x-from.x,POST.z-from.z);}
/** The lens on the way out: close behind over the boards, through the gate, and down to the ride's own lens only when the deck lies behind it (Dec 27 2026: it sank while they leapt, and the edge hid the landing). */
export const moveOut=(A:Lens,stood:P2,land:number,again:boolean,going?:P2)=>inSight(createMove(A,stood,[.15,land+(again?.75:1.35)],(t,a,b)=>a+(EDGE.y-a)*ease(part(t,[.15,land+.05]))+(b-EDGE.y)*ease(part(t,[land+(again?.05:.15),land+(again?.95:1.55)])),.6,6.4,going));
/** ... and home: from the ride's lens at the board round to where it stood on the deck. */
export const moveBack=(A:Lens,total:number)=>inSight(createMove(A,HOME,[.05,total-.05],(t,a,b)=>{const m=Math.min(b,EDGE.back);return a+(m-a)*ease(part(t,[.05,.90]))+(b-m)*ease(part(t,[total*.36,total-.05]));}));
