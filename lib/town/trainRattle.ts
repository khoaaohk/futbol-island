// The Island Line on the trestle (owner, Nov 28 2026, shot 290: "when the train is riding on the water bridge, it needs to shake a
// little bit"). PRESENTATION ONLY: a small rattle of each car BODY on its bogies while it crosses the timber trestle over the sea.
// Nothing gameplay reads moves: the logical car matrix (carMatrix in trainRunning.ts: seats, roof, doors' logic, colliders, the
// schedule) is untouched; only the DRAWN instance matrix of each car (and the door leaves / glass / wraps that ride on it) takes it.
//
//  - Where: a bridge factor 0 … 1 from the line's own row kinds (trackProfile: TrackKind.Sea rows are the trestle spans over water),
//    a smoothstep over RATTLE.ease m (about a car length) that STARTS at each land / trestle joint and is full a car length onto the
//    trestle (readability pass, Nov 28: it used to be centred on the joint, so the rattle began 6 m early, over the sand); 0
//    everywhere else. Per bogie, so the leading bogie of a car starts rattling first.
//  - What: rail joints every RATTLE.joint m, the two rails' joints staggered by half a rail. Each axle crossing a joint gives a short
//    damped dip (a spring answering a knock: down, then a small rebound ≤ ~17% of the dip, so a wheel never lifts more than a hair);
//    two axles a bogie: "clickety-clack". Left-rail and right-rail knocks roll the body opposite ways. The car's two bogies set its
//    bounce and pitch (the body rests on them); plus a slow sway (roll) over RATTLE.swayLen m of track.
//  - Phase: everything is a function of distance along the track (s), so it is deterministic, the same for every viewer (the train's
//    s is the shared timetable's), and each bogie / car is out of step with its neighbours (car pitch 12.4 m is not a multiple of the
//    10.7 m rail; bogie centres 9 m apart).
//  - Size: scaled by speed (0 at a stop, full from RATTLE.vFull m/s); at most RATTLE.bounce m of dip (1.8 cm) and ~1° of roll.
//  - Readability pass (Nov 28 2026; the audit measured ~1 px at the owner's outside view): the ROLL carries it now, not the dip.
//    A slow lateral sway (two waves of track, RATTLE.swayLen and swayLen2 m: 0.4 and 0.23 Hz at cruise, so it never repeats on the
//    bridge) of up to ~0.7° plus the joints' knocks (~0.3°): about ±6 cm at the roof, 3–5 px peak to peak at 48 px a metre.
//    How it is drawn (trainRunning applyRattle): every part of the rattle is a SHEAR or a scale about the RAIL plane (the car's own
//    y = 0), not a rotation or a lift: x += roll × y, z += pitch × y, y × (1 + dy / RATTLE.href). A point moves in proportion to its
//    height above the rail, so the wheel treads on the rail head do not move at all (no sinking into the rail, no lifting), the
//    bogie band moves a few mm and the body and roof take the whole rock. `dy` is the dip at RATTLE.href (the middle of the body).
//    The owner's view (shot 290) is side-on and nearly level, where a sideways roll points at the camera and cannot be seen, so the
//    body also HEAVES slowly on its springs (`heave`, ± RATTLE.heave m at href, two waves of track: 0.46 and 0.29 Hz at cruise):
//    with the knocks the roof line travels ~7 cm, 3–4 px at 48 px a metre, while the treads stay on the rail. The riders' camera
//    does not take the heave (only the knocks and a part of the roll, as audited).
//    Reduced motion or static ambience (the heat governor's still flag): a third of the body rattle and NO camera shake.
//  - Riders' camera (trainRide.ts, the views from inside the car only: seat, inside, driver): RATTLE.camT of the body's bounce at the
//    eye (≤ ~6 mm) and RATTLE.camR of its roll (≤ ~0.1°). The outside / overview views never shake.
//  - Motion audit 2 (Nov 28 2026: correct but faint, 3.1 px sideways at the phone play camera; the two cars rocked as mirror images,
//    r -0.6, a hinge at the gangway): sway .0085 -> .012 (roof ~16 cm p2p) and each car's slow sway is offset by RATTLE.swayCar rad
//    (car pitch 12.4 m is ~2.6 rad of the 30 m wave: the offset brings neighbours to ~1.3 rad apart, out of step but not mirrored).
//    camR .12 -> .1 so the riders' camera roll keeps its old bound (~0.11°).
// Cost: a few sin / exp per car per frame, a precomputed table (one float a track row); no meshes, materials or draw calls.
import {TRACK,TRACK_DS,TrackKind,wrapS} from './trainTrack';
import {CAR_LENGTH,CAR_GAP} from './trainSchedule';

export const RATTLE={joint:10.7,axle:1.05,bogie:4.5,bounce:.018,roll:.0055,sway:.012,swayLen:30,swayCar:1.3,sway2:.0038,swayLen2:52,href:2.4,heave:.011,heaveLen:26,heave2:.006,heaveLen2:41,vFull:10,hz:4,damp:14,ease:CAR_LENGTH,quiet:1/3,camT:.35,camR:.1} as const;

/** The body's rattle in the car's own frame: dy (m, at the car centre; + up), slope (dy per m along the car's +z: the pitch) and
 *  roll (rad about its long axis). */
export type Rattle={dy:number;slope:number;roll:number;/** the slow heave of the body on its springs, m at RATTLE.href (±); drawn only, never the camera's */heave?:number};

