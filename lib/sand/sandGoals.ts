/**
 * SANDCASTLE (SAND-7, Dec 2026, `lag_sand`): small football building goals ("build a back four"). PURE (tests/sand-goals.cjs).
 *
 * Gentle ideas of what to build, one at a time, each teaching one real football idea. Nothing fails, nothing times out, nothing nags.
 * It reads the beach only through SandScene (standing towers, wall lines, heights), so another physics engine can feed the same data
 * (sceneOf() is the adapter for lib/sand/sandSim.ts). All distances are metres measured from the goal, never plot sizes.
 *
 * A goal is done when its shape stands AND the player built part of it since the goal came up (a coach's preset never does it alone).
 * Cost: one look per finished stroke / undo / reset, and at most one a second when a tower fell; nothing per frame.
 */
import {SAND_W,SAND_D,type SandSim} from './sandSim';

export type SandScene={w:number;d:number;/** SAND-10: the beach may start below 0 (the wide engine); w and d are its far edges */x0?:number;z0?:number;/** the goal's mouth faces the sea (z = 0) */goal:{x:number;z:number};/** SAND-10: the ball can stand somewhere else */ball?:{x:number;z:number};
 towers:readonly {x:number;z:number;alive:boolean}[];/** wall lines in short pieces: x0, z0, x1, z1 */walls:readonly (readonly [number,number,number,number,...unknown[]])[];
 /** metres above (+) or below (-) the untouched beach */up(x:number,z:number):number;/** the player built here (not only the coach's shape) */mine:boolean};
export type SandGoalId='keeper'|'back-four'|'free-kick-wall'|'midfield-three'|'low-block'|'screen'|'banks-of-four'|'clean-sheet';
export type SandGoal={id:SandGoalId;/** at most 3 words */title:string;/** at most 8 plain words */build:string;/** shown when done: the football idea */idea:string;/** pips in the picture */pips:number};
/** Easiest first. */
export const SAND_GOALS:readonly SandGoal[]=[
 {id:'keeper',title:'Keeper',build:'Put a tower in front of the goal.',idea:'Great keeper! The keeper is the last one guarding the goal.',pips:1},
 {id:'back-four',title:'Back four',build:'Four towers in a row by the goal.',idea:'A back four! Defenders stay in a line, close together.',pips:4},
 {id:'free-kick-wall',title:'Free-kick wall',build:'Draw a wall between the ball and sea.',idea:'Super wall! Players stand like this to block a free kick.',pips:3},
 {id:'midfield-three',title:'Midfield three',build:'Build three towers in a triangle, further out.',idea:'A midfield triangle! Everyone has two friends to pass to.',pips:3},
 {id:'low-block',title:'Low block',build:'Join three towers with walls near the goal.',idea:'A low block! The team defends close to its own goal.',pips:5},
 {id:'screen',title:'Screen',build:'Dig a ditch in front of your towers.',idea:'That ditch is like a holding midfielder. It protects the defenders.',pips:5},
 {id:'banks-of-four',title:'Banks of four',build:'Build two rows of four towers.',idea:'Two banks of four! Midfielders in front, defenders behind.',pips:8},
 {id:'clean-sheet',title:'Clean sheet',build:'Hold Wave. Keep the ball dry!',idea:'A clean sheet! That means the other team did not score.',pips:3},
];
export const sandGoal=(id:SandGoalId)=>SAND_GOALS.find(g=>g.id===id)!;
/** First completion on this device, paid like the castle's other coins (their daily cap); and the wave a clean sheet needs (0..1). */
export const SAND_GOAL_COINS=3,CLEAN_WAVE=.5;

/** The sim as a scene (a new engine brings its own). `up` reads the cell under a point. */
export function sceneOf(sim:Pick<SandSim,'h'|'base'|'cell'|'grid'|'towers'|'walls'|'goal'|'ball'>,mine:boolean):SandScene{const {cols,rows}=sim.grid;
 return {w:SAND_W,d:SAND_D,goal:sim.goal,ball:sim.ball,towers:sim.towers,walls:sim.walls,mine,up(x,z){const i=Math.min(rows-1,Math.max(0,Math.floor(z/sim.cell)))*cols+Math.min(cols-1,Math.max(0,Math.floor(x/sim.cell)));return sim.h[i]-sim.base[i];}};}

