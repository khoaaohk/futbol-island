// The south cove's palms (PALMS-2, Dec 30 2026; ?cove=1): where each one stands, how it grows, and the ONE mesh they all are.
//   water  the trunk low over the shallows, the crown above the water (4)      shore  a long sweep towards the sea, the crown 3 to 6 m out
//   group  two or three from one foot, fanning                                 bank   on the headland's grass: a gentle bend
// `to` = the way it sweeps (x, z), out to the nearest water with some spread. Heights come from the cove's own ground.
// KEPT FREE: the streets' views of the sea (x -106..-92; x 5..18 north of z 135), the tables on the beach, the rails and their poles (every crown 2 m and more from the train), the way up to the lookout and the lookout's
// view of bay and open sea, the crag and the rock foot where nobody lands. The water's edge is bay.ts coveShore(): a water palm's foot is 2 m from it. The dive marker (-12, 166) and the fishing post (63, 234.5) are 25 m and more away.
import * as T from 'three';
import {sweptPalm,sweepLine,trunkRadius,type Sweep} from './palmSweep';
import {WALLS} from './walls';
import {markSway} from '../graphics/islandWind';
import type {PropSpec} from '../graphics/propReactions';
import {hubs,weld,type More,type Part} from './coveParts';
export type CovePalm=Sweep&{id:string;kind:'water'|'shore'|'group'|'bank';x:number;z:number;to:readonly [number,number];/** the 50 m square whose pieces it is drawn with (a neighbour's for a palm just over its edge) */cell:string};
export const COVE_PALMS:readonly CovePalm[]=[
 // the bay's inner corner, under the headland
 {id:'corner-water',cell:'0:3',kind:'water',x:10.9,z:198,to:[-.64,-.77],length:9.2,foot:23,tip:62,hold:1.7,bow:.3,nuts:6,dry:1,thick:1.08},
 {id:'corner-1',cell:'0:3',kind:'shore',x:15.5,z:192.8,to:[-.9,-.35],length:8.2,foot:38,tip:80,hold:1.2,bow:-.25,nuts:5,dry:1},
 {id:'corner-2',cell:'0:3',kind:'shore',x:16,z:192,to:[-.55,-.95],length:6.6,foot:46,tip:84,bow:.2,nuts:4},
 // the headland: one from its small beach over the water, then a three and a pair of different heights up its green side
 {id:'head-water',cell:'0:3',kind:'water',x:-3.2,z:203.9,to:[-.22,-.98],length:8.5,foot:27,tip:68,hold:1.5,bow:-.3,nuts:5},
 {id:'head-4',cell:'0:3',kind:'bank',x:6.2,z:208.4,to:[-.35,-.94],length:7.4,foot:48,tip:84,bow:.25,nuts:5},
 {id:'head-5',cell:'0:3',kind:'bank',x:6.9,z:208.9,to:[.55,-.85],length:9.5,foot:68,tip:88,bow:-.15,nuts:4,dry:1},
 {id:'head-1',cell:'0:3',kind:'bank',x:-8.6,z:211,to:[-.35,-.94],length:8.8,foot:54,tip:84,bow:.2,nuts:5,dry:1},
 {id:'head-2',cell:'0:3',kind:'bank',x:-9.2,z:211.5,to:[-1,-.15],length:7,foot:56,tip:82,bow:-.2,nuts:4},
 {id:'head-3',cell:'0:3',kind:'bank',x:-8.2,z:211.7,to:[.75,-.7],length:7.3,foot:62,tip:86,nuts:3},
 // the town's beach: a pair beside the sand castle place (sandArea.ts palm-coast), which stays free with its view
 {id:'town-water',cell:'0:2',kind:'water',x:2.5,z:128.1,to:[-.6,.8],length:8.8,foot:25,tip:66,hold:1.6,bow:.35,nuts:6},
 {id:'town-1',cell:'0:2',kind:'shore',x:3.6,z:127.4,to:[.12,.99],length:7.4,foot:52,tip:85,bow:.2,nuts:4,dry:1},
 // the east beach: two pairs
 {id:'east-3',cell:'0:2',kind:'shore',x:19.4,z:148.6,to:[-1,-.3],length:7.6,foot:36,tip:78,hold:1.3,bow:.3,nuts:5},
 {id:'east-4',cell:'0:2',kind:'shore',x:20,z:149.3,to:[-.8,.6],length:8.7,foot:54,tip:86,bow:-.2,nuts:5,dry:1},
 {id:'east-1',cell:'0:2',kind:'group',x:21.8,z:172.4,to:[-1,.12],length:8.4,foot:42,tip:80,hold:1.1,bow:.25,nuts:6,dry:1},
 {id:'east-2',cell:'0:2',kind:'group',x:22.2,z:171.8,to:[-.5,-.9],length:9,foot:66,tip:87,bow:.2,nuts:4},
 // the west beach
 {id:'west-water',cell:'-2:2',kind:'water',x:-46.4,z:110.1,to:[.2,.98],length:8.6,foot:26,tip:64,hold:1.6,bow:-.3,nuts:5,dry:1},
 {id:'west-1',cell:'-2:2',kind:'group',x:-74.5,z:116.8,to:[.35,.94],length:8.8,foot:44,tip:82,bow:.25,nuts:6},
 {id:'west-2',cell:'-2:2',kind:'group',x:-75.2,z:116.9,to:[-.55,.83],length:7,foot:52,tip:84,bow:-.25,nuts:4,dry:1},
 {id:'west-3',cell:'-2:2',kind:'group',x:-74.8,z:116.2,to:[-.95,-.1],length:9.4,foot:70,tip:88,bow:.15,nuts:4},
];
type Ground=(x:number,z:number)=>number;
/** What the planting needs of the finished island (world.ts townOut). */
export type Planted={obstacles:object[];roofObstacles:object[];assets:object[];propSpecs:PropSpec[];setVisible(on:boolean):void;dispose():void};
const view=new T.Matrix4(),frustum=new T.Frustum(),SEA=-.46,/** fine crowns within half of the lamps' distance (31 m, 17 m on a warm phone): beyond it a leaflet is thinner than three pixels, and the cove's plants have their share of a picture's triangles */NEAR=.27,/** a head and a hand's width */HEAD=1.85;
/** Where the sun stands, level (islandLighting.ts ISLAND_SUN_POSITION), and the light baked into every painted piece (world.ts bakePiece, its plain branch). */
const SUN=[-288/Math.hypot(288,198),198/Math.hypot(288,198)];
function light(P:T.BufferAttribute,N:T.BufferAttribute,c:T.Color,t:Float32Array){const C=new Float32Array(P.count*3);let low=Infinity;for(let i=0;i<P.count;i++)low=Math.min(low,P.getY(i));
 for(let i=0;i<P.count;i++){const ny=N.getY(i),s=N.getX(i)*SUN[0]+N.getZ(i)*SUN[1];let f=1;if(ny<-.5)f=.62;else if(ny>.7)f=1.03;else if(ny<.5){const u=Math.min(1,(P.getY(i)-low)*.25);f=.68+.32*u*u*(3-2*u);}
  C[i*3]=c.r*f*(s>0?1+.12*s:1)*t[i*3];C[i*3+1]=c.g*f*t[i*3+1];C[i*3+2]=c.b*f*(s>0?1-.12*s:1+.06*s)*t[i*3+2];}return C;}
