// Stadium 2 landscape BUILD (stadium-dress, Dec 10 2026; lazy chunk: world.ts calls it through stadium2Mod() only with the switch on).
// Places landscape.ts's plan with the island's own builders, inside the world build BEFORE the batch pass: everything is baked into the
// switch-on island (FI_BAKE_S2) and merges into the chunk batches on the shared vertex paint (0 new materials / textures / programs).
// Every piece it makes is out of the shadow pass (castShadow off, painted: `paintNoShadow`), static, with no per-frame updater; the
// region pass hides it with the west, F1 with the island's far chunks. Its counts go to town.userData.s2Landscape (tests).
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {s2LandscapePlan,s2KeepClear,onS2Terrace,LAND_C,LAND_Y,type LTree} from './landscape';
import {S2_CROSSINGS} from '../stadium2Land';
import {broadleafTree,pineTiers,hedgeClump,TREE_GREENS} from '../broadleafTrees';
import {lampPost} from '../lampPost';
import {onIsland,distanceToShore} from '../shoreline';
import {trackNearest} from '../trainTrack';
import {nearWestWall} from '../westElevation';
import {parkPathLines,segDistance,TRAIL_WIDTH} from '../westParkLayout';
import {trunkCollider,type Obstacle} from '../simulation';
import type {PropTagger} from '../../graphics/propReactions';
import type {BenchFace} from '../benchFacing';

