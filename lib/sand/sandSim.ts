/**
 * SANDCASTLE "Hold the Line" (Dec 21 2026, switch `lag_sand`, _recovery-nov20/SANDCASTLE-PLAN.md): the sand + water model.
 * PURE (no three.js, no DOM): tests/sand-sim.cjs drives it in Node. Only the sandcastle ROOM creates one (lib/sand/sandRoomModule.ts);
 * the island never runs it.
 *
 * Football purpose (AGENTS.md): the castle is a DEFENCE and the sea is the ATTACK. A small goal stands at the back of the plot;
 * towers are defenders, walls the links between them, a moat the screen in front. Sand is limited, so the shape has to be compact,
 * connected and close to goal. After a bigger wave `takeReport` says what the water did (the coach's friendly line).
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
export type SandHook={tower(x:number,z:number,g:number):void;wall(x0:number,z0:number,x1:number,z1:number,size:WallSize):void;
 dig(x:number,z:number,r:number,amount:number):void;pile(x:number,z:number,r:number,amount:number):void;smooth(x:number,z:number,r:number,strength:number):void;
 /** the whole field was replaced (reset, restore, decode) */replaced(why:'reset'|'restore'|'decode',snap?:SandSnapshot):void;snapshot(snap:SandSnapshot):void};
export type SandWallSeg=[number,number,number,number,WallSize];
/** The goal the defence protects (metres): the coach watches whether the ball there stays dry. */
export const GOAL={x:8,z:10.2,r:.75} as const;
/** The open sea: this many metres from the sea edge (and the two side columns) are held at sea level. */
export const SEA_ZONE=2.2;
/** Sand to build with (m^3). One HUD "bucket" = BUCKET m^3. */
export const SAND_BUDGET=4.4,BUCKET=.05;
export const TOWER={r:.42,h:.85} as const;
export type WallSize='s'|'m'|'l';
export const WALLS:Record<WallSize,{half:number;h:number}>={s:{half:.11,h:.4},m:{half:.17,h:.56},l:{half:.24,h:.72}};
/** Where sand may be added (metres): above the wash, inside the margin, off the goal. Digging is allowed lower down too. */
export const BUILD={x0:1,x1:SAND_W-1,z0:4.4,z1:SAND_D-.5,digZ0:1.5} as const;
const G=9.81,/* SAND-6: extra drag (1/s) on a thin sheet running back to the sea */BACK=3,V_CRIT=.42,K_ERODE=.3,K_DEPOSIT=1.6,DIG_FLOOR=.42,MAX_UP=1.25,
 TAN_PACK=3.2,TAN_PACK_WET=1.5,TAN_LOOSE=.68,TAN_DAMP=1,TAN_WET=.55,SLUMP_WET=2.4,SLUMP_DRY=6,UNPACK=.16,/* firm sand that drains sets again */REPACK=.05,LOOSE_SOFT=1.6,DIG_RIM=.3,GOAL_DEPTH=.03,/* m/s: water deeper than 3 cm slower than this = still */CALM_FLOW=.2,CALM_S=2;

