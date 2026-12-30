import type * as T from 'three';
import {keepCpu} from './geometryCopies';

/**
 * Kick reactions for world props (user request, Oct 3 2026): a lamp post sways and its light pool flickers, a bench jolts,
 * a tree or bush rustles, a sign swings, a fence ripples. One data-driven table (PROP_REACTIONS) and one
 * updater; no per-prop code. Wired from the walking ball's `blocked` callback in components/Town.tsx, next to the tree
 * debris, umbrella and vending reactions.
 *
 * Almost every prop lives inside a merged 50 m "island-chunk" mesh (lib/town/world.ts), so it has no transform of its own.
 * world.ts records each tagged prop's vertex ranges inside those merged position buffers. A hit copies just that range
 * aside, rewrites it every frame while the reaction runs (≤0.9 s) and uploads only that range (addUpdateRange), then copies
 * the originals back bit for bit. Normals are left alone: the angles are a few degrees. Shadows come from the separate
 * static shadow batches and stay still.
 *
 * Heat: idle = one counter check per frame. No allocation per hit or per frame (slot buffers are made once, on the first
 * hit, sized to the largest registered prop). At most MAX_ACTIVE props animate at once; a further hit still plays its sound.
 * Reduced motion (kick audit, Nov 13 2026): the gentle version, REDUCED_GAIN of the amplitude, no leaf shimmer and no flicker; the
 * sound plays as usual. Switching to reduced motion mid-reaction still restores a full-strength reaction at once.
 */

export type PropReactionKind='lamp'|'pole'|'signal'|'flag'|'sign'|'bench'|'table'|'tree'|'palm'|'bush'|'planter'|'fence'|'net'|'goal'|'post'|'bike'|'crate'|'bollard'|'lifebuoy'|'stall'|'gashapon';
/** Soft one-shot sounds already in lib/audio/islandSound.ts ('fi2-job-cue'). */
export type PropReactionCue='clank'|'thunk'|'rustle'|'spring'|'tap'|'thud'|'stall'|'rattle';

export type PropReactionStyle={
 /** Rigid tilt about the base, radians at full strength (a pole sways, a sign swings, a bench rocks). */
 tilt:number;
 /** Height-weighted (h²) sideways shake at the top, metres (a canopy rustles while the trunk stays put). */
 shake:number;
 /** Position-varying leaf shimmer, metres (needs `shake`-like foliage). */
 rustle:number;
 /** Rigid slide along the ball's path, metres (a bench jolts). */
 jolt:number;
 /** Rigid vertical bob, metres (unused by current rows; buoys and boats have no ball collider). */
 bob:number;
 /** Oscillation frequency, Hz. */
 freq:number;
 /** Exponential damping, 1/s. */
 damping:number;
 /** Total length, s; motion fades to exactly zero by then and the originals are restored. */
 duration:number;
 /** Ripple radius, metres: only vertices near the hit move (a long fence). 0 = the whole prop. */
 radius:number;
 /** Per-prop cooldown, s (repeat hits never stack). */
 cooldown:number;
 /** Horizontal ball speed needed, m/s (a gentle roll into a bench does nothing). */
 minSpeed:number;
 cue:PropReactionCue;
 /** Brief stutter of the prop's night light pool, if it has one. */
 flicker?:boolean;
 /** Pinned at the base: displacement grows with height (a net billows, its pegs and post feet stay put). */
 anchor?:boolean;
 /** Owner Nov 27 2026 (shot 218, a ball into a boardwalk rope fence: "the poles come up"): a long prop's rigid tilt about the
  *  bottom centre of its WHOLE bounds lifted posts metres along it out of the deck (y = base - along x tilt). Planted: every vertex
  *  leans about the ground right under it (posts stay in the deck, their tops sway a few degrees), and the sway travels out from
  *  the hit along the fence (`wave` rad/m of phase lag) so the rope / rails ripple like a twanged line, with a small sag. */
 planted?:boolean;wave?:number;
 /** Planted: the rope sag at full lean, metres (default .06, the fences); 0 = none (a bench, a board: nothing dips). */
 sag?:number;
 /** Ease-in, s: the motion grows from zero over this long (a heavy bench never snaps to its peak in one frame). */
 rise?:number;
 /** Share of the height (0..1) below which nothing moves (a pot's body and a bed's frame stay still, only the plants rustle). */
 still?:number;
 /** kick-react3: a small dust / leaf puff at the foot on a hit (Town.tsx, the fence's landingDust puff), for items whose own motion is
  *  too small to read at the game's camera (heavy furniture, racks, bollards, pots, beds, hedges, an occupied seat). */
 puff?:boolean;
};

