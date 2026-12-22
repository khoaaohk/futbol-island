/**
 * SANDCASTLE (Dec 21 2026, `lag_sand`): the castle spots on the shores, their pre-built shapes, the coach's lines and the per-spot
 * save. PURE except the two storage calls (tests/sand-sim.cjs). Model: lib/sand/sandSim.ts; plan: _recovery-nov20/SANDCASTLE-PLAN.md.
 *
 * Every pre-built castle is a DEFENSIVE SHAPE with a football name and ONE flaw to find and fix; the plot is in beach metres
 * (x along the shore 0..16, z from the sea 0..12, the goal at 8, 10.2).
 */
import {createSandSim,GRID_LIGHT,SAND_BUDGET,WAVES,type SandGrid,type SandResult,type SandSim,type SandTower,type WallSize} from './sandSim';

export type SandPreset={towers:readonly (readonly [number,number,number])[];walls:readonly (readonly [number,number,number,number,WallSize])[];
 /** moats: x0, z0, x1, z1, radius, depth */digs?:readonly (readonly [number,number,number,number,number,number])[];/** sand left to fix it with (m^3) */sand:number};
export type SandSpot={id:string;/** island position of the plot point (8, 9.5): 6 m in from the water's edge, so the plot's waterline lies on the island's; the visual sand height there */x:number;z:number;y:number;
 /** unit direction to the sea */sx:number;sz:number;place:string;title:string;/** the shape in one line, and what to look for */lesson:string;preset:SandPreset};

const W=(a:number,b:number,c:number,d:number,s:WallSize)=>[a,b,c,d,s] as const;
export const SAND_SPOTS:readonly SandSpot[]=[
 {id:'north-west',x:-133.52,z:-220.04,y:-.105,sx:-.0165,sz:-.9999,place:'North Beach',title:'Back four',
  lesson:'Four defenders in a line. Look between the two in the middle.',
  preset:{sand:.9,towers:[[5.4,7.7,0],[7,7.5,1],[9,7.5,1],[10.6,7.7,0]],walls:[W(5.4,7.7,7,7.5,'m'),W(9,7.5,10.6,7.7,'m'),W(5.4,7.7,5.1,11.3,'m'),W(10.6,7.7,10.9,11.3,'m')]}},
 {id:'north-east',x:127.54,z:-233.43,/* SAND-2: 12 m east along the shore (v1 at 115.6, -234.62 sat beside the umbrella set at 105, -227) */y:-.105,sx:.0992,sz:-.9951,place:'North Beach',title:'Low block',
  lesson:'Deep and narrow round the goal. The walls are thin.',
  preset:{sand:1.5,towers:[[6.3,8.4,2],[9.7,8.4,2]],walls:[W(6.3,8.4,9.7,8.4,'s'),W(6.3,8.4,6,11.3,'s'),W(9.7,8.4,10,11.3,'s')]}},
 {id:'palm-coast',x:-10.21,z:116.95,y:-.105,sx:-.4373,sz:.8993,place:'South Beach',title:'High line',
  lesson:'A line far from goal. Watch where the wave goes.',
  preset:{sand:.8,towers:[[4,6.4,3],[6.7,6.2,3],[9.3,6.2,3],[12,6.4,3]],walls:[W(4,6.4,6.7,6.2,'m'),W(6.7,6.2,9.3,6.2,'m'),W(9.3,6.2,12,6.4,'m')]}},
 {id:'south-east',x:22.95,z:157.09,y:-.105,sx:-.9883,sz:.1526,place:'South Beach',title:'Back three and a sweeper',
  lesson:'Three in front, one covering behind. Look at the sides.',
  preset:{sand:1.6,towers:[[6.1,8.7,4],[8,8,4],[9.9,8.7,4],[8,9.1,5]],walls:[W(6.1,8.7,8,8,'m'),W(8,8,9.9,8.7,'m')]}},
 {id:'coral-cay',x:591.16,z:-255.88,y:-.105,sx:-.2124,sz:-.9772,place:'Coral Cay',title:'Keeper and a moat',
  lesson:'A moat slows the wave. The wall behind it is short.',
  preset:{sand:1.6,towers:[[8,8.6,5]],walls:[W(6.6,8.7,9.4,8.7,'m')],digs:[[5.6,7.3,10.4,7.3,.42,.3]]}},
 {id:'summit',x:630.02,z:244.05,y:-.064,sx:-.0872,sz:.9962,place:'Summit Isle',title:'Your own defence',
  lesson:'An empty beach. Build compact, connected and close to goal.',
  preset:{sand:SAND_BUDGET,towers:[],walls:[]}},
];
export const sandSpot=(id:string)=>SAND_SPOTS.find(s=>s.id===id)??null;
/** Plot metres -> island metres at a spot (the plot's x runs along the shore, its z runs inland). */
export function spotToWorld(s:SandSpot,px:number,pz:number){const ix=-s.sx,iz=-s.sz,ax=iz,az=-ix,u=px-8,v=pz-9.5;return {x:s.x+ax*u+ix*v,z:s.z+az*u+iz*v};}
/** How far the "Build" pill reaches (m). */
export const SAND_REACH=6.5;

