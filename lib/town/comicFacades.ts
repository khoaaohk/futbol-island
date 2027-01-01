// Comic look building facade kit (Nov 28 2026, owner: "plain beige boxes, all one colour and height, tiny repeated identical
// windows, flat roofs with odd blobs, awnings that read as grey boulders"; "buildings with different heights as well").
// One building = one FacadeDef (comicFacadesDress.ts). comicFacade() turns it into painted geometry in the building's own frame
// (origin = the footprint's centre on the ground, +z = the street front):
//   shell  : plinth, wall, base-storey skin, string courses, cornice, roof deck (plain palette prisms; rounded where the collider is)
//   mid    : what a far building keeps: window plates and glass, awnings, balcony slabs, bays, fascia, parapet, mural, big roof pieces
//   fine   : near-only detail (glazing bars, sills, shutters, railings, goods in the shop window, brackets, pipes, plants, laundry);
//            world.ts tags it `lampNear`, so the chunk batch drops it beyond LAMP_LOD.near m (32 m on a hot phone) and it is left
//            out of the shadow pass. 0 draw calls either way.
//   lit    : lit windows, shop windows, lamp glass (marked 1+DUSK_LIT: glows at Sunset and Night)
//   masses : extra storeys and solid roof furniture, each its OWN piece with a level top = its bounds' top, so world.ts's roof scan
//            registers it as a roof obstacle that is landable on top (the same rule as the old roof room and tank). They are VISUAL
//            storeys on the existing shell: footprint, collider, door spot and the walkable roof height (h + 0.23) do not change.
// Rules the kit keeps (tests/comic-facades.cjs): no level face in mid / fine / lit more than 0.4 m above the roof (the landing
// audit, tests/roof-landing.cjs); awnings slope 20 degrees or more; nothing but the front parapet in a def's `lane` (the roof
// ramp run on Bakery Row); colours come from COMIC_PAINT and the building schemes (no new palette).
import * as T from 'three';
import {rnd,pick,COMIC_PAINT,type Kit} from './comicProps';
import {softPrism,corners,type Corners} from './buildingShapes';
import {WALLS} from './walls';import type {Note} from './wallArt';

const K=COMIC_PAINT;
export const FACADE={ink:'#2c2433',iron:'#5f6a76',glass:'#3d5160',glassD:'#2c3e4c',lit:'#ffe9a8',lit2:'#ffd98a',/** the sky in a pane's upper half, its reflection streak */glassSky:'#5d7787',streak:'#8ea4b1'} as const;
/** Window panes that light up go into the shipped buildings' window paint (world.ts windowPaint: '#ffd294' at 0.26 at Sunset, '#ffc176'
 *  at 1.3 at Night, nothing by Day), so new and old buildings glow alike (owner Nov 28: "i like the colors of the windows of the old
 *  one"). They are put with this source colour (one of world.ts windowSources) and a tint that cancels it back to the painted glass. */
export const PANE_SOURCE='#365b56';
/** Night-only panes (a second share of windows that light after dark): the paint batch's warm machine glow at this weight, no dusk flag. */
export const PANE_NIGHT=.9;
type V=[number,number,number];
// ------------------------------------------------------------------------------------------------------------- the colour rule
// Owner, Nov 28: "the colors are too colorful, keep it simpler and not too many colors for the same buildings". A building is ONE
// wall tone + ONE accent, both picked by name from the two short lists below. Everything painted on it (awning, door, shutters,
// sign, balcony panels, cloth, flags) is the accent or a lighter / darker step of it (step(): the hue does not move). Roofs, decks,
// stone, iron, glass, lamp light, timber, plants and white cloth are NEUTRALS shared by every building. tests/comic-facades.cjs
// reads every colour a building is built with and fails on a third hue.
const h2=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
/** A lighter (t > 0: toward white) or darker (t < 0: toward black) step of a colour; the hue stays where it is. */
export const step=(h:string,t:number)=>'#'+h2(h).map(v=>Math.round(t>=0?v+(255-v)*t:v*(1+t)).toString(16).padStart(2,'0')).join('');
/** Wall tones: calm, pale versions of colours already in the comic palette. */
export const WALL_TONES={white:K.white,cream:K.cream,linen:'#efe5d0',sand:'#e7d5ae',butter:'#f8e4ba',clay:'#e8c7b4',blush:'#efb2a3',mist:'#c1d7e4',sage:'#bfd9d5',stone:'#cbd6df'} as const;
/** Accents: one per building; muted steps of the comic palette's navy, teal, terracotta, leaf, yellow, metal, red and violet. */
export const ACCENTS={navy:K.navy,teal:K.tealD,brick:'#a4522f',olive:'#5d7d58',mustard:'#c2933a',slate:'#5c7288',rose:'#b5656a',plum:'#7d6490'} as const;
/** Roof materials (neutral): [tiles, their dark step], and the flat deck under them. */
export const ROOF_TONES={tile:['#c56d4b','#944b37'],slate:['#74828d','#5b6872'],zinc:['#a7b2b6','#87939a'],moss:['#8a9a84','#6f7f6c']} as const;
/** Flat roofs are clay too (Dec 28 2026, owner: "clay roofs"): from the air they had the walls' own cream. Zinc stays a cool grey. */
const DECK={tile:'#d58a62',slate:'#cc9c82',zinc:'#b9c6d0',moss:'#cc9c82'} as const,TRIM_PALE='#e9e2d2';
export type WallTone=keyof typeof WALL_TONES;export type Accent=keyof typeof ACCENTS;export type RoofTone=keyof typeof ROOF_TONES;
/** Every colour that is not a wall tone or an accent step: the shared neutrals. */
export const NEUTRALS:readonly string[]=[K.white,K.cream,K.rope,K.stone,K.metal,K.wood,K.woodD,K.woodL,K.leaf,K.leafD,K.leafL,K.soil,K.chalk,TRIM_PALE,...Object.values(FACADE),...Object.values(ROOF_TONES).flat(),...Object.values(DECK)];
/** The whole paint set of a building, derived from its wall tone and its accent. */
export function facadePaint(wall:WallTone,accent:Accent,roof:RoofTone='tile'):FacadePaint{const w=WALLS.m?.TONES[wall]??WALL_TONES[wall],a=ACCENTS[accent],r=ROOF_TONES[roof],pale=wall==='white'||wall==='cream';
 return {wall:w,base:step(w,pale?-.05:-.07),trim:pale?TRIM_PALE:K.white,roof:r[0],roofD:r[1],deck:DECK[roof],accent:a,accent2:step(a,.5),awn:[a,K.white],door:step(a,-.2),shutter:a,sign:step(a,-.12),rail:FACADE.iron};}
const _c=new T.Color(),lin=new Map<string,readonly [number,number,number]>();
const rgb=(hex:string)=>{let v=lin.get(hex);if(!v){_c.set(hex);v=[_c.r,_c.g,_c.b];lin.set(hex,v);}return v;};

/** Flat-shaded painted triangles (a tint per triangle). */
export class Soup{
 p:number[]=[];n:number[]=[];t:number[]=[];
 tri(a:V,b:V,c:V,col:string){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz);
  if(l<1e-10)return;const k=rgb(col);this.p.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);for(let i=0;i<3;i++){this.n.push(nx/l,ny/l,nz/l);this.t.push(k[0],k[1],k[2]);}}
 get tris(){return this.p.length/9;}
 done():Kit|null{if(!this.p.length)return null;const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(this.p,3));geometry.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));
  return {geometry,tint:new Float32Array(this.t),triangles:this.p.length/9};}
}
/** The ground storey's skin: SKIN m proud of the wall (the shell's base prism); the ground storey's pieces are drawn on it. */
export const SKIN=.03;
/** Flicker fix (Nov 28 2026, owner: "a lot of them are flickering"): two faces of different colour or layer in one plane fight in the
 *  depth buffer as the camera moves. After a building is drawn, every panel (a run of triangles in one plane and one colour) that lies
 *  over an earlier face within `tol` of its plane is moved out along its normal to `tol` in front of it: 15 mm for the far layers
 *  (mid, lit) against the shell and each other, 3 mm for the near-only fine layer. The shell does not move. Returns the panels moved. */
export const STANDOFF={far:.015,fine:.003} as const;
export function standOff(fixed:T.BufferGeometry[],layers:{s:Soup;tol:number}[]):number{
 // faces in flat arrays: plane (normal id, d), bounds, 2D corners in the plane's basis, colour, layer; a hash grid of (normal, d bin, cell)
 let cap=4096,nf=0,D=new Float64Array(cap),BX=new Float64Array(cap*6),UV=new Float64Array(cap*6),NI=new Int32Array(cap),COL=new Float64Array(cap),LY=new Int32Array(cap),SEEN=new Int32Array(cap);
 const grow=()=>{cap*=2;const g=<A extends Float64Array|Int32Array>(o:A,k:number):A=>{const n=new (o.constructor as {new(n:number):A})(cap*k);n.set(o);return n;};D=g(D,1);BX=g(BX,6);UV=g(UV,6);NI=g(NI,1);COL=g(COL,1);LY=g(LY,1);SEEN=g(SEEN,1);};
 const normals:number[][]=[],nkey=new Map<number,number>(),grid=new Map<number,number[]>(),C=1.5,DB=.03;let moved=0,stamp=0;
 const normalId=(x:number,y:number,z:number)=>{const k=(Math.round(x*200)+201)*163216+(Math.round(y*200)+201)*404+(Math.round(z*200)+201);let id=nkey.get(k);
  if(id===undefined){id=normals.length;nkey.set(k,id);const a=Math.abs(x)<.9?[1,0,0]:[0,1,0],u=[y*a[2]-z*a[1],z*a[0]-x*a[2],x*a[1]-y*a[0]],l=Math.hypot(u[0],u[1],u[2]);u[0]/=l;u[1]/=l;u[2]/=l;
   normals.push([x,y,z,u[0],u[1],u[2],y*u[2]-z*u[1],z*u[0]-x*u[2],x*u[1]-y*u[0]]);}return id;};
 const near=(x:number,y:number,z:number)=>{const ids:number[]=[];const opts=[x,y,z].map(v=>{const r=v*200,f=r-Math.floor(r);return Math.abs(f-.5)<.12?[Math.floor(r),Math.ceil(r)]:[Math.round(r)];});
  for(const a of opts[0])for(const b of opts[1])for(const c of opts[2]){const id=nkey.get((a+201)*163216+(b+201)*404+(c+201));if(id!==undefined&&!ids.includes(id))ids.push(id);}return ids;};
 const hash=(n:number,q:number,x:number,y:number,z:number)=>(Math.imul(n+1,374761393)^Math.imul(q,668265263)^Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791))|0;
 const face=(p:ArrayLike<number>,o:number,n:number,col:number,layer:number)=>{if(nf>=cap)grow();const f=nf++,N=normals[n];D[f]=N[0]*p[o]+N[1]*p[o+1]+N[2]*p[o+2];NI[f]=n;COL[f]=col;LY[f]=layer;SEEN[f]=0;
  BX[f*6]=Math.min(p[o],p[o+3],p[o+6]);BX[f*6+1]=Math.max(p[o],p[o+3],p[o+6]);BX[f*6+2]=Math.min(p[o+1],p[o+4],p[o+7]);BX[f*6+3]=Math.max(p[o+1],p[o+4],p[o+7]);BX[f*6+4]=Math.min(p[o+2],p[o+5],p[o+8]);BX[f*6+5]=Math.max(p[o+2],p[o+5],p[o+8]);
  for(let k=0;k<3;k++){const x=p[o+k*3],y=p[o+k*3+1],z=p[o+k*3+2];UV[f*6+k*2]=x*N[3]+y*N[4]+z*N[5];UV[f*6+k*2+1]=x*N[6]+y*N[7]+z*N[8];}return f;};
 const insert=(f:number)=>{const n=NI[f],q=Math.floor(D[f]/DB);for(let x=Math.floor(BX[f*6]/C);x<=Math.floor(BX[f*6+1]/C);x++)for(let y=Math.floor(BX[f*6+2]/C);y<=Math.floor(BX[f*6+3]/C);y++)for(let z=Math.floor(BX[f*6+4]/C);z<=Math.floor(BX[f*6+5]/C);z++){const h=hash(n,q,x,y,z);let l=grid.get(h);if(!l)grid.set(h,l=[]);l.push(f);}};
 // separating axis in the plane (2 mm overlap needed): true when the two triangles do not overlap
 const apart=(e:number,f:number)=>{for(let t=0;t<2;t++){const s=t?f:e;for(let i=0;i<3;i++){const j=(i+1)%3,px=UV[s*6+i*2],py=UV[s*6+i*2+1],ax=-(UV[s*6+j*2+1]-py),ay=UV[s*6+j*2]-px,l=Math.hypot(ax,ay)||1;
   let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;for(let k=0;k<3;k++){const v=(UV[e*6+k*2]*ax+UV[e*6+k*2+1]*ay)/l;if(v<a0)a0=v;if(v>a1)a1=v;const w=(UV[f*6+k*2]*ax+UV[f*6+k*2+1]*ay)/l;if(w<b0)b0=w;if(w>b1)b1=w;}
   if(Math.min(a1,b1)-Math.max(a0,b0)<.002)return true;}}return false;};
 for(const g of fixed){const P=g.getAttribute('position'),I=g.index,n=I?I.count:P.count,p=new Float64Array(n*3);for(let i=0;i<n;i++){const j=I?I.getX(i):i;p[i*3]=P.getX(j);p[i*3+1]=P.getY(j);p[i*3+2]=P.getZ(j);}
  for(let o=0;o<p.length;o+=9){const ux=p[o+3]-p[o],uy=p[o+4]-p[o+1],uz=p[o+5]-p[o+2],vx=p[o+6]-p[o],vy=p[o+7]-p[o+1],vz=p[o+8]-p[o+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz);if(l<1e-9)continue;
   insert(face(p,o,normalId(nx/l,ny/l,nz/l),-1,0));}}
 let layerNo=1;
 for(const {s,tol} of layers){const layer=layerNo++,p=s.p,N=s.n,t=s.t,nt=p.length/9;let i=0;
  while(i<nt){const nx=N[i*9],ny=N[i*9+1],nz=N[i*9+2],n=normalId(nx,ny,nz),col=t[i*9]*1e6+t[i*9+1]*1e3+t[i*9+2],d0=nx*p[i*9]+ny*p[i*9+1]+nz*p[i*9+2];let j=i+1;
   while(j<nt&&N[j*9]*nx+N[j*9+1]*ny+N[j*9+2]*nz>.99999&&Math.abs(nx*p[j*9]+ny*p[j*9+1]+nz*p[j*9+2]-d0)<1e-5&&t[j*9]*1e6+t[j*9+1]*1e3+t[j*9+2]===col)j++;
   const f0=nf;for(let q=i;q<j;q++)face(p,q*9,n,col,layer);const f1=nf;
   let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9;for(let f=f0;f<f1;f++){x0=Math.min(x0,BX[f*6]);x1=Math.max(x1,BX[f*6+1]);y0=Math.min(y0,BX[f*6+2]);y1=Math.max(y1,BX[f*6+3]);z0=Math.min(z0,BX[f*6+4]);z1=Math.max(z1,BX[f*6+5]);}
   let push=0;
   for(let pass=0;pass<4;pass++){let need=0;const d=d0+push,id=++stamp,sx=nx*push,sy=ny*push,sz=nz*push;
    for(const nn of near(nx,ny,nz))for(let q=Math.floor((d-tol)/DB);q<=Math.floor((d+tol)/DB);q++)for(let x=Math.floor((x0+Math.min(0,sx)-tol)/C);x<=Math.floor((x1+Math.max(0,sx)+tol)/C);x++)for(let y=Math.floor((y0+Math.min(0,sy)-tol)/C);y<=Math.floor((y1+Math.max(0,sy)+tol)/C);y++)for(let z=Math.floor((z0+Math.min(0,sz)-tol)/C);z<=Math.floor((z1+Math.max(0,sz)+tol)/C);z++){
     const l=grid.get(hash(nn,q,x,y,z));if(!l)continue;
     for(let c=0;c<l.length;c++){const e=l[c];if(SEEN[e]===id)continue;SEEN[e]=id;if(LY[e]===layer&&COL[e]===col)continue;{const M=normals[NI[e]];if(M[0]*nx+M[1]*ny+M[2]*nz<.9995)continue;}const de=D[e];if(Math.abs(de-d)>=tol-1e-6)continue;
      if(BX[e*6+1]<x0+Math.min(0,sx)-tol||BX[e*6]>x1+Math.max(0,sx)+tol||BX[e*6+3]<y0+Math.min(0,sy)-tol||BX[e*6+2]>y1+Math.max(0,sy)+tol||BX[e*6+5]<z0+Math.min(0,sz)-tol||BX[e*6+4]>z1+Math.max(0,sz)+tol)continue;
      for(let f=f0;f<f1;f++)if(!apart(e,f)){if(de+tol-d>need)need=de+tol-d;break;}}}
    if(need<=0)break;push+=need+1e-4;}
   if(push>0){moved++;for(let q=i*9;q<j*9;q+=3){p[q]+=nx*push;p[q+1]+=ny*push;p[q+2]+=nz*push;}for(let f=f0;f<f1;f++){D[f]+=push;BX[f*6]+=Math.min(0,nx*push);BX[f*6+1]+=Math.max(0,nx*push);BX[f*6+2]+=Math.min(0,ny*push);BX[f*6+3]+=Math.max(0,ny*push);BX[f*6+4]+=Math.min(0,nz*push);BX[f*6+5]+=Math.max(0,nz*push);}}
   for(let f=f0;f<f1;f++)insert(f);i=j;}}
 return moved;}
