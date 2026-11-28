import * as T from 'three';
import {KitBuilder,rnd,type Kit} from './comicProps';
import {floorQuad,type ShopRect} from './comicShopInterior';
/**
 * Arcade interior kit for the comic look (`?look=comic`, Nov 28 2026; first room: the Arcade, lib/arcade/arcadeComicDress.ts).
 * A sibling of the shop and gallery kits with the same API: every piece is a `Kit` (one merged geometry + a tint per vertex), a
 * room collects them with a `ShopDresser` into the same four meshes (`body` lit, `glow` unlit, `pool` additive, plus print quads on
 * ONE atlas), so a dressed room costs four draws and one texture whatever is in it.
 * The lesson of the dollhouse camera (orthographic, looking down the room): the FLOOR is most of the picture, then the tops and
 * fronts of things, then the back wall. Side walls are edge-on and never seen. So the richness here is paint: a carpet with our own
 * football-meets-arcade motif and worn lanes, a painted back wall, a marquee and a kick-panel print per machine, a different thing
 * on every cabinet roof. A cabinet is ~250 triangles (the shipped one: 25 rounded boxes, ~7,500).
 * Palette: the arcade games' Breakaway comic print (sun, red, teal, paper, ink) on a plum room.
 */
export const ARCADE_PAINT={ink:'#241a3a',wall:'#4b3b8f',wallD:'#3b2d76',dado:'#2e2462',skirt:'#1e1740',carpet:'#2b2968',carpetB:'#353282',worn:'#5a5890',
 sun:'#ffc83a',red:'#f0452e',teal:'#19b5a5',paper:'#fff3d6',pink:'#ff65c8',cyan:'#60e9f2',violet:'#b991ff',steel:'#8c93b8',steelD:'#565c86',wood:'#8a5fa0'} as const;
const A=ARCADE_PAINT,kb=()=>new KitBuilder(),H=Math.PI/2;
const _a=new T.Color(),_b=new T.Color();
/** Mix two paints (in sRGB, as paint mixes on a wall). */
export function mixPaint(a:string,b:string,t:number):string{_a.set(a);_b.set(b);return '#'+_a.lerp(_b,Math.max(0,Math.min(1,t))).getHexString();}
/** A paint scaled toward black (the additive pools by time of day). */
export function dimPaint(a:string,k:number):string{return '#'+_a.set(a).multiplyScalar(k).getHexString();}

// ------------------------------------------------------------------------------------------------------------------------ carpet
export type CarpetLane=readonly (readonly [number,number])[];
/** How worn the carpet is at a point: 1 on a lane's centre line, 0 from `half` metres away. */
export function carpetWear(x:number,z:number,lanes:readonly CarpetLane[],half=1.15):number{let best=Infinity;
 for(const l of lanes)for(let i=0;i<l.length-1;i++){const ax=l[i][0],az=l[i][1],dx=l[i+1][0]-ax,dz=l[i+1][1]-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/Math.max(1e-6,dx*dx+dz*dz)));best=Math.min(best,Math.hypot(x-ax-dx*t,z-az-dz*t));}
 return Math.max(0,1-best/half);}
export const CARPET_MOTIFS=['ball','dpad','zig','flag','arc'] as const;
/** The room's carpet: ONE flat field (no steps, so the ink draws no grid). A two-tone 2 m check, on every tile one motif of our own
 *  (a football patch, a d-pad cross, a zigzag, a corner flag, a corner arc) and two confetti flecks, never the same motif twice in
 *  a row; worn lanes (two nested faded strips) where everybody walks, and the motifs fade and go threadbare on them. */
