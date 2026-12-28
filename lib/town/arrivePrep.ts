/**
 * arrive (Dec 5 2026, `.claude/worktrees/_recovery-nov20/ARRIVE-DEC5.md`): map travel prepares the destination BEHIND the "Loading area" pill
 * before the camera cut. All DARK (LAG_DEFAULT_OFF) until a real iPhone runs them:
 *  - `&lag_beachpre=1`: map trips to the beach destinations (beach stations, the beach fields, Coral Cay) hold the pill (after the pack
 *    hold, lib/town/areaResidency.ts) while the destination's programs + textures are issued a slice per frame (each <= PREP_SLICE_MS)
 *    through the non-blocking warm (createDestWarm) and, since Dec 6, settled (complete + first-used); then the teleport; the pill stays
 *    up for the AFTER_FRAMES frames after the cut. Beacon `bp:<dest> h<hold ms> p<prep ms> k<slices> m<max slice ms> w<items warmed>
 *    l<programs left unsettled> f<frame ms after the cut, 3>` (+ `x` = capped).
 *  - `&lag_stadpre=2` (night-fixes Dec 6 2026; =1 = the crowd prebuild only, lib/town/stadiumSit.ts): =1 + the map trip to the stadium
 *    holds the pill while the destination's programs are issued AND settled (createDestWarm settle: the ground chunks first, plus
 *    plaza-flags by name), capped at SP2_CAP_MS. Why: the XS's remaining > 500 ms frames at the stadium cut were `nb:block essential
 *    island-chunk--5:-1` x2 (0.7-1.0 s) + `plaza-flags`: a merged ground chunk whose material is only used around the stadium gets its
 *    program at the first draw there, and the ground under / around the arrival is ESSENTIAL (camera inside its sphere / big on screen),
 *    so noblock blocks on it instead of skipping. Hidden ground chunks / named objects are compiled too (shown for the compile call
 *    only). Beacon `sp:stadium h.. p.. k.. m.. w.. l.. f..` (same fields as bp:).
 *  - (`lag_travelsplit`, the same hold for EVERY trip, was REMOVED on Dec 6 2026, NIGHT-FIXES-DEC6.md: on the real XS it issued ~100
 *    destination programs right before the cut, so the essential ground chunk's own link queued behind them (cut frame 2.2-2.9 s, not
 *    smaller) and the pill stayed up through that frame: every trip +0.4-3.2 s of pill for nothing.)
 *  - `&lag_stadpre=1` lives in stadiumSit / stadiumCrowd / stadiumFeed (beacon `sp:`); requestStadiumPre() starts it at the map choice.
 * Default (all off): wrapTravel returns the commit unchanged; tick / teleported return at once.
 */
import * as T from 'three';
import {lagOn,lagLevel} from '../lagSwitches';
import {beacon} from '../loadBeacon';
import {areaPillHold} from './areaResidency';
import {noBlockFor} from '../graphics/noBlockPrograms';

export const PREP_SLICE_MS=6,PREP_CAP_MS=1500,AFTER_FRAMES=3,DEST_WARM_R=110,DEST_WARM_CHUNK=4,DEST_WALK_NODES=400,
 /* night-fixes (Dec 6): the settle phase (noblock's own poll + first use, budgeted per slice, like the card's ess wait) */SETTLE_POLLS=4,SETTLE_TOUCH=4,
 SP2_CAP_MS=1200,
 /* roomtex (Dec 6 2026, real XS shift 5: `sp:stadium h1567-1826 p1206-1231 .. l1-l9 e28-35 .. x` every time): stadpre=2 only. The hold's
    frames are behind the pill already, so its slices get SP2_HOLD_SLICE_MS; after the hold SP2_SLICE_MS; the settle polls / first-uses
    SP2_SETTLE programs a slice (was 4 / 4: with ~120 near programs that alone needs ~30 slices = the whole 1.2 s cap); the warm started at
    the tap is CONTINUED after the hold (it was thrown away and the scene walked again from scratch); what is still left at the cut keeps
    settling behind the AFTER_FRAMES frames (` z<left then>`); the names of what was left go out as `sp:left ..`. */
 SP2_HOLD_SLICE_MS=12,SP2_SLICE_MS=10,SP2_SETTLE=8;