export type Side='front'|'right'|'left'|'back';
export type FacadeSign={r:string;x:number;y:number;z:number;w:number;h:number;yaw:number};
export type FacadeSpot={x:number;y:number;z:number;floor:number;r:number;halo:number};
type BoxOpt={top?:string;nb?:boolean;nt?:boolean;back?:boolean};

/** The facade pen: draws in a wall's own frame (x along the wall seen from outside, y up, z out of the wall) into one of three layers. */
export class Fac{
 mid=new Soup();fine=new Soup();lit=new Soup();/** panes lit at Sunset and Night / at Night only */pane=new Soup();paneN=new Soup();s:Soup=this.mid;signs:FacadeSign[]=[];/** what stands out of the walls, for their shade (wallArt.ts) */B:Note[]=[];
 ox=0;oy=0;oz=0;ux=1;uz=0;
 at(ox:number,oy:number,oz:number,ux:number,uz:number){this.ox=ox;this.oy=oy;this.oz=oz;this.ux=ux;this.uz=uz;return this;}
 /** A wall of an upright box centred (cx, cz), w x d, from height y: local x is centred on that wall; `out` moves the frame off the wall
  *  (the ground storey draws on its skin, SKIN m proud of the wall). */
 face(side:Side,cx:number,cz:number,w:number,d:number,y=0,out=0){const W=w/2+out,D=d/2+out;return side==='front'?this.at(cx,y,cz+D,1,0):side==='right'?this.at(cx+W,y,cz,0,-1):side==='left'?this.at(cx-W,y,cz,0,1):this.at(cx,y,cz-D,-1,0);}
 /** A frame turned a quarter (its x = this frame's z): for boards that stick out of the wall. flip: facing the other way. */
 turned(x:number,y:number,z:number,flip=false){const o=this.W(x,y,z),g=new Fac();g.mid=this.mid;g.fine=this.fine;g.lit=this.lit;g.pane=this.pane;g.paneN=this.paneN;g.s=this.s;g.signs=this.signs;const k=flip?-1:1;return g.at(o[0],o[1],o[2],-this.uz*k,this.ux*k);}
 L(l:'mid'|'fine'|'lit'|'pane'|'paneN'){this.s=this[l];return this;}
 W(x:number,y:number,z:number):V{return [this.ox+x*this.ux-z*this.uz,this.oy+y,this.oz+x*this.uz+z*this.ux];}
 t3(a:V,b:V,c:V,col:string){this.s.tri(this.W(a[0],a[1],a[2]),this.W(b[0],b[1],b[2]),this.W(c[0],c[1],c[2]),col);return this;}
 q(a:V,b:V,c:V,d:V,col:string){return this.t3(a,b,c,col).t3(a,c,d,col);}
 /** A triangle / quad turned to face away from `ref`. */
 to(a:V,b:V,c:V,col:string,ref:V){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
  const s=(uy*vz-uz*vy)*((a[0]+b[0]+c[0])/3-ref[0])+(uz*vx-ux*vz)*((a[1]+b[1]+c[1])/3-ref[1])+(ux*vy-uy*vx)*((a[2]+b[2]+c[2])/3-ref[2]);return s<0?this.t3(a,c,b,col):this.t3(a,b,c,col);}
 qo(a:V,b:V,c:V,d:V,col:string,ref:V){return this.to(a,b,c,col,ref).to(a,c,d,col,ref);}
 /** Both sides of a triangle / quad (cloth, flags, boards). */
 t2(a:V,b:V,c:V,col:string,back=col){return this.t3(a,b,c,col).t3(a,c,b,back);}
 q2(a:V,b:V,c:V,d:V,col:string,back=col){return this.q(a,b,c,d,col).q(a,d,c,b,back);}
 /** A flat panel facing out. */
 pl(x0:number,x1:number,y0:number,y1:number,z:number,col:string){if(x0>x1){const s=x0;x0=x1;x1=s;}return this.q([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],col);}
 /** A box on the wall: front, sides, top, bottom (nb / nt drop the bottom / top; back adds the wall side). */
 bx(x0:number,x1:number,y0:number,y1:number,z0:number,z1:number,col:string,o:BoxOpt={}){if(z0<.02&&z1>.04)this.B.push([this.ox,this.oy,this.oz,this.ux,this.uz,x0,x1,y0,y1,z1]);
  this.q([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],col).q([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],col).q([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],col);
  if(!o.nt)this.q([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],o.top??col);if(!o.nb)this.q([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],col);
  if(o.back)this.q([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],col);return this;}
 /** A sloped sheet from its lower outer edge (ya, za) up to the wall edge (yb, zb); `under` adds the underside. */
 sl(x0:number,x1:number,ya:number,za:number,yb:number,zb:number,col:string,under?:string){this.q([x0,ya,za],[x1,ya,za],[x1,yb,zb],[x0,yb,zb],col);if(under)this.q([x1,ya,za],[x0,ya,za],[x0,yb,zb],[x1,yb,zb],under);return this;}
 /** A full disc fans from its first rim point, saving two triangles per flower without changing its outline. Arcs still need the centre. */
 fan(cx:number,cy:number,z:number,r:number,n:number,col:string,a0=0,a1=Math.PI*2,ry=r){const rim=a0===0&&a1===Math.PI*2?1:0,origin:V=[cx+rim*r,cy,z];
  for(let i=rim;i<n-rim;i++){const p=a0+(a1-a0)*i/n,q=a0+(a1-a0)*(i+1)/n;this.t3(origin,[cx+Math.cos(p)*r,cy+Math.sin(p)*ry,z],[cx+Math.cos(q)*r,cy+Math.sin(q)*ry,z],col);}return this;}
 /** An upright frustum at (x, z) in the wall's frame. */
 cyl(x:number,z:number,r0:number,r1:number,y0:number,y1:number,n:number,col:string,cap?:string){const P=(k:number,r:number,y:number):V=>{const a=k/n*Math.PI*2;return [x+Math.cos(a)*r,y,z+Math.sin(a)*r];},ref:V=[x,(y0+y1)/2,z];
  for(let k=0;k<n;k++){if(r0>1e-4)this.qo(P(k,r0,y0),P(k+1,r0,y0),P(k+1,r1,y1),P(k,r1,y1),col,ref);else this.to(P(k,r0,y0),P(k+1,r1,y1),P(k,r1,y1),col,ref);if(cap&&r1>1e-4)this.to([x,y1,z],P(k,r1,y1),P(k+1,r1,y1),cap,[x,y1-9,z]);}return this;}
 /** A thin square member from a to b (diamond section: no level face). */
 beam(a:V,b:V,r:number,col:string){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1e-6,d=[dx/l,dy/l,dz/l],u=Math.abs(d[1])>.9?[1,0,0]:[0,1,0];
  const s1=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]],l1=Math.hypot(s1[0],s1[1],s1[2]);for(let i=0;i<3;i++)s1[i]/=l1;
  const s2=[d[1]*s1[2]-d[2]*s1[1],d[2]*s1[0]-d[0]*s1[2],d[0]*s1[1]-d[1]*s1[0]],c:V=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],P=(e:V,i:number,j:number):V=>[e[0]+(s1[0]*i+s2[0]*j)*r,e[1]+(s1[1]*i+s2[1]*j)*r,e[2]+(s1[2]*i+s2[2]*j)*r];
  for(const [i,j,k,m] of [[1,0,0,-1],[0,-1,-1,0],[-1,0,0,1],[0,1,1,0]])this.qo(P(a,i,j),P(b,i,j),P(b,k,m),P(a,k,m),col,c);return this;}
 /** A small ball: three stacked six-sided bands. */
 orb(x:number,y:number,z:number,r:number,col:string,band=col){return this.cyl(x,z,r*.5,r*.95,y-r,y-r*.42,6,col).cyl(x,z,r*.95,r*.95,y-r*.42,y+r*.42,6,band).cyl(x,z,r*.95,r*.5,y+r*.42,y+r,6,col,col);}
 /** A lettering quad (a region of the street's atlas) just proud of the wall at (x, y, z). */
 sign(r:string,x:number,y:number,z:number,w:number,h:number){const o=this.W(x,y,z);this.signs.push({r,x:o[0],y:o[1],z:o[2],w,h,yaw:Math.atan2(-this.uz,this.ux)});return this;}
}

// ------------------------------------------------------------------------------------------------------------------- data types
export type FacadePaint={/** upper wall */wall:string;/** ground storey skin */base:string;trim:string;/** roof tiles / cornice cap */roof:string;/** its dark step (ridge boards, flues) */roofD:string;deck:string;accent:string;accent2:string;awn:readonly [string,string];door:string;shutter:string;/** fascia board */sign:string;rail:string};
/** A storey: its height and its windows left to right. A window is `kind+flag+flag`: kinds sash, shut, arch, bay, french, port,
 *  clock, blank; flags balc (a balcony: the window becomes a door), box (flower box), awn (its own little awning), hood, lit, dark. */
export type FacadeRow={h:number;win:string[];ww?:number;wh?:number};
/** An extra storey on the roof (metres in the building's frame, z toward the street): its own solid piece. */
export type MassRoof='flat'|'mansard'|'hip'|'gable'|'lean'|'spire';
/** plan `oct`: an eight-sided tower (flat, or a spire with a level cap). axis `z`: a gable whose end faces the street. lift: it stands
 *  on another mass of that height. tone: a lighter / darker step of the building's wall (never another hue). */
export type FacadeMass={x0:number;x1:number;z0:number;z1:number;h:number;roof:MassRoof;plan?:'box'|'oct';axis?:'x'|'z';lift?:number;tone?:number;rows?:FacadeRow[]};
/** Massing: what stands on the shell's roof (the shell itself never changes: its roof height is gameplay). */
export type ShapeKind='flat'|'attic'|'gable'|'lean'|'L'|'U'|'court'|'step'|'tower'|'twin'|'terrace';
export type RoofKind='tank'|'stairhead'|'flue'|'chimney'|'skylight'|'garden'|'aerial'|'dish'|'laundry'|'sign'|'vent'|'pergola';
/** A roof piece: kind, x, z (building frame), two sizes, and a lift above the roof (the height of the mass it stands on). */
export type RoofItem=readonly [kind:RoofKind,x:number,z:number,a?:number,b?:number,lift?:number];
export type ShopKind='bakery'|'boots'|'fish'|'kit'|'cafe'|'books'|'grocer'|'none';export type HangKind='bun'|'boot'|'fish'|'ball'|'cup'|'book';
export type FacadeDef={label:string;name:string;sub:string;/** the colour rule: one wall tone, one accent, a roof material */wall:WallTone;accent:Accent;roofTone?:RoofTone;
 /** kind `none`: a house / office front (door, windows, a name plate). arcade: arches in front of the ground storey. */
 shop:{kind:ShopKind;awn:'slope'|'box'|'scallop'|'none';stripes:number;hang:HangKind|'none';hangAt:-1|1;riser:'tile'|'panel'|'plank';arcade?:boolean};
 /** First street floor only. A shared supporters' balcony, a planted window row, or a planted house with a pitched porch. */
 front?:'stand'|'garden'|'porch';
 /** storeys: given, or laid out from the shell's height in the `win` style */rows?:FacadeRow[];win?:'sash'|'shut'|'arch'|'bay'|'french';
 shape:{kind:ShapeKind;roof?:MassRoof;side?:-1|1;h?:number;h2?:number;axis?:'x'|'z'};/** extra masses beyond the shape's */masses?:FacadeMass[];
 /** roof pieces beyond the shape's own clutter (clutter:false: none of its own; 'solid': only its tank / stair house, roofLife.ts furnishes the rest) */roof?:RoofItem[];clutter?:boolean|'solid';
 /** side walls that face a street: full windows and shop windows there too */shopSides?:readonly ('left'|'right')[];
 /** occasional accents only */side?:{right?:'mural'|'ad';left?:'mural'|'ad'};/** climbing plants: wall, x0, x1 (wall frame), y0, y1 */ivy?:readonly (readonly [Side,number,number,number,number])[];/** a line strung from the right-hand wall across the gap to the next building: its length (m) and height */span?:{kind:'bunting'|'laundry';len:number;y:number};
 /** the front roof edge: a parapet, a rail, or a false front (pediment, stepped gable, arched) */parapet:'plain'|'rail'|'none'|'pediment'|'stepped'|'arched';quoins?:boolean;
 words?:{mural?:string[];roof?:string;board?:string[]};
 /** A landmark's own entrance (its builder draws the doors): the ground storey leaves x +- w/2 clear, no kit door, no number plate.
  *  plate:false: no name plate either (a plain front whose name is on its own sign). */entry?:{x:number;w:number;plate?:boolean};
 /** A side wall that stands against a lower neighbour (one building in several volumes): no detail below this height. */blind?:{left?:number;right?:number};
 /** A strip of roof nothing solid may stand in (z0..z1 in the building frame): the roof ramp run. */lane?:readonly [number,number]};
