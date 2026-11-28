import * as T from 'three';
import {KitBuilder,rnd,pick,football,COMIC_PAINT as K,type Kit} from './comicProps';
import {SHOP_PAINT as S,floorQuad,kitGeometry,printGeometry,type ShopPrintQuad,type ShopRect} from './comicShopInterior';
/**
 * Comic GALLERY-INTERIOR kit (Nov 28 2026; first user: the History Museum, lib/museum/museumComicDress.ts; docs/comic-style.md
 * "Gallery interior kit"). A sibling of comicShopInterior.ts with the same API and rules: every prop is a pure function of its
 * parameters / seed that returns ONE merged, painted Kit (flat colour per triangle, no texture, no material, no light), local
 * origin on the floor (or on the wall for hung things), front toward +z. A room collects them with the shop kit's ShopDresser
 * (body / glow / pool / glass + print quads). Museum pieces any room can reuse: patterned floors, dado and picture rail, frames,
 * plaques, picture lights, sconces, glass display cases with a lit interior, plinth trims, rope-and-post barriers, benches, a
 * lectern, a donations box, pennants and scarves, a scale-model pitch under glass, a trophy of our own.
 * Everything historical here is an OBJECT TYPE, generic and true (ankle-high leather boots, laced leather balls, a supporters'
 * rattle, a whistle): no real club, brand or player, and no dates or claims. Wording lives in the room's own GalleryPrintSpec.
 */
export const GALLERY_PAINT={brass:'#d9a441',brassD:'#a9772b',brassL:'#f6d57a',oxblood:'#8f2f3a',velvet:'#b9404c',walnut:'#6e4a33',walnutD:'#523524',oak:'#b98652',oakL:'#d9ae78',
 felt:'#2f6f5e',baize:'#4f9d5a',baizeL:'#63b06a',parchment:'#f4e6c4',leather:'#a5673a',leatherD:'#7a4a2a',leatherL:'#c98a55',lampWarm:'#fff0c2',glassGreen:'#3f8f6a'} as const;
const G=GALLERY_PAINT,kb=()=>new KitBuilder(),TAU=Math.PI*2,H=Math.PI/2;
const tone=(hex:string,to:string,k:number)=>'#'+new T.Color(hex).lerp(new T.Color(to),k).getHexString();

// ------------------------------------------------------------------------------------------------------------------- room shell
/** An encaustic tile floor as ONE flat field: every tile is four triangles (a fan), north / south one paint and east / west the
 *  other, so the field reads as a harlequin of diamonds; a few replaced tiles a notch off, accent diamonds on a rhythm, a border
 *  course along the edge. Origin = the floor's centre. 4 triangles per tile. */
export function galleryFloor(w:number,d:number,o:{a:string;b:string;accent:string;border:string;tile?:number;seed?:number}):Kit{
 const t=o.tile??1,nx=Math.round(w/t),nz=Math.round(d/t),seed=o.seed??1,pos:number[]=[];
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x0=-w/2+i*w/nx,x1=x0+w/nx,z0=-d/2+j*d/nz,z1=z0+d/nz,cx=(x0+x1)/2,cz=(z0+z1)/2;
  pos.push(x0,0,z0,cx,0,cz,x1,0,z0, x1,0,z0,cx,0,cz,x1,0,z1, x1,0,z1,cx,0,cz,x0,0,z1, x0,0,z1,cx,0,cz,x0,0,z0);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();
 return kb().add(g,(x,_y,z)=>{const fx=(x+w/2)/(w/nx),fz=(z+d/2)/(d/nz),i=Math.min(nx-1,Math.floor(fx)),j=Math.min(nz-1,Math.floor(fz)),ew=Math.abs(fx-i-.5)>Math.abs(fz-j-.5);
  if(i===0||j===0||i===nx-1||j===nz-1)return ew?o.border:tone(o.border,'#ffffff',.14);
  // a diamond sits on a tile edge: key it by the edge so both halves take the same paint
  const ei=ew?Math.round(fx):i,ej=ew?j:Math.round(fz),r=rnd(seed+ei*5.3+(ew?17:0),ej);
  if(ew&&(ei*3+ej*2)%13===0)return o.accent;
  return tone(ew?o.b:o.a,'#8a7f92',r>.94?.14:r>.86?.06:0);}).done();}
/** A boarded wood floor as one flat field: rows of boards with staggered joints, each board one of the paints. Origin = centre. */
export function plankFloor(w:number,d:number,o:{paints:readonly string[];border:string;board?:number;len?:number;seed?:number}):Kit{
 const bw=o.board??.6,L=o.len??4,nx=Math.round(w/bw),nz=Math.round(d/bw),seed=o.seed??1;
 return kb().add(new T.PlaneGeometry(w,d,nx,nz).rotateX(-H),(x,_y,z)=>{const i=Math.min(nx-1,Math.floor((x+w/2)/(w/nx))),j=Math.floor((z+d/2+rnd(seed,i)*bw*L)/(bw*L));
  if(i===0||i===nx-1||z<-d/2+bw||z>d/2-bw)return o.border;return pick(o.paints,seed+i*3.7,j+50);}).done();}
/** Slabs outside the door: big two-tone paving in running bond (cheaper than the shop kit's apron for a large forecourt). */
export function forecourt(w:number,d:number,o:{a:string;b:string;slab?:number;seed?:number}):Kit{const s=o.slab??3,seed=o.seed??3,nx=Math.round(w/(s/2)),nz=Math.round(d/s);
 return kb().add(new T.PlaneGeometry(w,d,nx,nz).rotateX(-H),(x,_y,z)=>{const j=Math.floor((z+d/2)/(d/nz)),i=Math.floor((x+w/2+(j%2?s/2:0))/s);return rnd(seed+i*3.3,j)>.6?o.b:o.a;}).done();}
/** A woven rug / carpet runner: field, a border band, a thin inner line and fringes on the short ends. Origin = its centre. */
export function rug(w:number,d:number,field:string,border:string,line:string=G.brassL):Kit{const b=kb(),q=(hw:number,hd:number,y:number,c:string)=>floorQuad(b,[[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]],y,c);
 q(w/2,d/2,.004,border);q(w/2-.14,d/2-.14,.006,line);q(w/2-.19,d/2-.19,.008,field);
 const n=Math.max(4,Math.round(d/.14));for(const s of [-1,1])for(let i=0;i<n;i++){const z=-d/2+(i+.5)*d/n;b.box(.09,.004,.03,S.cream,s*(w/2+.045),.004,z);}
 // a centre medallion: a diamond in the line colour with the border paint inside
 floorQuad(b,[[-.5,0],[0,-.32],[.5,0],[0,.32]],.01,line);floorQuad(b,[[-.36,0],[0,-.22],[.36,0],[0,.22]],.012,border);return b.done();}
/** Wall panelling along +x from the origin, against a wall that faces +z: a painted dado with raised panels, a skirting board and
 *  a dado rail. `h` = the rail's height. */
export function dadoRun(len:number,o:{panel:string;rail:string;skirt?:string;h?:number;every?:number}):Kit{const b=kb(),h=o.h??1,every=o.every??1.5,n=Math.max(1,Math.round(len/every)),pw=len/n,mid=tone(o.panel,'#2c2433',.1),lo=tone(o.panel,'#2c2433',.22);
 b.box(len,h,.03,o.panel,len/2,h/2,.015).box(len,.12,.05,o.skirt??lo,len/2,.06,.025).box(len,.06,.07,o.rail,len/2,h,.035).box(len,.02,.085,tone(o.rail,'#ffffff',.25),len/2,h+.04,.04);
 for(let i=0;i<n;i++){const x=(i+.5)*pw;b.box(pw-.3,h-.44,.014,i%2?mid:lo,x,h/2+.03,.036);}
 return b.done();}
/** A picture rail (a slim moulding high on the wall) along +x from the origin, wall facing +z. */
export function pictureRail(len:number,c:string):Kit{return kb().box(len,.05,.05,c,len/2,0,.025).box(len,.018,.07,tone(c,'#ffffff',.3),len/2,.034,.035).done();}
/** A tall sash window in a deep reveal, on a wall that faces +z: the frame and glazing bars (lit body) and the panes (unlit: the
 *  room paints them the sky of the hour). Origin = the sill's middle on the wall. */
