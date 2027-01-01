// Stadium 2 (stadium-S1): the lazily loaded chunk (lib/town/stadium2Lazy.ts fetches it only with `&lag_stadium2=1`). Turns the pieces
// of parts.ts into FIVE merged meshes + one label mesh, all on materials the island already has or the sign tool already makes:
//  - 'base': everything at ground level (lower decks, concourse slab, outer block ground floor, corner walls, gates, store fronts,
//    fascia / partner frames, the stand-in platform): ONE draw on the island's shared vertex-colour paint (no new shader program);
//  - one mesh per side for the tall part (upper deck, outer block above the concourse, roof + trusses, upper crowd cards): 4 draws, the
//    same paint. A side whose box would hide the player from the game camera is DROPPED (drawRange 0), not faded: no blended drawing
//    (build rule 5). Far away (> lodFar) each mesh draws its shell only (crowd cards and small truss members are at the end of the
//    geometry: drawRange cuts them, no second geometry held);
//  - the labels (gate names, MAIN ENTRANCE, STORE 1 / 2, "Store partner"): ONE canvas atlas (512 x 512) on a material built exactly like
//    world.ts `sign()` (map + emissiveMap, roughness .9): the program the island's signs already use; 1 draw.
// Region hiding: mount() returns the meshes; world.ts puts them in the list its west-region pass shows / hides (like today's roofs).
import * as T from 'three';import {addShadowOnly} from '../../graphics/shadowOnly';import {s2CastShade} from './castShade';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {releaseAfterUpload} from '../../graphics/releaseAfterUpload';
import {stadiumUp,shore} from '../shoreAll/gate';import {s2Params,s2Facade,sideTallBox,sideById,s2Gates,s2Decks,inS2Bowl,s2World as s2At,outYaw,sideDepths,deckFrame,type SideId} from './layout';
import {MLS_GO_BAND,drawGateSign,brandArt,type BrandArt} from '../../stadium/dripfc';
/* stadium-shape3 (MLS GO Stadium, owner Dec 11 2026): the band strip (54.9 KB, the live rebrand's 4 keylined marks) is fetched ONCE, as
   soon as this lazy chunk runs, and every painter here waits on it (`withBand`): the label atlas's two band rows and the fascia's
   green mark. Fixes shape2's race (the atlas uploaded + released before the picture arrived = a plain red band). */
/* Dec 14 2026 (brand.ts): the strip comes from brandArt: 'mlsgo' = the file (as before), 'fi' = the wordmark lettered on a canvas of the
   same 4-cell layout (no download). */
let bandImg:BrandArt|null=null,bandState:0|1|2|3=0;const bandWaiting:((img:BrandArt|null)=>void)[]=[];
function withBand(fn:(img:BrandArt|null)=>void){if(typeof Image==='undefined'){fn(null);return;}
 if(!bandState){bandState=3;brandArt('band',a=>{bandImg=a;bandState=a?1:2;for(const f of bandWaiting.splice(0))f(a);});}
 if(bandState!==3)fn(bandState===1?bandImg:null);else bandWaiting.push(fn);}
if(typeof window!=='undefined')withBand(()=>{});
import {s2Parts__steps,s2Colliders,s2BoardMarks,type Part,type Group,type LabelPart} from './parts';import {s2RoofRoundels,s2StandCards__steps,s2RoofLawnPositions} from './standsParts';
/** ROUND4-Q7: the rooftop lawn mesh's name (on the island's grass material). */
export const S2_ROOF_LAWN='stadium2-roof-lawn';
/** round5-polish: beyond this camera distance from the bowl's centre the roof lawn is not drawn. */
export const ROOF_LAWN_FAR=250;
/** N1: the second person on a two-seat card (the brand-weighted crowd, palette.ts CROWD's tones) */
const CROWD2=['#5fbf4e','#3f8fd0','#f2c230','#2e8048','#f4efe2','#7fcf6e','#e6dcc4','#244d49'];// POLISH2 P2: the boards' panels + the rim roundels' marks
import {s2Tone,s2Light,s2Face,S2C,S2C_DRESS,S2_CROWN_LINEAR} from './palette';import {s2BowlHaze} from './bowlHaze';import {s2WallHides,s2SideDrops,s2ScreenHides,type S2Opening,type S2Box,type S2TallBox} from './occlude';// stadium-polish: the ONE palette + baked light; what the walls hide
export {s2Colliders} from './parts';
export {inS2Bowl} from './layout';/* CAM-P0f: the camera views' stadium zone (the rounded outline, camViews/index.ts) */
import {setStadium2Mounted} from '../stadium2Lazy';
import {setStadiumView,setStadiumPrepare} from '../stadium2Gate';
import {STADIUM2} from '../westParkLayout';
import {s2PlazaJointsFrom} from './landscape';import {PLAZA_JOINTS} from './plazaJoints';
import {conductor} from '../../conductor';
import {S2_STADIUM,S2_ARRIVAL} from '../stadium2Land';
import {setLastSpotGuard,startPointNow} from '../lastSpot';
import {installStadium2Flight} from './flight';
import {S2RT} from '../stadium2Land';
import {S2_STANDS_WALK} from './standsWalk';
import {S2_STANDS_SEATS} from './standsSeats';
/** stadium-stands: the walkable stands + the seat table go live with the mounted bowl (first-frame readers: rooftopTravel.ts, stadiumSeats.ts). */
export function installStands(){S2RT.walk=S2_STANDS_WALK;S2RT.seats=S2_STANDS_SEATS;}
import {STADIUM_NIGHT,S2_PITCH_ON} from '../stadiumNight';
import {WALLS} from '../walls';import {FACE} from './faceGate';import {S2N,r2} from './night';import {s2NightUV,s2FillIndoorUV} from './nightPaint';// N1 night core
import {parkStadium2Cast,s2DeckNpcNoShadow} from './cast';
import {s2SkyboxSeat} from './skybox';
export {installStadium2Flight,parkStadium2Cast};
import {s2Dress__steps,s2WestBoardSign,WEST_BOARD,DRESS_C,DRESS_RHYTHM,S2_PIERS_CENTRED,s2PierLine} from './dress';import {s2PitchLogoAndBacks} from './pitchLogo';
/** round4-Q4 (R7 / T6, audit: small labels shimmer from the rows, pitch-39 / lower-28): the label atlas (512 x 512) carries a mip chain
 *  (+1/3 of 1 MB = +0.33 MB GPU; the same texture object), a small anisotropy for the oblique boards, and each text cell's v range is inset
 *  `inset` px so a coarse mip level does not pull the neighbour row's paint onto a label's edge. Look choice: one constant. */
export const S2_LABEL_ATLAS={mips:true,aniso:4,inset:1.5,px:512,rows:8} as const;
/** round4-Q4 (coordinator ruling Dec 13 2026: the NORTH facade had no stadium name, the south neither): "MLS GO Stadium" name boards on
 *  these facades in the WEST board's style (dress.ts WEST_BOARD: a cream box .5 m proud, in front of the piers, round a dark panel; the
 *  fascia's own canvas on the panel), centred on the side (a 0: under the screen). The cream box emits no back face (R3): 10 + 2 triangles a
 *  board on the outer mesh; the sign = +2 triangles in the fascia's one geometry (0 draws, 0 materials, 0 textures, 0 programs). */
export const S2_NAME_BOARD_SIDES:readonly SideId[]=['north','south'];
/** SIGN-FLICKER (owner Dec 19 2026, flying 600-900 m off at sunset: "the futbol island stadium name flickers from far away"): the name
 *  signs (this fascia mesh: the east fascia 4 cm proud of its dark frame, the west / north / south boards' signs 3 cm proud of their
 *  panels) and the band marks (stadium2-labels) sit a few cm in front of the paint behind them. The main camera's near plane is 1 m
 *  (24-bit depth): one depth step is ~d^2 / (1 m x 2^24), 2 cm at 600 m, 4.3 cm at 850 m, 12 cm at the 1,420 m far plane the strong tier
 *  draws to, so from ~600 m the frame won the depth test on some frames and pixels and the sign flickered / vanished (headless A/B,
 *  live: at 848 m the whole sign was hidden behind the frame). Fix: while THESE meshes draw (onBeforeRender / onAfterRender), their
 *  material takes a polygon offset (factor -1, units -4: four depth steps toward the camera at any distance: 0.02 mm at 10 m, ~17 cm
 *  at 850 m). GL state only: same material object, same program, no cache-key change (the bake match holds), +0 draws; restored right
 *  after, so the old gate sign that shares the fascia's material (baked, not drawn) and every other user keep their state. */
export const S2_SIGN_OFFSET={factor:-1,units:-4} as const;
export function s2SignInFront(mesh:T.Mesh){const m=mesh.material as T.Material;let p0=false,f0=0,u0=0;
 mesh.onBeforeRender=()=>{p0=m.polygonOffset;f0=m.polygonOffsetFactor;u0=m.polygonOffsetUnits;m.polygonOffset=true;m.polygonOffsetFactor=S2_SIGN_OFFSET.factor;m.polygonOffsetUnits=S2_SIGN_OFFSET.units;};
 mesh.onAfterRender=()=>{m.polygonOffset=p0;m.polygonOffsetFactor=f0;m.polygonOffsetUnits=u0;};return mesh;}
/** The MLS GO name canvas's width (the east fascia 26 m across: 26 / 1040 = 2.5 cm a texel; the 12 m boards 1.15 cm). */
export const S2_FASCIA_PX=1040;
/** The name boards: per side, the cream box (local a / h / proud from WEST_BOARD), the panel and the sign quad in world terms. */
export function s2NameBoards(){const P=s2Params(),B=WEST_BOARD;return S2_NAME_BOARD_SIDES.map(id=>{const s=P.sides.find(q=>q.id===id)!,c=s2At(s,s.wall+B.sign.proud,0,B.sign.hc);
 return {side:id,s,sign:{x:c.x,y:c.y,z:c.z,w:B.sign.w,h:B.sign.h,yaw:outYaw(s)}};});}
/** The boards' paint pieces (mount.ts adds them to the parts list; 'outer' group, like the west board's). */
export function s2NameBoardParts():Part[]{const B=WEST_BOARD,out:Part[]=[];
 for(const {s} of s2NameBoards()){const w=(d:number,a:number,h:number)=>s2At(s,s.wall+d,a,h),o0=w(0,0,B.h0),o1=w(1,0,B.h0),t1=w(0,1,B.h0),N:[number,number,number]=[o1.x-o0.x,0,o1.z-o0.z],Tg:[number,number,number]=[t1.x-o0.x,0,t1.z-o0.z];
  const quad=(q:{x:number;y:number;z:number}[],n:readonly number[]):number[]=>{const e1=[q[1].x-q[0].x,q[1].y-q[0].y,q[1].z-q[0].z],e2=[q[2].x-q[0].x,q[2].y-q[0].y,q[2].z-q[0].z],
   c=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],flip=c[0]*n[0]+c[1]*n[1]+c[2]*n[2]<0;return (flip?[0,2,1,0,3,2]:[0,1,2,0,2,3]).flatMap(i=>[q[i].x,q[i].y,q[i].z]);};
  const A=B.a,p=B.proud,h0=B.h0,h1=B.h1,box=[
   quad([w(p,-A,h0),w(p,A,h0),w(p,A,h1),w(p,-A,h1)],N),/* front */quad([w(0,-A,h1),w(0,A,h1),w(p,A,h1),w(p,-A,h1)],[0,1,0]),/* top */
   quad([w(0,-A,h0),w(0,A,h0),w(p,A,h0),w(p,-A,h0)],[0,-1,0]),/* underside */quad([w(0,-A,h0),w(p,-A,h0),w(p,-A,h1),w(0,-A,h1)],Tg.map(v=>-v)),quad([w(0,A,h0),w(p,A,h0),w(p,A,h1),w(0,A,h1)],Tg)].flat();
  out.push({kind:'mesh',group:'outer',far:false,c:DRESS_C.cream,id:'dress',pos:box} as Part);
  const Q=B.panel;out.push({kind:'mesh',group:'outer',far:false,c:S2C_DRESS.signBlack/* round4-merge */,id:'dress',pos:quad([w(Q.proud,-Q.a,Q.h0),w(Q.proud,Q.a,Q.h0),w(Q.proud,Q.a,Q.h1),w(Q.proud,-Q.a,Q.h1)],N)} as Part);}
 return out;}import {buildEntrances__steps,isOldGateFrame} from './entrances';
import {installInteriorView,midKeepsDeck,s2ViewState,VIEW,corridorOpen} from './interiorView';
import {mountConcourse,mountConcourse__steps,CC} from './concourse';import {concourseMounts} from './concourseData';// stadium-concourse: the ground ring's dress
import type {StoreFronts,StoreFrontsUpdate} from './storeFronts';import type {GlobeMount} from './globe/globe';import {globeMapMark,GLOBE_MOUNT} from './globe/placement';import {mountGlobeFar,type GlobeFar} from './globe/globeFar';import {globeFull} from './globe/globeView';export {globeMapMark};import {s2ShopPlugin,s2RoomsBridge} from '../../rooms/stadium2/shopPlugin';
import {installStadium2Area,s2ResumeGuard,S2_WORLD_R,type S2AreaDeps} from '../stadium2Area';import * as S2Land from '../stadium2Land';// stadium-merge2: the shops live in this chunk (Town has no import of its own)
import {s2BkSquareCut} from './bkSquareCut';import {s2SandTrails} from './sandTrails';import {s2Landscape__steps} from './landscapeBuild';export {s2Landscape__steps};import {buildShuttle,type ShuttleTools} from './shuttleBuild';import {shuttleNearest,shuttleSide,SHUTTLE_PLAZA_S,S2_SHUTTLE_ON} from './shuttleLine';// stadium-dress: world.ts places the land round the bowl before the batch pass (baked)
export * as layout from './layout';export * as shuttle from './shuttleLine';/* stadium-fix13: the proof scripts (shuttle/journeys.cjs) read the line from the bowl chunk */

/* stadium-polish (Dec 11 2026): every piece is painted through the ONE palette (palette.ts: s2Tone = the piece's role colour, s2Face =
   the two faces that take their role from where they are: the rim's green crown, the lighter rooftop) and the ONE baked light
   (s2Light: a continuous ramp by height on walls, dark undersides, tops a touch lighter higher up). It replaces the 3-step light
   (underside .62 / top 1.03 / side .8): a wall was one flat colour from foot to rim. 0 triangles, nothing per frame. */
let PK:{B:number;rim:number;cx:number;cz:number}|null=null;const CROWN_C=new T.Color();const PAINT_ALT=new Map<string,T.Color>();
function paint(g:T.BufferGeometry,p:Part){if(!PK){const P=s2Params();PK={B:P.baseY,rim:P.outer.top,cx:P.centre.x,cz:P.centre.z};}
 const {B,rim,cx,cz}=PK,card=p.kind==='card',tone=s2Tone(p.c,p.kind,(p as {id?:string}).id),col=new T.Color(tone),n=g.getAttribute('normal'),q=g.getAttribute('position'),out=new Float32Array(n.count*3);
 for(let v=0;v<n.count;v++){const ny=n.getY(v),f=s2Light(ny,q.getY(v)-B,rim,p.kind,tone);let c=col;
  if(!card){const t=v-v%3,ov=s2Face(tone,ny,Math.min(q.getY(t),q.getY(t+1),q.getY(t+2))-B,rim,n.getX(v)*(q.getX(v)-cx)+n.getZ(v)*(q.getZ(v)-cz)>0&&!inS2Bowl(q.getX(v),q.getZ(v),.2)/* the OUTER wall's outside face only (the rim walk's inner parapet also faces away from the pitch) */);
   if(ov){c=ov===S2C.brand?CROWN_C:PAINT_ALT.get(ov)??new T.Color(ov);PAINT_ALT.set(ov,c);}}
  if(c===CROWN_C){out[v*3]=S2_CROWN_LINEAR[0];out[v*3+1]=S2_CROWN_LINEAR[1];out[v*3+2]=S2_CROWN_LINEAR[2];continue;}/* stadium-fix14 (I): the crown = the logo's rendered green (palette.ts) */
  out[v*3]=c.r*f;out[v*3+1]=c.g*f;out[v*3+2]=c.b*f;}
 /* N1 night (Dec 12 2026): the two-seat upper crowd cards (standsParts.ts s2StandCards w > .6) take a second person's colour on their
    second triangle (non-indexed plane: tri 0 = top-left half, tri 1 = bottom-right half): two people, the same 2 triangles */
 const c2=(p as {c2?:string}).c2;if(card&&c2&&n.count>=6){const k=new T.Color(s2Tone(c2,'card')),f=s2Light(0,0,rim,'card');for(let v=3;v<6;v++){out[v*3]=k.r*f;out[v*3+1]=k.g*f;out[v*3+2]=k.b*f;}}
 /* N1 night: the uv is KEPT and carries the island's glow mark (machineNightGlow.ts: uv = weight, flag) from night.ts's ONE rule
    (nightPaint.ts s2NightUV): indoors lit, stands graded, the outside unlit. The shared paint's patch adds it x the night factor
    (0 by day and at Sunset): +0 programs, +0 draws, ~0.58 MB of GPU uv. */
 if(FACE.m)FACE.m.facePaint(p,q.array,n.array,out,s2Outside);
 g.setAttribute('color',new T.BufferAttribute(out,3));
 /* night-merge: a piece that carries its own mark (N2's dress panes, corner tunnels, skybox: part.night) keeps it on every vertex; N1's rule only for the rest */
 const nm=(p as {night?:readonly [number,number]}).night;let uv:Float32Array;
 if(nm){uv=new Float32Array(n.count*2);if(nm[0]>0)for(let v=0;v<n.count;v++){uv[v*2]=nm[0];uv[v*2+1]=nm[1];}}
 else uv=s2NightUV(q.array as Float32Array,n.array as Float32Array,p.kind,tone);
 if(FACE.m)FACE.m.faceNight(p,q.array,n.array,uv,s2Outside);
 g.setAttribute('uv',new T.BufferAttribute(uv,2));return g;}
