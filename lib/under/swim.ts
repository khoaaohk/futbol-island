/**
 * The dive as numbers: one thumb in, a diver out. Pure (no three.js, no DOM, no clock, nothing allocated in `step`).
 *   hold            swim where you look; a small push of the thumb left / right turns, up / down climbs and sinks
 *   let go          glide, level out, hover
 *   breath          one breath is long; gliding makes it longer; bubble springs and the surface fill it. Empty = the water lifts you up
 *                   gently, you keep steering, nothing is lost.
 */
export const SWIM={top:4.3,go:1.7,drag:.62,turn:1.75,turnEase:5,pitch:1.12,pitchEase:3.2,rest:-.06,floorGap:.62,body:.5,breath:75,glide:.5,hard:1.25,fillTop:3.5,fillVent:2.2,low:.22,lift:2.7} as const;
export type SwimInput={/** Thumb: right and UP are plus, each -1..1. */x:number;y:number;hold:boolean};
export type SwimState={x:number;y:number;z:number;yaw:number;/** Nose up is plus (rad). */pitch:number;roll:number;speed:number;yawV:number;breath:number;/** 0 = at the surface, 1 = well under. */under:number;lifting:boolean;effort:number;time:number;vx:number;vy:number;vz:number;atTop:boolean;edge:number};
export type SwimPlace={/** y of the floor. */floor(x:number,z:number):number;/** Push the point out of solid things (writes p). */push(p:{x:number;y:number;z:number},r:number):void;vents:readonly {x:number;z:number}[];limit:{x:number;z:number;rx:number;rz:number}};
export type SwimEvent='down'|'up'|'low'|'empty'|'full';
export function createSwim(place:SwimPlace,start:{x:number;z:number;yaw:number},on:(e:SwimEvent)=>void=()=>{}){
 const s:SwimState={x:start.x,y:SWIM.rest,z:start.z,yaw:start.yaw,pitch:0,roll:0,speed:0,yawV:0,breath:1,under:0,lifting:false,effort:0,time:0,vx:0,vy:0,vz:0,atTop:true,edge:0},p={x:0,y:0,z:0};let low=false;
 const ease=(a:number,b:number,k:number,dt:number)=>a+(b-a)*(1-Math.exp(-dt*k));
 return{state:s,
  /** Straight down through the surface (the Dive button). */
  dive(){if(s.atTop){s.pitch=-.95;s.speed=3;s.y=Math.min(s.y,-.3);s.atTop=false;}},
  step(dt:number,i:SwimInput){dt=Math.min(dt,.1);s.time+=dt;const S=SWIM,ix=Math.max(-1,Math.min(1,i.x)),iy=Math.max(-1,Math.min(1,i.y));
   s.yawV=ease(s.yawV,i.hold?-ix*Math.abs(ix)**.35*S.turn:0,S.turnEase,dt);s.yaw+=s.yawV*dt;
   const want=i.hold?iy*S.pitch:0;s.pitch=ease(s.pitch,want,i.hold?S.pitchEase:1.1,dt);s.roll=ease(s.roll,-s.yawV*.34*Math.min(1,s.speed/2.5),4,dt);
   s.speed=i.hold?ease(s.speed,S.top*(1-.12*Math.abs(ix)),S.go,dt):s.speed*Math.exp(-dt*S.drag);s.effort=ease(s.effort,i.hold?1:0,3.5,dt);
   const c=Math.cos(s.pitch);let vx=Math.sin(s.yaw)*c*s.speed,vy=Math.sin(s.pitch)*s.speed,vz=Math.cos(s.yaw)*c*s.speed;
   if(s.lifting)vy=Math.max(vy,0)+S.lift;else if(!i.hold&&!s.atTop)vy+=.05*Math.sin(s.time*1.4);
   // the edge of this stretch: the water turns you round, softly
   const L=place.limit,ex=(s.x-L.x)/L.rx,ez=(s.z-L.z)/L.rz,q=Math.hypot(ex,ez);s.edge=Math.max(0,Math.min(1,(q-.88)/.12));
   if(s.edge>0){const nx=-ex/q,nz=-ez/q,k=s.edge*s.edge*(3-2*s.edge)*4.6;vx+=nx*k;vz+=nz*k;const to=Math.atan2(nx,nz);let d=to-s.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));s.yaw+=d*Math.min(1,dt*s.edge*1.1);}
   const x0=s.x,y0=s.y,z0=s.z;p.x=s.x+vx*dt;p.y=s.y+vy*dt;p.z=s.z+vz*dt;place.push(p,S.body);
   const f=place.floor(p.x,p.z)+S.floorGap;if(p.y<f){p.y=ease(p.y,f,14,dt);if(p.y<f-.25)p.y=f-.25;if(s.pitch<0)s.pitch=ease(s.pitch,0,5,dt);}
   const was=s.atTop;if(p.y>=S.rest-.02&&vy>=-.02){p.y=ease(p.y,S.rest,6,dt);s.atTop=true;if(s.pitch>0)s.pitch=ease(s.pitch,0,7,dt);}else if(p.y<-.5)s.atTop=false;
   if(p.y>S.rest+.05)p.y=S.rest+.05;
   s.x=p.x;s.y=p.y;s.z=p.z;s.vx=(s.x-x0)/dt;s.vy=(s.y-y0)/dt;s.vz=(s.z-z0)/dt;const d=Math.max(0,-s.y);s.under=Math.max(0,Math.min(1,(d-.12)/.75));
   if(was&&!s.atTop)on('down');if(!was&&s.atTop){on('up');}
   if(s.atTop){s.breath=Math.min(1,s.breath+dt/S.fillTop);s.lifting=false;}
   else{let vent=false;for(const v of place.vents)if(Math.hypot(v.x-s.x,v.z-s.z)<1.9){vent=true;break;}
    s.breath=vent?Math.min(1,s.breath+dt/S.fillVent):Math.max(0,s.breath-dt/S.breath*(S.glide+(S.hard-S.glide)*s.effort));if(vent)s.lifting=false;
    if(s.breath<=0&&!s.lifting){s.lifting=true;on('empty');}}
   if(!low&&s.breath<S.low&&!s.atTop){low=true;on('low');}else if(low&&s.breath>.6){low=false;on('full');}
   return s;}};}
export type Swim=ReturnType<typeof createSwim>;