export function tallWindow(w:number,h:number,frame:string,pane:string,arch=true):{body:Kit;glow:Kit}{const b=kb(),g=kb(),t=.09;
 b.box(w+t*2,t,.14,frame,0,-t/2,.07).box(w+.36,.06,.2,tone(frame,'#ffffff',.2),0,-t-.03,.1);for(const s of [-1,1])b.box(t,h,.12,frame,s*(w/2+t/2),h/2,.06);
 b.box(w+t*2,t,.12,frame,0,h+t/2,.06).box(.05,h,.05,frame,0,h/2,.05);for(const y of [h*.34,h*.67])b.box(w,.045,.05,frame,0,y,.05);
 g.box(w,h,.02,pane,0,h/2,.012);
 if(arch){const r=w/2+t;b.add(new T.CylinderGeometry(r,r,.12,10,1,false,-H,Math.PI).rotateX(-H),frame,0,h+t,.06);g.add(new T.CylinderGeometry(r-t,r-t,.02,10,1,false,-H,Math.PI).rotateX(-H),pane,0,h+t,.1);
  for(const a of [-.6,0,.6])b.beam([0,h+t,.115],[Math.sin(a)*(r-t),h+t+Math.cos(a)*(r-t),.115],.04,.03,frame);}
 return {body:b.done(),glow:g.done()};}
/** Daylight from a roof lantern as patches on the floor (additive pool mesh): `cols` x `rows` panes of `cell` metres with glazing
 *  bars between, skewed by the hour (Day: nearly square; Sunset: long and thrown sideways). (x,z) = the near corner. */
export function skylightPatches(b:KitBuilder,x:number,z:number,cols:number,rows:number,cell:number,gap:number,skewX:number,stretch:number,c:string,y=.021){
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const x0=x+i*(cell+gap)+j*skewX,z0=z-j*(cell*stretch+gap),x1=x0+cell,z1=z0-cell*stretch;floorQuad(b,[[x0,z0],[x1,z0],[x1+skewX*.9,z1],[x0+skewX*.9,z1]],y,c);}
 return b;}
/** A lamp's glow on a wall that faces +z (additive pool mesh): three nested discs, banded like the look. */
export function wallGlow(b:KitBuilder,x:number,y:number,z:number,r:number,c:string,yaw=0){for(const k of [1,.66,.36])b.add(new T.CircleGeometry(r*k,12),c,x+Math.sin(yaw)*(1-k)*.004,y,z+Math.cos(yaw)*(1-k)*.004,0,yaw);return b;}

// ------------------------------------------------------------------------------------------------------------------ wall pieces
/** A gilt or wood picture frame with a slip and a mount; print the picture on its face (z = FRAME_FACE). Origin = its centre on
 *  the wall. Three mouldings by seed: plain, stepped (an inner step) and corner blocks. */
export const FRAME_FACE=.05;
export function pictureFrame(w:number,h:number,seed:number,frame:string=G.brass):Kit{const b=kb(),t=.07,kind=Math.floor(rnd(seed,1)*3),dark=tone(frame,'#2c2433',.3);
 b.box(w+t*2,t,.06,frame,0,h/2+t/2,.03).box(w+t*2,t,.06,frame,0,-h/2-t/2,.03).box(t,h,.06,frame,-w/2-t/2,0,.03).box(t,h,.06,frame,w/2+t/2,0,.03).box(w,h,.03,G.parchment,0,0,.02);
 if(kind===1)for(const s of [-1,1])b.box(w+.02,.02,.075,dark,0,s*(h/2+.01),.0375).box(.02,h+.02,.075,dark,s*(w/2+.01),0,.0375);
 if(kind===2)for(const sx of [-1,1])for(const sy of [-1,1])b.box(t+.03,t+.03,.08,dark,sx*(w/2+t/2),sy*(h/2+t/2),.04);
 b.beam([-w*.3,h/2+t,.01],[0,h/2+t+.2,.01],.012,.012,S.ink).beam([w*.3,h/2+t,.01],[0,h/2+t+.2,.01],.012,.012,S.ink);return b.done();}
/** A brass picture light on a swan-neck arm above a frame. Origin = the middle of the frame's top edge on the wall. */
export function pictureLight(w:number):{body:Kit;glow:Kit}{const b=kb(),g=kb(),l=Math.max(.3,w*.6);
 b.box(.07,.07,.02,G.brassD,0,.12,.01).beam([0,.12,.02],[0,.2,.16],.022,.022,G.brass).add(new T.CylinderGeometry(.04,.04,l,6).rotateZ(H),G.brass,0,.2,.17);
 g.box(l-.04,.016,.05,G.lampWarm,0,.165,.17);return {body:b.done(),glow:g.done()};}
/** A brass plaque (wordless: two engraved lines), four screws. Origin = its centre; lies against a face toward +z. */
export function brassPlaque(w=.3,h=.11):Kit{const b=kb();b.box(w,h,.012,G.brass,0,0,.006).box(w-.03,h-.03,.014,G.brassL,0,0,.007).box(w*.62,.016,.016,G.brassD,0,h*.1,.008);return b.done();}
/** A wall sconce: brass backplate and arm, a stepped glass shade (2 shapes by seed), the bulb. Origin = the backplate on the wall. */
export function wallSconce(seed:number,shade:string=G.glassGreen):{body:Kit;glow:Kit}{const b=kb(),g=kb(),up=rnd(seed,1)>.5;
 b.add(new T.CylinderGeometry(.07,.07,.02,6).rotateX(H),G.brassD,0,0,.01).beam([0,0,.02],[0,up?-.06:.08,.16],.022,.022,G.brass);
 if(up){b.cyl(.13,.05,.1,shade,0,.02,.17,7).cyl(.14,.13,.03,tone(shade,'#ffffff',.25),0,.085,.17,7);g.cyl(.1,.1,.012,G.lampWarm,0,.095,.17,7);}
 else{b.cyl(.05,.12,.09,shade,0,.05,.17,7).cyl(.12,.14,.04,tone(shade,'#ffffff',.25),0,-.015,.17,7);g.cyl(.11,.11,.012,G.lampWarm,0,-.04,.17,7);}
 return {body:b.done(),glow:g.done()};}
/** A big felt pennant on a dowel: a long triangle in the club's paint with a band, a roundel and a trim line (wordless). Hangs
 *  point down against a wall facing +z; origin = the dowel's middle. Four cuts by seed (plain point, swallowtail, short, banner). */
export function clubPennant(seed:number,a:string,c:string,h=.9,w=.5):Kit{const b=kb(),cut=Math.floor(rnd(seed,1)*4),z=.02,tri=(pts:number[],col:string,zz:number)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts.flatMap((v,i)=>i%2?[v,zz]:[v]),3));g.computeVertexNormals();b.add(g,col);};
 b.add(new T.CylinderGeometry(.014,.014,w+.1,5).rotateZ(H),K.wood,0,0,z).beam([-w*.4,0,z],[0,.16,z],.008,.008,S.ink).beam([w*.4,0,z],[0,.16,z],.008,.008,S.ink);
 if(cut===3){b.box(w,h*.7,.008,a,0,-h*.35,z).box(w,.08,.01,c,0,-h*.12,z+.002).box(w,.03,.01,c,0,-h*.6,z+.002);tri([-w/2,-h*.7,-w/4,-h*.86,0,-h*.7, 0,-h*.7,w/4,-h*.86,w/2,-h*.7],a,z);}
 else if(cut===1){tri([-w/2,0,-w/2,-h,0,-h*.74, -w/2,0,0,-h*.74,w/2,0, w/2,0,0,-h*.74,w/2,-h],a,z);b.box(w,.07,.01,c,0,-.09,z+.002);}
 else{const hh=cut===2?h*.72:h;tri([-w/2,0,0,-hh,w/2,0],a,z);tri([-w/2,0,-w/2+w*.16,-hh*.16,w/2-w*.16,-hh*.16, -w/2,0,w/2-w*.16,-hh*.16,w/2,0],c,z+.003);}
 b.add(new T.CircleGeometry(.085,10),c,0,-h*.34,z+.006).add(new T.CircleGeometry(.05,8),a,0,-h*.34,z+.009);return b.done();}
/** A supporters' scarf pinned flat to a wall facing +z: bars of two paints, tasselled ends, a slight droop in the middle. Print a
 *  club name on its middle (w x SCARF_H). Origin = its centre. */
export const SCARF_H=.2;
export function clubScarf(len:number,a:string,c:string,seed=1):Kit{const b=kb(),n=5,seg=len/n,bars=rnd(seed,1)>.5;
 for(let i=0;i<n;i++){const u=(i+.5)/n,x=-len/2+(i+.5)*seg,y=-Math.sin(u*Math.PI)*.05;const edge=i<1||i>=n-1;b.box(seg+.004,SCARF_H,.014,edge?(bars?(i%2?a:c):c):a,x,y,.012,0,0,(u-.5)*-.16);}
 for(const s of [-1,1])for(let k=0;k<3;k++)b.box(.07,.035,.012,k%2?a:c,s*(len/2+.03),-.065+k*.065,.012);return b.done();}

