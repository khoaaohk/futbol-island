// The STADIUM SHUTTLE's static scenery (stage 1 Dec 11; stage 2 Dec 12 2026: the owner's ROAD design replaced the rails: "the stadium
// shuttle shouldn't use tracks. it's like a little road. two way. for two shuttles going back and forth"). Data: ./shuttleLine.ts. Lazy
// chunk (./mount.ts's s2Begin cut calls it, only with lag_stadium2): built inside the world build BEFORE the batch pass, so everything
// is baked into the switch-on island (FI_BAKE_S2) and joins the park cells' existing chunk batches on the shared vertex paint: 0 new
// materials, textures or programs; static, no per-frame updater (the shuttles: ./shuttleRide.ts).
//  - the road: 6 m of asphalt (the island's carriageway paint), white edge lines, a dashed centre line; flush on the plaza (a darker
//    inlay 12 mm over the paving) with lane arrows; a ZEBRA crossing on the plaza's entrance axis; yellow stop boxes in the bays;
//  - three bus-stop pads on the WEST side (14 x 2.2 m, kerb 0.22, ramps at both ends = step-free), each with a shelter, a bench, a park
//    lamp and a name board; the Stadium's northbound bay on the EAST side (a shelter + board on the plaza paving);
//  - paved links from both end stops toward the Island Line (the "rail-stops" job's main-line platforms) with a STADIUM SHUTTLE sign;
//  - a low hedge between the road and the footpath along the park stretches (gaps mid-way).
// Walkers and rides cross the road anywhere: no fences, no colliders on it, no raised surfaces. Batches: every piece is keyed to the
// 50 m cell column x -150..-100 (`-3:<cz>`), so the road rides in the west tiles' packs (t-2_*), never in a town tile (t-1_*).
import * as T from 'three';
import {SHUTTLE,shuttleSAtZ,SHUTTLE_STOPS,SHUTTLE_XING,SHUTTLE_PLAZA_S,SHUTTLE_PLATFORM,SHUTTLE_NAME,SHUTTLE_ROAD,SHUTTLE_LINKS,SHUTTLE_EAST_STOP,shuttleAt,S2_SHUTTLE_ON} from './shuttleLine';
import {RL,RL_S} from './roadLink';import {shore} from '../shoreAll/gate';
import {buildRoadLink,RL_NS,footRamp} from './roadLinkBuild';
import {groundLift,unlifted} from '../elevation';
import {lampPost,LAMP_LENS} from '../lampPost';
import {glowSpot} from '../comicProps';
import {LAMP_POOL} from './nightOutside';
import type {Obstacle} from '../simulation';
import type {PropTagger} from '../../graphics/propReactions';

