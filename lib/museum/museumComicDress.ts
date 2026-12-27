import {planter,football,COMIC_PAINT as K,type Kit} from '../town/comicProps';
import {ShopDresser,SHOP_PAINT as S,wornPath,lightPool,floorQuad,bunting,doorMat,type ShopDress} from '../town/comicShopInterior';
import {GALLERY_PAINT as G,GALLERY_PRINT as PR,FRAME_FACE,BENCH,DONATION,POST_SIGN_Y,CASE_BASE,galleryFloor,plankFloor,forecourt,rug,dadoRun,pictureRail,tallWindow,skylightPatches,wallGlow,
 pictureFrame,pictureLight,brassPlaque,wallSconce,clubPennant,clubScarf,ropeBarrier,plinthTrim,museumBench,guestBook,donationBox,postSign,ticketDeskSet,unpackingCrate,displayCase,pitchModel,type GalleryPrintSpec,type CaseKind} from '../town/comicGalleryInterior';
import {ROOM,WING,CASE,CASE_PLACES,DESK} from './museumLayout';
import {EXHIBITS,GALLERIES} from '../endgame/museum';
import {CylinderGeometry,CircleGeometry,IcosahedronGeometry} from 'three';
import type {TimeOfDay} from '../town/fishing/timeOfDay';
import type {RoomLight} from '../konbini/konbiniComicDress';
/**
 * The History Museum interior under the comic look (`?look=comic`, Nov 28 2026): what is placed where, the wording, the light by
 * time of day. A small, loved football museum: encaustic tiles in the hall and boards in the wing, a carpet runner worn down the
 * middle, a painted dado in each gallery's own colour, a picture rail, framed pictures with brass picture lights and plaques,
 * pennants and scarves of invented clubs, tall windows and a roof lantern (daylight patches at Day / Sunset, lamp pools at Night),
 * glass cases with lit interiors (boots through the ages, old leather balls, a match-day shelf, the Island Cup), a scale-model
 * pitch under glass behind a rope, a guest book, a donations ball-box, benches and plants.
 * The props are the gallery kit (lib/town/comicGalleryInterior.ts) and the shop kit; the room's FUNCTION is untouched and still
 * built by museumScene.ts: every exhibit, its sculpture, its label, the timeline wall and tiles, the guide and her stamp, the
 * World Cup ball plinth, the gallery signs. Nothing here states a fact: the added objects are object types (generic and true),
 * the pictures are wordless, and the names are our own (no real club, brand or player).
 */
export const MUSEUM_COMIC_LIGHT:Record<TimeOfDay,RoomLight>={
 day:{sky:'#efe6d2',upper:'#fff3e0',lower:'#f0d8b0',sun:'#fff1d8',hemi:1.25,direct:3.2,exposure:1.05},
 sunset:{sky:'#ecd3b4',upper:'#ffe2c8',lower:'#e0b088',sun:'#ffcf96',hemi:1.25,direct:3.0,exposure:1.05},
 night:{sky:'#2c3152',upper:'#cfcdf0',lower:'#7f7498',sun:'#ffe9c4',hemi:.98,direct:2.25,exposure:1},
};
/** The room's own paints under the comic look (the shipped gallery white goes flat under the look's lavender shade). */
export const MUSEUM_COMIC_PAINT={wall:'#f8ecd2',cap:'#5b4a60',skirt:'#7a5238',partition:'#c79a68',partitionCap:'#8a5f3f',sill:'#ead9b8',plinth:'#fbf1dc',plinthFoot:'#7a5238',desk:'#7d573c',deskFoot:'#523524',slab:'#b9a98c',label:'#fdf6e4',tile:'#f0e0c0'} as const;
/** Each gallery's dado paint (its own colour, deepened from the gallery's accent so the signs and the walls agree). */
export const GALLERY_DADO:Readonly<Record<string,string>>={laws:'#4a6bb0',worldcup:'#b8504a',kit:'#d3a242',hall:'#2f7a62',firsts:'#6a5673',tactics:'#3b8590',skills:'#c98a3e'};
/** Invented clubs (pennants, scarves, the poster). */
export const MUSEUM_CLUBS=[{name:'BEAN ROVERS',a:'#3f9f98',b:'#fbf7ee'},{name:'PALM ATHLETIC',a:'#e9644f',b:'#f4c542'},{name:'CORAL CAY FC',a:'#5b7fd0',b:'#fbf7ee'},{name:'HARBOUR TOWN',a:'#7c62c4',b:'#f4c542'},
 {name:'LIGHTHOUSE WANDERERS',a:'#2f5f8f',b:'#e9644f'},{name:'SUMMIT ALBION',a:'#6aa85c',b:'#fbf7ee'}] as const;
