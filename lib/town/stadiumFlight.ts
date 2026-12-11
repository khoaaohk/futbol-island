// DRIP FC Stadium flight bumps (Nov 13 2026, owner: flew straight through a floodlight mast and its head panel). A flyer (jetpack
// cruise, glides, dashes, parachute) now bumps off the stadium's tall pieces instead of passing through: the floodlight masts and
// heads, the roofs (slab, fascia and front frames, posts), the big screen and its posts, the stands' back walls, the gate arch,
// pillars and sign, and the plaza flag poles and cloths. The bump reuses the friend-bump flyer reaction (friendBump.ts: the
// spin-away tumble, drift back and bob, cosmetic only, on the drawn frame) plus a real knock-back: the step is pushed out of the
// solid and the velocity reflected away from it, which the jetpack's own acceleration then eases back into the stick.
// Pure data + math (no three.js). Heat: the colliders are built once (about 70 boxes and upright cylinders); a frame away from the
// stadium costs one rectangle test, near it one squared-distance reject per solid; no allocation per frame (one reused contact).
// Walking never calls this: only the flight branches in Town.tsx do.
import {STADIUM_BASE} from './westElevation';
import {groundLift} from './elevation';
import {STANDS,ROOF,FRONT_FRAME,ROOF_OVERHANG,FRAME_PROUD,FASCIA_PROUD,MASTS,SCREEN,GATE_ARCH_X,CONCOURSE_HEIGHT,ROWS,ROW_DEPTH,rowHeight,standBack,standRect,standSpans,standWorld,plazaFlagPoles} from './stadiumSeats';
import {STADIUM,STADIUM2,STADIUM_GATE} from './westParkLayout';
import {addFlightTall} from './summitIsle';
import {createBumpReact,createBumpPose,startBump,stepBump,bumpPose,type BumpReact,type BumpPose} from './friendBump';
import {Mode} from '../../multiplayer/protocol/types';

export type FlightSolidKind='mast'|'head'|'roof'|'fascia'|'roofPost'|'screen'|'screenPost'|'stand'|'standEnd'|'gate'|'sign'|'flag';
/** A solid: an oriented box (half sizes hw along (c, s), hd along (−s, c)) or, `round`, an upright cylinder of radius hw. y0..y1 world. */
export type FlightSolid={kind:FlightSolidKind;x:number;z:number;hw:number;hd:number;c:number;s:number;y0:number;y1:number;round:boolean;flag:number;reach:number};
/** The flyer's body: radius and height above the feet (flight.height is the feet). */
export const FLIGHT_BODY={r:.6,h:1.8} as const;
/** The knock-back: the outward speed a fresh bump leaves (m/s, at least), the share of the inward speed bounced back, the spin
 *  reaction's re-arm (s: holding the stick into a mast slides along it without spinning every frame), sweep step (m). */
export const FLIGHT_BUMP={minOut:8,restitution:.55,rearm:.9,step:.35} as const;
/** The auto-land glide (Town's "glide to the landing spot", Nov 13 2026): a solid whose top is at most `hop` m above the feet is
 *  climbed over at `climb` m/s (a stand's back or end wall); a taller one (a mast, the screen) is slid round. */
export const LAND_GLIDE={hop:7,climb:9} as const;

/** The stadium's flight colliders (world). Sizes follow stadiumWorld.ts / stadiumFeed.ts / plazaFlags.ts (checked by tests). */
// stadium-S1b (lag_stadium2; owner Dec 10: "fly higher near the stadium or else we run into it"). The new bowl (stadium2/layout.ts, a
// lazy chunk: these few numbers are pinned against it by tests/stadium2-flight.cjs) is 26-28 m tall over the 4.2 m terrace, today's
// cruise is 28 m: (1) the jetpack lift (summitIsle.ts addFlightTall) holds the feet S2_FLIGHT.clear m over the truss tops above the
// stands and eases down a cone over the open roof hole (so a flyer can drop in onto the pitch and climb out without meeting the roof
// edge); (2) the bumps below are the new stands' masses, roof and overhang (not the old bowl's pieces).
export const S2_FLIGHT={base:4.2,
 ew:{inner:40,lowerBack:54,upperFront:48,roofFront:44,wall:82.5,span:56},ns:{inner:57.5,lowerBack:71.5,upperFront:65.5,roofFront:61.5,wall:102.5,span:38},
 lowerTop:7,soffit:10,outerTop:22.6,roofUnder:25.4,roofTop:26.6,trussTop:28,clear:6,cone:.25,ramp:110,rampGrade:.1} as const;
