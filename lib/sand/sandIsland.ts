/**
 * SANDCASTLE (Dec 21 2026, `lag_sand`, DARK): the island side. Loaded by lib/town/sandLazy.ts ONLY when the switch is on; with the
 * switch off none of this (nor the sim, the view, the HUD) is requested.
 *  - a cheap static preview of each spot's castle on the real beach: one small merged mesh a spot (the built bump on a 25 cm grid +
 *    its towers, flags and a red bucket), existing material type, no light, no animation, no shadow; built the first time the
 *    player comes within PREVIEW_NEAR metres, rebuilt when a castle changes, frustum-culled like any prop;
 *  - the "Build" pill at a spot (the island's own store-enter-prompt, arbitrated by Town's HUD focus like every other prompt);
 *  - Build: the view's chunks (lib/sand/sandRoom.ts + components/sand/SandHud.tsx) load, the island pauses, the camera zooms in.
 * Idle cost: update() = 8 squared distances at 4 Hz inside Town's frame; nothing else runs.
 * SAND-2: a built preview is SOLID: its towers (round) and its walls (0.5 m boxes where the castle stands > 25 cm) join the island's
 * ground obstacles while the preview exists (at most 90 a castle; the obstacle grid re-buckets on the length change).
 */
import * as T from 'three';
import {SAND_SPOTS,SAND_REACH,PREVIEW,previewField,spotToWorld,type SandSpot} from './sandSpots';
import {baseAt} from './sandSim';
import type {SandSlot,SandPorts,SandPromptArgs} from '../town/sandLazy';
import {retryImport} from '../retryImport';

