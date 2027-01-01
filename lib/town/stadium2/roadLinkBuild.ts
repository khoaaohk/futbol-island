// ROUND4-Q10 (Dec 13 2026): builds ./roadLink.ts (the two links to the town, the shuttle road's corners, their paint and the street lamps)
// with the shuttle OFF (shuttleLine.ts S2_SHUTTLE_ON). Called by ./shuttleBuild.ts inside the world build (baked), on the same soups:
// the pieces join the line's batch cells (the west column `-3:<cz>`: t-2 packs only), the shared paints (+0 materials / textures /
// programs); the lamps are the town's 'town' lampPost (lens = the shared LAMP_LENS paint: its night glow) with a comic glow spot each
// (the island's ONE glow-spot instanced draw: +0 draws), as the stadium plaza's lamps. Static: nothing per frame.
import * as T from 'three';
import {shore} from '../shoreAll/gate';
import {RL,RL_PIECES,RL_MARKS,RL_LAMPS,RL_TOWN_FOOT,RL_HALT_PATH,RL_HALT_LINE,rlHaltHalf,type Pt} from './roadLink';
import {VERGE,DRAWN} from '../townDepth';
import {lampPost} from '../lampPost';
import {glowSpot} from '../comicProps';
import {LAMP_POOL} from './nightOutside';
import type {Obstacle} from '../simulation';
import {TRAIN_STATIONS,trackAt,leftNormal} from '../trainTrack';
import {onGrass,parkPathLines,segDistance,TRAIL_WIDTH} from '../westParkLayout';
import {SAND_COLOR} from '../../graphics/groundTint';
import type {PropTagger} from '../../graphics/propReactions';