export type FacadeBuild={/** panels the flicker pass moved off a face they shared a plane with */standoff:number;shell:{g:T.BufferGeometry;c:string}[];mid:Kit|null;fine:Kit|null;lit:Kit|null;/** window panes lit by the window paint (Sunset + Night) / at Night only */pane:Kit|null;paneN:Kit|null;masses:{kit:Kit;x0:number;x1:number;z0:number;z1:number;y0:number;top:number;kind:string;/** slope data for a later slide-off-the-roof feature: the roof form, the ridge's direction (gable: the slopes fall across it;
  lean: falls toward +z; hip / mansard / spire: toward every side), the eave height (the ridge / level top is `top`) */roof?:{kind:MassRoof;ridge:'x'|'z';eave:number}}[];
 signs:FacadeSign[];spots:FacadeSpot[];rows:FacadeRow[];paint:FacadePaint;tris:{shell:number;mid:number;fine:number;lit:number;pane:number;mass:number;far:number;near:number}};

// ----------------------------------------------------------------------------------------------------------------------- pieces
// cloth, flags, goods and blooms of the building being drawn: its accent, the accent's light step and whites (set by comicFacade)
let CLUB:readonly string[]=[K.white],BLOOM:readonly string[]=[K.white],CP=null as unknown as FacadePaint,CS=0;
/** A tuft of chunky leaves with a bloom or two (no level face). */
function tuft(f:Fac,x:number,y:number,z:number,s:number,seed:number,bloom=true){const g=[K.leaf,K.leafD,K.leafL];
 for(let i=0;i<4;i++){const a=(i-1.5)*.5+rnd(seed,i)*.3,c=g[i%3];f.t2([x-.07*s,y,z],[x+.07*s,y,z],[x+Math.sin(a)*.3*s,y+(.26+.1*rnd(seed,i+9))*s,z+.05*s*[1,-1,.55,-.55][i]],c);}
 if(bloom){const c=pick(BLOOM,seed,21);f.fan(x+.08*s,y+.2*s,z+.07*s,.065*s,5,c);f.fan(x-.1*s,y+.13*s,z+.07*s,.05*s,5,c);}}
function flowerBox(f:Fac,x:number,y:number,w:number,P:FacadePaint,seed:number){f.L('fine').bx(x-w/2-.04,x+w/2+.04,y-.24,y,.03,.3,pick([K.woodD,P.accent,P.trim],seed,31),{top:K.soil});
 const n=Math.max(2,Math.round(w/.3));for(let i=0;i<n;i++)tuft(f,x-w/2+(i+.5)*w/n,y,.17,.8,seed+i*5.3);}
/** A striped awning: one sheet of flat cloth strips (the stripes are colour, not separate pillows), valance, iron arms. */
export function awning(f:Fac,x0:number,x1:number,y:number,out:number,drop:number,n:number,c1:string,c2:string,style:'slope'|'box'|'scallop'='slope',arms=true){
 const sw=(x1-x0)/n,yb=y-drop,vd=style==='box'?.3:.2;f.L('mid');
 for(let i=0;i<n;i++){const a=x0+i*sw,b=a+sw,c=i%2?c2:c1;f.sl(a,b,yb,out,y,0,c,c);f.q2([a,yb-vd,out],[b,yb-vd,out],[b,yb,out],[a,yb,out],c);
  if(style==='scallop')f.q2([a,yb-vd,out],[a+sw*.24,yb-vd-.13,out],[b-sw*.24,yb-vd-.13,out],[b,yb-vd,out],c);}
 if(style!=='slope')for(const xx of [x0,x1])f.t2([xx,y,0],[xx,yb,0],[xx,yb,out],c1).q2([xx,yb-vd,0],[xx,yb-vd,out],[xx,yb,out],[xx,yb,0],c1);
 if(arms){f.L('fine');for(const xx of [x0+.07,x1-.07])f.beam([xx,yb-.03,out-.04],[xx,yb-.6,.02],.024,FACADE.iron).beam([xx,yb-.03,.02],[xx,yb-.03,out-.04],.02,FACADE.iron);f.beam([x0,yb,out],[x1,yb,out],.024,FACADE.iron);}}
/** One window. Returns true when it is lit. */
/** A window's frame paint: the building's accent or a soft neutral (never bright white; owner Nov 28). */
const frameCol=(P:FacadePaint,seed:number)=>rnd(seed,13)>.5?P.accent:step(P.trim,-.16);
/** Which panes light: about 40 % at Sunset (the window paint), 20 % more at Night only, the rest glass; `lit` / `dark` pin it. */
export function paneLayer(spec:string,seed:number):'mid'|'pane'|'paneN'{const parts=spec.split('+');if(parts.includes('lit'))return 'pane';if(parts.includes('dark'))return 'mid';
 const r=rnd(seed,1);return r>.6?'pane':r>.4?'paneN':'mid';}
/** Glass in a pane: blue-grey below, sky above (the same paint by Day whether it lights later or not). */
function glassPane(f:Fac,x0:number,x1:number,y:number,y1:number,z:number,arch:boolean){const ys=y+(y1-y)*.56,w=x1-x0;f.pl(x0,x1,y,ys,z,FACADE.glass).pl(x0,x1,ys,y1,z,FACADE.glassSky);if(arch)f.fan((x0+x1)/2,y1,z,w/2,7,FACADE.glassSky,0,Math.PI);}
/** What a lit window shows (fine layer, near only, between the glass and the glazing bars): curtains half drawn, a blind part way
 *  down, a plant or a lamp on the sill, someone looking out, a darker lower pane. Picked by position. */
function insideLit(f:Fac,x0:number,x1:number,y:number,y1:number,z:number,P:FacadePaint,seed:number){const w=x1-x0,h=y1-y,v=rnd(seed,6),I=FACADE.ink;
 if(v<.3){const c=pick([P.accent2,K.cream,P.accent],seed,7),cw=w*(.2+.12*rnd(seed,8));f.pl(x0,x0+cw,y,y1,z,c).pl(x1-cw,x1,y,y1,z,c).pl(x0,x1,y1-.1,y1,z,c);}
 else if(v<.5)f.pl(x0,x1,y1-h*(.22+.35*rnd(seed,9)),y1,z,K.cream).pl(x0,x1,y1-h*.04-h*(.22+.35*rnd(seed,9)),y1-h*(.22+.35*rnd(seed,9)),z,P.accent2);
 else if(v<.62){tuft(f,x0+w*(.25+.5*rnd(seed,10)),y+.02,z,.9,seed+3,rnd(seed,11)>.5);}
 else if(v<.72){const lx=x0+w*(.25+.5*rnd(seed,12));f.pl(lx-.02,lx+.02,y,y+.32,z,I).q([lx-.15,y+.32,z],[lx+.15,y+.32,z],[lx+.09,y+.5,z],[lx-.09,y+.5,z],I);}
 else if(v<.8){const px=x0+w*(.3+.4*rnd(seed,14));f.fan(px,y+h*.55,z,.12,6,I).q([px-.24,y,z],[px+.24,y,z],[px+.17,y+h*.42,z],[px-.17,y+h*.42,z],I);}
 else f.pl(x0,x1,y,y+h*.32,z,FACADE.glassD);}
export function windowPiece(f:Fac,spec:string,x:number,y:number,w:number,h:number,P:FacadePaint,seed:number,simple=false):boolean{
 const parts=spec.split('+'),kind=parts[0],has=(k:string)=>parts.includes(k);if(kind==='blank')return false;
 const layer=paneLayer(spec,seed),lit=layer!=='mid',G=()=>f.L(layer),fc=frameCol(P,seed);
 const x0=x-w/2,x1=x+w/2,y1=y+h;
 if(kind==='port'||kind==='clock'){const r=Math.min(w,h)/2,cy=y+h/2;f.L('mid').fan(x,cy,.04,r+.12,12,fc);
  if(kind==='clock'){f.fan(x,cy,.06,r,12,K.cream);f.L('fine');for(let i=0;i<12;i++){const a=i/12*Math.PI*2;f.fan(x+Math.cos(a)*r*.82,cy+Math.sin(a)*r*.82,.07,i%3?.03:.055,4,FACADE.ink);}
   f.q([x-.03,cy,.075],[x+.03,cy,.075],[x+.03,cy+r*.7,.075],[x-.03,cy+r*.7,.075],FACADE.ink).q([x,cy-.035,.075],[x+r*.5,cy-.035,.075],[x+r*.5,cy+.035,.075],[x,cy+.035,.075],FACADE.ink).fan(x,cy,.08,.06,6,P.accent);return false;}
  G().fan(x,cy,.07,r,12,lit?FACADE.glass:FACADE.glassSky);f.L('fine').pl(x-.028,x+.028,cy-r,cy+r,.1,fc).pl(x-r,x+r,cy-.028,cy+.028,.1,fc);return lit;}
 if(kind==='bay'){const z=.52,c=.24,yb=y-.3,yt=y1+.1;f.L('mid').bx(x0-.14,x1+.14,yb-.2,yb,0,z+.07,P.trim)
   .q([x0-.1,yb,0],[x0+c,yb,z],[x0+c,yt,z],[x0-.1,yt,0],P.trim).q([x1-c,yb,z],[x1+.1,yb,0],[x1+.1,yt,0],[x1-c,yt,z],P.trim).pl(x0+c,x1-c,yb,yt,z,P.trim)
   .sl(x0-.16,x1+.16,yt,z+.1,yt+.36,0,P.roof).t3([x0-.16,yt,z+.1],[x0-.16,yt+.36,0],[x0-.16,yt,0],P.roof).t3([x1+.16,yt,z+.1],[x1+.16,yt,0],[x1+.16,yt+.36,0],P.roof).pl(x0-.16,x1+.16,yt-.06,yt,z+.1,P.trim);
  G();glassPane(f,x0+c+.07,x1-c-.07,y,y1,z+.02,false);f.q([x0-.02,y,.12],[x0+c-.05,y,z-.06],[x0+c-.05,y1,z-.06],[x0-.02,y1,.12],FACADE.glass).q([x1-c+.05,y,z-.06],[x1+.02,y,.12],[x1+.02,y1,.12],[x1-c+.05,y1,z-.06],FACADE.glass);
  f.L('fine');if(lit)insideLit(f,x0+c+.07,x1-c-.07,y,y1,z+.035,P,seed);else f.q([x0+c+.2,y+h*.12,z+.035],[x0+c+.4,y+h*.12,z+.035],[x1-c-.2,y1-h*.12,z+.035],[x1-c-.4,y1-h*.12,z+.035],FACADE.streak);
  f.pl(x-.028,x+.028,y,y1,z+.05,fc).pl(x0+c+.07,x1-c-.07,y+h*.64,y+h*.64+.05,z+.05,fc);return lit;}
 const french=kind==='french',arch=kind==='arch',FZ=.09,GZ=.025,fy0=y-(french?0:.03),fy1=y1+(arch?0:.1);
 // the frame: four bars standing out of the wall round a pane set back in the reveal (their inner faces are the reveal)
 f.L('mid');{const X0=x0-.1,X1=x1+.1,top=arch?y1:fy1,outer=!simple;
  // front of the frame (left, right, bottom, top bars), the reveal round the pane, and (near the street) the frame's outer edge
  f.q([X0,fy0,FZ],[x0,fy0,FZ],[x0,top,FZ],[X0,top,FZ],fc).q([x1,fy0,FZ],[X1,fy0,FZ],[X1,top,FZ],[x1,top,FZ],fc);if(fy0<y-.005)f.q([x0,fy0,FZ],[x1,fy0,FZ],[x1,y,FZ],[x0,y,FZ],fc);
  if(!arch)f.q([x0,y1,FZ],[x1,y1,FZ],[x1,fy1,FZ],[x0,fy1,FZ],fc);
  f.q([x0,y,FZ],[x0,y,0],[x0,y1,0],[x0,y1,FZ],fc).q([x1,y,0],[x1,y,FZ],[x1,y1,FZ],[x1,y1,0],fc).q([x0,y,0],[x0,y,FZ],[x1,y,FZ],[x1,y,0],fc);if(!arch)f.q([x0,y1,FZ],[x0,y1,0],[x1,y1,0],[x1,y1,FZ],fc);
  if(outer){f.q([X0,fy0,0],[X0,fy0,FZ],[X0,top,FZ],[X0,top,0],fc).q([X1,fy0,FZ],[X1,fy0,0],[X1,top,0],[X1,top,FZ],fc);if(!arch)f.q([X0,fy1,FZ],[X1,fy1,FZ],[X1,fy1,0],[X0,fy1,0],fc);}}
 if(arch){const n=7,r0=w/2,r1=w/2+.1;for(let k=0;k<n;k++){const p=Math.PI*k/n,q=Math.PI*(k+1)/n,P0=(a:number,r:number,z:number):V=>[x+Math.cos(a)*r,y1+Math.sin(a)*r,z];
   f.q(P0(q,r0,FZ),P0(p,r0,FZ),P0(p,r1,FZ),P0(q,r1,FZ),fc).q(P0(p,r0,FZ),P0(q,r0,FZ),P0(q,r0,0),P0(p,r0,0),fc).q(P0(q,r1,FZ),P0(p,r1,FZ),P0(p,r1,0),P0(q,r1,0),fc);}}

 f.B.push([f.ox,f.oy,f.oz,f.ux,f.uz,x0-.1,x1+.1,fy0,arch?y1+w*.4:fy1,FZ,1]);G();glassPane(f,x0,x1,y,y1,GZ,arch);
 if(kind==='shut'){const sw=w*.5;f.L('mid');for(const xs of [x0-.1-sw,x1+.1])f.bx(xs,xs+sw,y,y1,0,.05,P.shutter,{nb:true,nt:true});
  if(!simple){f.L('fine');for(const xs of [x0-.1-sw,x1+.1])for(let i=1;i<=4;i++)f.pl(xs+.05,xs+sw-.05,y+h*i/5-.02,y+h*i/5+.02,.058,P.trim);}}
 if(has('awn'))awning(f,x0-.16,x1+.16,y1+.42,.6,.32,4,P.awn[0],P.awn[1],'slope',false);
 f.L('fine');if(!french)f.bx(x0-.16,x1+.16,y-.12,y-.03,0,.18,P.accent);
 if(simple){f.pl(x-.025,x+.025,y,y1,.06,fc);return lit;}
 if(lit)insideLit(f,x0,x1,y,y1,.04,P,seed);else f.q([x0+w*.12,y+h*.08,.04],[x0+w*.3,y+h*.08,.04],[x0+w*.72,y1-h*.1,.04],[x0+w*.54,y1-h*.1,.04],FACADE.streak);
 f.pl(x-.025,x+.025,y,y1,.06,fc);
 if(kind==='sash')f.pl(x0,x1,y+h*.5-.03,y+h*.5+.03,.06,fc);
 else f.pl(x0,x1,y+h*(french?.74:.66)-.025,y+h*(french?.74:.66)+.025,.06,fc);
 if(arch)for(const a of [Math.PI/4,Math.PI*3/4]){const ex=x+Math.cos(a)*w/2,ey=y1+Math.sin(a)*w/2;f.q([x-.02,y1,.06],[x+.02,y1,.06],[ex+.02,ey,.06],[ex-.02,ey,.06],fc);}
 if(has('hood')||kind==='sash'&&rnd(seed,8)>.55)f.bx(x0-.18,x1+.18,y1+.1,y1+.2,0,.17,P.trim);
 if(arch)f.bx(x-.1,x+.1,y1+w/2-.04,y1+w/2+.2,0,.12,P.accent);
 if(has('box'))flowerBox(f,x,y-.12,w,P,seed);
 return lit;}
