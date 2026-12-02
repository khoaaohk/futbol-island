import * as T from 'three';
import {applyGroundTint} from '../graphics/groundTint';
import {patchIslandWind} from '../graphics/islandWind';
import {patchMachineGlowPaint,patchGashaGlassNight} from '../graphics/machineNightGlow';
import {patchClothWind} from '../graphics/clothWind';
import {farFadeMaterial} from '../graphics/farFade';
import {gashaponGlassMaterial} from '../graphics/gashaponMesh';
import {createTrailMaterial,createPondBedMaterial,createPondWaterMaterial,createPondPadMaterial} from '../graphics/pondWater';
import {patchStadiumNight} from './stadiumNight';
import {summitHillMaterial} from './comicSummit';
import {swayShader} from './summitIsleWorld';
import {groundingMaterial} from './grounding';
/**
 * Snapshot mode MATERIAL TABLE (Dec 1 2026, snap-bake, DOWNLOAD-ONLY-PLAN-DEC1.md P2a): one recipe per material a baked chunk (or a
 * baked leftover mesh) names by its stable key (prebuiltMeta.ts stableMaterialKey). Written by scripts/bake-island-snap.cjs, checked
 * by tests/snap-bake.cjs (every rebuilt material has the device-built one's fingerprint and customProgramCacheKey()).
 *
 * A recipe is DATA: the material class, its settings that differ from a fresh instance (`props`, plain JSON) and the client
 * FACTORY / PATCH calls that made it (`ops`, replayed in order through RECIPE_FNS: the existing functions, never copies of them;
 * their uniforms are module-level, so a replayed patch shares the live ones). Pictures are named by texture id (`tex`); the caller
 * supplies the texture for an id (P1's atlases; today the reference consumer passes the device-built canvas textures).
 * Not used by the game yet (P2b wires it into world.ts behind `pb_snap`).
 */
export type PlainVal=null|boolean|number|string|PlainVal[]|{[k:string]:PlainVal};
/** One replayed call: [function name in RECIPE_FNS, ...args]; an arg {$seed:1} = a fresh material of params.type with params.props
 *  (a factory that clones its argument), {$tex:"<id>"} = the texture with that id. A 'patch' fn takes the current material first. */
export type RecipeOp=[string,...PlainVal[]];
export type RecipeParams={type:string;props:Record<string,PlainVal>;ops:RecipeOp[]};
/** role: a mutated singleton the runtime finds by name (windowPaint, lampLens, gardenBedPaint, arcadeNeonGlass, arcadeNeonGlow);
 *  nightSign: one of world.ts `nightSigns` (signStates = {material, intensity: base}, `i` = its place in that list). */
export type MaterialRecipe={mat:string;recipe:string;params:RecipeParams;tex?:Record<string,string>;role?:string;nightSign?:{base:number;i:number};use?:'chunk'|'leftover'|'both'};
export type TextureInfo={live?:true;users:number;
 /** snap-load: the picture loader's id (tex:<family>:<instance>) */atlas?:string;
 /** snap-load: a plain world.ts sign() plate: what it painted (the standalone drawer) */draw?:{k:'sign';text:string;bg:string;ink:string;font:string};
 /** snap-load: made by this LIVE constructor on the device in snapshot mode */from?:string;w?:number;h?:number;cls:string;settings:Record<string,PlainVal>;site:string[]};
export type MaterialTable={v:1;look:string;recipes:MaterialRecipe[];textures:Record<string,TextureInfo>;/** snap-load: world.ts nightSigns length at the build's end */nightSignsN?:number};

type Fn=(...a:never[])=>T.Material|void;
/** The client functions a recipe may call. kind 'factory' returns a new material; 'patch' changes the material passed first. */
export const RECIPE_FNS:Record<string,{kind:'factory'|'patch';fn:Fn}>={
 applyGroundTint:{kind:'patch',fn:applyGroundTint as Fn},
 patchIslandWind:{kind:'patch',fn:patchIslandWind as Fn},
 patchMachineGlowPaint:{kind:'patch',fn:patchMachineGlowPaint as Fn},
 patchGashaGlassNight:{kind:'patch',fn:patchGashaGlassNight as Fn},
 patchClothWind:{kind:'patch',fn:patchClothWind as Fn},
 patchStadiumNight:{kind:'patch',fn:patchStadiumNight as Fn},
 swayShader:{kind:'patch',fn:swayShader as Fn},
 farFadeMaterial:{kind:'factory',fn:farFadeMaterial as Fn},
 gashaponGlassMaterial:{kind:'factory',fn:gashaponGlassMaterial as Fn},
 summitHillMaterial:{kind:'factory',fn:summitHillMaterial as Fn},
 createTrailMaterial:{kind:'factory',fn:createTrailMaterial as Fn},
 createPondBedMaterial:{kind:'factory',fn:createPondBedMaterial as Fn},
 createPondWaterMaterial:{kind:'factory',fn:createPondWaterMaterial as Fn},
 createPondPadMaterial:{kind:'factory',fn:createPondPadMaterial as Fn},
 groundingMaterial:{kind:'factory',fn:groundingMaterial as Fn},
};