// ----------------------------------------------------------------------------------------------------------------- floor pieces
/** Rope-and-post barrier along a polyline: brass posts with a ball top on a weighted base, a velvet rope sagging between them
 *  (never a loose end: the rope hooks to a ring on each post). Coordinates are absolute (origin = the room's). */
export const POST_H=.92;
export function ropeBarrier(pts:readonly (readonly [number,number])[],rope:string=G.velvet,metal:string=G.brass):Kit{const b=kb(),dk=tone(metal,'#2c2433',.3);
 for(const [x,z] of pts){b.cyl(.15,.17,.035,dk,x,.018,z,8).cyl(.11,.15,.03,metal,x,.05,z,8).cyl(.026,.026,POST_H-.1,metal,x,POST_H/2,z,5).cyl(.045,.03,.03,dk,x,POST_H-.06,z,5).add(new T.IcosahedronGeometry(.055,0),metal,x,POST_H,z);}
 for(let i=0;i<pts.length-1;i++){const [x0,z0]=pts[i],[x1,z1]=pts[i+1];b.rope([x0,POST_H-.08,z0],[x1,POST_H-.08,z1],.16,.022,rope,6);}
 return b.done();}
/** The trim that turns a plain plinth into a museum plinth: a wood kick board with a line in the gallery's colour, a brass lip under
 *  the top and an inset panel in the gallery's tint on the front, below the case's own label (the room adds a plaque on the side). Origin = the plinth's floor centre. */
export function plinthTrim(w:number,d:number,top:number,accent:string,wood:string=G.walnut):Kit{const b=kb();
 b.box(w+.05,.11,d+.05,wood,0,.055,0).box(w+.05,.035,d+.05,accent,0,.128,0).box(w+.05,.035,d+.05,G.brass,0,top-.03,0).box(w-.22,.34,.012,tone(accent,'#fff6e0',.18),0,.4,d/2+.004);return b.done();}
/** A museum bench: a button-tufted leather seat on a wood frame with turned legs and a stretcher. Origin = floor centre, long axis x. */
export const BENCH={d:.52,h:.46} as const;
export function museumBench(len:number,seed:number,leather:string=G.oxblood,wood:string=G.walnut):Kit{const b=kb(),hi=tone(leather,'#ffffff',.14);
 for(const sx of [-1,1])for(const sz of [-1,1])b.cyl(.035,.025,.3,wood,sx*(len/2-.1),.15,sz*(BENCH.d/2-.08),6);
 b.box(len-.2,.03,.04,wood,0,.12,0).box(len,.07,BENCH.d,wood,0,.33,0).box(len-.04,.1,BENCH.d-.04,leather,0,.41,0).box(len-.1,.03,BENCH.d-.1,hi,0,.47,0);
 const n=Math.max(3,Math.round(len/.34));for(let i=0;i<n;i++)b.box(.035,.012,.035,G.brassD,-len/2+(i+.5)*len/n+(rnd(seed,i)-.5)*.01,.487,0);
 return b.done();}
/** The guest book: a lectern with a sloping top, an open book (two pages, ruled lines, a ribbon) and a pen on a chain. */
export function guestBook(seed:number,wood:string=G.walnut):Kit{const b=kb(),top=1.02,tilt=.42,ct=Math.cos(tilt),st=Math.sin(tilt);
 b.box(.42,.04,.36,wood,0,.02,0).cyl(.04,.05,top-.1,wood,0,top/2,0,8).cyl(.07,.05,.05,G.brass,0,.07,0,8).box(.62,.035,.46,wood,0,top,0,tilt).box(.62,.03,.03,tone(wood,'#2c2433',.25),0,top-.085,.2,tilt);
 for(const s of [-1,1]){b.box(.25,.022,.34,S.cream,s*.13,top+.03,0,tilt,0,s*-.06);for(let k=0;k<4;k++){const zl=-.1+k*.06;b.box(.17,.004,.012,k<2+Math.floor(rnd(seed,s+3)*2)?'#6b7fae':'#d9d2c0',s*.13,top+.046*ct-zl*st,zl*ct+.046*st,tilt,0,s*-.06);}}
 b.box(.02,.026,.36,G.oxblood,0,top+.032,0,tilt).beam([.24,top+.02,.17],[.29,top+.07,.1],.014,.014,S.ink).rope([.29,top+.02,.17],[.3,top-.12,-.14],.06,.004,G.brass,4);return b.done();}
/** The donations ball-box: a pedestal carrying a clear box half full of coins under a football dome with a coin slot (drop one in:
 *  "new nets for the Saturday pitch"). Returns the lit body and the glass box. Label goes on the pedestal's front (z = d/2). */
export const DONATION={w:.46,h:.84} as const;
export function donationBox(seed:number,wood:string=G.walnut):{body:Kit;glass:Kit}{const b=kb(),g=kb(),w=DONATION.w,h=DONATION.h;
 b.box(w+.08,.08,w+.08,tone(wood,'#2c2433',.25),0,.04,0).box(w,h-.08,w,wood,0,h/2+.04,0).box(w+.06,.035,w+.06,G.brass,0,h+.018,0);
 for(let i=0;i<14;i++){const a=rnd(seed,i)*TAU,r=rnd(seed,i+20)*.13;b.cyl(.035,.035,.012,i%3?G.brass:G.brassL,Math.cos(a)*r,h+.045+(i%4)*.012,Math.sin(a)*r,7);}
 g.box(w-.04,.34,w-.04,'#ffffff',0,h+.2,0);for(const [sx,sz] of [[1,1],[1,-1],[-1,1],[-1,-1]])b.box(.022,.34,.022,G.brass,sx*(w/2-.02),h+.2,sz*(w/2-.02));
 b.box(w+.02,.03,w+.02,G.brass,0,h+.385,0).kit(football(.15),0,h+.47,0,.4).box(.13,.012,.03,S.ink,0,h+.622,0);return {body:b.done(),glass:g.done()};}
/** A sign on a slim brass post (print the notice on its face: w x h at POST_SIGN_Y). Origin = the base's centre. */
export const POST_SIGN_Y=1.18;
export function postSign(w=.42,h=.3,frame:string=G.brass):Kit{const b=kb();b.cyl(.14,.16,.035,tone(frame,'#2c2433',.3),0,.018,0,10).cyl(.022,.022,POST_SIGN_Y-h/2,frame,0,(POST_SIGN_Y-h/2)/2,0,6).box(w+.05,h+.05,.03,frame,0,POST_SIGN_Y,0).box(w,h,.036,S.cream,0,POST_SIGN_Y,0);return b.done();}
/** The ticket desk's top: a brass bell, a ticket roll on a spindle with a torn tail, a banker's lamp (green glass shade, lit), a
 *  stack of gallery maps and a pot of pencils. Origin = the desk top's middle; spreads over about 1 m along x. */
export function ticketDeskSet(seed:number):{body:Kit;glow:Kit}{const b=kb(),g=kb();
 b.cyl(.05,.06,.014,G.brassD,-.42,.007,.05,8).add(new T.SphereGeometry(.05,8,4,0,TAU,0,H),G.brass,-.42,.014,.05).cyl(.008,.008,.02,G.brassD,-.42,.07,.05,5);
 b.box(.1,.012,.1,G.walnut,-.2,.006,-.05).cyl(.01,.01,.12,G.brass,-.2,.06,-.05,5).add(new T.CylinderGeometry(.055,.055,.05,10).rotateX(H),'#f08fb4',-.2,.075,-.05).box(.045,.004,.14,'#f08fb4',-.2,.022,.06,.1).box(.045,.006,.004,S.ink,-.2,.02,.02);
 b.cyl(.07,.08,.02,G.brassD,.12,.01,-.1,8).beam([.12,.02,-.1],[.12,.2,-.1],.018,.018,G.brass).add(new T.CylinderGeometry(.06,.06,.26,8,1,false,0,Math.PI).rotateZ(H).rotateX(-.2),G.glassGreen,.12,.21,-.08);g.box(.2,.012,.05,G.lampWarm,.12,.2,-.07);
 for(let i=0;i<5;i++)b.box(.15,.006,.21,i%2?S.cream:pick(['#dff1ee','#fbe3da','#fdf1c9'],seed,i),.42+(rnd(seed,i)-.5)*.02,.004+i*.006,.03,0,(rnd(seed,i+9)-.5)*.3);
 b.cyl(.04,.035,.09,'#5b7fd0',.28,.045,-.14,7);for(let i=0;i<4;i++)b.beam([.28,.06,-.14],[.28+(i-1.5)*.025,.2,-.14+(rnd(seed,i+30)-.5)*.04],.012,.012,pick(['#f4c542','#e9644f','#3f9f98'],seed,i+40));return {body:b.done(),glow:g.done()};}
