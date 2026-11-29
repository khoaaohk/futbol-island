/**
 * The Island Line car model (split out of trainRunning.ts on Nov 24 2026 so the look and the gameplay can be worked on apart).
 * Pure geometry builders in the road traffic's vehicle-material format (lib/graphics/trafficVehicles.ts: vertex colours, aPart =
 * pivot xyz + part id). No scene, no per-frame state: trainRunning.ts builds the meshes and moves them.
 */
import * as T from 'three';
import {PART,createVehicleMaterial} from '../graphics/trafficVehicles';
import type {Livery} from './trainLiveries';
import {softOn,SoftBoxGeometry} from '../graphics/softBox';
import {comicOn} from '../graphics/comicLook';
/** Soft sweep (owner Nov 27 2026: "check for blockyness inside the train too"; `?soft=0` = before): cushioned benches, round poles
 *  and rails, ring straps, rounded fittings. Same VGeo, same material, same draws per car. */
const SOFT_ON=softOn();

/** Track geometry the cars sit on (trainWorld.ts values: rail top above the bed, ballast top). */
export const RAIL_TOP=.34,BALLAST_TOP=.12;
export const WHEEL_R=.43,BOGIE_HALF=4.5,HALF_W=1.4,BODY_Y0=1.05,SPLIT_Y=2.05,SIDE_TOP=3.1,ROOF_TOP=3.75;
/** The cutaway (standing inside, Nov 24 2026): triangles wholly at or above this height are the roof (outer skin, ceiling, cove, light
 *  strips, roof units): hidden on the ridden train while you walk the aisle and the camera looks down from above. */
export const DOORS=[-3.7,-.2,3.1],DOOR_HALF=.65,DOOR_Y0=1.12,DOOR_Y1=3.02,WIN_Y0=2.18,WIN_Y1=3.0;
/** Phase 3 (riding): the window runs between the doors (car-local z), shared by the panes, the open variant's holes and the seats. */
export const WIN_RUNS:readonly [number,number][]=[[-5.75,DOORS[0]-DOOR_HALF-.25],[DOORS[0]+DOOR_HALF+.25,DOORS[1]-DOOR_HALF-.25],[DOORS[1]+DOOR_HALF+.25,DOORS[2]-DOOR_HALF-.25]];
export const CAR_FLOOR_Y=1.15;
export const BENCH_HALF_D=.325,BENCH_X=HALF_W-.04-BENCH_HALF_D;
export const COL={glass:'#3b424b',screen:'#1b232b',interior:'#2a2b30',dark:'#45403a',under:'#5b5751',metal:'#8d9297',head:'#fff1c2',tail:'#c93a2c',dest:'#d99a2e',
 gold:'#d9b45a',white:'#f7f4ea',black:'#1d1d1d',shadow:'#34322e',door:'#c9ccd0',yellow:'#f2c230',lamp:'#b8281f',post:'#26231f'} as const;

// ---------------------------------------------------------------- a vertex-colour builder in the vehicle material's format
export type V=[number,number,number];
export class VGeo{
 p:number[]=[];n:number[]=[];c:number[]=[];a:number[]=[];private col=new T.Color();
 /** Bent normals (0…1): tilt every normal toward +y, so a surface the sun cannot reach (a car's ceiling, its inner walls) is still lit
  *  like a soft interior instead of reading as a dark void. 0: true normals. */
 bend=0;
 /** The part id given to faces built with part 0 (the interior: the night-light channel). */
 defPart=0;
 /** color: one colour, or a function of the vertex position (vertex-colour shading: ambient occlusion, sheens). */
 tri(p:V,q:V,r:V,color:string|((v:V)=>T.Color),inside:V,part=0,ctr:V=[0,0,0]){
  const ux=q[0]-p[0],uy=q[1]-p[1],uz=q[2]-p[2],vx=r[0]-p[0],vy=r[1]-p[1],vz=r[2]-p[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
  const flip=nx*(p[0]-inside[0])+ny*(p[1]-inside[1])+nz*(p[2]-inside[2])<0;if(flip){nx=-nx;ny=-ny;nz=-nz;}
  if(this.bend>0){const b=this.bend;nx*=1-b;ny=ny*(1-b)+b;nz*=1-b;const m=Math.hypot(nx,ny,nz)||1;nx/=m;ny/=m;nz/=m;}
  if(typeof color==='string')this.col.set(color);
  for(const v of flip?[p,r,q]:[p,q,r]){const c=typeof color==='string'?this.col:color(v);this.p.push(v[0],v[1],v[2]);this.n.push(nx,ny,nz);this.c.push(c.r,c.g,c.b);this.a.push(ctr[0],ctr[1],ctr[2],part||this.defPart);}}
 quad(p:V,q:V,r:V,s:V,color:string|((v:V)=>T.Color),inside:V,part=0,ctr?:V){this.tri(p,q,r,color,inside,part,ctr);this.tri(p,r,s,color,inside,part,ctr);}
 /** Axis-aligned box (centre, half sizes); the underside only when asked. */
 box(x:number,y:number,z:number,hx:number,hy:number,hz:number,color:string|((v:V)=>T.Color),part=0,ctr?:V,bottom=false){
  const P=(a:number,b:number,c:number):V=>[x+hx*a,y+hy*b,z+hz*c],C:V=[x,y,z],f=(a:V,b:V,c:V,d:V)=>this.quad(a,b,c,d,color,C,part,ctr);
  f(P(-1,1,-1),P(1,1,-1),P(1,1,1),P(-1,1,1));if(bottom)f(P(-1,-1,-1),P(1,-1,-1),P(1,-1,1),P(-1,-1,1));
  f(P(-1,-1,-1),P(1,-1,-1),P(1,1,-1),P(-1,1,-1));f(P(-1,-1,1),P(1,-1,1),P(1,1,1),P(-1,1,1));f(P(-1,-1,-1),P(-1,1,-1),P(-1,1,1),P(-1,-1,1));f(P(1,-1,-1),P(1,1,-1),P(1,1,1),P(1,-1,1));}
 /** A flat panel facing +z / −z (dir) at depth z. */
 panelZ(x:number,y:number,z:number,hw:number,hh:number,dir:number,color:string|((v:V)=>T.Color),part=0){this.quad([x-hw,y-hh,z],[x+hw,y-hh,z],[x+hw,y+hh,z],[x-hw,y+hh,z],color,[x,y,z-dir],part);}
 /** A flat panel facing +x / −x (dir) at x, spanning z0…z1 and y0…y1. */
 panelX(x:number,z0:number,z1:number,y0:number,y1:number,dir:number,color:string|((v:V)=>T.Color),part=0){this.quad([x,y0,z0],[x,y0,z1],[x,y1,z1],[x,y1,z0],color,[x-dir,(y0+y1)/2,(z0+z1)/2],part);}
 /** A disc facing +z at depth z. */
 discZ(x:number,y:number,z:number,r:number,color:string,part=0,sides=8){for(let k=0;k<sides;k++){const a=k/sides*Math.PI*2+Math.PI/2,b=(k+1)/sides*Math.PI*2+Math.PI/2;this.tri([x,y,z],[x+Math.cos(a)*r,y+Math.sin(a)*r,z],[x+Math.cos(b)*r,y+Math.sin(b)*r,z],color,[x,y,z-1],part);}}
 /** A wheel on the x axis (tread + outer cap), spinning about its own centre (PART.rearWheel, pivot in aPart). */
 wheel(x:number,az:number,color:string){const N=8,s=Math.sign(x),xo=x+s*.06,xi=x-s*.06,ctr:V=[x,WHEEL_R,az],R=(k:number,px:number):V=>{const t=(k+.5)/N*Math.PI*2;return [px,WHEEL_R+Math.cos(t)*WHEEL_R,az+Math.sin(t)*WHEEL_R];};
  for(let k=0;k<N;k++){this.quad(R(k,xi),R(k+1,xi),R(k+1,xo),R(k,xo),color,ctr,PART.rearWheel,ctr);if(k>0&&k<N-1)this.tri(R(0,xo),R(k,xo),R(k+1,xo),color,[xi,WHEEL_R,az],PART.rearWheel,ctr);}}
 /** One triangle with its own vertex normals (smooth shading; the bend still applies).
 *  Wound to face along its vertex normals (front faces), whatever order the caller gives. With `shade` > 0 the TRUE normal also
 *  bakes a soft top-lit tone into the vertex colour (tops a touch lighter, sides and undersides darker): Train interior (Nov 27):
 *  the interior's bent normals (INNER_BEND) light every face almost alike, so rounded edges were invisible; the baked tone makes
 *  a rounded cushion, pole or diffuser read round under any light. */
 triN(v:[V,V,V],nn:[V,V,V],color:string|((v:V)=>T.Color),part=0,ctr:V=[0,0,0]){if(typeof color==='string')this.col.set(color);
  {const ux=v[1][0]-v[0][0],uy=v[1][1]-v[0][1],uz=v[1][2]-v[0][2],wx=v[2][0]-v[0][0],wy=v[2][1]-v[0][1],wz=v[2][2]-v[0][2];
   const fx=uy*wz-uz*wy,fy=uz*wx-ux*wz,fz=ux*wy-uy*wx,ax=nn[0][0]+nn[1][0]+nn[2][0],ay=nn[0][1]+nn[1][1]+nn[2][1],az=nn[0][2]+nn[1][2]+nn[2][2];
   if(fx*ax+fy*ay+fz*az<0){v=[v[0],v[2],v[1]];nn=[nn[0],nn[2],nn[1]];}}
  for(let i=0;i<3;i++){let [nx,ny,nz]=nn[i];const ty=ny;if(this.bend>0){const b=this.bend;nx*=1-b;ny=ny*(1-b)+b;nz*=1-b;const m=Math.hypot(nx,ny,nz)||1;nx/=m;ny/=m;nz/=m;}
   let c=typeof color==='string'?this.col:color(v[i]);
   if(this.shade>0){const k=1+this.shade*((ty>=0?.8+.26*ty:.8+.16*ty)-1);c=this.sc.copy(c).multiplyScalar(k);}
   this.p.push(v[i][0],v[i][1],v[i][2]);this.n.push(nx,ny,nz);this.c.push(c.r,c.g,c.b);this.a.push(ctr[0],ctr[1],ctr[2],part||this.defPart);}}
 /** Baked soft tone strength for triN (0 off; see triN). */
 shade=0;private sc=new T.Color();
 /** A rounded-rectangle slab (smooth normals): centre c, in-plane axes U (half width hw) and Vv (half height hh), face normal W,
  *  thickness t; corners of radius R in the plane and a half-round rim all round (cs steps per corner, rs across the rim).
  *  4(cs+1)·(2rs+2) tris (cs 4, rs 3: 160). Seat end screens, poster frames. */
 rslab(c:V,U:V,Vv:V,W:V,hw:number,hh:number,t:number,R:number,color:string|((v:V)=>T.Color),part=0,cs=4,rs=3,back=true){
  const h=t/2,iw=hw-h,ih=hh-h,rr=Math.max(0,Math.min(R-h,iw,ih)),M=(u:number,v:number,w:number):V=>[c[0]+U[0]*u+Vv[0]*v+W[0]*w,c[1]+U[1]*u+Vv[1]*v+W[1]*w,c[2]+U[2]*u+Vv[2]*v+W[2]*w],
   D=(u:number,v:number,w:number):V=>[U[0]*u+Vv[0]*v+W[0]*w,U[1]*u+Vv[1]*v+W[1]*w,U[2]*u+Vv[2]*v+W[2]*w],O:[number,number,number,number][]=[];
  for(let q=0;q<4;q++){const sx=q===0||q===3?1:-1,sy=q<2?1:-1;for(let j=0;j<=cs;j++){const a=(q+j/cs)*Math.PI/2,ca=Math.cos(a),sa=Math.sin(a);O.push([sx*(iw-rr)+rr*ca,sy*(ih-rr)+rr*sa,ca,sa]);}}
  const n=O.length,rim=(i:number,k:number):[V,V]=>{const [u,v,mu,mv]=O[i%n],th=-Math.PI/2+k*Math.PI/rs,co=Math.cos(th),si=Math.sin(th);return [M(u+mu*h*co,v+mv*h*co,h*si),D(mu*co,mv*co,si)];};
  for(let i=0;i<n;i++)for(let k=0;k<rs;k++){const [p0,n0]=rim(i,k),[p1,n1]=rim(i+1,k),[p2,n2]=rim(i+1,k+1),[p3,n3]=rim(i,k+1);this.triN([p0,p1,p2],[n0,n1,n2],color,part);this.triN([p0,p2,p3],[n0,n2,n3],color,part);}
  for(const sd of back?[1,-1]:[1]){const nW=D(0,0,sd),C=M(0,0,sd*h);for(let i=0;i<n;i++){const [u0,v0]=O[i],[u1,v1]=O[(i+1)%n];this.triN([C,M(u0,v0,sd*h),M(u1,v1,sd*h)],[nW,nW,nW],color,part);}}}
 /** A rounded inner corner for a rectangular opening: fills between the corner P0 and a quarter arc of radius r (A, B: unit
  *  directions along the two edges, into the opening). Flat, facing away from `inside`. n tris. */
 fillet(P0:V,A:V,B:V,r:number,color:string|((v:V)=>T.Color),inside:V,n=4){const C:V=[P0[0]+(A[0]+B[0])*r,P0[1]+(A[1]+B[1])*r,P0[2]+(A[2]+B[2])*r],
  at=(k:number):V=>{const f=k/n*Math.PI/2,cb=Math.cos(f)*r,sa=Math.sin(f)*r;return [C[0]-B[0]*cb-A[0]*sa,C[1]-B[1]*cb-A[1]*sa,C[2]-B[2]*cb-A[2]*sa];};
  for(let k=0;k<n;k++)this.tri(P0,at(k),at(k+1),color,inside);}
 /** A rounded box (lib/graphics/softBox.ts) with smooth edge normals: centre, half sizes, corner radius, 0 chamfer / 1 / 2 segments. */
 rbox(x:number,y:number,z:number,hx:number,hy:number,hz:number,color:string|((v:V)=>T.Color),r:number,seg=1,part=0,ctr?:V,dome=0){
  const g=new SoftBoxGeometry(hx*2,hy*2,hz*2,{radius:r,seg,dome}),P=g.getAttribute('position'),N=g.getAttribute('normal'),I=g.index!.array;
  const pv=(i:number):V=>[x+P.getX(i),y+P.getY(i),z+P.getZ(i)],nv=(i:number):V=>[N.getX(i),N.getY(i),N.getZ(i)];
  for(let k=0;k<I.length;k+=3)this.triN([pv(I[k]),pv(I[k+1]),pv(I[k+2])],[nv(I[k]),nv(I[k+1]),nv(I[k+2])],color,part,ctr);g.dispose();}
 /** A round beam (`sides` around, smooth normals), open ends: poles, rails, strap loops. */
 rbeam(a:V,b:V,r:number,color:string,part=0,ctr?:V,sides=8){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1e-6,d=[dx/l,dy/l,dz/l];
  const up=Math.abs(d[1])>.9?[1,0,0]:[0,1,0],s1=[d[1]*up[2]-d[2]*up[1],d[2]*up[0]-d[0]*up[2],d[0]*up[1]-d[1]*up[0]],l1=Math.hypot(s1[0],s1[1],s1[2]);for(let i=0;i<3;i++)s1[i]/=l1;
  const s2=[d[1]*s1[2]-d[2]*s1[1],d[2]*s1[0]-d[0]*s1[2],d[0]*s1[1]-d[1]*s1[0]];
  const N=(k:number):V=>{const t=k/sides*Math.PI*2,c=Math.cos(t),sn=Math.sin(t);return [s1[0]*c+s2[0]*sn,s1[1]*c+s2[1]*sn,s1[2]*c+s2[2]*sn];},P=(e:V,n:V):V=>[e[0]+n[0]*r,e[1]+n[1]*r,e[2]+n[2]*r];
  for(let k=0;k<sides;k++){const n0=N(k),n1=N(k+1);this.triN([P(a,n0),P(b,n0),P(b,n1)],[n0,n0,n1],color,part,ctr);this.triN([P(a,n0),P(b,n1),P(a,n1)],[n0,n1,n1],color,part,ctr);}}
 /** A continuous round tube swept along a path (Rail + beach props, Nov 27: owner shot 188, the strap loop was 8 separate open
  *  beams with notches at every joint). Cross-sections are SHARED between neighbours (parallel-transported frame, smooth normals),
  *  so bends and closed loops have no seams or gaps. closed: the last point joins the first (a ring). */
 tube(pts:V[],r:number,color:string,part=0,ctr?:V,sides=8,closed=false){const n=pts.length,T:V[]=[];
  const sub=(a:V,b:V):V=>[b[0]-a[0],b[1]-a[1],b[2]-a[2]],nrm=(a:V):V=>{const l=Math.hypot(a[0],a[1],a[2])||1e-9;return [a[0]/l,a[1]/l,a[2]/l];},cr=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  for(let i=0;i<n;i++){const p=closed?pts[(i-1+n)%n]:pts[Math.max(0,i-1)],q=closed?pts[(i+1)%n]:pts[Math.min(n-1,i+1)];T.push(nrm(sub(p,q)));}
  let N0=nrm(cr(T[0],Math.abs(T[0][1])>.9?[1,0,0]:[0,1,0]));const F:[V,V][]=[];
  for(let i=0;i<n;i++){const t=T[i],d=N0[0]*t[0]+N0[1]*t[1]+N0[2]*t[2];N0=nrm([N0[0]-t[0]*d,N0[1]-t[1]*d,N0[2]-t[2]*d]);F.push([N0,cr(t,N0)]);}
  const ring=(i:number)=>{const [a,b]=F[i],o:[V,V][]=[];for(let k=0;k<=sides;k++){const th=k/sides*Math.PI*2,c=Math.cos(th),s=Math.sin(th),d:V=[a[0]*c+b[0]*s,a[1]*c+b[1]*s,a[2]*c+b[2]*s];o.push([[pts[i][0]+d[0]*r,pts[i][1]+d[1]*r,pts[i][2]+d[2]*r],d]);}return o;};
  const R=pts.map((_,i)=>ring(i)),m=closed?n:n-1;
  for(let i=0;i<m;i++){const A=R[i],B=R[(i+1)%n];for(let k=0;k<sides;k++){this.triN([A[k][0],B[k][0],B[k+1][0]],[A[k][1],B[k][1],B[k+1][1]],color,part,ctr);this.triN([A[k][0],B[k+1][0],A[k+1][0]],[A[k][1],B[k+1][1],A[k+1][1]],color,part,ctr);}}}
 /** A round bead round a vertical pole (lathe, smooth normals, no open ends showing): pole collars. */
 bead(x:number,y:number,z:number,r0:number,r1:number,h:number,color:string,sides=10,steps=4){const pr:[number,number][]=[];
  for(let j=0;j<=steps;j++){const a=-Math.PI/2+j/steps*Math.PI;pr.push([r0+(r1-r0)*Math.cos(a),h*Math.sin(a)]);}
  for(let j=0;j<steps;j++){const [ra,ya]=pr[j],[rb,yb]=pr[j+1],a=-Math.PI/2+j/steps*Math.PI,b=-Math.PI/2+(j+1)/steps*Math.PI,
   na=[Math.cos(a)*h,Math.sin(a)*(r1-r0)],nb=[Math.cos(b)*h,Math.sin(b)*(r1-r0)];
   for(let k=0;k<sides;k++){const t0=k/sides*Math.PI*2,t1=(k+1)/sides*Math.PI*2,P=(rr:number,yy:number,t:number):V=>[x+Math.cos(t)*rr,y+yy,z+Math.sin(t)*rr],
    Nn=(n:number[],t:number):V=>{const l=Math.hypot(n[0],n[1])||1;return [Math.cos(t)*n[0]/l,n[1]/l,Math.sin(t)*n[0]/l];};
    this.triN([P(ra,ya,t0),P(rb,yb,t0),P(rb,yb,t1)],[Nn(na,t0),Nn(nb,t0),Nn(nb,t1)],color);this.triN([P(ra,ya,t0),P(rb,yb,t1),P(ra,ya,t1)],[Nn(na,t0),Nn(nb,t1),Nn(na,t1)],color);}}}
 /** Points on a circular arc (centre c, in-plane unit axes u, v, radius R, angles a0..a1, steps+1 points). */
 static arc(c:V,u:V,v:V,R:number,a0:number,a1:number,steps:number):V[]{const o:V[]=[];for(let k=0;k<=steps;k++){const t=a0+(a1-a0)*k/steps,co=Math.cos(t),si=Math.sin(t);o.push([c[0]+(u[0]*co+v[0]*si)*R,c[1]+(u[1]*co+v[1]*si)*R,c[2]+(u[2]*co+v[2]*si)*R]);}return o;}
 beam(a:V,b:V,r:number,color:string,part=0,ctr?:V){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1e-6,d=[dx/l,dy/l,dz/l];
  const up=Math.abs(d[1])>.9?[1,0,0]:[0,1,0],s1=[d[1]*up[2]-d[2]*up[1],d[2]*up[0]-d[0]*up[2],d[0]*up[1]-d[1]*up[0]],l1=Math.hypot(s1[0],s1[1],s1[2]);for(let i=0;i<3;i++)s1[i]/=l1;
  const s2=[d[1]*s1[2]-d[2]*s1[1],d[2]*s1[0]-d[0]*s1[2],d[0]*s1[1]-d[1]*s1[0]],c:V=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];
  const P=(e:V,i:number,j:number):V=>[e[0]+(s1[0]*i+s2[0]*j)*r,e[1]+(s1[1]*i+s2[1]*j)*r,e[2]+(s1[2]*i+s2[2]*j)*r];
  for(const [i,j,k,m] of [[1,1,1,-1],[1,-1,-1,-1],[-1,-1,-1,1],[-1,1,1,1]])this.quad(P(a,i,j),P(b,i,j),P(b,k,m),P(a,k,m),color,c,part,ctr);}
 build(){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setAttribute('aPart',new T.Float32BufferAttribute(this.a,4));g.computeBoundingSphere();
  for(let i=3;i<this.a.length;i+=4)if(this.a[i]===PART.strap){g.userData.straps=true;break;}// the vehicle material's strap pendulum runs only for these
  return g;}
 get tris(){return this.p.length/9;}
}
/** 7-segment glyphs for the number plate (segments a…g), plus F and I. */
const SEG:Record<string,string>={'0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','F':'aefg','I':'ef'};
export function plateText(g:VGeo,text:string,cx:number,cy:number,z:number,h:number){
 const w=h*.5,t=h*.12,step=w+h*.25;let x=cx-(text.length*step-h*.25)/2+w/2;
 for(const ch of text){const s=SEG[ch]??'',seg=(k:string,x0:number,y0:number,x1:number,y1:number)=>{if(s.includes(k))g.panelZ((x0+x1)/2,(y0+y1)/2,z,Math.max(t,Math.abs(x1-x0))/2,Math.max(t,Math.abs(y1-y0))/2,1,COL.black);};
  const l=x-w/2,r=x+w/2,top=cy+h/2,bot=cy-h/2;
  seg('a',l,top,r,top);seg('b',r,cy,r,top);seg('c',r,bot,r,cy);seg('d',l,bot,r,bot);seg('e',l,bot,l,cy);seg('f',l,cy,l,top);seg('g',l,cy,r,cy);x+=step;}
}

