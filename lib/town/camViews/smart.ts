// SMART-S12 (Dec 17 2026, _recovery-nov20/SMART-BUILD.md slices S1 + S2, hand-back SMART-S12.md). Two DARK switches, each default OFF
// and each read here (this chunk imports nothing: see the note at the top of ./index.ts). Booted by lib/town/rowSlide.ts only when the
// URL asks (?lag_boxcull=1 / ?lag_freeze=1; never with ?lag=0); without them nothing in this file runs and the island is today's.
//
// S1 lag_boxcull (tight culling): three.js culls each baked batch (`island-chunk-*`, a 50 m cell x one material) by its bounding SPHERE;
//  a flat 50 m batch has a ~37 m sphere that reaches far outside the view. Here, in scene.onBeforeRender (the camera THIS render culls
//  with, matrices final: the game's rule that culling uses the real camera), every visible baked batch whose own world BOX (the bake's
//  meta box = its geometry's boundingBox, + BOX_PAD m for wind sway / cloth) misses the camera frustum is hidden for three's cull. It is
//  shown again at the START of the shadow pass (renderer.shadowMap.render, outermost wrapper): a batch outside the view still casts into
//  it, exactly as today, and in onAfterRender. Only batches already visible are touched, so every other rule (viewGate's swept regions,
//  the camera views' content gate + far budget, the west-region cull, the stadium hide lists, Coral Cay, far stand-ins, the comic shadow
//  cache) keeps the last word; hidden ones carry userData.viewGated like viewGate's (the shadow cache counts them as present).
//  The test is three's own p-vertex test (Frustum.intersectsBox): it never hides a box that intersects the frustum.
//
// S2 lag_freeze (frozen matrices): every frame three recomposes matrix = compose(position, quaternion, scale) for every node with
//  matrixAutoUpdate (4,900 at the town square, census). Here nodes that did not move between two scans (>= SCAN_MS apart) are frozen:
//  their matrix is composed once and matrixAutoUpdate set false (matrixWorld still follows the parent every frame: a re-parent, a pack
//  re-mount or a moving parent stays right). A frozen node's position / scale components become accessors and its rotation / quaternion
//  change callbacks are wrapped: ANY write to its transform (set, copy, lerp, lookAt, applyMatrix4, rotation.y = ...) "touches" it: the
//  node is thawed at once (matrixAutoUpdate back on, never frozen again), so a mover the scans did not catch is never left frozen. A clone
//  of a frozen node gets matrixAutoUpdate back (Object3D.prototype.copy wrapper). Cameras, lights, bones, skinned meshes, sprites and
//  the rig / player roots (FREEZE_SKIP) are never frozen. Dev hosts: every SCAN_MS (2 s) a sample of frozen nodes is recomposed and compared
//  with the stored matrix (`[smart] frozen moved` warnings + thaw) so a write that bypasses the traps is caught.
type V3={x:number;y:number;z:number};
type Geo={boundingBox?:{min:V3;max:V3}|null;computeBoundingBox?():void;attributes?:{position?:{array?:ArrayLike<number>|null;count?:number}}};
type Cb=()=>void;
type Rot=V3&{_onChangeCallback?:Cb};
export type Obj={name:string;visible:boolean;parent:Obj|null;children:Obj[];userData:Record<string,unknown>;matrixAutoUpdate:boolean;
 isMesh?:boolean;isInstancedMesh?:boolean;isSkinnedMesh?:boolean;isBone?:boolean;isCamera?:boolean;isLight?:boolean;isSprite?:boolean;frustumCulled?:boolean;
 geometry?:Geo;matrix:{elements:ArrayLike<number>;compose?(p:V3,q:unknown,s:V3):unknown};matrixWorld:{elements:ArrayLike<number>};
 position:V3;scale:V3;rotation:Rot;quaternion:Rot&{w:number};updateMatrix?():void};
