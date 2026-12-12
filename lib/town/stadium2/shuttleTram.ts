/**
 * The STADIUM SHUTTLE's tram + the plaza crossing's moving machine (stage 2, Dec 12 2026). Lazy (shuttleRide.ts installs it from the
 * bowl's chunk; nothing here is first-load JS).
 *  - The tram: ONE merged mesh in the island's shared vertex-colour paint (the bowl's own material: +0 programs / materials /
 *    textures), the Island Line's colours on a shorter, low-floor, big-window car: cream body, the MLS GO greens (palette.ts S2C brand
 *    / brandDeep) as the skirt, the waist stripe and the doors, open window bays (riders show), two cabs with a "STADIUM / SHUTTLE"
 *    destination board in the stage-1 board font (geometry letters, no texture). The west door leaves (the platform side) slide open
 *    with the timetable's doors value (their few vertices only, only while they move). Wheels sit behind the skirt (not animated).
 *  - The crossing: both gates' arms (hinged on their posts, red / white, counterweight) and the four lamp lenses, one more merged mesh
 *    in the same paint; arms swing with shuttleCrossingAt, lenses flash in turn (colour of 4 small boxes, only on a flip).
 * Each is 1 draw, frustum-culled, and hidden by the runtime when far or while the camera is inside the bowl.
 */
import * as T from 'three';
import {shuttleAt,SHUTTLE_XING} from './shuttleLine';
import {TRAM_LENGTH,TRAM_HALF_W,TRAM_DOOR_U,TRAM_SEAT_U,TRAM_FLOOR} from './shuttleSchedule';
import {GLYPHS,glyphRects} from './shuttleBuild';
import {S2C} from './palette';
import {groundLift} from '../elevation';

const COL={body:S2C.cream,skirt:S2C.brandDeep,stripe:S2C.brand,door:S2C.brandDeep,glass:S2C.glass,ink:S2C.inkDeep,roof:S2C.steel,frame:S2C.ink,
 seat:S2C.brandDeep,floor:'#8a8478',light:'#fff3c4',board:'#1d2b2a',led:'#f2c230',bogie:'#3a3835',pole:'#c9c4b6',red:'#d6453d',white:'#f4f1e6',cap:'#2c2a28',lampOff:'#5a1d18',lampOn:'#ff6a55'} as const;

/** Triangles with flat normals and a colour per box: position / normal / color (the paint material's attributes). */
class Builder{p:number[]=[];n:number[]=[];c:number[]=[];
 private col=new T.Color();
 quad(a:number[],b:number[],cc:number[],d:number[],nx:number,ny:number,nz:number,hex:string){this.col.set(hex);const k=this.col;
  for(const v of [a,b,cc,a,cc,d]){this.p.push(v[0],v[1],v[2]);this.n.push(nx,ny,nz);this.c.push(k.r,k.g,k.b);}}
 /** axis-aligned box (centre, half sizes); faces: all but the bottom unless `bottom` */
 box(x:number,y:number,z:number,hx:number,hy:number,hz:number,hex:string,bottom=false){const X0=x-hx,X1=x+hx,Y0=y-hy,Y1=y+hy,Z0=z-hz,Z1=z+hz;
  this.quad([X0,Y1,Z0],[X0,Y1,Z1],[X1,Y1,Z1],[X1,Y1,Z0],0,1,0,hex);
  this.quad([X0,Y0,Z1],[X1,Y0,Z1],[X1,Y1,Z1],[X0,Y1,Z1],0,0,1,hex);this.quad([X1,Y0,Z0],[X0,Y0,Z0],[X0,Y1,Z0],[X1,Y1,Z0],0,0,-1,hex);
  this.quad([X1,Y0,Z1],[X1,Y0,Z0],[X1,Y1,Z0],[X1,Y1,Z1],1,0,0,hex);this.quad([X0,Y0,Z0],[X0,Y0,Z1],[X0,Y1,Z1],[X0,Y1,Z0],-1,0,0,hex);
  if(bottom)this.quad([X0,Y0,Z0],[X1,Y0,Z0],[X1,Y0,Z1],[X0,Y0,Z1],0,-1,0,hex);}
 get verts(){return this.p.length/3;}
 geometry(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.computeBoundingSphere();return g;}}