// ---- the shapes. Everything is in "team" metres: dx = along the shore from the goal, out = from the goal towards the sea.
type P={dx:number;out:number};
export type SandBox={kind:string;x0:number;x1:number;o0:number;o1:number};
type Fresh=(kinds:string,pts:readonly P[],pad?:number)=>boolean;
/** Which pips are lit, and whether the player's own new work is in the finished shape. */
type Look={mask:number;done:boolean};
const all=(n:number)=>(1<<n)-1;
const mean=(p:readonly P[],k:keyof P)=>p.reduce((a,q)=>a+q[k],0)/p.length;
/** At most this many towers are compared (the newest ones). */
const MOST=14;
const team=(s:SandScene):P[]=>{const t:P[]=[];for(const q of s.towers)if(q.alive)t.push({dx:q.x-s.goal.x,out:s.goal.z-q.z});return t;};
const within=(t:readonly P[],side:number,near:number,far:number)=>t.filter(q=>Math.abs(q.dx)<=side&&q.out>=near&&q.out<=far).slice(-MOST);

/** Calls f with every group of k (order kept) until it returns true. */
function groups<X>(a:readonly X[],k:number,f:(g:X[])=>boolean):boolean{const g:X[]=[];
 const go=(from:number):boolean=>{if(g.length===k)return f(g);for(let i=from;i<=a.length-(k-g.length);i++){g.push(a[i]);if(go(i+1))return true;g.pop();}return false;};return go(0);}
/** Side by side: roughly one line, up to about 40 degrees to the shore (a child lines them up on the screen, not on the shore). `g` runs along the shore. */
function sideBySide(g:readonly P[]):boolean{const n=g.length,mx=mean(g,'dx'),mo=mean(g,'out');let a=0,b=0;
 for(let i=0;i<n;i++){const u=g[i].dx-mx;a+=u*(g[i].out-mo);b+=u*u;if(i&&(g[i].dx-g[i-1].dx<.35||g[i].dx-g[i-1].dx>4.5))return false;}
 const k=a/b;if(Math.abs(k)>.9)return false;const L=Math.hypot(1,k),limit=Math.min(.65,.24*(g[n-1].dx-g[0].dx)*L);
 return g.every(q=>Math.abs(q.out-mo-k*(q.dx-mx))/L<=limit);}
const along=(t:readonly P[])=>[...t].sort((a,b)=>a.dx-b.dx);
/** In front of the goal, not off to one side. */
const guards=(g:readonly P[])=>Math.abs(mean(g,'dx'))<=2.5&&g[0].dx<.3&&g[g.length-1].dx>-.3;
/** The longest row (up to 4) in a set of towers. */
function longestRow(t:readonly P[]):P[]{const a=along(t);for(let k=Math.min(4,a.length);k>1;k--){let got:P[]|null=null;groups(a,k,g=>sideBySide(g)&&(got=[...g],true));if(got)return got;}return a.slice(0,1);}

function keeper(s:SandScene,fresh:Fresh):Look{const t=within(team(s),1.3,.5,2.5);if(!t.length)return {mask:0,done:false};return {mask:1,done:t.some(q=>fresh('tower',[q],.1))};}
function backFour(s:SandScene,fresh:Fresh):Look{const t=within(team(s),6,-.2,7.5);let full=false;
 const done=groups(along(t),4,g=>{if(!guards(g)||!sideBySide(g))return false;full=true;return fresh('tower wall',g);});
 return {mask:done||full?all(4):all(Math.min(3,longestRow(t).length)),done};}
function midfield(s:SandScene,fresh:Fresh):Look{const front=within(team(s),6,.3,9),t=front.filter(q=>q.out>=1.9);let full=false;
 const done=groups(t,3,g=>{const [a,b,c]=g,out=mean(g,'out');if(out<2.3||Math.abs(mean(g,'dx'))>3.5)return false;
  const ab=Math.hypot(a.dx-b.dx,a.out-b.out),bc=Math.hypot(b.dx-c.dx,b.out-c.out),ca=Math.hypot(c.dx-a.dx,c.out-a.out),long=Math.max(ab,bc,ca);
  const high=Math.abs((b.dx-a.dx)*(c.out-a.out)-(c.dx-a.dx)*(b.out-a.out))/long;if(long>6||Math.min(ab,bc,ca)<.45||high<Math.max(.4,long*.18))return false;
  // the other towers nearer the goal are the defenders: the three stand in front of them
  const back=front.filter(q=>!g.includes(q)&&q.out<out);if(back.length&&Math.min(a.out,b.out,c.out)<mean(back,'out')+.4)return false;
  full=true;return fresh('tower',g);});
 if(done||full)return {mask:7,done};
 // towers further out than the rest count towards the three
 const deep=front.length>3?mean(front,'out'):0;return {mask:all(Math.min(2,t.filter(q=>q.out>deep).length)),done:false};}