type Cam={projectionMatrix:{elements:ArrayLike<number>};matrixWorldInverse:{elements:ArrayLike<number>}};
type Hook=(this:unknown,r:unknown,s:unknown,c:Cam,...rest:unknown[])=>void;
type Scene=Obj&{onBeforeRender:Hook;onAfterRender:Hook};
type ShadowMap={render:(this:unknown,...a:unknown[])=>unknown};
export const BOX_PAD=1.5,CHUNK='island-chunk-',RESCAN_MS=1000,SCAN_MS=2000,FULL_MS=15000,CHECK_N=200;
/** Pure: the URL's switch (lib/lagSwitches.ts semantics for a LAG_DEFAULT_OFF switch: on only with `lag_<name>=1`, never with lag=0).
 *  Pinned to lagOn() by tests/smart-s12.cjs. */
/* REL-8 (Dec 19): boxcull ON by default (=0 off), freeze DARK (=1 on): mirrors lagOn */
export function smartOn(name:'boxcull'|'freeze',q:string){try{const p=new URLSearchParams(q);if(p.get('lag')==='0')return false;const v=p.get('lag_'+name);return name==='boxcull'?v!=='0':v==='1';}catch{return name==='boxcull';}}
/** Pure: out = a x b (4x4, column-major like three's Matrix4.elements). */
export function mul4(a:ArrayLike<number>,b:ArrayLike<number>,out:Float64Array){for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];out[c*4+r]=s;}return out;}
/** Pure: the 6 clip planes (nx, ny, nz, d) of a view-projection matrix (three's Frustum.setFromProjectionMatrix, WebGL clip space;
 *  not normalised: only the sign is used). */
export function framePlanes(m:ArrayLike<number>,P:Float64Array){
 const r=[[3,0,-1],[3,0,1],[3,1,1],[3,1,-1],[3,2,-1],[3,2,1]];
 for(let i=0;i<6;i++){const [a,b,s]=r[i];for(let k=0;k<4;k++)P[i*4+k]=m[k*4+a]+s*m[k*4+b];}return P;}
/** Pure: three's Frustum.intersectsBox negated: true only when the box (min xyz, max xyz at B[o..o+5]) lies wholly outside one plane. */
export function boxOutside(P:ArrayLike<number>,B:ArrayLike<number>,o:number){
 for(let i=0;i<24;i+=4){const nx=P[i],ny=P[i+1],nz=P[i+2];
  if(nx*(nx>0?B[o+3]:B[o])+ny*(ny>0?B[o+4]:B[o+1])+nz*(nz>0?B[o+5]:B[o+2])+P[i+3]<0)return true;}
 return false;}
/** Pure: the world AABB of a local box under a column-major matrix, grown by `pad`, written to B[o..o+5]. */
export function worldBox(min:V3,max:V3,e:ArrayLike<number>,pad:number,B:Float64Array,o:number){
 for(let k=0;k<3;k++){B[o+k]=Infinity;B[o+3+k]=-Infinity;}
 for(let i=0;i<8;i++){const x=i&1?max.x:min.x,y=i&2?max.y:min.y,z=i&4?max.z:min.z;
  for(let k=0;k<3;k++){const v=e[k]*x+e[4+k]*y+e[8+k]*z+e[12+k];if(v<B[o+k])B[o+k]=v;if(v>B[o+3+k])B[o+3+k]=v;}}
 for(let k=0;k<3;k++){B[o+k]-=pad;B[o+3+k]+=pad;}}
const now=()=>typeof performance!=='undefined'?performance.now():Date.now();
/** A baked batch S1 may cull: a plain mesh straight under the scene, culled by three today. */
export const cullable=(o:Obj)=>!!o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh&&o.frustumCulled!==false&&o.name.startsWith(CHUNK)&&!!o.geometry;