/** One palm, painted, in the world's own place: its pieces, its bounds, and what of it is solid. */
export function growPalm(p:CovePalm,k:number,ground:Ground,art:NonNullable<typeof WALLS.m>){
 const yaw=Math.atan2(-p.to[1],p.to[0]),c=Math.cos(yaw),s=Math.sin(yaw),wx=(x:number,z:number)=>p.x+c*x+s*z,wz=(x:number,z:number)=>p.z-s*x+c*z,y=ground(p.x,p.z),group=new T.Object3D(),meshes:T.Mesh[]=[];group.position.set(p.x,y,p.z);group.rotation.y=yaw;
 const made=sweptPalm({...p,seed:Math.abs(p.x*7.13+p.z*3.77)%97,ground:(x,z)=>ground(wx(x,z),wz(x,z))-y,put:(g,colour,x,py,z,o)=>{const m=new T.Mesh(g,new T.MeshStandardMaterial({color:colour}));m.position.set(x,py,z);m.userData={vertexTint:o.tint,boughs:o.boughs,lod:o.lod??0};group.add(m);meshes.push(m);}});
 group.updateMatrixWorld(true);const box=new T.Box3().setFromObject(group),parts:Part[]=[];
 for(const m of meshes){const g=m.geometry.applyMatrix4(m.matrixWorld),P=g.getAttribute('position') as T.BufferAttribute,N=g.getAttribute('normal') as T.BufferAttribute,C=light(P,N,(m.material as T.MeshStandardMaterial).color,m.userData.vertexTint);
  const uv=new T.BufferAttribute(new Float32Array(P.count*2),2);g.setAttribute('color',new T.BufferAttribute(C,3));g.setAttribute('uv',uv);art.finishWall(g,C,m);markSway(g,box.min.y,box.max.y-box.min.y,1);hubs(P.array,uv.array as Float32Array,P.count,y+made.hub[1]);
  const A:[Float32Array,number][]=[[P.array as Float32Array,3],[N.array as Float32Array,3],[C,3],[uv.array as Float32Array,2]],{at,left}=weld(A,P.count);parts.push({palm:k,lod:m.userData.lod,A,idx:g.index?Uint32Array.from(g.index.array,i=>at[i]):at,n:left});(m.material as T.Material).dispose();}
 // solid: round posts under a trunk nobody can walk below; above that boxes round the trunk itself, in the air (a ball and a flyer meet it, a walker goes under), each narrower than a place to land on
 const rad=trunkRadius(p),posts:object[]=[],beams:object[]=[],n=Math.ceil(p.length/.25);let b:number[]|null=null;const air=()=>{if(b)beams.push({x:(b[0]+b[1])/2,z:(b[2]+b[3])/2,w:b[1]-b[0],d:b[3]-b[2],floor:b[4],top:b[5]});b=null;};
 for(let i=0;i<n;i++){const t=i/n,[lx,ly,lz]=made.line.at(t),r=rad(t),x=wx(lx,lz),z=wz(lx,lz),h=y+ly,g=ground(x,z),feet=g>0?g:Math.max(-.6,-.12*Math.hypot(lx,lz));
  if(h-r<feet+HEAD){if(i%2===0)posts.push({x,z,w:2*r+.2,d:2*r+.2,cornerRadius:r+.1,trunk:true,/* a ball higher than this flies over it */over:h+r+.35});continue;}
  const q=[x-r,x+r,z-r,z+r,h-r,h+r],o:number[]|null=b;if(o){const u:number[]=q.map((v,k):number=>k%2?Math.max(v,o[k]):Math.min(v,o[k]));if(Math.max(u[1]-u[0],u[3]-u[2])<=.85){b=u;continue;}air();}b=q;}air();
 const [hx,hy,hz]=made.hub,X=wx(hx,hz),Z=wz(hx,hz);
 return {parts,box,posts,beams,foot:{x:p.x,y,z:p.z},/** the crown's own place: where the camera keeps out, where the leaves fall from; its box reaches back to the foot */record:{kind:'palm',x:X,z:Z,w:2*Math.abs(X-p.x)+.45,d:2*Math.abs(Z-p.z)+.45,visualW:6.5,visualD:6.5,canopyHeight:y+hy,baseY:y}};}