// ---------------------------------------------------------------- one car (local: +z toward its cab, +x left of travel, y up from the rail top)
// Train visuals (Nov 24 2026, owner: "needs to look better", windows "more see-through"): real openings in the body with depth
// (reveals, frames, a sill), see-through glass in ONE shared transparent instanced mesh (createTrainGlass, below), a lit cream
// interior on every train (walls, coved ceiling with light strips on the lamp channel, moquette benches, grab poles, strap rails),
// a richer close-up interior for the car you ride in or stand next to (closeUp), and no near-black surfaces (dark grey-brown).
const IW=HALF_W-.06;// the inner wall face
const CEIL_Y=3.4,COVE_X=.95;// the interior ceiling (flat between ±COVE_X) and its cove down to the wall top (SIDE_TOP)
const Z0=-5.9,Z1=5.62;// the straight body sides (the ends narrow a little past these: rounded corners from above)
const ZI0=-5.94,ZI1=5.96;// the interior's ends (gangway end wall, cab front)
const CAB_K=(HALF_W*.86-.04)/IW;// the interior's width factor at the cab front (the body narrows past Z1)
/** The cab partition (passenger side face) and the gangway opening (half width, top) at the car's −z end. */
export const CAB_Z=4.7,GANGWAY_HALF=.45,GANGWAY_TOP=2.95;
/** Bench geometry for the ride / passenger code (car-local, the same on both sides, mirrored in x): the bench runs along z, the
 *  seat top height, the seat front edge |x| and the backrest face |x|. Interior parts never enter the seat volume (from the seat
 *  front to the backrest, BENCH_TOP to BENCH_TOP + 0.95) except the end screens at the bench ends. */
export const BENCHES:readonly [number,number][]=[[-5.82,-4.45],[-2.95,-.95],[.55,2.35],[3.85,4.6]];
export const BENCH_TOP=CAR_FLOOR_Y+.64,BENCH_FRONT=BENCH_X-BENCH_HALF_D,BENCH_BACK=1.2;
/** Seat slots (car-local z centres, the same on both sides at x = ±BENCH_X): 2 + 2 + 2 + 1 per side, 14 a car. */
export const SEAT_SLOTS_Z:readonly number[]=[-5.48,-4.79,-2.45,-1.45,.95,1.95,4.22];
/** Standing riders: the clear aisle |x| < AISLE_HALF (bench fronts at ±0.71), the strap rails at ±STRAP_X, STRAP_RAIL_Y high, the
 *  handles down to STRAP_GRIP_Y; the ceiling is CEIL_Y (CAR_FLOOR_Y + 2.25). */
export const AISLE_HALF=.7,STRAP_X=.62,STRAP_RAIL_Y=3.04,STRAP_GRIP_Y=2.64,INNER_CEIL_Y=CEIL_Y;
/** Within this 3-D distance (m) of a train's middle it draws the close-up variant (Town also asks for it while anyone rides it). */
export const CLOSE_RANGE=30;
/** A door leaf's pane (y range, car-local), shared by the leaf's hole and its glass instance. */
const DOOR_PANE=[2.2,2.92] as const,DOOR_EDGE=.07;
type Hole={z0:number;z1:number;y0:number;y1:number};
/** Window panes per side (z, y): one per short run, two per long run, the small one before the cab and the cab's side window. */
const WINDOWS:readonly Hole[]=(()=>{const w:Hole[]=[],run=(a:number,b:number,n:number)=>{const m=.1,len=(b-a-m*(n-1))/n;for(let k=0;k<n;k++)w.push({z0:a+k*(len+m),z1:a+k*(len+m)+len,y0:WIN_Y0,y1:WIN_Y1});};
 run(WIN_RUNS[0][0]+.03,WIN_RUNS[0][1]-.03,1);run(WIN_RUNS[1][0]+.02,WIN_RUNS[1][1]-.02,2);run(WIN_RUNS[2][0]+.02,WIN_RUNS[2][1]-.02,2);run(3.98,4.52,1);
 w.push({z0:4.86,z1:5.44,y0:2.25,y1:2.98});return w;})();
const DOOR_HOLES:readonly Hole[]=DOORS.map(zc=>({z0:zc-DOOR_HALF,z1:zc+DOOR_HALF,y0:CAR_FLOOR_Y,y1:DOOR_Y1}));
const SCREEN:readonly Hole[]=[{z0:-1.0,z1:-.07,y0:2.3,y1:3.04},{z0:.07,z1:1.0,y0:2.3,y1:3.04}];// windscreen panes (x as z)
/** AAA 2 (owner shot 53, Nov 24 2026: "make the space where the conductor is see-through so you can see what's ahead"): the cab
 *  partition is mostly glass, like a Japanese commuter car: two big panes from waist height (desk top) to just under the wall top,
 *  nearly the full width, a slim frame and a narrow centre pillar (x as z). Through them, past Kenji at his desk, the windscreen. */
const PART_WINS:readonly Hole[]=[{z0:-1.22,z1:-.05,y0:2.12,y1:3.02},{z0:.05,z1:1.22,y0:2.12,y1:3.02}];
/** Light palette (owner: nothing reads as a void in warm evening light). */
const K_BASE={frame:'#d5d2ca',rubber:'#5b5853',step:'#b4b6b6',yellow:'#f2c230',under:'#605b55',under2:'#76716a',bogie:'#5a554f',wheel:'#6c6760',
 hub:'#8f8a83',spring:'#4e4943',roofUnit:'#cfd0cc',roofTop:'#bfc1bd',grille:'#7b7e80',panto:'#8f969c',insul:'#e3dccb',surround:'#45423f',
 wall:'#ecd9b2',ceil:'#f0ddb6',ceilMid:'#f7d8a3',light:'#fff1cc',floor:'#a49886',floor2:'#b8ad99',kick:'#b9bcbf',pole:'#d3d6d8',cab:'#9a9f9c',desk:'#6b7472',
 bellows:'#5f5a54',bellowsIn:'#77716a',chime:'#f3a73a',blind:'#ebe1c8',rack:'#c8cbcd',vent:'#dcd8ce',slot:'#b9b4a8'} as const;
/** Comic look (train pass, Nov 27 night; owner shots 270 to 272: "everything is one washed-out pale beige ... no depth", "the underframe
 *  is a brown slab"). The comic shade wash keeps a surface's BRIGHTNESS and little of its hue, so inside a carriage depth has to come
 *  from value steps between the parts' own paints: a dark slate floor, dark kick plates and seals, mid dado, light walls, a near-white
 *  ceiling, charcoal running gear. Only with ?look=comic (K is switched when a car is built); the shipped look keeps K_BASE. */
const K_COMIC:Record<keyof typeof K_BASE,string>={...K_BASE,rubber:'#35323a',under:'#3d3b44',under2:'#5b5964',bogie:'#474550',wheel:'#57545e',hub:'#b1aeb6',spring:'#2f2d36',roofUnit:'#dcdedb',roofTop:'#c2c5c2',
 grille:'#565b60',panto:'#6a7178',bellows:'#3d3b44',bellowsIn:'#56535f',surround:'#2c2933',wall:'#f3e3c2',ceil:'#fbf2dc',ceilMid:'#f6e6c2',floor:'#4f6672',floor2:'#93a8ae',kick:'#3b4652',pole:'#c9ced3',cab:'#7d8989',desk:'#49575a',rack:'#8d969f',vent:'#d2d9dc',slot:'#56616a'};
let K:Record<keyof typeof K_BASE,string>=K_BASE,COMIC=false;
const _c=new T.Color();
const col=(hex:string,k=1)=>new T.Color(hex).multiplyScalar(k);
/** A vertical ambient-occlusion ramp: k0 at y0, 1 at y1 and above. */
const ramp=(hex:string,y0:number,y1:number,k0:number)=>{const b=new T.Color(hex);return (v:V)=>{const t=Math.min(1,Math.max(0,(v[1]-y0)/(y1-y0)));return _c.copy(b).multiplyScalar(k0+(1-k0)*t);};};
/** The cells of a wall from a0…a1 × the y breaks with rectangular holes, merged along a into runs. */
function wallCells(a0:number,a1:number,ys:readonly number[],holes:readonly Hole[],emit:(a:number,b:number,y0:number,y1:number)=>void,extra:readonly number[]=[]){
 const zb=[...new Set([a0,a1,...extra,...holes.flatMap(h=>[h.z0,h.z1])])].filter(z=>z>=a0&&z<=a1).sort((a,b)=>a-b);
 const lo=Math.min(...ys),hi=Math.max(...ys),yb=[...new Set([...ys,...holes.flatMap(h=>[h.y0,h.y1])])].filter(y=>y>=lo&&y<=hi).sort((a,b)=>a-b);
 for(let j=0;j<yb.length-1;j++){const y0=yb[j],y1=yb[j+1],yc=(y0+y1)/2;let run=-1;
  for(let i=0;i<zb.length;i++){const zc=i<zb.length-1?(zb[i]+zb[i+1])/2:0,solid=i<zb.length-1&&!holes.some(h=>zc>h.z0&&zc<h.z1&&yc>h.y0&&yc<h.y1);
   if(solid&&run<0)run=i;else if(!solid&&run>=0){emit(zb[run],zb[i],y0,y1);run=-1;}}}}
/** The four faces round a hole in a wall between x = xa and xb (side walls; `onX` false: an end wall, a/b are x, xa/xb are z). */
function reveal(g:VGeo,h:Hole,xa:number,xb:number,color:string|((v:V)=>T.Color),onX=true,skipSill=false){
 const P=(w:number,y:number,a:number):V=>onX?[w,y,a]:[a,y,w],am=(h.z0+h.z1)/2,ym=(h.y0+h.y1)/2,wm=(xa+xb)/2;
 if(!skipSill)g.quad(P(xa,h.y0,h.z0),P(xb,h.y0,h.z0),P(xb,h.y0,h.z1),P(xa,h.y0,h.z1),color,P(wm,h.y0-1,am));
 g.quad(P(xa,h.y1,h.z0),P(xb,h.y1,h.z0),P(xb,h.y1,h.z1),P(xa,h.y1,h.z1),color,P(wm,h.y1+1,am));
 g.quad(P(xa,h.y0,h.z0),P(xb,h.y0,h.z0),P(xb,h.y1,h.z0),P(xa,h.y1,h.z0),color,P(wm,ym,h.z0-1));
 g.quad(P(xa,h.y0,h.z1),P(xb,h.y0,h.z1),P(xb,h.y1,h.z1),P(xa,h.y1,h.z1),color,P(wm,ym,h.z1+1));}
