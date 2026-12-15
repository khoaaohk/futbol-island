/**
 * Stadium stores (S2, DARK `&lag_stadium2=1`): the items drawn from the game's EXISTING art, in 2D, with no WebGL at all.
 *  - jersey: the Kit Shop's own flat shirt painter (lib/shop/jerseyPaint.ts drawFlatShirt), front and back;
 *  - ball: the island ball's own skin bake (lib/shop/islandGear.ts bakeBallPixels + the pattern mask), shaded onto a disc in
 *    software; turning it is a column offset per frame (rotation about the vertical axis only shifts longitude), so a spin costs
 *    one putImageData of a small canvas, no shader and no texture upload;
 *  - boots: the Kit Shop's boot silhouettes (lib/shop/bootGlyphs.ts, generated from the real 3D shapes) in the preset's colours.
 * Why 2D: the Kit Shop studios and CharacterPreview open a SECOND WebGL context; on the iPhone XS its first render froze the page
 * for ~3 s (WELCOME6-DEC10.md). The store viewer avoids a second context (and the island's own program cache) entirely: the open
 * frame has 0 shader links, 0 compiles and 0 texture uploads by construction.
 */
import {PRESETS as JERSEYS,DEFAULT_JERSEY,type JerseyDesign} from '@/lib/shop/jersey';
import {drawFlatShirt} from '@/lib/shop/jerseyPaint';
import {PRESETS as BALLS,type BallDesign} from '@/lib/shop/ball';
import {PRESETS as BOOTS,DEFAULT_BOOTS} from '@/lib/shop/boots';
import {BOOT_GLYPHS} from '@/lib/shop/bootGlyphs';
import {BALL_SKIN_H,BALL_SKIN_W,bakeBallPixels} from '@/lib/shop/islandGear';
import {drawPatternMask} from '@/lib/shop/ballArt';

type Ctx2=CanvasRenderingContext2D;
const ref=(asset:string)=>asset.slice(asset.indexOf(':')+1);
export const jerseyOf=(asset:string):JerseyDesign=>JERSEYS.find(p=>p.id===ref(asset))?.design??DEFAULT_JERSEY;
export const ballOf=(asset:string):BallDesign=>(BALLS.find(p=>p.id===ref(asset))??BALLS[0]).design;
export const bootsOf=(asset:string)=>(BOOTS.find(p=>p.id===ref(asset))?.design??DEFAULT_BOOTS) as {model:keyof typeof BOOT_GLYPHS;collar:string;laces?:string;studs:string;colors:Record<string,string>};

/** The shirt, front or back, filling w x h of ctx (cleared first). */
export function drawJersey(ctx:Ctx2,asset:string,w:number,h:number,back=false){drawFlatShirt(ctx,jerseyOf(asset),w,h,{back,prints:true});}

/** A boot side view (heel left) centred in the box; `inside` mirrors it (the other side of the boot). */
export function drawBoot(ctx:Ctx2,asset:string,x:number,y:number,w:number,h:number,inside=false){
 const d=bootsOf(asset),c=d.colors,g=BOOT_GLYPHS[d.model]??BOOT_GLYPHS.speed,ink='#203a33',laces=d.laces??'visible';
 const s=Math.min(w/120,h/62);ctx.save();ctx.translate(x+w/2,y+h/2);ctx.scale(inside?-s:s,s);ctx.translate(-60,-31);ctx.lineJoin='round';ctx.lineCap='round';
 const P=(p?:string)=>p?new Path2D(p):null;const body=P(g.body)!;
 const fillStroke=(p:Path2D|null,fill:string|null,lw:number,stroke=ink)=>{if(!p)return;if(fill){ctx.fillStyle=fill;ctx.fill(p);}if(lw){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke(p);}};
 fillStroke(d.collar==='sock'?P(g.sock):d.collar==='mid'?P(g.mid):null,c.collar,1.4);
 ctx.save();ctx.clip(body);ctx.fillStyle=c.mid;ctx.fillRect(0,0,120,62);fillStroke(P(g.toe),c.toe,0);fillStroke(P(g.heel),c.heel,0);ctx.restore();
 fillStroke(body,null,1.6);
 if(g.fins)fillStroke(P(g.fins),null,2.2,c.accent);
 if(laces==='visible'&&g.laces)fillStroke(P(g.laces),null,2.6,c.laces);
 if(d.collar==='low'&&laces!=='laceless')fillStroke(P(g.tongue),c.mid,1.3);
 if(laces==='covered')fillStroke(P(g.cover),c.laces,1.3);
 fillStroke(P(g.sole),c.soleplate,1.3);
 const studs=d.studs==='indoor'||d.studs==='futsal'?[]:d.studs==='turf'||d.studs==='ag'?[20,27,34,41,48,55,62,69,76,83,90,97]:d.studs==='sg'||d.studs==='sgmix'?[22,74,96]:[18,29,72,85,99];
 for(const sx of studs){const sw=d.studs==='turf'||d.studs==='ag'?3:5,sh=d.studs==='turf'?3:d.studs==='ag'?4.5:6;ctx.beginPath();ctx.roundRect(sx,g.ground+.5,sw,sh,1.4);ctx.fillStyle=c.studs;ctx.fill();ctx.lineWidth=1.1;ctx.strokeStyle=ink;ctx.stroke();}
 ctx.restore();
}

