/**
 * ROUND4-Q10 (Dec 13 2026, owner: "let's fix the bus and road. connect it to the rest of the island roads" + "connect these roads
 * together"; then "would it be easier to remove the buses and just connect the roads? no additional lanes added" -> "use existing and
 * tweak it"; "make sure the roads are connected cleanly and not jagged and off centered"; "make sure to add street lights that work").
 * With S2_SHUTTLE_ON false (shuttleLine.ts) the shuttle's 6 m carriageway is an ordinary island street: it ends in two L corners and two
 * LINKS run east to the town's x -45 avenue:
 *  - NORTH: the link is the town street z -159 carried on west (its centre line, its 8 m carriageway, its two 2 m pavements: collinear,
 *    the same lanes), from the shuttle road's corner to the town's L corner (-45,-159), which becomes a T;
 *  - SOUTH: the avenue x -45 is carried on south past its L corner (-45,65) as an 8 m STUB (its own kerbs x -49 / -41), which turns west
 *    at z 71..77 (between the café terrace and the Beach Kitchen / Surf & Repair: nothing on the terrace, no building moves) to the shuttle
 *    road's south corner. z 71 is the town footprint's own line (the avenue's pavement strip z 69..71 carries on west as the north pavement).
 * Every corner where two kerbs meet is rounded like the town's (townDepth.ts CORNER.radius 3 m) with FILLET_N segments a quarter turn
 * (chord error 6 mm); outer corners stay square (the town's L corners are). The town's own streets are NOT edited (world.roads, packs):
 * these are overlay pieces in the west column's batch cells, laid 15 mm over the town's pavement where they reach it, and they ramp down
 * into the town's sunken carriageway (townDepth kerbs) over RAMP m: a dropped kerb.
 * PURE DATA (imports only the line's data): tests/stadium2-road-joins.cjs reads it without a world; shuttleBuild.ts builds it.
 * Convention: metres, +x east, +z SOUTH.
 */
import {SHUTTLE,shuttleAt,shuttleSide,shuttleSAtZ,SHUTTLE_ROAD,SHUTTLE_PLAZA_S,SHUTTLE_FOOT_N,SHUTTLE_FOOT_S} from './shuttleLine';
import {groundPaint} from '../groundPaint';
export type Pt=[number,number];
/** A flat piece: `layer` asphalt / pave; `town` = laid at the town level (RL.TL); `y` = explicit heights (ramps) per vertex. */
export type RLPiece={id:string;layer:'asphalt'|'pave';poly:Pt[];town?:boolean;y?:number[];skirt?:boolean[]};
/** A painted mark: a quad (4 points) on the asphalt. */
export type RLMark={id:string;kind:'dash'|'edge'|'zebra'|'giveway';quad:[Pt,Pt,Pt,Pt]};
/** The cross-sections (the town's: world.ts street() 8 m carriageway in a 12 m footprint; comicRoads.ts paint). */
export const RL={half:SHUTTLE_ROAD.half/* the shuttle road keeps its 6 m: the island's lane rule (2 m off the centre, 2 m wide cars) fits 2 x 3 m */,
 roadPave:2/* round5-traffic: the town's 2 m on both sides of the road (was 1.2 east only: the park footpath's gravel from v ~4.25 now runs under the pavement's outer 0.75 m) */,pave:2/* the street's one pavement width, both sides */,
 town:{half:4,pave:2},north:{z:-159,mouthX:-49,stripX:-51},south:{z0:71,z1:77,stubX:-45,mouthZ:69},
 r:3/* townDepth CORNER.radius */,TL:.028/* over the town's pavement: its top (DRAWN.pave + the kerb depth's rise) reads up to +14 mm, the dead arm's blown sand +17 mm (tests/stadium2-road-joins.cjs T2 at the mouths: >= 10 mm) */,ease:{x0:-57,x1:-51}/* from g + ROAD_Y to TL */,
 ramp:2.5/* the dropped kerb into the town's carriageway */,dash:{len:2,gap:4,w:.13}/* comicRoads: 2 m paint, 4 m gap */,edge:{in:.45,w:.1}} as const;
/** Triangle caps (the road's own counter, NOT the land cap): the road + links + corners + paint + walk signs, and the street lamps
 *  (the town's lamp: ~512 triangles each with its far LOD; tests/stadium2-shuttle-road.cjs). */