/** A flat frame (four strips of width w) round a hole on a side wall at x (facing dir). */
function frameX(g:VGeo,x:number,dir:number,h:Hole,w:number,color:string,bottom=true){
 g.panelX(x,h.z0-w,h.z1+w,h.y1,h.y1+w,dir,color);if(bottom)g.panelX(x,h.z0-w,h.z1+w,h.y0-w,h.y0,dir,color);
 g.panelX(x,h.z0-w,h.z0,h.y0,h.y1,dir,color);g.panelX(x,h.z1,h.z1+w,h.y0,h.y1,dir,color);}
/** A quad on an end wall at z facing dir (x0…x1, y0…y1). */
const endQuad=(g:VGeo,z:number,dir:number,x0:number,x1:number,y0:number,y1:number,color:string|((v:V)=>T.Color),part=0)=>g.quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],color,[(x0+x1)/2,(y0+y1)/2,z-dir],part);
/** A spinning wheel (Looks 2, Nov 24 2026; owner shot 49: the 8-sided wheels read as octagons with an off-centre hub): a round
 *  tread of WHEEL_SIDES (WHEEL_SIDES_FAR in the far tier), a flange lip on the inner (gauge) side that reaches just under the rail
 *  top, a light wheel disc, a dark hub and an axle boss, all PART.rearWheel about the wheel's centre (so they turn together). The
 *  polygon's flats sit ON the rail top (the radius is grown by 1 / cos(π / N)). Full: 7N + 2 tris with the flange; far: 3N + 2. */
export const WHEEL_SIDES=16,WHEEL_SIDES_FAR=9,FLANGE_R=.035,FLANGE_W=.028;
/** AAA 4: the flange rim's colour: steel polished by the rail head (a thin bright lip that catches the light as the wheel turns). */
const FLANGE_SHINE='#c4c0b6';
function wheel(g:VGeo,x:number,az:number,full:boolean){const N=full?WHEEL_SIDES:WHEEL_SIDES_FAR,s=Math.sign(x),xo=x+s*.06,xi=x-s*.06,ctr:V=[x,WHEEL_R,az],k0=1/Math.cos(Math.PI/N);
 const R=(k:number,px:number,r=WHEEL_R):V=>{const t=k/N*Math.PI*2;return [px,WHEEL_R-Math.cos(t)*r*k0,az+Math.sin(t)*r*k0];};// k = 0: straight down
 const rot=(k:number,px:number,r=WHEEL_R)=>R(k+.5,px,r);// a flat (not a corner) at the bottom
 for(let k=0;k<N;k++){g.quad(rot(k,xi),rot(k+1,xi),rot(k+1,xo),rot(k,xo),K.wheel,ctr,PART.rearWheel,ctr);
  if(k>0&&k<N-1)g.tri(rot(0,xo),rot(k,xo),rot(k+1,xo),K.hub,[xi,WHEEL_R,az],PART.rearWheel,ctr);}
 if(full){const xf=xi-s*FLANGE_W,rf=WHEEL_R+FLANGE_R;// the flange: its rim and the step out to it (seen as a thin dark lip round the tread)
  for(let k=0;k<N;k++){g.quad(rot(k,xf,rf),rot(k+1,xf,rf),rot(k+1,xi,rf),rot(k,xi,rf),FLANGE_SHINE,ctr,PART.rearWheel,ctr);// AAA 4: the rim polished bright by the rail
   g.quad(rot(k,xi,WHEEL_R),rot(k+1,xi,WHEEL_R),rot(k+1,xi,rf),rot(k,xi,rf),K.spring,[xi-s,WHEEL_R,az],PART.rearWheel,ctr);}}
 // Nov 26 2026 (owner, from the café seat under the bridge: "the train wheels are missing on one side"): the wheel's face was on
 // its OUTER side only, so the far side's wheels, seen from below and across the track, showed their open inner side (nothing but
 // the tread edge-on): the water showed through. Each wheel now has an inner face too (on the flange in the full tier), N - 2 tris.
 {const xd=full?xi-s*FLANGE_W:xi,rd=full?WHEEL_R+FLANGE_R:WHEEL_R;for(let k=1;k<N-1;k++)g.tri(rot(0,xd,rd),rot(k,xd,rd),rot(k+1,xd,rd),K.wheel,[xo,WHEEL_R,az],PART.rearWheel,ctr);}
 // the hub: a dark square boss centred on the axle (4 tris; its corners show the spin like the old off-centre plate did)
 const xh=xo+s*.004,hb=.12;for(let k=0;k<4;k++){const a=k/4*Math.PI*2,b=(k+1)/4*Math.PI*2;g.tri([xh+s*.03,WHEEL_R,az],[xh,WHEEL_R+Math.cos(a)*hb,az+Math.sin(a)*hb],[xh,WHEEL_R+Math.cos(b)*hb,az+Math.sin(b)*hb],K.spring,[xi,WHEEL_R,az],PART.rearWheel,ctr);}}
function coveQuad(g:VGeo,s:number,u0:number,u1:number,z0:number,z1:number,off:number,color:string){
 const dx=(COVE_X-IW)*s,dy=CEIL_Y-SIDE_TOP,l=Math.hypot(dx,dy),nx=-s*dy/l,ny=-Math.abs(dx)/l;// the cove's normal: toward the aisle and down
 const P=(u:number,z:number):V=>[s*IW+dx*u+nx*off,SIDE_TOP+dy*u+ny*off,z];
 g.quad(P(u0,z0),P(u1,z0),P(u1,z1),P(u0,z1),color,[s*(IW+1),SIDE_TOP+1,(z0+z1)/2]);}
/** Four football posters for the ad frames over the windows (vertex colour blocks, no texture). */
function poster(g:VGeo,s:number,z0:number,z1:number,kind:number){
 const q=(u0:number,u1:number,a:number,b:number,c:string,o=.008)=>coveQuad(g,s,u0,u1,z0+(z1-z0)*a,z0+(z1-z0)*b,o,c);
 if(SOFT_ON&&!COMIC){const dx=(COVE_X-IW)*s,dy=CEIL_Y-SIDE_TOP,l=Math.hypot(dx,dy);g.shade=.5;// Train interior (Nov 27): a rounded, padded frame
  g.rslab(coveCorner(s,.5,(z0+z1)/2,-.002),[dx/l,dy/l,0],[0,0,1],coveNormal(s),.42*l,(z1-z0)/2,.014,.07,'#f4f1e8',0,3,2,false);g.shade=0;}
 else q(.08,.92,0,1,'#f4f1e8',.004);// the frame
 if(kind===0){q(.14,.86,.03,.97,'#2f7d4f');q(.68,.82,.08,.92,'#f6e9b8',.012);// Island League fixtures: green, a header, three fixture rows
  for(let r=0;r<3;r++){const u=.2+r*.15;q(u,u+.09,.1,.24,['#d6343a','#f5c21b','#5aa8de'][r],.012);q(u,u+.09,.3,.7,'#f4f1e8',.012);q(u,u+.09,.76,.9,['#1f5c9c','#8c2a2f','#f2e9d2'][r],.012);}}
 else if(kind===1){q(.14,.86,.03,.97,'#efe3c4');q(.68,.82,.08,.92,'#7a4b2f',.012);// Visit the History Museum: a columned front
  q(.52,.62,.2,.8,'#a0714b',.012);for(const a of [.24,.44,.64])q(.22,.52,a,a+.12,'#c79a6b',.012);q(.16,.22,.18,.82,'#a0714b',.012);}
 else if(kind===2){q(.14,.86,.03,.97,'#e2683c');q(.68,.82,.08,.92,'#fff3df',.012);// Kit Shop: new boots
  q(.22,.5,.3,.5,'#2c2a28',.012);q(.22,.34,.5,.78,'#2c2a28',.012);q(.38,.42,.32,.48,'#f5c21b',.016);q(.25,.29,.52,.74,'#f4f1e8',.016);}
 else{q(.14,.86,.03,.97,'#f8f5ee');q(.68,.82,.08,.92,'#1f5c9c',.012);// the Island Line route map: the line and its five stops
  q(.4,.44,.08,.92,'#1f5c9c',.012);['#d6343a','#f5c21b','#3f9a5f','#e2683c','#5aa8de'].forEach((c,k)=>{const a=.1+k*.19;q(.36,.48,a,a+.06,c,.016);});}}
/** The four posters a side (z0 … z1 on the cove over the windows) and which design (0 Island League fixtures, 1 History Museum,
 *  2 Kit Shop boots, 3 the Island Line route map). Gameplay 3: their readable titles (and the route map's stops) are quads of the
 *  trains' plate mesh (trainRunning.ts, the boards canvas), placed with coveCorner. */
export const POSTERS:readonly {s:number;z0:number;z1:number;kind:number}[]=[1,-1].flatMap(s=>[
 {s,z0:WIN_RUNS[1][0],z1:WIN_RUNS[1][0]+.8,kind:s>0?0:2},{s,z0:WIN_RUNS[1][1]-.8,z1:WIN_RUNS[1][1],kind:s>0?3:1},
 {s,z0:WIN_RUNS[2][0],z1:WIN_RUNS[2][0]+.8,kind:s>0?1:3},{s,z0:WIN_RUNS[2][1]-.75,z1:WIN_RUNS[2][1],kind:s>0?2:0}]);
/** A point on the ceiling cove of side s (coveQuad's frame: u 0 the wall top … 1 the ceiling edge, z along the car), `off` m out
 *  toward the aisle; and the cove's normal (toward the aisle and down). */
export function coveCorner(s:number,u:number,z:number,off:number):V{const dx=(COVE_X-IW)*s,dy=CEIL_Y-SIDE_TOP,l=Math.hypot(dx,dy),nx=-s*dy/l,ny=-Math.abs(dx)/l;return [s*IW+dx*u+nx*off,SIDE_TOP+dy*u+ny*off,z];}
export function coveNormal(s:number):V{const dx=(COVE_X-IW)*s,dy=CEIL_Y-SIDE_TOP,l=Math.hypot(dx,dy);return [-s*dy/l,-Math.abs(dx)/l,0];}
/** The door chime lamp box (one over each doorway, both sides): its aisle face at |x| CHIME.x, centre y, half height / length. */
export const CHIME={x:IW-.056,y:DOOR_Y1+.04,hy:.026,hz:.092} as const;
/** Seat moquette per livery (A green, B / C blue). */
const moquette=(lv:Livery)=>lv.emblem?'#3f7d5c':'#3f68ad';

/** closeUp (Phase 3's "open" flag): the variant for the train someone rides or stands next to (CLOSE_RANGE): the full interior
 *  (dividers, luggage racks, straps, posters, vents, the cab, blinds, door chime lamps, the aisle line). Same material, same program. */
// ---------------------------------------------------------------- comic train exterior (Nov 27 night; owner shots 271 / 272)
// "The wheels are oversized discs with dark blocks, the underframe is a slab, the train floats on the deck": only with ?look=comic
// (the shipped look keeps its own builders below). ONE set of builders called from buildCarGeometry, so every car, both ends and
// all three liveries get the same running gear, underframe, couplers and side fittings. `full` = the close-up tier (inside 30 m).
/** The comic wheel's radius (a 0.8 m tyre; it sits on the rail head at y = 0). */
export const COMIC_WHEEL_R=.4;
const RWC=COMIC_WHEEL_R,INK='#2c2933',STEEL='#8d8b96',STEEL_HI='#bdbac4',TYRE='#34323b',WEB='#4d4b57',SHOE='#6b4d47',AMBER='#d99a2e';
function discX(g:VGeo,x:number,y:number,z:number,r:number,dir:number,color:string,sides=8,part=0,ctr?:V){
 for(let k=0;k<sides;k++){const a=k/sides*Math.PI*2,b=(k+1)/sides*Math.PI*2;g.tri([x,y,z],[x,y+Math.cos(a)*r,z+Math.sin(a)*r],[x,y+Math.cos(b)*r,z+Math.sin(b)*r],color,[x-dir,y,z],part,ctr);}}
/** A steel wheel: dark tread, a bright tyre face, a recessed web with four lightening holes (so the turn reads), a flange on the
 *  inner side (close up) and an inner face; all PART.rearWheel about its centre. */
function wheelComic(g:VGeo,x:number,az:number,full:boolean){const N=full?18:10,s=Math.sign(x),xo=x+s*.042/* inside the rail head's outer edge, so the rail shows under the tread */,xi=x-s*.065,xw=full?xo-s*.03:xo,ctr:V=[x,RWC,az],k0=1/Math.cos(Math.PI/N),W=PART.rearWheel,RI=.325;
 const P=(k:number,px:number,r:number):V=>{const t=(k+.5)/N*Math.PI*2;return [px,RWC+Math.cos(t)*r*k0,az+Math.sin(t)*r*k0];},IN:V=[xi-s,RWC,az],OUT:V=[xo+s,RWC,az],rf=RWC+.03,xf=xi-s*.03;
 for(let k=0;k<N;k++){g.quad(P(k,xi,RWC),P(k+1,xi,RWC),P(k+1,xo,RWC),P(k,xo,RWC),TYRE,ctr,W,ctr);
  g.quad(P(k,xo,RWC),P(k+1,xo,RWC),P(k+1,xo,RI),P(k,xo,RI),STEEL,IN,W,ctr);
  if(full){g.quad(P(k,xo,RI),P(k+1,xo,RI),P(k+1,xw,RI),P(k,xw,RI),INK,P(k+.5,xw,1),W,ctr);
   g.quad(P(k,xf,rf),P(k+1,xf,rf),P(k+1,xi,rf),P(k,xi,rf),FLANGE_SHINE,ctr,W,ctr);g.quad(P(k,xi,RWC),P(k+1,xi,RWC),P(k+1,xi,rf),P(k,xi,rf),TYRE,IN,W,ctr);}
  if(k>0&&k<N-1){g.tri(P(0,xw,RI),P(k,xw,RI),P(k+1,xw,RI),WEB,IN,W,ctr);const xd=full?xf:xi,rd=full?rf:RWC;g.tri(P(0,xd,rd),P(k,xd,rd),P(k+1,xd,rd),TYRE,OUT,W,ctr);}}
 for(let k=0;k<4;k++){const a=k*Math.PI/2+.6;discX(g,xw+s*.003,RWC+Math.cos(a)*.2,az+Math.sin(a)*.2,.052,s,'#26242b',full?6:4,W,ctr);}
 if(full)discX(g,xw+s*.004,RWC,az,.12,s,STEEL,8,W,ctr);}
/** Two bogies: swan-neck side frames, axle boxes with bearing caps in pedestal guides, coil springs on the axle-box wings, an air
 *  spring on each side of the bolster, brake shoes on hangers with a pull rod, a brake cylinder, a damper up to the body, guard
 *  irons on the outer ends, motors between the wheelsets. Charcoal and steel, never black. */
function comicBogies(g:VGeo,full:boolean){const fr='#575561',dk=K.spring,ax=.68,xf=.87;
 for(const bz of [-BOGIE_HALF,BOGIE_HALF]){const end=Math.sign(bz);
  for(const s of [-1,1]){
   g.box(s*xf,.51,bz,.05,.1,.64,fr,0,undefined,true);for(const e of [-1,1])g.box(s*xf,.665,bz+e*1.02,.05,.065,.47,fr,0,undefined,true);
   if(full)g.panelX(s*(xf+.052),bz-.6,bz+.6,.575,.595,s,'#6a6875');// a lit top edge on the low web
   for(const e of [-1,1]){const az=bz+e*1.05;
    g.box(s*(xf+.005),RWC,az,.07,.1,.105,K.under2,0,undefined,true);discX(g,s*(xf+.078),RWC,az,.072,s,STEEL_HI,full?10:6);
    if(full){discX(g,s*(xf+.081),RWC,az,.026,s,INK,6);for(const q of [-1,1]){g.box(s*xf,.5,az+q*.14,.052,.1,.026,fr);
      g.box(s*(xf+.01),.47,az+q*.235,.05,.014,.06,K.under2);g.box(s*(xf+.01),.542,az+q*.235,.04,.058,.04,STEEL_HI);for(const y of [.515,.545,.575])g.panelX(s*(xf+.052),az+q*.235-.042,az+q*.235+.042,y-.007,y+.007,s,INK);}}
    // a brake shoe against the tread on the inner side of each wheel, on a hanger
    const zb=az-e*(RWC+.04);g.box(s*ax,RWC+.03,zb,.055,.11,.03,SHOE);if(full)g.beam([s*ax,.74,zb-e*.03],[s*ax,.5,zb-e*.03],.016,dk);}
   g.beam([s*(ax+.07),RWC+.03,bz-.56],[s*(ax+.07),RWC+.03,bz+.56],.018,dk);// the pull rod between the two shoes
   // the air spring on the frame's low web: a dark bag with a steel band under a top plate
   g.box(s*.82,.74,bz,.13,.13,.17,dk);g.box(s*.82,.885,bz,.16,.02,.2,STEEL);
   if(full){g.panelX(s*.952,bz-.172,bz+.172,.725,.755,s,'#5b5964');g.rbeam([s*(xf+.085),.47,bz-.2],[s*(xf+.085),.47,bz+.2],.05,STEEL,0,undefined,6);g.box(s*(xf+.06),.47,bz+.24,.05,.03,.03,dk);
    g.beam([s*(xf+.08),.62,bz-.52],[s*(xf+.1),1.0,bz-.3],.02,STEEL_HI);g.beam([s*(xf+.08),.62,bz-.52],[s*(xf+.09),.81,bz-.41],.034,AMBER);}
   g.beam([s*ax,.64,bz+end*1.46],[s*ax,.13,bz+end*1.52],.022,fr);g.box(s*ax,.13,bz+end*1.52,.035,.03,.02,fr);}
  g.box(0,.64,bz+end*1.47,.92,.05,.035,fr);g.box(0,.74,bz,.84,.07,.22,fr);
  for(const e of [-1,1]){const az=bz+e*1.05;for(const x of [-ax,ax])wheelComic(g,x,az,full);g.box(0,RWC,az,.6,.05,.05,dk,PART.rearWheel,[0,RWC,az]);
   if(full)g.box(0,.47,bz+e*.5,.4,.19,.27,K.under,0,undefined,true);}}}
