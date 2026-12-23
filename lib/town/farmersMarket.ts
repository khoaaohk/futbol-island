import {bothFaces} from './signPosts';
import * as T from 'three';
import {onIsland} from './shoreline';
import type {Obstacle} from './simulation';
import {untaggedProp,type PropTagger} from '../graphics/propReactions';

type Footprint={x:number;z:number;w:number;d:number};
type MarketTools={
 box:(w:number,h:number,d:number,c:string,x:number,y:number,z:number)=>T.Mesh;
 cylinder:(r:number,h:number,c:string,x:number,y:number,z:number)=>T.Mesh;
 put:(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>T.Mesh;
 sign:(text:string,w:number,h:number,x:number,y:number,z:number,bg?:string,ink?:string,rotation?:number)=>T.Mesh;
 path:(x:number,z:number,w:number,d:number)=>void;
 obstacles:Obstacle[];buildings:Footprint[];roads:Footprint[];
 prop?:PropTagger;
 /** Builds inside with other rounding (world.ts `softly`); absent = as the caller's boxes are. */
 softly?:<R>(o:{r?:number;dome?:number;maxR?:[number,number,number]},fn:()=>R)=>R;
};

// Static stalls share the town's material palette and geometry batching.
export function buildFarmersMarket({box,cylinder,put,sign,path,obstacles,buildings,roads,prop=untaggedProp,softly=(_o,fn)=>fn()}:MarketTools){
 // Counters and crates are joinery: a small rounded edge and a flat top (fully puffed, a counter read as a loaf; Dec 22 2026).
 const joined=<R,>(r:number,fn:()=>R)=>softly({r:.2,dome:-1,maxR:[r,r,r]},fn);
 const overlap=(a:Footprint,b:Footprint,pad=0)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+pad&&Math.abs(a.z-b.z)<(a.d+b.d)/2+pad;
 const labels=['GARDEN GREENS','CITRUS & FRUIT','FRESH BREAD','CUT FLOWERS','LOCAL HONEY','HERBS & SEEDS','ISLAND COFFEE','SEASONAL VEG','BERRY BASKETS','HANDMADE GOODS','FARM EGGS','SUNSET JUICE'];
 const colors=['#477c6a','#bd7657','#d6a15d','#739568'];
 // Promenade joins the garden entrance and the existing southern pier approach.
 path(221,100,5,190);path(217,4,13,4);path(221.25,196,7.5,4);/* starts east of the ferry forecourt's bench + planter row (x 212-216.8; Oct 22 2026 path audit) */
 prop('sign',()=>{box(18.3,1.3,.2,'#9d805b',221,3.2,98);bothFaces(sign('EAST COAST FARMERS MARKET',18,1.1,221,3.2,98.11,'#477c6a'),.22);/* its timber board (looks audit, Dec 22 2026: from behind there were two bare posts) */
 for(const x of [212.5,229.5])cylinder(.09,3.2,'#9d805b',x,1.6,98);});
 for(const x of [212.5,229.5])obstacles.push({x,z:98,w:.2,d:.2});
 for(let i=0;i<labels.length;i++){
  const rosa=i===1;
  const x=230,z=21+i*14,footprint={x,z,w:rosa?7.5:7,d:rosa?9:6};
  if(![[-4,-4],[-4,4],[4,-4],[4,4]].every(([dx,dz])=>onIsland(x+dx,z+dz)))continue;
  if([...buildings,...roads,...obstacles].some(o=>overlap(footprint,o,1)))continue;
  path(226,z,6,4);
  const canopy=rosa?'#bf6658':colors[i%colors.length],roofY=rosa?3.55:2.75,depthScale=rosa?1.5:1; 
  // Rosa's fish stall is one kickable prop (lib/graphics/propReactions.ts 'stall'): a ball hit wobbles the awning, sign and fish.
  const stall=()=>{
  for(const dx of [-3,3])for(const dz of [-2.4,2.4])cylinder(rosa?.095:.065,roofY-.05,'#9d805b',x+dx,(roofY-.05)/2,z+dz*depthScale);
  // Striped awning, a solid produce counter facing west toward the promenade.
  for(let stripe=0;stripe<8;stripe++)box(rosa?7.4:6.7,.16,.7*depthScale,stripe%2?'#eddfbb':canopy,x,roofY,z+(-2.45+stripe*.7)*depthScale);
  joined(.09,()=>box(1.1,1,rosa?7.4:4.6,'#a67d55',x-2,.5,z));
  if(rosa){
   // Taller scalloped-looking striped fascia and warm trim distinguish the sell stand.
   box(.14,.35,8.4,canopy,x-3.7,roofY-.16,z);
   box(.18,.09,8.5,'#edcf94',x-3.74,roofY-.36,z);
   for(const dz of [-3.15,3.15]){
    box(.95,.48,.9,'#d2bc94',x-2,1.24,z+dz);
    for(const dx of [-.23,.23])put(new T.IcosahedronGeometry(.23,0),dz<0?'#d69b61':'#739568',x-2+dx,1.6,z+dz);
   }
  }
  for(let crate=0;crate<3;crate++){
   const cz=z-1.5+crate*1.5;
   joined(.04,()=>box(.9,.22,1.15,'#d2bc94',x-2,1.1,cz));
   for(let n=0;n<4;n++){
    const px=x-2+(n%2-.5)*.36,pz=cz+(Math.floor(n/2)-.5)*.42;
    put(new T.IcosahedronGeometry(i%4===2?.22:.18,0),['#739568','#d69b61','#edcf94','#bd7657'][i%4],px,1.34,pz);
   }
  }
  // the name board: it touches the front posts (the plate hung 5 cm before them, and from behind the counter it was not there)
  if(rosa)box(.1,.95,7.2,'#9d805b',x-3.72,2.88,z);else box(.1,.64,4.9,'#9d805b',x-3.06,2.16,z);
  bothFaces(sign(rosa?'ROSA’S MARKET':labels[i],rosa?7:4.8,rosa?.8:.52,x-(rosa?3.78:3.12),rosa?2.88:2.16,z,canopy,'#fff0cf',-Math.PI/2),.12);
  if(rosa){
   // Rosa's catch hangs off both ends of the awning (two fish a side, on a string): they jiggle when a ball hits the stall
   // (propReactions 'stall'). Existing palette colours, so they batch into the stall's chunk with no new draw call.
   for(const side of [-1,1])for(const [dx,len] of [[-2.55,.62],[-1.85,.5]] as const){
    const fz=z+side*4.32,fx=x+dx,top=roofY-.1,fy=top-.3-len*.425;/* .425: the ico fish's half height */
    cylinder(.012,.32,'#384443',fx,top-.16,fz);
    put(new T.IcosahedronGeometry(.5,0).scale(.16,len,.08),side<0?'#87b1ad':'#678f8d',fx,fy,fz);
    put(new T.ConeGeometry(.11,.18,4),'#536b65',fx,fy-len*.425-.06,fz);// tail fan: apex into the body, wide end down
   }
  }
  };
  if(rosa)prop('stall',stall);else stall();
  // A seated vendor keeps each stall inhabited without adding animation loops.
  const vx=x+.25,vz=z;
  softly({r:.4}/* people stay round: the joinery rule of propBox (Dec 23 2026) is for boards */,()=>{
  box(.55,.75,.38,canopy,vx,1.12,vz);
  put(new T.IcosahedronGeometry(.24,1),i%2?'#b88462':'#d6aa7c',vx,1.74,vz);
  cylinder(.31,.10,'#edcf94',vx,1.97,vz);
  for(const dz of [-.18,.18]){
   box(.19,.58,.19,'#3b5e6b',vx,.47,vz+dz);/* not #365b56: that is the window glass colour, lit at night */
   box(.22,.14,.25,'#6e5540',vx-.08,.12,vz+dz);
   box(.65,.16,.16,i%2?'#b88462':'#d6aa7c',vx-.3,1.12,vz+dz*2);
  }
  });
  obstacles.push(footprint);
 }
 return {name:'Farmers Market',x:221,z:20};
}
