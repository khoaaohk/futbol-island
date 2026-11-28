// The Island Line on the trestle (owner, Nov 28 2026, shot 290: "when the train is riding on the water bridge, it needs to shake a
// little bit"). PRESENTATION ONLY: a small rattle of each car BODY on its bogies while it crosses the timber trestle over the sea.
// Nothing gameplay reads moves: the logical car matrix (carMatrix in trainRunning.ts: seats, roof, doors' logic, colliders, the
// schedule) is untouched; only the DRAWN instance matrix of each car (and the door leaves / glass / wraps that ride on it) takes it.
//
//  - Where: a bridge factor 0 … 1 from the line's own row kinds (trackProfile: TrackKind.Sea rows are the trestle spans over water),
//    a smoothstep over RATTLE.ease m (about a car length) centred on each land / trestle joint; 0 everywhere else. Per bogie, so the
//    leading bogie of a car starts rattling first.
//  - What: rail joints every RATTLE.joint m, the two rails' joints staggered by half a rail. Each axle crossing a joint gives a short
//    damped dip (a spring answering a knock: down, then a small rebound ≤ ~17% of the dip, so a wheel never lifts more than a hair);
//    two axles a bogie: "clickety-clack". Left-rail and right-rail knocks roll the body opposite ways. The car's two bogies set its
//    bounce and pitch (the body rests on them); plus a slow sway (roll) over RATTLE.swayLen m of track.
//  - Phase: everything is a function of distance along the track (s), so it is deterministic, the same for every viewer (the train's
//    s is the shared timetable's), and each bogie / car is out of step with its neighbours (car pitch 12.4 m is not a multiple of the
//    10.7 m rail; bogie centres 9 m apart).
//  - Size: scaled by speed (0 at a stop, full from RATTLE.vFull m/s); at most RATTLE.bounce m of dip (1.2 cm) and ~0.5° of roll.
//    Reduced motion or static ambience (the heat governor's still flag): a third of the body rattle and NO camera shake.
//  - Riders' camera (trainRide.ts, the views from inside the car only: seat, inside, driver): RATTLE.camT of the body's bounce at the
//    eye (≤ ~4 mm) and RATTLE.camR of its roll (≤ ~0.1°). The outside / overview views never shake.
// Cost: a few sin / exp per car per frame, a precomputed table (one float a track row); no meshes, materials or draw calls.
import {TRACK,TRACK_DS,TrackKind,wrapS} from './trainTrack';
import {CAR_LENGTH,CAR_GAP} from './trainSchedule';

export const RATTLE={joint:10.7,axle:1.05,bogie:4.5,bounce:.012,roll:.0052,sway:.0035,swayLen:19,vFull:10,hz:4,damp:14,ease:CAR_LENGTH,quiet:1/3,camT:.35,camR:.25} as const;

/** The body's rattle in the car's own frame: dy (m, at the car centre; + up), slope (dy per m along the car's +z: the pitch) and
 *  roll (rad about its long axis). */
export type Rattle={dy:number;slope:number;roll:number};

/** Signed distance (m) of each track row into a trestle span (TrackKind.Sea run): + inside, - outside. From the row kinds. */
export function bridgeTable(kind:ArrayLike<number>):Float32Array{
 const n=kind.length,d=new Float32Array(n),sea=(i:number)=>kind[((i%n)+n)%n]===TrackKind.Sea;
 // rows to the nearest row of the other kind, both ways round the loop (two sweeps each way cover the wrap)
 const fw=new Float32Array(n).fill(1e9),bw=new Float32Array(n).fill(1e9);
 for(let p=0;p<2;p++)for(let i=0;i<n;i++){const a=(i-1+n)%n;fw[i]=sea(i)!==sea(a)?1:Math.min(fw[i],fw[a]+1);}
 for(let p=0;p<2;p++)for(let i=n-1;i>=0;i--){const b=(i+1)%n;bw[i]=sea(i)!==sea(b)?1:Math.min(bw[i],bw[b]+1);}
 for(let i=0;i<n;i++){const r=Math.min(fw[i],bw[i]),m=Math.min(1e6,(r-.5)*TRACK_DS);d[i]=sea(i)?m:-m;}
 return d;}

