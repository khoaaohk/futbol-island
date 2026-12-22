/**
 * SANDCASTLE "Hold the Line" (Dec 21 2026, switch `lag_sand`, _recovery-nov20/SANDCASTLE-PLAN.md): the sand + water model.
 * PURE (no three.js, no DOM): tests/sand-sim.cjs drives it in Node. Only the sandcastle ROOM creates one (lib/sand/sandRoomModule.ts);
 * the island never runs it.
 *
 * Football purpose (AGENTS.md): the castle is a DEFENCE and the sea is the ATTACK. A small goal stands at the back of the plot;
 * towers are defenders, walls the links between them, a moat the screen in front. Sand is unlimited (SAND-4): what holds is a
 * compact, connected shape close to goal. After a bigger wave `takeReport` says what the water did (the coach's friendly line).
 *
 * The beach: SAND_W x SAND_D metres, the sea at z = 0, the land at z = SAND_D, a straight slope (baseAt). Per cell: sand height h,
 * water depth w, sediment s (sand carried by the water, as a height), wetness, foam, and four outflow fluxes (the "virtual pipes"
 * shallow-water scheme: each cell pushes water to its 4 neighbours by the difference in surface height, never more than it holds).
 *  - the sea: the seaward rows are held at sea level; the waves = that level, from the endless sea (sandSea.ts). The two side columns are OPEN
 *    (SAND-6): they carry on the water next to them, so a front runs on past the plot instead of bending round to the sea's level;
 *  - erosion: water faster than V_CRIT lifts sand into sediment (packed, built sand more easily than the beach itself), slow water
 *    drops it again; sediment travels with the water; what reaches the sea edge is gone (`lost`): everything else is conserved;
 *  - slumping: sand standing in water falls to a low angle, damp sand to a middle one, dry packed sand stands steep.
 * Bounded cost: fixed arrays, SUB sub-steps per step, no allocation in step(). SLEEP: with no wave about and the
 * water still, step() returns false and does nothing until a tool or the next wave wakes it (the sea's clock keeps running).
 */
import {createSea,type SandSea} from './sandSea';
export const SAND_W=16,SAND_D=12;
export const BEACH={low:-.5,slope:.1,sea:-.2} as const;
/** The untouched beach's height at z metres from the sea edge. */
export const baseAt=(z:number)=>BEACH.low+z*BEACH.slope;
/** SAND-2 (Dec 21 2026): the beach is not a ruler-flat plane. A gentle relief (beach cusps + swales, about +-2.5 cm) bends every
 * water line, so a swash or a flood that stops on the slope leaves a wavy wet edge, not a straight-edged panel (v1's "pale
 * rectangle" in wave 4 was the dry inside of the castle cut off by a ruler-straight water line). Fades to 0 within 1.6 m of the
 * plot's edges, so the plot still meets the analytic beach round it (sandShaders.ts has the same formula: `relief`). */
export function relief(x:number,z:number){const t=Math.min(1,Math.max(0,Math.min(x,SAND_W-x,z,SAND_D-z)/1.6));if(t<=0)return 0;
 return t*(.016*Math.sin(x*1.9+Math.sin(z*.8)*1.3)*Math.sin(z*1.4+.7)+.011*Math.sin(x*.73+z*1.1+1.7)+.006*Math.sin(x*3.7-z*2.3));}
/** The plot's untouched beach at (x, z): the slope + the relief. */
export const groundAt=(x:number,z:number)=>baseAt(z)+relief(x,z);
/** SAND-2: what the GPU detail layer (lib/sand/sandDetail.ts) mirrors at its finer cells. Every call is made only after the sim did it. */
export type SandHook={/** a bucket tower, `k` (0..1) of the way up */tower(x:number,z:number,g:number,k:number,/** SAND-24: 1 = the tower, SMALL_TOWER = the small one */size:number):void;
 /** one wall (its pieces, the battlement metres at each piece's ends), risen as far as `front` metres (a slope WALL_FRONT long) */wall(segs:readonly SandWallSeg[],s:readonly [number,number][],size:WallSize,front:number,first:boolean):void;
 dig(x:number,z:number,r:number,amount:number,/** the spade's direction (0, 0 = standing still), metres of rim thrown per unit of rim weight */tx:number,tz:number,rim:number,/** it may cut into a wall */meant:boolean):void;pile(x:number,z:number,r:number,amount:number):void;smooth(x:number,z:number,r:number,strength:number,meant:boolean):void;
 /** a tower melted here: its core lets go */melt?(x:number,z:number):void;
 /** the whole field was replaced (reset, restore, decode) */replaced(why:'reset'|'restore'|'decode',snap?:SandSnapshot):void;snapshot(snap:SandSnapshot):void};
/** A piece of wall: x0, z0, x1, z1, size. Pieces that join end to start are one wall (wallRuns). */
export type SandWallSeg=[number,number,number,number,WallSize];
/** The goal the defence protects (metres): the coach watches whether the ball there stays dry. */
export const GOAL={x:8,z:8.7/* Dec 22 (owner: "see more water, or move the sand castle to the water more"): it was 10.2, every castle with it (sandSpots.ts NEARER) */,r:.75} as const;
/** ... and where it stands at a spot: on a sandbar the middle of the crest is its place, the sea is on both sides there. */
export const goalHome=(bar=false)=>({x:GOAL.x as number,z:bar?10.2:GOAL.z as number});
/** The ball's first place, this far out from the goal: clear of the bar from the sea and from the land (SAND-16; it was .25, half behind the bar). */
export const BALL_OUT=.65;
/** The open sea: this many metres from the sea edge (and the two side columns) are held at sea level. */
export const SEA_ZONE=2.2;
/** Unused since SAND-4 (unlimited sand): kept for old saves and presets. */
export const SAND_BUDGET=4.4,BUCKET=.05;
export const TOWER={r:.42,h:.85} as const;
/** SAND-24: the small tower: the same tower at .65 of its size. A tower's built height `h` (every save has it) says which one it is. */
export const SMALL_TOWER=.65;
export const towerSize=(t:{h:number})=>t.h<TOWER.h*.82?SMALL_TOWER:1;
/** ... and its flag */
export const flagSize=(t:{h:number})=>towerSize(t)<1?.75:1;
/** On top of a wall a tower starts at most this far over the beach (a small one a little higher, or the wall's battlements would hide it). */
export const towerLift=(size:number)=>size<1?.42:.3;
export type WallSize='s'|'m'|'l';
export const WALLS:Record<WallSize,{half:number;h:number}>={s:{half:.11,h:.4},m:{half:.17,h:.56},l:{half:.24,h:.72}};
// ---- SAND-4 (Dec 21 2026): the tools' shapes. ONE formula for the CPU field and the GPU layer (sandDetail.ts STAMP is its GLSL twin):
// where both have the same height at every CPU cell's centre the coupling has nothing to pull, so nothing moves after a stroke.
/** A wall's sides rise at 3 : 1 (packed sand stands at 3.2: a steeper stamp slumped right after it was drawn). */
export const WALL_SIDE=3,/** rounded battlements: height + and -, and one merlon + gap (m) */CREN=.07,CREN_P=.48,/** the soft foot of sand at a wall's base */WALL_FOOT=.08;
/** Half the wall's width on the ground. */
export const wallEdge=(size:WallSize)=>WALLS[size].half+.05+WALLS[size].h/(2*WALL_SIDE);
/** The battlements' height `s` metres along a wall. */
export const crenAt=(s:number)=>CREN*Math.max(-1,Math.min(1,1.6*Math.cos(s*2*Math.PI/CREN_P)));
/** Wall height above the beach at `d` metres from its line, `top` = its height there (0 outside). */
export function wallAt(d:number,edge:number,top:number){const f=Math.max(0,Math.min(1,(edge+.1-d)/.18));return Math.max(Math.min(top,WALL_SIDE*(edge-d)),WALL_FOOT*f*f);}
/** The rim a spade throws: one soft ring round the bite (its height over `half` either side of `mid`, as shares of the ring's radius). */
export const DIG_RING={mid:.72,half:.28,scale:1.85} as const;
export const digRim=(q:number)=>{const w=Math.max(0,1-Math.abs(q-DIG_RING.mid)/DIG_RING.half);return w*w*(3-2*w);};
/** A bucket tower's sand: a tapered drum just inside the drawn drum (sandRoom.ts towerGeo: radius .4 to .47) and a soft foot round it. */
export const TOWER_EDGE=.41,TOWER_SIDE=5.5,/** the drum's sand ends this far under the drawn top */TOWER_IN=.04,TOWER_FOOT={r:.7,h:.13} as const;
/** How far a tower's middle stays from the goal's (its drum and foot stand whole), how close its foot may come, and the gap between two towers. */
export const TOWER_KEEP=GOAL.r+.14,TOWER_GAP=.98;
export const towerGoal=(size:number)=>TOWER_KEEP+TOWER_FOOT.r*size,TOWER_GOAL=towerGoal(1);
/** The tower's sand at `d` metres from its middle, above the beach there: the drum up to `top` (its side always starts at the beach, also when
 * the tower stands on a wall: no ledge to crumble) and the foot. */
