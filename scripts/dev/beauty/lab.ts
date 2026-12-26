/** Dev only: the whole island, built as a slow phone builds it (?prebuilt=0), alone on a page with the game's own sky, lamps, shadows and comic look: buildings and trees looked at within
 *  a minute of a change, without a Next build. node scripts/dev/beauty/lab.cjs (pictures) ; the last word is always the real build. */
import * as T from 'three';
type Any=any;// eslint-disable-line @typescript-eslint/no-explicit-any
(async()=>{
 const say=(s:string)=>console.log('lab: '+s+' '+Math.round(performance.now()));const t0=performance.now(),land=await import('../../../lib/town/stadium2Land');say('land');await land.s2Enter(land,s=>say(s),()=>false);say('entered');
 await import('../../../components/root/seaReturn');
 const {createSkyDome}=await import('../../../lib/graphics/skyDome'),{attachHorizonHaze}=await import('../../../lib/graphics/horizonHaze'),{createIslandLighting}=await import('../../../lib/graphics/islandLighting'),{installComicLook}=await import('../../../lib/graphics/comicLook'),
  {createIslandShadowFit,SUN_OFFSET}=await import('../../../lib/graphics/islandShadows'),{setSkySeaGlow,setSunGlitter,setWaterDetail}=await import('../../../lib/graphics/waterSurface');
 await import('../../../lib/graphics/shadowEdgeFade');const W=await import('../../../lib/town/world');say('modules');
 const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});const errs:string[]=[];
 R.debug.onShaderError=(gl:Any,p:Any,v:Any,f:Any)=>{const bad=(s:Any)=>{const log=gl.getShaderInfoLog(s)||'';const src=(gl.getShaderSource(s)||'').split('\n');const n=+(/ERROR: \d+:(\d+)/.exec(log)?.[1]??0);return log.slice(0,300)+' >> '+(src[n-1]??'').slice(0,300);};const m='SHADER '+bad(v)+bad(f);errs.push(m);console.error(m);};
 R.setPixelRatio(devicePixelRatio);R.setSize(innerWidth,innerHeight);document.body.appendChild(R.domElement);R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.outputColorSpace=T.SRGBColorSpace;installComicLook(R);
 const scene=new T.Scene();scene.background=new T.Color('#e8b98b');attachHorizonHaze(scene);const cam=new T.PerspectiveCamera(40,innerWidth/innerHeight,1,500);cam.layers.enable(1);
 const hemi=new T.HemisphereLight('#ffe0aa','#9b785c',2),sun=new T.DirectionalLight('#ffc477',3);sun.position.set(...(SUN_OFFSET as Any as [number,number,number]));sun.castShadow=true;const size=innerWidth<600?1024:2048;sun.shadow.mapSize.set(size,size);Object.assign(sun.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:1,far:100});sun.shadow.bias=-.0002;sun.shadow.radius=3;
 scene.add(hemi,sun,sun.target);const light=createIslandLighting(scene,hemi,sun,R),sky=createSkyDome(scene.background as T.Color);scene.add(sky.mesh);setSkySeaGlow(sky.glow);
 const world=W.buildTown(scene) as Any,fields=(await import('../../../lib/town/fields')).buildFormatFields(scene) as Any,fit=createIslandShadowFit(sun);say('built');await new Promise<void>(r=>{const t=setTimeout(()=>{say('no shore');r();},20000);try{world.islandShore.bake(R,scene,(how:string)=>{clearTimeout(t);say('shore '+how);r();});}catch(e){say('shore '+e);r();}});setWaterDetail(innerWidth<600?1:2);setSunGlitter(1);
 const time=(n:number)=>{const gl=R.getContext(),px=new Uint8Array(4),a:number[]=[];for(let i=0;i<n;i++){const t=performance.now();R.shadowMap.needsUpdate=true;R.render(scene,cam);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);a.push(performance.now()-t);}a.sort((x,y)=>x-y);return a[a.length>>1];};
 (window as Any).lab={T,R,scene,world,cam,errs,ms:performance.now()-t0,buildings:world.buildings.map((b:Any)=>[b.name,b.x,b.z,b.w,b.d,b.height]),
  look(mode:'day'|'sunset'|'night',p:number[],q:number[],fov=40){light.update(mode,1,true);world.updateTrafficSignals(mode);try{fields.updateLighting(mode,cam,null,1,true,false,cam.position);}catch{/* no field lamps */}
   cam.fov=fov;cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();cam.position.set(p[0],p[1],p[2]);cam.up.set(0,1,0);cam.lookAt(q[0],q[1],q[2]);cam.updateMatrixWorld();sky.update(cam,mode,1,false);world.updateWater(.05,false);
   fit.invalidate();fit.update(cam);sun.updateMatrixWorld();sun.target.updateMatrixWorld();R.shadowMap.needsUpdate=true;R.render(scene,cam);R.render(scene,cam);return {calls:R.info.render.calls,tris:R.info.render.triangles,programs:R.info.programs?.length};},time};
 (window as Any).labReady=true;
})().catch(e=>{(window as Any).labFail=String(e&&e.stack||e);console.error('LAB',e);});