export const RL_CAP=9000/* round5-tune: back to 9000 (was loosened to 9100 for the verge cover); paid by FILLET_N 90 -> 16 */,RL_LAMP_CAP=8200;
/** The town's footprints (12 m streets and their junction squares) next to the joins: the town's grass verge rises beside them
 *  (townDepth.ts lawnRise / VERGE: up to 0.142 over the lawn 0.32-1.3 m out, gone 3.3 m out): the new pieces keep 15 mm over it. Pinned
 *  against world.roads by tests/stadium2-road-joins.cjs. [x0, x1, z0, z1] */
export const RL_TOWN_FOOT:readonly (readonly [number,number,number,number])[]=[[-51,202,-165,-153],[-51,-39,-165,71],[-51,94,59,71]];
/** Quarter-turn segments of a corner arc (owner rule: chord error <= 2 cm and no visible facet from the air / eye level; tangent at both ends). */
export const FILLET_N=16;/* round5-tune: at r 3 m, 16 per 90 deg = 3.6 mm chord error (2 cm needs >= 7), 5.63 deg per joint, 2.81 deg where the arc leaves each straight (was 90 "to meet a 0.5 deg kink literally": 9,078 road triangles) */
/** The town carriageway's top (y) at each dropped kerb's foot, sampled across it (ROUND4-Q10 probe of the built island: DRAWN.asphalt +
 *  townDepth's camber; tests/stadium2-road-joins.cjs re-reads them from the built world and fails over 8 mm off). */
export const RL_FOOT={north:{x:-46.5,z:[-163,-162.75,-161,-159,-157,-155],y:[-.0413,-.16,-.1442,-.1379,-.1379,-.1379]},south:{z:66.5,x:[-49,-48.75,-47,-45,-43,-41],y:[-.0412,-.16,-.1442,-.1379,-.1379,-.1379]}};/* the north / west kerb's bevel (KERB.bevel 0.24) at the first sample; the far side runs on into the avenue's carriageway */

const sub=(a:Pt,b:Pt):Pt=>[a[0]-b[0],a[1]-b[1]],add=(a:Pt,b:Pt):Pt=>[a[0]+b[0],a[1]+b[1]],mul=(a:Pt,k:number):Pt=>[a[0]*k,a[1]*k],len=(a:Pt)=>Math.hypot(a[0],a[1]),unit=(a:Pt):Pt=>mul(a,1/(len(a)||1));
/** A rounded corner: V = where the two kerb lines meet, d1 / d2 = unit directions from V ALONG each kerb, away from V (the block lies between
 *  them). Returns the tangent points A (on d1) and B (on d2), the centre, and the kerb arc A -> B (n+1 points, the short way round). */
export function fillet(V:Pt,d1:Pt,d2:Pt,r:number,n=FILLET_N){const cos=d1[0]*d2[0]+d1[1]*d2[1],th=Math.acos(Math.max(-1,Math.min(1,cos))),t=r/Math.tan(th/2);
 const bis=unit(add(d1,d2)),C=add(V,mul(bis,r/Math.sin(th/2))),A=add(V,mul(d1,t)),B=add(V,mul(d2,t));
 const a0=Math.atan2(A[1]-C[1],A[0]-C[0]);let a1=Math.atan2(B[1]-C[1],B[0]-C[0]);while(a1-a0>Math.PI)a1-=2*Math.PI;while(a1-a0<-Math.PI)a1+=2*Math.PI;
 const steps=Math.max(2,Math.ceil(n*Math.abs(a1-a0)/(Math.PI/2))),arc:Pt[]=[];for(let i=0;i<=steps;i++){const a=a0+(a1-a0)*i/steps;arc.push([C[0]+Math.cos(a)*r,C[1]+Math.sin(a)*r]);}
 arc[0]=A;arc[steps]=B;return {V,A,B,C,r,arc,a0,a1};}
