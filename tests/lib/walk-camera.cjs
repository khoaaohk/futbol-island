// The camera on foot (lib/town/camViews) on the built island, without a page: its own boxes, floors and grounds, and what the picture leaves out.
const fs=require('node:fs'),path=require('node:path');const {groundWorld,base}=require('./ground-world.cjs'),{drawnRays}=require('./drawn-rays.cjs');const FILE='lib/town/camViews/index.ts',ARM='lib/town/camViews/oneArm.ts';
/** arm: another commit's oneArm.ts (FI_ONEARM=<commit>, to see a check fail before a fix) */
exports.cameraWorld=async(search='?look=comic&lag_stadium2=1',arm=process.env.FI_ONEARM)=>{const sources={[FILE]:fs.readFileSync(path.join(base,FILE),'utf8')+'\nexport const testCtx=armCtx,testFrom=(y:number,f:number)=>{groundFrom=y+1;floorY=f;},testHost=(v:unknown)=>{(g as {__fi2?:unknown}).__fi2=v;};\n'};
 if(arm)sources[ARM]=require('node:child_process').execFileSync('git',['show',arm+':'+ARM],{cwd:base,encoding:'utf8'});
 const W=await groundWorld(search,'',{sources}),{L,T,travel,world,V}=W;L('lib/town/roofSlope.ts').installRoofSlope(travel,world);
 const I=L(FILE),C=L('lib/town/camViews/core.ts'),DF=L('lib/town/drawnFloor.ts');Object.assign(travel,{soil:V.fieldSurfaceHeight,drawn:{floor:DF.drawnFloor,y:DF.drawnY}});I.testHost({world,rooftop:travel});const ctxOf=I.testCtx(),R=drawnRays(T,W.scene,(o,m)=>m.transparent&&(m.opacity??1)<.9||/shadow|ground-glow|ocean|sky|cloud|beam/i.test(o.name||''));
 /** One rider of the camera: at(x, z, heading) = the settled picture there. */
 const camera=({view='behind',phone=false}={})=>{const asp=phone?393/760:1.6,cam=new T.PerspectiveCamera(40,asp,1,500),d=C.createDirector(ctxOf,{fast:true,ctl:'a2',one:true,pull:true}),tgt=new T.Vector3(),P={x:0,y:0,z:0,f:0};let set=false,first=true;
  const draw=dt=>{I.testFrom(P.y,travel.surface(P.x,P.z,P.y+1));d.unlay(cam);d.pre(cam);tgt.set(P.x+18,P.y+23,P.z+30);cam.position.copy(tgt);cam.lookAt(P.x+2,P.y,P.z-3);d.post(cam,{dt,px:P.x,py:P.y,pz:P.z,face:P.f,vx:0,vz:0,jv:0,bits:0,reduced:false,phone,lowFar:150,camFar:300,ride:false,lift:0,alt:0});d.end(cam);cam.updateMatrixWorld();};
  const at=(x,z,f,y=travel.surface(x,z,99),n=3)=>{Object.assign(P,{x,y,z,f});if(!set){draw(1/60);d.setView(view,true);set=true;}if(d.faceTo)d.faceTo(f);for(let i=0;i<n;i++)draw(i?1/30:0);return picture();};
  /** what the lens sees: faults = the share of the picture where the floor (roof, deck, ground) is cut away before the lens */
  const picture=()=>{const c=cam.position,e=cam.matrixWorld.elements,o=d.debug().one,clip=o?o[6]:0,th=Math.tan(cam.fov*Math.PI/360),tw=th*cam.aspect,r=Math.hypot(P.x-c.x,P.z-c.z)||1,hx=(P.x-c.x)/r,hz=(P.z-c.z)/r;let cut=0,n=0,where=null;
   for(let j=0;j<13;j++)for(let i=0;i<9;i++){const a=(i-4)/4.05,b=-.99+j*.11,D=[-e[8]+e[0]*a*tw+e[4]*b*th,-e[9]+e[1]*a*tw+e[5]*b*th,-e[10]+e[2]*a*tw+e[6]*b*th];n++;let q=cam.near;if(clip>0){const v=D[0]*hx+D[2]*hz;if(v>1e-3)q=Math.max(q,(r-clip)/v);}
    const h=R.ray([c.x,c.y,c.z],D,q,.02);if(h&&h.n[1]>.3&&h.p[1]<P.y+1/* not the top of a storey the lens stands in */&&Math.abs(travel.surface(h.p[0],h.p[2],h.p[1]+.5)-h.p[1])<.35){cut++;where??=[h.m.name.slice(0,20),...h.p.map(v=>+v.toFixed(1)),+h.t.toFixed(2)];}}
   /* the player's shins and hips behind a floor (a ridge) */let hid=0;for(const y of [.35,.9]){const D=[P.x-c.x,P.y+y-c.y,P.z-c.z],h=R.ray([c.x,c.y,c.z],D,.97,cam.near/r);if(h&&h.n[1]>.3)hid++;}
   const floor=travel.surface(c.x,c.z,P.y+3);return {hid,x:P.x,z:P.z,f:P.f,y:P.y,cut:cut/n,where,over:c.y-floor,r,near:cam.near,one:o,cam:[c.x,c.y,c.z].map(v=>+v.toFixed(2)),hd:d.debug().hd};};
  return {at,draw,P,d,cam,picture};};
 return {...W,R,camera,ctxOf,C,I};};
