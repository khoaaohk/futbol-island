// A small builder for painted meshes (Dec 28 2026): indexed, vertex-coloured, smooth where the form is round and creased where it is folded, so a
// whole object is one geometry on one material and form comes from silhouette, normals and paint (the comic look has no highlights to lean on).
// The street vehicles (vehicleShapes.ts) and the football (football.ts) are made with it. Attributes: position, normal, color, and `aPart`
// (x y z: a pivot, w: a part id) for materials that move or light parts; leave that one out with done(false).
import * as T from 'three';
export type V3=readonly [number,number,number];export type RGB=readonly [number,number,number];
const known=new Map<string,RGB>();
/** A colour in the working space, one object per hex (skins group their vertices by it). */
export const rgb=(hex:string):RGB=>{let c=known.get(hex);if(!c){const t=new T.Color(hex);known.set(hex,c=[t.r,t.g,t.b]);}return c;};
export const shade=(c:RGB,k:number):RGB=>[c[0]*k,c[1]*k,c[2]*k];
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const NONE=[0,0,0,0] as const;
export type SkinOptions={/** faces of different groups meet in a crease */group?:(row:number,column:number)=>number;/** the last column is the first */loop?:boolean;/** darkens a vertex (a painted gradient) */tone?:(p:V3)=>number};
export type BoxOptions={/** width and depth at the top */w1?:number;d1?:number;/** the top's shift along z */shift?:number;/** t(op) u(nder) f(ront, +z) b(ack) l(eft, +x) r(ight) */faces?:string;top?:RGB};
export function createMesher(){
 // one growing buffer per attribute: these are built while the island loads, on a phone too
 let room=2048,n=0,pos=new Float32Array(room*3),nor=new Float32Array(room*3),col=new Float32Array(room*3),part=new Float32Array(room*4),tag:readonly number[]=NONE;const index:number[]=[];
 const grow=()=>{room*=2;const more=(a:Float32Array,k:number)=>{const b=new Float32Array(room*k);b.set(a);return b;};pos=more(pos,3);nor=more(nor,3);col=more(col,3);part=more(part,4);};
 const vert=(p:V3,x:number,y:number,z:number,c:RGB,k=1)=>{if(n===room)grow();const i=n*3,j=n*4;pos[i]=p[0];pos[i+1]=p[1];pos[i+2]=p[2];nor[i]=x;nor[i+1]=y;nor[i+2]=z;col[i]=c[0]*k;col[i+1]=c[1]*k;col[i+2]=c[2]*k;part[j]=tag[0];part[j+1]=tag[1];part[j+2]=tag[2];part[j+3]=tag[3];return n++;};
 const fan=(k:readonly number[],flip:boolean)=>{for(let i=1;i<k.length-1;i++)flip?index.push(k[0],k[i+1],k[i]):index.push(k[0],k[i],k[i+1]);};
 /** Newell's normal of a polygon, unit length. */
 const facing=(p:readonly V3[]):V3=>{let x=0,y=0,z=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];x+=(a[1]-b[1])*(a[2]+b[2]);y+=(a[2]-b[2])*(a[0]+b[0]);z+=(a[0]-b[0])*(a[1]+b[1]);}const l=Math.sqrt(x*x+y*y+z*z)||1;return [x/l,y/l,z/l];};
 const away=(n:V3,p:V3,inside:V3)=>n[0]*(p[0]-inside[0])+n[1]*(p[1]-inside[1])+n[2]*(p[2]-inside[2])>=0;
 /** A flat convex face turned away from `inside`. `low` paints the corners of its lower half. */
 const face=(p:readonly V3[],c:RGB,inside:V3,low?:RGB)=>{const n=facing(p),flip=!away(n,p[0],inside),s=flip?-1:1;let mid=0;if(low)for(const q of p)mid+=q[1]/p.length;fan(p.map(q=>vert(q,n[0]*s,n[1]*s,n[2]*s,low&&q[1]<mid?low:c)),flip);};
 /** A flat convex face with the normals of a ball round `inside`. */
 const round=(p:readonly V3[],c:RGB,inside:V3)=>{fan(p.map(q=>{const x=q[0]-inside[0],y=q[1]-inside[1],z=q[2]-inside[2],l=Math.sqrt(x*x+y*y+z*z);return vert(q,x/l,y/l,z/l,c);}),!away(facing(p),p[0],inside));};
 const near=(a:V3,b:V3)=>{const x=a[0]-b[0],y=a[1]-b[1],z=a[2]-b[2];return x*x+y*y+z*z;};
 /** A skin over rows of points, its normals averaged over the faces that meet in a point. `paint(row, column)` colours the face between two rows and two
  *  columns (null leaves it out); it faces away from `inside`. */
 const skin=(rows:readonly (readonly V3[])[],paint:(row:number,column:number)=>RGB|null,inside:V3|((row:number)=>V3),o:SkinOptions={})=>{
  const R=rows.length-1,K=rows[0].length-1,W=K+1,G=o.group?8:1,sum=new Float64Array((R+1)*W*G*3),faces:{r:number;k:number;k1:number;g:number;c:RGB;flip:boolean}[]=[];
  for(let r=0;r<R;r++){const i=typeof inside==='function'?inside(r):inside;for(let k=0;k<K;k++){const c=paint(r,k);if(!c)continue;
   const a=rows[r][k],b=rows[r+1][k],d=rows[r+1][k+1],e=rows[r][k+1],ux=d[0]-a[0],uy=d[1]-a[1],uz=d[2]-a[2],vx=e[0]-b[0],vy=e[1]-b[1],vz=e[2]-b[2];
   let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;if(nx*nx+ny*ny+nz*nz<1e-12)continue;/* not normalised: a big face counts for more */
   const flip=nx*((a[0]+d[0])/2-i[0])+ny*((a[1]+d[1])/2-i[1])+nz*((a[2]+d[2])/2-i[2])<0;if(flip){nx=-nx;ny=-ny;nz=-nz;}
   const g=o.group?o.group(r,k):0,k1=o.loop&&k+1===K?0:k+1;faces.push({r,k,k1,g,c,flip});
   for(let j=0;j<4;j++){const s=(((j===1||j===2?r+1:r)*W+(j<2?k:k1))*G+g)*3;sum[s]+=nx;sum[s+1]+=ny;sum[s+2]+=nz;}}}
  // a point has one vertex per colour (and crease group) that meets in it
  const made=new Map<RGB,Int32Array>();
  for(const {r,k,k1,g,c,flip} of faces){let m=made.get(c);if(!m)made.set(c,m=new Int32Array((R+1)*W*G));
   const at=(row:number,column:number,p:V3)=>{const s=(row*W+column)*G+g;if(!m![s]){const x=sum[s*3],y=sum[s*3+1],z=sum[s*3+2],l=Math.sqrt(x*x+y*y+z*z)||1;m![s]=vert(p,x/l,y/l,z/l,c,o.tone?o.tone(p):1)+1;}return m![s]-1;};
   const a=rows[r][k],b=rows[r+1][k],d=rows[r+1][k+1],e=rows[r][k+1],ab=near(a,b),bd=near(b,d),de=near(d,e),ea=near(e,a),ad=near(a,d),be=near(b,e),S=1e-12;
   if(ad<=be+1e-6){if(ab>S&&bd>S&&ad>S)fan([at(r,k,a),at(r+1,k,b),at(r+1,k1,d)],flip);if(ad>S&&de>S&&ea>S)fan([at(r,k,a),at(r+1,k1,d),at(r,k1,e)],flip);}
   else{if(ab>S&&be>S&&ea>S)fan([at(r,k,a),at(r+1,k,b),at(r,k1,e)],flip);if(bd>S&&de>S&&be>S)fan([at(r+1,k,b),at(r+1,k1,d),at(r,k1,e)],flip);}}};
 const box=(x:number,y:number,z:number,w0:number,d0:number,h:number,c:RGB,o:BoxOptions={})=>{
  const w1=o.w1??w0,d1=o.d1??d0,s=o.shift??0,F=o.faces??'tfblr',I:V3=[x,y+h/2,z+s/2],ring=(w:number,d:number,yy:number,zz:number):V3[]=>[[x-w/2,yy,zz-d/2],[x+w/2,yy,zz-d/2],[x+w/2,yy,zz+d/2],[x-w/2,yy,zz+d/2]],a=ring(w0,d0,y,z),b=ring(w1,d1,y+h,z+s);
  if(F.includes('t'))face(b,o.top??c,I);if(F.includes('u'))face(a,c,I);[...'blfr'].forEach((k,i)=>{const j=(i+1)%4;if(F.includes(k))face([a[i],a[j],b[j],b[i]],c,I);});};
 /** A turned part: `profile` = [radius, distance along the axis], one colour per band; `at(radius, distance, angle)` places a point. Bands of one group are smooth. */
 const lathe=(profile:readonly (readonly [number,number])[],n:number,at:(r:number,a:number,t:number)=>V3,bands:readonly (RGB|null)[],inside:V3,groups:readonly number[]=[])=>
  skin(profile.map(([r,a])=>Array.from({length:n+1},(_,k)=>at(r,a,k/n*Math.PI*2))),r=>bands[r],inside,{loop:true,group:r=>groups[r]??r});
 return {face,round,skin,box,lathe,/** indices so far (a draw range starts here) */get count(){return index.length;},
  /** Everything `fn` adds carries this part tag. */with(t:readonly number[],fn:()=>void){const was=tag;tag=t;fn();tag=was;},
  done(parts=true){const g=new T.BufferGeometry(),set=(name:string,a:Float32Array,k:number)=>g.setAttribute(name,new T.BufferAttribute(a.slice(0,n*k),k));set('position',pos,3);set('normal',nor,3);set('color',col,3);if(parts)set('aPart',part,4);
   g.setIndex(index);g.computeBoundingSphere();g.computeBoundingBox();return g;}};
}
export type Mesher=ReturnType<typeof createMesher>;