/** A flat mark on the floor (two triangles, facing up). */
function flat(b:KitBuilder,w:number,d:number,c:string,x:number,y:number,z:number,rx=0,yaw=0){return b.add(new T.PlaneGeometry(w,d).rotateX(-H),c,x,y,z,rx,yaw);}
export function arcadeCarpet(w:number,d:number,o:{base?:string;alt?:string;worn?:string;lanes?:readonly CarpetLane[];seed?:number;tile?:number;clear?:(x:number,z:number)=>boolean}={}):Kit{
 const b=kb(),base=o.base??A.carpet,alt=o.alt??A.carpetB,worn=o.worn??A.worn,lanes=o.lanes??[],seed=o.seed??5,t=o.tile??2,nx=Math.round(w/t),nz=Math.round(d/t);
 floorQuad(b,[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]],0,base);
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)if((i+j)%2){const x=-w/2+i*t,z=-d/2+j*t;floorQuad(b,[[x+.02,z+.02],[x+t-.02,z+.02],[x+t-.02,z+t-.02],[x+.02,z+t-.02]],.002,alt);}
 // worn lanes: short overlapping pieces of uneven width (a ragged edge, not a painted road), a faint wide one under a paler narrow one
 lanes.forEach((l,li)=>{for(let i=0;i<l.length-1;i++){const ax=l[i][0],az=l[i][1],dx=l[i+1][0]-ax,dz=l[i+1][1]-az,len=Math.hypot(dx,dz)||1,ex=dx/len,ez=dz/len,px=-ez,pz=ex,n=Math.max(1,Math.ceil(len/1.15));
  for(let k=0;k<n;k++){const s=seed+li*91+i*17+k*7,u0=k/n*len-.3,u1=(k+1)/n*len+.3;for(const [hw,m,y,q] of [[.92,.12,.004,1],[.5,.24,.005,2]] as const){const w0=hw*(.72+rnd(s,q)*.5),w1=hw*(.72+rnd(s,q+2)*.5),o=(rnd(s,q+4)-.5)*.3;
    floorQuad(b,[[ax+ex*u0+px*(o+w0),az+ez*u0+pz*(o+w0)],[ax+ex*u1+px*(o+w1),az+ez*u1+pz*(o+w1)],[ax+ex*u1+px*(o-w0),az+ez*u1+pz*(o-w0)],[ax+ex*u0+px*(o-w1),az+ez*u0+pz*(o-w1)]],y,mixPaint(base,worn,m));}}}});
 const paints=[A.pink,A.teal,A.sun,A.violet,A.cyan,A.red];let last=-1;
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const s=seed+i*31+j*57,cx=-w/2+(i+.5)*t+(rnd(s,1)-.5)*.5,cz=-d/2+(j+.5)*t+(rnd(s,2)-.5)*.5;if(o.clear&&!o.clear(cx,cz))continue;
  const wear=carpetWear(cx,cz,lanes);if(wear>.55&&rnd(s,3)<wear)continue;// threadbare
  let kind=Math.floor(rnd(s,4)*5);if(kind===last)kind=(kind+1)%5;last=kind;const under=mixPaint(base,worn,.5),tone=(c:string)=>mixPaint(mixPaint(c,base,.3),under,wear*.8),c=tone(paints[Math.floor(rnd(s,5)*paints.length)]),yaw=Math.floor(rnd(s,6)*4)*H+(rnd(s,7)-.5)*.5,y=.008;
  if(kind===0){b.add(new T.CircleGeometry(.36,6).rotateX(-H),tone(A.paper),cx,y,cz,0,yaw).add(new T.CircleGeometry(.15,5).rotateX(-H),tone(A.ink),cx,y+.002,cz,0,yaw);}
  else if(kind===1){flat(b,.62,.2,c,cx,y,cz,0,yaw);flat(b,.2,.62,c,cx,y,cz,0,yaw);}
  else if(kind===2){for(let k=0;k<3;k++)flat(b,.36,.1,c,cx+Math.cos(yaw)*(k-1)*.27,y,cz-Math.sin(yaw)*(k-1)*.27,0,yaw+(k%2?.7:-.7));}
  else if(kind===3){flat(b,.06,.62,tone(A.paper),cx,y,cz,0,yaw).add(new T.CircleGeometry(.24,3).rotateX(-H),c,cx+Math.sin(yaw)*.2+Math.cos(yaw)*.14,y,cz+Math.cos(yaw)*.2-Math.sin(yaw)*.14,0,yaw);}
  else b.add(new T.RingGeometry(.4,.5,5,1,0,H).rotateX(-H),c,cx-.2,y,cz+.2,0,yaw);
  for(let k=0;k<2;k++){const fx=cx+(rnd(s,10+k)-.5)*1.5,fz=cz+(rnd(s,12+k)-.5)*1.5;if(Math.hypot(fx-cx,fz-cz)>.55)flat(b,.2,.06,tone(paints[(i+j+k*3)%paints.length]),fx,y,fz,0,rnd(s,14+k)*3);}}
 return b.done();}
/** A painted floor arrow (a chevron pair pointing along `yaw`: 0 = toward -z, into the room). */
export function floorChevron(c:string,s=1):Kit{const b=kb();for(const k of [0,1])for(const side of [-1,1])flat(b,.5*s,.13*s,c,side*.16*s,.009,k*.34*s,0,side*-.7);return b.done();}

// ---------------------------------------------------------------------------------------------------------------------- cabinets
export const CABINET={w:1.9,d:1.35,h:3.1,screenY:1.98,screenZ:.735,marqueeY:2.8,marqueeZ:.895,marqueeW:1.6,marqueeH:.4,kickY:.52,kickZ:.742,kickS:.62} as const;
/** Side-panel profiles in (z, y): four silhouettes inside the same 1.9 x 1.35 x 3.1 envelope (the glow outline and the colliders are
 *  the room's and do not change). */
const PROFILES:readonly (readonly [number,number])[][]=[
 [[-.62,0],[.72,0],[.72,1.18],[1.3,1.24],[1.3,1.42],[.74,1.5],[.62,2.5],[.9,2.56],[.9,3.08],[-.62,3.08]],
 [[-.62,0],[.72,0],[.72,1.15],[1.25,1.2],[1.25,1.4],[.76,1.46],[.5,2.52],[.9,2.52],[.9,3.02],[-.3,3.08],[-.62,2.8]],
 [[-.62,0],[.8,0],[.8,.5],[.72,.6],[.72,1.2],[1.32,1.28],[1.32,1.44],[.76,1.5],[.76,2.5],[.92,2.5],[.92,3.08],[-.62,3.08]],
 [[-.62,0],[.72,0],[.72,1.1],[1.28,1.3],[1.2,1.45],[.74,1.5],[.66,2.4],[.92,2.62],[.84,3.08],[-.62,3.08]]];
export const CABINET_STYLES=PROFILES.length;
export type CabinetControls='stick'|'ball'|'dome'|'twin';
export type CabinetTopper='ball'|'cup'|'cones'|'pennant'|'beacon'|'boot'|'star'|'none';
export type CabinetSpec={style:number;body:string;side:string;trim:string;deck:string;bezel?:string;controls:CabinetControls;topper:CabinetTopper;crest:'flat'|'peak'|'arch'|'ears';seed:number};
function sidePanel(profile:readonly (readonly [number,number])[],thick:number):T.BufferGeometry{const s=new T.Shape();profile.forEach(([z,y],i)=>i?s.lineTo(z,y):s.moveTo(z,y));
 return new T.ExtrudeGeometry(s,{depth:thick,bevelEnabled:false,steps:1}).rotateY(-H);}// shape x -> world z, extrusion -> world -x