const S=(o:Partial<PropReactionStyle>&Pick<PropReactionStyle,'freq'|'duration'|'cue'>):PropReactionStyle=>({tilt:0,shake:0,rustle:0,jolt:0,bob:0,damping:4,radius:0,cooldown:1.2,minSpeed:4,...o});
/** One row per prop type. Amplitudes are at full strength (a hard shot); a soft touch scales them down to ~40%. */
export const PROP_REACTIONS:Record<PropReactionKind,PropReactionStyle>={
 // Kick audit (Nov 13 2026, owner: "lamps and street lights need to react"): tall poles also get a little height-weighted `shake`
 // across the ball's path, so the lamp head / signal heads swing a touch on top of the pole's sway.
 lamp:    S({tilt:.14,shake:.07,freq:2.4,damping:3.4,duration:.85,cue:'clank',flicker:true}),
 pole:    S({tilt:.11,shake:.05,freq:2.8,damping:3.8,duration:.75,cue:'clank'}),
 signal:  S({tilt:.055,shake:.08,freq:1.9,damping:3.4,duration:.85,cue:'clank'}),
 flag:    S({tilt:.27,freq:2.2,damping:3,duration:.9,cue:'spring',minSpeed:2}),
 sign:    S({tilt:.14,freq:2.6,damping:3.4,duration:.8,cue:'spring'}),
 bench:   S({tilt:.12,jolt:.18,freq:5.5,damping:6.5,duration:.55,cue:'thunk'}),
 table:   S({tilt:.1,jolt:.12,freq:6,damping:6.5,duration:.55,cue:'thunk'}),
 tree:    S({shake:1.25,rustle:.2,freq:3.4,damping:3.6,duration:.9,cue:'rustle',minSpeed:1.2}),
 palm:    S({shake:1.05,rustle:.18,freq:2.2,damping:3,duration:.95,cue:'rustle',minSpeed:1.2}),
 bush:    S({shake:.32,rustle:.12,freq:5,damping:5.5,duration:.6,cue:'rustle',minSpeed:1.2}),
 planter: S({shake:.26,rustle:.1,freq:5,damping:5.5,duration:.6,cue:'rustle',minSpeed:1.2}),
 fence:   S({tilt:.09,freq:5,damping:4.5,duration:.8,radius:2.6,cue:'tap',planted:true,wave:2.2}),
 net:     S({anchor:true,jolt:.4,freq:4,damping:5,duration:.7,radius:1.4,cue:'tap',minSpeed:2}),
 goal:    S({anchor:true,jolt:.42,freq:4.5,damping:5,duration:.7,radius:1.3,cue:'clank',minSpeed:2,cooldown:.6}),
 post:    S({tilt:.08,jolt:.055,freq:6,damping:6.5,duration:.5,cue:'tap'}),
 bike:    S({tilt:.18,jolt:.06,freq:6.5,damping:6,duration:.55,cue:'tap'}),
 crate:   S({tilt:.09,jolt:.11,freq:6,damping:6.5,duration:.5,cue:'thud'}),
 // East Pier kerb props (colliders added Oct 3 2026): iron bollards shiver, lifebuoy stands sway with the ring swinging.
 bollard: S({tilt:.06,jolt:.05,freq:9,damping:8,duration:.4,cue:'clank'}),
 lifebuoy:S({tilt:.12,shake:.12,freq:2.6,damping:3.4,duration:.8,cue:'tap'}),
 // Rosa's fish stall (user Oct 15 2026: "add animation when kicking the ball against the fish stall"; lib/town/farmersMarket.ts):
 // the awning, fascia, signs and hanging fish wobble for ~1 s (height-weighted, so the counter and posts' feet stay put), the fish
 // and produce jiggle (rustle), wooden thunk + wet slap ('stall' cue). The fishing world's "we buy" sign and fish crate join
 // the same reaction through attach() (components/Town.tsx), so the whole stall moves as one.
 stall:   S({shake:.3,rustle:.07,tilt:.02,freq:3.3,damping:3.4,duration:1,cue:'stall',cooldown:.6,minSpeed:2}),
 // Kick audit (Nov 13 2026, owner: "when kicking the gashapon machine, it should shake"): the whole machine shudders (a small
 // tilt and slide), the globe on top shakes more (height-weighted), and the capsules inside rattle (the position-keyed jiggle),
 // with a plastic capsule rattle ('rattle'). The machines are in the merged chunks (world.ts gashaponRuns).
 gashapon:S({tilt:.035,jolt:.035,shake:.09,rustle:.05,freq:7.5,damping:5,duration:.7,cue:'rattle',cooldown:.6,minSpeed:2}),
};
/** Reduced motion: the amplitude of the gentle version. */
export const REDUCED_GAIN=.3;

/**
 * Kick-react round 2 (Dec 6 2026; the independent slow-motion audit, _recovery-nov20/kick-audit/AUDIT.md: "half the kinds too strong or
 * wrong"). The comic dressing's props (spec.dress) do NOT use the island rows as they are: each gets its own row, sized to the item
 * (dressStyle). The island's own props (trees, lamps, benches ... the owner likes) keep PROP_REACTIONS untouched.
 * - Lean rule: a rigid lean's top moves at most DRESS_LEAN_TOP of the item's height or DRESS_LEAN_MAX, whichever is smaller.
 * - Planted lean (heavy furniture, racks, bollards, big boards, flags): every vertex leans about the ground right under it, so no foot
 *   ever leaves the ground and the lean has no pivot to get wrong (the matchday flag pivoted 1.4 m off its pole); no sag; ease-in.
 * - Benches and tables never slide (a seated townsperson is never left behind); bins / crates slide a third of before; bollards only shiver.
 * - Short wide greenery (flower beds, pots, hedges): the sway is at most 8 % of the height; beds and pots keep their body still.
 */
export const DRESS_LEAN_TOP=.08,DRESS_LEAN_MAX=.5;
// kick-react3 (audit 2: the heavy kinds were invisible at the game's camera, 0.2-2.4 px): the ease-in is .04 s (was .09, which cut every
// peak to ~53 % of its tilt), every heavy tilt is at the 8 % cap, and each of these items puffs a little dust at its foot on a hit.
const HEAVY={planted:true,sag:0,wave:0,rise:.04,freq:4.2,damping:5.5,duration:.6,puff:true} as const;
export const DRESS_REACTIONS:Partial<Record<PropReactionKind,Partial<PropReactionStyle>>>={
 bench:  {...HEAVY,tilt:.08,jolt:0},
 table:  {...HEAVY,tilt:.08,jolt:0},
 crate:  {...HEAVY,tilt:.08,jolt:.035},
 bike:   {...HEAVY,tilt:.08,jolt:0},
 bollard:{...HEAVY,tilt:.05,jolt:0,damping:7,duration:.45},// the heavy 4.2 Hz (its old 8 Hz shiver peaked inside the .04 s ease-in: a snap)
 flag:   {planted:true,sag:0,wave:0,rise:.06},
 planter:{still:.45,puff:true},
};
/** Short wide greenery (beds, pots, hedges): the plants' sway is at most this share of the height (kick-react3: 12 %, was 8 %). */
export const DRESS_GREEN_TOP=.12;
/** kick-react3 visibility floor: a dress prop whose estimated top travel is under this (m; ~5 px at the default walk camera, where 0.1 m
 *  is ~2.5 px) also gets the foot puff, so every reacting kind reads at the game's distance (audit 2: < 2 px is invisible). */
