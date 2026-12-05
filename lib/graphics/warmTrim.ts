import * as T from 'three';

/**
 * lag_warmtrim (Dec 4 2026 night, _recovery-nov20/COLD-FREEZE-DEC4.md "TRIM"; DARK: LAG_DEFAULT_OFF).
 *
 * Real iPhone XS, cold shader cache: the load warm's tier B links 173-203 programs in the 27 s after frame 0 (2.5-3.5 s of freezes) while
 * only ~36 programs are first SEEN in the first minute of a normal tour. This trims tier B to what a start draws:
 *  class a  first drawn in the first 60 s of a normal start (headless tours + the XS's 36 common names): tier B keeps them (today's pace)
 *  class b  drawn only in a place / mode (stadium, summit, the train, swimming, rides ...): parked; warmed WHEN THE PLACE / MODE IS
 *           APPROACHED (player within WT_NEAR_M + speed x WT_LEAD_S of the object, or the mode flag: in the water / train near / on a
 *           ride; pooled hidden ones without a place: after WT_IDLE_MS standing still), ONE program at a time on calm frames (this and the
 *           previous frame <= WT_BEAT_MS, <= WT_IN_FLIGHT compiling), never right after a late frame
 *  class c  never drawn in the tour: never warmed (first use goes through noblock's non-blocking path, as any program not warmed)
 * Tier A (what frame 0 draws + essready's names) is never trimmed; the title's idle ticks still issue everything (free: before Play).
 *
 * `&lag_warmtrim=log`  no behaviour change: every load-warm program's first real draw (gl.useProgram) is recorded; each tier-F/B program
 *                      beacons `wt:<a|b> <name> <ms after frame 0>` at its first draw, `wt:c <name> -` for the never-drawn at +180 s
 *                      (throttled: one line per frame), `wt:sum`; window.__fiWt = the full table (harness).
 * `&lag_warmtrim=1`    the trim (from the hold on: the hold, then play). Beacons `wt:mode 1`, `wt:park <b> <c>` (at lw:done),
 *                      `wt:rel <trigger> <n>` per release, `wt:sum` at +180 s.
 * `&lag_warmtrim=2`    = 1 + class a moved BEFORE frame 0: after tier A the hold keeps the card up and issues class a for up to
 *                      `&wt_budget=<ms>` (250..10000, default WT_BUDGET_MS 1500); `wt:front <ms> <issued> <left>`.
 */
export type WarmTrim='log'|'1'|'2';
let trimCached:WarmTrim|null|undefined;
export function warmTrim(q?:string):WarmTrim|null{
 const parse=(s:string):WarmTrim|null=>{try{const p=new URLSearchParams(s);if(p.get('lag')==='0')return null;const v=p.get('lag_warmtrim')||'';return v==='log'||v==='1'||v==='2'?v:null;}catch{return null;}};
 if(q!==undefined)return parse(q);if(trimCached!==undefined)return trimCached;
 let v:WarmTrim|null=null;try{if(typeof window!=='undefined'&&window.location)v=parse(window.location.search);}catch{v=null;}
 if(typeof window!=='undefined')trimCached=v;return v;
}
export function wtBudgetMs(q?:string):number{
 let s='';try{s=q!==undefined?q:typeof window!=='undefined'&&window.location?window.location.search:'';}catch{s='';}
 let v:string|null=null;try{v=new URLSearchParams(s).get('wt_budget');}catch{v=null;}if(!v||!/^\d+$/.test(v))return WT_BUDGET_MS;return Math.max(250,Math.min(10000,+v));
}
export const WT_BUDGET_MS=1500,WT_A_MS=60000,WT_LOG_MS=180000,WT_NEAR_M=300,WT_LEAD_S=4,WT_CHECK_MS=500,WT_BEAT_MS=36,WT_IN_FLIGHT=2,WT_IDLE_MS=2000,WT_GAP_FRAMES=2;

const matsOf=(o:T.Object3D):T.Material[]=>{const m=(o as T.Mesh).material;return !m?[]:Array.isArray(m)?m:[m];};
/** The program's name for the table: the item's material name (= three's program name), else its first named ancestor; depth twins `D:<caster>`. */
export function wtName(o:T.Object3D,src?:T.Object3D|null):string{
 if(src)return 'D:'+wtName(src);
 for(const m of matsOf(o))if(m.name)return m.name;
 for(let x:T.Object3D|null=o;x;x=x.parent)if(x.name&&x.name!=='lw-depth')return x.name;return '?';
}
/** Up to 3 named ancestors (object first): `chunk-3/island-props/island`. */
export function wtPath(o:T.Object3D):string{const out:string[]=[];for(let x:T.Object3D|null=o;x&&out.length<3;x=x.parent)if(x.name&&x.name!=='lw-depth')out.push(x.name);return out.join('/');}