/** A balcony: slab on brackets, one of three railings, and things on it (pots, washing, a ball, a club flag). */
export function balcony(f:Fac,x:number,y:number,w:number,P:FacadePaint,seed:number,kind=Math.floor(rnd(seed,41)*3)){
 const x0=x-w/2,x1=x+w/2,D=.74,rh=.94,I=FACADE.iron;f.L('mid').bx(x0,x1,y-.13,y,0,D,P.trim);
 f.L('fine');for(const b of [x0+.14,x1-.14])f.t2([b,y-.13,0],[b,y-.55,0],[b,y-.13,D*.85],I);
 if(kind===1){f.L('mid').bx(x0,x1,y,y+rh-.07,D-.07,D,P.accent2,{nb:true,back:true}).bx(x0,x0+.07,y,y+rh-.07,0,D-.07,P.accent2,{nb:true,back:true}).bx(x1-.07,x1,y,y+rh-.07,0,D-.07,P.accent2,{nb:true,back:true});
  f.L('fine').bx(x0-.03,x1+.03,y+rh-.07,y+rh,D-.1,D+.03,P.trim,{back:true}).fan(x,y+rh*.48,D+.005,.2,8,P.trim).fan(x,y+rh*.48,D+.01,.13,5,P.accent);}
 else{f.bx(x0,x1,y+rh-.05,y+rh,D-.06,D,P.rail,{back:true}).bx(x0,x0+.05,y+rh-.05,y+rh,0,D-.06,P.rail,{back:true}).bx(x1-.05,x1,y+rh-.05,y+rh,0,D-.06,P.rail,{back:true});
  if(kind===0){const n=Math.max(4,Math.round(w/.2));for(let i=0;i<=n;i++){const xb=x0+.03+(w-.06)*i/n;f.bx(xb-.017,xb+.017,y,y+rh-.05,D-.045,D-.012,P.rail,{nb:true,nt:true});}
   for(const zz of [D*.33,D*.66])for(const xb of [x0+.025,x1-.025])f.bx(xb-.017,xb+.017,y,y+rh-.05,zz-.017,zz+.017,P.rail,{nb:true,nt:true,back:true});}
  else{const n=Math.max(2,Math.round(w/.6));for(let i=0;i<n;i++){const a=x0+w*i/n,b=x0+w*(i+1)/n;f.beam([a,y,D-.03],[b,y+rh-.05,D-.03],.016,P.rail).beam([b,y,D-.03],[a,y+rh-.05,D-.03],.016,P.rail);if(i)f.bx(a-.02,a+.02,y,y+rh-.05,D-.05,D-.01,P.rail,{nb:true,nt:true});}
   f.bx(x0,x1,y+.06,y+.1,D-.05,D-.01,P.rail);}}
 // A shared gallery wears four club pennants in a line (Palm House, The Back Four). Keep the centre clear of laundry.
 if(w>3){const top=y+rh,z=D+.01;f.L('mid').beam([x0,top,D],[x1,top,D],.048,P.accent);for(const a of [x0,x,x1])f.beam([a,y,D],[a,top,D],.044,P.accent);for(let i=0;i<4;i++){const a=x+(i-2)*.64;f.t2([a,top,z],[a+.29,top-.74,z],[a+.58,top,z],i%2?K.white:P.accent);}}
 f.L('fine');const t=w>3?0:Math.floor(rnd(seed,42)*4),t2=w>3?2:(t+1+Math.floor(rnd(seed,43)*3))%4;
 for(const [k,side] of [[t,-1],[t2,1]] as const){const px=x+side*(w/2-.3);
  if(k===0){f.cyl(px,D-.3,.1,.14,y,y+.24,5,pick([K.woodD,K.cream,P.accent2,K.stone],seed,44+side),K.soil);tuft(f,px,y+.22,D-.3,1.1,seed+side*3.1);}
  else if(k===1){const n=w>1.5?3:2;for(let i=0;i<n;i++){const sx=x+side*.12+(i-(n-1)/2)*.36,c=pick(CLUB,seed,50+i+side),top=y+rh+.01,z=D+.012;
    f.q2([sx-.13,top-.46,z],[sx+.13,top-.46,z],[sx+.13,top,z],[sx-.13,top,z],c).t2([sx-.13,top,z],[sx-.24,top-.16,z],[sx-.13,top-.2,z],c).t2([sx+.13,top,z],[sx+.13,top-.2,z],[sx+.24,top-.16,z],c).pl(sx-.13,sx+.13,top-.3,top-.24,z+.004,K.white);}}
  else if(k===2)f.orb(px,y+.14,D-.32,.14,K.white,FACADE.ink);
  else{const a:V=[px,y+rh,D],b:V=[px+side*.2,y+rh+1.15,D+.5],c1=pick(CLUB,seed,60),c2=pick(CLUB,seed,61)===c1?K.white:pick(CLUB,seed,61);f.beam(a,b,.02,K.woodD);
   const m=(u:number,v:number):V=>[b[0]+side*(.02+.62*u),b[1]-.06-.42*v-.1*u,b[2]-.03];f.q2(m(0,0),m(1,0),m(1,.5),m(0,.5),c1).q2(m(0,.5),m(1,.5),m(1,1),m(0,1),c2);}}}
/** Goods in a shop window (fine layer), between x0..x1, from the sill y0 to y1, just in front of the lit back panel. */
function goods(f:Fac,kind:ShopKind,x0:number,x1:number,y0:number,y1:number,seed:number){f.L('fine');const w=x1-x0,h=y1-y0,mid=y0+h*.48;
 if(kind==='fish'){const s=(x:number,t:number,e=0):V=>[x,y0+.02+h*.42*t+e,.2-.14*t+e];f.q(s(x0+.04,0),s(x1-.04,0),s(x1-.04,1),s(x0+.04,1),K.white);
  const n=Math.max(3,Math.floor(w/.34));for(let i=0;i<n;i++)for(let r=0;r<2;r++){const cx=x0+(i+.5+(r?.25:0))*w/n,t=.28+r*.42,c=pick([K.metal,K.stone,CP.accent2,K.white,K.metal,CP.accent],seed,i*2+r),L=.15,e=.012;
   f.q(s(cx-L,t,e),s(cx,t-.13,e),s(cx+L*.7,t,e),s(cx,t+.13,e),c).t3(s(cx+L*.6,t,e),s(cx+L*1.25,t-.12,e),s(cx+L*1.25,t+.12,e),c);}
  for(let i=0;i<3;i++){const cx=x0+(i+.5)*w/3;f.pl(cx-.11,cx+.11,mid+.12,mid+.3,.06,K.cream).pl(cx-.07,cx+.07,mid+.19,mid+.22,.064,CP.accent);}return;}
 f.bx(x0+.03,x1-.03,mid-.03,mid,.02,.2,K.woodL);
 if(kind==='bakery'){const n=Math.max(3,Math.floor(w/.3));for(let i=0;i<n;i++){const cx=x0+(i+.5)*w/n,c=pick([K.wood,K.woodL,K.woodL,K.woodD],seed,i);
   if(i%3===2){f.cyl(cx,.11,.1,.1,y0,y0+.12,6,K.cream,K.white);f.cyl(cx,.11,.02,.02,y0+.12,y0+.2,4,CP.accent,CP.accent);}else f.bx(cx-.11,cx+.11,y0,y0+.11,.05,.17,c,{top:K.woodL,nb:true});
   if(i%2){f.cyl(cx,.11,.085,.04,mid,mid+.085,6,K.wood,K.woodL);f.pl(cx-.07,cx+.07,mid+.035,mid+.055,.2,K.cream);}else for(let j=0;j<3;j++)f.beam([cx-.06+j*.06,mid,.1],[cx-.1+j*.1,mid+.42,.07],.026,j%2?K.woodL:K.wood);}return;}
 if(kind==='boots'){const n=Math.max(3,Math.floor(w/.36)),boot=(cx:number,y:number,c:string)=>{f.bx(cx-.14,cx+.1,y,y+.08,.06,.15,c,{nb:true}).bx(cx+.0,cx+.1,y+.08,y+.2,.06,.15,c,{nb:true}).pl(cx-.14,cx+.1,y,y+.025,.154,K.white);};
  for(let i=0;i<n;i++){const cx=x0+(i+.5)*w/n;boot(cx,y0,pick(CLUB,seed,i));if(i%2)boot(cx,mid,pick(CLUB,seed,i+7));else f.orb(cx,mid+.12,.11,.12,K.white,FACADE.ink);}return;}
 if(kind==='books'){for(let r2=0;r2<2;r2++){const y=r2?mid:y0;let x=x0+.06,i=0;while(x<x1-.2){const bw=.09+.08*rnd(seed,i+r2*40),bh=.2+.12*rnd(seed,i+r2*40+9);f.bx(x,x+bw,y,y+bh,.05,.16,pick([CP.accent,K.cream,CP.accent2,K.woodD,K.stone],seed,i+r2*17),{nb:true});x+=bw+.014;i++;}}return;}
 if(kind==='cafe'){const n=Math.max(2,Math.floor(w/.42));for(let i=0;i<n;i++){const cx=x0+(i+.5)*w/n;if(i%2)f.cyl(cx,.11,.05,.07,y0,y0+.12,6,K.white,K.woodD);else f.cyl(cx,.11,.13,.13,y0,y0+.03,6,K.white,K.white).cyl(cx,.11,.1,.03,y0+.03,y0+.14,6,K.woodL,K.wood);
   f.cyl(cx,.11,.06,.08,mid,mid+.16,6,i%2?CP.accent2:K.cream,K.woodD);}return;}
 // Small produce in the window crates tapers to a single tip, with no tiny cap.
 if(kind==='grocer'){const n=Math.max(2,Math.floor(w/.75));for(let i=0;i<n;i++){const cx=x0+(i+.5)*w/n,c=pick([K.leaf,CP.accent2,K.woodL,K.leafL],seed,i);f.bx(cx-.24,cx+.24,y0,y0+.14,.04,.2,K.wood,{nb:true,top:K.woodD});for(let j=0;j<3;j++)f.cyl(cx-.15+j*.15,.12,.07,0,y0+.14,y0+.27,5,c);
   f.bx(cx-.2,cx+.2,mid,mid+.12,.04,.18,K.woodL,{nb:true,top:K.woodD});tuft(f,cx,mid+.1,.11,.7,seed+i,false);}return;}
 const n=Math.max(3,Math.floor(w/.38));f.beam([x0+.05,y1-.12,.1],[x1-.05,y1-.12,.1],.018,FACADE.iron);
 for(let i=0;i<n;i++){const cx=x0+(i+.5)*w/n,c=pick(CLUB,seed,i),c2=pick(CLUB,seed,i+5),top=y1-.14,z=.1;f.pl(cx-.13,cx+.13,top-.44,top,z,c).t3([cx-.13,top,z],[cx-.24,top-.16,z],[cx-.13,top-.2,z],c).t3([cx+.13,top,z],[cx+.13,top-.2,z],[cx+.24,top-.16,z],c);
  if(i%2)f.pl(cx-.035,cx+.035,top-.44,top,z+.004,c2);else f.pl(cx-.13,cx+.13,top-.26,top-.2,z+.004,c2);if(i%2===0)f.orb(cx,y0+.12,.11,.12,K.white,FACADE.ink);else for(let j=0;j<4;j++)f.bx(cx-.12,cx+.12,y0+j*.045,y0+j*.045+.04,.05,.17,j%2?c2:c,{nb:true});}}
/** A sign hanging from an iron bracket, at right angles to the wall: a painted shape, both faces. */
function hangingSign(f:Fac,kind:HangKind,x:number,y:number,P:FacadePaint){const I=FACADE.iron,R=1.02;
 f.L('fine').beam([x,y,0],[x,y,R],.028,I).beam([x,y-.42,.01],[x,y-.03,.5],.02,I).beam([x,y-.02,.34],[x,y-.2,.34],.012,I).beam([x,y-.02,.86],[x,y-.2,.86],.012,I).bx(x-.04,x+.04,y-.5,y+.06,0,.03,I);
 for(const flip of [false,true]){const g=f.turned(x+(flip?.012:-.012),y-.52,.6,flip).L('mid'),s=flip?-1:1,ref:V=[0,0,-5];
  if(kind==='bun'){g.fan(0,0,0,.33,10,K.wood).fan(0,0,.004,.27,10,K.woodL);g.pl(-.27,.27,-.045,.045,.008,K.cream).pl(-.045,.045,-.27,.27,.008,K.cream);}
  else if(kind==='ball'){g.fan(0,0,0,.33,12,FACADE.ink).fan(0,0,.004,.29,12,K.white).fan(0,0,.008,.09,5,FACADE.ink,Math.PI/2);for(let i=0;i<5;i++){const a=Math.PI/2+i*Math.PI*.4;g.fan(Math.cos(a)*.22,Math.sin(a)*.22,.008,.06,5,FACADE.ink,a);}}
  else if(kind==='fish'){g.qo([-.4*s,0,0],[-.05*s,.2,0],[.2*s,0,0],[-.05*s,-.2,0],P.accent,ref).to([.16*s,0,0],[.42*s,.17,0],[.42*s,-.17,0],P.accent,ref).fan(-.2*s,.04,.006,.04,5,K.white)
    .qo([-.12*s,.1,.005],[.04*s,.14,.005],[.1*s,0,.005],[-.02*s,-.02,.005],K.white,ref);}
  else if(kind==='cup'){g.pl(-.2,.16,-.2,.12,0,K.white).pl(-.26,.22,-.27,-.2,.004,P.accent).fan(.21*s,-.04,0,.1,6,K.white).pl(-.2,.16,.0,.05,.004,P.accent);}
  else if(kind==='book'){g.pl(-.32,.32,-.22,.22,0,P.accent).pl(-.27,-.02,-.17,.17,.004,K.cream).pl(.02,.27,-.17,.17,.004,K.cream);}
  else{g.pl(-.34*s,.14*s,-.26,-.06,0,P.accent).pl(-.04*s,.2*s,-.08,.3,0,P.accent).pl(-.34*s,.2*s,-.3,-.25,.004,K.white).pl(-.04*s,.2*s,.16,.22,.006,K.white);for(const dx of [-.28,-.12,.04])g.pl((dx-.03)*s,(dx+.03)*s,-.36,-.3,0,FACADE.ink);}}}
/** A wall lamp: bracket and a four-sided lantern; the glass goes in the lit layer. Returns the light's spot (wall frame). */
function wallLamp(f:Fac,x:number,y:number):V{const I=FACADE.iron,z=.34;f.L('fine').bx(x-.05,x+.05,y-.12,y+.16,0,.025,I).beam([x,y+.1,.02],[x,y+.1,z],.018,I).beam([x,y-.1,.02],[x,y+.08,z-.08],.014,I)
  .cyl(x,z,.11,.02,y-.02,y+.09,4,I).cyl(x,z,.05,.085,y-.3,y-.26,4,I);f.L('lit').cyl(x,z,.085,.105,y-.26,y-.02,4,FACADE.lit);return [x,y-.14,z];}
