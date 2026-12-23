/**
 * SANDCASTLE (Dec 21 2026, `lag_sand`): the castle spots on the shores, their pre-built shapes and what the island
 * shows of them. PURE except the storage calls (tests/sand-sim.cjs). Model: lib/sand/sandSim.ts; plan: _recovery-nov20/SANDCASTLE-PLAN.md.
 *
 * Every pre-built castle is a DEFENSIVE SHAPE with a football name and ONE flaw to find and fix; the plot is in beach metres
 * (x along the shore 0..16, z from the sea 0..12, the goal at 8, 10.2).
 */
import {createSandSim,groundAt,GRID_LIGHT,SAND_W,SAND_D,WALLS,TOWER,GOAL,type SandSim,type SandTower,type SandWallSeg,type WallSize} from './sandSim';
import {bilinear,PLAIN,packShore,shoreGround,barGround,type Shore,type SeaFeel} from './sandPhysicsCore';

export type SandPreset={towers:readonly (readonly [number,number,number])[];walls:readonly (readonly [number,number,number,number,WallSize])[];
 /** moats: x0, z0, x1, z1, radius, depth */digs?:readonly (readonly [number,number,number,number,number,number])[]};
export type SandSpot={id:string;/** island position of the plot point (8, 9.5): 6 m in from the water's edge, so the plot's waterline lies on the island's; the visual sand height there */x:number;z:number;y:number;
 /** unit direction to the sea */sx:number;sz:number;place:string;title:string;/** the shape in one line, and what to look for */lesson:string;preset:SandPreset;/** SAND-9: how far inland the open sand goes here (plot metres): the rails, a lawn or huts come next */back:number;/** ... and how much of those the picture may show */look?:number;/** SAND-13: a sandbar: sea on both sides (the wide engine only) */bar?:boolean;
 /** SAND-14: its own coast line, bank and sea floor, and how its sea moves (the wide engine only; left out = the plain beach) */shore?:Shore;feel?:Partial<SeaFeel>};


const W=(a:number,b:number,c:number,d:number,s:WallSize)=>[a,b,c,d,s] as const;
/* SAND-13 (Dec 21 2026): eight, after an audit of every shore (_recovery-nov20/SAND-13.md). An id stays when its beach moves. */
/** Dec 22 (owner: "the views need to see more water, or move the sand castle to the water more"): every castle on a beach stands this much nearer
 * the sea than its numbers below say, its goal and ball with it (sandSim.ts GOAL). palm-coast's line was the nearest already. */