/** The underframe between the bogies: a continuous solebar with a light skirt line, a pipe run, and hung equipment cases that
 *  differ (a two-door cabinet, a louvred resistor case, a battery box with a label, an air tank in saddles). */
function comicUnderframe(g:VGeo,full:boolean){
 const eq=(s:number,z:number,hz:number,kind:number,yb:number)=>{const yt=.97,yc=(yt+yb)/2,hy=(yt-yb)/2,x=s*1.312,lite=col(K.under2,1.18).getStyle();
  if(kind===3){g.rbeam([s*1.06,.68,z-hz],[s*1.06,.68,z+hz],.2,STEEL,0,undefined,full?10:6);for(const e of [-1,1]){g.box(s*1.06,.68,z+e*hz,.17,.17,.015,K.under2);g.box(s*1.06,.83,z+e*hz*.55,.215,.16,.022,K.under);}return;}
  g.box(s*.95,yc,z,.36,hy,hz,K.under2,0,undefined,true);g.panelX(x,z-hz+.035,z+hz-.035,yb+.035,yt-.05,s,K.under);
  for(const e of [-1,1])g.box(s*.95,.995,z+e*(hz-.1),.39,.025,.03,K.under);
  if(kind===0){for(const e of [-1,1]){g.panelX(x+s*.003,z+e*(hz/2)-hz/2+.06,z+e*(hz/2)+hz/2-.06,yb+.06,yt-.075,s,lite);if(full)g.panelX(x+s*.006,z+e*.07-.02,z+e*.07+.02,yc-.04,yc+.04,s,STEEL_HI);}}
  else if(kind===1){const n=full?5:3;for(let r=0;r<n;r++){const y=yb+.08+r*(yt-yb-.2)/(n-1);g.panelX(x+s*.003,z-hz+.09,z+hz-.09,y-.016,y+.016,s,'#77747f');}}
  else{g.panelX(x+s*.003,z-hz+.06,z+hz-.06,yb+.06,yt-.075,s,lite);g.panelX(x+s*.006,z-hz+.12,z-hz+.34,yc-.07,yc+.07,s,K.yellow);
   if(full){g.panelX(x+s*.008,z-hz+.2,z-hz+.26,yc-.04,yc+.03,s,INK);for(let r=0;r<3;r++)g.panelX(x+s*.006,z+.02,z+hz-.12,yc+.05-r*.06,yc+.075-r*.06,s,K.under);}}};
 for(const s of [-1,1]){
  g.box(s*(HALF_W-.07),BODY_Y0-.07,(Z0+Z1)/2,.06,.07,(Z1-Z0)/2,K.under,0,undefined,true);g.panelX(s*(HALF_W-.008),Z0,Z1,BODY_Y0-.04,BODY_Y0-.014,s,STEEL);
  g.beam([s*1.24,.905,-2.95],[s*1.24,.905,2.95],.02,STEEL);
  if(s>0){eq(s,-2.2,.62,0,.42);eq(s,-.95,.48,3,0);eq(s,.5,.72,1,.5);eq(s,2.12,.6,2,.46);}else{eq(s,-2.15,.65,1,.5);eq(s,-.72,.6,2,.44);eq(s,.72,.62,0,.42);eq(s,2.1,.5,3,0);}}
 g.box(0,.9,0,.5,.07,2.9,K.under,0,undefined,true);}
/** The cab-end coupler (shaft, head, face plate, an electric head under it, two brake hoses) and the inner end: a drawbar half,
 *  anti-climber blocks, a steel frame round the bellows and two jumper cables that meet the next car's. */
function comicCouplers(g:VGeo,full:boolean){
 g.box(0,.7,6.3,.085,.075,.22,K.spring);g.box(0,.7,6.56,.17,.125,.07,K.bogie);g.panelZ(0,.7,6.632,.125,.085,1,STEEL);g.panelZ(-.035,.7,6.634,.035,.055,1,INK);g.box(.215,.7,6.59,.03,.055,.06,K.bogie);
 g.box(0,.5,6.5,.15,.055,.07,K.under2);g.panelZ(0,.5,6.572,.12,.035,1,STEEL_HI);
 if(full)for(const x of [-.36,.36]){g.beam([x,.84,6.1],[x*.9,.56,6.3],.024,INK);g.box(x,.86,6.1,.03,.03,.03,x<0?COL.tail:COL.white);}
 g.box(0,.7,-6.1,.1,.08,.1,K.spring,0,undefined,true);for(const x of [-.78,.78])g.box(x,.97,-6.03,.17,.06,.03,K.bogie);
 const bx=GANGWAY_HALF+.17;for(const x of [-1,1])g.box(x*(bx+.03),2.1,-6.012,.032,1.03,.02,STEEL);g.box(0,GANGWAY_TOP+.15,-6.012,bx+.062,.032,.02,STEEL);
 if(full)for(const x of [-1,1]){g.box(x*1.0,1.52,-6.01,.05,.05,.02,K.under2);g.beam([x*1.0,1.5,-6.02],[x*.98,1.33,-6.12],.022,INK);g.beam([x*.98,1.33,-6.12],[x*.97,1.3,-6.2],.022,INK);}}
/** A plate's text on a body side (plateText is for the cab front): reads left to right from outside on either side. */
function plateTextX(g:VGeo,text:string,s:number,x:number,zc:number,cy:number,h:number,color:string){
 const w=h*.5,t=h*.13,step=w+h*.25;let u=-(text.length*step-h*.25)/2+w/2;const Z=(q:number)=>zc-s*q;
 for(const ch of text){const sg=SEG[ch]??'',seg=(k:string,u0:number,y0:number,u1:number,y1:number)=>{if(!sg.includes(k))return;const hu=Math.max(t,Math.abs(u1-u0))/2,hy=Math.max(t,Math.abs(y1-y0))/2,uc=(u0+u1)/2,yc=(y0+y1)/2,za=Z(uc-hu),zb=Z(uc+hu);g.panelX(x,Math.min(za,zb),Math.max(za,zb),yc-hy,yc+hy,s,color);};
  const l=u-w/2,r=u+w/2,top=cy+h/2,bot=cy-h/2;seg('a',l,top,r,top);seg('b',r,cy,r,top);seg('c',r,bot,r,cy);seg('d',l,bot,r,bot);seg('e',l,bot,l,cy);seg('f',l,cy,l,top);seg('g',l,cy,r,cy);u+=step;}}
/** One body side's comic fittings: a yellow threshold edge under each doorway, grab handles beside the doors, the car number on
 *  a dark plate by the cab. */
function comicSide(g:VGeo,lv:Livery,s:number,full:boolean){const x=s*HALF_W;
 for(const d of DOOR_HOLES){g.panelX(x+s*.007,d.z0,d.z1,BODY_Y0+.004,DOOR_Y0-.004,s,K.yellow);
  if(full)for(const zz of [d.z0-.15,d.z1+.15]){g.beam([x+s*.04,2.14,zz],[x+s*.04,2.6,zz],.012,STEEL_HI);for(const y of [2.14,2.6])g.box(x+s*.02,y,zz,.02,.011,.011,STEEL);}}
 // the lower band is the wraps' (trainWraps PANELS), so the number sits on the pier between the last saloon window and the cab window
 {const zc=4.69;g.panelX(x+s*.007,zc-.115,zc+.115,2.42,2.62,s,STEEL_HI);g.panelX(x+s*.009,zc-.1,zc+.1,2.435,2.605,s,INK);plateTextX(g,lv.plate.slice(-2),s,x+s*.011,zc,2.52,.1,COL.white);}}