/** stadium-polish: the camera, as the mount's update last saw it (the wall-occlusion step in f1Setup reads it). */
const S2_CAM={x:0,y:1e9,z:0,/** round3-R4: the player, same frame */px:0,py:-1e9,pz:0};
/** stadium-polish: a box standing on the terrace never shows its underside (no camera goes under the ground): its bottom face (the
 *  4th of BoxGeometry's six: +x, -x, +y, -y, +z, -z; 6 vertices each once non-indexed) is not built. -2 triangles a box. */
function noBottom(g:T.BufferGeometry):T.BufferGeometry{for(const k of ['position','normal','uv'] as const){const at=g.getAttribute(k);if(!at)continue;const n=at.itemSize,src=at.array as Float32Array,out=new Float32Array(src.length-6*n);
  out.set(src.subarray(0,18*n),0);out.set(src.subarray(24*n),18*n);g.setAttribute(k,new T.BufferAttribute(out,n));}return g;}
export const S2_GROUND_EPS=.07;
function pieceGeometry(p:Part):T.BufferGeometry{
 if(p.kind==='box'){const b=p.box,g=new T.BoxGeometry(b.w,b.y1-b.y0,b.d).toNonIndexed();g.translate(b.x,(b.y0+b.y1)/2,b.z);return paint(b.y0<=s2Params().baseY+S2_GROUND_EPS?noBottom(g):g,p);}
 if(p.kind==='mesh'){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p.pos,3));g.computeVertexNormals();return paint(g,p);}/* stadium-shape: the corners' swept faces (flat normals: non-indexed) */
 if(p.kind==='obox'){const g=new T.BoxGeometry(p.w,p.y1-p.y0,p.d).toNonIndexed();g.rotateY(p.yaw);g.translate(p.x,(p.y0+p.y1)/2,p.z);return paint(g,p);}
 if(p.kind==='beam'){const a=new T.Vector3(...p.a),b=new T.Vector3(...p.b),len=a.distanceTo(b),g=new T.BoxGeometry(p.t,p.t,len).toNonIndexed();
  const m=new T.Matrix4().lookAt(a,b,new T.Vector3(0,1,0));m.setPosition(a.clone().add(b).multiplyScalar(.5));g.applyMatrix4(m);return paint(g,p);}
 const g=new T.PlaneGeometry(p.w,p.h).toNonIndexed();g.rotateY(p.yaw);g.translate(p.x,p.y,p.z);return paint(g,p);}

/** F1 (owner Dec 10): ONE state the stadium's draw sets (and later the match, crowd, feed, NPCs, sea life: F7) read. */
export type StadiumView='away'|'outside'|'inside'|'air';
export type Stadium2Mount={meshes:T.Mesh[];labels:T.Mesh|null;/** the MLS GO Stadium sign quad (stadium-fix1; replaces the old gate sign's draw) */fascia:T.Mesh|null;colliders:ReturnType<typeof s2Colliders>;
 stats:{triangles:Record<string,number>;near:Record<string,number>;draws:number};
 update:(px:number,py:number,pz:number,cx:number,cy:number,cz:number)=>void;hidden:()=>SideId[];
 /** the view state now, and a listener for changes (F1/F7 seam) */view:()=>StadiumView;onView:(fn:(v:StadiumView)=>void)=>()=>void;
 /** F8 seam: one paced warm-up step (compile one mesh's program / upload one geometry or the label texture); true when all done.
  *  Callable by the travel map, the train approaching the West station and an on-foot distance trigger; one step per calm frame. */
 prepareStep:(renderer:T.WebGLRenderer,camera:T.Camera,scene:T.Scene)=>boolean;prepareCount:()=>{done:number;total:number};
 /** M5: everything this chunk made (geometries, the label texture + material; the shared paint is the island's, not ours) */dispose:()=>void;
 /** week-W2 O1: true while s2World's deferred meshes are not built yet (the handle only) */pending?:()=>boolean;
 /** w2b: a map / train ask while the deferred build runs: finish it in larger slices (the handle only; never one long task) */hurry?:(why:string)=>void};

/** ?shore=1: fetches the new outside (face.ts) before the bowl is built (world.ts). A failed download = the outside as it was. */
export const s2FaceIn=()=>import('./face').then(m=>{FACE.m=m;},()=>{});
/** Build the meshes. `paintMaterial`: one of the island's shared vertex-colour paints (world.ts passes it). */
type MountOpts={paintMaterial:T.Material;platform:boolean;textures?:T.Texture[];materials?:T.Material[];gateSign?:T.Material|null};
/** A face of the outer wall that looks away from the pitch (the rim walk's inner parapet does too, but stands inside). */
const s2Outside=(x:number,z:number,nx:number,nz:number,deep:number)=>{const c=s2Params().centre;return nx*(x-c.x)+nz*(z-c.z)>0&&!inS2Bowl(x,z,deep);};
export function mountStadium2(o:MountOpts):Stadium2Mount{const g=mountStadium2__steps(o);for(;;){const r=g.next();if(r.done)return r.value;}}
/** week-W2 O1: the same build as a generator (yields between pieces): s2World drains it in idle slices after the first frame (S2_DEFER);
 *  mountStadium2 drains it in one go (Node tests, the bake, a near start). The output is identical: only the yields were added. */
