import * as T from 'three';
import {KitBuilder,rnd,pick,football,COMIC_PAINT as K,type Kit,type P3} from './comicProps';
/**
 * Comic SHOP-INTERIOR kit (Nov 28 2026; first user: the Konbini, lib/konbini/konbiniComicDress.ts; built for the Arcade room, the
 * Museum and the Kit Shop next: docs/comic-style.md "Shop interior kit"). Same rules as comicProps.ts: every prop is a pure function
 * of a seed that returns ONE merged, painted Kit (flat colour per triangle, no texture, no material, no light), local origin on
 * the floor, front toward +z. A room collects them with a ShopDresser into at most four merged meshes:
 *   body  lit by the room's light (banded by the comic look), one draw;
 *   glow  unlit (lamp lenses, fridge light, screens, lit signs), one draw;
 *   pool  additive, no depth write (lamp pools, daylight through the window, the fridge's cool spill), one draw;
 *   print quads on ONE small canvas atlas (paintShopPrint: aisle boards, posters, shelf talkers, menu), one draw.
 * Nothing here knows a shop's layout, wording or palette beyond defaults: those are data in the room's own dress file.
 */
export const SHOP_PAINT={ink:'#3a2f3d',cut:'#5b4a60',steel:'#a3adb8',steelD:'#717c8a',white:'#fbf7ee',cream:'#f4e8cf',kraft:'#c9a274',cork:'#c99b62',red:'#d94f45',gold:'#f0c04a',
 lampWarm:'#fff0c2',lampCool:'#e9fbff',screen:'#9fe8dc'} as const;
const S=SHOP_PAINT,kb=()=>new KitBuilder(),TAU=Math.PI*2;
/** Six bright product paints (packs, lids, covers): a prop picks a run from a seed so two neighbours never match. */
export const SHOP_POPS=['#e9644f','#f4c542','#3f9f98','#5b7fd0','#e77fb0','#8ccf5a','#f08a3c','#7c62c4'] as const;
const quad=(a:P3,b:P3,c:P3,d:P3)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));g.computeVertexNormals();return g;};
const ID=new T.Matrix4();
/** A flat quad lying on the floor, facing up (either winding). */
export function floorQuad(b:KitBuilder,pts:readonly (readonly [number,number])[],y:number,c:string){let [p,q,r,s]=pts;if((q[1]-p[1])*(r[0]-p[0])-(q[0]-p[0])*(r[1]-p[1])<0){const t=q;q=s;s=t;}return b.addM(quad([p[0],y,p[1]],[q[0],y,q[1]],[r[0],y,r[1]],[s[0],y,s[1]]),c,ID);}

// ------------------------------------------------------------------------------------------------------------------- room shell
/** A tiled floor as ONE flat field (no steps, so the ink pass draws no grid): two-tone checker, a few replaced tiles a notch off,
 *  accent tiles on a diagonal rhythm and a darker border course along the walls. Origin = the floor's centre. */
export function shopFloor(w:number,d:number,o:{a:string;b:string;accent:string;border:string;tile?:number;seed?:number}):Kit{
 const t=o.tile??1,nx=Math.round(w/t),nz=Math.round(d/t),seed=o.seed??1,c=new T.Color(),odd=new T.Color(),hex=(base:string,k:number)=>{c.set(base);odd.set('#8a7f92');c.lerp(odd,k);return '#'+c.getHexString();};
 return kb().add(new T.PlaneGeometry(w,d,nx,nz).rotateX(-Math.PI/2),(x,_y,z)=>{const i=Math.floor((x+w/2)/t),j=Math.floor((z+d/2)/t);
  if(i===0||j===0||i===nx-1||j===nz-1)return o.border;if((i*2+j*3)%11===0)return o.accent;
  const r=rnd(seed+i*7.1,j);return hex((i+j)%2?o.a:o.b,r>.93?.16:r>.86?.07:0);}).done();}
/** A worn walking line: two nested lighter strips along a polyline (door to counter, along an aisle) and a few scuffs. */
export function wornPath(pts:readonly (readonly [number,number])[],width:number,outer:string,inner:string,seed=1):Kit{const b=kb();
 for(const [k,wd,c] of [[0,width,outer],[1,width*.5,inner]] as const)for(let i=0;i<pts.length-1;i++){const [x0,z0]=pts[i],[x1,z1]=pts[i+1],dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz),nx=-dz/l*wd/2,nz=dx/l*wd/2,y=.003+k*.002,e=wd*.3;
  floorQuad(b,[[x0-dx/l*e+nx,z0-dz/l*e+nz],[x0-dx/l*e-nx,z0-dz/l*e-nz],[x1+dx/l*e-nx,z1+dz/l*e-nz],[x1+dx/l*e+nx,z1+dz/l*e+nz]],y,c);}
 for(let i=0;i<pts.length*2;i++){const s=pts[i%pts.length],x=s[0]+(rnd(seed,i)-.5)*width*1.6,z=s[1]+(rnd(seed,i+30)-.5)*width*1.6,a=rnd(seed,i+60)*3,l=.16+rnd(seed,i+90)*.2;b.box(l,.002,.035,inner,x,.007,z,0,a);}
 return b.done();}
/** The cut top of a dollhouse wall (a dark cap along a wall top) from (x0,z0) to (x1,z1). */
export function wallCap(b:KitBuilder,x0:number,z0:number,x1:number,z1:number,y:number,thick:number,c:string=S.cut){const l=Math.hypot(x1-x0,z1-z0);return b.box(l+thick,.05,thick+.02,c,(x0+x1)/2,y+.025,(z0+z1)/2,0,Math.atan2(-(z1-z0),x1-x0));}
/** Paving outside the door: running-bond slabs in two tones, a kerb along the street edge. Origin = the apron's centre. */
export function paveApron(w:number,d:number,o:{a:string;b:string;kerb:string;seed?:number}):Kit{const sw=3.2,sd=1.6,seed=o.seed??3;
 return kb().add(new T.PlaneGeometry(w,d,Math.round(w/(sw/2)),Math.round(d/sd)).rotateX(-Math.PI/2),(x,_y,z)=>{const j=Math.floor((z+d/2)/sd),i=Math.floor((x+w/2+(j%2?sw/2:0))/sw);return rnd(seed+i*3.3,j)>.6?o.b:o.a;})
  .done();}

