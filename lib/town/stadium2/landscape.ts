// Stadium 2 landscape (stadium-dress, Dec 10 2026): THE PLAN (pure data + rules, no three.js) for the land round the new bowl: the
// forecourt's paving pattern, trees, planters, benches and lamps; perimeter hedges; a ring of trees between the bowl and the terrace's
// edge; groves; the West station walk; palms and rocks on the new shore; a kerb + low shrubs where the forecourt paving meets the grass.
// landscapeBuild.ts places it with the island's own builders (broadleaf trees / palms / benches / planters / lamp posts / hedge clumps)
// before the batch pass, so it is baked into the switch-on island (FI_BAKE_S2) and joins the chunk batches: no new material, texture or
// program, nothing built on the phone at load on the pre-built path. Every candidate passes `s2KeepClear` (walk lines, gate mouths,
// store walk-ups, machines, arrival, the station strip) here, and the world's own checks (colliders, track, shore, terrace) at build.
import {S2_FORECOURT,S2_ARRIVAL,S2_GATE_WALK,S2_STATION_PIN,S2_TERRACE,S2_CROSSINGS,S2_STADIUM} from '../stadium2Land';
import {s2Gates,s2Footprint} from './layout';
import {onS2Walk,s2WalkStrip,S2_WALK,type WalkPair} from './perimeterWalk';
import {parkPathLines,segDistance,TRAIL_WIDTH,STADIUM2,onApron,BOWL_APRON} from '../westParkLayout';
import {globePlace} from './globe/placement';
import {S2C_DRESS} from './palette';/* polish2-merge: the dress roles */

export type LTree={x:number;z:number;s:number;kind:'broad'|'pine';zone:string};
export type LFlat={x:number;z:number;w:number;d:number;c:string;y:number;zone:string};
export type LHedge={x:number;z:number;w:number;d:number;zone:string};
export type LSeat={x:number;z:number;face:'N'|'S'|'E'|'W'};
export type LPoint={x:number;z:number;zone:string};
export type LSeg={a:[number,number];b:[number,number];zone:string};
export type LandscapePlan={trees:LTree[];flats:LFlat[];hedges:LHedge[];planters:LPoint[];benches:LSeat[];lamps:LPoint[];shrubs:LPoint[];
 palmSpots:{z:number;h:number}[];kerb:LSeg[];
 /** night-n3: the plaza's border course (PLAZA_BORDER), inside the apron kerb */border:LSeg[];
 /** stadium-ground2: the perimeter walk's cross-sections (perimeterWalk.ts) and the arc ranges not laid (the shop walk already paves them) */
 walk:WalkPair[];walkSkip:[number,number][]};

/** Colours (vertex paint on the shared batch paint). Paving tones sit between the apron's '#eddfbb' and the trails' rim '#cdbb93'. */
/** polish2-P3 (audit A5: the forecourt's joints were lighter than the field AND lay under the apron's surface: invisible): the visible
 *  joint grid is drawn by the bowl's dress (runtime, dress.ts s2Dress 12.) in this darker tone just over the apron; the baked joints are
 *  left as they were, so the forecourt tile that rides in the global pack (loaded at the town square) stays byte-identical */
export const PLAZA_JOINT={c:S2C_DRESS.plazaJoint,y:-.038,w:.14} as const;
/** night-n3 (Dec 12 2026, owner's N3 picture: "the south half is a huge blank slab, no border along the plaza's edge"): the 5 m joint
 *  grid carried over the REST of the plaza (baked land flats, plan zone 'plaza-joint': the dress draws the forecourt + the globe's square)
 *  and a border course (`w` m, `in` m inside the apron's kerb line, the perimeter walk's edge stone and level). Neither is laid in the
 *  forecourt's 100 m tile (GLOBAL_TILE: its land batch rides in the global pack loaded at the town square: left byte-identical), on a
 *  walk, a trail or a gate walk. */
export const PLAZA_BORDER={in:.6,w:.7,step:3} as const;
/** The land tile ('-4:-2' = x -200..-100, z -100..0) whose batch is in the GLOBAL pack: nothing new is laid there (landscapeBuild GLOBAL_TILES). */
export const GLOBAL_TILE='-4:-2';
/** landscapeBuild s2LandZoneCell (100 m pack tile key), repeated here (landscapeBuild imports this file). */
export const landTile=(x:number,z:number)=>Math.floor(x/100)*2+':'+Math.floor(z/100)*2;
/** night-n3 (NIGHT-SPEC N3.2: "<= 6 new posts where the plaza is blank"): park lamps on the south plaza's open paving (along its curved
 *  edge), at the pond stair's top and on the Gate B walk. Each is ~512 triangles with its far twin (LAND batches, not the bowl). */