/** Local frame: +Z along the car (toward the south end), +X east, y 0 = the ground under the rails; floor TRAM_FLOOR (platform level). */
export type TramParts={geometry:T.BufferGeometry;doors:{v0:number;v1:number;dz:number}[];triangles:number};
export function buildTramGeometry():TramParts{const b=new Builder(),H=TRAM_LENGTH/2,W=TRAM_HALF_W,F=TRAM_FLOOR;
 const WAIST=1.2,TOP=2.45,ROOF=2.85,BODY_END=H-.2,DOOR_HALF=.65;
 // underframe + bogies (behind the green skirt) and the floor
 b.box(0,.19,0,W-.02,.14,BODY_END,COL.skirt);for(const z of [-3.6,3.6])b.box(0,.12,z,W-.25,.12,1.1,COL.bogie);
 b.box(0,F-.03,0,W-.06,.03,BODY_END,COL.floor);
 // side walls per side: lower panels between the doors, posts, window pillars, the band over the windows
 const segs:[number,number][]=[[-BODY_END,TRAM_DOOR_U[0]-DOOR_HALF],[TRAM_DOOR_U[0]+DOOR_HALF,TRAM_DOOR_U[1]-DOOR_HALF],[TRAM_DOOR_U[1]+DOOR_HALF,BODY_END]];
 for(const sx of [-1,1]){const x=sx*(W-.04);
  for(const [a,c] of segs){const zc=(a+c)/2,hz=(c-a)/2;b.box(x,(.33+WAIST)/2,zc,.04,(WAIST-.33)/2,hz,COL.body);b.box(sx*(W+.005),1.08,zc,.02,.06,hz,COL.stripe);}
  b.box(x,(TOP+ROOF)/2,0,.04,(ROOF-TOP)/2,BODY_END,COL.body);
  for(const z of [-BODY_END+.08,BODY_END-.08,...TRAM_DOOR_U.flatMap(u=>[u-DOOR_HALF-.05,u+DOOR_HALF+.05])])b.box(x,(.33+TOP)/2,z,.06,(TOP-.33)/2,.06,COL.frame);
  for(const z of [-4.1,-.6,.6,4.1])b.box(x,(WAIST+TOP)/2,z,.05,(TOP-WAIST)/2,.06,COL.frame);
  // benches facing the aisle (cushion top F + .45) with a low back under the windows
  for(const [a,c] of [[TRAM_SEAT_U[0]-.4,TRAM_SEAT_U[1]+.4],[TRAM_SEAT_U[2]-.4,TRAM_SEAT_U[5]+.4],[TRAM_SEAT_U[6]-.4,TRAM_SEAT_U[7]+.4]])
   {b.box(sx*.86,F+.38,(a+c)/2,.24,.07,(c-a)/2,COL.seat);b.box(sx*1.06,F+.72,(a+c)/2,.05,.28,(c-a)/2,COL.seat);}}
 // two grab poles by the doors (the aisle)
 for(const z of TRAM_DOOR_U)b.box(0,(F+ROOF)/2,z,.03,(ROOF-F)/2,.03,COL.pole);
 // roof (with its ceiling) + the roof pod
 b.box(0,ROOF+.06,0,W+.02,.06,H,COL.roof,true);b.box(0,ROOF+.24,0,.6,.12,2.4,COL.frame);
 // the cabs: end wall, windscreen, the board with its letters, the green band, two lamps
 const rows=['STADIUM','SHUTTLE'],PX=.024,lineH=7*PX;
 for(const sz of [-1,1]){const z=sz*(H-.05);b.box(0,(.33+ROOF)/2,z,W,(ROOF-.33)/2,.05,COL.body);
  b.box(0,1.08,z+sz*.06,W,.06,.01,COL.stripe);b.box(0,1.85,z+sz*.06,W-.2,.5,.01,COL.glass);b.box(0,2.6,z+sz*.06,.62,.2,.012,COL.board);
  for(const x of [-.8,.8])b.box(x,.72,z+sz*.06,.13,.08,.02,COL.light);b.box(0,.5,z+sz*.08,W-.05,.17,.03,COL.skirt);
  // letters on the outer face, reading left to right from outside (the +Z end's viewer has +X on their LEFT)
  const zf=z+sz*.073;rows.forEach((word,r)=>{const width=(word.length*6-1)*PX,top=2.6+lineH+PX*.5-r*(lineH+PX);
   for(let k=0;k<word.length;k++)for(const [c,rr,w,h] of glyphRects(GLYPHS[word[k]]??'')){const u0=-width/2+(k*6+c)*PX,u1=u0+w*PX,y1=top-rr*PX,y0=y1-h*PX;
    const xa=sz>0?-u0:u0,xb=sz>0?-u1:u1;b.quad([xa,y0,zf],[xa,y1,zf],[xb,y1,zf],[xb,y0,zf],0,0,sz,COL.led);}});}
 // the door leaves (both sides; the WEST pair slides with the doors value): each door = two leaves meeting in the middle
 const doors:{v0:number;v1:number;dz:number}[]=[];
 for(const sx of [-1,1])for(const u of TRAM_DOOR_U)for(const h of [-1,1]){const v0=b.verts;b.box(sx*(W+.01),(.36+TOP-.05)/2,u+h*DOOR_HALF/2,.025,(TOP-.05-.36)/2,DOOR_HALF/2-.01,COL.door);
  if(sx<0)doors.push({v0,v1:b.verts,dz:h*(DOOR_HALF-.04)});}
 const geometry=b.geometry();return {geometry,doors,triangles:b.verts/3};}

