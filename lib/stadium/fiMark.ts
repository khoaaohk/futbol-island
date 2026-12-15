import {MLS_GO_BAND,type BrandArt} from './dripfc';
const SIGN_FONT='italic 900 {}px system-ui,-apple-system,"Segoe UI",sans-serif';/* = dripfc.ts SIGN_FONT */
/* Futbol Island Stadium (brand.ts 'fi', Dec 14 2026; LAZY: loaded by dripfc.ts brandArt, so it costs no first-load bytes): the game's own wordmark, lettered on the same canvases (no download, no new
   texture): "Futbol Island" in IslandBrush, the site wordmark's letter colours (lib/site/marketing.ts LOGO_COLOURS, cycled per letter as
   components/site/SiteNav.tsx does), each letter keylined white so it reads on the dark boards; "Stadium" in white beside it. */
const FI_INK=['#e8479b','#2f6bff','#ff7a1a','#2fb36a','#8a5cf0'],FI_FONT=(px:number)=>`${px}px IslandBrush,system-ui,sans-serif`;
/** Letters `word` (its first letter's colour index `k0`) with its left end at x, baseline y; returns the width. */
function fiWord(c:CanvasRenderingContext2D,word:string,x:number,y:number,px:number,k0:number){
 c.font=FI_FONT(px);c.textAlign='left';c.textBaseline='alphabetic';c.lineJoin='round';c.lineWidth=px*.16;c.strokeStyle='#ffffff';
 const x0=x;[...word].forEach((ch,i)=>{if(ch!==' '){c.strokeText(ch,x,y);c.fillStyle=FI_INK[(k0+i)%5];c.fillText(ch,x,y);}x+=c.measureText(ch).width;});return x-x0;}
const wordW=(c:CanvasRenderingContext2D,word:string,px:number)=>{c.font=FI_FONT(px);return c.measureText(word).width;};
/** The name signs: "Futbol Island" + "Stadium" on one line, centred with even margins, as large as fits 92% x 70%. */
export function fiGateSign(c:CanvasRenderingContext2D,w:number,h:number,ink:string){
 let px=h*.62;const st=(p:number)=>SIGN_FONT.replace('{}',String(p*.82));
 const total=(p:number)=>{const a=wordW(c,'Futbol Island',p);c.font=st(p);return a+p*.3+c.measureText('Stadium').width;};
 const t=total(px);if(t>w*.92)px*=w*.92/t;
 const x0=(w-total(px))/2,base=h*.5+px*.3,a=fiWord(c,'Futbol Island',x0,base,px,0);
 c.font=st(px);c.fillStyle=ink;c.fillText('Stadium',x0+a+px*.3,base);}
/** The mark in a w x h box at (x, y): "Futbol" over "Island", centred, as large as fits (colour cycle shifted by k for the variants). */
function fiMark(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,k:number){
 let px=h*.46;const m=Math.max(wordW(c,'Futbol',px),wordW(c,'Island',px));if(m>w*.88)px*=w*.88/m;
 fiWord(c,'Futbol',x+(w-wordW(c,'Futbol',px))/2,y+h*.47,px,k);fiWord(c,'Island',x+(w-wordW(c,'Island',px))/2,y+h*.47+px*.86,px,k+7);}
/** 'band' = 4 cells of MLS_GO_BAND's size (colour cycle shifted per cell), 'logo' = one 902 x 476 cell; made once the IslandBrush face is
 *  ready; the band canvas carries the sign painter for drawGateSign. */
export function fiArt(kind:'band'|'logo',cb:(a:BrandArt|null)=>void){
 const go=()=>{const band=kind==='band',B=MLS_GO_BAND,W=band?B.cellW:902,H=band?B.cellH:476,cv=document.createElement('canvas') as HTMLCanvasElement&{fi?:BrandArt['fi']};cv.width=band?W*4:W;cv.height=H;
  const c=cv.getContext('2d');if(!c){cb(null);return;}for(let k=0;k<(band?4:1);k++)fiMark(c,k*W,0,W,H,k);cv.fi=fiGateSign;cb(cv);};
 const f=document.fonts;if(f)f.load(FI_FONT(64)).then(go,go);else go();}
