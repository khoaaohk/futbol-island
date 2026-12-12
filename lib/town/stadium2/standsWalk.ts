// Stadium 2, stadium-stands (Dec 11 2026; owner, hovering over the seat rows: "user should also be able to land on these stands and move
// around them. be able to sit and watch anywhere in the stadium"; at a corner under the rooftop: "also make sure to have access to the
// top of the stadium. add stairs"). THE WALKABLE STANDS, as an ANALYTIC FIELD on the parametric layout (layout.ts: sides, rows, corner
// rings, aisles), not as boxes: the corner rows are faceted rings and an axis-aligned raster of 1 m rows would put the wrong row's edge
// up to half a metre into the next one (a saw-tooth to walk along). Zero walk data in memory; the corner sibling's cuts follow by merge.
//
//  - Every row of both decks, all four sides and the four corners, is a floor at its true height (lower 0.5 m rises, upper 0.7 m).
//  - A walker moves freely ALONG a row. Any change of floor over P.stands.step (0.41 m: the island's 0.35 m stair, never a 0.5 / 0.7 m
//    row) is refused: up and down happen only on the RADIAL AISLES (half steps), so rows, row ends, passages, the corner vomitories'
//    trench, the upper deck's slots (vomitories, rim stair) and the deck edges are walls without one more collider.
//  - Lower aisles: a foot step on the pitch-side walk, a half step on every row's back half, out through a gap in the mid concourse's
//    parapet. Upper aisles: `lead` steps in the back of the cross aisle (the bike lane in front stays 1.7 m clear), a half step on every
//    row, the top row in thirds, onto the ROOFTOP through a gap in its inner parapet. Corners: one upper aisle on the middle facet's axis.
//  - Rides stop at the stands (never onto a row or a step); the jetpack is not walking.
// Runtime: Town's walker (rooftopTravel.ts) reads S2RT.walk (installed by mount.ts): `f` (the floor under a point for a walker at
// `from`), `c` (the move check after each walk step), `land` (a landing from the sky). `s2SurfaceAt` = the top walk surface under a point
// (flight's landing hook).
import {s2Params,sideById,sideDepths,lowerRowTop,upperRowTop,cornerOf,cornerRing,cornerC,cornerAxis,cornerDU,cornerXZ,inCornerCorridor,deckFrame,rimStair,
 standAisles,inCornerAisle,s2World,s2Corners,wingTop,S2_TUNNEL,type S2Side,type CornerQ} from './layout';

import {s2SkyboxCut,s2SkyboxRow} from './skybox';
export type StandKind='row'|'step'|'hole'|'ground'|'wall';/* merge-b: 'wall' = a wing wall's thickness (h = its top) */
/** One lookup (reused: no allocation per call). layer: which deck the height `from` stands on; u: depth from the lower deck's front row;
 *  a: along the side (straight sides); row: lower 0..13 / upper 0..15 (-1 none); h: local floor height (0 = none of the field's). */
export type StandHit={in:boolean;kind:StandKind;layer:'lower'|'upper';side:S2Side|null;q:CornerQ|null;u:number;a:number;t:number;row:number;aisle:boolean;h:number};
const hit:StandHit={in:false,kind:'ground',layer:'lower',side:null,q:null,u:0,a:0,t:0,row:-1,aisle:false,h:0};

/** The point's place in the bowl: side (u, a) or corner (u, t). false = clearly not in the stands (pitch / outside the bowl). */
function locate(x:number,z:number,o:StandHit){const P=s2Params(),lx=x-P.centre.x,lz=z-P.centre.z,ax=Math.abs(lx),az=Math.abs(lz),E=sideById(lx>0?'east':'west'),N=sideById(lz>0?'south':'north');
 if(ax<E.inner-P.stands.lower.foot-.5&&az<N.inner-P.stands.lower.foot-.5)return false;
 if(ax>E.wall+1||az>N.wall+1)return false;
 const q=cornerOf(x,z);if(q){ringExact(q,x,z,o);o.q=q;o.side=null;o.a=0;return true;}
 o.q=null;if(az<=E.span){o.side=E;o.u=ax-E.inner;o.a=lz;}else{o.side=N;o.u=az-N.inner;o.a=lx;}return true;}

/** The exact faceted ring through (x, z) in corner q: u + t. layout.ts cornerRing picks the facet by the point's polar angle, which is a
 *  few cm off near a facet joint (the vertices sit at the ellipse's parameter angles); here the facet whose chord holds the point
 *  (0 <= f <= 1) is found from that first guess. */
