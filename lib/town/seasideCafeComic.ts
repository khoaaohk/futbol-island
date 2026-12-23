/**
 * Café by the Sea: the comic look's hero dressing (rollout stage 1, Nov 27 2026 night; owner target: an anime seaside café, "every
 * scene should look like a scene from an anime", "custom, not generic"). Only built with `?look=comic` (seasideCafeWorld.ts calls it);
 * the shipped look's café is untouched. Everything is comicProps.ts kits `put` into the chunk's paint batches: NO draw call, material
 * or light. The lettering joins the café's ONE signs atlas (its canvas grows from 512 to 1024 px tall under the comic look).
 * The café's own identity: warm timber, teal trim, orange and cream cloth; football woven in with our OWN invented signs: the
 * "Half-Time Hatch" serving window, a match-day menu (the food Malia teaches: seasideCafe.ts), half-time oranges, a Cay Cup poster.
 * Colliders: none added (the tables / chairs / rails keep theirs; the new pieces hug walls and rails).
 */
import * as T from 'three';
import {CAFE,CAFE_TABLES,CAFE_STEPS} from './seasideCafe';
import {KitBuilder,COMIC_PAINT as K,rnd,seedAt,bistroChair,roundTable,tableSetting,barStool,parasol,planter,edgeClump,railPost,signBracket,aFrame,A_FRAME_TILT,boardSigns,BOARD_SIGN,wallFrame,awning,lifebuoy,surfboard,crate,football,shelfRow,sandBits,bulb,type Kit,type PotKind} from './comicProps';

type Mesh=T.Mesh;
type Put=(g:T.BufferGeometry,c:string,x:number,y:number,z:number,p?:T.Group)=>Mesh;
export type ComicCafeTools={obstacles?:{x:number;z:number;w:number;d:number}[];put:Put;box:(w:number,h:number,d:number,c:string,x:number,y:number,z:number,p?:T.Group)=>Mesh;lit:(m:Mesh,w:number,warm?:boolean)=>Mesh};
/** Atlas regions (px) under the shipped 1024 x 512 block. */
export const CAFE_COMIC_ATLAS_H=1024;
export const CAFE_COMIC_REGIONS={hang:[0,512,256,256],boards:[256,512,256,255],menu:[512,512,256,352],poster:[768,512,256,352],hatch:[0,768,512,128]} as const;
export const CAFE_BOARD_LINES=['COLD WATER','ORANGES','SMOOTHIES','ICE LOLLIES','KICK-OFF 3 PM'] as const;
const BOARD_PAINTS=['#8fc7e3','#f6efe0','#9fd6c4','#f4b6c8','#f7c56b'] as const;
export const CAFE_COMIC={serve:{x:709.5,w:4.1,sill:1.02,h:1.43},boardsX:703,menu:{x:705.78,y:1.6,w:.8,h:1.1},buoy:{x:706.82,y:1.5},hang:{w:.72,h:.72},
 poster:{x:704.6,z:-86.2,yaw:-.5,w:.75,h:1.03},surf:{x:710.3,z:-87.74},hatchSign:{w:1.7,h:.42}} as const;

/** Tables, chairs, settings and parasols in place of the shipped slabs (same spots, same colliders). */
export function comicCafeFurniture(t:ComicCafeTools,place:(k:Kit,x:number,y:number,z:number,ry?:number,rx?:number)=>Mesh){const F=CAFE.floor;
 CAFE_TABLES.forEach((tb,i)=>{const s=seedAt(tb.x,tb.z);place(roundTable(s),tb.x,F,tb.z,i);place(tableSetting(s+3),tb.x,F+.757,tb.z,i*.7);
  for(let k=0;k<tb.chairs;k++){const a=k*Math.PI*2/tb.chairs+i*.6,cx=tb.x+Math.cos(a)*.74,cz=tb.z+Math.sin(a)*.74;place(bistroChair(s+k*17+1),cx,F,cz,Math.atan2(-Math.cos(a),-Math.sin(a))+(rnd(s,k)-.5)*.5);}
  if(i===1||i===3)place(parasol(s+5,i===1?1.5:1.3),tb.x+(i===1?0:.0),F,tb.z,i);});}