// ------------------------------------------------------------------------------------------------------------------------ light
/** A slim hanging light: dark housing on two rods, a lens that wraps the lower sides (seen from above it still glows).
 *  Origin = the middle of the housing. Returns the lit body and the unlit lens. */
export function lightBatten(len:number,rod=.42):{body:Kit;glow:Kit}{const b=kb(),g=kb();
 b.box(len,.035,.16,S.steelD,0,.02,0);
 for(const x of [-len*.32,len*.32]){b.beam([x,.05,0],[x,rod,0],.02,.02,S.ink).box(.09,.03,.09,S.steelD,x,rod,0);}
 g.box(len+.06,.07,.26,S.lampWarm,0,-.03,0);return {body:b.done(),glow:g.done()};}
/** A café-style pendant: cord, a stepped shade (stacked frusta: the r169 cone trap), a glowing bulb. Origin = the cord's top. */
export function pendantLamp(seed:number,drop=.8):{body:Kit;glow:Kit}{const b=kb(),g=kb(),c=pick(['#3f8f8a','#e0775a','#f4cc4c','#2f5f8f'],seed,1),flat=rnd(seed,2)>.5;
 b.beam([0,0,0],[0,-drop,0],.016,.016,S.ink).cyl(.04,.05,.06,S.ink,0,-drop,0,8);
 if(flat){b.cyl(.06,.2,.09,c,0,-drop-.07,0,10).cyl(.2,.24,.05,c,0,-drop-.14,0,10);}
 else{b.cyl(.05,.11,.08,c,0,-drop-.07,0,10).cyl(.11,.17,.12,c,0,-drop-.17,0,10).cyl(.17,.17,.03,S.cream,0,-drop-.245,0,10);}
 g.add(new T.IcosahedronGeometry(.07,0),S.lampWarm,0,-drop-(flat?.19:.27),0);return {body:b.done(),glow:g.done()};}
/** A ceiling light panel as its reflection in a polished floor: a long bright bar with a brighter core (additive pool mesh). The
 *  dollhouse rooms have no ceiling, and anything hung in the air covers the shelves behind it: this reads as light and hides nothing. */
export function floorReflection(b:KitBuilder,x:number,z:number,len:number,wid:number,c:string,y=.019){floorQuad(b,[[x-len/2,z-wid/2],[x+len/2,z-wid/2],[x+len/2-.12,z+wid/2],[x-len/2-.12,z+wid/2]],y,c);
 floorQuad(b,[[x-len/2+.12,z-wid/4],[x+len/2-.14,z-wid/4],[x+len/2-.2,z+wid/4],[x-len/2+.06,z+wid/4]],y+.003,c);return b;}
/** A stepped light pool on the floor (three nested ellipses: banded like the look, never a soft gradient). */
export function lightPool(b:KitBuilder,x:number,z:number,rx:number,rz:number,c:string,y=.012){for(const k of [1,.68,.38])b.add(new T.CircleGeometry(1,14).rotateX(-Math.PI/2).scale(rx*k,1,rz*k),c,x,y+(1-k)*.004,z);return b;}
/** Light through a window onto the floor: a parallelogram from the sill line (x0…x1 at z) thrown `reach` back and `skew` sideways,
 *  with a brighter core. */
export function windowPatch(b:KitBuilder,x0:number,x1:number,z:number,reach:number,skew:number,c:string,y=.011){
 floorQuad(b,[[x0,z],[x1,z],[x1+skew,z-reach],[x0+skew,z-reach]],y,c);const m=.18;if(x1-x0>m*3)floorQuad(b,[[x0+m,z-.1],[x1-m,z-.1],[x1-m+skew*.8,z-reach*.8],[x0+m+skew*.8,z-reach*.8]],y+.003,c);return b;}

// ------------------------------------------------------------------------------------------------------------------ shop fittings
/** A sign that stands on a shelf top on two posts (prints go on both faces: SHOP board cells). Origin = the shelf top's middle. */
export const TOPPER={h:.4,lift:.3} as const;
export function aisleTopper(w:number,frame:string,post:string=S.steelD):Kit{const b=kb(),y=TOPPER.lift+TOPPER.h/2;
 for(const x of [-w*.36,w*.36])b.box(.035,TOPPER.lift+.04,.035,post,x,TOPPER.lift/2,0);
 b.box(w+.08,TOPPER.h+.08,.045,frame,0,y,0).box(w,TOPPER.h,.055,S.cream,0,y,0);return b.done();}
/** A shelf-edge talker: a bright card on a clip (print the name on its face). Origin = the clip on the shelf edge. */
export function shelfTalker(seed:number,w=.3,h=.15):Kit{const b=kb(),c=pick(SHOP_POPS,seed,1);b.box(.03,.03,.03,S.steelD,0,0,0).box(w+.03,h+.03,.012,c,0,-h/2-.01,.016).box(w,h,.014,S.cream,0,-h/2-.01,.02);return b.done();}
/** Stacked plastic bottle crates (never two the same colour in a stack), the top one showing caps. */
export function crateStack(seed:number,n=3):Kit{const b=kb(),w=.46,h=.27,d=.34;let last='';
 for(let i=0;i<n;i++){let c=pick(['#3f9f98','#e9644f','#f4c542','#5b7fd0'],seed,i+1);if(c===last)c='#8ccf5a';last=c;const y=i*h,yaw=(rnd(seed,i+20)-.5)*.3,tmp=kb();
  tmp.box(w,h*.9,d,c,0,h*.45,0).box(w+.02,.05,d+.02,c,0,h*.86,0).box(w-.06,.01,d-.06,S.ink,0,h*.9,0);
  for(const s of [-1,1]){tmp.box(.14,.05,.012,S.ink,0,h*.62,s*d/2).box(.012,.05,.12,S.ink,s*w/2,h*.62,0);}
  if(i===n-1)for(let k=0;k<6;k++)tmp.cyl(.035,.04,.1,k%2?'#dff3f6':'#bfe6ee',-.14+(k%3)*.14,h*.92,(k<3?-1:1)*.075,6).cyl(.02,.02,.03,pick(SHOP_POPS,seed,k+40),-.14+(k%3)*.14,h*.99,(k<3?-1:1)*.075,6);
  b.kit(tmp.done(),0,y,0,yaw);}
 return b.done();}