export const N3_LAMPS:readonly (readonly [number,number,string])[]=[[-196,28,'south-plaza'],[-176,31,'south-plaza'],[-157,24,'south-plaza'],[-143,10,'south-plaza'],[-178.5,58,'pond-stair'],[-197,55,'gate-b-walk']];
export const LAND_C={walk:'#cdb68d',walkEdge:'#a38d68',joint:'#d3bf98',pitPave:'#a8977a',pitGrass:'#5f7f52',kerb:'#c4b28c',hedge:'#5d8a4f',gateWalk:'#e4d4ae'} as const;
/** Heights of the flat layers over the apron (-0.05: -0.08 + its 3 cm lift with elevation on) / the trails (-0.015) / the ground: joints < walks < edges (each a few cm above the one under it). */
/** A forecourt-row tree's paved pit (stadium-ground: r 1.5). */
export const FC_PIT={r:1.5} as const;
export const LAND_Y={joint:-.062,/* fix5: 12 mm under the kerb (-.05; was 6 mm: the coplanar sweep) */walk:-.032,edge:-.018,pit:-.068/* stadium-ground2: in the paving: 12 mm over the apron (-.08), under the joints (-.062), which stop at its rim (was -.044, 3.6 cm proud) */,kerb:-.05,grassPit:-.098/* stadium-ground: 14 mm over the lawn (-.112; was -.07: a disc hanging 4 cm up) */,gateWalk:-.008} as const;/* stadium-fix2 (VERIFY-DEC11 #9): the overlapping flats were 3-6 mm apart and striped (z-fighting) at the game camera's 45 m: now >= 12 mm */
/** ROUND3-R3 (audit #5, A-02 / R-02: "the south half is an empty slab"): a 5-A-SIDE COURT painted on the south plaza (football purpose:
 *  a small-sided pitch kids can read and play on: flat paint, walkable, the ball rolls on it), two rows of low step seats behind its west
 *  goal (solid: landscapeBuild adds their colliders), six trees in paved pits round it. The paint and seats are the bowl's DRESS (dress.ts
 *  13., runtime, 0 draws, nothing baked in the forecourt tile); the trees are land (baked). `x`/`z` centre, `w` along x, `d` along z;
 *  `seats`: the step seats' footprint (2 rows, `rise` m each, `row` m deep). `keep`: the court's walk-clear rect (nothing stands there). */
export const S2_COURT={x:-158,z:-23,w:30,d:18,line:.12,circleR:3,box:{d:6,w:9},goal:{w:5,h:2,depth:1.1},seats:{x0:-177.6,x1:-175.8,z0:-33,z1:-13,rise:.45,row:.9},
 keep:{minX:-178.2,maxX:-142,minZ:-33.6,maxZ:-12.4},trees:[[-170,-37],[-158,-37],[-146,-37],[-138.5,-29],[-138.5,-17],[-181.5,-23]] as readonly (readonly [number,number])[]} as const;
/** Inside the court's keep-clear rect (+ m). */
export const inS2Court=(x:number,z:number,m=0)=>{const K=S2_COURT.keep;return x>K.minX-m&&x<K.maxX+m&&z>K.minZ-m&&z<K.maxZ+m;};
/** ROUND3-R3 (A-02-phone: "a blank tan slab"): the central walk's joints (dress.ts 13.): two long joints 5 m apart on the walk's axis and a
 *  0.7 m border course inside each edge strip, in the edge tone, 12 mm over the baked edge strips (y over the apron datum). */
export const WALK_JOINT={y:-.006,w:.14,border:.7,lines:[-2.5,2.5]} as const;
/** The forecourt's central walk (Main Entrance -> the park walk) and the shop walk along the east facade (the Main Entrance -> both shops). */
export const FC_WALK={minX:-205,maxX:-131,minZ:S2_STADIUM.z-6,maxZ:S2_STADIUM.z+6} as const;/* stadium-fix2: on the entrance axis (the arrival moved off it) */
/* stadium-shape (Dec 11 2026, owner: the shops live in the east facade's store bays, not on the plaza): the cross walk between the two
   kiosks became the SHOP WALK, a 5.5 m paved strip along the facade from the central walk to the far end of each bay (layout.ts s2Stores:
   north bay z -100.5..-74.5 = Club Shop, south bay z -32.5..-6.5 = Matchday Store; facade x -205) */
export const FC_SHOP_WALK={minX:-204.9,maxX:-199.4,minZ:S2_STADIUM.z-47,maxZ:S2_STADIUM.z+47} as const;
/** The 6 m strips in front of the two shop bays (from the bay back x -206.5 to 6 m out of the facade): nothing stands there. */
export const S2_SHOP_STRIPS:readonly {minX:number;maxX:number;minZ:number;maxZ:number}[]=[{minX:-206.5,maxX:-199,minZ:-100.5,maxZ:-74.5},{minX:-206.5,maxX:-199,minZ:-32.5,maxZ:-6.5}];
/** The shop fronts' walk-ups (the middle of each bay's walk-up line, storeFronts.ts STORE_FRONT.walk; tests/island-connectivity.cjs points) and the vending machines (Town.tsx) */
export const S2_WALKUPS:readonly (readonly [number,number])[]=[[-203.7,-87.5],[-203.7,-19.5]];
/* stadium-join2: the machines moved into the north ring's bay (concourseData CONCOURSE_BAY; stadiumShops.ts): no forecourt row is kept clear any more */
export const S2_MACHINES:readonly (readonly [number,number])[]=[];