type Fil=ReturnType<typeof fillet>;
/** The asphalt a corner adds (V, A, arc, B) and the pavement band behind it (between r and r - band, about the same centre). */
const filletAsphalt=(f:Fil):Pt[]=>[f.V,...f.arc];
const filletPave=(f:Fil,band:number):Pt[]=>{const k=(f.r-band)/f.r,back=f.arc.map(p=>add(f.C,mul(sub(p,f.C),k))).reverse();return [...f.arc,...back];};
/** s where the line's edge at offset v crosses world z (bisection: the edges run monotonically in z here). */
export function sAtEdgeZ(v:number,z:number){let lo=0,hi=SHUTTLE.length;const up=shuttleSide(hi,v).z>shuttleSide(lo,v).z;for(let k=0;k<60;k++){const m=(lo+hi)/2;if((shuttleSide(m,v).z<z)===up)lo=m;else hi=m;}return (lo+hi)/2;}
const tan=(s:number):Pt=>{const p=shuttleAt(s);return [p.tx,p.tz];};
const rect=(x0:number,x1:number,z0:number,z1:number):Pt[]=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];

// ---- the two corners of the shuttle road (L corners: the inner corner rounded, the outer square) ----
const H=RL.half,NZ0=RL.north.z-RL.town.half/* -163 */,NZ1=RL.north.z+RL.town.half/* -155 */,SZ0=RL.south.z0,SZ1=RL.south.z1;
/** North: the road's east kerb meets the link's south kerb z -155. */
const nV:Pt=(()=>{const s=sAtEdgeZ(H,NZ1),p=shuttleSide(s,H);return [p.x,NZ1];})();
const nF=fillet(nV,tan(sAtEdgeZ(H,NZ1)),[1,0],RL.r);
/** South: the road's east kerb meets the link's north kerb z 71 (the road runs south: d1 points north, back up the road). */
const sV:Pt=(()=>{const s=sAtEdgeZ(H,SZ0),p=shuttleSide(s,H);return [p.x,SZ0];})();
const sF=fillet(sV,mul(tan(sAtEdgeZ(H,SZ0)),-1),[1,0],RL.r);
/** The road's drawn range (s): from the north corner's tangent point to the south one's (the old stubs past the corners are gone). */
export const RL_S=(()=>{const sn=sAtEdgeZ(H,nF.A[1]),ss=sAtEdgeZ(H,sF.A[1]);return {n:sn,s:ss};})();
/** The road's west edge carried on straight (its own tangent) to the outer kerb line z. */
const westTo=(s:number,z:number):Pt=>{const w=shuttleSide(s,-H),t=tan(s),k=(z-w.z)/t[1];return [w.x+t[0]*k,z];};
const nW=shuttleSide(RL_S.n,-H),nWo=westTo(RL_S.n,NZ0),sW=shuttleSide(RL_S.s,-H),sWo=westTo(RL_S.s,SZ1);
// the fillet's tangent point A is put ON the drawn ribbon's edge (the ribbon ends at RL_S; <= 15 mm from the exact tangent)
{const a=shuttleSide(RL_S.n,H);nF.A=[a.x,a.z];nF.arc[0]=nF.A;const b=shuttleSide(RL_S.s,H);sF.A=[b.x,b.z];sF.arc[0]=sF.A;}

// ---- the town mouths: the link's kerbs carry the town's kerb lines straight on; the one new inner corner each side is rounded ----
/** North T (-45,-159): the link's south kerb z -155 meets the avenue's west kerb x -49 (block to the south-west). */
const nmF=fillet([RL.north.mouthX,NZ1],[0,1],[-1,0],RL.r);
/** South (-45,65) -> T: the stub's east kerb x -41 meets the z 65 street's south kerb z 69 (block south-east); the stub turns west at
 *  z 71: its west kerb x -49 meets the link's north kerb z 71 (block north-west). */
const seF=fillet([-41,RL.south.mouthZ],[0,1],[1,0],RL.r),swF=fillet([-49,SZ0],[0,-1],[-1,0],RL.r);
export const RL_FILLETS={north:nF,south:sF,northMouth:nmF,southMouthE:seF,southMouthW:swF};