type Put=(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>T.Mesh;
type Surface=Obstacle&{height:number};
export type ShuttleTools={town:T.Object3D;put:Put;prop:PropTagger;obstacles:Obstacle[];walkSurfaces:Surface[];surfaceAreas:{kind:string;x:number;z:number;w:number;d:number}[]};
export type ShuttleStats={triangles:number;meshes:number;colliders:number;surfaces:number;boxes:{x:number;z:number;w:number;d:number;kind:string}[];tris:Record<string,number>;link?:import('./roadLinkBuild').RLStats};
/** The Island Line's paints (trainWorld.ts C) + the station boards' green / cream and the park hedge. */
const C={rail:'#5d6166',railTop:'#a7abae',sleeper:'#6f5843',ballast:'#9a948a',platform:'#d3cbbb',platformSide:'#a8a091',edge:'#f2c230',timber:'#5e4630',
 roof:'#566270',asphalt:'#737c75'/* the island's carriageway (coralCayWorld / the main island's streets) */,inlay:'#666e68',pane:'#a9c9d2',bench:'#b48a5e',crossDeck:'#55524d',bed:'#b8ab93',groove:'#3a3835',board:'#244d49',ink:'#fff0cf',white:'#f4f1e6',red:'#d6453d',cap:'#2c2a28',hedge:'#5d8a4f',green:'#2f9a5a'} as const;
/** stadium-shuttle2: the road off the plaza (over the ground), the paint's lift over the surface, the centre line's dash rhythm (m). */
/** ROUND4-Q5: the zebra's bars across the central walk's width (S2 axis z -53.5 +- 6). */
const ZEBRA_Z=[-59.5,-47.5] as const;
const ROAD_Y=.04,MARK=.024/* ROUND4-Q3 (spec R2 / Q3-8: road paint >= 15 mm over the asphalt; was 6 mm): every mark lies on the asphalt's own plane (offA); the off-plaza rows still bend up to 8 mm between their cross-sections over the pond's slope (T2), so 24 mm */,DASH=6;
/** stadium-fix8 (owner Dec 11: "tracks are incomplete": across the whole plaza he saw only paving). The plaza's paving is NOT at the
 *  designed -0.0375: elevationDrape.ts lays every flat sheet DRAPE_UP (2 cm) higher, so its top is ground -0.0175; the old inlay at
 *  -0.03 and the rail heads at -0.018 lay UNDER / in it and never drew. Now the trackbed inlay is 1.2 cm over the draped paving and
 *  the rail heads 1.2 cm over the inlay (2.4 cm over the paving: flush to the eye, no collider, no walk surface, so no bump for walkers,
 *  bikes or scooters). The drape's 4 m cells follow the ground within 1.5 cm (westPark.ts): the margin covers that. Pinned by
 *  tests/stadium2-shuttle-rails.cjs (ray-cast over the paving every 2 m). */
const PAVE_TOP=-.0175,INLAY=PAVE_TOP+.016/* ROUND4-Q3 (T2: the inlay drew 12 mm over the plaza's paving: >= 15 mm; inlay + paint 32 mm over the paving) */;
/** Rows: at most this long outside the plaza (6 m: a 7.5 mm chord on the ~600 m curve; was 4 m: the saving pays for the street
 *  running's rails, grooves and edge lines under the 4,000-triangle cap). The rails ramp from flush to their full height over RAMP m
 *  outside each plaza edge, so they run on unbroken (no 0.33 m step). */
const ROW_OUT=5,ROW_IN=4,RAMP=4;
/** ROUND4-Q3: the bus bays' long lines (m off the lane's centre). */
export const BAY={i:1.06,o:1.18} as const;
/** ROUND4-Q3 (spec R5): mesh paving registers as a hard 'paving' area, not a 'path' (the lawn's path wear + lips: landscapeBuild S2_PAVING_KIND). */
const PAVING='paving';
/** ROUND4-Q3 (audit #10, EL-09: "the West station stair ends on grass, 2 m from a 0.6 m platform wall"; owner decision: a RAMP, rides must
 *  pass): a paved ramp in the platform's paving from the stair's foot apron (westTerrain.ts: x0, 6 cm over the ground) up to the platform's
 *  back edge (x1, the platform top `top`), `w` m wide on the stair's axis z; walked as `steps` flat strips (each rise <= 0.1 m: a ride's 0.35
 *  m step rule passes every one), collider-free. */
export const WEST_RAMP={x0:-393.85,x1:-397.65,z:-42,w:4.5,top:.55,lift:.076/* 16 mm over the stair's foot apron (6 cm over the ground) where they meet */,steps:6} as const;
/** One 50 m batch cell column for the whole line (x -150..-100): see the header. */
export const shuttleCell=(z:number)=>'-3:'+Math.floor(z/50);
/** round5-tune: the road's pavement paint. The town's '#eddfbb' is its DoubleSide roadSurface material (bake palette c6e11761, side 2): a
 *  family with no batch in this cell column, so the road's east pavement + the link pavements opened one new batch in each of 6 cells (the
 *  joins' extra draws). '#eddfbc' (1/255 off: the same paint to the eye) is a plain FrontSide palette paint: it joins each cell's
 *  existing shadow paint batch (+0 draws). */
export const RL_PAVE='#eddfbc';
/** round5-polish (owner: "the roads are connected cleanly"): the town's asphalt / pavement is the ground-tint material (groundTint.ts,
 *  comic: comicGround.ts comicFlatGlsl: the road's dry / damp field 1 +- roadField, the paving's mottle 1 + 0.09 n, then the tile grain);
 *  the link's are plain paint batches (a tinted batch per road cell would add 1-2 draws at every road spot: over the +4 limit). So the
 *  link's paint carries the SAME world-space field per vertex (userData.vertexTint, world.ts: on top of the baked light; edges <= 2 m,
 *  RL_TINT_EDGE) times a calibration measured in build 6's top-downs at the same light (town / link in linear: asphalt 0.955 where the
 *  field is -0.93 -> 1.027; pavement 0.968 / 0.947 / 0.930 where the mottle is -0.36 -> 1.0 / 0.978 / 0.961). The field runs on across
 *  every seam; only the tile's fine grain stays the town's own. */
export const RL_TINT={road:[1.027,1.027,1.027],pave:[1,.978,.961],roadField:.075,paveAmp:.09} as const;
/** round5-seam: the asphalt's tint is NOT the town's dry / damp field any more. Measured (round5/seam/seam.cjs: top-down, linear lum, median
 *  across the lane): the town does carry that field (its edge sits exactly where the formula puts it, e.g. x -46 at the north mouth), but
 *  its +-7.5 % flat patches made the link vary 11 % along its length, and the town's own level differs by mouth (the comic tile's 4 m
 *  tone: north -1 patch 0.257, south 0.240). So: one constant tone along the road + links (renders 0.258 = the town's -1 level, the
 *  level most of both avenues sit at by the mouths), fading over the last RL_SEAM.fade m to each mouth's measured town level (north: the
 *  0.5 m light strip the field leaves at the kerb, 0.280; south 0.240). Tints from the paint's measured response (out ~ t^0.715 around
 *  0.266 at t 0.95: tone mapping): K 0.9103, north 1.0206, south 0.8227. Pavement keeps the paving's mottle (measured within 0.5 %). */
export const RL_SEAM={k:.9103,north:{x:-46.5,t:1.0206},south:{z:66.5,t:.8227},fade:4} as const;
const rlSmooth=(t:number)=>t<=0?0:t>=1?1:t*t*(3-2*t);
export function rlAsphaltTint(x:number,z:number){const S=RL_SEAM;let t=S.k;
 if(z>-166&&z<-150&&x>-62)t+=(S.north.t-S.k)*(1-rlSmooth(Math.max(0,S.north.x-x)/S.fade));
 if(x>-56&&x<-34&&z>60&&z<84)t+=(S.south.t-S.k)*(1-rlSmooth(Math.max(0,z-S.south.z)/S.fade));return t;}
const rlMottle=(x:number,z:number)=>Math.sin(x*.31+Math.sin(z*.23)*1.3)*.4+Math.sin(z*.47-x*.29+1.7)*.3+Math.sin(x*.83+z*.71+.9)*.3;/* groundTint.ts groundMottle */
export function rlGroundTintAt(road:boolean,x:number,z:number,out:number[]=[]){if(road){const t=rlAsphaltTint(x,z);out.push(t,t,t);return out;}const k=RL_TINT.pave,f=1+RL_TINT.paveAmp*rlMottle(x,z);out.push(k[0]*f,k[1]*f,k[2]*f);return out;}
function rlGroundTint(geo:T.BufferGeometry,road:boolean,cx:number,cz:number){const p=geo.getAttribute('position'),a=new Float32Array(p.count*3),o:number[]=[];
 for(let i=0;i<p.count;i++){o.length=0;rlGroundTintAt(road,p.getX(i)+cx,p.getZ(i)+cz,o);a[i*3]=o[0];a[i*3+1]=o[1];a[i*3+2]=o[2];}return a;}
/** round5-tune: the road lamps' lenses (the shared LAMP_LENS paint, no shadow) join the lens batch a neighbouring cell already has
 *  (spheres <= 61 m): cells -3:-3, -3:-1 and -3:0 had no lens batch (3 new draws). -3:0's go to -3:-2 (tile t-2_-1, already in the square
 *  arrival set), never -3:1: a -3:1 lens sphere stretched to z 5 enters the square-arrival frustum and adds the t-2_0 pack to it (22 > 21). */
const LENS_CELL:Record<string,string>={'-3:-3':'-3:-4','-3:-1':'-3:-2','-3:0':'-3:-2'};

// A 5 x 7 pixel font for the boards (only the letters the names use); each glyph is drawn as merged rectangles (~6 quads a letter).
export const GLYPHS:Record<string,string>={A:'.###.#...##...#######...##...##...#',B:'####.#...##...#####.#...##...#####.',C:'.#####....#....#....#....#.....####',D:'####.#...##...##...##...##...#####.',
 E:'######....#....####.#....#....#####',H:'#...##...##...#######...##...##...#',I:'#####..#....#....#....#....#..#####',K:'#...##..#.#.#..##...#.#..#..#.#...#',
 L:'#....#....#....#....#....#....#####',M:'#...###.###.#.##.#.##...##...##...#',N:'#...###..##.#.##..###...##...##...#',O:'.###.#...##...##...##...##...#.###.',
 P:'####.#...##...#####.#....#....#....',S:'.#####....#.....###.....#....#####.',T:'#####..#....#....#....#....#....#..',U:'#...##...##...##...##...##...#.###.',
 Y:'#...##...#.#.#...#....#....#....#..','-':'...............###...............',
 W:'#...##...##...##.#.##.#.###.###...#'/* ROUND4-Q10: the walk signs */,'^':'..#...###.#.#.#..#....#....#....#..','<':'.......#...#...#####.#.....#.......'};
/** The rectangles of a glyph (col, row, w, h in pixels; row 0 = top): runs per row, merged down while the run repeats. */
export function glyphRects(g:string):[number,number,number,number][]{const out:[number,number,number,number][]=[],used=new Set<string>();
 const on=(c:number,r:number)=>g[r*5+c]==='#';
 for(let r=0;r<7;r++)for(let c=0;c<5;c++){if(!on(c,r)||used.has(c+','+r))continue;let w=1;while(c+w<5&&on(c+w,r)&&!used.has((c+w)+','+r))w++;
  let h=1;outer:while(r+h<7){for(let k=0;k<w;k++)if(!on(c+k,r+h)||used.has((c+k)+','+(r+h)))break outer;if((c>0&&on(c-1,r+h)&&!used.has((c-1)+','+(r+h)))&&!on(c-1,r))break;h++;}
  for(let i=0;i<w;i++)for(let j=0;j<h;j++)used.add((c+i)+','+(r+j));out.push([c,r,w,h]);}
 return out;}

/** Triangle soup in world coordinates, made into a geometry centred on (cx, cz). */
class Soup{p:number[]=[];
 /** round5-seam: an optional normal per triangle (the ramps take the town carriageway's: up); NaN = computed */nn:number[]=[];
 /** Z2: an optional per-vertex tint (linear rgb multipliers, world.ts bakePiece vertexTint); null until a tinted triangle arrives */tn:number[]|null=null;
 tri(a:number[],b:number[],c:number[],n?:readonly number[],t?:readonly (readonly number[])[]){this.p.push(...a,...b,...c);const q=n??[NaN,NaN,NaN];this.nn.push(...q,...q,...q);
  if(t&&!this.tn)this.tn=new Array(this.p.length-9).fill(1);if(this.tn){if(t)for(const v of t)this.tn.push(v[0],v[1],v[2]);else this.tn.push(1,1,1,1,1,1,1,1,1);}}
 /** a quad a b c d (any winding); `out` = a point the face must turn AWAY from (its normal points from `out` toward the quad) */
 quad(a:number[],b:number[],c:number[],d:number[],out?:number[]){
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  let flip=false;if(out){const cx=(a[0]+c[0])/2-out[0],cy=(a[1]+c[1])/2-out[1],cz=(a[2]+c[2])/2-out[2];flip=nx*cx+ny*cy+nz*cz<0;}else flip=ny<0;
  if(flip){this.tri(a,c,b);this.tri(a,d,c);}else{this.tri(a,b,c);this.tri(a,c,d);}}
 /** an oriented box: centre, half sizes along the line's tangent (u), its normal (v) and up; tangent (tx, tz); faces: all but the bottom */
 box(x:number,y:number,z:number,tx:number,tz:number,hu:number,hv:number,hh:number,bottom=false){const nx=tz,nz=-tx,P=(a:number,b:number,c:number)=>[x+tx*a+nx*b,y+c,z+tz*a+nz*b];
  const k=[P(-hu,-hv,-hh),P(hu,-hv,-hh),P(hu,hv,-hh),P(-hu,hv,-hh),P(-hu,-hv,hh),P(hu,-hv,hh),P(hu,hv,hh),P(-hu,hv,hh)],o=[x,y,z];
  this.quad(k[4],k[5],k[6],k[7],o);this.quad(k[0],k[1],k[5],k[4],o);this.quad(k[1],k[2],k[6],k[5],o);this.quad(k[2],k[3],k[7],k[6],o);this.quad(k[3],k[0],k[4],k[7],o);if(bottom)this.quad(k[0],k[1],k[2],k[3],o);}
 /** top + the two long sides only (a hedge run: its ends are hidden by the next piece / never seen) */
 sides(x:number,y:number,z:number,tx:number,tz:number,hu:number,hv:number,hh:number){const nx=tz,nz=-tx,P=(a:number,b:number,c:number)=>[x+tx*a+nx*b,y+c,z+tz*a+nz*b],o=[x,y,z];
  this.quad(P(-hu,-hv,hh),P(hu,-hv,hh),P(hu,hv,hh),P(-hu,hv,hh),o);this.quad(P(-hu,-hv,-hh),P(hu,-hv,-hh),P(hu,-hv,hh),P(-hu,-hv,hh),o);this.quad(P(-hu,hv,-hh),P(hu,hv,-hh),P(hu,hv,hh),P(-hu,hv,hh),o);}
 geometry(cx:number,cz:number):T.BufferGeometry|null{if(!this.p.length)return null;const a=new Float32Array(this.p);for(let i=0;i<a.length;i+=3){a[i]-=cx;a[i+2]-=cz;}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(a,3));g.computeVertexNormals();
  if(this.nn.some(v=>!Number.isNaN(v))){const N=g.getAttribute('normal') as T.BufferAttribute;for(let i=0;i<this.nn.length;i+=3)if(!Number.isNaN(this.nn[i]))N.setXYZ(i/3,this.nn[i],this.nn[i+1],this.nn[i+2]);}return g;}}