/** A mop in a wheeled bucket with a wringer. */
export function mopBucket(seed:number):Kit{const b=kb(),c=pick(['#f4c542','#5b7fd0','#e9644f'],seed,1);
 b.cyl(.2,.15,.3,c,0,.2,0,10).cyl(.215,.215,.03,c,0,.36,0,10).cyl(.17,.17,.012,'#7fb6c9',0,.33,0,10).box(.22,.1,.12,S.steelD,0,.42,-.1);
 for(const [x,z] of [[.12,.12],[-.12,.12],[.12,-.12],[-.12,-.12]])b.cyl(.035,.035,.04,S.ink,x,.025,z,6);
 b.beam([.02,.34,.02],[.34,1.42,.2],.03,.03,K.wood);for(let i=0;i<5;i++)b.beam([.02,.4,.02],[.02+(i-2)*.05,.2,.02+(rnd(seed,i)-.5)*.1],.035,.035,S.cream);return b.done();}
/** A yellow fold-out floor sign (its print: a slipping bean). */
export function floorSign():Kit{const b=kb();for(const s of [-1,1])b.box(.3,.62,.02,'#f4c542',0,.3,s*.1,s*-.3).box(.3,.05,.02,S.ink,0,.03,s*.19,s*-.3);b.box(.1,.03,.06,S.ink,0,.6,0);return b.done();}
/** The shop's lucky mascot (ours: a waving bean with a club scarf, a whistle and a ball, on a cushion). `h` = overall height. */
export function luckyBean(seed:number,h=.5):Kit{const b=kb(),s=h/.5,[sa,sb]=pick([['#3f9f98','#f4c542'],['#e9644f','#fbf7ee'],['#5b7fd0','#f4c542']] as const,seed,1),body='#fdf6e6';
 b.cyl(.15,.17,.05,S.red,0,.025,0,10).cyl(.16,.16,.014,S.gold,0,.05,0,10);
 // the bean: stacked frusta (egg), a soft belly patch
 const R=[.105,.135,.15,.145,.125,.09,.03],Y=[.06,.12,.19,.27,.34,.4,.44];for(let i=0;i<R.length-1;i++)b.cyl(R[i+1],R[i],Y[i+1]-Y[i],body,0,(Y[i]+Y[i+1])/2,0,10);
 b.box(.025,.035,.012,S.ink,-.05,.33,.118).box(.025,.035,.012,S.ink,.05,.33,.118).box(.07,.014,.012,S.red,0,.285,.135).box(.03,.02,.012,'#f5a9a0',-.085,.3,.122).box(.03,.02,.012,'#f5a9a0',.085,.3,.122);
 // scarf (two-colour blocks round the neck, one tail), whistle
 for(let i=0;i<8;i++){const a=i/8*TAU;b.box(.115,.05,.03,i%2?sa:sb,Math.sin(a)*.14,.235,Math.cos(a)*.14,0,a);}
 b.box(.06,.15,.02,sa,-.1,.16,.135,0,0,.25).box(.06,.03,.022,sb,-.118,.1,.137,0,0,.25).box(.04,.03,.02,S.gold,.03,.2,.15);
 // the waving arm and the arm that holds the ball
 b.beam([.13,.24,.02],[.2,.42,.04],.05,.05,body).add(new T.IcosahedronGeometry(.04,0),body,.21,.44,.04).beam([-.13,.22,.03],[-.12,.13,.13],.05,.05,body).kit(football(.06),-.1,.1,.17);
 // ears: a bean has none; a tiny cap in the scarf colour instead
 b.cyl(.02,.075,.03,sa,0,.445,0,8).box(.09,.012,.05,sa,0,.432,.08);
 const k=b.done();if(s!==1)k.geometry.scale(s,s,s);return k;}
/** An ice-cream chest: white body with a colour band, steel rim, a well of tubs and lolly boxes (never two the same in a row).
 *  Origin = the middle of its footprint. The lid glass and the inside light are returned apart. */
export const CHEST={h:.86,d:.78} as const;
export function iceChest(len:number,seed:number,band:string='#e9644f'):{body:Kit;glow:Kit;glass:Kit}{const b=kb(),g=kb(),gl=kb(),d=CHEST.d,h=CHEST.h;
 b.box(len,h-.08,d,S.white,0,(h-.08)/2+.06,0).box(len-.06,.06,d-.06,S.steelD,0,.03,0).box(len+.01,.16,d+.01,band,0,.46,0).box(len-.1,.02,d-.14,'#2e4250',0,h-.1,0);for(const s of [-1,1])b.box(len+.03,.06,.07,S.steel,0,h,s*(d/2-.02)).box(.07,.06,d+.03,S.steel,s*(len/2-.02),h,0);
 const n=Math.max(3,Math.round(len/.3));let last=-1;
 for(let r=0;r<2;r++)for(let i=0;i<n;i++){let ci=Math.floor(rnd(seed+r*9,i)*SHOP_POPS.length);if(ci===last)ci=(ci+1)%SHOP_POPS.length;last=ci;const x=-len/2+.18+i*(len-.36)/(n-1),z=(r?.16:-.16);
  if((i+r)%3===0)b.cyl(.085,.07,.09,SHOP_POPS[ci],x,h-.05,z,6).cyl(.09,.09,.015,S.white,x,h,z-.001,6);else b.box(.2,.07,.24,SHOP_POPS[ci],x,h-.055,z,0,(rnd(seed,i+50)-.5)*.3).box(.2,.072,.06,S.white,x,h-.054,z,0,(rnd(seed,i+50)-.5)*.3);}
 b.box(.04,.04,d+.03,S.steel,0,h+.03,0);g.box(len-.14,.02,.03,S.lampCool,0,h-.04,-d/2+.1);
 gl.box(len-.06,.012,d-.06,'#ffffff',0,h+.045,0);return {body:b.done(),glow:g.done(),glass:gl.done()};}
