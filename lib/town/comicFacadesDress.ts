// Comic look: which building wears what (the facade kit is lib/town/comicFacades.ts). One FacadeDef per building, keyed by the
// label world.ts house() is called with; a building without an entry keeps the shared soft-house recipe. A street shares ONE
// 1024 x 512 lettering atlas (four slots: fascia, rooftop sign, mural / painted advert, chalk board) and one small signs mesh.
// Heights: `masses` are VISUAL extra storeys standing on the existing shell (roof obstacles, landable on top). The shell's
// footprint, collider, door spot and walkable roof height never change, so the minimap, rooftop travel and the roof ramps are as
// before. On Bakery Row the roof ramp run (rideRamps.ts planRoofRamps: BAKERY -> RUA DO SOL -> FISH MARKET -> the cannon) crosses
// the FRONT half of each roof: every mass and solid roof piece stays behind z = -0.4 (`lane`), tests/comic-facades.cjs.
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {COMIC_PAINT,seedAt,glowSpot,type Kit} from './comicProps';
import {comicFacade,FACADE,type FacadeDef,type FacadeSign} from './comicFacades';
import {DUSK_LIT} from '../graphics/machineNightGlow';

const K=COMIC_PAINT,LANE=[.2,5.2] as const;
/** Bakery Row: the three shops facing Palm Street Futsal, one block west of the Town Square (the roof-run street). */
export const BAKERY_ROW:readonly FacadeDef[]=[
 {label:'BAKERY',slot:0,name:'THE HOT CROSS BAKERY',sub:'EVERY BUN A PINPOINT CROSS',
  shop:{kind:'bakery',awn:'scallop',stripes:8,hang:'bun',hangAt:1,riser:'panel'},
  paint:{wall:K.cream,base:K.coral,trim:K.white,roof:K.terracotta,deck:'#d8ccb0',accent:K.coral,accent2:K.teal,awn:[K.coral,K.cream],door:K.tealD,shutter:K.teal,sign:K.tealD,rail:K.tealD},
  rows:[{h:3.9,win:[]},{h:3,win:['arch+box','arch+balc','arch+box'],ww:1.2,wh:1.5},{h:2.2,win:['port','shut','shut','port'],ww:.8,wh:1}],
  masses:[{x0:-5.2,x1:1.6,z0:-5.1,z1:-.5,h:2.7,roof:'hip',rows:[{h:1.75,win:['shut','sash+lit','shut'],ww:.8,wh:.95}]}],
  roof:[['flue',3.6,-3.4,.7,3.4],['vent',2.6,-1.5],['skylight',3.5,-1.2,1.5,1],['aerial',-1.5,-2.8,2.2,0,2.7]],
  side:{left:'ad'},span:{kind:'bunting',len:5,y:7.4},ivy:[['front',3.1,4.5,3.95,9.3],['back',-4.4,-2.6,.5,7.2],['right',-.6,1.2,.5,8.6]],parapet:'plain',quoins:true,lane:LANE,
  words:{mural:['FRESH AT','THE WHISTLE','bread · buns · half-time pies'],roof:'',board:['TODAY','Hot cross buns','Half-time pies','Keeper\'s loaf']}},
 {label:'RUA DO SOL',slot:1,name:'STUDS & LACES',sub:'BOOT MENDERS · OPEN TILL THE FINAL WHISTLE',
  shop:{kind:'boots',awn:'box',stripes:6,hang:'boot',hangAt:-1,riser:'plank'},
  paint:{wall:'#efd38e',base:K.navy,trim:K.cream,roof:'#74a8ae',deck:'#b9c9c4',accent:K.navy,accent2:K.sea,awn:[K.navy,K.cream],door:K.red,shutter:K.navy,sign:K.navy,rail:FACADE.iron},
  rows:[{h:3.5,win:[]},{h:2.5,win:['bay','sash+balc','bay']},{h:2.5,win:['shut+box','french+balc','shut+box'],ww:.9},{h:2.1,win:['sash','sash+awn','sash','sash'],ww:.85,wh:1.05}],
  masses:[{x0:-.8,x1:5,z0:-5.2,z1:-.8,h:2.8,roof:'flat',rows:[{h:2.3,win:['french+lit','sash']}]}],
  roof:[['garden',-3.2,-3,3.2,3.6],['pergola',-3.2,-3,2.6,2.8],['sign',2.1,-1.1,4.6,.5,2.8],['tank',3.5,-3.8,1.3,1.1,2.8],['dish',.2,-4.3,.6,0,2.8]],
  side:{},span:{kind:'laundry',len:6,y:6.6},ivy:[['back',2.4,4.4,.5,9.6],['left',-3.6,-1.6,3.6,10.4]],parapet:'rail',lane:LANE,
  words:{mural:[],roof:'STUDS & LACES',board:['BOOT CLINIC','New studs fitted','Fresh laces','Clean boots play better']}},
 {label:'FISH MARKET',slot:2,name:'THE OFFSIDE TRAP',sub:'FRESH FISH · CAUGHT ALL DAY',
  shop:{kind:'fish',awn:'slope',stripes:10,hang:'fish',hangAt:1,riser:'tile'},
  paint:{wall:K.sea,base:K.white,trim:K.white,roof:K.tealD,deck:'#b9c9c4',accent:K.red,accent2:K.yellow,awn:[K.red,K.white],door:K.navy,shutter:K.navy,sign:K.red,rail:K.navy},
  rows:[{h:3.6,win:[]},{h:2.9,win:['shut','sash+balc','shut','sash+balc'],ww:.9},{h:2.9,win:['arch','arch','arch+balc','arch'],ww:1,wh:1.35}],
  masses:[{x0:.4,x1:5.7,z0:-5.7,z1:-.6,h:5.6,roof:'mansard',wall:K.cream,roofPaint:K.teal,rows:[{h:2.7,win:['sash','sash+lit']},{h:1.85,win:['clock'],wh:1.3}]},
   {x0:-5.7,x1:.4,z0:-5.7,z1:-1.6,h:2.7,roof:'flat',rows:[{h:2.3,win:['shut','shut+lit'],ww:.85}]}],
  roof:[['sign',-2.65,-1.9,4.4,.48,2.7],['laundry',-2.6,-3.9,3.6,0,2.7],['aerial',3,-3.2,2.4,0,5.6],['vent',-3,-1]],
  side:{right:'mural'},ivy:[['back',-5.6,-3.6,.5,6.8],['left',2.2,4.6,.5,8.4]],parapet:'plain',lane:LANE,
  words:{mural:['STAY ONSIDE!','level with the last defender'],roof:'FRESH TODAY',board:['CATCH OF THE DAY','Sardines','Sea bream','Never caught offside']}},
];
/** Every dressed street: its buildings and its atlas. Add a street = add a list here (one more signs mesh and texture). */
export const FACADE_STREETS:readonly {id:string;defs:readonly FacadeDef[]}[]=[{id:'bakery-row',defs:BAKERY_ROW}];
export const COMIC_FACADES:ReadonlyMap<string,{def:FacadeDef;street:number}>=new Map(FACADE_STREETS.flatMap((s,i)=>s.defs.map(def=>[def.label,{def,street:i}] as const)));

