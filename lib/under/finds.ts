/** What today's Ball Crate Reef hides, in the new sea: the match-ball crate by the bow, the treasure chest with the stitched ball, the clam. */
import {Shape,rgb,type V3} from './shapes';
import {REEF_FINDS} from './stretch';
import {buoy} from './afloat';
const WOOD=rgb('#b57a45'),DARKW=rgb('#6d452a'),GOLD=rgb('#f0b64a'),SHELL=rgb('#7f8fc8'),LIP=rgb('#f3b7d0'),PEARL=rgb('#fff6e6'),INNER=rgb('#3a2a3a');
const here=(id:string)=>REEF_FINDS.find(f=>f.id===id)!;
/** Half a clam: a fan with deep soft folds. `up` 1 = the lid, -1 = the bowl. */
function valve(up:1|-1){const s=new Shape(),wav=(u:number,v:number)=>.13*v*v*Math.cos(u*Math.PI*10);
 s.sheet(40,7,(u,v)=>{const a=(u-.5)*2.7,R=.95*v*(1+.05*Math.cos(u*Math.PI*10)*v);return[Math.sin(a)*R*1.05,up*(.42*Math.sin(Math.PI*Math.min(1,.12+v*.80))*(1-.55*v)+.02)+wav(u,v),Math.cos(a)*R-.1];},{c:SHELL,tip:[0,.55],pat:.2,ps:2},3,2);
 // the soft lip along the rim, inside
 s.sheet(40,2,(u,v)=>{const a=(u-.5)*2.6,q=.97-.24*v,R=.95*q*(1+.05*Math.cos(u*Math.PI*10)*q);return[Math.sin(a)*R*1.05,wav(u,q)+up*(.03+.10*v)-up*.05,Math.cos(a)*R-.1];},{c:LIP,tip:[.4,0],ao:[1,.6]});return s;}
export function clamLid(){return valve(1);}
/** An open treasure chest and the bowl of a clam (`lid`: shut half way, for the ones without their own moving lid). */
export function chestAndClam(s:Shape,floor:(x:number,z:number)=>number,clam:{x:number;z:number},chest:{x:number;z:number},lid=false){
 {const f=clam,o=new Shape();o.add(valve(-1),[0,.40,0]);o.blob([0,.30,.25],[.55,.10,.40],{c:LIP,ao:[.7,.9]},{seg:14,rings:6});o.blob([0,.50,.30],[.17,.17,.17],{c:PEARL,tip:[.5,.8]},{seg:14,rings:10});s.add(o,[f.x,floor(f.x,f.z)-.02,f.z],2.6,1.15);}
 {const f=chest,o=new Shape();const w=1.25,d=.82,h=.55;for(const [x,y,z,a,b,c] of [[0,.06,0,w,.12,d],[0,h/2,d/2,w,h,.09],[0,h/2,-d/2,w,h,.09],[w/2,h/2,0,.09,h,d],[-w/2,h/2,0,.09,h,d]] as const)o.box([x,y,z],[a,b,c],{c:WOOD,ao:[.65,1],pat:-.6});o.box([0,.34,0],[w-.1,.04,d-.1],{c:INNER});
  for(const x of [-.42,.42])o.box([x,h/2,0],[.10,h+.05,d+.14],{c:GOLD,ao:[.7,1],tip:[0,.2]});o.pad([0,.42,d/2+.06],[.22,.24,.08],{c:GOLD,tip:[.2,.4]},10,4);
  // the lid, propped open: half a barrel
  const lid=new Shape();lid.sheet(10,1,(u,v)=>{const a=u*Math.PI;return[(v-.5)*w,Math.sin(a)*.34,Math.cos(a)*d*.5+d*.5];},{c:WOOD,tip:[0,.1],pat:-.6},1.2,.01);for(const x of [-.42,.42])lid.sheet(10,1,(u,v)=>{const a=u*Math.PI;return[x+(v-.5)*.10,Math.sin(a)*.37,Math.cos(a)*d*.53+d*.5];},{c:GOLD,tip:[.1,.1]});for(const x of [-w/2,w/2])lid.sheet(10,1,(u,v)=>{const a=u*Math.PI;return[x,Math.sin(a)*.34*v,Math.cos(a)*d*.5*v+d*.5];},{c:DARKW});
  o.add(lid,[0,h,-d/2],0,1,-1.05);s.add(o,[f.x,floor(f.x,f.z)-.06,f.z],.55,1.1,.05,.06);}
 if(lid)s.add(valve(1),[clam.x,floor(clam.x,clam.z)+.44,clam.z],2.6,1.15,-.8);}
/** Everything that stands still, in one model. `y` = the floor under each. */
export function findsShape(floor:(x:number,z:number)=>number){const at=here,s=new Shape();chestAndClam(s,floor,at('clam'),at('hidden-ball'));/* the buoy that marks the reef on the island */buoy(s,0,0,floor);
 {const f=at('relic'),o=new Shape(),w=.95;for(const [x,y,z,a,b,c] of [[0,.06,0,w,.12,w],[0,.26,w/2,w,.20,.08],[0,.52,w/2,w,.16,.08],[0,.26,-w/2,w,.20,.08],[0,.52,-w/2,w,.16,.08],[w/2,.26,0,.08,.20,w],[w/2,.52,0,.08,.16,w],[-w/2,.26,0,.08,.20,w],[-w/2,.52,0,.08,.16,w]] as const)o.box([x,y,z],[a,b,c],{c:WOOD,ao:[.7,1],tip:[0,.1]});for(const x of [-1,1])for(const z of [-1,1])o.box([x*w/2,.31,z*w/2],[.12,.66,.12],{c:GOLD,ao:[.7,1]});o.box([0,.30,0],[w-.08,.03,w-.08],{c:rgb('#e9d08a')});s.add(o,RELIC(floor),.5,1,.04,-.05);}
 return s;}
/** The relic's crate stands on the bow's lee side, on the sand, in plain sight (the bow itself is solid). */
export const RELIC_AT={x:5.0,z:-7.4} as const;
const RELIC=(floor:(x:number,z:number)=>number):V3=>[RELIC_AT.x,floor(RELIC_AT.x,RELIC_AT.z)-.05,RELIC_AT.z];
/** The balls that belong to them (balls.ts draws them): the final's two, one in the crate and one beside it; the stitched one in the chest. */
export function findBalls(floor:(x:number,z:number)=>number){const h=here('hidden-ball'),r=RELIC(floor);return[{x:r[0]-.12,y:r[1]+.60,z:r[2]+.06,r:.27,look:-1},{x:r[0]+.85,y:r[1]+.26,z:r[2]+.45,r:.26,look:-1},{x:h.x,y:floor(h.x,h.z)+.66,z:h.z,r:.25,look:-.5}];}
export const clamAt=(floor:(x:number,z:number)=>number)=>{const f=here('clam');return{x:f.x,y:floor(f.x,f.z)+.44,z:f.z,yaw:2.6,s:1.15};};
