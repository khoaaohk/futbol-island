/**
 * The closing ring as light, painted once into small pictures (Dec 27 2026). As two borders with blurred shadows the browser drew it anew in every picture while it closed, and its first showing stood the whole
 * picture still for 130 to 165 ms: exactly when the first wave of a visit came near (Chrome was finishing the program for blurred circles). A picture that only moves and grows costs neither.
 */
/** Side of the picture and radius of the line, px of the page. */
export const RING={side:152,r:46} as const;
type Look={rgb:string;line:number;width:number;out:readonly [strength:number,wide:number,soft:number];in:readonly [strength:number,wide:number,soft:number]};
export const RING_LOOK:Record<'still'|'closing'|'now'|'closingNow',Look>={
 still:{rgb:'255,248,230',line:.62,width:2,out:[.55,2,6],in:[.4,1,6]},closing:{rgb:'255,214,120',line:.62,width:1.5,out:[.55,2,6],in:[.4,1,6]},
 now:{rgb:'140,255,170',line:.8,width:2,out:[.75,3,9],in:[.5,2,8]},closingNow:{rgb:'140,255,170',line:.8,width:1.5,out:[.75,3,9],in:[.5,2,8]}};
/** The share of a blurred edge's light at `d` from it, in widths of its blur. */
const under=(d:number)=>1/(1+Math.exp(-1.7*d));
/** Light of the ring at `r` px from its middle, 0..1: the line, the glow outside it and the fainter one inside. */
export function ringLight(k:Look,r:number){const R=RING.r,inner=R-k.width,on=Math.max(0,Math.min(1,r-inner+.5))*Math.max(0,Math.min(1,R-r+.5)),glow=r>R-.5?k.out[0]*under((R+k.out[1]-r)/k.out[2]):r<inner?k.in[0]*under((r-inner+k.in[1])/k.in[2]):0;
 return (on*k.line+(1-on)*glow)*Math.max(0,Math.min(1,(RING.side/2-r)/8));}
/** Paints one look: a single round gradient, less than a millisecond. */
export function paintRing(canvas:HTMLCanvasElement|null,look:keyof typeof RING_LOOK,dpr:number){const x=canvas?.getContext('2d',{willReadFrequently:true});if(!canvas||!x)return;const n=Math.round(RING.side*Math.min(2,Math.max(1,dpr))),h=n/2,k=RING_LOOK[look],g=x.createRadialGradient(h,h,0,h,h,h);canvas.width=canvas.height=n;
 for(let r=0;r<=RING.side/2;r+=r>RING.r-6&&r<RING.r+3?.5:2)g.addColorStop(Math.min(1,r/(RING.side/2)),`rgba(${k.rgb},${ringLight(k,r).toFixed(4)})`);x.fillStyle=g;x.fillRect(0,0,n,n);}