type Seg={x0:number;o0:number;x1:number;o1:number};
/** Standing walls as connected lines: neighbours in the record, or ends that meet (a child draws a wall in several goes). */
function lines(s:SandScene):Seg[][]{const L:Seg[][]=[];let last:Seg|null=null;
 for(const w of s.walls){if(s.up((w[0]+w[2])/2,(w[1]+w[3])/2)<.13){last=null;continue;}
  const q:Seg={x0:w[0]-s.goal.x,o0:s.goal.z-w[1],x1:w[2]-s.goal.x,o1:s.goal.z-w[3]};if(last&&Math.hypot(last.x1-q.x0,last.o1-q.o0)<.35)L[L.length-1].push(q);else L.push([q]);last=q;}
 const meet=(a:Seg[],b:Seg[])=>{const p=a[0],q=a[a.length-1],r=b[0],t=b[b.length-1],near=(x:number,o:number,u:number,v:number)=>Math.hypot(x-u,o-v)<.6;
  return near(p.x0,p.o0,r.x0,r.o0)||near(p.x0,p.o0,t.x1,t.o1)||near(q.x1,q.o1,r.x0,r.o0)||near(q.x1,q.o1,t.x1,t.o1);};
 // ends that meet: join group by group (each line keeps its own ends)
 const id=L.map((_,i)=>i),root=(i:number):number=>id[i]===i?i:(id[i]=root(id[i]));
 for(let i=0;i<L.length;i++)for(let j=0;j<i;j++)if(root(i)!==root(j)&&meet(L[i],L[j]))id[root(i)]=root(j);
 const out=new Map<number,Seg[]>();L.forEach((l,i)=>{const r=root(i),g=out.get(r);if(g)g.push(...l);else out.set(r,[...l]);});return [...out.values()];}
/** SAND-10: the beach as seen from the ball: at its first place (.25 m in front of the goal) nothing changes. */
const fromBall=(s:SandScene):SandScene=>s.ball?{...s,goal:{x:s.ball.x,z:s.ball.z+.25}}:s;
function freeKickWall(scene:SandScene,fromGoal:Fresh):Look{const s=fromBall(scene),u=s.goal.x-scene.goal.x,v=scene.goal.z-s.goal.z,fresh:Fresh=(k,p,pad)=>fromGoal(k,p.map(q=>({dx:q.dx+u,out:q.out+v})),pad);let best=0,done=false;
 for(const l of lines(s)){let a=9,b=-9,len=0;const pts:P[]=[];
  for(const q of l){// only the parts that stand ACROSS the way to the ball, cut at the sides of a goal-wide lane
   const x0=Math.max(-1.6,Math.min(q.x0,q.x1)),x1=Math.min(1.6,Math.max(q.x0,q.x1)),o=(q.o0+q.o1)/2;if(x1<=x0||o<.6||o>6||Math.abs(q.x1-q.x0)<.5*Math.abs(q.o1-q.o0))continue;
   a=Math.min(a,x0);b=Math.max(b,x1);len+=x1-x0;pts.push({dx:x0,out:q.o0},{dx:x1,out:q.o1});}
  const wide=Math.min(len,b-a);if(a>.35||b<-.35)continue;
  if(wide>best)best=wide;if(wide>=.9&&fresh('wall',pts,.1))done=true;}
 return {mask:all(Math.min(3,Math.floor(best/.3+1e-6))),done};}
const toSeg=(p:P,q:Seg)=>{const u=q.x1-q.x0,v=q.o1-q.o0,t=Math.max(0,Math.min(1,((p.dx-q.x0)*u+(p.out-q.o0)*v)/(u*u+v*v||1e-9)));return Math.hypot(p.dx-q.x0-t*u,p.out-q.o0-t*v);};
function lowBlock(s:SandScene,fresh:Fresh):Look{const t=within(team(s),3.6,-1,3.5);
 // pips: tower, wall, tower, wall, tower
 let joined=t.length?1:0,done=false;
 if(t.length>1){const id=t.map((_,i)=>i),root=(i:number):number=>id[i]===i?i:(id[i]=root(id[i]));
  for(const l of lines(s)){let first=-1;t.forEach((p,i)=>{if(l.some(q=>toSeg(p,q)<=.85)){if(first<0)first=i;else id[root(i)]=root(first);}});}
  for(let r=0;r<t.length;r++){const g=t.filter((_,i)=>root(i)===r);joined=Math.max(joined,g.length);if(g.length>=3&&fresh('tower wall',g))done=true;}}
 const links=Math.min(2,joined-1);return {mask:(t.length>0?1:0)|(t.length>1?4:0)|(t.length>2?16:0)|(links>0?2:0)|(links>1?8:0),done};}