export type SandTower={x:number;z:number;/** ground it was built on */g:number;/** built height */h:number;flag:number;alive:boolean};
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
 let sand=SAND_BUDGET,lost=0,sea:number=BEACH.sea,setOn=false,setT=0,calmFor=CALM_S,asleep=false,steps=0,
  waves:SandSea|null=null,seen:SandSea['last']=null,/** seconds until which a bigger wave is being watched (-1: none) */watchTo=-1,goalWet=0,wetBall=false,touched=false,moatSeen=false,upBefore=0,sent:number|undefined,reports:SandReport[]=[];
 const towers:SandTower[]=[];const walls:SandWallSeg[]=[];let hook:SandHook|null=null;
 /** water arriving at the goal's ring, by side: 0 middle (sea side), 1 left, 2 right */
 const ring=new Float64Array(3);
 const gx=(x:number)=>Math.max(0,Math.min(cols-1,Math.floor(x/cell))),gz=(z:number)=>Math.max(0,Math.min(rows-1,Math.floor(z/cell)));
 const interior=(x:number,z:number)=>x>=MARGIN&&x<cols-MARGIN&&z>=MARGIN&&z<rows-MARGIN;
 const inGoal=(x:number,z:number,pad=0)=>(x-GOAL.x)**2+(z-GOAL.z)**2<(GOAL.r+pad)**2;
 const goalCells:number[]=[],ringCells:{i:number;k:number}[]=[];
 for(let z=0;z<rows;z++)for(let x=0;x<cols;x++){const mx=(x+.5)*cell,mz=(z+.5)*cell,d=Math.hypot(mx-GOAL.x,mz-GOAL.z);
  if(d<GOAL.r*.8)goalCells.push(z*cols+x);
  else if(d>1.25&&d<1.25+cell*1.5&&mz<GOAL.z+.6){const a=Math.atan2(mx-GOAL.x,GOAL.z-mz);ringCells.push({i:z*cols+x,k:Math.abs(a)<.6?0:a<0?1:2});}}

 /** The sea at rest: water only where the sea can reach (flood fill from the sea edge through ground below sea level). */
 function restWater(){w.fill(0);fl.fill(0);fr.fill(0);fu.fill(0);fd.fill(0);s.fill(0);foam.fill(0);vel.fill(0);vx.fill(0);vz.fill(0);let head=0,tail=0;
  const push=(i:number)=>{if(w[i]===0&&h[i]<sea){w[i]=sea-h[i];queue[tail++]=i;}};
  for(let x=0;x<cols;x++)push(x);for(let z=0;z<rows;z++){push(z*cols);push(z*cols+cols-1);}
  while(head<tail){const i=queue[head++],x=i%cols,z=(i-x)/cols;if(x>0)push(i-1);if(x<cols-1)push(i+1);if(z>0)push(i-cols);if(z<rows-1)push(i+cols);}
  for(let i=0;i<n;i++)wet[i]=w[i]>0?1:0;}
 function reset(){h.set(base);pack.fill(0);towers.length=0;walls.length=0;sand=SAND_BUDGET;lost=0;seaRest();setOn=false;waves=null;setT=0;watchTo=-1;reports.length=0;restWater();wake();hook?.replaced('reset');}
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
 function flow(dt:number){
  let last=n-1;while(last>0&&w[last]===0)last--;const top=Math.floor(last/cols);lim=Math.min(rows,Math.max(top,topWas)+2);topWas=top;
  const k0=dt*G;
  for(let z=0;z<lim;z++)for(let x=0;x<cols;x++){const i=z*cols+x,wi=w[i];
   if(wi<=1e-6){fl[i]=fr[i]=fu[i]=fd[i]=0;continue;}
   const H=h[i]+wi,k=k0*(wi<.05?.05:wi>.5?.5:wi)/* the pipe's section is the water's own depth: deep water runs fast, a thin sheet creeps */,damp=Math.max(0,1-dt*((setOn?.5:2.5)+.008/(wi+.01)));
   let a=x>0?Math.max(0,fl[i]*damp+k*(H-h[i-1]-w[i-1])):0,b=x<cols-1?Math.max(0,fr[i]*damp+k*(H-h[i+1]-w[i+1])):0,
    c=z>0?Math.max(0,fu[i]*(z>=seaRows&&wi<.25?Math.max(0,damp-dt*BACK*(1-wi*4)):damp)/* a sheet slides back slower than it came */+k*(H-h[i-cols]-w[i-cols])):0,d=z<rows-1?Math.max(0,fd[i]*damp+k*(H-h[i+cols]-w[i+cols])):0;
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
  if(lim===rows)for(let i=(rows-1)*cols;i<n;i++)w[i]=w[i-cols]>.004?w[i-cols]*.8:0;
  return peak;}

 /** SAND-6: the pipes leave a washboard of 3-cell ripples behind every front. This moves water between neighbours by the third difference of
  * the level: such ripples are gone within a few steps, anything longer than a metre is left alone; no water is made or lost. */
 function calm(o:number,z0:number,z1:number,x0:number,x1:number){for(let z=z0;z<z1;z++)for(let x=x0;x<x1;x++){const i=z*cols+x,j=i+o,a=w[i-o],b=w[i],c=w[j],d=w[j+o];if(a<.012||b<.012||c<.012||d<.012)continue;
   let q=.035*(h[j+o]+d-3*(h[j]+c-h[i]-b)-h[i-o]-a);const m=.15*(q>0?b:c);if(q>m)q=m;else if(q<-m)q=-m;w[i]=b-q;w[j]=c+q;}}
 function erode(dt:number){
  for(let z=MARGIN;z<rows-MARGIN;z++)for(let x=MARGIN;x<cols-MARGIN;x++){const i=z*cols+x,wi=w[i];
   if(wi>.005){wet[i]=1;}
   else if(wet[i]>0)wet[i]=Math.max(0,wet[i]-dt/30);
   if(wi<=.004){if(s[i]>0){h[i]+=s[i];s[i]=0;}if(pack[i]>.2&&pack[i]<1)pack[i]=Math.min(1,pack[i]+REPACK*dt);continue;}
   const v=vel[i];
   if(pack[i]>0&&wi>.02)pack[i]=Math.max(0,pack[i]-UNPACK*dt);/* soaked: packed sand lets go */
   if(v>V_CRIT){const built=h[i]-base[i],soft=built>.015?(pack[i]>.5?1:LOOSE_SOFT):0/* the beach itself stays: only what was built or piled washes away */,room=built-.01;
    let e=K_ERODE*dt*(v-V_CRIT)*soft;if(e>room)e=room>0?room:0;if(e>0){h[i]-=e;s[i]+=e;}}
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
     q=drop>0?face*Math.min(1,(v-.25)/1.3)*Math.min(1,.25+wi/.14):0;
     if(h[f]>L+.03)q=Math.max(q,Math.min(1,(v-.25)*1.7)*Math.min(1,wi/.04));/* against a wall */}}
   if(q>foam[i])foam[i]=q;}}
 function slump(dt:number){
  const one=(i:number,j:number)=>{const d=h[i]-h[j];const hi=d>0?i:j,lo=d>0?j:i,ad=d>0?d:-d;if(ad<TAN_WET*cell)return;
   const under=w[lo]>.012,packed=pack[hi]>.5,tan=packed?(under?TAN_PACK_WET:TAN_PACK):under?TAN_WET:wet[hi]>.3?TAN_DAMP:TAN_LOOSE,T=tan*cell;if(ad<=T)return;
   const m=Math.min((ad-T)*.5,(ad-T)*(under?SLUMP_WET:SLUMP_DRY)*dt);h[hi]-=m;h[lo]+=m;
   if(pack[lo]>pack[hi]*.5)pack[lo]=pack[hi]*.5;/* what slides down lands loose */
   if(m>.01&&pack[hi]>.3){const k=(crumbCount++%CRUMBS)*3,x=hi%cols;crumbs[k]=(x+.5)*cell;crumbs[k+1]=h[hi];crumbs[k+2]=((hi-x)/cols+.5)*cell;}};
  for(let z=MARGIN;z<rows-MARGIN;z++)for(let x=MARGIN;x<cols-MARGIN;x++){const i=z*cols+x;if(x<cols-MARGIN-1)one(i,i+1);if(z<rows-MARGIN-1)one(i,i+cols);}
 }
 const nearWater=(x:number,z:number,r:number)=>{for(let k=0;k<6;k++){const a=k*1.047;if(w[gz(z+Math.sin(a)*r)*cols+gx(x+Math.cos(a)*r)]>.025)return true;}return false;};
 function look(v:NonNullable<SandSea['last']>){watchTo=v.t0+v.rise+v.hold+v.fall+2.5;goalWet=0;wetBall=touched=moatSeen=false;ring.fill(0);sent=v.sent;upBefore=towers.filter(t=>t.alive).length;}
 /** A bigger wave is watched from its arrival until it has drained: did it reach the castle, did the ball stay dry? */
 function watch(dt:number,q:SandSea){
  for(const t of towers)if(t.alive&&towerHealth(t)<.55)t.alive=false;
  const v=q.last;if(v&&v!==seen){seen=v;if(v.big&&watchTo<0)look(v);}
  if(watchTo<0)return;
  let g=0;for(const i of goalCells)g+=w[i];g/=goalCells.length;if(g>GOAL_DEPTH){goalWet+=dt;if(goalWet>.25)wetBall=true;}else goalWet=Math.max(0,goalWet-dt);
  for(const c of ringCells)ring[c.k]+=w[c.i]*dt;
  if(steps%8===0){if(!touched)touched=towers.some(t=>t.alive&&nearWater(t.x,t.z,TOWER.r+.2))||walls.some(q=>nearWater((q[0]+q[2])/2,(q[1]+q[3])/2,.45));
   if(!moatSeen)for(let z=gz(BUILD.digZ0);z<gz(GOAL.z)&&!moatSeen;z+=2)for(let x=gx(3);x<gx(SAND_W-3);x+=2){const i=z*cols+x;if(h[i]<base[i]-.1&&w[i]>.06){moatSeen=true;break;}}}
  if(setT>watchTo)judge();
 }
 function judge(){watchTo=-1;const up=towers.filter(t=>t.alive).length;reports.push({sent:sent!==undefined,strength:sent??0,dry:!wetBall,touched,round:ring[1]+ring[2]>ring[0]*1.4,moat:moatSeen,fell:Math.max(0,upBefore-up),towers:up});if(reports.length>4)reports.shift();}
 /** One step of `dt` seconds (the room: 1/30). False = asleep, nothing done. */
 function step(dt:number):boolean{
  let rolling=false;if(waves){setT+=dt;waves.advance(setT);rolling=waves.active(setT);if(rolling&&asleep)wake();}
  if(asleep)return false;steps++;if(waves)seaDrive(waves);
  let peak=0;for(let k=0;k<SUB;k++)peak=Math.max(peak,flow(dt/SUB));
  calm(cols,seaRows,Math.min(lim,rows-2),1,cols-1);calm(1,seaRows,Math.min(lim,rows-1),1,cols-3);erode(dt);whiten(dt);slump(dt);if(waves)watch(dt,waves);
  if(!rolling&&peak<CALM_FLOW){calmFor+=dt;if(calmFor>=CALM_S&&watchTo<0)asleep=true;}else calmFor=0;
  return true;}

 /** Mean built height left under a tower, 0..1 of what was built. */
 function towerHealth(t:SandTower){const x0=gx(t.x-TOWER.r*.6),x1=gx(t.x+TOWER.r*.6),z0=gz(t.z-TOWER.r*.6),z1=gz(t.z+TOWER.r*.6);let a=0,c=0;
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){a+=h[z*cols+x];c++;}return Math.max(0,Math.min(1,(a/c-t.g)/t.h));}

 // ---- tools (metres). Each returns the sand used (m^3; negative = given back), or null when nothing was done.
 const canAdd=(x:number,z:number)=>x>=BUILD.x0&&x<=BUILD.x1&&z>=BUILD.z0&&z<=BUILD.z1&&!inGoal(x,z,.3);
 const canDig=(x:number,z:number)=>x>=BUILD.x0&&x<=BUILD.x1&&z>=BUILD.digZ0&&z<=BUILD.z1&&!inGoal(x,z,.15);
 /** Apply `target(i, mx, mz)` (the wanted height, or NaN to leave the cell) over a box; all or nothing against the sand left. */
 function raise(x0:number,z0:number,x1:number,z1:number,target:(i:number,mx:number,mz:number)=>number,free=false,packed=true):number|null{
  const a=Math.max(MARGIN,gx(x0)),b=Math.min(cols-MARGIN-1,gx(x1)),c=Math.max(MARGIN,gz(z0)),d=Math.min(rows-MARGIN-1,gz(z1));let cost=0;
  for(let pass=0;pass<2;pass++){for(let z=c;z<=d;z++)for(let x=a;x<=b;x++){const i=z*cols+x,mx=(x+.5)*cell,mz=(z+.5)*cell;if(!canAdd(mx,mz))continue;
    const t=Math.min(target(i,mx,mz),base[i]+MAX_UP);if(!(t>h[i]))continue;if(pass===0)cost+=(t-h[i])*area;else{h[i]=t;if(packed)pack[i]=1;}}
   if(pass===0&&(cost<=1e-6||(!free&&cost>sand+1e-9)))return cost<=1e-6?null:NaN;}
  if(!free)sand-=cost;wake();return cost;}
 const ramp=(d:number,flat:number,edge:number)=>d<=flat?1:d>=edge?0:1-(d-flat)/(edge-flat);
 /** The bucket: a round tower on the ground under it. NaN = not enough sand, null = cannot stand there. */
 function tower(x:number,z:number,flag=0,free=false):number|null{
  if(!canAdd(x,z)||towers.some(t=>t.alive&&Math.hypot(t.x-x,t.z-z)<TOWER.r*1.2))return null;
  const g=Math.min(h[gz(z)*cols+gx(x)],baseAt(z)+.3),R=TOWER.r+cell;
  const cost=raise(x-R,z-R,x+R,z+R,(_i,mx,mz)=>{const p=ramp(Math.hypot(mx-x,mz-z),TOWER.r*.82,TOWER.r+cell*.6);return p>0?g+TOWER.h*p:NaN;},free);
  if(cost===null||Number.isNaN(cost))return cost;towers.push({x,z,g,h:TOWER.h,flag,alive:true});hook?.tower(x,z,g);return cost;}
 /** A wall along a segment: its top follows the beach. */
 function wall(x0:number,z0:number,x1:number,z1:number,size:WallSize,free=false):number|null{
  const W=WALLS[size],pad=W.half+cell*1.5,dx=x1-x0,dz=z1-z0,L2=dx*dx+dz*dz||1e-9;
  const r=raise(Math.min(x0,x1)-pad,Math.min(z0,z1)-pad,Math.max(x0,x1)+pad,Math.max(z0,z1)+pad,(i,mx,mz)=>{
   const t=Math.max(0,Math.min(1,((mx-x0)*dx+(mz-z0)*dz)/L2)),p=ramp(Math.hypot(mx-x0-t*dx,mz-z0-t*dz),W.half,W.half+cell*.9);return p>0?base[i]+W.h*p:NaN;},free);
  if(r!==null&&!Number.isNaN(r)){if(walls.length<600)walls.push([x0,z0,x1,z1,size]);hook?.wall(x0,z0,x1,z1,size);}return r;}
 function brush(x:number,z:number,r:number,f:(i:number,k:number,mx:number,mz:number)=>void){const a=Math.max(MARGIN,gx(x-r)),b=Math.min(cols-MARGIN-1,gx(x+r)),c=Math.max(MARGIN,gz(z-r)),d=Math.min(rows-MARGIN-1,gz(z+r));
  for(let zz=c;zz<=d;zz++)for(let xx=a;xx<=b;xx++){const mx=(xx+.5)*cell,mz=(zz+.5)*cell,q=Math.hypot(mx-x,mz-z)/r;if(q<1)f(zz*cols+xx,(1-q*q)*(1-q*q),mx,mz);}}
 /** The spade: lower the sand (a moat, a channel); the sand comes back to your pile. */
 function dig(x:number,z:number,r:number,amount:number):number|null{let got=0;
  brush(x,z,r,(i,k,mx,mz)=>{if(!canDig(mx,mz))return;const d=Math.min(amount*k,h[i]-(base[i]-DIG_FLOOR));if(d>0){h[i]-=d;got+=d*area;if(pack[i]>0)pack[i]=Math.max(0,pack[i]-d*6);}});
  if(got<=0)return null;
  // the spade throws part of it up round the hole (loose sand: it slides), the rest goes back on your pile
  let rim=0;const R=r*1.45;brush(x,z,R,(_i,_k,mx,mz)=>{const q=Math.hypot(mx-x,mz-z)/R;if(q>.72&&canDig(mx,mz))rim+=1-Math.abs(q-.86)/.14;});
  if(rim>0){const each=got*DIG_RIM/area/rim;brush(x,z,R,(i,_k,mx,mz)=>{const q=Math.hypot(mx-x,mz-z)/R;if(q>.72&&canDig(mx,mz)){h[i]+=each*(1-Math.abs(q-.86)/.14);pack[i]*=.5;}});got*=1-DIG_RIM;}
  sand+=got;wake();hook?.dig(x,z,r,amount);return -got;}
 /** Pile sand up (as much as the pile allows). */
 function pile(x:number,z:number,r:number,amount:number):number|null{let want=0;
  brush(x,z,r,(i,k,mx,mz)=>{if(canAdd(mx,mz))want+=Math.max(0,Math.min(amount*k,base[i]+MAX_UP-h[i]))*area;});
  if(want<=1e-6)return null;const q=Math.min(1,sand/want);if(q<=1e-3)return NaN;
  brush(x,z,r,(i,k,mx,mz)=>{if(canAdd(mx,mz)){h[i]+=Math.max(0,Math.min(amount*k,base[i]+MAX_UP-h[i]))*q;pack[i]*=.6;}});sand-=want*q;wake();hook?.pile(x,z,r,amount*q);return want*q;}
 /** Smooth towards the local mean (sand kept: what a cell loses its neighbours gain). */
 function smooth(x:number,z:number,r:number,strength:number):number|null{let any=false;
  brush(x,z,r,(i,k,mx,mz)=>{if(!canDig(mx,mz))return;const m=(h[i-1]+h[i+1]+h[i-cols]+h[i+cols])*.25,d=(m-h[i])*strength*k*.5;if(Math.abs(d)<1e-5)return;
   h[i]+=d;const q=d*.25;h[i-1]-=q;h[i+1]-=q;h[i-cols]-=q;h[i+cols]-=q;any=true;});
  if(!any)return null;wake();hook?.smooth(x,z,r,strength);return 0;}
 function flagAt(x:number,z:number):SandTower|null{let best:SandTower|null=null,bd=TOWER.r*2.2;for(const t of towers){if(!t.alive)continue;const d=Math.hypot(t.x-x,t.z-z);if(d<bd){bd=d;best=t;}}return best;}
 /** The nearest standing tower within `reach` metres (the wall tool snaps its ends to it). */
 function snap(x:number,z:number,reach:number):SandTower|null{let best:SandTower|null=null,bd=reach;for(const t of towers){if(!t.alive)continue;const d=Math.hypot(t.x-x,t.z-z);if(d<bd){bd=d;best=t;}}return best;}

 // ---- save / undo
 function snapshot():SandSnapshot{const s:SandSnapshot={h:h.slice(),pack:pack.slice(),sand,towers:towers.map(t=>({...t})),walls:walls.slice()};hook?.snapshot(s);return s;}
 /** Put a field back. `keepSea` = while the waves roll: the sea and its water stay (sand taken from under water leaves the water where it
  * is, sand put back pushes it off), so an undo in the middle of a wave neither stops the sea nor makes water. */
 function restore(snap:SandSnapshot,keepSea=false){if(keepSea)for(let i=0;i<n;i++){if(s[i]>0){lost+=s[i]*area;s[i]=0;}/* sand afloat belongs to the field that goes */const up=snap.h[i]-h[i];if(up>0&&w[i]>0)w[i]=Math.max(w[i]-up,Math.min(w[i],.02));}
  h.set(snap.h);pack.set(snap.pack);sand=snap.sand;towers.length=0;for(const t of snap.towers)towers.push({...t});walls.length=0;for(const w of snap.walls??[])walls.push(w);
  if(!keepSea){setOn=false;waves=null;watchTo=-1;seaRest();restWater();}wake();hook?.replaced('restore',snap);}
 /** The built shape as bytes: (h - base) in 6 mm steps, one byte a cell. */
 function encode(from:Float32Array=h):Uint8Array{const out=new Uint8Array(n);for(let i=0;i<n;i++)out[i]=Math.max(0,Math.min(255,Math.round((from[i]-base[i]+.5)/1.75*255)));return out;}
 /** Load a saved shape (resampled when it was saved on the other grid). */
 function decode(bytes:Uint8Array,from:SandGrid){for(let z=0;z<rows;z++)for(let x=0;x<cols;x++){const i=z*cols+x;if(!interior(x,z)){h[i]=base[i];continue;}
   const sx=Math.min(from.cols-1,Math.floor((x+.5)/cols*from.cols)),sz=Math.min(from.rows-1,Math.floor((z+.5)/rows*from.rows)),v=bytes[sz*from.cols+sx];
   h[i]=v===73?base[i]:base[i]+v/255*1.75-.5;pack[i]=h[i]>base[i]+.2?1:0;}walls.length=0;restWater();wake();hook?.replaced('decode');}

 reset();
 return {grid,cell,h,w,wet,foam,vel,vx,vz,base,pack,crumbs,towers,walls,seaLv,setHook(f:SandHook|null){hook=f;},get crumbCount(){return crumbCount;},
  get sand(){return sand;},set sand(v:number){sand=v;},get lost(){return lost;},get sea(){return sea;},get waves(){return setOn;},/** the endless sea (null while stopped) and its clock */get seaState(){return waves;},get seaTime(){return setT;},
  get asleep(){return asleep;},get steps(){return steps;},/** the next bigger wave's report, once */takeReport():SandReport|null{return reports.shift()??null;},
  /** sand in the field + in the water (m^3): with `lost` and the pile it only changes by what the tools add or take */
  volume(){let a=0;for(let i=0;i<n;i++)a+=h[i]-base[i]+s[i];return a*area;},
  reset,wake,step,startWaves,stopWaves,bigWave,towerHealth,tower,wall,dig,pile,smooth,flagAt,snap,canAdd,canDig,snapshot,restore,encode,decode,restWater};
}
export type SandSim=ReturnType<typeof createSandSim>;
/** The byte a cell at exactly beach height encodes to (decode keeps those cells exact). */
export const FLAT_BYTE=73;