const NEARER=1.5,NEARER_AT:Record<string,number>={'palm-coast':.7,sandbar:0};
const nearer=(s:SandSpot):SandSpot=>{const d=NEARER_AT[s.id]??NEARER,p=s.preset,z=(v:number)=>+(v-d).toFixed(3);return d?{...s,preset:{...p,towers:p.towers.map(t=>[t[0],z(t[1]),t[2]] as const),walls:p.walls.map(w=>[w[0],z(w[1]),w[2],z(w[3]),w[4]] as const),...(p.digs?{digs:p.digs.map(g=>[g[0],z(g[1]),g[2],z(g[3]),g[4],g[5]] as const)}:{})}}:s;};
export const SAND_SPOTS:readonly SandSpot[]=([
 {id:'north-west',/* SAND-13: 2.6 m inland: the coast here moved with the new stadium, the castle stood in the sea */x:-132.88,z:-217.47,y:-.105,sx:-.0553,sz:-.9985,back:20.5,/* wide and gentle, long lazy waves */shore:{lobes:[[1.1,1,7]],tilt:.05,shift:2.4,cusps:.7,face:-.028,deep:.56},feel:{height:.9,long:1.5,gap:1.35,slant:.6},
  place:'North Beach',title:'Back four',
  lesson:'Four defenders in a line. Look between the two in the middle.',
  preset:{towers:[[5.4,7.7,0],[7,7.5,1],[9,7.5,1],[10.6,7.7,0]],walls:[W(5.4,7.7,7,7.5,'m'),W(9,7.5,10.6,7.7,'m'),W(5.4,7.7,5.1,11.3,'m'),W(10.6,7.7,10.9,11.3,'m')]}},
 {id:'north-east',/* SAND-13: was at 127.5, -233.4 between a kite, a model castle and an umbrella; now where the path from the North Beach halt meets the sea */x:77.88,z:-236.65,y:-.105,sx:.0174,sz:-.9998,back:20.5,/* a slight point */shore:{lobes:[[-2.1,4.5,3.6],[.9,12.5,3.5]],shift:5.1,cusps:1.1},feel:{slant:1.6},
  place:'North Beach',title:'Low block',
  lesson:'Deep and narrow round the goal. The walls are thin.',
  preset:{towers:[[6.3,8.4,2],[9.7,8.4,2]],walls:[W(6.3,8.4,9.7,8.4,'s'),W(6.3,8.4,6,11.3,'s'),W(9.7,8.4,10,11.3,'s')]}},
 {id:'palm-coast',x:-10.21,z:116.95,y:-.105,sx:-.4373,sz:.8993,back:17,look:3,/* a curved bay */shore:{lobes:[[-3,-4.2,5.4],[-2.9,17.6,6.2]],shift:9.3,cusps:.6,face:.018},feel:{height:.9,long:1.15,slant:.4},
  place:'South Beach',title:'High line',
  lesson:'A line far from goal. Watch where the wave goes.',
  preset:{towers:[[4,6.4,3],[6.7,6.2,3],[9.3,6.2,3],[12,6.4,3]],walls:[W(4,6.4,6.7,6.2,'m'),W(6.7,6.2,9.3,6.2,'m'),W(9.3,6.2,12,6.4,'m')]}},
 {id:'south-east',/* SAND-13: was at 23, 157, 50 m from palm-coast; the long south beach had none */x:138,z:233.07,y:-.105,sx:.0377,sz:.9993,back:16.3,look:3,/* straight and long */shore:{shift:13.7,cusps:.22},feel:{gap:.9,slant:.35},
  place:'South Beach',title:'Back three and a sweeper',
  lesson:'Three in front, one covering behind. Look at the sides.',
  preset:{/* SAND-3: 0.6 m further out: the sweeper stood in the goal's keep-out, half a tower that fell at once */towers:[[6.1,8.1,4],[8,7.4,4],[9.9,8.1,4],[8,8.6,5]],walls:[W(6.1,8.1,8,7.4,'m'),W(8,7.4,9.9,8.1,'m')]}},
 {id:'coral-cay',/* SAND-13: 11 m west: the old place lay over the bend of the beach */x:579.92,z:-258.68,y:-.105,sx:.1086,sz:-.9941,back:18,/* very shallow and clear, water far out */shore:{lobes:[[-1.7,2.5,3.2],[.9,12,5]],shift:17.9,cusps:.9,face:-.037,deep:.38},feel:{height:.7,long:1.2,slant:1.2},
  place:'Coral Cay',title:'Keeper and a moat',
  lesson:'A moat slows the wave. The wall behind it is short.',
  preset:{towers:[[8,8.6,5]],walls:[W(6.6,8.7,9.4,8.7,'m')],digs:[/* SAND-16: a bow round the keeper, dug by hand (it was one straight capsule) */[5.35,8.05,6.15,7.4,.36,.32],[6.15,7.4,7.4,7.05,.42,.36],[7.4,7.05,8.8,7.1,.45,.38],[8.8,7.1,9.95,7.5,.41,.36],[9.95,7.5,10.6,8.1,.35,.31]]}},
 {id:'summit',/* SAND-13: was at 630, 244; now by the boulders of the south-west shore, 267 m from the sandbar */x:523.93,z:223.22,y:-.08,sx:-.3371,sz:.9415,back:18,/* a steep pocket between boulders, livelier */shore:{lobes:[[-1.7,-1.5,2.6],[-1.9,15.5,3]],shift:21.2,cusps:.8,face:.07,deep:.72},feel:{height:1.3,long:.8,gap:.75,slant:1.4},
  place:'Summit Isle',title:'Free-kick wall',
  lesson:'A wall guards one side, the keeper the other. Mind the gap.',
  preset:{/* SAND-16: it was an empty cove, the least inviting of the eight (review): a small castle that wants more */towers:[[5.9,7.6,0],[7.7,6.9,0],[9.7,8.7,5]],walls:[W(5.9,7.6,7.7,6.9,'l')]}},
 {id:'pond-beach',x:-170.13,z:146.21,y:-.105,sx:.1483,sz:.9889,back:18.9,/* a small sheltered cove */shore:{lobes:[[-3.4,-1.2,3.3],[-3,17,2.8]],shift:27.5,cusps:.45,deep:.5},feel:{height:.45,long:.9,gap:1.2,slant:.5},
  place:'Pond Beach',title:'Two holding midfielders',
  lesson:'Two midfielders shield two defenders. The middle is open.',
  preset:{/* SAND-16: two shields and two that stand free (it was a horseshoe like north-west's) */towers:[[6.2,7,1],[9.8,7,1],[5.6,9.7,3],[10.4,9.7,3]],walls:[W(6.2,7,4.7,7.9,'m'),W(6.2,7,7.3,7.9,'m'),W(9.8,7,8.7,7.9,'m'),W(9.8,7,11.3,7.9,'m')]}},
 {id:'sandbar',x:610.55,z:-29,y:-.12,sx:-.9874,sz:.1584,back:21,bar:true,place:'Summit Sandbar',title:'Full-backs',
  lesson:'Attacks come down both wings. One side has a gap.',
  preset:{towers:[[5.6,7.7,2],[10.4,7.7,2],[5.6,12.3,0],[10.4,12.3,0]],walls:[W(5.6,7.7,10.4,7.7,'m'),W(5.6,12.3,7.1,12.4,'m'),W(8.9,12.4,10.4,12.3,'m')]}},
] as readonly SandSpot[]).map(nearer);
export const sandSpot=(id:string)=>SAND_SPOTS.find(s=>s.id===id)??null;
/** Plot metres -> island metres at a spot (the plot's x runs along the shore, its z runs inland). */
export function spotToWorld(s:SandSpot,px:number,pz:number){const ix=-s.sx,iz=-s.sz,ax=iz,az=-ix,u=px-8,v=pz-9.5;return {x:s.x+ax*u+ix*v,z:s.z+az*u+iz*v};}
/** How far the "Build" pill reaches (m). */
export const SAND_REACH=6.5;