export function* mountStadium2__steps(o:MountOpts):Generator<void,Stadium2Mount,unknown>{
 const P=s2Params(),{parts,labels}=yield* s2Parts__steps({platform:o.platform})/* w2b: sliced (parts.ts) */,groups:Group[]=['outer','inner','east','west','north','south'];yield;
 {const d=yield* s2Dress__steps();parts.push(...d.parts);labels.push(...d.labels);}yield;
 parts.push(...s2NameBoardParts());/* round4-Q4: the north + south name boards (S2_NAME_BOARD_SIDES) */
 {/* N1 night: the upper straight-side cards are two seats wide (standsParts.ts upperPairs): width + the second person's colour, matched
    by position (parts.ts places each card at s2StandCards' x, z); +0 triangles */
  const key=(x:number,z:number)=>x.toFixed(2)+':'+z.toFixed(2),pairs=new Map<string,{w:number;pick2:number}>();
  for(const c of yield* s2StandCards__steps())if(c.w&&c.pick2!==undefined)pairs.set(key(c.x,c.z),{w:c.w,pick2:c.pick2});
  if(pairs.size){let k=0;for(const p of parts){if(!(++k&1023))yield;/* w2b */if(p.kind==='card'){const q=pairs.get(key(p.x,p.z));if(q){p.w=q.w;(p as {c2?:string}).c2=CROWD2[Math.floor(q.pick2*CROWD2.length)%CROWD2.length];}}}}}
 {for(let k=parts.length-1;k>=0;k--)if(isOldGateFrame(parts[k] as Parameters<typeof isOldGateFrame>[0]))parts.splice(k,1);}// stadium-entrances: the corner gates' frame is entrances.ts's (posts to the opening's top, no floating header)// stadium-dress: the facade / gates / roofs dress joins the same meshes (0 draws)
 if(FACE.m){FACE.m.faceJoin(parts);yield;}
 const meshes:T.Mesh[]=[],tri:Record<string,number>={},near:Record<string,number>={};
 for(const gid of groups){const mine=parts.filter(p=>p.group===gid),tag=(p:Part)=>p as {fo?:boolean;mid?:boolean;soft?:boolean},fo=(p:Part)=>!!tag(p).fo,soft=(p:Part)=>!!tag(p).soft,mid=(p:Part)=>!!tag(p).mid,order=[...mine.filter(soft),...mine.filter(p=>fo(p)&&!soft(p)),...mine.filter(p=>!p.far&&!fo(p)),...mine.filter(p=>p.far&&mid(p)),...mine.filter(p=>p.far&&!mid(p))];/* face.ts: [only beyond MID_FAR][only from afar][always][near and middle distance][only near]: every distance draws one run of it */if(!order.length)continue;
  const geos:T.BufferGeometry[]=[];for(const p of order){geos.push(pieceGeometry(p));yield;/* w2b: a boundary every piece (the slicer packs pieces up to its budget) */}const nearVerts=geos.slice(0,mine.filter(p=>!p.far).length).reduce((s,g)=>s+g.getAttribute('position').count,0);
  const merged=mergeGeometries(geos)!;for(const g of geos)g.dispose();merged.computeBoundingSphere();merged.computeBoundingBox();if(WALLS.m)yield* WALLS.m.bowlOutside(merged,P.baseY,s2Outside,FACE.m?.FACE_WALLS);/* Dec 25 2026: the bowl's outer walls and glass in the walls' light (wallArt.ts; marks only) */
  const mesh=new T.Mesh(merged,o.paintMaterial);mesh.name='stadium2-'+gid;mesh.castShadow=false;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;mesh.updateMatrix();/* F4: no live shadows from the stadium (its shading is baked in the vertex colours). stadium-decks: this statement and the s2Group tag below sat inside `//` comments, so the camera drop-out, the inner set's outside cull and the LOD never found their meshes */
  mesh.userData.skipRoofObstacle=true;mesh.userData.ownDraw=true;mesh.userData.s2Near=nearVerts;if(FACE.m){const len=(f:(p:Part)=>boolean)=>order.filter(f).reduce((n,p)=>n+(p as {pos:number[]}).pos.length/3,0);mesh.userData.s2From=len(fo);if(order.some(soft)){mesh.userData.s2Soft=len(soft);mesh.userData.s2Mid=nearVerts+len(mid);}}mesh.userData.s2All=merged.getAttribute('position').count;mesh.userData.s2Group=gid;/* M1: counts cached (the arrays are freed after upload: geometryCopies.ts) */
  tri[gid]=(merged.getAttribute('position').count-((mesh.userData.s2From as number|undefined)??0))/3;near[gid]=nearVerts/3;meshes.push(mesh);yield;}
 {const e=yield* buildEntrances__steps(T,o.paintMaterial);if(e){{const eg=e.geometry,ua=eg.getAttribute('uv');if(ua)s2FillIndoorUV(eg.getAttribute('position').array as Float32Array,eg.getAttribute('normal').array as Float32Array,ua.array as Float32Array);}/* N1: its unmarked indoor faces (ring slabs, passage walls) lit with the ring */if(WALLS.m)yield* WALLS.m.bowlOutside(e.geometry,P.baseY,s2Outside);meshes.push(e);tri.entrances=e.geometry.getAttribute('position').count/3;near.entrances=tri.entrances;}}// stadium-entrances: the ways in read as ways in (entrances.ts; the same paint, +1 draw)
 yield;const labelMesh=buildLabels(labels,o.textures,o.materials);if(labelMesh)s2SignInFront(labelMesh);/* SIGN-FLICKER */yield;
 // "MLS GO Stadium" (stadium-fix1; shape3): the old gate sign's MATERIAL (its canvas = the MLS GO lock-up; on the pre-built path the
 // bake's role material, its map handed in from the live builder) on ONE quad that fills the facade frame (26 x 4.4 m). The old sign
 // itself is not moved any more: on the pre-built path it sits baked in its own chunk at the old arch, inside the new east stand
 // (s2World stops that chunk drawing), so the moved-mesh version left the frame empty. Replaces the old sign's draw: no new program.
 let fascia:T.Mesh|null=null;
 if(o.gateSign){const F=s2Facade(),f=F.sign,g0=new T.PlaneGeometry(f.w,f.h);g0.rotateY(F.yaw);g0.translate(f.x+.04,f.y,f.z);/* fix5: 30 mm proud of the dark frame (was 10: the sign flickered) */
  /* round3-merge (R3 15): the WEST name board's sign = a second quad of the same canvas in this one mesh (same material, +0 draws, +2 tris;
     12 m over 1024 px = 1.2 cm a texel, under the 2.5 cm cap) */
  const W=s2WestBoardSign(),g1=new T.PlaneGeometry(W.w,W.h);g1.rotateY(W.yaw);g1.translate(W.x,W.y,W.z);
  /* round4-Q4: the north + south boards' signs, the same canvas (12 m over 1040 px = 1.15 cm a texel) */
  const gs=[g0,g1,...s2NameBoards().map(b=>{const q=new T.PlaneGeometry(b.sign.w,b.sign.h);q.rotateY(b.sign.yaw);q.translate(b.sign.x,b.sign.y,b.sign.z);return q;})];
  const g=mergeGeometries(gs)??g0;if(g!==g0)for(const q of gs)q.dispose();g.computeBoundingSphere();
  /* stadium-shape3 (MLS GO): the gate sign's canvas is the old arch's 11 x 3 m board (512 x 140): stretched onto this 26 x 4.4 m frame the
     mark read 1.6x too wide. Switch on, the canvas takes the fascia's own shape at 1024 x 173 (the mark ~156 px tall, its source cell is
     176: crisp) and is repainted with drawGateSign (the live gate's lock-up: green keyline mark, no plate, full colour, "Stadium"). The old
     sign that shares this material is not drawn with the switch on (inside the new east stand). Same material, program and texture
     object: +0.6 MB GPU (1024 x 173 + mips vs 512 x 140). The GL texture is re-made once for the new size (dispose). */
  const sm=o.gateSign as T.MeshStandardMaterial,tex=sm.map,cv=tex?.image as HTMLCanvasElement|undefined,ctx=cv&&typeof cv.getContext==='function'?cv.getContext('2d'):null;
  if(tex&&cv&&ctx&&typeof ctx.fillRect==='function'){const W=S2_FASCIA_PX,H=Math.round(W*f.h/f.w);/* round4-Q4: 1040 px (was 1024: 26 m / 1024 = 2.54 cm a texel, over the R7 2.5 cm cap) */
   const paint=(img:BrandArt|null)=>{if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;tex.dispose();}drawGateSign(ctx,W,H,img,S2C_DRESS.signBlack);tex.needsUpdate=true;};/* round4-merge (owner Dec 13): black background, logo + lettering unchanged */
   paint(null);withBand(img=>{if(img)paint(img);});}
  fascia=new T.Mesh(g,o.gateSign);fascia.name='stadium2-fascia';fascia.matrixAutoUpdate=false;fascia.updateMatrix();fascia.userData.ownDraw=true;fascia.userData.skipRoofObstacle=true;s2SignInFront(fascia);/* SIGN-FLICKER */}
 yield;const boxes=(['east','west','north','south'] as SideId[]).map(id=>{const b=sideTallBox(sideById(id));return {id,b,mesh:meshes.find(m=>m.userData.s2Group===id)!,hideT:0};});
 const outer=meshes.find(m=>m.userData.s2Group==='outer'),inner=meshes.find(m=>m.userData.s2Group==='inner');let hiddenNow:SideId[]=[],view:StadiumView='away';const viewFns=new Set<(v:StadiumView)=>void>();
 // F1: inside = past the perimeter's wall line by HYST (in) / back out past it by HYST (out); 'air' by the CAMERA (seated / flying /
 // train cameras choose by camera, not player); 'away' = the camera far from the bowl. Near any gate both sets stay drawn (no pop).
 const HYST=1.5,AIR_Y=P.baseY+P.outer.top+16/* stadium-shape: no roof; 38.6 m (was the trusses + 12 = 44.2) */,AWAY=P.lodFar+120,gates=s2Gates();
 const inBowl=(x:number,z:number,m:number)=>inS2Bowl(x,z,m);/* stadium-shape: the rounded outer wall */
 const nearGate=(x:number,z:number)=>gates.some(g=>Math.hypot(x-g.x,z-g.z)<g.width/2+8);
 const dropIn=(x:number,z:number)=>inS2Bowl(x,z,0);
 /* ROUND4-Q7 (owner Dec 13: "the grass texture on top of the stadium should match the grass on the island"): the rooftop lawn ring
    (standsParts.ts ROOF_LAWN_KEY, out of the bowl batch) is ONE mesh drawn with the island's own ground-grass material INSTANCE (fields.ts
    lawnMat: groundTint 'grass', world-space mottle + comic tone, the island's day / sunset / night grade, no glow): +0 materials /
    programs / textures, +1 draw while the roof is in view (a child of the outer shell: hidden with it, frustum-culled on its own sphere).
    It stays invisible until that material is found: a scan of the island's top two levels (at most once every 30 frames of the shell's
    own draw; the first hit ends it): never drawn on the paint. aEdge (the lawn's soft-edge attribute) = 0, uv = 0 (unused: the grass reads
    world x / z). */
 let roofLawn:T.Mesh|null=null;
 {const pos=s2RoofLawnPositions();if(pos.length&&outer){const g=new T.BufferGeometry(),n=pos.length/3,nr=new Float32Array(n*3);for(let i=0;i<n;i++)nr[i*3+1]=1;
   g.setAttribute('position',new T.Float32BufferAttribute(pos.slice(),3));g.setAttribute('normal',new T.BufferAttribute(nr,3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2),2));g.setAttribute('aEdge',new T.BufferAttribute(new Float32Array(n*2),2));g.computeBoundingSphere();
   const lawn=new T.Mesh(g,o.paintMaterial);lawn.name=S2_ROOF_LAWN;lawn.visible=false;lawn.receiveShadow=true;lawn.castShadow=false;lawn.matrixAutoUpdate=false;lawn.userData.skipRoofObstacle=true;lawn.userData.ownDraw=true;
   outer.add(lawn);roofLawn=lawn;tri.roofLawn=n/3;
   const grassKey=(m:unknown):m is T.Material=>{const k=m as T.Material|undefined;return !!k&&!Array.isArray(k)&&typeof k.customProgramCacheKey==='function'&&k.customProgramCacheKey!==T.Material.prototype.customProgramCacheKey&&k.customProgramCacheKey().startsWith('ground-tint-grass');};
   const find=(root:T.Object3D):T.Material|null=>{for(const c of root.children){const m=(c as T.Mesh).material;if(grassKey(m))return m;for(const d of c.children){const q=(d as T.Mesh).material;if(grassKey(q))return q;}}return null;};
   let tries=0;const prev=outer.onBeforeRender;outer.onBeforeRender=function(r,sc,cam,geo,mat,grp){prev.call(this,r,sc,cam,geo,mat,grp);if(lawn.visible||tries++%30)return;
    const m=find(sc);if(m){lawn.material=m;lawn.userData.s2GrassUuid=m.uuid;lawn.visible=true;outer.onBeforeRender=prev;}};}}
 const prepList:(T.Object3D)[]=[...meshes,...(labelMesh?[labelMesh]:[]),...(fascia?[fascia]:[])];let prepped=0;
 /* ?shore=1, night: the haze over the open roof, the floodlights' points, in the island's draw of glow spots (faceNight.ts) */const sky=FACE.m?[shore()?.addNightGlows(FACE.m.roofGlows())]:[];
 let col:ReturnType<typeof s2Colliders>|null=null;/* week-W2 O1: computed on first read (s2World reads s2Colliders itself; the pre-built path never needs them) */
 return {meshes,labels:labelMesh,fascia,get colliders(){return col??=s2Colliders();},stats:{triangles:tri,near,draws:meshes.length+(labelMesh?1:0)+(roofLawn?1:0)/* ROUND4-Q7: the roof lawn */},hidden:()=>hiddenNow,
  /** Each frame near the stadium (world.ts calls it with the roof fade's arguments): LOD by distance, and the camera drop-out:
   *  a side's tall mesh is not drawn while the camera-to-player line (hips or head) crosses its box, or the player is under it with
   *  the camera above; it comes back 0.35 s after the line is clear (no flicker at the edge). */
  update(px,py,pz,cx,cy,cz){S2_CAM.x=cx;S2_CAM.y=cy;S2_CAM.z=cz;S2_CAM.px=px;S2_CAM.py=py;S2_CAM.pz=pz;const c=P.centre,dist=Math.hypot(cx-c.x,cz-c.z),far=dist>P.lodFar;hiddenNow=[];
   const draw=(m:T.Mesh|undefined,on:boolean)=>{if(!m)return;const all=m.userData.s2All as number,soft=m.userData.s2Soft as number|undefined,mid=on&&far&&soft!==undefined&&dist<FACE.m!.MID_FAR,from=!on?0:!far?(m.userData.s2From as number|undefined)??0:mid?soft!:0,n=!on?0:!far?all:mid?(m.userData.s2Mid as number)-soft!:m.userData.s2Near as number,d=m.geometry.drawRange,c=n===all?Infinity:n;
    if(d.count!==c||d.start!==from)m.geometry.setDrawRange(from,c);};
   const camFar=Math.hypot(cx-P.centre.x,cz-P.centre.z)>AWAY+P.footprint.halfZ;
   const next:StadiumView=camFar?'away':cy>AIR_Y||py>P.baseY+P.outer.top-1.5/* stadium-shape2: on the rim walk the island is in view: 'air' (nothing hidden) */?'air':view==='inside'?(inBowl(px,pz,-HYST)?'inside':'outside'):(inBowl(px,pz,HYST)?'inside':'outside');
   if(next!==view){view=next;setStadiumView(view);for(const fn of viewFns)fn(view);}
   draw(outer,true);draw(inner,view==='inside'||view==='air'||nearGate(px,pz));
   /* round5-polish: the roof lawn (its own 52-triangle draw on the island's grass material) is not drawn with the camera more than
      ROOF_LAWN_FAR m from the bowl's centre (a green fleck on a far roof; -1 draw at the south join, ~300 m off); one flag flip on change */
   if(roofLawn&&roofLawn.userData.s2GrassUuid){const on=dist<ROOF_LAWN_FAR;if(roofLawn.visible!==on)roofLawn.visible=on;}
   const nearBowl=Math.abs(px-c.x)<P.footprint.halfX+30&&Math.abs(pz-c.z)<P.footprint.halfZ+30,now=performance.now();
   {let r:T.Object3D|null=outer??null;while(r&&r.parent)r=r.parent;s2BowlHaze((r as T.Scene|null)?.fog,view==='inside',now);}/* stadium-fix14 (J): no haze across the bowl (bowlHaze.ts) */
   const midNow=midKeepsDeck(px,pz,py-P.baseY);for(const s of boxes){const b=s.b,under=cy>b.y1&&py<b.y0&&Math.abs(px-b.x)<b.w/2&&Math.abs(pz-b.z)<b.d/2;
    /* stadium-fix9 (owner D, Dec 11: "when standing on the roof, see through. should be solid"): a side drops out ONLY while its deck is
       strictly OVERHEAD the player (feet under the deck's underside): never the floor the player stands on (the rooftop, the upper rows /
       aisle), and the outer shell is never in a droppable mesh ('outer') */
    const overhead=py+.2<b.y0;
    /* stadium-fix11 (owner F, Dec 12: "sky at the top left" on the mid concourse): a camera UNDER the deck's underside (the mid concourse /
       ring cameras sit ~0.5 m under the soffit, inside the box's parapet band) with the player under it too: nothing of the tall mesh (all of
       it at or over the soffit) can stand between them, so it stays drawn: its soffit is the concourse's ceiling (it dropped, and the sky showed) */
    const camUnder=cy<P.baseY+P.upper.soffit-.02;
    /* stadium-fix12 (owner F, corners / north / south): the deck over the MID CONCOURSE never drops while the player is on it (the corridor
       camera is under its soffit there; while it eases in from the follow camera the deck stays the ceiling, never the sky) */
    const blocks=s2SideDrops(px,py,pz,cx,cy,cz,b,{nearBowl,camUnder,midNow,inWall:dropIn});/* stadium-fix13 (H): never for a player outside the outer wall (occlude.ts) */void under;void overhead;if(blocks)s.hideT=now;
    const off=nearBowl&&now-s.hideT<350;if(off)hiddenNow.push(s.id);
    // OUTSIDE / AWAY: the tall sides draw their shell only (their crowd cards face the pitch: not seen from outside); INSIDE / AIR: all
    if(!s.mesh)continue;const all=s.mesh.userData.s2All as number,n=off?0:(view==='inside'||view==='air')&&!far?all:s.mesh.userData.s2Near as number;
    if(s.mesh.geometry.drawRange.count!==(n===all?Infinity:n))s.mesh.geometry.setDrawRange(0,n===all?Infinity:n);}
  },
  view:()=>view,onView:fn=>{viewFns.add(fn);return ()=>{viewFns.delete(fn);};},
  prepareCount:()=>({done:prepped,total:prepList.length}),
  dispose(){for(const off of sky)off?.();if(roofLawn){roofLawn.removeFromParent();roofLawn.geometry.dispose();}for(const o of prepList){o.removeFromParent();const m=o as T.Mesh;m.geometry.dispose();if(m===labelMesh){const mt=m.material as T.MeshStandardMaterial;mt.map?.dispose();mt.dispose();}}},
  prepareStep(renderer,camera,scene){if(prepped>=prepList.length)return true;const o=prepList[prepped++];
   try{const m=(o as T.Mesh).material as T.MeshStandardMaterial;if(m.map)renderer.initTexture(m.map);renderer.compile(o,camera,scene);}catch{/* a failed warm is only a missed warm */}
   return prepped>=prepList.length;}};
}

/** round4-Q4 (T6): every quad of the label mesh, PURE (Node tests read it): world centre, size, yaw (PlaneGeometry(w, h)[.rotateX(-PI/2) when
 *  flat].rotateY(yaw).translate), the atlas rect (u0..u1, v0..v1) and its source size in px. Text labels: their own row (texts in first-seen
 *  order); the MLS GO marks: rows R0 (the facade band) and R0+1 (the inner fascia, the pitch boards, the rim roundels), 113 x 62 px cells. */
/** The facade band's MLS GO marks along a side: every 12 m from the side's end + 6 (east / west: between the piers). sign-centre: on a side
 *  whose pier rhythm is centred off its ends (north / south, dress.ts S2_PIERS_CENTRED) that step put every other mark behind a pier: there
 *  the marks sit on every other BAY centre, mirrored on the side's centre (north / south: +-4, +-20, +-35: the same 6 marks). */
export function bandMarkAs(span:number):number[]{const B=DRESS_RHYTHM.bay,out:number[]=[];
 if(!S2_PIERS_CENTRED||Math.abs(span/B-Math.round(span/B))<1e-6){for(let a=-span+6;a<=span-6+1e-6;a+=12)out.push(a);return out;}
 const line=s2PierLine(span),mids=line.slice(1).map((x,i)=>(x+line[i])/2).filter(m=>m>0);mids.forEach((m,i)=>{if(i%2===0)out.push(-m,m);});return out.sort((x,y)=>x-y);}
export type S2LabelQuad={kind:'text'|'band'|'fascia'|'board'|'roundel';text?:string;x:number;y:number;z:number;w:number;h:number;yaw:number;flat:boolean;u0:number;u1:number;v0:number;v1:number;srcW:number;srcH:number};
export function s2LabelQuads(labels:readonly LabelPart[]):S2LabelQuad[]{const texts=[...new Set(labels.map(l=>l.text))],A=S2_LABEL_ATLAS,cellH=A.px/A.rows,R0=texts.length,out:S2LabelQuad[]=[];
 /* T6 (R7: the cell's aspect kept): a quad that is not the cell's 8 : 1 (the corner gates' names, corners.ts: 6.67 : 1) samples the CENTRE of
    its row at its own aspect (the name is drawn centred and short: nothing cut) instead of squeezing the whole row into it */
 for(const l of labels){const i=texts.indexOf(l.text),a=l.w/l.h,h0=cellH-2*A.inset,wpx=Math.min(A.px,a*h0),hpx=wpx/a,cv=1-(i+.5)/A.rows;
  out.push({kind:'text',text:l.text,x:l.x,y:l.y,z:l.z,w:l.w,h:l.h,yaw:l.yaw,flat:false,u0:.5-wpx/2/A.px,u1:.5+wpx/2/A.px,v0:cv-hpx/2/A.px,v1:cv+hpx/2/A.px,srcW:wpx,srcH:hpx});}
 const MX=(128-113)/2,MY=1,MW=113,MH=62,P=s2Params(),order=[0,1,0,2,0,3];let n=0;
 const mark=(kind:S2LabelQuad['kind'],row:number,w:number,x:number,y:number,z:number,yaw:number,cell=order[n++%order.length],flat=false)=>{if(row>=A.rows)return;
  out.push({kind,x,y,z,w,h:w*MH/MW,yaw,flat,u0:(cell*128+MX)/A.px,u1:(cell*128+MX+MW)/A.px,v0:1-(row*cellH+MY+MH)/A.px,v1:1-(row*cellH+MY)/A.px,srcW:MW,srcH:MH});};
 for(const s of P.sides)for(const a of bandMarkAs(s.span)){if(s.passages.some(m=>Math.abs(a-m.a)<m.half+3))continue;
  const p=s2At(s,s.wall+.1,FACE.m?FACE.m.markA(s.span,a):a,P.concourse.top+.65);mark('band',R0,1.46,p.x,p.y,p.z,outYaw(s));}
 n=0;for(const s of P.sides){const D=sideDepths(s),F=deckFrame(s),h=(P.upper.soffit-.6+F.aisleH+P.decks.aisle.parapet)/2;
  for(let a=-s.span+8;a<=s.span-8+1e-6;a+=12){const p=s2At(s,D.upperFront-.3-.03,a,h);mark('fascia',R0+1,2.6,p.x,p.y,p.z,outYaw(s)+Math.PI);}}
 /* POLISH2 P2 (owner: the MLS GO name + mark approved): the pitch boards' panels (parts.ts s2BoardMarks, the fascia row's cells in turn) and
    the four corner roundels' marks lying flat on the rim (standsParts.ts s2RoofRoundels, green) */
 n=0;for(const b of s2BoardMarks())mark('board',R0+1,b.w,b.x,b.y,b.z,b.yaw);for(const r of s2RoofRoundels())mark('roundel',R0+1,r.w,r.x,r.y,r.z,r.yaw,0,true);
 return out;}

