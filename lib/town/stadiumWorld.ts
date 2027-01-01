import {paceDue,drainSteps} from '../fastload';/* title-smooth: pace yields inside this builder (idle title slices only) */
// West Stadium, phase 2 (Nov 12 2026, docs/stadium/PLAN.md): the stands, pitch, gate, roofs, big screen and floodlight masts,
// built once inside buildTownSteps from the pure layout in stadiumSeats.ts. Replaces phase 1's placeholder bowl.
// Heat: every piece is a plain box / cylinder painted with the shared vertex-colour paint, so the batching pass merges it into the
// island's 50 m chunks (one draw call per chunk and paint, frustum-culled per chunk, all behind world.ts's west region gate). No
// texture, light, material or per-frame work of its own; the sponsor art (2 draws, one atlas) loads later, near the stadium.
// The seats are long strips per row and block (team colours), never a mesh per seat; the stand pieces set skipRoofObstacle so the
// canopy pass skips them (they are walk surfaces already). The two roofs are meshes of their own (they fade while they would hide
// the player: +2 draws, two box tests a frame near the stadium); their slabs join the canopy list directly (landable from the sky).
import * as T from 'three';
import type {Obstacle} from './simulation';
import {tintGroundMesh,applyGroundTint} from '../graphics/groundTint';
import {patchStadiumNight,patchLampGlow,STADIUM_NIGHT_GAIN} from './stadiumNight';
import {shadeHex,STRIPE_LIGHT,STRIPE_DARK,stripedSlabGeometry} from '../graphics/pitchStripes';import {pitchTurf} from '../graphics/comicGround';import {PITCH_GREEN} from './pitchPaint';
import {roofLampAlongs,roofLampPart,noGlow} from './stadiumLights';
import {goalGeometry} from './fields';
import {GOAL_DEPTH} from './goalCollisions';
import {STADIUM_VENUE,STADIUM_PITCH_Y} from './venues';
import {STADIUM,STADIUM2,STADIUM_GATE,PITCH_RING} from './westParkLayout';
import {STADIUM_NAME,MLS_GO_ART,MLS_GO_ASPECT,drawGateSign,brandArt,type BrandArt} from '../stadium/dripfc';
import {segmentHitsBox} from './walkControl';
import {SCREEN_FRAME} from './stadiumFeed';
import {DUGOUTS,GANTRY,GANTRY_CAMERAS as GANTRY_CAMERAS_W,GANTRY_FLOOR as GANTRY_FLOOR_W,PHOTO_SPOTS,TECH_AREAS,photoLens as photoLensW} from './stadiumNpcs';
import {STADIUM_BASE} from './westElevation';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {stadiumComicOn,dressStadiumBowl,comicRoofTruss} from './stadiumComic';
import {untaggedProp,type PropTagger} from '../graphics/propReactions';
import {comicOn} from '../graphics/comicLook';
import {STANDS,ROWS,ROW_DEPTH,CONCOURSE_HEIGHT as CONCOURSE_W,SEAT_DEPTH,SEAT_TOP,TREAD,TREAD_RISE,RAIL_TOP,standGeometry,standBack,standLocal,standRect,standSpans,standWorld,standYaw,boardColliders,stadiumSponsorLayout,MASTS,SCREEN as SCREEN_W,ROOF as ROOF_W,FRONT_FRAME,GATE_ARCH_X,rowHeight as rowHeightW,seatCount,spanSeats,SEAT_PITCH,ROOF_OVERHANG,FRAME_PROUD,roofBox,type Rail,type Surface,type StandDef} from './stadiumSeats';

// Elevation (?elev=1): the BUILD below works in the stadium's own frame (heights above its ground: world.ts `put` stands every piece
// on the west terrace), so the shared WORLD heights (stadiumSeats.ts, stadiumNpcs.ts) come down by the base here. The runtime half
// (createRoofFade) compares with the player's world height and uses the world values.
const B=STADIUM_BASE,CONCOURSE_HEIGHT=CONCOURSE_W-B,ROOF={...ROOF_W,y:ROOF_W.y-B},SCREEN={...SCREEN_W,y:SCREEN_W.y-B},rowHeight=(i:number)=>rowHeightW(i)-B,GANTRY_FLOOR=GANTRY_FLOOR_W-B,
 GANTRY_CAMERAS=GANTRY_CAMERAS_W.map(c=>({...c,y:c.y-B})),photoLens=(p:{x:number;z:number;yaw:number})=>{const l=photoLensW(p);return {...l,y:l.y-B};};