export const towerDrum=(d:number,top:number,side=TOWER_SIDE,size=1)=>Math.max(0,Math.min(top,side*(TOWER_EDGE*size-d)));
export const towerFoot=(d:number,size=1)=>{const f=Math.max(0,Math.min(1,(TOWER_FOOT.r-d/size)/(TOWER_FOOT.r-.42)));return TOWER_FOOT.h*size*f*f;};
/** The walls' lines where they still stand (metres), broken where the sea took them: what the Tower tool guides and snaps to. `up` = metres over the beach. */
export function standingLines(walls:readonly SandWallSeg[],up:(x:number,z:number)=>number):[number,number][][]{const out:[number,number][][]=[];
 for(const r of wallRuns(walls)){let line:[number,number][]|null=null,len=0;const stop=()=>{if(line&&len<.3)out.pop();line=null;len=0;};
  for(let q=r.at;q<r.at+r.n;q++){const [x0,z0,x1,z1,size]=walls[q],L=Math.hypot(x1-x0,z1-z0),m=Math.max(1,Math.ceil(L/.12));
   for(let k=0;k<m;k++){const ax=x0+(x1-x0)*k/m,az=z0+(z1-z0)*k/m,bx=x0+(x1-x0)*(k+1)/m,bz=z0+(z1-z0)*(k+1)/m;if(up((ax+bx)/2,(az+bz)/2)<=WALLS[size].h*.5){stop();continue;}
    if(!line){line=[[ax,az]];out.push(line);}else if(k>0)line.pop();/* a straight piece needs its two ends only */line.push([bx,bz]);len+=L/m;}}
  stop();}return out;}
/** A melted tower's flag whose mound is gone tips over and lies on the sand; once it has lain dry, the next deep wave takes it out to sea. */
export function layFlags(towers:SandTower[],up:(x:number,z:number)=>number,water:(x:number,z:number)=>number,dt:number,/** SAND-12: the water's own speed (m/s); it carries the flag */flow?:(x:number,z:number,out:{vx:number;vz:number})=>void){
 for(let k=towers.length-1;k>=0;k--){const t=towers[k];if(t.alive)continue;const d=water(t.x,t.z);
  if(flow){/* SAND-21: the wide engine. Its tower is down: it tips as soon as the sea stands round it, floats flat, goes where the water goes and lies on the sand where that leaves it; only out at sea it is lost */
   const round=Math.max(d,water(t.x+.5,t.z),water(t.x-.5,t.z),water(t.x,t.z+.5),water(t.x,t.z-.5));if(!t.away&&(t.tip??0)<1&&up(t.x,t.z)>MOUND&&round<.08){if(t.tip)t.tip=Math.max(0,t.tip-dt*2);continue;}
   t.tip=Math.min(1,(t.tip??0)+dt/.45);if(t.tip<.5||d<.035)continue;flow(t.x,t.z,AFLOAT);const k1=dt*.8*Math.min(1,(d-.035)/.06);t.x+=AFLOAT.vx*k1;t.z=Math.max(1,t.z+AFLOAT.vz*k1);
   if(t.away||t.z<2.4||water(t.x,t.z)>.9){t.away=(t.away??0)+dt/3;if(t.away>=1)towers.splice(k,1);}continue;}
  if(!t.away&&(t.tip??0)<1&&up(t.x,t.z)>MOUND){if(t.tip)t.tip=Math.max(0,t.tip-dt*2);continue;}
  t.tip=Math.min(1,(t.tip??0)+dt/.6);if(t.tip<1)continue;if(d<.02)t.dry=(t.dry??0)+dt;
  if(t.away||d>.25||((t.dry??0)>1&&d>.1)){t.away=(t.away??0)+dt/2;t.z=Math.max(1,t.z-dt*.9);if(t.away>=1)towers.splice(k,1);}}}
const AFLOAT={vx:0,vz:0};
/** The recorded pieces as whole walls (index of the first piece, count, metres). */
export function wallRuns(walls:readonly SandWallSeg[]):{at:number;n:number;len:number}[]{const out:{at:number;n:number;len:number}[]=[];
 walls.forEach((w,i)=>{const q=walls[i-1],r=out[out.length-1],L=Math.hypot(w[2]-w[0],w[3]-w[1]);if(q&&r&&q[4]===w[4]&&Math.hypot(w[0]-q[2],w[1]-q[3])<.03){r.n++;r.len+=L;}else out.push({at:i,n:1,len:L});});return out;}
/** Battlement metres at both ends of every piece: they run on round the corners, and are stretched a little so that every wall starts and
 * ends on a merlon (a closed line closes without a seam). */
export function wallPhase(walls:readonly SandWallSeg[]):[number,number][]{const out:[number,number][]=[];
 for(const r of wallRuns(walls)){const k=Math.max(1,Math.round(r.len/CREN_P))*CREN_P/Math.max(.01,r.len);let s=0;for(let i=r.at;i<r.at+r.n;i++){const w=walls[i],e=s+Math.hypot(w[2]-w[0],w[3]-w[1])*k;out.push([s,e]);s=e;}}return out;}
/** A rising wall's front: the height goes from nothing to full over this many metres. */
export const WALL_FRONT=1.6;
export const riseAt=(front:number,s:number)=>{const u=Math.max(0,Math.min(1,(front-s)/WALL_FRONT));return u*u*(3-2*u);};
/** At most this many pieces in one wall (the GPU pass takes them all at once, so each grain follows its nearest piece). */
export const WALL_PIECES=64;
/** A drawn line with fewer points: what bends less than `tol` metres is straight. */
export function simplify(p:readonly (readonly [number,number])[],tol:number):[number,number][]{const keep=new Uint8Array(p.length);keep[0]=keep[p.length-1]=1;const todo:[number,number][]=[[0,p.length-1]];
 while(todo.length){const [a,b]=todo.pop()!;let far=0,at=-1;const dx=p[b][0]-p[a][0],dz=p[b][1]-p[a][1],L2=dx*dx+dz*dz;
  for(let i=a+1;i<b;i++){const t=L2>1e-9?Math.max(0,Math.min(1,((p[i][0]-p[a][0])*dx+(p[i][1]-p[a][1])*dz)/L2)):0,q=Math.hypot(p[i][0]-p[a][0]-t*dx,p[i][1]-p[a][1]-t*dz);if(q>far){far=q;at=i;}}
  if(at>0&&far>tol){keep[at]=1;todo.push([a,at],[at,b]);}}
 return p.filter((_,i)=>keep[i]).map(q=>[q[0],q[1]]);}
/** Where sand may be added or dug (metres): inside the margin, off the goal, down to the shallow water. */
export const BUILD={x0:1,x1:SAND_W-1,z0:1.5/* SAND-4: on wet sand and in shallow water too (owner) */,z1:SAND_D-.5,digZ0:1.5} as const;
/** Packed sand under water loosens this much a second (the GPU layer uses the same). */
export const UNPACK=.16,/** ... and what has drained sets again (SAND-3) */REPACK=.05,/** ... but never as firm as new: worn walls stay soft-edged and go on rounding off */WORN=.8;
/** SAND-4: water climbs into a wall or tower from its wet foot (WICK a second), and soaked packed sand goes soft all through (SOAK a second
 * while it is wetter than SOAKED): it settles into a round mound. Before, only the foot was cut away and the dry core stood on as a spike. */