/** Builds the line. Runs inside the world build (before the batch pass), synchronously, with its own heights (unlifted). */
export function buildShuttle(t:ShuttleTools):ShuttleStats{return unlifted(()=>build(t));}
function build(t:ShuttleTools):ShuttleStats{
 const ON=S2_SHUTTLE_ON/* ROUND4-Q10: off = the bus service gone, the road an island street joined to the town (roadLink.ts) */,{town,put,prop,obstacles,walkSurfaces}=t,n0=town.children.length,S=SHUTTLE,st:ShuttleStats={triangles:0,meshes:0,colliders:0,surfaces:0,boxes:[],tris:{}};
 const soups=new Map<string,Soup>();/* key = paint|cell */const soup=(c:string,z:number,ns=false/* round5: a no-shadow piece (roadLinkBuild RL_NS) */)=>{const k=c+'|'+shuttleCell(z)+(ns?'|ns':'');let s=soups.get(k);if(!s)soups.set(k,s=new Soup());return s;};
 const g=(x:number,z:number)=>groundLift(x,z);
 const collide=(o:Obstacle,kind:string)=>{obstacles.push(o);st.colliders++;st.boxes.push({x:o.x,z:o.z,w:o.w,d:o.d,kind});};
 /** an axis-aligned collider round an oriented footprint (half sizes along the tangent / normal) */
 const collideO=(x:number,z:number,tx:number,tz:number,hu:number,hv:number,kind:string)=>collide({x,z,w:2*(Math.abs(tx)*hu+Math.abs(tz)*hv),d:2*(Math.abs(tz)*hu+Math.abs(tx)*hv)},kind);
 const surface=(x:number,z:number,w:number,d:number,height:number)=>{walkSurfaces.push({x,z,w,d,height});st.surfaces++;};
 const off=(s:number,v:number,y:number)=>{const p=shuttleAt(s);const x=p.x+p.tz*v,z=p.z-p.tx*v;return [x,g(x,z)+y,z];};
 /** ROUND4-Q3 (T2): a road marking's point ON the asphalt's own plane (the road's quads run from its centre line to each edge, so a mark
  *  follows that straight cross-section, not the ground under its own vertex: up to 5 cm apart on the off-plaza cross-fall) */
 const offA=(s:number,v:number,y:number)=>{const a=off(s,0,y),b=off(s,(v<0?-1:1)*SHUTTLE_ROAD.half,y),k=Math.abs(v)/SHUTTLE_ROAD.half;return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];};
 const inPlaza=(s:number)=>s>SHUTTLE_PLAZA_S.s0&&s<SHUTTLE_PLAZA_S.s1,inXing=(s:number)=>s>=SHUTTLE_XING.s0&&s<=SHUTTLE_XING.s1;
 // stadium-fix8: row breaks at the plaza's edges, the crossing's edges and the ramps' ends, so no row straddles a change of section
 const P0=SHUTTLE_PLAZA_S.s0,P1=SHUTTLE_PLAZA_S.s1,breaks=[ON?0:RL_S.n/* ROUND4-Q10: off, the road runs corner to corner (roadLink.ts: the stubs past them are gone) */,P0-RAMP,P0,SHUTTLE_XING.s0,SHUTTLE_XING.s1,P1,P1+RAMP,ON?S.length:RL_S.s].sort((a,b)=>a-b),rowsS:[number,number][]=[];
 for(let i=0;i+1<breaks.length;i++){const a=breaks[i],b=breaks[i+1],inP=a>=P0-1e-6&&b<=P1+1e-6,n=Math.max(1,Math.ceil((b-a)/(inP?ROW_IN:ROW_OUT)-1e-9));for(let k=0;k<n;k++)rowsS.push([a+(b-a)*k/n,a+(b-a)*(k+1)/n]);}
 /** 0 on the plaza (street running), rising to 1 RAMP m outside it */
 const lift=(s:number)=>s>=P0&&s<=P1?0:Math.min(1,(s<P0?P0-s:s-P1)/RAMP);
 const mix=(a:number,b:number,k:number)=>a+(b-a)*k;
 // ---- the ROAD (stadium-shuttle2, owner Dec 12: "it's like a little road. two way"): asphalt (the island's carriageway paint),
 // white edge lines, a dashed centre line; flush on the plaza (a darker inlay over the paving) with an arrow per lane at each plaza
 // edge; off the plaza ROAD_Y over the ground (3 vertices across: it follows the ground's cross-fall), ramping to the inlay over RAMP m.
 const R=SHUTTLE_ROAD,top=(k:number)=>mix(INLAY,ROAD_Y,k);
 const soupNS=soup;
 for(const [s0,s1] of rowsS){const sm=(s0+s1)/2,z=shuttleAt(sm).z,under=[shuttleAt(sm).x,g(shuttleAt(sm).x,z)-1,z],k0=lift(s0),k1=lift(s1),y0=top(k0),y1=top(k1),plaza=inPlaza(sm);
  /* round5-polish: off, a row in the link's no-shadow area (RL_NS: the south corner's turn east) files ALL its paint (asphalt, marks, pavement,
     skirts) with the link's no-shadow batch: its marks in -3:1's SHADOW batch stretched it to x -42 (sphere 74 m), in view at the south join */
  const soup=(c:string,zz:number)=>soupNS(c,zz,!ON&&RL_NS(shuttleAt(sm).x,zz));
  const paint=plaza?C.inlay:C.asphalt;for(const [a,c] of [[-R.half,0],[0,R.half]] as const)soup(paint,z).quad(off(s0,a,y0),off(s1,a,y1),off(s1,c,y1),off(s0,c,y0),under);
  /* ROUND4-Q10 (T2 on the pond slope: 6-12 mm): off, every mark lies on the asphalt's OWN triangle (each side quad is split on its a-c
     diagonal by Soup.quad), cut where it crosses that diagonal: paint exactly MARK over the surface it is drawn on */
  const onRow=(u:number,v:number)=>{const [qa,qc]=v<0||(v===0&&false)?[-R.half,0]:[0,R.half],w=(v-qa)/(qc-qa),A=off(s0,qa,y0),B=off(s1,qa,y1),Cc=off(s1,qc,y1),D=off(s0,qc,y0);
   const P=u>=w?[0,1,2].map(i=>A[i]+u*(B[i]-A[i])+w*(Cc[i]-B[i])):[0,1,2].map(i=>A[i]+u*(Cc[i]-D[i])+w*(D[i]-A[i]));P[1]+=MARK;return P;};
  const paintRow=(v1:number,v2:number,u0:number,u1:number)=>{if(v1<0&&v2>0){paintRow(v1,-1e-9,u0,u1);paintRow(1e-9,v2,u0,u1);return;}const side=v1<0?[-R.half,0]:[0,R.half],w1=(v1-side[0])/(side[1]-side[0]),w2=(v2-side[0])/(side[1]-side[0]);
   const cuts=[u0,...[w1,w2].filter(w=>w>u0+1e-4&&w<u1-1e-4).sort((p,q)=>p-q),u1];for(let i=0;i+1<cuts.length;i++){const ua=cuts[i],ub=cuts[i+1];soup(C.white,z).quad(onRow(ua,v1),onRow(ub,v1),onRow(ub,v2),onRow(ua,v2),under);}};
  for(const e of [-1,1]){const a=e*(ON?R.half-.25:R.half-RL.edge.in-RL.edge.w/2),c=e*(ON?R.half-.1:R.half-RL.edge.in+RL.edge.w/2)/* ROUND4-Q10 off: the town's edge line (comicRoads: h - 0.45, 0.1 wide) */;
   if(ON)soup(C.white,z).quad(offA(s0,a,y0+MARK),offA(s1,a,y1+MARK),offA(s1,c,y1+MARK),offA(s0,c,y0+MARK),under);else paintRow(Math.min(a,c),Math.max(a,c),0,1);}
  {const c=[off(s0,-R.half,0),off(s0,R.half,0),off(s1,-R.half,0),off(s1,R.half,0)],xs=c.map(q=>q[0]),zs=c.map(q=>q[2]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
   /* merge-a (shuttle2 defect 4: grass tufts through the road near Kick-about Sands): the road's paved footprint, one rect per row, so the
      island's ground decals (groundDecalSites.ts: tufts, pebbles, flowers skip surfaceAreas) keep off the asphalt */
   t.surfaceAreas.push({kind:PAVING,x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0});}
  if(!ON){/* ROUND4-Q10: the east pavement (1.2 m: the park footpath's gravel lies beyond it) off the plaza, at the road's own height;
    skirts down the exposed edges (the lawn is drawn 0.11 under the ground line); the town's dash rhythm (2 m paint every 6 m, whole dashes,
    none within 6 m of a corner) */
   const PV=R.half+RL.roadPave,inside=off((s0+s1)/2,0,(y0+y1)/2);
   if(!plaza){/* round5-traffic "Paths and pavements": the town's 2 m on BOTH sides (RL.roadPave), the west one new (the lamps stand on it) */
    for(const [va,vb] of [[R.half,PV],[-PV,-R.half]] as const){soup(RL_PAVE,z).quad(off(s0,va,y0),off(s1,va,y1),off(s1,vb,y1),off(s0,vb,y0),under);
    {const c=[off(s0,va,0),off(s0,vb,0),off(s1,va,0),off(s1,vb,0)],xs=c.map(q=>q[0]),zs=c.map(q=>q[2]);t.surfaceAreas.push({kind:PAVING,x:(Math.min(...xs)+Math.max(...xs))/2,z:(Math.min(...zs)+Math.max(...zs))/2,w:Math.max(...xs)-Math.min(...xs),d:Math.max(...zs)-Math.min(...zs)});}}
    for(const v of [-PV,PV]){const a=off(s0,v,y0),b=off(s1,v,y1),k=Math.sign(v),c=off(s1,v+k*footRamp(b[0],b[2]),-.16),d=off(s0,v+k*footRamp(a[0],a[2]),-.16);soup(shore()?RL_PAVE:'#a8a091',z).quad(a,b,c,d,inside);}}
   for(let c=Math.ceil((s0-1)/6)*6;c-1<s1;c+=6){if(c<RL_S.n+6||c>RL_S.s-6||(c+1>SHUTTLE_XING.s0&&c-1<SHUTTLE_XING.s1))continue;const da=Math.max(s0,c-1),db=Math.min(s1,c+1);if(db-da<.05)continue;
    paintRow(-RL.dash.w/2,RL.dash.w/2,(da-s0)/(s1-s0||1),(db-s0)/(s1-s0||1));}}
  else if(!inXing(sm))for(let d=Math.ceil(s0/DASH)*DASH;d<s1;d+=DASH){const da=d,db=Math.min(s1,d+DASH/2);if(db-da<.2)continue;const ya=top(lift(da)),yb=top(lift(db));
   /* ROUND4-Q3 (T2): a dash's corners on the row's own asphalt (interpolated between the row's two cross-sections), not the ground at the dash */
   const on=(d:number,v:number)=>{const t2=(d-s0)/(s1-s0||1),p=offA(s0,v,y0+MARK),q=offA(s1,v,y1+MARK);return [p[0]+(q[0]-p[0])*t2,p[1]+(q[1]-p[1])*t2,p[2]+(q[2]-p[2])*t2];};void ya;void yb;
   soup(C.white,z).quad(on(da,-.06),on(db,-.06),on(db,.06),on(da,.06),under);}}
 // the lane arrows (one per lane at each plaza edge, pointing the way that lane runs: keep right like the island's traffic)
 for(const [sa,dir,v] of [[P0+6,1,-R.lane],[P1-6,-1,R.lane],[P1-14,1,-R.lane],[P0+14,-1,R.lane]] as const){const p=shuttleAt(sa),z=p.z,y=INLAY+MARK,o=soup(C.white,z),u=[p.x,g(p.x,z)-1,z];
  o.quad(off(sa-dir*1.6,v-.12,y),off(sa+dir*.4,v-.12,y),off(sa+dir*.4,v+.12,y),off(sa-dir*1.6,v+.12,y),u);o.quad(off(sa+dir*.4,v-.55,y),off(sa+dir*1.3,v,y),off(sa+dir*1.3,v,y),off(sa+dir*.4,v+.55,y),u);}
 // the ZEBRA crossing on the plaza's entrance axis (z -61.5..-45.5): white bars across the road, one a metre
 {/* ROUND4-Q5 (owner: the walk's width matching the zebra's): the bars span the central walk's 12 m (z S2z-6..S2z+6, landscape.ts FC_WALK),
    on the axis; the flush deck stays the 16 m crossing */const sa=shuttleSAtZ(ZEBRA_Z[0]),sb=shuttleSAtZ(ZEBRA_Z[1]);for(let d=sa+.25;d+.5<=sb;d+=1){const p=shuttleAt(d),o=soup(C.white,p.z);o.quad(off(d,-R.half+.3,INLAY+MARK),off(d+.5,-R.half+.3,INLAY+MARK),off(d+.5,R.half-.3,INLAY+MARK),off(d,R.half-.3,INLAY+MARK),[p.x,g(p.x,p.z)-1,p.z]);}
  {const xa=SHUTTLE_XING.s0,xb=SHUTTLE_XING.s1;t.surfaceAreas.push({kind:PAVING,x:shuttleAt((xa+xb)/2).x,z:shuttleAt((xa+xb)/2).z,w:2*R.half,d:SHUTTLE_XING.width});}}
 // the stop boxes on the road (yellow, the lane's bay): every stop's west (southbound) lane; the Stadium's east (northbound) lane too
 if(ON)for(const stp of SHUTTLE_STOPS)for(const v of stp.id==='stadium'?[-R.lane,R.lane]:[-R.lane]){const a=stp.sMid-SHUTTLE_PLATFORM.len/2,b=stp.sMid+SHUTTLE_PLATFORM.len/2,y=top(lift(stp.sMid))+MARK,p=shuttleAt(stp.sMid),o=soup(C.edge,p.z),u=[p.x,g(p.x,p.z)-1,p.z];
  /* ROUND4-Q3 (audit: "the yellow box's outer line lies exactly on the white road edge line"): the long lines inside the lane (v +-1.06..1.18,
     7 cm clear of the edge line), the end bars between them */
  /* ROUND4-Q3 (T2: a 12 m bay line hung up to 5 cm under the road between its ends): cut at the road's own row breaks, each piece on the asphalt's plane */
  const yb=(q:number)=>top(lift(q))+MARK+.008/* the bays' 12 m boxes on the pond stop's slope */,cuts=[a,...rowsS.map(r=>r[0]).filter(q=>q>a&&q<b),b];
  for(let i=0;i+1<cuts.length;i++){const c0=cuts[i],c1=cuts[i+1];for(const e of [-1,1])o.quad(offA(c0,v+e*BAY.i,yb(c0)),offA(c1,v+e*BAY.i,yb(c1)),offA(c1,v+e*BAY.o,yb(c1)),offA(c0,v+e*BAY.o,yb(c0)),u);}
  for(const d of [a,b-.12])o.quad(offA(d,v-BAY.o,yb(d)),offA(d+.12,v-BAY.o,yb(d+.12)),offA(d+.12,v+BAY.o,yb(d+.12)),offA(d,v+BAY.o,yb(d)),u);void y;}
 // ---- the three stops ----
 const P=SHUTTLE_PLATFORM;
 if(ON)for(const stp of SHUTTLE_STOPS){const sm=stp.sMid,p=shuttleAt(sm),vC=-(P.v0+P.depth/2),c=off(sm,vC,0),y0=g(c[0],c[2]),top=y0+P.y,tx=p.tx,tz=p.tz,z=p.z;
  // the platform: a box (top + sides), the yellow edge strip on the track side, a ramp at each end (step-free)
  soup(C.platformSide,z).box(c[0],y0+P.y/2-.04,c[2],tx,tz,P.len/2,P.depth/2,P.y/2+.04);
  {/* ROUND4-Q3 (T2): the deck's paint 16 mm over the box's top (was 2 / 4 mm: coplanar) */const a=off(stp.s0,-P.v0-.02,P.y+.016),b=off(stp.s1,-P.v0-.02,P.y+.016),cc=off(stp.s1,-P.v0-.42,P.y+.016),d=off(stp.s0,-P.v0-.42,P.y+.016);soup(C.edge,z).quad(a,b,cc,d,[c[0],y0-1,c[2]]);
   const e=off(stp.s0,-P.v0-.42,P.y+.016),f=off(stp.s1,-P.v0-.42,P.y+.016),h=off(stp.s1,-P.v0-P.depth,P.y+.016),i=off(stp.s0,-P.v0-P.depth,P.y+.016);soup(C.platform,z).quad(e,f,h,i,[c[0],y0-1,c[2]]);}
  /* round3-finish (RIDES-QA T2a: the Sands pad's end read as a kerb): the deck's top is the CENTRE's ground + P.y, but the ramp was drawn
     to the END's ground + P.y (on a slope a step of up to 0.25 m) and walked as two steps up to it (then 0.33 m onto the deck): now the
     ramp runs from the deck's own top, flush, to the ground, and walks as three even steps (each <= a third of the rise) */
  const flush=(s:number,v:number)=>{const r=off(s,v,0);r[1]=top;return r;};
  for(const [se,dir] of [[stp.s0,-1],[stp.s1,1]] as const){const RL=3.2,a=flush(se,-P.v0),b=flush(se,-P.v0-P.depth),cc=off(se+dir*RL,-P.v0-P.depth,0),d=off(se+dir*RL,-P.v0,0);
   soup(C.platform,z).quad(a,b,cc,d,[c[0],y0-2,c[2]]);soup(C.platformSide,z).quad(b,off(se,-P.v0-P.depth,0),cc,cc,[c[0],y0,c[2]]);
   // the ramp as three walk steps (walk surfaces are flat boxes), each a third of the ramp's length
   for(const k of [1/6,.5,5/6]){const q=off(se+dir*RL*k,vC,0),gq=q[1];surface(q[0],q[2],P.depth+Math.abs(tx)*RL/3,Math.abs(tz)*RL/3+Math.abs(tx)*P.depth,gq+(top-gq)*(1-k));}}
  // walk surface: the whole deck (axis-aligned: the line is within 3 deg of north along every platform)
  surface(c[0],c[2],P.depth+Math.abs(tx)*P.len,P.len*Math.abs(tz)+P.depth*Math.abs(tx),top);
  // shelter at the back (west) edge, 4.4 m long, middle of the platform: 2 posts, a back pane, a roof
  {const u0=-1.6,back=-P.v0-P.depth+.25,o=soup(C.timber,z);for(const du of [-2.1,2.1]){const q=off(sm+u0+du,back,0);o.box(q[0],top+1.2,q[2],tx,tz,.07,.07,1.2);collideO(q[0],q[2],tx,tz,.12,.12,'shelter-post');}
   const r=off(sm+u0,back+.7,0);soup(C.roof,z).box(r[0],top+2.45,r[2],tx,tz,2.4,.95,.05);const pn=off(sm+u0,back,0);soup(C.pane,z).box(pn[0],top+1.25,pn[2],tx,tz,2.05,.03,.85);
   // bench under it, facing the track (east): seat, back, two legs
   const bs=off(sm+u0,back+.45,0),bk=off(sm+u0,back+.2,0),bb=soup(C.bench,z);bb.box(bs[0],top+.45,bs[2],tx,tz,.8,.2,.035);bb.box(bk[0],top+.72,bk[2],tx,tz,.8,.03,.16);
   {const q=off(sm+u0,back+.4,0);soup(C.cap,z).box(q[0],top+.21,q[2],tx,tz,.6,.04,.21);}/* one iron frame under the seat */collideO(bs[0],bs[2],tx,tz,.85,.3,'bench');}
  // park lamp at the north end of the platform's back edge
  /* round3-finish (RIDES-QA T2a: the walk from the Kick-about Sands halt stalled at (-104.1,-184.5)): at Sands the link from the halt lands
     on THIS end of the pad, straight into the lamp; that stop's lamp stands at the pad's south end (past the board's legs) instead */
  {const q=off(stp.id==='sands'?stp.s1-.97/* round3-finish: against the board's south leg (0.61 m between them made a walker pocket) */:stp.s0+1.2,-P.v0-P.depth+.35,0);let head=top;prop('lamp',()=>{head=lampPost(put,q[0],q[2],top,'park');});collide({x:q[0],z:q[2],w:.42,d:.42},'lamp');
   /* night-n3: its pool + head halo (NIGHT-SPEC N3.2: a pool under every stadium-land lamp; the island's one glow-spot draw, Night only) */glowSpot(q[0],head,q[2],top+.03,LAMP_POOL.r,LAMP_POOL.halo);glowSpot(q[0],head,q[2],top+.03,LAMP_POOL.core,0)/* night-merge: stacked core */;}
  // name board on two legs at the platform's south part, facing EAST (the track, the footpath, the tram's windows)
  {const u=4.3,bw=3.5,bh=.82,yb=top+2.05,q=off(sm+u,-P.v0-P.depth+.3,0),o=soup(C.board,z);o.box(q[0],yb,q[2],tx,tz,bw/2,.04,bh/2);
   for(const du of [-1.45,1.45]){const l=off(sm+u+du,-P.v0-P.depth+.3,0);soup(C.cap,z).box(l[0],top+(yb-bh/2-top)/2,l[2],tx,tz,.04,.04,(yb-bh/2-top)/2);collideO(l[0],l[2],tx,tz,.08,.08,'board-leg');}
   // the face (looking EAST): the name big, a green band with "STADIUM SHUTTLE" small. Seen from the east a viewer's right hand is
   // north, so the letters run from south to north (along -tangent).
   const out=[q[0]-tz*5,yb,q[2]+tx*5];
   const letters=(txt:string,px:number,yc:number,v:number)=>{const W=txt.length*6-1,o2=soup(C.ink,z),f=off(sm+u,v,0);
    for(let i=0;i<txt.length;i++){const gl=GLYPHS[txt[i]];if(!gl)continue;for(const [cx,ry,w,h] of glyphRects(gl)){const a0=-(i*6+cx-W/2)*px,a1=a0-w*px,y1=yc+(3.5-ry)*px,y0=y1-h*px;
     o2.quad([f[0]+tx*a0,y0,f[2]+tz*a0],[f[0]+tx*a1,y0,f[2]+tz*a1],[f[0]+tx*a1,y1,f[2]+tz*a1],[f[0]+tx*a0,y1,f[2]+tz*a0],out);}}};
   const vb=-P.v0-P.depth+.3;letters(stp.name.toUpperCase(),Math.min(.036,(bw-.3)/(stp.name.length*6)),yb+.12,vb+.045);
   const band=off(sm+u,vb+.043,0);soup(C.green,z).quad([band[0]-tx*bw*.46,yb-.36,band[2]-tz*bw*.46],[band[0]+tx*bw*.46,yb-.36,band[2]+tz*bw*.46],[band[0]+tx*bw*.46,yb-.1,band[2]+tz*bw*.46],[band[0]-tx*bw*.46,yb-.1,band[2]-tz*bw*.46],out);
   letters(SHUTTLE_NAME.toUpperCase(),.024,yb-.23,vb+.047);}
 }
 // ---- the Stadium's second bay (northbound, EAST side): the waiting place is the plaza paving by the footpath; a shelter facing the
 // road and a name board (stadium-shuttle2) ----
 if(ON){const st=SHUTTLE_STOPS[1],sm=st.sMid,p=shuttleAt(sm),tx=p.tx,tz=p.tz,z=p.z,E=SHUTTLE_EAST_STOP,c=off(sm,E.back,0),top0=g(c[0],c[2])+INLAY,o=soup(C.timber,z);
  for(const du of [-2.1,2.1]){const q=off(sm+du,E.back,0);o.box(q[0],top0+1.2,q[2],tx,tz,.07,.07,1.2);collideO(q[0],q[2],tx,tz,.12,.12,'shelter-post');}
  const r=off(sm,E.back-.7,0);soup(C.roof,z).box(r[0],top0+2.45,r[2],tx,tz,2.4,.95,.05);soup(C.pane,z).box(c[0],top0+1.25,c[2],tx,tz,2.05,.03,.85);
  const bs=off(sm,E.back-.45,0),bk=off(sm,E.back-.2,0),bb=soup(C.bench,z);bb.box(bs[0],top0+.45,bs[2],tx,tz,.8,.2,.035);bb.box(bk[0],top0+.72,bk[2],tx,tz,.8,.03,.16);collideO(bs[0],bs[2],tx,tz,.85,.3,'bench');
  const q=off(sm-4.3,E.back,0);sign(q[0],q[2],-tz,tx,[st.name.toUpperCase()],z);}
 // ---- the interchange links to the Island Line (stadium-shuttle2; the main-line stops themselves are the "rail-stops" job): a paved
 // strip from each end stop toward where its main-line platform will stand, and a "STADIUM SHUTTLE" sign there facing the train ----
 for(const [li,L0] of SHUTTLE_LINKS.entries()){if(!ON){/* round5-traffic (owner: "two parallel routes to the rail halt", "a leftover of the removed bus stop"): no paved halt link with the bus service off: the park footpath from each link's zebra is the one route; the WALK sign stays */sign(L0.sign[0],L0.sign[1],L0.face[0],L0.face[1],['STADIUM',li?'< WALK':'WALK ^'],L0.to[1]);continue;}/* ROUND4-Q10 off: each link starts on the new pavement at the road's corner (north z -165, south z 79) */const L=ON?L0:{...L0,from:[L0.from[0],li?79:-165] as const},dx=L.to[0]-L.from[0],dz=L.to[1]-L.from[1],len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len,nx=uz,nz=-ux,hw=L.width/2,n=Math.ceil(len/4),o=soup(C.platform,L.to[1]);
  for(let i=0;i<n;i++){const a=i/n*len,b=(i+1)/n*len,P2=(t2:number,v:number)=>{/* ROUND4-Q10 off: the slanted south link's start edge slides along the link onto the pavement's edge z 79 */if(!ON&&li&&t2===0){const bx=L.from[0]+nx*v,bzz=L.from[1]+nz*v,k=(79-bzz)/uz;return [bx+ux*k,g(bx+ux*k,79)+.03,79];}const x=L.from[0]+ux*t2+nx*v,zz=L.from[1]+uz*t2+nz*v;return [x,g(x,zz)+.03,zz];};o.quad(P2(a,-hw),P2(b,-hw),P2(b,hw),P2(a,hw),[L.from[0],-50,L.from[1]]);}
  /* merge-a: one rect per 4 m piece (the paved footprint: no decal / tuft on it; a diagonal link's one bounding box cleared 10 x 34 m of lawn) */
  for(let i=0;i<n;i++){const a=i/n*len,b=(i+1)/n*len,ax=L.from[0]+ux*a,az=L.from[1]+uz*a,bx=L.from[0]+ux*b,bz=L.from[1]+uz*b;t.surfaceAreas.push({kind:PAVING,x:(ax+bx)/2,z:(az+bz)/2,w:Math.abs(bx-ax)+Math.abs(nx)*L.width,d:Math.abs(bz-az)+Math.abs(nz)*L.width});}
  /* merge-a: where a link meets a raised platform's back (Kick-about Sands halt, 0.55 m), one 0.7 m step at half its height across the
     link's width (a drawn box + a walk surface): the climb is two easy rises (the island's step rule is 0.35 m), not one 0.55 m kerb */
  if(L.step){const a=len-1,b=len-.3,cx=L.from[0]+ux*(a+b)/2,cz=L.from[1]+uz*(a+b)/2,g0=g(cx,cz),h=L.step/2;soup(C.platform,L.to[1]).box(cx,g0+h/2,cz,ux,uz,(b-a)/2,hw,h/2);
   surface(cx,cz,Math.abs(ux)*(b-a)+Math.abs(nx)*L.width,Math.abs(uz)*(b-a)+Math.abs(nz)*L.width,g0+h);}
  sign(L.sign[0],L.sign[1],L.face[0],L.face[1],ON?['STADIUM','SHUTTLE']:['STADIUM',li?'< WALK':'WALK ^']/* ROUND4-Q10: north: straight on (south) to the stadium; south: to the reader's left (north) */,L.to[1]);}
 /** A name board on two legs facing (fx, fz) (a unit vector from the board toward its reader): dark board, cream letters, a green band. */
 function sign(x:number,z:number,fx:number,fz:number,lines:string[],cz:number){const y0=g(x,z),bw=2.6,bh=.4+lines.length*.36,yb=y0+2.0,rx=fz,rz=-fx/* the reader's right */,o=soup(C.board,cz);
  o.box(x,yb,z,-fz,fx,bw/2,.04,bh/2);for(const du of [-1.1,1.1]){const lx=x+rx*du,lz=z+rz*du;soup(C.cap,cz).box(lx,y0+(yb-bh/2-y0)/2+.02,lz,-fz,fx,.04,.04,(yb-bh/2-y0)/2);collide({x:lx,z:lz,w:.16,d:.16},'sign-leg');}
  const fx0=x+fx*.045,fz0=z+fz*.045,out=[x-fx*5,yb,z-fz*5],ink=soup(C.ink,cz),px=.042;
  lines.forEach((txt,li)=>{const W=txt.length*6-1,yc=yb+bh/2-.3-li*.36;for(let i=0;i<txt.length;i++){const gl=GLYPHS[txt[i]];if(!gl)continue;for(const [cx,ry,w,h] of glyphRects(gl)){const a0=(i*6+cx-W/2)*px,a1=a0+w*px,y1=yc+(3.5-ry)*px,y0b=y1-h*px;
   ink.quad([fx0+rx*a0,y0b,fz0+rz*a0],[fx0+rx*a1,y0b,fz0+rz*a1],[fx0+rx*a1,y1,fz0+rz*a1],[fx0+rx*a0,y1,fz0+rz*a0],out);}}});
  soup(C.green,cz).quad([fx0-rx*bw*.46,yb-bh/2+.06,fz0-rz*bw*.46],[fx0+rx*bw*.46,yb-bh/2+.06,fz0+rz*bw*.46],[fx0+rx*bw*.46,yb-bh/2+.16,fz0+rz*bw*.46],[fx0-rx*bw*.46,yb-bh/2+.16,fz0-rz*bw*.46],out);}
 // ---- hedges between the track and the footpath (park stretches; 6 m pieces, gaps mid-way) ----
 const HEDGE=[[-165,-130],[-120,-82],[-26,18]] as const;/* none by the pond (the walk round the buffer stays open) */
 if(ON)for(const [za,zb] of HEDGE)for(let zz=za;zz+6<=zb+1e-6;zz+=6.5){const s=(shuttleSAtZ(zz)+shuttleSAtZ(zz+6))/2,p=shuttleAt(s),q=off(s,3.5,0);soup(C.hedge,p.z).sides(q[0],q[1]+.38,q[2],p.tx,p.tz,3,.28,.4);collideO(q[0],q[2],p.tx,p.tz,3,.3,'hedge');}
 // ---- ROUND4-Q10: the links to the town, the corners, their paint and the street lamps (roadLink.ts / roadLinkBuild.ts) ----
 const link=ON?null:buildRoadLink({soup,g,put,prop,collide,surfaceAreas:t.surfaceAreas,C:{asphalt:C.asphalt,white:C.white,pave:RL_PAVE/* the town's pavement (world.ts roadSurface) as a FrontSide paint (round5-tune) */,skirt:'#a8a091'},roadY:ROAD_Y,mark:MARK});
 // ---- the soups -> meshes (painted, keyed to the line's cell column) ----
 soups.forEach((sp,k)=>{const [paint,cell,ns]=k.split('|');const cz=(+cell.split(':')[1]+.5)*50,cx=-103,geo=sp.geometry(cx,cz);if(!geo)return;
  const m=put(geo,paint,cx,0,cz);m.userData.shuttle=true;if(!ON&&(paint===C.asphalt||paint===RL_PAVE))m.userData.vertexTint=rlGroundTint(geo,paint===C.asphalt,cx,cz);if(sp.tn){const own=new Float32Array(sp.tn),was=m.userData.vertexTint as Float32Array|undefined;if(was)for(let i=0;i<own.length;i++)own[i]*=was[i];m.userData.vertexTint=own;}/* Z2: tinted soups (the halt path's sand edges) */if(ns){m.castShadow=false;m.userData.paintNoShadow=true;/* the cell's no-shadow PAINT batch (world.ts paintNoShadow) */}});
 for(let i=n0;i<town.children.length;i++){const top=town.children[i];top.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh)return;/* put()'s own shadow flag, as the Island Line's pieces: they join the park cells' existing batches (+0 draws; a no-shadow piece made a batch of its own in 5 cells: Node A/B +6) */m.userData.batchCell=shuttleCell(top.position.z);if(!ON){const mm=m.material as T.MeshStandardMaterial,to=LENS_CELL[m.userData.batchCell as string];if(to&&mm&&mm.color&&'#'+mm.color.getHexString()===LAMP_LENS)m.userData.batchCell=to;}st.meshes++;
  /* round5: the south link's lamps (RL_NS: east of the road's corner in cell -3:1): the painted lamp body casts no shadow, as the link's
     pieces, so it joins the cell's no-shadow paint batch (the shadow batch stretched to x -38 = a GLOBAL chunk): 3 lamps, flat comic shadows only */
  if(!ON&&!m.userData.shuttle&&RL_NS(top.position.x,top.position.z)&&m.castShadow){m.castShadow=false;m.userData.paintNoShadow=true;}
  const gm=m.geometry,tr=(gm.index?gm.index.count:gm.getAttribute('position').count)/3;st.triangles+=tr;const key=m.userData.shuttle?'line':'lamps';st.tris[key]=(st.tris[key]??0)+tr;});}
 {const R=WEST_RAMP,y0=g(R.x0,R.z)+R.lift,hw=R.w/2,pos:number[]=[],quad=(a:number[],b:number[],c:number[],d:number[],n:readonly number[])=>{const e1=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],e2=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],nn=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];const v=[a,b,c,d];for(const i of (nn[0]*n[0]+nn[1]*n[1]+nn[2]*n[2]<0?[0,2,1,0,3,2]:[0,1,2,0,2,3]))pos.push(...v[i]);};
  const cx=(R.x0+R.x1)/2,P=(x:number,y:number,z:number)=>[x-cx,y,z-R.z];
  quad(P(R.x0,y0,R.z-hw),P(R.x1,R.top,R.z-hw),P(R.x1,R.top,R.z+hw),P(R.x0,y0,R.z+hw),[0,1,0]);// the ramp's top
  for(const sg of [-1,1]){const z=R.z+sg*hw;quad(P(R.x0,y0,z),P(R.x1,R.top,z),P(R.x1,g(R.x1,z)-.1,z),P(R.x0,g(R.x0,z)-.1,z),[0,0,sg]);}// its two sides
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.computeVertexNormals();
  const m=put(geo,C.platform,cx,0,R.z);m.castShadow=false;m.userData.paintNoShadow=true;m.userData.batchCell=Math.floor(cx/100)*2+':'+Math.floor(R.z/100)*2/* the land's west tile batch (landscapeBuild s2LandZoneCell) */;st.meshes++;st.triangles+=pos.length/9;st.tris.ramp=pos.length/9;
  for(let k=0;k<R.steps;k++){const xa=R.x0+(R.x1-R.x0)*k/R.steps,xb=R.x0+(R.x1-R.x0)*(k+1)/R.steps;surface((xa+xb)/2,R.z,Math.abs(xb-xa),R.w,y0+(R.top-y0)*(k+.5)/R.steps);}
  t.surfaceAreas.push({kind:PAVING,x:cx,z:R.z,w:Math.abs(R.x1-R.x0),d:R.w});}
 if(link){st.link=link;for(const [k,v] of Object.entries(link.tris))st.tris['road:'+k]=v;}
 (town.userData as {shuttle?:ShuttleStats}).shuttle=st;
 return st;
}