type Put=(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>T.Mesh;
export type S2LandscapeTools={town:T.Object3D;put:Put;palm:(x:number,z:number,height?:number,yaw?:number,ribs?:boolean)=>void;
 bench:(x:number,z:number,face:BenchFace)=>void;planter:(x:number,z:number)=>void;prop:PropTagger;obstacles:Obstacle[];
 assets:{kind:string;x:number;z:number;w:number;d:number;visualW?:number;visualD?:number;canopyHeight?:number}[];surfaceAreas:{kind:string;x:number;z:number;w:number;d:number}[]};
export type S2LandscapeStats={trees:number;pines:number;palms:number;hedges:number;planters:number;benches:number;lamps:number;shrubs:number;rocks:number;
 flats:number;kerbs:number;colliders:number;meshes:number;triangles:number;rejected:Record<string,number>;zoneTris:Record<string,number>;sectionTris:Record<string,number>;
 /** every collider this build added (and the planters' / benches' footprints): tests/stadium2-dress.cjs checks them against the walk lines */boxes:{x:number;z:number;w:number;d:number;kind:string}[]};
/** FOUR batches, not one per 50 m cell (the batch key's cell: world.ts userData.batchCell): the forecourt + its east corners, the
 *  north side (ring + NE grove), the south side, the west (strip, station walk, shore). A zone's key is a real cell inside it, so a piece
 *  there joins that cell's own no-shadow paint batch when one exists. Dec 10 measure: per-cell batches cost +9..+29 draws in a view. */
export function s2LandZoneCell(x:number,z:number):string{if(x<-362)return '-8:-2';if(x>-207&&z>-112&&z<20)return '-4:-2';return z<-53.5?'-5:-4':'-5:1';}
/** The fishing casts on the new coast (LAYOUT-CONTRACT v1.2): no palm or rock within 9 m. */
const CASTS:readonly (readonly [number,number])[]=[[-418,24],[-402.7,-199.4],[-375.6,147.7]];

export function* s2Landscape__steps(t:S2LandscapeTools):Generator<unknown,S2LandscapeStats,unknown>{
 const {town,put,prop,obstacles,assets,surfaceAreas}=t,plan=s2LandscapePlan(),n0=town.children.length;
 const st:S2LandscapeStats={trees:0,pines:0,palms:0,hedges:0,planters:0,benches:0,lamps:0,shrubs:0,rocks:0,flats:0,kerbs:0,colliders:0,meshes:0,triangles:0,rejected:{},boxes:[],zoneTris:{},sectionTris:{}};
 let mark=n0;const section=(name:string)=>{let tr=0;for(let i=mark;i<town.children.length;i++)town.children[i].traverse(o=>{const m=o as T.Mesh;if(m.isMesh){const g=m.geometry;tr+=(g.index?g.index.count:g.getAttribute('position').count)/3;}});st.sectionTris[name]=tr;mark=town.children.length;};
 const reject=(why:string)=>{st.rejected[why]=(st.rejected[why]??0)+1;return false;};
 const local=obstacles.filter(o=>o.x<-90),placed:[number,number,number][]=[];
 const free=(x:number,z:number,r:number,terrace=true):boolean=>{const k=s2KeepClear(x,z,r);if(k)return reject(k.split(':')[0]);
  if(terrace&&(!onS2Terrace(x,z,r+1.2)||nearWestWall(x,z,r,r+1)))return reject('terrace-edge');
  if(local.some(o=>Math.abs(x-o.x)<o.w/2+r+.9&&Math.abs(z-o.z)<o.d/2+r+.9))return reject('collider');
  if(placed.some(([px,pz,pr])=>Math.hypot(px-x,pz-z)<pr+r+.6))return reject('spacing');
  if(trackNearest(x,z,4.6+r))return reject('track');return true;};
 const collide=(o:Obstacle,kind:string)=>{obstacles.push(o);local.push(o);st.colliders++;st.boxes.push({x:o.x,z:o.z,w:o.w,d:o.d,kind});};
 const flatQuad=(x:number,z:number,w:number,d:number,yaw:number,c:string,y:number)=>{const g=new T.PlaneGeometry(w,d);g.rotateX(-Math.PI/2);g.rotateY(yaw);put(g,c,x,y,z);st.flats++;};
 yield;
 // ---- paving (flat, no colliders): joints, walks, edges, the gate-walk strip, the apron kerb ----
 for(const f of plan.flats){flatQuad(f.x,f.z,f.w,f.d,0,f.c,f.y);if(f.zone==='central-walk'||f.zone==='cross-walk')surfaceAreas.push({kind:'path',x:f.x,z:f.z,w:f.w,d:f.d});}yield;
 const paths=parkPathLines();
 for(const k of plan.kerb){const [ax,az]=k.a,[bx,bz]=k.b,l=Math.hypot(bx-ax,bz-az);if(l<.05)continue;const yaw=-Math.atan2(bz-az,bx-ax),cx=(ax+bx)/2,cz=(az+bz)/2;
  if(k.zone==='gate-walk-paving'){flatQuad(cx,cz,l+4.5,4.5,yaw,LAND_C.gateWalk,LAND_Y.gateWalk);surfaceAreas.push({kind:'path',x:cx,z:cz,w:Math.abs(bx-ax)+4.5,d:Math.abs(bz-az)+4.5});continue;}
  if(ax<-205.5&&bx<-205.5)continue;flatQuad(cx,cz,l+.05,.45,yaw,LAND_C.kerb,LAND_Y.kerb);st.kerbs++;
  // low shrubs on the grass side of the apron's edge (outward normal), every ~3.2 m, never on a trail or the park walk's mouth
  const nx=(bz-az)/l,nz=-(bx-ax)/l;for(let d=1.6;d<l;d+=3.2){const x=ax+(bx-ax)*d/l+nx*1.7,z=az+(bz-az)*d/l+nz*1.7;
   if(x>-150&&z>-58&&z<-2){reject('park-walk');continue;}if(paths.some(p=>segDistance(x,z,p)<TRAIL_WIDTH/2+1.6)){reject('trail');continue;}
   if(s2KeepClear(x,z,.5)||!onS2Terrace(x,z,1)){reject('shrub-clear');continue;}shrub(x,z,1);}}
 yield;
 function shrub(x:number,z:number,k:number){prop('bush',()=>{const m=put(hedgeClump(x*3.1+z),LAND_C.hedge,x,.25*k,z);m.scale.set(.75*k,.55*k,.75*k);m.rotation.y=(x*7.3+z*1.9)%6.283;});st.shrubs++;}
 for(const p of plan.shrubs)shrub(p.x,p.z,.9);section('paving+kerb+shrubs');
 // ---- hedges hugging the bowl's walls (solid: each box collides, flush with the wall, so no gap a walker can enter) ----
 for(const h of plan.hedges){if(!onS2Terrace(h.x,h.z,.2)){reject('hedge-terrace');continue;}
  prop('bush',()=>{put(new T.BoxGeometry(h.w,1.15,h.d),LAND_C.hedge,h.x,.575,h.z);});
  collide({x:h.x,z:h.z,w:h.w,d:h.d},'hedge');st.hedges++;if(st.hedges%8===0)yield;}
 section('hedges');
 // ---- trees: forecourt rows (paved pits), the ring, the groves (grass pits = their baked contact shade) ----
 const tree=(p:LTree)=>{const r=.45*p.s,pave=p.zone==='forecourt-row';if(!free(p.x,p.z,Math.max(r,pave?1.4:1.2)))return;placed.push([p.x,p.z,pave?1.6:2.4*p.s]);
  const low=true,colour=TREE_GREENS[Math.abs(Math.floor(p.x*3+p.z*7))%TREE_GREENS.length];
  prop('tree',()=>{
   if(p.kind==='pine'){put(new T.CylinderGeometry(.13*p.s,.2*p.s,2.4*p.s,6),'#9d805b',p.x,1.2*p.s,p.z);const q=pineTiers(p.x,p.z,p.s,{low});put(q.leaves,q.paint??'#4a7552',p.x,0,p.z).userData.leafShade=q.shade;st.pines++;
    assets.push({kind:'tree',x:p.x,z:p.z,w:.45*p.s,d:.45*p.s,visualW:3.4*p.s,visualD:3.4*p.s,canopyHeight:q.top-.7*p.s});}
   else{const b=broadleafTree(p.x,p.z,p.s,{trunkFoot:.2,trunkTop:.13,sides:6,low});put(b.bark,'#9d805b',p.x,0,p.z);put(b.leaves,b.paint??colour,p.x,0,p.z).userData.leafShade=b.shade;
    assets.push({kind:'tree',x:p.x,z:p.z,w:.45*p.s,d:.45*p.s,visualW:2*b.reach,visualD:2*b.reach,canopyHeight:b.top-.7*p.s});}});
  {const g=new T.CircleGeometry(pave?1.3:1.9*p.s,pave?8:9);g.rotateX(-Math.PI/2);put(g,pave?LAND_C.pitPave:LAND_C.pitGrass,p.x,pave?LAND_Y.pit:LAND_Y.grassPit,p.z);}
  collide(trunkCollider(p.x,p.z,.2*p.s),'tree');st.trees++;};
 for(const p of plan.trees){tree(p);if(st.trees%6===0)yield;}
 section('trees');
 // ---- the shops' setting and the entrance: planters (the island's planter: its own collider), bench pairs facing the windows ----
 for(const p of plan.planters){if(!free(p.x,p.z,1.1)){continue;}placed.push([p.x,p.z,1.1]);t.planter(p.x,p.z);local.push({x:p.x,z:p.z,w:1.6,d:1.6});st.boxes.push({x:p.x,z:p.z,w:1.6,d:1.6,kind:'planter'});st.planters++;}
 for(const b of plan.benches){if(!free(b.x,b.z,1.1)){continue;}placed.push([b.x,b.z,1.2]);t.bench(b.x,b.z,b.face);local.push({x:b.x,z:b.z,w:2,d:1});st.boxes.push({x:b.x,z:b.z,w:2,d:2,kind:'bench'});st.benches++;}
 section('planters+benches');
 // ---- lamp posts (the island's park lamp: no real light; its lens glows by the night factor like every other lamp) ----
 for(const l of plan.lamps){if(!free(l.x,l.z,.5)){continue;}placed.push([l.x,l.z,.5]);prop('lamp',()=>{lampPost(put,l.x,l.z,0,'park');});collide({x:l.x,z:l.z,w:.42,d:.42},'lamp');st.lamps++;}
 yield;
 section('lamps');
 // ---- the new shore: palms (pairs, leaning their own way) on the sand line, a few rocks at the waterline ----
 const rocks:T.BufferGeometry[][]=[[],[]];let sd=41;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647;};
 for(const s of plan.palmSpots){let x=-440;while(x<-396&&!(onIsland(x,s.z)&&distanceToShore(x,s.z)>=6))x+=.5;if(x>=-396){reject('no-sand');continue;}
  for(const [dx,dz,hk] of (s.z%48===0?[[0,0,1],[2.6,3.4,.8]]:[[0,0,1]]) as [number,number,number][]){const px=x+dx,pz=s.z+dz;
   if(CASTS.some(([cx,cz])=>Math.hypot(px-cx,pz-cz)<9)){reject('fishing');continue;}if(!free(px,pz,.6,false))continue;placed.push([px,pz,1.5]);t.palm(px,pz,s.h*hk,0,false);st.palms++;}
  // rocks: two or three at the waterline a little way along
  let wx=-440;const rz=s.z+9;while(wx<-396&&!onIsland(wx,rz))wx+=.5;if(wx>=-396||CASTS.some(([cx,cz])=>Math.hypot(wx-cx,rz-cz)<9)||Object.values(S2_CROSSINGS).some(([cx,cz])=>Math.hypot(wx-cx,rz-cz)<9))continue;
  for(let k=0;k<2;k++){const rad=.3+rnd()*.35,g=new T.IcosahedronGeometry(rad,0);g.scale(1,.55+rnd()*.25,.8+rnd()*.4);g.rotateY(rnd()*6.283);g.translate(wx+.6+rnd()*1.6,rad*.25-.04,rz+(rnd()-.5)*2.4);rocks[k%2].push(g);st.rocks++;}}
 rocks.forEach((list,i)=>{if(!list.length)return;const m=mergeGeometries(list)!;list.forEach(g=>g.dispose());m.computeVertexNormals();m.computeBoundingBox();const c=m.boundingBox!.getCenter(new T.Vector3());m.translate(-c.x,0,-c.z);put(m,i?'#9a968c':'#7f7b72',c.x,0,c.z);});
 yield;
 section('palms+rocks');
 // ---- every piece made here: out of the shadow pass, painted (joins the chunk's no-shadow paint batch); count its triangles ----
 for(let i=n0;i<town.children.length;i++){const top=town.children[i],cell=s2LandZoneCell(top.position.x,top.position.z);top.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh)return;m.castShadow=false;m.userData.paintNoShadow=true;m.userData.batchCell=cell;st.meshes++;
  const g=m.geometry,tr=(g.index?g.index.count:g.getAttribute('position').count)/3;st.triangles+=tr;st.zoneTris[cell]=(st.zoneTris[cell]??0)+tr;});}
 (town.userData as {s2Landscape?:S2LandscapeStats}).s2Landscape=st;
 return st;
}
