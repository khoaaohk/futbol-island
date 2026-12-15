// globe-ios (Dec 14 2026, the owner's iPhone: "countries are not showing": a solid green sphere and a blank band, the pills right).
// CAUSE (measured, _recovery-nov20/stadium/GLOBE-IOS.md): WebKit drops the pixels of the globe's detached 2D canvas a few seconds
// after it is painted (the canvas reads back fully transparent in the game; the same canvas keeps its pixels in a blank page). The old
// atlas was painted in parts at different times: land + wordmark at load, pills / rim / cards one frame later, and when the live stats
// landed AFTER the first upload (every first visit on the live site) only the pills + cards were repainted, over an emptied canvas: the
// tickers' "clear the blue only" step (darken against yellow) then turned rows 0..191 yellow = land (R) + wordmark (G) everywhere, and
// that canvas was uploaded. A second visit within 10 minutes reused the stats, painted once, and looked right.
// FIX: this painter draws the WHOLE atlas in one synchronous pass (no partial repaints, no blend tricks that depend on what the canvas
// held before), globe.ts uploads straight after it, and atlasCheck() looks at the canvas just painted (a 128 x 64 copy) before it goes up.
import {LAND,WATER} from './landMask';

export type AtlasCtx=Pick<CanvasRenderingContext2D,'fillRect'|'beginPath'|'moveTo'|'lineTo'|'closePath'|'fill'|'save'|'restore'|'clip'|'scale'|'fillText'|'measureText'|'roundRect'|'rect'>&{
 fillStyle:CanvasRenderingContext2D['fillStyle'];font:string;textAlign:CanvasTextAlign;textBaseline:CanvasTextBaseline;globalCompositeOperation:GlobalCompositeOperation};
export type AtlasInput={w:number;h:number;card:{y:number;h:number;w:number};font:(px:number)=>string;island:{lon:number;lat:number};
 /** the two pill rows (above / below the wordmark band) */strips:string[][];/** the kiosk screens, in kiosk order */cards:{label:string;num:string}[];
 colors:{kiosk:string;gold:string;cream:string}};

/** the atlas's layout (rows of the 1024 x 512 canvas): top half R continents (rows 0..255, equirectangular), G the wordmark (rows 0..127),
 *  B the pill rows (0..63, 64..127; pill 128, ink 255); then the plinth's rim band (256..319) and the kiosk screens (320..511) in colour */
export const ATLAS_ROWS={map:256,word:128,ticks:192,rim:[256,320]} as const;

