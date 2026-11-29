import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {KIT_SHOP_GLOW} from '../shop/shopDoors';
import {comicOn,comicDevFlag} from './comicLook';
import {createComicHighlight,comicPartsFor} from './comicHighlight';

/** Architectural edges and a soft upward wash, updated by the island's existing loop. */
export function createBuildingGlow(root:T.Group,width:number,depth:number,height:number,kind:'store'|'arcade'|'coaches'|'museum'|'museum-wing'|'arena'|'ferry'|'cabinet'|'vending'|'konbini'|'shop'|'station'|'train'|'cafe'){
 const arcade=kind==='arcade',coaches=kind==='coaches',vending=kind==='vending',cabinet=kind==='cabinet'||vending;
 const uniforms={strength:{value:0},rise:{value:-2},tint:{value:new T.Color('#35ed8b')},moving:{value:1}};
 const vertexShader='varying vec3 localPoint; void main(){localPoint=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
 const material=(halo:boolean)=>new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:`varying vec3 localPoint; uniform float strength; uniform float rise; uniform float moving; uniform vec3 tint; void main(){float band=exp(-pow((localPoint.y-rise)/1.1,2.0));float alpha=strength*${halo?'0.13':'0.7'}*(0.6+band*0.8);gl_FragColor=vec4(mix(tint,vec3(0.65,1.0,0.72),band*0.2),alpha);}`,transparent:true,depthWrite:false,blending:halo?T.AdditiveBlending:T.NormalBlending,toneMapped:false});
 const materials=[material(false),material(true)];
 const shapes=vending?[
  {w:width+.1,d:depth+.1,h:height+.06,x:0,y:(height+.06)/2,z:0}
 ]:kind==='museum'?[
  // History Museum (Oct 3 2026, user: hover "not correctly highlighting the building"): its own box and roof slab plus, since the
  // modern restyle (Oct 10 2026, lib/town/museumExterior.ts), the blue accent plane (x +10.6, 7.2 m tall) and the entrance canopy
  // (x 155.5–166, 3 m deep at y 4.25). Offsets are from the building centre (168, 181). No roof room: the museum has none.
  {w:width+.22,d:depth+.24,h:height+.2,x:0,y:(height+.2)/2,z:0},
  {w:width+.76,d:depth+.8,h:.32,x:0,y:height+.09,z:0},
  {w:5.84,d:.64,h:7.32,x:10.6,y:3.66,z:depth/2+.2},
  {w:10.74,d:3.12,h:.37,x:-7.25,y:4.25,z:depth/2+1.5}
 ]:kind==='shop'?[
  // Kit Shop (Oct 12 2026, lib/town/kitShopExterior.ts): the volume, the overhanging roof slab, the rooftop sign, the entrance
  // canopy and the accent fin (lib/shop/shopDoors.ts KIT_SHOP_GLOW, offsets from the building centre 170, −177).
  ...KIT_SHOP_GLOW
 ]:kind==='station'?[
  // Island Line station house (Nov 23 2026, stamps: hover → "Collect stamp"; lib/graphics/stationStampPrompt.ts): the walls (8 m
  // along the line × its depth, platform to eave) and the tiled roof's eave slab (9.6 m × depth + 2.5 m, lib/town/trainWorld.ts).
  {w:width+.22,d:depth+.24,h:height+.2,x:0,y:(height+.2)/2,z:0},
  {w:width+1.8,d:depth+2.7,h:.34,x:0,y:height+.3,z:0}
 ]:kind==='cafe'?[
  // Café by the Sea (Nov 24 2026, lib/town/seasideCafe.ts; graphics/cafePrompt.ts): origin = the footprint centre at sand level. The
  // ground floor on its stone base, the balcony ledge, the upper floor, the gable roof's bounds and the front deck with its awning.
  {w:10.3,d:7.3,h:4.1,x:0,y:2.05,z:0},
  {w:8.6,d:5.6,h:2.75,x:0,y:5.35,z:-.3},
  {w:10.1,d:6.6,h:1.95,x:0,y:7.65,z:-.3},
  {w:13.9,d:7.6,h:.9,x:-.1,y:.45,z:7.25},
  {w:7.1,d:10.6,h:.9,x:8.5,y:.45,z:-1.75}
 ]:kind==='train'?[
  // Island Line car (Gameplay 2, Nov 24 2026; lib/graphics/trainHover.ts): the car's bounds only (2·HALF_W × car length × body
  // height), one glow per car placed on the car's own matrix, so the model's internals never matter.
  {w:width+.2,d:depth+.2,h:height+.12,x:0,y:(height+.12)/2-.06,z:0}
 ]:kind==='konbini'||kind==='museum-wing'?[
  // Konbini (Sep 29 2026): exactly the store's own box (facade to back wall, ground to parapet) plus its flat roof rim.
  {w:width+.22,d:depth+.24,h:height+.2,x:0,y:(height+.2)/2,z:0},
  {w:width+.56,d:depth+.6,h:.23,x:0,y:height+.08,z:0}
 ]:cabinet?[
  {w:width+.12,d:depth+.12,h:1.4,x:0,y:.65,z:.05},
  {w:width+.12,d:1.08,h:1.6,x:0,y:2,z:-.13},
  {w:width+.25,d:1.18,h:.65,x:0,y:2.8,z:.33}
 ]:kind==='ferry'?[
  {w:8.4,d:17.4,h:1.7,x:0,y:.6,z:0},
  {w:6.15,d:10.15,h:3.15,x:0,y:3,z:0},
  {w:6.65,d:10.65,h:.28,x:0,y:4.6,z:0}
 ]:[
  {w:width+.22,d:depth+.24,h:height+.2,x:0,y:(height+.2)/2,z:0},
  {w:width+.56,d:depth+.6,h:.23,x:0,y:height+.08,z:0},
  ...(!coaches?[{w:width*.35+.12,d:depth*.42+.12,h:1.57,x:-width*.16,y:height+.78,z:-depth*.12}]:[]),
  {w:coaches?14.32:arcade?12.52:13.32,d:arcade?.52:.42,h:coaches?2.52:arcade?2.72:2.52,x:0,y:coaches?9.7:arcade?8.8:9.1,z:depth/2+.2}
 ];
 // Comic look (Nov 28 2026): the comic highlight on the target's own silhouette (lib/graphics/comicHighlight.ts), built on first hover
 // (`&dev_hover=old`, dev builds only: the green outline for a before / after).
 if(comicOn()&&comicDevFlag('hover')!=='old')return createComicHighlight(root,()=>comicPartsFor(root,kind,shapes,height),cabinet);/* small things (cabinet / vending kinds: stalls, machines, job boards): an edge-only outline that hugs them */
 const effect=new T.Group();effect.name='building-outline-glow';effect.visible=false;root.add(effect);
 const geometries:T.BufferGeometry[]=[];
 for(const [layer,radius] of (cabinet?[.022,.075]:[.045,.14]).entries()){
  const parts:T.BufferGeometry[]=[];
  for(const shape of shapes){
   const box=new T.BoxGeometry(shape.w,shape.h,shape.d),edges=new T.EdgesGeometry(box),points=edges.getAttribute('position');
   for(let i=0;i<points.count;i+=2){const a=new T.Vector3().fromBufferAttribute(points,i).add(new T.Vector3(shape.x,shape.y,shape.z)),b=new T.Vector3().fromBufferAttribute(points,i+1).add(new T.Vector3(shape.x,shape.y,shape.z));parts.push(new T.TubeGeometry(new T.LineCurve3(a,b),1,radius,6,false));}
   edges.dispose();box.dispose();
  }
  const geometry=mergeGeometries(parts)!;parts.forEach(part=>part.dispose());geometries.push(geometry);
  const mesh=new T.Mesh(geometry,materials[layer]);mesh.name=layer?'building-edge-halo':'building-edge-outline';mesh.raycast=()=>{};effect.add(mesh);
 }
 const wallGeometry=kind==='ferry'||kind==='cafe'||cabinet?(()=>{const parts=shapes.map(s=>new T.BoxGeometry(s.w,s.h,s.d).translate(s.x,s.y,s.z));const merged=mergeGeometries(parts)!;parts.forEach(g=>g.dispose());return merged;})():new T.BoxGeometry(width+.16,height-.04,depth+.18).translate(0,(height-.04)/2,0);// top face 4 cm under the roof: coplanar with it, the additive glow z-fought (striped flicker on the Konbini roof, Sep 29 2026)geometries.push(wallGeometry);
 const wallMaterial=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:'varying vec3 localPoint; uniform float strength; uniform float rise; uniform float moving; uniform vec3 tint; void main(){float band=exp(-pow((localPoint.y-rise)/0.8,2.0));float trail=exp(-pow((localPoint.y-rise+0.9)/1.5,2.0));float alpha=strength*moving*(band*0.17+trail*0.035);gl_FragColor=vec4(tint,alpha);}',transparent:true,depthWrite:false,side:T.FrontSide,blending:T.AdditiveBlending,toneMapped:false});
 const walls=new T.Mesh(wallGeometry,wallMaterial);walls.name='building-rising-glow';walls.raycast=()=>{};effect.add(walls);
 let amount=0,phase=0,wasHovered=false;
 return {update(hovered:boolean,dt:number,reduced:boolean,_state?:'hover'|'enter'|'locked'){
  const step=Math.min(Math.max(dt,0),.05);if(hovered&&!wasHovered)phase=0;wasHovered=hovered;
  amount=reduced?Number(hovered):T.MathUtils.damp(amount,Number(hovered),10,step);
  if(!reduced&&amount>.01)phase=(phase+step*.38)%1;
  effect.visible=amount>.01;uniforms.strength.value=amount;uniforms.moving.value=reduced?0:1;uniforms.rise.value=reduced?-5:phase*((cabinet||kind==='train'?height:coaches?11:arcade?10.3:10.5)+4)-2;
 },dispose(){effect.removeFromParent();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());wallMaterial.dispose();}};
}
