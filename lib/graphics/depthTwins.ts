import * as T from 'three';
/** Shadow-depth twins (moved out of progWarm.ts, welcome-freeze Dec 7 2026, so the character preview's warm can use them without the
 *  island recipes' imports). */
/** Pure: the shadow pass's depth-material side for a material side (WebGLShadowMap, non-VSM). */
export const DEPTH_SIDE:Record<number,number>={[T.FrontSide]:T.BackSide,[T.BackSide]:T.FrontSide,[T.DoubleSide]:T.DoubleSide};
type Caster=T.Mesh&{customDepthMaterial?:T.Material;isInstancedMesh?:boolean;isSkinnedMesh?:boolean;isBatchedMesh?:boolean;instanceColor?:unknown};
/** Pure: the depth program's distinguishing state for one caster + material (one twin per distinct key). */
export function depthKey(o:{isInstancedMesh?:boolean;isSkinnedMesh?:boolean;instanceColor?:unknown;customDepthMaterial?:{uuid:string};geometry?:{morphAttributes?:Record<string,unknown[]>}},m:{side:number;shadowSide:number|null;map?:unknown;alphaMap?:unknown;alphaTest:number;displacementMap?:unknown;displacementScale?:number}):string{
 const side=m.shadowSide!==null&&m.shadowSide!==undefined?m.shadowSide:DEPTH_SIDE[m.side];
 const morph=o.geometry?.morphAttributes?Object.values(o.geometry.morphAttributes).map(a=>(a as unknown[]).length).join('.'):'';
 return [o.isInstancedMesh?'i'+(o.instanceColor?'c':''):'m',o.customDepthMaterial?o.customDepthMaterial.uuid:'d',side,m.map?1:0,m.alphaMap?1:0,m.alphaTest>0?1:0,m.displacementMap&&m.displacementScale!==0?1:0,morph].join('|');
}
/** The shadow-depth twins of `root`'s visible shadow casters: one object per distinct depthKey, sharing the caster's geometry, with
 *  the depth material the shadow pass would use (customDepthMaterial, or a MeshDepthMaterial RGBA-packed like three's own) and its
 *  per-caster state (side / map / alphaMap / alphaTest / displacement). Skinned and batched casters are skipped (none at frame 0). */
export function depthTwins(root:T.Object3D,seen=new Set<string>(),hidden=false):{twins:T.Object3D[];skipped:number}{
 const twins:T.Object3D[]=[];let skipped=0;
 const visit=(o:T.Object3D)=>{if(!o.visible&&!hidden)return;const c=o as Caster;
  if(c.isMesh&&c.castShadow){
   if(c.isSkinnedMesh||c.isBatchedMesh)skipped++;
   else for(const m of (Array.isArray(c.material)?c.material:[c.material]) as (T.Material&{map?:T.Texture|null;alphaMap?:T.Texture|null;displacementMap?:T.Texture|null;displacementScale?:number})[]){
    if(!m||!m.visible)continue;const k=depthKey(c as never,m as never);if(seen.has(k))continue;seen.add(k);
    const custom=c.customDepthMaterial;
    // a custom depth material keeps its own instance (its hook is part of the key); three's shared one is mirrored by a fresh one
    const dm=(custom??new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})) as T.MeshDepthMaterial;
    const side=m.shadowSide!==null&&m.shadowSide!==undefined?m.shadowSide:DEPTH_SIDE[m.side] as T.Side;
    const twin=c.isInstancedMesh?new T.InstancedMesh(c.geometry,dm,1):new T.Mesh(c.geometry,dm);
    if(c.isInstancedMesh&&c.instanceColor)(twin as T.InstancedMesh).setColorAt(0,new T.Color(1,1,1));
    twin.userData.progDepth={side,map:m.map??null,alphaMap:m.alphaMap??null,alphaTest:m.alphaTest,displacementMap:m.displacementMap??null,displacementScale:m.displacementScale??1};
    twin.frustumCulled=false;twin.name='prog-depth';twins.push(twin);}}
  for(const ch of o.children)visit(ch);};
 try{visit(root);}catch{/* best effort */}
 return {twins,skipped};
}
/** Applies a twin's depth state to its (possibly shared, custom) depth material, as WebGLShadowMap.getDepthMaterial does per caster. */
export function applyDepthState(t:T.Object3D){const s=t.userData.progDepth;if(!s)return;const m=(t as T.Mesh).material as T.MeshDepthMaterial;
 m.side=s.side;m.map=s.map;m.alphaMap=s.alphaMap;m.alphaTest=s.alphaTest;m.displacementMap=s.displacementMap;m.displacementScale=s.displacementScale;}