/** Build a spot's coach shape into a fresh sim. */
export function applyPreset(sim:SandSim,p:SandPreset){sim.reset();
 for(const d of p.digs??[]){const [x0,z0,x1,z1,r,depth]=d,L=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.ceil(L/(r*.5)));for(let pass=0;pass<3;pass++)for(let i=0;i<=n;i++)sim.dig(x0+(x1-x0)*i/n,z0+(z1-z0)*i/n,r,depth/2.2);}
 for(const w of p.walls)sim.wall(w[0],w[1],w[2],w[3],w[4],true);
 for(const t of p.towers)sim.tower(t[0],t[1],t[2],true);
 sim.sand=p.sand;sim.restWater();}

// ---- the coach
export type CoachLine={head:string;line:string;good:boolean};
const SIDE={middle:'through the middle',left:'round the left',right:'round the right'} as const;
/** One short reason, in football words, for what the water did. */
export function coachLine(r:SandResult):CoachLine{
 if(r.cause==='held')return {good:true,head:'Clean sheet!',line:r.moat?'Compact, connected, close to goal, and your moat slowed every wave like a holding midfielder.':'Compact, connected and close to goal: that is how a low block keeps the ball out.'};
 const n=r.held,held=n===0?'The first wave scored.':`You held ${n} of ${WAVES.length} waves.`;
 if(r.cause==='none')return {good:false,head:held,line:'Nobody was defending. Put towers between the sea and your goal, then link them with walls.'};
 if(r.cause==='gap')return {good:false,head:held,line:'The wave found the gap in the middle, like a through ball between two defenders standing too far apart. Close it with a wall.'};
 if(r.cause==='round')return {good:false,head:held,line:`It went ${SIDE[r.side??'left']}. A line far from goal leaves space behind and beside it: drop back and tuck your wide players in.`};
 if(r.cause==='washed')return {good:false,head:held,line:`A thin wall washed away ${SIDE[r.side??'middle']}. Defenders close together are harder to break: make it thicker, or dig a moat in front.`};
 return {good:false,head:held,line:`The wave came over the top ${SIDE[r.side??'middle']}. Take the pace off it first: a moat in front is your holding midfielder.`};}
/** Coins for a wave set: one a wave held, one more for a clean sheet. */
export const sandCoins=(r:SandResult)=>r.held+(r.conceded===null?1:0);
export const SAND_PAID_RUNS_PER_DAY=3;