export function museumPrintSpec(guide='Ada'):GalleryPrintSpec{const ink='#3a2f3d',cream='#fbf3df',C=MUSEUM_CLUBS;
 return {ink,cream,sepia:'#a98a5c',kits:[C[0].a,C[1].a,C[2].a],
  poster:{title:'CUP FINAL',home:C[0].name,away:C[1].name,lines:['Island Ground','Saturday, 3 o’clock'],bg:'#f6e7c4',fg:ink,accent:'#b8504a'},
  scarves:C.slice(0,4).map(c=>({name:c.name,a:c.a,b:c.b})),
  labels:[{title:'MATCH BOOTS',sub:'Ankle-high to feather-light',bg:cream,fg:ink},{title:'LEATHER BALLS',sub:'Laced and stitched by hand',bg:cream,fg:ink},{title:'MATCH DAY',sub:'Rattle, whistle, rosette, scarf',bg:cream,fg:ink},{title:'THE ISLAND CUP',sub:'Our own cup: every bean can win it',bg:'#2f7a62',fg:cream}],
  plan:{title:'THE GALLERIES',rows:GALLERIES.map(g=>({name:g.title,dot:GALLERY_DADO[g.id]??ink})),bg:cream,fg:ink},
  notice:{title:'PLEASE WALK',lines:['Save your sprint','for the pitch','Look, read, ask '+guide],bg:cream,fg:ink,accent:'#2f7a62'},
  small:[{title:'DONATIONS',sub:'New nets for the Saturday pitch',bg:'#f4c542',fg:ink},{title:'GUEST BOOK',sub:'Tell us your favourite goal',bg:cream,fg:ink}],
  tag:{text:'FREE FOR EVERY BEAN',bg:'#2f7a62',fg:cream},crest:{top:'HISTORY',bottom:'MUSEUM',bg:'#2f7a62',fg:cream,accent:'#f4c542'}};}
export type MuseumObstacle={minX:number;maxX:number;minZ:number;maxZ:number};
export type MuseumDress={dress:ShopDress;obstacles:MuseumObstacle[];light:RoomLight;placed:Record<string,number>;
 /** Triangles of the lit props by name (review notes, tests/comic-museum.cjs). */
 tris:Record<string,number>};
/** 1 for a dressing vertex that hangs on the wing's east wall (the wall the cutaway opens when you stand behind it in the hall). */
export const museumDressCut=(x:number,_y:number,z:number)=>x>WING.x1-.36&&x<WING.x1&&Math.abs(z)>WING.open-.2?1:0;
/** The decor cases: kind, centre, size along its own x, yaw (0 = faces +z, −π/2 = faces −x), label cell. */
export const MUSEUM_DECOR_CASES:readonly {kind:CaseKind;x:number;z:number;w:number;d:number;yaw:number;label:number;tall?:number}[]=[
 {kind:'boots',x:3.55,z:.58,w:1.5,d:.6,yaw:0,label:0},{kind:'balls',x:11.3,z:5.75,w:1.5,d:.6,yaw:-Math.PI/2,label:1},
 {kind:'matchday',x:WING.x1-.5,z:10.2,w:1.5,d:.6,yaw:-Math.PI/2,label:2},{kind:'trophy',x:-6.4,z:5.9,w:.86,d:.86,yaw:0,label:3,tall:.86}];
