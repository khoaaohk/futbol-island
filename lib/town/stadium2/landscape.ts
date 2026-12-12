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
import {parkPathLines,segDistance,TRAIL_WIDTH,STADIUM2} from '../westParkLayout';

export type LTree={x:number;z:number;s:number;kind:'broad'|'pine';zone:string};
export type LFlat={x:number;z:number;w:number;d:number;c:string;y:number;zone:string};
export type LHedge={x:number;z:number;w:number;d:number;zone:string};
export type LSeat={x:number;z:number;face:'N'|'S'|'E'|'W'};
export type LPoint={x:number;z:number;zone:string};
export type LSeg={a:[number,number];b:[number,number];zone:string};
export type LandscapePlan={trees:LTree[];flats:LFlat[];hedges:LHedge[];planters:LPoint[];benches:LSeat[];lamps:LPoint[];shrubs:LPoint[];
 palmSpots:{z:number;h:number}[];kerb:LSeg[];
 /** stadium-ground2: the perimeter walk's cross-sections (perimeterWalk.ts) and the arc ranges not laid (the shop walk already paves them) */
 walk:WalkPair[];walkSkip:[number,number][]};

/** Colours (vertex paint on the shared batch paint). Paving tones sit between the apron's '#eddfbb' and the trails' rim '#cdbb93'. */
export const LAND_C={walk:'#cdb68d',walkEdge:'#a38d68',joint:'#d3bf98',pitPave:'#a8977a',pitGrass:'#5f7f52',kerb:'#c4b28c',hedge:'#5d8a4f',gateWalk:'#e4d4ae'} as const;
/** Heights of the flat layers over the apron (-0.05: -0.08 + its 3 cm lift with elevation on) / the trails (-0.015) / the ground: joints < walks < edges (each a few cm above the one under it). */
/** A forecourt-row tree's paved pit (stadium-ground: r 1.5). */
export const FC_PIT={r:1.5} as const;
export const LAND_Y={joint:-.062,/* fix5: 12 mm under the kerb (-.05; was 6 mm: the coplanar sweep) */walk:-.032,edge:-.018,pit:-.068/* stadium-ground2: in the paving: 12 mm over the apron (-.08), under the joints (-.062), which stop at its rim (was -.044, 3.6 cm proud) */,kerb:-.05,grassPit:-.098/* stadium-ground: 14 mm over the lawn (-.112; was -.07: a disc hanging 4 cm up) */,gateWalk:-.008} as const;/* stadium-fix2 (VERIFY-DEC11 #9): the overlapping flats were 3-6 mm apart and striped (z-fighting) at the game camera's 45 m: now >= 12 mm */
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
 if(STADIUM2)for(const l of (trailLines??=parkPathLines()))if(segDistance(x,z,l)<TRAIL_WIDTH/2+.4+r)return 'trail';
 return null;}
let trailLines:ReturnType<typeof parkPathLines>|null=null;