export const DRESS_VISIBLE_TOP=.2;
/** Kinds whose rigid lean follows the lean rule (the audit's failing kinds; lamps, poles, posts, life rings, stalls passed as they are).
 *  A small sign (<= BIG_BOARD) is exempt (kick-react3: capped it lost 43 % of the swing that passed the first audit). */
const LEAN_CAPPED:ReadonlySet<PropReactionKind>=new Set(['flag','sign','bench','table','crate','bike','bollard']);
/** A big board: taller than 3 m or wider than 2 m (its lean is halved and planted). */
export const BIG_BOARD={h:3,w:2} as const;
/** kick-react3 (audit 2: Margit's island bench slid 13 cm out from under her): a seat with a townsperson on it (pose bench / sit / lie)
 *  never slides or bobs, leans planted (no foot leaves the ground) and at most SEAT_TILT, so the seat moves about a centimetre under the
 *  sitter; the dust puff and the sound carry the hit. Kinds that can hold a sitter: */
export const SEAT_KINDS:ReadonlySet<PropReactionKind>=new Set(['bench','table','crate']);
export const SEAT_TILT=.04;
export function seatedStyle(st:PropReactionStyle):PropReactionStyle{return {...st,planted:true,sag:0,wave:0,jolt:0,bob:0,tilt:Math.min(st.tilt,SEAT_TILT),rise:Math.min(st.rise??.04,.04),puff:true};}
/** The row a comic dressing prop plays: its kind's row resized to the item (h = height, w = widest horizontal extent, metres). */
export function dressStyle(kind:PropReactionKind,h:number,w:number,cue?:PropReactionCue):PropReactionStyle{
 const st:PropReactionStyle={...PROP_REACTIONS[kind],...DRESS_REACTIONS[kind]};
 if(kind==='sign'&&(h>BIG_BOARD.h||w>BIG_BOARD.w))Object.assign(st,{tilt:st.tilt/2,planted:true,sag:0,wave:0,rise:.06});
 if(LEAN_CAPPED.has(kind)&&!(kind==='sign'&&h<=BIG_BOARD.h&&w<=BIG_BOARD.w))st.tilt=Math.min(st.tilt,DRESS_LEAN_TOP,DRESS_LEAN_MAX/Math.max(h,.3));
 if(kind==='planter'||kind==='bush'&&w>1.5*h){st.shake=Math.min(st.shake,DRESS_GREEN_TOP*h);st.rustle=Math.min(st.rustle,.045*h);st.puff=true;}
 // independent audit 3, note 3: a crate taller than 1.5 m (bug hotel) does not slide (its 2.5 cm slide was invisible, < 1 px)
 if(kind==='crate'&&h>1.5)st.jolt=0;
 // estimated top travel at the first peak (env ~.72 there): rigid / planted lean + top shake + slide + rustle; a ripple moves part of it
 const est=.72*(st.tilt*h+st.shake+Math.abs(st.jolt)*(st.anchor?.2:1)+st.rustle*h)*(st.radius>0?.6:1);
 if(est<DRESS_VISIBLE_TOP)st.puff=true;
 if(cue)st.cue=cue;
 return st;
}

/** Builders wrap a prop's meshes in this so world.ts can find them after batching (identity when absent). */
export type PropTagger=<R>(kind:PropReactionKind,build:()=>R,/** its own sound (the dress tagger only) */cue?:PropReactionCue)=>R;
export const untaggedProp:PropTagger=(_kind,build)=>build();

/** A run of vertices of one prop inside a (merged) position buffer, in that buffer's coordinate space. */
export type PropPart={attribute:T.BufferAttribute;start:number;count:number;
 /** Motion scale for this part (a goal's net billows, its frame barely shivers). Default 1. */
 gain?:number;
 /** This run's own corners at rest, once its piece's array has left the page (thin). */
 rest?:RestRun|Float32Array};
/** A run's own corners at rest in 6 bytes each instead of 12 (Dec 29 2026, lane SLIM: 1,821 runs, 4.6 MB): whole steps of 1/1024 m, the packs' own grid, from
 *  the run's first corner. The same corners back, bit for bit; a run off the grid or with a corner over 32 m from the first stays as it is. */
export type RestRun={m:readonly number[];d:Int16Array};
export function packRest(a:Float32Array,from:number,to:number):RestRun|Float32Array{const r=a.slice(from,to),m=[0,1,2].map(k=>r[k]*1024),d=new Int16Array(r.length);
 for(let i=0;i<r.length;i++){const q=r[i]*1024-m[i%3];d[i]=q;if(d[i]!==q||Object.is(r[i],-0))return r;}return {m,d};}
