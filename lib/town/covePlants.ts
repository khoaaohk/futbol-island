// The south cove's bushes, tufts, broad leaves, creepers and two low trees (PLANTS-COVE, Dec 30 2026; ?cove=1): where each one stands. Their shapes: shoreGreen.ts. They ride in the palms' three meshes (covePalms.ts), so they cost no draw.
// HOW THEY STAND: in clumps with air between them, where the sand meets the grass and at the feet of the palms; big and dark ones behind, light and low ones in front, creepers last, out on the sand. Never one alone, never in a row.
// KEPT FREE: the trails (shoreHills/ground.ts TRAILS), the gully and the brink one jumps from, the lookout's views, the streets' views of the sea (x -106..-92; x 5..18 north of z 135: nothing higher than a knee),
// the sand castle place, tables, crossings, rails and poles, and gaps wide enough to walk up from the beach. Nothing here is solid: one walks and dribbles through it, and it rustles (brushed()).
import * as T from 'three';
import {bush,tuft,broad,creeper,lowTree,mangrove,TONES,type Flower,type Green,type Ground,type Run} from './shoreGreen';
import {hubs,weld,type More,type Part} from './coveParts';
import type {WALLS} from './walls';
import {markSway} from '../graphics/islandWind';
export type PlantKind='bush'|'leaf'|'tuft'|'creeper'|'tree'|'mangrove';
/** kind, x, z, size (shoreGreen.ts), tone (0 light, 1 leaf, 2 deep, 3 sea green), and a flower, or the way a creeper runs or a tree leans (degrees from +x towards +z) */
export type Row=readonly [is:PlantKind,x:number,z:number,s:number,tone:number,more?:Flower|number];
/** By the mesh they ride in; a line = a group, from the back to the sand. */
export const COVE_PLANTS:Readonly<Record<string,readonly Row[]>>={
 '0:3':[
  // the bay's inner corner: behind the trail, then at the palms' feet
  ['bush',22.8,192.3,1.55,2],['bush',21.7,195.2,1.15,1,'red'],['bush',23.4,190.1,1.3,1],['tuft',21.3,193.1,1.15,1],['leaf',14.9,194.4,1.2,2],['leaf',17,190.9,.95,1],['tuft',16.3,189.9,1.05,0,'violet'],['tuft',15.2,193.2,.9,1],['bush',16.1,195.4,.75,0],['tuft',15.6,196.7,1.15,2,'violet'],['creeper',14.2,196.4,2.6,1,225],
  // the headland's beach, right of the middle: round the half-buried stones, under two palms
  ['bush',4.9,210.5,1.5,2],['bush',11.6,202.9,1.5,2],['bush',11.5,205.4,1.2,1,'red'],['bush',9.9,201.3,1,0],['tuft',11.3,200.7,1.15,1],['tuft',8.5,202.3,1.2,0,'violet'],['tuft',7.3,203.8,1.05,1],['leaf',6.2,206.8,1.25,2],['leaf',8.2,208.6,1.1,1],['bush',3.9,206.6,1.1,0],['tuft',5.1,205.3,1.15,2],['creeper',6.3,203.5,3,1,262],
  // the middle, in its hollow, and the foot of the palm over the water
  ['bush',.1,211.4,1.7,2],['bush',1.2,209.3,.85,1,'red'],['bush',-1.5,210.3,1.1,1],['tuft',2.3,208.5,1.2,1],['tuft',-1.1,208.8,1.15,0,'gold'],['leaf',-2.6,209.4,1.15,2],['creeper',-.1,207.4,3,0,275],['leaf',-4.2,204.7,1.05,2],['tuft',-2.1,205,.95,1,'violet'],
  // left of it, up to the rock
  ['bush',-10.7,209.4,1.4,2],['bush',-9.2,209.9,1.1,1,'red'],['bush',-12.4,207.6,1.05,0],['bush',-5.6,210.3,1.15,1],['leaf',-7.4,210.6,1.2,2],['tuft',-9.7,207.9,1.2,0,'gold'],['tuft',-7.2,208.6,1.1,1],['tuft',-11.3,206.6,1.05,1],['creeper',-10.1,206.7,2.8,1,268],
  // up the slope: two trees that share their shade, and clumps in the hollows
  ['tree',15.8,211.4,3.3,1,200],['tree',20.7,214.8,2.7,0,20],['bush',18.2,212.6,1.5,2],['bush',16.9,214.4,1,0],['bush',13.9,213.6,1.1,1],['bush',1.6,213.7,1.15,1],['bush',-6.4,214.8,1.4,2],['bush',-8,216.1,.95,1],['bush',-17.7,213.3,1.25,1],['bush',-16.3,214.6,.85,0],['bush',21.5,220.1,1.35,1],['bush',19.8,221.2,.9,0],
 ],
 '0:2':[
  // the town's beach: low, under the street's view
  ['leaf',4.9,126.5,1.1,2],['leaf',2.1,126.9,.85,1],['tuft',3.4,125.9,.9,0,'violet'],['tuft',6,126,.85,1],['creeper',5,127.9,2.4,1,75],
  // the east beach, southwards
  ['bush',21.4,138.6,1.2,1],['bush',20.3,136.6,.85,0],['tuft',19.4,138.9,1.05,0,'violet'],['tuft',20.6,140.4,1,1],
  ['bush',24.4,146,1.6,2],['bush',23.4,148.7,1.1,1,'red'],['bush',25.1,150.2,1.3,1],['tuft',22.6,146.7,1.1,1],['leaf',20.9,147.9,1.15,1],['tuft',22.2,150.4,1.15,0,'violet'],['creeper',21.4,146.8,3,1,185],
  ['bush',25.6,158.6,1.55,2],['bush',24.4,161,1.05,0],['bush',26.4,161.6,1.2,1],['tuft',23.5,158.2,1.1,0,'gold'],['tuft',23.9,162.6,1,1],['creeper',23.4,160.8,2.8,1,180],
  ['bush',25.6,170,1.6,2],['bush',25.1,172.9,1.1,1,'red'],['bush',26.2,174.3,1.2,1],['leaf',23,173.4,1.2,1],['leaf',20.8,171.4,.95,2],['tuft',23.5,170.6,1.15,0,'violet'],['tuft',24,175,1.05,1],['creeper',22.3,174.4,3,1,175],
 ],
 '-2:2':[
  // the west beach, from its far end towards the town
  ['bush',-88.6,118.5,1.3,2],['bush',-86.4,117.7,1,0,'red'],['tuft',-87.1,120,1.1,0,'violet'],['tuft',-85.6,119.2,.95,1],['creeper',-88,120.4,2.6,1,75],
  ['bush',-78.7,115.9,1.4,2],['bush',-80,117.7,1.1,0,'red'],['leaf',-76.2,116.1,1.1,2],['leaf',-75.6,118.1,.95,1],['tuft',-77.4,118.1,1.15,0,'gold'],['creeper',-74.3,118.8,2.6,1,75],
  ['bush',-62.7,113.2,1.15,1],['bush',-61.1,113.9,.8,0],['tuft',-63.3,115.1,1.05,0,'violet'],['creeper',-61.9,115,2.4,1,80],
  ['bush',-49.7,109.6,1.15,2],['leaf',-47.8,109.7,1.05,2],['leaf',-45.1,110.4,.85,1],['tuft',-46.9,111.6,1.1,0,'violet'],['creeper',-48.4,110.9,1.7,1,80],
  ['bush',-39.7,109.8,1.05,1],['bush',-38.1,109.5,.8,0],['tuft',-41.1,110.1,1,0],
 ],
};
/** Coral Cay's south shore: three families of low mangroves in ankle-deep water, waist to head high, with ten metres of open beach between them. They tell from above that the Mangrove Roots lie in the strait before them (lib/under/coveBay.ts WOOD).
 *  One mesh of its own (covePalms.ts CAY), not drawn when it is out of the picture or 300 m away. South of the railway, west of the causeway, nothing solid. */
