import {CylinderGeometry,RingGeometry,SphereGeometry} from 'three';
import {planter,barStool,hangingShirt,aFrame,A_FRAME_TILT,rnd,pick,KitBuilder,type Kit} from '../town/comicProps';
import {ShopDresser,SHOP_PRINT as PR,SHOP_PAINT as S,floorQuad,lightPool,floorReflection,windowPatch,paveApron,doorMat,pendantLamp,tillSet,bunting,ballBin,type ShopDress,type ShopPrintSpec} from '../town/comicShopInterior';
import {ROOM,DOOR,COUNTER,CLERK,CLERK_ZONE,PODIUMS,BENCH,PLANTS,SHOP_STATIONS,type Box} from './shopLayout';
import type {TimeOfDay} from '../town/fishing/timeOfDay';
/**
 * The Kit Shop interior under the comic look (`?look=comic`, Nov 29 2026; owner: "We also need to take a look at the interior for
 * the kit shop"): a sports boutique instead of a white box. What is placed where, the wording and the light by time of day; the
 * props come from the shared kits (lib/town/comicProps.ts, lib/town/comicShopInterior.ts) plus a few built here. The room's function
 * (stations, counter, clerk, shoppers, doors, walking) is untouched and still built by shopScene.ts: every station, standing line
 * and shopper spot keeps its place, and tests/comic-kitshop.cjs checks the new colliders against them.
 * Heat: pure data + merged kits. The scene folds `body` and `glow` into its own two merged meshes (0 new draws), and adds two
 * draws: the print atlas (512 px) and the additive light pools. Nothing animates.
 * Wording is ours and teaches something small: ball sizes by age, how a boot should fit, stud types, glove care, the throw-in.
 */
export type ShopRoomLight={sky:string;upper:string;lower:string;sun:string;hemi:number;direct:number;exposure:number};
/** The island's comic presets indoors (the Konbini's numbers): the shop's own lamps are the key light at night. */
export const SHOP_COMIC_LIGHT:Record<TimeOfDay,ShopRoomLight>={
 day:{sky:'#efe6d2',upper:'#fff3e0',lower:'#f0d8b0',sun:'#fff1d8',hemi:1.25,direct:3.2,exposure:1.05},
 sunset:{sky:'#ecd3b4',upper:'#ffe2c8',lower:'#e0b088',sun:'#ffcf96',hemi:1.25,direct:3.0,exposure:1.05},
 night:{sky:'#3a3f66',upper:'#d8d6f4',lower:'#8f84a8',sun:'#fff0d2',hemi:1.15,direct:2.7,exposure:1},
};
/** Navy + orange are the shop's own (shopScene.ts P.navy / P.accent, the Drip FC wall signs); the rest warms the white box. */
export const SHOP_COMIC_PAINT={wall:'#fbf1dc',wallLow:'#f0deb9',feature:'#2a3558',featureLow:'#212a48',featureLine:'#3a4874',fixture:'#fdf6e6',fixtureLow:'#ecdcba',wood:'#d9a868',woodDark:'#b98552',
 seam:'#9c6f45',boards:['#e2b683','#d9aa74','#ecc494','#d4a26b'],line:'#fff3d6',navy:'#1f2a44',orange:'#ef5a2f',glow:'#fff1d2',glowCool:'#fbf4e3',graphite:'#2b3048',brass:'#e2b24a',mirror:'#bfe3ea',mirrorHi:'#effafb'} as const;
