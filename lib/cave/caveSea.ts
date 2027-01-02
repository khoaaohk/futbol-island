// THE SEA CAVE, BELOW (?shore=1&cave=1; Jan 2 2027): what the big sea (lib/under/underWorld.ts) asks of the cave: where its floor, roof and walls are for whoever swims and for the lens, its air, its light, its names.
// Everything here is in the sea's LOCAL metres (island minus ORIGIN; y = metres over the water line = the plan's w). Pure sums, no three.js, nothing made per call.
//
// Who is held by the cave's walls and not by the cliff's: whoever is in the plan under its roof (`takes`), and the lens of somebody who is. Before the mouth (pastMouth > SILL) it is the sea's again: there only the
// channel is open, where the cliff's stone has been taken away.
import {GOAL,poolToward} from './shape';
import {ORIGIN} from '../under/stretch';
import {PIECE,PIECE_X0,PIECE_Z0} from '../under/seaRegions';
import {cornerX,cornerZ,halfway,THING,type Carve,type Piece} from '../under/tile';
import {GARDEN} from '../under/gardens';
import {pastMouth,WAY_LENGTH} from './cavePlan';
import {createCaveRides} from './caveRides';
import type {CavePlan,NodeId} from './types';
type P3={x:number;y:number;z:number};type RGB=readonly [number,number,number];
/** Out of the cliffs' rock (shoreWest clearRock): true = it moved p (island x, z). */
export type Rock=(p:{x:number;z:number},r:number)=>boolean;
const sm=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** Something reaches `deep` m into the line of sight and shuts it at `at` (the words of lib/under/eye.ts). */
const grazed=(at:number,deep:number)=>1-(1-at)*Math.min(1,deep/.4);
/** Metres past the mouth's middle where the sea takes over (cavePlan SEA). */
export const SILL=1.2;
/** In the cave one breath never gets lower than this: nobody is lifted against a roof. */
export const LEAST=.12;
/** The water of each cavern: straight ahead, up, down (linear); the line said once, as you arrive. */
export type Cavern={id:'A'|'B'|'C'|'D'|'L'|'S';name:string;line:string;r:number;ahead:RGB;up:RGB;down:RGB;/** how much of it goes with the hour */sun:number};
export const CAVERNS:readonly Cavern[]=[
 {id:'A',name:'The Glass Hall',line:'So clear you can see right through the fish. Look first, then move.',r:13,ahead:[.016,.190,.290],up:[.055,.345,.435],down:[.010,.095,.170],sun:1},
 {id:'B',name:'The Night Pitch',line:'Somebody drew a pitch in lights. Four lamps, two goals: who takes the kick-off?',r:13,ahead:[.007,.024,.082],up:[.020,.045,.140],down:[.004,.018,.050],sun:0},
 {id:'C',name:'The Garden of Arms',line:'Some open their arms, some close them. Spread out with the ball, stay close without it.',r:11,ahead:[.085,.042,.150],up:[.270,.120,.190],down:[.070,.026,.100],sun:.3},
 {id:'D',name:'The Silver Gate',line:'A wall of nine before a goal of stone. Where is the gap?',r:10,ahead:[.050,.145,.250],up:[.190,.330,.440],down:[.030,.090,.160],sun:1},
 {id:'L',name:'The Dressing Room',line:'There is dry sand up here.',r:5.5,ahead:[.090,.125,.135],up:[.34,.23,.15],down:[.035,.070,.085],sun:.3},
 {id:'S',name:'The Side Cave',line:'Quiet in here. Somebody is asleep.',r:5,ahead:[.012,.045,.105],up:[.03,.08,.16],down:[.008,.026,.060],sun:.2},
];
/** Under the pool: the hall's own water, never the open sea's sky blue. */
const POOLED={r:6.5,ahead:[.030,.190,.260] as RGB,up:[.070,.300,.370] as RGB,down:[.014,.090,.160] as RGB,sun:1};
/** Between the caverns. */
const WAY:readonly [RGB,RGB,RGB]=[[.018,.080,.145],[.045,.140,.215],[.010,.042,.086]];
/** What the water's numbers look like to us (lib/under/water.ts WaterUniforms; tests hand over plain vectors). */
type V3=P3&{set(x:number,y:number,z:number):unknown};type U3={value:V3};
export type CaveWater={uAhead:U3;uUp:U3;uDown:U3;uSide:U3;uGlow:U3;uOutCol:U3;uKey:U3;uSkinKey:U3;uAbove:U3;uBelow:U3;uFill:U3;uRay:{value:number}};
/** What sunset and night make of the water where the day comes in. */
const HOUR:readonly [RGB,RGB]=[[1.75,.78,.80],[.30,.42,.66]];
export type CaveSea=ReturnType<typeof createCaveSea>;
export function createCaveSea(plan:CavePlan,rock:Rock){
 const {E,O,P}=plan.nodes,OL=Math.hypot(O.x-E.x,O.z-E.z),ox=(O.x-E.x)/OL,oz=(O.z-E.z)/OL,side=(x:number,z:number)=>(x-E.x)*oz-(z-E.z)*ox;
 let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const n of Object.values(plan.nodes)){x0=Math.min(x0,n.x-n.half);x1=Math.max(x1,n.x+n.half);z0=Math.min(z0,n.z-n.half);z1=Math.max(z1,n.z+n.half);}
 const near=(x:number,z:number,m:number)=>x>x0-m&&x<x1+m&&z>z0-m&&z<z1+m,p={x:0,y:0,z:0},w2={x:0,z:0};
 /** Past the sill: the sea's. (Nothing of the cave lies on that side of it; cavePlan atSea ends 16 m out, but a lens may hang further off.) */
 /* (the line runs on to the east through the Silver Gate's outer wall: there only what lies outside the walls is the sea's, or one swam out through the rock) */const atSea=(x:number,z:number)=>pastMouth(x,z)>SILL&&(Math.abs(side(x,z))<14||plan.q(x,z)>=1.3);
 /** In the plan, and not past the sill. */
 const within=(x:number,z:number)=>near(x,z,0)&&plan.q(x,z)<1&&!atSea(x,z);
 /** The cave holds this point: in the plan and under its roof. Over the mouth's roof it is the cliff that holds. */
 const takes=(x:number,y:number,z:number)=>within(x,z)&&y<plan.roofAt(x,z)+.45;
 /** Back inside, r clear; toward the sill r runs out, so that nobody is shifted as he crosses it. */
 const keep=(o:P3,r:number)=>{const k=Math.abs(side(o.x,o.z))<8?sm(SILL+.05,-.9,pastMouth(o.x,o.z)):1;return plan.keepIn(o,Math.max(Math.min(r,.34),r*k));};
 /** How far a point would have to move to be free, r clear (0 = it is free). */
 const lack=(x:number,y:number,z:number,r:number)=>{if(atSea(x,z)||!near(x,z,1)){if(plan.q(x,z)<1)return 0;w2.x=x;w2.z=z;return rock(w2,r)?Math.hypot(w2.x-x,w2.z-z):0;}p.x=x;p.y=y;p.z=z;return keep(p,r)?Math.hypot(p.x-x,p.y-y,p.z-z):0;};
 /** Under the pools' open tops the lens' roof goes up little by little from that of the tunnel it comes out of: at the rim, at once, it threw the lens up by a metre. 99 = no tunnel that way. */
 const rise=(x:number,z:number)=>{const rim=poolToward(x,z),pool=Math.hypot(x-P.x,z-P.z)<rim,n=pool?P:plan.nodes.L,half=pool?rim:n.half,d=Math.hypot(x-n.x,z-n.z)||.01,k=(half+.02)/d,r=plan.roofAt(n.x+(x-n.x)*k,n.z+(z-n.z)*k);return r===r&&r<90?Math.max(r,-5)-.45+(half-d)*1.5:99;};
 /** The swimmer: in the cave; near it; metres to the sea's mouth; the cavern they are in; seconds without getting on. */
 const me={inside:false,/** in it, or right before its mouth: the lens may still hang in there, and belongs to the cave */held:false,close:false,deep:0,exit:99,cavern:null as Cavern|null,still:0,/** the hour, read off the sun's own colour (water.ts LIGHT key): 0..1 sunset, 0..1 night */dusk:0,night:0};let sx=1e9,sz=1e9,ride=0;
 const X=(v:number)=>v+ORIGIN.x,Z=(v:number)=>v+ORIGIN.z;
 const moods=[...CAVERNS.map(c=>({...c,n:plan.nodes[c.id]})),{...POOLED,n:P}];const way={x:0,z:0,to:'E' as 'P'|'L'|'E'},mix=[0,0,0,0,0,0,0,0,0];
 /** What one rides in here (caveRides.ts). */const rides=createCaveRides(plan,ORIGIN,(x,z)=>atSea(x,z)?pastMouth(x,z):-9,SILL);
 /** The same push for a big body, at most a hand's breadth a picture: the rest its outline does. */const soft=(o:P3,r:number)=>{const x=o.x,y=o.y,z=o.z;if(!rides.free(o,r))return false;const d=Math.hypot(o.x-x,o.y-y,o.z-z);if(d>.05){const f=.05/d;o.x=x+(o.x-x)*f;o.y=y+(o.y-y)*f;o.z=z+(o.z-z)*f;}return true;};
 return{
  plan,me,rides,takes:(x:number,y:number,z:number)=>takes(X(x),y,Z(z)),
  at:ORIGIN,/** A place of the plan in local metres. */local:(id:NodeId)=>({x:plan.nodes[id].x-ORIGIN.x,z:plan.nodes[id].z-ORIGIN.z}),/** Metres along the main way, from the pool. */along:(s:P3)=>plan.along(X(s.x),Z(s.z))*WAY_LENGTH,
  /** Once a picture, first: where the swimmer is. */
  look(s:P3&{yaw?:number},dt:number){const x=X(s.x),z=Z(s.z);me.close=near(x,z,16);me.exit=Math.hypot(x-E.x,z-E.z);/* (who was inside and has only grazed a wall or a low roof is inside still, and is pushed back) */const graze=me.inside&&!atSea(x,z)&&s.y<-.9&&plan.q(x,z)<1.3;me.inside=me.close&&(takes(x,s.y,z)||graze);me.held=me.inside||me.exit<11&&s.y<-1.5&&plan.q(x,z)<1.4;me.cavern=null;if(me.inside)for(const c of CAVERNS){const n=plan.nodes[c.id];if(Math.hypot(x-n.x,z-n.z)<c.r+.5){me.cavern=c;break;}}
   if(!me.inside){me.still=0;sx=1e9;}else if(Math.hypot(x-sx,z-sz)>2.2){sx=x;sz=z;me.still=0;}else me.still+=dt;rides.look(s,me.inside,dt);},
  /** Metres from the swimmer to the cave's outermost walls (0 = over or in it). */away(s:P3){const x=X(s.x),z=Z(s.z);return Math.hypot(Math.max(0,x0-x,x-x1),Math.max(0,z0-z,z-z1));},
  /** Too small for what one rides: only the Dressing Room with its sand. There one swims. */
  tight(s:P3){if(!me.inside)return false;const L=plan.nodes.L;return Math.hypot(X(s.x)-L.x,Z(s.z)-L.z)<4.6;},
  /** The floor under a point of the cave; NaN = ask the sea. Before the sill the sand is the sea's. */
  floor(lx:number,lz:number){const x=X(lx),z=Z(lz);return within(x,z)?plan.floorAt(x,z):NaN;},
  /** The same for the swimmer inside and their lens: also just past a wall there is an answer, that of the nearest place inside. */
  floorNear(lx:number,lz:number){const x=X(lx),z=Z(lz);if(!me.held||atSea(x,z))return NaN;if(within(x,z))return plan.floorAt(x,z);p.x=x;p.y=-8;p.z=z;plan.keepIn(p,.3);return plan.floorAt(p.x,p.z);},
  /** The longest arm of the lens in here (m): the far views would see the back of the next rock. */reach:()=>me.held?8:99,
  /** The highest the lens may be. 99 = open. */
  roof(lx:number,lz:number){const x=X(lx),z=Z(lz);let over=0;if(atSea(x,z)){/* before the mouth its roof goes on as a slope up to the surface: where it ended at one line, the lens jumped up by a metre */const u=pastMouth(x,z)-SILL;if(!me.held||u>9)return 99;over=u+.15;}else if(!me.held&&!within(x,z))return 99;p.x=x-ox*over;p.y=-8;p.z=z-oz*over;over*=.55;if(plan.q(x,z)>=.97)plan.keepIn(p,.35);const r=plan.roofAt(p.x,p.z);if(r!==r||over>0&&r>90)return 99;if(r<=90){/* the bar of the Silver Gate hangs under the roof: the lens goes low enough, before it and behind it, that the bar never stands between it and you */const u=(x-GOAL.x)*GOAL.ox+(z-GOAL.z)*GOAL.oz,v=(x-GOAL.x)*GOAL.oz-(z-GOAL.z)*GOAL.ox,bar=Math.abs(v)<6?GOAL.bar-.35+.36*Math.sqrt(u*u+.5):99;return Math.min(r-.45+over,bar);}return rise(p.x,p.z);},
  /** Out of the cave's rock. true = the cave has answered: neither the cliff nor the sand's banks push. */
  push(o:P3,r:number,eye:boolean){const x=X(o.x),z=Z(o.z);if(!near(x,z,10))return false;if(atSea(x,z)){/* in the mouth's water one is free; over its roof the cliff holds as it does beside it */const over=sm(-2.3,-1.6,o.y),q=plan.q(x,z);if(!over&&q>.9&&q<1.7&&pastMouth(x,z)<6){/* between the mouth's cheeks, still within the cliff's line: back into the channel, sideways; the cliff's own push would throw one out to sea */w2.x=x;w2.z=z;if(rock(w2,.02)){const d=-Math.sign(side(x,z))*Math.min(.7,(q-.9)*3);/* `side` grows along (oz, -ox) */o.x+=oz*d;o.z-=ox*d;return true;}}if(q<1&&!over)return true;
    /* beside the mouth its lip of worn stone stands out from the cliff */if(Math.hypot(x-E.x,z-E.z)<9&&o.y<1){w2.x=x;w2.z=z;if(rock(w2,r+.35+.9*sm(8,4.5,Math.hypot(x-E.x,z-E.z)))){const k=Math.max(over,sm(1,1.3,q));o.x+=(w2.x-x)*k;o.z+=(w2.z-z)*k;}return true;}return false;}
   if(!(eye?me.held:me.inside)&&!takes(x,o.y,z))return false;p.x=x;p.y=o.y;p.z=z;if(!eye&&r>.52&&rides.k>.5&&pastMouth(x,z)<-1?soft(p,Math.min(.6,r)):keep(p,Math.min(.6,eye?r+.25:r))){o.x=p.x-ORIGIN.x;o.y=p.y;o.z=p.z-ORIGIN.z;}return true;},
  /** How much of the line from the swimmer (a) to the lens (b) is free, 0..1; only asked while `me.close`. */
  sight(a:P3,b:P3,r:number){const ax=X(a.x),az=Z(a.z),dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,L=Math.hypot(dx,dy,dz);if(L<.3)return 1;const n=Math.min(16,Math.ceil(L/.45));let m=1;for(let i=1;i<=n;i++){const t=i/n;if(t*L<.4)continue;const d=lack(ax+dx*t,a.y+dy*t,az+dz*t,r);if(d>.01){m=Math.min(m,grazed((i-1)/n,d));if(d>.4)break;}}return m;},
  /** Last of all, the lens as it stands: inside the walls, and with a free line to the swimmer. It moves along that line, so they stay where they are in the picture. */
  lens(c:P3,s:P3){if(!me.held){/* (out at sea, the lens still in the mouth) */const x=X(c.x),z=Z(c.z);if(near(x,z,0)&&takes(x,c.y,z))this.push(c,-.15,true);if(!me.close||me.exit>14||s.y>-.6)return;}const sy=s.y+.2;const most=Math.hypot(c.x-s.x,c.z-s.z)>9?32:12;/* (thrown into the next way: all the way back) */let n=0;for(;n<most;n++){let free=true;const ax=X(s.x),az=Z(s.z),dx=c.x-s.x,dy=c.y-sy,dz=c.z-s.z,L=Math.hypot(dx,dy,dz);if(L<.9)break;const k=Math.min(16,Math.ceil(L/.4));for(let i=1;i<=k&&free;i++){const t=i/k;if(t*L>.5&&lack(ax+dx*t,sy+dy*t,az+dz*t,.16)>.02)free=false;}if(free)break;c.x-=dx*.09;c.y-=dy*.09;c.z-=dz*.09;}
   const x=X(c.x),z=Z(c.z);if(within(x,z)||me.held&&!atSea(x,z)&&plan.q(x,z)<2.5/* (just in a pillar's skin) */){if(plan.roofAt(x,z)>90)c.y=Math.min(c.y,Math.max(rise(x,z),s.y-3));this.push(c,-.15,true);}},
  /** Held Up under the roof: toward the nearest opening. */
  out(s:P3){const x=X(s.x),z=Z(s.z);if(Math.hypot(x-E.x,z-E.z)<4){/* in the mouth itself: on, out to sea */way.x=ox;way.z=oz;way.to='E';return way;}return plan.wayOut(x,z);},
  under(s:P3){return me.inside&&s.y>plan.roofAt(X(s.x),Z(s.z))-1.15;},
  leastBreath:(_x:number,_z:number)=>me.inside?LEAST:0,
  springs:plan.springs.map(s=>({x:s.x-ORIGIN.x,y:plan.floorAt(s.x,s.z)+.1,z:s.z-ORIGIN.z})),
  /** 0 at the openings and in the sea .. 1 where no daylight comes. */
  dark(c:P3){const x=X(c.x),z=Z(c.z);if(!near(x,z,2)||!takes(x,c.y-.3,z)&&!me.inside)return 0;const u=-pastMouth(x,z),d=Math.hypot(x-E.x,z-E.z);return sm(1,15,Math.max(Math.abs(side(x,z))<8?u:15,d-3));},
  /** The open sea cannot be seen from here. */
  alone(c:P3){return me.inside&&takes(X(c.x),c.y,Z(c.z))&&Math.hypot(X(c.x)-E.x,Z(c.z)-E.z)>26;},
  /** The colours of the water where the lens is, after the sea has set its own (water.ts setMood); eased, so that no cavern begins with a line. */
  water(U:CaveWater,c:P3,dt:number){{const k=U.uSkinKey.value,g=k.y/Math.max(.001,k.x);me.night=sm(.92,1.08,g);me.dusk=sm(.79,.64,g);}const to=this.dark(c);ride+=(to-ride)*(dt>0?1-Math.exp(-dt*3):1);me.deep=ride;const k=ride;if(k<.002)return;
   const x=X(c.x),z=Z(c.z);let sum=0;for(let i=0;i<9;i++)mix[i]=0;for(const q of moods){const n=q.n,v=sm(q.r+7,q.r-3,Math.hypot(x-n.x,z-n.z));if(v<=0)continue;const s=v*Math.max(0,1-sum);sum+=s;for(let i=0;i<3;i++){const h=s*(1+(HOUR[0][i]-1)*me.dusk*q.sun)*(1+(HOUR[1][i]-1)*me.night*q.sun);mix[i]+=q.ahead[i]*h;mix[3+i]+=q.up[i]*h;mix[6+i]+=q.down[i]*h;}}
   for(let i=0;i<3;i++){mix[i]+=WAY[0][i]*(1-sum);mix[3+i]+=WAY[1][i]*(1-sum);mix[6+i]+=WAY[2][i]*(1-sum);}
   const to3=(u:U3,o:number,m:number,a:number)=>{const v=u.value;v.set(v.x+(mix[o]*m+a-v.x)*k,v.y+(mix[o+1]*m+a-v.y)*k,v.z+(mix[o+2]*m+a-v.z)*k);},less=(u:U3,m:number)=>{const v=u.value,f=1-(1-m)*k;v.set(v.x*f,v.y*f,v.z*f);};
   to3(U.uAhead,0,1,0);to3(U.uUp,3,1,0);to3(U.uDown,6,1,0);/* the light on those who swim here: the water's own, never so little that one cannot see them */to3(U.uAbove,3,.9,.10);to3(U.uBelow,0,.9,.06);less(U.uSide,0);less(U.uGlow,0);less(U.uOutCol,0);less(U.uKey,.10);less(U.uSkinKey,.30);less(U.uFill,.62);U.uRay.value*=1-.94*k;},
 };}