export function downpipe(f:Fac,x:number,y0:number,y1:number,col:string){f.L('fine').bx(x-.05,x+.05,y0,y1,.03,.13,col,{nb:true,nt:true}).bx(x-.11,x+.11,y1-.18,y1,.0,.19,col);for(let y=y0+.6;y<y1-.4;y+=2.1)f.bx(x-.075,x+.075,y,y+.07,0,.15,FACADE.iron,{nb:true});}
export function vent(f:Fac,x:number,y:number,col:string){f.L('fine').bx(x-.22,x+.22,y-.15,y+.15,0,.06,col);for(let i=0;i<3;i++)f.pl(x-.17,x+.17,y-.1+i*.08,y-.06+i*.08,.064,FACADE.glassD);}
/** A painted wall: sunburst, a big football, a line of lettering from the atlas. */
function mural(f:Fac,x0:number,x1:number,y0:number,y1:number,P:FacadePaint,region:string,ad:boolean){const w=x1-x0,h=y1-y0,cx=(x0+x1)/2;f.L('mid').pl(x0,x1,y0,y1,.02,ad?P.sign:P.accent2).pl(x0-.08,x1+.08,y0-.08,y0,.025,P.trim).pl(x0-.08,x1+.08,y1,y1+.08,.025,P.trim);
 const tw=Math.min(w*.92,4.4),th=tw/2.5,ty=y0+th/2+.06,by=y0+th+.12;
 if(!ad){const n=7;for(let i=0;i<n;i++){const a0=Math.PI*i/n,a1=Math.PI*(i+1)/n,R=Math.hypot(w/2,h);const c=(a:number):V=>{const dx=Math.cos(a),dy=Math.sin(a),t=Math.min(dx?Math.abs((w/2)/dx):R,dy?Math.abs((y1-by)/dy):R,R);return [cx+dx*t,by+dy*t,.03];};
    if(i%2===0)f.t3([cx,by,.03],c(a0),c(a1),P.accent);}
  const r=Math.min(h-th-.3,w*.3)*.5,cy=by+r+.05;f.fan(cx,cy,.04,r+.07,14,FACADE.ink).fan(cx,cy,.045,r,14,K.white).fan(cx,cy,.05,r*.3,5,FACADE.ink,Math.PI/2);for(let i=0;i<5;i++){const a=Math.PI/2+i*Math.PI*.4;f.fan(cx+Math.cos(a)*r*.78,cy+Math.sin(a)*r*.78,.05,r*.22,5,FACADE.ink,a);}}
 f.sign(region,cx,ad?(y0+y1)/2:ty,.05,ad?Math.min(w-.2,(h-.2)*2.5):tw,ad?Math.min(h-.2,(w-.2)/2.5):th);}
/** A climbing plant: clusters of chunky leaves wandering up a wall between x0..x1 (one leaf in three stays at distance). */
function ivy(f:Fac,x0:number,x1:number,y0:number,y1:number,seed:number){const n=Math.max(6,Math.round((y1-y0)/.3)),g=[K.leaf,K.leafD,K.leafL],w=x1-x0;
 for(let i=0;i<n;i++){const u=i/(n-1),y=y0+(y1-y0)*u,spread=.25+.75*Math.sin(u*Math.PI*.85+.3),cx=(x0+x1)/2+Math.sin(i*.8+seed)*w*.18;
  for(let k=0;k<4;k++){const lx=cx+(rnd(seed+i,k)-.5)*w*spread,ly=y+(rnd(seed+i,k+7)-.5)*.3,r=.15+.09*rnd(seed+i,k+13);if(lx<x0||lx>x1)continue;f.L(k===0?'mid':'fine').fan(lx,ly,.03+.012*k,r,4,g[(i+k)%3],rnd(seed+i,k+19)*1.5);}
  if(i%4===1)f.L('fine').fan(cx+w*.2*Math.sin(i),y,.08,.07,5,pick(BLOOM,seed,i));}
 f.L('fine').beam([(x0+x1)/2,y0-.3,.03],[(x0+x1)/2+Math.sin(seed)*w*.15,y0+(y1-y0)*.5,.03],.03,K.woodD);}
/** A sagging line from the wall at (x, y) straight out for `len` m: club pennants, or washing (shirts, towels). */
function spanLine(f:Fac,kind:'bunting'|'laundry',x:number,y:number,len:number,seed:number){const n=kind==='bunting'?Math.round(len/.42):Math.round(len/.62),sag=len*.07,at=(u:number):V=>[x,y-Math.sin(u*Math.PI)*sag,len*u];
 f.L('fine');for(let i=0;i<8;i++)f.beam(at(i/8),at((i+1)/8),.012,kind==='bunting'?K.rope:FACADE.ink);f.L('mid');
 for(let i=0;i<n;i++){const u0=(i+.12)/n,u1=(i+.88)/n,a=at(u0),b=at(u1),c=pick(CLUB,seed,i),m:V=[x,(a[1]+b[1])/2,(a[2]+b[2])/2];
  if(kind==='bunting')f.t2(a,b,[x,m[1]-.34,m[2]],i%2?c:pick([K.white,K.cream,K.rope],seed,i+30));
  else if(i%4===3)f.q2([x,a[1]-.6,a[2]],[x,b[1]-.6,b[2]],b,a,i%8===3?K.white:K.cream);
  else{const h=.5,w=(b[2]-a[2])*.3;f.q2([x,m[1]-h,m[2]-w],[x,m[1]-h,m[2]+w],[x,m[1]-.02,m[2]+w],[x,m[1]-.02,m[2]-w],c).t2([x,m[1]-.02,m[2]-w],[x,m[1]-.2,m[2]-w*1.9],[x,m[1]-.24,m[2]-w],c).t2([x,m[1]-.02,m[2]+w],[x,m[1]-.24,m[2]+w],[x,m[1]-.2,m[2]+w*1.9],c)
    .q2([x+.004,m[1]-.34,m[2]-w],[x+.004,m[1]-.34,m[2]+w],[x+.004,m[1]-.27,m[2]+w],[x+.004,m[1]-.27,m[2]-w],K.white,c);}}}
/** The ground storey: pilasters, fascia with the shop's name, stall riser, lit display windows with goods, recessed door with a
 *  lit transom and a step, awning, hanging sign, menu board, wall lamp. */
function shopFront(f:Fac,def:FacadeDef,L:number,R:number,H:number,doorX:number,seed:number,spots:FacadeSpot[]){const P=CP,S=def.shop,E=def.entry,run=R-L,yF=H-.82,dw=E?E.w/2:.66,r=`fascia:${CS}`;if(E)doorX=E.x;
 const plain=S.kind==='none';f.L('mid').bx(L-.05,R+.05,H-.14,H-.04,0,.22,P.trim);if(plain){if(E?.plate!==false){const px=E?Math.max(L+1.7,Math.min(R-1.7,E.x<=0?E.x+dw+2.2:E.x-dw-2.2)):doorX;f.bx(px-1.55,px+1.55,yF+.14,H-.2,0,.06,P.sign);f.sign(r,px,yF+.4,.07,2.9,2.9/8);}}else{f.bx(L,R,yF,H-.14,0,.13,P.sign);f.sign(r,(L+R)/2,yF+.34,.14,Math.min(run-.5,4.9),Math.min(run-.5,4.9)/8);}
 const piers=[L,doorX-dw-.3,doorX+dw+.02,R-.28];for(const px of piers)f.L('mid').bx(px,px+.28,.38,yF,0,.12,P.trim,{nb:true,nt:true});
 // A little gable projecting over the house name. The braces end on the wall above the door and lamp.
 if(def.front==='porch'&&plain&&!E){const peak:V=[doorX,H+.43,.66];for(const side of [-1,1]){
  const x=doorX+side*Math.min(1.24,doorX-L-.02),e:V=[x,H-.04,.66];
  f.L('mid').q2(e,peak,[doorX,H+.43,0],[x,H-.04,0],P.roof).t2(e,[doorX,H-.04,.66],peak,P.base).beam(e,peak,.055,P.trim);
  f.L('fine').beam(e,[x,H-.16,.17],.032,P.accent);}}
 // door: reveal, leaf with panels, lit transom, step, number
 if(!E){const dt=Math.min(2.62,yF-.1),dl=dt-.54;f.L('mid').pl(doorX-dw,doorX+dw,.16,dt,.02,FACADE.glassD).bx(doorX-dw-.12,doorX+dw+.12,0,.16,0,.82,P.trim);
 f.L('fine').bx(doorX-dw+.07,doorX+dw-.07,.16,dl,.02,.07,P.door,{nb:true});for(const [a,b] of [[.3,.95],[1.08,dl-.13]])for(const s of [-1,1])f.pl(doorX+s*.08,doorX+s*(dw-.16),a,b,.074,a>1&&S.kind!=='fish'?FACADE.glass:P.accent2);
 f.orb(doorX+dw-.2,1.05,.1,.04,K.rope);f.L('pane').pl(doorX-dw+.07,doorX+dw-.07,dl+.06,dt-.06,.04,FACADE.glassSky);f.L('fine').pl(doorX-.02,doorX+.02,dl+.06,dt-.06,.045,P.trim).bx(doorX-dw-.02,doorX+dw+.02,dt,dt+.08,0,.1,P.trim);}
 // display bays between the piers
 const bays:[number,number][]=[[L+.28,doorX-dw-.3],[doorX+dw+.3,R-.28]],sill=S.riser==='plank'?.86:1.02,top=yF-.12;
 for(const [a,b] of bays){if(b-a<.7)continue;if(S.kind==='none'){if(b-a<1.6)continue;const n=Math.max(1,Math.round((b-a)/2.6)),k=def.win==='shut'&&(b-a)/n>2.3?'shut':'sash',low=yF-1.75<.8/* a one-storey cottage (looks audit, Dec 22 2026): the height came out under zero, so only the sill and the shutters' edges showed on a blank wall */;
   for(let i=0;i<n;i++)windowPiece(f,k,a+(b-a)*(i+.5)/n,low?.9:1.1,Math.min(1,(b-a)/n-.7),low?Math.max(.6,yF-.88):Math.min(1.55,yF-1.75),P,seed+a*5.1+i);continue;}const tc=S.riser==='tile'?K.white:S.riser==='panel'?P.accent2:K.wood;f.L('mid').bx(a,b,.38,sill,0,.1,tc,{nb:true,top:P.trim});
  f.L('fine');if(S.riser==='tile'){const n=Math.round((b-a)/.32);for(let i=0;i<n;i++)for(let j=0;j<2;j++)if((i+j)%2)f.pl(a+(b-a)*i/n,a+(b-a)*(i+1)/n,.38+j*(sill-.38)/2,.38+(j+1)*(sill-.38)/2,.104,P.accent);}
  else if(S.riser==='panel'){const n=Math.max(1,Math.round((b-a)/1.1));for(let i=0;i<n;i++)f.pl(a+(b-a)*i/n+.1,a+(b-a)*(i+1)/n-.1,.48,sill-.1,.104,P.accent);}
  else for(let i=1;i<3;i++)f.pl(a,b,.38+i*(sill-.38)/3-.012,.38+i*(sill-.38)/3+.012,.104,K.woodD);
  f.L('pane').pl(a,b,sill,top,.03,FACADE.glassSky);goods(f,S.kind,a+.06,b-.06,sill,top-.5,seed+a*3.3);
  f.L('fine').bx(a-.02,b+.02,sill-.05,sill+.03,.0,.2,P.trim).pl(a,b,top-.5,top-.44,.19,P.trim);const n=Math.max(1,Math.round((b-a)/1.25));for(let i=0;i<=n;i++){const mx=a+(b-a)*i/n;f.bx(mx-.035,mx+.035,sill,top,.14,.2,P.trim,{nb:true,nt:true});}
  f.bx(a-.02,b+.02,top,top+.08,0,.2,P.trim);}
 // awning over the bays, split at the door when there is room
 if(S.awn!=='none'&&!plain&&!S.arcade){if(E){for(const [a,b] of [[L+.05,doorX-dw-.2],[doorX+dw+.2,R-.05]])if(b-a>1.4)awning(f,a,b,yF-.02,1.28,.52,Math.max(2,Math.round(S.stripes*(b-a)/run)),P.awn[0],P.awn[1],S.awn);}else awning(f,L+.05,R-.05,yF-.02,1.28,.52,S.stripes,P.awn[0],P.awn[1],S.awn);}
 if(S.hang!=='none'&&!plain)hangingSign(f,S.hang,S.hangAt<0?L+.2:R-.2,H+.9,P);
 if(!plain){const b0=doorX+(doorX<0?1:-1)*(dw+.62),bx=S.arcade?arcadePiers(L,R,doorX).reduce((a,x)=>Math.abs(x-b0)<Math.abs(a-b0)?x:a,1e9):b0,/* on an arcade's pier, on the wall, or on the front of the display window it hangs over (it stood behind the glazing bars and the goods) */z=S.arcade?ARC.z:S.kind!=='none'&&bays.some(([a,b])=>b-a>=.7&&bx+.36>a-.02&&bx-.36<b+.02)?.21:0;f.L('fine').bx(bx-.36,bx+.36,1.28,1.82,z,z+.045,K.woodD);f.sign(`board:${CS}`,bx,1.55,z+.05,.66,.42);}
 const lx=doorX-(doorX<0?1:-1)*(dw+.2),lp=wallLamp(f,Math.max(L+.14,Math.min(R-.14,lx)),2.5),o=f.W(lp[0],lp[1],lp[2]);spots.push({x:o[0],y:o[1],z:o[2],floor:.03,r:2.2,halo:.5});
 if(!plain){const c=f.W((L+R)/2,1.4,1.3);spots.push({x:c[0],y:c[1],z:c[2],floor:.03,r:3.6,halo:0});}
 if(!E)f.L('fine').bx(doorX+dw+.16,doorX+dw+.38,1.9,2.08,0,.03,K.cream).pl(doorX+dw+.2,doorX+dw+.34,1.94,2.04,.034,P.sign);if(S.arcade)arcade(f,L,R,yF,doorX,P);}
/** Windows across a wall run for one storey. */
function storey(f:Fac,row:FacadeRow,L:number,R:number,y:number,P:FacadePaint,seed:number,simple=false){const n=row.win.length,run=R-L;
 for(let c=0;c<n;c++){const spec=row.win[c],x=L+(c+.5)*run/n,balc=spec.includes('balc'),kind=spec.split('+')[0],ww=row.ww??(kind==='bay'?1.5:kind==='french'||balc?1.15:1.0);
  if(kind==='port'||kind==='clock'){const d=Math.min(row.wh??1.0,row.h-.7);windowPiece(f,spec,x,y+(row.h-d)/2,d,d,P,seed+c*7.7,simple);continue;}
  if(balc){const wh=row.h-.95;windowPiece(f,'french'+spec.slice(kind.length),x,y+.17,ww,wh,P,seed+c*7.7,simple);balcony(f,x,y+.17,Math.min(run/n-.25,ww+.95),P,seed+c*7.7);continue;}
  const wh=Math.min(row.wh??1.5,row.h-.95),sill=kind==='french'?y+.17:y+(row.h-wh)*.5;windowPiece(f,spec,x,sill,ww,kind==='french'?row.h-.95:wh,P,seed+c*7.7,simple);}}

/** Pitched roofs are pitched in earnest (27 degrees or more): the landing audit reads a shallow slope as a deck to stand on. */
const gableRise=(half:number)=>Math.min(3.4,Math.max(1.2,half*.56)),leanRise=(depth:number)=>Math.min(3.2,Math.max(1.1,(depth-.95)*.56));
/** How much of a mass's height is roof (its walls stop below it). */
function massSkirt(m:FacadeMass){const a=(m.x1-m.x0)/2,b=(m.z1-m.z0)/2;return m.roof==='flat'?.42:m.plan==='oct'?1.5:m.roof==='mansard'?1.05:m.roof==='gable'?gableRise(m.axis==='z'?a:b):m.roof==='lean'?leanRise(b*2):1.2;}
/** An extra storey: body, eave, and a flat (parapet), mansard, hipped, gabled or lean-to roof, or an eight-sided tower with a
 *  spire. Every one has a LEVEL top at its bounds' top (the landing audit: a rider stands on it). Its own Kit. */