const segDist=(x:number,z:number,pts:readonly (readonly [number,number])[])=>{let best=Infinity;for(let i=0;i+1<pts.length;i++){const [ax,az]=pts[i],[bx,bz]=pts[i+1],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));best=Math.min(best,Math.hypot(x-ax-t*dx,z-az-t*dz));}return best;};
/** Inside the new terrace (y 4.2), `margin` m in from its rounded edge. */
export function onS2Terrace(x:number,z:number,margin=0){const R=S2_TERRACE,qx=Math.abs(x-R.x)-(R.w/2-R.r),qz=Math.abs(z-R.z)-(R.d/2-R.r);
 return Math.hypot(Math.max(qx,0),Math.max(qz,0))+Math.min(Math.max(qx,qz),0)-R.r<=-margin;}

/** Why a prop / collider of radius r may NOT stand at (x, z) (null = it may). Walk lines and doorways only: the world's own colliders,
 *  the track, the shore and the terrace's wall are checked by the builder. `flat` pieces (paving) skip this. */
export function s2KeepClear(x:number,z:number,r:number):string|null{
 const W=S2_GATE_WALK;if(segDist(x,z,W.path)<W.half+.6+r)return 'gate-walk';
 for(const g of s2Gates()){const dx=x-g.x,dz=z-g.z,out=dx*g.outX+dz*g.outZ,along=dx*g.alongX+dz*g.alongZ;if(out>-1-r&&out<10+r&&Math.abs(along)<g.width/2+3+r)return 'gate-mouth:'+g.id;}
 for(const b of S2_SHOP_STRIPS)if(x>b.minX-r&&x<b.maxX+r&&z>b.minZ-r&&z<b.maxZ+r)return 'store-walkup';
 for(const [mx,mz] of S2_MACHINES)if(Math.hypot(x-mx,z-mz)<4+r)return 'machines';
 if(Math.hypot(x-S2_ARRIVAL.x,z-S2_ARRIVAL.z)<6+r)return 'arrival';
 if(x>FC_WALK.minX-1-r&&x<FC_WALK.maxX+3+r&&z>FC_WALK.minZ-1-r&&z<FC_WALK.maxZ+1+r)return 'central-walk';
 if(x>FC_SHOP_WALK.minX-1-r&&x<FC_SHOP_WALK.maxX+.5+r&&z>FC_SHOP_WALK.minZ-1-r&&z<FC_SHOP_WALK.maxZ+1+r)return 'shop-walk';
 const P=S2_STATION_PIN;if(Math.abs(x-P.x)<P.w/2+2+r&&Math.abs(z-P.z)<P.d/2+2+r)return 'station';
 for(const [cx,cz] of Object.values(S2_CROSSINGS))if(Math.hypot(x-cx,z-cz)<9+r)return 'crossing';
 const f=s2Footprint();if(x>f.minX-.5-r&&x<f.maxX+.5+r&&z>f.minZ-.5-r&&z<f.maxZ+.5+r)return 'bowl';
 /* stadium-ground2: nothing stands on the perimeter walk / a gate apron (the walking width) or on a park trail */
 if(onS2Walk(x,z,r+.4))return 'perimeter-walk';
 if(inS2Court(x,z,r))return 'court';/* ROUND3-R3: the 5-a-side court + its step seats */
 if(STADIUM2)for(const l of (trailLines??=parkPathLines()))if(segDistance(x,z,l)<TRAIL_WIDTH/2+.4+r)return 'trail';
 return null;}
let trailLines:ReturnType<typeof parkPathLines>|null=null;

