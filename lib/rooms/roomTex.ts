/**
 * roomtex (Dec 6 2026, `.claude/worktrees/_recovery-nov20/ROOMTEX-DEC6.md`; only with `&lag_roomslice=1`, DARK): a big canvas texture of
 * a room (the Arcade's 1024 x 1024 comic print atlas: marquees, kick-panel art, the room sign, the high-score board, posters, labels on
 * alphaTest quads) is NOT handed to WebGL as a canvas. On the real iPhone XS that one `texImage2D(HTMLCanvasElement)` + 11 mips was a
 * 557-746 ms frame (control) / 732-742 ms (roomslice): WebKit flushes the canvas, reads it back, converts it (flip + unpremultiply) and
 * builds the mips, all in one go. Instead, a slice per frame:
 *  - level 0: <= RT_ROWS rows read from a CPU-backed canvas (getImageData), flipped into bytes, uploaded with texSubImage2D;
 *  - the mips: computed here (sRGB-correct 2x2 box, the same filter a GPU uses for an sRGB texture), <= RT_MIP_PX output pixels a slice,
 *    each band uploaded as it is made; no generateMipmap call at all.
 * Pure (no three.js): tests/roomtex.cjs runs it on plain arrays. The three.js side is lib/rooms/roomTexStrips.ts.
 */
export const RT_ROWS=256,RT_MIP_PX=65536,/** a canvas texture this big or bigger goes in strips (512 x 512 = 1 MB) */RT_MIN_PX=512*512;
export type RtSize={w:number;h:number};
/** The mip chain sizes, level 0 first, down to 1 x 1. */
export function rtMipSizes(w:number,h:number):RtSize[]{const out:RtSize[]=[{w,h}];while(w>1||h>1){w=Math.max(1,w>>1);h=Math.max(1,h>>1);out.push({w,h});}return out;}
/** One slice of work: `level` rows [y0, y1) of that level (level 0 rows are in TEXTURE order: row 0 = the canvas' bottom row). */
export type RtJob={level:number;y0:number;y1:number};
/** The slices: level 0 in RT_ROWS bands (canvas top first), then each mip in bands of <= RT_MIP_PX output pixels; the small tail levels
 *  (together <= RT_MIP_PX) share one slice. */
export function rtJobs(w:number,h:number,levels:number,rows=RT_ROWS,mipPx=RT_MIP_PX):RtJob[][]{
 const out:RtJob[][]=[];for(let y=0;y<h;y+=rows){const c0=y,c1=Math.min(h,y+rows);out.push([{level:0,y0:h-c1,y1:h-c0}]);}
 const sizes=rtMipSizes(w,h);let tail:RtJob[]=[],tailPx=0;
 for(let l=1;l<levels&&l<sizes.length;l++){const s=sizes[l];
  if(s.w*s.h<=mipPx&&tailPx+s.w*s.h<=mipPx){tail.push({level:l,y0:0,y1:s.h});tailPx+=s.w*s.h;continue;}
  if(tail.length){out.push(tail);tail=[];tailPx=0;}
  if(s.w*s.h<=mipPx){tail.push({level:l,y0:0,y1:s.h});tailPx=s.w*s.h;continue;}
  const band=Math.max(1,Math.floor(mipPx/s.w));for(let y=0;y<s.h;y+=band)out.push([{level:l,y0:y,y1:Math.min(s.h,y+band)}]);}
 if(tail.length)out.push(tail);return out;
}
/** Canvas rows (getImageData of `rows` rows starting at canvas row c0) into texture rows: canvas row c -> texture row h-1-c. */
export function rtFlipInto(src:ArrayLike<number>&{subarray?:unknown},w:number,rows:number,c0:number,h:number,dst:Uint8Array){
 const rb=w*4,s=src as Uint8ClampedArray;for(let r=0;r<rows;r++){const tr=h-1-(c0+r);dst.set(s.subarray(r*rb,(r+1)*rb),tr*rb);}
}
let dec:Float32Array|null=null,enc:Uint8Array|null=null;const ENC_N=4096;
function luts(){if(!dec){dec=new Float32Array(256);for(let i=0;i<256;i++){const c=i/255;dec[i]=c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);}
  enc=new Uint8Array(ENC_N+1);for(let i=0;i<=ENC_N;i++){const l=i/ENC_N,c=l<=.0031308?l*12.92:1.055*Math.pow(l,1/2.4)-.055;enc[i]=Math.max(0,Math.min(255,Math.round(c*255)));}}
 return [dec!,enc!] as const;}
/** Rows [y0, y1) of the next level from the previous one: 2x2 box, colour averaged in linear light (sRGB data), alpha linearly. */
export function rtDownsample(src:Uint8Array,sw:number,sh:number,dst:Uint8Array,dw:number,y0:number,y1:number,srgb=true){
 const [D,E]=luts();for(let y=y0;y<y1;y++){const ya=Math.min(sh-1,y*2),yb=Math.min(sh-1,y*2+1);
  for(let x=0;x<dw;x++){const xa=Math.min(sw-1,x*2),xb=Math.min(sw-1,x*2+1),i0=(ya*sw+xa)*4,i1=(ya*sw+xb)*4,i2=(yb*sw+xa)*4,i3=(yb*sw+xb)*4,o=(y*dw+x)*4;
   for(let c=0;c<3;c++){if(srgb){const l=(D[src[i0+c]]+D[src[i1+c]]+D[src[i2+c]]+D[src[i3+c]])*.25;dst[o+c]=E[Math.round(l*ENC_N)];}else dst[o+c]=(src[i0+c]+src[i1+c]+src[i2+c]+src[i3+c]+2)>>2;}
   dst[o+3]=(src[i0+3]+src[i1+3]+src[i2+3]+src[i3+3]+2)>>2;}}
}