// ---- the park footpaths that cross the links (SHUTTLE_FOOT_N / _S: the gravel ribbons, 4.5 m) ----
const bz=(c:readonly (readonly number[])[],t:number):Pt=>{const u=1-t,a=u*u*u,b=3*u*u*t,d=3*u*t*t,e=t*t*t;return [a*c[0][0]+b*c[1][0]+d*c[2][0]+e*c[3][0],a*c[0][1]+b*c[1][1]+d*c[2][1]+e*c[3][1]];};
const footX=(c:readonly (readonly number[])[],z:number)=>{let best=Infinity,x=0;for(let i=0;i<=600;i++){const p=bz(c,i/600);if(Math.abs(p[1]-z)<best){best=Math.abs(p[1]-z);x=p[0];}}return x;};
/** Where each footpath crosses its link (centre x on the link's centre line) and its half width + 0.15 (the zebra and the pavement cuts). */
export const RL_FOOT_X={north:footX(SHUTTLE_FOOT_N,RL.north.z),south:footX(SHUTTLE_FOOT_S,(SZ0+SZ1)/2),half:2.4};

// ---- the pieces ----
const P:RLPiece[]=[];
// north: corner (W at the cut, A, kerb arc, B, B on the outer kerb, the west edge carried to it), the link to the strip, the strip, the dropped kerb
P.push({id:'n-corner',layer:'asphalt',poly:[[nW.x,nW.z],...nF.arc,[nF.B[0],NZ0],nWo],skirt:[false,...nF.arc.slice(1).map(()=>true),false,false,true]});
P.push({id:'n-link',layer:'asphalt',poly:rect(nF.B[0],RL.north.stripX,NZ0,NZ1),skirt:[true,false,true,false]});
P.push({id:'n-strip',layer:'asphalt',poly:rect(RL.north.stripX,RL.north.mouthX,NZ0,NZ1),town:true});
P.push({id:'n-mouth-fillet',layer:'asphalt',poly:filletAsphalt(nmF),town:true});
{const F=RL_FOOT.north;for(let i=0;i+1<F.z.length;i++)P.push({id:'n-ramp',layer:'asphalt',poly:[[RL.north.mouthX,F.z[i]],[RL.north.mouthX,F.z[i+1]],[F.x,F.z[i+1]],[F.x,F.z[i]]],y:[RL.TL,RL.TL,F.y[i+1]+(i+1===0?.025:.015),F.y[i]+(i===0?.025:.015)]});}
// south: corner, the link (z 71..77) to the stub, the stub (x -49..-41, z 69..77: z 69..71 is the avenue's pavement strip, painted over), the dropped kerb
P.push({id:'s-corner',layer:'asphalt',poly:[[sW.x,sW.z],...sF.arc,[sF.B[0],SZ1],sWo],skirt:[false,...sF.arc.slice(1).map(()=>true),false,false,true]});
P.push({id:'s-link',layer:'asphalt',poly:rect(sF.B[0],-49,SZ0,SZ1),skirt:[true,false,true,false]});
/** round5-last: the stub's outer corner (-41,77) (the L's outside: the stub turns west into the link) is rounded like the town's kerbs
 *  (RL.r about (-44,74)), and the pavement wraps it: its back edge blends from the avenue's 2 m (x -39) to the 1 m along Surf & Repair's
 *  wall (z 78) (radius 5 -> 4, smoothstep in the angle: tangent at both ends): no square asphalt corner, no step between the two strips. */