/** A crate being unpacked: lid leaning on its side, straw, an old leather ball still half in the straw, a pry bar. The story object. */
export function unpackingCrate(seed:number):Kit{const b=kb(),w=.9,h=.62,d=.7,wood=K.wood;
 b.box(w-.04,h-.04,d-.04,K.woodD,0,h/2,0);for(let k=0;k<3;k++){const y=h*(.17+k*.33);for(const s of [-1,1])b.box(w,h*.28,.03,k%2?K.woodL:wood,0,y,s*d/2).box(.03,h*.28,d,k%2?wood:K.woodL,s*w/2,y,0);}
 for(const [sx,sz] of [[1,1],[1,-1],[-1,1],[-1,-1]])b.box(.06,h+.02,.06,K.woodD,sx*w/2,h/2,sz*d/2);
 b.box(w+.04,.04,d+.04,wood,w/2+.2,h*.56,.02,0,0,-1.15).box(.06,.045,d+.04,K.woodD,w/2+.07,h*.3,.02,0,0,-1.15);
 for(let i=0;i<16;i++){const a=rnd(seed,i)*TAU,r=rnd(seed,i+20)*.3;b.leaf(.3,.05,i%3?'#e8c56a':'#d9ae4c',Math.cos(a)*r,h-.02,Math.sin(a)*r*.7,.25+rnd(seed,i+40)*.6,a);}
 b.kit(leatherBall(.15,seed),-.08,h+.06,.02,.5).beam([-.5,.02,.45],[.1,.05,.52],.03,.02,S.steelD);return b.done();}

// -------------------------------------------------------------------------------------------------------------- the old objects
/** An old laced leather ball: long tan panels (a low sphere painted in bands) and a darker lace slit with cream lacing. */
export function leatherBall(r=.12,seed=1,paint:string=G.leather):Kit{const b=kb(),lo=tone(paint,'#2c2433',.22),hi=tone(paint,'#ffffff',.16),turn=rnd(seed,7)*3;
 b.add(new T.SphereGeometry(r,10,6).rotateY(turn),(x,y,z)=>{const a=Math.atan2(z,x)+turn,k=Math.floor((a+TAU)/(TAU/6))%3;return Math.abs(y)>r*.82?lo:k===0?paint:k===1?hi:lo;});
 b.box(r*.5,.012,.03,lo,0,r*.99,0,0,turn);for(let i=-2;i<=2;i++)b.box(.012,.014,.05,S.cream,i*r*.1*Math.cos(turn),r*1.0,-i*r*.1*Math.sin(turn),0,turn);return b.done();}
/** A match boot of a given era (object types, generic and true): 'early' = ankle-high brown leather with a hard toe cap and a
 *  bar-studded sole; 'mid' = a lower-cut dark boot with a white stripe of stitching; 'modern' = light, low and bright. Toe to +x. */
export function matchBoot(era:'early'|'mid'|'modern',paint?:string):Kit{const b=kb(),c=paint??(era==='early'?G.leather:era==='mid'?'#3a3340':'#e9644f'),lo=tone(c,'#2c2433',.3),l=.27;
 b.box(l,.025,.095,era==='modern'?S.white:lo,0,.035,0).box(l*.55,.07,.09,c,l*.2,.08,0).box(l*.48,era==='early'?.11:.085,.09,c,-l*.24,era==='early'?.1:.09,0);
 if(era==='early'){b.box(l*.3,.1,.088,c,-l*.3,.2,0).box(l*.3,.02,.094,lo,-l*.3,.25,0).box(.07,.06,.094,lo,l*.42,.075,0);for(let i=0;i<4;i++)b.box(.05,.008,.012,S.cream,-l*.2+i*.01,.13+i*.03,.046);}
 else if(era==='mid'){b.box(l*.26,.04,.088,c,-l*.34,.14,0).box(l*.3,.012,.096,S.white,l*.05,.1,0,0,0,.5);for(let i=0;i<3;i++)b.box(.04,.008,.012,S.white,-l*.05+i*.03,.125,.046);}
 else{b.box(l*.22,.03,.088,c,-l*.36,.135,0).box(l*.3,.03,.096,'#f4cc4c',l*.02,.09,0,0,0,.45).box(.06,.012,.07,S.white,l*.2,.118,0);}
 const studs=era==='early'?[[.1,0],[.02,0],[-.1,0]]:[[.1,.03],[.1,-.03],[0,.03],[0,-.03],[-.1,.03],[-.1,-.03]];
 for(const [x,z] of studs)era==='early'?b.box(.03,.022,.085,lo,x,.012,z):b.cyl(.012,.009,.022,era==='modern'?lo:S.cream,x,.012,z,5);return b.done();}
/** A supporters' wooden rattle: a turned handle, a toothed drum and a frame with a sprung tongue. Lies on its side. */
export function fanRattle(wood:string=K.wood):Kit{const b=kb(),dk=K.woodD;
 b.add(new T.CylinderGeometry(.018,.022,.2,6).rotateZ(H),dk,-.14,.03,0).add(new T.CylinderGeometry(.045,.045,.07,8).rotateX(H),dk,0,.045,0);
 for(const s of [-1,1])b.box(.26,.014,.03,wood,.1,.045,s*.05);b.box(.03,.05,.13,wood,.22,.045,0).box(.2,.008,.05,K.woodL,.11,.06,0,0,0,.08);return b.done();}
/** A referee's whistle on a lanyard: a brass barrel, the mouthpiece, the ring. */
export function refWhistle(metal:string=G.brass,cord:string='#2f5f8f'):Kit{const b=kb();
 b.add(new T.CylinderGeometry(.028,.028,.036,8).rotateX(H),metal,0,.03,0).box(.075,.024,.034,metal,.05,.045,0).box(.016,.014,.03,S.ink,.02,.058,0).add(new T.TorusGeometry(.016,.004,4,8),tone(metal,'#2c2433',.3),-.04,.03,0);
 b.rope([-.05,.03,0],[-.2,.01,.08],.0,.005,cord,3).rope([-.2,.01,.08],[-.1,.01,.14],0,.005,cord,2);return b.done();}
/** A match-day rosette: a pleated disc in two paints with two ribbon tails. Lies flat or leans (origin = its centre, face +y). */
export function rosette(a:string,c:string,r=.07):Kit{const b=kb();b.cyl(r,r,.012,a,0,.006,0,12).cyl(r*.66,r*.66,.016,c,0,.008,0,10).cyl(r*.3,r*.3,.02,a,0,.01,0,8).box(.03,.006,r*1.6,a,-.02,.004,r*1.2,0,-.2).box(.03,.006,r*1.6,c,.025,.004,r*1.2,0,.25);return b.done();}
/** THE ISLAND CUP (our own invention): a shell-shaped bowl on a stem with two palm-leaf handles, a bean finial holding a ball,
 *  and ribbons in two paints, on a stepped walnut base with a brass plate. `h` = overall height. */
export function islandCup(h=.62,ribA:string='#3f9f98',ribB:string='#e9644f'):Kit{const b=kb(),s=h/.62,m=G.brass,hi=G.brassL,lo=G.brassD;
 b.cyl(.13,.15,.05,G.walnutD,0,.025,0,10).cyl(.105,.12,.05,G.walnut,0,.075,0,10).box(.11,.03,.008,hi,0,.075,.115).cyl(.05,.09,.03,lo,0,.115,0,10).cyl(.022,.03,.1,m,0,.18,0,8).add(new T.IcosahedronGeometry(.036,0),hi,0,.22,0);
 const R=[.03,.085,.125,.15,.16],Y=[.25,.29,.34,.4,.46];for(let i=0;i<R.length-1;i++)b.add(new T.CylinderGeometry(R[i+1],R[i],Y[i+1]-Y[i],12,1,true),(x,_y,z)=>Math.floor((Math.atan2(z,x)+TAU)/(TAU/12))%2?m:hi,0,(Y[i]+Y[i+1])/2,0);
 b.cyl(.165,.165,.016,lo,0,.465,0,12).cyl(.15,.15,.008,'#7a5a2e',0,.462,0,12);
 for(const sx of [-1,1]){b.beam([sx*.15,.43,0],[sx*.23,.4,0],.016,.016,m).beam([sx*.23,.4,0],[sx*.2,.31,0],.016,.016,m).beam([sx*.2,.31,0],[sx*.1,.3,0],.016,.016,m);
  for(let k=0;k<3;k++)b.leaf(.11,.035,k%2?hi:m,sx*.23,.4,0,.5-k*.5,sx*H+(k-1)*.5);
  b.box(.012,.16,.03,sx>0?ribA:ribB,sx*.215,.3,.012,0,0,sx*.12).box(.012,.13,.03,sx>0?ribB:ribA,sx*.2,.3,-.012,0,0,sx*-.1);}
 // the finial: a bean with a ball held up
 b.cyl(.03,.045,.05,hi,0,.5,0,8).cyl(.022,.03,.04,hi,0,.545,0,8).beam([.02,.52,0],[.05,.58,0],.012,.012,hi).kit(football(.028),.055,.6,0);
 const k=b.done();if(s!==1)k.geometry.scale(s,s,s);return k;}