/**
 * The measured classes (headless cold tours on the TRIM build + the real XS's 36 common first-seen names; COLD-FREEZE-DEC4.md "TRIM").
 * Matched against `<name> <path>` (wtName + ' ' + wtPath, depth twins by their caster's). Everything in neither list is class c.
 */
export const WT_A_SRC='^(?:D:)?(?:bean-|comic-fx-|comic-highlight-|dive-buoys|dive-shoal-decal|dive-tells|gashapon-glass|ocean-hole|pickup-glint|shirt-number)';
export type WtTrigger='near'|'swim'|'train'|'ride'|'idle';
/** Class b: [name / path rule, trigger]; 'near' = by the object's own position (falls back to 'idle' for a pooled object with no place). */
export const WT_B_SRC:readonly (readonly [string,WtTrigger])[]=[
 ['^(?:D:)?(?:summit-|stadium-|train-|station-)','near'],
];
type Lists={a:RegExp;b:(readonly [RegExp,WtTrigger])[]};
let lists:Lists|null=null;
/** The class lists; a measurement harness may replace them before load (window.__fiWtList = {a:'<regex>', b:[['<regex>','near'|...]]}). */
export function wtLists():Lists{
 if(lists)return lists;
 let a=WT_A_SRC,b:readonly (readonly [string,WtTrigger])[]=WT_B_SRC;
 try{const o=typeof window!=='undefined'?(window as unknown as {__fiWtList?:{a?:string;b?:[string,WtTrigger][]}}).__fiWtList:undefined;if(o){if(typeof o.a==='string')a=o.a;if(Array.isArray(o.b))b=o.b;}}catch{}
 lists={a:new RegExp(a),b:b.map(([s,t])=>[new RegExp(s),t] as const)};return lists;
}
export function wtResetForTest(){lists=null;trimCached=undefined;}
export function wtClassOf(key:string):{c:'a'|'b'|'c';trig?:WtTrigger}{
 const L=wtLists();if(L.a.test(key))return {c:'a'};for(const [r,t] of L.b)if(r.test(key))return {c:'b',trig:t};return {c:'c'};
}
/** World centre + radius of an object (bounding sphere; once per parked item). null = no place (a pool parked at the origin, hidden). */
export function wtPlace(o:T.Object3D):{x:number;y:number;z:number;r:number}|null{
 try{
  for(let x:T.Object3D|null=o;x;x=x.parent)if(!x.visible)return null;
  const m=o as T.Mesh&{isInstancedMesh?:boolean;boundingSphere?:T.Sphere|null;computeBoundingSphere?:()=>void};let s:T.Sphere|null|undefined=null;
  if(m.isInstancedMesh){if(!m.boundingSphere&&m.computeBoundingSphere)m.computeBoundingSphere();s=m.boundingSphere;}
  else if(m.geometry){if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();s=m.geometry.boundingSphere;}
  const c=new T.Vector3(),r=s?s.radius*o.matrixWorld.getMaxScaleOnAxis():0;if(s)c.copy(s.center).applyMatrix4(o.matrixWorld);else c.setFromMatrixPosition(o.matrixWorld);
  if(!Number.isFinite(c.x+c.y+c.z+r))return null;return {x:c.x,y:c.y,z:c.z,r};
 }catch{return null;}
}
/** Mode flags Town passes each frame (loadWarmFrameStart). */
export const WT_SWIM=1,WT_TRAIN=2,WT_RIDE=4;
export function wtModeHit(trig:WtTrigger,flags:number):boolean{return trig==='swim'?(flags&WT_SWIM)!==0:trig==='train'?(flags&WT_TRAIN)!==0:trig==='ride'?(flags&WT_RIDE)!==0:false;}
/** 'near' release test: distance to the object's sphere under the radius (bigger at speed: a boost covers ~90 m/s). */
export function wtNear(p:{x:number;y:number;z:number},place:{x:number;y:number;z:number;r:number},speed:number):boolean{
 const d=Math.hypot(p.x-place.x,p.z-place.z)-place.r;return d<WT_NEAR_M+Math.max(0,speed)*WT_LEAD_S;
}