type Put=(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>T.Mesh;
export type RLTools={soup:(c:string,z:number,ns?:boolean)=>{tri(a:number[],b:number[],c:number[],n?:readonly number[],t?:readonly number[][]):void};g:(x:number,z:number)=>number;put:Put;prop:PropTagger;
 collide:(o:Obstacle,kind:string)=>void;surfaceAreas:{kind:string;x:number;z:number;w:number;d:number}[];C:{asphalt:string;white:string;pave:string;skirt:string};roadY:number;mark:number};
/** Draping: a triangle edge is split while the ground under its middle is more than RL_DRAPE.err off the straight edge (a long flat
 *  triangle would cut through a hump or hang over a dip) or it is longer than `max`; never below `min`. Flat town ground stays coarse. */
export const RL_DRAPE={err:.004,max:12,min:.7} as const;
/** round5-polish: every link asphalt / pavement triangle edge <= 2 m: the pieces carry the town ground's tone field per vertex (shuttleBuild
 *  rlGroundTint: the comic road's dry / damp field turns over ~1.7 m), so the field runs on across the seam into the town's asphalt. */
export const RL_TINT_EDGE=2;
/** round5-last: the asphalt's tint is one constant now (shuttleBuild RL_SEAM) except its fade over the last RL_SEAM.fade m before each
 *  mouth: only there (+ 1 m) do its edges need RL_TINT_EDGE; elsewhere the draping rule alone (RL_DRAPE.max). Frees ~2,000 of RL_CAP's
 *  triangles (and their vertex bytes in the west column's packs). The pavement keeps its 2 m edges (the paving's mottle per vertex). */
export const rlAsphaltEdge=(x:number,z:number)=>(z>-167&&z<-149&&x>-51.5)||(x>-57&&x<-33&&z<71.5)?RL_TINT_EDGE:RL_DRAPE.max;
export const RL_MAX_EDGE=1.5;/* skirts: one quad a 1.5 m */
/** How far a skirt hangs under an exposed edge (the lawn is drawn 0.112 under the ground line). */
const SKIRT=.16;
/** ?shore=1: metres the side of a pavement runs out over the footpath that meets it, a small paved ramp, no cut edge. */
export const RL_FOOT_RAMP=.6;
/** How far it runs out at x, z: only where the footpath lies over its end, nothing at the path's edge and beyond. All along the pavement (Dec 31 2026) it came out of the lawn wherever that lies
 *  lower, and the pavement's edge jumped in crooked corners. */
let feet:(readonly (readonly [number,number])[])[]|null=null;
export const footRamp=(x:number,z:number)=>{if(!shore())return 0;feet??=[...parkPathLines(),RL_HALT_LINE];let d=Infinity;for(const l of feet)d=Math.min(d,segDistance(x,z,l));return RL_FOOT_RAMP*smooth((TRAIL_WIDTH/2-.3-d)/1.2);};
/** Z2 (AUDIT-3 #4, owner family 197: the Kick-about Sands halt path a straight hard-edged strip over the sand; a dark trapezoid in front of
 *  the platform that reads as a shadow with no object): on the SAND the halt path's sides feather to the sand's colour over `edge` m past the
 *  grass line (a middle row of vertices keeps the trodden middle in the gravel tone; no rim faces there: the rim is the hard line), and a
 *  gravel FORECOURT lies in front of the platform where grounding.ts lays a station house's contact shade (every non-south station gets
 *  one: a halt has no house, so the shade lay on bare sand as a dark box with an X): the house's footprint + `margin`, from under the
 *  platform's back edge, its east side under the path, its three open sides feathered to the sand over `rim` m and eased down to the sand.
 *  Same paint (per-vertex tint, world.ts bakePiece vertexTint): +0 materials / draws. */
export const RL_HALT_SAND={edge:2,margin:.35,rim:1,pad:.002,drop:-.095,/* ?shore=1 */broken:-.06} as const;
type P2=[number,number];
/** The forecourt's outline (world x, z): `inner` (gravel) and `outer` (feathered edge) rings, corners in the halt's (u, v) frame:
 *  u along the line from the platform's centre (house u -+ 4.3), v off the line (platform back 5.45, house to 10.35). East = toward the path. */
export function rlHaltPad(){const st=TRAIN_STATIONS.find(s=>s.id==='sands');if(!st)return null;const H=RL_HALT_PATH,S=RL_HALT_SAND,sg=st.side,
  P=(u:number,v:number):P2=>{const f=trackAt(st.s+u),n=leftNormal(f.tx,f.tz);return [f.x+n.x*sg*v,f.z+n.z*sg*v];},c=trackAt(st.s);
 /* the path's centre x at the platform, in u: the forecourt's path side ends under the path's middle (both gravel: no seam) */
 const uPath=(H.x-c.x)*c.tx+(H.platZ-c.z)*c.tz,uW=4.3+S.margin,u0=Math.min(uPath,-uW),u1=Math.max(uPath,uW),v0=5.45-.3,v1=10.35+S.margin,r=S.rim;
 const east=uPath<0?-1:1;/* the path's side in u */const ue=east<0?u0:u1,uo=east<0?u1:u0;
 const inner=[P(ue,v0),P(uo-east*0,v0),P(uo,v1),P(ue,v1)];
 /* the feathered ring: out by `rim` on the far u side and the back (v); along the platform and the path side it stays put */
 const outer=[P(ue,v0),P(uo-east*r,v0),P(uo-east*r,v1+r),P(ue,v1+r)];
 return {inner,outer,east,uPath};}
const smooth=(t:number)=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u);};
/** The surface height of the new pieces: ROAD_Y over the ground (as the shuttle road), easing to the town level RL.TL over the last
 *  6 m before the town's pavement (RL.ease); `town` pieces lie at RL.TL. */