const lerp3=(p:V,q:V,u:number):V=>[p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u,p[2]+(q[2]-p[2])*u];
function massKit(m:FacadeMass,P:FacadePaint):Kit{const g=new Fac(),wall=m.tone?step(P.wall,m.tone):P.wall,rp=P.roof,h=m.h,sk=massSkirt(m),yb=h-sk,ya=yb+.05;let a=(m.x1-m.x0)/2,b=(m.z1-m.z0)/2;g.at(0,0,0,1,0);
 if(m.plan==='oct'){const c=Math.min(a,b)*.42,flat=m.roof==='flat',e=Math.min(a,b)-.62;
  const ring=(o:number,y:number):V[]=>{const A=a+o,B=b+o,C=Math.max(.05,c+o*.41);return [[-A+C,y,B],[A-C,y,B],[A,y,B-C],[A,y,-B+C],[A-C,y,-B],[-A+C,y,-B],[-A,y,-B+C],[-A,y,B-C]];};
  const band=(r0:V[],r1:V[],col:string)=>{for(let i=0;i<8;i++){const j=(i+1)%8;g.q(r0[i],r0[j],r1[j],r1[i],col);}},cap=(r0:V[],y:number,col:string)=>{for(let i=0;i<8;i++)g.t3([0,y,0],r0[i],r0[(i+1)%8],col);};
  band(ring(0,0),ring(0,yb),wall);
  if(flat){band(ring(.08,yb),ring(.08,h),P.trim);cap(ring(.08,h),h,P.deck);}
  else{band(ring(.16,yb-.09),ring(.16,ya),P.trim);const top=ring(-e,h);band(ring(.16,ya),top,rp);cap(top,h,P.roofD);
   {const i0=ring(0,yb-.09),o0=ring(.16,yb-.09);for(let i=0;i<8;i++){const j=(i+1)%8;g.qo(i0[i],i0[j],o0[j],o0[i],P.trim,[0,yb+5,0]);}}/* the soffit: no slit under the eave */
   for(let i=0;i<8;i++){const o=ring(.16,ya)[i],t2=top[i];g.beam(lerp3(o,t2,.03),lerp3(o,t2,.96),.04,P.roofD);}}/* hip caps up the spire */
  return g.mid.done()!;}
 if(m.roof==='flat'){g.bx(-a,a,0,h-.3,-b,b,wall,{nb:true,back:true,top:P.deck});
  g.bx(-a-.07,a+.07,h-.42,h,b-.2,b+.07,P.trim,{back:true}).bx(-a-.07,a+.07,h-.42,h,-b-.07,-b+.2,P.trim,{back:true}).bx(-a-.07,-a+.2,h-.42,h,-b+.2,b-.2,P.trim).bx(a-.2,a+.07,h-.42,h,-b+.2,b-.2,P.trim);return g.mid.done()!;}
 if(m.axis==='z'){g.at(0,0,0,0,1);const s=a;a=b;b=s;}
 const A=a+.16,B=b+.16,TH=.12,rd=P.roofD,ctr:V=[0,(yb+h)/2,0];
 // Roof surfaces in courses (Nov 28, owner: "the roof has a gap", a blank sheet): a sheet from its eave edge (e0, e1) up to its top edge
 // (t1, t0) in strips, each a course of tile / slate in the roof paint with a dark lap line in its own dark step (the two roof
 // neutrals, no new colour); `under`: the sheet's underside TH below and its eave fascia, so the roof has thickness.
 const lerp=(p:V,q:V,u:number):V=>[p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u,p[2]+(q[2]-p[2])*u];
 const sheet=(e0:V,e1:V,t1:V,t0:V,under:boolean)=>{const L=Math.hypot(t0[1]-e0[1],t0[2]-e0[2],t0[0]-e0[0]),n=Math.max(2,Math.round(L/.38)),lap=Math.min(.3,.07/(L/n));
  for(let i=0;i<n;i++){const u0=i/n,u1=(i+1)/n,um=u1-lap*(u1-u0);
   g.qo(lerp(e0,t0,u0),lerp(e1,t1,u0),lerp(e1,t1,um),lerp(e0,t0,um),rp,ctr).qo(lerp(e0,t0,um),lerp(e1,t1,um),lerp(e1,t1,u1),lerp(e0,t0,u1),rd,ctr);}
  if(under){const dn=(p:V):V=>[p[0],p[1]-TH,p[2]],above:V=[ctr[0],h+20,ctr[2]];g.qo(dn(e0),dn(e1),dn(t1),dn(t0),rd,above);
   g.qo(e0,e1,dn(e1),dn(e0),P.trim,ctr);}};
 const verge=(x:number,pts:V[])=>{for(let i=0;i<pts.length-1;i++){const p=pts[i],q=pts[i+1];g.qo([x,p[1],p[2]],[x,q[1],q[2]],[x,q[1]-TH,q[2]],[x,p[1]-TH,p[2]],P.trim,[0,p[1]-TH*.5,(p[2]+q[2])/2]);}};
 const wallUp=(x:number,poly:[number,number][])=>{for(let i=1;i<poly.length-1;i++)g.to([x,poly[0][1],poly[0][0]],[x,poly[i][1],poly[i][0]],[x,poly[i+1][1],poly[i+1][0]],wall,ctr);};
 const gutter=(z:number)=>g.beam([-A,ya-.06,z],[A,ya-.06,z],.035,FACADE.iron);
 if(m.roof==='gable'){const t=.3,yr=(z:number)=>ya+(B-Math.abs(z))/(B-t)*(h-ya);g.bx(-a,a,0,yb,-b,b,wall,{nb:true,nt:true,back:true}).bx(-A,A,yb-.09,ya,-B,B,P.trim,{back:true,nt:true});
  sheet([-A,ya,B],[A,ya,B],[A,h,t],[-A,h,t],true);sheet([A,ya,-B],[-A,ya,-B],[-A,h,-t],[A,h,-t],true);g.q([-A,h,t],[A,h,t],[A,h,-t],[-A,h,-t],rd);
  // the gable ends: the wall rises to the roof (into its thickness), barge boards along both slopes hide the junction
  for(const x of [a,-a])wallUp(x,[[b,yb],[b,yr(b)-.02],[t,h-.02],[-t,h-.02],[-b,yr(b)-.02],[-b,yb]]);
  for(const x of [A,-A])verge(x,[[x,ya,B],[x,h,t],[x,h,-t],[x,ya,-B]]);gutter(B+.04);gutter(-B-.04);}
 else if(m.roof==='lean'){const zt=-b+.95,yr=(z:number)=>z<=zt?h:ya+(B-z)/(B-zt)*(h-ya);g.bx(-a,a,0,yb,-b,b,wall,{nb:true,nt:true,back:true}).bx(-A,A,yb-.09,ya,b-.1,B,P.trim,{back:true});
  sheet([-A,ya,B],[A,ya,B],[A,h,zt],[-A,h,zt],true);g.bx(-A,A,h-TH,h,-B,zt,rd,{back:true});
  g.q([a,yb,-b],[-a,yb,-b],[-a,h-TH,-b],[a,h-TH,-b],wall);
  for(const x of [a,-a])wallUp(x,[[b,yb],[b,yr(b)-.02],[zt,h-.02],[-b,h-.02],[-b,yb]]);
  for(const x of [A,-A])verge(x,[[x,ya,B],[x,h,zt]]);gutter(B+.04);}
 else{const e=m.roof==='mansard'?.6:Math.min(a,b)*.6;
  g.bx(-a,a,0,yb,-b,b,wall,{nb:true,nt:true,back:true}).bx(-A,A,yb-.09,ya,-B,B,P.trim,{back:true});
  sheet([-A,ya,B],[A,ya,B],[a-e,h,b-e],[-a+e,h,b-e],false);sheet([A,ya,-B],[-A,ya,-B],[-a+e,h,-b+e],[a-e,h,-b+e],false);
  sheet([A,ya,B],[A,ya,-B],[a-e,h,-b+e],[a-e,h,b-e],false);sheet([-A,ya,-B],[-A,ya,B],[-a+e,h,b-e],[-a+e,h,-b+e],false);
  g.q([-a+e,h,b-e],[a-e,h,b-e],[a-e,h,-b+e],[-a+e,h,-b+e],P.deck);
  // hip caps on the four corners (kept under the level top)
  for(const [sx,sz] of [[1,1],[1,-1],[-1,1],[-1,-1]]){const lo:V=[sx*A,ya+.02,sz*B],hi:V=[sx*(a-e),h-.06,sz*(b-e)];g.beam(lerp(lo,hi,.02),lerp(lo,hi,.97),.045,rd);}
  gutter(B+.04);gutter(-B-.04);}
 return g.mid.done()!;}

/** Solid roof furniture with a level top: each its own Kit (a roof obstacle; landable when 0.9 m or more across). */
function solidKit(kind:RoofKind,a:number,b:number,P:FacadePaint,seed:number):{kit:Kit;w:number;d:number;top:number}|null{const g=new Fac();g.at(0,0,0,1,0);
 if(kind==='tank'){const r=a/2,h=b;for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]])g.bx(sx*r*.6-.05,sx*r*.6+.05,0,.5,sz*r*.6-.05,sz*r*.6+.05,FACADE.iron,{nb:true,nt:true,back:true});
  g.cyl(0,0,r,r,.45,.45+h*.3,8,K.metal).cyl(0,0,r+.03,r+.03,.45+h*.3,.45+h*.42,8,P.trim).cyl(0,0,r,r,.45+h*.42,.45+h,8,K.metal,P.trim);return {kit:g.mid.done()!,w:a,d:a,top:.45+h};}
 if(kind==='stairhead'){const x=a/2,z=b/2,h=2.25;g.bx(-x,x,0,h-.14,-z,z,P.wall,{nb:true,nt:true,back:true}).bx(-x-.12,x+.12,h-.14,h,-z-.12,z+.12,P.trim,{back:true,top:P.deck});return {kit:g.mid.done()!,w:a+.24,d:b+.24,top:h};}
 if(kind==='flue'){const x=a/2,h=b;g.bx(-x,x,0,h-.3,-x,x,P.roof,{nb:true,nt:true,back:true}).bx(-x-.07,x+.07,h-.3,h-.16,-x-.07,x+.07,P.trim,{back:true});
  g.to([-x,h-.16,-x],[x,h-.16,-x],[0,h,0],P.roofD,[0,0,0]).to([x,h-.16,-x],[x,h-.16,x],[0,h,0],P.roofD,[0,0,0]).to([x,h-.16,x],[-x,h-.16,x],[0,h,0],P.roofD,[0,0,0]).to([-x,h-.16,x],[-x,h-.16,-x],[0,h,0],P.roofD,[0,0,0]);
  void seed;return {kit:g.mid.done()!,w:a+.14,d:a+.14,top:h};}
 return null;}
/** Roof clutter with no level top above 0.38 m (walk-through decoration): drawn into the facade's own layers at (x, y, z). */
function roofDeco(f:Fac,it:RoofItem,y:number,def:FacadeDef,seed:number,spots:FacadeSpot[]){const [kind,x,z,a=1,b=1]=it,P=CP,I=FACADE.iron;f.at(x,y,z,1,0);
 if(kind==='chimney'){f.L('mid').bx(-.21,.21,0,a,-.21,.21,P.roof,{nb:true,nt:true,back:true}).bx(-.26,.26,a,a+.1,-.26,.26,P.trim,{nt:true,back:true});for(const s of [-.1,.1])f.cyl(s,0,.07,.09,a+.1,a+.42,5,P.roofD);f.to([-.26,a+.1,-.26],[.26,a+.1,-.26],[0,a+.24,0],P.trim,[0,0,0]).to([.26,a+.1,-.26],[.26,a+.1,.26],[0,a+.24,0],P.trim,[0,0,0]).to([.26,a+.1,.26],[-.26,a+.1,.26],[0,a+.24,0],P.trim,[0,0,0]).to([-.26,a+.1,.26],[-.26,a+.1,-.26],[0,a+.24,0],P.trim,[0,0,0]);}
 else if(kind==='skylight'){const hx=a/2,hz=b/2;f.L('mid').bx(-hx,hx,0,.12,-hz,hz,P.trim,{nb:true,nt:true,back:true});f.L('lit').q([-hx,.12,hz],[hx,.12,hz],[hx,.36,0],[-hx,.36,0],FACADE.lit).q([hx,.12,-hz],[-hx,.12,-hz],[-hx,.36,0],[hx,.36,0],FACADE.lit2);
  f.L('mid').t3([hx,.12,hz],[hx,.12,-hz],[hx,.36,0],P.trim).t3([-hx,.12,-hz],[-hx,.12,hz],[-hx,.36,0],P.trim);f.L('fine');for(let i=1;i<3;i++){const xx=-hx+a*i/3;f.beam([xx,.13,hz],[xx,.37,0],.02,P.trim).beam([xx,.13,-hz],[xx,.37,0],.02,P.trim);}}
 else if(kind==='garden'){const hx=a/2,hz=b/2,c=pick([K.woodD,K.wood,P.accent],seed,3);f.L('mid').bx(-hx,hx,0,.34,hz-.42,hz,c,{nb:true,back:true,top:K.soil}).bx(-hx,-hx+.42,0,.34,-hz,hz-.42,c,{nb:true,back:true,top:K.soil});
  f.L('fine');for(let i=0;i<Math.round(a/.45);i++)tuft(f,-hx+.25+i*.45,.33,hz-.21,1.5,seed+i*3.7);for(let i=0;i<Math.round(b/.5)-1;i++)tuft(f,-hx+.21,.33,-hz+.3+i*.5,1.5,seed+i*5.1+40);
  f.cyl(hx-.5,-hz+.5,.2,.26,0,.36,6,K.stone);tuft(f,hx-.5,.34,-hz+.5,1.9,seed+77,false);f.orb(.2,.15,-.1,.15,K.white,FACADE.ink);}
 else if(kind==='aerial'){f.L('fine').beam([0,0,0],[0,a,0],.03,I);for(let i=0;i<4;i++){const yy=a-.12-i*.24,w=.42-i*.07;f.beam([-w,yy,0],[w,yy,0],.016,I);}f.beam([0,a*.45,0],[.5,0,.3],.012,I);}
 else if(kind==='dish'){f.L('fine').beam([0,0,0],[0,.5,0],.03,I).cyl(0,.12,.04,a/2,.42,.72,8,K.white).beam([0,.5,.12],[0,.84,.3],.014,I);}
 else if(kind==='vent'){f.L('mid').cyl(0,0,.15,.15,0,.34,6,K.metal).cyl(0,0,.3,.02,.34,.52,6,K.metal);}
 else if(kind==='laundry'){const hw=a/2;f.L('fine').beam([-hw,0,0],[-hw,1.95,0],.03,K.woodD).beam([hw,0,0],[hw,1.95,0],.03,K.woodD).beam([-hw,1.88,0],[hw,1.88,0],.01,K.rope).beam([-hw-.18,1.95,0],[-hw+.18,1.95,0],.022,K.woodD).beam([hw-.18,1.95,0],[hw+.18,1.95,0],.022,K.woodD);
  const n=Math.max(3,Math.round(a/.55));f.L('mid');for(let i=0;i<n;i++){const cx=-hw+.35+(a-.7)*i/(n-1),c=pick(CLUB,seed,i),top=1.87;
   if(i%3===2)f.q2([cx-.22,top-.62,0],[cx+.22,top-.62,0],[cx+.22,top,0],[cx-.22,top,0],i%2?K.cream:K.white);
   else f.q2([cx-.15,top-.5,0],[cx+.15,top-.5,0],[cx+.15,top,0],[cx-.15,top,0],c).t2([cx-.15,top,0],[cx-.28,top-.18,0],[cx-.15,top-.22,0],c).t2([cx+.15,top,0],[cx+.15,top-.22,0],[cx+.28,top-.18,0],c).q2([cx-.15,top-.32,.004],[cx+.15,top-.32,.004],[cx+.15,top-.26,.004],[cx-.15,top-.26,.004],K.white);}}
 else if(kind==='sign'){const hw=a/2,h=b,y0=.75;f.L('mid');for(const s of [-hw+.25,0,hw-.25]){f.beam([s,0,-.1],[s,y0+h,-.1],.035,I).beam([s,0,-.75],[s,y0+h*.6,-.1],.025,I);}
  f.bx(-hw,hw,y0,y0+h,-.07,0,P.sign,{nt:true,back:true}).q([-hw,y0+h,0],[hw,y0+h,0],[hw,y0+h+.07,-.035],[-hw,y0+h+.07,-.035],P.trim).q([hw,y0+h,-.07],[-hw,y0+h,-.07],[-hw,y0+h+.07,-.035],[hw,y0+h+.07,-.035],P.trim);
  f.sign(`roof:${CS}`,0,y0+h/2,.012,a-.2,(a-.2)/10.67);f.L('lit');for(let i=0;i<5;i++)f.orb(-hw+.2+(a-.4)*i/4,y0+h+.16,-.03,.06,FACADE.lit);}
 else if(kind==='pergola'){const hx=a/2,hz=b/2,h=2.2;f.L('mid');for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]])f.beam([sx*hx,0,sz*hz],[sx*hx,h,sz*hz],.05,K.woodD);for(const sz of [-1,1])f.beam([-hx-.2,h,sz*hz],[hx+.2,h,sz*hz],.05,K.woodD);
  const n=Math.max(3,Math.round(a/.55));for(let i=0;i<n;i++){const xx=-hx+a*i/(n-1);f.beam([xx,h+.07,-hz-.2],[xx,h+.07,hz+.2],.035,K.wood);}
  f.L('lit');for(let i=0;i<5;i++){const u=i/4,xx=-hx+a*u,yy=h-.12-Math.sin(u*Math.PI)*.22;f.orb(xx,yy,hz,.065,i%2?FACADE.lit:FACADE.lit2);}
  f.L('fine').beam([-hx,h-.1,hz],[0,h-.34,hz],.008,FACADE.ink).beam([0,h-.34,hz],[hx,h-.1,hz],.008,FACADE.ink);const o=f.W(0,h-.3,hz);spots.push({x:o[0],y:o[1],z:o[2],floor:y+.02,r:2.4,halo:.4});}}