/** stadpre=2: the stadium's names prepared wherever they are, and the names that go first (the ground chunks). */
export const SP2_NAMES:readonly string[]=['plaza-flags'],SP2_FIRST=/^island-chunk-/;
const BEACH_DEST=/beach|cay|coral|coast|futsal/i;
/** night-fixes (Dec 6 2026, real XS: no `bp:` line for West Beach station): the Island Line's beach stations go by their station ID
 *  (`station-west` = West Beach, `station-north` = North Beach, `station-cay` = Coral Cay; lib/town/trainTrack.ts TRAIN_STATIONS), which
 *  the name pattern never matched. */
export const BEACH_STATIONS:readonly string[]=['station-west','station-north','station-cay'];
export const stadPreOn=()=>lagOn('stadpre'),beachPreOn=()=>lagOn('beachpre');
/** `&lag_stadpre=` level: 0 off, 1 the crowd prebuild, 2 = 1 + the settled destination hold (lagOn('stadpre') is true for both). */
export function stadPreMode(q?:string):0|1|2{if(!lagOn('stadpre',q))return 0;let s=q;if(s===undefined)try{s=typeof window!=='undefined'&&window.location?window.location.search:'';}catch{s='';}
 try{return (new URLSearchParams(s).get('lag_stadpre')??lagLevel('stadpre',s))==='2'?2:1;}catch{return 1;}}/* roomtex: the XS-class default level */
/** Is this map destination a beach (beachpre)? Exported for tests. */
export function beachDest(to:string){return BEACH_STATIONS.includes(to)||BEACH_DEST.test(to);}
/** roomslice (Dec 6 2026, real XS shift 4): `&lag_beachpre=` level: 0 off, 1 = the beach STATIONS only (West Beach visible worst 586-602
 *  -> 50-95 ms behind a 1.3-2.4 s pill), 2 = the Dec 5 set (stations + the beach pitches / Cay / coast: the futsal pitch only gained
 *  0.4-1.7 s of pill there, its ~560 ms cut frame stayed). */
export function beachPreMode(q?:string):0|1|2{if(!lagOn('beachpre',q))return 0;let s=q;if(s===undefined)try{s=typeof window!=='undefined'&&window.location?window.location.search:'';}catch{s='';}
 try{return (new URLSearchParams(s).get('lag_beachpre')??lagLevel('beachpre',s))==='2'?2:1;}catch{return 1;}}/* roomtex: the XS-class default level */
/** PLAY-SNAGS2 (Dec 7 2026, DARK `&lag_stationpre=1`): the same settled prep for EVERY Island Line station destination (`station-*`:
 *  South, East, the Arcade stop ...), not only the beach ones; beacon tag `tp:` (bp: when beachpre already takes the trip). Exported for tests. */
export function stationPreFor(to:string,q?:string){return to.startsWith('station-')&&lagOn('stationpre',q);}
/** Does beachpre prepare this map trip? =1 stations only, =2 every beach destination. Exported for tests. */
export function beachPreFor(to:string,q?:string){const m=beachPreMode(q);return m===2?beachDest(to):m===1&&BEACH_STATIONS.includes(to);}

type R=T.WebGLRenderer;
type Prog=object;
type WarmOpts={settle?:boolean;names?:readonly string[];first?:RegExp|null;/** roomtex (stadpre=2): settle polls / first uses per slice */polls?:number;touches?:number};
/** The destination warm: objects within DEST_WARM_R of (x, z) whose material has no program yet: their programs issued (renderer.compile:
 *  with KHR_parallel_shader_compile they link in the background; noBlockPrograms' gate waits for them without blocking) and their textures
 *  uploaded (initTexture), a few per step. The list is found by a sliced walk of the scene (DEST_WALK_NODES nodes per check).
 *  night-fixes (Dec 6 2026; only beachpre / stadpre=2 pass `o`): `settle` = then wait, still behind the pill, until every program of the
 *  near materials (new or made earlier but not yet first-used) is COMPLETE and first-used through noblock's settle (SETTLE_POLLS polls +
 *  SETTLE_TOUCH first uses per slice): the essential draws at the cut find them ready instead of blocking (`nb:block essential
 *  island-chunk-..`). `names`: objects issued + settled wherever they are (plaza-flags). `first`: these names go first in the issue and
 *  settle order (the ground chunks), so their links do not queue behind decor. */