/** A turning card and sticker rack: weighted base, pole, three wire rings of packs, a round topper. */
export function spinnerRack(seed:number):Kit{const b=kb();b.cyl(.2,.24,.05,S.ink,0,.025,0,10).cyl(.022,.022,1.5,S.steel,0,.78,0,6).cyl(.16,.16,.02,pick(SHOP_POPS,seed,1),0,1.56,0,10).cyl(.12,.12,.024,S.cream,0,1.562,0,10);
 for(let t=0;t<3;t++){const y=.55+t*.36;b.cyl(.19,.19,.014,S.steel,0,y-.1,0,10);for(let i=0;i<6;i++){const a=i/6*TAU+t*.4,c=pick(SHOP_POPS,seed+t*5,i+3),x=Math.sin(a)*.2,z=Math.cos(a)*.2;
   b.box(.1,.15,.016,c,x,y,z,-.12,a).box(.1,.04,.018,(i+t)%2?S.cream:S.gold,x,y+.03,z,-.12,a);}}
 return b.done();}
/** A standing wire rack of magazines and comics: three slanted tiers, covers in mixed paints with a title band. */
export function newsRack(seed:number,w=.7):Kit{const b=kb(),n=Math.max(2,Math.round(w/.26));
 for(const x of [-w/2,w/2]){b.beam([x,0,.2],[x,1.25,-.12],.025,.025,S.ink).beam([x,0,-.2],[x,.5,.02],.025,.025,S.ink);}
 for(let t=0;t<3;t++){const y=.3+t*.34,z=.13-t*.08;b.box(w,.02,.1,S.ink,0,y-.13,z+.03);
  for(let i=0;i<n;i++){const c=pick(SHOP_POPS,seed+t*11,i),x=-w/2+.15+i*(w-.3)/Math.max(1,n-1),yaw=(rnd(seed+t,i+9)-.5)*.12;b.box(.21,.28,.014,c,x,y+.02,z,-.26,yaw).box(.21,.06,.016,(i+t)%2?S.cream:S.ink,x,y+.11,z-.027,-.26,yaw);}}
 return b.done();}
/** A cork notice board in a painted frame with pinned slips (posters are print quads on top). Origin = the board's centre, on the wall. */
export function corkBoard(w:number,h:number,seed:number,frame:string=K.tealD):Kit{const b=kb(),t=.05;
 b.box(w+t*2,h+t*2,.03,frame,0,0,.015).box(w,h,.036,S.cork,0,0,.018);
 for(let i=0;i<5;i++){const x=(rnd(seed,i)-.5)*(w-.3),y=-h/2+.12+rnd(seed,i+10)*.16,c=pick(['#fdf6e6','#f8d77a','#bfe6ee','#f5b8c8'],seed,i+20);b.box(.13,.1,.006,c,x,y,.04,0,0,(rnd(seed,i+30)-.5)*.5).box(.022,.022,.012,pick(SHOP_POPS,seed,i+40),x,y+.035,.046);}
 return b.done();}
/** A coir doormat with a border and a ball motif. Origin = its centre. */
export function doorMat(w:number,d:number,coir='#b98a5a',border='#2f6f70'):Kit{const b=kb();b.box(w,.02,d,border,0,.012,0).box(w-.16,.022,d-.16,coir,0,.014,0);
 b.add(new T.CircleGeometry(d*.28,10).rotateX(-Math.PI/2),S.cream,0,.027,0).add(new T.CircleGeometry(d*.1,5).rotateX(-Math.PI/2),S.ink,0,.029,0);
 for(const s of [-1,1])b.box(.05,.024,d-.3,border,s*(w/2-.3),.015,0);return b.done();}
/** Nested shopping baskets with drop handles. */
export function basketStack(seed:number,n=4):Kit{const b=kb(),c=pick(['#e9644f','#3f9f98','#5b7fd0'],seed,1);
 for(let i=0;i<n;i++){const y=.03+i*.075;b.add(new T.CylinderGeometry(.27,.21,.22,4,1,true).rotateY(Math.PI/4).scale(1.25,1,.9),c,0,y+.11,0).box(.5,.025,.36,c,0,y+.22,0);}
 const top=.03+(n-1)*.075+.23;b.box(.44,.012,.3,S.ink,0,top,0).beam([-.2,top,0],[-.16,top+.14,.0],.02,.02,S.ink).beam([.2,top,0],[.16,top+.14,0],.02,.02,S.ink).box(.34,.025,.03,S.ink,0,top+.14,0);return b.done();}
/** An umbrella bin by the door: a drum with three umbrellas (rain stops play: they wait here). */
export function umbrellaBin(seed:number):Kit{const b=kb();b.cyl(.15,.13,.5,S.steelD,0,.25,0,8).cyl(.16,.16,.03,S.ink,0,.5,0,8);
 for(let i=0;i<3;i++){const a=i*2.1+rnd(seed,i),x=Math.sin(a)*.07,z=Math.cos(a)*.07,c=pick(SHOP_POPS,seed,i+4),lean:P3=[x*2.4,.98,z*2.4];b.beam([x,.1,z],lean,.045,.045,c,6).beam(lean,[x*2.8,1.1,z*2.8],.018,.018,S.ink).box(.06,.02,.02,K.wood,x*2.9,1.11,z*2.9);}
 return b.done();}