/** A railing run in the comic look: turned posts, the timber hand rail, two rope swags. */
export function comicRail(place:(k:Kit,x:number,y:number,z:number,ry?:number,rx?:number)=>Mesh,ax:number,az:number,bx:number,bz:number){const F=CAFE.floor,len=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.round(len/1.75)),b=new KitBuilder();
 for(let i=0;i<=n;i++){const x=ax+(bx-ax)*i/n,z=az+(bz-az)*i/n;b.kit(railPost(seedAt(x,z),.95),x-ax,0,z-az);
  if(i<n){const x2=ax+(bx-ax)*(i+1)/n,z2=az+(bz-az)*(i+1)/n;for(const [y,sag] of [[.62,.13],[.36,.1]] as const)b.rope([x-ax,y,z-az],[x2-ax,y,z2-az],sag,.016,K.rope,6);}}
 const horiz=Math.abs(bz-az)<.01;b.box(horiz?len+.1:.1,.05,horiz?.1:len+.1,K.wood,(bx-ax)/2,.9,(bz-az)/2).box(horiz?len+.1:.06,.02,horiz?.06:len+.1,K.woodL,(bx-ax)/2,.935,(bz-az)/2);
 place(b.done(),ax,F,az);}

/** Deck boards in three wood tones with staggered butt joints (in place of the plain joint lines). */
export function comicDeckBoards(place:(k:Kit,x:number,y:number,z:number,ry?:number,rx?:number)=>Mesh,d:{x:number;z:number;w:number;d:number}){const F=CAFE.floor,along=d.w>d.d,b=new KitBuilder(),tones=['#c99b67','#d4a873','#be8f5c','#cfa26c'],span=along?d.d:d.w,run=along?d.w:d.d,pw=.46;
 const n=Math.floor(span/pw),w=span/n;
 for(let i=0;i<n;i++){const o=-span/2+w*(i+.5),s=seedAt(d.x+o,d.z-o),c=tones[Math.floor(rnd(s,1)*4)];
  if(along)b.box(run-.02,.012,w-.025,c,0,0,o);else b.box(w-.025,.012,run-.02,c,o,0,0);
  for(let j=0;j<2;j++){const u=(rnd(s,2+j)-.5)*(run-1.5);if(along)b.box(.02,.013,w-.03,K.woodD,u,.001,o);else b.box(w-.03,.013,.02,K.woodD,o,.001,u);}}
 place(b.done(),d.x,F+.006,d.z);}

/** Everything else: the front wall (door, board signs, menu, lifebuoy, the Half-Time Hatch with its counter and stools), the east
 *  hatch, the hanging sign, planters, the poster A-frame, surfboard, crates, a ball, and the ground detail round the deck. */