/** The label atlas: 8 rows of 512 x 64 cells; one quad per label, one mesh. Browser only (Node tests: no canvas, no labels). */
function buildLabels(labels:LabelPart[],textures?:T.Texture[],materials?:T.Material[]):T.Mesh|null{
 if(typeof document==='undefined'||!labels.length)return null;const texts=[...new Set(labels.map(l=>l.text))];
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;const ctx=canvas.getContext('2d');if(!ctx||typeof ctx.fillRect!=='function')return null;
 const cellH=512/8,B=MLS_GO_BAND,R0=texts.length;
 /* MLS GO Stadium (owner Dec 11 2026; the live rebrand's band art lib/stadium/dripfc.ts MLS_GO_BAND: 4 keylined cells green, blue, yellow,
    purple). Two free rows of this atlas hold the 4 marks (each 113 x 62 px = the cell's own 321 x 176 shape, no stretch) on the paint
    they sit on: row R0 = the facade's red band (every 12 m round the outside), row R0+1 = the inner fascia between the decks (the upper
    deck's front, facing the pitch, every 12 m on all four sides). Green leads: green, blue, green, yellow, green, purple. The quads join
    this one mesh (0 draws, 0 programs, 0 textures, 0 materials; +2 triangles a mark). stadium-shape3: the atlas is painted WHOLE again
    when the picture arrives and only released after that (shape2's race left the band plain red when the upload came first). */
 const PB=s2Params(),bandBg=(h:number)=>'#'+new T.Color(s2Tone('#d6453d','box')).multiplyScalar(s2Light(0,h,PB.outer.top,'box')).getHexString();/* stadium-polish: the marks sit on the bands' own paint (ink, as painted at that height), not on the old red */
 const bandRows=[{row:R0,bg:bandBg(PB.concourse.top+.65)},{row:R0+1,bg:bandBg(PB.upper.frontY)}].filter(r=>r.row<8),MX=(128-113)/2,MY=1,MW=113,MH=62;
 const paint=(img:BrandArt|null)=>{
  texts.forEach((t,i)=>{const partner=t==='Store partner',y=i*cellH;ctx.fillStyle=partner?'#2d6a6a':t.startsWith('STORE')?'#f4efe2':'#244d49';ctx.fillRect(0,y,512,cellH);
   ctx.fillStyle=partner?'#ffffff':t.startsWith('STORE')?'#244d49':'#fff0cf';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`900 ${Math.round(cellH*.56)}px system-ui, sans-serif`;ctx.fillText(t,256,y+cellH/2,488);});
  for(const r of bandRows){const y=r.row*cellH;ctx.fillStyle=r.bg;ctx.fillRect(0,y,512,cellH);
   if(img)for(let k=0;k<4;k++)ctx.drawImage(img,k*B.cellW,0,B.cellW,B.cellH,k*128+MX,y+MY,MW,MH);}};
 paint(null);
 const tex=new T.CanvasTexture(canvas);
 // MEMORY-RULES R6: the 512² canvas is not held after upload (a shipped KTX2 replaces it before default): released once the band is in.
 // M3 (was: no mip generation on the device; no compressed atlas ever replaced this canvas): round4-Q4 turns the chain on (+0.33 MB, measured below the +2 MB spot rule).
 tex.colorSpace=T.SRGBColorSpace;textures?.push(tex);
 /* round4-Q4 (R7): mips + a small anisotropy (S2_LABEL_ATLAS): the gate names and the board / fascia marks are read from 12-90 m (the rows,
    the pitch, the plaza); without a chain they sparkled as the camera moved. Magnification (near) is unchanged: no blur up close. */
 if(S2_LABEL_ATLAS.mips){tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.anisotropy=S2_LABEL_ATLAS.aniso;}else{tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;}
 withBand(img=>{if(img){paint(img);tex.needsUpdate=true;}releaseAfterUpload(tex);});
 const mat=new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:'#ffe1aa',emissiveIntensity:0,roughness:.9});materials?.push(mat);// = world.ts sign(): same program
 const geos=s2LabelQuads(labels).map(q=>{const g=new T.PlaneGeometry(q.w,q.h),uv=g.getAttribute('uv');
  for(let k=0;k<uv.count;k++){uv.setX(k,uv.getX(k)>.5?q.u1:q.u0);uv.setY(k,uv.getY(k)>.5?q.v1:q.v0);}if(q.flat)g.rotateX(-Math.PI/2);g.rotateY(q.yaw);g.translate(q.x,q.y,q.z);return g;});
 const merged=mergeGeometries(geos)!;for(const g of geos)g.dispose();merged.computeBoundingSphere();
 const mesh=new T.Mesh(merged,mat);mesh.name='stadium2-labels';mesh.matrixAutoUpdate=false;mesh.updateMatrix();mesh.userData.ownDraw=true;mesh.userData.skipRoofObstacle=true;return mesh;}

/** F1 (stadium-S1b; lazy): while the player is INSIDE the new bowl the rest of the island is not drawn (every batched chunk whose bounds
 *  lie wholly beyond F1_KEEP m of the bowl's centre: the near ring stays for the open corners) and world.ts's per-frame updaters stop
 *  (trains' visual pass, sharks, mantas, whale shark; Town stops traffic, open sea, pond life and the orchard: stadium2Lazy s2Skip).
 *  Leaving restores every mesh's own visibility at once (compiled and drawn before: no new program). Returns the per-frame step. */
export const F1_KEEP=190;
/** F1 counters (headless probes: window.__s2probe.f1): frames inside, chunk meshes hidden now, restores, per-updater skips while inside. */
export const s2F1={inside:0,hidden:0,extra:0,restored:0,/** stadium-polish: chunk meshes the walls hide now */occ:0,/** round3-R4: corridor-hidden meshes now; the north screen hidden (1) */cor:0,screen:0,/** week-W2 O3: meshes the inside trim hides now */trim:0,/** X4 N2: chunk meshes the sight trim hides now */sight:0,skips:{trains:0,sharks:0,mantas:0,whaleShark:0,traffic:0,openSea:0,pondLife:0,orchard:0} as Record<string,number>};
let viewNow:()=>StadiumView=()=>'away';
/** week-W2 O1: world.ts's region show / hide (f1Setup's `restore`): run once when deferred meshes join the town */
let f1Restore:(()=>void)|null=null;
/** F1: true while the player is INSIDE the new bowl (the mounted one's view; s2World sets it). */
const stadium2Inside=()=>viewNow()==='inside';
function s2Skip(name:string):boolean{if(!stadium2Inside())return false;s2F1.skips[name]=(s2F1.skips[name]??0)+1;return true;}
/** stadium-fix6: island-wide meshes that are not batched chunks but drew inside the bowl for nothing (iPhone pitch side: fishing posts
 *  11.5k tris + the same again in the shadow pass, the old park orchard's fruit 5.7k (its update is skipped inside, so it froze shown),
 *  the fishing floats 5.3k; every fishing spot is 176+ m out, every fruit 130+ m, behind 22 m walls). Hidden while inside, by name;
 *  `F1_FAR_NAMES` (shore-water / catenary tiles) follow the chunks' rule (bounds wholly beyond F1_KEEP). Restored with the chunks. */
export const F1_EXTRA_NAMES:readonly string[]=['fishing-posts','fishing-floats','stadium-orchard-fruit'];
export const F1_FAR_NAMES:readonly string[]=['island-shore-water','train-catenary'];
/** stadium-polish: static per-tile meshes that are not batched chunks; hidden by the walls with the chunks (f1Setup's occlusion step). */
export const F1_OCC_NAMES:readonly string[]=['interior-island-grass','island-grounding','island-shore-water','train-catenary'];
/** round3-R4 (audit: the ring by the Main hall drew 85.6 against 68.5 on the north ring): island-wide meshes the chunk / wall rule cannot cut
 *  (their bounds span the island) that no corridor camera sees: hidden while the ground ring / mid concourse camera, or a passage / tunnel
 *  camera looking IN, has held the view F1_CORRIDOR_HOLD ms; restored at once on any change. Each one A/B'd by pixels at the ring (n, s,
 *  by the hall, west, both directions), the mid concourse, both halls and the four tunnels (round3/r4/ab-*.json): `decals-main-island-stones`
 *  shows in the ring (stones inside the bowl) and stays; looking OUT of a passage / tunnel most of these show, so those views keep them. */
export const F1_CORRIDOR_NAMES:readonly string[]=['train-catenary','island-shore-water','beach-finds-main','manhole-rims','manhole-cover-instances','decals-main-island-tufts','decals-main-island-flowers','decals-main-island-strips','continuous-sandy-shore','curved-island-foundation'];
export const F1_CORRIDOR_HOLD=600;
/** week-W2 O3 (WEEK-AUDIT-DEC14 O2: island-wide meshes drawn inside the bowl for nothing): while the view is 'inside' and the CAMERA is
 *  under the rim parapet's top (the horizon of the wall rule), these are not drawn (by name, by parent name, and the island chunks of
 *  cell x <= S2_INSIDE_WEST_CELL: wholly west of x -400, behind the west stand); restored the frame the camera rises over the rim or the
 *  view leaves 'inside'. Picked by a same-frame pixel A/B on the published build (week-w2/ab.cjs: 12 inside views incl. both pitch sides,
 *  four lower seats, the upper east rows, the pitch centre looking at all four gates, the west pitch by the West Gate and the NE corner,
 *  desktop 1440 x 900 + the WebKit iPhone profile): 0 changed pixels for every family below, except the west chunks: 1 px of 1.3 M on
 *  desktop at the east seat (a tip through the West Gate), 0 on the phone. Kept drawn (they changed pixels): the island grass (corners,
 *  the gates, over the north rim), island-grounding (the NE corner), the catenary + the cell -8 chunks (through the West Gate), the tufts
 *  / flowers / strips decals (north seats). Their shadow copies go with them (a hidden mesh is not in the shadow pass). */
export const S2_INSIDE_TRIM=true;
export const S2_INSIDE_NAMES:readonly string[]=['island-shore-water','continuous-sandy-shore','curved-island-foundation'];
/** by parent name: none. The Island Line's train meshes were tried and dropped: 0 px alone but 2,123 px in a combined run at the west
 *  lower seat on desktop (a moving train: not provably unseen); their visual pass already stops inside (s2Skip 'trains'). */
export const S2_INSIDE_PARENTS:readonly string[]=[];
/** the west chunks (cells -9, -10, -11): their own switch (the 1 px above) */
export const S2_INSIDE_WEST9=true;
export const S2_INSIDE_WEST_CELL=-9;
/** O3: does this mesh join the inside trim? (PURE: tests/stadium2-w2.cjs) */
export function s2InsideTrimmed(name:string,parent:string|null|undefined):boolean{if(!S2_INSIDE_TRIM)return false;
 if(S2_INSIDE_NAMES.includes(name)||(!!parent&&S2_INSIDE_PARENTS.includes(parent)))return true;
 if(!S2_INSIDE_WEST9||!name.startsWith('island-chunk-'))return false;const cx=Number(name.slice('island-chunk-'.length).split(':')[0]);return Number.isFinite(cx)&&cx<=S2_INSIDE_WEST_CELL;}
/** X4 N2 (WEEK-AUDIT-2 N2 / N8: at pitch side 43 of 91 draws were not stadium): the SIGHT trim. The wall rule (f1Setup occStep,
 *  occlude.ts) can only take a mesh whose BOX lies wholly outside the footprint and under the rim; the island's merged chunk meshes are
 *  ~100 m cells, so the ones round the bowl straddle the footprint by their box although none of their vertices is in the bowl, and the
 *  tall ones (trees, roofs) stand over the rim by a few metres although from a camera down in the bowl the sight line over the far
 *  rim passes metres above them. Here each such chunk is cut once into columns (its vertices binned in S2_SIGHT.cell m squares, each
 *  column = the true bounds of its vertices) and a column is hidden when the wall hides it from the camera with its top LIFTED to the
 *  height where the sight line to that top crosses the outer wall's line (the farthest possible crossing: the footprint rectangle's
 *  edge in the column's bearing wedge); the lifted box goes through the same s2WallHides (gate / tunnel mouths, padding, 8 m rule).
 *  A chunk is hidden only when ALL its columns are. Candidates: island chunks of the near ring (not F1's far set, not the W2 west
 *  cells) with no vertex within the outer wall (+S2_SIGHT.wallPad m); a shadow-casting chunk only when every column is under the rim
 *  (a taller one could throw a shadow over it into the bowl). The hide set depends on the camera's ZONE (S2_SIGHT.zone m squares,
 *  S2_SIGHT.band m height bands): it is worked out for the zone's four corners at the band's top (any camera in the zone), kept in a
 *  small table (S2_SIGHT.cache zones) and applied only when the camera enters another zone; everything comes back the frame the
 *  camera rises over the rim or the view leaves 'inside'. Proof (Node, the real island): tests/x4-sight-trim.cjs. */
/** OFF (X4, Dec 15): proven safe (tests/x4-sight-trim.cjs) but at the measured cameras (night-a :10106 pitch side west, the east seat,
 *  pitch side east) it takes ~0 of the chunks actually drawn (those have vertices inside the wall, or lie in a gate / corner-tunnel
 *  bearing wedge, which the wall rule keeps), while its first inside frame cuts ~0.53 M vertices into columns (167 ms in Node on a
 *  Mac: a phone hitch). Turn on only with the column build sliced into idle time AND a passage-aware opening rule (see X4-DRAW-TRIM.md). */
export let S2_SIGHT_TRIM=false;
/** tests / a build A/B only (`window.__fi2`-free: called from Node or a probe holding the module) */
export function _x4SightOn(on:boolean){S2_SIGHT_TRIM=on;}
export const S2_SIGHT={cell:8,zone:2,band:1,wallPad:1,/** m of margin on the lifted top */lift:.5,cache:256} as const;
export type S2Column={x0:number;x1:number;z0:number;z1:number;top:number};
/** PURE: a mesh's vertices (local positions + its world matrix elements) as columns; null when any vertex lies within the wall (+pad). */
export function s2Columns(pos:ArrayLike<number>,e:ArrayLike<number>,inWall:(x:number,z:number)=>boolean,cell:number=S2_SIGHT.cell):S2Column[]|null{
 const cols=new Map<number,S2Column>();
 for(let i=0;i+2<pos.length;i+=3){const a=pos[i],b=pos[i+1],c=pos[i+2],x=e[0]*a+e[4]*b+e[8]*c+e[12],y=e[1]*a+e[5]*b+e[9]*c+e[13],z=e[2]*a+e[6]*b+e[10]*c+e[14];
  if(!Number.isFinite(x+y+z))continue;if(inWall(x,z))return null;const k=Math.floor(x/cell)*4096+Math.floor(z/cell),o=cols.get(k);
  if(!o)cols.set(k,{x0:x,x1:x,z0:z,z1:z,top:y});else{if(x<o.x0)o.x0=x;if(x>o.x1)o.x1=x;if(z<o.z0)o.z0=z;if(z>o.z1)o.z1=z;if(y>o.top)o.top=y;}}
 return [...cols.values()];}
/** PURE: the height (world y) at which the sight line from the camera to the column's top can cross the outer wall at the farthest
 *  (the footprint rectangle's edge over the column's bearing wedge; a crossing is never past the column itself). */
export function s2SightTop(cx:number,cy:number,cz:number,c:S2Column,foot:{x:number;z:number;halfX:number;halfZ:number}):number{
 if(c.top<=cy)return c.top;const X0=foot.x-foot.halfX,X1=foot.x+foot.halfX,Z0=foot.z-foot.halfZ,Z1=foot.z+foot.halfZ;
 const exit=(a:number)=>{const dx=Math.cos(a),dz=Math.sin(a);let t=Infinity;if(dx>1e-9)t=Math.min(t,(X1-cx)/dx);if(dx<-1e-9)t=Math.min(t,(X0-cx)/dx);if(dz>1e-9)t=Math.min(t,(Z1-cz)/dz);if(dz<-1e-9)t=Math.min(t,(Z0-cz)/dz);return Math.max(0,t);};
 const W=(a:number)=>{while(a>Math.PI)a-=2*Math.PI;while(a<=-Math.PI)a+=2*Math.PI;return a;},mid=Math.atan2((c.z0+c.z1)/2-cz,(c.x0+c.x1)/2-cx);let lo=0,hi=0;
 for(const [x,z] of [[c.x0,c.z0],[c.x0,c.z1],[c.x1,c.z0],[c.x1,c.z1]]){const d=W(Math.atan2(z-cz,x-cx)-mid);if(d<lo)lo=d;if(d>hi)hi=d;}
 let far=Math.max(exit(mid+lo),exit(mid+hi));for(const [x,z] of [[X0,Z0],[X0,Z1],[X1,Z0],[X1,Z1]]){const d=W(Math.atan2(z-cz,x-cx)-mid);if(d>=lo&&d<=hi)far=Math.max(far,Math.hypot(x-cx,z-cz));}
 const near=Math.hypot(Math.max(c.x0-cx,0,cx-c.x1),Math.max(c.z0-cz,0,cz-c.z1));if(near<=0)return Infinity;
 return cy+(c.top-cy)*Math.min(1,far/near);}
