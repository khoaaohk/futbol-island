import * as T from 'three';
/**
 * Static transforms (lag-js, Dec 2 2026; _recovery-nov20/JS-FRAME-PROFILE-DEC2.md fixes 2-4, LAG-JS-DEC2.md). Of ~3 000 nodes the
 * renderer's matrix walk reaches each frame, ~75 move; the scene root's own `matrixAutoUpdate` makes `force` flow to every node, so all of
 * them recompose and re-multiply every frame. Three switches (lib/lagSwitches.ts), all the same picture and play as off:
 *
 * lag_static  The scene graph is split into a PLAN: movers (a node whose own transform was seen to change, or whose class overrides
 *   updateMatrixWorld / updateMatrix: cameras, audio), "mixed" nodes (static themselves, a mover somewhere below: the scene, the
 *   townsfolk root, a unit root) and static RECORDS (maximal subtrees with no mover). Before each walk every planned node is CHECKED
 *   against a snapshot: local position / quaternion / scale (or `matrix` when matrixAutoUpdate is off), the matrix flags, the child list,
 *   the visibility of hiddenTransformGate's groups and `matrixWorldNeedsUpdate`. Then:
 *   - a record with no change is not walked at all (its world matrices are exactly what a forced walk would compute again);
 *   - a record with any change is walked with force = true: exactly the old walk for that subtree, that frame;
 *   - a mixed node with no change does not recompose (matrixAutoUpdate is off for this walk only), so it does not force its children;
 *   - a non-auto mover is flagged matrixWorldNeedsUpdate (it used to get `force` from the root).
 *   A changed node becomes a mover and the plan is rebuilt (at most once a second; until then its record walks every frame). Detection
 *   is per frame and complete, so a door, a kicked prop, a ride, an area chunk arriving, a re-parent or a rarely moved object is picked
 *   up in the frame it changes: no allow-list. `markDynamic(o)` lets code that knows an object moves say so up front (fewer re-plans).
 *   Dev check `?lag_static_check=1`: every 30th walk recomputes every reached node's world matrix the old way from the root and counts
 *   any that differ (window.__lagStatic.check).
 * lag_shvis   During the sun's shadow pass, static subtrees (>= 3 nodes) with no `castShadow` node are hidden (three's shadow walk
 *   draws only casters, so the depth map is identical); restored before returning. Invalidated by any castShadow change.
 * lag_cull    In scene.onBeforeRender (the camera three is about to cull with, matrices final), static regions (cullable subtrees of
 *   plain meshes / lines / points with frustumCulled on, grouped by 64 m cell) whose box of member bounding spheres (+0.5 m) misses the
 *   frustum are hidden for three's per-object cull: three would cull every member anyway (each sphere lies inside the box). They are
 *   shown again before the shadow pass (shadows untouched) and in onAfterRender.
 */