export function createBoxCull(scene:Scene,shadowMap:ShadowMap|null,pad=BOX_PAD){
 let meshes:Obj[]=[],geos:(Geo|undefined)[]=[],B=new Float64Array(0),kids=-1,scanAt=-Infinity,on=true;
 const culled:Obj[]=[],P=new Float64Array(24),VP=new Float64Array(16),stats={batches:0,tested:0,culled:0,scans:0};
 function boxOf(i:number){const m=meshes[i],g=m.geometry!;geos[i]=g;
  if(!g.boundingBox&&g.computeBoundingBox&&g.attributes?.position?.array?.length)g.computeBoundingBox();
  const b=g.boundingBox;if(!b){for(let k=0;k<3;k++){B[i*6+k]=-Infinity;B[i*6+3+k]=Infinity;}return;}/* no box: never culled */
  worldBox(b.min,b.max,m.matrixWorld.elements,pad,B,i*6);}
 function scan(){meshes=scene.children.filter(cullable);geos=new Array(meshes.length);B=new Float64Array(meshes.length*6);for(let i=0;i<meshes.length;i++)boxOf(i);kids=scene.children.length;scanAt=now();stats.batches=meshes.length;stats.scans++;}
 const show=()=>{for(const o of culled){o.visible=true;o.userData.viewGated=false;}culled.length=0;};
 const prevBefore=scene.onBeforeRender,prevAfter=scene.onAfterRender;
 scene.onBeforeRender=function(r,s,cam,...rest){prevBefore.call(this,r,s,cam,...rest);show();if(!on||!cam?.projectionMatrix||!cam.matrixWorldInverse)return;
  if(scene.children.length!==kids&&now()-scanAt>RESCAN_MS||now()-scanAt>FULL_MS)scan();
  framePlanes(mul4(cam.projectionMatrix.elements,cam.matrixWorldInverse.elements,VP),P);let t=0;
  for(let i=0;i<meshes.length;i++){const m=meshes[i];if(!m.visible||m.parent!==scene)continue;if(m.geometry!==geos[i])boxOf(i);t++;
   if(boxOutside(P,B,i*6)){m.visible=false;m.userData.viewGated=true;culled.push(m);}}
  stats.tested=t;stats.culled=culled.length;};
 scene.onAfterRender=function(...a){show();prevAfter.apply(this,a as Parameters<Hook>);};
 const sm0=shadowMap?.render;
 if(shadowMap&&sm0)shadowMap.render=function(...a:unknown[]){show();return sm0.apply(this,a);};
 return {stats,scan,setOn(v:boolean){on=v;if(!v)show();},
  dispose(){show();scene.onBeforeRender=prevBefore;scene.onAfterRender=prevAfter;if(shadowMap&&sm0)shadowMap.render=sm0;}};
}

/** Never frozen (subtree roots by name): the walkers' / players' rigs and their batches (posed at up to 30 Hz; a frozen-then-touched
 *  node is only a thaw, but these would churn). */
export const FREEZE_SKIP=/^(main-character|player-|island-townsfolk|npc-|match-|island-street-cars|ball-|flight-trails|jetpack-|landing-dust)/;
const skipNode=(o:Obj)=>!!(o.isCamera||o.isLight||o.isBone||o.isSkinnedMesh||o.isSprite)||FREEZE_SKIP.test(o.name);
/** TRS signature (10 numbers) of a node, to see it did not move between two scans. */
const sig=(o:Obj,out:number[])=>{const p=o.position,q=o.quaternion,s=o.scale;out[0]=p.x;out[1]=p.y;out[2]=p.z;out[3]=q.x;out[4]=q.y;out[5]=q.z;out[6]=q.w;out[7]=s.x;out[8]=s.y;out[9]=s.z;return out;};
const sameSig=(a:number[],b:number[])=>{for(let i=0;i<10;i++)if(a[i]!==b[i])return false;return true;};