/** Signed distance (m) of each track row into a trestle span (TrackKind.Sea run): + inside, - outside. From the row kinds. */
export function bridgeTable(kind:ArrayLike<number>):Float32Array{
 const n=kind.length,d=new Float32Array(n),sea=(i:number)=>kind[((i%n)+n)%n]===TrackKind.Sea;
 // rows to the nearest row of the other kind, both ways round the loop (two sweeps each way cover the wrap)
 const fw=new Float32Array(n).fill(1e9),bw=new Float32Array(n).fill(1e9);
 for(let p=0;p<2;p++)for(let i=0;i<n;i++){const a=(i-1+n)%n;fw[i]=sea(i)!==sea(a)?1:Math.min(fw[i],fw[a]+1);}
 for(let p=0;p<2;p++)for(let i=n-1;i>=0;i--){const b=(i+1)%n;bw[i]=sea(i)!==sea(b)?1:Math.min(bw[i],bw[b]+1);}
 for(let i=0;i<n;i++){const r=Math.min(fw[i],bw[i]),m=Math.min(1e6,(r-.5)*TRACK_DS);d[i]=sea(i)?m:-m;}
 return d;}

/** 0 … 1: how much of the trestle rattle applies at track s (smoothstep over RATTLE.ease m from each bridge head onto the trestle). */
export function bridgeFactor(tab:Float32Array,s:number){const f=wrapS(s)/TRACK_DS,i=Math.floor(f)%TRACK.n,k=(i+1)%TRACK.n,t=f-Math.floor(f);
 const d=tab[i]+(tab[k]-tab[i])*t,x=Math.max(0,Math.min(1,d/RATTLE.ease));return x*x*(3-2*x);}

const W=Math.PI*2*RATTLE.hz,TPK=Math.atan(W/RATTLE.damp)/W,NORM=1/(Math.sin(W*TPK)*Math.exp(-RATTLE.damp*TPK));
/** One wheel over one rail joint, `u` m past it at v m/s: a damped dip, -1 at its deepest, ≤ ~0.17 rebound, ~0 after 0.4 s. */
export function jointHit(u:number,v:number){const tau=u/Math.max(.3,v);if(tau>.6)return 0;return -Math.sin(W*tau)*Math.exp(-RATTLE.damp*tau)*NORM;}

const mod=(a:number,b:number)=>((a%b)+b)%b;
/** The rattle of a car whose centre is at track s (moving toward +s at v m/s): `scale` 1 normal, RATTLE.quiet reduced / still. */
export function carRattle(tab:Float32Array,sc:number,v:number,scale:number,out:Rattle,car=0):Rattle{
 out.dy=out.slope=out.roll=out.heave=0;if(!(v>.05)||!(scale>0))return out;
 const J=RATTLE.joint,fA=bridgeFactor(tab,sc+RATTLE.bogie),fB=bridgeFactor(tab,sc-RATTLE.bogie);if(fA<=0&&fB<=0)return out;
 let kv=Math.min(1,v/RATTLE.vFull);kv=kv*kv*(3-2*kv);const k=kv*scale;
 let dA=0,rA=0,dB=0,rB=0;
 for(let a=-1;a<=1;a+=2){const xa=sc+RATTLE.bogie+a*RATTLE.axle,xb=sc-RATTLE.bogie+a*RATTLE.axle;
  const la=jointHit(mod(xa,J),v),ra=jointHit(mod(xa+J/2,J),v),lb=jointHit(mod(xb,J),v),rb=jointHit(mod(xb+J/2,J),v);
  dA+=la+ra;rA+=la-ra;dB+=lb+rb;rB+=lb-rb;}
 dA=Math.max(-1,dA);dB=Math.max(-1,dB);rA=Math.max(-1,Math.min(1,rA));rB=Math.max(-1,Math.min(1,rB));// two axles' knocks overlapping: never past one full dip
 const yA=RATTLE.bounce*dA*fA*k,yB=RATTLE.bounce*dB*fB*k,fc=.5*(fA+fB);
 out.dy=.5*(yA+yB);out.slope=(yA-yB)/(2*RATTLE.bogie);out.heave=k*fc*(RATTLE.heave*Math.sin(sc*Math.PI*2/RATTLE.heaveLen+.7)+RATTLE.heave2*Math.sin(sc*Math.PI*2/RATTLE.heaveLen2));
 out.roll=k*(RATTLE.roll*.5*(rA*fA+rB*fB)+fc*(RATTLE.sway*Math.sin(sc*Math.PI*2/RATTLE.swayLen+car*RATTLE.swayCar)+RATTLE.sway2*Math.sin(sc*Math.PI*2/RATTLE.swayLen2+1.3)));return out;}

/** Car c's centre s for a train whose front is at s (as carMatrix). */
export const carCentreS=(s:number,c:number)=>s-c*(CAR_LENGTH+CAR_GAP)-CAR_LENGTH/2;

/** The riders' camera shake from the rattle of the car they are in, at `z` m along the track (+s) from its centre: a lift (m) and a
 *  roll (rad). None with reduced motion / static ambience (`quiet`). */
export function cameraShake(r:Rattle,z:number,quiet:boolean,out:{dy:number;roll:number}){
 if(quiet){out.dy=out.roll=0;return out;}out.dy=RATTLE.camT*(r.dy+r.slope*z);out.roll=RATTLE.camR*r.roll;return out;}