const C=SHOP_COMIC_PAINT,H=Math.PI/2,FY=.016;
export function shopPrintSpec(clerk:string):ShopPrintSpec{const navy=C.navy,orange=C.orange,cream='#fff6dc',ink='#1f2a44',yellow='#f4c542',green='#4f9d5a';
 return {ink,cream,
  boards:[{title:"TODAY'S KIT",sub:'Your name, your number',bg:orange,fg:cream},{title:'FITTING ROOM',sub:'Try it before you buy it',bg:navy,fg:cream},{title:'SCARVES',sub:'Hold your colours high',bg:yellow,fg:ink},{title:'NEW STOCK',sub:'Fresh in this week',bg:green,fg:cream}],
  posters:[{kind:'match',title:'KIT DAY',lines:['WEAR YOUR COLOURS',"Saturday, 10 o'clock",'Island Square pitch','All beans welcome'],bg:cream,fg:ink,accent:green},
   {kind:'law',title:'THROW-IN',lines:['Both hands','From behind your head','Both feet on the ground'],bg:'#e4ecf8',fg:ink,accent:orange},
   {kind:'wanted',title:'GLOVE CARE',lines:['Rinse after the match','Dry them flat','Never on a heater'],bg:yellow,fg:ink,accent:navy},
   {kind:'lost',title:'BOOT FIT',lines:['A thumb of room at the toe','Snug at the heel','Wear your match socks',`Ask ${clerk}`],bg:'#fbe3da',fg:ink,accent:navy}],
  talkers:[['HOME KIT',orange,cream],['AWAY KIT',navy,cream],['KEEPER KIT',green,cream],['FIRM GROUND',yellow,ink],['SOFT GROUND','#8a5a3a',cream],['SIZE 4 BALL','#5fb8f2',ink],['SIZE 5 BALL','#7c62c4',cream],['SHIN PADS','#e2578a',cream]].map(([name,bg,fg])=>({name,bg,fg})),
  labels:[{title:'FITTING ROOM',sub:'One bean at a time',bg:cream,fg:navy},{title:'PIN BADGES',sub:'Swap with a friend',bg:yellow,fg:ink},{title:'NEW STOCK',sub:'Open with care',bg:cream,fg:orange},{title:'FOOT GAUGE',sub:'Heel to the back',bg:navy,fg:cream}],
  menu:{title:'PICK YOUR BALL',lines:['Size 3: up to age 8','Size 4: ages 8 to 12','Size 5: age 13 and up','Pump it firm, not rock hard',`Ask ${clerk} to check yours`],bg:'#1f2a44',fg:cream,accent:yellow},
  chalk:{lines:['TODAY','CUSTOM KIT','your name','your number','made here']},mark:{top:'KIT SHOP',bottom:'ISLAND',bg:navy,fg:cream,accent:orange},open:{text:'OPEN',bg:orange,fg:cream}};}

// ------------------------------------------------------------------------------------------------------------------- own props
const kb=()=>new KitBuilder();
/** A stack of folded shirts: each layer a body with a darker fold line and a collar tab; a size tag on the top one. */
export function foldedStack(seed:number,n=4,w=.42,d=.34):Kit{const b=kb(),cols=['#ef5a2f','#1f2a44','#fbfbf9','#f2c230','#2a5bd7','#1f8a5b','#7b4fd6'],h=.055;
 for(let i=0;i<n;i++){const c=pick(cols,seed,i),y=i*(h+.006)+h/2,o=(rnd(seed,i+9)-.5)*.02;b.box(w,h,d,c,o,y,0).box(w+.004,.008,d+.004,S.cut,o,y-h/2+.004,0);
  if(i===n-1){b.box(w*.34,.012,d*.2,S.white,o,y+h/2+.004,-d*.3).box(.07,.006,.05,S.cream,o+w*.3,y+h/2+.004,d*.28).box(.012,.008,.05,C.orange,o+w*.3-.03,y+h/2+.005,d*.28);}}
 return b.done();}
/** A mannequin torso on a stand wearing a two-colour shirt (no head: a shop bust). Origin on the floor / table top. */
export function torso(body:string,trim:string,h=1.0):Kit{const b=kb(),s=h;
 b.cyl(.16*s,.19*s,.03*s,S.ink,0,.015*s,0,10).cyl(.018*s,.018*s,.42*s,S.steel,0,.23*s,0,6);
 b.add(new CylinderGeometry(.2*s,.15*s,.4*s,10).scale(1,1,.62),body,0,.62*s,0).add(new SphereGeometry(.2*s,10,6,0,Math.PI*2,0,H).scale(1,.5,.62),body,0,.82*s,0);
 for(const e of [-1,1])b.add(new CylinderGeometry(.065*s,.075*s,.17*s,7),trim,e*.23*s,.76*s,0,0,0,e*-.5);
 b.cyl(.05*s,.06*s,.05*s,trim,0,.92*s,0,8).cyl(.035*s,.035*s,.03*s,'#e9dcc2',0,.955*s,0,8).box(.2*s,.05*s,.012,trim,0,.6*s,.125*s*.99).box(.07*s,.07*s,.012,trim,-.08*s,.74*s,.118*s);
 return b.done();}
/** A cup trophy. */
export function trophy(h=.3,gold:string=C.brass):Kit{const b=kb(),s=h/.3;b.box(.1*s,.04*s,.1*s,S.ink,0,.02*s,0).cyl(.018*s,.03*s,.08*s,gold,0,.08*s,0,6).cyl(.075*s,.03*s,.13*s,gold,0,.185*s,0,8).cyl(.08*s,.08*s,.015*s,'#f6d77a',0,.255*s,0,8);
 for(const e of [-1,1])b.box(.012*s,.07*s,.02*s,gold,e*.09*s,.2*s,0);return b.done();}