export function s2LandscapePlan():LandscapePlan{
 const F=S2_FORECOURT,C=LAND_C,Y=LAND_Y,plan:LandscapePlan={trees:[],flats:[],hedges:[],planters:[],benches:[],lamps:[],shrubs:[],palmSpots:[],kerb:[],border:[],walk:[],walkSkip:[]};
 const flat=(x0:number,x1:number,z0:number,z1:number,c:string,y:number,zone:string)=>plan.flats.push({x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,c,y,zone});
 const tree=(x:number,z:number,s:number,zone:string,kind:'broad'|'pine'='broad')=>{if(!s2KeepClear(x,z,.6*s))plan.trees.push({x,z,s,kind,zone});};
 // ---- 2. THE FORECOURT -------------------------------------------------------------------------------------------------------------
 // joints every 5 m (a paving grid on the apron), the central walk with darker edges, the shop walk along the facade
 /* stadium-ground2 (owner: the paved pits read raised): the pits lie in the paving (LAND_Y.pit 12 mm over the apron, under the joint
    level), so every joint line stops at the pit's rim (cut round each forecourt-row pit, + 0.12 m) */
 const rowPits:[number,number][]=[];for(const z of [F.minZ+4,F.maxZ-4])for(let x=F.minX+4;x<=F.maxX-3;x+=8)if(!s2KeepClear(x,z,.6*1.55))rowPits.push([x,z]);
 for(const [x,z] of S2_COURT.trees)if(!s2KeepClear(x,z,.6*1.55))rowPits.push([x,z]);/* ROUND3-R3: the court trees' pits cut the joints too */
 const jointRuns=(c:number,a0:number,a1:number,acrossX:boolean)=>{const cuts:[number,number][]=[];for(const [px,pz] of rowPits){const d=Math.abs((acrossX?px:pz)-c),R=FC_PIT.r+.12;if(d<R+.07){const h=Math.sqrt(Math.max(0,R*R-Math.max(0,d-.07)**2)),m=acrossX?pz:px;cuts.push([m-h,m+h]);}}
  cuts.sort((p,q)=>p[0]-q[0]);const out:[number,number][]=[];let at=a0;for(const [u0,u1] of cuts){if(u0>at)out.push([at,Math.min(u0,a1)]);at=Math.max(at,u1);}if(at<a1)out.push([at,a1]);return out.filter(([u0,u1])=>u1-u0>.05);};
 for(let x=F.minX+5;x<F.maxX-.1;x+=5)for(const [z0,z1] of jointRuns(x,F.minZ,F.maxZ,true))flat(x-.07,x+.07,z0,z1,C.joint,Y.joint,'forecourt-joint');
 for(let z=F.minZ+5;z<F.maxZ-.1;z+=5)for(const [x0,x1] of jointRuns(z,F.minX,F.maxX,false))flat(x0,x1,z-.07,z+.07,C.joint,Y.joint,'forecourt-joint');
 const Wk=FC_WALK,Sh=FC_SHOP_WALK;flat(Wk.minX,Wk.maxX,Wk.minZ,Wk.maxZ,C.walk,Y.walk,'central-walk');
 for(const z of [Wk.minZ,Wk.maxZ])flat(Wk.minX,Wk.maxX,z-.3,z+.3,C.walkEdge,Y.edge,'central-walk-edge');
 for(let x=Wk.minX+6;x<Wk.maxX-1;x+=6)flat(x-.1,x+.1,Wk.minZ+.3,Wk.maxZ-.3,C.walkEdge,Y.edge,'central-walk-band');
 flat(Sh.minX,Sh.maxX,Sh.minZ,Wk.minZ,C.walk,Y.walk,'shop-walk');flat(Sh.minX,Sh.maxX,Wk.maxZ,Sh.maxZ,C.walk,Y.walk,'shop-walk');
 for(const [z0,z1] of [[Sh.minZ,Wk.minZ],[Wk.maxZ,Sh.maxZ]])flat(Sh.maxX-.25,Sh.maxX+.25,z0,z1,C.walkEdge,Y.edge,'shop-walk-edge');// the plaza-side edge (the facade is the other)
 // tree rows along both long edges (x: 8 m rhythm), each in a paved pit
 for(const z of [F.minZ+4,F.maxZ-4])for(let x=F.minX+4;x<=F.maxX-3;x+=8)tree(x,z,1.55/* stadium-ground (owner: the row read tiny on the 60 m forecourt): 1.15 -> 1.55, same kind and triangles */,'forecourt-row');
 for(const [x,z] of S2_COURT.trees)tree(x,z,1.55,'court');/* ROUND3-R3: round the 5-a-side court, the forecourt row's tree + paved pit */
 // the shops' setting (stadium-shape): per bay a bench pair facing the shop window (west) just off the shop walk, a planter between
 // them and one at the bay's far end: all east of the 6 m strip in front of the bay (S2_SHOP_STRIPS) and the walk's edge
 for(const [,wz] of S2_WALKUPS){const far=wz<S2_STADIUM.z?-1:1;
  plan.planters.push({x:-195.5,z:wz,zone:'store'},{x:-196,z:wz+far*11.5,zone:'store'});
  for(const dz of [-6,6])plan.benches.push({x:-195.5,z:wz+dz,face:'W'});}
 // planters either side of the Main Entrance's mouth; lamps along the central walk (the -189 pair marks where the shop walk branches off it)
 for(const z of [Wk.minZ-4.4,Wk.maxZ+4.4])plan.planters.push({x:-196.5,z,zone:'entrance'});// clear of the 4 m walk round the bowl (x -201) and the shop walk (stadium-shape: -198.4 -> -197.9)
 for(const x of [-189,-145])for(const z of [Wk.minZ-2.1,Wk.maxZ+2.1])/* 4 (a lamp post is ~500 triangles with its far twin: Dec 10 measure) */if(!s2KeepClear(x,z,.3))plan.lamps.push({x,z,zone:'forecourt'});
 for(const [x,z,zone] of N3_LAMPS)if(!s2KeepClear(x,z,.3))plan.lamps.push({x,z,zone});/* night-n3 */
 // ---- 3. THE SURROUNDINGS ------------------------------------------------------------------------------------------------------------
 // stadium-ground2: the perimeter hedges that hugged the walls stood in the new perimeter walk's width: gone (plan.hedges stays empty);
 // the walk's outer edge is planted instead (low shrubs, below), so the planting is outside the walk all the way round
 // the ring of trees between the bowl and the terrace's edge (west strip x -387..-370, north z -175..-156, south z 49..63)
 const f=s2Footprint();
 for(let z=f.minZ+6;z<=f.maxZ-4;z+=19)if(!s2KeepClear(-378.5,z,.6))/* the old spot's keep-clear: no new tree by the West Gate */tree(-380.5/* polish2-merge: 2 m further out (was -378.5): the wall-walk camera passed through their crowns */,z,1,'ring-west',Math.abs(z+100)<20?'pine':'broad');
 for(let x=f.minX+12;x<=f.maxX-6;x+=19)tree(x,-165.8,1.05,'ring-north',(Math.round(x/15)%3===0)?'pine':'broad');
 for(let x=f.minX+14;x<=f.maxX-6;x+=24)tree(x,57.6/* stadium-ground2: 3 m off the perimeter walk's edge (z 54.6; was 55.6) */,.85,'ring-south');
 // groves at the open corners east of the bowl (few, larger trees; the builder drops any that miss the terrace or touch a collider)
 for(const [x,z,s] of [[-180,-166,1.3],[-168,-170,1.2],[-157,-163,1.35],[-188,-152,1.15],[-139,-167,1.25],[-131,-155,1.2],
  [-189,56,1.2],[-174,55,1.05],[-140,48,1.25],[-131,40,1.15]] as const)tree(x,z,s,'grove');// stadium-plaza: the two west ones step off the pond-stair walk (x -182)
 // the West station walk: a paved strip on the terrace (stair top -> gate), low shrubs lining both sides, two lamps at the stair top
 {/* stadium-ground2: the stair-top -> gate strip is the West Gate's apron of the perimeter walk now (perimeterWalk.ts: it reaches the stair
     top): its own lighter strip is not laid (it lay over the apron as a second kind of paving) */
  /* stadium-merge2 (owner view): the low shrubs that lined this walk read as small pyramids close up (hedgeClump): dropped (no new kind) */
  for(const sg of [-1,1])plan.lamps.push({x:-380.5,z:-42+sg*4.7,zone:'stair-top'});}
 // the new shore: palm spots every 24 m (the builder finds the sand line and keeps clear of the track, crossings and fishing spots)
 for(let z=-176;z<=124;z+=24)plan.palmSpots.push({z,h:5.6+((z+176)/24%3)*.6});
 // the forecourt paving's edge (the old apron's east half): a kerb round it and low shrubs on the grass side (the builder skips trails)
 {const A={x:-205,z:S2_STADIUM.z/* stadium-plaza: the apron moved onto the entrance axis (westParkLayout BOWL_APRON) */,w:145,d:185,r:42.5},a=A.w/2-A.r,b=A.d/2-A.r,pts:[number,number][]=[[A.x,A.z-A.d/2],[A.x+a,A.z-A.d/2]];
  for(let k=1;k<=8;k++){const t=-Math.PI/2+k/8*Math.PI/2;pts.push([A.x+a+Math.cos(t)*A.r,A.z-b+Math.sin(t)*A.r]);}
  pts.push([A.x+A.w/2,A.z+b]);for(let k=1;k<=8;k++){const t=k/8*Math.PI/2;pts.push([A.x+a+Math.cos(t)*A.r,A.z+b+Math.sin(t)*A.r]);}pts.push([A.x,A.z+A.d/2]);
  for(let i=0;i+1<pts.length;i++)plan.kerb.push({a:pts[i],b:pts[i+1],zone:'apron-kerb'});
  /* night-n3: the border course, PLAZA_BORDER.in m inside the kerb line (the inward normal), cut into <= step m pieces; a piece is kept
     off the global tile, the walks, trails and gate walk; contiguous kept pieces are joined into one quad */
  const B=PLAZA_BORDER,trails=parkPathLines();
  for(let i=0;i+1<pts.length;i++){const [ax,az]=pts[i],[bx,bz]=pts[i+1],l=Math.hypot(bx-ax,bz-az);if(l<.05||(ax<-205.5&&bx<-205.5))continue;
   const ix=-(bz-az)/l*B.in,iz=(bx-ax)/l*B.in,n=Math.max(1,Math.ceil(l/B.step));let run:number|null=null;
   for(let k=0;k<=n;k++){const ok=k<n&&(()=>{const t=(k+.5)/n,x=ax+(bx-ax)*t+ix,z=az+(bz-az)*t+iz;
     return landTile(x,z)!==GLOBAL_TILE&&!onS2Walk(x,z,.5)&&!trails.some(p=>segDistance(x,z,p)<TRAIL_WIDTH/2+.6)&&segDist(x,z,S2_GATE_WALK.path)>S2_GATE_WALK.half+.6;})();
    if(ok&&run===null)run=k;if(!ok&&run!==null){const t0=run/n,t1=k/n;plan.border.push({a:[ax+(bx-ax)*t0+ix,az+(bz-az)*t0+iz],b:[ax+(bx-ax)*t1+ix,az+(bz-az)*t1+iz],zone:'plaza-border'});run=null;}}}}
  for(const r of s2PlazaJointsRest())flat(r.x0,r.x1,r.z0,r.z1,PLAZA_JOINT.c,PLAZA_JOINT.y,'plaza-joint');
 // stadium-ground2: THE PERIMETER WALK (perimeterWalk.ts) round the whole outer wall; on the east side the shop walk (FC_SHOP_WALK) already
 // paves the facade's foot, so the walk is laid north and south of it only (flush: same paving, edge and line). Its planting: low shrubs
 // (no collider) 1.6 m outside the walk's outer edge every ~12 m all the way round (was: hedges against the walls + shrubs round the corners),
 // open at trails, gate aprons and every other keep-clear
 {const Sh=FC_SHOP_WALK,br:[number,number][]=[[-205,Sh.minZ],[-205,Sh.maxZ]];plan.walk=s2WalkStrip(br);const at=(z:number)=>plan.walk.find(p=>Math.abs(p.x+205)<.2&&Math.abs(p.z-z)<.05&&Math.abs(p.nx-1)<1e-6)!.s;
  const s0=at(Sh.maxZ),s1=at(Sh.minZ);plan.walkSkip.push([Math.min(s0,s1),Math.max(s0,s1)]);
  let last=-1e9;for(const p of s2WalkStrip(br,true)/* polish2-P3: the drawn strip is coarse on the straights; planting keeps the 3 m sampling */){if(p.s-last<12)continue;const o=p.out+S2_WALK.edge+1.35,x=p.x+p.nx*o,z=p.z+p.nz*o;if(plan.walkSkip.some(([a,b])=>p.s>a-1&&p.s<b+1))continue;
   if(s2KeepClear(x,z,.6))continue;if(NW_GROUPS.skipShrub(p))continue;if(onApron(x,z,.3))continue;/* ROUND3-R3 (A-02 / A-20: loose shrubs on the plaza's open paving read as litter): none on the apron */last=p.s;plan.shrubs.push({x,z,zone:'walk-edge'});}}
 // polish2-P3 (audit A3, "the back of the stadium looks like the back of a model"): the NORTH and WEST straights' planting in GROUPS: the
 // ring row's trees in pairs (a second, smaller tree behind every other one), clipped hedge blocks in the gaps, a bench pair facing the
 // sea in the north's middle gap (its view kept open); the walk-edge shrubs on those two straights give way to them (they paid for it)
 {const G=NW_GROUPS;
  for(let x=f.minX+12,i=0;x<=f.maxX-6;x+=19,i++){if(i%2)tree(x+G.pair.dx,G.pair.zN,G.pair.s,'north-pair','broad');
   if(i&&G.northHedgeGaps.includes(i-1))plan.hedges.push({x:x-9.5,z:G.hedgeN,w:G.hedge.len,d:G.hedge.depth,zone:'north-hedge'});
   if(i-1===G.benchGap)for(const dx of [-2.6,2.6])plan.benches.push({x:x-9.5+dx,z:G.hedgeN,face:'N'});}
  const zs:number[]=[];for(let z=f.minZ+6;z<=f.maxZ-4;z+=19)zs.push(z);
  zs.forEach((z,i)=>{if(i%2&&!s2KeepClear(-378.5,z,.6))tree(G.pair.xW,z+G.pair.dz,G.pair.s,'west-pair','broad');
   if(i+1<zs.length&&G.westHedgeGaps.includes(i))plan.hedges.push({x:G.hedgeW,z:(z+zs[i+1])/2,w:G.hedge.depth,d:G.hedge.len,zone:'west-hedge'});});
  plan.hedges=plan.hedges.filter(h=>{const lx=h.w>h.d,L=Math.max(h.w,h.d)/2,r=Math.min(h.w,h.d)/2;return [-1,0,1].every(k=>!s2KeepClear(h.x+(lx?k*L:0),h.z+(lx?0:k*L),r));});}
 return plan;}
