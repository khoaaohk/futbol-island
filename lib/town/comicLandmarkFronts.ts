// Comic look: designed exteriors for the five landmarks whose own code builds their front (Nov 28, last building fronts; owner: "the
// Konbini's front does not match the rest of the island"). Their builders keep the glazing, doors, signs, machines, colliders and
// enter triggers; this draws the kit's depth round them (frames with reveals, sills, risers, awnings, pilasters, cornices, false
// fronts, roof edges) in the wall dress's paint (one wall tone + one accent + neutrals), into the wall dress's layers: 0 draw calls.
// Coordinates: the building's own frame (footprint centred on 0, 0; walls from y 0; front = +z), as comicFacadesDress.ts comicWalls.
// Old pieces this replaces are skipped by their builders under `landmarkFrontOn(label)` (world.ts, coralCayWorld.ts, kitShopExterior.ts,
// museumExterior.ts). Depths avoid the builders' own faces (no coplanar pairs: tests/comic-facades.cjs checks the kit's own layers).
import {COMIC_PAINT} from './comicProps';
import {Fac,awning,windowPiece,type FacadePaint,step} from './comicFacades';

const K=COMIC_PAINT;
export type LandmarkFront='konbini'|'cayKonbini'|'kitShop'|'museum'|'knockout';
/** A banner (cloth in the wind): its own piece so it carries its own swing. Local frame; `top` = the hoist height. */
export type FrontBanner={f:Fac;top:number;drop:number};

/** A window bay of a shop front: riser, sill, two jambs and a head round glazing the builder draws (x0..x1, y0..y1). */
function shopBay(f:Fac,x0:number,x1:number,y0:number,y1:number,P:FacadePaint,riser:string,deep=.27){
 f.L('mid').bx(x0-.04,x1+.04,.04,y0-.1,0,.19,riser,{nb:true})           // stall riser
  .bx(x0-.14,x1+.14,y0-.1,y0+.01,0,.36,P.trim,{nb:true})                 // sill
  .bx(x0-.13,x0,y0+.01,y1,0,deep,P.accent,{nb:true,nt:true}).bx(x1,x1+.13,y0+.01,y1,0,deep,P.accent,{nb:true,nt:true})
  .bx(x0-.18,x1+.18,y1,y1+.14,0,deep+.03,P.accent);                     // head
 f.L('fine').bx(x0-.2,x1+.2,y1+.14,y1+.19,0,deep+.07,P.trim,{nb:true});}  // drip moulding
/** A door surround: jambs and a head (the builder's leaves stay). */
function doorCase(f:Fac,x:number,half:number,top:number,P:FacadePaint){
 f.L('mid').bx(x-half-.13,x-half,.02,top,0,.33,P.accent,{nb:true,nt:true}).bx(x+half,x+half+.13,.02,top,0,.33,P.accent,{nb:true,nt:true}).bx(x-half-.2,x+half+.2,top,top+.16,0,.36,P.accent);}
/** A thin false front standing on the roof's front edge: a panel with an arched / gabled top, coping and an emblem. */
function falseFront(f:Fac,x:number,half:number,y0:number,y1:number,rise:number,z0:number,z1:number,col:string,cap:string,emblem:string,gable=false){
 f.L('mid').bx(x-half,x+half,y0,y1,z0,z1,col,{nt:true,back:true});
 if(gable){f.t3([x-half,y1,z1],[x+half,y1,z1],[x,y1+rise,z1],col).t3([x-half,y1,z0],[x,y1+rise,z0],[x+half,y1,z0],col);
  for(const s of [-1,1])f.beam([x+s*(half+.08),y1-.06,(z0+z1)/2],[x,y1+rise+.08,(z0+z1)/2],.12,cap);}
 else{f.fan(x,y1,z1,half,12,col,0,Math.PI,rise).fan(x,y1,z0,half,12,col,Math.PI,0,rise);
  for(let i=0;i<12;i++){const a=i/12*Math.PI,b=(i+1)/12*Math.PI;f.beam([x+Math.cos(a)*(half+.05),y1+Math.sin(a)*(rise+.05),(z0+z1)/2],[x+Math.cos(b)*(half+.05),y1+Math.sin(b)*(rise+.05),(z0+z1)/2],.11,cap);}}
 const cy=y1+rise*.35;f.fan(x,cy,z1+.02,.42,12,emblem).fan(x,cy,z1+.035,.3,12,K.white).fan(x,cy,z1+.045,.17,8,emblem);}
