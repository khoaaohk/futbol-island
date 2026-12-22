/**
 * SAND-9 (Dec 21 2026, `lag_sand`, `&sand_engine=2`): palms, huts and umbrellas on the building ground. The plot is drawn over the island's
 * frozen picture, so whatever stands there would be painted over with sand. Their depth goes in first (nothing else: no colour, no light), so
 * the sand and the water pass BEHIND them. Proxies share the island's geometries; made once when the view opens, nothing to free but the material.
 * Cost: at most MOST depth-only draws a frame, only at beaches where something stands in the plot (none: no cost at all).
 */
import * as T from 'three';
import type {SandBounds} from './sandEngine';
const MOST=48,/** island metres: what is lower than this is the ground itself */FLOOR=.03;
export function standingOn(island:T.Object3D,root:T.Matrix4,area:SandBounds):T.Scene|null{
 const mid=new T.Vector3(area.x0+area.w/2,0,area.z0+area.d/2).applyMatrix4(root),R=Math.hypot(area.w,area.d)/2+1,inv=root.clone().invert(),p=new T.Vector3(),m=new T.Matrix4(),s=new T.Sphere(),box=new T.Box3();
 const over=(x:number,y:number,z:number,r:number)=>{p.set(x,y,z).applyMatrix4(inv);return p.x>area.x0-r&&p.x<area.x0+area.w+r&&p.z>area.z0-r&&p.z<area.z0+area.d+r;};
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false});mat.onBeforeCompile=q=>{q.vertexShader='varying float vUp;\n'+q.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec4 upW=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nupW=instanceMatrix*upW;\n#endif\nvUp=(modelMatrix*upW).y;');q.fragmentShader='varying float vUp;\n'+q.fragmentShader.replace('void main() {',`void main() {\nif(vUp<${FLOOR.toFixed(2)})discard;`);};
 const out=new T.Scene();out.matrixWorldAutoUpdate=false;
 island.traverseVisible(o=>{const e=o as T.InstancedMesh&T.SkinnedMesh;if(out.children.length>=MOST||!e.isMesh||e.isSkinnedMesh||(e as unknown as {isBatchedMesh?:boolean}).isBatchedMesh||o.name.startsWith('sand-castle-'))return;const w=o.material as T.Material;if(Array.isArray(w)||w.visible===false||(w.transparent&&w.opacity<.5))return;
  try{const g=e.geometry;if(!g.boundingSphere)g.computeBoundingSphere();if(!g.boundingBox)g.computeBoundingBox();const bs=g.boundingSphere!,add=(q:T.Mesh)=>{q.matrixAutoUpdate=false;q.matrixWorld.copy(e.matrixWorld);out.add(q);};
   if(e.isInstancedMesh){const a=e.instanceMatrix.array;let hit=0;if(a.length<e.count*16)return;for(let i=0;i<e.count&&!hit;i++){m.fromArray(a,i*16).premultiply(e.matrixWorld);s.copy(bs).applyMatrix4(m);if(s.radius>.05&&s.radius<14&&over(s.center.x,s.center.y,s.center.z,Math.min(3,s.radius*.7))&&s.center.y+s.radius>.2)hit=1;}
    if(hit){const q=new T.InstancedMesh(g,mat,1);q.instanceMatrix=e.instanceMatrix;q.count=e.count;q.frustumCulled=false;add(q);}return;}
   box.copy(g.boundingBox!).applyMatrix4(e.matrixWorld);if(box.max.y<.2||Math.hypot(Math.max(box.min.x-mid.x,0,mid.x-box.max.x),Math.max(box.min.z-mid.z,0,mid.z-box.max.z))>R)return;
   if(box.max.y-box.min.y<.15)return;add(new T.Mesh(g,mat));}catch{/* a geometry without its arrays: left out */}});
 if(!out.children.length){mat.dispose();return null;}out.userData.free=()=>{out.clear();mat.dispose();};return out;}