/** Till dressing for a counter top: a keyed register with a drawer, a customer display on a stalk, a receipt curl, a card reader.
 *  Origin = on the counter top; the display's face is returned as glow. */
export function tillSet(seed:number):{body:Kit;glow:Kit}{const b=kb(),g=kb();
 b.box(.46,.1,.4,S.ink,0,.05,0).box(.42,.03,.36,'#4a5560',0,.115,0).box(.4,.16,.2,'#4a5560',0,.2,-.09,-.35);
 for(let r=0;r<3;r++)for(let k=0;k<4;k++)b.box(.05,.02,.04,(r+k)%5===0?S.red:r===2&&k===3?'#8ccf5a':S.cream,-.12+k*.075,.135+r*.012,.12-r*.055,-.2);
 b.beam([.2,.1,-.14],[.2,.46,-.14],.025,.025,S.steelD).box(.2,.12,.03,S.ink,.2,.5,-.14);g.box(.17,.09,.012,S.screen,.2,.5,-.158).box(.3,.1,.012,S.screen,0,.235,.0,-.35);
 b.box(.07,.012,.16,S.white,-.17,.19,.02,-.5).box(.11,.03,.16,'#2e3b46',.36,.04,.12,-.25);return {body:b.done(),glow:g.done()};}
/** A tiered sweets stand for a counter (lollies on sticks in a block, a row of sticker packs in front). */
export function sweetStand(seed:number):Kit{const b=kb();b.box(.3,.06,.2,K.wood,0,.03,0).box(.3,.12,.1,K.woodD,0,.06,-.05);
 for(let i=0;i<5;i++){const x=-.11+i*.055,c=pick(SHOP_POPS,seed,i);b.beam([x,.12,-.05],[x+(rnd(seed,i+7)-.5)*.03,.3,-.06],.01,.01,S.cream).add(new T.IcosahedronGeometry(.032,0),c,x,.32,-.06);}
 for(let i=0;i<4;i++)b.box(.06,.085,.012,pick(SHOP_POPS,seed+3,i),-.1+i*.068,.1,.05,-.3);return b.done();}
/** A jar for coins with a slotted lid (the cashier's "new nets for the Saturday pitch" fund). */
export function coinJar():{body:Kit;glass:Kit}{const b=kb(),g=kb();b.cyl(.06,.06,.02,S.red,0,.17,0,8).cyl(.05,.05,.04,S.gold,0,.03,0,8);g.cyl(.065,.065,.15,'#ffffff',0,.085,0,8);return {body:b.done(),glass:g.done()};}
/** A round wall clock (kick-off is at 10: the hands sit at ten o'clock). Origin = its centre on the wall. */
export function wallClock(r=.22,rim:string=K.tealD):Kit{const b=kb();b.add(new T.CylinderGeometry(r+.03,r+.03,.04,14).rotateX(Math.PI/2),rim,0,0,.02).add(new T.CylinderGeometry(r,r,.045,14).rotateX(Math.PI/2),S.white,0,0,.022);
 for(let i=0;i<12;i+=3){const a=i/12*TAU;b.box(.025,.05,.01,S.ink,Math.sin(a)*r*.8,Math.cos(a)*r*.8,.048,0,0,-a);}
 const ha=-TAU/6;b.beam([0,0,.05],[Math.sin(ha)*r*.5,Math.cos(ha)*r*.5,.05],.028,.012,S.ink).beam([0,0,.052],[0,r*.75,.052],.02,.012,S.ink).box(.04,.04,.014,S.red,0,0,.056);return b.done();}
/** A wall shelf on two brackets carrying a seeded row of cups, tins and boxes. Origin = the shelf top's middle, against the wall. */
export function wallShelf(w:number,seed:number,wood:string=K.wood):Kit{const b=kb(),d=.24;b.box(w,.035,d,wood,0,-.018,d/2);for(const x of [-w*.38,w*.38])b.beam([x,-.03,.02],[x,-.2,.02],.03,.03,S.ink).beam([x,-.2,.02],[x,-.04,d-.03],.025,.025,S.ink);
 let x=-w/2+.1,i=0;while(x<w/2-.08){const t=rnd(seed,i),c=pick(SHOP_POPS,seed,i+20);
  if(t<.34){for(let k=0;k<2+Math.floor(rnd(seed,i+5)*2);k++)b.cyl(.04,.032,.06,k%2?S.cream:c,x,.03+k*.035,d/2,6);x+=.13;}
  else if(t<.67){b.cyl(.05,.05,.13,c,x,.065,d/2,6).cyl(.052,.052,.02,S.steel,x,.14,d/2,6);x+=.15;}
  else{b.box(.11,.16,.09,c,x,.08,d/2,0,(rnd(seed,i+9)-.5)*.4).box(.112,.05,.092,S.cream,x,.1,d/2,0,(rnd(seed,i+9)-.5)*.4);x+=.17;}
  i++;}
 return b.done();}
/** Match-day bunting: a sagging cord of pennants in a run of paints (never two neighbours the same). Runs along +x from the origin;
 *  hang it on a wall with the yaw of the wall's face minus a quarter turn, a few centimetres off the wall. */
export function bunting(len:number,seed:number,paints:readonly string[]=SHOP_POPS,sag=.16):Kit{const b=kb(),n=Math.max(4,Math.round(len/.34));let last=-1;
 b.rope([0,0,0],[len,0,0],sag,.008,S.ink,Math.min(10,Math.ceil(n/2)));
 for(let i=0;i<n;i++){const u=(i+.5)/n,x=len*u,y=-Math.sin(u*Math.PI)*sag;let ci=Math.floor(rnd(seed,i)*paints.length);if(ci===last)ci=(ci+1)%paints.length;last=ci;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-.11,0,0,.11,0,0,0,-.24,0, .11,0,0,-.11,0,0,0,-.24,0],3));g.computeVertexNormals();b.add(g,paints[ci],x,y-.01,0,0,0,(rnd(seed,i+40)-.5)*.16);}
 return b.done();}
