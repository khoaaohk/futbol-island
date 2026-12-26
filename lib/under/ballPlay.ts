/**
 * Balls in play under water, as numbers: your own ball from the backpack (at your feet while you swim, as on the island), and a ball on its way
 * after a pass or a shot. Pure (no three.js, no DOM, no clock). Water stops a ball soon: how hard you pass decides how far it goes. Whom it reaches and who passes it back: ballGame.ts.
 */
import {PASS} from './actions';
import type {SwimState} from './swim';
export type BallPlace={floor(x:number,z:number):number;/** Push the point out of everything solid (writes p). */push(p:{x:number;y:number;z:number},r:number):void;/** A ball flies on without you: what is solid round HERE counts now. */near?(x:number,z:number):void};
export type Flying={x:number;y:number;z:number;vx:number;vy:number;vz:number;r:number;/** Turned (rad): round the way it goes. */turn:number};
/** One step of a ball through the water: it slows, bounces softly off the floor and off solid things, stays under the water line. Its speed. */
export function flyBall(b:Flying,dt:number,place:BallPlace,sink=.35){const n=Math.max(1,Math.ceil(Math.hypot(b.vx,b.vy,b.vz)*dt/.25)),u=dt/n;place.near?.(b.x,b.z);
 for(let i=0;i<n;i++){const k=Math.exp(-u*(PASS.drag+PASS.quad*Math.hypot(b.vx,b.vy,b.vz)));b.vx*=k;b.vy=b.vy*k-sink*u;b.vz*=k;b.x+=b.vx*u;b.y+=b.vy*u;b.z+=b.vz*u;const x=b.x,y=b.y,z=b.z;place.push(b,b.r);const dx=b.x-x,dy=b.y-y,dz=b.z-z,l=Math.hypot(dx,dy,dz);
  if(l>1e-4){const nx=dx/l,ny=dy/l,nz=dz/l,v=b.vx*nx+b.vy*ny+b.vz*nz;if(v<0){b.vx-=1.55*v*nx;b.vy-=1.55*v*ny;b.vz-=1.55*v*nz;}}
  const f=place.floor(b.x,b.z)+b.r*.8;if(b.y<f){b.y=f;if(b.vy<0)b.vy*=-.45;b.vx*=1-Math.min(1,u*2);b.vz*=1-Math.min(1,u*2);}if(b.y>-.05){b.y=-.05;if(b.vy>0)b.vy=0;}}
 /* faster than this the eye sees it stand still */b.turn+=Math.min(24,Math.hypot(b.vx,b.vz)/b.r)*dt;return Math.hypot(b.vx,b.vy,b.vz);}