const SO={C:[-41-RL.r,SZ1-RL.r] as Pt,n:FILLET_N},soArc=(R:(u:number)=>number):Pt[]=>{const o:Pt[]=[];for(let i=0;i<=SO.n;i++){const u=i/SO.n,a=u*Math.PI/2,r=R(u);o.push([SO.C[0]+Math.cos(a)*r,SO.C[1]+Math.sin(a)*r]);}return o;};
const soKerb=soArc(()=>RL.r),soBack=soArc(u=>RL.r+2-u*u*(3-2*u));soKerb[0]=[-41,SZ1-RL.r];soKerb[SO.n]=[-41-RL.r,SZ1];soBack[0]=[-39,SZ1-RL.r];soBack[SO.n]=[-41-RL.r,SZ1+1];
export const RL_STUB_OUTER={C:SO.C,kerb:soKerb,back:soBack};
P.push({id:'s-stub',layer:'asphalt',poly:[[-49,RL.south.mouthZ],[-41,RL.south.mouthZ],...soKerb,[-49,SZ1]],town:true});
P.push({id:'s-mouth-fillet-e',layer:'asphalt',poly:filletAsphalt(seF),town:true},{id:'s-mouth-fillet-w',layer:'asphalt',poly:filletAsphalt(swF),town:true});
{const F=RL_FOOT.south;for(let i=0;i+1<F.x.length;i++)P.push({id:'s-ramp',layer:'asphalt',poly:[[F.x[i],RL.south.mouthZ],[F.x[i],F.z],[F.x[i+1],F.z],[F.x[i+1],RL.south.mouthZ]],y:[RL.TL,F.y[i]+(i===0?.025:.015),F.y[i+1]+.015,RL.TL]/* the kerb-side sample: 25 mm (over the kerb stones) */});}
// pavements (2 m on the links like the town's; cut where the park footpath crosses; skirts on their lawn side)
const fn=RL_FOOT_X.north,fs=RL_FOOT_X.south,fh=RL_FOOT_X.half;
/* round5-traffic "Paths and pavements" (owner Dec 14: "what do you see wrong with these paths and sidewalks?": slabs ending in blunt cuts
 * beside the zebras, no pavement round the corners, different widths each side): ONE width a side for the whole street, the town's 2 m
 * (RL.pave): the outer side (the road's west side, the north link's north side, the south link's south side) and the inner side (the road's
 * east side, the links' inner sides) run unbroken from junction to junction; each corner is WRAPPED: the inner (rounded r 3) corners by a 2 m
 * band concentric with the kerb arc, the outer (square, like the town's L corners) corners by an L; the zebras land on the pavement
 * itself (no cut: the landing is the pavement's full width over the zebra's width, flush: the pavements lie at the carriageway's level). */
const PW=RL.pave,wrapIn=(id:string,f:Fil):RLPiece=>{const poly=filletPave(f,PW),n=f.arc.length;return {id,layer:'pave',poly,skirt:poly.map((_,i)=>i>=n&&i<2*n-1)/* the back arc (the lawn side) */};},backOut=(s:number,z:number):Pt=>{const w=shuttleSide(s,-H-PW),t=tan(s),k=(z-w.z)/t[1];return [w.x+t[0]*k,z];};
{const w=shuttleSide(RL_S.n,-H-PW);P.push({id:'n-pave-corner-out',layer:'pave',poly:[[w.x,w.z],[nW.x,nW.z],nWo,[nWo[0],NZ0-PW],backOut(RL_S.n,NZ0-PW)],skirt:[false,false,false,true,true]});}
P.push({id:'n-pave-n',layer:'pave',poly:rect(nWo[0],RL.north.stripX,NZ0-PW,NZ0),skirt:[true,false,false,false]});
/* its end lies RL.TL over the town's pavement, which starts at the strip: 70 cm further it goes down into it, or one looks under the edge (Dec 31 2026: a dark slit and a step) */
P.push({id:'n-pave-lip',layer:'pave',poly:rect(RL.north.stripX-.3/* and begins under that end, or the lawn shows in the seam */,RL.north.stripX+.7,NZ0-PW,NZ0),y:[RL.TL-.003,-.012,-.012,RL.TL-.003]});
P.push(wrapIn('n-pave-corner-in',nF),{id:'n-pave-s',layer:'pave',poly:rect(nF.B[0],nmF.B[0],NZ1,NZ1+PW),skirt:[false,false,true,false]},{id:'n-mouth-pave',layer:'pave',poly:filletPave(nmF,2),town:true});
P.push(wrapIn('s-pave-corner-in',sF),{id:'s-pave-n',layer:'pave',poly:rect(sF.B[0],swF.B[0],SZ0-PW,SZ0),skirt:[true,false,false,false]},{id:'s-mouth-pave-w',layer:'pave',poly:filletPave(swF,2),town:true},{id:'s-mouth-pave-e',layer:'pave',poly:filletPave(seF,2),town:true});
P.push({id:'s-pave-e',layer:'pave',poly:rect(-41,-39,seF.A[1],SZ1-RL.r),town:true},{id:'s-pave-corner',layer:'pave',poly:[...soKerb,...[...soBack].reverse()],town:true},{id:'s-pave-s-e',layer:'pave',poly:rect(-64,-41-RL.r,SZ1,SZ1+1),town:true}/* along Surf & Repair's back wall (z 78) and the lawn west of it to the Beach Kitchen */);
{const w=shuttleSide(RL_S.s,-H-PW);P.push({id:'s-pave-corner-out',layer:'pave',poly:[[w.x,w.z],backOut(RL_S.s,SZ1+PW),[sWo[0],SZ1+PW],sWo,[sW.x,sW.z]],skirt:[true,true,false,false,false]});}
P.push({id:'s-pave-s-w',layer:'pave',poly:rect(sWo[0],-76,SZ1,SZ1+PW),skirt:[false,true,true,false]}/* unbroken from the corner to the Beach Kitchen's west wall */);
export const RL_PIECES:readonly RLPiece[]=P;
/** WEEK-W4 (known open: "no path north zebra -> Kick-about Sands halt"; the bus stop's paved link went with the service, round5-traffic): the
 *  park footpath's gravel (SHUTTLE_FOOT_N: westPark's first-load ribbon, left as it is) ran on from the zebra's north landing and FADED into
 *  the beach sand 6 m short of the halt's platform. ONE path from the landing to the platform: a gravel strip in the trail's own tone over
 *  the ribbon (15 mm over it, its edges dropped to the ground by a rim face: no floating sheet) from the north pavement's outer edge
 *  (z -165) along the footpath's own curve to its end, then straight on, square to the platform's back edge (a halt has no ramp: the
 *  island's platforms are stepped onto, 0.55 m) in the 4.6 m gap between the shelter's back wall and the platform lamp (the shelter stands
 *  on the platform's centre line, so the path meets the platform beside it, where the footpath already arrives); `w` covers the 4.5 m ribbon
 *  and narrows to `wEnd` over the last `taper` m (the ribbon's own beach narrowing), the end tucked `tuck` m under the platform's edge. */