const PREVIEW_NEAR=170,CHECK_MS=250,FLAGS=['#e5484d','#f5b83d','#3d7ef5','#2fa86a','#f08ac0','#f4f1e6'];
/** SAND-9: the GPU sand + water engine, its own chunk, is the main one (owner, Dec 21); `&sand_engine=1` = the classic one, which also steps in where the new one cannot run. */
export const WIDE=(()=>{try{return new URLSearchParams(window.location.search).get('sand_engine')!=='1';}catch{return false;}})();
/** SAND-13: the sandbar (sea on both sides) needs the new engine: on a device or link without it, its castle is not there. */
export function spotsFor(r:T.WebGLRenderer):readonly SandSpot[]{let ok=WIDE;try{const gl=r.getContext();ok=ok&&typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext&&!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'));}catch{ok=false;}return ok?SAND_SPOTS:SAND_SPOTS.filter(s=>!s.bar);}
const SAND_A=new T.Color('#ecd9a6'),SAND_B=new T.Color('#d9bf86');

type Ob={x:number;z:number;w:number;d:number;cornerRadius?:number};
/** The castle's footprint as island obstacles. */
function previewObstacles(spot:SandSpot,f:ReturnType<typeof previewField>):Ob[]{const out:Ob[]=[];
 for(const t of f.towers){const w=spotToWorld(spot,t.x,t.z);out.push({x:w.x,z:w.z,w:.94,d:.94,cornerRadius:.47});}
 const k=2/* 2 preview cells = 0.5 m */;for(let j=0;j<f.nz;j+=k)for(let i=0;i<f.nx;i+=k){let m=0;for(let b=0;b<k&&j+b<f.nz;b++)for(let a=0;a<k&&i+a<f.nx;a++)m=Math.max(m,f.bump[(j+b)*f.nx+i+a]);
  if(m<.25||out.length>=90)continue;const x=f.x0+(i+.5)*PREVIEW.step,z=f.z0+(j+.5)*PREVIEW.step;if(f.towers.some(t=>Math.hypot(t.x-x,t.z-z)<.5))continue;
  const w=spotToWorld(spot,x,z);out.push({x:w.x,z:w.z,w:.5,d:.5});}
 /* the bar is the only way on foot between two islands: a lane beside its castle stays open */if(spot.bar){const all=out.splice(0);for(const o of all)if((o.x-spot.x)*-spot.sx+(o.z-spot.z)*-spot.sz<0)out.push(o);return out;}
 const bk=spotToWorld(spot,12.4,10.6);out.push({x:bk.x,z:bk.z,w:.5,d:.5,cornerRadius:.25});return out;}
function buildPreview(spot:SandSpot,mat:T.Material):T.Mesh{
 const f=previewField(spot,WIDE),P:number[]=[],N:number[]=[],C:number[]=[],c=new T.Color(),a=new T.Vector3(),b=new T.Vector3(),nn=new T.Vector3();
 const W=(px:number,py:number,pz:number)=>{const w=spotToWorld(spot,px,pz);return new T.Vector3(w.x,spot.y+py,w.z);};
 const tri=(p0:T.Vector3,p1:T.Vector3,p2:T.Vector3,col:T.Color)=>{a.subVectors(p1,p0);b.subVectors(p2,p0);nn.crossVectors(a,b).normalize();if(nn.y<0){const t=p1;p1=p2;p2=t;nn.negate();}
  for(const p of [p0,p1,p2]){P.push(p.x,p.y,p.z);N.push(nn.x,nn.y,nn.z);C.push(col.r,col.g,col.b);}};
 // the built bump (only where something stands)
 const H=(i:number,j:number)=>f.bump[j*f.nx+i];
 for(let j=0;j<f.nz-1;j++)for(let i=0;i<f.nx-1;i++){const h00=H(i,j),h10=H(i+1,j),h01=H(i,j+1),h11=H(i+1,j+1);if(Math.max(h00,h10,h01,h11)<.04)continue;
  const x=f.x0+i*PREVIEW.step,z=f.z0+j*PREVIEW.step,s=PREVIEW.step,p00=W(x,h00,z),p10=W(x+s,h10,z),p01=W(x,h01,z+s),p11=W(x+s,h11,z+s);
  c.copy(SAND_B).lerp(SAND_A,Math.min(1,(h00+h11)*.9));tri(p00,p01,p10,c);tri(p10,p01,p11,c);}
 // towers: a drum, a flag
 const box=(cx:number,cy:number,cz:number,sx:number,sy:number,sz:number,col:T.Color)=>{const g=new T.BoxGeometry(sx,sy,sz).toNonIndexed(),p=g.getAttribute('position');
  for(let k=0;k<p.count;k+=3){const v=[0,1,2].map(m=>W(cx+p.getX(k+m),cy+p.getY(k+m),cz+p.getZ(k+m)));tri(v[0],v[1],v[2],col);}g.dispose();};
 for(const t of f.towers){const g=new T.CylinderGeometry(.4,.47,t.h,10,1,false).toNonIndexed(),p=g.getAttribute('position'),gy=Math.max(0,t.g-baseAt(t.z));
  for(let k=0;k<p.count;k+=3){const v=[0,1,2].map(m=>W(t.x+p.getX(k+m),gy+t.h/2+p.getY(k+m),t.z+p.getZ(k+m)));tri(v[0],v[1],v[2],SAND_A);}g.dispose();
  if(t.flag<0)continue;/* SAND-10: its flag was taken off */
  box(t.x,gy+t.h+.38,t.z,.04,.76,.04,c.set('#6b4d33'));const fc=new T.Color(FLAGS[t.flag%FLAGS.length]),y=gy+t.h;
  tri(W(t.x,y+.76,t.z),W(t.x,y+.54,t.z),W(t.x+.36,y+.65,t.z),fc);tri(W(t.x,y+.76,t.z+.01),W(t.x+.36,y+.65,t.z+.01),W(t.x,y+.54,t.z+.01),fc);}
 // the bucket that says "you can build here"
 {const g=new T.CylinderGeometry(.24,.18,.36,10,1,false).toNonIndexed(),p=g.getAttribute('position'),red=new T.Color('#d8433f');
  for(let k=0;k<p.count;k+=3){const v=[0,1,2].map(m=>W(12.4+p.getX(k+m),.18+p.getY(k+m),10.6+p.getZ(k+m)));tri(v[0],v[1],v[2],red);}g.dispose();}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(P,3));geo.setAttribute('normal',new T.Float32BufferAttribute(N,3));geo.setAttribute('color',new T.Float32BufferAttribute(C,3));geo.computeBoundingSphere();
 const m=new T.Mesh(geo,mat);m.name='sand-castle-'+spot.id;m.matrixAutoUpdate=false;m.castShadow=false;m.receiveShadow=false;m.userData.obs=previewObstacles(spot,f);return m;}

export function mountSand(ports:SandPorts,slot:SandSlot):()=>void{
 const mat=new T.MeshLambertMaterial({vertexColors:true}),SPOTS=spotsFor(ports.renderer);
 const previews=new Map<string,T.Mesh>();let next=0,near:SandSpot|null=null,nearD=Infinity,button:HTMLButtonElement|null=null,opening=false,inside=false,gone=false;
 const anchor=new T.Vector3();let dressMat:T.MeshLambertMaterial|null=null;
 const unblock=(m:T.Mesh)=>{const obs=ports.obs,mine=m.userData.obs as Ob[]|undefined;if(!obs||!mine)return;for(const o of mine){const k=obs.indexOf(o);if(k>=0)obs.splice(k,1);}};
 const drop=(id:string)=>{const m=previews.get(id);if(m){unblock(m);m.removeFromParent();for(const c of m.children)(c as T.Mesh).geometry.dispose();m.geometry.dispose();previews.delete(id);}};
 /* SAND-13: what grows and lies round this beach (sandDress.ts, loaded when the first beach comes near) */const dressUp=(s:SandSpot,m:T.Mesh)=>{void retryImport(()=>import('./sandDress')).then(D=>{if(gone||previews.get(s.id)!==m)return;const items=D.dressItems(s),g=D.dressGeometry(items,()=>0,true);if(!g)return;
  dressMat??=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});const d=new T.Mesh(g,dressMat);d.name='sand-castle-dress-'+s.id;d.matrixAutoUpdate=false;const ix=-s.sx,iz=-s.sz,o=spotToWorld(s,0,0);d.matrix.set(iz,0,ix,o.x,0,1,0,s.y,-ix,0,iz,o.z,0,0,0,1);m.add(d);m.updateMatrixWorld(true);const mine=D.dressObstacles(s,items) as Ob[];(m.userData.obs as Ob[]).push(...mine);ports.obs?.push(...mine);}).catch(()=>{/* no dressing: the beach works without */});};
 const ensure=(s:SandSpot)=>{if(previews.has(s.id))return;try{const m=buildPreview(s,mat);ports.scene.add(m);m.updateMatrixWorld(true);previews.set(s.id,m);ports.obs?.push(...(m.userData.obs as Ob[]));dressUp(s,m);}catch(e){console.error('sand castle preview failed',e);}};
 async function enter(spot:SandSpot){if(opening||inside||gone)return;opening=true;if(button)button.textContent='Opening…';
  try{const [R,H,React,Dom,P]=await Promise.all([retryImport(()=>import('./sandRoom')),retryImport(()=>import('../../components/sand/SandHud')),import('react'),import('react-dom/client'),WIDE?retryImport(()=>import('./sandEnginePhysics')):null]);
   if(gone)return;ports.onOpen();
   const host=document.createElement('div');host.setAttribute('data-sand-host','');document.body.appendChild(host);const root=Dom.createRoot(host);
   const pv=previews.get(spot.id);if(pv)pv.visible=false;
   const room=R.createSandRoom({people:ports.people,scene:ports.scene,renderer:ports.renderer,camera:ports.camera,spot,engine:P?.createPhysicsEngine,obstacles:WIDE&&ports.obs?ports.obs.filter(o=>!(pv?.userData.obs as Ob[]|undefined)?.includes(o)):undefined,onClosed:()=>{inside=false;root.unmount();host.remove();drop(spot.id);ensure(spot);next=0;}});
   inside=true;room.open();root.render(React.createElement(H.default,{room}));
  }catch(e){console.error('sand castle failed to open',e);inside=false;}
  finally{opening=false;if(button)button.textContent='Build';}}
 slot.u=(c:SandPromptArgs)=>{
  if(inside)return null;const t=performance.now();
  if(t>=next){next=t+CHECK_MS;near=null;nearD=Infinity;
   for(const s of SPOTS){const d=Math.hypot(s.x-c.x,s.z-c.z);if(d<PREVIEW_NEAR)ensure(s);if(d<nearD){nearD=d;near=d<SAND_REACH?s:null;}}}
  /* SAND-14: on the slim bar the sea starts 2 m from the castle: who stands in it there may build too */const spot=near&&(c.onFoot||near.bar&&c.wading)&&c.canEnter?near:null,key=spot?'sand:'+spot.id:null;
  if(!button&&spot){const host=c.ui<HTMLElement>('[data-cafe-go]')?.parentElement;if(host){button=document.createElement('button');button.type='button';button.className='store-enter-prompt';button.setAttribute('data-sand-go','');button.textContent='Build';button.hidden=true;
    button.addEventListener('click',()=>{if(near)void enter(near);});host.appendChild(button);}}
  if(button){let hidden=!(spot&&c.focusKey===key);
   if(!hidden&&spot){anchor.set(spot.x,spot.y+1.5,spot.z).project(c.camera);hidden=anchor.z<-1||anchor.z>1;
    if(!hidden){button.setAttribute('aria-label',`Build at the ${spot.title} sand castle`);c.place(button,Math.max(75,Math.min(c.width-75,(anchor.x+1)*c.width/2)),Math.max(90,Math.min(c.height-160,(1-anchor.y)*c.height/2)));}}
   c.hide(button,hidden&&!opening);}
  return spot&&key?{key,distance:nearD}:null;};
 // probes / tests: open a spot without walking (the pill does the same)
 (window as unknown as {__sandIsland?:unknown}).__sandIsland={spots:SPOTS,open:(id:string)=>{const s=SPOTS.find(x=>x.id===id);return s?enter(s):Promise.resolve();},get inside(){return inside;},previews};
 return()=>{gone=true;slot.u=null;button?.remove();for(const id of [...previews.keys()])drop(id);mat.dispose();dressMat?.dispose();delete (window as unknown as {__sandIsland?:unknown}).__sandIsland;};
}