/** polish2-P3: the plaza's VISIBLE joint grid (dress.ts draws it): the forecourt's 5 m grid (the plan's joint runs, cut round the pits)
 *  carried on over the globe's square north of it, less what lies under the central / shop walks (they cover it). Rects in world x / z. */
export function s2PlazaJoints(){const F=S2_FORECOURT,out:{x0:number;x1:number;z0:number;z1:number}[]=[],h=PLAZA_JOINT.w/2;
 const plan=s2LandscapePlan();
 for(const f of plan.flats)if(f.zone==='forecourt-joint'){const c=f.w<f.d;out.push(c?{x0:f.x-h,x1:f.x+h,z0:f.z-f.d/2,z1:f.z+f.d/2}:{x0:f.x-f.w/2,x1:f.x+f.w/2,z0:f.z-h,z1:f.z+h});}
 /* polish2-P3 (audit A5): the same 5 m grid on over the GLOBE'S SQUARE (north of the forecourt): each line marched in 0.5 m steps and
    laid where it is on the apron, off the plinth (R + 0.4), the kiosks (1.5 m), the walks and the perimeter walk */
const G=globePlace(),E=G.keep+6,ok=(x:number,z:number)=>onApron(x,z,-.3)&&z<F.minZ-.07&&Math.hypot(x-G.x,z-G.z)>G.R+.4&&G.kiosks.every(k=>Math.hypot(x-k.x,z-k.z)>1.5)&&!onS2Walk(x,z,.3)
   &&!(x>FC_SHOP_WALK.minX-.3&&x<FC_SHOP_WALK.maxX+.3&&z>FC_SHOP_WALK.minZ-.3&&z<FC_SHOP_WALK.maxZ+.3);
  const lay=(c:number,a0:number,a1:number,alongX:boolean)=>{let run:number|null=null;for(let a=a0;a<=a1+1e-6;a+=.5){const x=alongX?a:c,z=alongX?c:a,in_=ok(x,z);
   if(in_&&run===null)run=a;if((!in_||a+.5>a1+1e-6)&&run!==null){const e=in_?a:a-.5;if(e-run>.9){if(alongX)out.push({x0:run,x1:e,z0:c-PLAZA_JOINT.w/2,z1:c+PLAZA_JOINT.w/2});else out.push({x0:c-PLAZA_JOINT.w/2,x1:c+PLAZA_JOINT.w/2,z0:run,z1:e});}run=null;}}};
  for(let x=F.minX+5*Math.ceil((G.x-E-F.minX)/5);x<=G.x+E;x+=5)lay(x,G.z-E,F.minZ-.1,false);
  for(let z=F.minZ-5;z>=G.z-E;z-=5)lay(z,G.x-E,G.x+E,true);
 const covers=[{minX:FC_WALK.minX-.3,maxX:FC_WALK.maxX+.3,minZ:FC_WALK.minZ-.3,maxZ:FC_WALK.maxZ+.3},{minX:FC_SHOP_WALK.minX-.3,maxX:FC_SHOP_WALK.maxX+.3,minZ:FC_SHOP_WALK.minZ-.3,maxZ:FC_SHOP_WALK.maxZ+.3}],res:typeof out=[];
 for(const r of out){let parts=[r];for(const b of covers){const nx:typeof out=[];for(const q of parts){if(q.x1<=b.minX||q.x0>=b.maxX||q.z1<=b.minZ||q.z0>=b.maxZ){nx.push(q);continue;}
   const alongX=q.x1-q.x0>q.z1-q.z0;if(alongX){if(q.x0<b.minX)nx.push({...q,x1:b.minX});if(q.x1>b.maxX)nx.push({...q,x0:b.maxX});}else{if(q.z0<b.minZ)nx.push({...q,z1:b.minZ});if(q.z1>b.maxZ)nx.push({...q,z0:b.maxZ});}}parts=nx;}
  for(const q of parts)if(Math.max(q.x1-q.x0,q.z1-q.z0)>.9)res.push(q);}
 /* ROUND3-R3: the joints stop at the 5-a-side court's edge (its seats included) and at the rim of every court tree's paved pit */
 const K=S2_COURT.keep,pits=plan.trees.filter(t=>t.zone==='court'),R=FC_PIT.r+.12,out2:typeof out=[];
 for(const q of res){const alongX=q.x1-q.x0>q.z1-q.z0,c=alongX?(q.z0+q.z1)/2:(q.x0+q.x1)/2,cuts:[number,number][]=[];
  if(alongX?(c>K.minZ-.07&&c<K.maxZ+.07):(c>K.minX-.07&&c<K.maxX+.07))cuts.push(alongX?[K.minX,K.maxX]:[K.minZ,K.maxZ]);
  for(const p of pits){const d=Math.abs((alongX?p.z:p.x)-c);if(d<R+.07){const h=Math.sqrt(Math.max(0,R*R-Math.max(0,d-.07)**2)),m=alongX?p.x:p.z;cuts.push([m-h,m+h]);}}
  if(!cuts.length){out2.push(q);continue;}cuts.sort((u,v)=>u[0]-v[0]);let at=alongX?q.x0:q.z0;const end=alongX?q.x1:q.z1;
  const piece=(a0:number,a1:number)=>{if(a1-a0>.9)out2.push(alongX?{...q,x0:a0,x1:a1}:{...q,z0:a0,z1:a1});};
  for(const [u0,u1] of cuts){if(u0>at)piece(at,Math.min(u0,end));at=Math.max(at,u1);}if(at<end)piece(at,end);}
 return out2;}