/** SAND-16: the sand that came out of a moat lies along its two sides in small uneven heaps: x, z, height. Both engines pile it. */
export const BANK_R=.2;
export function digBank(digs:SandPreset['digs']):[number,number,number][]{const o:[number,number,number][]=[];for(const [x0,z0,x1,z1,r] of digs??[]){const L=Math.hypot(x1-x0,z1-z0),ux=(x1-x0)/L,uz=(z1-z0)/L;for(let s=.1;s<L;s+=.19)for(const e of [-1,1]){const x=x0+ux*s,z=z0+uz*s,n=Math.sin(x*7.3+z*3.1+e*2)+Math.sin(x*3.7+e),d=r+.17+.05*n;o.push([x-uz*d*e,z+ux*d*e,.03+.014*n]);}}
 return o.filter(p=>p[2]>.008&&(digs??[]).every(([a,b,c,d,r])=>{const u=c-a,v=d-b,k=Math.max(0,Math.min(1,((p[0]-a)*u+(p[1]-b)*v)/(u*u+v*v)));return Math.hypot(p[0]-a-u*k,p[1]-b-v*k)>r+.05;}));}
/** Build a spot's coach shape into a fresh sim, in pieces; `ground` is told when the moats are dug and nothing is built yet. */
function* presetSteps(sim:SandSim,p:SandPreset,ground?:()=>void):Generator<void,void,void>{sim.reset();
 for(const d of p.digs??[]){const [x0,z0,x1,z1,r,depth]=d,L=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.ceil(L/(r*.5)));for(let pass=0;pass<3;pass++){for(let i=0;i<=n;i++)sim.dig(x0+(x1-x0)*i/n,z0+(z1-z0)*i/n,r,depth/2.2);yield;}}
 let k=0;for(const [x,z,h] of digBank(p.digs)){sim.pile(x,z,BANK_R,h);if(++k%12===0)yield;}ground?.();yield;
 for(const w of p.walls)sim.wall(w[0],w[1],w[2],w[3],w[4],true);yield;
 for(const t of p.towers)sim.tower(t[0],t[1],t[2],true);
 sim.restWater();}