/** How far beside the ways the sand is dug away, and how far under the cave's own floor it lies there. */
const DIG=5.6,SINK=1.8;
/**
 * The sea's own floor has no depth under land. A piece of it is dug out where the cave runs (only then is there room for it), and what stood there is taken away. At the mouth only the channel is opened, softly. Answers the things that stay,
 * or null = this piece has nothing to do with the cave.
 */
export function carver(plan:CavePlan,rock:Rock):Carve{const w2={x:0,z:0},/** So far inside the cliff nobody sees from the sea what the floor does. */behind=(x:number,z:number)=>{w2.x=x;w2.z=z;return rock(w2,.5)&&Math.sqrt((w2.x-x)*(w2.x-x)+(w2.z-z)*(w2.z-z))>.8;};const E=plan.nodes.E,O=plan.nodes.O,OL=Math.hypot(O.x-E.x,O.z-E.z),OUT={x:(O.x-E.x)/OL,z:(O.z-E.z)/OL},ids=plan.edges.map(([a,b])=>[plan.nodes[a],plan.nodes[b]] as const);
 /** metres beside the nearest wall (below 0 = inside), and the floor there */
 const at={d:99,y:0},ask=(x:number,z:number)=>{at.d=99;at.y=0;for(const [a,b] of ids){const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz))),s=t*t*(3-2*t),d=Math.hypot(x-a.x-dx*t,z-a.z-dz*t)-a.half-(b.half-a.half)*s;if(d<DIG)at.y=Math.min(at.y,a.floor+(b.floor-a.floor)*s);if(d<at.d)at.d=d;}return at;};
 const room=(x:number,z:number)=>{const d=ask(x,z).d;return d>DIG+2||d>1.6&&Math.hypot(x-E.x,z-E.z)<26&&pastMouth(x,z)>-.5;};return(p:Piece)=>{const X1=p.x0+PIECE,Z1=p.z0+PIECE;if(!Object.values(plan.nodes).some(n=>n.x>p.x0-20&&n.x<X1+20&&n.z>p.z0-20&&n.z<Z1+20))return null;const m=p.n+3;
  for(let j=-1;j<=p.n+1;j++)for(let i=-1;i<=p.n+1;i++){const real=i>=0&&j>=0&&i<=p.n&&j<=p.n,x=p.x0+(real?cornerX(p,i,j):i)*p.step,z=p.z0+(real?cornerZ(p,i,j):j)*p.step,q=ask(x,z);if(q.d>=DIG)continue;const u=pastMouth(x,z),k=(j+1)*m+i+1,was=p.h[k]/1024;
   /* out in the sea: no pit beside the way, and no deeper than the way itself */const inner=Math.abs((x-E.x)*OUT.z-(z-E.z)*OUT.x)>8&&(was<.5||q.d<3.4&&behind(x,z))/* the tunnel to the Silver Gate runs close to the shore: what real sea floor reaches in over it, under the cliff, goes too (it stood in the tunnel as a pale slab) */,sea=!inner&&Math.hypot(x-E.x,z-E.z)<26?sm(-3.5,-.5,u):0,/* elsewhere only what has no water over it: the real sea's floor stays, however near a cavern comes to the shore *//* (under the cliff by the mouth the beach's own shallows lie half a metre deep and more: they stood in the channel as a slab) */deepIn=Math.hypot(x-E.x,z-E.z)<16&&u<.5&&q.d<2.4,land=was<.5||inner||deepIn&&q.d<1.6,want=-q.y+SINK*(1-sea)+.25*sea,share=Math.max(deepIn?sm(2.4,1,q.d):0,(1-sea)*(was<.5||inner?1:0)+sea*sm(2.2,-.2,q.d)*sm(9,4,u)),to=was+(Math.max(was,want)-was)*share;/* and nothing grows there */if(real&&(sea>.5?q.d<1.5:land))p.ground[(j*(p.n+1)+i)*3+1]=0;if(to>was+.001){p.h[k]=Math.round(Math.min(63.9,to)*1024);}}
  /* halfway between two corners of a coarser neighbour: on the line between them, as it is drawn over there */if(p.slid)for(let s=0;s<4;s++)if(p.near[s])for(let t=1;t<p.n;t++)if(halfway(p,s,t)){const o=(v:number)=>s===0?(v+1)*m+1:s===1?(v+1)*m+p.n+1:s===2?m+v+1:(p.n+1)*m+v+1;p.h[o(t)]=Math.round((p.h[o(t-1)]+p.h[o(t+1)])/2);}
  const t=p.things,left:number[]=[];for(let k=0;k<p.count;k++){const o=k*THING,x=p.x0+t.getUint16(o+4,true)/65535*PIECE,z=p.z0+t.getUint16(o+6,true)/65535*PIECE;if(ask(x,z).d>(t.getUint8(o)===GARDEN?7:2.2))left.push(k);}
  if(left.length<p.count){const a=new Uint8Array(left.length*THING);left.forEach((k,n)=>a.set(new Uint8Array(t.buffer,t.byteOffset+k*THING,THING),n*THING));p.things=new DataView(a.buffer);p.count=left.length;}return room;};}
/** The pieces the cave runs through (tests). */
export const cavePieces=(plan:CavePlan)=>[...new Set(Object.values(plan.nodes).map(n=>Math.floor((n.x-PIECE_X0)/PIECE)+'_'+Math.floor((n.z-PIECE_Z0)/PIECE)))];