/** night-n3: the same 5 m joint grid (the forecourt's lines) over the REST of the plaza: the apron outside the forecourt and the globe's
 *  square (s2PlazaJoints, drawn by the dress), inside the border course, off the plinth / kiosks / walks / trails, never in GLOBAL_TILE.
 *  Each line is marched in 0.5 m steps and cut where it leaves the paving or crosses a 100 m tile line (each piece joins one tile's batch). */
export function s2PlazaJointsRest(){const F=S2_FORECOURT,A=BOWL_APRON,G=globePlace(),E=G.keep+6,h=PLAZA_JOINT.w/2,trails=parkPathLines(),out:{x0:number;x1:number;z0:number;z1:number}[]=[];
 /* the 3.5 m strip between the forecourt's south edge and the tile line z 0 counts as the south tile (a line from the forecourt's edge
     southward is ONE piece whose centre, its batch key, lies in '-4:0') */
 const tileOf=(x:number,z:number)=>landTile(x,z>F.maxZ-.25&&z<0?0:z);
 const ok=(x:number,z:number)=>onApron(x,z,-(PLAZA_BORDER.in+PLAZA_BORDER.w/2))/* up to the border's inner edge */&&tileOf(x,z)!==GLOBAL_TILE
  &&!(x>F.minX-.2&&x<F.maxX+.2&&z>F.minZ-.2&&z<F.maxZ+.2)/* the forecourt (the dress) */&&!(x>G.x-E-.2&&x<G.x+E+.2&&z>G.z-E-.2&&z<F.minZ+.2)/* the globe's square (the dress) */
  &&Math.hypot(x-G.x,z-G.z)>G.R+.4&&G.kiosks.every(k=>Math.hypot(x-k.x,z-k.z)>1.5)&&!onS2Walk(x,z,.3)
  &&!(x>FC_SHOP_WALK.minX-.3&&x<FC_SHOP_WALK.maxX+.3&&z>FC_SHOP_WALK.minZ-.3&&z<FC_SHOP_WALK.maxZ+.3)&&!(x>FC_WALK.minX-.3&&x<FC_WALK.maxX+.3&&z>FC_WALK.minZ-.3&&z<FC_WALK.maxZ+.3)
  &&!trails.some(p=>segDistance(x,z,p)<TRAIL_WIDTH/2+.3);
 const lay=(c:number,a0:number,a1:number,alongX:boolean)=>{let run:number|null=null,tile='';for(let a=a0;a<=a1+1e-6;a+=.5){const x=alongX?a:c,z=alongX?c:a,in_=ok(x,z),t=tileOf(x,z),cut=run!==null&&t!==tile;
   if(run!==null&&(!in_||cut||a+.5>a1+1e-6)){const e=in_&&!cut?a:a-.5;if(e-run>.9)out.push(alongX?{x0:run,x1:e,z0:c-h,z1:c+h}:{x0:c-h,x1:c+h,z0:run,z1:e});run=null;}
   if(in_&&run===null){run=a;tile=t;}}};
 const x0=A.x-A.w/2,x1=A.x+A.w/2,z0=A.z-A.d/2,z1=A.z+A.d/2;
 for(let x=F.minX+5*Math.ceil((Math.max(x0,-206)-F.minX)/5);x<x1;x+=5)lay(x,z0,z1,false);
 for(let z=F.minZ+5*Math.ceil((z0-F.minZ)/5);z<z1;z+=5)if(!(z>F.maxZ-.3&&z<0))lay(z,Math.max(x0,-206),x1,true);
 return out.filter(r=>landTile((r.x0+r.x1)/2,(r.z0+r.z1)/2)!==GLOBAL_TILE);}