export const FACADE_ATLAS={w:1024,h:512} as const;
/** An atlas region by its key (`fascia0`, `roof2`, `mural1`, `board3`): x, y, w, h in pixels. */
export function facadeRegion(key:string):readonly [number,number,number,number]{const s=+key.slice(-1),k=key.slice(0,-1);return k==='fascia'?[0,s*72,512,64]:k==='roof'?[0,296+s*52,512,48]:k==='mural'?[520,s*124,300,120]:[828,s*124,190,120];}
/** Draws a street's lettering (our own names; the signs carry football words). Plain 2D canvas calls only. */
export function drawFacadeSigns(ctx:CanvasRenderingContext2D,defs:readonly FacadeDef[]){const A=FACADE_ATLAS;
 const sans=(s:number)=>`800 ${s}px "Trebuchet MS", "Avenir Next", system-ui, sans-serif`,chalk=(s:number)=>`700 ${s}px "Chalkboard SE", "Marker Felt", "Trebuchet MS", sans-serif`;
 const text=(t:string,x:number,y:number,max:number,size:number,col:string,font=sans)=>{let s=size;ctx.font=font(s);while(s>8&&ctx.measureText(t).width>max){s-=1;ctx.font=font(s);}ctx.fillStyle=col;ctx.fillText(t,x,y);};
 const ball=(cx:number,cy:number,r:number,a:string,b:string)=>{ctx.fillStyle=a;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill();ctx.fillStyle=b;for(let i=0;i<5;i++){const q=i*1.2566-1.5708;ctx.beginPath();ctx.arc(cx+Math.cos(q)*r*.62,cy+Math.sin(q)*r*.62,r*.2,0,7);ctx.fill();}ctx.beginPath();ctx.arc(cx,cy,r*.24,0,7);ctx.fill();};
 ctx.clearRect(0,0,A.w,A.h);ctx.textAlign='center';ctx.textBaseline='middle';
 for(const d of defs){const P=d.paint,ink=K.cream;
  {const [x,y,w,h]=facadeRegion('fascia'+d.slot);ctx.fillStyle=P.sign;ctx.fillRect(x,y,w,h);text(d.name,x+w/2,y+h*.4,w-110,38,ink);text(d.sub,x+w/2,y+h*.82,w-120,14,K.yellow);ball(x+30,y+h/2,18,ink,P.sign);ball(x+w-30,y+h/2,18,ink,P.sign);}
  if(d.words.roof){const [x,y,w,h]=facadeRegion('roof'+d.slot);ctx.fillStyle=P.sign;ctx.fillRect(x,y,w,h);ctx.strokeStyle=K.yellow;ctx.lineWidth=3;ctx.strokeRect(x+4,y+4,w-8,h-8);text(d.words.roof,x+w/2,y+h/2+1,w-40,34,ink);}
  if(d.words.mural.length){const [x,y,w,h]=facadeRegion('mural'+d.slot),m=d.words.mural;ctx.fillStyle=P.sign;ctx.fillRect(x,y,w,h);ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.strokeRect(x+5,y+5,w-10,h-10);
   if(m.length>2){text(m[0],x+w/2,y+h*.24,w-30,30,ink);text(m[1],x+w/2,y+h*.54,w-30,34,K.yellow);text(m[2],x+w/2,y+h*.84,w-30,15,ink);}else{text(m[0],x+w/2,y+h*.38,w-30,44,K.yellow);text(m[1]??'',x+w/2,y+h*.78,w-30,19,ink);}}
  {const [x,y,w,h]=facadeRegion('board'+d.slot),b=d.words.board;ctx.fillStyle=K.chalk;ctx.fillRect(x,y,w,h);ctx.strokeStyle='#f6f1df';ctx.lineWidth=2;ctx.strokeRect(x+4,y+4,w-8,h-8);text(b[0],x+w/2,y+22,w-20,19,K.yellow,chalk);b.slice(1).forEach((l,i)=>text(l,x+w/2,y+50+i*24,w-18,16,'#f6f1df',chalk));}}
}