export function applyPreset(sim:SandSim,p:SandPreset){for(const _ of presetSteps(sim,p));}

/** The daily cap on paid sand castle rewards (the football goals, SAND-7, pay through it). */
export const SAND_PAID_RUNS_PER_DAY=3;

// ---- castles are not kept (owner, Dec 22 2026: "hitting Done resets the sand castles. Remove saving it"): every visit starts from the beach's
// own castle, and the island always shows that one. Kept on the device: today's paid runs and which hints were seen.
export const SAND_SAVE_KEY='fi2-sand-v1';
type SandSave={v:1;paid?:{day:string;n:number}};
const store=():Storage|null=>{try{return typeof localStorage==='undefined'?null:localStorage;}catch{return null;}};
function readSave():SandSave{try{const v=JSON.parse(store()?.getItem(SAND_SAVE_KEY)??'null');if(v&&v.v===1){const p=v.paid;return p&&typeof p.day==='string'&&Number.isFinite(p.n)?{v:1,paid:{day:p.day,n:p.n}}:{v:1};}}catch{/* a broken save = no save */}return {v:1};}
function writeSave(v:SandSave){try{store()?.setItem(SAND_SAVE_KEY,JSON.stringify(v));}catch{/* storage full / private mode */}}
/** Once when the island opens: castles stored by an earlier version are cleared from the device; today's paid runs stay. */
export function forgetCastles(){try{const s=store();if(!s)return;for(const k of ['fi2-sand-wide-v1','fi2-sand-props-v1','fi2-sand-left'])s.removeItem(k);if(s.getItem(SAND_SAVE_KEY)!==null)writeSave(readSave());}catch{/* private mode */}}
/** Once per device: the hand that draws a wall, the Hold bubble on the Wave button, the Undo line after the first giant wave. */
export type SandHint='hand'|'hold'|'undo';
export const fresh=(what:SandHint)=>{try{return !store()?.getItem(`fi2-sand-${what}`);}catch{return false;}};
export const seen=(what:SandHint)=>{try{store()?.setItem(`fi2-sand-${what}`,'1');}catch{/* private mode: it shows again next time */}};
/** SAND-14: where the first-visit hand draws its wall: on free, dry sand in the middle of the picture, never over the castle that stands there. */
export function handLine(towers:readonly {x:number;z:number}[],walls:readonly (readonly [number,number,number,number,...unknown[]])[],ground:(x:number,z:number)=>number,sea=-.2,/** on the screen, clear of the buttons (SandHud.tsx) */shown:(x:number,z:number)=>boolean=()=>true):readonly [readonly [number,number],readonly [number,number]]{
 const from=(x:number,z:number,w:readonly [number,number,number,number,...unknown[]])=>{const u=w[2]-w[0],v=w[3]-w[1],k=Math.max(0,Math.min(1,((x-w[0])*u+(z-w[1])*v)/(u*u+v*v||1)));return Math.hypot(x-w[0]-u*k,z-w[1]-v*k);};let best:readonly [readonly [number,number],readonly [number,number]]=[[6,6.2],[10,6.2]],most=-9;
 for(const z of [6.2,5.7,8.3,7.4,11.2,13])for(const x of [6,5,7,8,4]){let free=shown(x,z)&&shown(x+4,z)?9:-8;for(let k=0;k<=8;k++){const X=x+k*.5;for(const t of towers)free=Math.min(free,Math.hypot(t.x-X,t.z-z)-.2);for(const w of walls)free=Math.min(free,from(X,z,w));free=Math.min(free,Math.hypot(X-8,z-GOAL.z),(ground(X,z)-sea-.03)*12);}if(free>=1)return [[x,z],[x+4,z]];if(free>most){most=free;best=[[x,z],[x+4,z]];}}
 return best;}
/** Count a paid run today; false once the day's paid runs are used. */
export function takePaidRun(day:string):boolean{const all=readSave(),p=all.paid&&all.paid.day===day?all.paid:{day,n:0};if(p.n>=SAND_PAID_RUNS_PER_DAY)return false;all.paid={day,n:p.n+1};writeSave(all);return true;}