const ICO=(()=>{const p=new T.IcosahedronGeometry(1,0).getAttribute('position'),v:number[][]=[];for(let i=0;i<p.count;i++){const q=[p.getX(i),p.getY(i),p.getZ(i)];if(!v.some(w=>Math.hypot(w[0]-q[0],w[1]-q[1],w[2]-q[2])<.01))v.push(q);}return v;})();
/** A football's paint on a once-split icosahedron: the five triangles round each of the twelve corners are the dark patches. */
const ballPaint=(x:number,y:number,z:number)=>{const l=Math.hypot(x,y,z)||1;for(const v of ICO)if((x*v[0]+y*v[1]+z*v[2])/l>.86)return A.ink;return A.paper;};
/** A flat painted football for a wall (a disc, a centre patch, five edge patches). Faces +z. */
export function wallBall(r:number):Kit{const b=kb();b.add(new T.CircleGeometry(r*1.08,14),A.ink,0,0,0).add(new T.CircleGeometry(r,14),A.paper,0,0,.004).add(new T.CircleGeometry(r*.38,5).rotateZ(H),A.ink,0,0,.008);
 for(let i=0;i<5;i++){const a=H+i*Math.PI*.4;b.add(new T.CircleGeometry(r*.3,3).rotateZ(a+Math.PI),A.ink,Math.cos(a)*r*.82,Math.sin(a)*r*.82,.008);}return b.done();}
/** What stands on a cabinet's roof (the dollhouse camera sees every roof): never two alike in a row. Origin = the roof's middle. */
export function cabinetTopper(kind:CabinetTopper,c:string,seed=1):{body:Kit|null;glow:Kit|null}{const b=kb(),g=kb();let lit=false;
 if(kind==='ball'){b.add(new T.IcosahedronGeometry(.24,1),ballPaint,0,.26,0,rnd(seed,2),rnd(seed,1)*3).cyl(.16,.2,.05,c,0,.025,0,8);}
 else if(kind==='cup'){b.cyl(.2,.24,.08,A.ink,0,.04,0,6).cyl(.05,.1,.16,A.sun,0,.16,0,6).cyl(.22,.08,.26,A.sun,0,.37,0,6);for(const s of [-1,1])b.box(.06,.16,.05,A.sun,s*.25,.38,0);}
 else if(kind==='cones'){for(const [x,z,k] of [[-.3,0,0],[.02,.1,1],[.34,-.04,2]] as const)b.cyl(.03,.14,.3,k===1?A.sun:'#ff8a3c',x,.17,z,6).box(.34,.03,.34,k===1?A.sun:'#ff8a3c',x,.015,z);}
 else if(kind==='pennant'){b.cyl(.025,.025,.7,A.steel,-.3,.35,0,5).add(new T.CircleGeometry(.3,3),c,-.02,.52,0,0,0,0).box(.3,.04,.2,A.ink,-.3,.02,0);b.add(new T.CircleGeometry(.3,3).rotateY(Math.PI),c,-.02,.52,0);}
 else if(kind==='beacon'){b.cyl(.2,.22,.08,A.ink,0,.04,0,8);g.cyl(.12,.17,.2,c,0,.18,0,8).cyl(.05,.12,.08,A.paper,0,.32,0,8);lit=true;}
 else if(kind==='boot'){b.box(.5,.2,.2,c,.03,.12,0).box(.2,.26,.2,c,-.12,.34,0).box(.54,.045,.22,A.paper,.03,.022,0);for(let i=0;i<3;i++)b.box(.03,.03,.21,A.paper,-.02+i*.1,.24,0);}
 else if(kind==='star'){g.add(new T.CircleGeometry(.3,5),A.sun,0,.36,0).add(new T.CircleGeometry(.3,5).rotateY(Math.PI),A.sun,0,.36,0);b.cyl(.025,.025,.2,A.steel,0,.1,0,5).box(.2,.04,.2,A.ink,0,.02,0);lit=true;}
 else return {body:null,glow:null};
 return {body:b.done(),glow:lit?g.done():null};}
/**
 * One upright cabinet, front toward +z, standing on the origin. `body` is lit, `glow` is unlit (edge tubes in the machine's own
 * colour, the backlit marquee box, buttons, coin slots). The screen itself, the marquee print (CABINET.marquee*) and the kick-panel
 * print (CABINET.kick*) are the room's: this leaves a dark bezel, a lit marquee box and a framed panel for them.
 */
