/**
 * CAM-P0k (audit 2, M1: "from the stands the stadium is not drawn"): a DEV-ONLY tracer, loaded as its own chunk only with `&camtrace=1`
 * (camViews/index.ts). It wraps `visible` on the bowl's meshes (stadium2-*), the island chunks over the bowl and chunk -6:-3 (the north
 * screen's frame) and records every hide that is still in force at the next animation frame (a render-time gate restores within the
 * frame and is only counted): its stack, the frame number and the camera-view state (view, owners, the hand-over, the stadium's view).
 * `window.__ct.report()` returns the log; `window.__ct.persistent` counts them.
 */
type O={name:string;visible:boolean;isMesh?:boolean;geometry?:{boundingSphere:{center:{clone():{applyMatrix4(m:unknown):{x:number;z:number}}}}|null;computeBoundingSphere():void};matrixWorld:unknown;parent:O|null;traverse(f:(o:O)=>void):void};
type W={__fi2?:{scene?:O;camera:{position:{x:number;y:number;z:number}};player:{root:{position:{x:number;y:number;z:number}}}};__fiCV?:{d?:{view?:string;debug?():{owners?:string[];writing?:boolean}}};
 __fiCamLow?:{on:boolean;allow:boolean};__fiStadium2Land?:{S2RT?:{hub?:{view?():string}|null}}|null;__ct?:unknown};
export function installCamTrace(){
 const w=globalThis as unknown as W;if(w.__ct)return;
 const T={frame:0,persistent:0,objs:new Set<O>(),pend:new Map<O,{n:string;f:number;s:unknown;stk:string;per?:boolean}>(),log:[] as unknown[],
  report(clear=true){const out={frame:T.frame,persistent:T.persistent,log:T.log.slice(-60)};if(clear)T.log.length=0;return out;}};w.__ct=T;
 const st=()=>{const F=w.__fi2!,d=w.__fiCV?.d;let db:{owners?:string[];writing?:boolean}={};try{db=d?.debug?.()??{};}catch{/* */}const c=F.camera.position,P=F.player.root.position;
  let hub:string|null=null;try{hub=w.__fiStadium2Land?.S2RT?.hub?.view?.()??null;}catch{/* */}
  return {v:d?.view,own:(db.owners||[]).join('+'),wr:db.writing,low:w.__fiCamLow?`${+w.__fiCamLow.on}${+w.__fiCamLow.allow}`:'-',hub,cam:[c.x,c.y,c.z].map(Math.round),pos:[P.x,P.y,P.z].map(Math.round)};};
 const stk=()=>(new Error().stack||'').split('\n').slice(3,10).map(s=>s.trim()).join(' < ');
 const want=(o:O)=>{if(!o.name)return false;if(o.name.startsWith('stadium2-')||o.name.startsWith('island-chunk--6:-3'))return true;
  if(o.name.startsWith('island-chunk-')&&o.isMesh&&o.geometry){const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();const c=g.boundingSphere!.center.clone().applyMatrix4(o.matrixWorld);return Math.abs(c.x+287)<95&&Math.abs(c.z+53)<115;}return false;};
 const trap=(o:O)=>{if(T.objs.has(o))return;T.objs.add(o);let v=o.visible;
  Object.defineProperty(o,'visible',{configurable:true,enumerable:true,get(){return v;},set(n:boolean){n=!!n;if(n===v)return;v=n;if(!n)T.pend.set(o,{n:o.name,f:T.frame,s:st(),stk:stk()});else T.pend.delete(o);}});};
 const scan=()=>{w.__fi2?.scene?.traverse(o=>{if(want(o))trap(o);});};
 const tick=()=>{T.frame++;for(const [o,p] of T.pend)if(!o.visible&&!p.per&&T.frame-p.f>=1){p.per=true;T.persistent++;T.log.push(p);if(T.log.length>400)T.log.shift();console.warn('[camtrace] persistent hide',p.n,p.f,p.s,p.stk);}requestAnimationFrame(tick);};
 scan();setInterval(scan,1000);requestAnimationFrame(tick);
}