export const CAY_MANGROVES:readonly Row[]=[
 ['mangrove',541.6,-70.6,1.05,2],['mangrove',544.2,-68.9,1.3,1],['mangrove',546.7,-67.9,.8,2],['mangrove',543.5,-66.9,.7,1],
 ['mangrove',557.4,-63.8,1.15,2],['mangrove',560.2,-62.6,1.4,2],['mangrove',563,-61.6,.95,1],['mangrove',559.6,-60.3,.75,1],
 ['mangrove',572.6,-57.7,1.2,2],['mangrove',575.2,-56.4,.9,1],['mangrove',570.4,-57.9,.7,1],
];
type Art=NonNullable<typeof WALLS.m>;
const PALS=[{top:'#a9d864',mid:'#4f9f52',under:'#1d6b58'},{top:'#86c564',mid:'#33885a',under:'#175a58'}],/** fine leaves within a share of the lamps' distance (squared; 60 m, 32 m on a warm phone): bushes 15 m, small things 13 m to 15 m, a tree 26 m; one leaf is five phone pixels there */NEAR:Record<PlantKind,number>={bush:.062,leaf:.0625,tuft:.0625,creeper:.047,tree:.19,mangrove:.09},STILL=new T.Matrix4().elements;
/** One plant at its place. */
export function growPlant([is,x,z,s,t,more]:Row,ground:Ground):Green{const seed=Math.abs(x*7.13+z*3.77)%97,tone=TONES[t],way=(typeof more==='number'?more:0)*Math.PI/180,flower=typeof more==='string'?more:undefined;
 return is==='mangrove'?mangrove(x,z,s,tone,TONES[t===2?1:2],seed):is==='bush'?bush(x,z,s,tone,TONES[t===0?1:t===2?1:0],ground,seed,flower):is==='tuft'?tuft(x,z,s,tone,ground,seed,flower):is==='leaf'?broad(x,z,s,tone,ground,seed):is==='creeper'?creeper(x,z,s,way,tone,ground,seed):lowTree(x,z,s,s*1.34,way,PALS,ground,seed);}