export function readRest(r:RestRun|Float32Array,out:Float32Array,at:number){if(r instanceof Float32Array)out.set(r,at);else for(let i=0;i<r.d.length;i++)out[at+i]=(r.m[i%3]+r.d[i])/1024;}
export type PropSpec={
 kind:PropReactionKind;parts:PropPart[];
 /** A comic dressing kit (lib/town/dressReact.ts, Dec 6 2026); its row comes after the island's own. It plays dressStyle(). */
 dress?:true;
 /** Its own sound instead of the row's (a metal bin or bike rack: 'clank'). */
 cue?:PropReactionCue;
 /** Bounds in the hit space (world), used to find which prop a ball touched. */
 min:{x:number;y:number;z:number};max:{x:number;y:number;z:number};
 /** Base of the prop in its buffer space (default: bottom centre of the bounds). */
 pivot?:{x:number;y:number;z:number};
 /** Hit point → buffer space offset, for buffers that are not in world space (default 0). */
 offset?:{x:number;y:number;z:number};
 /** The prop's light pool instance, for `flicker`. Only its x/z scale is touched. */
 light?:{mesh:T.InstancedMesh;index:number};
};

/** Where a world-space point of a reacting prop is this frame (its rigid motion: tilt, height-weighted shake, jolt, bob). */
export type PropMove=(x:number,y:number,z:number,out:{x:number;y:number;z:number})=>void;
/** Something that is not in the prop's vertex runs but hangs on it (the traffic lamps on a signal head): called with the
 *  frame's motion while the prop reacts, then once with null when it is back at rest. */
export type PropFollower=(move:PropMove|null)=>void;
/** Animated props at once; more hits still make their sound. */
export const MAX_ACTIVE=4;
/** Larger props (no current prop comes close) still sound but never animate. */
export const MAX_PROP_VERTICES=8000;
const MAX_PARTS=16,PAD=.35,CELL=8;

/**
 * kick-react3 (Dec 6 2026, the dress props' memory job: keeping their chunks' CPU position arrays cost +4.8 MiB on phones): a comic
 * dressing prop's buffers are NOT kept. When its run's array has been freed, a hit reads just that run back from the GPU buffer (one
 * getBufferSubData per part, once per hit) into the slot's rest copy, each frame writes the moved run straight to the GPU buffer
 * (bufferSubData of the range) and the restore writes the rest copy back, bit for bit.
 *
 * Own corners (Dec 27 2026, lane PLAY): the island's own props held the positions of every piece they stand in in the page (17.9 MB for the
 * whole island) though only their own corners (3.4 MB) are ever read. `thin` takes those out and lets the piece's array go; a hit starts from them
 * (no readback, so nothing waits for the chip) and writes the same ranges to the buffer as before. The capsule machines' pieces stay whole.
 */
