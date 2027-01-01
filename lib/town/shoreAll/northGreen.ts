// What stands on the green hills of the north shore (?shore=1; owner, Dec 30 2026: "make this a hill with higher elevation and add coconut trees ... irregular and not straight"): coconut palms in groups and alone against the sky,
// bushes, broad leaves, flowers, tufts on the sand's side, outcrops of the cove's own rock, and the footpath over the ridge. The shapes are the cove's (../covePalms.ts, ../covePlants.ts, ../coveStone.ts), the places come from
// scripts/bake-north-hills.cjs (north.data.ts), which keeps them off ways, rails, wires, street and whatever stands there. One mesh west of the saddle at x -5, one east of it, a third for the bank round the raised stadium (bankGreen.ts), in the island's own paint; each lists only what is in the picture, a plant
// in the form for its distance (near, plain, a few faces from afar: the west cliffs' way). Laid at the end of the island's build, as the cove's plants are.
import {budgetPhone} from '../../graphics/detailBudget';
import {roundStone} from './roundStone';
import * as T from 'three';
import type {CovePalm,Planted} from '../covePalms';
import {growRows,type PlantKind,type Row} from '../covePlants';
import type {Grown} from '../shoreWest/plants';
import {once,twoSided} from '../shoreWest/leaves';
import {sketch} from '../shoreWest/sketch';
import {stone} from '../coveStone';
import {WALLS} from '../walls';
import {growBank} from './bankGreen';
import {northBeachPalms} from './northBeachPalms';
import {EAST_PLANTS,EAST_ROCKS,eastPalms,inEast} from './eastGreen';
import {greenMesh,isleRocks,islePalms,isleSpots,rockFaces} from './isleBanks';
import {PALMS,PLANTS,ROCKS,WAY} from './north.data';
type V=[number,number,number];type Ground=(x:number,z:number)=>number;
const lin=(h:string):V=>{const c=new T.Color(h);return [c.r,c.g,c.b];},dice=(a:number,b:number)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v);};
const nums=(s:string)=>s?s.split(';').map(r=>r.split(',').map(Number)):[];
export const northPalms=():CovePalm[]=>nums(PALMS).map(([x,z,l,foot,tip,to,bow,nuts,dry],i)=>({id:'north-'+i,cell:'',kind:'bank',x:x/10,z:z/10,to:[Math.cos(to*Math.PI/180),Math.sin(to*Math.PI/180)],length:l/10,foot,tip,bow:bow/100,nuts,dry,...(foot<56?{hold:1.2}:{})}));
const KINDS:readonly PlantKind[]=['bush','leaf','tuft','creeper','tree'],FLOWERS=[undefined,'red','violet','gold'] as const;
export const northPlants=():Row[]=>nums(PLANTS).map(([k,x,z,s,tone,more])=>[KINDS[k],x/10,z/10,s/100,tone,k===4||k===3?more:FLOWERS[more]] as Row);
export const northRocks=()=>nums(ROCKS).map(([x,z,r,h,a])=>({x:x/10,z:z/10,r:r/100,h:h/100,a}));
type Shape={P:number[];N:number[];C:number[];I:number[];/** metres nearer to the sun its shadow is asked for (graphics/islandWind.ts STONE_UV) */own?:number};
/** An outcrop: a few boulders grown into each other, sunk into the slope, in the cove's beds. */
function outcrop(r:{x:number;z:number;r:number;h:number;a:number},ground:Ground):Shape{const s={pos:[] as number[],nor:[] as number[],col:[] as number[],mix:[] as number[],shore:[] as number[],index:[] as number[]},g=new T.IcosahedronGeometry(1,1),Q=g.getAttribute('position'),n=3;
 for(let k=0;k<n;k++){const w=k?.45+.22*dice(r.x,k):1,a=r.a*Math.PI/180+(k===1?.2:2.9),x=r.x+(k?Math.cos(a)*r.r*.95:0),z=r.z+(k?Math.sin(a)*r.r*.95:0),y=ground(x,z),turn=r.a*Math.PI/180+k,c=Math.cos(turn),q=Math.sin(turn);
  for(let i=0;i<Q.count;i++){const vx=Q.getX(i),vy=Q.getY(i),vz=Q.getZ(i),f=1+.42*(dice(Math.round(vx*9)+r.x*3+k,Math.round(vy*9)+Math.round(vz*9)*7)-.5),px=vx*r.r*w*1.05*f,pz=vz*r.r*w*.78*f;s.pos.push(x+px*c-pz*q,y+vy*r.h*w*(vy>0?f:.8)+r.h*w*.3,z+px*q+pz*c);s.nor.push(0,1,0);s.col.push(.5,.5,.5);s.mix.push(0,0,0,1);s.shore.push(9);s.index.push(s.index.length);}}
 g.dispose();const o=stone(s as never) as unknown as {pos:number[];nor:number[];col:number[];index:number[]};/* on a green hill in full sun the cove's pale upper sides look like paper: a deeper stone, darker where it goes into the grass */for(let i=0;i<o.col.length;i+=3){const h=(o.pos[i+1]-ground(o.pos[i],o.pos[i+2]))/r.h,f=(r.x>238?1.35:1)/* the road's boulders: honey, as its rock faces */*(.5+.3*Math.min(1,Math.max(0,h)))*(1-.22*Math.max(0,o.nor[i+1]))*(.86+.28*dice(Math.round(o.pos[i]*2),Math.round(o.pos[i+2]*2)+Math.round(o.pos[i+1]*3)));const own=r.x>238;o.col[i]*=f*(own?1.13:1);o.col[i+1]*=f*(own?.9:.98);o.col[i+2]*=f*(own?.56:1.02);}roundStone(o.pos,o.nor,o.index);return {P:o.pos,N:o.nor,C:o.col,I:o.index,own:r.x>570?17:Math.min(17,r.r*4.5)/* past its whole group: on Coral Cay's hill seven groups stand in one heap */};}