/** PURE: does the wall hide this column from (cx, cy, cz)? (its top lifted by s2SightTop, then the wall rule as for any box) */
export function s2SightHides(cx:number,cy:number,cz:number,c:S2Column,ops:readonly S2Opening[],foot:{x:number;z:number;halfX:number;halfZ:number},horizon:number,inWall:(x:number,z:number)=>boolean):boolean{
 const top=s2SightTop(cx,cy,cz,c,foot)+S2_SIGHT.lift;return top<horizon&&s2WallHides(cx,cy,cz,{x0:c.x0,x1:c.x1,z0:c.z0,z1:c.z1,top},ops,foot,horizon,inWall);}
/** The sight trim's controller (f1Setup: `step()` every inside frame after the other rules, `off()` when the view leaves inside).
 *  `busy(m)` = another rule holds this mesh (it is never taken or given back here). */
export function s2SightTrim(meshes:readonly T.Mesh[],o:{ops:readonly S2Opening[];foot:{x:number;z:number;halfX:number;halfZ:number};horizon:number;inWall:(x:number,z:number)=>boolean;busy:(m:T.Mesh)=>boolean}){
 let cand:{m:T.Mesh;cols:S2Column[]}[]|null=null,key=NaN;const hid=new Map<T.Mesh,boolean>(),table=new Map<number,T.Mesh[]>(),Z=S2_SIGHT.zone,Y=S2_SIGHT.band;
 const inPad=(x:number,z:number)=>inS2Bowl(x,z,-S2_SIGHT.wallPad),v=new T.Vector3();
 const list=()=>{if(cand)return cand;cand=[];for(const m of meshes){const p=m.geometry?.attributes?.position;if(!p||!m.name.startsWith('island-chunk-')||s2InsideTrimmed(m.name,null)||beyondKeep(m,o.foot,v))continue;/* F1's far set: hidden whole already */
   m.updateMatrixWorld();const cols=s2Columns(p.array,m.matrixWorld.elements,inPad);if(!cols||!cols.length||m.castShadow&&cols.some(c=>c.top>=o.horizon))continue;cand.push({m,cols});}return cand;};
 const zoneSet=(zx:number,zz:number,zy:number):T.Mesh[]=>{const y=(zy+1)*Y,out:T.Mesh[]=[];
  for(const c of list())if(c.cols.every(col=>[0,Z].every(dx=>[0,Z].every(dz=>s2SightHides(zx*Z+dx,y,zz*Z+dz,col,o.ops,o.foot,o.horizon,o.inWall)))))out.push(c.m);return out;};
 const off=()=>{for(const [m,v] of hid)m.visible=v;hid.clear();key=NaN;s2F1.sight=0;};
 return {off,step(){if(!S2_SIGHT_TRIM)return;const c=S2_CAM;if(c.y>=o.horizon){if(hid.size||key===key)off();return;}
  const zx=Math.floor(c.x/Z),zz=Math.floor(c.z/Z),zy=Math.floor(c.y/Y),k=(zx*8192+zz)*256+zy;if(k===key)return;key=k;
  let set=table.get(k);if(!set){set=zoneSet(zx,zz,zy);if(table.size>=S2_SIGHT.cache)table.delete(table.keys().next().value!);table.set(k,set);}
  for(const [m,v] of hid)if(!set.includes(m)){m.visible=v;hid.delete(m);}
  for(const m of set)if(!hid.has(m)&&m.visible&&!o.busy(m)){hid.set(m,true);m.visible=false;}s2F1.sight=hid.size;}};}
/** round3-R4: on the mid concourse (open to the bowl) the grass tufts show at the SW corner (17 px, ab-corners.json): kept there */
export const F1_CORRIDOR_MID_KEEP:readonly string[]=['decals-main-island-tufts'];
/** round3-R4 (audit #8, F-02): the north screen's pieces hidden while it stands between the follow camera and a player up on the north
 *  rooftop: the island chunk(s) holding its frame (found by the frame's centre), its picture + score planes (children of the south ones) */
export const S2_SCREEN_N_NAMES:readonly string[]=['stadium-screen-north','stadium-score-screen-north'];
/** round3-finish2: the two back logos' mesh (pitchLogo.ts): quad 0 = the south back, quad 1 = the north back */
export const S2_BACK_LOGOS='stadium2-screen-back-logos';
function beyondKeep(m:T.Mesh,c:{x:number;z:number},v:T.Vector3):boolean{if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();const b=m.geometry.boundingSphere!;
 v.copy(b.center).applyMatrix4(m.matrixWorld);return Math.hypot(v.x-c.x,v.z-c.z)-b.radius>F1_KEEP;}
export function f1Setup(meshes:readonly T.Mesh[],c:{x:number;z:number},restore:()=>void):()=>boolean{f1Restore=restore;
 const far:T.Mesh[]=[],was=new Map<T.Mesh,boolean>(),v=new T.Vector3();let hid=false;
 for(const m of meshes)if(beyondKeep(m,c,v))far.push(m);
 /* the extras are made after the world (Town: fishing, orchard), so they are looked up at each entry, from the chunks' scene root */
 const extras=():T.Mesh[]=>{let root:T.Object3D|null=meshes[0]??null;while(root&&root.parent)root=root.parent;const out:T.Mesh[]=[];if(!root)return out;
  root.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh)return;if(F1_EXTRA_NAMES.includes(m.name)||(F1_FAR_NAMES.includes(m.name)&&beyondKeep(m,c,v)))out.push(m);});return out;};
 /* stadium-polish (Dec 11 2026): WALL OCCLUSION. Inside the bowl the island within F1_KEEP was still drawn behind the 22 m walls
    (measured on desktop at pitch side: 49 chunk meshes, most of them only into the shadow map: 175 draws / 499k -> 162 / 450k).
    While the camera is inside the outer wall and under the rim parapet's top, a static mesh wholly outside the wall and wholly
    under that top is hidden unless an opening's wedge (the six gates, as seen from the camera, padded) covers its bearing
    (occlude.ts s2WallHides; nothing is hidden within 8 m of an opening). Re-evaluated when the camera has moved 1 m. */
 const OP=s2Params(),foot={x:OP.centre.x,z:OP.centre.z,halfX:OP.footprint.halfX,halfZ:OP.footprint.halfZ},horizon=OP.baseY+OP.outer.top+OP.outer.parapet;
 /* the outer wall's DECLARED openings, as tests/stadium2-solid.cjs lists them: every gate mouth (width / 2 + .5) and, at a corner, the tunnel's mouth (corner.tunnelHalf); the open bowl top is the horizon */
 const ops:S2Opening[]=s2Gates().map(g=>({x:g.x,z:g.z,ax:g.alongX,az:g.alongZ,half:Math.max(g.width/2+.5,g.passage?0:OP.corner.tunnelHalf)})),inWall=(x:number,z:number)=>inS2Bowl(x,z,1);
 let occ:{m:T.Mesh;b:S2Box}[]|null=null,ox=1e9,oy=1e9,oz=1e9;const occHid=new Set<T.Mesh>(),bb=new T.Box3();
 const occList=()=>{const out:{m:T.Mesh;b:S2Box}[]=[],add=(m:T.Mesh)=>{if(was.has(m)||!m.geometry)return;if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();bb.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
   if(bb.max.y>=horizon||(bb.max.x>foot.x-foot.halfX&&bb.min.x<foot.x+foot.halfX&&bb.max.z>foot.z-foot.halfZ&&bb.min.z<foot.z+foot.halfZ))return;out.push({m,b:{x0:bb.min.x,x1:bb.max.x,z0:bb.min.z,z1:bb.max.z,top:bb.max.y}});};
  for(const m of meshes)add(m);let root:T.Object3D|null=meshes[0]??null;while(root&&root.parent)root=root.parent;
  root?.traverse(o=>{const m=o as T.Mesh;if(m.isMesh&&!(m as unknown as T.InstancedMesh).isInstancedMesh&&F1_OCC_NAMES.includes(m.name))add(m);});return out;};
 const occOff=()=>{for(const m of occHid)m.visible=!scrHid.has(m);occHid.clear();occ=null;ox=1e9;s2F1.occ=0;};
 /* round3-R4: the corridor hide list (F1_CORRIDOR_NAMES): looked up once (made after the world), toggled on a view change only */
 const corHid=new Map<T.Mesh,boolean>();let corList:T.Mesh[]|null=null,corSig=-1,corT=0;
 const corMeshes=()=>{if(corList)return corList;const out:T.Mesh[]=[];let root:T.Object3D|null=meshes[0]??null;while(root&&root.parent)root=root.parent;
  root?.traverse(o=>{const m=o as T.Mesh;if(m.isMesh&&F1_CORRIDOR_NAMES.includes(m.name))out.push(m);});return corList=out;};
 /* week-W2 O3: the inside trim (S2_INSIDE_*): looked up once (made after the world), toggled when the camera crosses the horizon */
 const inHid=new Map<T.Mesh,boolean>();let inList:T.Mesh[]|null=null;
 const inOff=()=>{if(!inHid.size)return;for(const [m,on] of inHid)m.visible=on&&!scrHid.has(m);inHid.clear();ox=1e9;s2F1.trim=0;};
 const inStep=()=>{if(S2_CAM.y>=horizon){inOff();return;}if(inHid.size)return;
  if(!inList){const out:T.Mesh[]=[];let root:T.Object3D|null=meshes[0]??null;while(root&&root.parent)root=root.parent;root?.traverse(o=>{const m=o as T.Mesh;if(m.isMesh&&s2InsideTrimmed(m.name,m.parent?.name))out.push(m);});inList=out;}
  for(const m of inList){if(was.has(m)||corHid.has(m))continue;inHid.set(m,occHid.delete(m)||m.visible||scrHid.get(m)===true);m.visible=false;}s2F1.trim=inHid.size;};
 const corOff=()=>{if(!corHid.size)return;for(const [m,on] of corHid)m.visible=on&&!scrHid.has(m);corHid.clear();ox=1e9;/* the wall rule re-reads what it owns */s2F1.cor=0;};
 const corStep=()=>{const v=s2ViewState(),want=!!v&&!v.off&&v.w>=1&&(v.kind===VIEW.RING||v.kind===VIEW.PASS&&v.dir===1),sig=want?v!.key*2+(v!.dir>0?1:0):-1,now=performance.now();
  if(sig!==corSig){corSig=sig;corT=now;corOff();return;}if(!want||corHid.size||now-corT<F1_CORRIDOR_HOLD)return;
  const mid=v!.kind===VIEW.RING&&corridorOpen(v!.key);for(const m of corMeshes()){if(was.has(m)||inHid.has(m)||mid&&F1_CORRIDOR_MID_KEEP.includes(m.name))continue;const on=occHid.delete(m)||m.visible||scrHid.get(m)===true;corHid.set(m,on);m.visible=false;}
  /* round3-merge (f + owner picture 2 (c)): a view open to the bowl reaches the bowl's far corner (interiorView bowlFarFrom); the ISLAND
     keeps the view's old limit (v.islandFar): every static island mesh wholly outside the bowl's footprint whose nearest point is past it
     is hidden with this list (restored exactly with it by corOff on any view change / leaving the bowl) */
  const lim=v!.islandFar??Infinity;if(lim<1e5){const c=S2_CAM;let root:T.Object3D|null=meshes[0]??null;while(root&&root.parent)root=root.parent;
   root?.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh||!m.visible||corHid.has(m)||inHid.has(m)||was.has(m)||(m as unknown as T.InstancedMesh).isInstancedMesh||(m as unknown as T.SkinnedMesh).isSkinnedMesh||!m.frustumCulled||!m.geometry)return;
    if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();bb.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);if(!Number.isFinite(bb.min.x))return;
    if(bb.max.x>foot.x-foot.halfX-2&&bb.min.x<foot.x+foot.halfX+2&&bb.max.z>foot.z-foot.halfZ-2&&bb.min.z<foot.z+foot.halfZ+2)return;/* touches the bowl: kept */
    const dx=Math.max(bb.min.x-c.x,0,c.x-bb.max.x),dz=Math.max(bb.min.z-c.z,0,c.z-bb.max.z);if(Math.hypot(dx,dz)<=lim)return;
    corHid.set(m,occHid.delete(m)||m.visible||scrHid.get(m)===true);m.visible=false;});}
  s2F1.cor=corHid.size;};
 /* round3-R4 (F-02): the north screen out of the way of a player on the north rooftop (re-checked when the camera or player moved 0.5 m) */
 const SC=S2Land.s2Screen(OP.baseY),NB:S2TallBox={x:OP.centre.x,z:OP.centre.z-SC.z,w:SC.w+2,d:1.2,y0:OP.baseY+OP.outer.top,y1:SC.y+SC.h/2+.6},rimY=OP.baseY+OP.outer.top-1.5;
 let scrList:T.Mesh[]|null=null,scrOn=false,sx=1e9,sy=1e9,sz=1e9,spx=1e9,spy=1e9,spz=1e9;const scrHid=new Map<T.Mesh,boolean>();let scrLogo:T.BufferGeometry|null=null;
 /* round3-finish2: the frame's island chunk is cached (merged meshes never change); the picture + score twins and the back-logo mesh are
    looked up on EVERY switch (they are built later: a cached list missed them, so the picture stayed and the back logo floated) */
 const scrMeshes=()=>{if(!scrList){const out:T.Mesh[]=[],at=new T.Vector3(NB.x,(NB.y0+NB.y1)/2,NB.z);
   for(const m of meshes){if(!m.geometry||m.name===S2_BACK_LOGOS)continue;if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();bb.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);if(bb.containsPoint(at)&&bb.max.x-bb.min.x<120)out.push(m);}scrList=out;}
  const out=scrList.slice();let root:T.Object3D|null=meshes[0]??null;while(root&&root.parent)root=root.parent;scrLogo=null;
  root?.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh)return;if(S2_SCREEN_N_NAMES.includes(m.name))out.push(m);else if(m.name===S2_BACK_LOGOS)scrLogo=m.geometry;});return out;};
 /* CAM-P0k (audit 2 M1, the phone's floating north screen): every hide list here saves the mesh's visibility to give it back. The screen
    list hid its frame chunk (-6:-3) while the inside trim / corridor list then saved that transient 'hidden' as the mesh's own state:
    screen off gave it back, the trim's later restore hid it again, for good. A list now saves the TRUE state (what the other holder will
    give back) and gives back only what no other list still holds (pure ordering pinned by tests/camviews-core.cjs 23a). */
 const held=(m:T.Mesh)=>was.has(m)||occHid.has(m)||corHid.has(m)||inHid.has(m);
 const scrStep=()=>{const c=S2_CAM;if(Math.abs(c.x-sx)+Math.abs(c.y-sy)+Math.abs(c.z-sz)+Math.abs(c.px-spx)+Math.abs(c.py-spy)+Math.abs(c.pz-spz)<.5)return;sx=c.x;sy=c.y;sz=c.z;spx=c.px;spy=c.py;spz=c.pz;
  const on=s2ScreenHides(c.px,c.py,c.pz,c.x,c.y,c.z,NB,rimY);if(on===scrOn)return;scrOn=on;
  /* frame + picture + score + the NORTH back logo (the second quad: its first 6 vertices are the south back's) go and come back together */
  if(on){for(const m of scrMeshes()){scrHid.set(m,m.visible||held(m));m.visible=false;}(scrLogo as T.BufferGeometry|null)?.setDrawRange(0,6);}
  else{for(const [m,v] of scrHid)m.visible=v&&!held(m);scrHid.clear();(scrLogo as T.BufferGeometry|null)?.setDrawRange(0,Infinity);scrLogo=null;}s2F1.screen=on?1:0;};
 const occStep=()=>{const c=S2_CAM;if(Math.abs(c.x-ox)+Math.abs(c.y-oy)+Math.abs(c.z-oz)<1)return;ox=c.x;oy=c.y;oz=c.z;if(!occ)occ=occList();
  for(const o of occ){if(corHid.has(o.m)||inHid.has(o.m))continue;const hide=s2WallHides(c.x,c.y,c.z,o.b,ops,foot,horizon,inWall);
   if(hide){if(!occHid.has(o.m)&&o.m.visible){o.m.visible=false;occHid.add(o.m);}}else if(occHid.delete(o.m))o.m.visible=!scrHid.has(o.m);}
  s2F1.occ=occHid.size;};
 const sight=s2SightTrim(meshes,{ops,foot,horizon,inWall,busy:m=>was.has(m)||occHid.has(m)||corHid.has(m)||inHid.has(m)||scrHid.has(m)});/* X4 N2 (hook) */
 return ()=>{scrStep();const inside=stadium2Inside();if(!inside){inOff();corOff();corSig=-1;sight.off();}if(!inside&&occHid.size)occOff();if(inside!==hid){hid=inside;
   if(inside){was.clear();for(const m of far){was.set(m,m.visible);m.visible=false;}s2F1.hidden=far.length;for(const m of extras())if(!was.has(m)){was.set(m,m.visible);m.visible=false;s2F1.extra++;}}
   else{for(const [m,on] of was)m.visible=on;was.clear();s2F1.hidden=0;s2F1.extra=0;s2F1.restored++;restore();}}
  if(inside){inStep();corStep();occStep();sight.step();s2F1.inside++;for(const k of ['trains','sharks','mantas','whaleShark','traffic','openSea','pondLife','orchard'])s2Skip(k);/* stadium-join: Town skips the last four on the same view (stadium2Gate stadiumView) */}return inside;};}