export function arcadeCabinet(o:CabinetSpec):{body:Kit;glow:Kit}{const b=kb(),g=kb(),P=PROFILES[o.style%PROFILES.length],seed=o.seed,bezel=o.bezel??A.ink,iw=1.74;
 for(const s of [-1,1])b.add(sidePanel(P,.08),o.side,s>0?.95:-.87,0,0);
 b.box(iw,1.2,1.3,o.body,0,.6,.06).box(iw,1.42,.92,o.body,0,2.02,-.15)// lower chest, upper back
  .box(1.42,.74,.03,o.trim,0,CABINET.kickY,.722).box(1.3,.64,.03,bezel,0,CABINET.kickY,.728)// kick panel frame (the art prints over it)
  .box(1.72,1.4,.04,o.trim,0,1.9,.668).box(1.6,1.28,.05,bezel,0,1.9,.69)// screen surround
  .box(iw+.1,.14,.66,o.deck,0,1.32,.99,.12).box(iw+.1,.05,.05,A.ink,0,1.25,1.31)// control deck and its lip
  .box(iw,.52,.94,o.side,0,CABINET.marqueeY,.4)// marquee housing in the machine's own paint
  .box(iw,.02,.5,o.trim,0,3.085,-.3).box(.9,.03,.3,A.ink,0,3.09,-.3);// a stripe and a vent across the roof (the camera sees every roof)
 g.box(1.68,.46,.03,A.paper,0,CABINET.marqueeY,.875);// backlit marquee
 for(const s of [-1,1])g.box(.05,2.36,.05,o.trim,s*.91,1.3,.74);g.box(1.66,.04,.05,o.trim,0,.14,.74);
 // crest: the top line of the machine
 if(o.crest==='peak')b.add(new T.CylinderGeometry(.24,.24,iw,3,1).rotateZ(H),o.side,0,3.28,.3);
 else if(o.crest==='arch')b.add(new T.CylinderGeometry(.34,.34,iw,6,1,false,0,Math.PI).rotateZ(H).scale(1,.7,1),o.side,0,3.06,.36);
 else if(o.crest==='ears')for(const s of [-1,1])b.cyl(.2,.2,.1,o.trim,s*.62,3.13,.5,8);
 else b.box(iw+.12,.07,1,o.trim,0,3.1,.38);
 // controls on the deck (deck top is about y 1.4 at z 1.0, falling toward the player)
 const y=1.4,z=1.02;
 if(o.controls==='stick'||o.controls==='twin'){for(const x of o.controls==='twin'?[-.5,.5]:[-.42]){b.cyl(.028,.028,.22,A.steel,x,y+.1,z,5).add(new T.OctahedronGeometry(.085,0),o.trim,x,y+.25,z);b.cyl(.1,.1,.02,A.ink,x,y+.005,z,6);}}
 if(o.controls==='ball')b.add(new T.IcosahedronGeometry(.15,0),A.paper,-.35,y+.02,z).cyl(.2,.2,.02,A.ink,-.35,y,z,8);
 if(o.controls==='dome'){g.cyl(.1,.17,.1,o.trim,0,y+.04,z,8);b.cyl(.22,.22,.02,A.ink,0,y-.005,z,8);}
 const pops=[A.red,A.sun,A.teal,A.pink,A.cyan],n=o.controls==='twin'?2:o.controls==='dome'?2:3;
 for(let k=0;k<n;k++){const x=o.controls==='dome'?(k?-.52:.52):o.controls==='twin'?(k-.5)*.26:.12+k*.24;g.cyl(.07,.07,.03,pops[(seed+k*2)%pops.length],x,y+.005-(k%2)*.004,z+(k%2)*.1-.04,6);}
 // coin door: two lit slots beside the kick art
 for(const s of [-1,1])g.box(.05,.12,.02,s<0?A.red:A.sun,s*.78,.5,.73);
 return {body:b.done(),glow:g.done()};}

// --------------------------------------------------------------------------------------------------------------- room furniture
/** A change machine or a ticket eater: a tall box with a lit panel, a mouth and a tray. Print its label at y 1.62, z d/2+.012. */
export function tokenMachine(kind:'change'|'tickets',c:string):{body:Kit;glow:Kit}{const b=kb(),g=kb(),w=1,h=1.95,d=.5;
 b.box(w,h,d,c,0,h/2,0).box(w+.08,.08,d+.08,A.ink,0,h+.04,0).box(w+.06,.1,d+.06,A.ink,0,.05,0).box(.7,.16,.06,A.ink,0,.52,d/2+.03).box(.6,.03,.14,A.steel,0,.44,d/2+.07);
 g.box(.8,.36,.02,A.paper,0,1.62,d/2+.005);
 if(kind==='change'){g.box(.34,.2,.02,A.cyan,-.2,1.16,d/2+.008);b.box(.2,.05,.04,A.ink,.26,1.2,d/2+.02).box(.24,.3,.03,A.steelD,.26,.88,d/2+.01);for(let i=0;i<3;i++)b.cyl(.06,.06,.02,A.sun,-.2+i*.13,.475,d/2+.08+(i%2)*.03,6);}
 else{g.box(.66,.1,.02,A.sun,0,1.14,d/2+.008);b.box(.5,.03,.05,A.ink,0,1.14,d/2+.02);for(let i=0;i<4;i++)b.box(.16,.11,.012,i%2?A.paper:A.pink,0,1.03-i*.1,d/2+.03+i*.012,.12);b.add(new T.CircleGeometry(.14,6),A.red,0,.82,d/2+.004);}
 return {body:b.done(),glow:g.done()};}
/** A round arcade stool: chrome foot ring, post, a cushion in the given paint with a button. */
export function arcadeStool(c:string):Kit{const b=kb();b.cyl(.2,.24,.04,A.steelD,0,.02,0,8).cyl(.035,.035,.5,A.steel,0,.29,0,5).cyl(.22,.2,.1,c,0,.59,0,8).cyl(.05,.05,.02,A.paper,0,.645,0,6);return b.done();}
/** A swing-top bin with a painted band and a ball sticker. */
export function arcadeBin(c:string):Kit{const b=kb();b.cyl(.21,.18,.6,c,0,.3,0,8).cyl(.22,.22,.05,A.ink,0,.62,0,8).cyl(.15,.21,.1,A.steel,0,.7,0,8).box(.2,.16,.02,A.paper,0,.36,.2);return b.done();}
/** A potted plant with a few chunky leaves (the island planter is terracotta: this pot is glazed in an arcade paint). */
export function arcadePlant(seed:number,pot:string):Kit{const b=kb(),n=6;b.cyl(.24,.17,.4,pot,0,.2,0,8).cyl(.26,.26,.05,A.paper,0,.42,0,8).cyl(.21,.21,.02,'#4a3350',0,.445,0,8);
 for(let i=0;i<n;i++){const a=i/n*Math.PI*2+rnd(seed,i),l=.5+rnd(seed,i+9)*.35;b.leaf(l,.2,i%2?'#3fae7a':'#2e8f72',0,.44,0,.5+rnd(seed,i+20)*.6,a,.02);}
 b.leaf(.6,.2,'#58c98a',0,.44,0,1.35,rnd(seed,40)*6,.02);return b.done();}