/** Metres beside the picture that are listed too; corners of what is no longer in it that may stay in the list. */
export const BESIDE=3,ASIDE=6000;
/** The low mangroves of Coral Cay (covePlants.ts) are smaller than two phone pixels beyond this (m), and nothing is drawn for them. */
export const AWAY=300,CAY='7:-1';
/** Plants them, at the end of the island's build and in every way of building it (world.ts): one mesh for each square that has some, in the island's own paint, ordered like its lamp batches [far crowns | trunks | near crowns | the picture's own list],
 *  each drawn as one run. A step a palm. Nothing in the classic look, or while the paint is not there. `more` = what else grows there, behind the palms in the list. */
export type Kin={grow:typeof growPalm;/** one face for both sides of a leaf (shoreWest/leaves.ts) */paint:(m:T.Material)=>T.Material;once:(idx:ArrayLike<number>)=>number[]};
export function* plantPalms(scene:T.Scene,town:Planted,ground:Ground,near2:()=>number,more?:(ground:Ground,art:NonNullable<typeof WALLS.m>)=>Generator<undefined,More[]>,/** ?shore=1: the cliff palms' family (shoreWest/covePalmKin.ts) */kin?:Kin){
 const art=WALLS.m;let paint:T.Material|undefined;for(const o of scene.children)if(!paint&&o.name.startsWith('island-chunk-')&&(o.userData.pieces as {kinds?:string[]}|undefined)?.kinds?.includes('palm'))paint=(o as T.Mesh).material as T.Material;if(!art||!paint)return null;if(kin)paint=kin.paint(paint);const growOne=kin?.grow??growPalm;
 const grown:ReturnType<typeof growPalm>[]=[],meshes:T.Mesh[]=[],runs:PropSpec['parts'][]=COVE_PALMS.map(()=>[]);for(const [k,p] of COVE_PALMS.entries()){grown.push(growOne(p,k,ground,art));yield;}
 const others=more?yield* more(ground,art):[],all=[...grown.map((q,k)=>({cell:COVE_PALMS[k].cell,parts:q.parts,near:NEAR,spot:{x:q.record.x,y:q.record.canopyHeight,z:q.record.z},box:q.box,runs:runs[k]})),...others.map(q=>({...q,...kin?{parts:q.parts.map(r=>({...r,idx:Uint32Array.from(kin.once(r.idx))}))}:{},runs:[] as PropSpec['parts']}))];
 /* the bay's two squares are one draw: from the headland one sees both, and each cost a draw and one more in the shadows */const square=(c:string)=>c==='0:2'?'0:3':c;for(const cell of new Set(all.map(q=>square(q.cell)))){const own=all.filter(q=>square(q.cell)===cell),list=[1,0,2].flatMap(l=>own.flatMap(q=>q.parts.filter(r=>r.lod===l))),home=new Map(own.flatMap(q=>q.parts.map(r=>[r,q.runs] as const))),n=list.reduce((a,r)=>a+r.n,0),total=list.reduce((a,r)=>a+r.idx.length,0),many=(l:number)=>list.reduce((a,r)=>r.lod===l?a+r.idx.length:a,0);
  const g=new T.BufferGeometry(),out=[3,3,3,2].map(w=>new Float32Array(n*w)),sizes=own.map(q=>[1,2,0].map(l=>q.parts.reduce((a,r)=>r.lod===l?a+r.idx.length:a,0))),index=new Uint16Array(total+many(0)+sizes.reduce((a,q)=>a+Math.max(q[0],q[1]),0)),starts:number[]=[];let v=0,i=0;
  for(const r of list){starts.push(v);r.A.forEach(([a,w],q)=>out[q].set(a.subarray(0,r.n*w),v*w));for(let q=0;q<r.idx.length;q++)index[i+q]=r.idx[q]+v;v+=r.n;i+=r.idx.length;}
  ['position','normal','color','uv'].forEach((k,q)=>g.setAttribute(k,new T.BufferAttribute(out[q],q===3?2:3)));const picture=new T.BufferAttribute(index,1).setUsage(T.DynamicDrawUsage)/* and so its array stays (geometryCopies.ts) */;g.setIndex(picture);g.computeBoundingSphere();g.computeBoundingBox();
  const mesh=new T.Mesh(g,paint),far=many(1),near=many(2),shadow=total-near,spots=own.map(q=>q.spot),balls=own.map(q=>q.box.getBoundingSphere(new T.Sphere()));mesh.name='island-chunk-'+cell+':cove-palms';mesh.castShadow=mesh.receiveShadow=true;mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false;
  mesh.userData.pieces={starts,kinds:list.map(r=>r.palm<0?'bush':'palm')};mesh.userData.shadowCount=shadow;mesh.userData.lampLod={farIdx:far,nearIdx:near,lamps:spots.length};mesh.userData.whole=total;
  // The picture's own list: of each palm or plant that is in the picture (or a step beside it) its trunk, and its fine form within its reach, its plain one beyond. Written anew only when one comes in or changes its form (they stay fine a little
  // longer than they became it), or when more than ASIDE corners of it have gone out of the picture; with nothing near and all of them there, the plain run at the front, which is also what throws the shadows.
  const at=(k:number,from:number)=>sizes.map(q=>{const a=from;from+=q[k];return a;}),runs3=[at(0,0),at(1,shadow),at(2,far)],on=new Uint8Array(own.length)/* 0 = not in the list, 1 plain, 2 fine */,want=new Uint8Array(own.length);let end=0;
  const compose=()=>{let w=total;const add=(i:number,k:number)=>{const a=runs3[k][i],n=sizes[i][k];index.copyWithin(w,a,a+n);w+=n;};on.set(want);for(let i=0;i<on.length;i++)if(on[i])add(i,2);for(let i=0;i<on.length;i++)if(on[i])add(i,on[i]-1);end=w-total;picture.clearUpdateRanges();picture.addUpdateRange(total,end);picture.needsUpdate=true;};
  mesh.onBeforeShadow=()=>{g.setDrawRange(0,shadow);};mesh.onAfterShadow=()=>{g.setDrawRange(0,Infinity);};
  mesh.onBeforeRender=(_r,_s,camera)=>{if((camera as T.OrthographicCamera).isOrthographicCamera){g.setDrawRange(0,0);return;}/* the maps of land and water (islandShore.ts, shoreWater.ts), drawn from above: a trunk over the sea is no land with foam round it */view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(view);
   const e=camera.matrixWorld.elements,r2=near2();if(cell===CAY&&Math.hypot(spots[0].x-e[12],spots[0].z-e[14])>AWAY){g.setDrawRange(0,0);return;}let seen=false,near=false,all=true,late=false,aside=0;for(let i=0;i<spots.length;i++){const q=spots[i],b=balls[i];let d=1e9;for(const p of frustum.planes){const v=p.normal.x*b.center.x+p.normal.y*b.center.y+p.normal.z*b.center.z+p.constant;if(v<d)d=v;}d+=b.radius;/* how deep it is in the picture, metres */
    const form=(q.x-e[12])**2+(q.y-e[13])**2+(q.z-e[14])**2<r2*own[i].near*(on[i]===2?1.15:1)?2:1,here=d>-BESIDE;want[i]=here?form:0;if(!here){all=false;if(on[i])aside+=sizes[i][on[i]-1];}if(d>=0)seen=true;if(d>-.6/* the wind's part */){if(form===2)near=true;if(on[i]!==form)late=true;}}
   if(!seen){g.setDrawRange(0,0);return;}/* the square's box is in the picture, nothing that stands in it is */
   if(!near&&all){g.setDrawRange(0,shadow);return;}if(late||aside>ASIDE)compose();g.setDrawRange(total,end);};
  const attribute=g.getAttribute('position') as T.BufferAttribute;list.forEach((r,q)=>home.get(r)!.push({attribute,start:starts[q],count:r.n}));scene.add(mesh);meshes.push(mesh);}
 grown.forEach((q,k)=>{town.obstacles.push(...q.posts);town.roofObstacles.push(...q.beams);town.assets.push(q.record);town.propSpecs.push({kind:'palm',parts:runs[k],min:{...q.box.min},max:{...q.box.max},pivot:q.foot});});
 all.slice(grown.length).forEach((q,i)=>{const o=others[i];if(o.record)town.assets.push(o.record);town.propSpecs.push({kind:o.kind,parts:q.runs,min:{...o.box.min},max:{...o.box.max},pivot:o.foot});});
 const {setVisible,dispose}=town;town.setVisible=on=>{setVisible.call(town,on);for(const m of meshes)m.visible=on;};town.dispose=()=>{dispose.call(town);for(const m of meshes){m.removeFromParent();m.geometry.dispose();}};
 return {meshes,grown};}