/** stadium-shape (owner Dec 11: "the stores / virtual shops should be here and not in the plaza"): the two shop fronts' bodies in the
 *  east facade's bays (storeFronts.ts storeFrontBoxes(): ~0.95 m out from the bay back; tests/stadium2-stores.cjs pins them): solid. */
export const S2_STORE_BOXES:readonly {x:number;z:number;w:number;d:number}[]=[{x:-206.005,z:-87.5,w:.95,d:25.9},{x:-206.005,z:-19.5,w:.95,d:25.9}];
/** R12a + gate thresholds (stadium-S1b; lazy): inside the new bowl or within S2_THRESHOLD_M m outside its walls -> the Main Entrance plaza. */
export const S2_THRESHOLD_M=2;
/** x1-phone-flow (B4): the stadium world (this far from the bowl's centre: the road's east end is 181 m) saves only spots whose resume set
 *  is verified in Cache Storage (stadium2Area.ts s2ResumeGuard); elsewhere the island's rule is untouched. */
export const S2_RESUME_WORLD_R=S2_WORLD_R;/* 230 m (x6: one number for the saver guard and the world resume) */
export function s2SpotGuard<P extends {x:number;z:number;yaw:number}>(p:P):P{const g=s2SpotGuard0(p);return Math.hypot(p.x-S2_STADIUM.x,p.z-S2_STADIUM.z)<S2_RESUME_WORLD_R?s2ResumeGuard(g,S2_ARRIVAL):g;}
function s2SpotGuard0<P extends {x:number;z:number;yaw:number}>(p:P):P{const S=S2_STADIUM;// the same object when it is fine (S1c: lastSpot keeps no copy logic)
 void S;if(inS2Bowl(p.x,p.z,-S2_THRESHOLD_M))/* stadium-shape: the rounded wall */return {...p,x:S2_ARRIVAL.x,z:S2_ARRIVAL.z,yaw:S2_ARRIVAL.yaw};
 /* stadium-shuttle: a quit on the Stadium Shuttle's bed (outside the plaza, where it is flush paving) resumes on the footpath beside it */
 const h=shuttleNearest(p.x,p.z,1.9);if(h&&(h.s<SHUTTLE_PLAZA_S.s0||h.s>SHUTTLE_PLAZA_S.s1)){const f=shuttleSide(h.s,6.5);return {...p,x:f.x,z:f.z};}return p;}
/** F8 warm steps: the map asks for all (behind the pill); otherwise one a frame within S2_PREP_RADIUS m. Beacon `s2p:<why> <done>/<total>`. */
export const S2_PREP_RADIUS=300;
/** stadium-fix7: the concourse's sign atlas warm (set when the concourse mounts; null once done). */
let ccPrep:((R:T.WebGLRenderer,C:T.Camera,S:T.Scene)=>boolean)|null=null;
export function s2Hooks(m:Stadium2Mount){let all:string|null=null;
 if(typeof window!=='undefined')(window as unknown as {__s2probe?:unknown}).__s2probe={view:()=>m.view(),f1:s2F1,prep:()=>m.prepareCount()};// headless probes (switch on only)
 return {view:m.view,/* stadium-skybox: the VIP armchairs = the sit system's seats with the switch on (stadiumSeats.ts nearestSeat) */seat:s2SkyboxSeat,prepAsk:(why:string)=>{all=why;},
  prepTick:(r:unknown,c:unknown,sc:unknown,px:number,pz:number,beacon?:(s:string)=>void)=>{if(m.pending?.()){if(all)m.hurry?.(all);return;}/* week-W2 O1: not built yet: the idle slices / the approach build it. w2b: an ask (map, train) hurries the slices (larger budgets), it no longer builds it all in one frame; `all` stays set: the warm steps follow once it is built */const cx=S2_STADIUM.x,cz=S2_STADIUM.z;if(ccPrep&&Math.hypot(px-cx,pz-cz)<S2_PREP_RADIUS&&ccPrep(r as T.WebGLRenderer,c as T.Camera,sc as T.Scene))ccPrep=null;/* stadium-fix7: first sight of the ring was an atlas upload + a program link on the iPhone profile *//* stadium-merge2: the centre is ours (Town passes none: first-frame JS) */const n=m.prepareCount();if(n.done>=n.total){all=null;return;}
   if(!all&&Math.hypot(px-cx,pz-cz)>=S2_PREP_RADIUS)return;const why=all??'near',R=r as T.WebGLRenderer,C=c as T.Camera,S=sc as T.Scene;
   if(all==='map'){while(!m.prepareStep(R,C,S)){/* all now, behind the travel pill */}all=null;}else m.prepareStep(R,C,S);/* stadium-join: the land's train approach ('land-outside') is paced: one step a frame until done */const d=m.prepareCount();if(d.done>=d.total)beacon?.('s2p:'+why+' '+d.done+'/'+d.total);}};}


/** stadium-S1c (moved out of world.ts: first-frame JS budget). The old builder ran with marks; take its pieces out again except the
 *  PITCH-LEVEL ones between `keep0` / `keep1` marks (pitch, markings, goals + nets, boards, the screen without posts, dugouts: the new
 *  bowl's stand lines are the old ones, 40 / 57.5 m from the centre) and the MLS GO Stadium gate sign (it moves onto the new facade).
 *  `at`: [children, obstacles, walk surfaces, surface areas] counts before the stadium, after it (+ elevation), before its lights;
 *  `keep`: the same counts at each mark (pairs). Then the old rails, canopies, roofs and lamps are dropped. */
/** stadium-shape2 (owner pictures: the markings barely read from the stands / the air): the kept pitch's white lines (stadiumWorld.ts:
 *  0.12 m boxes 8 mm thick at y -0.026, the 0.12 m rings / arcs and the spots at y -0.022) are widened to S2_LINE m and lifted 8 mm
 *  (22 mm over the mown stripes: no depth fight from a high camera). Geometry only, baked with the switch-on island: 0 draws / programs. */
export const S2_LINE=.3;const LINE_WHITE=new T.Color('#f4f1e6');
function s2PitchLine(m:T.Mesh){if(!m||!m.isMesh||!m.geometry)return;const g0=m.geometry;if(!g0.boundingBox)g0.computeBoundingBox();const b=g0.boundingBox!,sx=b.max.x-b.min.x,sy=b.max.y-b.min.y,sz=b.max.z-b.min.z,y=m.position.y,lift=.008;
 const mc=(m.material as T.MeshStandardMaterial)?.color,white=!!mc&&mc.getHexString()===LINE_WHITE.getHexString();void y;
 const box=white&&Math.abs(sy-.008)<.002&&Math.min(sx,sz)<.15,flat=white&&sy<.002;if(!box&&!flat)return;
 const g=g0.clone();m.geometry=g;const p=g.getAttribute('position') as T.BufferAttribute;
 if(box){const k=S2_LINE/Math.min(sx,sz),cx=(b.max.x+b.min.x)/2,cz=(b.max.z+b.min.z)/2;for(let i=0;i<p.count;i++){if(sx<sz)p.setX(i,cx+(p.getX(i)-cx)*k);else p.setZ(i,cz+(p.getZ(i)-cz)*k);p.setY(i,p.getY(i)+lift);}}
 else{let r0=Infinity,r1=0;for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getZ(i));r0=Math.min(r0,r);r1=Math.max(r1,r);}const w=(S2_LINE-(r1-r0))/2;
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z);let nr=r;if(r1-r0<.2&&r0>.5)nr=r<(r0+r1)/2?r-w:r+w;else if(r0<.01&&r1<.2)nr=r*1.6;const f=r>1e-6?nr/r:1;p.setXYZ(i,x*f,p.getY(i)+lift,z*f);}}
 g.computeBoundingBox();g.computeBoundingSphere();if(m.parent){const u=m.parent.userData as {s2Lines?:number};u.s2Lines=(u.s2Lines??0)+1;}/* tests/stadium2-pitch.cjs */}
export function s2Cut(town:T.Object3D,[obstacles,walkSurfaces,surfaceAreas]:unknown[][],at:number[][],keep:number[][],gateSign:unknown,drop:unknown[][],lamps:T.Object3D){
 town.userData.s2Cut=true;// world.ts's bridge step drops the old bowl's pocket boxes when this ran (layout.ts s2Bridges)
 const [c0,o0,w0,a0]=at[0],[c1,o1,w1,a1]=at[1],[c2,o2]=at[2];
 const kept=(f:number,i:number)=>{for(let j=0;j+1<keep.length;j+=2)if(i>=keep[j][f]&&i<keep[j+1][f])return true;return false;};
 for(const [x0,x1] of [[c2,town.children.length],[c0,c1]]){const kids=town.children.slice(x0,x1);
  kids.forEach((c,k)=>{if((c as T.Mesh).material!==gateSign&&!(x0===c0&&kept(0,x0+k)))town.remove(c);else if(x0===c0)s2PitchLine(c as T.Mesh);});}
 const cut=(arr:unknown[],i0:number,i1:number,f:number)=>{for(let i=i1-1;i>=i0;i--)if(!kept(f,i))arr.splice(i,1);};
 obstacles.splice(o2,obstacles.length-o2);cut(obstacles,o0,o1,1);cut(walkSurfaces,w0,w1,2);cut(surfaceAreas,a0,a1,3);
 for(const a of drop)a.length=0;lamps.visible=false;// the old rails, roof canopies and roofs; the old lamps
 /* stadium-decks: the new bowl's walking route up (layout.ts s2Decks): the stairs' treads + landings are walk surfaces AND obstacles (the
    island's stair mechanism), the floors over walkable ground (mid concourse, vomitories, aisle) canopies, the parapets / walls / stair sides
    height-banded rails. Into the same lists the old bowl's went (baked with the switch-on island; prebuiltData restores them). */
 const K=s2Decks(),up=stadiumUp();/* ?shore=1: floors and rails go up with the island's lists afterwards (world.ts raiseRecords), the canopies' list does not */for(const q of K.surfaces){const height=q.height-up,o=q.stepAccess?{x:q.x,z:q.z,w:q.w,d:q.d,height,stepAccess:true}:{x:q.x,z:q.z,w:q.w,d:q.d,height};walkSurfaces.push(o);obstacles.push(o);}
 if(drop[0])for(const r of K.rails)drop[0].push({x:r.x,z:r.z,w:r.w,d:r.d,floor:r.floor-up,top:r.top-up});if(drop[1])for(const c of K.canopies)drop[1].push({x:c.x,z:c.z,w:c.w,d:c.d,height:c.height,overhead:true});}

type RoofFadeLike={roofs:unknown;update:(dt:number,px:number,py:number,pz:number,cx:number,cy:number,cz:number,reduced:boolean)=>void};
/** stadium-S1c (moved out of world.ts): mount the new bowl after the batch pass: its meshes on the island's shared paint (no new
 *  program), shown and hidden with the west region through the old roofs' list (emptied by s2Cut), its camera drop-out run with the
 *  roof fade's call (Town.tsx), its colliders joined before Town builds its grids; then the bridges (stadium2Lazy), the R12a spot guard,
 *  the flight rules, the cast parking and the R11 / M8 beacons. Only on the device build (prebuiltPath.ts: the switch takes it). */
export const S2_TURF_NIGHT=r2(S2N.turfMid-.2);/* N1 night: the fallback flat emissive (+ the .2 fill = turfMid; the S2 shader branch grades it instead; was .8) *//* POLISH2 P2 (audit A10 / H3: the pitch was the darkest thing from the air at night): the brightest surface in the bowl at night (was .55); the same uniform, no light */
/** week-W2 O1 (WEEK-AUDIT-DEC14 O1: the bowl's mount ran BEFORE the first frame: 547-562 ms between the `w:comic-glow` and `w:return`
 *  beacons on the iPhone profile, 4 ms with the stadium off). A start farther than S2_DEFER_FAR_M m from the bowl's outer wall (the town
 *  square: ~308 m) gets the colliders, hooks, spot guard, flight rules, stands and interior camera at once (cheap: first-frame readers),
 *  and the MESHES (bowl, labels, fascia, concourse, the logo's backs, night paint) after the first live frame: idle slices of at most
 *  S2_SLICE_MS ms, one a frame, in a task after the frame (setTimeout), from S2_DEFER_WAIT_MS ms after it. The rest is built AT ONCE, in
 *  the frame, before it is drawn (no pop-in, no hole, colliders already there) when the player or the camera comes within
 *  S2_MOUNT_NOW_M m of the wall (foot, flight, any teleport), the map travels there or a train heads there (the land's prepare ask).
 *  A near start, a resume inside / on the plaza (s2SpotGuard puts it on the plaza), a `from=` return, the bake and Node: today's path.
 *  `S2_DEFER=false` turns it off alone. Beacons: `s2:defer <m>` (deferred at build), `s2:mounted <n> draws[ late <why> <slices>]`. */
/** night-B (Dec 15): OFF: the deferred mount left one indivisible ~0.31 s s2Parts task ~0.5 s after control (NIGHT-A.md); the bowl mounts
 *  in the load as on live until s2Parts is sliced (<= 50 ms pieces). O1b / O2 / O3 / O5 stay on. */
export const S2_DEFER=true;
export const S2_DEFER_FAR_M=200;
export const S2_MOUNT_NOW_M=150;
export const S2_DEFER_WAIT_MS=1200;
export const S2_SLICE_MS=8;
/** w2b (Dec 15): the deferred build is sliced all through (parts.ts / corners.ts / standsParts.ts / dress.ts / entrances.ts generators:
 *  NIGHT-A's indivisible 307-319 ms s2Parts task is gone; the longest step left is ~6 ms in Node, ~15 ms on the iPhone profile) and driven
 *  by a timer as well as the frame: (a) after each frame, from S2_DEFER_WAIT_MS, one slice of S2_SLICE_MS (it stops BEFORE a step that would
 *  pass the budget: the next step is predicted by the last one); (b) under a cover (no frame for S2_COVER_GAP_MS: the map / settings / a quiz
 *  sleep Town's loop: Town.tsx `paused` -> cancelAnimationFrame) the build goes on at once in back-to-back 2 x S2_SLICE_MS slices (the
 *  player is not moving; the map stays responsive between them); never while the tab is hidden (it waits for visibilitychange);
 *  (c) a map ask for the stadium (Town go() -> prepAsk('map')) takes S2_COVER_SLICE_MS slices (the travel's pill / hold; whatever is left at
 *  arrival is the 'near' finish, normally nothing); a train ask 3 x S2_SLICE_MS; (d) an approach (any mode) sizes each frame's slice to the
 *  time left before S2_MOUNT_NOW_M (s2ApproachBudget, <= S2_COVER_SLICE_MS) and starts before the wait when the idle pace would not make it. */
export const S2_COVER_SLICE_MS=30;
/** w2b: no frame for this long = Town's loop sleeps behind a cover (map, settings): the timer drives the slices */
export const S2_COVER_GAP_MS=250;
/** w2b: the whole deferred build's cost on the iPhone profile (NIGHT-A: the 315 ms s2Parts task + ~250 ms of slices; + margin): the approach
 *  sizing spreads (this - the work done so far) over the frames left */