export function buildCarGeometry(lv:Livery,closeUp=false){
 COMIC=comicOn();K=COMIC?K_COMIC:K_BASE;const g=new VGeo();
 const prof:[number,number][]=[[-HALF_W,BODY_Y0],[-HALF_W,SPLIT_Y],[-HALF_W,SIDE_TOP],[-1.36,3.36],[-1.24,3.54],[-1.02,3.66],[-.55,3.73],[0,ROOF_TOP],[.55,3.73],[1.02,3.66],[1.24,3.54],[1.36,3.36],[HALF_W,SIDE_TOP],[HALF_W,SPLIT_Y],[HALF_W,BODY_Y0]];
 const segColor=(ya:number,yb:number)=>Math.max(ya,yb)<=SPLIT_Y+.01?lv.lower:Math.min(ya,yb)>=3.35?lv.roof:lv.upper;// the shoulder in the body colour, the roof grey
 const rings:[number,number][]=[[-6,.985],[Z0,1],[Z1,1],[5.88,.95],[6,.86]];
 const SIDE0=2,SIDE1=prof.length-3;// segments < SIDE0 or ≥ SIDE1 are the body sides (built with holes on the straight part)
 for(let r=0;r<rings.length-1;r++){const [z0,k0]=rings[r],[z1,k1]=rings[r+1];
  for(let k=0;k<prof.length-1;k++){if(r===1&&(k<SIDE0||k>=SIDE1))continue;const [xa,ya]=prof[k],[xb,yb]=prof[k+1];
   g.quad([xa*k0,ya,z0],[xb*k0,yb,z0],[xb*k1,yb,z1],[xa*k1,ya,z1],segColor(ya,yb),[0,2.4,(z0+z1)/2]);}}
 g.quad([-HALF_W,BODY_Y0,-6],[HALF_W,BODY_Y0,-6],[HALF_W*.86,BODY_Y0,6],[-HALF_W*.86,BODY_Y0,6],K.under,[0,3,0]);
 const wallRamp=ramp(K.wall,CAR_FLOOR_Y,CAR_FLOOR_Y+1.1,.74);
 // ---- the sides: outer skin with real openings, the inner wall, reveals, frames, stripes, seams, door frames and steps
 const holes=[...DOOR_HOLES,...WINDOWS];
 for(const s of [-1,1]){const x=s*HALF_W,xi=s*IW;
  wallCells(Z0,Z1,[BODY_Y0,SPLIT_Y,SIDE_TOP],holes,(a,b,y0,y1)=>g.panelX(x,a,b,y0,y1,s,(y0+y1)/2<SPLIT_Y?lv.lower:lv.upper));
  g.bend=INNER_BEND;g.defPart=PART.left;wallCells(ZI0,Z1,[CAR_FLOOR_Y,SIDE_TOP],holes,(a,b,y0,y1)=>g.panelX(xi,a,b,y0,y1,-s,wallRamp),[CAB_Z]);
  // Train interior (Nov 27): rounded inner corners on every window and door opening (wall-coloured fillets just proud of the wall)
  {const xf=xi-s*.003,IN:V=[s*(IW+1),2,0];if(closeUp)for(const w of WINDOWS)for(const [zz,yy,dz,dy] of [[w.z0,w.y0,1,1],[w.z1,w.y0,-1,1],[w.z0,w.y1,1,-1],[w.z1,w.y1,-1,-1]] as const)g.fillet([xf,yy,zz],[0,0,dz],[0,dy,0],.09,wallRamp,IN,4);
   if(closeUp)for(const d of DOOR_HOLES)for(const [zz,dz] of [[d.z0,1],[d.z1,-1]] as const)g.fillet([xf,d.y1,zz],[0,0,dz],[0,-1,0],.16,wallRamp,IN,closeUp?5:2);}
  g.quad([xi,CAR_FLOOR_Y,Z1],[xi*CAB_K,CAR_FLOOR_Y,ZI1],[xi*CAB_K,SIDE_TOP,ZI1],[xi,SIDE_TOP,Z1],K.cab,[0,2,Z1]);g.bend=0;g.defPart=0;// the cab's narrowing corner
  for(const w of WINDOWS){reveal(g,w,x,xi,K.frame);frameX(g,s*(HALF_W+.004),s,w,.045,K.frame);}
  for(const d of DOOR_HOLES){reveal(g,d,x,xi,K.yellow,true,true);// the door-edge strip: yellow jambs, a silver head
   g.panelX(s*(HALF_W+.003),d.z0-.06,d.z1+.06,d.y1,d.y1+.06,s,K.frame);g.panelX(s*(HALF_W+.003),d.z0-.06,d.z0,BODY_Y0,d.y1,s,K.frame);g.panelX(s*(HALF_W+.003),d.z1,d.z1+.06,BODY_Y0,d.y1,s,K.frame);
   g.quad([s*(HALF_W+.09),CAR_FLOOR_Y,d.z0],[xi,CAR_FLOOR_Y,d.z0],[xi,CAR_FLOOR_Y,d.z1],[s*(HALF_W+.09),CAR_FLOOR_Y,d.z1],K.step,[s*HALF_W,0,(d.z0+d.z1)/2]);// threshold
   g.box(s*(HALF_W+.05),BODY_Y0-.04,(d.z0+d.z1)/2,.05,.03,DOOR_HALF+.04,K.step);}// the step plate under the doorway
  // stripes, broken at the doorways
  for(const [y,h,c] of (COMIC?[...lv.stripes,[SPLIT_Y+.016,.026,'#f6efe0'],[SIDE_TOP-.035,.04,lv.lower],[WIN_Y0-.085,.02,col(lv.upper,.7).getStyle()],[BODY_Y0+.014,.028,col(lv.lower,.62).getStyle()]] as [number,number,string][]:lv.stripes)){const y0=y-h/2,y1=y+h/2;let z=Z0;for(const d of DOOR_HOLES){if(y1>d.y0&&y0<d.y1){g.panelX(s*(HALF_W+.006),z,d.z0-.06,y0,y1,s,c);z=d.z1+.06;}}g.panelX(s*(HALF_W+.006),z,Z1,y0,y1,s,c);}
  // panel seams (thin, a shade darker) and the rain gutter along the roof edge
  for(const zs of [-4.95,-1.98,1.45,4.65])for(const [y0,y1,c] of [[BODY_Y0+.04,SPLIT_Y,lv.lower],[SPLIT_Y,WIN_Y0-.06,lv.upper]] as const)g.panelX(s*(HALF_W+.005),zs-.008,zs+.008,y0,y1,s,col(c,.8).getStyle());
  g.beam([s*(HALF_W+.01),SIDE_TOP+.03,Z0],[s*(HALF_W+.01),SIDE_TOP+.03,Z1],.025,col(lv.roof,.85).getStyle());
  if(COMIC){for(const d of DOOR_HOLES){const zc=(d.z0+d.z1)/2;g.panelX(s*(HALF_W+.008),zc-.07,zc+.07,d.y1+.085,d.y1+.135,s,'#2c2933');g.panelX(s*(HALF_W+.011),zc-.05,zc+.05,d.y1+.095,d.y1+.125,s,'#f3a73a',PART.head);// door-open lamp
    g.box(s*(HALF_W+.06),BODY_Y0-.2,zc,.07,.02,DOOR_HALF-.08,K.step);for(const e of [-1,1])g.box(s*(HALF_W+.06),BODY_Y0-.12,zc+e*(DOOR_HALF-.1),.012,.09,.012,K.under2);}// a step under each door
   comicSide(g,lv,s,closeUp);}}
 // ---- ends: the cab front (+z) with a two-pane windscreen in a dark surround, and the gangway end (−z) with its opening
 {const z=6,w=HALF_W*.86,inC=ramp(K.cab,CAR_FLOOR_Y,CAR_FLOOR_Y+1.2,.8);
  wallCells(-w,w,[BODY_Y0,SPLIT_Y,2.22,SIDE_TOP],SCREEN,(a,b,y0,y1)=>{const yc=(y0+y1)/2,xc=(a+b)/2;endQuad(g,z,1,a,b,y0,y1,yc>2.22&&Math.abs(xc)<1.1?K.surround:yc<SPLIT_Y?lv.lower:lv.upper);},[-1.1,1.1]);
  g.bend=INNER_BEND;g.defPart=PART.left;wallCells(-IW*CAB_K,IW*CAB_K,[CAR_FLOOR_Y,SIDE_TOP],SCREEN,(a,b,y0,y1)=>endQuad(g,ZI1,-1,a,b,y0,y1,inC));
  g.bend=0;g.defPart=0;for(const h of SCREEN)reveal(g,h,ZI1,z,K.surround,false);
  for(const s of [-1,1])g.quad([s*IW*CAB_K,SIDE_TOP,ZI1],[s*COVE_X*CAB_K,CEIL_Y,ZI1],[0,CEIL_Y,ZI1],[0,SIDE_TOP,ZI1],K.cab,[0,3.2,ZI1+1]);
  for(let i=SIDE0;i<SIDE1;i++)g.tri([0,SIDE_TOP,z],[prof[i][0]*.86,prof[i][1],z],[prof[i+1][0]*.86,prof[i+1][1],z],lv.upper,[0,2.4,z-1]);}
 {const z=-6,w=HALF_W*.985,gw:Hole={z0:-GANGWAY_HALF,z1:GANGWAY_HALF,y0:CAR_FLOOR_Y,y1:GANGWAY_TOP};
  wallCells(-w,w,[BODY_Y0,SPLIT_Y,SIDE_TOP],[gw],(a,b,y0,y1)=>endQuad(g,z,-1,a,b,y0,y1,(y0+y1)/2<SPLIT_Y?lv.lower:lv.upper));
  g.bend=INNER_BEND;g.defPart=PART.left;wallCells(-IW,IW,[CAR_FLOOR_Y,SIDE_TOP],[gw],(a,b,y0,y1)=>endQuad(g,ZI0,1,a,b,y0,y1,wallRamp));
  if(closeUp)for(const sx of [-1,1])g.fillet([sx*GANGWAY_HALF,GANGWAY_TOP,ZI0+.003],[-sx,0,0],[0,-1,0],.14,wallRamp,[0,2,ZI0-1],closeUp?5:1);// rounded gangway corners
  for(const s of [-1,1])g.quad([s*IW,SIDE_TOP,ZI0],[s*COVE_X,CEIL_Y,ZI0],[0,CEIL_Y,ZI0],[0,SIDE_TOP,ZI0],K.wall,[0,3.2,ZI0-1]);
  g.bend=0;g.defPart=0;reveal(g,gw,z,ZI0,K.frame,false,true);
  for(let i=SIDE0;i<SIDE1;i++)g.tri([0,SIDE_TOP,z],[prof[i][0]*.985,prof[i][1],z],[prof[i+1][0]*.985,prof[i+1][1],z],lv.roof,[0,2.4,z+1]);
  // the gangway bellows to the next car (half of the 0.4 m gap; the coupled car draws the other half), ribbed, both faces
  const bz0=-6,bz1=-6-CAR_GAP_HALF,bx=GANGWAY_HALF+.17,by0=CAR_FLOOR_Y-.05,by1=GANGWAY_TOP+.12;
  for(let k=0;k<2;k++){const za=bz0+(bz1-bz0)*k/2,zb=bz0+(bz1-bz0)*(k+1)/2,o=k%2?K.bellows:col(K.bellows,1.12).getStyle(),i=k%2?K.bellowsIn:col(K.bellowsIn,.9).getStyle();
   for(const s of [-1,1]){g.quad([s*bx,by0,za],[s*bx,by1,za],[s*bx,by1,zb],[s*bx,by0,zb],o,[0,2,za]);g.quad([s*GANGWAY_HALF,by0,za],[s*GANGWAY_HALF,by1,za],[s*GANGWAY_HALF,by1,zb],[s*GANGWAY_HALF,by0,zb],i,[s*2,2,za]);}
   g.quad([-bx,by1,za],[bx,by1,za],[bx,by1,zb],[-bx,by1,zb],o,[0,0,za]);g.quad([-GANGWAY_HALF,GANGWAY_TOP,za],[GANGWAY_HALF,GANGWAY_TOP,za],[GANGWAY_HALF,GANGWAY_TOP,zb],[-GANGWAY_HALF,GANGWAY_TOP,zb],i,[0,9,za]);}
  g.quad([-GANGWAY_HALF,CAR_FLOOR_Y,bz0],[GANGWAY_HALF,CAR_FLOOR_Y,bz0],[GANGWAY_HALF,CAR_FLOOR_Y,bz1],[-GANGWAY_HALF,CAR_FLOOR_Y,bz1],K.step,[0,0,bz0]);}
 // ---- the interior every train shows: floor, ceiling + cove + light strips, benches, poles, strap rails, the cab partition, the desk
 g.bend=INNER_BEND;g.defPart=PART.left;interior(g,lv,closeUp);g.bend=0;g.defPart=0;
 // ---- cab front: destination board frame, round headlamps in bezels, tail + marker lamps, stripes, headmark, number plate,
 // wipers, grab rail, skirt, anti-climber and coupler
 {const z=6.004;
  g.panelZ(0,3.43,z,.64,.16,1,K.surround);g.panelZ(0,3.43,z+.003,.58,.11,1,COL.dest,PART.head);
  for(const [y,h,c] of lv.stripes)if(y+h/2<2.2)g.panelZ(0,y,z,1.2,h/2,1,c);
  for(const x of [-.86,.86]){if(COMIC){g.discZ(x,3.42,z+.002,.165,K.surround,0,16);g.discZ(x,3.42,z+.005,.14,'#dcdedb',0,16);g.discZ(x,3.42,z+.008,.112,COL.head,PART.head,16);g.discZ(x-.03,3.45,z+.011,.04,'#ffffff',PART.head,10);}/* comic: a rim, a lens and a hot spot (they were flat hexagons) */
   else{g.discZ(x,3.42,z+.002,.15,K.surround);g.discZ(x,3.42,z+.006,.11,COL.head,PART.head);}
   g.panelZ(x*1.18,1.45,z+.003,COMIC?.125:.1,COMIC?.08:.065,1,K.surround);if(COMIC)g.panelZ(x*1.18,1.45,z+.0045,.108,.064,1,'#dcdedb');g.panelZ(x*1.18-.045,1.45,z+.006,.04,.045,1,COL.tail,PART.brake);g.panelZ(x*1.18+.045,1.45,z+.006,.04,.045,1,'#fff3d2',PART.head);}
  if(COMIC){// our own line crest: a gold ring, a white field, a ball over a livery band and three wave ticks
   g.discZ(0,1.66,z+.004,.27,COL.gold,0,18);g.discZ(0,1.66,z+.007,.235,COL.white,0,18);g.panelZ(0,1.545,z+.01,.17,.03,1,lv.lower);g.panelZ(0,1.49,z+.01,.11,.014,1,lv.lower);
   g.discZ(0,1.72,z+.01,.105,'#2c2933',0,14);g.discZ(0,1.72,z+.013,.09,COL.white,0,14);g.discZ(0,1.72,z+.016,.036,'#2c2933',0,5);for(let k=0;k<5;k++){const a2=k*Math.PI*2/5+Math.PI/2;g.discZ(Math.cos(a2)*.074,1.72+Math.sin(a2)*.074,z+.016,.02,'#2c2933',0,5);}
   // window frames, wiper blades and pivots, a striped buffer beam, the plate's frame, panel lines, corner steps
   for(const h of SCREEN){const xc=(h.z0+h.z1)/2,hw=(h.z1-h.z0)/2,yc=(h.y0+h.y1)/2,hh=(h.y1-h.y0)/2,fc='#dcdedb';g.panelZ(xc,h.y1+.018,z+.004,hw+.036,.018,1,fc);g.panelZ(xc,h.y0-.018,z+.004,hw+.036,.018,1,fc);g.panelZ(h.z0-.018,yc,z+.004,.018,hh,1,fc);g.panelZ(h.z1+.018,yc,z+.004,.018,hh,1,fc);}
   for(const x0 of [-.95,.12]){g.discZ(x0,2.34,z+.024,.03,'#2c2933',0,8);g.beam([x0+.33,2.72,z+.026],[x0+.5,2.5,z+.026],.02,'#1f1d24');}
   for(let k=0;k<10;k++)g.panelZ(-1.035+k*.23,1.1,z+.004,.115,.04,1,k%2?'#2c2933':COL.yellow);
   g.panelZ(0,1.3,z+.002,.335,.115,1,'#2c2933');for(const x of [-.3,.3])g.discZ(x,1.3,z+.012,.012,'#8d8b96',0,6);
   for(const x of [-.66,.66])g.panelZ(x,1.6,z+.003,.007,.5,1,col(lv.lower,.78).getStyle());
   for(const x of [-.98,.98]){g.box(x,.62,6.1,.14,.02,.09,K.step);g.box(x,.86,6.06,.012,.24,.012,K.under2);}}
  else if(lv.emblem){g.discZ(0,1.66,z+.004,.24,COL.gold);g.discZ(0,1.66,z+.007,.2,COL.white);g.discZ(0,1.66,z+.01,.075,'#2c2a28',0,5);}
  else{g.discZ(0,1.66,z+.004,.22,COL.gold);g.discZ(0,1.66,z+.007,.18,lv.upper);g.discZ(0,1.66,z+.01,.07,COL.white,0,5);}
  g.panelZ(0,1.3,z+.004,.3,.085,1,COL.white,PART.left);/* POLISH 3: the number plate glows at night (the night channel) */plateText(g,lv.plate,0,1.3,z+.008,.11);
  for(const x0 of [-.95,.12])g.beam([x0,2.34,z+.02],[x0+.42,2.62,z+.02],.012,'#3b3a38');// wipers resting on each pane
  g.beam([-.5,2.12,6.06],[.5,2.12,6.06],.025,K.frame);
  g.quad([-1.15,BODY_Y0,6.0],[1.15,BODY_Y0,6.0],[1.0,.42,6.2],[-1.0,.42,6.2],K.under,[0,.7,5]);
  for(let k=0;k<3;k++)g.box(0,.9+k*.055,6.08,.55,.018,.06,K.step);// anti-climber ribs
  if(COMIC)comicCouplers(g,closeUp);else{g.box(0,.72,6.25,.12,.1,.25,K.spring);g.box(0,.72,6.5,.2,.14,.06,K.frame);g.box(0,.72,-6.2,.12,.1,.2,K.spring);}}
 // ---- underfloor: two-tone equipment boxes between the bogies
 if(COMIC)comicUnderframe(g,closeUp);else for(const [z,hz,s] of [[-2.2,.75,1],[-.2,.6,-1],[1.6,.8,1],[-1.6,.55,-1],[1.5,.5,-1]] as const){g.box(s*.72,.82,z,.42,.2,hz,K.under,0,undefined,true);g.panelX(s*1.145,z-hz+.05,z+hz-.05,.68,.96,s,K.under2);}
 // ---- bogies: frames, bolster, axle boxes, air springs and four spinning wheels each (dark grey, never black)
 if(COMIC)comicBogies(g,closeUp);else for(const bz of [-BOGIE_HALF,BOGIE_HALF]){
  for(const s of [-1,1]){g.box(s*.84,.62,bz,.06,.11,1.35,K.bogie);for(const az of [bz-1.05,bz+1.05])g.box(s*.86,WHEEL_R,az,.07,.09,.12,K.spring);
   g.box(s*.8,.9,bz,.13,.11,.2,K.spring);for(const az of [bz-.55,bz+.55])g.box(s*.86,.62,az,.05,.15,.06,K.under2);}
  g.box(0,.72,bz,.8,.08,.25,K.bogie);for(const az of [bz-1.05,bz+1.05]){for(const x of [-.68,.68])wheel(g,x,az,closeUp);g.box(0,WHEEL_R,az,.6,.045,.045,K.spring,PART.rearWheel,[0,WHEEL_R,az]);}}// Nov 26 2026: an axle between each pair (a wheelset; 8 tris)
 // ---- roof: two air-conditioner units (a raised chamfered lid, side grilles, a fan) and a single-arm pantograph on insulators
 for(const z of [-2.7,1.7]){const y=ROOF_TOP-.02;g.box(0,y+.11,z,.6,.11,.82,K.roofUnit);
  const t=y+.3,P=(x:number,yy:number,zz:number):V=>[x,yy,z+zz];
  g.quad(P(-.45,t,-.65),P(.45,t,-.65),P(.45,t,.65),P(-.45,t,.65),K.roofTop,[0,0,z]);
  g.quad(P(-.6,y+.22,-.82),P(.6,y+.22,-.82),P(.45,t,-.65),P(-.45,t,-.65),K.roofTop,[0,0,z]);g.quad(P(-.6,y+.22,.82),P(.6,y+.22,.82),P(.45,t,.65),P(-.45,t,.65),K.roofTop,[0,0,z]);
  for(const s of [-1,1]){g.quad(P(s*.6,y+.22,-.82),P(s*.6,y+.22,.82),P(s*.45,t,.65),P(s*.45,t,-.65),K.roofTop,[0,0,z]);g.panelX(s*.605,z-.6,z+.6,y+.05,y+.18,s,K.grille);}
  for(let k=0;k<6;k++){const a=k/6*Math.PI*2,b=(k+1)/6*Math.PI*2;g.tri([0,t+.005,z],[Math.cos(a)*.22,t+.005,z+Math.sin(a)*.22],[Math.cos(b)*.22,t+.005,z+Math.sin(b)*.22],K.grille,[0,0,z]);}}
 {const pz=-.5,y=ROOF_TOP-.01;for(const x of [-.42,.42])for(const dz of [-.4,.4])g.box(x,y+.06,pz+dz,.05,.06,.05,K.insul);
  g.box(0,y+.14,pz,.48,.025,.48,K.panto);const knee:V=[0,4.22,pz+.95],head:V=[0,4.74,pz-.2];
  // AAA 4: the arm and the pan head are PART.panto about the base frame (the vehicle shader folds them a little with the sway)
  const PB:V=[0,y+.17,pz],PP=PART.panto;
  for(const x of [-.14,.14])g.beam([x,y+.17,pz-.3],[x*.4,knee[1],knee[2]],.03,K.panto,PP,PB);g.beam([0,y+.17,pz-.1],[0,y+.5,pz+.4],.02,K.panto,PP,PB);
  g.beam(knee,head,.022,K.panto,PP,PB);for(const dz of [-.07,.07])g.beam([-.62,4.77,head[2]+dz],[.62,4.77,head[2]+dz],.022,K.panto,PP,PB);
  for(const s of [-1,1])g.beam([s*.62,4.77,head[2]],[s*.86,4.66,head[2]],.018,K.panto,PP,PB);}
 if(COMIC){const rc=col(lv.roof,.8).getStyle(),top:[number,number][]=[[-1.24,3.54],[-1.02,3.66],[-.55,3.73],[0,ROOF_TOP],[.55,3.73],[1.02,3.66],[1.24,3.54]];
  for(let z=-5.5;z<=5.51;z+=1.1){if(Math.abs(z+2.7)<1||Math.abs(z-1.7)<1||Math.abs(z+.5)<.7)continue;for(let k=0;k<top.length-1;k++){const [xa,ya]=top[k],[xb,yb]=top[k+1];g.quad([xa,ya+.014,z-.03],[xb,yb+.014,z-.03],[xb,yb+.014,z+.03],[xa,ya+.014,z+.03],rc,[0,0,z]);}}
  g.box(.5,3.76,-3.9,.05,.035,1.75,'#8b9299');g.box(.5,3.76,3.75,.05,.035,1.2,'#8b9299');for(const zz of [-5.4,-2.3,2.7,4.8])g.box(.5,3.775,zz,.075,.045,.09,K.grille);// cable ducts with junction boxes
  for(const z of [-2.7,1.7])for(const dz of [-.42,-.14,.14,.42])for(const sx of [-1,1])g.quad([sx*.3,ROOF_TOP+.286,z+dz-.035],[sx*.42,ROOF_TOP+.286,z+dz-.035],[sx*.42,ROOF_TOP+.286,z+dz+.035],[sx*.3,ROOF_TOP+.286,z+dz+.035],K.grille,[0,0,z]);// lid louvres
  for(const x of [-.42,.42])g.beam([x,ROOF_TOP+.13,-.95],[x,ROOF_TOP+.13,-.05],.022,K.panto);// the pantograph's base frame
  for(const dz of [-.07,.07])g.beam([-.5,4.795,-.7+dz],[.5,4.795,-.7+dz],.014,'#26242b',PART.panto,[0,ROOF_TOP+.16,-.5]);}// carbon contact strips
 return {geometry:g.build(),triangles:g.tris};
}
const CAR_GAP_HALF=.2,INNER_BEND=.65;
/** Night: the interior glows by this × the night factor (the train's indicator channel: lamp.z), so a lit car reads warm from outside;
 *  the ceiling light strips are on the head-lamp channel (always on, brighter at night and in the tunnel, like a real car's lights). */
