import type * as T from 'three';
/**
 * tex-more (Dec 2 2026): the pictures made OUTSIDE the island build (job labels + badge, coach tags, the fishing sign, the knockout
 * countdown, vending fronts, the bean face atlas, the comic sky, the comic FX mask, the shirt digit atlas) take their baked copy from
 * here. lib/town/islandTextures.ts registers itself on load (`setTexSource`); a module that is used outside the island page too (beanSkin,
 * comicSky, comicFx, shirtNumbers: rooms, shop pages, tests) imports only this file, so it never pulls the loader, the packs or three's
 * KTX2Loader into another page. No source registered (another page, Node tests) = null = draw exactly as before.
 */
type Src={texture:(id:string)=>T.Texture|null;pixels:(id:string)=>Uint8Array|null;
 /** the n-th picture of a family in build order (coach tags, knockout labels), or null */
 nth:(family:string,n:number,w:number,h:number)=>string|null};
let src:Src|null=null;
export function setTexSource(s:Src|null){src=s;}
/** The baked (KTX2) picture for `id`, or null = draw as today. Never throws. */
export function bakedTex(id:string):T.Texture|null{try{return src?src.texture(id):null;}catch{return null;}}
/** The baked raw RGBA bytes (lossless) for `id`, or null = compute / draw as today. Handed over once (the loader drops its copy). */
export function bakedPx(id:string):Uint8Array|null{try{return src?src.pixels(id):null;}catch{return null;}}
/** The baked picture of the n-th member of `family` (build order), checked against the canvas size it would get, or null. */
export function bakedNth(family:string,n:number,w:number,h:number):T.Texture|null{try{const id=src?src.nth(family,n,w,h):null;return id?src!.texture(id):null;}catch{return null;}}