export const S2_BUILD_EST_MS=700;
/** week-W2 O1b: on the pre-built path the island's obstacles are the bake's (prebuiltData applyWorldData 'final' rewrites the WHOLE list,
 *  and the switch-on bake pushed the bowl's 419 colliders + the two store boxes: checked against comics2-d4d21eebce gameplay.json, 0
 *  missing): computing them again (~150 ms in Node) only to be overwritten is skipped. The device build / the bake: pushed as before. */
export const S2_BAKED_COLLIDERS=true;
/** week-W2 O5 (WEEK-AUDIT-DEC14 O3: 52 textures at the square before a visit, 78-86 after; measured on the published build, week-w2/tex.cjs:
 *  of the scene's textures a visit adds the store fronts' 1024 x 1024 atlas, the concourse sign atlas and the two screen-back feeds;
 *  ~22 more are GPU textures no object holds any more (region packs / the globe: not this chunk's). The store fronts and the concourse
 *  (drawn only in the ground ring / at the facade bays) are let go when the PLAYER is farther than S2_RELEASE_M m from the outer wall
 *  (the globe's own drop distance, GLOBE_MOUNT.drop) and built again (a task after the frame) within S2_RELEASE_M - S2_RELEASE_HYST m;
 *  the bowl, its labels and everything visible from afar stay. `S2_RELEASE=false` = kept for the page, as before. */
export const S2_RELEASE=true;
export const S2_RELEASE_M=260;
export const S2_RELEASE_HYST=30;
/** O5 counters (headless probes): concourse / store fronts let go and made again */
export const s2Rel={cc:0,ccBack:0,stores:0,storesBack:0};
/** O5: one held thing by the player's distance to the wall: let go past `far`, made again (in `later`: a task after the frame) under
 *  `near`; never two makes in flight, never a drop of nothing. PURE (tests/stadium2-w2.cjs drives it over simulated visits). */
export function s2Keeper(has:()=>boolean,make:()=>void,drop:()=>void,far=S2_RELEASE_M,near=S2_RELEASE_M-S2_RELEASE_HYST){let ask=false;
 return (d:number,later:(f:()=>void)=>void)=>{if(has()){if(d>far)drop();}else if(!ask&&d<near){ask=true;later(()=>{ask=false;if(!has())make();});}};}
/** test seams (Node only): the view the trim reads, the camera it reads */
export const _s2Test={setView:(f:()=>StadiumView)=>{viewNow=f;},cam:S2_CAM};
/** Plan distance (m) from (x, z) to the bowl's outer footprint box (0 inside it). */
export function s2WallDist(x:number,z:number):number{const c=S2_STADIUM;return Math.hypot(Math.max(Math.abs(x-c.x)-c.bowlW/2,0),Math.max(Math.abs(z-c.z)-c.bowlL/2,0));}
/** O1: defer the meshes? (start = the decided start point, lastSpot.ts startPointNow; a `from=` return starts where it says: not deferred) */
export function s2DeferWanted(start:{x:number;z:number}|null,search:string,browser:boolean):boolean{return S2_DEFER&&browser&&!!start&&!/[?&]from=/.test(search)&&s2WallDist(start.x,start.z)>S2_DEFER_FAR_M;}
/** O1: runs a generator in time-boxed slices (`slice`: until S2_SLICE_MS has passed; `finish`: to the end). PURE: Node tests drive it.
 *  w2b: `slice(b)` takes a budget and stops BEFORE a step the last step's cost says would pass it (so a slice passes b only by one step longer
 *  than the one before it); one clock read a step; `work` = ms spent in slices so far (the approach sizing reads it). */
export function s2Slicer(steps:Generator<unknown,unknown,unknown>,now:()=>number=()=>performance.now(),budget=S2_SLICE_MS){let done=false,slices=0,longest=0,work=0,last=0;
 const run=(b:number)=>{if(done)return true;const t0=now();let t=t0;for(;;){const r=steps.next(),t1=now();last=t1-t;t=t1;if(r.done){done=true;break;}if(t1-t0+last>b)break;}
  const d=t-t0;slices++;work+=d;longest=Math.max(longest,d);return done;};
 return {slice:(b=budget)=>run(b),finish:()=>run(Infinity),get done(){return done;},stats:()=>({slices,longest,work})};}
/** w2b (3) THE APPROACH: the slice budget a frame for a player / camera closing on the wall at v m/s from d m, frames of f ms, `done` ms of
 *  work already spent and `since` ms since the first frame: the work left (S2_BUILD_EST_MS - done) spread over the frames left before
 *  S2_MOUNT_NOW_M with a x1.5 margin, never under S2_SLICE_MS nor over S2_COVER_SLICE_MS (jetpack dashes: 128 m/s); `urgent` = the plain idle pace (S2_SLICE_MS a frame
 *  from S2_DEFER_WAIT_MS) would not finish in time: start now. PURE (tests/stadium2-w2b.cjs). */
/** `pace` (calm-start): what the idle pace really is: ms still to wait, ms a frame (also the smallest slice then: a flight from the square has 400 pictures left, 8 ms in each of them was felt). */
export function s2ApproachBudget(d:number,v:number,f:number,done:number,since:number,pace?:{wait:number;ms:number}):{budget:number;urgent:boolean}{
 const left=Math.max(0,S2_BUILD_EST_MS-done,pace?Math.max(S2_BUILD_EST_MS*.25,done*.3):0/* with the conductor: a phone slower than the estimate is still building when the estimate is used up: stay in a hurry */);if(!left||!(v>.5))return {budget:S2_SLICE_MS,urgent:false};
 const tLeft=Math.max(0,(d-S2_MOUNT_NOW_M)/v*1000),frames=Math.max(1,tLeft/Math.max(f,1)),idle=pace?pace.wait+left/pace.ms*f:Math.max(0,S2_DEFER_WAIT_MS-since)+left/S2_SLICE_MS*f;
 return {budget:Math.min(S2_COVER_SLICE_MS,Math.max(pace?.ms??S2_SLICE_MS,left/frames*1.5)),urgent:idle*1.5>tLeft};}
/** calm-start (Dec 26 2026, lib/conductor.ts): the island's conductor hands out the slices: the build waits the first seconds after control, then takes small turns in calm pictures. On a phone the bowl was built from
 *  1.2 s after the first picture at 8 to 24 ms a frame: every frame of the first five seconds was 50 ms. What is needed now still comes at once: the map's ask, a sleeping island, a flight that would arrive first. */
export type S2Turns={/** ms of the first quiet seconds still to go */hold:()=>number;turn:(name:string,o:{rank:number;now:()=>number})=>Promise<number>};
/** w2b: the clock / timers / page visibility the slice driver uses (the browser's; fakes in tests/stadium2-w2b.cjs) */
export type S2Clock={now:()=>number;setTimeout:(f:()=>void,ms:number)=>unknown;clearTimeout:(h:unknown)=>void;hidden:()=>boolean;onShow:(f:()=>void)=>void};
export const S2_BROWSER_CLOCK:S2Clock={now:()=>performance.now(),setTimeout:(f,ms)=>setTimeout(f,ms),clearTimeout:h=>clearTimeout(h as ReturnType<typeof setTimeout>),
 hidden:()=>typeof document!=='undefined'&&document.visibilityState==='hidden',
 onShow:f=>{const w=()=>{if(document.visibilityState==='hidden')return;document.removeEventListener('visibilitychange',w);f();};document.addEventListener('visibilitychange',w);}};
/** w2b: drives a deferred build's slicer (S2_COVER_SLICE_MS doc). `frame(d)` = Town's frame (the roof update) with the player's / camera's
 *  nearest wall distance: true = within S2_MOUNT_NOW_M: the caller finishes it in this frame. `hurry(why)` = a map / train ask. One timer at a
 *  time (`kick`: 0 = a task after this frame, > 0 = the cover watchdog). `why()` = the mode that ran the last slice (the mounted beacon).
 *  PURE apart from the clock it is given (Node tests drive it with a fake one). */
export function s2SliceDriver(run:ReturnType<typeof s2Slicer>,C:S2Clock,turns?:S2Turns|null){
 let first=-1,lastFrame=-1,tmr:unknown=null,soon=false,ask='',budget=S2_SLICE_MS,urgent=false,dPrev=-1,vEma=0,fEma=33,onVis=false,why='idle';
 const kick=(ms:number)=>{if(run.done)return;if(tmr!==null){if(soon||ms>0)return;C.clearTimeout(tmr);}soon=ms===0;tmr=C.setTimeout(tick,ms);};
 const tick=()=>{tmr=null;soon=false;if(run.done)return;
  if(C.hidden()){/* heat: nothing while the tab is hidden; on again when shown */if(!onVis){onVis=true;C.onShow(()=>{onVis=false;kick(0);});}return;}
  const t=C.now(),cover=lastFrame>=0&&t-lastFrame>S2_COVER_GAP_MS;
  if(ask==='map'){why='map';run.slice(S2_COVER_SLICE_MS);}else if(cover){why='cover';run.slice(2*S2_SLICE_MS);}
  else if(ask){why='ask';run.slice(3*S2_SLICE_MS);}else if(urgent||t-first>=S2_DEFER_WAIT_MS){if(urgent)why='approach';run.slice(budget);}
  if(!run.done)kick(cover?0:S2_COVER_GAP_MS);};
 const need=()=>ask==='map'?S2_COVER_SLICE_MS:lastFrame>=0&&C.now()-lastFrame>S2_COVER_GAP_MS?2*S2_SLICE_MS:urgent?budget:0;
 const inTurns=async()=>{while(!run.done){const ms=await turns!.turn('stadium',{rank:ask?2:3,now:need});if(ms<0||run.done)return;why=!need()?ask||'idle':ask==='map'?'map':C.now()-lastFrame>S2_COVER_GAP_MS?'cover':'approach';run.slice(ms);}};
 return {why:()=>why,/** metres to the wall in the last frame (-1 = none yet) */dist:()=>dPrev,
  frame(d:number):boolean{if(run.done)return false;if(d<S2_MOUNT_NOW_M){why='near';return true;}
   const t=C.now();if(first<0){first=t;if(turns)void inTurns();else kick(S2_COVER_GAP_MS);/* the watchdog: a cover in the first second still builds */}
   if(lastFrame>=0){const dt=t-lastFrame;if(dt>0&&dt<S2_COVER_GAP_MS){fEma+=(dt-fEma)*.2;if(dPrev>=0){const dd=dPrev-d;vEma=Math.abs(dd)>40?0/* a teleport */:vEma+(dd/(dt/1000)-vEma)*.5;}}}lastFrame=t;dPrev=d;
   const a=s2ApproachBudget(d,vEma,fEma,run.stats().work,t-first,turns?{wait:turns.hold(),ms:S2_SLICE_MS/2}:undefined);budget=a.budget;urgent=a.urgent;
   if(!turns&&(urgent||ask||t-first>=S2_DEFER_WAIT_MS))kick(0);return false;},
  hurry(w:string){if(run.done)return;if(ask!=='map')ask=w==='map'?'map':'ask';if(!turns)kick(0);},
  /** test seam: the driver's state */state:()=>({first,lastFrame,ask,budget,urgent,v:vEma,f:fEma,pending:tmr!==null,soon})};}