export function createDestWarm(renderer:R,scene:T.Scene,camera:T.Camera,x:number,z:number,o:WarmOpts={}){
 const walk:T.Object3D[]=[scene],list:T.Object3D[]=[],texQ:T.Texture[]=[],texSeen=new Set<T.Texture>(),matSeen=new Set<T.Material>(),sp=new T.Sphere();let at=0,items=0,sorted=!o.first;
 const near=new Set<T.Material>(),nearFirst=new Set<T.Material>(),named=new Set<T.Object3D>();let progs:Prog[]|null=null,left=-1;
 const hasProgram=(m:T.Material)=>{try{return !!(renderer.properties.get(m) as {currentProgram?:unknown}).currentProgram;}catch{return true;}};
 const firstOf=(ob:T.Object3D)=>named.has(ob)||!!o.first&&!!ob.name&&o.first.test(ob.name);
 const label=new Map<T.Material,string>();/* roomtex: what an unsettled program belongs to (sp:left) */
 const keep=(ob:T.Object3D,ms0:readonly T.Material[])=>{if(!o.settle)return;for(const m of ms0)if(m){(firstOf(ob)?nearFirst:near).add(m);if(!label.has(m))label.set(m,ob.name||m.name||m.type);}};
 if(o.names)for(const n of o.names){let ob:T.Object3D|undefined;try{ob=scene.getObjectByName(n);}catch{ob=undefined;}
  if(ob)ob.traverse(c=>{const r=c as T.Mesh;if(!(r.isMesh||(c as T.Points).isPoints||(c as T.Line).isLine)||!r.geometry)return;named.add(c);const ms0=Array.isArray(r.material)?r.material:[r.material];
   if(o.settle)for(const m of ms0)if(m){nearFirst.add(m);if(!label.has(m))label.set(m,c.name||n);}if(ms0.some(m=>m&&!hasProgram(m))){for(const m of ms0)if(m)matSeen.add(m);list.push(c);}});}
 /** the programs three made for these materials (every object kind / variant), in priority order */
 const progLabel=new Map<Prog,string>();
 const progsOf=()=>{const out:Prog[]=[],seen=new Set<Prog>();for(const set of [nearFirst,near])for(const m of set){try{const pr=renderer.properties.get(m) as {programs?:Map<unknown,Prog>;currentProgram?:Prog};
   const add=(p:Prog)=>{seen.add(p);out.push(p);progLabel.set(p,label.get(m)??m.type);};
   if(pr.programs)for(const p of pr.programs.values())if(p&&!seen.has(p))add(p);if(pr.currentProgram&&!seen.has(pr.currentProgram))add(pr.currentProgram);}catch{/* none */}}return out;};
 return {
  get items(){return items;},
  /** programs not yet first-used at the last settle step (-1 = not settling / not reached) */
  get left(){return left;},
  /** roomtex: the walk, the issue and the texture uploads are done (only the settle may be left) */
  issued(){return !walk.length&&sorted&&at>=list.length&&!texQ.length;},
  /** roomtex: up to `n` labels (object / material) of the programs not first-used at the last settle step */
  leftNames(n:number):string[]{const nb=noBlockFor(renderer);if(!nb||!progs)return [];const out:string[]=[];for(const p of progs){if(out.length>=n)break;try{if(nb.pendingOf(p)){const l=progLabel.get(p)??'?';if(!out.includes(l))out.push(l);}}catch{/* none */}}return out;},
  /** One step within `ms` (at least a little work); true when done. */
  step(ms:number):boolean{
   const t0=performance.now();
   while(walk.length){for(let n=0;n<DEST_WALK_NODES&&walk.length;n++){const ob=walk.pop()!;const ch=ob.children;for(let i=0;i<ch.length;i++)walk.push(ch[i]);
     const r=ob as T.Mesh;if(!(r.isMesh||(ob as T.Points).isPoints||(ob as T.Line).isLine)||!r.geometry||named.has(ob))continue;
     const ms0=Array.isArray(r.material)?r.material:[r.material];let need=false;for(const m of ms0)if(m&&!matSeen.has(m)&&!hasProgram(m)){matSeen.add(m);need=true;}
     for(const m of ms0)if(m)for(const v of Object.values(m))if(v&&(v as T.Texture).isTexture&&!texSeen.has(v as T.Texture)){texSeen.add(v as T.Texture);texQ.push(v as T.Texture);}
     if(!need&&!o.settle)continue;
     if(r.geometry.boundingSphere===null)try{r.geometry.computeBoundingSphere();}catch{continue;}
     ob.updateWorldMatrix(true,false);sp.copy(r.geometry.boundingSphere!).applyMatrix4(ob.matrixWorld);
     if(!Number.isFinite(sp.radius)||Math.hypot(sp.center.x-x,sp.center.z-z)-sp.radius<DEST_WARM_R){if(need)list.push(ob);keep(ob,ms0);}}
    if(performance.now()-t0>=ms)return false;}
   if(!sorted){sorted=true;const a=list.slice(at).filter(firstOf),b=list.slice(at).filter(ob=>!firstOf(ob));list.length=at;list.push(...a,...b);}
   while(at<list.length&&performance.now()-t0<ms){const chunk=list.slice(at,at+DEST_WARM_CHUNK);at+=chunk.length;for(const ob of chunk){const show=!ob.visible&&firstOf(ob);if(show)ob.visible=true;/* a hidden ground chunk / named object: compile() walks visible objects only */
     try{renderer.compile(ob,camera,scene);items++;}catch{/* a bad object: skip */}finally{if(show)ob.visible=false;}}}
   while(texQ.length&&performance.now()-t0<ms){const t=texQ.shift()!;try{renderer.initTexture(t);}catch{/* not uploadable */}}
   if(at<list.length||texQ.length)return false;
   if(!o.settle)return true;
   if(!progs)progs=progsOf();
   const nb=noBlockFor(renderer);left=nb?nb.settle(progs,o.polls??SETTLE_POLLS,o.touches??SETTLE_TOUCH,Math.max(1,ms-(performance.now()-t0))):0;
   return left===0;
  },
 };
}