export type StadiumTools={/** stadium-S1b (lag_stadium2): world.ts notes where the pitch-level pieces start / end (kept, the stands are not) */mark?:(k:'keep0'|'keep1')=>void;
 box:(w:number,h:number,d:number,c:string,x:number,y:number,z:number)=>T.Mesh;
 put:(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>T.Mesh;
 cylinder:(r:number,h:number,c:string,x:number,y:number,z:number)=>T.Mesh;
 sign:(text:string,w:number,h:number,x:number,y:number,z:number,bg?:string,ink?:string,rotation?:number)=>T.Mesh;
 obstacles:Obstacle[];walkSurfaces:Surface[];rails:Rail[];surfaceAreas:{kind:string;x:number;z:number;w:number;d:number}[];
 /** Optional (phase 3): adds the goal nets (one LineSegments) to the town; its material joins `materials` for disposal. */
 add?:(o:T.Object3D)=>void;materials?:T.Material[];
 /** Kick-reaction tagging (lib/graphics/propReactions.ts; kick audit Nov 13 2026): corner flags and goal frames. */
 prop?:PropTagger;
};
export type StadiumStats={surfaces:number;rails:number;boxes:number;seatsStrips:number;seats:number};

/** The gate's facade sign (Nov 13 2026): "DRIP FC Stadium" on one line (the club's wordmark, then Stadium), standing on the arch
 *  (top 10.6 m) facing the plaza. 13 × 2.2 m: about 0.9 m letters, readable from the plaza on a phone. */
export const GATE_SIGN_H=3;// Dec 11 2026: 2.2 -> 3 m so the MLS GO mark stands 2.7 m tall (review: ~1.6x)
/** Redraw the sign's own canvas (no new texture or draw) with the wordmark once the small picture has loaded; until then, or if it
 *  fails, the lettered fallback. Browser only: a test tool's sign without a canvas map is left as it is. */
function dressGateSign(mesh:T.Mesh):T.Material{
 const m=mesh.material as T.MeshStandardMaterial,tex=m?.map,canvas=tex?.image as HTMLCanvasElement|undefined;
 // Dec 11 2026 (review: the lit sign paint dulled the green and tinted the white): the sign shows its picture at full colour, day and
 // night: no diffuse, the picture as emissive at 1 (world.ts night signs keep max(base, night glow) = 1). Same material, same program.
 if(tex&&m?.color&&m.emissive){m.color.set('#000000');m.emissive.set('#ffffff');m.emissiveMap=tex;m.emissiveIntensity=1;m.needsUpdate=true;}
 const ctx=canvas&&typeof canvas.getContext==='function'?canvas.getContext('2d'):null;if(!tex||!ctx)return m;
 const paint=(img:BrandArt|null)=>{drawGateSign(ctx,canvas!.width,canvas!.height,img);tex.needsUpdate=true;};
 paint(null);
 if(typeof Image==='undefined')return m;
 brandArt('band',a=>{if(a)paint(a);});/* brand.ts: 'fi' letters the wordmark (no download) */
 return m;
}
/** Drip FC's drop (Nov 13 2026, owner): white paint, semi-transparent, flat in the centre circle (r 8.66 m), ~70% of its diameter,
 *  its top to the north so it reads upright from overhead and its width runs along the halfway line. One quad, one lit
 *  (Lambert) material so at night it darkens with the turf like paint instead of glowing; depthWrite off + polygon offset above the
 *  line paint, so no z-fighting. Self-contained (its own mesh / material here), hidden until the 6 KB picture has loaded. */
// Dec 11 2026 (owner): the MLS GO mark replaces the drop, its own colours, 13.1 x 6.9 m (corners 7.4 m from the spot, inside r 8.66).
//  Drawn down to a 512-wide canvas once (0.7 MB GPU instead of 2.3 MB for the 902 x 476 file).
/* ROUND4-Q2 (audit TD-pitch-whole: the logo looked cut by the halfway line; switch on only): mount.ts s2PitchLine widens the kept lines to
   0.3 m and lifts them 8 mm (tops -0.014), so the logo at -0.019 lay 5 mm under the paint and its polygon offset pulled it through the
   line at some angles. Now one explicit stack, every step >= 15 mm (R2): turf -0.06, stripes -0.045 (were -0.036), logo -0.030, lines
   -0.014: the white halfway line reads OVER the logo, unbroken (Law 1), with no polygon offset. The touchlines run L + 0.3 (= S2_LINE)
   to the widened goal lines' outer edge (a 9 cm notch at each corner); the board backs stand on the ring (-0.085) and cast no live
   shadow (EL-32 saw-tooth). First-load bytes: paid by dropping paceDue yields that followed no work (after function declarations,
   one-line declarations and loops that already yield per step): the build output is the same. */
export const PITCH_LOGO={url:MLS_GO_ART,height:6.9,aspect:MLS_GO_ASPECT,opacity:.92,px:512} as const;
function pitchLogo(y:number,materials?:T.Material[]){
 const g=new T.PlaneGeometry(PITCH_LOGO.height*PITCH_LOGO.aspect,PITCH_LOGO.height);g.rotateX(-Math.PI/2);
 const m=new T.MeshLambertMaterial({color:'#ffffff',transparent:true,opacity:PITCH_LOGO.opacity,depthWrite:false,polygonOffset:!STADIUM2,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 materials?.push(m);
 const mesh=new T.Mesh(g,m);mesh.name='stadium-pitch-logo';mesh.position.set(STADIUM.x,y,STADIUM.z);mesh.visible=false;
 mesh.castShadow=false;mesh.receiveShadow=false;mesh.userData.skipRoofObstacle=true;mesh.userData.ownDraw=true;mesh.matrixAutoUpdate=false;mesh.updateMatrix();
 if(typeof Image==='undefined')return mesh;// tests: no picture, the mesh stays hidden
 brandArt('logo',img=>{if(!img)return;let src=img;try{const cv=document.createElement('canvas');cv.width=PITCH_LOGO.px;cv.height=Math.round(PITCH_LOGO.px/PITCH_LOGO.aspect);const g=cv.getContext('2d');if(g){g.imageSmoothingQuality='high';g.drawImage(img,0,0,cv.width,cv.height);src=cv;}}catch{/* the file as is */}
  const tex=new T.Texture(src as HTMLCanvasElement);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.needsUpdate=true;m.map=tex;/* Dec 11 2026 review: brand colours, not dulled by the turf light: the picture as emissive, no diffuse */m.color.set('#000000');m.emissive.set('#ffffff');m.emissiveMap=tex;m.needsUpdate=true;mesh.visible=true;m.addEventListener('dispose',()=>tex.dispose());});
 return mesh;
}
/** The big screen's two posts (world): radius, and each post's foot (x, z) and top (the frame's underside). */
export const SCREEN_POST={r:.22,inset:1.5} as const;
/** World heights (flight, balls); the build takes the base off. */
export function screenPosts(){const z=STADIUM.z+SCREEN_W.z,top=SCREEN_W.y-SCREEN_FRAME.h/2;
 return [-1,1].map(sx=>({x:STADIUM.x+sx*(SCREEN.w/2-SCREEN_POST.inset),z,top}));}
/** Height above a row of the low seat-back strip's top; the per-seat tops rise from there to 1.13 m. */
const BACK_SPLIT=.92;
const CONCRETE=['#d8cfbd','#cec4af'],TREAD_C='#c2b59c',CONCOURSE_C='#e3d9c3',RAIL_C=comicOn()?'#315b51'/* not the town's lighter iron (groundPaint.ts): the stadium keeps its own paint */:'#315b50',STEEL='#e9e4d6';

export function* buildStadium__steps(t:StadiumTools):Generator<unknown,{stats:StadiumStats;roofFade:RoofFade;roofCanopies:{x:number;z:number;w:number;d:number;height:number;overhead:true}[];gateSign:T.Material;goalNets:{nets:T.LineSegments|null;runs:{start:number;count:number;x:number;z:number}[]}},unknown>{
 const {put,cylinder,sign,obstacles,walkSurfaces,rails,surfaceAreas}=t,S=STADIUM,prop=t.prop??untaggedProp,mark=t.mark||Boolean/* lag_stadium2 marks; Boolean = a no-op */;let boxes=0,strips=0,surfaces=0;const rails0=rails.length;if(paceDue())yield;
 // stadiumPaint: the batching pass (world.ts) gives the piece's paint the stadium night fill (stadiumNight.ts) and keys it to the
 // stadium's own batch; textured or tinted pieces keep their material.
 const skip=(m:T.Mesh)=>{m.userData.skipRoofObstacle=true;m.userData.stadiumPaint=true;boxes++;return m;};
 const box=(w:number,h:number,d:number,c:string,x:number,y:number,z:number)=>skip(t.box(w,h,d,c,x,y,z));
 const rectBox=(r:{x:number;z:number;w:number;d:number},y0:number,y1:number,c:string)=>box(r.w,y1-y0,r.d,c,r.x,(y0+y1)/2,r.z);
 // Comic look (stadiumComic.ts; `&stadium=0` = as shipped): the seats and the bowl's dressing are two painted kits in the stadium's
 // own paint batches (no draw of their own); small dressing, so out of the shadow pass. Nothing a walker or a sitter touches moves.
 const kits=stadiumComicOn()?dressStadiumBowl():null,comicBowl=!!kits;/* no function below may name `kits`: the roof's own would keep 4 MB of them for good */if(paceDue())yield;
 if(kits)for(const [k,name] of [[kits.seats,'seats'],[kits.dress,'dress']] as const){if(paceDue())yield;const m=skip(put(k.geometry,'#ffffff',S.x,0,S.z));m.userData.vertexTint=k.tint;m.userData.comicDress=true;m.userData.comicBowl=name;m.castShadow=false;m.userData.paintNoShadow=true;}if(paceDue())yield;

 for(const s of STANDS){if(paceDue())yield;
  const g=standGeometry(s,0);
  for(const surf of g.surfaces){if(paceDue())yield;walkSurfaces.push(surf);obstacles.push(surf);surfaces++;}
  rails.push(...g.rails);
  // Rows (solid to the ground), aisle treads, concourse, back stairs.
  for(const surf of g.surfaces){if(paceDue())yield;
   const row=Math.round(surf.height/.5-1),colour=surf.height===CONCOURSE_HEIGHT?CONCOURSE_C:surf.stepAccess?TREAD_C:CONCRETE[row%2];
   rectBox(surf,0,surf.height,colour);
  }
  seats(s);
  railings(s,g.rails);
  facade(s);
 }

 function seats(s:StandDef){
  const {seats:spans}=standSpans(s);
  if(comicBowl){strips+=ROWS*spans.length*3;return;}
  for(let i=0;i<ROWS;i++){const d0=s.inner+i*ROW_DEPTH,h=rowHeight(i);
   spans.forEach(([a0,a1],k)=>{
    // Blocks: the team's two colours alternate by block, with the back rows of the middle blocks in the second colour (a stripe).
    const c=s.team[(k+(i>=ROWS-3?1:0))%2],dark=new T.Color(c).multiplyScalar(.78).getStyle();
    rectBox(standRect(s,d0+SEAT_DEPTH-.25,d0+SEAT_DEPTH+.25,a0+.05,a1-.05),h,h+SEAT_TOP,c);
    // The seat back: a continuous low strip plus one notched-out top per seat (phase 3: the strips read as long benches).
    rectBox(standRect(s,d0+SEAT_DEPTH+.2,d0+SEAT_DEPTH+.3,a0+.05,a1-.05),h+SEAT_TOP,h+BACK_SPLIT,dark);
    skip(seatBackTops(s,d0+SEAT_DEPTH+.2-.004,a0,a1,h+BACK_SPLIT,h+1.13,dark));
    strips+=3;
   });
  }
 }
 /** One quad per seat (pitch-facing, 2 triangles) on top of the low back strip, SEAT_PITCH apart with a 0.12 m gap: the notches
  *  that make a strip read as single seats. One geometry per row and block, painted and merged into the chunk batch like the
  *  strips (no draw call); about 10k triangles for the 5,030 seats. Seen from behind, only the low strip shows. */
 function seatBackTops(s:StandDef,d:number,a0:number,a1:number,y0:number,y1:number,c:string){
  const {n,start}=spanSeats(a0,a1),mid=standWorld(s,d,(a0+a1)/2),ym=(y0+y1)/2,hw=(SEAT_PITCH-.12)/2;
  const toPitch=standWorld(s,d-1,0),at=standWorld(s,d,0),nx=toPitch.x-at.x,nz=toPitch.z-at.z;
  const pos=new Float32Array(n*12),nor=new Float32Array(n*12),uv=new Float32Array(n*8),idx:number[]=[];
  for(let k=0;k<n;k++){const sa=start+k*SEAT_PITCH,l=standWorld(s,d,sa-hw),r=standWorld(s,d,sa+hw),o=k*4;
   pos.set([l.x-mid.x,y0-ym,l.z-mid.z,r.x-mid.x,y0-ym,r.z-mid.z,r.x-mid.x,y1-ym,r.z-mid.z,l.x-mid.x,y1-ym,l.z-mid.z],k*12);
   for(let j=0;j<4;j++)nor.set([nx,0,nz],k*12+j*3);uv.set([0,0,1,0,1,1,0,1],k*8);
   // Wind the quad counter-clockwise as seen from the pitch (its face normal along the pitch-ward normal).
   const ex=r.x-l.x,ez=r.z-l.z,front=(-ez)*nx+ex*nz>0;// (r-l)×(top-l) ∝ (-ez,0,ex)
   if(front)idx.push(o,o+1,o+2,o,o+2,o+3);else idx.push(o,o+2,o+1,o,o+3,o+2);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(idx);
  return put(g,c,mid.x,ym,mid.z);
 }
 function railings(s:StandDef,list:readonly Rail[]){
  const back=standBack(s),rowsEnd=s.inner+ROWS*ROW_DEPTH;
  // The floor a rail guards at stand-local depth d: a row, the concourse or a back-stair tread.
  const floorAt=(d:number)=>d<rowsEnd?rowHeight(Math.max(0,Math.floor((d-s.inner)/ROW_DEPTH))):d<back?CONCOURSE_HEIGHT:CONCOURSE_HEIGHT-TREAD_RISE*(Math.floor((d-back)/TREAD)+1);
  for(const r of list){
   const alongX=r.w>=r.d,long=Math.max(r.w,r.d);
   // The concourse's back rail is level; an end or stair-side rail steps with the floor it guards (pieces of ~1.3 m).
   const n=r.floor>1?1:Math.max(1,Math.round(long/1.3));
   for(let k=0;k<n;k++){const f=(k+.5)/n-.5,x=alongX?r.x+f*r.w:r.x,z=alongX?r.z:r.z+f*r.d,pw=alongX?r.w/n:r.w,pd=alongX?r.d:r.d/n;
    const h=r.floor>1?CONCOURSE_HEIGHT:floorAt(standLocal(s,x,z).d);
    box(pw,.07,pd,RAIL_C,x,h+RAIL_TOP,z);box(.07,RAIL_TOP,.07,RAIL_C,x,h+RAIL_TOP/2,z);}
   if(r.floor>1)for(let k=0;k<=Math.round(long/3);k++){const f=k/Math.max(1,Math.round(long/3))-.5;box(.07,RAIL_TOP,.07,RAIL_C,alongX?r.x+f*r.w:r.x,CONCOURSE_HEIGHT+RAIL_TOP/2,alongX?r.z:r.z+f*r.d);}
  }
 }
 function facade(s:StandDef){
  // A team-colour band along the stand's back wall (the face the park and the plaza see).
  const back=standBack(s);for(const [a0,a1] of standSpans(s).pieces)rectBox(standRect(s,back,back+.06,a0,a1),3.6,4.3,s.team[0]);
 }

 // --- Roofs over the long stands, on posts behind the concourse ------------------------------------------------------------------
 // Nov 12 2026 (QA: under the roof the follow camera saw only the roof and a floating Sit prompt): each roof (slab + its two fascia
 // frames) is ONE mesh of its own, not merged into the chunk batch, so it can fade (createRoofFade): 2 draw calls when in view.
 // Still landable: the slab's top is handed to the canopy list as a plain surface (roofCanopies), as the canopy pass measured it.
 let gateSign:T.Material|undefined;
 const roofs:T.Mesh[]=[],roofCanopies:{x:number;z:number;w:number;d:number;height:number;overhead:true}[]=[];
 for(const s of STANDS.filter(q=>q.roof)){if(paceDue())yield;
  const a0=s.from-ROOF_OVERHANG,a1=s.to+ROOF_OVERHANG,slab=standRect(s,ROOF.front,ROOF.back,a0,a1),c=new T.Vector3(slab.x,ROOF.y,slab.z),parts:T.BufferGeometry[]=[];
  const piece=(r:{x:number;z:number;w:number;d:number},y0:number,y1:number,colour:string)=>{const g=new T.BoxGeometry(r.w,y1-y0,r.d).toNonIndexed();
   g.translate(r.x-c.x,(y0+y1)/2-c.y,r.z-c.z);const col=new T.Color(colour),nrm=g.getAttribute('normal'),out=new Float32Array(nrm.count*3);
   // The chunk batch's baked light (world.ts): undersides 0.62, tops 1.03, sides darker toward their foot.
   for(let v=0;v<nrm.count;v++){const ny=nrm.getY(v),f=ny<-.5?.62:ny>.7?1.03:.8;out[v*3]=col.r*f;out[v*3+1]=col.g*f;out[v*3+2]=col.b*f;}
   g.setAttribute('color',new T.BufferAttribute(out,3));g.deleteAttribute('uv');parts.push(noGlow(g));};
  piece(slab,ROOF.y-ROOF.thick/2,ROOF.y+ROOF.thick/2,STEEL);
  if(comicBowl)for(const q of comicRoofTruss(s))piece(standRect(s,q.d0,q.d1,q.a0,q.a1),ROOF.y+q.y0,ROOF.y+q.y1,q.c);// trusses: part of the roof, so they fade with it
  // The frames stand FRAME_PROUD proud of the slab's faces and ends (Nov 13 2026 owner bug: they shared the slab's back / front and
  // end planes, so dark frame and tan slab z-fought in a flickering strip along the roof edge from afar).
  const P=FRAME_PROUD;
  piece(standRect(s,ROOF.back-.12,ROOF.back+P,a0-P,a1+P),ROOF.y-ROOF.frameBelow,ROOF.y+ROOF.frameAbove,'#244d49');// the fascia frame (sponsor slot)
  piece(standRect(s,ROOF.front-P,ROOF.front+.12,a0-P,a1+P),ROOF.y-FRONT_FRAME.below,ROOF.y+FRONT_FRAME.above,'#244d49');
  // Owner, Nov 13 2026: a player landed on the roof walked into the tall fascia frame and sank through the sponsor banner. Both
  // frames are solid walls for roof walkers (rails: blocked between floor and top) and never landing spots.
  rails.push({...standRect(s,ROOF.back-.12,ROOF.back+P,a0-P,a1+P),floor:ROOF.y-ROOF.frameBelow,top:ROOF.y+ROOF.frameAbove,noLanding:true} as Rail);
  rails.push({...standRect(s,ROOF.front-P,ROOF.front+.12,a0-P,a1+P),floor:ROOF.y-FRONT_FRAME.below,top:ROOF.y+FRONT_FRAME.above,noLanding:true} as Rail);
  // QA Nov 14 2026: the roof's two short ends had no edge, so a roof walker stepped off and dropped 12 m. A low end frame (the front
  // frame's size and colour) closes each end, between the long frames (no shared faces), and is a wall for roof walkers like them.
  for(const [e0,e1] of [[a0-P,a0+.12],[a1-.12,a1+P]] as const){if(paceDue())yield;const r=standRect(s,ROOF.front+.12,ROOF.back-.12,e0,e1);
   piece(r,ROOF.y-FRONT_FRAME.below,ROOF.y+FRONT_FRAME.above,'#244d49');rails.push({...r,floor:ROOF.y-FRONT_FRAME.below,top:ROOF.y+FRONT_FRAME.above,noLanding:true} as Rail);}
  // Night lights (Nov 13 2026, stadiumLights.ts): a row of floodlight lamps hung under the slab just behind the front frame, part of
  // this mesh (no draw of their own) so they fade with the roof; their lenses glow on the night factor (patchLampGlow, aGlow).
  for(const a of roofLampAlongs()){if(paceDue())yield;const g=roofLampPart(s,a,c).toNonIndexed();g.deleteAttribute('uv');parts.push(g);}
  const merged=mergeGeometries(parts)!;for(const g of parts)g.dispose();
  const roofMaterial=patchLampGlow(new T.MeshStandardMaterial({vertexColors:true,roughness:.85,transparent:true,opacity:1}));t.materials?.push(roofMaterial);// one each: they fade apart
  const roof=new T.Mesh(merged,roofMaterial);roof.name='stadium-roof-'+s.id;roof.position.copy(c);roof.castShadow=roof.receiveShadow=true;
  roof.userData.skipRoofObstacle=true;roof.userData.ownDraw=true;// world.ts: never merged into a chunk batch, never measured as a canopy
  t.add?.(roof);roofs.push(roof);boxes+=3;
  roofCanopies.push({...slab,height:ROOF.y+ROOF.thick/2,overhead:true});
  for(const a of [-50,-38,-12,12,38,50]){if(paceDue())yield;const p=standWorld(s,standBack(s)+.35,a);
   skip(cylinder(.28,ROOF.y,STEEL,p.x,ROOF.y/2,p.z));obstacles.push({x:p.x,z:p.z,w:.6,d:.6});}
 }

 mark('keep0');
 // --- Pitch: apron, runoff, mown stripes, white markings (0.12 m lines), goals ----------------------------------------------------
 const W=S.pitchW,L=S.pitchL;
 surfaceAreas.push({kind:'pitch',x:S.x,z:S.z,w:W+8,d:L+8});
 // Pitch flicker from a high camera (Nov 29 2026, STADIUM-HEAT-NOV29.md, both looks): the pitch's flat layers stood 5-9 mm apart and
 // the bowl's apron paving (westPark.ts, 4.15 m) ran under the whole pitch 5 mm below the turf's top, so from a parachute or jetpack
 // (150 m+) the depth test could not order them and the apron's big triangles flashed through as blocky rectangles. The apron now
 // has a hole the size of this ring (PITCH_RING), and the layers keep >= 14 mm apart: ring top -0.085, turf top -0.06, stripes top
 // -0.036 (where they were), lines top -0.022, circles / spots on the line tops. Feet stay on STADIUM_PITCH_Y (-0.045).
 tintGroundMesh(box(PITCH_RING.w,.02,PITCH_RING.d,'#c9b892',S.x,-.095,S.z),'path').castShadow=false;// the pitch-level ring round the boards
 tintGroundMesh(box(20,.02,STADIUM_GATE.halfWidth*2,'#c9b892',S.x+50,-.065,S.z),'path').castShadow=false;// the gate's walk in
 // The turf: the pitches' own green in clean mown bands (Dec 28 2026; it wore the lawn's brush strokes and read as one olive field), on a material of its own with the night fill (stadiumNight.ts): one batch.
 // Dec 30 2026: with the mown grass paint (groundTint.ts `pitch`) the ten bands are the turf's own corners, one layer in its one batch; the five light bands no longer lie on top as boxes of the bowl's paint.
 if(pitchTurf()){const turf=put(stripedSlabGeometry(W+8,.05,L+8,{bands:10,bandLength:L/10,lanes:0,runoff:STRIPE_DARK},W,L,undefined,true),PITCH_GREEN,S.x,-.085,S.z);turf.castShadow=false;turf.material=patchStadiumNight(applyGroundTint(new T.MeshStandardMaterial({color:PITCH_GREEN,vertexColors:true,roughness:.94}),'pitch'),STADIUM_NIGHT_GAIN.turf);t.materials?.push(turf.material);}
 else{const dark=shadeHex(PITCH_GREEN,STRIPE_DARK),turf=box(W+8,.05,L+8,dark,S.x,-.085,S.z);turf.material=patchStadiumNight(new T.MeshStandardMaterial({color:dark,roughness:.85}),STADIUM_NIGHT_GAIN.turf);t.materials?.push(turf.material);}if(paceDue())yield;
 if(!pitchTurf())for(let i=0;i<10;i+=2)box(W,.008,L/10,shadeHex(PITCH_GREEN,STRIPE_LIGHT),S.x,STADIUM2?-.049:-.04,S.z-L/2+(i+.5)*L/10).castShadow=false;if(paceDue())yield;
 const white='#f4f1e6',ln=.12,ly=-.026,netPts:number[]=[],netRuns:{start:number;count:number;x:number;z:number}[]=[];
 const lineBox=(w:number,d:number,x:number,z:number)=>{box(w,.008,d,white,x,ly,z).castShadow=false;};
 for(const sx of [-1,1])lineBox(ln,STADIUM2?L+.3:L,S.x+sx*W/2,S.z);
 for(const sz of [-1,1])lineBox(W,ln,S.x,S.z+sz*L/2);
 lineBox(W,ln,S.x,S.z);
 {const g=new T.RingGeometry(8.6,8.72,48);g.rotateX(-Math.PI/2);skip(put(g,white,S.x,ly+.004,S.z)).castShadow=false;}// ly+.004 = the line boxes' top
 if(t.add)t.add(pitchLogo(STADIUM2?-.03:ly+.007,t.materials));if(paceDue())yield;// Drip FC's drop painted in the centre circle (own mesh, 1 draw)
 for(const sz of [-1,1]){if(paceDue())yield;
  const goalZ=S.z+sz*L/2,box16=15.4,width16=38;
  lineBox(width16,ln,S.x,goalZ-sz*box16);for(const sx of [-1,1])lineBox(ln,box16,S.x+sx*width16/2,goalZ-sz*box16/2);
  lineBox(17,ln,S.x,goalZ-sz*5.2);for(const sx of [-1,1])lineBox(ln,5.2,S.x+sx*8.5,goalZ-sz*2.6);
  // Owner, Nov 13 2026: the corners were bare. Corner arcs (r 1 m), corner flags (1.5 m post, a small flag), the penalty spot and
  // the penalty arc ("D", r 9.15 m from the spot, outside the box). Painted into the chunk batch like the other lines (no draw calls).
  for(const sx of [-1,1]){if(paceDue())yield;const cx=S.x+sx*W/2,cz=goalZ;
   const arc=new T.RingGeometry(.94,1.06,12,1,0,Math.PI/2);arc.rotateX(-Math.PI/2);// quarter ring in +x/+z, turned to face the pitch
   arc.rotateY(sx<0?(sz<0?-Math.PI/2:0):(sz<0?Math.PI:Math.PI/2));skip(put(arc,white,cx,ly+.004,cz)).castShadow=false;
   // Kick audit (Nov 13 2026): the post sways like a plaza flag when the ball hits it, and has a thin collider (it let the ball through).
   prop('flag',()=>{const post=new T.CylinderGeometry(.025,.025,1.5,6);skip(put(post,'#f4f1e6',cx,.75,cz));
   const flag=new T.BoxGeometry(.012,.32,.42);flag.translate(0,0,-sz*.21);skip(put(flag,'#f2b134',cx,1.33,cz)).castShadow=false;});
   obstacles.push({x:cx,z:cz,w:.12,d:.12});}
  {const spotZ=goalZ-sz*11;const spot=new T.CircleGeometry(.12,10);spot.rotateX(-Math.PI/2);skip(put(spot,white,S.x,ly+.004,spotZ)).castShadow=false;
   // The arc's part outside the 16.5 m box: the circle meets the box line 5.5 m in front of the spot, a half-angle of acos(5.5/9.15).
   const h=Math.acos((box16-11)/9.15),d=new T.RingGeometry(9.09,9.21,24,1,-h,2*h);d.rotateX(-Math.PI/2);d.rotateY(sz<0?-Math.PI/2:Math.PI/2);// open toward the halfway line
   skip(put(d,white,S.x,ly+.004,spotZ)).castShadow=false;}
  // The real goals (phase 3): the island pitches' frame and net (fields.ts goalGeometry), full size (7.32 × 2.44 m). The frame
  // is painted into the chunk batch (no draw call of its own); both nets share one LineSegments (1 draw, frustum-culled).
  const {frame,net}=goalGeometry(STADIUM_VENUE,sz,STADIUM_PITCH_Y);frame.translate(0,0,-sz*L/2);prop('goal',()=>skip(put(frame,'#fff6df',S.x,0,goalZ)));
  // Kick reaction (kick audit): world.ts joins this goal's run of the nets' buffer to the frame's 'goal' prop, so a shot billows it.
  const np=net.getAttribute('position');netRuns.push({start:netPts.length/3,count:np.count,x:S.x,z:goalZ});for(let i=0;i<np.count;i++)netPts.push(np.getX(i)+S.x,np.getY(i),np.getZ(i)+S.z);net.dispose();
  // Walk colliders like the island goals' (goalCollisions.ts GOAL_BARRIERS): the two side nets and the back net; the mouth stays open.
  const gw=STADIUM_VENUE.goalWidth/2,back=goalZ+sz*GOAL_DEPTH;
  for(const hand of [-1,1])obstacles.push({x:S.x+hand*gw,z:(goalZ+back)/2,w:.13,d:GOAL_DEPTH+.13});
  obstacles.push({x:S.x,z:back,w:STADIUM_VENUE.goalWidth+.13,d:.07});
 }
 let nets:T.LineSegments|null=null;
 if(t.add){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(netPts,3));
  const m=new T.LineBasicMaterial({color:'#c6d4cc',transparent:true,opacity:.68});t.materials?.push(m);
  nets=new T.LineSegments(g,m);nets.name='stadium-goal-nets';t.add(nets);}if(paceDue())yield;

 // --- Pitchside boards: dark backs (the sponsor art lands on their faces later) and their colliders (the gaps stay open) ---------
 const layout=stadiumSponsorLayout();if(paceDue())yield;
 for(const b of layout.boards){if(paceDue())yield;const side=Math.abs(Math.sin(b.yaw))>.5,fx=Math.sin(b.yaw),fz=Math.cos(b.yaw);
  const y0=STADIUM2?-.085:0;box(side?.12:b.w,b.h-y0,side?b.w:.12,'#20343a',S.x+b.x-fx*.07,(b.h+y0)/2,S.z+b.z-fz*.07).castShadow=!STADIUM2;}if(paceDue())yield;// no kick reaction: the sponsor art is its own mesh and would part from a moving back
 obstacles.push(...boardColliders(layout));

 // --- The big screen behind the south stand --------------------------------------------------------------------------------------
 // Nov 13 2026 (owner: the two posts crossed the back face): the posts stop at the frame's underside and stand inside its 0.5 m
 // depth (radius SCREEN_POST.r < half the depth), so they meet it from below and never pass in front of either face. The back
 // face's picture (card / live feed) is stadiumFeed.ts.
 {const z=S.z+SCREEN.z,own=(o:T.Object3D|undefined,oz:number)=>{if(STADIUM2&&o)o.userData.batchCell=`${Math.floor(S.x/50)}:${Math.floor(oz/50)}`;};/* round3-merge (R3's 3-byte pack): switch on, each screen frame batches in its own 50 m cell, not the bowl's centre cell (its sphere pushed the centre batch past the global pack radius) */own(box(SCREEN_FRAME.w,SCREEN_FRAME.h,SCREEN_FRAME.depth,'#1d2b33',S.x,SCREEN.y,z),z);own(box(SCREEN.w,SCREEN.h,.02,'#2b3f48',S.x,SCREEN.y,z-.26),z);
  for(const sx of [-1,1]){if(paceDue())yield;if(STADIUM2)break;/* S1b: hung from the new roof, no posts */const p=screenPosts()[sx<0?0:1];skip(cylinder(SCREEN_POST.r,p.top-B,STEEL,p.x,(p.top-B)/2,p.z));obstacles.push({x:p.x,z:p.z,w:.6,d:.6});}
  if(STADIUM2){const zn=S.z-SCREEN.z;own(box(SCREEN_FRAME.w,SCREEN_FRAME.h,SCREEN_FRAME.depth,'#1d2b33',S.x,SCREEN.y,zn),zn);own(box(SCREEN.w,SCREEN.h,.02,'#2b3f48',S.x,SCREEN.y,zn+.26),zn);}/* night-n4: the north rim's twin (its inward face looks south at the pitch) */}if(paceDue())yield;

 mark('keep1');
 // --- Main gate: arch over the east stand's gap, turnstiles either side of an open middle ------------------------------------------
 {const G=STADIUM_GATE,gx=GATE_ARCH_X;
  for(const sz of [-1,1]){if(paceDue())yield;box(1.6,11,1.6,'#e2c766',gx,5.5,G.z+sz*(G.halfWidth+.4));obstacles.push({x:gx,z:G.z+sz*(G.halfWidth+.4),w:1.6,d:1.6});
   for(const off of [3.4,5.4]){if(paceDue())yield;box(.5,1,.5,'#9aa7a6',gx-1.2,.5,G.z+sz*off);obstacles.push({x:gx-1.2,z:G.z+sz*off,w:.5,d:.5});}}
  t.box(1.4,2.4,G.halfWidth*2+3.2,'#e2c766',gx,9.4,G.z);boxes++;// not skipped: its top is a landable canopy (roof-landing audit)
  gateSign=dressGateSign(skip(sign(STADIUM_NAME,G.halfWidth*2-1,GATE_SIGN_H,gx+.72,10.7+GATE_SIGN_H/2,G.z,'#244d49','#fff0cf',Math.PI/2)));
 }if(paceDue())yield;

 // --- Floodlight masts at the open corners: the heads are paint; their lit lenses, glow and the shared real lights at night are ----
 // fieldLighting.ts's (the stadium joins the island pitches' night blend and spot pool, stadiumNight.ts).
 // The pole (0.9 m wide) stops under the head (owner, Nov 13 2026: it ran up through the 0.5 m panel and showed as a white line on its
 // face); a short bracket carries the head from behind.
 for(const m of MASTS){if(paceDue())yield;skip(cylinder(.45,28.6,'#d9d6cc',m.x-m.sx*.55,14.3,m.z-m.sz*.55));obstacles.push({x:m.x-m.sx*.55,z:m.z-m.sz*.55,w:1,d:1});
  {const br=box(.5,1.2,.5,'#53605f',m.x-m.sx*.45,28.9,m.z-m.sz*.45);br.rotation.y=Math.atan2(-m.sx,-m.sz);}
  const head=box(6,3.4,.5,'#f7f3e3',m.x,30.5,m.z);head.rotation.y=Math.atan2(-m.sx,-m.sz);head.rotation.x=0;
  const frame=box(6.4,3.8,.3,'#53605f',m.x-m.sx*.2,30.5,m.z-m.sz*.2);frame.rotation.y=head.rotation.y;
  // The head is a 0.5 m upright panel turned to the pitch, not a deck: like the roof frames above, never a landing spot. Five small
  // noLanding rails along its top edge (canLand keeps 1 m off each) cover the diagonal panel without fencing off its whole 4.6 m box
  // (until Nov 13 2026 the pole's own ground collider, then under the head's centre, happened to cover it: tests/roof-landing.cjs).
  const ax=Math.cos(head.rotation.y),az=-Math.sin(head.rotation.y);
  for(const t of [-2.6,-1.3,0,1.3,2.6])rails.push({x:m.x-m.sx*.1+ax*t,z:m.z-m.sz*.1+az*t,w:.6,d:.6,floor:28.6,top:32.4,noLanding:true} as Rail);}if(paceDue())yield;

 // --- Broadcast gantry and photographers' gear (Nov 13 2026, lib/town/stadiumNpcs.ts): plain paint pieces (batched like the rest);
 // only the two camera heads and the shutter glints are live (lib/graphics/stadiumMedia.ts). The desk and the tripods are rails on
 // the concourse (players walk round them); the deck is a 6 cm plate, the front half of the concourse stays clear.
 {const W=STANDS.find(q=>q.id===GANTRY.stand)!,top=GANTRY_FLOOR;
  const deck=standRect(W,GANTRY.d0,GANTRY.d1,GANTRY.a0,GANTRY.a1);rectBox(deck,CONCOURSE_HEIGHT,top,'#3d4648');
  const desk=standRect(W,GANTRY.deskD-GANTRY.deskDepth/2,GANTRY.deskD+GANTRY.deskDepth/2,-GANTRY.deskW/2,GANTRY.deskW/2);rectBox(desk,top,top+GANTRY.deskH,'#2c3a52');
  rectBox({...desk,w:desk.w+.06,d:desk.d+.06},top+GANTRY.deskH,top+GANTRY.deskH+.04,'#e8e2d2');
  rails.push({...desk,floor:CONCOURSE_HEIGHT-.4,top:top+GANTRY.deskH+.1});
  for(const a of [-.7,.7]){if(paceDue())yield;const m=standWorld(W,GANTRY.deskD-.05,a);box(.36,.24,.05,'#1d2226',m.x,top+GANTRY.deskH+.16,m.z).rotation.y=standYaw(W);}// the monitors
  for(const c of GANTRY_CAMERAS){if(paceDue())yield;for(let k=0;k<3;k++){if(paceDue())yield;const ang=k*Math.PI*2/3,leg=box(.05,1.3,.05,'#24292c',c.x+Math.sin(ang)*.28,top+.62,c.z+Math.cos(ang)*.28);leg.rotation.set(Math.cos(ang)*.2,0,-Math.sin(ang)*.2);}
   skip(cylinder(.05,.5,'#24292c',c.x,top+1.12,c.z));rails.push({x:c.x,z:c.z,w:.7,d:.7,floor:CONCOURSE_HEIGHT-.4,top:top+1.3});}}if(paceDue())yield;
 for(const p of PHOTO_SPOTS){if(paceDue())yield;const lens=photoLens(p),yaw=p.yaw;
  const g=new T.CylinderGeometry(.075,.06,.62,10);g.rotateX(Math.PI/2);g.rotateY(yaw);const mid={x:(lens.x*2+p.x)/3,z:(lens.z*2+p.z)/3};
  skip(put(g,'#ece8dc',mid.x+Math.sin(yaw)*.12,lens.y,mid.z+Math.cos(yaw)*.12));
  box(.2,.18,.16,'#1f2427',mid.x-Math.sin(yaw)*.22,lens.y+.02,mid.z-Math.cos(yaw)*.22).rotation.y=yaw;
  skip(cylinder(.02,lens.y-STADIUM_PITCH_Y,'#2a2f33',mid.x,(lens.y+STADIUM_PITCH_Y)/2,mid.z));
  obstacles.push({x:p.x,z:p.z,w:.9,d:.9});}if(paceDue())yield;
 mark('keep0');
 // Dugouts (two, against the west stand's front, behind the boards) and each team's painted technical area on the touchline side.
 for(const d of DUGOUTS){if(paceDue())yield;const y0=STADIUM_PITCH_Y;box(d.w,.45,d.d-.2,'#2c3a52',d.x+.15,y0+.22,d.z);box(.12,1.6,d.d,'#d9d6cc',d.x-d.w/2+.06,y0+.8,d.z);
  box(d.w+.3,.08,d.d+.2,'#e8e2d2',d.x+.05,y0+2.1,d.z).rotation.z=-.12;for(const e of [-1,1]){const g=new T.BoxGeometry(d.w,2.06,.08),p=g.getAttribute('position');/* its top follows the sloping roof (looks audit, Dec 22 2026: a 5 to 25 cm wedge of light under it) */for(let i=0;i<p.count;i++)if(p.getY(i)>0)p.setY(i,1.05-.12*(p.getX(i)-.05));skip(put(g,'#d9d6cc',d.x,y0+1.03,d.z+e*d.d/2));}
  obstacles.push({x:d.x,z:d.z,w:d.w,d:d.d});}if(paceDue())yield;
 for(const a of TECH_AREAS){if(paceDue())yield;const y=STADIUM_PITCH_Y+.012,lw=.08,zc=(a.z0+a.z1)/2,len=Math.abs(a.z1-a.z0);
  box(lw,.012,len,'#f4f1e6',a.x1,y,zc);box(lw,.012,len,'#f4f1e6',a.x0,y,zc);for(const z of [a.z0,a.z1])box(a.x1-a.x0,.012,lw,'#f4f1e6',(a.x0+a.x1)/2,y,z);}if(paceDue())yield;
 mark('keep1');
 return {stats:{surfaces,rails:rails.length-rails0,boxes,seatsStrips:strips,seats:seatCount()},roofFade:createRoofFade(roofs),roofCanopies,gateSign:gateSign!,goalNets:{nets,runs:netRuns}};
}
/** title-smooth: the same build in one call (other callers, tests); the warm uses buildStadium__steps. */
export function buildStadium(...a:Parameters<typeof buildStadium__steps>){return drainSteps(buildStadium__steps(...a));}

/** How see-through a roof gets while it would hide the player, and how fast it fades (opacity per second, out / back in). */
export const ROOF_FADE={min:.18,out:5,in:2.2} as const;
export type RoofFade=ReturnType<typeof createRoofFade>;
/** The roofs fade while the walking player is under one (and the camera above it) or the camera-to-player line crosses one (hips or
 *  head): two slab tests per frame near the stadium, nothing far away. Faded, the roof stops writing depth so the stand behind it
 *  draws; back to opacity 1 it is an ordinary (sorted) surface again. Reduced motion snaps. */
export function createRoofFade(roofs:readonly T.Mesh[]){
 const list=STANDS.filter(q=>q.roof).map((s,i)=>({box:roofBox(s),mesh:roofs[i],opacity:1,hiding:false}));
 /** Each roof's opacity (west, east) as a uniform: the roof beams and haze (stadiumLights.ts) fade with their roof. */
 const fade={value:new T.Vector2(1,1)};
 const covers=(b:ReturnType<typeof roofBox>,px:number,py:number,pz:number,cx:number,cy:number,cz:number)=>
  cy>b.top&&py<b.floor&&Math.abs(px-b.x)<b.w/2&&Math.abs(pz-b.z)<b.d/2// under it, seen from above
  ||segmentHitsBox(px,py+.7,pz,cx,cy,cz,b)||segmentHitsBox(px,py+1.55,pz,cx,cy,cz,b);
 return {
  roofs,fade,
  /** Each roof's opacity now (west, east) and whether it hides the player. */
  get opacity(){return list.map(r=>r.opacity);},get hiding(){return list.map(r=>r.hiding);},
  /** Each frame after the camera moves: the player's feet (world) and the camera. */
  update(dt:number,px:number,py:number,pz:number,cx:number,cy:number,cz:number,reduced=false){
   const near=Math.abs(px-STADIUM.x)<STADIUM.bowlW/2+20&&Math.abs(pz-STADIUM.z)<STADIUM.bowlL/2+20;
   // Standing ON a roof (landed on its slab, feet at or above its top): that roof stays solid (owner, Nov 13 2026: the taller fascia
   // frame put the hips inside the roof's box, so landing on the roof turned it see-through under the player's feet).
   const onRoof=(b:ReturnType<typeof roofBox>)=>py>=ROOF_W.y+ROOF_W.thick/2-.25&&Math.abs(px-b.x)<b.w/2+.5&&Math.abs(pz-b.z)<b.d/2+.5;
   list.forEach((r,i)=>{r.hiding=near&&!onRoof(r.box)&&covers(r.box,px,py,pz,cx,cy,cz);
    const to=r.hiding?ROOF_FADE.min:1;if(r.opacity===to||!r.mesh)return;
    r.opacity=reduced?to:to<r.opacity?Math.max(to,r.opacity-ROOF_FADE.out*dt):Math.min(to,r.opacity+ROOF_FADE.in*dt);
    const m=r.mesh.material as T.MeshStandardMaterial;m.opacity=r.opacity;m.depthWrite=r.opacity>.99;fade.value.setComponent(i,r.opacity);});
  },
 };
}