export const INTERIOR_GLOW=.48;
/** Comic look: at Night the carriage's own paints glow this much (the comic night grade is blue: the cream walls and the timber have to
 *  carry the warmth themselves); Sunset keeps DUSK_LIT x INTERIOR_GLOW. */
export const INTERIOR_GLOW_NIGHT=.86;
/** The cream interior (all trains) and, closeUp, its detail. Faces face the aisle: they are seen through the glass and doorways. */
function interior(g:VGeo,lv:Livery,closeUp:boolean){
 const SOFT=SOFT_ON&&closeUp;// the rounded interior is the close-up car's (the one ridden or stood beside): far cars keep their cheap boxes
 const F=CAR_FLOOR_Y,seat=moquette(lv),seatDark=col(seat,.78).getStyle(),seatLite=col(seat,1.12).getStyle();
 // floor: lighter in the aisle, darker by the walls; a darker patch under each bench (occlusion)
 const SEGS=[[ZI0,Z1,1,1],[Z1,ZI1,1,CAB_K]] as const;// the straight part, then the cab end (narrowing with the body)
 for(const [za,zb,ka,kb] of SEGS)for(const [x0,x1,c] of [[-IW,-.5,col(K.floor,.86).getStyle()],[-.5,.5,K.floor],[.5,IW,col(K.floor,.86).getStyle()]] as const){
  const A=(x:number)=>Math.abs(x)>.6?x*ka:x,B=(x:number)=>Math.abs(x)>.6?x*kb:x;g.quad([A(x0),F,za],[A(x1),F,za],[B(x1),F,zb],[B(x0),F,zb],c,[0,F-1,0]);}
 for(const s of [-1,1])for(const [a,b] of BENCHES)g.quad([s*.7,F+.003,a],[s*IW,F+.003,a],[s*IW,F+.003,b],[s*.7,F+.003,b],col(K.floor,.66).getStyle(),[0,F-1,0]);
 // ceiling and cove, two light strips (the indicator channel: lit by the night factor, like the old window band)
 // Nov 24 2026 (night ceiling): the flat between the light strips is a warmer cream (K.ceilMid), so under the blue night light plus
 // the interior glow it reads warm instead of light grey; the outer flats and the cove keep K.ceil.
 for(const [za,zb,ka,kb] of SEGS){for(const [x0,x1,c] of [[-COVE_X,-.46,K.ceil],[-.46,.46,K.ceilMid],[.46,COVE_X,K.ceil]] as const){const A=(x:number)=>Math.abs(x)>.6?x*ka:x,B=(x:number)=>Math.abs(x)>.6?x*kb:x;
   g.quad([A(x0),CEIL_Y,za],[A(x1),CEIL_Y,za],[B(x1),CEIL_Y,zb],[B(x0),CEIL_Y,zb],c,[0,CEIL_Y+1,0]);}
  for(const s of [-1,1])g.quad([s*IW*ka,SIDE_TOP,za],[s*COVE_X*ka,CEIL_Y,za],[s*COVE_X*kb,CEIL_Y,zb],[s*IW*kb,SIDE_TOP,zb],ramp(K.ceil,SIDE_TOP,CEIL_Y,.9),[s*3,5,(za+zb)/2]);}
 for(const s of [-1,1]){
  if(SOFT){const lc=new T.Color(K.light),xc=s*.58;g.shade=1;// a rounded (pill-section) diffuser, its edges falling off (the glow saturates a flat colour)
   g.rbox(xc,CEIL_Y-.04,(-5.6+CAB_Z-.2)/2,.13,.045,(CAB_Z-.2+5.6)/2,(v:V)=>{const u=Math.min(1,Math.abs(v[0]-xc)/.13);return _c.copy(lc).multiplyScalar(1-.45*u*u);},.044,1,PART.head);g.shade=0;}
  else g.quad([s*.46,CEIL_Y-.006,-5.6],[s*.7,CEIL_Y-.006,-5.6],[s*.7,CEIL_Y-.006,CAB_Z-.2],[s*.46,CEIL_Y-.006,CAB_Z-.2],K.light,[0,CEIL_Y+1,0],PART.head);}
 // the cab partition (cream on the passenger side, grey in the cab) with its window, the cab desk
 {const hs=PART_WINS;wallCells(-IW,IW,[F,SIDE_TOP],hs,(a,b,y0,y1)=>{endQuad(g,CAB_Z,-1,a,b,y0,y1,ramp(K.wall,F,F+1.1,.74));endQuad(g,CAB_Z+.05,1,a,b,y0,y1,K.cab);});
  for(const s of [-1,1]){g.quad([s*IW,SIDE_TOP,CAB_Z],[s*COVE_X,CEIL_Y,CAB_Z],[0,CEIL_Y,CAB_Z],[0,SIDE_TOP,CAB_Z],K.wall,[0,3.2,CAB_Z+1]);}
  for(const h of PART_WINS)reveal(g,h,CAB_Z,CAB_Z+.05,K.frame,false);
  if(closeUp)for(const h of PART_WINS)for(const [xx,yy,dx,dy] of [[h.z0,h.y0,1,1],[h.z1,h.y0,-1,1],[h.z0,h.y1,1,-1],[h.z1,h.y1,-1,-1]] as const)g.fillet([xx,yy,CAB_Z-.003],[dx,0,0],[0,dy,0],.08,ramp(K.wall,F,F+1.1,.74),[0,2,CAB_Z+1],closeUp?4:1);
  g.box(0,F+.42,5.62,1.02,.42,.3,K.desk);g.quad([-1.02,F+.84,5.32],[1.02,F+.84,5.32],[1.02,F+1.0,5.9],[-1.02,F+1.0,5.9],col(K.desk,1.15).getStyle(),[0,0,6]);}
 for(const s of [-1,1]){
  // benches: stainless kick panel, a moquette cushion (lighter top, darker sides) and a two-tone backrest
  for(const [a,b] of BENCHES){const zc=(a+b)/2,hz=(b-a)/2,seatC=COMIC&&closeUp&&a===BENCHES[0][0]?'#d2644f':seat;
   if(SOFT){g.shade=.5;g.rbox(s*1.06,F+.26,zc,.28,.26,hz-.02,ramp(K.kick,F,F+.5,.7),.08,0);g.shade=0;}// a rounded seat base
   else g.box(s*1.06,F+.26,zc,.28,.26,hz,ramp(K.kick,F,F+.5,.7));
   if(SOFT){// Train interior (Nov 27): a puffy cushion per seat (seat + backrest), round edges (~40% of the thickness), seam dips
    g.shade=1;const n=Math.max(1,SEAT_SLOTS_Z.filter(sz=>sz>a&&sz<b).length),w=(b-a)/n;
    for(let k=0;k<n;k++){const z=a+w*(k+.5),hz2=w/2-.035;g.rbox(s*(BENCH_FRONT+.31),F+.56,z,.3,.085,hz2,seatC,.07,1,0,undefined,.025);// the seat cushion (top F+.645 + dome)
     g.rbox(s*(BENCH_BACK+.08),F+.87,z,.08,.2,hz2,seatC,.075,1,0,undefined,.02);
     if(COMIC)comicMoquette(g,lv,s,z,hz2,seatC,a===BENCHES[0][0]);if(COMIC){
      g.beam([s*(BENCH_FRONT+.012),F+.632,z-hz2+.02],[s*(BENCH_FRONT+.012),F+.632,z+hz2-.02],.011,'#f6efe0');}}// the backrest cushion
    g.shade=0;}
   else if(SOFT_ON){g.shade=.8;g.rbox(s*(BENCH_FRONT+.31),F+.57,zc,.31,.072,hz-.02,seat,.06,0);g.shade=0;g.box(s*(BENCH_BACK+.07),F+.84,zc,.07,.2,hz-.02,seatDark);}// normal tier: one soft (chamfered, toned) cushion per bench
   else{g.box(s*(BENCH_FRONT+.31),F+.575,zc,.31,.065,hz,seatDark);g.quad([s*(BENCH_FRONT+.03),F+.642,a+.02],[s*(IW-.02),F+.642,a+.02],[s*(IW-.02),F+.642,b-.02],[s*(BENCH_FRONT+.03),F+.642,b-.02],seat,[0,F,zc]);
   g.box(s*(BENCH_BACK+.07),F+.74,zc,.07,.1,hz,seatDark);g.box(s*(BENCH_BACK+.07),F+.94,zc,.07,.1,hz,seat);}
   if(closeUp){if(!SOFT)g.quad([s*BENCH_FRONT,F+.6,a],[s*(BENCH_FRONT+.04),F+.642,a],[s*(BENCH_FRONT+.04),F+.642,b],[s*BENCH_FRONT,F+.6,b],seatLite,[0,F+.3,zc]);// a bevel on the cushion's front edge
    if(SOFT){g.shade=.6;for(const ze of [a,b])g.rslab([s*(BENCH_FRONT+.32),F+.52,ze],[1,0,0],[0,1,0],[0,0,1],.3,.44,.05,.16,COMIC?SCREEN_WOOD:K.pole,0,2,2);g.shade=0;
     if(COMIC)for(const ze of [a,b])for(const d of [-1,1]){const xa=BENCH_FRONT+.12,xb=BENCH_FRONT+.52,z=ze+d*.0262;endQuad(g,z,d,Math.min(s*xa,s*xb),Math.max(s*xa,s*xb),F+.2,F+.84,'#a67a4f');endQuad(g,z+d*.001,d,Math.min(s*(xa+.03),s*(xb-.03)),Math.max(s*(xa+.03),s*(xb-.03)),F+.23,F+.81,'#c3966a');
      for(const y of [F+.42,F+.62])endQuad(g,z+d*.002,d,Math.min(s*(xa+.03),s*(xb-.03)),Math.max(s*(xa+.03),s*(xb-.03)),y,y+.012,'#a67a4f');}}// timber end screens: a framed panel with two slat lines// padded end screens, round corners
    else for(const ze of [a,b])g.box(s*(BENCH_FRONT+.32),F+.52,ze,.3,.44,.012,K.pole);// stainless end screens
    // POLISH 3 (owner shot 68: "remove this divider bar between seats, it's weird just sticking out"): no upright posts between slots
    if(SOFT){g.shade=.6;g.rbox(s*1.17,3.06,zc,.17,.014,hz,K.rack,.013,0);g.rbeam([s*1.0,3.04,a+.03],[s*1.0,3.04,b-.03],.016,K.pole,0,undefined,10);g.shade=0;}
    else{g.box(s*1.17,3.06,zc,.17,.008,hz,K.rack);g.beam([s*1.0,3.04,a],[s*1.0,3.04,b],.012,K.pole);}}}// luggage rack over the bench
  // grab poles at the door bays (bench ends), the strap rail
  // Train interior (Nov 27): round poles (10 sides near, 6 far) with soft collars where they meet the floor and the ceiling
  const SIDES=SOFT?10:6,pole=SOFT?(a:V,b:V,r:number,c:string)=>g.rbeam(a,b,r,c,0,undefined,SIDES):g.beam.bind(g),knob=(x:number,y:number,z:number,r:number)=>g.bead(x,y+(y<2?.005:-.005),z,.024,r,.035,K.pole,8,2);// a soft round collar (a lathe bead: no open ends)
  if(SOFT_ON)g.shade=.8;
  for(const zc of DOORS)for(const d of [-1,1]){const z=zc+d*(DOOR_HALF+.12);pole([s*.78,F,z],[s*.78,CEIL_Y,z],.024,COMIC?POLE_YELLOW:K.pole);if(SOFT){knob(s*.78,F+.03,z,.045);knob(s*.78,CEIL_Y-.03,z,.04);}}
  if(SOFT){// the rail and its ends bending up into the ceiling: ONE swept tube with round elbows (no notch at the corners)
   const x=s*STRAP_X,Y=STRAP_RAIL_Y,z0=-5.7,z1=CAB_Z-.15,E=.09,A=VGeo.arc;
   g.tube([[x,CEIL_Y,z0],...A([x,Y+E,z0+E],[0,0,-1],[0,-1,0],E,0,Math.PI/2,4),...A([x,Y+E,z1-E],[0,-1,0],[0,0,1],E,0,Math.PI/2,4),[x,CEIL_Y,z1]],.02,K.pole,0,undefined,SIDES);}
  else pole([s*STRAP_X,STRAP_RAIL_Y,-5.7],[s*STRAP_X,STRAP_RAIL_Y,CAB_Z-.15],.02,K.pole);
  g.shade=0;
  if(closeUp){
   // hangers and strap handles (a strap and a triangular grip), over the bench fronts
   if(SOFT)g.shade=.8;for(const z of [-5.5,-2.5,0,2.5,4.4]){pole([s*STRAP_X,STRAP_RAIL_Y,z],[s*STRAP_X,CEIL_Y,z],.012,K.pole);}g.shade=0;
   // the straps swing about the rail in the vehicle shader (PART.strap, pivot in aPart): with the car's curve lean and a soft pendulum
   // after starts / stops (trafficVehicles.ts uSway). No per-strap CPU work; rigid with prefers-reduced-motion.
   for(const [a,b] of BENCHES){const n=Math.max(1,Math.round((b-a)/.6));for(let k=0;k<n;k++){const z=a+(k+.5)*(b-a)/n,x=s*STRAP_X,yb=STRAP_GRIP_Y+.1,P:V=[x,STRAP_RAIL_Y,z],S=PART.strap;
    if(SOFT){g.shade=.8;g.rbeam(P,[x,yb+.005,z],.012,'#e9e4d6',S,P,6);// a short round stem and a fat round loop handle
     g.tube(VGeo.arc([x,(yb+STRAP_GRIP_Y)/2-.01,z],[0,1,0],[0,0,1],(yb-STRAP_GRIP_Y)/2+.02,0,Math.PI*2*(1-1/12),11),.016,'#f2efe6',S,P,5,true);g.shade=0;}// one continuous torus (owner 188: no notches)
    else g.beam(P,[x,yb,z],.012,'#e9e4d6',S,P);
    if(!SOFT){g.beam([x,yb,z-.06],[x,yb,z+.06],.01,'#f2efe6',S,P);g.beam([x,yb,z-.06],[x,STRAP_GRIP_Y,z],.01,'#f2efe6',S,P);g.beam([x,yb,z+.06],[x,STRAP_GRIP_Y,z],.01,'#f2efe6',S,P);}}}
   // posters on the cove over the windows, door chime lamps (amber), the floor's yellow door edge and the aisle line, blinds
   for(const ps of POSTERS)if(ps.s===s)poster(g,s,ps.z0,ps.z1,ps.kind);
   for(const zc of DOORS){if(SOFT)g.rbox(s*(IW-.025),DOOR_Y1+.04,zc,.025,.025,.09,K.chime,.024,0);else g.box(s*(IW-.025),DOOR_Y1+.04,zc,.025,.025,.09,K.chime);
    g.quad([s*(IW-.16),F+.004,zc-DOOR_HALF],[s*IW,F+.004,zc-DOOR_HALF],[s*IW,F+.004,zc+DOOR_HALF],[s*(IW-.16),F+.004,zc+DOOR_HALF],K.yellow,[0,F-1,zc]);}
   for(const k of [0,3]){const w=WINDOWS[k];for(const d of [1,-1])g.panelX(s*(IW+.012),w.z0,w.z1,w.y1-.2,w.y1,d*s,K.blind);}}}
 if(closeUp){for(const x of [-.47,.43])g.quad([x,F+.002,ZI0+.05],[x+.04,F+.002,ZI0+.05],[x+.04,F+.002,CAB_Z-.05],[x,F+.002,CAB_Z-.05],K.floor2,[0,F-1,0]);
  // ceiling vents (a pale strip with dark slots) and the driver's seat
  if(SOFT_ON){g.shade=.5;g.rbox(0,CEIL_Y-.012,(-5.6+CAB_Z-.2)/2,.2,.014,(CAB_Z-.2+5.6)/2,K.vent,.013,1);g.shade=0;}// a soft-edged ceiling panel
  else g.quad([-.2,CEIL_Y-.004,-5.6],[.2,CEIL_Y-.004,-5.6],[.2,CEIL_Y-.004,CAB_Z-.2],[-.2,CEIL_Y-.004,CAB_Z-.2],K.vent,[0,CEIL_Y+1,0]);
  const VY=CEIL_Y-(SOFT_ON?.028:.008);for(let z=-5.2;z<CAB_Z-.4;z+=1.3)g.quad([-.1,VY,z],[.1,VY,z],[.1,VY,z+.36],[-.1,VY,z+.36],K.slot,[0,CEIL_Y+1,0]);
  if(SOFT_ON){g.shade=.7;g.rbox(-.45,F+.3,5.05,.24,.3,.22,K.desk,.08,1);g.rbox(-.45,F+.75,4.86,.24,.25,.05,K.desk,.045,1);g.shade=0;}
  else{g.box(-.45,F+.3,5.05,.24,.3,.22,K.desk);g.box(-.45,F+.75,4.86,.24,.25,.04,K.desk);}
  if(COMIC){comicInterior(g,lv);comicInterior2(g,lv);}}
}
/** Comic look, the ridden car only: the parts that give the carriage depth and a lived-in feel (owner shot 270). ~700 triangles,
 *  the car's own vertex-colour mesh (no draw, texture or light). Nothing enters the seat volume, the aisle or the door bays. */