export function createFreeze(scene:Obj,opts:{dev?:boolean;log?:(m:string)=>void}={}){
 type Rec={o:Obj;vals:number[];rcb?:Cb;qcb?:Cb};
 /* recs: weak (a frozen node of an evicted pack is not kept alive here; re-mounted, it is still frozen and still trapped); live: the frozen
    nodes the last scan saw (the dev check's list); pending: nodes seen once, dropped when a scan no longer sees them */
 const frozen=new WeakMap<Obj,Rec>(),movers=new WeakSet<Obj>(),pending=new Map<Obj,{at:number;s:number[];seen:number}>(),stats={frozen:0,thawed:0,scans:0,checks:0,mismatches:0,names:[] as string[]};
 const log=opts.log??((m:string)=>{try{console.warn(m);}catch{/* no console */}});
 const path=(o:Obj)=>{const n:string[]=[];for(let p:Obj|null=o;p&&n.length<4;p=p.parent)n.push(p.name||'?');return n.join('<');};
 /** Touch: a frozen node thaws (matrixAutoUpdate back on, the plain position / scale back) and never freezes again. */
 function touch(o:Obj,why='touch'){movers.add(o);pending.delete(o);const r=frozen.get(o);if(!r)return;frozen.delete(o);
  const v=r.vals;for(const [vec,k] of [[o.position,0],[o.scale,3]] as const){for(let j=0;j<3;j++){const key='xyz'[j] as 'x';delete (vec as Partial<V3>)[key];vec[key]=v[k+j];}}
  if(r.rcb)o.rotation._onChangeCallback=r.rcb;if(r.qcb)o.quaternion._onChangeCallback=r.qcb;o.matrixAutoUpdate=true;
  stats.thawed++;stats.frozen--;if(stats.names.length<64)stats.names.push(why+':'+path(o));if(opts.dev)log('[smart] thawed ('+why+') '+path(o));}
 function freeze(o:Obj){if(frozen.has(o)||movers.has(o)||!o.matrixAutoUpdate||!o.updateMatrix)return;
  o.updateMatrix();const vals=[o.position.x,o.position.y,o.position.z,o.scale.x,o.scale.y,o.scale.z],rec:Rec={o,vals};
  for(const [vec,k] of [[o.position,0],[o.scale,3]] as const)for(let j=0;j<3;j++)Object.defineProperty(vec,'xyz'[j],{configurable:true,enumerable:true,get:()=>vals[k+j],set:(x:number)=>{vals[k+j]=x;touch(o,'write');}});
  const rc=o.rotation._onChangeCallback,qc=o.quaternion._onChangeCallback;
  if(rc){rec.rcb=rc;o.rotation._onChangeCallback=()=>{rc();touch(o,'rotate');};}if(qc){rec.qcb=qc;o.quaternion._onChangeCallback=()=>{qc();touch(o,'rotate');};}
  o.matrixAutoUpdate=false;frozen.set(o,rec);live.push(o);stats.frozen++;}
 /* a clone / copy of a frozen node must not inherit matrixAutoUpdate=false (its own position has no trap) */
 let proto:Record<string,unknown>|null=null,copy0:((this:Obj,s:Obj,r?:boolean)=>unknown)|null=null;
 for(let p=Object.getPrototypeOf(scene);p&&p!==Object.prototype;p=Object.getPrototypeOf(p))if(Object.prototype.hasOwnProperty.call(p,'copy')&&Object.prototype.hasOwnProperty.call(p,'updateMatrix'))proto=p;
 if(proto){copy0=proto.copy as typeof copy0;proto.copy=function(this:Obj,s:Obj,r?:boolean){const out=copy0!.call(this,s,r);if(frozen.has(s))this.matrixAutoUpdate=true;return out;};}
 let kids=-1,fullAt=-Infinity,stamp=0,live:Obj[]=[];const tmp:number[]=[];
 /** One scan (every SCAN_MS while the scene's top-level list changed, else every FULL_MS): a node seen unmoved on two scans freezes. */
 function scan(t=now(),force=false){if(!force&&scene.children.length===kids&&t-fullAt<FULL_MS)return;kids=scene.children.length;fullAt=t;stats.scans++;stamp++;live=[];
  const visit=(o:Obj)=>{if(skipNode(o))return;if(frozen.has(o))live.push(o);
   else if(o.matrixAutoUpdate&&!movers.has(o)){const s=sig(o,tmp),p=pending.get(o);if(p)p.seen=stamp;
    if(!p)pending.set(o,{at:t,s:s.slice(),seen:stamp});else if(!sameSig(p.s,s)){movers.add(o);pending.delete(o);}else if(t-p.at>=SCAN_MS){pending.delete(o);freeze(o);}}
   for(const c of o.children)visit(c);};
  for(const c of scene.children)visit(c);
  for(const [o,p] of pending)if(p.seen!==stamp)pending.delete(o);stats.frozen=live.length;}
 /* dev self-check: a sample of frozen nodes recomposed and compared with the stored matrix */
 let ci=0,M:{elements:ArrayLike<number>;compose(p:V3,q:unknown,s:V3):unknown}|null=null;
 function check(){const list=live.filter(o=>frozen.has(o));if(!list.length)return;stats.checks++;
  for(let n=0;n<Math.min(CHECK_N,list.length);n++){const o=list[(ci+n)%list.length];
   if(!M){const C=(o.matrix as unknown as {constructor:new()=>typeof M}).constructor;M=new C();}
   M!.compose(o.position,o.quaternion,o.scale);const a=M!.elements,b=o.matrix.elements;let bad=false;for(let k=0;k<16;k++)if(Math.abs(a[k]-b[k])>1e-6){bad=true;break;}
   if(bad){stats.mismatches++;log('[smart] frozen moved '+path(o));touch(o,'check');}}
  ci=(ci+CHECK_N)%Math.max(1,list.length);}
 return {stats,scan,check,touch,freeze,frozen:()=>({has:(o:Obj)=>frozen.has(o),size:live.filter(o=>frozen.has(o)).length}),
  dispose(){for(const o of [...live])touch(o,'dispose');if(proto&&copy0)proto.copy=copy0;}};
}