export function dressCafeComic(t:ComicCafeTools,place:(k:Kit,x:number,y:number,z:number,ry?:number,rx?:number)=>Mesh){
 const {box,lit}=t,C=CAFE,F=C.floor,x0=C.x-C.w/2,x1=C.x+C.w/2,zf=C.front,S=CAFE_COMIC;
 // ---- wall boards: vertical grooves on the timber walls (front and sea side), a skirting board
 {const b=new KitBuilder();for(let x=.42;x<C.w-.2;x+=.42)b.box(.014,C.wallH-.2,.012,'#a06f43',x,C.wallH/2,0);b.box(C.w,.2,.03,'#96683f',C.w/2,.26,.005);place(b.done(),x0,F,zf+.004);}
 {const b=new KitBuilder();for(let z=.42;z<C.d-.2;z+=.42)b.box(.012,C.wallH-.2,.014,'#a06f43',0,C.wallH/2,-z);b.box(.03,.2,C.d,'#96683f',.005,.26,-C.d/2);place(b.done(),x1+.004,F,zf);}
 // ---- the door: a panelled teal door with a four-pane light, cream frame, brass handle, a mat
 {const b=new KitBuilder(),w=1.2,h=2.2;b.box(w,h,.05,K.teal,0,h/2,.03);for(const x of [-.27,.27])b.box(.4,.62,.02,K.tealD,x,.5,.06).box(.3,.5,.02,K.teal,x,.5,.066);
  for(const [x,y] of [[-.27,1.38],[.27,1.38],[-.27,1.86],[.27,1.86]])b.box(.4,.38,.02,K.tealD,x,y,.06);
  b.box(w+.26,.14,.1,K.cream,0,h+.07,.05).box(.13,h,.1,K.cream,-w/2-.065,h/2,.05).box(.13,h,.1,K.cream,w/2+.065,h/2,.05).box(.05,.14,.06,K.yellow,w/2-.13,1.05,.1).box(w+.5,.02,.6,'#b98a5a',0,.012,.42).box(w+.3,.022,.44,K.orange,0,.014,.42);
  place(b.done(),C.door.x,F,zf);
  for(const [x,y] of [[-.27,1.38],[.27,1.38],[-.27,1.86],[.27,1.86]])lit(box(.32,.3,.02,'#9cc8d8',C.door.x+x,F+y,zf+.078),.9,true);}
 // ---- stacked board signs by the door, the match-day menu, a lifebuoy
 place(boardSigns(seedAt(S.boardsX,zf),BOARD_PAINTS),S.boardsX,F+2.32,zf+.05);
 place(wallFrame(S.menu.w,S.menu.h),S.menu.x,F+S.menu.y,zf+.03);
 place(lifebuoy(seedAt(S.buoy.x,zf)),S.buoy.x,F+S.buoy.y,zf);
 // ---- the Half-Time Hatch: a wide serving window (warm interior, shelves of jars, pendant lamp, coffee machine), a timber counter
 // on brackets, a pastry stand, stools
 {const W=S.serve.w,H=S.serve.h,sx=S.serve.x,sy=F+S.serve.sill;
  lit(box(W,H,.02,'#f0dcae',sx,sy+H/2,zf+.012),.85,true);
  const b=new KitBuilder();b.box(W,.3,.012,'#cdb083',0,H-.15,.025).box(W+.26,.13,.12,K.teal,0,H+.065,.06).box(.13,H,.12,K.teal,-W/2-.065,H/2,.06).box(.13,H,.12,K.teal,W/2+.065,H/2,.06).box(.07,H,.08,K.teal,-.72,H/2,.05);
  for(const y of [.5,.92]){b.box(2.55,.035,.15,K.woodL,.68,y,.1).kit(shelfRow(seedAt(sx,y*10),2.4),.68,y+.018,.11);for(const x of [-.5,1.9])b.beam([x,y-.14,.03],[x,y-.02,.15],.02,.02,K.woodD);}
  // left bay: coffee machine, cups, a pendant lamp
  b.box(.56,.36,.16,K.metal,-1.45,.2,.1).box(.6,.05,.18,K.ink,-1.45,.4,.1).box(.12,.1,.05,K.ink,-1.6,.14,.19).box(.12,.1,.05,K.ink,-1.3,.14,.19).cyl(.05,.05,.12,K.orange,-1.45,.49,.1,7);
  for(let i=0;i<4;i++)b.cyl(.04,.03,.06,i%2?K.white:K.sea,-1.95+i*.1,.05+(i%2)*.0,.09,7);
  b.beam([-1.2,H,.2],[-1.2,H-.3,.2],.012,.012,K.ink).add(new T.ConeGeometry(.15,.11,8,1,true),K.orange,-1.2,H-.33,.2).add(new T.ConeGeometry(.15,.11,8,1,true),K.cream,-1.2,H-.33,.2,0,0,0,true).add(new T.OctahedronGeometry(.045,1),'#fff1c4',-1.2,H-.39,.2);
  // counter and brackets
  b.box(W+.34,.06,.56,K.woodL,0,-.03,.28).box(W+.34,.035,.025,K.wood,0,-.05,.565);for(const x of [-1.8,0,1.8])b.beam([x,-.5,.02],[x,-.07,.44],.035,.05,K.woodD).box(.05,.52,.03,K.woodD,x,-.3,.02);
  // pastry stand, cups, a planter, a ball
  {const px=-.15,pz=.3;b.box(.66,.03,.34,K.cream,px,.015,pz).box(.62,.015,.3,K.white,px,.17,pz).box(.66,.025,.34,K.teal,px,.33,pz);for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])b.box(.018,.32,.018,K.white,px+x*.31,.17,pz+z*.15);
   for(let i=0;i<5;i++){const c=['#c98a4b','#f4b6c8','#f6d98a','#b9764a','#f6efe0'][i];b.add(new T.IcosahedronGeometry(.05,0).scale(1.1,.6,1),c,px-.22+i*.11,.06,pz+(i%2?.05:-.05)).add(new T.IcosahedronGeometry(.045,0).scale(1,.6,1),['#f6d98a','#c98a4b','#f4b6c8','#f6efe0','#b9764a'][i],px-.22+i*.11,.205,pz+(i%2?-.04:.04));}}
  b.kit(planter(seedAt(sx+1.7,zf),{pot:'bucket',plant:'flowers',scale:.55}),1.72,0,.3).kit(football(.085),-1.78,.085,.32,.6);
  for(let i=0;i<3;i++)b.cyl(.04,.032,.1,i===1?K.orange:K.white,.72+i*.02,.05+i*.035,.36,7);b.cyl(.045,.04,.12,K.glass,1.05,.06,.3,7);for(let i=0;i<3;i++)b.beam([1.05,.1,.3],[1.03+i*.025,.24,.3+(i-1)*.02],.008,.008,[K.red,K.yellow,K.teal][i]);
  place(b.done(),sx,sy,zf);
  [707.95,709.2,710.35,711.25].forEach((x,i)=>place(barStool(seedAt(x,zf)+i),x,F,zf+.82+(i%2)*.06,i*.8));t.obstacles?.push({x:709.6,z:zf+.85,w:3.7,d:.4});}
 // ---- sea-side hatch: a little striped awning, shelf of jars, name board frame, two stools, a crate of half-time oranges
 {const z=-99.5;place(awning(2,.95,.38,6,K.teal,K.cream),x1+.03,F+2.12,z,Math.PI/2);
  const b=new KitBuilder();b.box(1.5,.03,.1,K.woodL,0,0,.06).kit(shelfRow(seedAt(x1,z),1.4),0,.016,.06);place(b.done(),x1+.04,F+1.42,z,Math.PI/2);
  place(barStool(seedAt(x1,z+1)),x1+.78,F,z-.55,.4);place(barStool(seedAt(x1,z-1)),x1+.8,F,z+.5,1.2);t.obstacles?.push({x:x1+.79,z,w:.4,d:1.4});
  place(crate(seedAt(x1,z+3),'oranges'),x1+.42,F,z+1.75,.2);}
 // ---- the hanging sign on the sea-side corner
 {const b=new KitBuilder();b.kit(signBracket(S.hang.w,S.hang.h));place(b.done(),x1+.14,F+2.98,zf+.12);}
 // ---- planters: two urns by the door, the deck corners, the foot of the deck, the steps
 const pots:[number,number,number,PotKind|undefined,number][]=[[703.55,F,zf+.32,'tall',1],[705.28,F,zf+.32,'tall',1],[712.0,F,zf+.5,'barrel',1.1],[700.55,F,-95,'crate',1],[700.5,F,-88.6,'terracotta',1.1],[713.3,F,-88.55,'glazed',1],[718.5,F,-95.95,'bucket',1],
  [713.2,F,-94.9,'terracotta',.9],[718.45,F,-105.5,'barrel',1],[712.6,F,-105.45,'glazed',.9],
  [698.4,0,-94.25,'barrel',1.15],[698.4,0,-89.25,'terracotta',1.2],[699.3,.47,-94.1,'bucket',.9],[699.3,.47,-89.4,'glazed',.9],
  [703.3,0,-87.55,'terracotta',1.2],[703.95,0,-87.35,'bucket',.85],[702.75,0,-87.2,'glazed',.75],[707.6,0,-87.6,'crate',1.1],[712.2,0,-87.55,'barrel',1.2],[711.5,0,-87.3,'terracotta',.8]];
 pots.forEach(([x,y,z,kind,s],i)=>{place(planter(seedAt(x,z)+i,{pot:kind,scale:s}),x,y,z,i*1.3);if(y!==.47)t.obstacles?.push({x,z,w:.46*s,d:.46*s});});// solid pots (the two on the steps' cheeks sit above the walk)
 // ---- on the sand in front: the Cay Cup poster on an A-frame, a surfboard against the rail, a crate of balls, a loose ball
 place(aFrame(S.poster.w,S.poster.h),S.poster.x,0,S.poster.z,S.poster.yaw);t.obstacles?.push({x:S.poster.x,z:S.poster.z,w:.7,d:.7});
 place(surfboard(seedAt(S.surf.x,S.surf.z)),S.surf.x,.02,S.surf.z,.12,-.2);place(surfboard(seedAt(S.surf.x+.6,S.surf.z)+2,1.8),S.surf.x+.62,.02,S.surf.z+.02,-.1,-.17);
 place(crate(seedAt(700.9,-87.2),'balls'),700.9,0,-87.25,.35);place(football(.11),706.1,.11,-85.9,1);
 // ---- ground detail: dune grass along the deck's foot and round the steps, shells, pebbles and a trail of footprints to the water
 for(let x=700.6;x<713.6;x+=.95){const s=seedAt(x,-87.8);if(rnd(s,1)<.3)continue;place(edgeClump(s,.8+rnd(s,2)*.6),x+(rnd(s,3)-.5)*.5,0,-87.72+rnd(s,4)*.3,s);}
 for(const st of CAFE_STEPS)for(const sd of [-1,1]){const x=st.x,z=st.z+sd*(st.d/2+.3),s=seedAt(x,z);place(edgeClump(s,1),x,0,z,s);}
 for(let i=0;i<8;i++){const s=i*31.7+5,x=699.5+rnd(s,1)*14.5,z=-87.2+rnd(s,2)*6.4;place(sandBits(s,i%5<3?'shells':'pebbles'),x,0,z,s);}
 place(sandBits(11,'prints'),701.2,0,-87.0,2.35);place(sandBits(12,'prints'),706.4,0,-85.2,2.0);
 // ---- the deck's skirt: painted boards over the plain stone base (front and the short sea-side return), a teal fascia
 {const b=new KitBuilder(),tones=[K.cream,'#eadfc8',K.white,'#efe6d2'];for(let x=.12,i=0;x<13.7;x+=.235,i++)b.box(.21,F-.03,.03,tones[Math.floor(rnd(i,7)*4)],x,(F-.03)/2,0);b.box(13.84,.07,.05,K.teal,6.9,F-.085,.01);place(b.done(),700,0,-87.96);}
 {const b=new KitBuilder(),tones=[K.cream,'#eadfc8',K.white,'#efe6d2'];for(let z=.12,i=0;z<7.4;z+=.235,i++)b.box(.03,F-.03,.21,tones[Math.floor(rnd(i,9)*4)],0,(F-.03)/2,-z);b.box(.05,.07,7.5,K.teal,.01,F-.085,-3.75);place(b.done(),713.82,0,-88);}
 // ---- a table for two on the sand by the water, under its own parasol (collider: the table)
 {const x=709.4,z=-84.3,s=seedAt(x,z);place(roundTable(s+1),x,0,z,.4);place(tableSetting(s+4),x,.757,z,1.1);place(parasol(s+2,1.35),x,0,z,.3);
  for(const a of [.5,3.5])place(bistroChair(s+a*10),x+Math.cos(a)*.74,0,z+Math.sin(a)*.74,Math.atan2(-Math.cos(a),-Math.sin(a))+.15);t.obstacles?.push({x,z,w:1.1,d:1.1});}
}
/** A string-light bulb in the comic look (seasideCafeWorld.ts marks it lit). */
export const comicBulb=(seed:number)=>bulb(seed);

