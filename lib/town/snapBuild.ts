import * as T from 'three';
import {buildRecipeMaterial,type MaterialTable,type MaterialRecipe} from './materialRecipes';
import {materialFingerprint} from './prebuiltMeta';
/** Snapshot mode, device side (snap-load, Dec 1 2026): the material table rebuilt on the device (world.ts snapRegion only, so the
 *  loader, snapLoad.ts, stays free of the builder modules the recipes call). */
/** A texture for a table id: the injected picture loader's (tex-load: `bakedTexture(id)`) or a standalone drawer, else null. */
export type SnapTexSource=(id:string,info:MaterialTable['textures'][string])=>T.Texture|null;
export type SnapMaterials={byKey:Map<string,T.Material>;recipes:MaterialRecipe[];textures:Map<string,T.Texture>;
 role:(r:string)=>T.Material[];nightSigns:{material:T.MeshStandardMaterial;i:number;base:number}[];palette:Map<string,T.MeshStandardMaterial>};
/** Applies the table's texture SETTINGS (textures[id].settings: wrap, filters, colour space, repeat ...) to a texture made elsewhere. */
export function applyTexSettings(t:T.Texture,s:Record<string,unknown>){
 const n=(v:unknown,d:number)=>typeof v==='number'?v:d,pair=(v:unknown)=>Array.isArray(v)&&v.length===2?v as [number,number]:null;
 const w=pair(s.wrap);if(w){t.wrapS=w[0] as T.Wrapping;t.wrapT=w[1] as T.Wrapping;}
 if(typeof s.mapping==='number')t.mapping=s.mapping as T.Mapping;if(typeof s.fmt==='number')t.format=s.fmt as T.PixelFormat;if(typeof s.type==='number')t.type=s.type as T.TextureDataType;t.magFilter=n(s.mag,t.magFilter) as T.MagnificationTextureFilter;t.minFilter=n(s.min,t.minFilter) as T.MinificationTextureFilter;
 if(typeof s.cs==='string')t.colorSpace=s.cs as T.ColorSpace;if(typeof s.flipY==='boolean')t.flipY=s.flipY;if(typeof s.mips==='boolean')t.generateMipmaps=s.mips;if(typeof s.pma==='boolean')t.premultiplyAlpha=s.pma;
 const rep=pair(s.rep),off=pair(s.off),ctr=pair(s.ctr);if(rep)t.repeat.set(rep[0],rep[1]);if(off)t.offset.set(off[0],off[1]);if(ctr)t.center.set(ctr[0],ctr[1]);if(typeof s.rot==='number')t.rotation=s.rot;
 if(typeof s.name==='string')t.name=s.name;
 if(s.ud&&typeof s.ud==='object')Object.assign(t.userData,JSON.parse(JSON.stringify(s.ud)));
}
/** Linear colour of a palette recipe -> the '#rrggbb' world.ts's mat() keyed it by. */
function hexOf(c:unknown):string|null{const v=(c as {$c?:number[]})?.$c;if(!Array.isArray(v))return null;return '#'+new T.Color().setRGB(v[0],v[1],v[2],T.LinearSRGBColorSpace).getHexString(T.SRGBColorSpace);}
/**
 * Builds every recipe once (buildRecipeMaterial + the table's textures) and checks each rebuilt material's fingerprint equals its key
 * (without the rank). Throws (the caller falls back) on a missing texture / class / function or a fingerprint mismatch.
 */
export function buildSnapMaterials(table:MaterialTable,tex:SnapTexSource):SnapMaterials{
 const textures=new Map<string,T.Texture>();
 const texById=(id:string)=>{let t=textures.get(id);if(t)return t;const info=table.textures[id];if(!info)throw new Error('snap: texture not in table '+id);
  const got=tex(id,info);if(!got)throw new Error('snap: no texture '+id);t=got;textures.set(id,t);return t;};
 const byKey=new Map<string,T.Material>(),roles=new Map<string,T.Material[]>(),nightSigns:SnapMaterials['nightSigns']=[],palette=new Map<string,T.MeshStandardMaterial>();
 for(const e of table.recipes){const m=buildRecipeMaterial(e,texById);const fp=materialFingerprint(m),r=e.mat.lastIndexOf('#'),want=r<0?e.mat:e.mat.slice(0,r);
  if(fp!==want)throw new Error('snap: fingerprint '+e.mat+' got '+fp);
  byKey.set(e.mat,m);if(e.role){let l=roles.get(e.role);if(!l)roles.set(e.role,l=[]);l.push(m);}
  if(e.nightSign)nightSigns.push({material:m as T.MeshStandardMaterial,i:e.nightSign.i,base:e.nightSign.base});
  if(e.recipe==='palette'){const h=hexOf(e.params.props.color);if(h&&!palette.has(h))palette.set(h,m as T.MeshStandardMaterial);}}
 nightSigns.sort((a,b)=>a.i-b.i);
 return {byKey,recipes:table.recipes,textures,role:r=>roles.get(r)??[],nightSigns,palette};
}
