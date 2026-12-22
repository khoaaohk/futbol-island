/**
 * SAND-10 (Dec 21 2026, `lag_sand`): the things that stand on the sandcastle beach and that the player can pick up: the goal, the ball and
 * the flags. PURE (tests/sand-grab.cjs); picking up and drawing them is lib/sand/sandGrab.ts.
 *
 *  - a flag on a tower is the tower's own `flag` (a colour 0..5, or NO_FLAG once it was taken off); every other flag is a FreeFlag;
 *  - two copies: `now` (where things are; the sea may move them) and `built` (where the player put them). Saves and Reset use `built`;
 *  - Undo is the plan's one list of steps (sandPlan.ts, sandEnginePhysics.ts): each step keeps `take()`, and `back()` puts back only the
 *    things that step moved, so taking back a wall does not move a ball that rolled off since;
 *  - they are saved beside the castle under their own key: both engines read the same one, and an old castle has the old places.
 */
import {GOAL,BALL_OUT,TOWER,towerGoal,towerSize,wallEdge,type SandTower,type SandWallSeg} from './sandSim';

export type Spot={x:number;z:number};
/** Never changed in place (undo steps share them): a moved flag is a new object. */
export type FreeFlag={readonly x:number;readonly z:number;readonly flag:number;/** SAND-4: a big wave has it: 0..1 fallen over, 0..1 carried off */readonly tip?:number;readonly away?:number};
export type PropKind='goal'|'ball'|'flag';
export const NO_FLAG=-1,BALL_HOME={x:GOAL.x,z:GOAL.z-BALL_OUT} as const,BALL_R=.17,MAX_FREE=60,/** rest water a thing may stand in (m) */SHALLOW=.2;
type Places={goal:Spot;ball:Spot;flags:FreeFlag[]};
export type PropsStep={now:Places;built:Places;/** a step that covers everything (a sent wave, Reset) */all:boolean;/** what this step moved */did:Set<PropKind>};
/** What the plan's undo list and Reset need of them. */
export type PropsPort={take(all?:boolean):PropsStep;back(s:PropsStep):void;/** the beach's first places */home():void;/** as the player put them */mend():void};
export type PropsWorld={area:{x0:number;z0:number;w:number;d:number};/** SAND-13: sea on both sides */bar?:boolean;sea:number;/** the untouched beach */ground(x:number,z:number):number;/** built above it */up(x:number,z:number):number;/** metres to what stands on the island's beach */clear(x:number,z:number):number;
 towers:readonly SandTower[];walls:readonly SandWallSeg[];/** the engine's keep-out and its dry-ball watch follow */place(goal:Spot,ball:Spot):void};
/** Where a held flag comes from: a tower, or itself. */
export type FlagRef=SandTower|FreeFlag;
export const isTower=(f:FlagRef):f is SandTower=>'alive' in f;
const segDist=(x:number,z:number,x0:number,z0:number,x1:number,z1:number)=>{const a=x1-x0,b=z1-z0,L=a*a+b*b,k=L>1e-9?Math.max(0,Math.min(1,((x-x0)*a+(z-z0)*b)/L)):0;return Math.hypot(x-x0-a*k,z-z0-b*k);};
/** Metres from the goal's outline on the ground (posts 1.8 m apart, net .6 m deep; its mouth, the open side, looks to the sea). */
export const frameDist=(g:Spot,x:number,z:number)=>{const u=x-g.x,v=z-g.z;return Math.min(segDist(u,v,-.9,.1,-.9,.7),segDist(u,v,.9,.1,.9,.7),segDist(u,v,-.9,.7,.9,.7));};
const inGoal=(g:Spot,x:number,z:number,pad:number)=>Math.abs(x-g.x)<.94+pad&&z-g.z>.06-pad&&z-g.z<.74+pad;
const same=(a:Spot,b:Spot)=>Math.abs(a.x-b.x)<.005&&Math.abs(a.z-b.z)<.005;