/** The castle as the island shows it: the built bump (m above the beach) on a coarse grid over the middle of the plot + the towers. */
export const PREVIEW={x0:3.5,x1:12.5,z0:4,z1:11.75,step:.25} as const;
export type PreviewField={x0:number;z0:number;nx:number;nz:number;bump:Float32Array;towers:SandTower[];/** SAND-19: what sandPreview.ts models: the walls as they were drawn, the sand over (+) or under (-) the beach, and where it was touched */walls:readonly SandWallSeg[];up:(x:number,z:number)=>number;area:{x0:number;z0:number;w:number;d:number};/** how firmly packed, 0..1 */pack:(x:number,z:number)=>number;/** the sand without the walls: they are pressed into it from their lines (the coach's castle, a coarse save) */loose?:(x:number,z:number)=>number};
/** The sim's sand over its own beach, read smoothly. */
const simUp=(sim:SandSim)=>{const {cols,rows}=sim.grid,d=new Float32Array(cols*rows);for(let i=0;i<d.length;i++)d[i]=sim.h[i]-sim.base[i];return (x:number,z:number)=>bilinear(d,cols,rows,Math.max(0,Math.min(cols-1,x/sim.cell-.5)),Math.max(0,Math.min(rows-1,z/sim.cell-.5)));};
const PLOT={x0:0,z0:3.6,w:SAND_W,d:SAND_D-3.6} as const;
/** SAND-13: the coach's shape on a sandbar reaches past the classic plot: drawn from its own lines (walls as ridges, towers as they are). */
function barPreview(p:SandPreset):PreviewField{const E=PREVIEW.step,x0=3.5,z0=5,nx=37,nz=37,bump=new Float32Array(nx*nz),walls=p.walls.map((w):SandWallSeg=>[...w]);
 const up=(x:number,z:number)=>{let h=0;for(const [a,b,c,d,s] of walls){const u=c-a,v=d-b,k=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v))),r=Math.hypot(x-a-u*k,z-b-v*k);h=Math.max(h,WALLS[s].h*Math.max(0,Math.min(1,(WALLS[s].half+.2-r)/.2)));}return h;};
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){bump[j*nx+i]=up(x0+i*E,z0+j*E);}
 return {x0,z0,nx,nz,bump,walls,up,loose:()=>0,pack:()=>1,area:{x0,z0,w:9,d:9},towers:p.towers.map(([x,z,flag])=>({x,z,g:groundAt(x,z),h:TOWER.h,flag,alive:true}))};}
/** The castle that stands at this beach on the island: always its starting one. */
export function previewField(spot:SandSpot):PreviewField{const g=previewSteps(spot);for(;;){const r=g.next();if(r.done)return r.value;}}
/** The same in pieces, for whoever spreads it over frames (sandIsland.ts). */
export function* previewSteps(spot:SandSpot):Generator<void,PreviewField,void>{
 if(spot.bar)return barPreview(spot.preset);
 const sim=createSandSim(GRID_LIGHT);yield;let loose:(x:number,z:number)=>number=()=>0;yield* presetSteps(sim,spot.preset,()=>{loose=simUp(sim);});yield;
 const nx=Math.round((PREVIEW.x1-PREVIEW.x0)/PREVIEW.step)+1,nz=Math.round((PREVIEW.z1-PREVIEW.z0)/PREVIEW.step)+1,bump=new Float32Array(nx*nz),{cols,rows}=sim.grid;
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=PREVIEW.x0+i*PREVIEW.step,z=PREVIEW.z0+j*PREVIEW.step,ci=Math.min(cols-1,Math.floor(x/sim.cell)),cj=Math.min(rows-1,Math.floor(z/sim.cell)),k=cj*cols+ci;
  bump[j*nx+i]=Math.max(0,sim.h[k]-sim.base[k]);}
 return {x0:PREVIEW.x0,z0:PREVIEW.z0,nx,nz,bump,walls:sim.walls.slice(),up:simUp(sim),loose,pack:()=>1,area:PLOT,towers:sim.towers.filter(t=>t.alive).map(t=>({...t}))};}
