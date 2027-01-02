/**
 * The marks of buried things (owner, Jan 1 2027: "it has a mark on the ground and sparkles slightly"; then, on his phone: "needs to look more
 * simple"). Our own drawing: a small star of five plain cracks, the same in sand and in grass, with a thin soft edge and a slightly darker middle (flat was
 * "too flat", a raised rim with deep walls "too much depth": this is the middle). Laid on the slope vertex by vertex.
 * Heat: one merged mesh an island (at most 8 marks, 100 triangles each), one shared material with the beach finds' shader switches (no new
 * program), nothing drawn farther than NEAR_DRAW, no texture, no light, no shadow, no transparency. The sparkles are the pickup glint's one
 * instanced draw (./pickupGlint.ts), on only while one of them shines. No allocation per frame.
 */
import * as T from 'three';
import {createPickupGlints} from './pickupGlint';
import type {DigSpot} from '../town/digging/digRules';
import {lieHeight} from '../town/digging/digGrass';
export const MARK_RADIUS=.46,MARK_LIFT=.025,RIM=.02,ARMS=5,MARK_TRIS=ARMS*4*5;
/** A sparkle lasts SHINE s and comes again after EVERY s; each mark has its own moment. */
export const EVERY=3.6,SHINE=.9,SPARKLE_RANGE=45,NEAR_DRAW=150;
const IN_SAND={ground:'#e6c295',crest:'#d9b183',lit:'#99683f',shade:'#835433',deep:'#67401f'},IN_GRASS={ground:'#748c42',crest:'#8a7a42',lit:'#68442a',shade:'#55351d',deep:'#3c2412'};
/* where the baked light comes from, on the ground */const LIGHT=[.6,.8];
/** The one material of everything the shovel has to do with: the same switches as the beach finds' (lib/graphics/beachFinds.ts), so the same program. */
export function digMaterial(){const m=new T.MeshLambertMaterial({color:'#ffffff',vertexColors:true,flatShading:true,emissive:'#3a2a14',emissiveIntensity:.22,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});m.name='dig';return m;}
export const keyHash=(s:string)=>{let h=7;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return h>>>0;};
/** A mark's outline from its middle, four points an arm (the notch before it, a side, the tip, the other side), no two marks quite alike. `grow` makes the same star
 *  wider or narrower: the foot of its rim, the rim, the floor of the crack. For the picture and the tests. */
export function markLoop(key:string,grow:number){const h=keyHash(key),r=(k:number)=>((h>>>(k%24))&15)/15,turn=r(0)*6.28,step=6.2832/ARMS,loop:number[][]=[],dir=(k:number)=>turn+(k+(r(k*3+4)-.5)*.3)*step;
 for(let k=0;k<ARMS;k++){const a=dir(k),before=(a+dir(k-1+(k?0:ARMS))-(k?0:6.2832))/2,len=MARK_RADIUS*(.76+.24*r(k*5+2)),bend=(r(k*2+7)-.5)*.08,c=Math.cos(a),s=Math.sin(a),at=(d:number,o:number)=>loop.push([c*d-s*o,s*d+c*o]),n=.105+grow*1.1;
  loop.push([Math.cos(before)*n,Math.sin(before)*n]);at(len*.5,bend-.058-grow);at(len+grow*1.5,-bend*.4);at(len*.5,bend+.058+grow);}
 return loop;}
/** Writes one mark's triangles (MARK_TRIS x 3 corners) into pos / col from corner `at`: a thin soft edge, a narrow wall, a darker floor. The wall
 *  away from the light is baked darker than the one that meets it, so the crack reads as deep from any side and at any hour. */
