/**
 * SAND-9 (Dec 21 2026, `lag_sand`, `&sand_engine=2`): palms, huts and umbrellas on the building ground. The plot is drawn over the island's
 * frozen picture, so whatever stands there would be painted over with sand. Their depth goes in first (nothing else: no colour, no light), so
 * the sand and the water pass BEHIND them. Proxies share the island's geometries; made once when the view opens, nothing to free but the material.
 * Cost: at most MOST depth-only draws a frame, only at beaches where something stands in the plot (none: no cost at all).
 */
import * as T from 'three';
import type {SandBounds} from './sandEngine';
const MOST=48,/** only what is taller than this belongs to the place (palms, umbrellas, huts, rails' posts): the player, shells, starfish and little castles are covered by the sand while building */TALL=2.2,/** island metres: what is lower than this is the ground itself */FLOOR=.03;
export const MOVERS=/character|player|avatar|bean|npc|person|people|crowd|coach|passenger|walker|rider|vehicle|scooter|board|bike|cart|jet|backpack|tag|bubble|bird|gull|crab|turtle|cat|dog|ball|trail|ring|marker/i;
/** people and animals: anything under a skinned or `player` group */
const moves=(o:T.Object3D)=>{for(let p:T.Object3D|null=o;p;p=p.parent)if(MOVERS.test(p.name))return true;return false;};
export function standingOn(island:T.Object3D,root:T.Matrix4,area:SandBounds):T.Scene|null{
 const mid=new T.Vector3(area.x0+area.w/2,0,area.z0+area.d/2).applyMatrix4(root),R=Math.hypot(area.w,area.d)/2+1,inv=root.clone().invert(),p=new T.Vector3(),m=new T.Matrix4(),s=new T.Sphere(),box=new T.Box3();
 const over=(x:number,y:number,z:number,r:number)=>{p.set(x,y,z).applyMatrix4(inv);return p.x>area.x0-r&&p.x<area.x0+area.w+r&&p.z>area.z0-r&&p.z<area.z0+area.d+r;};
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false});mat.onBeforeCompile=q=>{q.vertexShader='varying float vUp;\n'+q.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec4 upW=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nupW=instanceMatrix*upW;\n#endif\nvUp=(modelMatrix*upW).y;');q.fragmentShader='varying float vUp;\n'+q.fragmentShader.replace('void main() {',`void main() {\nif(vUp<${FLOOR.toFixed(2)})discard;`);};
 const feet:[number,number,number][]=[],own:{dispose():void}[]=[],out=new T.Scene();
 /** The beach dress is baked: a little sandcastle, a ball and an umbrella can be one mesh. Only triangles within REACH of something really tall are kept. */
 const REACH=1.7,v=new T.Vector3(),tallPart=(e:T.Mesh):T.BufferGeometry|null=>{const g=e.geometry,P=g.attributes.position,I=g.index;if(!P)return null;const n=P.count,X=new Float32Array(n),Z=new Float32Array(n),cells=new Set<number>(),key=(x:number,z:number)=>Math.floor(x*2+4000)*8192+Math.floor(z*2+4000);
  for(let i=0;i<n;i++){v.fromBufferAttribute(P,i).applyMatrix4(e.matrixWorld);X[i]=v.x;Z[i]=v.z;if(v.y>TALL&&over(v.x,v.y,v.z,1)){const k=key(v.x,v.z);if(!cells.has(k)){cells.add(k);feet.push([v.x,v.z,.5]);}}}
  if(!cells.size)return null;const near=new Map<number,boolean>(),R2=Math.ceil(REACH*2),keep=(i:number)=>{const cx=Math.floor(X[i]*2+4000),cz=Math.floor(Z[i]*2+4000),k=cx*8192+cz;let a=near.get(k);if(a===undefined){a=false;for(let p=-R2;p<=R2&&!a;p++)for(let q=-R2;q<=R2&&!a;q++)if(p*p+q*q<=REACH*REACH*4&&cells.has((cx+p)*8192+cz+q))a=true;near.set(k,a);}return a;};
  const m=I?I.count:n,from=g.drawRange.start,to=Math.min(m,g.drawRange.count===Infinity?m:from+g.drawRange.count),idx:number[]=[];for(let t=from;t+2<to;t+=3){const a=I?I.getX(t):t,b=I?I.getX(t+1):t+1,c=I?I.getX(t+2):t+2;if(keep(a)&&keep(b)&&keep(c))idx.push(a,b,c);}
  if(!idx.length)return null;const o=new T.BufferGeometry();o.setAttribute('position',P);o.setIndex(idx);own.push(o);return o;};out.matrixWorldAutoUpdate=false;
 island.traverseVisible(o=>{const e=o as T.InstancedMesh&T.SkinnedMesh;if(out.children.length>=MOST||!e.isMesh||e.isSkinnedMesh||moves(o)||(e as unknown as {isBatchedMesh?:boolean}).isBatchedMesh||o.name.startsWith('sand-castle-'))return;const w=e.material as T.Material;if(Array.isArray(w)||w.visible===false||(w.transparent&&w.opacity<.5))return;
  try{const g=e.geometry;if(!g.boundingSphere)g.computeBoundingSphere();if(!g.boundingBox)g.computeBoundingBox();const bs=g.boundingSphere!,add=(q:T.Mesh)=>{q.matrixAutoUpdate=false;q.matrixWorld.copy(e.matrixWorld);out.add(q);},foot=(x:number,z:number,r:number)=>{feet.push([x,z,r]);};
   if(e.isInstancedMesh){const a=e.instanceMatrix.array;const hit:number[]=[];if(a.length<e.count*16)return;for(let i=0;i<e.count;i++){m.fromArray(a,i*16).premultiply(e.matrixWorld);s.copy(bs).applyMatrix4(m);if(s.radius>.05&&s.radius<14&&over(s.center.x,s.center.y,s.center.z,Math.min(3,s.radius*.7))){box.copy(g.boundingBox!).applyMatrix4(m);if(box.max.y>TALL){hit.push(i);foot(s.center.x,s.center.z,Math.min(3,s.radius));}}}
    if(hit.length){const q=new T.InstancedMesh(g,mat,hit.length);hit.forEach((i,k)=>q.setMatrixAt(k,m.fromArray(a,i*16)));q.frustumCulled=false;own.push(q);add(q);}return;}
   box.copy(g.boundingBox!).applyMatrix4(e.matrixWorld);if(box.max.y<TALL||Math.hypot(Math.max(box.min.x-mid.x,0,mid.x-box.max.x),Math.max(box.min.z-mid.z,0,mid.z-box.max.z))>R)return;
   if(box.max.y-box.min.y<.15)return;const part=tallPart(e);if(part)add(new T.Mesh(part,mat));}catch{/* a geometry without its arrays: left out */}});
 out.userData.stands=(x:number,z:number,r:number)=>feet.some(f=>Math.hypot(f[0]-x,f[1]-z)<f[2]+r+.4);out.userData.free=()=>{for(const q of own)q.dispose();out.clear();mat.dispose();};return out;}

