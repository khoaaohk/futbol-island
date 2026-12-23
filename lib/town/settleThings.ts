import * as T from 'three';
import {cloneShape} from './elevationDrape';

/** CONTACT-2 (Dec 22 2026; a boulder on Summit Isle hung in the air on its downhill side). Merged dressing (a sector of Summit Isle, a corner
 *  of Coral Cay: one mesh, hundreds of things) is settled thing by thing: every connected part that stands on natural ground is measured by its
 *  LOWEST points against the ground as it is drawn under each of them, not by its middle.
 *  - a flat foot (post, box, leg, wall): each lowest corner goes down to the ground under itself;
 *  - a round thing (rock, bush): its lower half goes down with the slope (all of the fall at its foot, none at its top), so that no underside
 *    shows from any side. Tops, plan and colliders stay as they are; nothing is ever moved up.
 *  Only natural ground counts: what stands on a floor, a deck, a stair or a court (`onFloor`) is left exactly as it was.
 *  A group that is lifted onto its hill only after this step (world.ts `liftedLater`) is measured at the height it will stand at: at height 0 the
 *  leaves of a palm were level with the ground on its hill, and their tips were taken for feet.
 *  Build time only: with the baked island a page never runs it. */
export const SETTLE={on:true,over:.045,whole:.02,band:.03,sink:.01,root:.05,rootAt:.8,thin:.06,widest:14,flatMost:.8,solidMost:2.2} as const;
export function* settleThings(meshes:readonly T.Mesh[],walk:(x:number,z:number)=>number,drawn:(x:number,z:number)=>number,due:()=>boolean=()=>false,onFloor:(x:number,z:number,y:number)=>boolean=()=>false,onPlate:(x:number,z:number,y:number)=>boolean=()=>false,liftOf:(m:T.Object3D)=>number=()=>0/* how far its group is lifted after this step */):Generator<unknown,{things:number;flat:number;round:number;max:number;floors:number},unknown>{
 const v=new T.Vector3(),inv=new T.Matrix4();let things=0,flat=0,round=0,max=0,floors=0;
 for(const m of meshes){if(due())yield;const g=m.geometry,P=g.getAttribute('position') as T.BufferAttribute,n=P.count;m.updateWorldMatrix(true,false);const lift=liftOf(m);
  const X=new Float32Array(n),Y=new Float32Array(n),Z=new Float32Array(n);for(let i=0;i<n;i++){v.fromBufferAttribute(P,i).applyMatrix4(m.matrixWorld);X[i]=v.x;Y[i]=v.y+lift;Z[i]=v.z;}
  // Points at one place are one point (2.5 mm); triangles join them into things.
  let H=16;while(H<n*2)H*=2;const tab=new Int32Array(H).fill(-1),same=new Int32Array(n),q=(a:number)=>Math.round(a*400);
  for(let i=0;i<n;i++){const a=q(X[i]),b=q(Y[i]),c=q(Z[i]);let h=(Math.imul(a,73856093)^Math.imul(b,19349663)^Math.imul(c,83492791))&(H-1);for(;;){const j=tab[h];if(j<0){tab[h]=i;same[i]=i;break;}if(q(X[j])===a&&q(Y[j])===b&&q(Z[j])===c){same[i]=j;break;}h=(h+1)&(H-1);}}
  const up=new Int32Array(n);for(let i=0;i<n;i++)up[i]=i;const root=(i:number)=>{while(up[i]!==i){up[i]=up[up[i]];i=up[i];}return i;};
  const ix=g.index,tn=((ix?ix.count:n)/3)|0,at=(i:number)=>ix?ix.getX(i):i;for(let t=0;t<tn;t++){const a=root(same[at(t*3)]),b=root(same[at(t*3+1)]);up[b]=a;up[root(same[at(t*3+2)])]=root(a);}
  const parts=new Map<number,number[]>();for(let i=0;i<n;i++){const k=root(same[i]);const l=parts.get(k);if(l)l.push(i);else parts.set(k,[i]);}
  // A sheet (a trail, its round end, a mat: no face steeper than 45 degrees) is ground to walk on, not a thing with a foot: it stays.
  const solid=new Set<number>();for(let t=0;t<tn;t++){const a=at(t*3),b=at(t*3+1),c=at(t*3+2),ux=X[b]-X[a],uy=Y[b]-Y[a],uz=Z[b]-Z[a],wx=X[c]-X[a],wy=Y[c]-Y[a],wz=Z[c]-Z[a],ny=Math.abs(uz*wx-ux*wz),l=Math.hypot(uy*wz-uz*wy,ny,ux*wy-uy*wx);if(l>1e-9&&ny<.7*l)solid.add(root(same[a]));}
  const down=new Map<number,number>(),out=new Map<number,[number,number]>();if(due())yield;
  for(const [k0,l] of parts){if(l.length<4||!solid.has(k0))continue;let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;for(const i of l){if(X[i]<x0)x0=X[i];if(X[i]>x1)x1=X[i];if(Y[i]<y0)y0=Y[i];if(Y[i]>y1)y1=Y[i];if(Z[i]<z0)z0=Z[i];if(Z[i]>z1)z1=Z[i];}
   const h=y1-y0,w=x1-x0,d=z1-z0,size=Math.max(w,d);if(h<SETTLE.thin||size>SETTLE.widest||size<.02)continue;const cx=(x0+x1)/2,cz=(z0+z1)/2,wc=walk(cx,cz);if(y0>wc+.1+size||y1<wc-1-size)continue;
   let bx0=Infinity,bx1=-Infinity,bz0=Infinity,bz1=-Infinity,stands=false;const feet:number[]=[],spots=new Set<number>();
   for(const i of l){if(Y[i]>y0+SETTLE.band)continue;feet.push(i);spots.add(same[i]);if(X[i]<bx0)bx0=X[i];if(X[i]>bx1)bx1=X[i];if(Z[i]<bz0)bz0=Z[i];if(Z[i]>bz1)bz1=Z[i];if(!stands&&Y[i]<=walk(X[i],Z[i])+SETTLE.over)stands=true;}
   if(!stands)continue;/* on a deck, a stair, a court: it stays as it is */if(feet.some(i=>onFloor(X[i],Z[i],Y[i]))){floors++;continue;}things++;
   if(spots.size>2&&bx1-bx0>=.5*w&&bz1-bz0>=.5*d){let most=0;const D:number[]=[];for(const i of feet){const need=y0-drawn(X[i],Z[i])+SETTLE.sink;/* one shift for a foot plate's top and bottom */D.push(need);if(need>most)most=need;}
    if(most<=.012||most>(h>=.5&&size>=.4?SETTLE.solidMost:SETTLE.flatMost))continue;flat++;if(most>max)max=most;feet.forEach((i,k)=>{if(D[k]>0)down.set(i,D[k]);});continue;}
   if(y0>wc+.1)continue;/* a crown over a slope, not a bush */
   if(size<.45){let least=Infinity,near=Infinity;for(const i of feet){least=Math.min(least,Y[i]-drawn(X[i],Z[i])+SETTLE.sink);near=Math.min(near,Y[i]-walk(X[i],Z[i]));}if(near<=SETTLE.whole&&least>.012&&least<.4&&!onPlate(cx,cz,y0)){round++;for(const i of l)down.set(i,least);}continue;}
   let most=0;const D:number[]=[];for(const i of l){const f=(Y[i]-y0)/h,gd=drawn(X[i],Z[i]);let k=Math.max(0,wc-gd)*(1-f);if(f<.45&&Y[i]-k>gd-SETTLE.root){k=Y[i]-gd+SETTLE.root;/* far down: the root also stands out to 80 % of the plan there, so the face comes down steeply instead of leaning in */
      if(k>.25&&size>=1){const ax=X[i]-cx,az=Z[i]-cz,e=Math.hypot(ax/w,az/d)*2;if(e>.2&&e<SETTLE.rootAt){const s=SETTLE.rootAt/e,nx=cx+ax*s,nz=cz+az*s,g2=drawn(nx,nz);if(wc-g2<size*1.3+.6){out.set(i,[nx,nz]);k=Math.max(k,Y[i]-g2+SETTLE.root);}}}}D.push(k);if(k>most)most=k;}
   if(most<=.012||most>size*1.3+.6){for(const i of l)out.delete(i);continue;}round++;if(most>max)max=most;l.forEach((i,k)=>{if(D[k]>0)down.set(i,D[k]);});}
  if(!down.size)continue;inv.copy(m.matrixWorld).invert();const pos=P.clone(),N=g.getAttribute('normal') as T.BufferAttribute|undefined,nor=N&&N.clone();
  for(const [i,d] of down){Y[i]-=d;const o=out.get(i);if(o){X[i]=o[0];Z[i]=o[1];}v.set(X[i],Y[i]-lift,Z[i]).applyMatrix4(inv);pos.setXYZ(i,v.x,v.y,v.z);}
  // Facets that moved get their new light; smooth-shaded points keep theirs.
  if(nor&&N){const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3();for(let t=0;t<tn;t++){const a=at(t*3),b=at(t*3+1),c=at(t*3+2);if(!down.has(a)&&!down.has(b)&&!down.has(c))continue;
   if(N.getX(a)!==N.getX(b)||N.getX(a)!==N.getX(c)||N.getZ(a)!==N.getZ(b)||N.getZ(a)!==N.getZ(c)||N.getY(a)!==N.getY(b)||N.getY(a)!==N.getY(c))continue;
   A.fromBufferAttribute(pos,a);B.fromBufferAttribute(pos,b).sub(A);C.fromBufferAttribute(pos,c).sub(A);B.cross(C);const s=B.length();if(s<1e-9)continue;B.multiplyScalar(1/s);nor.setXYZ(a,B.x,B.y,B.z);nor.setXYZ(b,B.x,B.y,B.z);nor.setXYZ(c,B.x,B.y,B.z);}}
  const ng=cloneShape(g);ng.setAttribute('position',pos);if(nor)ng.setAttribute('normal',nor);ng.computeBoundingBox();ng.computeBoundingSphere();m.geometry=ng;}
 return {things,flat,round,max:+max.toFixed(2),floors};}