type Job={step:(ms:number)=>boolean};
type Trip={to:string;tag:'bp'|'sp'|'tp';cap:number;t0:number;tHold:number;tPrep:number;jobs:Job[];k:number;max:number;commit:()=>void;capped:boolean;after:number;frames:number[];warm:ReturnType<typeof createDestWarm>|null;
 /** roomslice (stadpre=2): the prep started at the map tap; false until the pack hold released the commit (no cut before it) */ready?:boolean;
 /** stadpre=2 early start: the warm options + destination for the second pass after the hold (objects that came with the packs), the
  *  slices + items done during the hold */again?:{x:number;z:number;o:WarmOpts}|null;early?:{k:number;w:number};
 /** roomtex (stadpre=2): programs left at the cut (they keep settling behind the AFTER_FRAMES frames) */tail?:number};
let trip:Trip|null=null,ports:{renderer:R;scene:T.Scene;camera:T.Camera}|null=null,mount=0;
/** Town detaches its renderer on disposal. Discard the old warm jobs and invalidate callbacks
 *  waiting for packs. With no renderer attached, trips still commit on the next tick. */
export function arrivePorts(p:typeof ports){
 if(ports&&!p){mount++;trip=null;lastNow=0;areaPillHold(false);}
 ports=p;
}

/**
 * go() wraps the map trip's commit with this (before the pack hold). Default: returns `commit` unchanged. With beachpre (beach
 * destinations) it returns a commit that starts the prep instead: pill held, jobs a slice per frame (tick), then the real commit (the
 * teleport) when done or after PREP_CAP_MS.
 */
export function wrapTravel(to:string,dest:{x:number;z:number}|null,commit:()=>void):()=>void{
 const bp=beachPreFor(to),sp2=to==='stadium'&&stadPreMode()===2,tp=!bp&&!sp2&&stationPreFor(to);if(!sp2&&!bp&&!tp)return commit;
 const owner=mount,t0=performance.now();areaPillHold(true);
 if(sp2){/* roomslice (Dec 6 2026, real XS shift 4: `sp:stadium h1290-2740 p1202-1227 .. l2/l11/l13 .. x`): the settle started only after
   the pack hold (h), then always hit SP2_CAP_MS: pill 4-6 s. Now it starts AT THE MAP TAP and runs during the hold; the hold's commit
   then runs a short second pass (objects that came with the packs) and the cut, capped SP2_CAP_MS after the hold as before. */
  const o:WarmOpts={settle:true,names:SP2_NAMES,first:SP2_FIRST,polls:SP2_SETTLE,touches:SP2_SETTLE};const warm=dest&&ports?createDestWarm(ports.renderer,ports.scene,ports.camera,dest.x,dest.z,o):null;
  const mine:Trip={to,tag:'sp',cap:SP2_CAP_MS,t0,tHold:t0,tPrep:t0,jobs:warm?[warm]:[],k:0,max:0,commit,capped:false,after:-1,frames:[],warm,ready:false,again:dest&&ports?{x:dest.x,z:dest.z,o}:null};
  trip=mine;
  return ()=>{if(owner!==mount)return;if(trip!==mine){commit();return;}/* replaced by a later trip: as without the switch */
   const now=performance.now();areaPillHold(true);mine.tHold=now;mine.tPrep=now;mine.early={k:mine.k,w:mine.warm?.items??0};mine.k=0;mine.ready=true;};
 }
 return ()=>{if(owner!==mount)return;const now=performance.now();const warm=dest&&ports?createDestWarm(ports.renderer,ports.scene,ports.camera,dest.x,dest.z,sp2?{settle:true,names:SP2_NAMES,first:SP2_FIRST}:{settle:true}):null;
  areaPillHold(true);trip={to,tag:sp2?'sp':tp?'tp':'bp',cap:sp2?SP2_CAP_MS:PREP_CAP_MS,t0,tHold:now,tPrep:now,jobs:warm?[warm]:[],k:0,max:0,commit,capped:false,after:-1,frames:[],warm};};
}
/** Town, once per frame before the travel step (`now` = the frame's rAF time): one slice of the trip's jobs; the commit when they are done
 *  (or capped); then the next frames' lengths (the cut frame first) for the beacon. */