function comicInterior(g:VGeo,lv:Livery){const F=CAR_FLOOR_Y,ink='#2c2933',dado='#b9a98a',trim='#5a4d44';
 const runs:[number,number][]=[[ZI0,DOORS[0]-DOOR_HALF],[DOORS[0]+DOOR_HALF,DOORS[1]-DOOR_HALF],[DOORS[1]+DOOR_HALF,DOORS[2]-DOOR_HALF],[DOORS[2]+DOOR_HALF,CAB_Z]];
 for(const s of [-1,1]){const xw=s*(IW-.004);
  // walls: a darker dado under the windows with a trim line and a skirting; window seals and sills
  for(const [a,b] of runs){g.panelX(xw,a,b,F,WIN_Y0-.09,-s,dado);g.panelX(s*(IW-.007),a,b,WIN_Y0-.12,WIN_Y0-.09,-s,trim);g.panelX(s*(IW-.007),a,b,F,F+.09,-s,K.kick);}
  for(const w of WINDOWS){if(w.z0>CAB_Z)continue;const e=.03,x=s*(IW-.008);g.panelX(x,w.z0-e,w.z1+e,w.y1,w.y1+e,-s,K.rubber);g.panelX(x,w.z0-e,w.z0,w.y0,w.y1,-s,K.rubber);g.panelX(x,w.z1,w.z1+e,w.y0,w.y1,-s,K.rubber);
   g.box(s*(IW-.035),w.y0-.02,(w.z0+w.z1)/2,.035,.02,(w.z1-w.z0)/2+.04,'#d8cdb6');}
  // doors: a button, an emergency handle, a hatched stand-clear strip on the floor
  for(const zc of DOORS){const zb=zc+DOOR_HALF+.17;g.panelX(s*(IW-.006),zb-.05,zb+.05,F+1.18,F+1.36,-s,ink);g.panelX(s*(IW-.009),zb-.03,zb+.03,F+1.24,F+1.3,-s,'#59c98a',PART.head);
   const ze=zc-DOOR_HALF-.17;g.panelX(s*(IW-.006),ze-.06,ze+.06,F+1.7,F+1.82,-s,'#d8433c');g.panelX(s*(IW-.009),ze-.035,ze+.035,F+1.735,F+1.785,-s,'#fff6e2');
   for(let k=0;k<6;k++){const z0=zc-DOOR_HALF+k*(DOOR_HALF/3),z1=z0+DOOR_HALF/3;g.quad([s*(IW-.44),F+.005,z0],[s*(IW-.17),F+.005,z0],[s*(IW-.17),F+.005,z1],[s*(IW-.44),F+.005,z1],k%2?ink:K.yellow,[0,F-1,zc]);}}
  // the ad strip: dark rails along the cove so the cards read as mounted; a line-map card over every door (its map: trainRunning.ts)
  coveQuad(g,s,.04,.075,-5.7,CAB_Z-.1,.006,trim);coveQuad(g,s,.925,.96,-5.7,CAB_Z-.1,.006,trim);
  for(const zc of DOORS)coveQuad(g,s,.1,.9,zc-.6,zc+.6,.005,'#f8f5ee');
  // luggage rack brackets
  for(const [a,b] of BENCHES)for(const z of [a+.12,b-.12])g.beam([s*(IW-.01),2.9,z],[s*1.02,3.045,z],.012,K.rack);
  // priority seats (the first bench): a floor outline and a wall sticker
  {const [a,b]=BENCHES[0],c='#d2644f',y=F+.005;for(const [x0,x1,z0,z1] of [[.3,.68,a,a+.04],[.3,.68,b-.04,b],[.3,.34,a,b]] as const)g.quad([s*x0,y,z0],[s*x1,y,z0],[s*x1,y,z1],[s*x0,y,z1],c,[0,F-1,0]);
   const zs=a+.06;g.panelX(s*(IW-.006),zs,zs+.18,WIN_Y0-.42,WIN_Y0-.2,-s,c);g.panelX(s*(IW-.009),zs+.06,zs+.12,WIN_Y0-.37,WIN_Y0-.25,-s,'#fff6e2');}}
 // floor: lighter tiles down the aisle; ceiling: panel joints
 for(let z=-5.6;z<CAB_Z-.3;z+=.62)g.quad([-.12,F+.004,z],[.12,F+.004,z],[.12,F+.004,z+.24],[-.12,F+.004,z+.24],K.floor2,[0,F-1,0]);
 for(let z=-5.0;z<CAB_Z-.3;z+=1.3)for(const s of [-1,1])g.quad([s*.72,CEIL_Y-.004,z+.7],[s*COVE_X,CEIL_Y-.004,z+.7],[s*COVE_X,CEIL_Y-.004,z+.72],[s*.72,CEIL_Y-.004,z+.72],'#bdb6a6',[0,CEIL_Y+1,0]);
}
const SCREEN_WOOD='#b88a5e',POLE_YELLOW='#e2b340',DOOR_TEAL='#5f9d98',CREAM='#f6efe0';
/** Where the interior print sits (trainRunning.ts insideQuads draws it from the boards canvas): the inner wall, the gangway end, the floor. */
export const INT={IW,ZI0,F:CAR_FLOOR_Y,signY:[3.03,3.2175,3.225,3.285],signHalf:.5,signOff:.063,cardY:[2.8,2.995]} as const;
/** Comic look, train interior (Nov 28): our own moquette, painted on the backrest's flat face and the cushion top (vertex colour, no
 *  texture): a cream headrest line over a thin club line, a row of five diamonds (cream centre, club accent, a lighter weave) over
 *  four small ones, three stripes on the cushion. The priority bench keeps its coral and carries a cream badge with a seated figure. */
function comicMoquette(g:VGeo,lv:Livery,s:number,z:number,hz2:number,seatC:string,priority:boolean){
 const F=CAR_FLOOR_Y,xf=s*(BENCH_BACK-.024),xm=xf-s*.002,lite=col(seatC,1.42).getStyle(),acc=priority?'#fff6e2':lv.emblem?'#f2c230':'#f39a52',inX:V=[xf+s,F+.85,z];
 g.panelX(xf,z-hz2+.03,z+hz2-.03,F+.99,F+1.02,-s,CREAM);g.panelX(xf,z-hz2+.03,z+hz2-.03,F+.966,F+.978,-s,acc);
 const dia=(zc:number,yc:number,r:number,c:string)=>g.quad([xf,yc-r,zc],[xf,yc,zc+r*.8],[xf,yc+r,zc],[xf,yc,zc-r*.8],c,inX);
 if(priority){g.panelX(xf,z-.085,z+.085,F+.76,F+.93,-s,CREAM);discX(g,xm,F+.897,z-.02,.02,-s,seatC,8);g.panelX(xm,z-.045,z+.005,F+.8,F+.87,-s,seatC);g.panelX(xm,z+.005,z+.05,F+.8,F+.826,-s,seatC);
  g.panelX(xm,z+.03,z+.066,F+.88,F+.892,-s,seatC);g.panelX(xm,z+.042,z+.054,F+.868,F+.904,-s,seatC);}
 else{for(let k=-2;k<=2;k++)dia(z+k*.115,F+.86,.036,k===0?CREAM:k%2?acc:lite);for(const k of [-1.5,-.5,.5,1.5])dia(z+k*.115,F+.775,.02,lite);}
 const y=F+.673,x0=BENCH_FRONT+.16,x1=BENCH_FRONT+.46;
 for(const [dz,c] of [[-.11,lite],[0,acc],[.11,lite]] as const)g.quad([s*x0,y,z+dz-.016],[s*x1,y,z+dz-.016],[s*x1,y,z+dz+.016],[s*x0,y,z+dz+.016],c,[s*x0,y-1,z]);
}
function discY(g:VGeo,x:number,y:number,z:number,r:number,color:string,sides=10){for(let k=0;k<sides;k++){const a=k/sides*Math.PI*2,b=(k+1)/sides*Math.PI*2;g.tri([x,y,z],[x+Math.cos(a)*r,y,z+Math.sin(a)*r],[x+Math.cos(b)*r,y,z+Math.sin(b)*r],color,[x,y+1,z]);}}
/** Comic look, train interior (Nov 28), second pass: ceiling fittings (light-panel frames and joints, rail clamps, vent louvres, speaker
 *  grilles), pier seams, the next-stop sign housings at both car ends, card frames, and what riders left on the racks, different on
 *  each train (by livery). The print on the signs, cards and stickers is trainRunning.ts insideQuads (the boards canvas). */
function comicInterior2(g:VGeo,lv:Livery){const F=CAR_FLOOR_Y,ink=INK,steel='#7d8791',v=(+lv.plate.slice(-1)||1)-1,zA=-5.6,zB=CAB_Z-.2,dn:V=[0,CEIL_Y+1,0];
 for(const s of [-1,1]){
  for(const zc of DOORS)for(const d of [-1,1]){const z=zc+d*(DOOR_HALF+.035);g.panelX(s*(IW-.006),z-.006,z+.006,F+.09,SIDE_TOP,-s,'#b3a58c');}
  for(const zj of [zA+.02,-4.3,-3.0,-1.7,-.4,.9,2.2,3.5,zB-.02])g.box(s*.58,CEIL_Y-.082,zj,.142,.012,.016,steel);
  for(const dx of [-.142,.142])g.box(s*.58+dx,CEIL_Y-.06,(zA+zB)/2,.008,.02,(zB-zA)/2,'#aeb6bc');
  for(const z of [-5.5,-2.5,0,2.5,4.4])g.box(s*STRAP_X,STRAP_RAIL_Y,z,.03,.03,.024,steel);
  for(const zc of DOORS)for(const dx of [-.1,.1])g.box(s*STRAP_X+dx,3.008,zc,.008,.014,.005,steel);}
 const VY=CEIL_Y-.03;
 for(let z=-5.2;z<CAB_Z-.4;z+=1.3){for(let k=0;k<3;k++){const z0=z+.06+k*.1;g.quad([-.1,VY,z0],[.1,VY,z0],[.1,VY,z0+.03],[-.1,VY,z0+.03],'#93a0aa',dn);}
  if(z+.95<CAB_Z-.4){const zc=z+.83;discY(g,0,VY,zc,.085,'#b4bdc3');discY(g,0,VY-.002,zc,.06,'#56616a');for(const d of [-.025,.025])g.quad([-.045,VY-.004,zc+d-.006],[.045,VY-.004,zc+d-.006],[.045,VY-.004,zc+d+.006],[-.045,VY-.004,zc+d+.006],'#93a0aa',dn);}}
 // the next-stop signs: a dark housing over the gangway and over the cab partition
 for(const [z,d] of [[ZI0,1],[CAB_Z,-1]] as const){g.shade=.5;g.rbox(0,3.155,z+d*.03,.56,.15,.03,ink,.025,1);g.shade=0;endQuad(g,z+d*.0605,d,-.52,.52,3.022,3.292,'#15181c');}
 // the cab partition: a dado with its trim and skirting, the crew door's seams and handle, a fire extinguisher on its bracket
 {const z=CAB_Z-.004;endQuad(g,z,-1,-.74,.74,F,2.0,'#b9a98a');endQuad(g,z-.003,-1,-.74,.74,2.0,2.03,'#5a4d44');endQuad(g,z-.003,-1,-.74,.74,F,F+.09,K.kick);
  for(const x of [-.34,.34])endQuad(g,z-.004,-1,x-.007,x+.007,F+.09,2.0,'#8c7f6c');endQuad(g,z-.005,-1,.22,.28,F+.92,F+1.06,steel);
  g.shade=.8;g.rbox(.56,F+.6,CAB_Z-.07,.05,.18,.05,'#d8433c',.045,1);g.shade=0;g.rbox(.56,F+.81,CAB_Z-.07,.02,.03,.02,ink,.015,0);g.box(.56,F+.6,CAB_Z-.012,.075,.03,.012,steel);endQuad(g,CAB_Z-.121,-1,.535,.585,F+.56,F+.67,CREAM);}
 // heater grilles on the seat bases
 for(const s of [-1,1])for(const [a,b] of BENCHES){const zc=(a+b)/2,h=Math.min(.28,(b-a)/2-.1);for(let k=0;k<4;k++)g.panelX(s*(.78-.003),zc-h,zc+h,F+.15+k*.05,F+.172+k*.05,-s,'#66727e');}
 // card frames on the gangway end wall
 for(const [x0,x1,y0,y1,c] of [[.55,.93,F+1.5,F+1.79,CREAM],[.55,.93,F+1.17,F+1.46,CREAM],[-.93,-.55,F+1.36,F+1.65,lv.lower]] as const)endQuad(g,ZI0+.006,1,x0,x1,y0,y1,c);
 // on the racks
 const suitcase=(sx:number,z:number,c:string)=>{const x=sx*1.17;g.shade=.6;g.rbox(x,3.2,z,.14,.12,.3,c,.05,1);g.shade=0;for(const dz of [-.14,.14])g.panelX(x-sx*.142,z+dz-.02,z+dz+.02,3.09,3.31,-sx,ink);g.panelX(x-sx*.143,z-.05,z+.05,3.285,3.31,-sx,'#d8cdb6');};
 const ball=(sx:number,z:number)=>{const x=sx*1.16;g.shade=1;g.rbox(x,3.18,z,.11,.11,.11,'#fdfaf0',.1,2);g.shade=0;for(const [dy,dz] of [[0,0],[.06,.07],[-.05,-.06]] as const)g.panelX(x-sx*.106,z+dz-.03,z+dz+.03,3.18+dy-.03,3.18+dy+.03,-sx,ink);};
 const scarf=(sx:number,z:number)=>{for(let k=0;k<5;k++)g.panelX(sx*(1.0-.02),z+k*.001,z+.12,3.03-k*.07,3.03-(k+1)*.07+.002,-sx,k%2?'#f6efe0':lv.lower);};
 const duffel=(sx:number,z:number,c:string)=>{const x=sx*1.17;g.shade=.8;g.rbox(x,3.17,z,.13,.095,.3,c,.09,1);g.shade=0;g.panelX(x-sx*.132,z-.24,z+.24,3.15,3.19,-sx,CREAM);g.panelX(x-sx*.133,z-.03,z+.03,3.12,3.22,-sx,ink);};
 const markers=(sx:number,z:number)=>{for(let k=0;k<6;k++)g.rbox(sx*1.15,3.086+k*.022,z,.09-k*.005,.011,.09-k*.005,['#f0762c','#f2c230','#5aa8de'][k%3],.01,0);};
 const bootBox=(sx:number,z:number)=>{const x=sx*1.17;g.rbox(x,3.13,z,.12,.055,.17,'#3d6f9c',.012,0);g.panelX(x-sx*.122,z-.17,z+.17,3.15,3.165,-sx,CREAM);g.panelX(x-sx*.123,z-.05,z+.05,3.095,3.135,-sx,'#f2c230');};
 if(v===0){suitcase(1,-2.2,'#b4573f');ball(-1,1.5);scarf(-1,.9);duffel(-1,-1.9,lv.lower);markers(1,1.2);}
 else if(v===1){duffel(1,-5.05,'#d2644f');ball(1,-1.5);scarf(1,1.9);markers(-1,-2.0);suitcase(-1,4.2,'#4f7f6a');bootBox(-1,1.2);}
 else{suitcase(-1,-5.1,'#c9a13a');ball(-1,-1.3);scarf(1,-2.6);duffel(1,1.4,lv.lower);markers(1,4.2);bootBox(1,-1.5);}
}
/** Comic look: the low sun's window patches inside a car whose sun side is +x (mirrored for the other side by the instance matrix):
 *  warm parallelograms on the floor across the aisle and on the far benches (cushion top, backrest), one per window and door pane.
 *  trainRunning.ts draws them additively at Sunset in one small instanced mesh (no light, no texture, no shadow). */