/** An arcaded ground storey: piers and arches standing 0.42 m proud of the shop front (inside the awning line; the collider is the
 *  footprint as before). One bay is centred on the door. */
const ARC={z:.42,pw:.24} as const;
/** the arcade's piers (their middles), left to right */
const arcadePiers=(L:number,R:number,doorX:number)=>{const pw=ARC.pw,bw=(R-L)/Math.max(2,Math.round((R-L)/2.8)),xs=[L+pw,R-pw];for(let x=doorX-bw/2;x>L+pw+1.3;x-=bw)xs.push(x);for(let x=doorX+bw/2;x<R-pw-1.3;x+=bw)xs.push(x);return xs.sort((p,q)=>p-q);};
function arcade(f:Fac,L:number,R:number,yF:number,doorX:number,P:FacadePaint){const {z,pw}=ARC,xs=arcadePiers(L,R,doorX),N=8,dark=step(P.base,-.12);
 f.L('mid');
 for(const x of xs)f.bx(x-pw,x+pw,0,yF,0,z,P.base,{nb:true,nt:true}).bx(x-pw-.05,x+pw+.05,0,.34,0,z+.05,P.trim,{nb:true});
 f.pl(L,R,yF-.2,yF,z,P.base).q([L,yF,z],[R,yF,z],[R,yF,0],[L,yF,0],P.trim);
 for(let i=0;i<xs.length-1;i++){const x0=xs[i]+pw,x1=xs[i+1]-pw,cx=(x0+x1)/2,rx=(x1-x0)/2,ry=Math.min(rx,1.25),ys=yF-.2-ry;if(rx<.3)continue;
  for(let k=0;k<N;k++){const p=Math.PI*k/N,q=Math.PI*(k+1)/N,ax=cx+Math.cos(p)*rx,ay=ys+Math.sin(p)*ry,qx=cx+Math.cos(q)*rx,qy=ys+Math.sin(q)*ry;
   f.q([qx,qy,z],[ax,ay,z],[ax,yF-.2,z],[qx,yF-.2,z],P.base).q([ax,ay,z],[qx,qy,z],[qx,qy,0],[ax,ay,0],dark);}
  f.bx(cx-.13,cx+.13,ys+ry-.04,ys+ry+.2,z,z+.04,P.trim);}}
/** A false front on the roof edge: a pediment, a stepped gable or an arched head (thin: no level face to stand on). */
function crown(f:Fac,kind:'pediment'|'stepped'|'arched',L:number,R:number,y:number,P:FacadePaint){const pw=Math.min(R-L-1.2,5.6)/2,D=-.26,ref:V=[0,y,D/2];f.L('mid');
 if(kind==='stepped'){for(const [k,hh] of [[1,.55],[.64,1.1],[.3,1.65]])f.bx(-pw*k,pw*k,y+hh-.55,y+hh,D,0,P.wall,{back:true,nb:true,top:P.trim});return;}
 const top=kind==='pediment'?1.3:1.15,N=kind==='pediment'?2:8,pt=(i:number):V=>kind==='pediment'?[(i-1)*pw,y+(i===1?top:0),0]:[-Math.cos(Math.PI*i/N)*pw,y+Math.sin(Math.PI*i/N)*top,0];
 for(let i=0;i<N;i++){const p=pt(i),q=pt(i+1),pb:V=[p[0],p[1],D],qb:V=[q[0],q[1],D];f.t3([0,y,0],q,p,P.wall).t3([0,y,D],pb,qb,P.wall).qo(p,q,qb,pb,P.trim,ref);}
 f.fan(0,y+top*.4,.012,.3,10,P.sign).fan(0,y+top*.4,.02,.2,10,P.accent2);}
/** Storeys laid out from the shell's height when a def gives no `rows`: a shop storey and upper storeys in the def's window style. */
export function autoRows(def:FacadeDef,w:number,h:number,r:number,seed:number):FacadeRow[]{const T=h-.34,st=def.win??'sash',cols=Math.max(2,Math.min(5,Math.floor((w-2*r)/2.7))),mid=(cols-1)/2;
 if(T<4.7)return [{h:T,win:[]}];
 const H0=T<8?3.4:3.7,rest=T-H0;if(rest<2.3)return [{h:H0,win:[]},{h:rest,win:Array(cols).fill('port'),wh:Math.min(.9,rest-.5)}];
 let n=Math.max(1,Math.round(rest/2.9));if(rest/n<2.3)n--;const rh=rest/n,out:FacadeRow[]=[{h:H0,win:[]}];
 for(let i=1;i<=n;i++){const win:string[]=[];for(let c=0;c<cols;c++){const centre=Math.abs(c-mid)<.6,end=c===0||c===cols-1,q=rnd(seed,i*13+c);
   let k:string=st==='bay'?(end&&i<n?'bay':'sash'):st==='french'?(c%2===i%2?'french':'shut'):st==='arch'?(i===1?'arch':'sash'):st;
   if(i===1&&centre&&cols%2===1)k=(k==='bay'||k==='shut'?'sash':k)+'+balc';else if(k==='french')k+='+balc';else if(q>.8&&k!=='bay')k+='+box';
   /* (Nov 28: no porthole at a row's end any more: a round window in a grid of tall ones read as a disc stuck on the wall) */
   win.push(k);}
  out.push({h:rh,win,ww:st==='shut'||st==='french'?.9:undefined});}
 return out;}
type Rect={x0:number;x1:number;z0:number;z1:number};
/** The masses of a def's shape, in the building's frame, plus the open roof left over (for clutter) and the flat tops to put a
 *  little clutter on. Everything stays inside the footprint and, on a building with a roof ramp `lane`, behind it. */
export function massing(def:FacadeDef,w:number,d:number,r:number):{masses:FacadeMass[];open:Rect[];tops:(Rect&{lift:number})[]}{
 const S=def.shape,e=.45+(r>1?.35:0),X0=-w/2+e,X1=w/2-e,Z0=-d/2+e,Z1=def.lane?def.lane[0]-.65:d/2-1,sd=S.side??1,H=S.h??2.7,D=Z1-Z0,W=X1-X0;
 const M:FacadeMass[]=[],open:Rect[]=[],tops:(Rect&{lift:number})[]=[];
 const add=(x0:number,x1:number,z0:number,z1:number,h:number,roof:MassRoof,o:Partial<FacadeMass>={})=>{M.push({x0,x1,z0,z1,h,roof,...o});if(roof==='flat'&&!o.plan)tops.push({x0:x0+.6,x1:x1-.6,z0:z0+.6,z1:z1-.6,lift:(o.lift??0)+h-.3});};
 switch(S.kind){
  case 'flat':open.push({x0:X0,x1:X1,z0:Z0,z1:Z1});break;
  case 'attic':add(X0+.5,X1-.5,Z0+.4,Z1-(def.lane?0:.3),H,S.roof??'mansard');break;
  case 'gable':add(X0,X1,Z0,Z1,S.h??gableRise((S.axis==='z'?W:D)/2)+1.5,'gable',{axis:S.axis});break;
  case 'lean':add(X0,X1,Z0,Z0+D*.6,S.h??leanRise(D*.6)+1.7,'lean');open.push({x0:X0,x1:X1,z0:Z0+D*.6+.3,z1:Z1});break;
  case 'L':{const bd=Math.min(3.4,D*.5),ww=Math.min(4.4,W*.42),wx=sd>0?X1-ww:X0;add(X0,X1,Z0,Z0+bd,H,S.roof??'flat');add(wx,wx+ww,Z0+bd,Z1,H,S.roof??'flat');
   open.push(sd>0?{x0:X0,x1:X1-ww-.3,z0:Z0+bd+.3,z1:Z1}:{x0:X0+ww+.3,x1:X1,z0:Z0+bd+.3,z1:Z1});break;}
  case 'U':{const bd=Math.min(2.8,D*.42),ww=Math.min(3.4,W*.3);add(X0,X1,Z0,Z0+bd,H,'flat');add(X0,X0+ww,Z0+bd,Z1,H,S.roof??'flat');add(X1-ww,X1,Z0+bd,Z1,H,S.roof??'flat');
   open.push({x0:X0+ww+.3,x1:X1-ww-.3,z0:Z0+bd+.3,z1:Z1});break;}
  case 'court':{const bd=Math.min(2.6,D*.28),ww=Math.min(3,W*.28),gate=1.3;add(X0,X1,Z0,Z0+bd,H,'flat');add(X0,X0+ww,Z0+bd,Z1-bd,H,'flat');add(X1-ww,X1,Z0+bd,Z1-bd,H,'flat');
   add(X0,-gate,Z1-bd,Z1,H,'flat');add(gate,X1,Z1-bd,Z1,H,'flat');open.push({x0:X0+ww+.3,x1:X1-ww-.3,z0:Z0+bd+.3,z1:Z1-bd-.3});break;}
  case 'step':{add(X0,X1,Z0,Z1,H,'flat');tops.length=0;const i=1.5;add(X0+i,X1-i,Z0+i*.7,Z1-i,S.h2??2.5,S.roof??'hip',{lift:H});break;}
  case 'tower':{const tw=Math.min(4.4,W*.42,D),tx=sd>0?X1-tw:X0;add(tx,tx+tw,Z1-tw,Z1,S.h2??5.8,S.roof==='flat'?'flat':'spire',{plan:'oct'});
   add(sd>0?X0:X0+tw+.25,sd>0?X1-tw-.25:X1,Z0,Math.min(Z1,Z0+Math.max(3.2,D*.62)),H,'flat');break;}
  case 'twin':{const pw=Math.min(4.6,W*.4);{const gh=S.h??gableRise(pw/2)+1.6;add(X0,X0+pw,Z0,Z1,gh,S.roof??'gable',{axis:'z'});add(X1-pw,X1,Z0,Z1,gh,S.roof??'gable',{axis:'z'});}open.push({x0:X0+pw+.3,x1:X1-pw-.3,z0:Z0,z1:Z1});break;}
  case 'terrace':{const mw=W*.55,x0=sd>0?X1-mw:X0;add(x0,x0+mw,Z0,Z1,H,S.roof??'flat');open.push(sd>0?{x0:X0,x1:X1-mw-.3,z0:Z0,z1:Z1}:{x0:X0+mw+.3,x1:X1,z0:Z0,z1:Z1});break;}
 }
 return {masses:M,open,tops};}
/** A little roof clutter for a shape: one thing on each flat top, one group in each open stretch of roof (by seed). */
function autoClutter(plan:ReturnType<typeof massing>,seed:number):RoofItem[]{const out:RoofItem[]=[];
 for(const [i,t] of plan.tops.entries()){const cx=(t.x0+t.x1)/2,cz=(t.z0+t.z1)/2,k=Math.floor(rnd(seed,70+i)*4);if(t.x1-t.x0<.8||t.z1-t.z0<.8)continue;
  out.push(k===0?['aerial',cx,cz,2.2,0,t.lift]:k===1?['vent',cx,cz,1,1,t.lift]:k===2?['chimney',t.x0+.2,cz,1.1,1,t.lift]:['dish',cx,cz,.6,0,t.lift]);}
 for(const [i,q] of plan.open.entries()){const W=q.x1-q.x0,D=q.z1-q.z0,cx=(q.x0+q.x1)/2,cz=(q.z0+q.z1)/2,k=Math.floor(rnd(seed,80+i)*5);if(W<1.6||D<1.6)continue;
  if(W>=3.4&&D>=3.4&&k<2){out.push(['garden',cx,cz,Math.min(W-.6,3.2),Math.min(D-.6,3.4)]);if(k===0)out.push(['pergola',cx,cz,Math.min(W-1,2.6),Math.min(D-1,2.8)]);}
  else if(k===2&&W>=3)out.push(['laundry',cx,cz,Math.min(W-.6,3.6)]);
  else if(k===3)out.push(['skylight',cx,cz,1.5,1],['vent',q.x0+.5,q.z0+.5]);
  else out.push(['chimney',q.x0+.4,q.z0+.4,1.3],['skylight',cx,cz,1.4,1]);
  if(W>=8&&D>=6)out.push(rnd(seed,90+i)>.5?['stairhead',q.x1-1.5,q.z0+1.5,2,2.2]:['tank',q.x1-1.2,q.z0+1.2,1.3,1.1]);}
 return out;}