type Rec=Record<string,unknown>;
/** defaultAttributeValues: set when a chunk is filled (prebuiltIsland.ts / vertexPack.ts: the dropped uv), like the fingerprint skips it. */
const SKIP=new Set(['uuid','id','version','defaultAttributeValues']);
const isTex=(v:unknown)=>!!(v&&(v as T.Texture).isTexture);
/** The public name of a stored key (`_alphaTest` -> `alphaTest` when the class has that accessor). */
function publicKey(o:object,k:string):string{if(!k.startsWith('_'))return k;const p=k.slice(1);for(let q=Object.getPrototypeOf(o);q;q=Object.getPrototypeOf(q)){const d=Object.getOwnPropertyDescriptor(q,p);if(d)return d.set?p:k;}return k;}
/** A setting as plain JSON (exact numbers): colours {$c:[r,g,b]}, vectors / eulers {$v:[...]}; throws on anything else non-plain. */
function ser(v:unknown,path:string):PlainVal|undefined{
 if(v===null||v===undefined)return null;const ty=typeof v;
 if(ty==='number'){if(!Number.isFinite(v as number))return {$n:String(v)};return v as number;}
 if(ty==='string'||ty==='boolean')return v as PlainVal;if(ty==='function')return undefined;
 const o=v as Rec&{isColor?:boolean;isVector2?:boolean;isVector3?:boolean;isVector4?:boolean;isEuler?:boolean};
 if(o.isColor){const c=v as T.Color;return {$c:[c.r,c.g,c.b]};}
 if(o.isVector2||o.isVector3||o.isVector4||o.isEuler)return {$v:(v as T.Vector3).toArray() as PlainVal[]};
 if(Array.isArray(v))return v.map((x,i)=>ser(x,path+'.'+i)??null);
 const proto=Object.getPrototypeOf(v);/* plain objects of any realm (the bake's vm sandbox has its own Object.prototype) */
 if(proto===null||Object.getPrototypeOf(proto)===null&&Object.prototype.toString.call(v)==='[object Object]'){const out:Record<string,PlainVal>={};for(const k of Object.keys(o)){const s=ser(o[k],path+'.'+k);if(s!==undefined)out[k]=s;}return out;}
 throw new Error('material setting not plain: '+path);
}
function des(v:PlainVal):unknown{if(v===null||typeof v!=='object')return v;if(Array.isArray(v))return v.map(des);
 if('$n' in v)return Number(v.$n);const out:Rec={};for(const k of Object.keys(v))out[k]=des(v[k]);return out;}
/** A material's settings that differ from a fresh instance of its class (no textures: see materialTextures), as plain JSON. */
export function materialProps(m:T.Material):Record<string,PlainVal>{
 const C=m.constructor as new()=>T.Material,fresh=new C() as unknown as Rec,o=m as unknown as Rec,out:Record<string,PlainVal>={};
 for(const k of Object.keys(o)){if(SKIP.has(k)||isTex(o[k]))continue;const s=ser(o[k],k);if(s===undefined)continue;
  const f=k in fresh?ser(fresh[k],k):undefined;if(f!==undefined&&JSON.stringify(f)===JSON.stringify(s))continue;out[publicKey(m,k)]=s;}
 return out;}
/** Texture slots of a material: slot -> texture. */
export function materialTextures(m:T.Material):Record<string,T.Texture>{const o=m as unknown as Rec,out:Record<string,T.Texture>={};for(const k of Object.keys(o))if(isTex(o[k]))out[publicKey(m,k)]=o[k] as T.Texture;return out;}
/** Sets plain settings (materialProps' output) on a material, exactly. */
export function applyMaterialProps(m:T.Material,props:Record<string,PlainVal>){const o=m as unknown as Rec;
 for(const k of Object.keys(props)){const v=props[k];
  if(v&&typeof v==='object'&&!Array.isArray(v)&&'$c' in v){const c=o[k] as T.Color,a=v.$c as number[];if(c&&(c as T.Color).isColor){c.r=a[0];c.g=a[1];c.b=a[2];}else o[k]=new T.Color(a[0],a[1],a[2]);continue;}
  if(v&&typeof v==='object'&&!Array.isArray(v)&&'$v' in v){const t=o[k] as {fromArray?:(a:unknown[])=>void};if(t&&t.fromArray)t.fromArray(v.$v as unknown[]);else throw new Error('recipe: no vector at '+k);continue;}
  o[k]=des(v);}}
const isSeed=(x:PlainVal)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&'$seed' in x;
const texArg=(x:PlainVal)=>x&&typeof x==='object'&&!Array.isArray(x)&&'$tex' in x?String(x.$tex):null;
/**
 * The material of one recipe. `texture(id)` returns the picture for a texture id (throws if missing). The result's
 * materialFingerprint (prebuiltMeta.ts) equals the recipe's `mat` key without its `#rank` when the client still makes it the same way.
 */
export function buildRecipeMaterial(r:MaterialRecipe,texture:(id:string)=>T.Texture|undefined):T.Material{
 const {type,props,ops}=r.params,C=(T as unknown as Record<string,new()=>T.Material>)[type];if(typeof C!=='function')throw new Error('recipe: no class '+type);
 const tex=(id:string)=>{const t=texture(id);if(!t)throw new Error('recipe: no texture '+id);return t;};
 const dress=(m:T.Material,seed=false)=>{applyMaterialProps(m,seed?withoutUserData:props);for(const [slot,id] of Object.entries(r.tex??{}))(m as unknown as Rec)[slot]=tex(id);return m;};
 // a seed takes the settings but not userData: patches mark userData (islandWind, clothWind ...) and skip a material already marked
 const withoutUserData={...props};delete withoutUserData.userData;
 let cur:T.Material|null=null;
 for(const [name,...args] of ops){const e=RECIPE_FNS[name];if(!e)throw new Error('recipe: unknown function '+name);
  const a=args.map(x=>isSeed(x)?dress(new C(),true):texArg(x)!==null?tex(texArg(x)!):des(x)) as never[];
  if(e.kind==='factory')cur=e.fn(...a) as T.Material;else{if(!cur)cur=dress(new C(),true);const out=(e.fn as (m:T.Material,...b:never[])=>T.Material|void)(cur,...a);if(out)cur=out;}}
 return dress(cur??new C());
}