export function s2LandscapePlan():LandscapePlan{
 const F=S2_FORECOURT,C=LAND_C,Y=LAND_Y,plan:LandscapePlan={trees:[],flats:[],hedges:[],planters:[],benches:[],lamps:[],shrubs:[],palmSpots:[],kerb:[],walk:[],walkSkip:[]};
 const flat=(x0:number,x1:number,z0:number,z1:number,c:string,y:number,zone:string)=>plan.flats.push({x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,c,y,zone});
 const tree=(x:number,z:number,s:number,zone:string,kind:'broad'|'pine'='broad')=>{if(!s2KeepClear(x,z,.6*s))plan.trees.push({x,z,s,kind,zone});};
 // ---- 2. THE FORECOURT -------------------------------------------------------------------------------------------------------------
 // joints every 5 m (a paving grid on the apron), the central walk with darker edges, the shop walk along the facade
 /* stadium-ground2 (owner: the paved pits read raised): the pits lie in the paving (LAND_Y.pit 12 mm over the apron, under the joint
    level), so every joint line stops at the pit's rim (cut round each forecourt-row pit, + 0.12 m) */
 const rowPits:[number,number][]=[];for(const z of [F.minZ+4,F.maxZ-4])for(let x=F.minX+4;x<=F.maxX-3;x+=8)if(!s2KeepClear(x,z,.6*1.55))rowPits.push([x,z]);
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
 // the shops' setting (stadium-shape): per bay a bench pair facing the shop window (west) just off the shop walk, a planter between
 // them and one at the bay's far end: all east of the 6 m strip in front of the bay (S2_SHOP_STRIPS) and the walk's edge
 for(const [,wz] of S2_WALKUPS){const far=wz<S2_STADIUM.z?-1:1;
  plan.planters.push({x:-195.5,z:wz,zone:'store'},{x:-196,z:wz+far*11.5,zone:'store'});
  for(const dz of [-6,6])plan.benches.push({x:-195.5,z:wz+dz,face:'W'});}
 // planters either side of the Main Entrance's mouth; lamps along the central walk (the -189 pair marks where the shop walk branches off it)
 for(const z of [Wk.minZ-4.4,Wk.maxZ+4.4])plan.planters.push({x:-196.5,z,zone:'entrance'});// clear of the 4 m walk round the bowl (x -201) and the shop walk (stadium-shape: -198.4 -> -197.9)
 for(const x of [-189,-145])for(const z of [Wk.minZ-2.1,Wk.maxZ+2.1])/* 4 (a lamp post is ~500 triangles with its far twin: Dec 10 measure) */if(!s2KeepClear(x,z,.3))plan.lamps.push({x,z,zone:'forecourt'});
 // ---- 3. THE SURROUNDINGS ------------------------------------------------------------------------------------------------------------
 // stadium-ground2: the perimeter hedges that hugged the walls stood in the new perimeter walk's width: gone (plan.hedges stays empty);
 // the walk's outer edge is planted instead (low shrubs, below), so the planting is outside the walk all the way round
 // the ring of trees between the bowl and the terrace's edge (west strip x -387..-370, north z -175..-156, south z 49..63)
 const f=s2Footprint();
 for(let z=f.minZ+6;z<=f.maxZ-4;z+=19)tree(-378.5,z,1,'ring-west',Math.abs(z+100)<20?'pine':'broad');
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
  for(let i=0;i+1<pts.length;i++)plan.kerb.push({a:pts[i],b:pts[i+1],zone:'apron-kerb'});}
 // stadium-ground2: THE PERIMETER WALK (perimeterWalk.ts) round the whole outer wall; on the east side the shop walk (FC_SHOP_WALK) already
 // paves the facade's foot, so the walk is laid north and south of it only (flush: same paving, edge and line). Its planting: low shrubs
 // (no collider) 1.6 m outside the walk's outer edge every ~12 m all the way round (was: hedges against the walls + shrubs round the corners),
 // open at trails, gate aprons and every other keep-clear
 {const Sh=FC_SHOP_WALK,br:[number,number][]=[[-205,Sh.minZ],[-205,Sh.maxZ]];plan.walk=s2WalkStrip(br);const at=(z:number)=>plan.walk.find(p=>Math.abs(p.x+205)<.2&&Math.abs(p.z-z)<.05&&Math.abs(p.nx-1)<1e-6)!.s;
  const s0=at(Sh.maxZ),s1=at(Sh.minZ);plan.walkSkip.push([Math.min(s0,s1),Math.max(s0,s1)]);
  let last=-1e9;for(const p of plan.walk){if(p.s-last<12)continue;const o=p.out+S2_WALK.edge+1.35,x=p.x+p.nx*o,z=p.z+p.nz*o;if(plan.walkSkip.some(([a,b])=>p.s>a-1&&p.s<b+1))continue;
   if(s2KeepClear(x,z,.6))continue;last=p.s;plan.shrubs.push({x,z,zone:'walk-edge'});}}
 return plan;}

/** The bowl's centre (tests: the ring is measured from it). */
export const S2_LAND_CENTRE={x:S2_STADIUM.x,z:S2_STADIUM.z} as const;