/** An open shoe box: tissue paper spilling out and a boot toe showing; the lid leans on its side. */
export function stockBox(seed:number,w=.5,h=.22,d=.32):Kit{const b=kb(),c=pick([C.orange,C.navy,S.kraft,'#f2c230'],seed,1);
 b.box(w,h,d,c,0,h/2,0).box(w-.03,.012,d-.03,S.ink,0,h-.004,0).box(w*.5,.07,.012,S.white,0,h*.55,d/2+.004);
 for(let i=0;i<4;i++)b.box(.16,.012,.14,i%2?S.white:'#fff3df',-.16+i*.1+(rnd(seed,i)-.5)*.04,h+.02+rnd(seed,i+4)*.04,(rnd(seed,i+8)-.5)*.12,(rnd(seed,i+2)-.5)*.9,rnd(seed,i+6)*3,(rnd(seed,i+3)-.5)*.9);
 b.box(.2,.09,.11,pick(['#2a5bd7','#35c46a','#e4322b','#22272b'],seed,5),.08,h+.05,0,0,.3).box(w+.02,.03,d+.02,c,w*.55,.13,-.02,0,0,-1.15);return b.done();}
/** A clothes rail on two legs with shirts on hangers. Origin = the middle of its footprint; the rail runs along x. */
export function shirtRail(seed:number,len=1.6):Kit{const b=kb(),y=1.52,cols=[['#ef5a2f','#fbfbf9'],['#1f2a44','#ef5a2f'],['#f2c230','#1f2a44'],['#fbfbf9','#1f8a5b'],['#2a5bd7','#f2c230'],['#7b4fd6','#fbfbf9'],['#1f8a5b','#fbfbf9']] as const;
 for(const e of [-1,1]){b.box(.035,y,.035,S.ink,e*len/2,y/2,0).box(.05,.03,.5,S.ink,e*len/2,.015,0);}b.beam([-len/2-.06,y,0],[len/2+.06,y,0],.03,.03,S.steel);
 const n=Math.round(len/.26);for(let i=0;i<n;i++){const [c,t]=cols[Math.floor(rnd(seed,i)*cols.length)],x=-len/2+.14+i*(len-.28)/Math.max(1,n-1);b.box(.012,.07,.012,S.steelD,x,y-.035,0).kit(hangingShirt(c,t,1.3),x,y-.06,0,.95+(rnd(seed,i+20)-.5)*.3);}
 return b.done();}
/** A scarf hung over a wall rail: two colour bars and a fringe. Faces +z, origin at the rail. */
function scarf(b:KitBuilder,x:number,y:number,z:number,yaw:number,a:string,c:string,len=.9){const s=Math.sin(yaw),co=Math.cos(yaw),n=5,seg=len/n;
 for(let i=0;i<n;i++)b.box(.2,seg,.02,i%2?c:a,x+s*.02,y-seg*(i+.5),z+co*.02,0,yaw);b.box(.2,.05,.012,S.cream,x+s*.02,y-len-.025,z+co*.02,0,yaw);}