/** The town's raised grass verge beside its pavements (townDepth.ts vergeProfile, depth weight taken as 1: the highest it can be). */
export function rlVerge(x:number,z:number){let o=Infinity,edge=false;for(const [x0,x1,z0,z1] of RL_TOWN_FOOT){const dx=Math.max(x0-x,0,x-x1),dz=Math.max(z0-z,0,z-z1),d=Math.hypot(dx,dz);
  if(d<=0&&Math.min(x-x0,x1-x,z-z0,z1-z)<1e-6)edge=true;o=Math.min(o,d);}
 /* round5-finish: the town's verge is no longer cut (the town packs stay the base's): the overlay takes the verge's CREST (0.142) from the
    footprint's very edge to 1.3 m out (the profile's own rise in its first 0.32 m is taken at the crest): with 0 on the edge the linear fill between it and the next vertex 1-1.5 m out dipped to ~3 mm over the crest and the
    lawn z-fought through the asphalt at both mouths (round5 R-td pictures). Elsewhere the verge's own profile (as before). */
 if(o<=0&&!edge)return 0;if(o>=VERGE.reach)return 0;return o<=VERGE.flat?.092+VERGE.lip:(.092+VERGE.lip)*(1-smooth((o-VERGE.flat)/(VERGE.reach-VERGE.flat)));}
export function rlY(g:(x:number,z:number)=>number,roadY:number,x:number,z:number,town=false){if(town){const v=rlVerge(x,z);return v>0?Math.max(RL.TL,DRAWN.lawn+v+.024):RL.TL;}/* round5-finish: town-level pieces outside the footprint (the stub, the mouth fillets, the pavements by the café) cross the verge too */const w=smooth((x-RL.ease.x0)/(RL.ease.x1-RL.ease.x0)),v=rlVerge(x,z);
 const y=(g(x,z)+roadY)*(1-w)+RL.TL*w;return v>0?Math.max(y,DRAWN.lawn+v+.024/* over the verge (drawn under the new piece) and the dead arm's blown sand on it */):y;}
const area=(p:readonly Pt[])=>{let a=0;for(let i=0;i<p.length;i++){const q=p[(i+1)%p.length];a+=p[i][0]*q[1]-q[0]*p[i][1];}return a/2;};
/** Triangulate a simple polygon and split every triangle until its edges are <= max (2D). */
export function rlTriangles(poly:readonly Pt[],h?:(x:number,z:number)=>number,maxAt:number|((x:number,z:number)=>number)=RL_DRAPE.max):[Pt,Pt,Pt][]{
 const idx=T.ShapeUtils.triangulateShape(poly.map(p=>new T.Vector2(p[0],p[1])),[]),out:[Pt,Pt,Pt][]=[];
 const split=(a:Pt,b:Pt,c:Pt,d=0)=>{const ab=Math.hypot(b[0]-a[0],b[1]-a[1]),bc=Math.hypot(c[0]-b[0],c[1]-b[1]),ca=Math.hypot(a[0]-c[0],a[1]-c[1]),m=Math.max(ab,bc,ca);
  const mid=(p:Pt,q:Pt):Pt=>[(p[0]+q[0])/2,(p[1]+q[1])/2],bad=(p:Pt,q:Pt,l:number)=>l>(typeof maxAt==='number'?maxAt:maxAt(...mid(p,q)))||(!!h&&l>RL_DRAPE.min&&Math.abs(h(...mid(p,q))-(h(p[0],p[1])+h(q[0],q[1]))/2)>RL_DRAPE.err);
  if(d>14||!(bad(a,b,ab)||bad(b,c,bc)||bad(c,a,ca))){out.push([a,b,c]);return;}
  if(m===ab){const k=mid(a,b);split(a,k,c,d+1);split(k,b,c,d+1);}else if(m===bc){const k=mid(b,c);split(a,b,k,d+1);split(a,k,c,d+1);}else{const k=mid(c,a);split(a,b,k,d+1);split(k,b,c,d+1);}};
 for(const [i,j,k] of idx)split(poly[i],poly[j],poly[k]);return out;}
/** round5: the south link + stub (the line's cell -3:1, east of the road's corner) cast no shadow, so they join that cell's NO-shadow batch:
 *  in its shadow batch they stretched the chunk to x -38 (bounding sphere 76.5 m > the area plan's GLOBAL_R 75), which moved it into the
 *  GLOBAL pack (the arrival bytes of every spawn). Flat asphalt / paint / a 16 cm skirt: no visible shadow lost; they still receive. */