/** The feet height the flight holds at (x, z) over the new bowl (-Infinity off its footprint). */
export function s2FlightNeed(x:number,z:number){const F=S2_FLIGHT,dx=Math.abs(x-STADIUM.x),dz=Math.abs(z-STADIUM.z),m=FLIGHT_BODY.r+2;
 const top=F.base+F.trussTop+F.clear,ox=Math.max(0,dx-F.ew.wall-m),oz=Math.max(0,dz-F.ns.wall-m),o=Math.hypot(ox,oz);
 if(o>0)return o>F.ramp?-Infinity:top-F.rampGrade*o;// the approach ramp: already climbing before the outer wall
 if(dx<F.ew.roofFront&&dz<F.ns.roofFront)return top-F.cone*Math.min(F.ew.roofFront-dx,F.ns.roofFront-dz);
 return top;}
function s2Solids():FlightSolid[]{const F=S2_FLIGHT,out:FlightSolid[]=[],B=F.base;
 const add=(kind:FlightSolidKind,x0:number,x1:number,z0:number,z1:number,y0:number,y1:number)=>{const hw=(x1-x0)/2,hd=(z1-z0)/2;
  out.push({kind,x:STADIUM.x+(x0+x1)/2,z:STADIUM.z+(z0+z1)/2,hw,hd,c:1,s:0,y0,y1,round:false,flag:-1,reach:Math.hypot(hw,hd)});};
 for(const [ax,D] of [['x',F.ew],['z',F.ns]] as const)for(const sg of [-1,1]){
  const band=(d0:number,d1:number,y0:number,y1:number,kind:FlightSolidKind)=>{const a=sg>0?[d0,d1]:[-d1,-d0];
   if(ax==='x')add(kind,a[0],a[1],-D.span,D.span,y0,y1);else add(kind,-D.span,D.span,a[0],a[1],y0,y1);};
  band(D.inner,D.lowerBack,B,B+F.lowerTop,'stand');// the lower deck (its rows are not landing floors in S1b: no walk surface)
  band(D.lowerBack,D.wall,B,B+F.roofUnder,'stand');// mid concourse, upper deck, outer block
  band(D.upperFront,D.lowerBack,B+F.soffit,B+F.roofUnder,'stand');// the upper deck hanging over the lower one
  band(D.roofFront,D.wall,B+F.roofUnder,B+F.trussTop,'roof');}// roof slab + trusses
 return out;}