export function createSandProps(world:PropsWorld){
 const {area:A}=world,first=():Places=>({goal:{x:GOAL.x,z:GOAL.z},ball:{...BALL_HOME},flags:[]}),copy=(p:Places):Places=>({goal:{...p.goal},ball:{...p.ball},flags:p.flags.slice()});
 let now=first(),built=first(),step:PropsStep|null=null;
 const tell=()=>world.place(now.goal,now.ball),did=(k:PropKind)=>{step?.did.add(k);};
 /** On this beach, not in deep water, not in an umbrella. */
 const open=(kind:PropKind,x:number,z:number)=>{const m=kind==='goal'?1:.5;if(!(x>=A.x0+m&&x<=A.x0+A.w-m&&z<=A.z0+A.d-(kind==='goal'?.85:.5))||world.sea-world.ground(x,z)>SHALLOW)return false;
  return kind==='goal'?world.clear(x,z)>.2&&world.clear(x-.9,z+.1)>.15&&world.clear(x+.9,z+.1)>.15&&world.clear(x-.9,z+.7)>.15&&world.clear(x+.9,z+.7)>.15:world.clear(x,z)>.25;};
 /** The walls that stand; from piece `fresh` on they count at once (they are still rising). */
 const standing=(fresh=1e9)=>world.walls.filter((w,i)=>i>=fresh||world.up((w[0]+w[2])/2,(w[1]+w[3])/2)>.13);
 /** Would it stand well here? `self` = the flag that is being moved. */
 function fits(kind:PropKind,x:number,z:number,walls:readonly SandWallSeg[],self:FlagRef|null=null):boolean{return open(kind,x,z)&&free(kind,x,z,walls,self);}
 /** ... clear of towers, walls and the other things */
 function free(kind:PropKind,x:number,z:number,walls:readonly SandWallSeg[],self:FlagRef|null=null):boolean{
  if(kind==='goal'){for(const t of world.towers)if(t.alive&&Math.hypot(t.x-x,t.z-z)<towerGoal(towerSize(t))-.02)return false;
   return walls.every(w=>segDist(x,z,w[0],w[1],w[2],w[3])>GOAL.r+.32&&[0,.25,.5,.75,1].every(k=>!inGoal({x,z},w[0]+(w[2]-w[0])*k,w[1]+(w[3]-w[1])*k,wallEdge(w[4])+.14)));}
  const near=kind==='ball'?.3:.18;for(const t of world.towers)if(t.alive?Math.hypot(t.x-x,t.z-z)<TOWER.r*towerSize(t)+near:t!==self&&t.flag>=0&&Math.hypot(t.x-x,t.z-z)<.25)return false;
  for(const f of now.flags)if(f!==self&&Math.hypot(f.x-x,f.z-z)<.24)return false;
  if(kind==='ball')return frameDist(now.goal,x,z)>BALL_R+.05&&walls.every(w=>segDist(x,z,w[0],w[1],w[2],w[3])>wallEdge(w[4])+.1);
  return Math.hypot(now.ball.x-x,now.ball.z-z)>.24&&frameDist(now.goal,x,z)>.1;/* a flag may stand on a wall */}
 /** The nearest good place to (x, z), in rings that widen over the whole beach. null = there is none. */
 function nearest(kind:PropKind,x:number,z:number,walls:readonly SandWallSeg[]=standing(),self:FlagRef|null=null):Spot|null{if(!Number.isFinite(x+z))return null;const cx=Math.max(A.x0+.5,Math.min(A.x0+A.w-.5,x)),cz=Math.max(A.z0+.5,Math.min(A.z0+A.d-.5,z)),far=Math.hypot(A.w,A.d);
  for(let r=0;r<far;r+=r<1.5?.08:.2){const n=r?Math.max(10,Math.min(72,Math.ceil(r*42))):1;for(let k=0;k<n;k++){const a=k/n*Math.PI*2-Math.PI/2,px=cx+Math.cos(a)*r,pz=cz+Math.sin(a)*r;if(fits(kind,px,pz,walls,self))return {x:px,z:pz};}}return null;}
 const both=(f:(p:Places)=>void)=>{f(now);f(built);};
 /** A tower, a wall or the goal came to stand on the ball or a flag: they hop aside. */
 function makeRoom(fresh=1e9):boolean{const walls=standing(fresh);let any=false;
  if(!free('ball',now.ball.x,now.ball.z,walls)){const p=nearest('ball',now.ball.x,now.ball.z,walls);if(p&&!same(p,now.ball)){both(q=>{q.ball={...p};});did('ball');any=true;}}
  for(const f of now.flags.slice())if(!free('flag',f.x,f.z,walls,f)){const p=nearest('flag',f.x,f.z,walls,f);if(p){swap(f,{...p,flag:f.flag});any=true;}}
  if(any)tell();return any;}
 function swap(old:FreeFlag|null,put:FreeFlag|null){both(p=>{const i=old?p.flags.indexOf(old):-1;if(i>=0)p.flags.splice(i,1);if(put)p.flags.push(put);if(p.flags.length>MAX_FREE)p.flags.shift();});did('flag');}
 const port:PropsPort={
  take(all=false){step={now:copy(now),built:copy(built),all,did:new Set()};return step;},
  back(s){step=null;for(const k of ['goal','ball'] as const)if(s.all||s.did.has(k)){now[k]={...s.now[k]};built[k]={...s.built[k]};}if(s.all||s.did.has('flag')){now.flags=s.now.flags.slice();built.flags=s.built.flags.slice();}tell();},
  home(){now=first();built=first();tell();},mend(){now=copy(built);tell();}};
 /** The rolling ball: where it may go (as far out as the sea carries it before it comes back). */
 const rolls=(x:number,z:number,walls:readonly SandWallSeg[])=>x>=A.x0+.5&&x<=A.x0+A.w-.5&&z<=A.z0+A.d-.5&&world.sea-world.ground(x,z)<.34&&world.clear(x,z)>.25&&free('ball',x,z,walls);
 const soak=new WeakMap<FreeFlag,number>();
 /** SAND-4: a big wave (metres of water over what the sea at rest leaves there) knocks a loose flag over and carries it out; a small one only wets it.
  * True = one moved. The player's own place stays in `built`: Undo of the wave and Reset plant it again. */
 function tide(water:(x:number,z:number)=>number,dt:number,held:FlagRef|null=null):boolean{let any=false;
  for(let i=now.flags.length-1;i>=0;i--){const f=now.flags[i];if(f===held)continue;
   if(f.tip===undefined){const deep=water(f.x,f.z)-Math.max(0,world.sea-world.ground(f.x,f.z)),s=deep>.16?(soak.get(f)??0)+dt:0;soak.set(f,s);if(s<.35)continue;}
   any=true;const away=(f.away??0)+dt/2.4;if(away>=1)now.flags.splice(i,1);else now.flags[i]={x:f.x,z:f.z+(world.bar&&f.z>9.5?dt:-dt)*.8,flag:f.flag,tip:Math.min(1,(f.tip??0)+dt/.6),away};}
  return any;}
 return {port,fits,rolls,nearest,standing,makeRoom,tide,
  get goal():Readonly<Spot>{return now.goal;},get ball():Readonly<Spot>{return now.ball;},get flags():readonly FreeFlag[]{return now.flags;},get built():Readonly<Places>{return built;},
  /** a tower without a flag that a flag dropped here goes on */bare(x:number,z:number,reach=.55):SandTower|null{let best:SandTower|null=null;for(const t of world.towers){const d=Math.hypot(t.x-x,t.z-z);if(t.alive&&t.flag<0&&d<reach){reach=d;best=t;}}return best;},
  // ---- the player's moves: between the plan's begin() and end()
  moveGoal(p:Spot){both(q=>{q.goal={x:p.x,z:p.z};});did('goal');tell();makeRoom();},
  moveBall(p:Spot){both(q=>{q.ball={x:p.x,z:p.z};});did('ball');tell();},
  /** Take a flag from where it is and put it on a bare tower or on the sand (null = it is thrown away). Returns the flag where it is now. */
  moveFlag(from:FlagRef,to:SandTower|Spot|null):FlagRef|null{const flag=from.flag;let old:FreeFlag|null=null;if(isTower(from))from.flag=NO_FLAG;else old=from;
   if(to&&'alive' in to){to.flag=flag;swap(old,null);return to;}const put=to?{x:to.x,z:to.z,flag}:null;swap(old,put);return put;},
  /** The next colour. */paint(f:FlagRef,colours:number):FlagRef{const flag=(f.flag+1)%colours;if(isTower(f)){f.flag=flag;return f;}const put={x:f.x,z:f.z,flag};swap(f,put);return put;},
  // ---- the sea's moves (not the player's: `built` keeps the place, so Reset, saves and a wave's Undo bring things back)
  drift(x:number,z:number){now.ball.x=x;now.ball.z=z;tell();},
  /** SAND-4: a wave carries a flag off (or lays it down somewhere else: `to`) */wash(f:FreeFlag,to:FreeFlag|null=null){const i=now.flags.indexOf(f);if(i<0)return;if(to)now.flags[i]=to;else now.flags.splice(i,1);},
  /** Saved places (null = the first ones). A place that is not on this screen's beach moves to the nearest one that is. */
  load(s:SavedProps|null){now=first();if(s){now.goal={x:s.g[0],z:s.g[1]};now.ball={x:s.b[0],z:s.b[1]};now.flags=s.f.map(f=>({x:f[0],z:f[1],flag:f[2]}));
    if(!open('goal',now.goal.x,now.goal.z))now.goal=nearest('goal',now.goal.x,now.goal.z)??first().goal;if(!open('ball',now.ball.x,now.ball.z))now.ball=nearest('ball',now.ball.x,now.ball.z)??first().ball;
    now.flags=now.flags.flatMap(f=>{if(open('flag',f.x,f.z))return [f];const p=nearest('flag',f.x,f.z,[],f);return p?[{...p,flag:f.flag}]:[];});}
   built=copy(now);step=null;tell();},
  save():SavedProps{const r=(v:number)=>+v.toFixed(2);return {g:[r(built.goal.x),r(built.goal.z)],b:[r(built.ball.x),r(built.ball.z)],f:built.flags.map(f=>[r(f.x),r(f.z),f.flag])};},
 };
}
export type SandProps=ReturnType<typeof createSandProps>;