/** round5-seam: the ramp tops shade as the town's carriageway they run into (townDepth: camber <= 0.03 m over KERB.camber 3.4 m, a normal
 *  within 0.8 deg of up; depthNormal itself is not available here: the shuttle is built in the s2 cut, before world.ts registers the
 *  depth streets). Their own 6.6 % fall read 2.6 % darker than the strip in build 7's top-downs. */
export const RL_UP=[0,1,0] as const;
export const RL_NS=(x:number,z:number)=>z>=50&&x>-100||z<-150&&z>-170&&x>-97/* round5-seam: the north link (east of its corner) too: in -3:-4's SHADOW paint batch it stretched that batch to x -46 (@-99,-175 r 57), drawn from the south join 250 m off (+1); in the cell's no-shadow batch (r ~30 m) it is culled there */;
/** round5-finish (owner rule: the town's packs never change; the mouths are PAINTED OVER, never cut): a piece within RL_NEAR m of a town
 *  footprint files its decal-free area as kind 'grass', which the town's own builders skip (world.ts: townDepth's `hard` list = the verge
 *  and the dead arm's ground / blown sand, comicRoads' keepClear, grounding's `clear`); as 'paving' it cut the town's verge at both mouths,
 *  turned the dead arms' lawn into "sand" (a new drift under the overlay) and changed packs t-1_-2 / t-1_0. Ground decals (groundDecalSites:
 *  every kind) and beach finds still keep off it. Pieces further out stay 'paving'. */