export function stadiumFlightSolids():FlightSolid[]{
 if(STADIUM2)return s2Solids();
 const out:FlightSolid[]=[];
 // Elevation (?elev=1): the pieces given here from the stadium's own ground (masts and heads, the gate, its sign) stand on the terrace;
 // the stands, roofs and screen read stadiumSeats.ts's world heights; a flag pole stands on the plaza's own grade.
 const OWN=STADIUM_BASE?new Set<FlightSolidKind>(['mast','head','gate','sign']):null;
 const box=(kind:FlightSolidKind,x:number,z:number,w:number,d:number,y0:number,y1:number,yaw=0,flag=-1)=>{if(OWN?.has(kind)){if(y0>0)y0+=STADIUM_BASE;y1+=STADIUM_BASE;}
  const hw=w/2,hd=d/2;out.push({kind,x,z,hw,hd,c:Math.cos(yaw),s:-Math.sin(yaw),y0,y1,round:false,flag,reach:Math.hypot(hw,hd)});};
 const rect=(kind:FlightSolidKind,r:{x:number;z:number;w:number;d:number},y0:number,y1:number)=>box(kind,r.x,r.z,r.w,r.d,y0,y1);
 const pole=(kind:FlightSolidKind,x:number,z:number,r:number,y0:number,y1:number,flag=-1)=>out.push({kind,x,z,hw:r,hd:r,c:1,s:0,y0,y1:OWN?.has(kind)?y1+STADIUM_BASE:y1,round:true,flag,reach:r});
 // Floodlight masts (r .45, 30 m) and their heads (lamp 6 × 3.4 × .5 and frame 6.4 × 3.8 × .3, 0.2 m behind it, at 30.5 m).
 for(const m of MASTS){const yaw=Math.atan2(-m.sx,-m.sz),fx=Math.sin(yaw),fz=Math.cos(yaw);pole('mast',m.x-m.sx*.55,m.z-m.sz*.55,.45,0,28.6);
  box('head',m.x+fx*.09,m.z+fz*.09,6.4,.7,30.5-1.9,30.5+1.9,yaw);}
 // Roofs: the slab, the back fascia frame with its banner, the front frame, the posts behind the concourse.
 for(const s of STANDS.filter(q=>q.roof)){const a0=s.from-ROOF_OVERHANG,a1=s.to+ROOF_OVERHANG,P=FRAME_PROUD;
  rect('roof',standRect(s,ROOF.front,ROOF.back,a0,a1),ROOF.y-ROOF.thick/2,ROOF.y+ROOF.thick/2);
  rect('fascia',standRect(s,ROOF.back-.12,ROOF.back+P+FASCIA_PROUD,a0-P,a1+P),ROOF.y-ROOF.frameBelow,ROOF.y+ROOF.frameAbove);
  rect('roof',standRect(s,ROOF.front-P,ROOF.front+.12,a0-P,a1+P),ROOF.y-FRONT_FRAME.below,ROOF.y+FRONT_FRAME.above);
  for(const a of [-50,-38,-12,12,38,50]){const p=standWorld(s,standBack(s)+.35,a);pole('roofPost',p.x,p.z,.28,0,ROOF.y);}}
 // The big screen: its frame (screen + 1 m, 0.5 m deep) and the two posts under it (stadiumWorld.ts screenPosts / SCREEN_POST).
 {const z=STADIUM.z+SCREEN.z,fw=SCREEN.w+1,fh=SCREEN.h+1;box('screen',STADIUM.x,z,fw,.5,SCREEN.y-fh/2,SCREEN.y+fh/2);
  for(const sx of [-1,1])pole('screenPost',STADIUM.x+sx*(SCREEN.w/2-1.5),z,.22,0,SCREEN.y-fh/2);}
 // The stands' back walls up to the concourse (the face the park and the plaza see). The rows and the concourse are landable floors,
 // so the wall stops at the concourse floor: a parachute settling by the back rail is never pushed off it.
 for(const s of STANDS){const back=standBack(s);for(const [a0,a1] of standSpans(s).pieces)rect('stand',standRect(s,back-.16,back,a0,a1),0,CONCOURSE_HEIGHT);}
 // Nov 13 2026: the stands' short END walls (every piece's two ends: the open corners, and the east stand's gate passage), 0.16 m
 // thick like the back wall. Stepped with the rows (two rows a box, up to the lower row's top, then the concourse), so every row
 // stays a landable floor: a flyer over a row is never blocked, and the last half-metre step is the floor the flight already rides.
 for(const s of STANDS){const back=standBack(s),rowsEnd=s.inner+ROWS*ROW_DEPTH;
  for(const [a0,a1] of standSpans(s).pieces)for(const [e0,e1] of [[a0,a0+.16],[a1-.16,a1]] as const){
   for(let i=0;i<ROWS;i+=2)rect('standEnd',standRect(s,s.inner+i*ROW_DEPTH,s.inner+Math.min(ROWS,i+2)*ROW_DEPTH,e0,e1),0,rowHeight(i));
   rect('standEnd',standRect(s,rowsEnd,back,e0,e1),0,CONCOURSE_HEIGHT);}}
 // The gate: two 1.6 m pillars (11 m), the arch beam (1.4 × 2.4 at 9.4 m) and the sign standing on it (13 × 2.2 m, 0.72 m east).
 {const G=STADIUM_GATE,gx=GATE_ARCH_X;for(const sz of [-1,1])box('gate',gx,G.z+sz*(G.halfWidth+.4),1.6,1.6,0,11);
  box('gate',gx,G.z,1.4,G.halfWidth*2+3.2,8.2,10.6);box('sign',gx+.72,G.z,.3,G.halfWidth*2-1,10.6,10.7+2.2);}
 // Plaza flags (plazaFlags.ts FLAG): the pole and finial (7.32 m), and the cloth (1.9 × 1.15 m at 6.4 m, east of the pole).
 plazaFlagPoles().forEach((p,k)=>{const g=groundLift(p.x,p.z);pole('flag',p.x,p.z,.14,0,g+7.32,k);box('flag',p.x+.06+.95,p.z,1.9,.3,g+6.4-.6,g+6.4+.6,0,k);});
 return out;
}