// ------------------------------------------------------------------------------------------------------------------ glass cases
export type CaseKind='boots'|'balls'|'matchday'|'trophy';
/** A free-standing glass display case with a lit interior: a panelled wood cabinet with a brass lip, a felt deck, brass corner
 *  posts and a top frame, a light strip under the top, and what it shows by `kind` (object types, generic and true):
 *  boots through the ages (ankle-high, mid-century, modern), old leather balls on ring stands, a match-day shelf (a supporters'
 *  rattle, a referee's whistle, a rosette, a folded scarf, a flat cap), or the Island Cup on a velvet block.
 *  Origin = the floor centre, long axis x. Returns the lit body, the unlit glow (strip + the lit patch on the deck) and the glass. */
export const CASE_BASE=.82,CASE_GLASS=.62;
export function displayCase(kind:CaseKind,w:number,d:number,seed:number,o:{wood?:string;felt?:string;tall?:number}={}):{body:Kit;glow:Kit;glass:Kit}{
 const b=kb(),g=kb(),gl=kb(),wood=o.wood??G.walnut,felt=o.felt??G.felt,dk=tone(wood,'#2c2433',.28),hi=tone(wood,'#ffffff',.14),B=CASE_BASE,GH=o.tall??CASE_GLASS,top=B+GH;
 b.box(w+.06,.1,d+.06,dk,0,.05,0).box(w,B-.1,d,wood,0,B/2+.05,0).box(w+.05,.035,d+.05,G.brass,0,B-.018,0);
 const n=Math.max(1,Math.round(w/.7));for(let i=0;i<n;i++){const x=-w/2+(i+.5)*w/n;b.box(w/n-.14,B-.34,.012,dk,x,B/2+.03,d/2+.004).box(w/n-.22,B-.42,.014,hi,x,B/2+.03,d/2+.008);}
 b.box(w-.03,.02,d-.03,felt,0,B+.01,0);g.box(w*.62,.006,d*.5,tone(felt,'#fff0c2',.38),0,B+.022,0);
 for(const sx of [-1,1])for(const sz of [-1,1])b.box(.024,GH,.024,G.brass,sx*(w/2-.014),B+GH/2,sz*(d/2-.014));
 for(const s of [-1,1])b.box(w,.03,.03,G.brass,0,top,s*(d/2-.014)).box(.03,.03,d,G.brass,s*(w/2-.014),top,0);
 g.box(w-.1,.014,.04,G.lampWarm,0,top-.02,-d/2+.06);gl.box(w-.03,GH-.01,d-.03,'#ffffff',0,B+GH/2,0);
 const y=B+.02;
 if(kind==='boots'){const eras=['early','mid','modern'] as const;eras.forEach((e,i)=>{const x=(i-1)*w*.3;b.box(.3,.03+i*.0,.16,tone(felt,'#2c2433',.25),x,y+.015,0).kit(matchBoot(e),x,y+.03,0,.35);b.box(.1,.035,.006,S.cream,x,y+.02,d/2-.1,-.5);});}
 else if(kind==='balls'){const paints=[G.leatherD,G.leather,G.leatherL];for(let i=0;i<3;i++){const x=(i-1)*w*.3,r=.105+(i===1?.012:0);b.cyl(.06,.075,.03,G.brassD,x,y+.015,0,8);if(i<2)b.kit(leatherBall(r,seed+i,paints[i]),x,y+.03+r,0);else b.kit(football(r),x,y+.03+r,0,.6);b.box(.1,.035,.006,S.cream,x,y+.02,d/2-.1,-.5);}}
 else if(kind==='matchday'){b.kit(fanRattle(),-w*.28,y,-.02,.4).kit(refWhistle(),w*.02,y,.06,-.3).kit(rosette('#e9644f',S.cream),w*.2,y+.03,.1,0,1,-.9).box(.2,.05,.12,'#3f9f98',w*.3,y+.025,-.08,0,.2).box(.2,.02,.03,S.cream,w*.3,y+.06,-.08,0,.2);
  b.cyl(.085,.09,.04,'#8a7458',-w*.02,y+.02,-.1,8).box(.1,.012,.08,'#75624a',-w*.02,y+.012,-.03);for(const x of [-w*.28,w*.02,w*.28])b.box(.1,.035,.006,S.cream,x,y+.02,d/2-.1,-.5);}
 else{b.box(.34,.07,.3,G.velvet,0,y+.035,0).box(.3,.02,.26,tone(G.velvet,'#ffffff',.14),0,y+.08,0).kit(islandCup(Math.min(GH-.14,.66)),0,y+.09,0,.25);for(const s of [-1,1])b.kit(rosette(s>0?'#3f9f98':'#e9644f',S.cream,.05),s*w*.34,y+.02,.08,0,1,-.7);}
 return {body:b.done(),glow:g.done(),glass:gl.done()};}
/** A scale model of a pitch on a table under glass: mown stripes, the markings (touchlines, halfway line, centre circle, both
 *  penalty areas and goal areas, the penalty marks and corner flags), goals, two little stands with a crowd, four floodlight
 *  masts and 22 pegs in two paints set out 4-4-2 against 4-3-3. Origin = floor centre, long axis x. Returns body, glow (the
 *  floodlight heads) and the glass cover. `pegs` = the two team paints. */