/** A two-seat lounge sofa (the room's own seat stays where it was; this is its comic body). Faces +x (seat side). */
export function arcadeSofa(c:string,cushion:string,len=3.7):Kit{const b=kb();b.box(2.1,.5,len,c,0,.3,0).box(.4,1.2,len,c,-.85,.6,0).box(2.14,.1,len+.04,A.ink,0,.05,0);
 for(const s of [-1,1]){b.box(2.1,.75,.32,mixPaint(c,A.ink,.25),0,.42,s*(len/2-.16));b.box(1.45,.2,len/2-.4,cushion,.18,.64,s*(len/4-.1));}
 b.box(.3,.6,len-.8,mixPaint(cushion,A.paper,.15),-.55,1,0);return b.done();}
/** A wall's worth of painted trim for the back wall: a dado, a skirting, zigzag pennants of paint above the machines and two neon
 *  lines (glow). Along +x from -len/2, flat against z=0 facing +z. */
export function wallTrim(len:number,seed:number):{body:Kit;glow:Kit}{const b=kb(),g=kb(),paints=[A.teal,A.sun,A.pink,A.violet,A.red,A.cyan];
 b.box(len,3.3,.04,A.dado,0,1.65,.02).box(len,.3,.07,A.skirt,0,.15,.035);
 const n=Math.round(len/1.6);let last=-1;for(let i=0;i<n;i++){let k=Math.floor(rnd(seed,i)*paints.length);if(k===last)k=(k+1)%paints.length;last=k;
  b.add(new T.CircleGeometry(.46,3).rotateZ(-H),mixPaint(paints[k],A.wall,.35),-len/2+(i+.5)*len/n,3.9-.1,.045);}
 g.box(len,.05,.03,A.pink,0,3.36,.05).box(len,.05,.03,A.cyan,0,4.4,.05);return {body:b.done(),glow:g.done()};}
/** A sign's tube frame: two nested rectangles of glowing tube (no curve: four straight runs each). Centre origin, faces +z. */
export function tubeFrame(w:number,h:number,a:string,c:string,r=.05):Kit{const g=kb();for(const [k,col] of [[0,a],[1,c]] as const){const ww=w-k*.5,hh=h-k*.5,z=k*.02;
  g.box(ww,r*2,r*2,col,0,hh/2,z).box(ww,r*2,r*2,col,0,-hh/2,z).box(r*2,hh,r*2,col,-ww/2,0,z).box(r*2,hh,r*2,col,ww/2,0,z);}return g.done();}
/** A painted comic burst on a wall (a many-pointed star, flat): behind a sign or a board. */
export function wallBurst(r:number,c:string,points=12,seed=1):Kit{const b=kb(),g=new T.BufferGeometry(),pos:number[]=[];
 for(let i=0;i<points*2;i++){const a0=i/(points*2)*Math.PI*2,a1=(i+1)/(points*2)*Math.PI*2,r0=i%2?r:r*(.62+rnd(seed,i)*.1),r1=i%2?r*(.62+rnd(seed,i+1)*.1):r;pos.push(0,0,0,Math.cos(a0)*r0,Math.sin(a0)*r0,0,Math.cos(a1)*r1,Math.sin(a1)*r1,0);}
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();b.add(g,c);return b.done();}
/** A stepped pool of machine light on the carpet (three rings; additive in the room's pool mesh). */
export function machinePool(b:KitBuilder,x:number,z:number,rx:number,rz:number,c:string,yaw=0,y=.012){for(const k of [1,.72,.44])b.add(new T.CircleGeometry(1,16).rotateX(-H).scale(rx*k,1,rz*k),c,x,y+(1-k)*.004,z,0,yaw);return b;}

// ------------------------------------------------------------------------------------------------------------------ print atlas
/** The arcade print atlas: 1024 x 1024, fixed cells. Marquees and kick-panel art per machine (up to 16), the room sign, the
 *  high-score board, four posters, small labels. The wording and the paints are the room's `ArcadePrintSpec`. */
export const ARCADE_PRINT_W=1024,ARCADE_PRINT_H=1024;
const cell=(x:number,y:number,w:number,h:number):ShopRect=>({x,y,w,h});
export const ARCADE_PRINT={
 sign:cell(0,0,768,176),board:cell(768,0,256,352),
 marquee:Array.from({length:16},(_,i)=>cell((i%3)*256,176+Math.floor(i/3)*64,256,64)),// 3 across under the sign, 6 rows (176..560)
 art:Array.from({length:16},(_,i)=>cell((i%8)*128,560+Math.floor(i/8)*128,128,128)),// 560..816
 poster:Array.from({length:4},(_,i)=>cell(i*176,816,176,208)),// 816..1024
 label:Array.from({length:6},(_,i)=>cell(704+(i%2)*160,816+Math.floor(i/2)*64,160,64)),
 wide:cell(768,352,256,80),wide2:cell(768,432,256,64),mat:cell(768,496,256,64)} as const;
export type ArcadeArt='pinball'|'kit'|'boot'|'snake'|'tennis'|'pass'|'blocks'|'cup'|'maze'|'blast'|'juggle'|'target'|'curve'|'golf'|'puck';
export type ArcadeMarquee={title:string;bg:string;fg:string;accent:string;art:ArcadeArt};
export type ArcadePoster={title:string;lines:readonly string[];bg:string;fg:string;accent:string;art:ArcadeArt};
export type ArcadePrintSpec={sign:{title:string;sub:string};machines:readonly ArcadeMarquee[];board:{title:string;rows:readonly (readonly [string,string,string])[];foot:string};
 posters:readonly ArcadePoster[];labels:readonly {title:string;sub?:string;bg:string;fg:string}[];wide:{title:string;sub:string;bg:string;fg:string};wide2:{title:string;sub:string;bg:string;fg:string};mat:{title:string;bg:string;fg:string}};