/** A wire dump bin of footballs for a shelf end (take one, try a few keep-ups). Origin = the middle of its footprint. */
export function ballBin(seed:number,frame:string=S.steelD):Kit{const b=kb(),w=.62,d=.5,h=.7;
 for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])b.box(.03,h,.03,frame,x*w/2,h/2,z*d/2);
 for(const y of [.22,.46,h])for(const s of [-1,1])b.box(w,.022,.022,frame,0,y,s*d/2).box(.022,.022,d,frame,s*w/2,y,0);b.box(w,.02,d,S.ink,0,.2,0);
 const darks=[K.ink,'#2f6f70','#b9483c','#2f5f8f'];for(let i=0;i<5;i++)b.kit(football(.115,darks[Math.floor(rnd(seed,i)*darks.length)]),(i%3-1)*.2+(rnd(seed,i+5)-.5)*.05,i<3?.34:.52,i<3?(rnd(seed,i+9)-.5)*.22:(i-3.5)*.22,rnd(seed,i+20)*3);
 b.box(.3,.16,.012,S.cream,0,h+.1,d/2).box(.02,.1,.02,frame,0,h+.03,d/2-.01);return b.done();}
/** A door frame for a glass front: two tall posts and a header box (print the shop's sign on its street face). Origin = the sill centre. */
export function doorFrame(w:number,h:number,post:string,head:string):Kit{const b=kb();for(const s of [-1,1])b.box(.12,h,.16,post,s*(w/2+.06),h/2,0);b.box(w+.5,.42,.2,head,0,h+.21,0).box(w+.56,.05,.26,post,0,h+.445,0).box(w+.56,.05,.26,post,0,h-.025,0);return b.done();}
/** A newspaper stand box for the pavement (a weighted top, a window of front pages). */
export function paperBox(seed:number):Kit{const b=kb(),c=pick(['#e9644f','#5b7fd0','#3f9f98'],seed,1);b.box(.5,.95,.4,c,0,.5,0).box(.54,.05,.44,S.ink,0,.99,0).box(.4,.36,.02,S.cream,0,.66,.2).box(.4,.07,.022,S.ink,0,.8,.2).box(.3,.03,.03,S.steel,0,.4,.21);for(const x of [-.2,.2])b.box(.05,.06,.3,S.ink,x,.03,0);return b.done();}