export function buildSunPatchGeometry(){const p:number[]=[],c:number[]=[],F=CAR_FLOOR_Y,SK=.26;
 const quad=(a:V,b:V,cc:V,d:V,k:number)=>{for(const q of [a,b,cc,a,cc,d]){p.push(q[0],q[1],q[2]);c.push(k,k*.5,k*.12);}};
 const spans:[number,number,boolean][]=[...WINDOWS.filter(w=>w.z1<=CAB_Z).map(w=>[w.z0+.02,w.z1-.02,false] as [number,number,boolean]),
  ...DOORS.flatMap(zc=>[[zc-DOOR_HALF+DOOR_EDGE+.02,zc-DOOR_EDGE,true],[zc+DOOR_EDGE,zc+DOOR_HALF-DOOR_EDGE-.02,true]] as [number,number,boolean][])];
 for(const [z0,z1,door] of spans){const xa=.2,xe=door?-(IW-.22):-(BENCH_FRONT-.02),sk=SK*(xa-xe)/1.2,y=F+.012;
  quad([xa,y,z0],[xa,y,z1],[xe,y,z1+sk],[xe,y,z0+sk],door?.8:1);
  if(!door)for(const [a,b] of BENCHES){const za=Math.max(z0+sk,a+.07),zb=Math.min(z1+sk,b-.07);if(zb-za<.1)continue;const xs=-(BENCH_FRONT+.04),xb=-(BENCH_BACK-.05),xr=-(BENCH_BACK-.03);
   quad([xs,F+.69,za],[xs,F+.69,zb],[xb,F+.69,zb+.06],[xb,F+.69,za+.06],.8);quad([xr,F+.72,za+.06],[xr,F+.72,zb+.06],[xr,F+1.04,zb+.12],[xr,F+1.04,za+.12],.6);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeBoundingSphere();return g;}
/** The far tier: one box per car (12 triangles): the lower livery colour low, the upper high, the roof colour on top. */
export function buildCarBox(lv:Livery){
 const g=new VGeo(),lo=new T.Color(lv.lower),hi=new T.Color(lv.upper),rf=new T.Color(lv.roof);g.box(0,(BODY_Y0+ROOF_TOP)/2,0,HALF_W,(ROOF_TOP-BODY_Y0)/2,6,lv.upper,0,undefined,true);
 const pos=g.p,c=g.c,n=g.n;for(let i=0;i<pos.length/3;i++){const k=n[i*3+1]>.5?rf:n[i*3+1]<-.5?new T.Color(K.under):pos[i*3+1]<2?lo:hi;c[i*3]=k.r;c[i*3+1]=k.g;c[i*3+2]=k.b;}
 return g.build();
}
/** The car's shadow caster (lighting 2, Nov 28 2026; owner shot 305: "what are these shadows on the left outside of the train?").
 *  The car never cast into the sun's shadow map, but the figures INSIDE it did (Kenji in the cab, a riding player), so their shadows
 *  lay on the ground beside the track with no car shadow round them. Now every car casts ONE closed convex shell: the body from just
 *  over the rail to the roof (underframe and bogies inside it) plus the two roof units. The shadow pass draws a caster's faces that
 *  look AWAY from the sun (three's default for a front-sided material), so a closed convex shell shadows the ground beyond it and
 *  nothing inside it: riders are lit as before and their own shadows always fall inside the car's. The roof units have no bottom
 *  face (it would lie over the riders' heads). Positions only; 48 triangles. Drawn only in the shadow pass (trainRunning shadowPass). */
export function buildCarShadowShell(){
 const p:number[]=[],quad=(a:number[],b:number[],c:number[],d:number[])=>{p.push(...a,...b,...c,...a,...c,...d);},L=6;
 const P:[number,number][]=[[-1.22,RAIL_TOP+.1],[1.22,RAIL_TOP+.1],[HALF_W,BODY_Y0],[HALF_W,SIDE_TOP],[.95,ROOF_TOP-.03],[-.95,ROOF_TOP-.03],[-HALF_W,SIDE_TOP],[-HALF_W,BODY_Y0]];
 for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];quad([a[0],a[1],L],[a[0],a[1],-L],[b[0],b[1],-L],[b[0],b[1],L]);}
 for(let i=1;i<P.length-1;i++){p.push(P[0][0],P[0][1],L,P[i][0],P[i][1],L,P[i+1][0],P[i+1][1],L);p.push(P[0][0],P[0][1],-L,P[i+1][0],P[i+1][1],-L,P[i][0],P[i][1],-L);}
 for(const zc of [-2.7,1.7]){const x0=-.5,x1=.5,y0=ROOF_TOP-.06,y1=ROOF_TOP+.29,z0=zc-.64,z1=zc+.64;
  quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]);quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]);quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]);
  quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]);quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));return g;
}
/** One door leaf (stainless, both faces, a real hole for its glass pane and rubber edges), facing +x, centred on its closed spot. */
export function buildDoorLeaf(){COMIC=comicOn();K=COMIC?K_COMIC:K_BASE;const g=new VGeo(),h=(DOOR_Y1-DOOR_Y0)/2,w=DOOR_HALF/2,yc=(DOOR_Y0+DOOR_Y1)/2,p0=DOOR_PANE[0]-yc,p1=DOOR_PANE[1]-yc,e=DOOR_EDGE,t=.015,st=ramp(COL.door,-h,0,.86);
 for(const d of [1,-1]){const x=d*t;g.bend=d<0?INNER_BEND:0;const sd=COMIC&&d<0?ramp(DOOR_TEAL,-h,0,.86):st;g.panelX(x,-w,w,-h,p0,d,sd);g.panelX(x,-w,w,p1,h,d,sd);g.panelX(x,-w,-w+e,p0,p1,d,sd);g.panelX(x,w-e,w,p0,p1,d,sd);
  g.panelX(d*(t+.002),-w,-w+.02,-h,h,d,K.rubber);g.panelX(d*(t+.002),w-.02,w,-h,h,d,K.rubber);
  if(COMIC){g.panelX(d*(t+.003),-w+.02,w-.02,-h,-h+.26,d,d<0?K.kick:'#8d9399');g.panelX(d*(t+.004),w-.13,w-.1,-.25,.12,d,K.rubber);if(d<0)g.panelX(d*(t+.0025),-w+.02,w-.02,-h+.26,p0-.04,d,'#4f8d88');
   if(d>0){const gk=.022,x2=d*(t+.003);g.panelX(x2,-w+e-gk,w-e+gk,p1,p1+gk,d,K.rubber);g.panelX(x2,-w+e-gk,w-e+gk,p0-gk,p0,d,K.rubber);g.panelX(x2,-w+e-gk,-w+e,p0,p1,d,K.rubber);g.panelX(x2,w-e,w-e+gk,p0,p1,d,K.rubber);
    for(const y of [-h+.3,p0-.12])g.panelX(x2,-w+.05,w-.05,y,y+.014,d,'#9a9ea3');}}}
 g.bend=0;g.defPart=0;reveal(g,{z0:-w+e,z1:w-e,y0:p0,y1:p1},-t,t,COL.door);for(const z of [-w,w])g.quad([-t,-h,z],[t,-h,z],[t,h,z],[-t,h,z],K.rubber,[0,0,0]);
 return g.build();}

// ---------------------------------------------------------------- glass + the soft contact shadow: ONE transparent instanced mesh
/** Every pane of every near car (the side windows, the windscreen, the partition glass), every door leaf's pane and each car's
 *  contact shadow are instances of ONE small geometry in ONE draw: a unit pane (x = 0 plane, both faces, a blue-grey sheen in
 *  vertex colour + alpha) and a unit feathered shadow (y = −0.5 plane, alpha fading to 0 at its edges). A pane instance squashes x
 *  (the shadow part collapses to an invisible sliver on the pane's bottom edge), a shadow instance squashes y (the pane collapses
 *  into the shadow's plane). Material: the vehicle material's program with transparency (a clone: blending, no depth write). */
const SQUASH=1e-4;
/** The shadow lies 12 mm over the sleeper tops (a continuous deck on the sea trestle, the sleepers on land), no wider than the deck. */
const SHADOW_Y=.2-RAIL_TOP+.012,SHADOW_HALF=1.15,SHADOW_CORE=.78,SHADOW_LEN=12.3;
function glassGeometry(){
 const p:number[]=[],n:number[]=[],c:number[]=[],a:number[]=[],cl=new T.Color();
 const vtx=(x:number,y:number,z:number,nx:number,ny:number,nz:number,hex:string,al:number)=>{cl.set(hex);p.push(x,y,z);n.push(nx,ny,nz);c.push(cl.r,cl.g,cl.b,al);a.push(0,0,0,0);};
 // the pane: top edge lighter (the sky), a diagonal sheen; front (+x) and back (−x) faces
 const corner=[[.5,-.5,'#d6e8f0',.5],[.5,.5,'#a8c0cd',.44],[-.5,.5,'#738c9b',.36],[-.5,-.5,'#88a2b1',.4]] as const;// [y, z, colour, alpha]
 for(const d of [1,-1]){const ord=d>0?[0,3,2,0,2,1]:[0,1,2,0,2,3];for(const k of ord){const [y,z,h,al]=corner[k];vtx(0,y,z,d,d>0?0:.6,0,h,d>0?al:al*(comicOn()?.2:.55));}}// comic (owner 270: "a flat hazy film"): the inside face is nearly clear// inside: clearer, lit
 if(comicOn())for(const d of [1,-1]){const q=[[-.5,-.2],[-.5,-.13],[.5,.17],[.5,.1]] as const,ord=d>0?[0,3,2,0,2,1]:[0,1,2,0,2,3];for(const k of ord)vtx(0,q[k][0],q[k][1],d,d>0?0:.6,0,'#ffffff',d>0?.2:.3);}// comic: one thin diagonal reflection streak on every pane
 // the shadow: a 4×4 grid, alpha .32 in the core, 0 at the edges
 const xs=[-.5,-SHADOW_CORE/SHADOW_HALF/2,SHADOW_CORE/SHADOW_HALF/2,.5],zs=[-.5,-.5+.35/SHADOW_LEN,.5-.35/SHADOW_LEN,.5];
 const al=(i:number,j:number)=>i===0||i===3||j===0||j===3?0:comicOn()?.5:.32;
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){const q=[[i,j],[i,j+1],[i+1,j+1],[i,j],[i+1,j+1],[i+1,j]] as const;for(const [u,v] of q)vtx(xs[u],-.5,zs[v],0,1,0,comicOn()?'#2a2433':'#3b3129',al(u,v));}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
 g.setAttribute('color',new T.Float32BufferAttribute(c,4));g.setAttribute('aPart',new T.Float32BufferAttribute(a,4));g.computeBoundingSphere();return g;}
const _q=new T.Quaternion(),_s=new T.Vector3(),_p=new T.Vector3(),FACE_Z=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-Math.PI/2),FACE_NX=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI);
/** A pane's matrix: its +x face (the outside sheen) toward +x, +z (faceZ) or −x (faceNX: the left side's windows). */
const paneM=(x:number,yc:number,zc:number,h:number,w:number,faceZ=false,faceNX=false)=>new T.Matrix4().compose(_p.set(x,yc,zc),faceZ?FACE_Z:faceNX?FACE_NX:_q.identity(),_s.set(SQUASH,h,w));
/** The fixed panes of one car (car-local matrices). */
const CAR_PANES:readonly T.Matrix4[]=[
 ...[-1,1].flatMap(s=>WINDOWS.map(w=>paneM(s*(HALF_W-.025),(w.y0+w.y1)/2,(w.z0+w.z1)/2,w.y1-w.y0,w.z1-w.z0,false,s<0))),
 ...SCREEN.map(h=>paneM((h.z0+h.z1)/2,(h.y0+h.y1)/2,5.985,h.y1-h.y0,h.z1-h.z0,true)),
 ...PART_WINS.map(h=>paneM((h.z0+h.z1)/2,(h.y0+h.y1)/2,CAB_Z+.025,h.y1-h.y0,h.z1-h.z0,true))];
const SHADOW_M=new T.Matrix4().compose(new T.Vector3(0,SHADOW_Y,0),new T.Quaternion(),new T.Vector3(SHADOW_HALF*2,SQUASH,SHADOW_LEN));
const DOOR_PANE_M=(()=>{const yc=(DOOR_Y0+DOOR_Y1)/2;return paneM(0,(DOOR_PANE[0]+DOOR_PANE[1])/2-yc,0,DOOR_PANE[1]-DOOR_PANE[0],DOOR_HALF-2*DOOR_EDGE);})();
/** The shared glass + shadow mesh. Per frame: begin(); shadow(car matrix) for every drawn car; car(car matrix) for the near tier;
 *  door(leaf matrix) for every drawn leaf; end(). Allocation-free. */
export function createTrainGlass(cars:number,doorLeaves:number){
 const look=createVehicleMaterial(),mat=look.material;mat.transparent=true;mat.depthWrite=false;mat.roughness=.18;mat.metalness=.05;mat.name='train-glass';
 // AAA 4 (window reflections): a faint sky sheen on the panes, a Fresnel rim plus a soft diagonal band in VIEW space, so it slides
 // across the glass as the camera or the train moves (the scene seen in the pane), dimmed at night; uSheen.w = 0 turns it off (the
 // lowest heat tier). The same draw, one more program variant (no texture, no light).
 const sheen=new T.Vector4(.75,.85,.95,1),base=mat.onBeforeCompile.bind(mat);
 mat.onBeforeCompile=(sh,r)=>{base(sh,r);sh.uniforms.uSheen={value:sheen};sh.fragmentShader='uniform vec4 uSheen;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 if(uSheen.w>0.){vec3 fiV=normalize(vViewPosition);float fiF=pow(1.-abs(dot(normal,fiV)),3.),fiB=smoothstep(.6,.98,sin(dot(vViewPosition.xy,vec2(.42,.27))+vViewPosition.z*.05));
  totalEmissiveRadiance+=uSheen.rgb*uSheen.w*(fiF*.3+fiB*.1);}`);};
 mat.customProgramCacheKey=()=>'street-vehicle-v7-glass';
 const geo=glassGeometry(),mesh=new T.InstancedMesh(geo,mat,cars*(CAR_PANES.length+1)+doorLeaves);
 mesh.name='train-glass';mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=false;mesh.visible=false;mesh.count=0;mesh.renderOrder=2;
 const tmp=new T.Matrix4();let n=0;
 const put=(m:T.Matrix4,l:T.Matrix4)=>{if(n<mesh.instanceMatrix.count){tmp.multiplyMatrices(m,l);mesh.setMatrixAt(n++,tmp);}};
 const shadowM=comicOn()?new T.Matrix4().compose(new T.Vector3(0,SHADOW_Y+.018,0),new T.Quaternion(),new T.Vector3(2.7,SQUASH,SHADOW_LEN)):SHADOW_M;// comic: over the kit's sleeper bodies, out to the sleeper ends
 return {mesh,look,sheen,
  begin(){n=0;},
  shadow(m:T.Matrix4){put(m,shadowM);},
  /** skip: −1 / +1 leaves out that side's window panes (the Inside view's lowered wall), 0 none. */
  car(m:T.Matrix4){for(let i=0;i<CAR_PANES.length;i++)put(m,CAR_PANES[i]);},
  door(m:T.Matrix4){put(m,DOOR_PANE_M);},
  end(){if(mesh.count!==n)mesh.count=n;const v=n>0;if(mesh.visible!==v)mesh.visible=v;if(v)mesh.instanceMatrix.needsUpdate=true;},
  warm(on:boolean){mesh.visible=on;mesh.count=on?1:0;},
  prime(m:T.Matrix4){mesh.visible=true;mesh.count=1;mesh.setMatrixAt(0,m);mesh.instanceMatrix.needsUpdate=true;},
  dispose(){geo.dispose();mat.dispose();mesh.dispose();},
 };
}
export type TrainGlass=ReturnType<typeof createTrainGlass>;
/** Comic look: the ceiling lamps' warm pools at Night: a soft-edged oval on the floor under every light panel and a band along each
 *  bench (cushion top), vertex colour falling to nothing at the edge (additive: trainRunning.ts createPatches). ~300 triangles. */
export function buildLampPoolGeometry(){const p:number[]=[],c:number[]=[],F=CAR_FLOOR_Y,N=10,W=[1,.5,.1] as const;
 const v=(x:number,y:number,z:number,k:number)=>{p.push(x,y,z);c.push(W[0]*k,W[1]*k,W[2]*k);};
 for(const zc of [-4.95,-3.65,-2.35,-1.05,.25,1.55,2.85,4.0])for(const s of [-1,1])for(let k=0;k<N;k++){const a=k/N*Math.PI*2,b=(k+1)/N*Math.PI*2,x=s*.3,y=F+.014;
  v(x,y,zc,.9);v(x+Math.cos(a)*.42,y,zc+Math.sin(a)*.62,0);v(x+Math.cos(b)*.42,y,zc+Math.sin(b)*.62,0);}
 for(const s of [-1,1])for(const [a,b] of BENCHES){const x0=s*(BENCH_FRONT+.02),x1=s*(BENCH_FRONT+.3),x2=s*(BENCH_BACK-.04),y=F+.692;
  for(const [xa,xb,ka,kb] of [[x0,x1,0,.55],[x1,x2,.55,.2]] as const){v(xa,y,a+.05,ka);v(xa,y,b-.05,ka);v(xb,y,b-.05,kb);v(xa,y,a+.05,ka);v(xb,y,b-.05,kb);v(xb,y,a+.05,kb);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeBoundingSphere();return g;}
