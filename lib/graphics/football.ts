// A properly made football (Dec 28 2026): the 32-panel ball, twelve dark pentagons and twenty white hexagons (a truncated icosahedron blown up round),
// with the seams between the hexagons. One geometry, vertex colours, smooth. Used by the island's ball hunt (coinHunt.ts) and the match-day pickups.
import {createMesher,mix,rgb,type Mesher,type RGB,type V3} from './paintedMesh';
const G=(1+Math.sqrt(5))/2,WHITE='#fbf8f0',INK='#2d3644',SEAM='#8d97a6';
/** `fine`: every rim bends once more between its corners and has seams (420 triangles, for a ball seen close by); else flat panels (116). */
export function addFootball(m:Mesher,x:number,y:number,z:number,R:number,fine:boolean,white:RGB=rgb(WHITE),dark:RGB=rgb(INK)){
 // tipped a little, so no panel looks straight up or out
 const c=Math.cos(.4),s=Math.sin(.4),ico:V3[]=[];
 for(const a of [-1,1])for(const b of [-1,1])for(const p of [[0,a,b*G],[a,b*G,0],[a*G,0,b]]){const u=p[0]*c-p[1]*s,v=p[0]*s+p[1]*c;ico.push([u,v*c-p[2]*s,v*s+p[2]*c]);}
 const near=ico.map(p=>ico.flatMap((q,j)=>{const d=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]);return d>.1&&d<2.1?[j]:[];})),inside:V3=[x,y,z];
 const third=(i:number,j:number):V3=>[mix(ico[i][0],ico[j][0],1/3),mix(ico[i][1],ico[j][1],1/3),mix(ico[i][2],ico[j][2],1/3)],half=(a:V3,b:V3):V3=>[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];
 const on=(p:V3,k=1):V3=>{const l=R*k/Math.hypot(p[0],p[1],p[2]);return [x+p[0]*l,y+p[1]*l,z+p[2]*l];};
 const panel=(corners:V3[],col:RGB)=>{
  const n=corners.reduce((a,p)=>[a[0]+p[0]/corners.length,a[1]+p[1]/corners.length,a[2]+p[2]/corners.length],[0,0,0]) as unknown as V3,a=corners[0],u:V3=[a[0]-n[0],a[1]-n[1],a[2]-n[2]],v:V3=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]],l=Math.hypot(n[0],n[1],n[2]);
  const turn=(p:V3)=>Math.atan2(((p[0]-n[0])*v[0]+(p[1]-n[1])*v[1]+(p[2]-n[2])*v[2])/l,(p[0]-n[0])*u[0]+(p[1]-n[1])*u[1]+(p[2]-n[2])*u[2]),q=corners.map(p=>({p,t:turn(p)})).sort((e,f)=>e.t-f.t).map(e=>e.p);
  if(!fine){m.round(q.map(p=>on(p)),col,inside);return;}
  const rim=q.flatMap((p,i)=>[on(p),on(half(p,q[(i+1)%q.length]))]);rim.push(rim[0]);m.skin([rim.map(()=>on(n)),rim],()=>col,inside,{loop:true});};
 ico.forEach((_,i)=>panel(near[i].map(j=>third(i,j)),dark));
 ico.forEach((_,i)=>{for(const j of near[i])if(j>i){
  if(fine){const a=third(i,j),b=third(j,i),n=half(a,b),d:V3=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w:V3=[n[1]*d[2]-n[2]*d[1],n[2]*d[0]-n[0]*d[2],n[0]*d[1]-n[1]*d[0]],l=.032/Math.hypot(w[0],w[1],w[2]),edge=(p:V3):V3[]=>[-l,l].map(k=>on([p[0]+w[0]*k,p[1]+w[1]*k,p[2]+w[2]*k],1.006));
   m.skin([edge(a),edge(n),edge(b)],()=>rgb(SEAM),inside);}
  for(const k of near[i])if(k>j&&near[j].includes(k))panel([third(i,j),third(j,i),third(j,k),third(k,j),third(k,i),third(i,k)],white);}});
}
export function footballGeometry(R:number){const m=createMesher();addFootball(m,0,0,0,R,true);return m.done(false);}