/** The comic lettering, drawn into the café's signs atlas (px regions above). Our own names and art. */
export function drawCafeComicSigns(ctx:CanvasRenderingContext2D,sans:(s:number)=>string,chalk:(s:number)=>string){const R=CAFE_COMIC_REGIONS;
 const fit=(text:string,max:number,size:number,font:(s:number)=>string)=>{let s=size;ctx.font=font(s);while(s>10&&ctx.measureText(text).width>max){s-=2;ctx.font=font(s);}return s;};
 const ball=(cx:number,cy:number,r:number,a:string,b:string)=>{ctx.fillStyle=a;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill();ctx.fillStyle=b;for(let i=0;i<5;i++){const q=i*1.2566-1.5708;ctx.beginPath();ctx.arc(cx+Math.cos(q)*r*.62,cy+Math.sin(q)*r*.62,r*.2,0,7);ctx.fill();}ctx.beginPath();ctx.arc(cx,cy,r*.24,0,7);ctx.fill();};
 const waves=(x:number,y:number,w:number,n:number,c:string,lw:number)=>{ctx.strokeStyle=c;ctx.lineWidth=lw;ctx.lineCap='round';for(let k=0;k<n;k++){ctx.beginPath();for(let i=0;i<=24;i++){const px=x+w*i/24,py=y+k*lw*2.6+Math.sin(i/24*Math.PI*4+k)*lw*.9;if(i)ctx.lineTo(px,py);else ctx.moveTo(px,py);}ctx.stroke();}};
 ctx.textAlign='center';ctx.textBaseline='middle';
 {const [x,y,w,h]=R.hang;ctx.fillStyle='#2f6f70';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#f6efe0';ctx.lineWidth=6;ctx.strokeRect(x+12,y+12,w-24,h-24);
  ctx.fillStyle='#f6efe0';fit('HALF-TIME',w-56,44,sans);ctx.fillText('HALF-TIME',x+w/2,y+58);ctx.fillStyle='#f7c56b';fit('HATCH',w-90,40,sans);ctx.fillText('HATCH',x+w/2,y+104);
  ball(x+w/2,y+160,26,'#f6efe0','#2f6f70');waves(x+48,y+204,w-96,2,'#f6efe0',5);}
 {const [x,y,w]=R.boards,ph=51;CAFE_BOARD_LINES.forEach((line,i)=>{ctx.clearRect(x,y+i*ph,w,ph);ctx.fillStyle=i===3?'#8a3d5c':i===4?'#7a3f14':'#23474f';fit(line,w-40,34,sans);ctx.fillText(line,x+w/2,y+i*ph+ph/2+2);});}
 {const [x,y,w,h]=R.menu;ctx.fillStyle='#2e3b36';ctx.fillRect(x,y,w,h);ctx.fillStyle='#f6f1df';fit('MATCH-DAY',w-36,38,chalk);ctx.fillText('MATCH-DAY',x+w/2,y+36);fit('MENU',w-120,34,chalk);ctx.fillText('MENU',x+w/2,y+74);
  ctx.strokeStyle='#f4cc4c';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+40,y+98);ctx.lineTo(x+w-40,y+98);ctx.stroke();
  [['BEFORE','water + banana toast'],['HALF-TIME','orange slices'],['AFTER','milk + rice bowl']].forEach(([a,b],i)=>{const yy=y+128+i*66;ctx.fillStyle='#f4cc4c';fit(a,w-40,24,chalk);ctx.fillText(a,x+w/2,yy);ctx.fillStyle='#dfe8de';fit(b,w-30,22,chalk);ctx.fillText(b,x+w/2,yy+27);});
  ctx.strokeStyle='#ff9b7a';ctx.lineWidth=4;ctx.beginPath();ctx.arc(x+w/2,y+h-12,30,Math.PI,0);ctx.closePath();ctx.stroke();for(let i=1;i<4;i++){ctx.beginPath();ctx.moveTo(x+w/2,y+h-12);ctx.lineTo(x+w/2+Math.cos(Math.PI+i*.785)*30,y+h-12+Math.sin(Math.PI+i*.785)*30);ctx.stroke();}}
 {const [x,y,w,h]=R.poster;ctx.fillStyle='#fbf3df';ctx.fillRect(x,y,w,h);ctx.fillStyle='#ea8a3e';ctx.fillRect(x,y,w,86);ctx.fillStyle='#fbf3df';fit('CAY CUP',w-36,54,sans);ctx.fillText('CAY CUP',x+w/2,y+38);ctx.font=sans(16);ctx.fillText('SATURDAY · 3 PM · BEACH COURT',x+w/2,y+70);
  const shield=(cx:number,cy:number,c:string)=>{ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(cx-34,cy-38);ctx.lineTo(cx+34,cy-38);ctx.lineTo(cx+34,cy+6);ctx.quadraticCurveTo(cx+30,cy+36,cx,cy+48);ctx.quadraticCurveTo(cx-30,cy+36,cx-34,cy+6);ctx.closePath();ctx.fill();};
  shield(x+68,y+150,'#2f6f70');waves(x+46,y+150,44,2,'#fbf3df',4);ball(x+68,y+130,11,'#fbf3df','#2f6f70');
  shield(x+w-68,y+150,'#6f58b0');ctx.fillStyle='#fbf3df';ctx.beginPath();ctx.moveTo(x+w-92,y+172);ctx.lineTo(x+w-68,y+124);ctx.lineTo(x+w-44,y+172);ctx.closePath();ctx.fill();ctx.fillStyle='#f4cc4c';ctx.beginPath();ctx.arc(x+w-50,y+126,7,0,7);ctx.fill();
  ctx.fillStyle='#e0775a';ctx.font=sans(30);ctx.fillText('v',x+w/2,y+152);ctx.fillStyle='#2f5f66';ctx.font=sans(19);ctx.fillText('CORAL CAY',x+68,y+214);ctx.fillText('SUMMIT ISLE',x+w-68,y+214);
  // a half pitch in line art
  ctx.strokeStyle='#2f6f70';ctx.lineWidth=4;const px=x+36,py=y+240,pw=w-72,ph=92;ctx.strokeRect(px,py,pw,ph);ctx.strokeRect(px+pw/2-44,py+ph-34,88,34);ctx.strokeRect(px+pw/2-20,py+ph-14,40,14);ctx.beginPath();ctx.arc(px+pw/2,py,26,0,Math.PI);ctx.stroke();ctx.beginPath();ctx.arc(px+pw/2,py+ph-34,16,Math.PI,0);ctx.stroke();
  ball(px+pw/2,py+34,9,'#ea8a3e','#fbf3df');}
 {const [x,y,w,h]=R.hatch;ctx.fillStyle='#2f6f70';ctx.fillRect(x,y,w,h);ctx.strokeStyle='#f7c56b';ctx.lineWidth=5;ctx.strokeRect(x+9,y+9,w-18,h-18);ctx.fillStyle='#f6efe0';fit('HALF-TIME HATCH',w-150,58,sans);ctx.fillText('HALF-TIME HATCH',x+w/2,y+h/2+3);ball(x+44,y+h/2,20,'#f6efe0','#2f6f70');ball(x+w-44,y+h/2,20,'#f6efe0','#2f6f70');}
}
/** Where the comic lettering sits: [region, w, h, x, y, z, yaw, tilt] quads for the café's signs mesh. */
export function cafeComicSignQuads():{r:readonly number[];w:number;h:number;x:number;y:number;z:number;yaw:number;tilt:number}[]{const C=CAFE,F=C.floor,x1=C.x+C.w/2,zf=C.front,S=CAFE_COMIC,R=CAFE_COMIC_REGIONS,out=[];
 const hx=x1+.14+(S.hang.w+.22)/2+.04,hy=F+2.98-.16-S.hang.h/2-.03,hz=zf+.12;
 out.push({r:R.hang,w:S.hang.w,h:S.hang.h,x:hx,y:hy,z:hz+.02,yaw:0,tilt:0},{r:R.hang,w:S.hang.w,h:S.hang.h,x:hx,y:hy,z:hz-.02,yaw:Math.PI,tilt:0});
 CAFE_BOARD_LINES.forEach((_,i)=>out.push({r:[R.boards[0],R.boards[1]+i*51,256,51],w:BOARD_SIGN.w,h:BOARD_SIGN.h,x:S.boardsX,y:F+2.32-i*BOARD_SIGN.pitch,z:zf+.05+.017,yaw:0,tilt:0}));
 out.push({r:R.menu,w:S.menu.w,h:S.menu.h,x:S.menu.x,y:F+S.menu.y,z:zf+.03+.022,yaw:0,tilt:0});
 {const P=S.poster,c=Math.cos(P.yaw),s=Math.sin(P.yaw),d=.17+.02;out.push({r:R.poster,w:P.w,h:P.h,x:P.x+s*d,y:.13+P.h/2,z:P.z+c*d,yaw:P.yaw,tilt:-A_FRAME_TILT},{r:R.poster,w:P.w,h:P.h,x:P.x-s*d,y:.13+P.h/2,z:P.z-c*d,yaw:P.yaw+Math.PI,tilt:-A_FRAME_TILT});}
 out.push({r:R.hatch,w:S.hatchSign.w,h:S.hatchSign.h,x:x1+.075,y:F+2.48,z:-99.5,yaw:Math.PI/2,tilt:0});
 return out;}