type C2=CanvasRenderingContext2D;
const INK='#241a3a',FONT="'Arial Black',Impact,'Helvetica Neue',sans-serif";
function fit(c:C2,text:string,weight:string,px:number,maxW:number){let s=px;c.font=`${weight} ${s}px ${FONT}`;while(s>8&&c.measureText(text).width>maxW){s-=1;c.font=`${weight} ${s}px ${FONT}`;}return s;}
function dots(c:C2,r:ShopRect,col:string,step=9,rad=2.2){c.save();c.beginPath();c.rect(r.x,r.y,r.w,r.h);c.clip();c.fillStyle=col;for(let y=r.y,k=0;y<r.y+r.h+step;y+=step,k++)for(let x=r.x+(k%2)*step/2;x<r.x+r.w+step;x+=step){c.beginPath();c.arc(x,y,rad*(.5+.5*(x-r.x)/r.w),0,7);c.fill();}c.restore();}
function inkText(c:C2,text:string,x:number,y:number,fill:string,stroke=INK,lw=5){c.lineJoin='round';c.lineWidth=lw;c.strokeStyle=stroke;c.strokeText(text,x,y);c.fillStyle=fill;c.fillText(text,x,y);}
function ball(c:C2,x:number,y:number,r:number,paper:string){c.fillStyle=paper;c.strokeStyle=INK;c.lineWidth=Math.max(2,r*.16);c.beginPath();c.arc(x,y,r,0,7);c.fill();c.stroke();c.fillStyle=INK;c.beginPath();for(let i=0;i<5;i++){const a=-H+i*Math.PI*.4;c[i?'lineTo':'moveTo'](x+Math.cos(a)*r*.36,y+Math.sin(a)*r*.36);}c.fill();
 for(let i=0;i<5;i++){const a=-H+i*Math.PI*.4;c.beginPath();c.moveTo(x+Math.cos(a)*r*.36,y+Math.sin(a)*r*.36);c.lineTo(x+Math.cos(a)*r*.95,y+Math.sin(a)*r*.95);c.stroke();}}