function ringExact(q:CornerQ,x:number,z:number,o:StandHit){const P=s2Params(),F=P.corner.facets,n=F.length-1,{cx,cz}=cornerC(q),lx=(x-P.centre.x)*q.sx-cx,lz=(z-P.centre.z)*q.sz-cz,r0=cornerRing(q,x,z);
 let k=Math.max(0,Math.min(n-1,Math.floor(r0.t*n))),u=r0.u,f=0;
 for(let it=0;it<4;it++){const c0=Math.cos(F[k]*Math.PI/180),s0=Math.sin(F[k]*Math.PI/180),c1=Math.cos(F[k+1]*Math.PI/180),s1=Math.sin(F[k+1]*Math.PI/180);
  const side=(v:number)=>{const [dE,dN]=cornerDU(q,v),a0=c0*(dE-cx),b0=s0*(dN-cz),ex=c1*(dE-cx)-a0,ez=s1*(dN-cz)-b0;return (lx-a0)*ez-(lz-b0)*ex;};
  let lo=u-3,hi=u+3;if(side(lo)>0===side(hi)>0){lo=-1.4;hi=60;}for(let i=0;i<24;i++){const m=(lo+hi)/2;if(side(m)>0===side(lo)>0)lo=m;else hi=m;}u=(lo+hi)/2;
  const [dE,dN]=cornerDU(q,u),a0=c0*(dE-cx),b0=s0*(dN-cz),ex=c1*(dE-cx)-a0,ez=s1*(dN-cz)-b0;f=((lx-a0)*ex+(lz-b0)*ez)/(ex*ex+ez*ez||1);
  if(f<-1e-6&&k>0)k--;else if(f>1+1e-6&&k<n-1)k++;else break;}
 o.u=u;o.t=(k+Math.max(0,Math.min(1,f)))/n;}
const inSpans=(a:number,sp:readonly (readonly [number,number])[])=>{for(const [a0,a1] of sp)if(a>a0&&a<a1)return true;return false;};
/** stadium-shape3's corner vomitory trench reaching into the straight stands' end rows (parts.ts inCornerTrench: copied, no import cycle). */
function inTrench(x:number,z:number,grow=0){const P=s2Params(),C=P.centre;for(const q of s2Corners()){const {cx,cz}=cornerC(q);if(inCornerCorridor(q,x,z,P.corner.vomHalf+grow)&&(x-C.x-q.sx*cx)*q.sx>-14&&(z-C.z-q.sz*cz)*q.sz>-14)return true;}return false;}
/** The upper deck's cuts on a straight side at row j (along-side spans): the vomitories (stadium-shape4: the landing's span over the rows
 *  in front of the lower deck's back line, the whole stair's span over the rows above the treads: parts.ts slots) and the rim stair's strip. */
const cutMemo=new Map<string,{P:unknown;v:[number,number][]}>();
export function upperCuts(s:S2Side,j:number):[number,number][]{const k=s.id+j,c=cutMemo.get(k);if(c&&c.P===s2Params())return c.v;const v=upperCuts0(s,j);cutMemo.set(k,{P:s2Params(),v});return v;}
function upperCuts0(s:S2Side,j:number):[number,number][]{const P=s2Params(),F=deckFrame(s),D=sideDepths(s),d0=D.upperFront+j*P.upper.rowDepth,out:[number,number][]=[];
 for(const v of F.voms){if(d0<D.lowerBack-1e-6)out.push([v.la0,v.la1]);else if(d0<v.d1-1e-6)out.push([v.a0,v.a1]);}
 if(F.stairs){const RS=rimStair(s);out.push([RS.a0,RS.a1]);}
 if(s2SkyboxRow(s,d0+P.upper.rowDepth))for(const [c0,c1] of s2SkyboxCut(s))out.push([c0,c1]);/* stadium-skybox: its terrace (rows 3-7 over its span: its own walk data) */return out;}

