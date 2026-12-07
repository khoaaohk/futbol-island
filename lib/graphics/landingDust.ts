import * as T from 'three';
import {comicFx,fxMaterial,fxQuad,fxRoll,fxStep,fxInst} from './comicFx';
/**
 * A small dust puff where a hop lands (Oct 13 2026, user: "when going down the mountain, have it jump off ledges and animate the
 * landing"). One instanced mesh of PUFFS low-poly puffs (one draw call, only while a puff plays, ~0.6 s), pooled: a new landing
 * reuses the oldest slots. Tinted for grass or sand; size and spread grow with the landing's strength (0…1). No per-frame work
 * once the puffs have faded (update returns at once).
 */
const PUFFS=24,PER_LANDING=8,LIFE=.6;
export function createLandingDust(){
 // Comic look: scalloped cloud shapes (flat, inked, two tones) that pop and shrink on twos; the same 24-instance draw.
 const fx=comicFx(),geometry:T.BufferGeometry=fx?fxQuad('puff',.5):new T.IcosahedronGeometry(.45,0),material=fx?fxMaterial({color:'#ffffff',billboard:true,spin:true,name:'comic-fx-dust'}):new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.7,depthWrite:false});
 const Z=new T.Vector3(0,0,1),WHITE=new T.Color('#fff7e6');
 const mesh=fxInst(new T.InstancedMesh(geometry,material,PUFFS));mesh.name='landing-dust';mesh.frustumCulled=false;mesh.visible=false;mesh.count=PUFFS;
 mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(PUFFS*3),3);
 const puffs=Array.from({length:PUFFS},()=>({age:LIFE,x:0,y:0,z:0,vx:0,vy:0,vz:0,size:1}));
 const M=new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),S=new T.Vector3(),C=new T.Color(),GRASS=new T.Color('#b9b48a'),SAND=new T.Color('#f3e3bd');
 let cursor=0,live=0,warmLeft=0;
 return {root:mesh,
  /** play-snags (Dec 7 2026, real XS: one 427 ms GPU frame at the session's first puff, no program link): draw the mesh ONCE with every
   *  instance at scale 0 (degenerate quads: no pixel), so its first draw (pipeline for the instanced layout, instance buffers, texture
   *  bind) is paid in an idle moment early, not on the first kick. Hidden again on the second update. No-op while a puff plays. */
  warm(){if(live>0||mesh.visible)return false;M.makeScale(0,0,0);for(let i=0;i<PUFFS;i++){puffs[i].age=LIFE;mesh.setMatrixAt(i,M);}mesh.instanceMatrix.needsUpdate=true;
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.visible=true;warmLeft=2;return true;},
  /** A landing at (x, y, z): strength 0…1, sand true on a beach. Reduced motion: a smaller, slower puff. */
  trigger(x:number,y:number,z:number,strength:number,sand:boolean,reduced=false){
   const s=Math.max(.2,Math.min(1,strength)),n=reduced?4:PER_LANDING;C.copy(sand?SAND:GRASS);if(fx)C.lerp(WHITE,.5);
   for(let i=0;i<n;i++){const slot=cursor,p=puffs[slot];cursor=(cursor+1)%PUFFS;const a=i/n*Math.PI*2+Math.random()*.5,sp=(1.2+2.6*s)*(reduced?.5:1)*(.7+Math.random()*.5);
    Object.assign(p,{age:0,x:x+Math.cos(a)*.3,y:y+.1,z:z+Math.sin(a)*.3,vx:Math.cos(a)*sp,vy:(.6+1.2*s)*(reduced?.5:1),vz:Math.sin(a)*sp,size:.5+.7*s});
    mesh.setColorAt(slot,C);}
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;live=LIFE;mesh.visible=true;},
  update(dt:number){
   if(warmLeft>0&&--warmLeft===0&&live<=0)mesh.visible=false;
   if(live<=0)return;live-=dt;let any=false;
   for(let i=0;i<PUFFS;i++){const p=puffs[i];
    if(p.age>=LIFE){M.makeScale(0,0,0);mesh.setMatrixAt(i,M);continue;}
    p.age+=dt;any=true;const k=Math.exp(-dt*5);p.vx*=k;p.vz*=k;p.vy*=k;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
    const t=Math.min(1,(fx?fxStep(p.age):p.age)/LIFE),grow=fx?p.size*(t<.18?.45+t*4.2:1.2*(1-(t-.18)/.82*(t-.18)/.82)):p.size*(.5+1.1*t)*(1-t*t);
    M.compose(P.set(p.x,p.y,p.z),fx?Q.setFromAxisAngle(Z,fxRoll(i)*.4):Q.identity(),S.set(grow,grow*(fx?.8:.7),grow));mesh.setMatrixAt(i,M);}
   mesh.instanceMatrix.needsUpdate=true;material.opacity=.7;
   if(!any||live<=0){/* audit 3: no instance keeps a scale inside the hidden mesh */M.makeScale(0,0,0);for(let i=0;i<PUFFS;i++){puffs[i].age=LIFE;mesh.setMatrixAt(i,M);}mesh.visible=false;live=0;}},
  dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();mesh.dispose();}};
}