export type PropGpuAccess={
 read(a:object,first:number,dst:Float32Array,dstOffset:number,n:number):boolean;
 write(a:object,first:number,src:Float32Array,srcOffset:number,n:number):boolean;
 /** this attribute's CPU array is gone (geometryCopies isFreed) */
 freed(a:object):boolean;
 /** let this uploaded attribute's CPU array go now; the bytes freed, 0 = it is not on the chip yet (geometryCopies freeUploadedAttribute) */
 drop?(a:object):number;
};
export function createPropReactions(specs:readonly PropSpec[],opts:{gpu?:PropGpuAccess|null}={}){
 const gpu=opts.gpu??null;
 // Geometry freeing (lib/graphics/geometryCopies.ts): a reaction copies its vertex runs aside and rewrites them in the merged chunk
 // buffers (and the gashapon hide / show, which shares these runs, folds them), so those position buffers keep their CPU copy; a
 // dress prop's do not when GPU access is given (a buffer it shares with an island prop is kept by that prop).
 for(const s of specs)if(!(s.dress&&gpu))for(const p of s.parts)keepCpu(p.attribute as T.BufferAttribute);
 const props=specs.map(s=>{
  const verts=s.parts.reduce((n,p)=>n+p.count,0),off=s.offset??{x:0,y:0,z:0};
  const pivot=s.pivot??{x:(s.min.x+s.max.x)/2-off.x,y:s.min.y-off.y,z:(s.min.z+s.max.z)/2-off.z};
  const style=s.dress?dressStyle(s.kind,s.max.y-s.min.y,Math.max(s.max.x-s.min.x,s.max.z-s.min.z),s.cue):PROP_REACTIONS[s.kind];
  return {...s,followers:null as PropFollower[]|null,style,seated:false,off,pivot,height:Math.max(.3,s.max.y-s.min.y),verts,animatable:verts>0&&verts<=MAX_PROP_VERTICES&&s.parts.length<=MAX_PARTS,readyAt:-Infinity,slot:-1};
 });
 // Coarse grid over the props' bounds; only read on an actual ball collision.
 const grid=new Map<number,number[]>(),key=(cx:number,cz:number)=>(cx+2048)*4096+(cz+2048);
 props.forEach((p,i)=>{for(let cx=Math.floor((p.min.x-PAD)/CELL);cx<=Math.floor((p.max.x+PAD)/CELL);cx++)for(let cz=Math.floor((p.min.z-PAD)/CELL);cz<=Math.floor((p.max.z+PAD)/CELL);cz++){const k=key(cx,cz);const list=grid.get(k);if(list)list.push(i);else grid.set(k,[i]);}});
 let capacity=props.reduce((n,p)=>p.animatable?Math.max(n,p.verts):n,0);
 type Slot={prop:number;age:number;strength:number;gentle:boolean;ux:number;uz:number;hx:number;hz:number;orig:Float32Array|null;lo:Int32Array;hi:Int32Array;light0:number;light2:number;
  /** kick-react3: 1 = this part moves on the GPU buffer (its CPU array is gone) */gpu:Uint8Array};
 const slots:Slot[]=Array.from({length:MAX_ACTIVE},()=>({prop:-1,age:0,strength:0,gentle:false,ux:0,uz:1,hx:0,hz:0,orig:null,lo:new Int32Array(MAX_PARTS),hi:new Int32Array(MAX_PARTS),light0:1,light2:1,gpu:new Uint8Array(MAX_PARTS)}));
 // GPU path: one shared scratch run (moved vertices of one part, uploaded at once), made on the first GPU hit
 let work:Float32Array|null=null;
 let clock=0,active=0,lastStart:{kind:PropReactionKind;x:number;y:number;z:number;dress:boolean;puff:boolean;/** the prop's height, m (audit 3: a pot's puff is smaller) */h:number}|null=null;
 const stats={hits:0,started:0,reducedHits:0,dropped:0,idleUpdates:0,activeUpdates:0,vertexWrites:0,uploads:0,
  /** kick-react3: GPU readbacks (one per part per hit), their total / worst time (ms), GPU writes, hits dropped for no buffer */
  readbacks:0,readbackMs:0,readbackMaxMs:0,gpuWrites:0,gpuMissing:0,
  /** thin: pieces whose array has gone, bytes that went, bytes of own corners kept */
  thinned:0,thinnedBytes:0,ownBytes:0,
  /** stall-freeze (Dec 20 2026): reactions stopped by an error (the prop then plays its sound only), hits refused because a CPU run
   *  no longer fits its array (freed geometry) */
  errors:0,unfit:0};
 let errLogged=false;
 /** The part's run lies inside its attribute's CPU array (a freed array is empty: lib/graphics/geometryCopies.ts). */
 const fits=(part:PropPart)=>((part.attribute.array as Float32Array|undefined)?.length??0)>=(part.start+part.count)*3;
 let gpuWarmed=false;const warmRun=new Float32Array(3);
 const partOnGpu=(p:{dress?:true},q:PropPart)=>!!gpu&&(!!q.rest||!!p.dress&&gpu.freed(q.attribute));
 /** Its piece is in the scene (area-load gives pieces back: the count is 0 then and the buffer gone, so nothing may be written to it). */
 const there=(q:PropPart)=>q.attribute.count>=q.start+q.count;
 const onGpu=(p:{dress?:true;parts:PropPart[]})=>p.parts.some(q=>partOnGpu(p,q));
 let owners:Map<object,PropPart[]>|null=null;
 /**
  * `list`: positions of pieces that are kept in the page only for these props' sake. Takes the own corners of the things that can move out of each
  * and lets the array go. One that is not on the chip yet is left as it was; one that came again (area-load) only goes again: the bake's corners
  * are the same each time. Returns the bytes freed.
  */
 function thin(list:readonly PropPart['attribute'][]){
  if(!gpu?.drop)return 0;let bytes=0;
  if(!owners){owners=new Map();for(const p of props)if(p.animatable)for(const q of p.parts){const l=owners.get(q.attribute);if(l)l.push(q);else owners.set(q.attribute,[q]);}}
  for(const a of list){
   if(active>0&&slots.some(s=>s.prop>=0&&props[s.prop].parts.some(q=>q.attribute===a)))continue;
   if(gpu.freed(a)){bytes+=gpu.drop(a);continue;}
   const all=a.array as Float32Array,n=gpu.drop(a);if(!n)continue;
   bytes+=n;stats.thinned++;for(const q of owners.get(a)??[]){q.rest=packRest(all,q.start*3,(q.start+q.count)*3);stats.ownBytes+=(q.rest instanceof Float32Array?q.rest:q.rest.d).byteLength;}}
  stats.thinnedBytes+=bytes;return bytes;}

 /** Which prop (index) a ball at (x,y,z) is touching, or -1: inside its padded bounds, nearest base wins. */
 function find(x:number,y:number,z:number){
  const list=grid.get(key(Math.floor(x/CELL),Math.floor(z/CELL)));if(!list)return -1;
  let best=-1,bestD=Infinity;
  for(const i of list){const p=props[i];
   if(x<p.min.x-PAD||x>p.max.x+PAD||z<p.min.z-PAD||z>p.max.z+PAD||y<p.min.y-.3||y>p.max.y+.3)continue;
   const d=(x-p.pivot.x-p.off.x)**2+(z-p.pivot.z-p.off.z)**2;if(d<bestD){bestD=d;best=i;}}
  return best;
 }
 function restore(s:Slot){
  const p=props[s.prop];let o=0;
  // stall-freeze: the slot is released even when a write throws (a slot that throws every frame froze the 3D view), and a CPU run
  // that no longer fits its array is skipped rather than thrown on.
  try{
   for(let k=0;k<p.parts.length;k++){const part=p.parts[k],a=part.attribute;
    if(s.gpu[k]){if(there(part)){gpu!.write(a,part.start*3,s.orig!,o,part.count*3);stats.gpuWrites++;}}
    else if(fits(part)){(a.array as Float32Array).set(s.orig!.subarray(o,o+part.count*3),part.start*3);upload(part,0,part.count);}
    o+=part.count*3;}
   if(p.light&&p.style.flicker){const m=p.light.mesh.instanceMatrix.array,b=p.light.index*16;m[b]=s.light0;m[b+10]=s.light2;p.light.mesh.instanceMatrix.addUpdateRange(b,16);p.light.mesh.instanceMatrix.needsUpdate=true;}
   if(p.followers)for(const f of p.followers)f(null);
  }finally{p.slot=-1;s.prop=-1;active--;}
 }
 /** stall-freeze: an error in prop i's reaction never reaches the frame loop: its slot is released (originals put back where they
  *  fit), the prop plays its sound only for the rest of the session, counted in stats.errors, logged once. */
 function fail(i:number,e:unknown){
  const p=props[i];stats.errors++;if(!p)return;p.animatable=false;
  if(p.slot>=0){const s=slots[p.slot];if(s.prop===i){try{restore(s);}catch{/* released in restore's finally */}}else p.slot=-1;}
  if(!errLogged){errLogged=true;console.warn('[propReactions] a prop stopped reacting (sound only from now on):',p.kind,i,e);}
 }
 // The motion of the slot being updated, for followers (set just before they are called; no allocation per frame).
 let mTheta=0,mShake=0,mA=0,mB=0,mJolt=0,mBob=0,mUx=0,mUz=1,mPx=0,mPy=0,mPz=0,mInvH=1,mOx=0,mOy=0,mOz=0;
 const move:PropMove=(wx,wy,wz,out)=>{const ox=wx-mOx,oy=wy-mOy,oz=wz-mOz,rx=ox-mPx,ry=oy-mPy,rz=oz-mPz;let h=ry*mInvH;h=h<0?0:h>1.25?1.25:h;
  const c=1-mTheta*mTheta*.5,along=rx*mUx+rz*mUz,moved=along*c+ry*mTheta-along,sh=mShake*h*h;
  out.x=ox+moved*mUx+sh*(mUx*mA-mUz*mB)+mJolt*mUx+mOx;out.y=mPy+ry*c-along*mTheta+mBob+mOy;out.z=oz+moved*mUz+sh*(mUz*mA+mUx*mB)+mJolt*mUz+mOz;};
 function upload(part:PropPart,lo:number,hi:number){
  if(hi<=lo)return;const a=part.attribute;
  if(typeof a.addUpdateRange==='function')a.addUpdateRange((part.start+lo)*3,(hi-lo)*3);
  a.needsUpdate=true;stats.uploads++;
 }

 /**
  * A ball moving at (vx,vz) hit something at (x,y,z). Returns the sound cue to play, or null (no prop there, too soft, or
  * cooling down). Starts the reaction (the gentle version when `reduced`).
  */
 function hit(x:number,y:number,z:number,vx:number,vz:number,reduced=false):PropReactionCue|null{
  const i=find(x,y,z);if(i<0)return null;
  try{return start(i,x,y,z,vx,vz,reduced);}catch(e){fail(i,e);return props[i].style.cue;}
 }
 function start(i:number,x:number,y:number,z:number,vx:number,vz:number,reduced:boolean):PropReactionCue|null{
  const p=props[i],style=p.style,speed=Math.hypot(vx,vz);
  if(!(speed>=style.minSpeed)||clock<p.readyAt)return null;
  p.readyAt=clock+style.cooldown;stats.hits++;
  if(reduced)stats.reducedHits++;
  if(!p.animatable){stats.dropped++;return style.cue;}
  let s=p.slot>=0?slots[p.slot]:undefined;
  if(!s){const free=slots.findIndex(s=>s.prop<0);if(free<0){stats.dropped++;return style.cue;}
   let o=0,g=false,cpu=true,here=true;s=slots[free];
   for(let k=0;k<p.parts.length;k++){const q=p.parts[k];if(s.gpu[k]=partOnGpu(p,q)?1:0){g=true;if(!there(q))here=false;}else if(!fits(q))cpu=false;}
   // stall-freeze: a CPU run whose array was freed cannot be copied, moved or put back: the sound only, for the session
   if(!cpu){p.animatable=false;stats.unfit++;stats.dropped++;return style.cue;}
   if(!here){stats.gpuMissing++;stats.dropped++;return style.cue;}// the piece is not in the scene: the sound only
   s.orig??=new Float32Array(capacity*3);
   const t0=g?performance.now():0,r0=stats.readbacks;
   for(let k=0;k<p.parts.length;k++){const part=p.parts[k],n=part.count*3;
    if(part.rest)readRest(part.rest,s.orig,o);
    else if(s.gpu[k]){// kick-react3: the rest copy comes back from the GPU buffer (once per hit), straight into the slot's buffer
     if(!gpu!.read(part.attribute,part.start*3,s.orig,o,n)){stats.gpuMissing++;stats.dropped++;return style.cue;}stats.readbacks++;}// no live buffer: the sound only
    else s.orig.set((part.attribute.array as Float32Array).subarray(part.start*3,part.start*3+n),o);
    o+=n;}
   if(stats.readbacks>r0){const ms=performance.now()-t0;stats.readbackMs+=ms;if(ms>stats.readbackMaxMs)stats.readbackMaxMs=ms;}
   if(g)work??=new Float32Array(capacity*3);
   s.prop=i;p.slot=free;active++;
   if(p.light&&style.flicker){const m=p.light.mesh.instanceMatrix.array,b=p.light.index*16;s.light0=m[b];s.light2=m[b+10];}
  }
  const l=speed||1;s.ux=vx/l;s.uz=vz/l;s.age=0;s.gentle=reduced;s.strength=Math.min(1,Math.max(.4,speed/28))*(reduced?REDUCED_GAIN:1);
  s.hx=x-p.off.x;s.hz=z-p.off.z;
  // Only the vertices a ripple can reach are rewritten and uploaded.
  let o=0;for(let k=0;k<p.parts.length;k++){const part=p.parts[k];let lo=0,hi=part.count;
   if(style.radius>0){const r2=(style.radius*1.6)**2;lo=part.count;hi=0;
    for(let v=0;v<part.count;v++){const j=o+v*3,dx=s.orig![j]-s.hx,dz=s.orig![j+2]-s.hz;if(dx*dx+dz*dz<r2){if(v<lo)lo=v;hi=v+1;}}}
   s.lo[k]=lo;s.hi[k]=hi;o+=part.count*3;}
  stats.started++;lastStart={kind:p.kind,x,y,z,dress:!!p.dress,puff:!!style.puff,h:p.height};return style.cue;
 }

 function update(dt:number,reduced=false){
  clock+=dt;
  if(active===0){stats.idleUpdates++;return;}
  stats.activeUpdates++;
  for(const s of slots){if(s.prop<0)continue;const i=s.prop;try{step(s,dt,reduced);}catch(e){fail(i,e);}}
 }
 function step(s:Slot,dt:number,reduced:boolean){{const p=props[s.prop],st=p.style;
   s.age+=dt;
   if(s.age>=st.duration||reduced&&!s.gentle){restore(s);return;}
   if(dt<=0)return;
   const t=s.age,phase=t*st.freq*Math.PI*2,fadeStart=st.duration*.65;
   const fade=t<fadeStart?1:1-(t-fadeStart)/(st.duration-fadeStart);
   let env=s.strength*Math.exp(-st.damping*t)*fade*fade;const osc=Math.sin(phase);
   if(st.rise&&t<st.rise){const u=t/st.rise;env*=u*u*(3-2*u);}
   const theta=st.tilt*env*osc,shakeA=st.shake*env,sA=osc,sB=.45*Math.sin(phase*1.63+1.1),rustleA=s.gentle?0:st.rustle*env,rs=Math.sin(phase*2.3),rc=Math.cos(phase*2.3);
   const jolt=st.jolt*env*osc,bob=st.bob*env*Math.sin(phase+.6),ux=s.ux,uz=s.uz,px=p.pivot.x,py=p.pivot.y,pz=p.pivot.z,invH=1/p.height;
   const invR2=st.radius>0?1/(st.radius*st.radius):0,orig=s.orig!,anchor=!!st.anchor,exp=Math.exp,planted=!!st.planted,wave=st.wave??0,amp=st.tilt*env,sag=st.sag??.06,still=st.still??0;
   let o=0;
   for(let k=0;k<p.parts.length;k++){const part=p.parts[k],lo=s.lo[k],hi=s.hi[k],onG=!!s.gpu[k];
    // CPU path: the merged array itself; GPU path: the scratch run (index from 0 = this part's vertex lo), then one range write
    const arr=onG?work!:part.attribute.array as Float32Array;
    const gain=part.gain??1;
    for(let v=lo,out=onG?0:(part.start+lo)*3;v<hi;v++,out+=3){const j=o+v*3,ox=orig[j],oy=orig[j+1],oz=orig[j+2];
     const rx=ox-px,ry=oy-py,rz=oz-pz;let h=ry*invH;h=h<0?0:h>1.25?1.25:h;
     let w=gain;if(invR2){const dx=ox-s.hx,dz=oz-s.hz;w*=exp(-(dx*dx+dz*dz)*invR2);}
     if(anchor)w*=h<.6?h/.6:1;
     if(still){const hs=(h-still)/(1-still);w*=hs<0?0:hs;}
     // Rigid small-angle tilt about the base, toward the ball's travel.
     let x:number,y:number,z:number;
     if(planted){// lean about the ground under this vertex; the phase lags with distance from the hit (a travelling ripple)
      const dx=ox-s.hx,dz=oz-s.hz,d=Math.sqrt(dx*dx+dz*dz),th=amp*w*Math.sin(phase-d*wave),hy=ry<0?0:ry;
      x=ox+hy*th*ux;z=oz+hy*th*uz;y=oy-hy*th*th*.5-sag*Math.abs(th)/(st.tilt||1)*w*(hy>.3?1:hy/.3);}
     else{const th=theta*w,c=1-th*th*.5,along=rx*ux+rz*uz,moved=along*c+ry*th-along;
     x=ox+moved*ux;y=py+ry*c-along*th;z=oz+moved*uz;}
     if(shakeA){const sh=shakeA*h*h*w;x+=sh*(ux*sA-uz*sB);z+=sh*(uz*sA+ux*sB);}
     // Leaf shimmer: a position-keyed triangle wave mixed by one sin/cos pair per frame (no trig per vertex; duplicated
     // corners of non-indexed geometry get the same offset, so faces never tear).
     if(rustleA){let q=ox*.93+oz*1.17+oy*.41;q-=q|0;if(q<0)q+=1;const tri=q<.5?4*q-1:3-4*q,r=rustleA*h*w*(rs*tri+rc*(tri<0?1+tri*2:1-tri*2));x+=r*.6;y+=r*.35;z-=r*.5;}
     x+=jolt*w*ux;z+=jolt*w*uz;y+=bob*w;
     arr[out]=x;arr[out+1]=y;arr[out+2]=z;
    }
    stats.vertexWrites+=hi-lo;
    if(onG){if(hi>lo&&there(part)){gpu!.write(part.attribute,(part.start+lo)*3,work!,0,(hi-lo)*3);stats.gpuWrites++;}}else upload(part,lo,hi);
    o+=part.count*3;
   }
   if(p.followers){mTheta=theta;mShake=shakeA;mA=sA;mB=sB;mJolt=jolt;mBob=bob;mUx=ux;mUz=uz;mPx=px;mPy=py;mPz=pz;mInvH=invH;mOx=p.off.x;mOy=p.off.y;mOz=p.off.z;for(const f of p.followers)f(move);}
   if(p.light&&st.flicker&&!s.gentle){// a short stutter in the first .35 s, never brighter than normal
    const m=p.light.mesh.instanceMatrix.array,b=p.light.index*16,f=t<.35?1-.45*(1-t/.35)*(Math.sin(t*61)>.2?1:.25):1;
    m[b]=s.light0*f;m[b+10]=s.light2*f;p.light.mesh.instanceMatrix.addUpdateRange(b,16);p.light.mesh.instanceMatrix.needsUpdate=true;}
  }
 }
 return {
  hit,find,update,stats,thin,
  /** play-snags (Dec 7 2026, real XS: one 427 ms GPU-side frame at the session's first dress hit): pay the driver's first-use cost of
   *  the GPU path early, in an idle moment: one 3-float read-back (getBufferSubData: the first sync point) and the same 3 floats
   *  written back (bufferSubData of a range) on the first GPU-path dress prop whose buffer is live. The data written is the data
   *  read, so nothing changes on screen. True when done; false (try later) when no such buffer is resident yet. Once. */
  warmGpu(){if(!gpu||gpuWarmed)return gpuWarmed;
   for(const p of props){if(!onGpu(p))continue;const part=p.parts[0];if(!gpu.read(part.attribute,part.start*3,warmRun,0,3))continue;
    gpu.write(part.attribute,part.start*3,warmRun,0,3);gpuWarmed=true;return true;}
   return false;},
  /** The prop kind and hit point of the reaction the last hit() started (null: none yet); read right after hit() (fence dust). */
  get lastStart(){return lastStart;},
  get count(){return props.length;},
  get active(){return active>0;},
  /**
   * Adds extra vertex runs (meshes built outside world.ts, in world space) to the registered prop of `kind` whose bounds hold
   * (x, z), so they move with it (the fishing world's sign and crate on Rosa's stall). Before any reaction runs only (the slot
   * buffers are sized on the first hit); returns false when nothing matched or a reaction is live. Bounds are unchanged.
   */
  attach(kind:PropReactionKind,x:number,z:number,parts:readonly PropPart[]){
   if(active>0||!parts.length)return false;
   const p=props.find(p=>p.kind===kind&&x>=p.min.x&&x<=p.max.x&&z>=p.min.z&&z<=p.max.z);if(!p||p.offset)return false;
   // stall-freeze (root cause): the attached runs (the fishing world's own meshes) keep their CPU copy like the prop's own runs
   // (constructor above); without it, phones' geometry freeing emptied them and the restore threw every frame (the 3D view froze).
   if(!(p.dress&&gpu))for(const q of parts)keepCpu(q.attribute as T.BufferAttribute);
   p.parts=[...p.parts,...parts];p.verts=p.parts.reduce((n,q)=>n+q.count,0);
   p.animatable=p.verts>0&&p.verts<=MAX_PROP_VERTICES&&p.parts.length<=MAX_PARTS;
   const grown=p.animatable&&p.verts>capacity;if(grown){capacity=p.verts;for(const s of slots)s.orig=null;}
   return true;
  },
  /** `fn` hears the motion of the prop of `kind` whose bounds hold world (x, z) while it reacts (see PropFollower): for things
   *  drawn elsewhere that must move with it. Costs nothing until that prop is hit. Returns false when no prop matched. */
  follow(kind:PropReactionKind,x:number,z:number,fn:PropFollower){const p=props.find(p=>p.kind===kind&&x>=p.min.x&&x<=p.max.x&&z>=p.min.z&&z<=p.max.z);if(!p)return false;(p.followers??=[]).push(fn);return true;},
  /**
   * kick-react3: seats with a townsperson on them (pose bench / sit / lie: their world x, z). A bench / table / crate whose bounds
   * (padded PAD) hold one plays seatedStyle (planted, no slide, small lean, dust puff). Returns the indices of the props marked.
   */
  occupy(points:readonly {x:number;z:number}[]){const out:number[]=[];
   for(const pt of points){let best=-1,bestD=Infinity;
    for(let i=0;i<props.length;i++){const p=props[i];if(!SEAT_KINDS.has(p.kind))continue;
     if(pt.x<p.min.x-PAD||pt.x>p.max.x+PAD||pt.z<p.min.z-PAD||pt.z>p.max.z+PAD)continue;
     const d=(pt.x-(p.min.x+p.max.x)/2)**2+(pt.z-(p.min.z+p.max.z)/2)**2;if(d<bestD){bestD=d;best=i;}}
    if(best>=0){const p=props[best];if(!p.seated){p.seated=true;p.style=seatedStyle(p.style);}out.push(best);}}
   return out;},
  /** Debug / audit read (kick-react3): prop i's vertex runs as they are now (the GPU copy when the CPU array is freed), one array per part. */
  partsNow(i:number):Float32Array[]{const p=props[i];return p.parts.map(q=>{const n=q.count*3;
   if(gpu&&gpu.freed(q.attribute)){const out=new Float32Array(n);return gpu.read(q.attribute,q.start*3,out,0,n)?out:new Float32Array(0);}
   return (q.attribute.array as Float32Array).slice(q.start*3,q.start*3+n);});},
  /** Prop types registered, for the debug panel and tests. */
  kinds(){const n:Partial<Record<PropReactionKind,number>>={};for(const p of props)n[p.kind]=(n[p.kind]??0)+1;return n;},
  /** Ends every running reaction now, originals restored (before another system rewrites the same runs: the gashapon swap). */
  settle(){if(active>0)for(const s of slots)if(s.prop>=0)restore(s);},
  /** The registered props (read-only use: the Kick-press targets, lib/town/propKick.ts, and tests). */
  specs():readonly PropSpec[]{return props;},
  dispose(){for(const s of slots)if(s.prop>=0)restore(s);},
 };
}
export type PropReactions=ReturnType<typeof createPropReactions>;