/** paint every region of the atlas, in one pass, from scratch (whatever the canvas held before does not matter) */
export function paintGlobeAtlas(g:AtlasCtx,a:AtlasInput){const {w}=a,M=ATLAS_ROWS.map;
 const ll=(lon:number,lat:number):[number,number]=>[(lon+180)/360*w,(90-lat)/180*M];
 const ring=(r:readonly number[])=>{g.beginPath();for(let i=0;i<r.length;i+=2){const [x,y]=ll(r[i],r[i+1]);if(i)g.lineTo(x,y);else g.moveTo(x,y);}g.closePath();};
 // the map half: black, the continents in red, the inland seas cut back out
 g.globalCompositeOperation='source-over';g.fillStyle='#000';g.fillRect(0,0,w,M);
 g.globalCompositeOperation='lighter';g.fillStyle='#ff0000';for(const r of LAND){ring(r);g.fill();}
 g.globalCompositeOperation='source-over';for(const r of WATER){g.save();ring(r);g.clip();g.fillStyle='#000';g.fillRect(0,0,w,M);g.restore();}
 // polish2-P3: the island's marker as land (a small island + a star round it)
 {const [ix,iy]=ll(a.island.lon,a.island.lat);g.fillStyle='#ff0000';g.beginPath();for(let k=0;k<10;k++){const t=-Math.PI/2+k*Math.PI/5,rr=k%2?5:12;g.lineTo(ix+Math.cos(t)*rr*1.3,iy+Math.sin(t)*rr);}g.closePath();g.fill();}
 // the wordmark (green, rows 0..127): FUTBOL ISLAND + a plain 4-space gap (ROUND4-Q7: no star), repeated to fill the strip exactly
 g.globalCompositeOperation='lighter';g.fillStyle='#00ff00';g.textBaseline='middle';g.textAlign='left';
 {const word='FUTBOL ISLAND',sep='    ';let px=104;g.font=a.font(px);const unit=()=>g.measureText(word+sep).width;const n=Math.max(1,Math.floor(w/unit()));
  while(unit()*n>w&&px>40){px-=2;g.font=a.font(px);}const sx=w/n/unit();g.save();g.scale(sx,1);for(let k=0;k<n;k++)g.fillText(word+sep,k*unit(),66);g.restore();}
 // the pill rows (blue): pill 128, ink 255 (the blue channel is 0 here: the map fill above cleared it)
 a.strips.forEach((row,si)=>{const y0=si*64,slot=w/row.length;row.forEach((s,i)=>{g.font=a.font(30);const pw=Math.min(slot-24,g.measureText(s).width+44),cx=slot/2+i*slot;
  g.fillStyle='#000080';g.beginPath();g.roundRect(cx-pw/2,y0+8,pw,48,24);g.fill();g.fillStyle='#00007f';g.textAlign='center';g.textBaseline='middle';g.fillText(s,cx,y0+33,pw-30);});});
 g.globalCompositeOperation='source-over';
 // the plinth's rim band (in colour)
 {const y=ATLAS_ROWS.rim[0],C=a.colors;g.fillStyle=C.kiosk;g.fillRect(0,y,w,64);g.fillStyle=C.gold;g.fillRect(0,y,w,4);g.fillRect(0,y+60,w,4);
  g.fillStyle=C.cream;g.font=a.font(34);g.textAlign='center';g.textBaseline='middle';g.fillText('PLAYERS FROM ALL OVER THE WORLD  ★  FUTBOL ISLAND  ★',w/2,y+33,w-24);}
 // the kiosk screens: LABEL: on top, the number under it
 {const K=a.card,C=a.colors;a.cards.forEach((c,i)=>{const x=i*K.w,y=K.y;g.fillStyle=C.kiosk;g.fillRect(x,y,K.w,K.h);g.fillStyle=C.gold;g.fillRect(x+10,y+12,K.w-20,6);
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=C.gold;g.font=a.font(22);g.fillText(c.label,x+K.w/2,y+46,K.w-16);
  g.fillStyle=C.cream;let px=64;g.font=a.font(px);while(g.measureText(c.num).width>K.w-22&&px>26){px-=2;g.font=a.font(px);}
  g.fillText(c.num,x+K.w/2,y+104);g.fillStyle='#9fc9b8';g.font=a.font(16);g.fillText('Tap to see more',x+K.w/2,y+170,K.w-16);});}}

/** the self-check's limits on a 128 x 64 copy of the atlas (8 x 8 texels per sample): land share of the map half (the outlines cover
 *  ~35 %: tests/stadium2-globe-atlas.cjs), the wordmark's share of its rows, and the rim band must be opaque */
export const ATLAS_CHECK={sw:128,sh:64,land:[.2,.55],word:[.03,.6],rimOpaque:.9} as const;
/** judge a 128 x 64 RGBA copy of the atlas: an emptied canvas (0 land), the yellow fault (~75 % land + a full band) and a blank band fail */
export function atlasCheck(d:ArrayLike<number>){const {sw,sh}=ATLAS_CHECK,mapRows=sh/2,wordRows=sh/4,rim0=sh/2,rim1=rim0+sh/8;let land=0,word=0,rim=0;
 for(let y=0;y<rim1;y++)for(let x=0;x<sw;x++){const i=(y*sw+x)*4;if(y<mapRows){if(d[i]>127)land++;if(y<wordRows&&d[i+1]>60)word++;}else if(y>=rim0&&d[i+3]>200)rim++;}
 const r={land:+(land/(sw*mapRows)).toFixed(3),word:+(word/(sw*wordRows)).toFixed(3),rim:+(rim/(sw*(rim1-rim0))).toFixed(3)};
 const C=ATLAS_CHECK;return {...r,ok:r.land>=C.land[0]&&r.land<=C.land[1]&&r.word>=C.word[0]&&r.word<=C.word[1]&&r.rim>=C.rimOpaque};}