const COL=.25;
function screen(s:SandScene,fresh:Fresh):Look{const t=within(team(s),5.5,.3,7.5),two=all(Math.min(2,t.length));if(t.length<2)return {mask:two,done:false};
 // the ditch: dug spots with two towers behind them; it counts by how far it runs along the shore
 const cols=new Set<number>(),pts:P[]=[];
 for(let i=-Math.round(6/COL);i<=6/COL;i++)for(let j=1;j<=8.5/COL;j++){const dx=i*COL,out=j*COL,x=s.goal.x+dx,z=s.goal.z-out;if(x<(s.x0??0)||x>s.w||z<(s.z0??0)||z>s.d||s.up(x,z)>-.07)continue;
  let behind=0;for(const q of t)if(q.out<out-.3&&Math.abs(q.dx-dx)<=2.6)behind++;if(behind>=2){cols.add(i);pts.push({dx,out});}}
 const n=cols.size;return {mask:two|(n>=2?4:0)|(n>=4?8:0)|(n>=5?16:0),done:n>=5&&fresh('dig',pts,0)};}
function banks(s:SandScene,fresh:Fresh):Look{const t=within(team(s),6.5,-.2,9);let done=false,full=false;
 if(t.length>=8)for(const k of [0,.3,-.3,.6,-.6]){if(done)break;// the rows may lie at an angle to the shore
  const L=Math.hypot(1,k),deep=(q:P)=>(q.out-k*q.dx)/L,o=[...t].sort((a,b)=>deep(a)-deep(b)),avg=(g:readonly P[])=>g.reduce((a,q)=>a+deep(q),0)/g.length;
  for(let cut=4;cut<=o.length-4&&!done;cut++)groups(along(o.slice(0,cut)),4,back=>{if(!guards(back)||!sideBySide(back))return false;const d=avg(back);
   return groups(along(o.slice(cut)),4,front=>{if(avg(front)-d<.8||Math.abs(mean(front,'dx')-mean(back,'dx'))>2.5||!sideBySide(front))return false;full=true;return done=fresh('tower',[...back,...front]);})||full;});}
 if(done||full)return {mask:255,done};
 const a=longestRow(t);if(a.length<4)return {mask:all(a.length),done:false};
 const rest=longestRow(t.filter(q=>!a.includes(q)&&Math.abs(q.out-mean(a,'out'))>=.8));return {mask:15|all(Math.min(rest.length,3))<<4,done:false};}
/** Something of the player's stands in front of the ball. */
function shield(scene:SandScene):boolean{const s=fromBall(scene);return s.mine&&(within(team(s),3.5,.3,9).length>0||lines(s).some(l=>l.some(q=>Math.abs(q.x0+q.x1)/2<=3.5&&q.o0+q.o1>.6)));}

/** What a goal's picture shows for this beach. `boxes` = the player's strokes since the goal came up. */
export function lookAt(id:SandGoalId,s:SandScene,boxes:readonly SandBox[]):Look{
 const fresh:Fresh=(kinds,pts,pad=.35)=>{if(!pts.length||!boxes.length)return false;let x0=99,x1=-99,o0=99,o1=-99;for(const p of pts){x0=Math.min(x0,p.dx);x1=Math.max(x1,p.dx);o0=Math.min(o0,p.out);o1=Math.max(o1,p.out);}
  return boxes.some(b=>kinds.includes(b.kind)&&b.x1>=x0-pad&&b.x0<=x1+pad&&b.o1>=o0-pad&&b.o0<=o1+pad);};
 const r=id==='keeper'?keeper(s,fresh):id==='back-four'?backFour(s,fresh):id==='free-kick-wall'?freeKickWall(s,fresh):id==='midfield-three'?midfield(s,fresh):id==='low-block'?lowBlock(s,fresh):
  id==='screen'?screen(s,fresh):id==='banks-of-four'?banks(s,fresh):{mask:shield(s)?1:0,done:false};
 // a shape that was already there keeps one pip open: the player adds the last piece
 const n=sandGoal(id).pips;return !r.done&&r.mask===all(n)?{mask:all(n-1),done:false}:r;}