export function s2World(town:T.Object3D,paint0:T.Material|undefined|{values:()=>IterableIterator<T.Material>},textures:T.Texture[],materials:T.Material[],gateSign:unknown,
 roofs:RoofFadeLike,obstacles:{x:number;z:number;w:number;d:number}[],beacon:(s:string)=>void,baked?:unknown){
 /* week-W2: world.ts hands its paint map (the first value = the shared paint) and the baked data (bytes moved out of first-load JS) */
 const paint=paint0&&!(paint0 as T.Material).isMaterial?[...(paint0 as {values:()=>IterableIterator<T.Material>}).values()][0]:paint0 as T.Material|undefined;
 if(!paint)return;
 // stadium-fix1: the old gate sign stops drawing wherever it is: a town child (device build) leaves the town; a baked chunk on the
 // pre-built path (a top-level `island-chunk-*` on the same material, at the old arch inside the new east stand) draws nothing.
 const sign=(gateSign as T.Material|null)??null;
 if(sign)for(const root of [town,...(town.parent?[town.parent]:[])])for(const c of [...root.children]){const k=c as T.Mesh;if(!k.isMesh||k.material!==sign)continue;
  if(root===town){town.remove(k);k.geometry.dispose();}else{k.geometry.setDrawRange(0,0);k.scale.setScalar(0);k.updateMatrix();k.updateMatrixWorld(true);/* region / LOD passes set visible, never scale */}}
 if(!(S2_BAKED_COLLIDERS&&baked)){for(const c of s2Colliders())obstacles.push({x:c.x,z:c.z,w:c.w,d:c.d});for(const b of S2_STORE_BOXES)obstacles.push({...b});}
 let real:Stadium2Mount|null=null,cc:ReturnType<typeof mountConcourse>|null=null,nightStep=()=>{},nightReset=()=>{},why='',deferredNow=false;const fns=new Set<(v:StadiumView)=>void>();
 /* the meshes: the old s2World's body, in order, with yields between the pieces */
 const heavy=function*():Generator<void,void,unknown>{
  const m=yield* mountStadium2__steps({paintMaterial:paint,platform:false/* stadium-join: the real terrace carries the bowl (&s1_platform removed) */,textures,materials,gateSign:sign});
  const all=[...m.meshes,...(m.labels?[m.labels]:[]),...(m.fascia?[m.fascia]:[])];for(const x of all)town.add(x);(roofs.roofs as T.Object3D[]).push(...all);
  {const shade=s2CastShade(paint);town.add(shade);addShadowOnly(shade);}/* the bowl's shadow outside (castShade.ts): the meshes above cast none */yield;
  /* calm-start: too far for the ring (it would be let go in the very next frame, ccKeep below): made on the way there */if(!(turns&&S2_RELEASE&&drv.dist()>S2_RELEASE_M))cc=yield* mountConcourse__steps({town,paint,labels:m.labels,withBand});yield;/* w2b: sliced (concourse.ts) */
 /* round3-merge (a, R2): the centre logo's picture on the pre-built path + both screen backs' MLS GO art (pitchLogo.ts: one mesh, +0 draws).
    Its program (Lambert + map + emissive map, blended) is the image path's own; the pre-built path had none: compiled here in the paced
    prepare (before the bowl is first seen), not on first sight. */
 let logo:T.Mesh|null=null;for(const r of [town,...(town.parent?[town.parent]:[])])if(!logo)r.traverse(o=>{if(!logo&&o.name==='stadium-pitch-logo'&&(o as T.Mesh).isMesh)logo=o as T.Mesh;});
 yield;/* w2b: the scene walk and the logo's art in two slices */beacon('s2:logo '+(logo?s2PitchLogoAndBacks(T,(logo as T.Mesh).parent??town):'none'));let logoWarm=false,ccDone=false,logoWait=0;
 ccPrep=(R,C,S)=>{const lm=logo as T.Mesh|null,mt=lm?.material as T.MeshLambertMaterial|undefined;if(!logoWarm&&lm&&mt?.map&&lm.visible){logoWarm=true;try{R.initTexture(mt.map);R.compile(lm,C,S);}catch{/* only a missed warm */}}if(!ccDone)ccDone=!cc||cc.prep(R,C,S);return ccDone&&(logoWarm||!lm||++logoWait>600/* no picture: stop asking */);};/* stadium-fix7: the paced prepare uploads its atlas before the ring is first seen *//* stadium-concourse: drawn only while the camera is in the ground ring */
  yield;
 /* stadium-shape2 (night pictures: the pitch read dark from the air): the turf's own material (stadiumWorld.ts, the night fill patch) also
    takes its colour x the night factor x S2_TURF_NIGHT as its emissive (a uniform: same program); set only when the factor changes */
 const turfs:T.MeshStandardMaterial[]=[];for(const root of [town,...(town.parent?[town.parent]:[])])root.traverse(o=>{const k=o as T.Mesh,mt=k.material as T.MeshStandardMaterial;
  if(k.isMesh&&mt&&!Array.isArray(mt)&&mt.isMeshStandardMaterial&&!turfs.includes(mt)&&/\|stadium-night-0\.200-/.test(mt.customProgramCacheKey()))turfs.push(mt);});yield;/* w2b */
 /* N1 night: the pitch's light is the S2 branch of stadiumNight.ts (turfMid in the middle -> turfEdge at the touchline, in the turf's
    own fill patch, S2_PITCH_ON): a turf whose program carries it takes no flat emissive (it would wash the falloff out); one that
    does not (no branch) keeps the flat share at turfMid. The labels (gate names, fascia marks, pitch boards) and the concourse signs
    glow by S2N.label / S2N.ringSign x night (uniforms; set only when the factor changes). */
 const labelMat=(m.labels?.material as T.MeshStandardMaterial|undefined)??null;
 let night=-1;nightReset=()=>{night=-1;};nightStep=()=>{const v=STADIUM_NIGHT.value;if(v===night)return;night=v;
  for(const t of turfs)t.emissive.copy(t.color).multiplyScalar(S2_PITCH_ON?0:v*S2_TURF_NIGHT);
  if(labelMat)labelMat.emissiveIntensity=S2N.label*v;cc?.night(v);};
  real=m;m.onView(v=>{for(const f of fns)f(v);});f1Restore?.();/* the west region's show / hide state applied to the new meshes at once */
  if(deferredNow&&!why)why=drv.why();const mb=()=>beacon('s2:mounted '+m.stats.draws+' draws'+(why?' late '+why+' '+st().slices+' '+Math.round(st().longest)+'ms':''));
  if(deferredNow)setTimeout(mb,0);else mb();/* w2b: deferred = after this (last) slice ends, so its count and longest slice include it *//* w2b: why = idle | cover | map | ask | approach | near | dispose */};
 const deferred=s2DeferWanted(startPointNow(),typeof location!=='undefined'?location.search:'',typeof window!=='undefined'&&typeof setTimeout==='function');
 s2PlazaJointsFrom(PLAZA_JOINTS);const turns=conductor.on?conductor:null,run=s2Slicer(heavy()),st=run.stats,drv=s2SliceDriver(run,S2_BROWSER_CLOCK,turns);/* w2b: the slice driver (frame + timer; S2_COVER_SLICE_MS doc) */
 const finish=(w:string)=>{if(run.done)return;why=w;run.finish();};
 /* O5: the concourse (its sign atlas + meshes) let go far away and made again on the way back (a task after the frame); its warm re-armed */
 /* w2b: the make on the way back is sliced too (it was one ~20 ms Node / ~50 ms phone task at 230 m): mountConcourse__steps, S2_SLICE_MS a
    frame in a task after it; its meshes join the town in its last step; a drop while it runs abandons it (nothing was added) */
 let ccMake:ReturnType<typeof s2Slicer>|null=null;
 const ccK=s2Keeper(()=>!!cc||!!ccMake,()=>{if(!real)return;const lab=real.labels;let mk:ReturnType<typeof s2Slicer>|null=null;mk=s2Slicer((function*(){const c=yield* mountConcourse__steps({town,paint,labels:lab,withBand});
   if(ccMake!==mk){c.dispose();return;}ccMake=null;cc=c;let done=false;ccPrep=(R,C,S)=>done||(done=cc!.prep(R,C,S));nightReset();s2Rel.ccBack++;})());ccMake=mk;
   if(turns)void(async()=>{while(ccMake===mk&&!mk.done){const ms=await turns.turn('concourse',{rank:2,now:()=>S2_SLICE_MS});if(ms<0)return;if(ccMake===mk)mk.slice(ms);}})();/* on the way there: needed now, the same slice a frame as before, but never beside another job's */},
  ()=>{if(ccMake){ccMake=null;return;}const c=cc!;cc=null;ccPrep=null;c.dispose();s2Rel.cc++;beacon('s2:rel cc');}),ccKeep=(d:number)=>ccK(d,f=>{setTimeout(f,0);});
 /* Y7 (owner: "from far away, i should see a faint hologram of the globe"): the World Globe's far view (globe/globeFar.ts: 1 draw, 266
    triangles, +0 programs / textures), made on the game's first frame (the roof hook below: never in a bake or a Node build, never part of
    the town's children), independent of the deferred bowl, so it is there on the first frame the plaza is in view */
 let far:GlobeFar|null=null;
 deferredNow=deferred;if(!deferred)run.finish();else beacon('s2:defer '+Math.round(s2WallDist(startPointNow().x,startPointNow().z)));
 /* the handle the rest of the game holds (town.userData.stadium2, the hub, f1Setup's view): the real mount once it exists */
 const h:Stadium2Mount={get meshes(){return real?real.meshes:[];},get labels(){return real?real.labels:null;},get fascia(){return real?real.fascia:null;},get colliders(){return real?real.colliders:s2Colliders();},
  get stats(){return real?real.stats:{triangles:{},near:{},draws:0};},update:(px,py,pz,cx,cy,cz)=>{real?.update(px,py,pz,cx,cy,cz);},hidden:()=>real?real.hidden():[],
  view:()=>real?real.view():'away',onView:fn=>{fns.add(fn);return ()=>{fns.delete(fn);};},pending:()=>!real,
  prepareStep:(r,c,sc)=>{if(!real){h.hurry!('ask');return false;}return real.prepareStep(r,c,sc);},prepareCount:()=>real?real.prepareCount():{done:0,total:1},
  hurry:w=>{drv.hurry(w);},
  dispose(){finish('dispose');real?.dispose();far?.dispose();far=null;}};
 const roofUpdate=roofs.update.bind(roofs);roofs.update=(dt,px,py,pz,cx,cy,cz,reduced)=>{roofUpdate(dt,px,py,pz,cx,cy,cz,reduced);(far??=mountGlobeFar(town.parent??town)).update(cx,cy,cz,STADIUM_NIGHT.value);/* Y7: a distance, a yaw, one opacity */
  if(!real&&!run.done&&drv.frame(Math.min(s2WallDist(px,pz),s2WallDist(cx,cz))))finish('near');/* in this frame, before it is drawn (w2b: normally nothing is left) */
  if(real){real.update(px,py,pz,cx,cy,cz);if(S2_RELEASE)ccKeep(s2WallDist(px,pz));if(ccMake&&!turns)setTimeout(()=>{ccMake?.slice();},0);/* w2b */cc?.update(cx,cy,cz);nightStep();}s2DeckNpcNoShadow(town.parent);/* polish2-merge C-03 */};
 viewNow=h.view;town.userData.stadium2=h;{const k=s2Hooks(h);setStadium2Mounted(k);setStadiumPrepare(v=>k.prepAsk('land-'+v));}S2Land.S2RT.cam=installInteriorView();/* stadium-interior: the camera inside the bowl */setLastSpotGuard(s2SpotGuard);installStadium2Flight();installStands();parkStadium2Cast();
 /* stadium-shuttle2 (Dec 12 2026): the Stadium Shuttle's tram, crossing and riding: its own lazy chunk, hooked onto the S2RT slots just installed */
 if(S2_SHUTTLE_ON/* ROUND4-Q10: off = no bus service: its chunk is never fetched, nothing ticks */&&typeof window!=='undefined')void import('./shuttleRide').then(r=>{r.installShuttle({town,paint,view:h.view});},()=>{/* no tram */});
 // M8: each view change says what the phone holds (<= 32 chars: view + JS heap MB where the browser tells it)
 // MEMORY-RULES R11: `s2v:<view> r<MB> p<packs>` + `s2m:g<geo> t<tex> x<ctx>` at each change and 10 s later (counts only, <= 20 chars)
 const s2Lines=(v:string)=>{const mem=(performance as unknown as {memory?:{usedJSHeapSize:number}}).memory,info=((globalThis as unknown as {__fi2?:{renderer?:T.WebGLRenderer}}).__fi2?.renderer)?.info;
  beacon('s2v:'+(v==='inside'?'in':v==='outside'?'out':v)+' r'+(mem?Math.round(mem.usedJSHeapSize/1048576):'?')+' p?');beacon('s2m:g'+(info?info.memory.geometries:'?')+' t'+(info?info.memory.textures:'?')+' x1');};
 h.onView(v=>{s2Lines(v);setTimeout(()=>{if(h.view()===v)s2Lines(v);},10000);});}

/** stadium-merge2 (Dec 11 2026, first-load JS): Town's ONE store hook (`S2RT.mod.s2Stores`): the two shop fronts (S2 storeFronts) and
 *  their HUD / panel (components/stadium2/StoreHud, its own small chunk, rendered into its own root on the page: Town carries no
 *  `dynamic()` or import for it). dispose() removes both. */
export function s2Stores(o:{scene:T.Object3D;renderer:T.WebGLRenderer;onOpen:()=>void}){let s:StoreFronts|null=null,gone=false,un:(()=>void)|null=null,gl:GlobeMount|null=null,unG:(()=>void)|null=null,glAsk=false,glWait=0;const GM=globeMapMark();
 /* stadium-shoprooms (Dec 11 2026): with Town's room bridge (the in-page rooms are on), each front's "Enter" opens its walk-in shop room
    (lib/rooms/stadium2/shopPlugin.ts); the door is registered only once the player stands at that front (spots = the walk-up point
    in front of each shop's door), so the room is prepared there. No bridge = the item panel as before. */
 const B=typeof window!=='undefined'?s2RoomsBridge():null,plug=B?s2ShopPlugin():null,spots:Record<string,{x:number;front:number}>={};
 if(B&&plug&&!B.plugins.some(p=>p.id===plug.id))B.plugins.push(plug);
 if(B)B.fallback=()=>{const id=lastAsk;if(id)storePanelOpen?.(id);};let lastAsk:string|null=null,storePanelOpen:((id:string)=>void)|null=null,sfAsk=false,sfMount:((m:typeof import('./storeFronts'))=>void)|null=null;
 if(typeof window!=='undefined'){/* the fronts' own small chunk (storeFronts.ts is not loadable by the Node tools that load this file) */
  /* week-W2 O5: with S2_RELEASE the fronts (their 1024 x 1024 atlas) are made on approach and let go far away (update below) */
  sfMount=m=>{if(gone||s)return;s=m.mountStoreFronts({...o,mounts:[...m.contractMounts(),...concourseMounts()],extraOn:()=>CC.on});/* stadium-concourse: + the ring's shop windows and lesson spots */(window as unknown as {__s2?:unknown}).__s2=s;
   for(const f of m.contractMounts()){const th=Math.PI-f.yaw;spots[f.store]={x:+(f.x+f.bay.door.x*Math.cos(th)+m.STORE_FRONT.walk*Math.sin(th)).toFixed(3),front:+(f.z-f.bay.door.x*Math.sin(th)+m.STORE_FRONT.walk*Math.cos(th)).toFixed(3)};}
   storePanelOpen=id=>m.openStorePanel(id);if(B)m.setStoreEnter(id=>{if(!plug||!plug.doors[id])return false;lastAsk=id;B.request(id);return true;});};
  if(!S2_RELEASE)void import('./storeFronts').then(sfMount).catch(()=>{/* no shops */});
  /* perf-dec23b: the two panels' code is asked for a little later, one after the other: on arrival (a jump by map or train) all of the stadium's
     first frames fall together, and four requests in one of them were 17 ms of its stop. The fronts and the globe take longer than this to be made */
  const soon=<T,>(ms:number,f:()=>Promise<T>)=>new Promise<T>((ok,no)=>{setTimeout(()=>{if(!gone)f().then(ok,no);},ms);});
  void soon(150,()=>Promise.all([import('../../../components/stadium2/StoreHud'),import('react'),import('react-dom/client')])).then(([H,R,D])=>{if(gone)return;
   const el=document.createElement('div');el.setAttribute('data-s2-hud','');document.body.appendChild(el);const root=D.createRoot(el);root.render(R.createElement(H.default));
   un=()=>{root.unmount();el.remove();};}).catch(()=>{/* no panel: the fronts still stand */});
  /* plaza-globe (Dec 12 2026): the World Globe on the north plaza (globe/globe.ts: its own chunk) + its kiosk prompt / stats panel
     (components/stadium2/GlobeHud, its own root), loaded with the shops on the way west */
  /* the 3-D globe itself is mounted / let go by distance in update() (GLOBE_MOUNT: its chunk, texture and buffers exist only near it) */
  void soon(300,()=>Promise.all([import('../../../components/stadium2/GlobeHud'),import('react'),import('react-dom/client')])).then(([H,R,D])=>{if(gone)return;
   const el=document.createElement('div');el.setAttribute('data-s2-globe-hud','');document.body.appendChild(el);const root=D.createRoot(el);root.render(R.createElement(H.default));
   unG=()=>{root.unmount();el.remove();};}).catch(()=>{/* no panel: the globe still turns */});}
 return {update:(a:StoreFrontsUpdate)=>{const gd=Math.hypot(a.x-GM.x,a.z-GM.z);
  if(S2_RELEASE&&sfMount){const d=s2WallDist(a.x,a.z),mk=sfMount;if(!s&&!sfAsk&&d<S2_RELEASE_M-S2_RELEASE_HYST){sfAsk=true;void import('./storeFronts').then(m=>{sfAsk=false;if(!s&&s2Rel.stores)s2Rel.storesBack++;mk(m);}).catch(()=>{sfAsk=false;});}
   else if(s&&d>S2_RELEASE_M){s.dispose();s=null;(window as unknown as {__s2?:unknown}).__s2=null;s2Rel.stores++;}}
  const full=globeFull();/* REL-10: the strong tier keeps the real globe mounted from load */
  if(!gl&&!glAsk&&(full||gd<GLOBE_MOUNT.load)&&typeof window!=='undefined'&&++glWait>4/* not in the fronts' first frame */){glAsk=true;void import('./globe/globe').then(m=>{glAsk=false;if(gone)return;gl=m.mountGlobe(o);(window as unknown as {__s2globe?:unknown}).__s2globe=gl;}).catch(()=>{glAsk=false;});}
  else if(gl&&gd>GLOBE_MOUNT.drop&&!full){gl.dispose();gl=null;(window as unknown as {__s2globe?:unknown}).__s2globe=null;}
  const g=gl?gl.update(a):null;if(!s)return g;const r=s.update(a),id=s.near;if(plug&&id&&!plug.doors[id]&&spots[id])plug.doors[id]=spots[id];return g&&(!r||g.distance<r.distance)?g:r;},
  dispose(){gone=true;try{un?.();unG?.();}catch{/* unmounting never stops the dispose */}un=null;unG=null;gl?.dispose();gl=null;s?.dispose();s=null;if(B&&plug){const i=B.plugins.indexOf(plug);if(i>=0)B.plugins.splice(i,1);B.fallback=undefined;}}};}
/** stadium-merge2: the land's residency policy (lib/town/stadium2Area.ts) rides in this chunk; prebuiltIsland.ts hands the deps in. */
export const s2Area=(d:S2AreaDeps)=>installStadium2Area(S2Land,d);
/** stadium-merge2 (first-load JS): world.ts's whole old-bowl cut in one handle: begin (counts), mark (pitch-level keep marks, handed
 *  to stadiumWorld as `mark`), at (after each builder part), cut (s2Cut + the land round the bowl). */
export function s2Begin(town:T.Object3D,lists:unknown[][]){const n=()=>[town.children.length,...lists.map(l=>l.length)],at=[n()],keep:number[][]=[];
 return {mark:()=>{keep.push(n());},at:()=>{at.push(n());},
  *cut(gateSign:unknown,drop:unknown[][],lamps:T.Object3D,o:Omit<Parameters<typeof s2Landscape__steps>[0],'town'|'obstacles'|'surfaceAreas'>){
   s2BkSquareCut(town);s2SandTrails(town);/* Y5 / RC-49 (owner 199 / 197): the Beach Kitchen square stops at the rails, the beach trails die out on the upper beach (bkSquareCut.ts, sandTrails.ts: were first-load world.ts / westPark.ts code) */s2Cut(town,lists,at,keep,gateSign,drop,lamps);yield* s2Landscape__steps({...o,town,obstacles:lists[0],surfaceAreas:lists[2]} as Parameters<typeof s2Landscape__steps>[0]);
   /* stadium-shuttle (stage 1): the Stadium Shuttle's track, stops, crossing scenery and hedges (shuttleBuild.ts; baked, batched) */
   yield;buildShuttle({town,put:o.put,prop:o.prop,obstacles:lists[0] as ShuttleTools['obstacles'],walkSurfaces:lists[1] as ShuttleTools['walkSurfaces'],surfaceAreas:lists[2] as ShuttleTools['surfaceAreas']});}};}