/** The world rectangle every collider sits in (+ the body), and the highest top: one test a frame decides "nowhere near". */
function boundsOf(solids:readonly FlightSolid[]){
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,top=-Infinity;
 for(const q of solids){x0=Math.min(x0,q.x-q.reach);x1=Math.max(x1,q.x+q.reach);z0=Math.min(z0,q.z-q.reach);z1=Math.max(z1,q.z+q.reach);top=Math.max(top,q.y1);}
 const m=FLIGHT_BODY.r+.5;return {x0:x0-m,x1:x1+m,z0:z0-m,z1:z1+m,top};
}

export type FlightContact={solid:FlightSolid|null;nx:number;nz:number;depth:number};
export type StadiumFlight=ReturnType<typeof createStadiumFlight>;
/** QA Nov 14 2026: a jetpack take-off from a seat under a stand roof flew straight up through the slab (the bumps only push sideways)
 *  and grabbed the roof ball on the way. Under a roof, a flyer that starts below it is held under it: its feet at most ROOF_CEILING
 *  (the front frame's bottom less the body and a hand's breadth), so it can fly out from under the roof, pitch side, then climb. */
export const ROOF_CEILING=ROOF.y-FRONT_FRAME.below-FLIGHT_BODY.h-.15;
const ROOF_RECTS=STANDS.filter(s=>s.roof).map(s=>standRect(s,ROOF.front-FRAME_PROUD-.12,ROOF.back+FRAME_PROUD,s.from-ROOF_OVERHANG-FRAME_PROUD,s.to+ROOF_OVERHANG+FRAME_PROUD));
/** The highest the feet may go at (x, z) for a flyer whose feet were at `was` (Infinity when no roof is overhead or it was above). */
/** stadium-S1b: under the new roof (between its front edge and the back wall) a flyer that is below it stays below the underside. */
const S2_CEILING=S2_FLIGHT.base+S2_FLIGHT.roofUnder-FLIGHT_BODY.h-.15;
function s2Ceiling(x:number,z:number,was:number){if(was>S2_CEILING+.05)return Infinity;const F=S2_FLIGHT,R=FLIGHT_BODY.r,dx=Math.abs(x-STADIUM.x),dz=Math.abs(z-STADIUM.z);
 if(dx>F.ew.wall+R||dz>F.ns.wall+R)return Infinity;if(dx<F.ew.roofFront-R&&dz<F.ns.roofFront-R)return Infinity;
 const ewRoof=dx>F.ew.roofFront-R&&dz<F.ew.span+R,nsRoof=dz>F.ns.roofFront-R&&dx<F.ns.span+R;return ewRoof||nsRoof?S2_CEILING:Infinity;}
if(STADIUM2)addFlightTall({minX:STADIUM.x-S2_FLIGHT.ew.wall-115,maxX:STADIUM.x+S2_FLIGHT.ew.wall+115,minZ:STADIUM.z-S2_FLIGHT.ns.wall-115,maxZ:STADIUM.z+S2_FLIGHT.ns.wall+115,need:s2FlightNeed});
export function roofCeiling(x:number,z:number,was:number){if(STADIUM2)return s2Ceiling(x,z,was);if(was>ROOF_CEILING+.05)return Infinity;const R=FLIGHT_BODY.r;
 for(const r of ROOF_RECTS)if(Math.abs(x-r.x)<r.w/2+R&&Math.abs(z-r.z)<r.d/2+R)return ROOF_CEILING;return Infinity;}