export const RL_HALT_PATH={c:groundPaint('#eddfbb'),rim:groundPaint('#cdbb93'),lift:-.03,w:4.8,wEnd:3.6,taper:6,z0:RL.north.z-RL.town.half-RL.pave/* -165: the north pavement's outer edge */,platZ:-198.78,tuck:.3,x:-92.4,step:2} as const;
export const RL_HALT_LINE:Pt[]=(()=>{const H=RL_HALT_PATH,c=SHUTTLE_FOOT_N,out:Pt[]=[];let t0=0;for(let i=0;i<=2000;i++){if(bz(c,i/2000)[1]<=H.z0){t0=i/2000;break;}}
 const e=bz(c,1),n=Math.ceil((e[1]-H.z0)/-H.step);for(let i=0;i<=n;i++)out.push(bz(c,t0+(1-t0)*i/n));out[0]=[out[0][0],H.z0];
 /* straight on to the platform: from the ribbon's end onto the gap's centre x (a gentle 0.1 m shift over 5.8 m) */out.push([H.x,H.platZ-H.tuck]);return out;})();
/** The halt path's half width at a point s m from its start (total length `L`). */
export const rlHaltHalf=(s:number,L:number)=>{const H=RL_HALT_PATH,k=Math.max(0,Math.min(1,(s-(L-H.taper))/H.taper));return (H.w+(H.wEnd-H.w)*k*k*(3-2*k))/2;};

