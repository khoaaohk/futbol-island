/** Puts the new Community Garden (?garden=1) where the old one stood (GARDEN, Dec 30 2026). One mesh in the town's own paint, so no new shader and no new light: the old garden's pieces (their own cell, garden/gate.ts) go in the
 *  same step. What is drawn of it is chosen from the eye (pick.ts), so a phone never draws more than BUDGET however full the beds are; only the large things cast. */
import * as T from 'three';
import {packValues} from '../../graphics/vertexPack';
import {GARDEN_CELL} from './gate';
import {growGarden} from './garden';
import {growGlass,FEET,FIRST,HOUSE} from './glass';
import {pickThings,pickUnits,thingsOf,BUDGET,SPARE,type Units} from './pick';
import {FLOOR,TREES} from './plan';
import {raisePen} from './lift';
import {lateLift} from '../elevation';
import type {Pen} from './kit';
import {gardenPlaces} from './wings';
/** Equal corners once: the pen writes three a triangle. */
export function weld(g:Pen){const n=g.p.length/3,index=new Uint32Array(n),keep:number[]=[],size=1<<Math.ceil(Math.log2(n*1.5)),slot=new Int32Array(size).fill(-1),q=(i:number)=>{let h=2166136261;const add=(v:number)=>{h=Math.imul(h^(v|0),16777619);};for(let k=0;k<3;k++){add(g.p[i*3+k]*2048);add(g.n[i*3+k]*512);add(g.c[i*3+k]*512);}add(g.u[i*2]*512);add(g.u[i*2+1]*8);return h>>>0;},
  same=(a:number,b:number)=>{for(let k=0;k<3;k++)if(Math.abs(g.p[a*3+k]-g.p[b*3+k])>1e-4||Math.abs(g.n[a*3+k]-g.n[b*3+k])>.004||Math.abs(g.c[a*3+k]-g.c[b*3+k])>.004)return false;return Math.abs(g.u[a*2]-g.u[b*2])<.004&&Math.abs(g.u[a*2+1]-g.u[b*2+1])<.2;};
 for(let i=0;i<n;i++){let h=q(i)&(size-1);for(;;){const s=slot[h];if(s<0){slot[h]=keep.length;index[i]=keep.length;keep.push(i);break;}if(same(i,keep[s])){index[i]=s;break;}h=(h+1)&(size-1);}}
 const m=keep.length,half=(v:number)=>T.DataUtils.fromHalfFloat(T.DataUtils.toHalfFloat(v)),paint=(v:number)=>v<0?0:v>1?1:v,take=(a:readonly number[],k:number,f?:(v:number)=>number)=>{const o=new Float32Array(m*k);for(let i=0;i<m;i++)for(let j=0;j<k;j++){const v=a[keep[i]*k+j];o[i*k+j]=f?f(v):v;}return o;};/* short numbers: 28 bytes a corner */return {index,position:take(g.p,3),normal:take(g.n,3),color:take(g.c,3,paint),uv:take(g.u,2,half),corners:m};}
