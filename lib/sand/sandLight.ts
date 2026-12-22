/**
 * SAND-20 (Dec 22 2026, `lag_sand`): what the island's light does to a colour NOW. The castle view draws display colours with its own small shaders, so its
 * light used to be guessed from the sand's brightness, and at sunset it looked like noon. While the room opens and the island is drawn once anyway to read its
 * sand and sea, a few small plates of known colours stand in front of that camera, half of them turned to the island's sun, half away from it. They go through
 * the island's own lights, shade and tone; their pixels are the answer, whatever hour it is and whatever the look becomes. One draw, once per opening.
 */
import * as T from 'three';
export type RGB=[number,number,number];
export type Plate={c:RGB/** display sRGB */;shade?:boolean};
export type IslandProbe={mesh:T.Mesh;/** the plates' colours in the picture just drawn (0..1), null where one could not be read */read:(gl:WebGLRenderingContext|WebGL2RenderingContext,W:number,H:number)=>(RGB|null)[];dispose:()=>void};
/** The island's sun in its scene (from the ground towards it), null without one. */
export function islandSun(island:T.Object3D):T.Vector3|null{let l:T.DirectionalLight|null=null;for(const o of island.children)if((o as T.DirectionalLight).isDirectionalLight&&(!l||(o as T.DirectionalLight).intensity>l.intensity))l=o as T.DirectionalLight;
 if(!l||l.intensity<=0)return null;return l.position.clone().sub(l.target.position).normalize();}
/** Plates along the foot of `cam`'s picture. */
export function createProbe(plates:readonly Plate[],cam:T.PerspectiveCamera,sun:T.Vector3):IslandProbe{
 const n=plates.length,step=1.8/n,P:number[]=[],N:number[]=[],C:number[]=[],v=new T.Vector3(),col=new T.Color(),far=new T.Vector3(0,0,-3).applyMatrix4(cam.matrixWorld).project(cam).z,
  flat=Math.hypot(sun.x,sun.z)||1,away=new T.Vector3(-sun.x/flat,.75,-sun.z/flat).normalize();
 plates.forEach((p,i)=>{const x0=-.9+step*i,x1=x0+step*.92,y0=-.97,y1=-.8,m=p.shade?away:sun;col.setRGB(p.c[0],p.c[1],p.c[2],T.SRGBColorSpace);
  for(const [x,y] of [[x0,y0],[x1,y0],[x1,y1],[x0,y0],[x1,y1],[x0,y1]]){v.set(x,y,far).unproject(cam);P.push(v.x,v.y,v.z);N.push(m.x,m.y,m.z);C.push(col.r,col.g,col.b);}});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));
 const mat=new T.MeshLambertMaterial({vertexColors:true}),mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;
 return {mesh,read(gl,W,H){const px=new Uint8Array(100);return plates.map((_p,i)=>{px.fill(0);gl.readPixels(Math.round((-.9+step*(i+.46))*.5*W+.5*W)-2,Math.round((1-.885)*.5*H)-2,5,5,gl.RGBA,gl.UNSIGNED_BYTE,px);
   const s=[0,0,0];for(let k=0;k<25;k++){if(!px[k*4+3])return null;for(let j=0;j<3;j++)s[j]+=px[k*4+j];}return s.map(q=>q/25/255) as RGB;});},dispose(){g.dispose();mat.dispose();}};}