export type OwnEvent={pass:number;firm:number}|'received';
export const OWN_R=.24;
/** Your ball. `k` = its size (0 = in the pack). */
export function createOwnBall(place:BallPlace,s:SwimState,on:(e:OwnEvent)=>void=()=>{}){
 const b:Flying&{k:number;at:'pack'|'feet'|'free'}={x:0,y:-99,z:0,vx:0,vy:0,vz:0,r:OWN_R,turn:0,k:0,at:'pack'},h={x:0,y:0,z:0};let age=0,x0=0,z0=0,told=true,power=0,wait=0,taken=false;/** It lies on you: how much, where it would be at your feet, where it lay a picture ago, how far it had rolled. */const l={k:0,x:0,y:0,z:0,rx:0,ry:0,rz:0,turn:0};
 const home=(f:number)=>{const c=Math.cos(s.pitch);h.x=s.x+Math.sin(s.yaw)*c*f;h.z=s.z+Math.cos(s.yaw)*c*f;h.y=Math.min(-.12,Math.max(place.floor(h.x,h.z)+OWN_R,s.y+Math.sin(s.pitch)*f-.42*c));};
 return{state:b,
  /** It can be passed now. */
  get ready(){return b.at==='feet'&&b.k>.9;},
  /** power 0 = soft .. 1 = firm. It goes where you look (`yaw`, `pitch`; without them the way you lie). */
  kick(p:number,yaw=s.yaw,pitch=s.pitch){if(!this.ready)return false;const v=PASS.soft+(PASS.firm-PASS.soft)*p,up=Math.max(-1.3,Math.min(1.3,.10+pitch));b.vx=Math.sin(yaw)*Math.cos(up)*v+s.vx*.5;b.vy=Math.sin(up)*v+s.vy*.5;b.vz=Math.cos(yaw)*Math.cos(up)*v+s.vz*.5;b.at='free';age=0;x0=b.x;z0=b.z;told=false;taken=false;power=p;return true;},
  /** An animal has it (`has`), or has passed it: its time begins again, and it may come to you at once. */
  played(has=false){age=.6;told=true;taken=has;},
  /** It lies where it does not find its way out of: it comes back out of the pack, soon. */
  home(){if(b.at==='free'){b.at='pack';wait=.25;}},
  /** After the step: it leaves your feet and lies on you, there (from your middle); `k` = how much, 0 = it is at your feet as ever. It goes with you exactly, however fast the water is; its place at your feet is worked out all the while, so it comes back to where it would be. */
  carry(p:{x:number;y:number;z:number},k:number){if(k<=0||b.at!=='feet'){l.k=0;return;}if(l.k===0){l.rx=p.x;l.ry=p.y;l.rz=p.z;}l.k=k;l.x=b.x;l.y=b.y;l.z=b.z;b.turn=l.turn+(b.turn-l.turn)*(1-k)+Math.min(.4,Math.hypot(p.x-l.rx,p.y-l.ry,p.z-l.rz)/b.r)*k;l.rx=p.x;l.ry=p.y;l.rz=p.z;/* over you, not through you */const up=.55*Math.sin(Math.PI*k)*Math.max(0,1-Math.abs(p.y+s.y-b.y));b.x+=(s.x+p.x-b.x)*k;b.y+=(s.y+p.y-b.y)*k+up;b.z+=(s.z+p.z-b.z)*k;},
  /** `out` = you swim and nothing changes: then the ball belongs at your feet. */
  step(dt:number,out:boolean,/** How far ahead of you it rolls. */f=1.12){wait-=dt;l.turn=b.turn;if(l.k>0&&b.at==='feet'&&out){b.x=l.x;b.y=l.y;b.z=l.z;}else l.k=0;
   if(b.at==='pack'){b.k=Math.max(0,b.k-dt*5);if(b.k===0)b.y=-99;if(out&&wait<=0&&s.under>.5){b.at='feet';b.x=s.x;b.y=s.y+.2;b.z=s.z;b.vx=b.vy=b.vz=0;}return;}
   if(b.at==='feet'){if(!out){b.at='pack';return;}b.k=Math.min(1,b.k+dt*3);home(f);const e=1-Math.exp(-dt*9),x=b.x,z=b.z;b.x+=(h.x-b.x)*e;b.y+=(h.y+.05*Math.sin(s.time*2.1)-b.y)*e;b.z+=(h.z-b.z)*e;place.push(b,b.r);b.turn+=Math.hypot(b.x-x,b.z-z)/b.r*.6;return;}
   age+=dt;const v=flyBall(b,dt,place),d=Math.hypot(b.x-s.x,b.y-s.y,b.z-s.z);
   if(!told&&(v<.9||age>5)){told=true;on({pass:Math.hypot(b.x-x0,b.z-z0),firm:power});}
   // you swim up to it: it is yours again; left behind, it waits a while and comes back out of the pack
   if(age>.55&&d<1.35&&out&&!taken){b.at='feet';on('received');}else if(!out||d>30||age>7){b.at='pack';wait=.6;}},
 };}
export type OwnBall=ReturnType<typeof createOwnBall>;