// ---- paint (the town's: comicRoads.ts dashes 2 m / gap 4 m, phase on the world grid (multiples of 6 m); edge lines h - 0.45, 0.1 wide) ----
const M:RLMark[]=[];const along=(x0:number,x1:number,z:number,w:number,id:string,kind:RLMark['kind'])=>{M.push({id,kind,quad:[[x0,z-w/2],[x1,z-w/2],[x1,z+w/2],[x0,z+w/2]]});};
const acrossZ=(z0:number,z1:number,x:number,w:number,id:string,kind:RLMark['kind'])=>{M.push({id,kind,quad:[[x-w/2,z0],[x+w/2,z0],[x+w/2,z1],[x-w/2,z1]]});};
/** Centre dashes on an east-west link: a whole dash at every multiple of 6 m between x0 and x1 (none cut), skipping `skip` spans. */
const dashes=(x0:number,x1:number,z:number,skip:readonly (readonly [number,number])[],id:string)=>{for(let c=Math.ceil((x0+1)/6)*6;c+1<=x1;c+=6){if(skip.some(([a,b])=>c+1>a&&c-1<b))continue;along(c-1,c+1,z,RL.dash.w,id,'dash');}};
dashes(nF.B[0]+3,-54/* the town's rule: no dash within 9 m of a junction's centre */,RL.north.z,[[fn-fh-1,fn+fh+1]],'n-dash');
dashes(sF.B[0]+3,-49-3,(SZ0+SZ1)/2,[[fs-fh-1,fs+fh+1]],'s-dash');
// edge lines: the links' (to the town strip / the stub), broken at the footpath crossings
for(const [z,o] of [[NZ0,1],[NZ1,-1]] as const){const zz=z+o*(RL.edge.in);for(const [a,b] of [[z===NZ0?nWo[0]+RL.edge.in:nF.B[0],fn-fh-.5],[fn+fh+.5,RL.north.stripX]] as const)if(b-a>1)along(a,b,zz,RL.edge.w,'n-edge','edge');}
for(const [z,o] of [[SZ0,1],[SZ1,-1]] as const){const zz=z+o*(RL.edge.in);for(const [a,b] of [[z===SZ1?sWo[0]+RL.edge.in:sF.B[0],fs-fh-.5],[fs+fh+.5,z===SZ0?swF.B[0]:-49]] as const)if(b-a>1)along(a,b,zz,RL.edge.w,'s-edge','edge');}
/* round5-traffic (owner: "the carriageway's edge line stops short at the corner"): the edge lines carried round every road corner: the inner
 * (r 3) corners on an arc concentric with the kerb (RL.edge.in off it), the outer (square) corners: the road's west line carried straight on
 * to the link's outer line */
for(const f of [nF,sF]){const r0=f.r+RL.edge.in-RL.edge.w/2,r1=r0+RL.edge.w,P2=(q:Pt,r:number):Pt=>add(f.C,mul(unit(sub(q,f.C)),r));for(let i=0;i+1<f.arc.length;i++){const a=f.arc[i],b=f.arc[i+1];M.push({id:'corner-edge',kind:'edge',quad:[P2(a,r0),P2(b,r0),P2(b,r1),P2(a,r1)]});}}
for(const [s0,z,k] of [[RL_S.n,NZ0+RL.edge.in-RL.edge.w/2,-1],[RL_S.s,SZ1-RL.edge.in+RL.edge.w/2,1]] as const){const a=shuttleSide(s0,-(H-RL.edge.in)-RL.edge.w/2),b=shuttleSide(s0,-(H-RL.edge.in)+RL.edge.w/2),t=tan(s0),ka=(z-a.z)/t[1],kb=(z-b.z)/t[1];void k;
 M.push({id:'corner-edge',kind:'edge',quad:[[a.x,a.z],[b.x,b.z],[b.x+t[0]*kb,z],[a.x+t[0]*ka,z]]});}
// zebras where the footpaths cross (comicRoads' crossing zebra: bars 0.6 wide every 1.2 m, 0.3 m in from each kerb)
for(const [x,z0,z1,id] of [[fn,NZ0,NZ1,'n-zebra'],[fs,SZ0,SZ1,'s-zebra']] as const)for(let k=-1.8;k<=1.8+1e-6;k+=1.2)acrossZ(z0+.3,z1-.3,x+k,.6,id,'zebra');
// give-way lines at the two T junctions (the approaching lane only, keep right: the town's stop line place, 7.7 m from the centre;
// dashed 0.6 m / gap 0.4 m, 0.32 wide)
for(let u=0;u+.6<=RL.town.half-RL.edge.in-.25+1e-6;u+=1)/* clear of the edge line */M.push({id:'n-giveway',kind:'giveway',quad:[[-45-7.7-.16,RL.north.z+.1+u],[-45-7.7+.16,RL.north.z+.1+u],[-45-7.7+.16,RL.north.z+.7+u],[-45-7.7-.16,RL.north.z+.7+u]]});
for(let u=0;u+.6<=RL.town.half-RL.edge.in-.25+1e-6;u+=1)/* clear of the edge line */M.push({id:'s-giveway',kind:'giveway',quad:[[-45+.1+u,65+7.7-.16],[-45+.7+u,65+7.7-.16],[-45+.7+u,65+7.7+.16],[-45+.1+u,65+7.7+.16]]});
export const RL_MARKS:readonly RLMark[]=M;