/** A side wall that faces a street: a fascia with the name, lit shop windows with goods, the awning. No door (the door is the front's). */
function sideShop(f:Fac,def:FacadeDef,L:number,R:number,H:number,seed:number,spots:FacadeSpot[]){const P=CP,S=def.shop,yF=H-.82,sill=1.02,top=yF-.12,n=Math.max(2,Math.round((R-L)/3.4)),bw=(R-L)/n;
 f.L('mid').bx(L-.05,R+.05,H-.14,H-.04,0,.22,P.trim);
 if(S.kind==='none'){for(let i=0;i<n;i++)windowPiece(f,'sash',L+(i+.5)*bw,1.1,1,Math.min(1.55,yF-1.75),P,seed+i*3.7);return;}
 f.bx(L,R,yF,H-.14,0,.13,P.sign);f.sign(`fascia:${CS}`,(L+R)/2,yF+.34,.14,Math.min(R-L-.5,4.9),Math.min(R-L-.5,4.9)/8);
 for(let i=0;i<=n;i++)f.L('mid').bx(L+i*bw-.14,L+i*bw+.14,.38,yF,0,.12,P.trim,{nb:true,nt:true});
 for(let i=0;i<n;i++){const a=L+i*bw+.14,b=a+bw-.28;f.L('mid').bx(a,b,.38,sill,0,.1,P.base,{nb:true,top:P.trim});f.L('pane').pl(a,b,sill,top,.03,FACADE.glassSky);goods(f,S.kind,a+.06,b-.06,sill,top-.5,seed+a*3.3);
  f.L('fine').bx(a-.02,b+.02,sill-.05,sill+.03,0,.2,P.trim).bx((a+b)/2-.035,(a+b)/2+.035,sill,top,.14,.2,P.trim,{nb:true,nt:true});}
 if(S.awn!=='none'&&!S.arcade)awning(f,L+.05,R-.05,yF-.02,1.28,.52,S.stripes,P.awn[0],P.awn[1],S.awn);
 const c=f.W((L+R)/2,1.4,1.3);spots.push({x:c[0],y:c[1],z:c[2],floor:.03,r:3.6,halo:0});}

/** Build one building's facade from its definition. w, d, h: the shell (world.ts house()); radius: its collider's corner radius;
 *  slot: its place on the town's lettering atlas. */
export function comicFacade(def:FacadeDef,o:{w:number;d:number;h:number;radius:number;seed:number;slot?:number;/** tests: skip the flicker pass */standoff?:false}):FacadeBuild{
 const {w,d,h,seed}=o,P=facadePaint(def.wall,def.accent,def.roofTone),a=w/2,b=d/2,r=Math.max(o.radius,.12),seg=r>=1?3:1,cs:Corners=corners({r,seg}),f=new Fac(),spots:FacadeSpot[]=[];
 CP=P;CS=o.slot??0;CLUB=[P.accent,K.white,P.accent2,K.cream,P.accent,K.white];BLOOM=[K.white,P.accent2,K.cream];
 const rows=def.rows??autoRows(def,w,h,r,seed),plan=massing(def,w,d,r),massDefs=[...plan.masses,...(def.masses??[])],roofItems:RoofItem[]=[...(def.roof??[]),...(def.clutter===false?[]:autoClutter(plan,seed).filter(it=>def.clutter!=='solid'||it[0]==='tank'||it[0]==='stairhead'))];
 const shell:{g:T.BufferGeometry;c:string}[]=[],H0=rows[0].h,roofY=h+.215;
 shell.push({g:softPrism(w,d,[{o:.09,y:.005},{o:.09,y:.3},{o:0,y:.42}],cs),c:P.trim},{g:softPrism(w,d,[{o:0,y:0},{o:0,y:h}],cs),c:P.wall});
 if(rows.length>1)shell.push({g:softPrism(w,d,[{o:SKIN,y:.3},{o:SKIN,y:H0}],cs),c:P.base});
 {let y=0;for(let i=0;i<rows.length-1;i++){y+=rows[i].h;shell.push({g:softPrism(w,d,[{o:0,y:y-.08},{o:i?.09:.13,y:y-.04},{o:i?.09:.13,y:y+.06},{o:0,y:y+.1}],cs),c:P.trim});}}
 shell.push({g:softPrism(w,d,[{o:0,y:h-.34},{o:.14,y:h-.24},{o:.14,y:h-.12},{o:.3,y:h},{o:.3,y:h+.13},{o:.2,y:h+.195}],cs,{top:true}),c:P.trim});
 shell.push({g:softPrism(w-.5,d-.5,[{o:0,y:h+.195},{o:0,y:roofY}],cs.map(c=>({...c,r:Math.max(0,c.r-.25)})) as Corners,{top:true}),c:P.deck});
 // front
 const L=-a+r,R=a-r;f.face('front',0,0,w,d,0,SKIN);shopFront(f,def,L,R,H0,Math.max(L+1.1,Math.min(R-1.1,-w*.26)),seed,spots);
 {let y=H0;for(let i=1;i<rows.length;i++){f.face('front',0,0,w,d);let row=rows[i];
   // Only the street face changes. Side walls may be narrower, or already carry their own mural.
   if(i===1&&def.front){const n=row.win.length,stand=def.front==='stand',mid=(n-1)/2;
    if(stand)balcony(f,0,y+.17,(R-L)/n*(n%2?2:1)+2,P,seed,2);
    row={...row,win:row.win.map((k,j)=>stand&&Math.abs(j-mid)<=1?'french':k==='sash'||k==='shut'||k==='arch'?k+'+box':k)};}
   storey(f,row,L,R,y,P,seed+i*17.3);y+=row.h;}}
 f.face('front',0,0,w,d);downpipe(f,R-.16,.42,h-.34,P.rail);if(def.quoins)for(const [qx,s] of [[L,1],[R,-1]] as const){f.L('fine');for(let y=H0+.2,i=0;y<h-.7;y+=.46,i++){const len=i%2?.3:.5;f.bx(Math.min(qx,qx+s*len),Math.max(qx,qx+s*len),y,y+.34,0,.04,P.trim,{nb:true,nt:true});}}
 if(def.parapet==='rail'){f.L('fine').beam([L,h+.2+.85,-.12],[R,h+.2+.85,-.12],.03,P.rail).beam([L,h+.2+.45,-.12],[R,h+.2+.45,-.12],.018,P.rail);const n=Math.round((R-L)/1.1);for(let i=0;i<=n;i++){const x=L+(R-L)*i/n;f.beam([x,h+.19,-.12],[x,h+.2+.85,-.12],.026,P.rail);}}
 else if(def.parapet!=='none'){f.L('mid').bx(L,R,h+.19,h+.5,-.26,0,P.trim,{back:true,nb:true});if(def.parapet!=='plain')crown(f,def.parapet,L,R,h+.5,P);}
 // sides and back: simpler windows; a side that faces a street gets full windows and shop windows; a mural or advert only where asked
 for(const side of ['right','left'] as const){f.face(side,0,0,w,d);const Ls=-b+r,Rs=b-r,art=rows[1]?def.side?.[side]:undefined,rich=!!def.shopSides?.includes(side),blind=def.blind?.[side]??0;let y=H0;
  for(let i=1;i<rows.length;i++){const row=rows[i],k=row.win[0].split('+')[0],kind=k==='bay'||k==='french'||k==='clock'||k==='blank'||k==='port'?'sash':k;// (four-face audit: a front row led by a porthole left the sides two small portholes on a broad wall)
   if(y+.5<blind){y+=row.h;continue;}if(!(art&&i<=2)){if(rich)storey(f,row,Ls,Rs,y,P,seed+i*31.7+(side==='right'?5:9));else storey(f,{h:row.h,win:Array.from({length:Math.max(2,Math.round((Rs-Ls)/4.2))},(_,c)=>kind+(i===1&&c%2?'+hood':'')),wh:row.wh},Ls,Rs,y,P,seed+i*31.7+(side==='right'?5:9),true);}y+=row.h;}
  if(art){const top=H0+rows[1].h+(rows[2]?rows[2].h:0)-.35;f.face(side,0,0,w,d);mural(f,Ls+.35,Rs-.35,H0+.4,top,P,`mural:${CS}`,art==='ad');}
  if(side==='right'&&def.span){f.face(side,0,0,w,d);spanLine(f,def.span.kind,Ls+.7,def.span.y,def.span.len,seed+11);}
  if(blind){if(side==='left'&&blind<h-1){f.face(side,0,0,w,d);downpipe(f,Ls+.2,blind+.3,h-.34,P.rail);}continue;}f.face(side,0,0,w,d,0,SKIN);if(rich)sideShop(f,def,Ls,Rs,H0,seed+(side==='right'?71:83),spots);else{// (four-face audit: a one-storey shell's sides were one small dark pane on a tall wall: a row of windows there too)
   const single=rows.length<2,n=Rs-Ls<(single?3:7)?0:Math.max(single?1:0,Math.round((Rs-Ls)/(single?3.4:4.2))),bw=(Rs-Ls)/Math.max(1,n),wh=single?Math.max(.9,Math.min(1.5,H0-2.2)):Math.min(1.5,H0-2.6);if(!n||wh<.8)windowPiece(f,'sash+dark',side==='right'?Rs-1.4:Ls+1.4,1.9,.8,.9,P,seed+3,true);else for(let c=0;c<n;c++)windowPiece(f,'sash',Ls+(c+.5)*bw,1.1,.95,wh,P,seed+c*5.3+(side==='right'?41:47),true);vent(f,side==='right'?Ls+1:Rs-1,2.6,P.trim);}
  f.face(side,0,0,w,d);if(side==='left')downpipe(f,Ls+.2,.42,h-.34,P.rail);}
 {f.face('back',0,0,w,d);let y=H0;for(let i=1;i<rows.length;i++){const row=rows[i],k=row.win[0].split('+')[0],kind=k==='shut'||k==='arch'?k:'sash';const n=Math.max(3,Math.round((R-L)/3.6));storey(f,{h:row.h,win:Array.from({length:n},(_,c)=>c===0?kind+'+dark':c===n>>1&&i===1?'sash+balc':kind+(c===n-1&&i===2?'+box':'')),wh:row.wh},L,R,y,P,seed+i*43.1,true);y+=row.h;}
  f.face('back',0,0,w,d,0,SKIN);f.L('mid').pl(-.55,.55,.4,2.4,.03,P.door).bx(-.7,.7,0,.4,0,.5,P.trim);f.L('fine').pl(-.4,.4,1.5,2.2,.036,FACADE.glass).pl(-.025,.025,1.5,2.2,.04,P.trim);awning(f,-.95,.95,2.95,.8,.36,4,P.awn[0],P.awn[1],'slope',true);{const wh=Math.min(1.5,H0-2.6),m=wh<.8?0:Math.round((R-2.3)/3.6);for(const sgn of [-1,1])for(let c=0;c<m;c++)windowPiece(f,'sash',sgn*(2.3+(c+.5)*(R-2.3)/m),1.1,.95,wh,P,seed+c*3.9+sgn*7+53,true);
   // four-face audit (Nov 28): a narrow back wall (a cottage, the keeper's hut) had only its door: one window beside it
   if(!m&&R>1.5){const ww=Math.min(.9,R-1.05);windowPiece(f,'sash',-(.95+ww/2),.95,ww,Math.min(1.1,Math.max(.7,H0-1.45)),P,seed+61,true);}}
  {const lp=wallLamp(f,1.25,2.45),o2=f.W(lp[0],lp[1],lp[2]);spots.push({x:o2[0],y:o2[1],z:o2[2],floor:.03,r:2,halo:.4});}downpipe(f,R-.3,.42,h-.34,P.rail);vent(f,L+.8,2.7,P.trim);}
 for(const [side,x0,x1,y0,y1] of def.ivy??[]){f.face(side,0,0,w,d);ivy(f,x0,x1,y0,y1,seed+x0*3.7+y1);}
 // the shape: extra storeys, towers, pavilions; then roof furniture
 const masses:FacadeBuild['masses']=[];
 for(const [i,m] of massDefs.entries()){const y0=roofY+(m.lift??0);masses.push({kit:massKit(m,P),x0:m.x0,x1:m.x1,z0:m.z0,z1:m.z1,y0,top:y0+m.h,kind:'storey',roof:{kind:m.plan==='oct'&&m.roof!=='flat'?'spire':m.roof,ridge:m.axis==='z'?'z':'x',eave:y0+m.h-massSkirt(m)+.05}});
  const cx=(m.x0+m.x1)/2,cz=(m.z0+m.z1)/2,mw=m.x1-m.x0,md=m.z1-m.z0,oct=m.plan==='oct',wallH=m.h-massSkirt(m),mp={...P,wall:m.tone?step(P.wall,m.tone):P.wall},wk=wallH<2?'sash':def.win==='arch'?'arch':def.win==='shut'?'shut':'sash';
  const mrows:FacadeRow[]=m.rows??(wallH>3.9?[{h:wallH/2,win:['sash'],wh:1.1},{h:wallH/2,win:[oct?'clock':'port'],wh:1.15}]:[{h:Math.min(2.4,wallH+.3),win:Array(Math.max(1,Math.round((mw-(oct?mw*.42:0))/2.4))).fill(wk),ww:.85,wh:Math.min(1.25,wallH-.75)}]);
  for(const side of ['front','right','left','back'] as const){let y=0;const half=(side==='front'||side==='back'?mw:md)/2-(oct?Math.min(mw,md)*.21:0)-.25;
   for(const [j,row] of mrows.entries()){f.face(side,cx,cz,mw,md,y0);if(y+row.h<=wallH+.4&&half>.6)storey(f,side==='front'?row:{h:row.h,win:side==='back'?['sash+dark']:[row.win[0].split('+')[0]==='clock'?'port':row.win[0].replace('+balc','')],ww:row.ww,wh:row.wh},-half,half,y,mp,seed+i*61+j*13+side.length,side!=='front');y+=row.h;}}}
 for(const it of roofItems){const [kind,x,z,p=1,q=1,lift=0]=it,s=solidKit(kind,p,q,P,seed+x*3.1);
  if(s)masses.push({kit:s.kit,x0:x-s.w/2,x1:x+s.w/2,z0:z-s.d/2,z1:z+s.d/2,y0:roofY+lift,top:roofY+lift+s.top,kind});else roofDeco(f,it,roofY+lift,def,seed+x*7.3+z,spots);
  if(kind==='stairhead'){f.face('front',x,z,p+.0,q,roofY+lift);f.L('mid').pl(-.42,.42,0,1.85,.02,P.door);f.L('fine').pl(-.3,.3,1.1,1.6,.03,FACADE.glass);const lp=wallLamp(f,.72,1.75),o2=f.W(lp[0],lp[1],lp[2]);spots.push({x:o2[0],y:o2[1],z:o2[2],floor:roofY+lift+.02,r:1.8,halo:.4});}}
 const W=WALLS.m,ws=W?.kitShade(f,{prism:softPrism,w,d,h,cs,rows,skin:SKIN,P,shell,masses});
 const moved=o.standoff===false?0:standOff(shell.map(q=>q.g),[{s:f.mid,tol:STANDOFF.far},{s:f.pane,tol:STANDOFF.far},{s:f.paneN,tol:STANDOFF.far},{s:f.lit,tol:STANDOFF.far},{s:f.fine,tol:STANDOFF.fine}]);
 const pane=f.pane.done(),paneN=f.paneN.done(),mid=f.mid.done(),fine=f.fine.done(),lit=f.lit.done(),st=shell.reduce((s,p)=>s+(p.g.index?p.g.index.count:p.g.getAttribute('position').count)/3,0),mt=masses.reduce((s,m)=>s+m.kit.triangles,0);
 const tris={shell:st,mid:mid?.triangles??0,fine:fine?.triangles??0,lit:lit?.triangles??0,pane:(pane?.triangles??0)+(paneN?.triangles??0),mass:mt,far:0,near:0};tris.far=tris.shell+tris.mid+tris.lit+tris.pane+tris.mass;tris.near=tris.far+tris.fine;
 W?.kitMarks({shell,mid,fine,pane,paneN,masses,paint:P},ws!,PANE_NIGHT);return {shell,mid,fine,lit,pane,paneN,masses,signs:f.signs,spots,rows,paint:P,tris,standoff:moved};}