/** polish2-P3: the north + west straights' groups (see s2LandscapePlan): the pair trees' offsets and scale, the hedge blocks (4.5 x 0.9 m,
 *  their near face 1.85 m outside the walk's edge band), the gaps between the ring row's trees that carry a hedge (index from the row's
 *  first tree), the north gap that keeps the sea view and a bench pair. */
export const NW_GROUPS={pair:{dx:4.5,zN:-170,xW:-383.5/* polish2-merge: with the ring row (was -381) */,dz:6,s:.85},hedge:{len:4.5,depth:.9},hedgeN:-164.55,hedgeW:-378.85/* polish2-merge: 0.9 m further out: clear of the wall-walk camera's track (2 m outside the walk's outer edge + the block's half depth + 0.5) */,northHedgeGaps:[0,1,2,4,5,6] as readonly number[],benchGap:3,westHedgeGaps:[0,1,2,4,6,7] as readonly number[],
 /** a walk-edge shrub on the north / west straight (not round a corner): the groups replace it */
 skipShrub:(p:{nx:number;nz:number})=>p.nz<-.999||p.nx<-.999} as const;

/** The bowl's centre (tests: the ring is measured from it). */
export const S2_LAND_CENTRE={x:S2_STADIUM.x,z:S2_STADIUM.z} as const;