export const RL_NEAR=10;
export function rlAreaKind(x0:number,x1:number,z0:number,z1:number){for(const [a,b,c,d] of RL_TOWN_FOOT){const dx=Math.max(a-x1,0,x0-b),dz=Math.max(c-z1,0,z0-d);if(Math.hypot(dx,dz)<RL_NEAR)return 'grass';}return 'paving';}
export type RLStats={triangles:number;tris:Record<string,number>;lamps:{x:number;z:number;base:number;head:number;floor:number}[]};
export function buildRoadLink(t:RLTools):RLStats{
 const st:RLStats={triangles:0,tris:{},lamps:[]},count=(k:string,n:number)=>{st.triangles+=n;st.tris[k]=(st.tris[k]??0)+n;};
 const Y=(x:number,z:number,town?:boolean)=>rlY(t.g,t.roadY,x,z,town);
 /** an up-facing triangle (x, y, z) */
 const up=(o:{tri(a:number[],b:number[],c:number[],n?:readonly number[]):void},a:number[],b:number[],c:number[],n?:readonly number[])=>{const ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);if(ny>=0)o.tri(a,b,c,n);else o.tri(a,c,b,n);};
 // ---- the pieces (asphalt / pavement), draped; ramps with their own heights; skirts down the exposed edges ----
 for(const pc of RL_PIECES){const col=pc.layer==='asphalt'?t.C.asphalt:t.C.pave,cz=pc.poly.reduce((s,p)=>s+p[1],0)/pc.poly.length,ns=RL_NS(pc.poly.reduce((s,p)=>s+p[0],0)/pc.poly.length,cz),o=t.soup(col,cz,ns/* round5-tune: the pavement is a FrontSide paint now (shuttleBuild RL_PAVE): in the no-shadow area it joins the cell's no-shadow batch with the asphalt (the -3:1 shadow batch stays r <= 75 m) */);let n=0;
  if(pc.y){/* a ramp quad: its own corner heights, two triangles (bilinear enough over 2.5 x 2 m) */const v=pc.poly.map((p,i)=>[p[0],pc.y![i],p[1]]);up(o,v[0],v[1],v[2],RL_UP);up(o,v[0],v[2],v[3],RL_UP);n+=2;
   /* its two sides over the town's carriageway, closed down to the foot's level (no see-through wedge from the side): edges 1 and 3 run
      from the mouth (TL) to the foot */for(let k=0;k<4;k++){let a=v[k],b=v[(k+1)%4];if((Math.abs(a[1]-RL.TL)<1e-6)===(Math.abs(b[1]-RL.TL)<1e-6))continue;if(Math.abs(b[1]-RL.TL)<1e-6)[a,b]=[b,a];const d=[a[0],b[1],a[2]];o.tri(a,b,d);o.tri(a,d,b);n+=2;}
  }else for(const [a,b,c] of rlTriangles(pc.poly,(x,z)=>Y(x,z,pc.town)/* round5-polish: town-level pieces are draped too (the verge's crest + fall under the stub showed as a green strip at z 72-73.5 between the corner vertices) */,pc.layer==='asphalt'?rlAsphaltEdge:RL_TINT_EDGE)){up(o,[a[0],Y(a[0],a[1],pc.town),a[1]],[b[0],Y(b[0],b[1],pc.town),b[1]],[c[0],Y(c[0],c[1],pc.town),c[1]]);n++;}
  if(pc.skirt){const ccw=area(pc.poly)>0,sk=t.soup(shore()?t.C.pave:t.C.skirt,cz,ns);for(let i=0;i<pc.poly.length;i++){if(!pc.skirt[i])continue;const a=pc.poly[i],b=pc.poly[(i+1)%pc.poly.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.max(1,Math.ceil(L/RL_MAX_EDGE));
   /* inward normal (2D): left of a->b on a CCW polygon in (x, z) */const nx=(ccw?-1:1)*(b[1]-a[1])/(L||1),nz=(ccw?1:-1)*(b[0]-a[0])/(L||1);
   for(let k=0;k<m;k++){const p=[a[0]+(b[0]-a[0])*k/m,a[1]+(b[1]-a[1])*k/m],q=[a[0]+(b[0]-a[0])*(k+1)/m,a[1]+(b[1]-a[1])*(k+1)/m],yp=Y(p[0],p[1],pc.town),yq=Y(q[0],q[1],pc.town);
    const inside=[(p[0]+q[0])/2+nx*.5,(yp+yq)/2,(p[1]+q[1])/2+nz*.5];/* the face turns away from the piece: outward */
    const op=footRamp(p[0],p[1]),oq=footRamp(q[0],q[1]),A=[p[0],yp,p[1]],B=[q[0],yq,q[1]],Cc=[q[0]-nx*oq,t.g(q[0],q[1])-SKIRT,q[1]-nz*oq],D=[p[0]-nx*op,t.g(p[0],p[1])-SKIRT,p[1]-nz*op];
    const ux=B[0]-A[0],uy=B[1]-A[1],uz=B[2]-A[2],vx=D[0]-A[0],vy=D[1]-A[1],vz=D[2]-A[2],fx=uy*vz-uz*vy,fy=uz*vx-ux*vz,fz=ux*vy-uy*vx,dot=fx*(A[0]-inside[0])+fy*(A[1]-inside[1])+fz*(A[2]-inside[2]);
    if(dot>=0){sk.tri(A,B,Cc);sk.tri(A,Cc,D);}else{sk.tri(A,Cc,B);sk.tri(A,D,Cc);}n+=2;}}}
  count(pc.layer==='asphalt'?'linkAsphalt':'linkPave',n);
  {/* the paved footprint (no ground decal / tuft through it: merge-a's rule for the shuttle road) */const xs=pc.poly.map(p=>p[0]),zs=pc.poly.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
   t.surfaceAreas.push({kind:rlAreaKind(x0,x1,z0,z1),x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0});}}
 // ---- WEEK-W4: the Kick-about Sands halt path (roadLink.ts RL_HALT_PATH): gravel over the footpath's ribbon, the zebra's landing -> the platform ----
 // Z2: on the sand its sides feather to the sand (a middle row, no rim faces), and the forecourt (rlHaltPad) covers the phantom house shade
 {const H=RL_HALT_PATH,Z=RL_HALT_SAND,P=RL_HALT_LINE,n=P.length,yy=(x:number,z:number)=>t.g(x,z)+H.lift;let L=0;const S=[0];for(let i=1;i<n;i++){L+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);S.push(L);}
  const pc=new T.Color(H.c),sc=new T.Color(SAND_COLOR),tint=(k:number)=>[1+(sc.r/pc.r-1)*k,1+(sc.g/pc.g-1)*k,1+(sc.b/pc.b-1)*k],ONE=[1,1,1];
  const g0=P.findIndex(p=>!onGrass(p[0],p[1])),run=S.map(s=>g0<0?-1e9:s-S[g0]),sm=(a:number,b:number,x:number)=>{const q=Math.max(0,Math.min(1,(x-a)/(b-a)));return q*q*(3-2*q);},kE=run.map(r=>sm(-1,Z.edge,r));
  const upT=(o:ReturnType<RLTools['soup']>,a:number[],b:number[],c:number[],ta:number[],tb:number[],tc:number[])=>{const ny=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);if(ny>=0)o.tri(a,b,c,RL_UP,[ta,tb,tc]);else o.tri(a,c,b,RL_UP,[ta,tc,tb]);};
  const side=P.map((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,h=rlHaltHalf(S[i],L);return [[p[0]-dz/l*h,p[1]+dx/l*h],[p[0]+dz/l*h,p[1]-dx/l*h]] as [Pt,Pt];});
  let k=0;const own=!!shore();/* ?shore=1: the trail itself runs on to the platform and the forecourt comes apart at its rim (sandTrails.ts, shoreAll/pathEnds.ts) */for(let i=1;i<n;i++){const cz=(P[i][1]+P[i-1][1])/2,o=t.soup(H.c,cz,true),rim=t.soup(H.rim,cz,true),[a0,a1]=side[i-1],[b0,b1]=side[i];
   const V=(q:Pt)=>[q[0],yy(q[0],q[1]),q[1]];
   if(own){/* the area below is all that is left */}else if(kE[i-1]>0||kE[i]>0){/* Z2: feathered (sand): edges -> sand, the middle row stays gravel */const ma=P[i-1],mb=P[i],tA=tint(kE[i-1]),tB=tint(kE[i]);
    upT(o,V(a0),V(b0),V(mb),tA,tB,ONE);upT(o,V(a0),V(mb),V(ma),tA,ONE,ONE);upT(o,V(ma),V(mb),V(b1),ONE,ONE,tB);upT(o,V(ma),V(b1),V(a1),ONE,tB,tA);k+=4;}
   else{up(o,V(a0),V(b0),V(b1),RL_UP);up(o,V(a0),V(b1),V(a1),RL_UP);k+=2;}
   /* the rim faces down both long edges (outward), from the strip's edge to 0.16 under the ground; Z2: none where the edges are sand */if(!own&&Math.min(kE[i-1],kE[i])<.5)for(const [p,q,sg] of [[a0,b0,1],[a1,b1,-1]] as const){const A=V(p),B=V(q),C=[q[0],t.g(q[0],q[1])-SKIRT,q[1]],D=[p[0],t.g(p[0],p[1])-SKIRT,p[1]];
    const ex=q[0]-p[0],ez=q[1]-p[1],nx=-ez*sg,nz=ex*sg/* outward (left of the walking direction for side 0) */,fx=(B[1]-A[1])*(D[2]-A[2])-(B[2]-A[2])*(D[1]-A[1]),fz=(B[0]-A[0])*(D[1]-A[1])-(B[1]-A[1])*(D[0]-A[0]);
    if(fx*nx+fz*nz>=0){rim.tri(A,B,C);rim.tri(A,C,D);}else{rim.tri(A,C,B);rim.tri(A,D,C);}k+=2;}
   const xs=[a0[0],a1[0],b0[0],b1[0]],zs=[a0[1],a1[1],b0[1],b1[1]];t.surfaceAreas.push({kind:'paving',x:(Math.min(...xs)+Math.max(...xs))/2,z:(Math.min(...zs)+Math.max(...zs))/2,w:Math.max(...xs)-Math.min(...xs),d:Math.max(...zs)-Math.min(...zs)});}
  count('haltPath',k);
  /* Z2: the forecourt: inner gravel at the path's level (+2 mm: over the path where they meet), its open sides eased down to the sand in the sand's colour */
  const pad=rlHaltPad();if(pad&&own){/* ?shore=1: part of the trail (sandTrails.ts softRibbon) */}
  else if(pad){const {inner:I,outer:O}=pad,cz=(I[0][1]+I[2][1])/2,o=t.soup(H.c,cz,true),Vi=(q:P2)=>[q[0],yy(q[0],q[1])+Z.pad,q[1]],Vo=(q:P2)=>[q[0],t.g(q[0],q[1])+Z.drop,q[1]],TS=tint(1);
   upT(o,Vi(I[0]),Vi(I[1]),Vi(I[2]),ONE,ONE,ONE);upT(o,Vi(I[0]),Vi(I[2]),Vi(I[3]),ONE,ONE,ONE);
   upT(o,Vi(I[3]),Vi(I[2]),Vo(O[2]),ONE,ONE,TS);upT(o,Vi(I[3]),Vo(O[2]),Vo(O[3]),ONE,TS,TS);/* the back */
   upT(o,Vi(I[1]),Vo(O[1]),Vo(O[2]),ONE,TS,TS);upT(o,Vi(I[1]),Vo(O[2]),Vi(I[2]),ONE,TS,ONE);/* the far end */count('haltPad',6);
   /* no surface area: a 'paving' rect lifts grounding.ts's shade to the path level (world.ts `clear`), over the forecourt */}}
 // ---- paint: every mark on its piece's surface + the paint lift (draped the same way) ----
 for(const mk of RL_MARKS){const cz=(mk.quad[0][1]+mk.quad[2][1])/2,o=t.soup(t.C.white,cz,RL_NS((mk.quad[0][0]+mk.quad[2][0])/2,cz))/* round5-polish: in the no-shadow area the marks join the link's no-shadow batch (in -3:1's shadow batch they stretched it to x -42: in view at the south join, +1 draw) */,town=mk.quad.every(p=>p[0]>=RL.ease.x1-1e-6);let n=0;
  for(const [a,b,c] of rlTriangles(mk.quad,(x,z)=>Y(x,z,town))){up(o,[a[0],Y(a[0],a[1],town)+t.mark,a[1]],[b[0],Y(b[0],b[1],town)+t.mark,b[1]],[c[0],Y(c[0],c[1],town)+t.mark,c[1]]);n++;}count('linkPaint',n);}
 // ---- the street lamps: the town's lamp, a collider like the town's (0.38), a comic glow spot + core (the stadium land's LAMP_POOL) ----
 for(const L of RL_LAMPS){const base=t.g(L.x,L.z)-.115/* the town's: on the lawn (DRAWN.lawn) sunk 3 mm */;let head=base+3.55;
  t.prop('lamp',()=>{head=lampPost(t.put,L.x,L.z,base,'town');});t.collide({x:L.x,z:L.z,w:.38,d:.38},'lamp');
  /* the pool lies just over the road paint at its highest point within 2.5 m (never buried in a slope's uphill side) */
  let top=-Infinity;for(const [dx,dz] of [[0,0],[2.5,0],[-2.5,0],[0,2.5],[0,-2.5]])top=Math.max(top,t.g(L.x+dx,L.z+dz));const floor=top+t.roadY+t.mark+.01;
  glowSpot(L.x,head,L.z,floor,LAMP_POOL.r,LAMP_POOL.halo);glowSpot(L.x,head,L.z,floor,LAMP_POOL.core,0);st.lamps.push({x:L.x,z:L.z,base,head,floor});}
 return st;}