/** The scale-model pitch (hall centre, behind a rope). */
export const MUSEUM_MODEL={x:0,z:-3.4,w:2.3,d:1.5,rope:.55} as const;
const H=Math.PI/2;
/** perf-dec23: built in pieces (each `yield` = a slice of the room's background build). */
export function* dressMuseumSteps(time:TimeOfDay):Generator<undefined,MuseumDress,void>{
 const D=new ShopDresser(),obstacles:MuseumObstacle[]=[],placed:Record<string,number>={},tris:Record<string,number>={},seed=23,M=MUSEUM_COMIC_PAINT,day=time==='day',night=time==='night';
 const count=(k:string)=>{placed[k]=(placed[k]??0)+1;};
 const put=(name:string,k:Kit,x:number,y:number,z:number,yaw=0,s=1)=>{tris[name]=(tris[name]??0)+k.triangles;D.put(k,x,y,z,yaw,s);count(name);};
 const solid=(x:number,z:number,hx:number,hz:number)=>obstacles.push({minX:x-hx,maxX:x+hx,minZ:z-hz,maxZ:z+hz});
 const W=ROOM.halfW,Dp=ROOM.halfD,WX0=WING.x0,WX1=WING.x1,WZ1=WING.z1,WCX=(WX0+WX1)/2,WCZ=(WZ1-Dp)/2,FY=.006,pool=()=>D.use('pool');
 // ---- floors: encaustic tiles in the hall, boards in the wing, a walnut threshold between, slabs outside --------------------
 put('floor',galleryFloor(W*2,Dp*2,{a:M.tile,b:'#e1c69a',accent:'#cf8163',border:'#a97c58',seed}),0,FY,0);
 put('floor',plankFloor(WX1-WX0,WZ1+Dp,{paints:['#c99a66','#b47f4c','#dbb07c','#bd8a55','#d0a06a','#a9764a'],border:'#7a5238',board:.6,len:3,seed}),WCX,FY,WCZ);
 {const b=D.use('body');b.box(.36,.012,WING.open*2,'#7a5238',WX1,FY+.004,0).box(.06,.016,WING.open*2,G.brass,WX1-.2,FY+.006,0).box(.06,.016,WING.open*2,G.brass,WX1+.2,FY+.006,0);}
 yield;
 {const g=night?['#3a4160','#444c6e']:day?['#b9b3a2','#aaa594']:['#c9a184','#bb9478'];put('forecourt',forecourt(60,44,{a:g[0],b:g[1],slab:4,seed}),-4.5,-.125,6);
  const b=D.use('body');b.box(3.4,.02,5,night?'#565e86':day?'#d8d0bc':'#e2bd9c',0,-.11,Dp+2.7);put('mat',doorMat(2.2,1,'#b98a5a','#2f7a62'),ROOM.doorX,FY,Dp-.75);
  const lawn=night?'#3d5a5c':day?'#8fc46a':'#b3b56c',hedge=night?'#2f4a4c':day?'#5f9f58':'#7f9a52',hedgeL=night?'#3b5c5a':day?'#7dbb68':'#a2b266';
  for(const [x0,x1] of [[-11.6,-2.3],[2.3,15.5]] as const){floorQuad(b,[[x0,Dp+2.2],[x1,Dp+2.2],[x1,Dp+16],[x0,Dp+16]],-.105,lawn);b.box(x1-x0,.5,.5,hedge,(x0+x1)/2,.13,Dp+2.2).box(x1-x0-.06,.06,.44,hedgeL,(x0+x1)/2,.4,Dp+2.2);count('hedge');
}
  for(const sx of [-1,1]){const lx=sx*2.55,lz=Dp+4.4;b.cyl(.12,.15,.1,'#3f4650',lx,-.07,lz,8).cyl(.04,.05,2.3,'#3f4650',lx,1.05,lz,6).cyl(.1,.05,.08,'#3f4650',lx,2.22,lz,6);D.use('glow').add(new IcosahedronGeometry(.19,1),night?'#fff0c2':'#fbf3df',lx,2.42,lz);count('lamp');
   if(night)lightPool(pool(),lx,lz,1.7,1.2,'#2a2010',-.09);}
  put('planter',planter(seed+1,{pot:'tall',plant:'bushy',scale:1.5}),-2.1,-.12,Dp+.9);put('planter',planter(seed+2,{pot:'tall',plant:'bushy',scale:1.5}),2.1,-.12,Dp+.9);
}
 yield;
 // ---- the visitors' path: a carpet runner from the door through the aisle, worn pale down its middle; a worn track on to the wing
 put('runner',rug(8.6,1.7,'#a8424a','#7d2c36',G.brassL),0,FY+.002,2.3,H);
 put('worn',wornPath([[0,6.1],[0,3.2],[0,-1.4]],.62,'#b4575a','#bf6c68',seed),0,FY+.012,0);
 put('worn',wornPath([[-1.2,-1.5],[-6,-2.6],[-11.4,-2.2]],.8,'#ead8b4','#eedfc0',seed+2),0,FY,0);
 put('runner',rug(12.4,1.15,'#3b8590','#2b6470',G.brassL),-15.2,FY+.002,3.7,H);put('worn',wornPath([[-15.2,-2],[-15.2,3.6],[-15.2,9.4]],.5,'#4d959e','#5fa3aa',seed+4),0,FY+.012,0);
 put('rug',rug(3.6,2,'#2f7a62','#22594a',G.brassL),-16.6,FY+.002,15.6);
 yield;
 // ---- walls: a dado in each gallery's colour, a picture rail, wall caps are the scene's --------------------------------------
 const zB=-Dp+.004,xE=W-.004,xWE=WX1-.124;
 const dado=(gal:string,x:number,z:number,len:number,yaw=0)=>{put('dado',dadoRun(len,{panel:GALLERY_DADO[gal],rail:M.skirt}),x,0,z,yaw);};
 dado('firsts',WX0,zB,WX1-.12-WX0);dado('laws',WX1+.12,zB,-2.6-WX1-.12);dado('hall',-2.6,zB,5.2);dado('worldcup',2.6,zB,W-2.6);
 dado('worldcup',xE,-Dp,Dp-.12,-H);dado('kit',xE,.12,Dp-.12,-H);dado('firsts',xWE,-Dp,Dp-WING.open,-H);dado('skills',xWE,WING.open,10.3-WING.open,-H);dado('hall',xWE,10.3,WZ1-10.3,-H);
 put('rail',pictureRail(W-WX0,M.skirt),WX0,3.14,zB);put('rail',pictureRail(Dp*2,M.skirt),xE,3.14,-Dp,-H);put('rail',pictureRail(WZ1-WING.open,M.skirt),xWE,3.14,WING.open,-H);
 {const b=D.use('body'),pz=ROOM.partitionZ+.125,ph=ROOM.partitionH;for(const x of [-10.12,-8.9,-7.5,-6.1,-4.95,-3.75,-1.88,1.88,4.6,5.8,7,8.2,9.4,10.6,11.8])b.box(.07,ph-.14,.02,M.partitionCap,x,ph/2,pz);
  for(const [x0,x1] of [[ROOM.partitionWest,-ROOM.aisleHalf],[ROOM.aisleHalf,W]] as const)b.box(x1-x0,.03,.03,G.brass,(x0+x1)/2,ph-.12,pz);count('battens');
  MUSEUM_CLUBS.slice(0,5).forEach((c,i)=>put('pennant',clubPennant(i*5+2,c.b==='#fbf7ee'?c.a:c.b,c.b==='#fbf7ee'?c.b:c.a,.5,.34),5.2+i*1.2,1.3,pz+.01));}
 yield;
 // ---- pictures (wordless), each with a picture light and a brass plaque; the frieze and the crest over the timeline wall -----
 const glowC=night?'#2a2010':'#0a0803';
 const hang=(cell:{x:number;y:number;w:number;h:number},x:number,y:number,z:number,w:number,yaw:number,frame:string,fs:number)=>{const h=w*cell.h/cell.w,sx=Math.sin(yaw),cz=Math.cos(yaw);
  put('frame',pictureFrame(w,h,fs,frame),x,y,z,yaw);D.print(cell,x+sx*FRAME_FACE,y,z+cz*FRAME_FACE,w,h,yaw);const L=pictureLight(w);put('pictureLight',L.body,x,y+h/2+.07,z,yaw);D.lit(L.glow,x,y+h/2+.07,z,yaw);
  put('plaque',brassPlaque(.3,.1),x,y-h/2-.2,z,yaw);wallGlow(pool(),x+sx*.07,y+.1,z+cz*.07,w*.62,glowC,yaw);};
 hang(PR.land[1],-8.45,1.98,zB,.92,0,G.brass,1);hang(PR.portrait[1],-5.55,2.0,zB,.62,0,G.walnut,5);
 hang(PR.land[0],5.75,1.98,zB,.92,0,G.walnut,2);hang(PR.land[2],8.65,1.98,zB,.92,0,G.brass,3);
 hang(PR.portrait[0],-17.95,2.0,zB,.64,0,G.brass,4);hang(PR.portrait[2],-15.15,2.0,zB,.62,0,'#3a2f3d',7);
 hang(PR.land[3],xWE,1.95,7.7,.9,-H,G.brass,8);
 D.print(PR.frieze,0,2.74,zB+.012,3.9,3.9/8);{const b=D.use('body');b.box(4.02,.03,.03,G.brass,0,2.74+.26,zB+.015).box(4.02,.03,.03,G.brass,0,2.74-.26,zB+.015);count('frieze');}
 D.print(PR.crest,0,3.3,zB+.03,.56,.56);{D.use('body').add(new CylinderGeometry(.31,.31,.03,16).rotateX(H),G.brass,0,3.3,zB+.012);count('crest');}
 D.print(PR.frieze,xE-.012,3.39,4,3.2,.4,-H);count('frieze');
 yield;
 // ---- pennants and scarves of invented clubs, bunting down the side walls ---------------------------------------------------
 {const C=MUSEUM_CLUBS;let i=0;for(const x of [-20.3,-19.55,-13.9,-13.2,-11.1,-10.3,-9.5,9.5,10.2,10.9]){const c=C[i%C.length];put('pennant',clubPennant(i*3+1,c.a,c.b,.74+((i*7)%3)*.08,.46),x,3.02,zB+.01);i++;}
  const scarf=(k:number,x:number,y:number,z:number,yaw:number)=>{const c=C[k];put('scarf',clubScarf(1.5,c.a,c.b,k+2),x,y,z,yaw);D.print(PR.scarf[k],x+Math.sin(yaw)*.022,y-.03,z+Math.cos(yaw)*.022,1.0,.125,yaw);};
  scarf(0,-3.05,3.0,zB+.004,0);scarf(1,3.05,3.0,zB+.004,0);scarf(2,xWE,2.45,12.6,-H);scarf(3,xWE,2.45,15.6,-H);
  put('bunting',bunting(WZ1-WING.open-.6,seed+5,[...C.map(c=>c.a),S.cream]),xWE-.05,3.06,WING.open+.3,-H);}
 yield;
 // ---- tall windows in the east wall (the sky of the hour in the panes), their light on the floor; the roof lantern's patches --
 {const pane=night?'#27305a':day?'#bfe6f2':'#ffc98f',P=pool(),c=day?'#1a160b':'#33200b';
  for(const z of [-5.7,-2.5,7.05]){const Wn=tallWindow(1.25,1.45,M.label,pane);put('window',Wn.body,xE,1.3,z,-H);D.lit(Wn.glow,xE,1.3,z,-H);
   if(!night){const reach=day?1.7:4.4,skew=day?.5:1.5;floorQuad(P,[[W-.1,z-.6],[W-.1,z+.6],[W-.1-reach,z+.6+skew],[W-.1-reach,z-.6+skew]],.024,c);count('windowLight');}
   else if(z<0){const b=D.use('glow');for(let k=0;k<3;k++)b.box(.03,.03,.03,'#f6f0d8',xE-.02,2.0+(Math.abs(k*37+Math.round(z*10))%7)*.09,z-.4+k*.36);}}
  if(!night){const sx=day?.18:.75,st=day?1:1.55;skylightPatches(P,-4.4,6.9,3,2,.92,.16,sx,st,c);skylightPatches(P,3.9,-1.2,3,2,.92,.16,sx,st,c);skylightPatches(P,-19.3,11.2,3,2,.92,.16,sx,st,c);skylightPatches(P,-18.6,-2.6,2,2,.92,.16,sx,st,c);count('skylight');}}
 yield;
 // ---- wall lamps: sconces along the back wall and the side walls; at Night their glow on the wall and a pool on the floor -----
 {const lampWall=night?'#2e2410':'#0c0903',lampFloor='#221a0a';
  const sconce=(i:number,x:number,z:number,yaw:number,shade:string)=>{const L=wallSconce(i,shade),sx=Math.sin(yaw),cz=Math.cos(yaw);put('sconce',L.body,x,2.3,z,yaw);D.lit(L.glow,x,2.3,z,yaw);wallGlow(pool(),x+sx*.02,2.34,z+cz*.02,night?.72:.36,lampWall,yaw);if(night)lightPool(pool(),x+sx*.9,z+cz*.9,1.25,.8,lampFloor,.026);};
  [-18.95,-12.5,-11.6,-2.85,2.85,11.55].forEach((x,i)=>sconce(i,x,zB,0,i%2?'#3f8f6a':'#d98a4e'));[-.9,3.9].forEach((z,i)=>sconce(i+7,xE,z,-H,'#d98a4e'));[6.2,9.3,14.1,17.1].forEach((z,i)=>sconce(i+11,xWE,z,-H,i%2?'#d98a4e':'#3f8f6a'));
  // Night: every exhibit under its own spot (a stepped pool on the floor in front of the plinth), the door light on the forecourt
  if(night){const b=pool();for(const e of EXHIBITS){const p=CASE_PLACES[e.id];if(p)for(const k of [1,.55])b.add(new CircleGeometry(1,10).rotateX(-H).scale(1.05*k,1,.8*k),'#2a200c',p.x,.026+(1-k)*.004,p.z+.35);}count('spots');floorQuad(pool(),[[-1.2,Dp+.1],[1.2,Dp+.1],[2.2,Dp+3.4],[-2.2,Dp+3.4]],-.09,'#3a2c12');}}
 yield;
 // ---- the exhibits' plinths: a wood kick board in the gallery's colour, a brass lip, a brass plaque on the side ---------------
 {const top=CASE.plinthH+.04;for(const e of EXHIBITS){const p=CASE_PLACES[e.id];if(!p)continue;put('plinthTrim',plinthTrim(CASE.w,CASE.d,top,GALLERY_DADO[e.gallery]??G.brass),p.x,0,p.z);put('plaque',brassPlaque(.3,.1),p.x-CASE.w/2-.002,.6,p.z,-H);}}
 yield;
 // ---- glass cases with lit interiors --------------------------------------------------------------------------------------------
 for(const c of MUSEUM_DECOR_CASES){const k=displayCase(c.kind,c.w,c.d,seed+c.label,{tall:c.tall,felt:c.kind==='trophy'?'#3b5f8f':c.kind==='balls'?'#7d2c36':G.felt}),sx=Math.sin(c.yaw),cz=Math.cos(c.yaw);
  put('case',k.body,c.x,0,c.z,c.yaw);D.lit(k.glow,c.x,0,c.z,c.yaw);D.pane(k.glass,c.x,0,c.z,c.yaw);D.print(PR.label[c.label],c.x+sx*(c.d/2+.022),CASE_BASE*.5,c.z+cz*(c.d/2+.022),.5,.25,c.yaw);
  const hx=Math.abs(cz)>.5?c.w/2:c.d/2,hz=Math.abs(cz)>.5?c.d/2:c.w/2;solid(c.x,c.z,hx+.03,hz+.03);lightPool(pool(),c.x+sx*(c.d/2+.5),c.z+cz*(c.d/2+.5),Math.abs(cz)>.5?c.w*.6:.6,Math.abs(cz)>.5?.5:c.w*.6,night?'#1e1809':'#0c0a05',.026);}
 {const c=MUSEUM_DECOR_CASES[3];put('rope',ropeBarrier([[c.x-.95,c.z+1.0],[c.x+.95,c.z+1.0]]),0,0,0);solid(c.x,c.z+1.0,1.08,.14);}
 yield;
 // ---- the scale-model pitch under glass, roped off on all four sides ------------------------------------------------------------
 {const m=MUSEUM_MODEL,k=pitchModel(m.w,m.d,[MUSEUM_CLUBS[1].a,MUSEUM_CLUBS[2].a]);put('model',k.body,m.x,0,m.z);D.lit(k.glow,m.x,0,m.z);D.pane(k.glass,m.x,0,m.z);
  const hx=m.w/2+m.rope,hz=m.d/2+m.rope;put('rope',ropeBarrier([[m.x-hx,m.z+hz],[m.x+hx,m.z+hz],[m.x+hx,m.z-hz],[m.x-hx,m.z-hz],[m.x-hx,m.z+hz]]),0,0,0);solid(m.x,m.z,hx+.08,hz+.08);
  lightPool(pool(),m.x,m.z+hz+.2,1.9,.6,night?'#1e1809':'#0c0a05',.026);}
 yield;
 // ---- the ticket desk: bell, ticket roll, banker's lamp, gallery maps; the "free" tent card; the donations ball-box; the plan --
 {const k=ticketDeskSet(seed);put('deskSet',k.body,DESK.x-.3,DESK.h,DESK.z);D.lit(k.glow,DESK.x-.3,DESK.h,DESK.z);
  const b=D.use('body');b.box(.5,.14,.02,M.label,DESK.x-.62,DESK.h+.07,DESK.z+.24,-.25);D.print(PR.tag,DESK.x-.62,DESK.h+.072,DESK.z+.252,.46,.115,0,-.25);count('tentCard');
  for(const s of [-1,1])b.box(.05,DESK.h-.02,DESK.d+.03,M.deskFoot,DESK.x+s*(DESK.w/2-.02),(DESK.h-.02)/2,DESK.z);b.box(DESK.w+.08,.04,DESK.d+.08,G.brass,DESK.x,DESK.h-.02,DESK.z).box(DESK.w+.04,.1,DESK.d+.04,M.deskFoot,DESK.x,.05,DESK.z);
  if(night)lightPool(pool(),DESK.x,DESK.z+.9,1.5,.7,'#221a0a',.026);
  const dx=5.15,dz=5.85,dn=donationBox(seed);put('donations',dn.body,dx,0,dz);D.pane(dn.glass,dx,0,dz);D.print(PR.small[0],dx,DONATION.h*.55,dz+DONATION.w/2+.006,.4,.15);solid(dx,dz,DONATION.w/2+.04,DONATION.w/2+.04);
  const px=6.6,pz=6.75;put('planBoard',postSign(1.06,.4),px,0,pz);D.print(PR.plan,px,POST_SIGN_Y,pz+.02,1.04,.39);solid(px,pz,.2,.14);
  const gx=-3.5,gz=6.75;put('guestBook',guestBook(seed),gx,0,gz);D.print(PR.small[1],gx,.56,gz+.06,.36,.135);solid(gx,gz,.3,.24);
  const nx=-2.3,nz=1.05;put('notice',postSign(.42,.32),nx,0,nz);D.print(PR.notice,nx,POST_SIGN_Y,nz+.02,.42,.315);solid(nx,nz,.16,.12);}
 yield;
 // ---- benches, plants, the crate being unpacked, the chalk board on its easel ------------------------------------------------
 put('bench',museumBench(1.8,seed),-9.0,0,6.5);solid(-9.0,6.5,.92,BENCH.d/2+.02);
 put('bench',museumBench(1.7,seed+1,'#2f7a62'),W-.5,0,-4.05,H);solid(W-.5,-4.05,BENCH.d/2+.02,.87);
 put('bench',museumBench(1.9,seed+2,'#3b5f8f'),-16.6,0,16.1);solid(-16.6,16.1,.97,BENCH.d/2+.02);
 put('bench',museumBench(1.6,seed+3),WX0+.55,0,4.3,H);solid(WX0+.55,4.3,BENCH.d/2+.02,.82);
 for(const [i,x,z,pot,plant,s] of [[1,W-.6,Dp-.65,'tall','bushy',1.7],[3,-3.3,-Dp+.48,'tall','bushy',1.35],[4,3.3,-Dp+.48,'tall','bushy',1.35],[5,WX0+.6,WZ1-.6,'tall','bushy',1.7],
   [6,WX1-.65,WZ1-.6,'barrel','rosette',1.4]] as const){put('plant',planter(seed+i*3,{pot,plant,scale:s}),x,0,z);solid(x,z,.24,.24);}
 put('crate',unpackingCrate(seed),WX0+1.25,0,WZ1-1.5,.25);solid(WX0+1.4,WZ1-1.5,.85,.5);
 {const ex=WX0+.95,ez=-.55,b=D.use('body'),yaw=.35,sx=Math.sin(yaw),cz=Math.cos(yaw);for(const s of [-1,1])b.beam([ex+s*.36*cz,0,ez-s*.36*sx],[ex+s*.1*cz-sx*.12,1.75,ez-s*.1*sx-cz*.12],.045,.04,K.wood);
  b.beam([ex-sx*.75,0,ez-cz*.75],[ex-sx*.14,1.7,ez-cz*.14],.045,.04,K.woodD).box(.8,.04,.09,K.wood,ex+sx*.02,.72,ez+cz*.02,0,yaw).box(.76,1.0,.03,K.woodD,ex,1.24,ez,-.1,yaw);
  D.print(PR.portrait[3],ex+sx*.03,1.24,ez+cz*.03,.7,.93,yaw,-.1);b.kit(football(.11),ex+.55,.11,ez+.3);count('easel');solid(ex,ez-.2,.5,.5);}
 return {dress:yield* D.doneSteps(),obstacles,light:MUSEUM_COMIC_LIGHT[time],placed,tris};
}
export function dressMuseum(time:TimeOfDay):MuseumDress{const it=dressMuseumSteps(time);let r=it.next();while(!r.done)r=it.next();return r.value;}
