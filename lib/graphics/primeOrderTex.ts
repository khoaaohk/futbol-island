import * as T from 'three';
/** prime-order tex (Dec 8 2026, PRIME-ORDER-DEC8.md; DARK `&lag_primeorder=1`, part `tex`): the first-view texture rule (Town's upload gate
 *  uploads only what the REAL spawn view can draw) and the drip that uploads the rest after frame 0. Its own chunk since rc-33 (bundle
 *  trim): lib/graphics/primeOrder.ts fetches it only with the part on and hands it to the gate (poTexScope). */
export const PO_DRIP_BYTES=1.5*1048576,PO_DRIP_AFTER_MS=2500,PO_DRIP_CALM_MS=40,PO_NEAR_M=30,PO_SUN_BOX_M=70,PO_FOV_PAD=12,PO_ASPECT_PAD=1.3;
let beaconFn:(s:string)=>void=()=>{};
export function poTexBeacon(fn:(s:string)=>void):void{beaconFn=fn;}
/** The spawn camera's own frustum, widened by PO_FOV_PAD degrees and PO_ASPECT_PAD (the first frame's follow adjustment). */
export function poViewFrustum(view:T.Camera):T.Frustum|null{
 const src=view as T.PerspectiveCamera;if(!src.isPerspectiveCamera)return null;
 const cam=src.clone();cam.fov=Math.min(150,src.fov+PO_FOV_PAD);cam.aspect=src.aspect*PO_ASPECT_PAD;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
 return new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
}
const sph=new T.Sphere();
/** Pure-ish: does the first view need this mesh's textures? Inside the widened real frustum, within PO_NEAR_M of the camera, or an
 *  alpha-tested shadow caster within PO_SUN_BOX_M (its map is sampled by the shadow pass). */
export function poNeedsTextures(fr:T.Frustum|null,camPos:{x:number;z:number},centre:T.Vector3,radius:number,alphaCaster:boolean):boolean{
 if(!fr)return true;const d=Math.hypot(centre.x-camPos.x,centre.z-camPos.z)-radius;
 if(d<=PO_NEAR_M)return true;if(alphaCaster&&d<=PO_SUN_BOX_M)return true;
 sph.center.copy(centre);sph.radius=radius;return fr.intersectsSphere(sph);
}
type Deferred={t:T.Texture;bytes:number};
const deferred:Deferred[]=[];let deferBytes=0,dripStarted=false;
/** The gate hands over the textures it left out (bytes as the gate counts them). */
export function poDeferTextures(list:readonly Deferred[]):void{for(const d of list){deferred.push(d);deferBytes+=d.bytes;}
 beaconFn(`po:defer ${list.length} ${(deferBytes/1048576).toFixed(1)}MB`);}
export function poDeferredCount():number{return deferred.length;}
/** After frame 0: PO_DRIP_AFTER_MS later, PO_DRIP_BYTES per calm frame (previous frame < PO_DRIP_CALM_MS), until none is left. A texture
 *  three already uploaded (drawn meanwhile) costs a bind only. */
export function poStartDrip(renderer:T.WebGLRenderer,gone:()=>boolean):void{
 if(dripStarted||!deferred.length)return;dripStarted=true;const t0=performance.now();let last=0,n=0,b=0;
 const step=(t:number)=>{if(gone()){deferred.length=0;return;}const dt=last?t-last:1e9;last=t;
  if(t-t0>=PO_DRIP_AFTER_MS&&dt<PO_DRIP_CALM_MS&&typeof document!=='undefined'&&!document.hidden){let sent=0;
   while(deferred.length&&sent<PO_DRIP_BYTES){const d=deferred.shift()!;sent+=d.bytes;try{renderer.initTexture(d.t);n++;b+=d.bytes;}catch{/* uploads at its first draw */}}}
  if(deferred.length)requestAnimationFrame(step);else beaconFn(`po:drip ${n} ${(b/1048576).toFixed(1)}MB ${Math.round(performance.now()-t0)}`);};
 requestAnimationFrame(step);
}