/** The ball's equirect skin (panels, pattern, seams), the same bake the island ball uses. */
/** `k`: the skin's scale (X5: 2 = 512 x 256 for the item panel's one ball on view, see sharpen()). */
function ballSkin(d:BallDesign,k=1):Uint8ClampedArray{
 const W=BALL_SKIN_W*k,H=BALL_SKIN_H*k;let mask:Uint8ClampedArray|null=null;
 if(d.pattern.kind!=='none'){const m=document.createElement('canvas');m.width=W;m.height=H;drawPatternMask(m,d.pattern.kind,d.pattern.seed);mask=m.getContext('2d')!.getImageData(0,0,W,H).data;m.width=m.height=1;}
 return bakeBallPixels(d,mask,W,H);
}

/** A ball turntable on a 2D canvas of `size` px: draw(angle) shades the skin onto a disc, turned `angle` radians about the vertical.
 *  X5 (Dec 15 2026, WEEK-AUDIT-2 #12: the panel's ball looked blocky on a phone: at the 1x skin one texel spans ~3 css px of a 250 px
 *  ball): the disc's skin lookups are kept at 2x (the same texels at 1x: row >> 1, col / 2), and sharpen() swaps in a 2x skin. Only the
 *  item panel calls it, once, for the one ball on view (+384 KB skin, gone with the spinner on close); shelves / walls / thumbs stay 1x. */
export function createBallSpinner(asset:string,size:number){
 const W2=BALL_SKIN_W*2,H2=BALL_SKIN_H*2,d=ballOf(asset),r=size/2-2,n=size*size;let W=BALL_SKIN_W,skin=ballSkin(d);
 const row=new Int32Array(n).fill(-1),col=new Float32Array(n),shade=new Float32Array(n),spec=new Float32Array(n);
 const L=[-.45,.6,.66],Ll=Math.hypot(L[0],L[1],L[2]);L[0]/=Ll;L[1]/=Ll;L[2]/=Ll;const HV=[L[0],L[1],L[2]+1],Hl=Math.hypot(HV[0],HV[1],HV[2]);HV[0]/=Hl;HV[1]/=Hl;HV[2]/=Hl;/* half vector, viewer on +z */
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const nx=(x+.5-size/2)/r,ny=-(y+.5-size/2)/r,q=nx*nx+ny*ny;if(q>1)continue;const nz=Math.sqrt(1-q),i=y*size+x;
  // the bake's direction convention (islandGear dirOf): dir = (-cos(ph) sin(th), cos(th), sin(ph) sin(th)), u = ph/2pi, v = th/pi
  let u=Math.atan2(nz,-nx)/(Math.PI*2);if(u<0)u+=1;row[i]=Math.min(H2-1,Math.floor(Math.acos(Math.max(-1,Math.min(1,ny)))/Math.PI*H2));col[i]=u*W2;
  const lam=Math.max(0,nx*L[0]+ny*L[1]+nz*L[2]);shade[i]=.5+.58*lam;spec[i]=Math.pow(Math.max(0,nx*HV[0]+ny*HV[1]+nz*HV[2]),48)*.32;}
 let img:ImageData|null=null;
 return {size,
  /** the 2x skin (one bake, ~0.1 s on a Mac: the panel calls it after the first frame) */
  sharpen(){if(W<W2){skin=ballSkin(d,2);W=W2;}},
  draw(ctx:Ctx2,angle:number){if(!img)img=ctx.createImageData(size,size);const o=img.data,sh=((angle/(Math.PI*2))%1+1)%1*W,one=W<W2,f=one?.5:1;
   for(let i=0;i<n;i++){const j=i*4,rr=one?row[i]>>1:row[i];if(rr<0){o[j+3]=0;continue;}let c=Math.floor(col[i]*f+sh);if(c>=W)c-=W;const k=(rr*W+c)*4,s=shade[i],p=spec[i]*255;
    o[j]=Math.min(255,skin[k]*s+p);o[j+1]=Math.min(255,skin[k+1]*s+p);o[j+2]=Math.min(255,skin[k+2]*s+p);o[j+3]=255;}
   ctx.putImageData(img,0,0);ctx.beginPath();ctx.arc(size/2,size/2,r,0,Math.PI*2);ctx.lineWidth=Math.max(2,size/70);ctx.strokeStyle='#203a33';ctx.stroke();},
 };
}