/** The lower deck under (x, z) (local heights). */
function lowerAt(x:number,z:number,o:StandHit){const P=s2Params(),L=P.lower,S=P.stands.lower;o.layer='lower';o.row=-1;o.h=0;o.kind='ground';
 const u=o.u;if(u<-S.foot||u>=L.rows*L.rowDepth){o.in=false;return o;}o.in=true;
 o.aisle=!!o.side&&inSpans(o.a,standAisles(o.side).lower);
 if(u<0){if(o.aisle){o.kind='step';o.h=S.half;}return o;}
 const i=Math.floor(u/L.rowDepth),f=u/L.rowDepth-i,top=lowerRowTop(i);o.row=i;
 if(o.side&&o.side.passages.some(p=>Math.abs(o.a-p.a)<p.half)||(top<=P.corner.vomCeil+1e-6||lowFrom<P.corner.vomCeil-.3/* stadium-fix9: under the restored rows (the bridge over the corner passage) the floor is the passage's */)&&(o.q?inCornerCorridor(o.q,x,z,P.corner.vomHalf):inTrench(x,z))){o.kind='hole';return o;}
 /* merge-b (stadium-corners' known issue: a row walker stood 0.35 m into a wing wall): the WING WALLS' thickness (half .. half + wing, the
    corner trench's and the straight passages' cut lines) is solid: kind 'row' at the wall's own top (rake + rail: > one step from either
    side, so neither the row walker nor the trench walker steps into it; no landing, no seat on it) */
 {const wg=S2_TUNNEL.wing-.02/* the seats beside a passage sit on the wall's outer face (a = half + wing) */,cut=top<=P.corner.vomCeil+1e-6;
  if(o.side&&o.side.passages.some(p=>Math.abs(o.a-p.a)<p.half+wg)||cut&&(o.q?inCornerCorridor(o.q,x,z,P.corner.vomHalf+wg):inTrench(x,z,wg))){o.kind='wall';o.h=Math.min(P.concourse.top,wingTop(u));return o;}}
 /* stadium-fix10 (owner A: the bike stopped after the lower aisle's first step): an aisle's FRONT half is a tread too (kind 'step', as the
    upper aisles' are), not a seat row: rides were refused on it (okAt: rides never onto a 'row') */
 if(o.aisle){o.kind='step';o.h=f>=.5?top+S.half:top;}else{o.kind='row';o.h=top;}return o;}

/** The rooftop strip behind a corner's rear wall the field carries itself (the layout's corner rim canopy starts conservatively). */
const RIM_STRIP=1.5;
/** The upper deck under (x, z): the lead steps in the cross aisle's back, rows 3..15 (rows 0-2 are the cross aisle: layout data). */
function upperAt(x:number,z:number,o:StandHit){const P=s2Params(),U=P.upper,S=P.stands.upper,e=sideById('east'),D=sideDepths(e),uf=D.upperFront-e.inner,ab=uf+P.decks.aisle.depth,
 lead0=ab-S.lead.n*S.lead.tread,end=uf+U.rows*U.rowDepth;o.layer='upper';o.row=-1;o.h=0;o.kind='ground';
 const u=o.u;if(o.q&&u>=end&&u<end+RIM_STRIP){o.in=true;o.aisle=false;o.h=P.outer.top;return o;}/* a corner's rim strip (kind 'ground': the rooftop) */
 if(u<lead0||u>=end){o.in=false;return o;}o.in=true;
 o.aisle=o.side?inSpans(o.a,standAisles(o.side).upper):inCornerAisle(o.q!,x,z);
 if(u<ab){if(o.aisle){o.kind='step';o.h=upperRowTop(0)+(Math.floor((u-lead0)/S.lead.tread)+1)*S.half;}return o;}
 const j=Math.floor((u-uf)/U.rowDepth),f=(u-uf)/U.rowDepth-j,top=upperRowTop(j);o.row=j;
 if(o.side&&deckFrame(o.side).stairs&&inSpans(o.a,upperCuts(o.side,j))){o.kind='hole';return o;}
 if(o.aisle){o.kind='step';o.h=j<U.rows-1?top+(f>=.5?S.half:0):top+Math.floor(f*3)*(P.outer.top-top)/3;}else{o.kind='row';o.h=top;}return o;}

/** The field at (x, z) for a walker whose feet are at local height `from` (Infinity: from the sky = the top surface). */
export function standAt(x:number,z:number,from:number):StandHit|null{const P=s2Params();if(!locate(x,z,hit))return null;
 if(from===Infinity){lowFrom=Infinity;const uf=sideDepths(sideById('east')).upperFront-sideById('east').inner;if(hit.u>=uf){upperAt(x,z,hit);return hit;}lowerAt(x,z,hit);return hit;}
 lowFrom=from;return from<P.concourse.top+1.5?lowerAt(x,z,hit):upperAt(x,z,hit);}