/** Dev override: `&facades=0` builds the street with the shared soft houses (the before picture, cost A/B). */
export function facadesOn(){if(typeof location==='undefined')return true;try{return new URLSearchParams(location.search).get('facades')!=='0';}catch{return true;}}
export type FacadeTools={put:(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>T.Mesh;lit:(m:T.Mesh,w:number,warm?:boolean)=>T.Mesh;town:T.Group;textures:T.Texture[];materials:T.Material[];nightSigns:T.MeshStandardMaterial[]};
export type FacadePlaced={label:string;street:number;tris:ReturnType<typeof comicFacade>['tris'];masses:{x:number;z:number;w:number;d:number;floor:number;top:number;kind:string}[];signs:number;spots:number};
const pending:{street:number;q:FacadeSign}[]=[],placed:FacadePlaced[]=[];
/** Build one building's facade at its shell (world.ts house(), comic look). The caller records the footprint, collider and height. */
export function placeComicFacade(t:FacadeTools,def:FacadeDef,street:number,o:{x:number;z:number;w:number;d:number;h:number;radius:number}):FacadePlaced{
 const B=comicFacade(def,{w:o.w,d:o.d,h:o.h,radius:o.radius,seed:seedAt(o.x,o.z)});let lift=0;
 B.shell.forEach((p,i)=>{const m=t.put(p.g,p.c,o.x,0,o.z);m.userData.skipRoofObstacle=true;if(!i)lift=m.position.y;});
 const place=(k:Kit|null,x:number,y:number,z:number)=>{if(!k)return null;const m=t.put(k.geometry,'#ffffff',x,y,z);m.userData.vertexTint=k.tint;return m;};
 const mid=place(B.mid,o.x,0,o.z);if(mid)mid.userData.skipRoofObstacle=true;
 // near-only detail: world.ts's batch keeps `lampNear` pieces in a tail range drawn within LAMP_LOD.near m of this point
 const fine=place(B.fine,o.x,0,o.z);if(fine){fine.userData.skipRoofObstacle=true;fine.userData.lampNear=[o.x,lift+o.h*.5,o.z+o.d/2];}
 const lit=place(B.lit,o.x,0,o.z);if(lit){lit.userData.skipRoofObstacle=true;t.lit(lit,1+DUSK_LIT,true);}
 // extra storeys and solid roof furniture: NOT skipped, so world.ts's roof scan makes each a roof obstacle (landable on its level top)
 const masses=B.masses.map(m=>{place(m.kit,o.x+(m.x0+m.x1)/2,m.y0,o.z+(m.z0+m.z1)/2);return {x:o.x+(m.x0+m.x1)/2,z:o.z+(m.z0+m.z1)/2,w:m.x1-m.x0,d:m.z1-m.z0,floor:lift+m.y0,top:lift+m.top,kind:m.kind};});
 for(const s of B.spots)glowSpot(o.x+s.x,lift+s.y,o.z+s.z,lift+s.floor,s.r,s.halo);
 for(const q of B.signs)pending.push({street,q:{...q,x:o.x+q.x,y:lift+q.y,z:o.z+q.z}});
 const r={label:def.label,street,tris:B.tris,masses,signs:B.signs.length,spots:B.spots.length};placed.push(r);return r;}
/** After every house is built: one signs mesh per dressed street (its atlas, one material). Returns what was placed (stats, tests). */
export function finishComicFacades(t:FacadeTools):FacadePlaced[]{
 FACADE_STREETS.forEach((street,i)=>{const quads=pending.filter(p=>p.street===i).map(({q})=>{const r=facadeRegion(q.r),g=new T.PlaneGeometry(q.w,q.h),uv=g.getAttribute('uv') as T.BufferAttribute;
   for(let k=0;k<uv.count;k++)uv.setXY(k,(r[0]+uv.getX(k)*r[2])/FACADE_ATLAS.w,1-(r[1]+(1-uv.getY(k))*r[3])/FACADE_ATLAS.h);
   return g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(q.x,q.y,q.z),new T.Quaternion().setFromEuler(new T.Euler(0,q.yaw,0)),new T.Vector3(1,1,1)));});
  if(!quads.length||typeof document==='undefined')return;const canvas=document.createElement('canvas');canvas.width=FACADE_ATLAS.w;canvas.height=FACADE_ATLAS.h;const ctx=canvas.getContext('2d');if(!ctx)return;
  drawFacadeSigns(ctx,street.defs);const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;t.textures.push(texture);
  const material=new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:'#ffe1aa',emissiveIntensity:0,roughness:.9});material.name='comic-facade-signs';t.materials.push(material);t.nightSigns.push(material);
  const geo=mergeGeometries(quads)!;quads.forEach(q=>q.dispose());const mesh=new T.Mesh(geo,material);mesh.name=`comic-facade-signs-${street.id}`;mesh.userData.skipRoofObstacle=true;mesh.castShadow=false;mesh.receiveShadow=true;t.town.add(mesh);});
 const out=placed.slice();pending.length=0;placed.length=0;return out;}