/** Owner, Dec 21 (a firm rule): the character does not show in the building view. The player, what they ride and carry, other players, coaches,
 * animals and name tags are switched off in the island's own picture too (the plot covers them anyway); the returned call gives them all back,
 * and the room makes it however it closes. A person is known by what it is (a rig's marks, the shared people batches), not by its height. */
export function hidePeople(island:T.Object3D,own:readonly T.Object3D[]):()=>void{const off:T.Object3D[]=[],hide=(o:T.Object3D)=>{if(o.visible){o.visible=false;off.push(o);}};
 for(const o of own)if(o)hide(o);
 const person=(o:T.Object3D)=>{const m=o as T.Mesh&T.SkinnedMesh&T.Sprite,u=o.userData;return !!(m.isSkinnedMesh||m.isSprite||u.beanData||u.beanGaze||u.beanHidden||u.beanSync||u.beanBody||(u.lessonKeep&&(o as T.InstancedMesh).isInstancedMesh))||/^(main-character|local\d|coaches|remote-|player|npc|crowd|avatar)/.test(o.name);};
 const walk=(o:T.Object3D)=>{if(!o.visible)return;if(person(o)){hide(o);return;}for(const c of o.children)walk(c);};
 for(const c of island.children)if(!c.name.startsWith('sand-castle-'))walk(c);
 return ()=>{for(const o of off)o.visible=true;};}