export function unitsOf(g:Pen):Units{const n=g.units.length,u:Units={n,at:new Float32Array(n*4),run:new Uint32Array(n*2),casts:new Uint8Array(n),when:new Uint8Array(n),of:new Uint16Array(n)};g.units.forEach((q,i)=>{const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let j=q.a;j<q.b;j++)for(let k=0;k<3;k++){const v=g.p[j*3+k];if(v<lo[k])lo[k]=v;if(v>hi[k])hi[k]=v;}for(let k=0;k<3;k++)u.at[i*4+k]=(lo[k]+hi[k])/2;u.at[i*4+3]=q.s;u.run[i*2]=q.a;u.run[i*2+1]=q.b-q.a;u.casts[i]=q.t===0?1:0;u.when[i]=q.w;u.of[i]=q.g;});return u;}
/** The greenhouse's strokes as things (pick.ts): each one's box is read from the pen, `from` its first stroke. */
export const glassThings=(g:Pen,IN:Units,from:number)=>thingsOf(IN,i=>{const q=g.units[from+i],b:[number,number,number,number,number,number]=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(let j=q.a;j<q.b;j++)for(let k=0;k<3;k++){const v=g.p[j*3+k];if(v<b[k])b[k]=v;if(v>b[k+3])b[k+3]=v;}return b;},k=>g.value[k]??1);
const CENTRE=new T.Vector3(208,1,-5);
/** The greenhouse's own share (GREENHOUSE, Dec 31 2026): all of it inside, a bare picture of it from outside, nothing from afar. Triangles by the metres to its walls. */
export function glassBudget(x:number,z:number){const d=Math.hypot(Math.max(HOUSE.x0-x,0,x-HOUSE.x1),Math.max(HOUSE.z0-z,0,z-HOUSE.z1)),t=clamp((d-16)/10)/* all of it before one is near enough to see it come (it came plant by plant in the last 10 m before the door) */,q=clamp((58-d)/20);return {all:Math.round((GLASS.all+(GLASS.far-GLASS.all)*t)*q),shadow:Math.round((GLASS.shadow+(GLASS.farShadow-GLASS.shadow)*t)*q)};}
export const GLASS={all:4900,shadow:700,far:1400,farShadow:200} as const;
const clamp=(v:number)=>Math.min(1,Math.max(0,v));
/** The beds seen from inside the greenhouse or from beyond it stand 15 to 45 m away behind two panes: they make room for what is inside. */
export const BEHIND={all:4600,shadow:900} as const;
/** `glass`: triangles of the greenhouse drawn in this picture. Both together stay under TOGETHER. */
export const TOGETHER=13000;
export function bedsBudget(x:number,z:number,glass=0){const t=clamp((z-5)/5)*Math.max(clamp((x-180)/6)*clamp((224-x)/6),clamp((z-16)/8));return {all:Math.min(TOGETHER-glass,Math.round(BUDGET.all+(BEHIND.all-BUDGET.all)*t)),shadow:Math.round(BUDGET.shadow+(BEHIND.shadow-BUDGET.shadow)*t)};}
/** Beyond this one sees the garden only as a patch of colour: nothing of it is drawn (the cell's own culling did the same for the old one's shadow). */
const FAR=170;
export type GardenHooks={trees?:(x:number,z:number,part:{attribute:T.BufferAttribute;start:number;count:number})=>boolean;/** all at once (pictures, tests) */now?:boolean};
export function mountGarden(scene:T.Scene,_assets:unknown,hooks:GardenHooks={}):()=>void{
 let gone=false,wings:(()=>void)|null=null,mesh:T.Mesh<T.BufferGeometry,T.Material>|null=null;const it=(function*(){const g=yield* growGarden();yield* growGlass(g);return g;})(),old:T.Mesh[]=[];
 scene.traverse(o=>{if((o as T.Mesh).isMesh&&o.name.startsWith(`island-chunk-${GARDEN_CELL}:`))old.push(o as T.Mesh);});
 const place=(g:Pen)=>{if(gone||!old.length)return;const up=lateLift(CENTRE.x,CENTRE.z);if(up)raisePen(g,lateLift,FLOOR.y,FEET);/* ?shore=1: the raised town */CENTRE.y=1+up;const w=weld(g),units=unitsOf(g),geo=new T.BufferGeometry(),paint=old.find(m=>!Array.isArray(m.material)&&(m.material as T.MeshStandardMaterial).vertexColors)?.material as T.Material|undefined;if(!paint)return;
  const o={pack:true,dropZeroUv:false,material:paint},position=new T.BufferAttribute(w.position,3);geo.setAttribute('position',position);geo.setAttribute('normal',packValues('normal',w.normal,3,o)!);geo.setAttribute('color',packValues('color',w.color,3,o)!);geo.setAttribute('uv',packValues('uv',w.uv,2,o)!);
  const cut=g.units.findIndex(u=>u.k>=FIRST),part=(a:number,b:number):Units=>({n:b-a,at:units.at.subarray(a*4,b*4),run:units.run.subarray(a*2,b*2),casts:units.casts.subarray(a,b),when:units.when.subarray(a,b),of:units.of.subarray(a,b)}),OUT=part(0,cut),IN=part(cut,units.n),INSIDE=glassThings(g,IN,cut);/* the garden's strokes, then the greenhouse's */
  const room=(BUDGET.all+GLASS.all*SPARE+900)*3,Kind=w.corners>65535?Uint32Array:Uint16Array,index=new T.BufferAttribute(new Kind(room),1);index.setUsage(T.DynamicDrawUsage);geo.setIndex(index);geo.boundingSphere=new T.Sphere(CENTRE.clone(),44);geo.boundingBox=new T.Box3(new T.Vector3(183,-.5,-38),new T.Vector3(235,8+up,29));
  const tmpA=new Kind(room),tmpB=new Kind((GLASS.all*SPARE+600)*3),all=w.index,m=mesh=new T.Mesh(geo,paint);m.name='community-garden';m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=false;m.userData.garden=true;
  let shade=0,count=0,ex=1e9,ey=0,ez=0,dx=0,dz=0;const look=new T.Vector3(),eye=new T.Vector3();
  /* The corners of the next picture are chosen after this one is drawn: three has sent the index by then, so list and range always belong together. */
  const choose=(camera:T.Camera)=>{eye.setFromMatrixPosition(camera.matrixWorld);look.set(0,0,-1).transformDirection(camera.matrixWorld);const l=Math.hypot(look.x,look.z)||1,x=look.x/l,z=look.z/l;if(Math.hypot(eye.x-ex,eye.z-ez)<1.1&&Math.abs(eye.y-ey)<.8&&x*dx+z*dz>.975)return false;ex=eye.x;ey=eye.y;ez=eye.z;dx=x;dz=z;
   const p=(camera as T.PerspectiveCamera),b=glassBudget(ex,ez),half=p.isPerspectiveCamera?Math.atan(Math.tan(p.fov*Math.PI/360)*p.aspect)+(b.all===GLASS.all?.27:.42):1.2,steep=Math.abs(look.y)>.75;const eyeAt={x:ex,y:ey,z:ez,dx,dz,cone:steep?-1:Math.cos(Math.min(3,half))},out=index.array as Uint16Array,[sb,nb]=b.all?pickThings(INSIDE,IN,eyeAt,all,tmpB,b):[0,0],[sa,na]=pickUnits(OUT,eyeAt,all,tmpA,bedsBudget(ex,ez,nb/3));/* casters of both first */out.set(tmpA.subarray(0,sa));out.set(tmpB.subarray(0,sb),sa);out.set(tmpA.subarray(sa,na),sa+sb);out.set(tmpB.subarray(sb,nb),na+sb);shade=sa+sb;count=na+nb;index.clearUpdateRanges();index.addUpdateRange(0,count);index.needsUpdate=true;return true;};
  geo.setDrawRange(0,0);let next:readonly [number,number]|null=null,drawn:readonly [number,number]=[0,0];
  const adopt=()=>{if(next){drawn=next;next=null;}};m.onBeforeRender=(_r,_s,camera)=>{adopt();geo.setDrawRange(0,drawn[1]);/* read by three after this call */if(!(camera as T.PerspectiveCamera).isPerspectiveCamera)return;if(eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(CENTRE)>FAR)return;if(choose(camera))next=[shade,count];};
  m.onBeforeShadow=()=>{adopt();geo.setDrawRange(0,drawn[0]);};m.onAfterShadow=()=>{geo.setDrawRange(0,drawn[1]);};
  m.userData.choose=(camera:T.Camera)=>{ex=1e9;choose(camera);next=null;drawn=[shade,count];geo.setDrawRange(0,count);};
  scene.add(m);for(const c of old){c.removeFromParent();c.geometry.dispose();}
  const glows=scene.getObjectByName('garden-bed-glows');if(glows)glows.visible=false;/* flat light over the old boxes: the new garden has lanterns */
  void import('../insects').then(m=>{if(!gone)wings=m.addInsectPlaces(gardenPlaces(g.blooms,g.bloomPlot,lateLift));}).catch(()=>{});/* the pool starts them (Town.tsx) */
  /* A kick shakes the new trees as it did the old: each stands in one run of corners. */
  if(hooks.trees)TREES.forEach((t,i)=>{let a=1e9,b=-1;for(const u of g.units)if(u.k===60+i)for(let j=u.a;j<u.b;j++){a=Math.min(a,all[j]);b=Math.max(b,all[j]);}if(b>=a)hooks.trees!(t.x,t.z,{attribute:position,start:a,count:b-a+1});});};
 const step=()=>{if(gone)return;const t=performance.now();for(;;){const r=it.next();if(r.done){place(r.value);return;}if(!hooks.now&&performance.now()-t>5)break;}setTimeout(step,24);};
 step();
 return ()=>{gone=true;wings?.();wings=null;if(mesh){mesh.removeFromParent();mesh.geometry.dispose();mesh=null;}};}