type Fi2={scene?:Scene;renderer?:{shadowMap?:ShadowMap}};
const done=new WeakSet<object>();
const devHost=(h:string)=>/^(localhost|127\.|10\.|192\.168\.|\[::1\])|\.local$/.test(h);
/** rowSlide.ts calls this (once per Town mount) when smartOn('boxcull') or smartOn('freeze'): waits for Town's scene (window.__fi2). */
export function bootSmart(){if(typeof window==='undefined')return;const q=location.search,cull=smartOn('boxcull',q),frz=smartOn('freeze',q);if(!cull&&!frz)return;
 const dev=devHost(location.hostname);let tries=0;
 const tick=()=>{const F=(window as unknown as {__fi2?:Fi2}).__fi2,sc=F?.scene;
  if(!sc||!F?.renderer||done.has(sc)){if(tries++<120)setTimeout(tick,1000);return;}done.add(sc);
  const out:Record<string,unknown>={};(window as unknown as {__fiSmart?:unknown}).__fiSmart=out;
  if(cull){const c=createBoxCull(sc,F.renderer.shadowMap??null);c.scan();out.cull=c;}
  if(frz){const f=createFreeze(sc,{dev});out.freeze=f;
   /* every SCAN_MS: the first 3 scans always run (seen -> frozen), later ones when the top-level list changed or FULL_MS passed */
   const step=()=>{if((window as unknown as {__fi2?:Fi2}).__fi2?.scene!==sc){f.dispose();return;}f.scan(now(),f.stats.scans<3);if(dev)f.check();setTimeout(step,SCAN_MS);};
   setTimeout(step,SCAN_MS);}};
 tick();}