// ---- progress on this device
export const SAND_GOALS_KEY='fi2-sand-goals-v1';
type Saved={v:1;/** done at least once */done:SandGoalId[];/** done, but over the daily cap: still to be paid, once */owed:SandGoalId[];/** the idea on the card */at:SandGoalId|null;/** the card is folded */small:boolean};
type Store=Pick<Storage,'getItem'|'setItem'>;
const deviceStore=():Store|null=>{try{return typeof localStorage==='undefined'?null:localStorage;}catch{return null;}};
export function readGoals(store:Store|null=deviceStore()):Saved{try{const v=JSON.parse(store?.getItem(SAND_GOALS_KEY)??'null') as Partial<Saved>|null;
  const known=(a:unknown)=>Array.isArray(a)?SAND_GOALS.filter(g=>a.includes(g.id)).map(g=>g.id):[];
  if(v&&v.v===1){const done=known(v.done);return {v:1,done,owed:known(v.owed).filter(id=>done.includes(id)),at:known([v.at])[0]??null,small:v.small===true};}}catch{/* broken or blocked: start again */}return {v:1,done:[],owed:[],at:null,small:false};}

export type SandGoalView={id:SandGoalId;/** lit pips, bit 0 first */mask:number;done:boolean;small:boolean};
export type SandGoalPorts={scene():SandScene;/** the view changed */show(v:SandGoalView):void;/** the friendly sentence, where the coach speaks */say(line:string):void;
 /** the existing coin path with its daily cap; true = paid */pay(id:SandGoalId,coins:number):boolean;now?():number;random?():number;store?:Store|null};
/** How long the sentence stands, and the quiet time before the next idea (ms). */
export const SAY_MS=5200,QUIET_MS=3500;