/** Its corners as the palms' pieces are: painted, marked for the wind, each kept once. */
function part(r:Run,lod:number,y:number,top:number,sway:number,art:Art):Part{const n=r.c.length,P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3),U=new Float32Array(n*2);
 for(let i=0;i<n;i++){const c=r.c[i];for(let q=0;q<3;q++){P[i*3+q]=c[q];N[i*3+q]=c[q+3];C[i*3+q]=c[q+6];}U[i*2+1]=c[9];}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('uv',new T.BufferAttribute(U,2));if(r.b.length)art.windBoughs(g,STILL,r.b);markSway(g,y,top,sway);hubs(P,U,n,y);
 const A:[Float32Array,number][]=[[P,3],[N,3],[C,3],[U,2]],{at,left}=weld(A,n);return {palm:-1,lod,A,idx:at,n:left};}
type Touch={x:number;y:number;z:number;r2:number};
let touch:Touch[]=[];
/** For covePalms.ts plantPalms: all of them, a few a step. */
export function* growCove(ground:Ground,art:Art):Generator<undefined,More[]>{touch=[];return yield* growRows([...Object.entries(COVE_PLANTS),['7:-1',CAY_MANGROVES]],ground,art);}
/** Any plan of them (the west cliffs have their own, shoreWest/plants.ts). */
export function* growRows(plan:Readonly<Record<string,readonly Row[]>>|readonly (readonly [string,readonly Row[]])[],ground:Ground,art:Art):Generator<undefined,More[]>{const out:More[]=[];
 for(const [cell,rows] of Array.isArray(plan)?plan as readonly (readonly [string,readonly Row[]])[]:Object.entries(plan as Readonly<Record<string,readonly Row[]>>))for(const row of rows){const g=growPlant(row,ground),[is,x,z]=row,y=is==='mangrove'?0:ground(x,z),parts=[part(g.far,1,y,g.top,g.sway,art),...(g.wood?[part(g.wood,0,y,g.top,g.sway,art)]:[]),part(g.near,2,y,g.top,g.sway,art)],box=new T.Box3(),v=new T.Vector3();
  for(const p of parts)for(let i=0,P=p.A[0][0];i<p.n;i++)box.expandByPoint(v.fromArray(P,i*3));const c=g.crown;
  out.push({kind:is==='tree'?'tree':'bush',cell,parts,near:NEAR[is],spot:{x,y:y+g.top*.5,z},box,foot:{x,y,z},...(c?{record:{kind:'tree',x:c[0],z:c[2],w:.45,d:.45,visualW:c[3],visualD:c[3],canopyHeight:y+g.top*.86,baseY:y}}:{})});
  if(!c)touch.push({x,y:y+.3,z,r2:g.reach*g.reach});if(out.length%5===0)yield;}
 return out;}
/** The plant somebody who moves is wading through, for its rustle (Town.tsx). */
export function brushed(x:number,z:number,v:{x:number;z:number}):Touch|null{if(v.x*v.x+v.z*v.z>1.44)for(const q of touch)if((x-q.x)**2+(z-q.z)**2<q.r2)return q;return null;}