type Obj=T.Object3D;
type Rec={node:Obj;start:number;end:number;dirty:boolean;broken:boolean;stale:boolean;castBad:boolean;direct:boolean;noCast:Obj[]};
type Region={recs:Rec[];box:T.Box3;nodes:Obj[];members:{mesh:T.Mesh;geo:T.BufferGeometry;bs:T.Sphere;r:number;x:number;y:number;z:number}[]};
type Opts={prune:boolean;shvis:boolean;cull:boolean;check:boolean;isGated:(o:Obj)=>boolean;renderer?:T.WebGLRenderer|null};
const P=T.Object3D.prototype;
const CHANGED=1,BROKEN=2,MOVED=4,CAST=8,UNSTABLE=16,KIDS=32,FLAGS=64;
/** One table of planned nodes: snapshot arrays + the per-frame check. */
class Table{
 nodes:Obj[]=[];kind:number[]=[];bits:number[]=[];snap:number[]=[];kidOff:number[]=[];kidCnt:number[]=[];kids:Obj[]=[];gated:boolean[]=[];
 add(n:Obj,gated:boolean,leaf:boolean){const i=this.nodes.length;this.nodes.push(n);this.gated.push(gated);this.kind.push(leaf?2:n.matrixAutoUpdate?0:1);this.bits.push(bitsOf(n,gated));
  const o=i*16;this.write(n,o);this.kidOff.push(this.kids.length);const ch=leaf?[]:n.children;this.kidCnt.push(ch.length);for(const c of ch)this.kids.push(c);return i;}
 write(n:Obj,o:number){const s=this.snap;if(n.matrixAutoUpdate){const p=n.position,q=n.quaternion,c=n.scale;s[o]=p.x;s[o+1]=p.y;s[o+2]=p.z;s[o+3]=q.x;s[o+4]=q.y;s[o+5]=q.z;s[o+6]=q.w;s[o+7]=c.x;s[o+8]=c.y;s[o+9]=c.z;}else{const e=n.matrix.elements;for(let k=0;k<16;k++)s[o+k]=e[k];}}
 /** CHANGED | BROKEN | MOVED | CAST for node i (snapshot updated). */
 check(i:number):number{
  const n=this.nodes[i],b=bitsOf(n,this.gated[i]);let f=0;
  if(b!==this.bits[i]){const x=b^this.bits[i];this.bits[i]=b;f|=CHANGED;if(x&8)f|=CAST;
   if(x&3)f|=BROKEN|UNSTABLE|FLAGS;else if(x&4){if(this.kind[i]===2&&(b&4))f|=BROKEN;}}// shown again: walk forced (gate refresh); a group hidden at plan time is re-planned
  if(n.matrixWorldNeedsUpdate)f|=CHANGED;
  const k=this.kind[i];if(k===2)return f;
  const s=this.snap,o=i*16;
  if(k===0){const p=n.position,q=n.quaternion,c=n.scale;
   if(p.x!==s[o]||p.y!==s[o+1]||p.z!==s[o+2]||q.x!==s[o+3]||q.y!==s[o+4]||q.z!==s[o+5]||q.w!==s[o+6]||c.x!==s[o+7]||c.y!==s[o+8]||c.z!==s[o+9]){if(!(f&BROKEN))this.write(n,o);f|=CHANGED|MOVED;}}
  else{const e=n.matrix.elements;for(let j=0;j<16;j++)if(e[j]!==s[o+j]){if(!(f&BROKEN))this.write(n,o);f|=CHANGED|MOVED;break;}}
  const ch=n.children,c0=this.kidOff[i],cn=this.kidCnt[i];
  if(ch.length!==cn)f|=CHANGED|BROKEN|UNSTABLE|KIDS;else for(let j=0;j<cn;j++)if(ch[j]!==this.kids[c0+j]){f|=CHANGED|BROKEN|UNSTABLE|KIDS;break;}
  return f;
 }
}
function bitsOf(n:Obj,gated:boolean){return (n.matrixAutoUpdate?1:0)|(n.matrixWorldAutoUpdate?2:0)|(gated&&n.visible?4:0)|(n.castShadow?8:0);}
function ownMethods(n:Obj,mine:WeakSet<Obj>,isGated:(o:Obj)=>boolean){return (n.updateMatrixWorld===P.updateMatrixWorld||isGated(n)||mine.has(n))&&n.updateMatrix===P.updateMatrix;}
const cullableLeaf=(n:Obj)=>{const m=n as T.Mesh;if(!(m.isMesh||(n as T.Line).isLine||(n as T.Points).isPoints))return false;
 if(!n.frustumCulled||(n as T.InstancedMesh).isInstancedMesh||(n as unknown as {isBatchedMesh?:boolean}).isBatchedMesh||(n as T.SkinnedMesh).isSkinnedMesh)return false;
 const g=m.geometry as T.BufferGeometry|undefined;return !!g&&!!g.boundingSphere&&(m as unknown as {boundingSphere?:unknown}).boundingSphere===undefined;};
const container=(n:Obj)=>!(n as T.Light).isLight&&!(n as T.LOD).isLOD&&!(n as T.Sprite).isSprite&&!(n as T.Camera).isCamera&&!(n as T.Mesh).isMesh&&!(n as T.Line).isLine&&!(n as T.Points).isPoints;