/** A run of slim pilasters (base, shaft, capital) on a wall. */
function pilasters(f:Fac,xs:readonly number[],y0:number,y1:number,P:FacadePaint,w=.46,out=.2){
 for(const x of xs){f.L('mid').bx(x-w/2-.05,x+w/2+.05,y0,y0+.3,0,out+.06,P.trim,{nb:true}).bx(x-w/2,x+w/2,y0+.3,y1-.26,0,out,P.wall,{nb:true,nt:true}).bx(x-w/2-.07,x+w/2+.07,y1-.26,y1,0,out+.08,P.trim);
  f.L('fine').bx(x-.035,x+.035,y0+.45,y1-.4,0,out+.02,step(P.wall,-.08),{nb:true,nt:true});}}
/** Plinth band and a cornice on the listed walls (closing the box at its foot and its eave). */
function band(f:Fac,side:'front'|'right'|'left'|'back',w:number,d:number,y0:number,y1:number,out:number,col:string,from?:number,to?:number){
 const run=side==='front'||side==='back'?w:d;f.face(side,0,0,w,d,0,.012);f.L('mid').bx(from??-run/2-.02,to??run/2+.02,y0,y1,0,out,col);}

/** Draw a landmark's front (and its roof edge) into `f` (the wall dress's pen). Returns banners to place as cloth. */
export function landmarkFront(f:Fac,kind:LandmarkFront,P:FacadePaint,o:{w:number;d:number;h:number}):FrontBanner[]{
 const {w,d,h}=o,banners:FrontBanner[]=[];
 if(kind==='konbini'||kind==='cayKonbini'){const cay=kind==='cayKonbini',wins=cay?[-3.4,2.8]:[-3.5,2.8],ww=cay?2.4:2.5,y0=.7,y1=cay?2.8:2.9,door=-.55;
  f.face('front',0,0,w,d,0,.012);
  for(const wx of wins)shopBay(f,wx-ww/2,wx+ww/2,y0,y1,P,cay?K.wood:P.sign);
  doorCase(f,door,1.0,y1+.12,P);
  // the shop's awning: one striped sheet (main: the length of the front under the fascia; the beach cousin: scalloped, one per window)
  if(cay)for(const wx of wins)awning(f,wx-ww/2-.18,wx+ww/2+.18,3.12,.95,.34,6,P.awn[0],P.awn[1],'scallop',false);
  else awning(f,-w/2+.1,w/2-.1,3.43,1.3,.42,14,P.awn[0],P.awn[1],'slope',true);
  // a false front over the fascia: the shop's round "しま" mark (main) / a timber gable with a shell disc (the beach shack)
  const roofTop=cay?4.52:4.72,slab=.3;
  falseFront(f,-.3,cay?2.3:2.2,roofTop-.12,roofTop+.62,cay?.82:.62,slab-.22,slab+.06,cay?K.woodL:P.wall,cay?K.woodD:P.accent,P.accent,cay);
  // plinth on the three plain walls; corner downpipes on the front
  for(const s of ['left','right','back'] as const)band(f,s,w,d,.02,.42,.07,P.base);
  if(cay){f.face('front',0,0,w,d,0,.012);for(const s of [-1,1])f.L('mid').bx(s*(w/2-.08)-.11,s*(w/2-.08)+.11,0,3.02,1.16,1.36,K.wood,{nb:true});}// timber posts carrying the canopy edge
 }
 if(kind==='kitShop'){// the upper storey over the recessed shop floor: framed windows between pilasters, a cornice under the slab
  f.face('front',0,0,w,d,0,.012);const xs=[-16.1,-12.9,-9.7,-6.5,6.5,9.7,12.9,16.1];
  for(const [i,x] of xs.entries())windowPiece(f,'sash+hood',x,5.82,1.36,1.5,P,701+i*13.7);
  pilasters(f,[-17.75,-14.5,-11.3,-8.1,-4.9,4.9,8.1,11.3,14.5],5.36,7.58,P,.42,.16);
  f.L('mid').bx(-w/2-.02,17.28,7.58,7.8,0,.24,P.trim);for(const s of ['left','right','back'] as const)band(f,s,w,d,7.58,7.8,.2,P.trim);
  for(const s of ['left','right','back'] as const)band(f,s,w,d,.38,.62,.06,P.base);}
 if(kind==='museum'){// a civic front: entablature, pilasters, arched windows under the name, steps to the portal, two banners
  f.face('front',0,0,w,d,0,.012);
  f.L('mid').bx(-w/2-.02,7.76,4.42,4.94,0,.24,P.trim).bx(13.44,w/2+.02,4.42,4.94,0,.24,P.trim);
  f.L('fine').bx(-w/2,7.74,4.36,4.42,0,.17,step(P.trim,-.1),{nb:true}).bx(13.46,w/2,4.36,4.42,0,.17,step(P.trim,-.1),{nb:true});
  pilasters(f,[-14.72,-12.95,-4.6,14.6],.36,4.42,P,.5,.22);
  for(const [i,x] of [-3.1,.4,3.1,5.8].entries()){windowPiece(f,'arch',x,.85,1.2,1.35,P,511+i*7.1);f.L('mid').bx(x-.78,x+.78,.66,.8,0,.3,P.trim,{nb:true});}
  // two shallow treads before the portal (door at x -7.8): low enough to walk over
  f.L('mid').bx(-10.9,-4.7,0,.08,.6,1.38,P.base,{nb:true,top:step(P.base,.06)}).bx(-10.5,-5.1,.08,.15,.6,.98,P.base,{nb:true,top:step(P.base,.06)});
  for(const s of ['left','right','back'] as const)band(f,s,w,d,4.42,4.86,.2,P.trim);
  // banners on iron arms either side of the name: cloth, hung from the arm (pinned at the top)
  for(const x of [-2.05,14.05]){f.face('front',0,0,w,d,0,.012);f.L('fine').beam([x,4.25,0],[x,4.25,.62],.035,P.rail).beam([x,3.7,0],[x,4.25,.5],.025,P.rail);
   const b=new Fac();b.face('front',0,0,w,d,0,.012);b.L('mid');const t=4.18,dr=2.1,bx0=x-.36,bx1=x+.36,z=.56;
   b.q2([bx0,t-dr+.18,z],[bx1,t-dr+.18,z],[bx1,t,z],[bx0,t,z],P.accent).t2([bx0,t-dr+.18,z],[x,t-dr,z],[bx1,t-dr+.18,z],P.accent)
    .q2([bx0,t-.62,z+.006],[bx1,t-.62,z+.006],[bx1,t-.5,z+.006],[bx0,t-.5,z+.006],K.white).q2([bx0,t-1.42,z+.006],[bx1,t-1.42,z+.006],[bx1,t-1.3,z+.006],[bx0,t-1.3,z+.006],K.white);
   b.fan(x,t-.96,z+.01,.2,8,K.white);banners.push({f:b,top:t,drop:dr});}}
 if(kind==='knockout'){// the arena's edge: a band of pitch-side boards round all four walls under the roof, a coping, a plinth
  for(const s of ['front','right','left','back'] as const){const run=s==='front'||s==='back'?w:d;f.face(s,0,0,w,d,0,.012);
   const n=Math.round(run/2.4);for(let i=0;i<n;i++){const a=-run/2+i*run/n,b=a+run/n;f.L('mid').bx(a+.03,b-.03,h-.95,h-.42,0,.1,i%2?K.white:P.accent,{nb:true,nt:true});}
   f.L('mid').bx(-run/2-.02,run/2+.02,h-.42,h-.2,0,.2,P.trim).bx(-run/2-.02,run/2+.02,h-1.05,h-.95,0,.16,P.trim);
   band(f,s,w,d,.02,.5,.14,P.base);}}
 return banners;}