/** The two gates as stage 1 placed their posts (shuttleBuild.ts): [s, v] of the post; the arm swings toward the crossing's middle. */
export const XING_GATES:readonly {s:number;v:number}[]=[{s:SHUTTLE_XING.s1+.7,v:-2.9},{s:SHUTTLE_XING.s0-.7,v:2.9}];
const ARM_LEN=3.2;
export type CrossingParts={geometry:T.BufferGeometry;cx:number;cz:number;/** set(arm 0 up .. 1 down, lamp phase -1 off / 0 / 1) */set:(arm:number,lamp:number)=>void;triangles:number};
export function buildCrossingGeometry():CrossingParts{
 const mid=shuttleAt((SHUTTLE_XING.s0+SHUTTLE_XING.s1)/2),cx=mid.x,cz=mid.z;
 // per gate: hinge point, the arm's swing direction (along the line toward the middle), the normal (east)
 const gates=XING_GATES.map(g=>{const p=shuttleAt(g.s),sv=g.v<0?1:-1,v=g.v+sv*.14,x=p.x+p.tz*v,z=p.z-p.tx*v,y=groundLift(p.x+p.tz*g.v,p.z-p.tx*g.v)+1.05,dir=g.s>SHUTTLE_XING.s1?-1:1;
  return {x:x-cx,y,z:z-cz,es:dir,ax:p.tx*dir,az:p.tz*dir,nx:p.tz,nz:-p.tx,lamps:[-.28,.28].map(dv=>{const lx=p.x+p.tz*(g.v+dv)-p.tz*.08*Math.sign(g.v),lz=p.z-p.tx*(g.v+dv)+p.tx*.08*Math.sign(g.v);return {x:lx-cx,z:lz-cz,y:y-1.05+1.75};}),
   hub:{x:p.x+p.tz*(g.v+sv*.07)-cx,z:p.z-p.tx*(g.v+sv*.07)-cz}};});
 // arm pieces in the arm's own frame: L along the arm from the hinge, half sizes (L, across n, e)
 const PIECES:{l:number;hl:number;hn:number;he:number;hex:string}[]=[{l:ARM_LEN/2,hl:ARM_LEN/2,hn:.045,he:.045,hex:COL.red},{l:1.75,hl:.25,hn:.05,he:.05,hex:COL.white},{l:2.75,hl:.25,hn:.05,he:.05,hex:COL.white},{l:-.27,hl:.18,hn:.07,he:.06,hex:COL.cap}];
 const b=new Builder(),armV:number[]=[],lampV:number[]=[];
 for(const g of gates){armV.push(b.verts);for(const pc of PIECES)b.box(0,0,0,1,1,1,pc.hex);
  b.box(g.hub.x,g.y,g.hub.z,.07,.07,.07,COL.cap);for(const l of g.lamps){lampV.push(b.verts);b.box(l.x,l.y,l.z,.07,.07,.07,COL.lampOff);}}
 const geometry=b.geometry(),pos=geometry.getAttribute('position') as T.BufferAttribute,nor=geometry.getAttribute('normal') as T.BufferAttribute,col=geometry.getAttribute('color') as T.BufferAttribute;
 pos.setUsage(T.DynamicDrawUsage);nor.setUsage(T.DynamicDrawUsage);col.setUsage(T.DynamicDrawUsage);
 const unit=new Builder();unit.box(0,0,0,1,1,1,'#fff');const UP=unit.p,UN=unit.n;/* the unit box's corners / normals, re-placed in each piece's frame */
 const on=new T.Color(COL.lampOn),off=new T.Color(COL.lampOff);let lastArm=-1,lastLamp=-2;
 function set(arm:number,lamp:number){
  if(Math.abs(arm-lastArm)>1e-3){lastArm=arm;const a=arm*Math.PI/2,ca=Math.cos(a),sa=Math.sin(a);
   gates.forEach((g,gi)=>{// d = the arm axis (up -> along), e = its perpendicular in the swing plane, n = the hinge axis
    const dx=g.ax*sa,dy=ca,dz=g.az*sa,ex=g.ax*ca*g.es,ey=-sa*g.es,ez=g.az*ca*g.es;/* es keeps (n, d, e) right-handed: the unit box's winding survives */let v=armV[gi];
    for(const pc of PIECES){for(let k=0;k<UP.length;k+=3,v++){const L=pc.l+UP[k+1]*pc.hl,N=UP[k]*pc.hn,E=UP[k+2]*pc.he;
      pos.setXYZ(v,g.x+dx*L+g.nx*N+ex*E,g.y+dy*L+ey*E,g.z+dz*L+g.nz*N+ez*E);const nl=UN[k+1],nn=UN[k],ne=UN[k+2];nor.setXYZ(v,dx*nl+g.nx*nn+ex*ne,dy*nl+ey*ne,dz*nl+g.nz*nn+ez*ne);}}});
   pos.needsUpdate=true;nor.needsUpdate=true;}
  if(lamp!==lastLamp){lastLamp=lamp;lampV.forEach((v0,li)=>{const lit=lamp>=0&&(li%2)===lamp;const c=lit?on:off;for(let v=v0;v<v0+30;v++)col.setXYZ(v,c.r,c.g,c.b);});col.needsUpdate=true;}}
 set(0,-1);geometry.computeBoundingSphere();if(geometry.boundingSphere)geometry.boundingSphere.radius+=ARM_LEN;
 return {geometry,cx,cz,set,triangles:b.verts/3};}

/** World y of the tram's base at s (the ground the line was laid on). */
export const tramBaseY=(s:number)=>{const p=shuttleAt(s);return groundLift(p.x,p.z);};