/** The footpath over the hills, worn earth between the lawns (stadium2/sandTrails.ts shorePaths lays it as the trails are laid): half its width, and where the two paved paths to
 *  North Beach begin (shoreline.ts NORTH_BEACH_PATHS, x -45 and 80, 3 m wide): it ends there in one straight line. It ran on for half a metre over the paving (owner, Dec 31 2026). */
export const LANE=[-43.5,78.5] as const,WAY_HALF=1.25;
export const wayLine=():V[]=>{const o:V[]=[];for(let i=0;i<WAY.length;i+=2)o.push([WAY[i]/10,WAY[i+1]/10,0]);return o;};
/** `few`: where the few faces begin, as a share of the lamps' distance squared (1 = 70 m). */const SKETCH=1,BESIDE=4,ASIDE=900;
type Item={runs:(readonly [number,number])[];c:T.Vector3;r:number;spot?:{x:number;y:number;z:number};near:number;few?:number};
const view=new T.Matrix4(),frustum=new T.Frustum();
export function* plantNorth(scene:T.Scene,town:Planted,walk:Ground,near2:()=>number):Generator<unknown,T.Mesh[]>{
 const art=WALLS.m;let paint:T.Material|undefined;for(const o of scene.children)if(!paint&&o.name.startsWith('island-chunk-')&&(o.userData.pieces as {kinds?:string[]}|undefined)?.kinds?.includes('palm'))paint=(o as T.Mesh).material as T.Material;if(!art||!paint)return [];
 const ground=(x:number,z:number)=>walk(x,z)-.1,grown:Grown[]=[];
 /* the crown of the beach palms, near, plain and from afar (../shoreWest/tropic.ts coco), as on the west cliffs and the stadium's bank */grown.push(...yield* growBank(ground,art,northPalms().map(p=>({...p,to:Math.atan2(p.to[1],p.to[0]),bow:p.bow??0,nuts:p.nuts??0,dry:p.dry??0,crown:p.crown??1})),[]));
 for(const m of yield* growRows({north:northPlants(),east:EAST_PLANTS},ground,art)){const g=m as Grown;if(g.kind==='tree'||g.box.max.y-g.foot.y>.75&&g.box.max.x-g.box.min.x>2.4)g.parts.push(sketch(g));grown.push(g);}
 grown.push(...yield* growBank(ground,art));grown.push(...yield* growBank(ground,art,islePalms(),isleSpots()));/* the road to Coral Cay */grown.push(...yield* growBank(ground,art,northBeachPalms(),[]));/* the east beach */grown.push(...yield* growBank(ground,art,eastPalms(),[]));
 const still:{x:number;z?:number;s:Shape;cast:boolean}[]=[];
 still.push(...rockFaces().map(q=>({...q,s:{...q.s,own:2}})));yield;
 for(const r of [...northRocks(),...isleRocks(),...EAST_ROCKS]){still.push({x:r.x,z:r.z,s:outcrop(r,ground),cast:true});town.obstacles.push({x:r.x,z:r.z,w:r.r*2,d:r.r*1.7,cornerRadius:r.r*.8,trunk:true,over:ground(r.x,r.z)+r.h});}yield;
 const leaves=twoSided(T,paint),meshes:T.Mesh[]=[],CUT=-5,BANK=-290,ISLES=238;for(const [name,x0,x1] of [['north-hills-west',BANK,CUT],['north-hills',CUT,ISLES],['road-isles',ISLES,1e9],['stadium-bank',-1e9,BANK],['east-green',NaN,NaN]/* eastGreen.ts: by its box */] as const){const mine=(x:number,z=1e9)=>inEast(x,z)?name==='east-green':x>=x0&&x<x1,own=grown.filter(g=>mine(g.foot.x,g.foot.z)),fix=still.filter(q=>mine(q.x,q.z));if(!own.length&&!fix.length)continue;own.sort((a,b)=>a.foot.x-b.foot.x);const casts:{from:number;to:number;ball:T.Sphere}[]=[],throws:{x:number;ball:T.Sphere;ix:number[]}[]=[];
  const n=own.reduce((a,g)=>a+g.parts.reduce((b,p)=>b+p.n,0),0)+fix.reduce((a,q)=>a+q.s.P.length/3,0);if(n>65535)throw new Error(name+': '+n+' corners');const pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3),uv=new Float32Array(n*2),list:number[]=[],cast:number[]=[],items:Item[]=[];let at=0;
  for(const {s,cast:c} of fix){if(s.own)for(let i=0,n=s.P.length/3;i<n;i++)uv[(at+i)*2]=-s.own;pos.set(s.P,at*3);nor.set(s.N,at*3);col.set(s.C,at*3);const from=list.length,box=new T.Box3().setFromArray(s.P as never),ball=box.getBoundingSphere(new T.Sphere());for(const i of s.I)list.push(i+at);if(c)throws.push({x:ball.center.x,ball,ix:s.I.map(i=>i+at)});at+=s.P.length/3;const r=[from,list.length-from] as const;items.push({runs:[r,r,r],c:ball.center,r:ball.radius,near:0});}
  const place=new Map<Grown,{start:number;count:number}[]>();for(const g of own){const base=new Map<unknown,number>(),runs:[number,number][]=[],o:{start:number;count:number}[]=[];for(const p of g.parts){base.set(p,at);o.push({start:at,count:p.n});([pos,nor,col,uv] as const).forEach((q,k)=>{const [a,w]=p.A[k];q.set(a.subarray(0,p.n*w),at*w);});at+=p.n;}
   for(const lods of [[0,2],[0,1],[/* a palm's few blades (tropic.ts AFAR) */budgetPhone()&&g.parts.some(p=>p.lod===4)?4:3]]){const from=list.length;for(const p of g.parts)if(lods.includes(p.lod))for(const i of once(p.idx))list.push(i+base.get(p)!);runs.push([from,list.length-from]);}
   const far=g.parts.find(p=>p.lod===3);const ball=(g.box as T.Box3).getBoundingSphere(new T.Sphere());if(far)throws.push({x:g.foot.x,ball,ix:once(far.idx).map(i=>i+base.get(far)!)});items.push({runs,c:ball.center,r:ball.radius,spot:g.spot,near:g.near,few:(g as {few?:number}).few});place.set(g,o);}
  for(const t of throws.sort((a,b)=>a.x-b.x)){casts.push({from:cast.length,to:cast.length+t.ix.length,ball:t.ball});for(const i of t.ix)cast.push(i);}const shadow=cast.length,whole=shadow+list.length,index=new Uint16Array(whole+items.reduce((a,q)=>a+Math.max(...q.runs.map(r=>r[1])),0));index.set(cast);index.set(list,shadow);
  const g=new T.BufferGeometry(),attribute=new T.BufferAttribute(pos,3),picture=new T.BufferAttribute(index,1).setUsage(T.DynamicDrawUsage);g.setAttribute('position',attribute);g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('color',new T.BufferAttribute(col,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(picture);g.computeBoundingSphere();g.computeBoundingBox();g.setDrawRange(whole,0);
  const mesh=new T.Mesh(g,leaves),on=new Uint8Array(items.length),want=new Uint8Array(items.length);let end=0;mesh.name='island-chunk-'+name;mesh.castShadow=mesh.receiveShadow=true;mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false;mesh.userData.shadowCount=shadow;mesh.userData.items=items;
  const compose=()=>{let w=whole;on.set(want);for(let i=0;i<on.length;i++)if(on[i]){const [a,c]=items[i].runs[on[i]-1];index.copyWithin(w,shadow+a,shadow+a+c);w+=c;}end=w-whole;picture.clearUpdateRanges();picture.addUpdateRange(whole,end);picture.needsUpdate=true;};
  mesh.onBeforeShadow=((_r:unknown,_o:unknown,_c:unknown,light:T.Camera)=>{/* the shadows' list runs from west to east: only the stretch the sun's camera sees */view.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse);frustum.setFromProjectionMatrix(view);let a=shadow,b=0;for(const c of casts)if(frustum.intersectsSphere(c.ball)){a=Math.min(a,c.from);b=Math.max(b,c.to);}g.setDrawRange(a<b?a:0,Math.max(0,b-a));}) as T.Mesh['onBeforeShadow'];mesh.onAfterShadow=()=>{g.setDrawRange(whole,end);};
  mesh.onBeforeRender=(_r,_s,camera)=>{if((camera as T.OrthographicCamera).isOrthographicCamera){g.setDrawRange(0,0);return;}/* the maps of land and water */view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(view);const e=camera.matrixWorld.elements,r2=near2();let late=false,aside=0;
   for(let i=0;i<items.length;i++){const q=items[i],b=q.c;let d=1e9;for(const p of frustum.planes)d=Math.min(d,p.normal.x*b.x+p.normal.y*b.y+p.normal.z*b.z+p.constant);d+=q.r;const s=q.spot,m=s?(s.x-e[12])**2+(s.y-e[13])**2+(s.z-e[14])**2:0,k=on[i],form=!s?1:m<r2*q.near*(k===1?1.15:1)?1:m<r2*(q.few??SKETCH)*(k===2?1.1:1)?2:3;
    want[i]=d>-BESIDE?form:0;if(!want[i]){if(k)aside+=q.runs[k-1][1];}else if(d>-.6&&k!==form)late=true;}
   if(late||aside>ASIDE)compose();g.setDrawRange(whole,end);};
  own.forEach(q=>{town.obstacles.push(...q.posts??[]);town.roofObstacles.push(...q.beams??[]);if(q.record)town.assets.push(q.record);town.propSpecs.push({kind:q.kind as 'palm',parts:place.get(q)!.map(r=>({attribute,...r})),min:{...q.box.min},max:{...q.box.max},pivot:q.foot});});
  scene.add(mesh);meshes.push(mesh);yield;}
 {const m=greenMesh();scene.add(m);meshes.push(m);}yield;
 const {setVisible,dispose}=town;town.setVisible=on=>{setVisible.call(town,on);for(const m of meshes)m.visible=on;};town.dispose=()=>{dispose.call(town);for(const m of meshes){m.removeFromParent();m.geometry.dispose();}};
 return meshes;}