/** The beach itself is firm and a little damp: the side of a moat cut into it stands at DUG until water fills it; what lies on top is loose. */
export const DUG=1.5,DUG_TOP=.03,/** how fast water combs lumps flat, a step */WASH=.025;
/** The Dig and Smooth tools keep this far from standing walls and towers (m), and work fully this much further out. */
export const GUARD=.12,GUARD_SOFT=.2;
/** A flag stands while this much sand is under it (m above the beach). */
export const MOUND=.1;
export const WICK=.7,SOAK=.05,SOAKED=.85;
/** SAND-6: a wave the player sent softens built sand faster (soak, unpack: extra times over, at the giant) and carries less of it off (erode), so it leaves mounds. A tap = the sea's own waves. Both layers use it. */
export const SURGE={soak:8,unpack:2,erode:-.5} as const;
const G=9.81,/* SAND-6: extra drag (1/s) on a thin sheet running back to the sea */BACK=1,V_CRIT=.42,K_ERODE=.3,K_DEPOSIT=1.6,DIG_FLOOR=.42,MAX_UP=1.25,
 TAN_PACK=8/* SAND-4: dry packed sand keeps a bucket's steep side; soaked it still falls to 1.5 */,TAN_PACK_WET=1.5,TAN_LOOSE=.68,TAN_DAMP=1,TAN_WET=.65,TAN_WET_SENT=.55,SLUMP_WET=2.4,/** loose sand under water slides slower */SLUMP_SOFT=1,SLUMP_DRY=6,/* SAND-4: a loose pile stands a few of the sea's own waves; the Wave button's (surge > 0) take it */LOOSE_SOFT=.5,LOOSE_SOFT_SENT=1.6,DIG_RIM=.3,GOAL_DEPTH=.03,/* m/s: water deeper than 3 cm slower than this = still */CALM_FLOW=.2,CALM_S=2;

export type SandTower={x:number;z:number;/** ground it was built on */g:number;/** built height */h:number;flag:number;alive:boolean;/** 0..1 while it pops up (left out = standing) */up?:number;/** seconds since the sea melted it (the room's fade) */sunk?:number;/** a flag without a mound: 0..1 tipped over, seconds it has lain dry, 0..1 carried off by a later wave */tip?:number;dry?:number;away?:number};
export type SandSnapshot={h:Float32Array;pack:Float32Array;sand:number;towers:SandTower[];walls:SandWallSeg[]};
/** What a bigger wave did, once it has drained. */
export type SandReport={/** sent with the Wave button (else one of the sea's own bigger waves) */sent:boolean;/** how long the button was held, 0 = a tap .. 1 = full (0 for the sea's own) */strength:number;/** the ball stayed dry */dry:boolean;/** water stood against the castle */touched:boolean;/** most of what came near the goal came round the sides */round:boolean;/** a moat held water */moat:boolean;/** towers that fell in it */fell:number;/** towers still up */towers:number};
export type SandGrid={cols:number;rows:number};
export const GRID_ULTRA:SandGrid={cols:192,rows:144},GRID_FINE:SandGrid={cols:128,rows:96},GRID_LIGHT:SandGrid={cols:96,rows:72};
/** Crumbs: where packed sand just broke off (x, y, z triples, a ring of CRUMBS; `crumbCount` only grows). The room draws grains there. */
export const CRUMBS=48;