export const MODEL_H=.86;
export function pitchModel(w:number,d:number,pegs:readonly [string,string]=['#e9644f','#5b7fd0'],wood:string=G.walnut):{body:Kit;glow:Kit;glass:Kit}{const b=kb(),g=kb(),gl=kb(),hY=MODEL_H,dk=tone(wood,'#2c2433',.28);
 for(const sx of [-1,1])for(const sz of [-1,1])b.box(.09,hY-.12,.09,wood,sx*(w/2-.08),(hY-.12)/2,sz*(d/2-.08)).cyl(.06,.06,.03,G.brass,sx*(w/2-.08),.015,sz*(d/2-.08),6);
 b.box(w,.16,d,wood,0,hY-.14,0).box(w+.06,.05,d+.06,dk,0,hY-.04,0).box(w+.07,.02,d+.07,G.brass,0,hY-.005,0).box(w*.3,.06,.012,G.brassL,0,hY-.14,d/2+.006);
 const pw=w-.5,pd=d-.42,y=hY+.012,line=(x:number,z:number,lx:number,lz:number)=>b.box(lx,.004,lz,S.white,x,y+.006,z),t=.014;
 b.box(w-.06,.012,d-.06,'#3d7f52',0,hY+.006,0);b.add(new T.PlaneGeometry(pw,pd,10,1).rotateX(-H),(x)=>Math.floor((x+pw/2)/(pw/10))%2?G.baize:G.baizeL,0,y+.002,0);
 line(0,-pd/2,pw,t);line(0,pd/2,pw,t);line(-pw/2,0,t,pd);line(pw/2,0,t,pd);line(0,0,t,pd);
 for(let i=0;i<12;i++){const a=i/12*TAU,r=pd*.14;b.box(r*.54,.004,t,S.white,Math.cos(a)*r,y+.006,Math.sin(a)*r,0,-a+H);}
 for(const s of [-1,1]){const gx=s*pw/2,bx=pd*.24,ax=pd*.09;line(gx-s*bx/2,-pd*.3,bx,t);line(gx-s*bx/2,pd*.3,bx,t);line(gx-s*bx,0,t,pd*.6);line(gx-s*ax/2,-pd*.14,ax,t);line(gx-s*ax/2,pd*.14,ax,t);line(gx-s*ax,0,t,pd*.28);
  b.box(.02,.004,.02,S.white,gx-s*bx*.66,y+.006,0);
  // the goal: posts, crossbar, a net slope
  for(const sz of [-1,1])b.box(.012,.07,.012,S.white,gx,y+.035,sz*pd*.085);b.box(.012,.012,pd*.17+.012,S.white,gx,y+.07,0).box(.05,.006,pd*.17,'#e8eef0',gx+s*.03,y+.04,0,0,0,s*-.9);
  for(const sz of [-1,1])b.box(.006,.05,.006,S.ink,gx,y+.025,sz*pd/2).box(.03,.018,.004,'#f4c542',gx-s*.014,y+.045,sz*pd/2);}
 // two stands along the touchlines: stepped terraces with a seeded crowd, a pitched roof on the far one
 for(const sz of [-1,1]){const z0=sz*(pd/2+.06);for(let k=0;k<3;k++){b.box(pw*.8,.03,.035,k%2?'#cdbfae':'#b9aa98',0,hY+.02+k*.03,z0+sz*k*.035);
   b.add(new T.PlaneGeometry(pw*.76,.04,16,1).rotateX(-.7),(x)=>pick(['#e9644f','#f4c542','#3f9f98','#5b7fd0',S.cream,'#e77fb0'],Math.floor((x+pw*.38)/(pw*.76/16))*7.1+k*3+sz,1),0,hY+.052+k*.03,z0+sz*k*.035);}
  if(sz<0){b.box(pw*.84,.012,.16,G.oxblood,0,hY+.2,z0-.07,.25);for(const sx of [-1,1])b.box(.012,.19,.012,S.ink,sx*pw*.41,hY+.1,z0-.13);}}
 for(const sx of [-1,1])for(const sz of [-1,1]){const x=sx*(w/2-.1),z=sz*(d/2-.09);b.box(.016,.34,.016,S.steelD,x,hY+.17,z).box(.08,.06,.02,S.ink,x,hY+.36,z,0,Math.atan2(-x,-z));g.box(.066,.046,.012,G.lampWarm,x-sx*.012,hY+.36,z-sz*.012,0,Math.atan2(-x,-z));}
 // 22 pegs: 4-4-2 (left, attacking +x) against 4-3-3 (right), keepers on their lines
 const F1=[[-.46,0],[-.32,-.3],[-.34,-.1],[-.34,.1],[-.32,.3],[-.16,-.3],[-.18,-.1],[-.18,.1],[-.16,.3],[-.04,-.1],[-.04,.1]],F2=[[.46,0],[.32,-.3],[.34,-.1],[.34,.1],[.32,.3],[.2,-.18],[.22,0],[.2,.18],[.07,-.28],[.05,0],[.07,.28]];
 [F1,F2].forEach((F,ti)=>F.forEach(([u,v],i)=>{const c=i===0?(ti?'#f4c542':'#8ccf5a'):pegs[ti];b.box(.022,.045,.022,c,u*pw,y+.03,v*pd).box(.018,.016,.018,'#f1c9a5',u*pw,y+.06,v*pd);}));
 b.kit(football(.012),.01*pw,y+.016,.02);
 gl.box(w-.08,.4,d-.08,'#ffffff',0,hY+.21,0);for(const sx of [-1,1])for(const sz of [-1,1])b.box(.02,.4,.02,G.brass,sx*(w/2-.05),hY+.21,sz*(d/2-.05));
 for(const s of [-1,1])b.box(w-.08,.022,.022,G.brass,0,hY+.41,s*(d/2-.05)).box(.022,.022,d-.08,G.brass,s*(w/2-.05),hY+.41,0);
 return {body:b.done(),glow:g.done(),glass:gl.done()};}

// --------------------------------------------------------------------------------------------------------------- print + glow
/** Prints and glow in ONE draw: the print quads plus the unlit glow kit as one geometry on the room's print atlas (the glow's
 *  triangles all sample the atlas's white swatch and carry their paint as the vertex colour; print quads carry white). The mesh
 *  takes a MeshBasicMaterial({map, vertexColors:true, alphaTest}). */