export function createStaticTransforms(scene:T.Scene,opts:Opts){
 const movers=new WeakSet<Obj>(),mine=new WeakSet<Obj>(),wrap=new WeakMap<Obj,{prev:Obj['updateMatrixWorld'];own:boolean;rec:Rec|null}>(),wrapped:Obj[]=[];
 let R=new Table(),M=new Table(),recs:Rec[]=[],regions:Region[]=[],cullRoots:{rec:Rec;node:Obj;box:T.Box3;members:Region['members']}[]=[],recOf:Rec[]=[],sceneKids:(Rec|null)[]=[],sceneMap=new Map<Obj,Rec|null>(),sceneKidsChanged=false,forceList:Obj[]=[],mixedBroken:boolean[]=[],tempOff:Obj[]=[];
 let planned=false,wantPlan=true,wantSlow=false,lastPlan=-1e9,walking=false,walks=0;
 const stats={planMs:0,planMsMax:0,why:{moved:0,flags:0,kids:0,needs:0,cast:0,shown:0,scene:0},plans:0,recs:0,recNodes:0,mixed:0,movers:0,skipped:0,walked:0,dirty:0,shvisHidden:0,culled:0,regions:0,check:{runs:0,nodes:0,mismatches:0,last:[] as string[]}};
 const now=()=>typeof performance!=='undefined'?performance.now():Date.now();

 function install(n:Obj){if(wrap.has(n))return wrap.get(n)!;const own=Object.prototype.hasOwnProperty.call(n,'updateMatrixWorld'),st={prev:n.updateMatrixWorld,own,rec:null as Rec|null};
  wrap.set(n,st);mine.add(n);wrapped.push(n);
  n.updateMatrixWorld=function(this:Obj,force?:boolean){const r=st.rec;if(r&&walking&&!force&&!r.dirty){stats.skipped++;return;}if(r&&walking)stats.walked++;st.prev.call(this,r&&walking?true:force);};
  return st;}

 function plan(){
  for(const r of recs)if(!r.direct){const st=wrap.get(r.node);if(st)st.rec=null;}
  const t0=now();R=new Table();M=new Table();recs=[];regions=[];cullRoots=[];recOf=[];sceneKids=[];sceneMap=new Map();sceneKidsChanged=false;forceList=[];mixedBroken=[];
  const hm=new Set<Obj>();let moverCount=0;
  const isMover=(n:Obj)=>movers.has(n)||!ownMethods(n,mine,opts.isGated);
  const cls=(n:Obj):boolean=>{if(n!==scene&&isMover(n)){moverCount++;return true;}if(opts.isGated(n)&&!n.visible)return false;let any=false;for(const c of n.children)if(cls(c))any=true;if(any)hm.add(n);return any;};
  cls(scene);hm.add(scene);
  const mixed=(n:Obj)=>{M.add(n,opts.isGated(n),false);mixedBroken.push(false);
   for(const c of n.children){let rec:Rec|null=null;if(c!==scene&&isMover(c)){if(!c.matrixAutoUpdate)forceList.push(c);}else if(hm.has(c))mixed(c);else rec=record(c,n===scene);if(n===scene){sceneKids.push(rec);sceneMap.set(c,rec);}}};
  mixed(scene);
  // lag_cull: the cullable static subtrees of all records grouped by 64 m cell (a big one is its own region)
  if(opts.cull){const cells=new Map<string,Region>(),sz=new T.Vector3();
   for(const c of cullRoots){c.box.getSize(sz);const cx=(c.box.min.x+c.box.max.x)/2,cz=(c.box.min.z+c.box.max.z)/2;
    const key=Math.max(sz.x,sz.z)>96?'big'+cells.size:Math.floor(cx/64)+':'+Math.floor(cz/64);let g=cells.get(key);
    if(!g){g={recs:[],box:c.box.clone(),nodes:[],members:[]};cells.set(key,g);}else g.box.union(c.box);
    if(!g.recs.includes(c.rec))g.recs.push(c.rec);g.nodes.push(c.node);for(const m of c.members)g.members.push(m);}
   regions=[...cells.values()];}
  cullRoots=[];
  stats.recs=recs.length;stats.recNodes=R.nodes.length;stats.mixed=M.nodes.length;stats.movers=moverCount;stats.regions=regions.length;
  planned=true;wantPlan=wantSlow=false;lastPlan=now();stats.plans++;stats.planMs=+(lastPlan-t0).toFixed(2);stats.planMsMax=Math.max(stats.planMsMax,stats.planMs);
 }
 const sphere=new T.Sphere();
 function record(root:Obj,direct:boolean):Rec{
  const rec:Rec={node:root,start:R.nodes.length,end:0,dirty:false,broken:false,stale:false,castBad:false,direct,noCast:[]};
  type Info={cast:boolean;size:number;cull:boolean;box:T.Box3|null;members:Region['members']};
  const visit=(n:Obj):Info=>{const gated=opts.isGated(n),leaf=gated&&!n.visible;const i=R.add(n,gated,leaf);recOf[i]=rec;
   if(leaf)return {cast:true,size:1,cull:true,box:null,members:[]};
   const kids:Info[]=[];let cast=n.castShadow,size=1;for(const c of n.children){const k=visit(c);kids.push(k);cast||=k.cast;size+=k.size;}
   if(cast)n.children.forEach((c,j)=>{if(!kids[j].cast&&kids[j].size>=3&&c.visible)rec.noCast.push(c);});
   let cull=kids.every(k=>k.cull),box:T.Box3|null=null,members:Region['members']=[];
   if(cull&&opts.cull){if(cullableLeaf(n)){const m=n as T.Mesh,g=m.geometry,bs=g.boundingSphere!;sphere.copy(bs).applyMatrix4(n.matrixWorld);box=new T.Box3().setFromCenterAndSize(sphere.center,new T.Vector3(1,1,1).multiplyScalar(sphere.radius*2)).expandByScalar(.5);members.push({mesh:m,geo:g,bs,r:bs.radius,x:bs.center.x,y:bs.center.y,z:bs.center.z});}
    else if(!container(n))cull=false;}
   if(cull&&opts.cull)for(const k of kids){if(k.box){box=box?box.union(k.box):k.box.clone();}for(const m of k.members)members.push(m);}
   if(!cull&&opts.cull)n.children.forEach((c,j)=>{const k=kids[j];if(k.cull&&k.box)cullRoots.push({rec,node:c,box:k.box,members:k.members});});
   return {cast,size,cull,box,members};};
  const top=visit(root);rec.end=R.nodes.length;
  if(!top.cast&&top.size>=3&&root.visible)rec.noCast.push(root);
  if(opts.cull&&top.cull&&top.box)cullRoots.push({rec,node:root,box:top.box,members:top.members});
  recs.push(rec);if(!direct)install(root).rec=rec;
  return rec;
 }

 /** The renderer's walk (called by hiddenTransformGate's scene wrapper). `original` = Object3D.prototype.updateMatrixWorld. */
 function walk(force:boolean|undefined,original:Obj['updateMatrixWorld']){
  if(!opts.prune&&!opts.shvis&&!opts.cull)return original.call(scene,force);
  // The plan is made right AFTER a full walk, so its snapshots match the world matrices just computed.
  if(!planned){original.call(scene,force);plan();return;}
  stats.skipped=stats.walked=stats.dirty=0;
  // static records
  for(const rec of recs){if(rec.broken){rec.dirty=true;continue;}let f=0;
   for(let i=rec.start;i<rec.end;i++){const g=R.check(i);if(g){f|=g;movers.add(R.nodes[i]);const w=stats.why;if(g&MOVED)w.moved++;else if(g&KIDS)w.kids++;else if(g&CAST)w.cast++;else if(g&BROKEN)w.flags++;else if(R.nodes[i].matrixWorldNeedsUpdate)w.needs++;else w.shown++;}}
   if(f&&!(f&(BROKEN|MOVED|CAST)))wantPlan=true;
   if(f){rec.dirty=true;stats.dirty++;if(f&BROKEN){rec.broken=true;wantPlan=true;}if(f&MOVED){rec.stale=true;wantPlan=true;}if(f&CAST){rec.castBad=true;wantPlan=true;}}}
  if(!opts.prune){for(const rec of recs)if(!rec.broken)rec.dirty=false;original.call(scene,force);if(wantPlan&&now()-lastPlan>=1000)plan();return;}
  // mixed nodes: unchanged ones do not recompose this walk
  let sceneBroken=false;
  for(let i=0;i<M.nodes.length;i++){const n=M.nodes[i];if(mixedBroken[i]){n.matrixWorldNeedsUpdate=true;if(n===scene)sceneBroken=true;continue;}let f=M.check(i);
   // the scene's own child list changed (an area pack / room / effect added or removed): known children keep their records,
   // unknown ones are walked with force (as the old walk did); re-planned within a second
   if(n===scene&&(f&KIDS)&&!(f&FLAGS)){if(!sceneKidsChanged)stats.why.scene++;sceneKidsChanged=true;wantSlow=true;f&=~(BROKEN|UNSTABLE|KIDS|CHANGED);}
   if(f&BROKEN){mixedBroken[i]=true;wantPlan=true;n.matrixWorldNeedsUpdate=true;if(n===scene)sceneBroken=true;else movers.add(n);continue;}
   if(f&MOVED){movers.add(n);wantPlan=true;if(!n.matrixAutoUpdate)n.matrixWorldNeedsUpdate=true;continue;}
   if(n.matrixAutoUpdate){n.matrixAutoUpdate=false;tempOff.push(n);}}
  for(const n of forceList)n.matrixWorldNeedsUpdate=true;
  walking=true;
  try{
   if(sceneBroken)original.call(scene,force);
   else{// Object3D.updateMatrixWorld for the scene itself, then its children, skipping clean direct records
    const s=scene;if(s.matrixAutoUpdate)s.updateMatrix();
    if(s.matrixWorldNeedsUpdate||force){if(s.matrixWorldAutoUpdate){if(s.parent===null)s.matrixWorld.copy(s.matrix);else s.matrixWorld.multiplyMatrices(s.parent.matrixWorld,s.matrix);}s.matrixWorldNeedsUpdate=false;force=true;}
    const ch=s.children;
    if(!sceneKidsChanged)for(let i=0;i<ch.length;i++){const r=sceneKids[i];if(r&&!force&&!r.dirty){stats.skipped++;continue;}if(r)stats.walked++;ch[i].updateMatrixWorld(r?true:force);}
    else for(let i=0;i<ch.length;i++){const c=ch[i],r=sceneMap.get(c);if(r===undefined){c.updateMatrixWorld(true);continue;}if(r&&!force&&!r.dirty){stats.skipped++;continue;}if(r)stats.walked++;c.updateMatrixWorld(r?true:force);}
   }
  }finally{walking=false;for(const n of tempOff)n.matrixAutoUpdate=true;tempOff.length=0;for(const rec of recs)if(!rec.broken)rec.dirty=false;}
  if(opts.check&&++walks%30===0)runCheck();
  // re-plan at most once a second for movers / broken records; area packs streaming on the scene wait 4 s (their walk is the old one)
  if(wantPlan&&now()-lastPlan>=1000||wantSlow&&now()-lastPlan>=4000)plan();
 }

 /** Dev check: the old walk's result for every reached node, from the root, against what is stored now. */
 const mA:T.Matrix4[]=[],loc=new T.Matrix4();
 function runCheck(){stats.check.runs++;let nodes=0,bad=0;const last:string[]=[];
  const go=(n:Obj,parent:T.Matrix4|null,d:number)=>{
   if(n!==scene&&opts.isGated(n)&&!n.visible)return;
   const m=mA[d]??(mA[d]=new T.Matrix4());
   if(n.matrixAutoUpdate)loc.compose(n.position,n.quaternion,n.scale);else loc.copy(n.matrix);
   if(n.matrixWorldAutoUpdate){if(parent)m.multiplyMatrices(parent,loc);else m.copy(loc);nodes++;
    const a=m.elements,b=n.matrixWorld.elements;for(let k=0;k<16;k++)if(a[k]!==b[k]){bad++;if(last.length<6)last.push((n.name||n.type)+'<'+(n.parent?.name||n.parent?.type||'')+'> d'+(a[k]-b[k]).toExponential(1));break;}}
   else m.copy(n.matrixWorld);
   for(const c of n.children)go(c,m,d+1);};
  go(scene,null,0);stats.check.nodes=nodes;stats.check.mismatches+=bad;if(last.length){stats.check.last=last;console.warn('[lag_static_check] '+bad+' of '+nodes+' world matrices differ from the old walk',last);}}

 // ---- shadow pass + main-camera cull (outermost shadowMap.render wrapper, scene.onBeforeRender / onAfterRender) ----
 const culled:Obj[]=[],shHidden:Obj[]=[],frustum=new T.Frustum(),pm=new T.Matrix4();
 const showCulled=()=>{for(const o of culled)o.visible=true;culled.length=0;};
 const renderer=opts.renderer??null;let shadowOriginal:T.WebGLShadowMap['render']|null=null;
 if(renderer&&(opts.shvis||opts.cull)){
  shadowOriginal=renderer.shadowMap.render;const inner=shadowOriginal;
  renderer.shadowMap.render=function(this:T.WebGLShadowMap,lights:T.Light[],world:T.Scene,camera:T.Camera){
   showCulled();
   if(!opts.shvis||world!==scene||!planned||this.type===T.VSMShadowMap||this.enabled===false)return inner.call(this,lights,world,camera);
   for(const rec of recs){if(rec.broken||rec.castBad)continue;for(const o of rec.noCast)if(o.visible){o.visible=false;shHidden.push(o);}}
   stats.shvisHidden=shHidden.length;
   try{return inner.call(this,lights,world,camera);}finally{for(const o of shHidden)o.visible=true;shHidden.length=0;}
  };
 }
 const prevBefore=scene.onBeforeRender,prevAfter=scene.onAfterRender;
 if(opts.cull){
  type Hook=(this:T.Scene,r:T.WebGLRenderer,s:T.Scene,cam:T.Camera,...rest:unknown[])=>void;
  (scene as unknown as {onBeforeRender:Hook}).onBeforeRender=function(this:T.Scene,r,s,cam,...rest){(prevBefore as unknown as Hook).call(this,r,s,cam,...rest);
   if(!planned||!walkedThisRender)return;walkedThisRender=false;
   pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);frustum.setFromProjectionMatrix(pm,cam.coordinateSystem);
   regionLoop:for(const g of regions){
    let any=false;for(const o of g.nodes)if(o.visible){any=true;break;}if(!any||frustum.intersectsBox(g.box))continue;// all hidden already (viewGate) / in view
    for(const rec of g.recs)if(rec.broken||rec.stale)continue regionLoop;
    for(const m of g.members){const bs=m.bs;if(m.mesh.geometry!==m.geo||m.geo.boundingSphere!==bs||bs.radius!==m.r||bs.center.x!==m.x||bs.center.y!==m.y||bs.center.z!==m.z){wantPlan=true;for(const rec of g.recs)rec.stale=true;continue regionLoop;}}
    for(const o of g.nodes)if(o.visible){o.visible=false;culled.push(o);}}
   stats.culled=culled.length;};
  (scene as unknown as {onAfterRender:Hook}).onAfterRender=function(this:T.Scene,r,s,cam,...rest){showCulled();(prevAfter as unknown as Hook).call(this,r,s,cam,...rest);};
 }
 let walkedThisRender=false;
 return {stats,
  walk(force:boolean|undefined,original:Obj['updateMatrixWorld']){walk(force,original);walkedThisRender=true;},
  /** Code that knows `o` moves can say so (it is never part of a static record after the next plan). */
  markDynamic(o:Obj){movers.add(o);wantPlan=true;},
  replan(){wantPlan=true;lastPlan=-1e9;},
  get plan(){return {recs,movers:stats.movers};},
  dispose(){showCulled();if(renderer&&shadowOriginal)renderer.shadowMap.render=shadowOriginal;if(opts.cull){scene.onBeforeRender=prevBefore;scene.onAfterRender=prevAfter;}
   for(const n of wrapped){const st=wrap.get(n)!;if(st.own)n.updateMatrixWorld=st.prev;else delete (n as Partial<Obj>).updateMatrixWorld;}wrapped.length=0;recs=[];}};
}
