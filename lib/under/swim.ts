/**
 * The dive as numbers: one thumb in, a diver out. Pure (no three.js, no DOM, no clock, nothing allocated in `step`).
 *   the stick       ahead where the eye looks, sideways turns, back = slow, then backwards (the island's jetpack, the dive spots)
 *   rise            two held buttons: up and down. With the stick a smooth slope, the body tilts; alone straight up and down
 *   tilt, aim       where the look-round finger points: going ahead follows it, gently
 *   let go          glide, level out, hover
 *   breath          one breath is long; gliding makes it longer; bubble springs and the surface fill it. Empty = the water lifts you up
 *                   gently, you keep steering, nothing is lost.
 *   wing (0..1)     you lie on the manta: faster, wide turns, one breath lasts three times as long; `boost` only works with it
 */
export const SWIM={top:4.3,go:1.7,drag:.62,turn:1.75,turnEase:5,pitch:1.12,pitchEase:3.2,rest:-.06,floorGap:.62,body:.5,breath:75,glide:.5,hard:1.25,fillTop:3.5,fillVent:2.2,low:.22,lift:2.7} as const;
/** The manta glider: the same swimmer with other numbers, the first step up from swimming (owner, Dec 26 2026); wide turns, needs room, not below `deep`. Up through the surface faster than `leap` it flies. `rush` = boosting. */
export const MANTA={top:8,rush:12,go:1.15,drag:.42,turn:1.12,turnEase:3.4,pitch:.82,pitchEase:2.6,breath:240,body:1.0,floorGap:1.0,deep:16,leap:6.2,up:7.6,fall:9.8,/** Seconds from half shut to wide open. */open:.9,shut:.55} as const;
/** Seconds a trick takes. */
export const TRICK={roll:.8,loop:1.15,/** the manta's barrel roll */barrel:1.05} as const;
export type SwimInput={/** Thumb: right and AHEAD are plus, each -1..1. */x:number;y:number;hold:boolean;/** The held buttons: 1 = up, -1 = down. */rise?:number;/** The look-round finger: how far the eye is turned (rad, as yaw) and tilted (up is plus). */aim?:number;tilt?:number;/** Go faster now (whatever you travel in). */boost?:boolean};
/** What the held up / down buttons do: `slope` = part of the steepest climb while going ahead, metres a second alone. `back` = backwards, `plunge` = how deep "Dive in" takes you. */
export const LIFT={slope:.66,swim:2,manta:2.4,back:1.5,plunge:3.1} as const;
/** The stick as speed: -1 = backwards .. 0 .. 1 = all you have (a thumb near the rim is enough). Sideways is ahead too: you turn as you go. */
export function onward(i:SwimInput){const m=i.hold?Math.min(1,Math.hypot(i.x,i.y)):0;if(m<.02)return 0;const c=i.y/m,k=Math.min(1,m*1.35);return c>=-.4?k:c<=-.8?-k:k*((c+.8)/.4*2-1);}
/** Sideways, and round to where the look finger points while you go ahead. */
export const turning=(i:SwimInput,go:number)=>{const x=i.hold?Math.max(-1,Math.min(1,i.x)):0;return go>0&&i.aim?Math.max(-1,Math.min(1,x-i.aim*1.3)):x;};
export type SwimState={x:number;y:number;z:number;yaw:number;/** Nose up is plus (rad). */pitch:number;roll:number;speed:number;yawV:number;breath:number;/** 0 = at the surface, 1 = well under. */under:number;lifting:boolean;effort:number;time:number;vx:number;vy:number;vz:number;atTop:boolean;edge:number;/** 0 = swimming .. 1 = you lie on the manta. */wing:number;/** How big the manta is (not given: 1); less in the sea cave. */size?:number;/** In the air after a leap. */air:boolean;/** On its way out through the top: in a moment it leaps. */leaps:boolean;/** 0..1, eased. */boost:number;/** 0..1: the push at the start of a boost, gone again after about a second. */surge:number;/** A trick under way: turned so far (rad, only what you see). */spin:number;loop:number;/** Bounced off an animal: carried this way (m/s), less and less. */kx:number;ky:number;kz:number};
/** Between your step and who is in the way (bump.ts), as plain numbers (handed over they would be wrapped up and thrown away): 0 dt, 1..3 how you want to go (m/s); back come 4 = this share of your speed is taken, 5 = somebody was met. */
export const MEET=new Float64Array(6);
/** The bounce runs out. */
export const unbounce=(s:SwimState,dt:number)=>{const e=Math.exp(-dt*3.6);s.kx*=e;s.ky*=e;s.kz*=e;if(s.kx*s.kx+s.ky*s.ky+s.kz*s.kz<1e-4)s.kx=s.ky=s.kz=0;};
/** Where the sea ends: an ellipse, or (`corner`) a box with round corners of so many metres. */
export type Limit={x:number;z:number;rx:number;rz:number;corner?:number};
/** `q` = 1 at the edge; (nx, nz) points out. */
export function edgeAt(L:Limit,x:number,z:number,o:{q:number;nx:number;nz:number}){const a=(x-L.x)/L.rx,b=(z-L.z)/L.rz;let u=a/L.rx,v=b/L.rz;if(L.corner){/* metres to the edge, over the box's half height: 1 on the edge, all along it */const r=L.corner,m=Math.sign(x-L.x),n=Math.sign(z-L.z),p=Math.abs(x-L.x)-L.rx+r,q=Math.abs(z-L.z)-L.rz+r,round=p>0&&q>0;o.q=1+((round?Math.hypot(p,q):Math.max(p,q))-r)/L.rz;u=round?m*p:p>=q?m:0;v=round?n*q:p>=q?0:n;}else o.q=Math.hypot(a,b);const l=Math.hypot(u,v)||1;o.nx=u/l;o.nz=v/l;return o;}
export type SwimPlace={/** y of the floor. */floor(x:number,z:number):number;/** Push the point out of solid things (writes p). */push(p:{x:number;y:number;z:number},r:number):void;/** The animals first (writes p, MEET), then the walls. */meet?(p:{x:number;y:number;z:number}):void;vents:readonly {x:number;z:number}[];limit:Limit;/** Joined to the island: the manta runs under the bright ceiling, not on it (its highest here; without it: as you float). */top?(x:number,z:number,gap:number,rest?:number,ceil?:number):number;/** May it leap here? */mayLeap?():boolean;/** Where there is rock overhead (the sea cave) one breath never gets lower than this: nobody is lifted against it. */leastBreath?(x:number,z:number):number;/** The sea cave (lib/cave/caveRides.ts): the manta is a smaller one there, its whole outline held between the walls. */cave?:{size(w:'manta'):number;manta():typeof MANTA;fit(w:'manta',e:number,o:{x:number;y:number;z:number;yaw:number;pitch:number;roll:number;stiff?:boolean;way?:number}):boolean}|null;/** How fast you may go on (m/s): the floor ahead may still be on its way (stream.ts); it slows down no harder than the lens goes along with. */most?():number};
export type SwimEvent='down'|'up'|'low'|'empty'|'full'|'leap'|'splash'|/** The manta goes no deeper. */'deep-end';
/** Along a tall wall: from `top` m under the water line it no longer lifts you, softly from `soft` m below that; a swimmer turns along it with this share of the manta's turn. */
const SLIDE={top:1.7,soft:1.4,turn:.35} as const;
/** Pushing on and getting nowhere for `after` seconds: the stick lets go of the nose, so that it can come round along the rock (0..1). Before Dec 25 2026 a stick that kept steering at a sign behind the rock held it there for good. */
export const letGo=(jam:number,after=.35)=>Math.max(0,Math.min(1,(jam-after)/.3));
const ease=(a:number,b:number,k:number,dt:number)=>a+(b-a)*(1-Math.exp(-dt*k));
/** What can leap: the manta you lie on, the sailfish you sit in (drive.ts). */
export type Flyer={x:number;y:number;z:number;yaw:number;yawV:number;pitch:number;vx:number;vy:number;vz:number};
/** In the air: only its weight pulls; the nose follows the way it flies. true = it is at the water line again, coming down. `p` and `rim` are only working room. */
export function flight(o:Flyer,p:{x:number;y:number;z:number},dt:number,ix:number,fall:number,body:number,gap:number,place:Pick<SwimPlace,'floor'|'push'|'limit'>,rim:{q:number;nx:number;nz:number}):boolean{o.vy-=fall*dt;o.yawV=ease(o.yawV,-ix*.5,2,dt);o.yaw+=o.yawV*dt;const flat=Math.hypot(o.vx,o.vz);p.x=o.x+Math.sin(o.yaw)*flat*dt;p.z=o.z+Math.cos(o.yaw)*flat*dt;p.y=o.y+o.vy*dt;if(edgeAt(place.limit,p.x,p.z,rim).q>.99||place.floor(p.x,p.z)>-1.6){p.x=o.x;p.z=o.z;}place.push(p,body);const f=place.floor(p.x,p.z)+gap;if(p.y<f)p.y=f;
 o.vx=Math.sin(o.yaw)*flat;o.vz=Math.cos(o.yaw)*flat;o.x=p.x;o.y=p.y;o.z=p.z;o.pitch=ease(o.pitch,Math.atan2(o.vy,Math.max(4,flat)),7,dt);return o.y<-.15&&o.vy<0;}