export type KitShopDress={dress:ShopDress;obstacles:Box[];light:ShopRoomLight;placed:Record<string,number>};
/** Where the comic floor's station ring lies (the scene skips its own unlit ring under the look and lifts the near-you ring to this). */
export const SHOP_COMIC_RING_Y=FY+.006;
export function dressKitShop(time:TimeOfDay):KitShopDress{const it=dressKitShopSteps(time);for(;;){const r=it.next();if(r.done)return r.value;}}
/** play-lag (Dec 27 2026): built in pieces (each `yield` = a slice of the room's background build), like the Museum and the Arcade. */
export function* dressKitShopSteps(time:TimeOfDay):Generator<undefined,KitShopDress,void>{
 const D=new ShopDresser(),obstacles:Box[]=[],placed:Record<string,number>={},seed=23,day=time==='day',night=time==='night';
 const count=(k:string,n=1)=>{placed[k]=(placed[k]??0)+n;};
 const put=(name:string,k:Kit,x:number,y:number,z:number,yaw=0,s=1)=>{D.put(k,x,y,z,yaw,s);count(name);};
 const solid=(x:number,z:number,hx:number,hz:number)=>obstacles.push({minX:x-hx,maxX:x+hx,minZ:z-hz,maxZ:z+hz});
 const b=D.use('body'),g=D.use('glow'),pool=D.use('pool'),W=ROOM.halfW,back=ROOM.back,front=ROOM.front;
 // ---- floor: timber boards running from the door to the back wall, a painted pitch on them: the halfway line comes in through the
 // door, the centre circle rings the counter (the kick-off spot is where you talk to the clerk), corner arcs by the plants.
 {let i=0;for(let x=-W;x<W-1e-6;x+=.5,i++){let z=back-rnd(seed,i)*2.2,k=0;while(z<front){const len=1.8+rnd(seed,i*13+k)*1.6,za=Math.max(back,z),zb=Math.min(front,z+len);
   if(zb-za>.05)floorQuad(b,[[x+.006,za+.006],[x+.494,za+.006],[x+.494,zb-.006],[x+.006,zb-.006]],FY,C.boards[Math.floor(rnd(seed,i*7+k+1)*C.boards.length)]);z+=len;k++;}}count('boards',i);}
 {const y=FY+.003,cz=(CLERK_ZONE.minZ+CLERK_ZONE.maxZ)/2;b.add(new RingGeometry(2.95,3.05,48),C.line,0,y,cz,-H);floorQuad(b,[[-.05,back],[.05,back],[.05,front],[-.05,front]],y,C.line);
  b.add(new RingGeometry(.95,1.04,10,1,0,H),C.line,-W,y,front,-H).add(new RingGeometry(.95,1.04,10,1,H,H),C.line,W,y,front,-H);count('pitchLines');}
 // the wall's shade on the boards (a hard band, as the look draws shade)
 {const y=FY+.002,c='#c39662';floorQuad(b,[[-W,back],[W,back],[W,back+.7],[-W,back+.7]],y,c);floorQuad(b,[[-W,back+.7],[-W+.45,back+.7],[-W+.45,front],[-W,front]],y,c);floorQuad(b,[[W-.45,back+.7],[W,back+.7],[W,front],[W-.45,front]],y,c);}
 yield;
 // ---- stations: an inlaid ring (orange with a cream inner line), a navy foot, an orange band and a timber lip on each pedestal,
 // a warm rim round its screen and the screen's glow on the boards in front
 for(const s of SHOP_STATIONS){const p=PODIUMS[s],yaw=Math.atan2(-p.x,11-p.z),sn=Math.sin(yaw),cs=Math.cos(yaw);
  b.add(new RingGeometry(.93,1.07,40),C.orange,p.x,SHOP_COMIC_RING_Y,p.z,-H).add(new RingGeometry(.84,.88,40),C.line,p.x,SHOP_COMIC_RING_Y,p.z,-H);
  b.box(.98,.14,.78,C.navy,p.x,.07,p.z,0,yaw).box(.93,.05,.73,C.orange,p.x,.8,p.z,0,yaw).box(.96,.04,.76,C.wood,p.x,.985,p.z,0,yaw);
  g.box(.8,.02,.035,C.glow,p.x+sn*.3,.94,p.z+cs*.3,0,yaw);lightPool(pool,p.x+sn*.95,p.z+cs*.95,.6,.38,night?'#22170a':'#0e0904',FY+.012);count('pedestal');}
 yield;
 // ---- walls: navy skirting, a panelled navy feature wall behind the jerseys and boots (battens + rails), a navy dado with an
 // orange line on the side walls' front halves, a timber picture rail above it
 {b.box(W*2,.24,.05,C.navy,0,.12,back+.03).box(W*2,.03,.06,C.orange,0,.255,back+.035);
  for(const e of [-1,1]){b.box(.05,.24,front-back,C.navy,e*(W-.03),.12,(front+back)/2).box(.06,.03,front-back,C.orange,e*(W-.035),.255,(front+back)/2);}
  for(const x of [-7.47,-5.15,-2.85,-.55,.5,7.42])b.box(.1,ROOM.h-.3,.03,C.featureLine,x,ROOM.h/2+.1,back+.018);
  for(const y of [.58,2.3])b.box(6.9,.07,.03,C.featureLine,-4,y,back+.018);
  const z0:Record<number,number>={[-1]:-.6,[1]:.3};
  for(const e of [-1,1]){const za=z0[e],len=front-za,zc=(front+za)/2,x=e*(W-.012);b.box(.02,1.15,len,C.feature,x,.82,zc).box(.03,.06,len,C.orange,x-e*.004,1.43,zc).box(.05,.07,len,C.woodDark,x-e*.012,3.3,zc);
   for(let z=za+.5;z<front;z+=1)b.box(.03,1.0,.05,C.featureLine,x-e*.006,.8,z);}
  count('wallTrim');}
 yield;
 // track spots: a rail above the back wall and one over each side display, small heads with warm lenses, and their pools on the boards
 {b.box(W*2-1,.05,.07,C.graphite,0,ROOM.h-.08,back+.75);for(const x of [-6.3,-4,-1.7,1.5,3.95,6.4]){b.box(.03,.14,.03,C.graphite,x,ROOM.h-.17,back+.75).add(new CylinderGeometry(.07,.1,.2,8),C.graphite,x,ROOM.h-.3,back+.68,.7);
   g.add(new CylinderGeometry(.085,.085,.02,8),S.lampWarm,x,ROOM.h-.375,back+.612,.7);lightPool(pool,x,back+1.5,1.05,.75,night?'#261a0a':'#120c05',FY+.012);count('trackSpot');}
  for(const e of [-1,1]){b.box(.07,.05,6,C.graphite,e*(W-.8),ROOM.h-.08,-3.1);for(const z of [-5.3,-3.1,-.9]){b.add(new CylinderGeometry(.07,.1,.2,8),C.graphite,e*(W-.73),ROOM.h-.3,z,0,0,e*-.7);g.add(new CylinderGeometry(.085,.085,.02,8),S.lampWarm,e*(W-.662),ROOM.h-.375,z,0,0,e*-.7);
    lightPool(pool,e*(W-1.45),z,.7,.95,night?'#261a0a':'#120c05',FY+.012);count('trackSpot');}}}
 yield;
 // ---- jersey wall: each niche a shadow box: a hanger bar across the shoulders, a hook, a brass plate under the shirt
 for(const y of [1.45,3.15])for(const x of [-6.3,-4,-1.7]){b.beam([x-.4,y+.6,back+.2],[x,y+.7,back+.2],.025,.025,C.woodDark).beam([x+.4,y+.6,back+.2],[x,y+.7,back+.2],.025,.025,C.woodDark).box(.3,.09,.02,C.brass,x,y-.62,back+.3).box(.22,.02,.024,S.ink,x,y-.62,back+.302);
  g.box(1.7,.03,.03,C.glow,x,y+.66,back+.27);count('shadowBox');}
 // ---- boot wall: a name / price ticket under every boot on the shelf lip (the odd one an orange offer ticket)
 [.82,1.57,2.32,3.07].forEach((y,r)=>{for(let i=0;i<4;i++){const offer=(i*3+r*5)%7===0;b.box(offer?.26:.2,.075,.012,offer?C.orange:S.cream,1.5+i*1.62+.05,y-.075,back+.556).box(.1,.012,.014,offer?S.cream:S.ink,1.5+i*1.62+.05,y-.085,back+.557);count('bootTicket');}});
 D.print(PR.talker[3],2.3,3.5,back+.26,.9,.225);D.print(PR.talker[4],5.6,3.5,back+.26,.9,.225);
 yield;
 // ---- ball wall: a ticket under each ball, the two sizes named
 for(const y of [1.05,2.05,3.05])for(const z of [-5.6,-4.3,-3,-1.7,-.4]){b.box(.012,.07,.22,S.cream,W-.505,y-.44,z).box(.014,.012,.1,C.orange,W-.506,y-.45,z);count('ballTicket');}
 D.print(PR.talker[5],W-.51,3.52,-4.3,.8,.2,-H);D.print(PR.talker[6],W-.51,3.52,-1.7,.8,.2,-H);
 // ---- west shelves: a size tag on every stack, kit names on the shelf edge, shin pads named on the top
 [.85,1.55,2.25].forEach((y,r)=>{for(let i=0;i<6;i++){b.box(.012,.06,.1,S.cream,-W+.405,y+.13,-5.6+i*.88+.18).box(.36,.008,.63,S.cut,-W+.22,y+.062+.07,-5.6+i*.88);count('sizeTag');}
  D.print(PR.talker[r],-W+.432,y-.0,-3.4+(r-1)*1.76,.62,.155,H);});
 yield;
 // ---- the counter: till, card reader, bell, a bowl of pin badges, a small trophy, pennants along the front, the shop's roundel and
 // two notices on its face, Femi's stool, three pendants over it
 {const cz=COUNTER.z,top=.98,fz=cz+COUNTER.d/2;
  {const T=tillSet(seed);put('till',T.body,-1.45,top,cz+.38,Math.PI);D.lit(T.glow,-1.45,top,cz+.38,Math.PI);}
  b.box(.1,.03,.16,S.ink,.55,top+.03,cz+.38,-.3).box(.08,.012,.07,'#8ccf5a',.55,top+.052,cz+.35,-.3);count('cardReader');
  b.cyl(.07,.085,.02,S.ink,-.55,top+.01,cz+.4,10).add(new SphereGeometry(.065,10,5,0,Math.PI*2,0,H),C.brass,-.55,top+.02,cz+.4).cyl(.012,.012,.02,S.ink,-.55,top+.09,cz+.4,6);count('bell');
  b.cyl(.14,.09,.07,'#f4ead2',-.05,top+.035,cz+.42,10);for(let i=0;i<7;i++){const a=i*.9;b.cyl(.03,.03,.012,pick([C.orange,C.navy,'#f2c230','#35c46a','#e4322b'],seed,i),-.05+Math.cos(a)*.07*(i%2?.9:.4),top+.075+(i%3)*.006,cz+.42+Math.sin(a)*.07*(i%2?.9:.4),8);}count('badges');
  put('trophy',trophy(.3),1.6,1.43,CLERK_ZONE.minZ+.16);put('stool',barStool(seed,.62),.95,0,CLERK.z-.25);
  put('pennants',bunting(COUNTER.w-.3,seed,[C.orange,C.navy,'#fff6dc','#f2c230'],.1),-COUNTER.w/2+.15,.9,fz+.12);
  b.add(new CylinderGeometry(.36,.36,.02,18).rotateX(H),C.orange,0,.44,fz+.008);D.print(PR.mark,0,.44,fz+.022,.68,.68);
  b.box(1.1,.6,.012,C.woodDark,-1.2,.42,fz+.006);D.print(PR.menu,-1.2,.42,fz+.016,1.02,.51);b.box(.44,.6,.012,S.cream,1.3,.42,fz+.006);D.print(PR.poster[3],1.3,.42,fz+.016,.41,.547);
  for(const [i,x] of [[0,-1.25],[1,0],[2,1.25]] as const){const L=pendantLamp(seed+i*5,.85);put('pendant',L.body,x,3.75,cz-.05);D.lit(L.glow,x,3.75,cz-.05);lightPool(pool,x,fz+.75,.85,.55,night?'#2a1d0b':'#150e05',FY+.012);}}
 yield;
 // ---- try-on corner (west): the bench as a boot-fitting bench (timber frame, navy cushion, an open box, a foot gauge on a striped
 // rug), a fitting room against the wall with a half-drawn curtain, a mirror beside it
 {const x=BENCH.x,z=BENCH.z,w=BENCH.w,d=BENCH.d;
  for(const e of [-1,1])b.box(.08,.4,d-.06,C.woodDark,x+e*(w/2-.1),.2,z);b.box(w,.06,d,C.wood,x,.41,z).box(w-.08,.07,d-.06,C.navy,x,.475,z).box(w-.08,.014,d-.04,C.orange,x,.44,z);
  for(let i=1;i<4;i++)b.box(.012,.072,d-.06,C.featureLine,x-w/2+i*w/4,.476,z);
  put('stockBox',stockBox(seed+2,.44,.16,.3),x+.75,.51,z,.3);count('bench');
  {const rz=z+1.0;b.box(2.3,.012,1.0,C.navy,x,FY+.007,rz).box(2.16,.014,.86,'#fff0d0',x,FY+.008,rz);for(const e of [-1,1])b.box(2.16,.016,.07,C.orange,x,FY+.008,rz+e*.28);for(let i=0;i<12;i++)for(const e of [-1,1])b.box(.05,.01,.012,'#fff0d0',x+e*(1.15+.03),FY+.006,rz-.44+i*.08);count('rug');
   b.box(.36,.02,.15,S.ink,x-.15,FY+.026,rz,0,.25).box(.3,.012,.11,S.steel,x-.15,FY+.04,rz,0,.25).box(.03,.05,.13,C.orange,x-.29,FY+.05,rz+.035,0,.25).box(.05,.03,.03,C.orange,x-.02,FY+.05,rz-.02,0,.25);count('footGauge');
   D.print(PR.label[3],x+.7,FY+.016,rz,.5,.25,0,-H);}
  yield;
  // fitting room: x -8 .. -6.95, z .55 .. 2.05 (one collider)
  const fx=-W+.52,z0=.55,z1=2.05,hgt=2.3;
  for(const zz of [z0,z1])b.box(1.04,hgt,.06,C.fixture,fx,hgt/2,zz).box(1.06,.05,.08,C.woodDark,fx,hgt+.025,zz);
  b.beam([-W+1.02,hgt-.1,z0],[-W+1.02,hgt-.1,z1],.03,.03,C.brass);
  {const n=9,open=.55,zc0=z0+.04;for(let i=0;i<n;i++){const zz=zc0+i*((z1-z0-open)/n)+.05;b.box(i%2?.07:.05,hgt-.3,.1,i%3===0?'#fff6dc':C.orange,-W+1.02+(i%2?.02:-.02),(hgt-.3)/2+.12,zz);}}
  b.cyl(.16,.16,.04,C.navy,fx,.42,z1-.35,10).cyl(.03,.05,.4,C.woodDark,fx,.2,z1-.35,6).box(.02,.06,.02,C.brass,-W+.06,1.7,z1-.3);b.kit(hangingShirt('#f2c230',C.navy,1.2),-W+.08,1.7,z1-.3,H);
  D.print(PR.board[1],-W+1.06,hgt+.24,(z0+z1)/2,1.4,.35,H);b.box(.04,.4,1.48,C.navy,-W+1.03,hgt+.24,(z0+z1)/2);
  solid(fx,(z0+z1)/2,.53,(z1-z0)/2+.03);count('fittingRoom');
  // mirror on the wall beside it (a comic mirror: pale glass, two slanted highlights)
  {const mz=2.75,mx=-W+.03;b.box(.04,1.86,.78,C.woodDark,mx,1.25,mz).box(.045,1.72,.64,C.mirror,mx+.004,1.25,mz);for(const [o,wd] of [[-.12,.1],[.06,.04]] as const)b.box(.05,1.2,wd,C.mirrorHi,mx+.006,1.3,mz+o,.35);count('mirror');}
  D.print(PR.poster[2],fx,1.35,z1+.045,.54,.72);b.box(.6,.78,.014,S.cream,fx,1.35,z1+.036);D.print(PR.label[0],fx,2.0,z1+.045,.6,.3);
  D.print(PR.poster[1],-W+.025,2.2,-.05,.46,.613,H);b.box(.014,.67,.52,S.cream,-W+.012,2.2,-.05);}
 yield;
 // ---- east wall front: scarves on a rail, a trophy shelf, new stock in open boxes below
 {const x=W-.03;b.beam([x-.05,2.75,.6],[x-.05,2.75,2.7],.03,.03,C.brass);const pairs=[[C.orange,'#fff6dc'],[C.navy,'#f2c230'],['#1f8a5b','#fff6dc'],['#e4322b','#1f2a44'],['#2a5bd7','#fff6dc'],['#7b4fd6','#f2c230'],[C.orange,C.navy]] as const;
  pairs.forEach(([a,c],i)=>scarf(b,x-.06,2.75,.78+i*.29,-H,a,c,.8+(i%3)*.08));count('scarves',pairs.length);
  D.print(PR.board[2],x-.02,3.02,1.65,1.5,.375,-H);
  b.box(.3,.04,1.5,C.wood,x-.15,2.5,3.6);for(const zz of [3.05,4.15])b.box(.26,.2,.03,C.woodDark,x-.14,2.4,zz);for(const [i,zz] of [[0,3.15],[1,3.6],[2,4.05]] as const)b.kit(trophy(i===1?.42:.3,i===2?'#c9ccce':C.brass),x-.16,2.52,zz,-H);count('trophyShelf');
  put('stockBox',stockBox(seed+1,.56,.26,.38),W-.5,0,2.05,-H+.15);put('stockBox',stockBox(seed+4,.5,.22,.34),W-.48,0,2.62,-H-.3);b.box(.5,.24,.36,S.kraft,W-.46,.12,1.5,0,.1).box(.5,.24,.36,C.navy,W-.44,.36,1.52,0,-.12).box(.52,.03,.38,S.cream,W-.44,.495,1.52,0,-.12);
  D.print(PR.burst,W-.72,.36,2.05,.22,.22,-H);D.print(PR.label[2],W-.7,.36,1.5,.4,.2,-H);solid(W-.47,2.05,.36,.82);
  D.print(PR.poster[0],x-.005,2.0,3.6,.5,.667,-H);b.box(.014,.73,.56,S.cream,x+.008,2.0,3.6);}
 yield;
 // ---- the floor in front: a round table of folded kits with a bust wearing today's kit, a rail of shirts, a ball bin, the chalk board
 {const tx=3.5,tz=2.3;b.cyl(.72,.72,.05,C.wood,tx,.72,tz,16).cyl(.68,.68,.03,C.woodDark,tx,.68,tz,16).cyl(.09,.12,.66,C.navy,tx,.34,tz,8).cyl(.4,.44,.05,C.navy,tx,.025,tz,12);
  for(let i=0;i<5;i++){const a=i/5*Math.PI*2+.3;D.put(foldedStack(seed+i*3,3+(i%2),.36,.3),tx+Math.cos(a)*.44,.745,tz+Math.sin(a)*.44,-a+H);}put('kitTable',torso(C.orange,C.navy,.95),tx,.745,tz,-.25);
  D.print(PR.board[0],tx,.47,tz+.735,1.0,.25);b.box(1.06,.3,.02,C.navy,tx,.47,tz+.722);solid(tx,tz,.74,.74);lightPool(pool,tx,tz+.3,1.25,.95,night?'#2a1d0b':'#150e05',FY+.012);}
 {const rx=-2.9,rz=3.55;put('shirtRail',shirtRail(seed,1.6),rx,0,rz);solid(rx,rz,.9,.27);}
 {const x=5.7,z=3.45;put('ballBin',ballBin(seed,C.navy),x,0,z,-.2);solid(x,z,.36,.3);}
 {const x=1.95,z=3.55,yaw=-.35;put('chalkBoard',aFrame(.56,.56,C.woodDark),x,0,z,yaw);D.print(PR.chalk,x+Math.sin(yaw)*.19,.13+.28,z+Math.cos(yaw)*.19,.56,.56,yaw,-A_FRAME_TILT);solid(x,z,.36,.3);}
 yield;
 // ---- plants from the comic kit in the two front corners (the room's own cones are skipped under the look)
 PLANTS.forEach(([x,z],i)=>put('planter',planter(seed+i*7,{pot:i?'glazed':'tall',plant:'bushy',scale:1.8}),x,0,z,i*1.3));
 yield;
 // ---- shopfront: door posts and a header with the OPEN plate, a coir mat in the shop's colours, pavement outside, daylight in
 {const fz=front+.05;for(const e of [-1,1])b.box(.1,2.5,.14,C.graphite,DOOR.x+e*(DOOR.half+.05),1.25,fz);b.box(DOOR.half*2+.3,.07,.14,C.graphite,DOOR.x,2.5,fz).box(DOOR.half*2+.3,.025,.16,C.orange,DOOR.x,2.45,fz);
  b.box(.5,.26,.03,C.navy,DOOR.x-DOOR.half-.45,1.25,fz);D.print(PR.open,DOOR.x-DOOR.half-.45,1.25,fz+.02,.46,.23);
  b.box(W-DOOR.half,.05,.2,C.woodDark,-(W+DOOR.half)/2-.05,.525,fz).box(W-DOOR.half,.05,.2,C.woodDark,(W+DOOR.half)/2+.05,.525,fz);
  put('mat',doorMat(2.4,1.1,'#b98a5a',C.navy),DOOR.x,FY,front-.75);count('shopfront');
  const gnd=night?['#3a4160','#444c6e']:time==='sunset'?['#c9a184','#bb9478']:['#b9b3a2','#aaa594'];put('pavement',paveApron(46,34,{a:gnd[0],b:gnd[1],kerb:'',seed}),0,-.125,0);
  const posts=[-W,-5.4,-2.9,-DOOR.half,DOOR.half,2.9,5.4,W];
  for(let i=0;i<posts.length-1;i++){const x0=posts[i]+.08,x1=posts[i+1]-.08;if(night)windowPatch(pool,x0,x1,front+.3,-1.4,.2,'#3a2c12',-.118);else windowPatch(pool,x0,x1,front-.05,day?1.3:2.4,day?.35:1.1,day?'#1c170b':'#33200b',FY+.01);count('windowLight');}}
 // ceiling panels as their reflections in the polished boards
 {const c=night?'#201a0e':day?'#120f09':'#17110a';for(const z of [2.9,-3.2])for(let x=-5.6;x<=5.7;x+=3.7){floorReflection(pool,x,z,1.4,.26,c,FY+.012);count('panelReflection');}}
 yield;
 return {dress:yield* D.doneSteps(),obstacles,light:SHOP_COMIC_LIGHT[time],placed};}