// ----------------------------------------------------------------------------------------------------------------------- dresser
export type ShopRect={x:number;y:number;w:number;h:number};
/** One printed quad: the atlas rect, its centre, size, the yaw of its face (0 = faces +z) and a back tilt. */
export type ShopPrintQuad={r:ShopRect;x:number;y:number;z:number;w:number;h:number;yaw:number;tilt:number};
export type ShopDress={body:Kit|null;glow:Kit|null;pool:Kit|null;glass:Kit|null;prints:ShopPrintQuad[];kits:number;triangles:number};
/** Collects a room's dressing into the four merged meshes (see the file header). */
export class ShopDresser{
 readonly body=kb();readonly glow=kb();readonly pool=kb();readonly glass=kb();readonly prints:ShopPrintQuad[]=[];
 private n={body:0,glow:0,pool:0,glass:0};kits=0;
 private into(t:'body'|'glow'|'pool'|'glass',k:Kit,x:number,y:number,z:number,yaw:number,s:number){this[t].kit(k,x,y,z,yaw,s);k.geometry.dispose();this.n[t]++;}
 /** Place a lit prop (the kit is consumed). */
 put(k:Kit,x:number,y:number,z:number,yaw=0,s=1){this.into('body',k,x,y,z,yaw,s);this.kits++;return this;}
 lit(k:Kit,x:number,y:number,z:number,yaw=0,s=1){this.into('glow',k,x,y,z,yaw,s);return this;}
 pane(k:Kit,x:number,y:number,z:number,yaw=0,s=1){this.into('glass',k,x,y,z,yaw,s);return this;}
 /** Direct access for loose parts (returns the builder after counting it as used). */
 use(t:'body'|'glow'|'pool'|'glass'){this.n[t]++;return this[t];}
 print(r:ShopRect,x:number,y:number,z:number,w:number,h:number,yaw=0,tilt=0){this.prints.push({r,x,y,z,w,h,yaw,tilt});return this;}
 done():ShopDress{const it=this.doneSteps(Infinity);for(;;){const r=it.next();if(r.done)return r.value;}}
 /** done() in pieces (KitBuilder.doneSteps), for a room that is built while the player walks. */
 *doneSteps(most?:number):Generator<undefined,ShopDress,void>{const n=this.n,part=function*(b:KitBuilder,used:number):Generator<undefined,Kit|null,void>{return used?yield* b.doneSteps(most):null;};
  const body=yield* part(this.body,n.body),glow=yield* part(this.glow,n.glow),pool=yield* part(this.pool,n.pool),glass=yield* part(this.glass,n.glass);
  return {body,glow,pool,glass,prints:this.prints,kits:this.kits,triangles:[body,glow,pool,glass].reduce((a,k)=>a+(k?.triangles??0),0)+this.prints.length*2};}
}
/** A Kit as a mesh geometry: its tint becomes the vertex colour. */
export function kitGeometry(k:Kit):T.BufferGeometry{k.geometry.setAttribute('color',new T.BufferAttribute(k.tint,3));return k.geometry;}
/** All print quads as one geometry with atlas UVs. */
export function printGeometry(prints:readonly ShopPrintQuad[],atlasW:number,atlasH:number):T.BufferGeometry|null{if(!prints.length)return null;
 const pos:number[]=[],uv:number[]=[],m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),v=new T.Vector3(),one=new T.Vector3(1,1,1),c=new T.Vector3();
 for(const p of prints){m.compose(v.set(p.x,p.y,p.z),q.setFromEuler(e.set(p.tilt,p.yaw,0,'YXZ')),one);const u0=p.r.x/atlasW,u1=(p.r.x+p.r.w)/atlasW,v1=1-p.r.y/atlasH,v0=1-(p.r.y+p.r.h)/atlasH,hw=p.w/2,hh=p.h/2;
  for(const [x,y,u,w] of [[-hw,hh,u0,v1],[-hw,-hh,u0,v0],[hw,hh,u1,v1],[-hw,-hh,u0,v0],[hw,-hh,u1,v0],[hw,hh,u1,v1]] as const){c.set(x,y,0).applyMatrix4(m);pos.push(c.x,c.y,c.z);uv.push(u,w);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return g;}

// ------------------------------------------------------------------------------------------------------------------- print atlas
/** The print atlas: 512 x 512, fixed cells. A shop supplies wording and paints (ShopPrintSpec); the layout is shared. */
export const SHOP_PRINT_W=512,SHOP_PRINT_H=512;
export const SHOP_PRINT={
 board:[0,1,2,3].map(i=>({x:(i%2)*256,y:Math.floor(i/2)*64,w:256,h:64})),
 poster:[0,1,2,3].map(i=>({x:i*96,y:128,w:96,h:128})),
 mark:{x:384,y:128,w:128,h:128},
 talker:[0,1,2,3,4,5,6,7].map(i=>({x:(i%4)*128,y:256+Math.floor(i/4)*32,w:128,h:32})),
 label:[0,1,2,3].map(i=>({x:i*128,y:320,w:128,h:64})),
 menu:{x:0,y:384,w:256,h:128},chalk:{x:256,y:384,w:128,h:128},caution:{x:384,y:384,w:64,h:64},burst:{x:448,y:384,w:64,h:64},open:{x:384,y:448,w:128,h:64},
} as const;
export type ShopPoster={kind:'match'|'law'|'wanted'|'lost';title:string;lines:readonly string[];bg:string;fg:string;accent:string};
export type ShopPrintSpec={ink:string;cream:string;
 boards:readonly {title:string;sub:string;bg:string;fg:string}[];posters:readonly ShopPoster[];talkers:readonly {name:string;bg:string;fg:string}[];
 labels:readonly {title:string;sub:string;bg:string;fg:string}[];menu:{title:string;lines:readonly string[];bg:string;fg:string;accent:string};chalk:{lines:readonly string[]};mark:{top:string;bottom:string;bg:string;fg:string;accent:string};open:{text:string;bg:string;fg:string}};
type C=CanvasRenderingContext2D;
const SANS='"Trebuchet MS","Avenir Next",system-ui,sans-serif';
function fit(c:C,text:string,x:number,y:number,maxW:number,px:number,weight='800'){let s=px;do{c.font=`${weight} ${s}px ${SANS}`;if(c.measureText(text).width<=maxW)break;s-=1;}while(s>6);c.fillText(text,x,y);}
function ball(c:C,x:number,y:number,r:number,ink:string,white:string){c.fillStyle=white;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();c.fillStyle=ink;c.beginPath();for(let i=0;i<5;i++){const a=-Math.PI/2+i*TAU/5;c.lineTo(x+Math.cos(a)*r*.38,y+Math.sin(a)*r*.38);}c.closePath();c.fill();
 for(let i=0;i<5;i++){const a=-Math.PI/2+i*TAU/5;c.beginPath();c.arc(x+Math.cos(a)*r*.92,y+Math.sin(a)*r*.92,r*.22,0,TAU);c.fill();}c.strokeStyle=ink;c.lineWidth=Math.max(1,r*.09);c.beginPath();c.arc(x,y,r,0,TAU);c.stroke();}
/** Paint the atlas (browser only). Our own wording and marks; no real brand, club or player. */
export function paintShopPrint(canvas:HTMLCanvasElement,spec:ShopPrintSpec):HTMLCanvasElement{canvas.width=SHOP_PRINT_W;canvas.height=SHOP_PRINT_H;const c=canvas.getContext('2d')!;c.clearRect(0,0,SHOP_PRINT_W,SHOP_PRINT_H);c.textAlign='center';c.textBaseline='middle';const P=SHOP_PRINT;
 spec.boards.slice(0,4).forEach((b,i)=>{const r=P.board[i];c.fillStyle=b.bg;c.fillRect(r.x,r.y,r.w,r.h);c.fillStyle=b.fg;c.fillRect(r.x+6,r.y+r.h-9,r.w-12,3);ball(c,r.x+30,r.y+29,17,spec.ink,spec.cream);
  c.fillStyle=b.fg;c.textAlign='left';fit(c,b.title,r.x+56,r.y+23,r.w-64,27);fit(c,b.sub,r.x+57,r.y+45,r.w-66,13,'700');c.textAlign='center';});
 spec.posters.slice(0,4).forEach((p,i)=>{const r=P.poster[i],cx=r.x+r.w/2;c.fillStyle=p.bg;c.fillRect(r.x,r.y,r.w,r.h);c.strokeStyle=p.fg;c.lineWidth=2;c.strokeRect(r.x+4,r.y+4,r.w-8,r.h-8);c.fillStyle=p.fg;fit(c,p.title,cx,r.y+19,r.w-16,15);
  const my=r.y+56;
  if(p.kind==='match'){c.fillStyle=p.accent;c.fillRect(r.x+12,my-18,r.w-24,36);c.strokeStyle=spec.cream;c.lineWidth=1.5;c.strokeRect(r.x+15,my-15,r.w-30,30);c.beginPath();c.moveTo(cx,my-15);c.lineTo(cx,my+15);c.stroke();c.beginPath();c.arc(cx,my,7,0,TAU);c.stroke();}
  else if(p.kind==='law'){/* a thrower: both feet on the ground, both hands behind the head */c.strokeStyle=p.accent;c.lineWidth=4;c.lineCap='round';c.beginPath();c.moveTo(cx-6,my+18);c.lineTo(cx-2,my+2);c.lineTo(cx+6,my+18);c.moveTo(cx-2,my+2);c.lineTo(cx-2,my-12);c.lineTo(cx-10,my-22);c.moveTo(cx-2,my-10);c.lineTo(cx-7,my-22);c.stroke();c.fillStyle=p.accent;c.beginPath();c.arc(cx+1,my-17,5,0,TAU);c.fill();ball(c,cx-12,my-27,6,spec.ink,spec.cream);c.strokeStyle=p.fg;c.lineWidth=2;c.beginPath();c.moveTo(r.x+12,my+20);c.lineTo(r.x+r.w-12,my+20);c.stroke();}
  else if(p.kind==='wanted'){/* a pair of keeper gloves */for(const s of [-1,1]){c.fillStyle=p.accent;c.beginPath();c.roundRect(cx+s*13-9,my-8,18,24,4);c.fill();for(let k=0;k<4;k++){c.beginPath();c.roundRect(cx+s*13-9+k*4.6,my-20,4,14,2);c.fill();}c.fillStyle=spec.cream;c.fillRect(cx+s*13-9,my+10,18,5);}}
  else{/* one boot */c.fillStyle=p.accent;c.beginPath();c.moveTo(cx-18,my-14);c.lineTo(cx-4,my-14);c.lineTo(cx-2,my);c.lineTo(cx+20,my+6);c.lineTo(cx+20,my+14);c.lineTo(cx-18,my+14);c.closePath();c.fill();c.fillStyle=spec.ink;for(let k=0;k<4;k++)c.fillRect(cx-15+k*10,my+14,4,4);c.strokeStyle=spec.cream;c.lineWidth=1.5;for(let k=0;k<3;k++){c.beginPath();c.moveTo(cx-2+k*5,my-2+k*1.5);c.lineTo(cx+2+k*5,my-7+k*1.5);c.stroke();}}
  c.fillStyle=p.fg;p.lines.slice(0,4).forEach((l,k)=>fit(c,l,cx,r.y+88+k*10.5,r.w-14,9.5,k?'700':'800'));});
 {const r=P.mark,m=spec.mark,cx=r.x+64,cy=r.y+64;c.fillStyle=m.bg;c.beginPath();c.arc(cx,cy,61,0,TAU);c.fill();c.strokeStyle=m.accent;c.lineWidth=5;c.beginPath();c.arc(cx,cy,54,0,TAU);c.stroke();ball(c,cx,cy,20,spec.ink,spec.cream);c.fillStyle=m.fg;fit(c,m.top,cx,cy-35,84,15);fit(c,m.bottom,cx,cy+37,84,12,'700');}
 spec.talkers.slice(0,8).forEach((t,i)=>{const r=P.talker[i];c.fillStyle=t.bg;c.fillRect(r.x,r.y,r.w,r.h);c.fillStyle=t.fg;c.fillRect(r.x,r.y+r.h-5,r.w,5);fit(c,t.name,r.x+r.w/2,r.y+14,r.w-10,17);});
 spec.labels.slice(0,4).forEach((l,i)=>{const r=P.label[i];c.fillStyle=l.bg;c.fillRect(r.x,r.y,r.w,r.h);c.strokeStyle=l.fg;c.lineWidth=2;c.strokeRect(r.x+3,r.y+3,r.w-6,r.h-6);c.fillStyle=l.fg;fit(c,l.title,r.x+r.w/2,r.y+24,r.w-14,20);fit(c,l.sub,r.x+r.w/2,r.y+45,r.w-14,11,'700');});
 {const r=P.menu,m=spec.menu;c.fillStyle=m.bg;c.fillRect(r.x,r.y,r.w,r.h);c.fillStyle=m.accent;c.fillRect(r.x,r.y,r.w,26);c.fillStyle=m.bg;fit(c,m.title,r.x+r.w/2,r.y+14,r.w-16,17);c.fillStyle=m.fg;c.textAlign='left';m.lines.slice(0,5).forEach((l,k)=>{c.fillStyle=m.accent;c.beginPath();c.arc(r.x+14,r.y+42+k*19,3.5,0,TAU);c.fill();c.fillStyle=m.fg;fit(c,l,r.x+24,r.y+43+k*19,r.w-34,13,'700');});c.textAlign='center';}
 {const r=P.chalk;c.fillStyle='#2e3b36';c.fillRect(r.x,r.y,r.w,r.h);c.strokeStyle='#f6efe0';c.lineWidth=1.5;c.strokeRect(r.x+6,r.y+6,r.w-12,r.h-12);c.fillStyle='#f6efe0';spec.chalk.lines.slice(0,5).forEach((l,k)=>fit(c,l,r.x+r.w/2,r.y+26+k*20,r.w-22,k?13:18,k?'700':'800'));}
 {const r=P.caution,cx=r.x+32;c.fillStyle='#f4c542';c.fillRect(r.x,r.y,r.w,r.h);c.fillStyle=spec.ink;c.beginPath();c.moveTo(cx,r.y+8);c.lineTo(cx+22,r.y+46);c.lineTo(cx-22,r.y+46);c.closePath();c.fill();c.fillStyle='#f4c542';fit(c,'!',cx,r.y+33,20,24);c.fillStyle=spec.ink;fit(c,'WET',cx,r.y+55,56,10);}
 {const r=P.burst,cx=r.x+32,cy=r.y+32;c.fillStyle='#e9644f';c.beginPath();for(let i=0;i<20;i++){const a=i/20*TAU,rr=i%2?22:30;c.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr);}c.closePath();c.fill();c.fillStyle=spec.cream;fit(c,'NEW',cx,cy+1,34,15);}
 {const r=P.open,o=spec.open;c.fillStyle=o.bg;c.beginPath();c.roundRect(r.x+2,r.y+2,r.w-4,r.h-4,10);c.fill();c.strokeStyle=o.fg;c.lineWidth=3;c.beginPath();c.roundRect(r.x+7,r.y+7,r.w-14,r.h-14,7);c.stroke();c.fillStyle=o.fg;fit(c,o.text,r.x+r.w/2,r.y+33,r.w-26,30);}
 return canvas;}
