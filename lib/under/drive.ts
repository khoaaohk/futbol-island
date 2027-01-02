/**
 * What closes round you, as numbers: the submarine and the sailfish unfold from the backpack, you drive, they fold back into the pack. Pure (no three.js, no DOM, no clock).
 *   toggle()        swim -> it unfolds -> you drive; and the other way round. At any moment, also half way: it just turns back.
 *   one body        `k` (0 = in the pack .. 1 = whole) is the only thing that changes: the round body that must fit between floor, rocks
 *                   and water line grows with it, so you are eased into free water while it opens, and you steer all the time
 *   hold            drives where the nose looks; the same thumb as swimming: the submarine is heavy, leans into turns and glides on; the sailfish darts
 *   air             never runs out in here, and your own breath is full again after a few seconds
 *   the leap        the sailfish, boosting up through the surface, flies out and dives back in
 * It writes where "you" are into the swim's own state, so the eye, the fish and the finds need not know what you travel in.
 */
import {MANTA,MEET,SWIM,edgeAt,flight,letGo,onward,turning,unbounce,type Limit,type SwimInput,type SwimState} from './swim';
/** Which of the two is round you. */
export type Hull='sub'|'sailfish';
export type HullSpec={/** Its own speed and boosting (m/s); travel.ts holds the order of all rides. */top:number;rush:number;/** How it comes to its speed (1/s), how much more in a boost, never harder than `push` (m/s2: the lens goes along with 27). */go:number;kick:number;push:number;coast:number;/** The tightest turn (rad/s); going fast no tighter than `grip` allows (m/s2). `bleed` = the share of its speed a full turn costs. */turn:number;grip:number;turnEase:number;bleed:number;lean:number;pitch:number;pitchEase:number;lift:number;/** Part of the steepest climb the held buttons ask for while it drives. */slope:number;back:number;/** Its middle when it floats: the dome is out; and joined to the island, under the bright ceiling. */rest:number;ceil:number;/** Middle over the floor: where it likes to be, and never less. */gap:number;hard:number;body:number;/** Metres from the middle to where nose and tail need room over the floor. */long:number;/** The ends of a long one: how far ahead (+) or behind (-), how thick. */ends:readonly (readonly [number,number])[];/** Where the diver sits, over the middle. */seat:number;/** You sit down from here on, and take this long over it (shares of `k`). */sit:readonly [number,number];/** Seconds for a whole breath on board (who was in steps out with full air: owner, Dec 26 2026); to unfold, to fold; the share of that when something else waits. */fill:number;open:number;shut:number;hurry:number;/** Water let in at the surface: how fast it goes under, how quickly that answers, down to which depth it helps. */sink:number;sinkEase:number;sinkTo:number;/** Out of the water: from this speed on, rising no faster than `up`, falling (m/s2). */leap?:{from:number;up:number;fall:number}};
/** The heavy one: quicker than it looks (owner, Dec 26 2026: "submarine as the fastest of the three"). */
export const SUB:HullSpec={top:12,rush:17,go:1.05,kick:4.2,push:20,coast:.8,turn:1.25,grip:17.5,turnEase:3.6,bleed:.22,lean:.36,pitch:.8,pitchEase:2.5,lift:2.2,slope:.72,back:1.6,rest:-.62,ceil:-1.9,gap:1.14,hard:.98,body:1.1,long:1.15,ends:[],seat:.80,sit:[.12,.6],fill:2,open:1.2,shut:1.0,hurry:.6,sink:2.7,sinkEase:8,sinkTo:-2.8};
/** The racer (owner, Dec 26 2026: "a fourth option to match the land as the fastest", endless air). */
export const SAIL:HullSpec={top:16,rush:22,go:1.9,kick:5,push:26,coast:.9,turn:2,grip:26,turnEase:6,bleed:.12,lean:.44,pitch:.95,pitchEase:3.8,lift:2.8,slope:.70,back:2,rest:-.36,ceil:-1.9,gap:1.02,hard:.80,body:.92,long:1.7,ends:[[1.35,.44],[2.25,.20],[-1.55,.42]],seat:.25,sit:[.04,.44],fill:2,open:1.2,shut:.9,hurry:.6,sink:3.2,sinkEase:9,sinkTo:-2.8,leap:{from:17.5,up:8.6,fall:9.8}};
export const HULLS:Readonly<Record<Hull,HullSpec>>={sub:SUB,sailfish:SAIL};
/** Seconds to unfold or fold with less motion. */
export const CALM=.45;
/** How you travel under water. The manta is the swimmer with other numbers (swim.ts), the two you sit in are here. */
export type Travel='swim'|'manta'|Hull;
export const isHull=(w:Travel):w is Hull=>w==='sub'||w==='sailfish';
/** What it is doing: 'in' = it unfolds, 'out' = it folds, 'sub' = you drive. */
export type SubMode='swim'|'in'|'sub'|'out';
export type SubState={mode:SubMode;/** Which one it is (was, while you swim). */hull:Hull;/** Out of the water after a leap. */air:boolean;/** On its way out through the top. */leaps:boolean;/** There is something of it to see. */here:boolean;/** 0 in the pack .. 1 whole. */k:number;/** Its size (not given: 1); less in the sea cave. */size?:number;x:number;y:number;z:number;yaw:number;pitch:number;roll:number;yawV:number;speed:number;power:number;/** 0..1, eased: it builds up in half a second and lets go softly. */boost:number;vx:number;vy:number;vz:number;/** How your body sits: 0 swimming .. 1 seated; 0 flat .. 1 upright; how far it is on its way to the seat. */body:{seat:number;up:number;on:number};/** 0..1 how much something is in the way. */blocked:number};
export type SubPlace={floor(x:number,z:number):number;/** Push the point out of everything solid (writes p); `loose` = corals and plants let it through. */push(p:{x:number;y:number;z:number},r:number,loose?:boolean):void;/** The animals first (writes p, MEET in swim.ts), then the walls. */meet?(p:{x:number;y:number;z:number}):void;limit:Limit;/** Joined to the island: where its middle floats, given the floor: `ceil` where it is deep enough (under the bright ceiling), never over `rest`. */top?(x:number,z:number,gap:number,rest?:number,ceil?:number):number;/** May it leap here? */mayLeap?():boolean;/** false: what you would see of it is still on its way; you swim until it is there. */made?(w:Hull):boolean;/** How fast it may go on (m/s): the floor ahead may still be on its way (stream.ts). */most?():number;/** In the sea cave (lib/cave/caveRides.ts): a smaller one of itself, held between floor, roof and walls with its whole outline; not given, or out at sea: nothing changes. */cave?:RideCave|null;/** The round things within some 13 m of a point, five numbers each: x, y, z, radius, soft. Seen in time they are flown over, or round. */stones?(x:number,z:number):{readonly v:ArrayLike<number>;readonly n:number}};
export type RideCave={size(w:'manta'|Hull):number;spec(w:Hull):HullSpec;manta():typeof MANTA;snug():boolean;fit(w:'manta'|Hull,e:number,o:{x:number;y:number;z:number;yaw:number;pitch:number;roll:number;stiff?:boolean;way?:number}):boolean};
export type SubEvent='sub-come'|'sub-in'|'sub-out'|'sub-tight'|'sub-bump'|'sail-come'|'sail-in'|'sail-out'|'sail-tight'|'sail-bump'|/** Its file did not come. */'sail-late'|'leap'|'splash';
type P3={x:number;y:number;z:number};
const smooth=(k:number)=>{k=Math.max(0,Math.min(1,k));return k*k*(3-2*k);},ease=(a:number,b:number,k:number,dt:number)=>a+(b-a)*(1-Math.exp(-dt*k)),turnTo=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a)),mix=(a:number,b:number,k:number)=>a+(b-a)*k,one=(v:number)=>Math.max(-1,Math.min(1,v));
/** The room it needs when it is open by k: the panels are out before the glass shuts. */
export const roomAt=(k:number,S:HullSpec=SUB)=>mix(SWIM.body,S.body,smooth(k/.6));
/** At speed it looks ahead: the floor so many seconds on, and how hard it pulls out of a dive or levels off under the ceiling (m/s2, softer than the lens allows). */
const AHEAD=[.12,.25,.4,.6,.8,1.1],PULL=17;
/** A rock ahead: from `from` m/s on, fully at `full`, the nose comes round it in time: felt [so many seconds on, this strongly], with `wide` m to spare. */
const ROUND={from:7,full:12,at:[[.2,1],[.44,.9],[.7,.6]],wide:.35,/** s: stones as far as this ahead. */far:1} as const;
export function createSubmarine(place:SubPlace,s:SwimState,on:(e:SubEvent)=>void=()=>{},calm=false){
 const h:SubState={mode:'swim',hull:'sub',air:false,leaps:false,here:false,k:0,size:1,x:0,y:-99,z:0,yaw:0,pitch:0,roll:0,yawV:0,speed:0,power:0,boost:0,vx:0,vy:0,vz:0,body:{seat:0,up:0,on:0},blocked:0};
 const p:P3={x:0,y:0,z:0},q:P3={x:0,y:0,z:0},to:P3={x:0,y:0,z:0};let S:HullSpec=SUB;
 let hit=false,way=0,held=0,jam=0,ballast=0,rise=0,back=0,e=0,de=0,room:number=S.body,hard:number=S.hard,gap:number=S.gap,rest:number=S.rest,lid:number=S.rest,dx=0,dz=0,crammed=0,/** 0 = let go this moment by the Current .. 1 = its own again. */mine=1,quick=false,rising=0,need=-99,aside=0,round=0,over=0,slowly=99,ready=true,bound=false,hump=-99,/** s: held between corals for too long, it comes through them (it hung there for ever). */loose=0,aired=false;const shove=(o:P3,r:number)=>place.push(o,r,loose>0);
 const say=(w:'come'|'in'|'out'|'tight'|'bump')=>on(`${h.hull==='sub'?'sub':'sail'}-${w}`);
 const take=(w:Hull)=>{S=place.cave?place.cave.spec(w):HULLS[w];h.size=place.cave?place.cave.size(w):1;};
 const size=(k:number)=>{const w=smooth(k/.6);e=smooth(k);room=roomAt(k,S);hard=mix(SWIM.floorGap,S.hard,w);gap=mix(SWIM.floorGap,S.gap,w);rest=mix(SWIM.rest,place.top?place.top(s.x,s.z,S.gap,S.rest,S.ceil):S.rest,e);/* a stone right under the ceiling: over it, not into it */if(hump>rest)rest=Math.min(S.rest,hump);};
 /** The lowest its middle may be: room under the belly, the nose and the tail; a long one also when it is tipped over. */
 const low=(x:number,z:number,yaw:number,pitch=0)=>{const l=S.long*e,a=Math.sin(yaw),b=Math.cos(yaw);let f=Math.max(place.floor(x,z)+gap,place.floor(x+a*l,z+b*l)+gap-.28,place.floor(x-a*l,z-b*l)+gap-.28);if(pitch)for(const [d,r] of S.ends){const c=Math.cos(pitch)*d*e;f=Math.max(f,place.floor(x+a*c,z+b*c)+(r+.06)*e-Math.sin(pitch)*d*e);}return f;};
 /** Out of everything solid, over the floor, under the lid. false = there is no room here. */
 const settle=(o:P3)=>{for(let k=0;k<6;k++){shove(o,room);o.y=Math.min(lid,Math.max(o.y,place.floor(o.x,o.z)+hard));}
  return place.floor(o.x,o.z)+hard<=lid+.001&&lap(o)<.02;};
 /** How deep it stands in something. */
 const lap=(o:P3)=>{q.x=o.x;q.y=o.y;q.z=o.z;shove(q,room-.04);return Math.hypot(q.x-o.x,q.y-o.y,q.z-o.z);};
 /** A point on its long axis, `d` ahead of the middle, into q. */
 const along=(o:P3,d:number)=>{const c=Math.cos(h.pitch)*d;q.x=o.x+Math.sin(h.yaw)*c;q.y=o.y+Math.sin(h.pitch)*d;q.z=o.z+Math.cos(h.yaw)*c;};
 /** Once a picture, at speed: the least it may climb, so that it pulls out over the sand, over a rise, over a stone; how fast it may still be before a shoal; and the way round what is too high for that. */
 const feel=()=>{need=hump=-99;round=over=0;slowly=99;const v=h.speed;if(v<3||h.air)return;const c=Math.max(1,Math.cos(h.pitch)*v),climb=Math.sin(h.pitch)*v,sx=Math.sin(h.yaw),sz=Math.cos(h.yaw),k=smooth((v-ROUND.from)/(ROUND.full-ROUND.from));let most=0;
  for(const t of AHEAD){const x=h.x+sx*c*t,z=h.z+sz*c*t,f=place.floor(x,z);need=Math.max(need,(Math.min(f+gap,rest)-h.y)/t-PULL*.5*t);
   if(f+hard>rest||f+gap-h.y>v*.80*t+.6){/* the shore, or a wall too steep to climb: slower in time, and round to the deeper side */slowly=(f+hard>rest?1.5:4)+Math.sqrt(2*PULL*Math.max(0,c*t-S.long*.6));if(!aside)aside=place.floor(x+sz*7,z-sx*7)<=place.floor(x-sz*7,z+sx*7)?1:-1;round=aside*(1-t*.6);break;}}
  if(slowly<99)return;if(k<=0){aside=0;return;}
  const V=place.stones?.(h.x+sx*10,h.z+sz*10);if(V)for(let i=0,n=V.n*5;i<n;i+=5){const X=V.v[i]-h.x,Z=V.v[i+2]-h.z,a=X*sx+Z*sz;if(a<.3||a>c*ROUND.far+S.long)continue;const l=X*sz-Z*sx,R=V.v[i+3]+room+ROUND.wide,w=R*R-l*l;if(w<=0)continue;
   const t=Math.max(.08,a/c),y=h.y+climb*t,H=V.v[i+1]+Math.sqrt(w);if(y>H||y<2*V.v[i+1]-H)continue;const n=(H-h.y)/t-PULL*.5*t;if(H<S.rest&&n<v*.7){need=Math.max(need,n);if(H>rest)hump=Math.max(hump,H);continue;}
   const g=Math.min(1,1.25-t)*k*Math.min(1,.4+w/R/R);if(g<=most)continue;most=g;if(!aside)aside=Math.abs(l)>.15?-Math.sign(l):h.yawV<-.05?-1:1;round=aside*g;}
  for(const [t,w] of ROUND.at){along(h,v*t+S.long);const x=q.x,y=q.y,z=q.z;shove(q,room+ROUND.wide);const mx=q.x-x,my=q.y-y,mz=q.z-z,l=Math.hypot(mx,my,mz);if(l<.04)continue;const g=Math.min(1,l/.9)*k*w;if(g<=most)continue;most=g;const a=(Math.cos(h.yaw)*mx-Math.sin(h.yaw)*mz)/l;/* dead ahead: one side, and it stays with it */if(!aside)aside=Math.abs(a)>.12?Math.sign(a):h.yawV<-.05?-1:1;round=aside*g*Math.min(1,.45+Math.hypot(mx,mz)/l);over=Math.max(0,my/l)*g;}if(!most)aside=0;};
 /** How deep its ends stand in something, all together. */
 const poke=(o:P3)=>{let l=0;for(const [d,w] of S.ends){along(o,d*e);const x=q.x,y=q.y,z=q.z;shove(q,w*.7);l+=Math.hypot(q.x-x,q.y-y,q.z-z);}return l;};
 /** What touches it turns the nose; always the way it already goes round (`aside`), or two pushes against each other would hold it in a corner. */
 const veer=(u:number,most:number)=>{h.yaw+=Math.min(most,Math.abs(u))*(aside||Math.sign(u));};
 const whole=()=>{const c=pose;c.x=p.x;c.y=p.y;c.z=p.z;c.yaw=h.yaw;c.pitch=h.pitch;c.roll=h.roll;c.stiff=held>.35;c.way=way;if(!place.cave!.fit(h.hull,e,c))return false;way=c.way;p.x=c.x;p.y=c.y;p.z=c.z;h.yaw=c.yaw;h.pitch=c.pitch;return true;};
 /** One step of the body through the water. `i` null = nobody steers. false = it could not grow here. */
 let edge=0;const rim={q:0,nx:0,nz:0},move=(dt:number,i:SwimInput|null)=>{mine=Math.min(1,mine+dt/2);const jump=rising>0,rush=(!!i?.boost||jump)&&h.mode==='sub',th=!i?0:rush?1:onward(i),go=th>.02,up=i?one(i.rise??0):0,ix=i?turning(i,th):0,iy=jump?1:one(up*S.slope+(go&&i!.tilt?i!.tilt/S.pitch:0)),hold=go||up!==0,slow=mix(SWIM.top,S.top,e),b=h.boost=ease(h.boost,rush?1-.8*h.blocked:0,rush?6:1.5,dt),top=slow+(S.rush-S.top)*b,yaw0=h.yaw;let touched=false;rising=Math.max(0,rising-dt);
  // the faster, the wider: never more sideways than the lens goes along with
  const tight=Math.min(mix(SWIM.turn,S.turn,e),S.grip/Math.max(1,h.speed));h.yawV=ease(h.yawV,one(-ix*Math.abs(ix)**.35*(1-letGo(jam))+(go?round:0))*tight,mix(SWIM.turnEase,S.turnEase,e),dt);h.yaw+=h.yawV*dt;h.power=ease(h.power,go?e:hold||th<0?e*.45:0,3,dt);
  // near the surface "down" lets water in: the nose tips and it sinks at once
  const high=smooth((h.y-S.sinkTo)/1.3),down=up<0?high*smooth((h.y-place.floor(h.x,h.z)-gap)/.9)*(1-h.blocked):0;ballast=ease(ballast,down*S.sink,down>0?S.sinkEase:4,dt);
  {const to=ease(h.pitch,(over>0?Math.max(iy,over*.7):iy)*S.pitch*(go?1:.45),jump?5:hold?(S.pitchEase+4.5*down*(1-.75*Math.min(1,h.speed/top)))*(.5+.5*mine):/* let go nose up it comes down by and by */1.3*(.12+.88*mine),dt)-h.pitch,most=S.grip*(jump?1:.85)/Math.max(1,h.speed)*dt;h.pitch+=Math.max(-most,Math.min(most,to));}h.roll=ease(h.roll,-h.yawV*(S.lean+.2*b)*Math.min(1,.25+h.speed/5),3.4,dt);
  const wish=top*(1-(1-.42*b)*S.bleed*Math.abs(ix))*(1-.35*Math.abs(round)),was=h.speed;h.speed=go?Math.min(h.speed+S.push*dt,ease(h.speed,wish*th,h.speed>wish*th?1:mix(SWIM.go,S.go,e)+S.kick*b,dt)):h.speed*Math.exp(-dt*(mix(SWIM.drag,S.coast,e)+(th<0?1.6:0)));if(h.speed>slowly)h.speed=Math.max(slowly,Math.min(h.speed,was-PULL*1.4*dt));back=ease(back,th<0?-th*S.back*(1-Math.min(1,h.speed/2)):0,2.2,dt);
  // up through the surface at full push: the lid opens (once for one press: who keeps Up held runs on under the light). Else it levels off under it, as over the sand; what is above it (just dived in) comes down softly
  if(iy<=0||h.y<-4.5)ready=true;const flies=!!S.leap&&h.mode==='sub'&&(bound&&rise>1||h.speed>S.leap.from&&h.boost>.5&&(jump||ready&&iy>.3))&&(!place.mayLeap||place.mayLeap());/* on its way out it goes out, whatever the thumb does meanwhile */bound=flies&&rise>4&&h.y>-6;
  const fast=Math.max(1,h.speed),above=!flies&&!!place.top&&h.y>rest+1e-3,most=above?Math.min(Math.max(-4,rise-PULL*1.3*dt),Math.sqrt(2*PULL*Math.max(0,-.15-h.y))):Math.sqrt((flies?S.leap!.up**2:.09)+2*PULL*Math.max(0,(flies?-.25:rest)-h.y)),least=need;lid=flies?-.12:above?Math.max(rest,h.y+most*dt):rest;if(h.speed>3){const a=Math.asin(one(most/fast)),z=Math.asin(Math.max(-1,Math.min(.85,least/fast)));if(h.pitch>a)h.pitch=flies?a:ease(h.pitch,a,18,dt);if(h.pitch<z)h.pitch=ease(h.pitch,z,18,dt);if(least>h.speed*.75)h.speed*=Math.exp(-dt*Math.min(4,(least/h.speed-.75)*5));}
  const c=Math.cos(h.pitch);let vx=Math.sin(h.yaw)*(c*h.speed-back)+dx*de,vz=Math.cos(h.yaw)*(c*h.speed-back)+dz*de;rise=ease(rise,Math.sin(h.pitch)*h.speed+up*S.lift*(1-Math.min(1,h.speed/top))-ballast+/* close under the surface it floats up the last bit */(up>=0&&iy>-.12&&h.y>rest-.45&&!flies?(rest-h.y)*2.2*e:0),20,dt);if(h.speed>3||above)rise=Math.max(Math.min(rise,Math.max(most,least)),Math.min(least,h.speed*.85));let vy=rise-S.seat*de;if(s.kx||s.ky||s.kz){vx+=s.kx;vy+=s.ky;vz+=s.kz;unbounce(s,dt);}
  // the edge of this stretch: the way out closes softly and the nose comes round
  const L=place.limit,r=edgeAt(L,h.x,h.z,rim).q;edge=smooth(L.corner?(r-.97)/.028:(r-.86)/.13);
  if(edge>0){const nx=rim.nx,nz=rim.nz;const out=Math.max(0,vx*nx+vz*nz)*edge+1.6*edge*edge;vx-=nx*out;vz-=nz*out;if(h.speed>.5)h.yaw+=turnTo(h.yaw,Math.atan2(-nx,-nz))*Math.min(1,dt*edge*1.3);}
  const x0=h.x,y0=h.y,z0=h.z;p.x=x0+vx*dt;p.y=y0+vy*dt;p.z=z0+vz*dt;let fits=true;
  // too shallow ahead: along the shore, not onto it
  if(place.floor(p.x,p.z)+hard>rest){if(place.floor(x0,p.z)+hard<=rest)p.x=x0;else if(place.floor(p.x,z0)+hard<=rest)p.z=z0;else{p.x=x0;p.z=z0;}}
  const bx=p.x,bz=p.z;let met=false;if(place.meet&&i){MEET[0]=dt;MEET[1]=vx;MEET[2]=vy;MEET[3]=vz;MEET[4]=0;MEET[5]=0;place.meet(p);if(MEET[4]>0)h.speed*=1-MEET[4];met=MEET[5]>0;}
  // the ends of a long one keep out of rocks and wrecks too: what moves an end moves the whole, and turns it away
  if(e>.4&&h.size===1/* (in the cave all of it is held, see `whole`) */)for(const [d,w] of S.ends){along(p,d*e);const x=q.x,y=q.y,z=q.z;shove(q,w);const mx=q.x-x,my=q.y-y,mz=q.z-z;if(mx||my||mz){touched=true;p.x+=mx;p.y+=my*.7;p.z+=mz;veer((Math.cos(h.yaw)*mx-Math.sin(h.yaw)*mz)/d*.5,.03);}}
  if(!settle(p)){const wx=p.x,wz=p.z;p.x=x0;p.y=y0;p.z=z0;if(!settle(p)){/* too tight where it stands (a stone under it, the ceiling on it): it would never move again. So wherever it is no tighter it may go */
   fits=false;const y=Math.min(lid,Math.max(y0,place.floor(x0,z0)+hard));p.x=x0;p.y=y;p.z=z0;const was=lap(p);p.x=wx;p.z=wz;p.y=Math.min(lid,Math.max(y0+vy*dt,place.floor(wx,wz)+hard));if(place.floor(wx,wz)+hard>lid+.001||lap(p)>was+.004){p.x=x0;p.y=y;p.z=z0;}}}
  // the bill in the slope of a beach, where there is no room to rise: back down the slope, and round
  if(e>.4&&low(p.x,p.z,h.yaw,h.pitch)>=rest)for(const [d,w] of S.ends){along(p,d*e);const x=q.x,z=q.z,k=place.floor(x,z)+w*.7-q.y;if(k<.03)continue;const nx=place.floor(x-.7,z)-place.floor(x+.7,z),nz=place.floor(x,z-.7)-place.floor(x,z+.7),g=Math.hypot(nx,nz);if(g<.15)continue;
   const m=Math.min(.32,k*1.4/g)*.8/g,a=p.x+nx*m,b=p.z+nz*m;if(place.floor(a,b)+hard<=rest){p.x=a;p.z=b;}veer((Math.cos(h.yaw)*nx-Math.sin(h.yaw)*nz)/g/d*k,.05);}
  // what touches it takes its way from it at once, but shoves it aside no faster than this: out of the corner of a wreck it jumped a metre in one picture
  {const v=Math.hypot(vx,vy,vz),ux=p.x-x0-vx*dt,uy=p.y-y0-vy*dt,uz=p.z-z0-vz*dt,l=Math.hypot(ux,uy,uz);if(l>4*dt){const a=v>.01?(ux*vx+uy*vy+uz*vz)/v:0,A=Math.max(-(v+6)*dt,Math.min(4*dt,a)),w=Math.sqrt(Math.max(0,l*l-a*a)),k=Math.min(1,(4+.5*v)*dt/Math.max(w,1e-9)),t=v>.01?(A-a*k)/v:0;p.x=x0+vx*dt+ux*k+vx*t;p.y=y0+vy*dt+uy*k+vy*t;p.z=z0+vz*dt+uz*k+vz*t;const f=place.floor(p.x,p.z)+hard;if(p.y<f)p.y=Math.min(lid,f);}}
  // round a corner the nose or the tail would swing into the wall: then it does not turn (unless it has hung there for a while)
  if(touched&&jam<1.1){const a=poke(p);if(a>.04){const y=h.yaw;h.yaw=yaw0;if(poke(p)<a-.004)h.yawV*=.6;else h.yaw=y;}}
  /* the sea cave: the whole outline between its walls */let nudged=false;if(place.cave&&e>0)nudged=whole();
  const px=p.x-bx,pz=p.z-bz,f0=nudged?-99:low(p.x,p.z,h.yaw,h.pitch),f=place.cave?.snug()?Math.min(f0,p.y+.25)/* (under its nose the floor may be that of the rock behind the wall) */:f0;if(p.y<f&&f<rest)p.y=Math.min(lid,ease(p.y,f,14,dt));
  if(p.y<f+.05&&h.pitch<0)h.pitch=ease(h.pitch,0,5,dt);if(!flies&&p.y>=rest-.02&&h.pitch>0)h.pitch=ease(h.pitch,0,6,dt);
  // something in the way: it loses way, and the nose slides off along it
  const want=Math.hypot(vx,vz)*dt,got=Math.hypot(p.x-x0,p.z-z0),stop=want>.004?Math.max(0,Math.min(1,1-got/want)):0;h.blocked=ease(h.blocked,stop,10,dt);
  // (after a while always to the same side: in a corner it would swing to and fro for ever)
  held=stop>.25?held+dt:Math.max(0,held-dt*2);jam=!go?0:stop>.7?Math.min(1.5,jam+dt):Math.max(0,jam-dt);loose=jam>1.2?1.4:Math.max(0,loose-dt);const side=Math.cos(h.yaw)*px-Math.sin(h.yaw)*pz;if(Math.abs(side)>1e-4){if(held<.9&&!jam||!way)way=side>=0?1:-1;}else if(held===0)way=0;else if(!way&&go&&held>.3)way=ix<0?1:-1;if(aside)way=aside;
  if(stop>.08&&way){h.speed*=Math.exp(-dt*3.2*stop);h.yaw+=way*Math.min(1,.35+stop)*(.9+letGo(jam))*dt;}
  if(stop>.45&&h.speed>3&&h.mode==='sub'&&!hit){hit=true;if(!met)say('bump');}else if(stop<.1)hit=false;
  /* (it has turned since) */if(place.cave&&e>0)whole();
  h.x=p.x;h.y=p.y;h.z=p.z;s.vx=h.vx=(h.x-x0)/dt;s.vy=h.vy=(h.y-y0)/dt;s.vz=h.vz=(h.z-z0)/dt;
  if(flies&&h.y>-.25){h.air=true;ready=bound=false;rising=0;h.vx=vx;h.vz=vz;h.vy=Math.min(S.leap!.up,Math.max(3,vy));on('leap');}return fits;};
 /** Out of the water (swim.ts, the same flight as the manta's); in it goes again as fast as it fell. */
 const fly=(dt:number,ix:number)=>{h.boost=ease(h.boost,0,1.5,dt);h.roll=ease(h.roll,-h.yawV*.5,3,dt);if(!flight(h,p,dt,ix,S.leap!.fall,S.body,S.gap,place,rim))return;h.air=false;h.speed=Math.min(S.rush,Math.hypot(h.vx,h.vz,h.vy));h.y=Math.min(h.y,-.02);h.pitch=Math.min(h.pitch,-.3);rise=h.vy;ballast=back=0;on('splash');};
 /** In the cave: the middle of the room that is there; it is eased there while it opens. */const pose={x:0,y:0,z:0,yaw:0,pitch:0,roll:0,stiff:false,way:0},room_=()=>{size(1);pose.x=s.x;pose.y=s.y-S.seat;pose.z=s.z;pose.yaw=s.yaw;pose.pitch=pose.roll=0;pose.stiff=false;place.cave!.fit(h.hull,1,pose);dx=pose.x-s.x;dz=pose.z-s.z;size(h.k);h.yaw=s.yaw;h.pitch=0;return true;};
 /** Free water for the whole hull: right where you are, else a step to a side (dx, dz: you are eased there while it opens). */
 const spot=()=>{size(1);lid=rest;const f=Math.sin(s.yaw),g=Math.cos(s.yaw),L=place.limit;let ok=false;h.yaw=s.yaw;h.pitch=0;for(const [a,b] of [[0,0],[1.6,0],[0,1.6],[0,-1.6],[-1.6,0],[2,2],[2,-2],[-2,2],[-2,-2],[3.2,0],[-3.2,0]]){const x=s.x+f*a+g*b,z=s.z+g*a-f*b;if(edgeAt(L,x,z,rim).q>1)continue;
   to.x=x;to.z=z;to.y=Math.min(rest,Math.max(s.y-S.seat,low(x,z,s.yaw)));if(settle(to)&&Math.hypot(to.x-x,to.z-z)<1.2&&Math.abs(to.y-s.y)<2.4&&S.ends.every(([d,r])=>{along(to,d);const u=q.x,v=q.y,w=q.z;shove(q,r*.7);return Math.hypot(q.x-u,q.y-v,q.z-w)<.02;})){dx=to.x-s.x;dz=to.z-s.z;ok=true;break;}}size(h.k);return ok;};
 const open=()=>{if(!(place.cave?.snug()?room_():spot())){say('tight');return;}h.x=s.x;h.y=s.y;h.z=s.z;h.yaw=s.yaw;h.pitch=s.pitch;h.roll=s.roll;h.yawV=s.yawV;h.speed=s.speed;h.boost=0;rise=s.vy;back=0;h.power=0;h.k=0;h.here=true;h.mode='in';crammed=rising=0;ballast=0;s.lifting=false;say('come');},again=()=>{h.mode='in';crammed=0;dx=dz=0;h.boost=0;say('come');},fold=()=>{h.mode='out';dx=dz=0;h.boost=0;rising=0;say('out');};
 return{state:h,
  /** The numbers of the one that is round you (or was last). */
  get spec(){return S;},
  /** Travel this way from now on. false = not now: no room here, or the other one is still round you and folds first (ask again). */
  go(way:Travel):boolean{quick=way!=='swim';if(!isHull(way)){if(h.mode==='in'||h.mode==='sub')fold();return way==='swim';}
   if(place.made?.(way)===false){if(h.mode==='in'||h.mode==='sub')fold();return false;}
   if(h.mode==='swim'){h.hull=way;take(way);open();return this.goal===way;}if(h.hull!==way){if(h.mode!=='out')fold();return false;}if(h.mode==='out')again();return true;},
  /** Swim <-> the one you last had. */
  toggle(){quick=false;if(h.mode==='swim')open();else if(h.mode==='out')again();else fold();},
  /** You sit in it at once (pictures and tests). */
  cut(way:Hull){h.hull=way;take(way);h.here=aired=true;h.mode='sub';h.k=1;size(1);},
  /** Where the last press is taking you. */
  get goal():Travel{return h.mode==='in'||h.mode==='sub'?h.hull:'swim';},
  /** true = it has something to do with where you are; the swim rests. */
  get busy(){return h.mode!=='swim';},
  /** While something else carries it: when it is let go it goes on by itself the way its nose points; what it was carried beyond that runs out with the water (counted here as well it jumped by 1 m/s in one picture). */still(){mine=0;rise=Math.sin(h.pitch)*h.speed;back=ballast=rising=0;bound=false;},
  /** Nose up and out of the water, for the one that can. false = too slow or too deep for it. */
  leap():boolean{if(!S.leap||h.mode!=='sub'||h.air||h.speed<S.top*.7||h.y<-9||place.mayLeap&&!place.mayLeap())return false;rising=1.6;return true;},
  step(dt:number,i:SwimInput){if(dt<=0||h.mode==='swim')return;dt=Math.min(dt,.1);if(place.cave)take(h.hull);s.time+=dt;s.lifting=false;const B=h.body,n=Math.max(1,Math.ceil(dt/.034-.01),Math.ceil(dt*h.speed/.3)),u=dt/n;feel();if(place.most)slowly=Math.min(slowly,place.most());
   for(let j=0;j<n&&(h.mode as SubMode)!=='swim';j++){if(h.air){fly(u,turning(i,1));continue;}const k0=h.k,e0=smooth(k0);if(h.mode==='in')h.k=Math.min(1,k0+u/(calm?CALM:S.open));else if(h.mode==='out')h.k=Math.max(0,k0-u/(calm?CALM:S.shut*(quick?S.hurry:1)));
    size(h.k);de=(e-e0)/u;
    if(!move(u,i)&&h.mode==='in'&&!place.cave?.snug()){/* no room to grow: it waits, then folds back */h.k=k0;size(k0);crammed+=u;if(crammed>.6){h.mode='out';dx=dz=0;say('tight');}}
    if(h.mode==='in'&&h.k>=1){h.mode='sub';aired=true;dx=dz=0;say('in');}
    else if(h.mode==='out'&&h.k<=0){h.mode='swim';h.here=false;ballast=0;if(aired)s.breath=1;aired=false;}}
   de=0;B.up=smooth(h.k/.5);B.seat=smooth((h.k-S.sit[0])/S.sit[1]);B.on=e;s.air=h.air;s.leaps=h.leaps=bound;
   s.x=h.x;s.y=h.y;s.z=h.z;s.yaw=h.yaw;s.pitch=h.pitch;s.yawV=h.yawV;s.speed=h.speed;if(h.air){s.vx=h.vx;s.vy=h.vy;s.vz=h.vz;}s.effort=ease(s.effort,h.mode==='sub'?h.power:i.hold?1:0,6,dt);s.roll=h.roll*(1-e);s.edge=edge;
   s.breath=Math.min(1,s.breath+dt/S.fill);const d=Math.max(0,-s.y);s.under=Math.max(0,Math.min(1,(d-mix(.12,.66,e))/.75));s.atTop=s.y>=rest-.04;},
 };}
export type Submarine=ReturnType<typeof createSubmarine>;