export function createSwim(place:SwimPlace,start:{x:number;z:number;yaw:number},on:(e:SwimEvent)=>void=()=>{}){
 const s:SwimState={x:start.x,y:SWIM.rest,z:start.z,yaw:start.yaw,pitch:0,roll:0,speed:0,yawV:0,breath:1,under:0,lifting:false,effort:0,time:0,vx:0,vy:0,vz:0,atTop:true,edge:0,wing:0,size:1,air:false,leaps:false,boost:0,surge:0,spin:0,loop:0,kx:0,ky:0,kz:0},p={x:0,y:0,z:0},pose={x:0,y:0,z:0,yaw:0,pitch:0,roll:0,stiff:false,way:0},tip={x:0,y:0,z:0},rim={q:0,nx:0,nz:0};let heave=0,back=0,plunge=0,nod=0,low=false,trick:'roll'|'loop'|null=null,trickT=0,side=1,rising=0,way=0,held=0,told=0,jam=0,/** 0 = let go this moment by something that carried you .. 1 = your own way of swimming again. */mine=1;
 const whole=(G:number)=>{if(place.cave){const c=pose;c.x=p.x;c.y=p.y;c.z=p.z;c.yaw=s.yaw;c.pitch=s.pitch;c.roll=s.roll*1.3;c.stiff=held>.35;c.way=way;if(place.cave.fit('manta',G,c)){way=c.way;p.x=c.x;p.y=c.y;p.z=c.z;s.yaw=c.yaw;s.pitch=c.pitch;}}};
 return{state:s,
  /** Straight down through the surface (the Dive button). */
  /** `soft`: from the island, where you are in the picture already: tipped over and under way within a third of a second, no jump. `level`: not even tipped over (less motion). */dive(soft=false,level=false){if(s.atTop){if(soft)nod=level?0:.34;else{s.pitch=-.7;s.speed=2.2;s.y=Math.min(s.y,-.3);}s.atTop=false;plunge=2.6;}},
  /** A roll to one side (it also carries you half a body that way) or a loop. false = one is still going. */
  trick(kind:'roll'|'loop',to:number):boolean{if(trick)return false;trick=kind;trickT=0;side=to<0?-1:1;return true;},
  /** The manta: nose up and out of the water. false = too slow, or too deep for it. */
  leap():boolean{if(s.wing<.9||s.air||s.speed<MANTA.leap||s.y<-9||place.mayLeap&&!place.mayLeap())return false;rising=1.6;return true;},
  /** While something else carries you. */
  still(){mine=0;trick=null;rising=0;plunge=nod=0;heave=back=0;s.air=s.leaps=false;s.spin=s.loop=0;s.boost=0;/* (what a bump gives you, kx ky kz, belongs to whatever you ride: the hulls spend it, drive.ts) */},
  /** Fast = small steps, so nothing is jumped over. */
  step(dt:number,i:SwimInput){dt=Math.min(dt,.1);const n=Math.max(1,Math.ceil(dt*s.speed/.2));for(let k=0;k<n;k++)this.one(dt/n,i);return s;},
  one(dt:number,i:SwimInput){s.time+=dt;mine=Math.min(1,mine+dt/2);if(nod>0){const q=Math.min(1,dt/nod);nod-=dt;s.pitch+=(-.7-s.pitch)*q;s.speed+=(Math.max(2.2,s.speed)-s.speed)*q;}const M=place.cave?.manta()??MANTA,G=s.wing,wide_=s.size=place.cave?.size('manta')??1,m=(a:number,c:number)=>a+(c-a)*G,rush=!!i.boost&&G>.5,up=Math.max(-1,Math.min(1,i.rise??0));let th=rush||rising>0?1:onward(i);if(plunge>0){plunge-=dt;if(up>0||G>.5||s.lifting||s.y<-LIFT.plunge||s.y-place.floor(s.x,s.z)<1.15)plunge=0;}const sink=plunge>0,go=th>.02;s.boost=ease(s.boost,rush?1:0,rush?6:1.7,dt);if(s.boost<.001)s.boost=0;
   if(trick){trickT+=dt;const u=Math.min(1,trickT/(G>.5?TRICK.barrel:TRICK[trick])),e=u*u*(3-2*u)*Math.PI*2;if(trick==='roll')s.spin=-side*e;else s.loop=e;if(u>=1){trick=null;s.spin=s.loop=0;}}
   const S=SWIM,rest=G>0&&place.top?S.rest+(place.top(s.x,s.z,M.floorGap)-S.rest)*G:S.rest,steep=m(S.pitch,M.pitch),ix=turning(i,th),iy=rising>0?1:sink?-.8:Math.max(-1,Math.min(1,up*LIFT.slope+(go&&i.tilt?i.tilt/steep:0)));rising=Math.max(0,rising-dt);if(s.air){this.fly(dt,ix);return s;}
   s.yawV=ease(s.yawV,i.hold||go?-ix*Math.abs(ix)**.35*m(S.turn,M.turn)*(1-.18*s.boost)*(1-letGo(jam)):0,m(S.turnEase,M.turnEase),dt);s.yaw+=s.yawV*dt;
   const flow=go?1:.45,want=iy*(rising>0?1.02:steep*flow);s.pitch=ease(s.pitch,want,rising>0?4.5:i.hold||up?m(S.pitchEase,M.pitchEase)*(.5+.5*mine):/* the Current has just let go of you nose up: it comes down by and by */1.1*(.12+.88*mine),dt);s.roll=ease(s.roll,-s.yawV*(.34+.22*G)*Math.min(1,s.speed/2.5),4,dt);
   const top=(m(S.top,M.top)+(M.rush-M.top)*G*s.boost)*(1-.12*Math.abs(ix)),old_=s.speed,most=place.most?.()??999;s.speed=go?ease(s.speed,top*th,s.speed>top*th?1.6:m(S.go,M.go)+3*s.boost,dt):s.speed*Math.exp(-dt*(m(S.drag,M.drag)+(th<0?2.2:0)));if(s.speed>most)s.speed=Math.max(most,Math.min(s.speed,old_-24*dt));s.effort=ease(s.effort,go?1:up||th<0||sink?.6:0,3.5,dt);
   const slow=1-Math.min(1,s.speed/Math.max(1,top));heave=ease(heave,up*m(LIFT.swim,LIFT.manta)*slow-(sink?1.6:0),4.5,dt);back=ease(back,th<0?-th*LIFT.back*slow:0,3,dt);
   const c=Math.cos(s.pitch);let vx=Math.sin(s.yaw)*c*s.speed,vy=Math.sin(s.pitch)*s.speed,vz=Math.cos(s.yaw)*c*s.speed;vy+=heave;vx-=Math.sin(s.yaw)*back;vz-=Math.cos(s.yaw)*back;
   if(trick==='roll'){const k=side*1.5*Math.sin(Math.PI*Math.min(1,trickT/TRICK.roll));vx-=Math.cos(s.yaw)*k;vz+=Math.sin(s.yaw)*k;}
   if(s.lifting)vy=Math.max(vy,0)+S.lift;else if(!go&&!up&&!s.atTop)vy+=.05*Math.sin(s.time*1.4);
   if(s.kx||s.ky||s.kz){vx+=s.kx;vy+=s.ky;vz+=s.kz;unbounce(s,dt);}
   // the edge of this stretch: the water turns you round, softly
   const L=place.limit,q=edgeAt(L,s.x,s.z,rim).q,wide=L.corner?.03:.12;s.edge=Math.max(0,Math.min(1,(q-1+wide)/wide));
   if(s.edge>0){const nx=-rim.nx,nz=-rim.nz,k=s.edge*s.edge*(3-2*s.edge)*Math.max(4.6,s.speed*1.05);vx+=nx*k;vz+=nz*k;const to=Math.atan2(nx,nz);let d=to-s.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));s.yaw+=d*Math.min(1,dt*s.edge*1.1);}
   // the manta is made for the light: it levels off before the deepest places, and is lifted back to there
   if(G>.5){told-=dt;const over=-M.deep-s.y,m=/* let go down there by the Current it is lifted little by little, not at a stroke */mine*mine*(3-2*mine);if(over>-2.5&&vy<0){const k=1-m*(1-Math.max(0,-over/2.5));vy*=k;if(s.pitch<0)s.pitch=ease(s.pitch,0,4*(1-k),dt);if(over>-.5&&up<0&&told<=0){told=20;on('deep-end');}}if(over>0)vy+=Math.max(0,Math.min(3,over*1.2)-vy)*m;}
   const x0=s.x,y0=s.y,z0=s.z,big=S.body+(M.body-S.body)*G;p.x=s.x+vx*dt;p.y=s.y+vy*dt;p.z=s.z+vz*dt;const wx=p.x,wz=p.z,wy=p.y;if(place.meet){MEET[0]=dt;MEET[1]=vx;MEET[2]=vy;MEET[3]=vz;MEET[4]=0;MEET[5]=0;place.meet(p);if(MEET[4]>0)s.speed*=1-MEET[4];}place.push(p,big);
   /* a rock carries you over itself, but a tall hull may not carry you up its side and out of the sea (it was the first thing ahead of a first dive): near the top only Up lifts you, and you slide along it */
   if(G<.5&&up<=0&&!s.lifting&&rising<=0&&!s.atTop&&p.y>wy+1e-4){const k=Math.max(0,Math.min(1,(-SLIDE.top-wy)/SLIDE.soft)),y=wy+(p.y-wy)*k;p.y=y;for(let j=0;j<3&&k<1;j++){place.push(p,big);p.y=y;}}
   // the manta's wing tips keep out of rocks and wrecks too: what moves a tip moves the whole ray, and turns it a little away
   if(G>.05&&!s.air&&wide_===1/* (in the cave all of it is held, see `whole`) */)for(const e of [-1,1]){const w=1.45*G*wide_,ax=-Math.cos(s.yaw)*e*w,az=Math.sin(s.yaw)*e*w,ay=-Math.sin(s.roll)*e*w*-1;tip.x=p.x+ax;tip.y=p.y+ay;tip.z=p.z+az;const tx=tip.x,ty=tip.y,tz=tip.z;place.push(tip,.42*wide_);const mx=tip.x-tx,my=tip.y-ty,mz=tip.z-tz;if(mx||my||mz){p.x+=mx;p.y+=my*.6;p.z+=mz;s.yaw+=e*Math.min(.03,Math.hypot(mx,mz)*.25);}}
   // too shallow: along the shore, not onto it
   {const need=(G>.5?1.05:.70)-S.rest*0,bar=(x:number,z:number)=>{const f=-place.floor(x,z);return f<need&&f<-place.floor(s.x,s.z)+1e-4;};if(bar(p.x,p.z)){if(!bar(s.x,p.z))p.x=s.x;else if(!bar(p.x,s.z))p.z=s.z;else{p.x=s.x;p.z=s.z;s.speed*=Math.exp(-dt*4);}}}
   /* the sea cave: the whole manta between its walls; and once more when the floor has had its say */if(G>0)whole(G);
   // wide and fast: what is in the way takes its speed, and the nose slides off along it (after a while always to the same side)
   if(G>.05||go){const F=G>.05?G:SLIDE.turn,px=p.x-wx,pz=p.z-wz,go_=Math.hypot(vx,vz)*dt,got=Math.hypot(p.x-x0,p.z-z0),stop=go_>.004?Math.max(0,Math.min(1,1-got/go_)):0,a=Math.cos(s.yaw)*px-Math.sin(s.yaw)*pz;held=stop>.2?held+dt:Math.max(0,held-dt*2);jam=!go?0:stop>.7?Math.min(1.5,jam+dt):Math.max(0,jam-dt);if(Math.abs(a)>1e-4){if(held<.7&&!jam||!way)way=a>=0?1:-1;}else if(held===0)way=0;else if(!way)way=ix<0?1:-1;if(stop>.03&&way){s.speed*=Math.exp(-dt*5*stop*G);s.yaw+=way*(.5+stop)*1.5*dt*F*(G>.05?1:1+Math.min(2,held*2.2)/* a swimmer who keeps pushing comes round sooner */);}}else jam=0;
   const ahead=1.3*G*wide_,f=Math.max(place.floor(p.x,p.z),G>.05?Math.min(place.floor(p.x,p.z)+.8/* a canyon's wall beside you does not lift you out of it */,Math.max(place.floor(p.x+Math.sin(s.yaw)*ahead,p.z+Math.cos(s.yaw)*ahead),place.floor(p.x+Math.cos(s.yaw)*ahead,p.z-Math.sin(s.yaw)*ahead)-.35,place.floor(p.x-Math.cos(s.yaw)*ahead,p.z+Math.sin(s.yaw)*ahead)-.35)):-99)+S.floorGap+(M.floorGap-S.floorGap)*G;
   // a wall of sand ahead: it climbs in time, and slower
   /* hanging still you stand upright: your fins need room over the sand, so you come up a little (softly; never above the surface) */{const still=(1-Math.min(1,s.effort*1.8))*(1-G),up=Math.min(f+.72*still,rest-.02)-p.y;if(still>.05&&up>0&&!sink)p.y+=up*(1-Math.exp(-dt*2.2*still));}
   if(G>.5&&s.speed>3){const r=s.speed*.32,g2=place.floor(p.x+Math.sin(s.yaw)*r,p.z+Math.cos(s.yaw)*r)+M.floorGap,up=Math.min(g2,rest)-p.y;if(up>0){p.y+=Math.min(up,2)*(1-Math.exp(-dt*3.2));s.speed*=Math.exp(-dt*Math.min(3,up*1.1));}}
   if(p.y<f){p.y=ease(p.y,f,14,dt);if(p.y<f-.25)p.y=f-.25;if(s.pitch<0)s.pitch=ease(s.pitch,0,5,dt);}
   if(G>0)whole(G);
   // fast enough and nose up: out it flies
   const flies=G>.9&&/* (not because a whale lifted it) */vy-s.ky>3&&s.speed>M.leap&&(!place.mayLeap||place.mayLeap()),line=flies&&place.top?S.rest:rest;s.leaps=flies;if(flies&&p.y>-.25){s.air=true;s.leaps=false;rising=0;s.x=p.x;s.y=p.y;s.z=p.z;s.vx=vx;s.vz=vz;s.vy=Math.min(M.up,vy);s.atTop=true;on('leap');return s;}
   const was=s.atTop;if(p.y>=line-.02&&vy>=-.02){p.y=ease(p.y,line,6,dt);s.atTop=true;if(s.pitch>0)s.pitch=ease(s.pitch,0,7,dt);}else if(p.y<rest-.44)s.atTop=false;
   if(p.y>line+.05)p.y=place.top?Math.max(line+.05,p.y-3*dt-Math.max(0,vy*dt)):line+.05;
   s.x=p.x;s.y=p.y;s.z=p.z;s.vx=(s.x-x0)/dt;s.vy=(s.y-y0)/dt;s.vz=(s.z-z0)/dt;const d=Math.max(0,-s.y);s.under=Math.max(0,Math.min(1,(d-.12)/.75));
   if(was&&!s.atTop)on('down');if(!was&&s.atTop){on('up');}
   if(s.atTop){s.breath=Math.min(1,s.breath+dt/S.fillTop);s.lifting=false;}
   else{let vent=false;for(const v of place.vents)if(Math.hypot(v.x-s.x,v.z-s.z)<1.9){vent=true;break;}
    const least=place.leastBreath?.(s.x,s.z)??0;if(least>0)s.lifting=false;s.breath=vent?Math.min(1,s.breath+dt/S.fillVent):Math.max(least,s.breath-dt/m(S.breath,M.breath)*(S.glide+(S.hard-S.glide)*s.effort));if(vent)s.lifting=false;
    if(s.breath<=0&&!s.lifting){s.lifting=true;on('empty');}}
   if(!low&&s.breath<S.low&&!s.atTop){low=true;on('low');}else if(low&&s.breath>.6){low=false;on('full');}
   return s;},
  /** In the air, and in it goes again. */
  fly(dt:number,ix:number){const M=MANTA;s.under=0;s.breath=Math.min(1,s.breath+dt/SWIM.fillTop);s.lifting=false;s.boost=ease(s.boost,0,1.5,dt);
   if(flight(s,p,dt,ix,M.fall,M.body,M.floorGap,place,rim)){s.air=false;s.atTop=false;s.speed=Math.min(M.rush,Math.hypot(s.vx,s.vz,s.vy));/* (put to .3 m under at the touch, your own eyes fell 15 cm in one picture) */s.y=Math.min(s.y,-.02);s.pitch=Math.min(s.pitch,-.3);on('splash');on('down');}},};}
export type Swim=ReturnType<typeof createSwim>;
