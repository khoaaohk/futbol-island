/**
 * The jersey's lettering (Jan 1 2027, moved out of ./jerseyPaint.ts unchanged): fonts, upright text and the back name. The island's
 * own player wears the back name from the first frame (lib/graphics/backNameTexture.ts); the rest of the painter loads with the shop.
 */
import {type JerseyDesign,type FontId,hexToRgb,luminance} from './jersey';

type Ctx=CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D;
export function shade(hex:string,amt:number):string{
 const [r,g,b]=hexToRgb(hex),f=(v:number)=>Math.round(amt<0?v*(1+amt):v+(255-v)*amt);
 return `rgb(${f(r)},${f(g)},${f(b)})`;
}
/** Canvas font for each FontId, with a horizontal squeeze (kit numbers are condensed). */
export const FONT_FACES:Record<FontId,{css:string;weight:string;squeeze:number}>={
 classic:{css:'"Arial Black","Arial Bold","Helvetica Neue",Arial,Helvetica,sans-serif',weight:'900',squeeze:.8},
 brush:{css:'IslandBrush,"Arial Black",Arial,sans-serif',weight:'400',squeeze:1},
 college:{css:'Rockwell,"Roboto Slab",Georgia,"Times New Roman",serif',weight:'700',squeeze:.88},
 rounded:{css:'ui-rounded,"Arial Rounded MT Bold","Nunito","Trebuchet MS",sans-serif',weight:'800',squeeze:.92},
};
/** Draws upright text centred on (cx,cy) in pixels with cap height `cap` px, squeezed to fit maxW. */
export function printText(ctx:Ctx,text:string,cx:number,cy:number,cap:number,font:FontId,fillC:string,outline:string|null,maxW:number,tracking=0){
 if(!text)return;
 const f=FONT_FACES[font],px=cap/.72;
 ctx.save();ctx.font=`${f.weight} ${px}px ${f.css}`;ctx.textBaseline='alphabetic';ctx.textAlign='left';
 const chars=[...text],widths=chars.map(ch=>ctx.measureText(ch).width),track=tracking*px;
 const natural=widths.reduce((a,w)=>a+w,0)+track*(chars.length-1);
 const sx=Math.min(f.squeeze,maxW/Math.max(1,natural));
 ctx.translate(cx,cy+cap/2);ctx.scale(sx,1);
 let x=-natural/2;
 const lw=Math.max(1,px*.11);
 for(let pass=outline?0:1;pass<2;pass++){
  x=-natural/2;
  chars.forEach((ch,i)=>{
   if(pass===0&&outline){ctx.lineJoin='round';ctx.miterLimit=2;ctx.lineWidth=lw;ctx.strokeStyle=outline;ctx.strokeText(ch,x,0);}
   else{ctx.fillStyle=fillC;ctx.fillText(ch,x,0);}
   x+=widths[i]+track;
  });
 }
 ctx.restore();
}

/**
 * The back name as COVERAGE for the in-game bean kit (lib/graphics/backNameTexture.ts, Oct 29 2026): R = fill, G = outline (includes
 * the fill), black elsewhere, the same encoding as the shirt digit atlas, so the bean shader inks the name exactly like the number
 * (white with a dark rim on dark shirts, dark on light ones). Same type and squeeze as the studio print; centred on a w×h canvas.
 */
export function paintBackNameCoverage(ctx:Ctx,name:string,font:FontId,w:number,h:number,cap:number){
 const text=name.trim().toUpperCase(),n=backNamePrint({primary:'#000000',accent:'#000000',textColor:'#ffffff',outline:false});
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#000000';ctx.fillRect(0,0,w,h);
 if(text){const maxW=w*.94;
  ctx.globalCompositeOperation='source-over';printText(ctx,text,w/2,h/2,cap,font,'#00ff00','#00ff00',maxW,n.tracking);
  ctx.globalCompositeOperation='lighter';printText(ctx,text,w/2,h/2,cap,font,'#ff0000',null,maxW,n.tracking);}
 ctx.restore();
}
/** WCAG contrast ratio between two hex colours (1 … 21). */
export function contrastRatio(a:string,b:string):number{const la=luminance(a),lb=luminance(b);return (Math.max(la,lb)+.05)/(Math.min(la,lb)+.05);}
/** Below this the back name gets an automatic rim in the shirt's opposite tone. */
export const BACK_NAME_MIN_CONTRAST=3;
/**
 * The name across the shoulders (metres on the back panel). It used to be a 4.2 cm cap with no rim, which on the 3D kit read as a
 * faint smudge; now it is a 6.4 cm cap, sits a touch lower (clear of the neck sign-off), and when the text colour is close to the
 * shirt (contrast under BACK_NAME_MIN_CONTRAST) it gets a dark/light rim, so it always reads. Texture-only: no extra draws.
 */
export function backNamePrint(d:Pick<JerseyDesign,'primary'|'accent'|'textColor'|'outline'>){
 const own=d.outline?d.accent===d.textColor?shade(d.textColor,-.5):d.accent:null;
 const weak=contrastRatio(d.textColor,d.primary)<BACK_NAME_MIN_CONTRAST;
 const outline=weak?(luminance(d.primary)>.4?'#15171a':'#f7f3ea'):own;
 return {y:.585,cap:.064,maxW:.4,tracking:.06,outline};
}