export function createSandGoals(ports:SandGoalPorts){
 const now=ports.now??(()=>performance.now()),random=ports.random??Math.random,store=ports.store===undefined?deviceStore():ports.store;
 const saved=readGoals(store),keep=()=>{try{store?.setItem(SAND_GOALS_KEY,JSON.stringify(saved));}catch{/* full or private: this visit only */}};
 let bag:SandGoalId[]=[],boxes:SandBox[]=[],log:SandBox[][]=[],pen:{x0:number;x1:number;z0:number;z1:number;/** the newest tower when the finger came down */had:unknown}|null=null,wave=0,doneAt=-1e9,looked=-1e9,up=-1;
 /** The next one never done, in order and round again (so a skipped idea comes back); when all are done, all of them in a gentle random order. */
 function next(after:SandGoalId|null):SandGoalId{const from=SAND_GOALS.findIndex(g=>g.id===after),round=SAND_GOALS.map((_,i)=>SAND_GOALS[(from+1+i)%SAND_GOALS.length]).filter(g=>g.id!==after),open=round.find(g=>!saved.done.includes(g.id));if(open)return open.id;
  if(after&&!saved.done.includes(after))return round[0].id;// the last one left: an idea done before, then back to it
  if(!bag.length){bag=SAND_GOALS.map(g=>g.id);for(let i=bag.length-1;i>0;i--){const j=Math.min(i,Math.floor(random()*(i+1)));[bag[i],bag[j]]=[bag[j],bag[i]];}if(bag[bag.length-1]===after)bag.reverse();}
  return bag.pop()!;}
 const first=saved.at&&!saved.done.includes(saved.at)?saved.at:next(saved.at);
 let view:SandGoalView={id:first,mask:0,done:false,small:saved.small};
 const show=(p:Partial<SandGoalView>)=>{const v={...view,...p};if(v.id===view.id&&v.mask===view.mask&&v.done===view.done&&v.small===view.small)return;view=v;ports.show(view);};
 const standing=()=>{let n=0;for(const t of ports.scene().towers)if(t.alive)n++;return n;};
 function finish(){const g=sandGoal(view.id);let line=g.idea;doneAt=now();show({mask:all(g.pips),done:true});
  // the first time, or the first time under the daily cap: paid once ever
  if(!saved.done.includes(g.id)){saved.done.push(g.id);saved.owed.push(g.id);keep();}
  if(saved.owed.includes(g.id)){let paid=false;try{paid=ports.pay(g.id,SAND_GOAL_COINS);}catch{/* no wallet: later */}if(paid){saved.owed=saved.owed.filter(id=>id!==g.id);keep();line+=` +${SAND_GOAL_COINS} coins`;}}
  ports.say(line);}
 function look(may:boolean){if(view.done)return;looked=now();up=standing();const r=lookAt(view.id,ports.scene(),boxes);if(may&&r.done)finish();else{const n=sandGoal(view.id).pips;show({mask:(r.mask===all(n)?all(n-1):r.mask)|(view.id==='clean-sheet'&&wave>=CLEAN_WAVE?2:0)});}}
 const move=()=>{boxes=[];log=[];const id=next(view.id);saved.at=id;keep();show({id,mask:0,done:false});look(false);};
 const mark=()=>{log.push(boxes);if(log.length>12)log.shift();};
 look(false);
 return {
  get view(){return view;},
  /** the sentence is still up: other lines wait, a touch does not take it away */get speaking(){return now()-doneAt<SAY_MS;},
  /** a stroke starts / goes on, in plot metres */
  begin(x:number,z:number){const t=ports.scene().towers;pen={x0:x,x1:x,z0:z,z1:z,had:t[t.length-1]};},
  trace(x:number,z:number){if(!pen)return;pen.x0=Math.min(pen.x0,x);pen.x1=Math.max(pen.x1,x);pen.z0=Math.min(pen.z0,z);pen.z1=Math.max(pen.z1,z);},
  /** The finger lifted; `did` = the stroke changed the beach. Noted at once (the next stroke or an undo may come before the sand has
   * finished rising); built() follows when it stands. */
  end(kind:string,did:boolean){const p=pen;pen=null;if(!did||!p)return;mark();const s=ports.scene(),g=s.goal,t=s.towers[s.towers.length-1],w=s.walls[s.walls.length-1];
   if(kind==='tower'&&t===p.had)return;// a tap on a tower: only its flag changed
   // the piece may stand a little beside the finger (it finds the nearest free sand)
   const reach=(x:number,z:number)=>{if(x>p.x0-1.2&&x<p.x1+1.2&&z>p.z0-1.2&&z<p.z1+1.2){p.x0=Math.min(p.x0,x);p.x1=Math.max(p.x1,x);p.z0=Math.min(p.z0,z);p.z1=Math.max(p.z1,z);}};
   if(kind==='tower'&&t)reach(t.x,t.z);else if(kind==='wall'&&w){reach(w[0],w[1]);reach(w[2],w[3]);}
   boxes=[...boxes.slice(-60),{kind,x0:p.x0-g.x,x1:p.x1-g.x,o0:g.z-p.z1,o1:g.z-p.z0}];},
  /** SAND-10: the goal (from -> to), the ball or a flag was moved: one undo step; the work so far stays where it is on the beach. built() follows. */
  moved(from?:{x:number;z:number},to?:Readonly<{x:number;z:number}>){mark();if(!from||!to)return;const u=from.x-to.x,v=to.z-from.z;boxes=boxes.map(b=>({kind:b.kind,x0:b.x0+u,x1:b.x1+u,o0:b.o0+v,o1:b.o1+v}));},
  /** What was built stands: does it make the goal? */
  built(){look(true);},
  /** Undo took the last step back */undone(){boxes=log.pop()??boxes;look(false);},
  /** Reset: the player's castle mended, or the coach's shape again */reset(how:'mended'|'fresh'){mark();if(how==='fresh')boxes=[];look(how==='mended');},
  /** the Wave button let a wave go, strength 0..1 */waveSent(strength:number){mark();wave=strength;look(false);},
  /** that wave is over (the room's onBigWave report) */waveDone(dry:boolean,strength:number){const strong=strength>=CLEAN_WAVE;wave=0;if(view.id!=='clean-sheet'||view.done)return;if(strong&&dry&&shield(ports.scene()))finish();else look(false);},
  /** From the room's loop; `busy` = a finger is on the sand. */
  tick(busy:boolean){const t=now();if(view.done){if(!busy&&t-doneAt>SAY_MS+QUIET_MS)move();return;}
   if(!busy&&t-looked>1000){looked=t;if(standing()!==up)look(false);}},
  /** The arrow on the card: another idea. The castle and what was done stay. */
  skip(){move();},
  /** The card folds to a small picture and back; remembered on this device. */
  fold(small:boolean){saved.small=small;keep();show({small});},
 };
}
export type SandGoals=ReturnType<typeof createSandGoals>;