export function createStadiumFlight(solids:readonly FlightSolid[]=stadiumFlightSolids()){
 const b=boundsOf(solids),R=FLIGHT_BODY.r,contact:FlightContact={solid:null,nx:0,nz:0,depth:0};
 const react:BumpReact=createBumpReact(),pose:BumpPose&{on:boolean;nx:number;nz:number}={...createBumpPose(),on:false,nx:0,nz:1};
 let cool=0;const stats={tests:0,bumps:0,slides:0},lastResult:{contact:FlightContact|null;fresh:boolean}={contact:null,fresh:false},held:{solid:FlightSolid|null;nx:number;nz:number}={solid:null,nx:0,nz:0};
 const near=(x:number,z:number,y:number)=>y<b.top&&x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1;
 /** The deepest solid the body at (x, feet y, z) overlaps, into `contact` (normal = out of the solid, world XZ); false when clear. */
 function test(x:number,z:number,y:number){
  contact.solid=null;contact.depth=0;if(!near(x,z,y))return false;stats.tests++;
  for(let i=0;i<solids.length;i++){const q=solids[i];
   if(y>=q.y1-.02||y+FLIGHT_BODY.h<=q.y0)continue;
   const dx=x-q.x,dz=z-q.z,lim=q.reach+R;if(dx>lim||dx<-lim||dz>lim||dz<-lim)continue;
   let nx=0,nz=0,depth=0;
   if(q.round){const d2=dx*dx+dz*dz,r=q.hw+R;if(d2>=r*r)continue;const d=Math.sqrt(d2);depth=r-d;if(d>1e-6){nx=dx/d;nz=dz/d;}else{nx=1;nz=0;}}
   else{const lx=dx*q.c+dz*q.s,lz=-dx*q.s+dz*q.c,cx=Math.max(-q.hw,Math.min(q.hw,lx)),cz=Math.max(-q.hd,Math.min(q.hd,lz)),ex=lx-cx,ez=lz-cz,d2=ex*ex+ez*ez;
    if(d2>=R*R)continue;let ux=0,uz=0;
    if(d2>1e-12){const d=Math.sqrt(d2);ux=ex/d;uz=ez/d;depth=R-d;}
    else{const px=q.hw-Math.abs(lx),pz=q.hd-Math.abs(lz);if(px<pz){ux=lx<0?-1:1;depth=px+R;}else{uz=lz<0?-1:1;depth=pz+R;}}
    nx=ux*q.c-uz*q.s;nz=ux*q.s+uz*q.c;}
   if(depth>contact.depth){contact.solid=q;contact.nx=nx;contact.nz=nz;contact.depth=depth;}
  }
  return contact.solid!==null;
 }
 const api={
  solids,bounds:b,contact,react,pose,stats,near,test,
  /** For jet actions' step tests (dash, glide, parachute): is the body at (x, z) with feet at y inside a stadium solid? */
  solid(x:number,z:number,y:number){if(!test(x,z,y))return false;held.solid=contact.solid;held.nx=contact.nx;held.nz=contact.nz;return true;},
  /** After a jet action whose step `solid` refused: the knock reaction off that solid (once per re-arm). True when it started. */
  knock(reduced=false){const q=held.solid;held.solid=null;if(!q||cool>0)return false;
   contact.solid=q;contact.nx=held.nx;contact.nz=held.nz;contact.depth=0;cool=FLIGHT_BUMP.rearm;stats.bumps++;
   startBump(react,Mode.Jetpack,held.nx,held.nz,1,1);if(reduced)react.on=false;return true;},
  /**
   * After a flight step from (ox, oz) to p (feet y): sweeps the step (no tunnelling through a 0.9 m mast after a long frame), stops
   * at the first contact, pushes the body out along the normal and reflects `v` (m/s) away from the solid. A fresh bump (re-armed)
   * leaves at least FLIGHT_BUMP.minOut outward and starts the flyer spin reaction; a held push just slides. Returns the contact
   * (shared; null when clear) and whether it was a fresh bump.
   */
  resolve(p:{x:number;z:number},ox:number,oz:number,y:number,v:{x:number;z:number}|null,reduced=false):{contact:FlightContact|null;fresh:boolean}{
   if(!near(p.x,p.z,y)&&!near(ox,oz,y))return NONE;
   const dx=p.x-ox,dz=p.z-oz,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/FLIGHT_BUMP.step));let hit=false;
   for(let i=1;i<=n;i++){const x=ox+dx*i/n,z=oz+dz*i/n;if(test(x,z,y)){p.x=x;p.z=z;hit=true;break;}}
   if(!hit)return NONE;
   const nx=contact.nx,nz=contact.nz,first=contact.solid;
   // Out of every solid it touches (a few passes: a mast's foot beside a roof post).
   for(let k=0;k<3&&test(p.x,p.z,y);k++){p.x+=contact.nx*(contact.depth+.02);p.z+=contact.nz*(contact.depth+.02);}
   contact.solid=first;contact.nx=nx;contact.nz=nz;
   const fresh=cool<=0;
   if(v){const vn=v.x*nx+v.z*nz;
    if(vn<0){const back=-vn*(fresh?1+FLIGHT_BUMP.restitution:1);v.x+=nx*back;v.z+=nz*back;}
    if(fresh){const out=v.x*nx+v.z*nz;if(out<FLIGHT_BUMP.minOut){v.x+=nx*(FLIGHT_BUMP.minOut-out);v.z+=nz*(FLIGHT_BUMP.minOut-out);}}}
   if(fresh){cool=FLIGHT_BUMP.rearm;stats.bumps++;const side=v&&(v.x*-nz+v.z*nx)<0?-1:1;startBump(react,Mode.Jetpack,nx,nz,side,1);if(reduced)react.on=false;}
   else stats.slides++;
   lastResult.contact=contact;lastResult.fresh=fresh;return lastResult;
  },
  /**
   * The auto-land glide's step (Town.tsx: after choosing to land, the flyer glides to rooftop.findLanding's spot): from p toward
   * `target` by `step` m at feet height y, through the same sweep as free flight. On a solid it stops at the face; a low one
   * (top ≤ LAND_GLIDE.hop m above the feet) asks to climb (`lift`, m/s), a tall one is slid round (the rest of the step along its
   * face, toward the target's side). `fresh` = a new bump (Town plays the bump feedback). p is moved in place.
   */
  glide(p:{x:number;z:number},target:{x:number;z:number},y:number,step:number,reduced=false):{hit:boolean;fresh:boolean;lift:number}{
   const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);if(d<1e-6)return {hit:false,fresh:false,lift:0};
   const ux=dx/d,uz=dz/d,s=Math.min(step,d),ox=p.x,oz=p.z;p.x+=ux*s;p.z+=uz*s;
   const r=api.resolve(p,ox,oz,y,null,reduced);if(!r.contact)return {hit:false,fresh:false,lift:0};
   const q=r.contact.solid,fresh=r.fresh,nx=r.contact.nx,nz=r.contact.nz;
   if(q&&q.y1-y<=LAND_GLIDE.hop)return {hit:true,fresh,lift:LAND_GLIDE.climb};
   // Slide round: the step's remainder along the face (the tangent nearer the target; head-on, a fixed side).
   const rest=Math.max(0,s-Math.hypot(p.x-ox,p.z-oz)),tx=-nz,tz=nx,side=ux*tx+uz*tz<0?-1:1,sx=p.x,sz=p.z;
   p.x+=tx*side*Math.max(rest,s*.5);p.z+=tz*side*Math.max(rest,s*.5);api.resolve(p,sx,sz,y,null,reduced);
   return {hit:true,fresh,lift:0};
  },
  /** Each frame (also on foot, so a reaction never freezes mid-spin): ages the reaction and writes the drawn overlay into `pose`. */
  update(dt:number,reduced=false){cool=Math.max(0,cool-dt);stepBump(react,dt);bumpPose(react,reduced,pose);pose.on=react.on&&!reduced;pose.nx=react.nx;pose.nz=react.nz;},
  reset(){cool=0;react.on=false;pose.on=false;held.solid=null;},
 };
 return api;
}
const NONE={contact:null,fresh:false} as const;