// ---- the save (device-local): one localStorage item, a castle per spot
export const SAND_SAVE_KEY='fi2-sand-v1';
type SavedSpot={c:number;r:number;h:string;t:[number,number,number,number,number,number][];s:number;b?:number;/** SAND-2: wall strokes (the GPU detail cuts their crenellations again) */w?:[number,number,number,number,WallSize][]};
type SandSave={v:1;spots:Record<string,SavedSpot>;paid?:{day:string;n:number}};
const store=():Storage|null=>{try{return typeof localStorage==='undefined'?null:localStorage;}catch{return null;}};
function readSave():SandSave{try{const v=JSON.parse(store()?.getItem(SAND_SAVE_KEY)??'null') as SandSave|null;if(v&&v.v===1&&v.spots&&typeof v.spots==='object')return v;}catch{/* a broken save = no save */}return {v:1,spots:{}};}
function writeSave(v:SandSave){try{store()?.setItem(SAND_SAVE_KEY,JSON.stringify(v));}catch{/* storage full / private mode: the castle lasts for this visit only */}}
const toB64=(b:Uint8Array)=>{let s='';for(let i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);return btoa(s);};
const fromB64=(s:string)=>{const a=atob(s),b=new Uint8Array(a.length);for(let i=0;i<a.length;i++)b[i]=a.charCodeAt(i);return b;};
/** Your castle at a spot (or the coach's shape when you have not built there). True = it was yours. */
export function loadSpot(sim:SandSim,spot:SandSpot):boolean{
 const sv=readSave().spots[spot.id];
 if(sv){try{const bytes=fromB64(sv.h),from:SandGrid={cols:sv.c,rows:sv.r};if(bytes.length===sv.c*sv.r){sim.reset();sim.decode(bytes,from);
    for(const t of sv.t){const tw:SandTower={x:t[0],z:t[1],g:t[2],h:t[3],flag:t[4],alive:!!t[5]};if(tw.alive&&sim.towerHealth(tw)>=.55)sim.towers.push(tw);}
    for(const w of Array.isArray(sv.w)?sv.w.slice(0,600):[])if(w.length===5&&(w[4]==='s'||w[4]==='m'||w[4]==='l'))sim.walls.push(w);
    sim.sand=Math.max(0,Math.min(SAND_BUDGET*2,sv.s));return true;}}catch{/* fall through to the coach's shape */}}
 applyPreset(sim,spot.preset);return false;}
export function saveSpot(sim:SandSim,spot:SandSpot,best?:number){const all=readSave(),old=all.spots[spot.id];
 all.spots[spot.id]={c:sim.grid.cols,r:sim.grid.rows,h:toB64(sim.encode()),t:sim.towers.filter(t=>t.alive).map(t=>[+t.x.toFixed(2),+t.z.toFixed(2),+t.g.toFixed(3),t.h,t.flag,1]),s:+sim.sand.toFixed(3),b:Math.max(old?.b??0,best??0),
  w:sim.walls.slice(-240).map(w=>[+w[0].toFixed(2),+w[1].toFixed(2),+w[2].toFixed(2),+w[3].toFixed(2),w[4]])};writeSave(all);}
export function clearSpot(spot:SandSpot){const all=readSave();delete all.spots[spot.id];writeSave(all);}
export const spotBest=(id:string)=>readSave().spots[id]?.b??0;
/** Count a paid run today; false once the day's paid runs are used. */
export function takePaidRun(day:string):boolean{const all=readSave(),p=all.paid&&all.paid.day===day?all.paid:{day,n:0};if(p.n>=SAND_PAID_RUNS_PER_DAY)return false;all.paid={day,n:p.n+1};writeSave(all);return true;}

/** The castle as the island shows it: the built bump (m above the beach) on a coarse grid over the middle of the plot + the towers. */
export const PREVIEW={x0:3.5,x1:12.5,z0:5,z1:11.75,step:.25} as const;
export function previewField(spot:SandSpot){const sim=createSandSim(GRID_LIGHT);loadSpot(sim,spot);
 const nx=Math.round((PREVIEW.x1-PREVIEW.x0)/PREVIEW.step)+1,nz=Math.round((PREVIEW.z1-PREVIEW.z0)/PREVIEW.step)+1,bump=new Float32Array(nx*nz),{cols,rows}=sim.grid;
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=PREVIEW.x0+i*PREVIEW.step,z=PREVIEW.z0+j*PREVIEW.step,ci=Math.min(cols-1,Math.floor(x/sim.cell)),cj=Math.min(rows-1,Math.floor(z/sim.cell)),k=cj*cols+ci;
  bump[j*nx+i]=Math.max(0,sim.h[k]-sim.base[k]);}
 return {nx,nz,bump,towers:sim.towers.filter(t=>t.alive).map(t=>({...t}))};}
