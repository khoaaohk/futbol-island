/** The new stadium's shadow on the ground outside (owner Dec 22 2026, picture of a lone dark rectangle on the lawn: "I don't think this
 *  shadow is accurate"). The bowl's meshes cast nothing (F4: its shading is baked in the vertex colours, and its seven meshes, 27,000 triangles, would go into
 *  the shadow map), only the two screens on its rim did: the big screen's shadow lay alone on the lawn, the 27 m wall beside it had none.
 *  This is the lee half of the outer wall as one thin sheet (~120 triangles, one depth draw, never on screen): what the sun cannot reach
 *  behind the building. The screen's shadow now lies inside it.
 *  - Only walls that face away from the sun: the pitch, the stands, the rim and the mid concourse keep their light.
 *  - It stands 35 cm inside the facade and goes 3 m into the ground: no line of light at the wall's foot.
 *  - At the store fronts it steps back behind the recess, so that the recess floor is in the shade as well.
 *  The sun's direction is fixed (day, sunset and night change its colour only), so the sheet is too. */
import * as T from 'three';
import {SUN_OFFSET} from '../../graphics/islandShadows';
import {s2Params,sideById,s2World,s2Corners,cornerWallD,cornerXZ,spans} from './layout';

/** depth against the outer wall's face (m), height over the stadium's ground (m): up the wall, out under the coping, up its face */
const INSET=-.35,FOOT=-3,COPING={d:.25,h0:-.5,h1:-.1,top:1.1};
export function s2ShadeSheet(){
 const P=s2Params(),top=P.outer.top,pos:number[]=[],SX=SUN_OFFSET[0],SZ=SUN_OFFSET[2];
 type V=readonly [number,number,number];
 /** a quad whose front looks along (nx, ny, nz); kept only when it looks away from the sun (the shadow map draws back faces) */
 const quad=(a:V,b:V,c:V,d:V,nx:number,ny:number,nz:number)=>{if(nx*SX+ny*SUN_OFFSET[1]+nz*SZ>1e-6)return;
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2],k=(uy*vz-uz*vy)*nx+(uz*vx-ux*vz)*ny+(ux*vy-uy*vx)*nz;
  for(const p of k>0?[a,b,c,a,c,d]:[a,c,b,a,d,c])pos.push(...p);};
 const Y=(h:number)=>P.baseY+h,FULL:[number,number][]=[[INSET,FOOT],[INSET,top+COPING.h0],[COPING.d,top+COPING.h1],[COPING.d,top+COPING.top]];
 /** a run of wall between two plan points (functions of the depth against the wall), along a profile */
 const run=(p:(d:number)=>{x:number;z:number},q:(d:number)=>{x:number;z:number},nx:number,nz:number,prof:readonly (readonly [number,number])[])=>{
  if(nx*SX+nz*SZ>1e-6)return;
  for(let i=1;i<prof.length;i++){const [d0,h0]=prof[i-1],[d1,h1]=prof[i],a=p(d0),b=q(d0),c=q(d1),d=p(d1),dd=d1-d0,dh=h1-h0,l=Math.hypot(dd,dh);
   quad([a.x,Y(h0),a.z],[b.x,Y(h0),b.z],[c.x,Y(h1),c.z],[d.x,Y(h1),d.z],nx*dh/l,-dd/l,nz*dh/l);}};
 for(const s of P.sides){const nx=s.axis==='x'?s.out:0,nz=s.axis==='z'?s.out:0;if(nx*SX+nz*SZ>1e-6)continue;
  const at=(a:number)=>(d:number)=>s2World(s,s.wall+d,a),cuts=s.stores.map(t=>[Math.min(t.a0,t.a1),Math.max(t.a0,t.a1)] as const),back=-P.store.recess-.1,head=P.store.sign.h1+.3;
  for(const [a0,a1] of spans(-s.span,s.span,cuts))run(at(a0),at(a1),nx,nz,FULL);
  for(const [a0,a1] of cuts){run(at(a0),at(a1),nx,nz,[[back,FOOT],[back,head],[INSET,head],...FULL.slice(1)]);
   for(const [a,sign] of [[a0,1],[a1,-1]] as const){const f=at(a),p=f(back),q=f(INSET);quad([p.x,Y(FOOT),p.z],[q.x,Y(FOOT),q.z],[q.x,Y(head),q.z],[p.x,Y(head),p.z],s.axis==='x'?0:sign,0,s.axis==='x'?sign:0);}}}
 for(const q of s2Corners()){const [wE,wN]=cornerWallD(q),n=P.corner.facets.length-1,at=(t:number)=>(d:number)=>cornerXZ(q,t,wE+d,wN+d),lee:boolean[]=[];
  for(let k=0;k<n;k++){const a=at(k/n)(0),b=at((k+1)/n)(0),l=Math.hypot(b.x-a.x,b.z-a.z);let nx=(b.z-a.z)/l,nz=-(b.x-a.x)/l;
   if(nx*((a.x+b.x)/2-P.centre.x)+nz*((a.z+b.z)/2-P.centre.z)<0){nx=-nx;nz=-nz;}
   lee[k]=nx*SX+nz*SZ<=1e-6;run(at(k/n),at((k+1)/n),nx,nz,FULL);}
  // the building's edge against the sun, where the lee walls end: closed out to the facade's own edge (the sheet stands INSET inside it)
  for(let k=1;k<n;k++)if(lee[k-1]!==lee[k]){const f=at(k/n),p=f(INSET),w=f(-.01),e=at((lee[k]?k+1:k-1)/n)(0),l=Math.hypot(e.x-w.x,e.z-w.z);
   quad([p.x,Y(FOOT),p.z],[w.x,Y(FOOT),w.z],[w.x,Y(top),w.z],[p.x,Y(top),p.z],(e.x-w.x)/l,0,(e.z-w.z)/l);}}
 return new Float32Array(pos);}
/** The sheet as a mesh for Town's shadow pass (lib/graphics/shadowOnly.ts). `paint`: the bowl's own material, only so that nothing new is
 *  made: it is never drawn with it, and the shadow map takes the shared depth material (front side paint: its back faces, away from the sun). */
export function s2CastShade(paint:T.Material){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(s2ShadeSheet(),3));g.computeBoundingSphere();
 const m=new T.Mesh(g,paint);m.name='stadium2-shade';m.castShadow=true;m.receiveShadow=false;m.visible=false;
 m.matrixAutoUpdate=false;m.updateMatrix();m.userData.skipRoofObstacle=true;m.userData.ownDraw=true;return m;}