// ---- the save (device-local), a spot each, written with the castle (sandRoom.ts persist)
export const SAND_PROPS_KEY='fi2-sand-props-v1';
export type SavedProps={/** goal */g:[number,number];/** ball */b:[number,number];/** free flags: x, z, colour */f:[number,number,number][]};
const store=():Storage|null=>{try{return typeof localStorage==='undefined'?null:localStorage;}catch{return null;}};
function all():Record<string,SavedProps>{try{const v=JSON.parse(store()?.getItem(SAND_PROPS_KEY)??'null');if(v&&typeof v==='object'&&!Array.isArray(v))return v;}catch{/* broken: none */}return {};}
const nums=(a:unknown,n:number):a is number[]=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
export function loadProps(spot:string):SavedProps|null{const s=all()[spot];return s&&nums(s.g,2)&&nums(s.b,2)?{g:s.g,b:s.b,f:(Array.isArray(s.f)?s.f:[]).filter(f=>nums(f,3)&&f[2]>=0).slice(-MAX_FREE)}:null;}
/** null = forget them (the castle here is the coach's again). */
export function saveProps(spot:string,s:SavedProps|null){const v=all();if(s)v[spot]=s;else if(v[spot])delete v[spot];else return;try{store()?.setItem(SAND_PROPS_KEY,JSON.stringify(v));}catch{/* full or private: this visit only */}}