function burst(c:C2,x:number,y:number,r:number,col:string,n=10){c.fillStyle=col;c.strokeStyle=INK;c.lineWidth=Math.max(2,r*.07);c.beginPath();for(let i=0;i<n*2;i++){const a=i/(n*2)*Math.PI*2,k=i%2?r*.62:r;c[i?'lineTo':'moveTo'](x+Math.cos(a)*k,y+Math.sin(a)*k);}c.closePath();c.fill();c.stroke();}
/** One game's emblem, drawn in the arcade games' comic print: flat paint, ink line, a burst or speed lines. Centre x,y; size s. */
export function paintArcadeArt(c:C2,kind:ArcadeArt,x:number,y:number,s:number,accent:string,paper:string){const u=s/100,L=(w:number)=>{c.lineWidth=w*u;c.strokeStyle=INK;c.lineCap='round';c.lineJoin='round';};
 const poly=(pts:number[],fill:string)=>{c.fillStyle=fill;c.beginPath();for(let i=0;i<pts.length;i+=2)c[i?'lineTo':'moveTo'](x+pts[i]*u,y+pts[i+1]*u);c.closePath();c.fill();c.stroke();};
 const circ=(cx:number,cy:number,r:number,fill:string)=>{c.fillStyle=fill;c.beginPath();c.arc(x+cx*u,y+cy*u,r*u,0,7);c.fill();c.stroke();};
 const line=(pts:number[])=>{c.beginPath();for(let i=0;i<pts.length;i+=2)c[i?'lineTo':'moveTo'](x+pts[i]*u,y+pts[i+1]*u);c.stroke();};L(5);
 if(kind==='pinball'){poly([-40,18,-6,34,-8,42,-42,30],accent);poly([40,18,6,34,8,42,42,30],accent);burst(c,x,y-14*u,22*u,paper,8);ball(c,x,y-14*u,13*u,paper);}
 else if(kind==='kit'){poly([-22,-34,-8,-40,8,-40,22,-34,42,-18,30,-4,22,-12,22,38,-22,38,-22,-12,-30,-4,-42,-18],accent);L(4);line([-8,-40,0,-30,8,-40]);c.fillStyle=paper;c.font=`900 ${34*u}px ${FONT}`;c.textAlign='center';c.textBaseline='middle';c.fillText('9',x,y+12*u);}
 else if(kind==='boot'){L(4);for(const k of [-24,-8,8])line([-44,k,-22,k]);L(5);poly([-14,-34,6,-34,8,-6,38,6,42,24,-16,24],accent);poly([-18,24,44,24,44,32,-18,32],paper);for(const k of [-6,10,26])circ(k,37,3.5,INK);}
 else if(kind==='snake'){L(9);c.strokeStyle=INK;line([-36,26,-12,26,-12,-2,16,-2,16,-28,36,-28]);c.strokeStyle=accent;c.lineWidth=5*u;line([-36,26,-12,26,-12,-2,16,-2,16,-28,36,-28]);L(4);for(const [a,b2] of [[-36,26],[-12,12],[2,-2],[16,-16]] as const)circ(a,b2,8,paper);ball(c,x+36*u,y-28*u,11*u,paper);}
 else if(kind==='tennis'){L(4);poly([-42,6,42,6,42,34,-42,34],accent);for(const k of [-28,-14,0,14,28])line([k,6,k,34]);line([-42,20,42,20]);L(3);c.setLineDash([5*u,6*u]);c.beginPath();c.arc(x,y+6*u,34*u,Math.PI*1.12,Math.PI*1.88);c.stroke();c.setLineDash([]);ball(c,x+8*u,y-28*u,12*u,paper);}
 else if(kind==='pass'){L(4);c.setLineDash([7*u,7*u]);line([-32,26,-4,-2,30,-26]);c.setLineDash([]);poly([36,-34,20,-28,30,-16],INK);circ(-32,26,10,accent);circ(-4,-2,10,paper);circ(30,24,10,accent);L(5);line([14,-38,26,-26]);line([26,-38,14,-26]);}
 else if(kind==='blocks'){const q=17;for(const [i,j,f] of [[-2,0,accent],[-1,0,accent],[0,0,accent],[0,-1,accent],[1,1,paper],[0,1,paper],[-1,1,paper],[-2,1,paper],[1,-1,INK]] as const){if(f===INK)continue;poly([i*q,j*q,(i+1)*q,j*q,(i+1)*q,(j+1)*q,i*q,(j+1)*q],f);}L(4);line([-40,38,40,38]);}
 else if(kind==='cup'){burst(c,x,y-4*u,40*u,paper,9);L(5);poly([-20,-28,20,-28,14,4,4,12,4,22,16,30,-16,30,-4,22,-4,12,-14,4],accent);L(4);c.beginPath();c.arc(x-22*u,y-16*u,9*u,H,H*3);c.stroke();c.beginPath();c.arc(x+22*u,y-16*u,9*u,-H,H);c.stroke();}
 else if(kind==='maze'){L(6);line([-38,-34,-38,34,38,34]);line([-14,-34,38,-34,38,8]);line([-14,-10,14,-10,14,34]);L(4);circ(26,20,9,INK);ball(c,x-24*u,y+16*u,11*u,paper);c.fillStyle=accent;c.beginPath();c.arc(x+26*u,y+20*u,5*u,0,7);c.fill();}
 else if(kind==='blast'){burst(c,x,y,42*u,accent,11);burst(c,x,y,26*u,paper,8);ball(c,x,y,13*u,paper);}
 else if(kind==='juggle'){L(5);for(const k of [-26,0,26])line([k,36,k,14]);for(const k of [-26,0,26])poly([k-8,18,k,6,k+8,18],INK);poly([-18,34,18,34,24,42,-24,42],accent);ball(c,x,y-18*u,17*u,paper);}
 else if(kind==='target'){circ(0,0,40,paper);circ(0,0,28,accent);circ(0,0,16,paper);circ(0,0,6,INK);ball(c,x+26*u,y-26*u,11*u,paper);}
 else if(kind==='curve'){L(5);poly([4,-38,42,-38,42,-8,36,-8,36,-32,10,-32,10,-8,4,-8],paper);L(4);c.setLineDash([6*u,7*u]);c.beginPath();c.moveTo(x-30*u,y+30*u);c.quadraticCurveTo(x-36*u,y-26*u,x+22*u,y-22*u);c.stroke();c.setLineDash([]);ball(c,x-30*u,y+30*u,11*u,paper);poly([-6,24,38,24,38,34,-6,34],accent);}
 else if(kind==='golf'){L(4);c.fillStyle=accent;c.beginPath();c.ellipse(x,y+26*u,40*u,13*u,0,0,7);c.fill();c.stroke();c.fillStyle=INK;c.beginPath();c.ellipse(x+10*u,y+26*u,10*u,4*u,0,0,7);c.fill();L(5);line([10,26,10,-38]);poly([10,-38,40,-28,10,-16],paper);ball(c,x-24*u,y+20*u,10*u,paper);}
 else{L(5);poly([-40,-30,40,-30,40,30,-40,30],accent);L(3);line([0,-30,0,30]);c.beginPath();c.arc(x,y,12*u,0,7);c.stroke();L(4);circ(-22,8,11,paper);circ(-22,8,4,INK);circ(18,-8,6,INK);}}