/** stadium-fix9: the height the last lower-deck query came from (local; Infinity = the sky): under the corner passage's bridge the rows are its ceiling */
let lowFrom=Infinity;
/** Rooftop travel's floor hook (world heights): the field's floor, 0 where it has none. */
function floorW(x:number,z:number,from=-Infinity){const B=s2Params().baseY,h=standAt(x,z,from===Infinity?Infinity:from===-Infinity?0:from-B);return h&&h.in&&h.h>0?B+h.h:0;}
/** The top walk surface under (x, z) from the stands (the sibling flight's "walkable surface under a point"): world height + kind, or
 *  null where the stands give none (pitch, holes, the cross aisle / concourses / rim: the layout's own walk data). */
export function s2SurfaceAt(x:number,z:number):{y:number;kind:'row'|'step';layer:'lower'|'upper'}|null{const h=standAt(x,z,Infinity);
 if(!h||!h.in||(h.kind!=='row'&&h.kind!=='step'))return null;return {y:s2Params().baseY+h.h,kind:h.kind,layer:h.layer};}

type Mode=string;type Surface=(x:number,z:number,from?:number)=>number;
/** The move check (rooftopTravel.update, after the walker's step from (fx, fz)): a step that changes the floor by more than
 *  P.stands.step, or a ride onto a row / step, is taken back (sliding along x or z when one of them is fine). */
function okAt(x:number,z:number,h:number,lh:number,mode:Mode,surface:Surface,fromIn:boolean){const H=standAt(x,z,lh);if(!H||!H.in){if(!fromIn)return true;}
 else if(mode!=='walk'&&H.kind==='row')return false;/* stadium-fix9 (owner A, Dec 11: "unable to go down / up these stairs" on the bike): rides take the stepped AISLES, as the island's
   rides take its stairs (rooftopTravel stepAccess: the station stair, the stadium's big stairs); the seat rows stay on foot */return Math.abs(surface(x,z,h)-h)<=s2Params().stands.step;}
function check(fx:number,fz:number,p:{x:number;z:number},v:{x:number;z:number},h:number,mode:Mode,surface:Surface){
 if(mode==='jetpack'||fx===p.x&&fz===p.z)return;
 const lh=h-s2Params().baseY,F=standAt(fx,fz,lh),fromIn=!!F&&F.in;
 if(okAt(p.x,p.z,h,lh,mode,surface,fromIn))return;
 if(okAt(p.x,fz,h,lh,mode,surface,fromIn)){p.z=fz;v.z=0;}else if(okAt(fx,p.z,h,lh,mode,surface,fromIn)){p.x=fx;v.x=0;}else{p.x=fx;p.z=fz;v.x=v.z=0;}}
/** Landing from the sky on the stands: true on a row / step whose floor is the same under the whole footprint (+-0.35 m), false on
 *  one that is not (a row edge); null = not the stands' business (the island's own rules). */
function land(x:number,z:number,from=-Infinity){if(from!==Infinity)return null;const h=standAt(x,z,Infinity);if(!h||!h.in)return null;
 if(h.kind!=='row'&&h.kind!=='step')return h.kind==='hole'||h.kind==='wall'?false:null;const y=h.h;
 for(const [dx,dz] of [[-.3,-.3],[.3,-.3],[-.3,.3],[.3,.3]]){const k=standAt(x+dx,z+dz,Infinity);if(!k||!k.in||Math.abs(k.h-y)>1e-6)return false;}return true;}
/** A landing asked over the stands goes to the middle of the row under the flyer (not an aisle, not a hole), world; null = not over a row. */
export function s2StandsLandAt(x:number,z:number):{x:number;z:number}|null{const h=standAt(x,z,Infinity);if(!h||!h.in||h.kind!=='row')return null;
 const P=s2Params(),rd=h.layer==='lower'?P.lower.rowDepth:P.upper.rowDepth,u0=h.layer==='lower'?0:sideDepths(sideById('east')).upperFront-sideById('east').inner,um=u0+(h.row+.5)*rd;
 let p:{x:number;z:number};if(h.side)p=s2World(h.side,h.side.inner+um,h.a);else{const [dE,dN]=cornerDU(h.q!,um);p=cornerXZ(h.q!,h.t,dE,dN);}
 return land(p.x,p.z,Infinity)?{x:p.x,z:p.z}:null;}
/** The runtime slot (stadium2Land.ts S2RT.walk): f = floor, c = move check, land = landing test; cost = the last check's ms (probe). */
export const S2_STANDS_WALK={f:floorW,c:check,land,cost:()=>0};
/** The corner aisle's axis frame (for the parts / tests). */
export const cornerAisleAxis=(q:CornerQ)=>cornerAxis(q);