export function createSandSim(grid:SandGrid=GRID_FINE){
 const {cols,rows}=grid,n=cols*rows,cell=SAND_W/cols,area=cell*cell,MARGIN=2,SUB=cell<.1?3:2,seaRows=Math.max(1,Math.round(SEA_ZONE/cell)),seaEnd=seaRows*cols;
 const h=new Float32Array(n),w=new Float32Array(n),s=new Float32Array(n),s2=new Float32Array(n),wet=new Float32Array(n),foam=new Float32Array(n),
  fl=new Float32Array(n),fr=new Float32Array(n),fu=new Float32Array(n),fd=new Float32Array(n),vel=new Float32Array(n),/* SAND-6: the water's velocity (m/s along x / z): the foam rides it */vx=new Float32Array(n),vz=new Float32Array(n),base=new Float32Array(n),
  queue=new Int32Array(n),/* SAND-2: thin sheets soak in at a rate that varies a little from cell to cell (the drying beach is blotchy, not banded) */soak=new Float32Array(n),
  /** the sea's level at every held cell (the sea rows): each wave at its own speed, angle and height along the shore (sandSea.ts) */
  seaLv=new Float32Array(seaEnd).fill(BEACH.sea),
  /** 1 = packed (a bucket tower, a wall: stands steep), 0 = loose (a pile, washed-out sand: slides to ~34 degrees) */pack=new Float32Array(n),crumbs=new Float32Array(CRUMBS*3);
 let crumbCount=0;
 for(let z=0;z<rows;z++)for(let x=0;x<cols;x++){const i=z*cols+x,mx=(x+.5)*cell,mz=(z+.5)*cell;base[i]=groundAt(mx,mz);
  const q=Math.sin(mx*12.9898+mz*78.233)*43758.5453;soak[i]=.03*(.55+.9*(q-Math.floor(q)));}
 let sand=SAND_BUDGET/* unused since SAND-4: sand is unlimited */,added=0,lost=0,sea:number=BEACH.sea,setOn=false,setT=0,calmFor=CALM_S,asleep=false,steps=0,
  waves:SandSea|null=null,seen:SandSea['last']=null,/** seconds until which a bigger wave is being watched (-1: none) */watchTo=-1,goalWet=0,wetBall=false,touched=false,moatSeen=false,upBefore=0,sent:number|undefined,reports:SandReport[]=[];
 const towers:SandTower[]=[];const walls:SandWallSeg[]=[];let hook:SandHook|null=null;
 /** water arriving at the goal's ring, by side: 0 middle (sea side), 1 left, 2 right */
 const ring=new Float64Array(3);
 const gx=(x:number)=>Math.max(0,Math.min(cols-1,Math.floor(x/cell))),gz=(z:number)=>Math.max(0,Math.min(rows-1,Math.floor(z/cell)));
 const interior=(x:number,z:number)=>x>=MARGIN&&x<cols-MARGIN&&z>=MARGIN&&z<rows-MARGIN;
 /** SAND-10: where the goal and the ball stand now (sandProps.ts moves them) */const goal={x:GOAL.x as number,z:GOAL.z as number},ball={x:GOAL.x as number,z:GOAL.z-BALL_OUT};
 const inGoal=(x:number,z:number,pad=0)=>(x-goal.x)**2+(z-goal.z)**2<(GOAL.r+pad)**2;
 const ballCells:number[]=[],ringCells:{i:number;k:number}[]=[];
 function around(){ringCells.length=0;for(let z=gz(goal.z-1.6);z<=gz(goal.z+1.6);z++)for(let x=gx(goal.x-1.6);x<=gx(goal.x+1.6);x++){const mx=(x+.5)*cell,mz=(z+.5)*cell,d=Math.hypot(mx-goal.x,mz-goal.z);
  if(d>1.25&&d<1.25+cell*1.5&&mz<goal.z+.6){const a=Math.atan2(mx-goal.x,goal.z-mz);ringCells.push({i:z*cols+x,k:Math.abs(a)<.6?0:a<0?1:2});}}}
 function underBall(){ballCells.length=0;for(let z=gz(ball.z-.45);z<=gz(ball.z+.45);z++)for(let x=gx(ball.x-.45);x<=gx(ball.x+.45);x++)if(Math.hypot((x+.5)*cell-ball.x,(z+.5)*cell-ball.z)<.42)ballCells.push(z*cols+x);if(!ballCells.length)ballCells.push(gz(ball.z)*cols+gx(ball.x));}
 around();underBall();
 const place=(g:{x:number;z:number},b:{x:number;z:number})=>{if(g.x!==goal.x||g.z!==goal.z){goal.x=g.x;goal.z=g.z;around();}if(b.x!==ball.x||b.z!==ball.z){ball.x=b.x;ball.z=b.z;underBall();}};

 /** The sea at rest: water only where the sea can reach (flood fill from the sea edge through ground below sea level). */
 function restWater(){w.fill(0);fl.fill(0);fr.fill(0);fu.fill(0);fd.fill(0);s.fill(0);foam.fill(0);vel.fill(0);vx.fill(0);vz.fill(0);let head=0,tail=0;
  const push=(i:number)=>{if(w[i]===0&&h[i]<sea){w[i]=sea-h[i];queue[tail++]=i;}};
  for(let x=0;x<cols;x++)push(x);for(let z=0;z<rows;z++){push(z*cols);push(z*cols+cols-1);}
  while(head<tail){const i=queue[head++],x=i%cols,z=(i-x)/cols;if(x>0)push(i-1);if(x<cols-1)push(i+1);if(z>0)push(i-cols);if(z<rows-1)push(i+cols);}
  for(let i=0;i<n;i++)wet[i]=w[i]>0?1:0;}
 function reset(){guardStep=-1;rising.length=0;h.set(base);pack.fill(0);towers.length=0;walls.length=0;sand=SAND_BUDGET;added=0;lost=0;seaRest();setOn=false;waves=null;setT=0;watchTo=-1;reports.length=0;restWater();wake();hook?.replaced('reset');}
 function wake(){asleep=false;calmFor=0;}

 function seaRest(){sea=BEACH.sea;seaLv.fill(sea);}
 /** The waves roll from now on, for ever (sandSea.ts). The same seed = the same sea. `gentle` = seconds of small waves only at first. */
 function startWaves(seed=1,gentle?:number){if(setOn)return;setOn=true;setT=0;waves=createSea(seed,cols,SAND_W,gentle);seen=null;watchTo=-1;reports.length=0;wake();}
 function stopWaves(){if(!setOn)return;setOn=false;waves=null;watchTo=-1;seaRest();wake();}
 /** The Wave button: one wave of `strength` 0..1 from the open sea (sandSea.ts). False = the last one still rests, or the sea is stopped. */
 const bigWave=(strength=1)=>{if(!waves||!waves.bigWave(setT,strength))return false;seen=waves.last;if(watchTo>=0)judge();look(seen!);wake();return true;};
 function seaDrive(q:SandSea){let a=0;for(let z=0,i=0;z<seaRows;z++){const off=SEA_ZONE-(z+.5)*cell;for(let x=0;x<cols;x++,i++){const v=BEACH.sea+q.at(setT,x,off);seaLv[i]=v;a+=v;}}sea=a/seaEnd;}

 function side(e:number,i:number,j:number){if(w[i]<=.004){w[e]=0;return;}const L=h[i]+w[i],d=w[j]>.004?L-h[j]-w[j]:0,v=L+(d>.02?.02:d<-.02?-.02:d)-h[e];w[e]=v>0?v:0;}
 /** rows with water in them (or in the step before) + 1: the dry beach above costs nothing */let topWas=0,lim=rows;
 const lev=new Float64Array(n);
 function flow(dt:number){
  let last=n-1;while(last>0&&w[last]===0)last--;const top=Math.floor(last/cols);lim=Math.min(rows,Math.max(top,topWas)+2);topWas=top;
  const k0=dt*G;for(let i=0,e=Math.min(n,(lim+1)*cols);i<e;i++)lev[i]=h[i]+w[i];/* SAND-6: each level once, not five times */
  for(let z=0;z<lim;z++)for(let x=0;x<cols;x++){const i=z*cols+x,wi=w[i];
   if(wi<=1e-6){fl[i]=fr[i]=fu[i]=fd[i]=0;continue;}
   const H=lev[i],k=k0*(wi<.05?.05:wi>.5?.5:wi)/* the pipe's section is the water's own depth: deep water runs fast, a thin sheet creeps */,damp=Math.max(0,1-dt*((setOn?.5:2.5)+.008/(wi+.01)));
   let a=x>0?Math.max(0,fl[i]*damp+k*(H-lev[i-1])):0,b=x<cols-1?Math.max(0,fr[i]*damp+k*(H-lev[i+1])):0,
    c=z>0?Math.max(0,fu[i]*(z>=seaRows&&wi<.1?Math.max(0,damp-dt*BACK*(1-wi*10)):damp)/* a sheet slides back slower than it came */+k*(H-lev[i-cols])):0,d=z<rows-1?Math.max(0,fd[i]*damp+k*(H-lev[i+cols])):0;
   if(a<1e-12)a=0;if(b<1e-12)b=0;if(c<1e-12)c=0;if(d<1e-12)d=0;const out=(a+b+c+d)*dt;if(out>wi*area){const q=wi*area/out;a*=q;b*=q;c*=q;d*=q;}
   fl[i]=a;fr[i]=b;fu[i]=c;fd[i]=d;}
  let peak=0;
  for(let z=0;z<lim;z++)for(let x=0;x<cols;x++){const i=z*cols+x;
   const inL=x>0?fr[i-1]:0,inR=x<cols-1?fl[i+1]:0,inU=z>0?fd[i-cols]:0,inD=z<rows-1?fu[i+cols]:0,net=inL+inR+inU+inD-fl[i]-fr[i]-fu[i]-fd[i];
   if(net===0&&w[i]===0){vel[i]=vx[i]=vz[i]=0;continue;}
   let wi=w[i]+dt*net/area;wi-=dt*(wi<.04?soak[i]:.002);/* a thin sheet soaks into the sand (the backwash leaves wet sand behind); moats hold */if(wi<0)wi=0;w[i]=wi;
   if(wi>.004){const q=.5/(cell*(wi>.02?wi:.02));let ux=(inL-fl[i]+fr[i]-inR)*q,uz=(inU-fu[i]+fd[i]-inD)*q,v=Math.sqrt(ux*ux+uz*uz);if(v>4){ux*=4/v;uz*=4/v;v=4;}vel[i]=v;vx[i]=ux;vz[i]=uz;if(wi>.03&&v>peak&&h[i]>BEACH.sea+.02&&x>1&&x<cols-2)peak=v;/* water on the beach itself (not the sea lapping at its edge) */}else vel[i]=vx[i]=vz[i]=0;}
  // the sea: the seaward rows sit at sea level
  for(let z=0,i=0;z<seaRows;z++)for(let x=0;x<cols;x++,i++){const d=seaLv[i]-h[i];w[i]=d>0?d:0;}
  // SAND-6: the sides are open: each side cell carries on the slope of the water next to it (a front meets no edge there)
  for(let z=seaRows;z<lim;z++){const a=z*cols,b=a+cols-1;side(a,a+1,a+2);side(b,b-1,b-2);}
  // and so is the back: a wave that gets there runs on inland and comes back, it does not pile up against the last row
  if(lim===rows)for(let i=(rows-1)*cols;i<n;i++){const m=w[i-cols]*.8;if(w[i]>m)w[i]=m;}/* what is over has run on; nothing is made here */
  return peak;}

 /** SAND-6: the pipes leave a washboard of 3-cell ripples behind every front. This moves water between neighbours by the third difference of
  * the level: such ripples are gone within a few steps, anything longer than a metre is left alone; no water is made or lost. */
 function calm(o:number,z0:number,z1:number,x0:number,x1:number){for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){const i=z*cols+x,j=i+o,a=w[i-o],b=w[i],c=w[j],d=w[j+o];if(a<.012||b<.012||c<.012||d<.012)continue;
   let q=.018*(h[j+o]+d-3*(h[j]+c-h[i]-b)-h[i-o]-a);const m=.15*(q>0?b:c);if(q>m)q=m;else if(q<-m)q=-m;w[i]=b-q;w[j]=c+q;}}
 /** how hard the sent wave that is on the beach now bites, 0..1 (it goes as the wave drains) */let surge=0;
 function erode(dt:number){
  for(let z=MARGIN;z<rows-MARGIN;z++)for(let x=MARGIN;x<cols-MARGIN;x++){const i=z*cols+x,wi=w[i];
   if(pack[i]>0&&wet[i]>SOAKED){pack[i]=Math.max(0,pack[i]-SOAK*(1+SURGE.soak*surge)*dt);if(surge>.3&&pack[i]<.6&&pack[i]>.15)pack[i]=.15;/* what a giant softened does not set again: it lies round */}
   if(wi>.005){wet[i]=1;}
   else if(wet[i]>0)wet[i]=Math.max(0,wet[i]-dt/30);
   if(wi<=.004){if(s[i]>0){h[i]+=s[i];s[i]=0;}if(pack[i]>.2&&pack[i]<WORN&&wet[i]<=SOAKED)pack[i]=Math.min(WORN,pack[i]+REPACK*dt);continue;}
   const v=vel[i];
   if(pack[i]>0&&wi>.02)pack[i]=Math.max(0,pack[i]-UNPACK*(1+SURGE.unpack*surge)*dt);/* soaked: packed sand lets go */
   if(v>V_CRIT){const built=h[i]-base[i],soft=built>.015?(pack[i]>.5?1:surge>0?LOOSE_SOFT_SENT:LOOSE_SOFT):0/* the beach itself stays: only what was built or piled washes away */,room=surge>0&&built<.3?(built-.05)*.5/* a mound's foot stays: the ruins lie as low round mounds */:built-.01;
    let e=K_ERODE*(1+SURGE.erode*surge)*dt*(v-V_CRIT)*soft;if(e>room)e=room>0?room:0;if(e>0){h[i]-=e;s[i]+=e;}}
   if(s[i]>0){const d=Math.min(s[i],K_DEPOSIT*dt*s[i]*(v<V_CRIT?1:.2));h[i]+=d;s[i]-=d;}}
  // sediment rides the water
  s2.set(s);
  for(let z=MARGIN;z<rows-MARGIN;z++)for(let x=MARGIN;x<cols-MARGIN;x++){const i=z*cols+x,si=s[i];if(si<=1e-7)continue;const vol=w[i]*area;if(vol<=0)continue;
   let a=fl[i]*dt/vol,b=fr[i]*dt/vol,c=fu[i]*dt/vol,d=fd[i]*dt/vol;const t=a+b+c+d;if(t<=0)continue;if(t>.9){const q=.9/t;a*=q;b*=q;c*=q;d*=q;}
   s2[i]-=si*(a+b+c+d);s2[i-1]+=si*a;s2[i+1]+=si*b;s2[i-cols]+=si*c;s2[i+cols]+=si*d;}
  s.set(s2);
  // washed out to sea: sediment on the margin is gone
  for(let z=0;z<rows;z++)for(let x=0;x<cols;x++){if(interior(x,z))continue;const i=z*cols+x;if(s[i]>0){lost+=s[i]*area;s[i]=0;}}
 }
 /** SAND-6: `foam` = how much white water this cell makes right now, 0..1, from the water's own state only: a front that is steep AND
  * still climbing (a quick small wave makes little, a big one breaking a lot), and moving water running into something it cannot climb
  * (a wall, a tower). What the foam does after that (rides, tears, fades) is drawn from the velocity (lib/sand/sandSurface.ts). */
 function whiten(dt:number){const keep=Math.exp(-dt/.12);
  for(let i=0;i<n;i++)if(foam[i]>0)foam[i]=foam[i]>.004?foam[i]*keep:0;
  for(let z=seaRows+1,to=Math.min(lim,rows-MARGIN);z<to;z++)for(let x=MARGIN;x<cols-MARGIN;x++){const i=z*cols+x,wi=w[i];if(wi<=.006)continue;let q=0;
   {const v=vel[i];
    if(v>.25){const L=h[i]+wi,ux=vx[i]/v,uz=vz[i]/v,a=ux>.38?1:ux<-.38?-1:0,b=uz>.38?1:uz<-.38?-1:0,f=i+a+b*cols,drop=L-h[f]-w[f],back=i-a-b*cols,climb=h[back]+w[back]-L;
     // the front's face: the water ahead stands lower (or there is none), the water behind higher
     const face=(w[f]<wi*.6?Math.min(1,wi/.09):0)*.35+Math.max(0,Math.min(1,(drop+climb-.05)/.16));
     q=drop>0?Math.min(1,face*1.25)*Math.min(1,(v-.2)/.95)*Math.min(1,.3+wi/.13):0;
     if(h[f]>L+.03)q=Math.max(q,Math.min(1,(v-.25)*1.7)*Math.min(1,wi/.04));/* against a wall */}}
   if(q>foam[i])foam[i]=q;}}
 function slump(dt:number){
  const diag=(steps&1)===1,far=diag?cell*Math.SQRT2:cell;/* SAND-4: the axis neighbours one step, the diagonal ones the next: sand slides into round cones, not square pyramids */
  const flat=TAN_WET_SENT*far;/* SAND-6: nearly every pair lies flatter than this: passed over without a call */
  const one=(i:number,j:number)=>{const d=h[i]-h[j];
  const hi=d>0?i:j,lo=d>0?j:i,ad=d>0?d:-d;if(wet[lo]>wet[hi]+.05)wet[hi]=Math.min(wet[lo]-.03,wet[hi]+WICK*dt);
   const under=w[lo]>.012,packed=pack[hi]>.5,tan=packed?(under?TAN_PACK_WET:TAN_PACK_WET+(TAN_PACK-TAN_PACK_WET)*(pack[hi]*2-1)/* the softer it got, the flatter it lies: a tower leans into a mound, it does not break off */):under?(surge>0?TAN_WET_SENT:TAN_WET):h[hi]<base[hi]+DUG_TOP?DUG:wet[hi]>.3?TAN_DAMP:TAN_LOOSE,T=tan*far;if(ad<=T)return;
   const m=Math.min((ad-T)*.5,(ad-T)*(under?(packed||surge>0?SLUMP_WET:SLUMP_SOFT):SLUMP_DRY)*dt);h[hi]-=m;h[lo]+=m;
   if(pack[lo]>pack[hi]*.5)pack[lo]=pack[hi]*.5;/* what slides down lands loose */
   if(m>.01&&pack[hi]>.3){const k=(crumbCount++%CRUMBS)*3,x=hi%cols;crumbs[k]=(x+.5)*cell;crumbs[k+1]=h[hi];crumbs[k+2]=((hi-x)/cols+.5)*cell;}};
  const xe=cols-MARGIN-1,ze=rows-MARGIN-1;
  for(let z=MARGIN;z<=ze;z++)for(let x=MARGIN;x<=xe;x++){const i=z*cols+x;
   if(diag){if(z<ze){if(x<xe){const e=h[i]-h[i+cols+1];if(e>=flat||e<=-flat)one(i,i+cols+1);}if(x>MARGIN){const e=h[i]-h[i+cols-1];if(e>=flat||e<=-flat)one(i,i+cols-1);}}}
   else{if(x<xe){const e=h[i]-h[i+1];if(e>=flat||e<=-flat)one(i,i+1);}if(z<ze){const e=h[i]-h[i+cols];if(e>=flat||e<=-flat)one(i,i+cols);}}}
 }
 /** SAND-4: water combs loose sand flat. Lumps a cell or two wide go in a second, a moat or a mound keeps its shape (a flux along the
  * slope of the CURVATURE: conserves sand). Without it washed sand lay in sharp little humps, one per cell. */
 function wash(){const a=MARGIN+1,x1=cols-MARGIN-1,z1=rows-MARGIN-1;let z0=rows,zz=-1;
  for(let z=a;z<z1;z++)for(let x=a;x<x1;x++){const i=z*cols+x;if((w[i]<=.004&&wet[i]<.7)||(pack[i]>.3&&(pack[i]>.92||h[i]-base[i]<.05))){soft[i]=0;continue;}soft[i]=pack[i]>.3?2:1;/* 2 = a worn wall: slower */if(z<z0)z0=z;zz=z;const d=h[i]-base[i];lap[i]=h[i-1]-base[i-1]+h[i+1]-base[i+1]+h[i-cols]-base[i-cols]+h[i+cols]-base[i+cols]-4*d;}
  for(let z=z0;z<=zz;z++)for(let x=a;x<x1;x++){const i=z*cols+x;if(!soft[i])continue;for(let e=0;e<2;e++){const j=e?i+cols:i+1;if(e?z>=z1-1:x>=x1-1)continue;if(!soft[j])continue;const m=(soft[i]+soft[j]>2?WASH*.25:WASH)*(lap[i]-lap[j]);if(m>-1e-7&&m<1e-7)continue;h[i]+=m;h[j]-=m;}}}
 const nearWater=(x:number,z:number,r:number)=>{for(let k=0;k<6;k++){const a=k*1.047;if(w[gz(z+Math.sin(a)*r)*cols+gx(x+Math.cos(a)*r)]>.025)return true;}return false;};
 function look(v:NonNullable<SandSea['last']>){watchTo=v.t0+v.rise+v.hold+v.fall+2.5;goalWet=0;wetBall=touched=moatSeen=false;ring.fill(0);sent=v.sent;upBefore=towers.filter(t=>t.alive).length;}
 /** A bigger wave is watched from its arrival until it has drained: did it reach the castle, did the ball stay dry? */
 function watch(dt:number,q:SandSea){
  for(const t of towers)if(t.alive&&towerHealth(t)<.55){t.alive=false;/* it melts into a round mound: its core does not stand on as a spike */
   for(let z=gz(t.z-.5);z<=gz(t.z+.5);z++)for(let x=gx(t.x-.5);x<=gx(t.x+.5);x++){const i=z*cols+x;if(Math.hypot((x+.5)*cell-t.x,(z+.5)*cell-t.z)<.45)pack[i]=Math.min(pack[i],.4);}hook?.melt?.(t.x,t.z);}
  layFlags(towers,(x,z)=>{const i=gz(z)*cols+gx(x);return h[i]-base[i];},(x,z)=>w[gz(z)*cols+gx(x)],dt);
  const v=q.last;if(v&&v!==seen){seen=v;if(v.big&&watchTo<0)look(v);}
  if(watchTo<0)return;
  let g=0;for(const i of ballCells)g+=w[i];g/=ballCells.length;if(g>GOAL_DEPTH){goalWet+=dt;if(goalWet>.25)wetBall=true;}else goalWet=Math.max(0,goalWet-dt);
  for(const c of ringCells)ring[c.k]+=w[c.i]*dt;
  if(steps%8===0){if(!touched)touched=towers.some(t=>t.alive&&nearWater(t.x,t.z,TOWER.r+.2))||walls.some(q=>nearWater((q[0]+q[2])/2,(q[1]+q[3])/2,.45));
   if(!moatSeen)for(let z=gz(BUILD.digZ0);z<gz(goal.z)&&!moatSeen;z+=2)for(let x=gx(3);x<gx(SAND_W-3);x+=2){const i=z*cols+x;if(h[i]<base[i]-.1&&w[i]>.06){moatSeen=true;break;}}}
  if(setT>watchTo)judge();
 }
 function judge(){watchTo=-1;const up=towers.filter(t=>t.alive).length;reports.push({sent:sent!==undefined,strength:sent??0,dry:!wetBall,touched,round:ring[1]+ring[2]>ring[0]*1.4,moat:moatSeen,fell:Math.max(0,upBefore-up),towers:up});if(reports.length>4)reports.shift();}
 /** One step of `dt` seconds (the room: 1/30). False = asleep, nothing done. */
 function step(dt:number):boolean{
  let rolling=false;if(waves){setT+=dt;waves.advance(setT);rolling=waves.active(setT);if(rolling&&asleep)wake();}
  if(asleep)return false;steps++;if(waves)seaDrive(waves);surge=waves?waves.force(setT):0;
  let peak=0;for(let k=0;k<SUB;k++)peak=Math.max(peak,flow(dt/SUB));
  calm(cols,seaRows,Math.min(lim,rows-2),1,cols-1);calm(1,seaRows,Math.min(lim,rows-1),1,cols-3);erode(dt);whiten(dt);slump(dt);wash();if(waves)watch(dt,waves);
  if(!rolling&&peak<CALM_FLOW){calmFor+=dt;if(calmFor>=CALM_S&&watchTo<0)asleep=true;}else calmFor=0;
  return true;}

 /** Mean built height left under a tower, 0..1 of what was built. */
 function towerHealth(t:SandTower){if(t.up!==undefined)return 1;const S=towerSize(t),R=TOWER.r*.6*S,x0=gx(t.x-R),x1=gx(t.x+R),z0=gz(t.z-R),z1=gz(t.z+R);let a=0,c=0,full=0;
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const i=z*cols+x;a+=h[i]-t.g;full+=base[i]-t.g+towerDrum(Math.hypot((x+.5)*cell-t.x,(z+.5)*cell-t.z),t.g+t.h-TOWER_IN*S-base[i],TOWER_SIDE,S);c++;}return c&&full>0?Math.max(0,Math.min(1,a/full)):0;}

 // ---- tools (metres). Each returns the sand it put into the field (m^3; negative = taken out), or null when nothing was done. Sand is
 // unlimited; `added` keeps the balance: volume() + lost = added.
 const canAdd=(x:number,z:number)=>x>=BUILD.x0&&x<=BUILD.x1&&z>=BUILD.z0&&z<=BUILD.z1&&!inGoal(x,z,.3);
 const canDig=(x:number,z:number)=>x>=BUILD.x0&&x<=BUILD.x1&&z>=BUILD.digZ0&&z<=BUILD.z1&&!inGoal(x,z,.15);
 /** The nearest place sand can go, at most `reach` metres away (a child's tap beside the goal or in the wash still builds). */
 function nearest(x:number,z:number,reach:number):{x:number;z:number}|null{let nx=Math.max(BUILD.x0,Math.min(BUILD.x1,x)),nz=Math.max(BUILD.z0,Math.min(BUILD.z1,z));
  if(inGoal(nx,nz,.3)){const R=GOAL.r+.31,dx=nx-goal.x,dz=nz-goal.z,L=Math.hypot(dx,dz);nx=goal.x+(L>.01?dx/L:0)*R;nz=goal.z+(L>.01?dz/L:-1)*R;
   /* SAND-10: the goal stands by the plot's edge: round it to the nearest side that is free */if(!canAdd(nx,nz)){const a=L>.01?Math.atan2(dz,dx):-Math.PI/2;for(let k=1;k<=24;k++){const b=a+(k&1?1:-1)*Math.ceil(k/2)*Math.PI/12,px=goal.x+Math.cos(b)*R,pz=goal.z+Math.sin(b)*R;if(canAdd(px,pz)){nx=px;nz=pz;break;}}}}
  return canAdd(nx,nz)&&Math.hypot(nx-x,nz-z)<=reach?{x:nx,z:nz}:null;}
 /** Room for a whole tower: on the building ground, clear of the goal and not into another tower. */
 const towerFits=(x:number,z:number,size=1)=>x>=BUILD.x0&&x<=BUILD.x1&&z>=BUILD.z0&&z<=BUILD.z1&&Math.hypot(x-goal.x,z-goal.z)>=towerGoal(size)&&!towers.some(t=>t.alive&&Math.hypot(t.x-x,t.z-z)<TOWER_GAP*(size+towerSize(t))/2);
 /** The nearest place where a whole tower fits, at most `reach` metres away (beside the goal, beside the tower that is already there). */
 function towerPlace(x:number,z:number,reach=1.8,size=1):{x:number;z:number}|null{const x0=Math.max(BUILD.x0,Math.min(BUILD.x1,x)),z0=Math.max(BUILD.z0,Math.min(BUILD.z1,z));
  for(let r=0;r<=reach;r+=.06)for(let k=0;k<(r?48:1);k++){const a=k/48*Math.PI*2,px=x0+Math.cos(a)*r,pz=z0+Math.sin(a)*r;if(towerFits(px,pz,size))return Math.hypot(px-x,pz-z)<=reach?{x:px,z:pz}:null;}return null;}
 // SAND-4: walls and towers RISE: a plan (cells, their final height above the beach, metres along the wall) that rise(dt) works off at the
 // drawn frame's beat. snapshot() finishes what is still rising, so an undo step is always a whole wall.
 type Rise={cells:number[];/** where a cell starts (below 0 in a hole that was dug) */from:number[];top:number[];s:number[];t:number;secs:number;len:number;begun:boolean;segs:SandWallSeg[];phase:[number,number][];tower:SandTower|null};
 const rising:Rise[]=[],soft=new Uint8Array(n),lap=new Float32Array(n),near2=new Float32Array(n);
 function lift(r:Rise,front:number,k:number){let up=0;for(let j=0;j<r.cells.length;j++){const i=r.cells[j],e=r.tower?k:riseAt(front,r.s[j]);if(e<=0)continue;const t=base[i]+r.from[j]+(r.top[j]-r.from[j])*e;if(t>h[i]){const u=t-h[i];up+=u;h[i]=t;pack[i]=1;if(w[i]>.004)w[i]=Math.max(.004,w[i]-u);/* it pushes the water aside, it does not carry it up */}}
  added+=up*area;guardStep=-1;wake();if(r.tower){r.tower.up=k;if(k>=1)delete r.tower.up;hook?.tower(r.tower.x,r.tower.z,r.tower.g,k,towerSize(r.tower));}else hook?.wall(r.segs,r.phase,r.segs[0][4],front,!r.begun);r.begun=true;return up*area;}
 function start(q:Omit<Rise,'from'>):number{const r:Rise={...q,from:q.cells.map(i=>Math.min(0,h[i]-base[i]))};if(r.secs<=0)return lift(r,1e3,1);rising.push(r);wake();let up=0;for(let j=0;j<r.cells.length;j++)up+=Math.max(0,base[r.cells[j]]+r.top[j]-h[r.cells[j]]);return up*area;}
 /** Let the walls and towers rise by dt seconds; true while something does. */
 function rise(dt:number):boolean{if(!rising.length)return false;for(let q=0;q<rising.length;q++){const r=rising[q];r.t+=dt;const u=Math.min(1,r.t/r.secs);if(u>=1){rising.splice(q--,1);lift(r,1e3,1);}else lift(r,u*(r.len+WALL_FRONT),u*u*(3-2*u));}return true;}
 const settle=()=>{for(const r of rising)lift(r,1e3,1);rising.length=0;};
 /** The bucket: a round tower on the ground under it (it may stand on a wall; beside the goal or another tower it takes the nearest free place). null = no room. `secs` = how long it takes to pop up. */
 function tower(x:number,z:number,flag=0,_free?:boolean,secs=0,size=1):number|null{
  const near=towerPlace(x,z,1.8,size);if(!near)return null;x=near.x;z=near.z;
  const H=TOWER.h*size,g=Math.min(h[gz(z)*cols+gx(x)],baseAt(z)+towerLift(size)),R=TOWER_FOOT.r*size,cells:number[]=[],top:number[]=[];
  for(let zz=gz(z-R);zz<=gz(z+R);zz++)for(let xx=gx(x-R);xx<=gx(x+R);xx++){const mx=(xx+.5)*cell,mz=(zz+.5)*cell,d=Math.hypot(mx-x,mz-z),i=zz*cols+xx,q=Math.max(towerDrum(d,g+H-TOWER_IN*size-base[i],TOWER_SIDE,size),towerFoot(d,size));if(q>0&&interior(xx,zz)&&Math.hypot(mx-goal.x,mz-goal.z)>=TOWER_KEEP&&mx>=BUILD.x0-R&&mx<=BUILD.x1+R&&mz<=BUILD.z1+R){cells.push(i);top.push(q);}}
  const old=towers.findIndex(t=>!t.alive&&Math.hypot(t.x-x,t.z-z)<.3);if(old>=0)towers.splice(old,1);/* its flag stood on a melted mound here: the tower is built again */
  const t:SandTower={x,z,g,h:H,flag,alive:true};if(secs>0)t.up=0;towers.push(t);
  return start({cells,top,s:[],t:0,secs,len:0,begun:false,segs:[],phase:[],tower:t});}
 /** A wall along a drawn line: one even wall, rounded battlements all along it, its top following the beach. Points beside the ground a wall
  * can stand on are moved onto it; far off it the wall has a gap. A wall top that already stands is
  * not cut or filled again. Returns the sand it takes (m^3), null = nothing to build. */
 function wallPath(line:readonly (readonly [number,number])[],size:WallSize,secs=0):number|null{settle();
  const runs:[number,number][][]=[];let run:[number,number][]|null=null;
  for(const q of line){const p=nearest(q[0],q[1],.6);if(!p){run=null;continue;}if(!run){run=[];runs.push(run);}const e=run[run.length-1];if(!e||Math.hypot(p.x-e[0],p.z-e[1])>.01)run.push([p.x,p.z]);}
  let sum:number|null=null;const top=WALLS[size].h,edge=wallEdge(size),pad=edge+.1,cut=hook?1:0/* no GPU layer: 8-17 cm cells cannot carry battlements, a flat top is cleaner */;
  for(const r of runs){if(r.length<2)continue;let tol=.012,p=simplify(r,tol);while(p.length>WALL_PIECES+1){tol*=1.6;p=simplify(r,tol);}
   const q=walls[walls.length-1];if(q&&Math.hypot(p[0][0]-q[2],p[0][1]-q[3])<.05){const L=Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]);if(L>.12)p[0]=[p[0][0]+(p[1][0]-p[0][0])/L*.06,p[0][1]+(p[1][1]-p[0][1])/L*.06];}/* two walls that meet stay two (wallRuns joins pieces that touch) */
   const segs=p.slice(1).map((e,i):SandWallSeg=>[p[i][0],p[i][1],e[0],e[1],size]),phase=wallPhase(segs),cells:number[]=[],tops:number[]=[],along:number[]=[];near2.fill(9);
   segs.forEach((w,k)=>{const dx=w[2]-w[0],dz=w[3]-w[1],L2=dx*dx+dz*dz||1e-9;for(let zz=gz(Math.min(w[1],w[3])-pad);zz<=gz(Math.max(w[1],w[3])+pad);zz++)for(let xx=gx(Math.min(w[0],w[2])-pad);xx<=gx(Math.max(w[0],w[2])+pad);xx++){
     const mx=(xx+.5)*cell,mz=(zz+.5)*cell,t=Math.max(0,Math.min(1,((mx-w[0])*dx+(mz-w[1])*dz)/L2)),d=Math.hypot(mx-w[0]-t*dx,mz-w[1]-t*dz),i=zz*cols+xx;if(d<pad&&d<near2[i]&&interior(xx,zz)&&canAdd(mx,mz)){if(near2[i]===9)cells.push(i);near2[i]=d;s2[i]=phase[k][0]+(phase[k][1]-phase[k][0])*t;}}});
   let j=0;for(const i of cells){if(cut&&h[i]-base[i]>=top-CREN-.01)continue;cells[j++]=i;tops.push(wallAt(near2[i],edge,top+cut*crenAt(s2[i])));along.push(s2[i]);}cells.length=j;
   const over=walls.length+segs.length-600;if(over>0)walls.splice(0,over);walls.push(...segs);
   if(j)sum=(sum??0)+start({cells,top:tops,s:along,t:0,secs,len:phase[phase.length-1][1],begun:false,segs,phase,tower:null});}
  return sum;}
 const wall=(x0:number,z0:number,x1:number,z1:number,size:WallSize,_free?:boolean)=>wallPath([[x0,z0],[x1,z1]],size);
 function brush(x:number,z:number,r:number,f:(i:number,k:number,mx:number,mz:number)=>void){const a=Math.max(MARGIN,gx(x-r)),b=Math.min(cols-MARGIN-1,gx(x+r)),c=Math.max(MARGIN,gz(z-r)),d=Math.min(rows-MARGIN-1,gz(z+r));
  for(let zz=c;zz<=d;zz++)for(let xx=a;xx<=b;xx++){const mx=(xx+.5)*cell,mz=(zz+.5)*cell,q=Math.hypot(mx-x,mz-z)/r;if(q<1)f(zz*cols+xx,(1-q*q)*(1-q*q),mx,mz);}}
 /** The rim's weight at an offset from the spade: a soft ring; a moving spade throws to its sides only, never into its own groove. */
 const rimAt=(ox:number,oz:number,R:number,tx:number,tz:number)=>{const L=Math.hypot(ox,oz),w=digRim(L/R);if(w<=0)return 0;const c=(ox*tz-oz*tx)/L;return tx===0&&tz===0?w:w*c*c;};
 /** Where the spade may cut, 0..255 a cell: nothing within GUARD m of a standing wall or tower, all of it GUARD_SOFT m further out (the moat's
  * bank is a slope, not a step). A distance sweep over the grid, at most once a sim step and only while somebody digs or smooths. */
 const guardMap=new Uint8Array(n),dist=new Float32Array(n);let guardStep=-1,guardRev=0;
 function guard():Uint8Array{if(guardStep===steps)return guardMap;guardStep=steps;const D=Math.SQRT2;let any=false;
  for(let i=0;i<n;i++){const firm=pack[i]>.5&&h[i]-base[i]>.1;dist[i]=firm?0:99;any||=firm;}
  if(any){for(let z=1;z<rows-1;z++)for(let x=1;x<cols-1;x++){const i=z*cols+x;dist[i]=Math.min(dist[i],dist[i-1]+1,dist[i-cols]+1,dist[i-cols-1]+D,dist[i-cols+1]+D);}
   for(let z=rows-2;z>0;z--)for(let x=cols-2;x>0;x--){const i=z*cols+x;dist[i]=Math.min(dist[i],dist[i+1]+1,dist[i+cols]+1,dist[i+cols+1]+D,dist[i+cols-1]+D);}}
  let changed=false;for(let i=0;i<n;i++){const u=Math.max(0,Math.min(1,((dist[i]-.5)*cell-GUARD)/GUARD_SOFT)),g=Math.round(u*u*(3-2*u)*255);if(g!==guardMap[i]){guardMap[i]=g;changed=true;}}if(changed)guardRev++;return guardMap;}
 /** Is this spot a standing wall or tower? A dig or smooth stroke that STARTS on one is meant for it. */
 const onBuilt=(x:number,z:number)=>{const i=gz(z)*cols+gx(x);return pack[i]>.5&&h[i]-base[i]>.1;};
 /** The spade: lower the sand (a moat, a channel). `tx, tz` = its direction (0, 0 = standing still). It leaves walls and towers alone, and does
  * not loosen them, unless `meant` (the stroke began on one). */
 function dig(x:number,z:number,r:number,amount:number,tx=0,tz=0,meant=false):number|null{let got=0;const G=meant?null:guard();
  brush(x,z,r,(i,k,mx,mz)=>{if(!canDig(mx,mz))return;const d=Math.min(amount*k*(G?G[i]/255:1),h[i]-(base[i]-DIG_FLOOR));if(d>0){h[i]-=d;got+=d;if(pack[i]>0)pack[i]=Math.max(0,pack[i]-d*6);}});
  if(got*area<=1e-8)return null;
  // the spade throws part of it up round the hole (loose sand: it slides)
  let sum=0,each=0;const R=r*DIG_RING.scale;brush(x,z,R,(i,_k,mx,mz)=>{if(canDig(mx,mz))sum+=rimAt(mx-x,mz-z,R,tx,tz)*(G?G[i]/255:1);});
  if(sum>0){each=Math.min(amount*.6,got*DIG_RIM/sum);brush(x,z,R,(i,_k,mx,mz)=>{if(!canDig(mx,mz))return;const u=each*rimAt(mx-x,mz-z,R,tx,tz)*(G?G[i]/255:1);if(u>0){h[i]+=u;pack[i]*=Math.max(0,1-u*6);}});got-=each*sum;}
  added-=got*area;wake();hook?.dig(x,z,r,amount,tx,tz,each,meant);return -got*area;}
 /** Pile sand up; near MAX_UP it rises slower and slower and slides down its own sides. */
 function pile(x:number,z:number,r:number,amount:number):number|null{let up=0;
  brush(x,z,r,(i,k,mx,mz)=>{if(!canAdd(mx,mz))return;const u=amount*k*Math.max(0,Math.min(1,(base[i]+MAX_UP-h[i])/.3));h[i]+=u;up+=u;if(pack[i]<=.5)pack[i]*=Math.max(0,1-u*6);/* a wall it lands on stays firm */});
  if(up*area<=1e-8)return null;added+=up*area;wake();hook?.pile(x,z,r,amount);return up*area;}
 /** Smooth: every pair of neighbours under the brush evens out (what one cell loses the other gains: sand is kept). strength 0..1 = one dab;
  * more rounds on a finer grid, so it smooths the same metres on every device. */
 const smoothRounds=Math.max(1,Math.round(3*(.125/cell)**2));
 function smooth(x:number,z:number,r:number,strength:number,meant=false):number|null{let moved=0;const G=meant?null:guard();const c=.22*Math.min(1,strength);
  const kAt=(mx:number,mz:number)=>{const q=((mx-x)**2+(mz-z)**2)/(r*r);return q<1&&canDig(mx,mz)?Math.min(1,2*(1-q)*(1-q)):0;};
  for(let n2=0;n2<smoothRounds;n2++){brush(x,z,r,i=>{s2[i]=0;});
   brush(x,z,r,(i,_k,mx,mz)=>{const k=kAt(mx,mz);if(k<=0)return;for(let e=0;e<2;e++){const j=e?i+cols:i+1,kj=e?kAt(mx,mz+cell):kAt(mx+cell,mz);if(kj<=0)continue;const f=(h[j]-h[i])*c*Math.min(k,kj)*(G?Math.min(G[i],G[j])/255:1);s2[i]+=f;s2[j]-=f;moved+=Math.abs(f);}});
   brush(x,z,r,i=>{h[i]+=s2[i];});}
  if(moved<1e-6)return null;wake();hook?.smooth(x,z,r,strength,meant);return 0;}
 function flagAt(x:number,z:number):SandTower|null{let best:SandTower|null=null,bd=TOWER.r*2.2;for(const t of towers){if(!t.alive)continue;const d=Math.hypot(t.x-x,t.z-z);if(d<bd){bd=d;best=t;}}return best;}
 /** The nearest standing tower within `reach` metres (the wall tool snaps its ends to it). */
 function snap(x:number,z:number,reach:number):SandTower|null{let best:SandTower|null=null,bd=reach;for(const t of towers){if(!t.alive)continue;const d=Math.hypot(t.x-x,t.z-z);if(d<bd){bd=d;best=t;}}return best;}

 // ---- save / undo
 const rebalance=()=>{guardStep=-1;let a=0;for(let i=0;i<n;i++)a+=h[i]-base[i]+s[i];added=a*area+lost;};
 function snapshot():SandSnapshot{settle();const s:SandSnapshot={h:h.slice(),pack:pack.slice(),sand,towers:towers.map(t=>({...t})),walls:walls.slice()};hook?.snapshot(s);return s;}
 /** Put a field back. `keepSea` = while the waves roll: the sea and its water stay (sand taken from under water leaves the water where it
  * is, sand put back pushes it off), so an undo in the middle of a wave neither stops the sea nor makes water. */
 function restore(snap:SandSnapshot,keepSea=false){rising.length=0;if(keepSea)for(let i=0;i<n;i++){if(s[i]>0){lost+=s[i]*area;s[i]=0;}/* sand afloat belongs to the field that goes */const up=snap.h[i]-h[i];if(up>0&&w[i]>0)w[i]=Math.max(w[i]-up,Math.min(w[i],.02));}
  h.set(snap.h);pack.set(snap.pack);sand=snap.sand;towers.length=0;for(const t of snap.towers)towers.push({...t});walls.length=0;for(const w of snap.walls??[])walls.push(w);
  if(!keepSea){setOn=false;waves=null;watchTo=-1;seaRest();restWater();}rebalance();wake();hook?.replaced('restore',snap);}
 /** The built shape as bytes: (h - base) in 6 mm steps, one byte a cell. */
 function encode(from:Float32Array=h):Uint8Array{if(from===h)settle();const out=new Uint8Array(n);for(let i=0;i<n;i++)out[i]=Math.max(0,Math.min(255,Math.round((from[i]-base[i]+.5)/1.75*255)));return out;}
 /** Load a saved shape (resampled when it was saved on the other grid). */
 function decode(bytes:Uint8Array,from:SandGrid){rising.length=0;for(let z=0;z<rows;z++)for(let x=0;x<cols;x++){const i=z*cols+x;if(!interior(x,z)){h[i]=base[i];continue;}
   const sx=Math.min(from.cols-1,Math.floor((x+.5)/cols*from.cols)),sz=Math.min(from.rows-1,Math.floor((z+.5)/rows*from.rows)),v=bytes[sz*from.cols+sx];
   h[i]=v===73?base[i]:base[i]+v/255*1.75-.5;pack[i]=h[i]>base[i]+.2?1:0;}walls.length=0;restWater();rebalance();wake();hook?.replaced('decode');}

 reset();
 return {grid,cell,/* SAND-10 */goal,ball,place,h,w,s,wet,foam,vel,vx,vz,base,pack,crumbs,towers,walls,seaLv,/** SAND-6: how hard a sent wave bites now, 0..1 (the detail layer follows it) */get surge(){return surge;},setHook(f:SandHook|null){hook=f;},get crumbCount(){return crumbCount;},
  get sand(){return sand;},set sand(v:number){sand=v;},/** what the tools put in minus what they took out (m^3) */get added(){return added;},get lost(){return lost;},get sea(){return sea;},get waves(){return setOn;},/** the endless sea (null while stopped) and its clock */get seaState(){return waves;},get seaTime(){return setT;},
  get asleep(){return asleep;},get steps(){return steps;},/** the next bigger wave's report, once */takeReport():SandReport|null{return reports.shift()??null;},
  /** sand in the field + in the water (m^3): volume() + lost = added */
  volume(){let a=0;for(let i=0;i<n;i++)a+=h[i]-base[i]+s[i];return a*area;},
  reset,wake,step,startWaves,stopWaves,bigWave,towerHealth,tower,wall,wallPath,rise,settle,get rising(){return rising.length;},dig,pile,smooth,flagAt,snap,canAdd,canDig,onBuilt,guard,get guardRev(){return guardRev;},nearest,towerFits,towerPlace,snapshot,restore,encode,decode,restWater};
}
export type SandSim=ReturnType<typeof createSandSim>;
/** The byte a cell at exactly beach height encodes to (decode keeps those cells exact). */
export const FLAT_BYTE=73;