// ---- street lamps (the town's 'town' lampPost, 1 m behind the pavement / 1 m off an asphalt edge with none; even spacing a stretch) ----
/** round5-traffic: street lamps stand on the pavement, this far in from the kerb (the walk passes behind them). */
export const RL_LAMP_KERB=.6;
export type RLLamp={x:number;z:number;stretch:string};
const L:RLLamp[]=[];
/** The shuttle road: its WEST side (the east side is the pavement + the park footpath), 1 m off the asphalt edge (v -4), evenly spaced
 *  per stretch from the outer corner to the plaza; the plaza: one each end of the zebra (outside the entrance walk's 12 m). */
const roadRow=(sa:number,sb:number,stretch:string,target=36/* the town's x -45 avenue: 37.3 m */)=>{const n=Math.max(1,Math.round(Math.abs(sb-sa)/target));for(let i=0;i<=n;i++){const p=shuttleSide(sa+(sb-sa)*i/n,-(H+RL_LAMP_KERB));L.push({x:p.x,z:p.z,stretch});}};
roadRow(sAtEdgeZ(-(H+RL_LAMP_KERB),NZ0+4),SHUTTLE_PLAZA_S.s0-2,'road-north');
roadRow(SHUTTLE_PLAZA_S.s1+2,sAtEdgeZ(-(H+RL_LAMP_KERB),SZ1-4),'road-south');
for(const z of [-62.5,-44.5]){const p=shuttleSide(shuttleSAtZ(z),-(H+1.5));L.push({x:p.x,z:p.z,stretch:'zebra'});}
/** North link: alternate sides 1 m behind the pavements, even spacing, the first by the town mouth (> 8 m from the junction's centre). */
for(const [i,x] of [-53,-70.5,-88].entries())L.push({x,z:i%2?NZ1+RL_LAMP_KERB:NZ0-RL_LAMP_KERB/* round5-traffic: on the pavement line, RL_LAMP_KERB in from the kerb like the road's (were 1 m behind the pavements, on the grass) */,stretch:'link-north'});
/** South link: the south side only (the café terrace is the north side), along the buildings' gaps: Surf & Repair's corner, between the
 *  Kitchen and Surf & Repair, west of the Kitchen (21.5 m apart). */
for(const [x,z] of [[-41+RL_LAMP_KERB,73]/* round5-traffic: on the stub's east pavement (was (-38,79) off the paving at Surf & Repair's corner) */,[-59.5,SZ1+RL_LAMP_KERB],[-79.5,SZ1+RL_LAMP_KERB]/* round5-traffic: on the pavement line (was 80, on the lawn) */] as const)L.push({x,z,stretch:'link-south'});
export const RL_LAMPS:readonly RLLamp[]=L;

// ---- the drivable lane graph (tests): the centre lines of the new streets in order, town north T -> north link -> road -> south link ->
// stub -> town south T; cars keep right 1.5 m (shuttle road / south link) or 2 m (north link / stub: the town's lanes) off them ----
const roadPts:Pt[]=[];for(let s=RL_S.n;s<=RL_S.s;s+=2){const p=shuttleAt(s);roadPts.push([p.x,p.z]);}
export const RL_ROUTE:{pts:Pt[];lane:number}[]=[
 {pts:[[-45,RL.north.z],[(nF.B[0]+nWo[0])/2,RL.north.z]],lane:2},
 {pts:roadPts,lane:1.5},
 {pts:[[(sF.B[0]+sWo[0])/2,(SZ0+SZ1)/2],[-45,(SZ0+SZ1)/2]],lane:1.5},
 {pts:[[-45,(SZ0+SZ1)/2],[-45,65]],lane:2}];
/** The map: the links as polylines (the road itself: SHUTTLE_MAP.points). */
export const RL_MAP=[[[nWo[0],RL.north.z],[-45,RL.north.z]],[[sWo[0],(SZ0+SZ1)/2],[-45,(SZ0+SZ1)/2],[-45,65]]].map(l=>l.map(p=>p.map(v=>Math.round(v*10)/10).join(',')).join(' '));