export function printGlowGeometry(prints:readonly ShopPrintQuad[],glow:Kit|null,atlasW:number,atlasH:number,white:ShopRect):T.BufferGeometry|null{
 const pg=printGeometry(prints,atlasW,atlasH),pn=pg?pg.getAttribute('position').count:0,gg=glow?kitGeometry(glow):null,gn=gg?gg.getAttribute('position').count:0;if(!pn&&!gn)return null;
 const pos=new Float32Array((pn+gn)*3),uv=new Float32Array((pn+gn)*2),col=new Float32Array((pn+gn)*3).fill(1);
 if(pg){pos.set(pg.getAttribute('position').array as Float32Array,0);uv.set(pg.getAttribute('uv').array as Float32Array,0);pg.dispose();}
 if(gg){pos.set(gg.getAttribute('position').array as Float32Array,pn*3);col.set(gg.getAttribute('color').array as Float32Array,pn*3);const u=(white.x+white.w/2)/atlasW,v=1-(white.y+white.h/2)/atlasH;for(let i=0;i<gn;i++){uv[(pn+i)*2]=u;uv[(pn+i)*2+1]=v;}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('color',new T.BufferAttribute(col,3));g.computeVertexNormals();return g;}

/** A still mesh for a room's dressing (no matrix updates; `order` = its render order: 1 for the additive light pools). */
export function roomDressMesh(g:T.BufferGeometry,mat:T.Material,name:string,order=0):T.Mesh{const mesh=new T.Mesh(g,mat);mesh.name=name;mesh.matrixAutoUpdate=false;mesh.renderOrder=order;mesh.updateMatrix();return mesh;}

// ------------------------------------------------------------------------------------------------------------------- print atlas
/** The gallery print atlas: 512 x 512, fixed cells; the room supplies wording and paints (GalleryPrintSpec). */
export const GALLERY_PRINT_W=512,GALLERY_PRINT_H=512;
export const GALLERY_PRINT={
 frieze:{x:0,y:0,w:512,h:64},
 portrait:[0,1,2,3].map(i=>({x:i*96,y:64,w:96,h:128})),
 land:[{x:384,y:64,w:128,h:96},{x:0,y:192,w:128,h:96},{x:128,y:192,w:128,h:96},{x:256,y:192,w:128,h:96}],
 tag:{x:384,y:160,w:128,h:32},
 crest:{x:384,y:192,w:96,h:96},white:{x:484,y:196,w:24,h:24},
 scarf:[0,1,2,3].map(i=>({x:(i%2)*256,y:288+Math.floor(i/2)*32,w:256,h:32})),
 label:[0,1,2,3].map(i=>({x:i*128,y:352,w:128,h:64})),
 plan:{x:0,y:416,w:256,h:96},notice:{x:256,y:416,w:128,h:96},small:[{x:384,y:416,w:128,h:48},{x:384,y:464,w:128,h:48}],
} as const;
export type GalleryPrintSpec={ink:string;cream:string;sepia:string;
 /** Team paints for the pictures (shirts, pennants). */
 kits:readonly [string,string,string];
 poster:{title:string;home:string;away:string;lines:readonly string[];bg:string;fg:string;accent:string};
 scarves:readonly {name:string;a:string;b:string}[];labels:readonly {title:string;sub:string;bg:string;fg:string}[];
 plan:{title:string;rows:readonly {name:string;dot:string}[];bg:string;fg:string};notice:{title:string;lines:readonly string[];bg:string;fg:string;accent:string};
 small:readonly {title:string;sub:string;bg:string;fg:string}[];tag:{text:string;bg:string;fg:string};crest:{top:string;bottom:string;bg:string;fg:string;accent:string}};
type C=CanvasRenderingContext2D;
const SANS='"Trebuchet MS","Avenir Next",system-ui,sans-serif';
function fit(c:C,text:string,x:number,y:number,maxW:number,px:number,weight='800'){let s=px;do{c.font=`${weight} ${s}px ${SANS}`;if(c.measureText(text).width<=maxW)break;s-=1;}while(s>6);c.fillText(text,x,y);}
function disc(c:C,x:number,y:number,r:number,fill:string){c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();}
/** A bean (the island's people): an egg body in a shirt with a stripe, a face patch, dot eyes. */
function bean(c:C,x:number,y:number,s:number,shirt:string,stripe:string,skin:string,ink:string,cap=''){c.fillStyle=skin;c.beginPath();c.ellipse(x,y-s*.55,s*.42,s*.5,0,0,TAU);c.fill();c.fillStyle=shirt;c.beginPath();c.ellipse(x,y,s*.5,s*.55,0,0,TAU);c.fill();c.fillStyle=stripe;c.fillRect(x-s*.09,y-s*.5,s*.18,s);
 c.fillStyle=skin;c.beginPath();c.ellipse(x,y-s*.62,s*.4,s*.42,0,0,TAU);c.fill();disc(c,x-s*.14,y-s*.66,s*.05,ink);disc(c,x+s*.14,y-s*.66,s*.05,ink);
 if(cap){c.fillStyle=cap;c.beginPath();c.ellipse(x,y-s*.96,s*.4,s*.16,0,0,TAU);c.fill();c.fillRect(x-s*.1,y-s*.94,s*.56,s*.08);}}
function ballMark(c:C,x:number,y:number,r:number,ink:string,white:string){disc(c,x,y,r,white);c.fillStyle=ink;c.beginPath();for(let i=0;i<5;i++){const a=-H+i*TAU/5;c.lineTo(x+Math.cos(a)*r*.38,y+Math.sin(a)*r*.38);}c.closePath();c.fill();for(let i=0;i<5;i++){const a=-H+i*TAU/5;disc(c,x+Math.cos(a)*r*.92,y+Math.sin(a)*r*.92,r*.22,ink);}c.strokeStyle=ink;c.lineWidth=Math.max(1,r*.09);c.beginPath();c.arc(x,y,r,0,TAU);c.stroke();}
function lacedBall(c:C,x:number,y:number,r:number,paint:string,ink:string,cream:string){disc(c,x,y,r,paint);c.strokeStyle=ink;c.lineWidth=Math.max(1,r*.08);c.beginPath();c.arc(x,y,r,0,TAU);c.stroke();for(const k of [-.5,.5]){c.beginPath();c.ellipse(x+k*r*.9,y,r*.5,r,0,-H,H,k>0);c.stroke();}
 c.strokeStyle=cream;c.lineWidth=Math.max(1,r*.1);for(let i=-1;i<=1;i++){c.beginPath();c.moveTo(x+i*r*.2-r*.07,y-r*.12);c.lineTo(x+i*r*.2+r*.07,y+r*.12);c.stroke();}}
function boot(c:C,x:number,y:number,s:number,fill:string,ink:string,high:boolean){c.fillStyle=fill;c.beginPath();c.moveTo(x-s,y-(high?s*1.1:s*.5));c.lineTo(x-s*.35,y-(high?s*1.1:s*.5));c.lineTo(x-s*.2,y-s*.15);c.lineTo(x+s*.9,y+s*.1);c.lineTo(x+s,y+s*.45);c.lineTo(x-s,y+s*.45);c.closePath();c.fill();c.fillStyle=ink;for(let k=0;k<4;k++)c.fillRect(x-s*.85+k*s*.5,y+s*.45,s*.16,s*.18);}
/** Paint the atlas (browser only). The pictures are wordless and generic: a team photograph of beans, a keeper in a flat cap, a
 *  chalk board of the old 2-3-5 "pyramid", a ground with a pitched-roof stand, a ball in the net, raised scarves and rattles. */
export function paintGalleryPrint(canvas:HTMLCanvasElement,spec:GalleryPrintSpec):HTMLCanvasElement{canvas.width=GALLERY_PRINT_W;canvas.height=GALLERY_PRINT_H;const c=canvas.getContext('2d')!;c.clearRect(0,0,GALLERY_PRINT_W,GALLERY_PRINT_H);c.textAlign='center';c.textBaseline='middle';
 const P=GALLERY_PRINT,{ink,cream,sepia}=spec,[k0,k1,k2]=spec.kits,skin=['#f1c9a5','#c98a5e','#8a5a3c','#e8b48a'];
 // the frieze: how the ball and the boot changed (objects only), between two rules, dotted like a timeline
 {const r=P.frieze;c.fillStyle=cream;c.fillRect(r.x,r.y,r.w,r.h);c.fillStyle=k0;c.fillRect(r.x,r.y+3,r.w,4);c.fillRect(r.x,r.y+r.h-7,r.w,4);c.strokeStyle=sepia;c.lineWidth=2;c.setLineDash([2,7]);c.beginPath();c.moveTo(r.x,r.y+32);c.lineTo(r.x+r.w,r.y+32);c.stroke();c.setLineDash([]);
  const items=[(x:number)=>lacedBall(c,x,r.y+32,17,'#a5673a',ink,cream),(x:number)=>boot(c,x,r.y+32,15,'#7a4a2a',ink,true),(x:number)=>lacedBall(c,x,r.y+32,17,'#c98a55',ink,cream),(x:number)=>boot(c,x,r.y+34,15,'#3a3340',ink,false),(x:number)=>ballMark(c,x,r.y+32,17,ink,'#fbf7ee'),(x:number)=>boot(c,x,r.y+34,15,k1,ink,false),
   (x:number)=>{c.fillStyle=k2;c.beginPath();c.roundRect(x-16,r.y+24,24,16,6);c.fill();c.fillRect(x+6,r.y+27,14,8);c.strokeStyle=ink;c.lineWidth=2;c.beginPath();c.arc(x-18,r.y+32,5,0,TAU);c.stroke();},(x:number)=>ballMark(c,x,r.y+32,17,k0,'#fbf7ee')];
  items.forEach((f,i)=>{const x=r.x+32+i*64;disc(c,x,r.y+32,24,cream);f(x);});}
 // portraits: team photograph, keeper in a cap, the cup-final poster, the 2-3-5 chalk board
 {const r=P.portrait[0];c.fillStyle='#e9d6b0';c.fillRect(r.x,r.y,r.w,r.h);c.fillStyle='#cdb78c';c.fillRect(r.x,r.y+r.h*.62,r.w,r.h*.38);c.fillStyle='#b99f72';c.fillRect(r.x,r.y+18,r.w,10);
  for(let i=0;i<4;i++)bean(c,r.x+15+i*22,r.y+62,17,i%2?k0:k1,cream,skin[i%4],ink);for(let i=0;i<3;i++)bean(c,r.x+26+i*22,r.y+96,18,i===1?k2:i?k1:k0,cream,skin[(i+2)%4],ink,i===1?ink:'');lacedBall(c,r.x+48,r.y+116,8,'#a5673a',ink,cream);}
 {const r=P.portrait[1];c.fillStyle='#dfe9dc';c.fillRect(r.x,r.y,r.w,r.h);c.strokeStyle='#b7c6b6';c.lineWidth=1;for(let i=0;i<10;i++){c.beginPath();c.moveTo(r.x+i*10,r.y);c.lineTo(r.x+i*10+18,r.y+r.h);c.stroke();c.beginPath();c.moveTo(r.x,r.y+i*14);c.lineTo(r.x+r.w,r.y+i*14+6);c.stroke();}
  c.fillStyle=cream;c.fillRect(r.x,r.y,7,r.h);c.fillRect(r.x,r.y,r.w,7);bean(c,r.x+50,r.y+84,44,k2,k2,skin[1],ink,'#75624a');for(const s of [-1,1]){c.fillStyle='#c98a55';c.beginPath();c.roundRect(r.x+50+s*30-9,r.y+70,18,22,5);c.fill();}lacedBall(c,r.x+50,r.y+100,13,'#a5673a',ink,cream);}
 {const r=P.portrait[2],p=spec.poster,cx=r.x+r.w/2;c.fillStyle=p.bg;c.fillRect(r.x,r.y,r.w,r.h);c.strokeStyle=p.fg;c.lineWidth=2;c.strokeRect(r.x+4,r.y+4,r.w-8,r.h-8);c.fillStyle=p.accent;c.fillRect(r.x+8,r.y+8,r.w-16,22);c.fillStyle=p.bg;fit(c,p.title,cx,r.y+20,r.w-22,16);
  c.fillStyle=p.fg;fit(c,p.home,cx,r.y+44,r.w-14,13);fit(c,'v',cx,r.y+57,20,10,'700');fit(c,p.away,cx,r.y+70,r.w-14,13);lacedBall(c,cx,r.y+90,9,'#a5673a',ink,cream);c.fillStyle=p.fg;p.lines.slice(0,2).forEach((l,k)=>fit(c,l,cx,r.y+108+k*10,r.w-14,9,'700'));}
 {const r=P.portrait[3],cx=r.x+r.w/2;c.fillStyle='#2e3b36';c.fillRect(r.x,r.y,r.w,r.h);c.strokeStyle='#f6efe0';c.lineWidth=1.5;c.strokeRect(r.x+7,r.y+7,r.w-14,r.h-14);c.beginPath();c.moveTo(r.x+7,r.y+64);c.lineTo(r.x+r.w-7,r.y+64);c.stroke();c.beginPath();c.arc(cx,r.y+64,11,0,TAU);c.stroke();c.strokeRect(cx-20,r.y+r.h-25,40,18);
  const rows:[number,number][]=[[1,112],[2,98],[3,82],[5,62]];for(const [n,y] of rows)for(let i=0;i<n;i++)disc(c,cx+(i-(n-1)/2)*(n===5?16:n===3?24:26),r.y+y,4.5,n===1?'#f4c542':'#f6efe0');c.strokeStyle='#f4c542';c.lineWidth=1.5;c.setLineDash([3,3]);c.beginPath();c.moveTo(cx,r.y+56);c.lineTo(cx+18,r.y+26);c.stroke();c.setLineDash([]);disc(c,cx+19,r.y+23,3.5,'#f4c542');}
 // landscapes: the ground, the ball in the net, scarves and rattles up, a sunny training pitch
 {const r=P.land[0];c.fillStyle='#f3dcb8';c.fillRect(r.x,r.y,r.w,r.h);disc(c,r.x+98,r.y+22,11,'#f7b267');c.fillStyle='#8f2f3a';c.beginPath();c.moveTo(r.x+10,r.y+34);c.lineTo(r.x+70,r.y+22);c.lineTo(r.x+118,r.y+34);c.closePath();c.fill();c.fillStyle='#cdbfae';c.fillRect(r.x+14,r.y+34,100,30);
  for(let j=0;j<3;j++)for(let i=0;i<16;i++)disc(c,r.x+19+i*6,r.y+41+j*8,2.4,[k0,k1,k2,cream][Math.floor(rnd(i*3.1,j)*4)]);c.fillStyle='#63b06a';c.fillRect(r.x,r.y+64,r.w,32);c.fillStyle='#4f9d5a';for(let i=0;i<4;i++)c.fillRect(r.x+i*32,r.y+64,16,32);c.strokeStyle=cream;c.lineWidth=1.5;c.strokeRect(r.x+44,r.y+70,40,30);c.fillStyle=ink;c.fillRect(r.x+68,r.y+10,2,14);c.fillStyle=k1;c.fillRect(r.x+70,r.y+10,12,7);}
 {const r=P.land[1];c.fillStyle='#bfe0ea';c.fillRect(r.x,r.y,r.w,r.h);c.fillStyle='#63b06a';c.fillRect(r.x,r.y+70,r.w,26);c.strokeStyle='#ffffff';c.lineWidth=1;for(let i=0;i<12;i++){c.beginPath();c.moveTo(r.x+18+i*8,r.y+16);c.lineTo(r.x+14+i*9,r.y+72);c.stroke();}for(let j=0;j<6;j++){c.beginPath();c.moveTo(r.x+16,r.y+18+j*9);c.lineTo(r.x+112,r.y+18+j*9);c.stroke();}
  c.strokeStyle=cream;c.lineWidth=5;c.beginPath();c.moveTo(r.x+14,r.y+74);c.lineTo(r.x+14,r.y+14);c.lineTo(r.x+114,r.y+14);c.lineTo(r.x+114,r.y+74);c.stroke();lacedBall(c,r.x+84,r.y+36,10,'#a5673a',ink,cream);c.strokeStyle=ink;c.lineWidth=1.5;for(const a of [.5,1,1.5]){c.beginPath();c.arc(r.x+84,r.y+36,13+a*4,2.2,3.6);c.stroke();}}
 {const r=P.land[2];c.fillStyle=k0;c.fillRect(r.x,r.y,r.w,r.h);c.fillStyle='#00000022';c.fillRect(r.x,r.y+60,r.w,36);for(let i=0;i<6;i++){const x=r.x+12+i*21;bean(c,x,r.y+84,17,i%2?k1:k2,cream,skin[i%4],ink);c.strokeStyle=skin[i%4];c.lineWidth=4;c.beginPath();c.moveTo(x-6,r.y+74);c.lineTo(x-9,r.y+50);c.moveTo(x+6,r.y+74);c.lineTo(x+9,r.y+50);c.stroke();
   if(i%2){c.fillStyle=k1;c.fillRect(x-13,r.y+40,26,8);c.fillStyle=cream;c.fillRect(x-5,r.y+40,4,8);c.fillRect(x+3,r.y+40,4,8);}else{c.fillStyle='#c9995e';c.fillRect(x+5,r.y+34,14,10);c.fillRect(x+8,r.y+44,3,10);}}
  for(let i=0;i<9;i++){c.fillStyle=[cream,k1,k2][i%3];c.fillRect(r.x+8+i*13+rnd(i,2)*5,r.y+8+rnd(i,3)*22,4,4);}}
 {const r=P.land[3];c.fillStyle='#fde9b8';c.fillRect(r.x,r.y,r.w,r.h);disc(c,r.x+24,r.y+24,13,'#f7b267');c.fillStyle='#8cc79a';c.beginPath();c.moveTo(r.x,r.y+56);c.quadraticCurveTo(r.x+64,r.y+34,r.x+128,r.y+56);c.lineTo(r.x+128,r.y+96);c.lineTo(r.x,r.y+96);c.closePath();c.fill();c.fillStyle='#63b06a';c.fillRect(r.x,r.y+66,r.w,30);
  for(let i=0;i<5;i++){c.fillStyle='#f08a3c';c.beginPath();c.moveTo(r.x+22+i*20,r.y+70);c.lineTo(r.x+27+i*20,r.y+84);c.lineTo(r.x+17+i*20,r.y+84);c.closePath();c.fill();}bean(c,r.x+104,r.y+72,16,k1,cream,skin[2],ink);ballMark(c,r.x+86,r.y+84,5,ink,'#fbf7ee');}
 {const r=P.tag,t=spec.tag;c.fillStyle=t.bg;c.fillRect(r.x,r.y,r.w,r.h);c.fillStyle=t.fg;fit(c,t.text,r.x+r.w/2,r.y+17,r.w-12,17);}
 {const r=P.crest,m=spec.crest,cx=r.x+48,cy=r.y+48;disc(c,cx,cy,46,m.bg);c.strokeStyle=m.accent;c.lineWidth=4;c.beginPath();c.arc(cx,cy,40,0,TAU);c.stroke();lacedBall(c,cx,cy,15,'#a5673a',ink,cream);c.fillStyle=m.fg;fit(c,m.top,cx,cy-26,58,11);fit(c,m.bottom,cx,cy+28,58,10,'700');}
 {const r=P.white;c.fillStyle='#ffffff';c.fillRect(r.x-3,r.y-3,r.w+6,r.h+6);}
 spec.scarves.slice(0,4).forEach((s,i)=>{const r=P.scarf[i];c.fillStyle=s.a;c.fillRect(r.x,r.y,r.w,r.h);c.fillStyle=s.b;c.fillRect(r.x,r.y+3,r.w,3);c.fillRect(r.x,r.y+r.h-6,r.w,3);fit(c,s.name,r.x+r.w/2,r.y+17,r.w-22,19);});
 spec.labels.slice(0,4).forEach((l,i)=>{const r=P.label[i];c.fillStyle=l.bg;c.fillRect(r.x,r.y,r.w,r.h);c.strokeStyle=l.fg;c.lineWidth=2;c.strokeRect(r.x+3,r.y+3,r.w-6,r.h-6);c.fillStyle=l.fg;fit(c,l.title,r.x+r.w/2,r.y+24,r.w-14,19);fit(c,l.sub,r.x+r.w/2,r.y+45,r.w-14,11,'700');});
 {const r=P.plan,p=spec.plan;c.fillStyle=p.bg;c.fillRect(r.x,r.y,r.w,r.h);c.strokeStyle=p.fg;c.lineWidth=2;c.strokeRect(r.x+3,r.y+3,r.w-6,r.h-6);c.fillStyle=p.fg;fit(c,p.title,r.x+r.w/2,r.y+16,r.w-20,15);c.textAlign='left';
  p.rows.slice(0,8).forEach((g,k)=>{const x=r.x+14+(k%2)*122,y=r.y+36+Math.floor(k/2)*15;disc(c,x,y,4,g.dot);c.fillStyle=p.fg;fit(c,g.name,x+9,y+1,104,11,'700');});c.textAlign='center';}
 {const r=P.notice,n=spec.notice;c.fillStyle=n.bg;c.fillRect(r.x,r.y,r.w,r.h);c.fillStyle=n.accent;c.fillRect(r.x,r.y,r.w,24);c.fillStyle=n.bg;fit(c,n.title,r.x+r.w/2,r.y+13,r.w-12,15);c.fillStyle=n.fg;n.lines.slice(0,4).forEach((l,k)=>fit(c,l,r.x+r.w/2,r.y+40+k*15,r.w-12,12,'700'));}
 spec.small.slice(0,2).forEach((l,i)=>{const r=P.small[i];c.fillStyle=l.bg;c.fillRect(r.x,r.y,r.w,r.h);c.strokeStyle=l.fg;c.lineWidth=2;c.strokeRect(r.x+3,r.y+3,r.w-6,r.h-6);c.fillStyle=l.fg;fit(c,l.title,r.x+r.w/2,r.y+18,r.w-12,16);fit(c,l.sub,r.x+r.w/2,r.y+35,r.w-12,10,'700');});
 return canvas;}
export const galleryPrintCells=():ShopRect[]=>{const P=GALLERY_PRINT;return [P.frieze,...P.portrait,...P.land,P.tag,P.crest,P.white,...P.scarf,...P.label,P.plan,P.notice,...P.small];};