/** 0 … 1: how much of the trestle rattle applies at track s (smoothstep over RATTLE.ease m centred on each bridge head). */
export function bridgeFactor(tab:Float32Array,s:number){const f=wrapS(s)/TRACK_DS,i=Math.floor(f)%TRACK.n,k=(i+1)%TRACK.n,t=f-Math.floor(f);
 const d=tab[i]+(tab[k]-tab[i])*t,x=Math.max(0,Math.min(1,d/RATTLE.ease+.5));return x*x*(3-2*x);}

const W=Math.PI*2*RATTLE.hz,TPK=Math.atan(W/RATTLE.damp)/W,NORM=1/(Math.sin(W*TPK)*Math.exp(-RATTLE.damp*TPK));
/** One wheel over one rail joint, `u` m past it at v m/s: a damped dip, -1 at its deepest, ≤ ~0.17 rebound, ~0 after 0.4 s. */
export function jointHit(u:number,v:number){const tau=u/Math.max(.3,v);if(tau>.6)return 0;return -Math.sin(W*tau)*Math.exp(-RATTLE.damp*tau)*NORM;}

const mod=(a:number,b:number)=>((a%b)+b)%b;
/** The rattle of a car whose centre is at track s (moving toward +s at v m/s): `scale` 1 normal, RATTLE.quiet reduced / still. */
export function carRattle(tab:Float32Array,sc:number,v:number,scale:number,out:Rattle):Rattle{
 out.dy=out.slope=out.roll=0;if(!(v>.05)||!(scale>0))return out;
 const J=RATTLE.joint,fA=bridgeFactor(tab,sc+RATTLE.bogie),fB=bridgeFactor(tab,sc-RATTLE.bogie);if(fA<=0&&fB<=0)return out;
 let kv=Math.min(1,v/RATTLE.vFull);kv=kv*kv*(3-2*kv);const k=kv*scale;
 let dA=0,rA=0,dB=0,rB=0;
 for(let a=-1;a<=1;a+=2){const xa=sc+RATTLE.bogie+a*RATTLE.axle,xb=sc-RATTLE.bogie+a*RATTLE.axle;
  const la=jointHit(mod(xa,J),v),ra=jointHit(mod(xa+J/2,J),v),lb=jointHit(mod(xb,J),v),rb=jointHit(mod(xb+J/2,J),v);
  dA+=la+ra;rA+=la-ra;dB+=lb+rb;rB+=lb-rb;}
 dA=Math.max(-1,dA);dB=Math.max(-1,dB);rA=Math.max(-1,Math.min(1,rA));rB=Math.max(-1,Math.min(1,rB));// two axles' knocks overlapping: never past one full dip
 const yA=RATTLE.bounce*dA*fA*k,yB=RATTLE.bounce*dB*fB*k,fc=.5*(fA+fB);
 out.dy=.5*(yA+yB);out.slope=(yA-yB)/(2*RATTLE.bogie);
 out.roll=k*(RATTLE.roll*.5*(rA*fA+rB*fB)+RATTLE.sway*fc*Math.sin(sc*Math.PI*2/RATTLE.swayLen));return out;}

/** Car c's centre s for a train whose front is at s (as carMatrix). */
export const carCentreS=(s:number,c:number)=>s-c*(CAR_LENGTH+CAR_GAP)-CAR_LENGTH/2;

/** The riders' camera shake from the rattle of the car they are in, at `z` m along the track (+s) from its centre: a lift (m) and a
 *  roll (rad). None with reduced motion / static ambience (`quiet`). */
export function cameraShake(r:Rattle,z:number,quiet:boolean,out:{dy:number;roll:number}){
 if(quiet){out.dy=out.roll=0;return out;}out.dy=RATTLE.camT*(r.dy+r.slope*z);out.roll=RATTLE.camR*r.roll;return out;}