function writeMark(s:DigSpot,sand:(x:number,z:number)=>number,pos:Float32Array,col:Float32Array,at:number){
 const lie=s.lie,height=lie?(x:number,z:number)=>lieHeight({x:s.x,z:s.z,lie},x,z):sand,lift=lie?MARK_LIFT+.01:MARK_LIFT,C=lie?IN_GRASS:IN_SAND,foot=markLoop(s.key,.018),rim=markLoop(s.key,0),floor=markLoop(s.key,-.024),N=rim.length,c=new T.Color(),d=new T.Color();let i=at;
 type P=readonly [readonly number[],number,T.Color];
 const put=(p:P)=>{const X=s.x+p[0][0],Z=s.z+p[0][1];pos[i*3]=X;pos[i*3+1]=height(X,Z)+p[1];pos[i*3+2]=Z;col[i*3]=p[2].r;col[i*3+1]=p[2].g;col[i*3+2]=p[2].b;i++;};
 /* always wound to face up */
 const tri=(a:P,b:P,e:P)=>{const up=(b[0][1]-a[0][1])*(e[0][0]-a[0][0])-(b[0][0]-a[0][0])*(e[0][1]-a[0][1])>0;put(a);put(up?b:e);put(up?e:b);};
 const ground=new T.Color(C.ground),crest=new T.Color(C.crest),lit=new T.Color(C.lit),shade=new T.Color(C.shade),deep=new T.Color(C.deep),top=MARK_LIFT+RIM,low=lift-.01;
 for(let k=0;k<N;k++){const q=(k+1)%N,a=rim[k],b=rim[q],nx=b[1]-a[1],nz=a[0]-b[0],l=Math.hypot(nx,nz)||1,f=.5+.5*(nx*LIGHT[0]+nz*LIGHT[1])/l,wall=c.copy(lit).lerp(shade,f),edge=d.copy(wall).lerp(deep,.25);
  tri([foot[k],low,ground],[foot[q],low,ground],[b,top,crest]);tri([foot[k],low,ground],[b,top,crest],[a,top,crest]);
  tri([a,top,wall],[b,top,wall],[floor[q],lift,edge]);tri([a,top,wall],[floor[q],lift,edge],[floor[k],lift,edge]);
  tri([floor[k],lift,deep],[floor[q],lift,deep],[[0,0],lift,deep]);}
 return i;
}
export function createDigMarks(mat:T.Material,height:(x:number,z:number)=>number){
 const root=new T.Group();root.name='dig-marks';const glints=createPickupGlints(8,'dig-sparkles');glints.mesh.visible=false;root.add(glints.mesh);
 type Isle={mesh:T.Mesh;spots:readonly DigSpot[];gone:Set<string>;keep:Float32Array};const isles=new Map<string,Isle>();
 const drop=(id:string)=>{const i=isles.get(id);if(!i)return;i.mesh.removeFromParent();i.mesh.geometry.dispose();isles.delete(id);};
 /** A mark goes (dug) or comes back (a dig that was broken off): its corners close on one point, nothing is rebuilt. */
 function show(key:string,on:boolean){for(const i of isles.values()){const n=i.spots.findIndex(s=>s.key===key);if(n<0||i.gone.has(key)===!on)continue;const a=i.mesh.geometry.getAttribute('position') as T.BufferAttribute,arr=a.array as Float32Array,s=n*MARK_TRIS*9,e=s+MARK_TRIS*9;
   if(on){arr.set(i.keep.subarray(s,e),s);i.gone.delete(key);}else{for(let k=s;k<e;k++)arr[k]=arr[s+(k-s)%3];i.gone.add(key);}a.clearUpdateRanges();a.addUpdateRange(s,e-s);a.needsUpdate=true;}}
 let clock=0,pulse='',pulseAt=0;
 return {root,isles,show,drop,
  build(id:string,spots:readonly DigSpot[],taken:readonly string[]){drop(id);if(!spots.length)return;const n=spots.length*MARK_TRIS*3,pos=new Float32Array(n*3),col=new Float32Array(n*3);let at=0;for(const s of spots)at=writeMark(s,height,pos,col,at);
   const g=new T.BufferGeometry(),p=new T.BufferAttribute(pos,3);p.setUsage(T.DynamicDrawUsage);g.setAttribute('position',p);g.setAttribute('color',new T.BufferAttribute(col,3));g.computeVertexNormals();g.computeBoundingSphere();
   const mesh=new T.Mesh(g,mat);mesh.name='dig-marks-'+id;mesh.matrixAutoUpdate=false;mesh.castShadow=mesh.receiveShadow=false;root.add(mesh);isles.set(id,{mesh,spots,gone:new Set(),keep:pos.slice()});for(const k of taken)show(k,false);},
  /** One mark shines at once and brightly: the hint on plain sand. */
  shine(key:string){pulse=key;pulseAt=clock;},
  /** Draws what is near; `glow`: one more glint (the thing in the hole), its height over the ground and its strength. */
  update(dt:number,x:number,z:number,reduced:boolean,glow:{x:number;y:number;z:number;k:number}|null){clock+=dt;let n=0;
   for(const i of isles.values()){let near=1e9;for(const s of i.spots)if(!i.gone.has(s.key)){const d=Math.hypot(s.x-x,s.z-z);if(d<near)near=d;if(d>SPARKLE_RANGE||n>=7)continue;
     const u=((clock+keyHash(s.key)%360/100)%EVERY)/SHINE,p=s.key===pulse?(clock-pulseAt)/2.4:2,k=reduced?.5:Math.max(u<1?Math.sin(u*Math.PI)*.8:0,p<1?Math.abs(Math.sin(p*Math.PI*2)):0);if(k>.02)glints.set(n++,s.x,s.y+.02,s.z,.2,k);}
    i.mesh.visible=near<NEAR_DRAW;}
   if(glow&&glow.k>.02)glints.set(n++,glow.x,glow.y,glow.z,.12,glow.k);
   if(n)glints.commit(n);if(glints.mesh.visible!==n>0)glints.mesh.visible=n>0;return reduced&&!glow?0:n;},
  dispose(){for(const id of [...isles.keys()])drop(id);root.removeFromParent();glints.mesh.dispose();glints.dispose();},
 };
}
export type DigMarks=ReturnType<typeof createDigMarks>;
