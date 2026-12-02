import * as T from 'three';
/**
 * mem_lazyfx (Dec 1 2026, G1): event-only pictures (driver reaction bubbles, goal lightning / badge) are drawn on a 2D canvas and
 * uploaded only when their event first happens, not at island start-up. Until then the sprite material holds ONE shared 1x1 clear
 * texture, so its shader PROGRAM variant (map defined) is the same one the eager path linked; the event only swaps the map.
 */
let placeholder:T.DataTexture|null=null;
/** Shared 1x1 transparent stand-in map (4 bytes; never disposed per owner, it is shared). */
export function fxPlaceholder():T.DataTexture{
 if(!placeholder){placeholder=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1);placeholder.colorSpace=T.SRGBColorSpace;placeholder.needsUpdate=true;}
 return placeholder;
}
export type LazyCanvasMap={
 /** The map to put on the material at build: the placeholder when lazy, the real texture when eager. */
 initial:T.Texture;
 /** The real canvas + texture, made (and set as `material.map`) on the first call. Same picture surface as the eager path. */
 get():{canvas:HTMLCanvasElement;texture:T.CanvasTexture};
 made():boolean;
 dispose():void;
};
/** One canvas texture for `material`: eager (`lazy` false) makes it now, as before; lazy makes it on the first `get()`. */
export function lazyCanvasMap(material:T.SpriteMaterial|null,width:number,height:number,lazy:boolean,create:(c:HTMLCanvasElement)=>T.CanvasTexture=c=>{const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;}):LazyCanvasMap{
 let canvas:HTMLCanvasElement|null=null,texture:T.CanvasTexture|null=null;
 const make=()=>{canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;texture=create(canvas);return texture;};
 const eager=lazy?null:make();
 return{
  initial:eager??fxPlaceholder(),
  get(){if(!texture){const t=make();if(material){material.map=t;}}return{canvas:canvas!,texture:texture!};},
  made:()=>texture!==null,
  dispose(){texture?.dispose();}
 };
}