let lastNow=0;
export function arriveTick(now:number){
 const dtMs=lastNow?now-lastNow:0;lastNow=now;const t=trip;if(!t)return;
 if(t.after>=0){t.frames.push(Math.round(dtMs));if(t.tail!==undefined&&t.warm&&t.warm.left>0)try{t.warm.step(PREP_SLICE_MS);}catch{/* settle only */}/* roomtex (stadpre=2): the last few settle behind the pill */if(++t.after>=AFTER_FRAMES)finish(t);return;}
 if(t.ready===false){/* stadpre=2, during the pack hold: slices only (no cut before the hold releases the commit) */if(!t.jobs.length)return;const s0=performance.now();let all=true;
  for(const j of t.jobs){const left=SP2_HOLD_SLICE_MS-(performance.now()-s0);if(left<=0){all=false;break;}let ok=false;try{ok=j.step(left);}catch{ok=true;}if(!ok)all=false;}
  const ms=performance.now()-s0;t.k++;if(ms>t.max)t.max=ms;if(all)t.jobs=[];/* done early: the pass after the hold re-checks */return;}
 if(t.ready===true&&t.again&&ports&&!(t.jobs.length&&t.warm&&!t.warm.issued())){/* the second pass after the hold: new objects (packs) issued, every near program settled again.
   roomtex: only once the warm started at the tap has issued its list (it is continued, not walked again from scratch) */const a=t.again;t.again=null;
  if(t.early&&t.warm)t.early.w=t.warm.items;const w=createDestWarm(ports.renderer,ports.scene,ports.camera,a.x,a.z,a.o);t.warm=w;t.jobs=[w];}
 const s0=performance.now();let done=true;const slice=t.tag==='sp'&&t.ready!==undefined?SP2_SLICE_MS:PREP_SLICE_MS;
 for(const j of t.jobs){const left=slice-(performance.now()-s0);if(left<=0){done=false;break;}let ok=false;try{ok=j.step(left);}catch{ok=true;}if(!ok)done=false;}
 const ms=performance.now()-s0;t.k++;if(ms>t.max)t.max=ms;
 if(!done&&performance.now()-t.tHold<t.cap)return;
 t.capped=!done;t.tPrep=performance.now();t.after=0;
 if(t.ready!==undefined&&t.warm&&t.warm.left>0){t.tail=t.warm.left;const names=t.warm.leftNames(4);if(names.length)beacon(`sp:left ${t.warm.left} ${names.join(',')}`.slice(0,72));}/* roomtex: which programs */
 try{t.commit();}catch{/* Town's own */}
 /* night-fixes (Dec 6): the pill stays up through the AFTER_FRAMES frames after the cut (the arrival's GPU-side first draws, 0.6-1.4 s
    on the XS at West Beach, happen behind it); released in finish() */
}
function finish(t:Trip){
 trip=null;areaPillHold(false);
 beacon(`${t.tag}:${t.to} h${Math.round(t.tHold-t.t0)} p${Math.round(t.tPrep-t.tHold)} k${t.k} m${Math.round(t.max)} w${(t.early?.w??0)+(t.warm?.items??0)} l${t.tail??t.warm?.left??-1}${t.early?` e${t.early.k}`:''} f${t.frames.join(',')}${t.capped?' x':''}${t.tail!==undefined?` z${t.warm?.left??-1}`:''}`.slice(0,72));
}
/** Tests. */
export function arriveResetForTest(){trip=null;ports=null;}
