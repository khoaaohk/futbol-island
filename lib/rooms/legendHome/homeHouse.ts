import * as T from 'three';
import {HATCH,HOME,WELL,LOFT,STAIR,STAIR_HOLE,SEAT,LADDER,LADDER_HOLE,OPENINGS,roofY,stairY,type Opening} from './homeLayout';
import type {Hour} from './homeArt';
import {SUN_LOCAL,sunHeight} from './homeSun';
import {LAMP,type Group,type Kit,type Lamp,type V3} from './homeKit';
/** Nando's home: the house itself (planks, posts, thatch, stair, ladder, rails) and its light. Colours: one house with lib/town/stilt (weathered planks, straw, faded sea paint). */
export const TONE={plank:'#e2d2b4',plank2:'#c8b497',floor:'#e0c8a2',post:'#a98d6e',dark:'#5f4636',straw:'#e0be76',straw2:'#c79c56',bamboo:'#d3ab6b',teal:'#3f9f98',coral:'#d8614a',cream:'#f0e2c2',navy:'#23407c',gold:'#e9b93e',iron:'#4c5560',rope:'#cdb58a',brass:'#d8a53e',leaf:'#5a9548',white:'#f7f4ea'} as const;

/** The room's lamps (they glow after dark). */
export const LAMPS:readonly Lamp[]=[{at:[3.2,2.2,1.6],r:5,k:.95},{at:[-3.1,2.1,2],r:4.2,k:.85},{at:[-4.7,1.9,-3],r:3,k:.55},{at:[-3.4,5.1,2.9],r:4.6,k:.8},{at:[3.3,5.1,2.9],r:4.4,k:.85},{at:[-4.6,5.05,-2.4],r:3.6,k:.55},{at:[1.25,7.45,4.1],r:3,k:.6}];
/** Lanterns out on the walk's posts and by the hammock: their light on the boards is baked like the others'. */
export const WALK_LAMPS:readonly Lamp[]=[{at:[-4.95,1.08,-6.52],r:2.6,k:.75},{at:[-1.65,1.08,-6.52],r:2.6,k:.75},{at:[3.82,1.8,-4.5],r:2.8,k:.7}];
/** The fire in the stove: it lights the kitchen corner. */
export const STOVE:Lamp={at:[-4.7,1.35,3.85],r:2.7,k:.5};
export const HANG_LAMPS:readonly Lamp[]=[...LAMPS,...WALK_LAMPS,STOVE];
const {hw:HW,hd:HD,floors:F}=HOME,PI=Math.PI;
/** The slim post that carries the gallery by the stair, out of the view to the sea. */
export const POSTS=[[3.95,2.6]] as const;
const UP:readonly V3[]=[[0,1,0]],BOTH:readonly V3[]=[[0,1,0],[0,-1,0]];
/** `own`: the room brings its own walk, rope posts, washing line and balcony (the lab). Behind the real room stands the house's own surroundings, 'stilt-around' of lib/town/stilt (porch, stairs, walk, awning, boats, balcony): those are shown, never both. */
export function* buildHouse(k:Kit,hour:Hour,own=true):Generator<void,void,void>{
 const R=k.R;
 // ---- ground floor: boards along x with narrow gaps (the sea glints through), cut round the hatch
 k.in('g0');
 // a dark sub-floor: between the boards one sees shade, not the bright sea (only the glass in the floor lets one look down)
 {const dark=(x0:number,x1:number,z0:number,z1:number,y:number)=>k.box(x1-x0,.01,z1-z0,'#4a3428',{x:(x0+x1)/2,y,z:(z0+z1)/2},{keep:UP,seg:2});/* a hand's breadth further than the walls: no line of sea along their foot */dark(-HW-.14,HATCH.x0,-HD,HD+.14,-.075);dark(HATCH.x1,HW+.14,-HD,HD+.14,-.075);dark(HATCH.x0,HATCH.x1,-HD,HATCH.z0,-.075);dark(HATCH.x0,HATCH.x1,HATCH.z1,HD,-.075);if(own){dark(-6.75,1.65,-HD-1.95,-HD-.2,-.14);dark(-HW-1.75,-HW-.2,-4.7,4.7,-.14);}}
 for(let z=-HD+.13;z<HD;z+=.262){let x:number=-HW;const cut=z>HATCH.z0&&z<HATCH.z1;while(x<HW-.05){if(cut&&x>=HATCH.x0-.01&&x<HATCH.x1){x=HATCH.x1;continue;}let e:number=Math.min(HW,x+1.7+R()*1.9);if(HW-e<.6)e=HW;if(cut&&x<HATCH.x0&&e>HATCH.x0)e=HATCH.x0;k.board(e-x-.012,.06,.246,Math.abs(z+.75)<.75&&x<3||Math.abs((x+e)/2-1.9)<1.1&&z<0?'#efdfc3':TONE.floor,{x:(x+e)/2,y:-.03+(R()-.5)*.006,z},{vary:.26,keep:UP});x=e;}}
 const hx=(HATCH.x0+HATCH.x1)/2,hz=(HATCH.z0+HATCH.z1)/2,hw=HATCH.x1-HATCH.x0,hd=HATCH.z1-HATCH.z0;
 for(const s of [-1,1]){k.board(hw+.24,.1,.12,TONE.post,{x:hx,y:-.015,z:hz+s*(hd/2+.04)});k.board(.12,.1,hd+.1,TONE.post,{x:hx+s*(hw/2+.04),y:-.015,z:hz});}for(const q of [-1,1])k.board(.05,.05,hd,TONE.post,{x:hx+q*hw/6,y:-.01,z:hz});
 for(const s of [-1,1])for(const t of [-1,1])k.cyl(.022,.022,.02,6,TONE.brass,{x:hx+s*(hw/2+.04),y:.045,z:hz+t*(hd/2+.04)});
 // the walkway outside the open side and at the front door, its posts and rope
 if(own){for(let i=0;i<7;i++)k.board(8.4,.06,.24,TONE.plank2,{x:-2.55,y:-.1,z:-HD-.36-i*.262},{vary:.3,seg:4,keep:UP});for(let i=0;i<6;i++)k.board(.24,.06,9.4,TONE.plank2,{x:-HW-.36-i*.262,y:-.1,z:0},{vary:.3,seg:3,keep:UP});
 for(let x=-6.6;x<1.7;x+=1.65){k.cyl(.065,.075,1.05,7,TONE.post,{x,y:.36,z:-HD-2.02},{band:'wood1'});if(x<1)k.tube([[x,.74,-HD-2.02],[x+.82,.62,-HD-2.02],[x+1.65,.74,-HD-2.02]],.022,TONE.rope,{n:5,k:4});}}
 yield;
 // ---- walls: boards between posts, cut at the openings
 const wall=(id:'n'|'s'|'e'|'w')=>{k.in(id);const gable=id==='n'||id==='s',half=gable?HW:HD,ops=OPENINGS.filter(o=>o.wall===id&&o.kind!=='round'),top=gable?HOME.ridge:HOME.eave,off=(gable?HD:HW)+.05,sg=id==='n'||id==='w'?-1:1;
  const put=(a:number,y:number,w:number,h:number,d:number,hex:string)=>gable?k.board(w,h,d,hex,{x:a,y,z:sg*off,rz:(R()-.5)*.006},{vary:.24,keep:[[0,0,-sg]]}):k.board(d,h,w,hex,{x:sg*off,y,z:a,rx:(R()-.5)*.006},{vary:.24,keep:[[-sg,0,0]]});
  /* dark wood behind the boards: their joints are dark, no light shines through */const rear=(a:number,b:number,y0:number,y1:number)=>{const w=b-a,c=(a+b)/2,y=(y0+y1)/2;k.box(gable?w:.01,y1-y0,gable?.01:w,'#4a3428',gable?{x:c,y,z:sg*(off+.045)}:{x:sg*(off+.045),y,z:c},{seg:1,keep:gable?[[0,0,-sg]]:[[-sg,0,0]]});},run=new Map<string,[number,number,number,number]>();
  for(let y=.12;y<top;y+=.236){const lim=gable&&y>HOME.eave?Math.min(half,(HOME.ridge-y)/(HOME.ridge-HOME.eave)*HW+.1):half;let spans:[number,number][]=[[-lim,lim]];
   for(const o of ops)if(y>o.y0+.02&&y<o.y1-.02)spans=spans.flatMap(([a,b]):[number,number][]=>b<=o.a||a>=o.b?[[a,b]]:([[a,o.a],[o.b,b]] as [number,number][]).filter(([p,q])=>q-p>.04));
   if(id==='s'&&y>6.61&&y<7.91){/* wide enough for the whole row of boards: no corner stands in the window */const r=Math.sqrt(Math.max(0,.281-Math.max(0,Math.abs(y-7.26)-.118)**2));if(r>.05)spans=spans.flatMap(([a,b]):[number,number][]=>a<.1&&b>.1?[[a,.1-r],[.1+r,b]]:[[a,b]]);}
   for(const [a,b] of spans){const q=a.toFixed(3)+b.toFixed(3),r=run.get(q);if(r&&y-.118-r[3]<.01)r[3]=y+.118;else{if(r)rear(...r);run.set(q,[a,b,y-.118,y+.118]);}}
   // paint: natural below, a faded sea-blue at the foot of two walls, cream on the gallery so the pictures stand out
   const hex=y>3.12&&y<5.3&&id!=='n'?(id==='s'?'#f3e9cf':'#e6e0c8'):y<1.05&&(id==='w'||id==='s')?'#93c4b8':y<3?TONE.plank:TONE.plank2;
   for(const [a,b] of spans){let x=a;while(x<b-.01){let e=Math.min(b,x+1.8+R()*1.7);if(b-e<.5)e=b;const q=y>1.05&&y<5.3?R():1;put((x+e)/2,y,e-x-.002,.2362,.07,q<.07?'#a9cfc4':q<.12?'#edc98a':q<.15?'#e3a288':hex);x=e;}}}
  for(const r of run.values())rear(...r);
  // posts, a beam at each floor
  const posts=gable?(id==='n'?[-HW+.08,-2.75,HW-.07]:[-HW+.08,-3.95,3.98,HW-.08]):id==='e'?[-.03,1.42,HD-.08]:[-HD+.08,-1.45,.22,HD-.08],pin=off-.13;
  for(const a of posts){if(ops.some(o=>o.kind==='open'&&a>o.a&&a<o.b))continue;const h=id==='s'&&Math.abs(a)<HW-.2?roofY(a)-.1:HOME.eave,sea=id==='n'||id==='e';k.cyl(sea?.062:.085,sea?.075:.1,h,8,TONE.post,gable?{x:a,y:h/2,z:sg*pin}:{x:sg*pin,y:h/2,z:a},{band:'wood2',vary:.2});}
  for(const y of [2.82,5.2]){const lo=y<3,a0=id==='e'&&lo?-.03:gable?-HW:-HD,a1=id==='n'&&lo?-2.7:gable?HW:HD;if(gable)k.board(a1-a0,.16,.14,TONE.post,{x:(a0+a1)/2,y,z:sg*(off-.1)});else k.board(.14,.16,a1-a0,TONE.post,{y,x:sg*(off-.1),z:(a0+a1)/2});}
  // frames, sills, a cross in the windows
  for(const o of ops){if(o.kind==='gable')continue;const w=o.b-o.a,h=o.y1-o.y0,c=(o.a+o.b)/2,fr=o.kind==='door'?TONE.coral:TONE.teal,ins=off-.03;const bar=(a:number,y:number,bw:number,bh:number,d=.17)=>{if(gable)k.board(bw,bh,d,fr,{x:a,y,z:sg*ins},{vary:.12});else k.board(d,bh,bw,fr,{x:sg*ins,y,z:a},{vary:.12});};
   if(o.kind==='open'){bar(c,o.y1+.03,w+.1,.09,.18);
    // the blind, rolled up under the lintel, its cords; the low rope on short posts (none at the place to sit)
    const roll=gable?{x:c,y:o.y1-.12,z:sg*(ins-.02),rz:PI/2}:{x:sg*(ins-.02),y:o.y1-.12,z:c,rx:PI/2};k.cyl(.075,.075,w-.24,8,TONE.bamboo,roll,{band:'thatch',seg:4});
    for(let q=o.a+.5;q<o.b-.2;q+=1.5){const p=gable?{x:q,y:o.y1-.12,z:sg*(ins-.02),rz:PI/2}:{x:sg*(ins-.02),y:o.y1-.12,z:q,rx:PI/2};k.cyl(.083,.083,.05,8,TONE.coral,p,{band:'rope',open:true});}
    const free=(v:number)=>id!=='n'||Math.abs(v-SEAT.x)>1,at=(v:number,y:number):V3=>gable?[v,y,sg*ins]:[sg*ins,y,v],n=Math.max(1,Math.round(w/1.15));let last:number|null=null;
    for(let i=0;i<=n;i++){const v=Math.min(o.b-.08,Math.max(o.a+.08,o.a+w*i/n));if(!free(v)){last=null;continue;}const [x,y,z]=at(v,.23);k.cyl(.035,.042,.48,6,TONE.post,{x,y,z},{band:'wood3',seg:1});if(last!==null)k.tube([at(last,.42),at((last+v)/2,.35),at(v,.42)],.018,TONE.rope,{n:5,k:4});last=v;}
    continue;}
   bar(c,o.y1+.04,w+.2,.1);for(const s of [-1,1])bar(c+s*(w/2+.02),(o.y0+o.y1)/2,.09,h);
   if(o.kind==='window'){bar(c,o.y0-.03,w+.26,.09,.3);bar(c,(o.y0+o.y1)/2,.045,h,.06);bar(c,o.y0+h*.62,w,.045,.06);
    if(gable&&o.y0<3)for(const s of [-1,1])if(own)for(let i=0;i<5;i++)k.board(.07,.03,.3,fr,{x:c+s*(w/2+.07),y:o.y0+.15+i*(h-.2)/4,z:sg*(off+.2)});}
  }};
 wall('n');yield;wall('s');
 // the round window in the loft
 k.geo(new T.RingGeometry(.53,.8,24,1),TONE.plank2,{x:.1,y:7.26,z:HD+.008,ry:PI},{band:'wood2'});k.geo(new T.TorusGeometry(.57,.06,6,22),TONE.teal,{x:.1,y:7.26,z:HD+.01});k.box(1.08,.035,.05,TONE.teal,{x:.1,y:7.26,z:HD+.02});k.box(.035,1.08,.05,TONE.teal,{x:.1,y:7.26,z:HD+.02});
 yield;wall('e');wall('w');yield;
 // ---- the upper floors: boards on joists, round the well
 const deck=(g:Group,y:number,x0:number,x1:number,z0:number,z1:number)=>{k.in(g);for(let x=x0+.13;x<x1;x+=.262){let z=z0;while(z<z1-.05){let e=Math.min(z1,z+1.8+R()*1.6);if(z1-e<.6)e=z1;k.board(.25,.05,e-z-.01,TONE.floor,{x,y:y-.025,z:(z+e)/2},{vary:.24,keep:BOTH});z=e;}}};
 const U=F[1],LO=F[2];
 const SH=STAIR_HOLE;deck('g1',U,-HW,WELL.minX,-HD,HD);deck('g1',U,WELL.minX,SH.minX,WELL.maxZ,HD);deck('g1',U,SH.minX,HW,SH.maxZ,HD);
 k.in('g1');
 for(let z=-4.1;z<4.4;z+=.92){const x1=z<WELL.maxZ?WELL.minX:z<SH.maxZ?SH.minX:HW;k.board(x1+HW,.13,.1,TONE.post,{x:(x1-HW)/2,y:U-.115,z});}
 k.board(SH.minX-WELL.minX,.22,.09,TONE.post,{x:(WELL.minX+SH.minX)/2,y:U-.09,z:WELL.maxZ+.02});k.board(.09,.22,SH.maxZ-SH.minZ,TONE.post,{x:SH.minX-.02,y:U-.09,z:(SH.minZ+SH.maxZ)/2});k.board(HW-SH.minX,.22,.09,TONE.post,{x:(SH.minX+HW)/2,y:U-.09,z:SH.maxZ+.02});k.board(.09,.22,WELL.maxZ-WELL.minZ,TONE.post,{x:WELL.minX-.02,y:U-.09,z:(WELL.minZ+WELL.maxZ)/2});
 // round posts carry the gallery
 for(const [x,z] of POSTS)k.cyl(.075,.09,U-.15,9,TONE.post,{x,y:(U-.15)/2,z},{band:'wood2',low:TONE.dark});
 // rails: posts, a worn hand rail, two ropes
 const rail=(g:Group,y:number,a:[number,number],b:[number,number])=>{k.in(g);const L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(L/1.05)),ry=Math.atan2(-(b[1]-a[1]),b[0]-a[0]);k.board(L+.08,.065,.1,TONE.bamboo,{x:(a[0]+b[0])/2,y:y+.98,z:(a[1]+b[1])/2,ry},{vary:.1});
  for(let i=0;i<=n;i++){const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n;k.cyl(.036,.042,.98,6,TONE.post,{x,y:y+.49,z},{band:'wood3',open:true});if(i<n)for(const h of [.35,.66]){const x2=a[0]+(b[0]-a[0])*(i+1)/n,z2=a[1]+(b[1]-a[1])*(i+1)/n;k.tube([[x,y+h,z],[(x+x2)/2,y+h-.05,(z+z2)/2],[x2,y+h,z2]],.016,TONE.rope,{n:4,k:4});}}};
 rail('g1',U,[WELL.minX-.04,WELL.minZ+.12],[WELL.minX-.04,WELL.maxZ]);rail('g1',U,[WELL.minX,WELL.maxZ+.04],[SH.minX-.04,WELL.maxZ+.04]);rail('g1',U,[SH.minX-.04,WELL.maxZ+.04],[SH.minX-.04,SH.maxZ]);
 // the arm over the hall hangs in the corner: a strut from the front wall
 k.in('g1');k.cyl(.05,.055,1.75,7,TONE.post,{x:-3.25,y:U-.72,z:1.1,rz:-Math.PI*.28},{band:'wood2'});
 // the washing line over the walk
 if(own){k.in('n');for(const x of [-5.62,-2.9])k.cyl(.035,.045,2.75,6,TONE.post,{x,y:1.24,z:-5.7},{band:'wood1'});k.tube([[-5.62,2.6,-5.7],[-4.25,2.5,-5.7],[-2.9,2.6,-5.7]],.01,TONE.rope,{n:8,k:3});for(const x of [-5.32,-4.84,-4.34,-3.9,-3.58,-3.26])k.box(.02,.07,.03,TONE.bamboo,{x,y:2.53,z:-5.7});}
 yield;
 // ---- the loft and its ladder
 {const H=LADDER_HOLE;deck('g1',LO,LOFT.minX,H.minX,LOFT.minZ,LOFT.maxZ);deck('g1',LO,H.minX,H.maxX,H.maxZ,LOFT.maxZ);deck('g1',LO,H.maxX,LOFT.maxX,LOFT.minZ,LOFT.maxZ);k.in('g1');for(const z of [3.35,4.36])k.board(LOFT.maxX-LOFT.minX+1.3,.15,.12,TONE.post,{y:LO-.13,z});
  /* the front beam ends at the ladder's notch; boards frame it */const e=LOFT.maxX+.65,q=LOFT.minZ+.06;for(const [a,b] of [[-e,H.minX],[H.maxX,e]])k.board(b-a,.15,.12,TONE.post,{x:(a+b)/2,y:LO-.13,z:q});for(const x of [H.minX,H.maxX])k.board(.07,.2,H.maxZ-H.minZ+.06,TONE.post,{x,y:LO-.09,z:(H.minZ+H.maxZ)/2});k.board(H.maxX-H.minX+.07,.2,.07,TONE.post,{x:LADDER.x,y:LO-.09,z:H.maxZ});}for(const s of [-1,1])k.cyl(.075,.085,LO-U,8,TONE.post,{x:s*LOFT.maxX,y:(LO+U)/2,z:LOFT.minZ+.06},{band:'wood2'});
 rail('g1',LO,[LOFT.minX,LOFT.minZ+.05],[LADDER.x-.42,LOFT.minZ+.05]);rail('g1',LO,[LADDER.x+.42,LOFT.minZ+.05],[LOFT.maxX,LOFT.minZ+.05]);rail('g1',LO,[LADDER_HOLE.minX-.02,LOFT.minZ+.05],[LADDER_HOLE.minX-.02,LADDER_HOLE.maxZ]);
 k.in('g1');{const run=LADDER.top-LADDER.foot,h=LO-U+.95,a=Math.atan2(run,LO-U),len=h/Math.cos(a);for(const s of [-1,1])k.board(.07,len,.06,TONE.bamboo,{x:LADDER.x+s*.27,y:U+h/2,z:LADDER.foot+run*h/(LO-U)/2,rx:a},{vary:.1});for(let y=.28;y<LO-U-.05;y+=.29)k.cyl(.024,.024,.56,6,TONE.bamboo,{x:LADDER.x,y:U+y,z:LADDER.foot+run*y/(LO-U),rz:Math.PI/2},{band:'wood3'});}
 // ---- the stair: open treads on two strings, a hand rail on the well's side
 k.in('g0');{const n=14,dz=(STAIR.z1-STAIR.z0)/n,L=Math.hypot(STAIR.z1-STAIR.z0,U),a=-Math.atan2(U,STAIR.z1-STAIR.z0),mid=(STAIR.z0+STAIR.z1)/2;
  for(let i=0;i<n;i++){const z=STAIR.z0+(i+.5)*dz;k.board(1.2,.055,dz+.05,i%2?TONE.floor:TONE.plank,{x:STAIR.x,y:stairY(z)-.03,z},{vary:.2});}
  for(const s of [-1,1])k.board(.07,.24,L+.1,TONE.post,{x:STAIR.x+s*.6,y:U/2-.14,z:mid,rx:a});
  k.board(.07,.06,L,TONE.bamboo,{x:STAIR.x-.6,y:U/2+.93,z:mid,rx:a});for(let i=0;i<=5;i++){const z=STAIR.z0+i*(STAIR.z1-STAIR.z0)/5;k.cyl(.034,.04,.96,6,TONE.post,{x:STAIR.x-.6,y:stairY(z)+.44,z},{band:'wood3',open:true});}}
 yield;
 // ---- the roof: rows of straw, bamboo, round rafters, lashings, a ragged edge
 k.in('roof');const run=Math.hypot(HW+.75,(HOME.ridge-HOME.eave)*(HW+.75)/HW),tilt=Math.atan2(HOME.ridge-HOME.eave,HW),rows=9;
 const straws=(pos:number[],vary:number)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();k.geo(g,TONE.straw,{},{vary});};
 for(const s of [-1,1]){for(let i=0;i<rows;i++){const t=(i+.5)/rows,x=s*(HW+.75)*(1-t),y=roofY(x)+.1;
   // a strip across the slope, its face turned down into the room
   const a=run/rows*.68,ux=-s*Math.cos(tilt),uy=Math.sin(tilt),P:number[]=[],U2:number[]=[];const n=20,zz=(j:number)=>-5.6+11.2*j/n;for(let j=0;j<n;j++){const q=(z:number,e:number):V3=>[x+ux*a*e,y+uy*a*e+(e<0?-.05:.03),z];const c=[q(zz(j),-1),q(zz(j+1),-1),q(zz(j+1),1),q(zz(j),1)],w=[[j*.33,0],[j*.33+.33,0],[j*.33+.33,1],[j*.33,1]];for(const m of s>0?[0,1,2,0,2,3]:[0,2,1,0,3,2]){P.push(...c[m]);U2.push(w[m][0],w[m][1]*.98+.01);}}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U2,2));g.computeVertexNormals();k.geo(g,i%2?TONE.straw:TONE.straw2,{},{band:'thatch',vary:.16});
   const lx=s*((HW+.75)*(1-i/rows)-.02),ly=roofY(lx)+.08,pos:number[]=[];for(let z=-5.6;z<5.6;z+=.15){const w=.06+R()*.09,l=.08+R()*.17;pos.push(lx,ly,z,lx,ly,z+w,lx-s*l*.3,ly-l,z+w*.5+(R()-.5)*.08);}straws(pos,.2);}
  for(const t of [.06,.27,.48,.69,.88]){const x=s*HW*(1-t);k.cyl(.045,.05,11,7,TONE.bamboo,{x,y:roofY(x)-.02,z:0,rx:Math.PI/2},{band:'wood3',seg:4,vary:.15});}
  for(let z=-4.4;z<4.5;z+=1.46){const L=Math.hypot(HW,HOME.ridge-HOME.eave);k.cyl(.062,.075,L,6,TONE.post,{x:s*HW/2,y:(HOME.ridge+HOME.eave)/2-.11,z,rz:s*(Math.PI/2-tilt)},{band:'wood2',vary:.2,seg:3});for(const t of [.27,.48,.69]){const x=s*HW*(1-t);k.cyl(.085,.085,.09,6,TONE.rope,{x,y:roofY(x)-.1,z,rz:s*(Math.PI/2-tilt)},{band:'rope',open:true});}}}
 k.cyl(.1,.1,11,8,TONE.post,{y:HOME.ridge-.2,rx:Math.PI/2},{band:'wood2',seg:7});for(const z of [1.44])k.cyl(.09,.1,HW*2,8,TONE.post,{y:HOME.eave+.1,z,rz:Math.PI/2},{band:'wood2',seg:8});
 {const pos:number[]=[];for(let x=-HW-.7;x<HW+.7;x+=.07){const y=roofY(x)+.16,l=.18+R()*.32;pos.push(x,y,-HD-1,x+.09,y,-HD-1,x+.045+(R()-.5)*.1,y-l,-HD-1.04);}straws(pos,.1);}
 yield;
 // ---- the balcony outside the gallery's door
 if(own){k.in('n');for(let i=0;i<6;i++)k.board(3,.05,.25,TONE.plank2,{x:-4.1,y:U-.05,z:-HD-.2-i*.262});for(let x=-5.5;x<-2.6;x+=.97)k.cyl(.04,.045,.95,6,TONE.post,{x,y:U+.42,z:-HD-1.6},{band:'wood1'});k.board(3,.06,.09,TONE.bamboo,{x:-4.1,y:U+.9,z:-HD-1.6});for(const x of [-5.55,-2.6]){k.board(.09,.06,1.6,TONE.bamboo,{x,y:U+.9,z:-HD-.8});k.board(.05,.05,1.6,TONE.post,{x,y:U+.45,z:-HD-.8});}for(const h of [.3,.6])k.tube([[-5.5,U+h,-HD-1.6],[-4.1,U+h-.05,-HD-1.6],[-2.65,U+h,-HD-1.6]],.016,TONE.rope,{n:6,k:4});}
 // ---- low sun (or moonlight): the openings of the sea wall laid over the floors and the far wall
 const sun={el:sunHeight(hour),...hour==='sunset'?{hex:'#ff9a4a',k:.15}:hour==='day'?{hex:'#ffdc98',k:.062}/* .12 burned the boards out to white (Jan 1 2027) */:{hex:'#6f86d8',k:.05}};
 const dx=SUN_LOCAL.x/SUN_LOCAL.z,fall=Math.tan(sun.el*Math.PI/180)/Math.abs(SUN_LOCAL.z);
 const patch=(o:Opening,floor:number,strips:[number,number][],xm=9)=>{
  const X=(x:number,z:number)=>Math.min(lim,xm,Math.max(-lim,x+(z+HD)*dx)),lim=floor>4?LOFT.maxX-.06:HW-.06,zAt=(y:number)=>-HD+Math.max(0,y-floor)/fall;
  for(const [s0,s1] of strips){const z0=Math.max(s0,zAt(o.y0)),z1=Math.min(s1,zAt(o.y1));if(z1-z0<.15)continue;
   // laid in rows, so that it stays off the glass in the floor: one looks down into the water there, not onto a sheet of light
   const n=Math.ceil((z1-z0)/.5);for(let i=0;i<n;i++){const p=z0+(z1-z0)*i/n,q=z0+(z1-z0)*(i+1)/n,a0=X(o.a,p),b0=X(o.b,p),a1=X(o.a,q),b1=X(o.b,q),cut=floor<1&&q>HATCH.z0-.1&&p<HATCH.z1+.1;
    for(const [l,r] of cut?[[-99,HATCH.x0-.1],[HATCH.x1+.1,99]]:[[-99,99]]){const A=Math.max(l,a0),B=Math.min(r,b0),C=Math.min(r,b1),D=Math.max(l,a1);if(B-A<.02&&C-D<.02)continue;const u=(x:number,e:number,f:number)=>(x-e)/Math.max(.01,f-e),y=floor+.02;
     k.beam([[A,y,p],[Math.max(A,B),y,p],[Math.max(D,C),y,q],[D,y,q]],sun.hex,sun.k,'softBox',[[u(A,a0,b0),(p-z0)/(z1-z0)],[u(Math.max(A,B),a0,b0),(p-z0)/(z1-z0)],[u(Math.max(D,C),a1,b1),(q-z0)/(z1-z0)],[u(D,a1,b1),(q-z0)/(z1-z0)]]);}}}
  const d=HD*2*fall,w0=Math.max(floor+.02,o.y0-d),w1=Math.min(floor<1?2.66:5.1,o.y1-d);if(w1-w0>.12&&floor<4)k.beam([[X(o.a,HD),w0,HD-.075],[X(o.b,HD),w0,HD-.075],[X(o.b,HD),w1,HD-.075],[X(o.a,HD),w1,HD-.075]],sun.hex,sun.k*1.15);};
 // after dark: a round pool of lamplight on the floor under every lantern and along the low cord, and on the wall behind the one by the net
 if(LAMP.on>0){const g=LAMP.on*1.55,pool=(x:number,y:number,z:number,r:number,q:number)=>k.beam([[x-r,y+.024,z-r],[x+r,y+.024,z-r],[x+r,y+.024,z+r],[x-r,y+.024,z+r]],'#ff9c46',q*g,'glow');
  for(const [x,z,r,q] of [[3.1,1.5,1.5,.30],[-3.1,2,1.5,.30],[-4.0,-2.7,1.3,.24],[.8,.6,1.9,.24],[-1.4,.4,1.7,.20],[3.9,-3.0,1.3,.18]] as const)pool(x,0,z,r,q);pool(-4,U,2.9,1.2,.28);pool(3.2,U,3.6,.85,.28);pool(1,LO,3.5,.8,.24);
  k.beam([[-HW+.02,.9,-4.2],[-HW+.02,.9,-1.7],[-HW+.02,3.0,-1.7],[-HW+.02,3.0,-4.2]],'#ff9c46',.22*g,'glow');k.beam([[4.6,1.2,HD-.09],[1.6,1.2,HD-.09],[1.6,3.0,HD-.09],[4.6,3.0,HD-.09]],'#ff9c46',.20*g,'glow');k.beam([[-1.8,1.1,HD-.09],[-4.4,1.1,HD-.09],[-4.4,2.9,HD-.09],[-1.8,2.9,HD-.09]],'#ff9c46',.20*g,'glow');}
 for(const o of OPENINGS)if(o.wall==='n'){if(o.y0<1){patch(o,0,[[-HD,HD]]);if(o.y1>4)patch(o,U,[[WELL.maxZ,HD]]);}else if(o.y0<6){patch(o,U,[[-HD,WELL.maxZ]],WELL.minX-.1);patch(o,U,[[WELL.maxZ,HD]]);}else patch(o,LO,[[LOFT.minZ,HD]]);}
}