export function paintArcadePrint(canvas:HTMLCanvasElement,spec:ArcadePrintSpec):HTMLCanvasElement{canvas.width=ARCADE_PRINT_W;canvas.height=ARCADE_PRINT_H;const c=canvas.getContext('2d')!,R=ARCADE_PRINT;c.clearRect(0,0,ARCADE_PRINT_W,ARCADE_PRINT_H);c.textAlign='center';c.textBaseline='middle';
 // the room sign: letters only (the wall board is painted geometry; alphaTest cuts the rest)
 {const r=R.sign;fit(c,spec.sign.title,'italic 900',112,r.w-70);c.lineJoin='round';c.lineWidth=20;c.strokeStyle=INK;c.strokeText(spec.sign.title,r.x+r.w/2+5,r.y+70+5);inkText(c,spec.sign.title,r.x+r.w/2,r.y+70,A.paper,A.pink,9);
  c.fillStyle=A.sun;c.fillRect(r.x+70,r.y+128,r.w-140,36);c.strokeStyle=INK;c.lineWidth=4;c.strokeRect(r.x+70,r.y+128,r.w-140,36);fit(c,spec.sign.sub,'900',23,r.w-190);c.fillStyle=INK;c.fillText(spec.sign.sub,r.x+r.w/2,r.y+147);}
 // marquees: a different band layout by index, the game's own name, its emblem at one end
 spec.machines.forEach((m,i)=>{const r=R.marquee[i];if(!r)return;c.save();c.beginPath();c.rect(r.x,r.y,r.w,r.h);c.clip();c.fillStyle=m.bg;c.fillRect(r.x,r.y,r.w,r.h);const lay=i%4,left=i%2===0;
  if(lay===0)dots(c,r,m.accent,8,2.4);else if(lay===1){c.fillStyle=m.accent;for(let k=-2;k<12;k++){c.beginPath();c.moveTo(r.x+k*30,r.y+r.h);c.lineTo(r.x+k*30+14,r.y+r.h);c.lineTo(r.x+k*30+42,r.y);c.lineTo(r.x+k*30+28,r.y);c.fill();}}
  else if(lay===2){c.fillStyle=m.accent;c.beginPath();c.moveTo(r.x,r.y+r.h);c.lineTo(r.x+r.w,r.y+r.h*.35);c.lineTo(r.x+r.w,r.y+r.h);c.fill();}else{c.strokeStyle=m.accent;c.lineWidth=3;for(let k=0;k<14;k++){c.beginPath();c.moveTo(r.x+(left?r.w-32:32),r.y+r.h/2);c.lineTo(r.x+(left?r.w-32:32)+Math.cos(k/14*6.283)*300,r.y+r.h/2+Math.sin(k/14*6.283)*300);c.stroke();}}
  const ax=left?r.x+34:r.x+r.w-34;c.fillStyle=A.paper;c.strokeStyle=INK;c.lineWidth=3;c.beginPath();c.arc(ax,r.y+r.h/2,27,0,7);c.fill();c.stroke();paintArcadeArt(c,m.art,ax,r.y+r.h/2,44,m.accent===A.paper?m.bg:m.accent,A.paper);
  const tx=left?r.x+66+(r.w-74)/2:r.x+8+(r.w-74)/2;fit(c,m.title,'italic 900',34,r.w-86);inkText(c,m.title,tx,r.y+r.h/2+1,m.fg,INK,6);c.restore();c.strokeStyle=INK;c.lineWidth=5;c.strokeRect(r.x+2.5,r.y+2.5,r.w-5,r.h-5);
  // kick-panel art: the emblem big, on the machine's paint
  const a=R.art[i];c.save();c.beginPath();c.rect(a.x,a.y,a.w,a.h);c.clip();c.fillStyle=m.bg;c.fillRect(a.x,a.y,a.w,a.h);dots(c,a,m.accent,10,3);paintArcadeArt(c,m.art,a.x+a.w/2,a.y+a.h/2,104,m.accent,A.paper);c.restore();c.strokeStyle=INK;c.lineWidth=5;c.strokeRect(a.x+2.5,a.y+2.5,a.w-5,a.h-5);});
 // the high-score board
 {const r=R.board,b=spec.board;c.fillStyle='#1a1436';c.fillRect(r.x,r.y,r.w,r.h);c.strokeStyle=A.sun;c.lineWidth=6;c.strokeRect(r.x+5,r.y+5,r.w-10,r.h-10);fit(c,b.title,'italic 900',34,r.w-36);inkText(c,b.title,r.x+r.w/2,r.y+34,A.sun,INK,5);
  c.fillStyle=A.pink;c.fillRect(r.x+18,r.y+56,r.w-36,4);b.rows.forEach((row,i)=>{const y=r.y+82+i*29;c.textAlign='left';c.font=`900 17px ${FONT}`;c.fillStyle=i===0?A.sun:i<3?A.cyan:A.paper;c.fillText(`${i+1}`,r.x+16,y);c.textAlign='right';c.fillText(row[2],r.x+r.w-16,y);c.textAlign='left';fit(c,row[0],'900',17,112);c.fillText(row[0],r.x+44,y);
   c.font=`700 10px ${FONT}`;c.fillStyle=A.violet;c.textAlign='left';c.fillText(row[1],r.x+44,y+13);});c.textAlign='center';c.font=`900 13px ${FONT}`;c.fillStyle=A.pink;c.fillText(b.foot,r.x+r.w/2,r.y+r.h-20);}
 // posters
 spec.posters.forEach((p,i)=>{const r=R.poster[i];if(!r)return;c.fillStyle=p.bg;c.fillRect(r.x,r.y,r.w,r.h);dots(c,{x:r.x,y:r.y+r.h*.25,w:r.w,h:r.h*.45},p.accent,10,2.6);burst(c,r.x+r.w/2,r.y+98,54,A.paper,10);paintArcadeArt(c,p.art,r.x+r.w/2,r.y+98,74,p.accent,A.paper);
  c.textAlign='center';fit(c,p.title,'italic 900',27,r.w-18);inkText(c,p.title,r.x+r.w/2,r.y+26,p.fg,INK,5);p.lines.forEach((l,k)=>{fit(c,l,'900',13,r.w-16);c.fillStyle=p.fg===A.paper?A.paper:INK;c.fillText(l,r.x+r.w/2,r.y+166+k*16);});c.strokeStyle=INK;c.lineWidth=5;c.strokeRect(r.x+2.5,r.y+2.5,r.w-5,r.h-5);});
 // labels and the two wide signs
 const plate=(r:ShopRect,t:{title:string;sub?:string;bg:string;fg:string},px:number)=>{c.fillStyle=t.bg;c.fillRect(r.x,r.y,r.w,r.h);c.strokeStyle=INK;c.lineWidth=5;c.strokeRect(r.x+2.5,r.y+2.5,r.w-5,r.h-5);c.textAlign='center';fit(c,t.title,'italic 900',px,r.w-20);inkText(c,t.title,r.x+r.w/2,r.y+r.h*(t.sub?.4:.52),t.fg,INK,t.fg===INK?0.01:5);
  if(t.sub){fit(c,t.sub,'900',Math.round(px*.4),r.w-20);c.fillStyle=t.fg;c.fillText(t.sub,r.x+r.w/2,r.y+r.h*.78);}};
 spec.labels.forEach((l,i)=>{if(R.label[i])plate(R.label[i],l,26);});plate(R.wide,spec.wide,34);plate(R.wide2,spec.wide2,30);plate(R.mat,spec.mat,34);
 return canvas;}
