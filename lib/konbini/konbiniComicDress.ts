import {crate,planter,aFrame,A_FRAME_TILT,COMIC_PAINT as K,type Kit} from '../town/comicProps';
import {ShopDresser,SHOP_PRINT as PR,SHOP_PAINT as S,TOPPER,CHEST,shopFloor,wornPath,wallCap,paveApron,floorReflection,pendantLamp,lightPool,windowPatch,floorQuad,aisleTopper,shelfTalker,crateStack,mopBucket,floorSign,luckyBean,iceChest,
 spinnerRack,newsRack,bunting,ballBin,corkBoard,doorMat,basketStack,umbrellaBin,tillSet,sweetStand,coinJar,wallClock,wallShelf,paperBox,SHOP_POPS,type ShopDress,type ShopPrintSpec} from '../town/comicShopInterior';
import {CylinderGeometry} from 'three';
import type {KonbiniVariant,Fixture} from './konbiniVariants';
import {gondolaFacings} from './productMeshes';
import type {TimeOfDay} from '../town/fishing/timeOfDay';
/**
 * The Konbini interior under the comic look (`?look=comic`, Nov 28 2026): what is placed where, the wording, the light by time of
 * day. The props are the shared shop-interior kit (lib/town/comicShopInterior.ts); the room's function (fixtures, products, POIs,
 * the cashier) is untouched and still built by konbiniScene.ts. Everything hangs off the variant's own fixtures, plus a short
 * hand-placed list mirrored for Coral Cay (its room is the mirror image), so the two stores stay one engine.
 * Wording is ours and teaches something small: a throw-in's three rules (Law 15), ninety minutes, water at half-time.
 */
/** `sky` is the backdrop: the pavement covers the street in the wide view, so it shows only where a close-up's far plane cuts the
 *  room: a calm wall tone by day, dusk blue at night. */
export type RoomLight={sky:string;upper:string;lower:string;sun:string;hemi:number;direct:number;exposure:number};
/** The island's comic presets (islandLighting.ts) indoors: the shop's own lamps are the key light at night, so night keeps a
 *  bright warm key under a cool fill, and only the street outside goes dark. */
export const KONBINI_COMIC_LIGHT:Record<TimeOfDay,RoomLight>={
 day:{sky:'#efe6d2',upper:'#fff3e0',lower:'#f0d8b0',sun:'#fff1d8',hemi:1.25,direct:3.3,exposure:1.05},
 sunset:{sky:'#ecd3b4',upper:'#ffe2c8',lower:'#e0b088',sun:'#ffcf96',hemi:1.25,direct:3.1,exposure:1.05},
 night:{sky:'#3a3f66',upper:'#d8d6f4',lower:'#8f84a8',sun:'#fff0d2',hemi:1.15,direct:2.7,exposure:1},
};
/** Fitting paints under the comic look (merged over the variant's palette): warm creams instead of cool greys. */
export const KONBINI_COMIC_PAINT:Record<'main'|'cay',Partial<KonbiniVariant['palette']>>={main:{shelf:'#f2e9d6',wall:'#fcf3df',counterTop:'#f7edd6',grout:'#cfc6b0'},cay:{shelf:'#f6ead2',grout:'#d9c4a0'}};
/** Each aisle's own shelf-edge strip and end-panel paint (the shipped look paints them all alike). */
export const KONBINI_AISLE_PAINT:Record<'snacks'|'sweets'|'gear',{tag:string;end:string}>={snacks:{tag:'#ffd35c',end:'#2f8f8a'},sweets:{tag:'#f6a08c',end:'#d9624e'},gear:{tag:'#9db2ea',end:'#4f63ad'}};
export function konbiniPrintSpec(shop:'main'|'cay',cashier:string):ShopPrintSpec{const teal='#2f8f8a',yellow='#ffd35c',coral='#f07a5f',cream='#fff6dc',ink='#1f3d3a',blue='#5b6fb8',cay=shop==='cay';
 return {ink,cream,
  boards:[{title:'SNACKS',sub:'Half-time fuel',bg:teal,fg:cream},{title:'SWEETS',sub:'After the final whistle',bg:coral,fg:cream},{title:'TOYS & GEAR',sub:'Balls, cones, card packs',bg:blue,fg:cream},{title:'RICE & BENTO',sub:'Fuel for 90 minutes',bg:yellow,fg:ink}],
  posters:[{kind:'match',title:cay?'BEACH CUP':'CAY CUP',lines:['5-A-SIDE',"Sunday, 10 o'clock",cay?'Coral Cay sand pitch':'Island Square pitch','All beans welcome'],bg:cream,fg:ink,accent:'#4f9d5a'},
   {kind:'law',title:'THROW-IN',lines:['Both hands','From behind your head','Both feet on the ground'],bg:'#dff1ee',fg:ink,accent:coral},
   {kind:'wanted',title:'KEEPER WANTED',lines:['Bean Rovers under-10s','Training on Tuesdays','Bring your gloves'],bg:yellow,fg:ink,accent:teal},
   {kind:'lost',title:'LOST BOOT',lines:['One left boot, size 3','Last seen by the far post',`Ask ${cashier}`],bg:'#fbe3da',fg:ink,accent:blue}],
  talkers:[['GOLAZO CHIPS',coral,cream],['NUTMEG NUTS','#c98a3a',cream],['HAT-TRICK GUM','#e2578a',cream],['CORNER CORN',yellow,ink],['VOLLEY JELLY','#8ccf5a',ink],['KEEPER GUMMIES',teal,cream],['RABONA RAMUNE','#5fb8f2',ink],['EXTRA-TIME TEA','#7c62c4',cream]].map(([name,bg,fg])=>({name,bg,fg})),
  labels:[{title:'HOT CASE',sub:'Fresh at kick-off',bg:coral,fg:cream},{title:'ICE POPS',sub:'Hat-trick: 3 flavours',bg:'#dff6fb',fg:'#1f5f7a'},{title:'STICKERS',sub:'Swap your doubles',bg:yellow,fg:ink},{title:'FRESH TODAY',sub:'Made this morning',bg:cream,fg:teal}],
  menu:{title:'MATCH-DAY MENU',lines:['Water first, every half','Rice ball before the game','Banana at half-time','Hot bun after the whistle','Ask for your stamp!'],bg:'#243c3a',fg:cream,accent:yellow},
  chalk:{lines:['HALF-TIME','SNACKS','cold drinks','hot buns','come on in']},mark:{top:cay?'CORAL CAY':'ISLAND',bottom:'KONBINI',bg:teal,fg:cream,accent:yellow},open:{text:'OPEN',bg:coral,fg:cream}};}
export type KonbiniDress={dress:ShopDress;obstacles:{minX:number;maxX:number;minZ:number;maxZ:number}[];light:RoomLight;
 /** Counts for the review notes and tests/comic-konbini.cjs. */
 placed:Record<string,number>};
const H=Math.PI/2;
export function dressKonbini(V:KonbiniVariant,time:TimeOfDay):KonbiniDress{
 const D=new ShopDresser(),P=V.palette,cay=V.shop==='cay',mx=cay?-1:1,obstacles:KonbiniDress['obstacles']=[],placed:Record<string,number>={},seed=cay?41:17;
 const count=(k:string)=>{placed[k]=(placed[k]??0)+1;};
 const at=(f:{x:number;z:number;yaw:number},lx:number,lz:number)=>({x:f.x+lx*Math.cos(f.yaw)+lz*Math.sin(f.yaw),z:f.z-lx*Math.sin(f.yaw)+lz*Math.cos(f.yaw)});
 const put=(name:string,k:Kit,x:number,y:number,z:number,yaw=0,s=1)=>{D.put(k,x,y,z,yaw,s);count(name);};
 const solid=(x:number,z:number,hx:number,hz:number)=>obstacles.push({minX:x-hx,maxX:x+hx,minZ:z-hz,maxZ:z+hz});
 const day=time==='day',night=time==='night';
 // ---- shell: one flat tiled floor with a worn line from the door to the till and along the fridge, wall caps, pavement outside
 put('floor',shopFloor(16,12,cay?{a:'#f8e9c8',b:'#efd6ac',accent:'#f2a98f',border:'#d3b98c',seed}:{a:'#f7ecd2',b:'#d3e9df',accent:'#86cdc1',border:'#b3c9c1',seed}),0,.016,0);
 {const o=cay?'#ead9b6':'#e6e2d0',i=cay?'#e0cda6':'#dcd7c4';
  put('worn',wornPath([[V.doorX,5.2],[V.doorX,3.6],[V.pay.x-mx*.2,V.pay.z+.4],[V.pay.x-mx*.1,V.pay.z-.4]],.8,o,i,seed),0,.016,0);
  const fr=V.fixtures.find(f=>f.kind==='fridgeWall')!,hl=(fr.len??2)/2-.5;put('worn',wornPath([[fr.x-hl,-4.45],[fr.x+hl,-4.45]],.9,o,i,seed+3),0,.016,0);}
 {const b=D.use('body'),low=-mx*8.1;wallCap(b,-8.2,-6.1,8.2,-6.1,3.6,.2);wallCap(b,-low,-6.1,-low,6.1,3.6,.2);wallCap(b,low,-6.1,low,6.1,.5,.2,P.trim);
  for(const z of [-6,-3,0,3])b.box(.12,1.1,.14,'#c9d2d0',low,.55,z);
  wallCap(b,-8.2,6.05,V.doorX-1.2,6.05,.5,.18,P.trim);wallCap(b,V.doorX+1.2,6.05,8.2,6.05,.5,.18,P.trim);}
 {const g=night?['#3a4160','#444c6e']:time==='sunset'?['#c9a184','#bb9478']:['#b9b3a2','#aaa594'];
  put('pavement',paveApron(46,40,{a:g[0],b:g[1],kerb:'',seed}),0,-.125,0);
  // the street: a kerb, the road and its dashed centre line, a zebra crossing in line with the door
  const r=night?['#565e80','#2c3150','#8e94b8']:time==='sunset'?['#e0c4a8','#94807e','#f1dcc0']:['#d8d4c6','#8b929c','#eef0ea'],b=D.use('body');
  b.box(46,.1,.24,r[0],0,-.1,8.75).box(46,.02,9.6,r[1],0,-.13,13.65);for(let x=-21;x<=21;x+=3)b.box(1.5,.02,.14,r[2],x,-.124,12.6);
  for(let i=0;i<5;i++)b.box(.42,.02,2.4,r[2],V.doorX-1.7+i*.85,-.124,10.4);count('street');}
 {const b=D.use('body'),x=mx*7.985,tile=cay?'#f0d3a8':'#cfe6de';b.box(.02,1.3,12.0,tile,x,.81,0).box(.035,.07,12.0,P.trim,x-mx*.008,1.48,0);for(let z=-5.4;z<6;z+=1.2)b.box(.024,1.3,.03,cay?'#e2bf8e':'#b9d6cc',x-mx*.004,.81,z);}
 // match-day bunting along the wall the camera faces, above the clock and the shelves
 put('bunting',bunting(11.2,seed,[P.trim,P.trim2,'#f07a5f',S.cream,'#5b6fb8']),mx*7.93,3.12,cay?-5.6:5.6,cay?-H:H);
 D.print(PR.open,V.doorX+mx*2.1,.27,6.146,.72,.36);
 put('mat',doorMat(2.2,1.1,'#b98a5a',cay?'#b9603f':'#2d5a55'),V.doorX,0,5.2);
 // ---- per fixture
 let gondolas=0,talk=0;
 for(const f of V.fixtures){const len=f.len??2,hl=len/2,yaw=f.yaw;
  if(f.kind==='gondola'){const board=f.stock==='gear'?2:f.stock==='sweets'?1:0,w=Math.min(1.6,len-.6);
   put('topper',aisleTopper(w,KONBINI_AISLE_PAINT[f.stock??'snacks'].end),f.x,1.75,f.z,yaw);const py=1.75+TOPPER.lift+TOPPER.h/2;
   for(const s of [1,-1]){const p=at(f,0,s*.03);D.print(PR.board[board],p.x,py,p.z,w,TOPPER.h,yaw+(s>0?0:Math.PI));}
   // shelf talkers on the front edges: a different product name and card colour at each, never level with its neighbour
   const n=Math.max(2,Math.round(len/2.2));for(let i=0;i<n;i++){const lx=-hl+len*(i+.5)/n+(i%2?.22:-.18),row=(i+gondolas)%3,y=.38+row*.42+.03,p=at(f,lx,.47);
    put('talker',shelfTalker(seed+talk*3.7,.32,.09),p.x,y,p.z,yaw);const q=at(f,lx,.504);D.print(PR.talker[talk%8],q.x,y-.055,q.z,.32,.08,yaw);talk++;}
   // price tickets on the front edge strips: one per facing, the odd one a red offer ticket
   {const b=D.use('body'),nf=gondolaFacings(len);for(let r=0;r<3;r++)for(let i=0;i<nf;i++){const lx=-hl+.25+i*(len-.5)/Math.max(1,nf-1),q=at(f,lx,.462),offer=(i*7+r*3+gondolas)%9===0;b.box(offer?.13:.1,.048,.008,offer?S.red:S.cream,q.x,.38+r*.42-.03,q.z,0,yaw);}count('tickets');}
   // the end the camera sees: a hook panel of sticker packs under a NEW burst
   {const e=at(f,-mx*(hl+.09),0),ey=yaw-mx*H,b=D.use('body');for(let r=0;r<3;r++)for(let k=0;k<3;k++){const q=at({x:e.x,z:e.z,yaw:ey},-.24+k*.24,.02+0*r);b.box(.17,.22,.03,SHOP_POPS[(r*3+k+gondolas*2)%SHOP_POPS.length],q.x,.5+r*.3,q.z,0,ey).box(.17,.06,.034,(r+k)%2?S.cream:S.gold,q.x,.56+r*.3,q.z,0,ey);}
    const q=at({x:e.x,z:e.z,yaw:ey},0,.04);D.print(gondolas%2?PR.label[2]:PR.burst,q.x,1.4,q.z,gondolas%2?.56:.34,gondolas%2?.28:.34,ey);count('endcap');}
   if(gondolas===1){const q=at(f,-mx*(hl+.55),0);put('ballBin',ballBin(seed),q.x,0,q.z,yaw-mx*.25);solid(q.x,q.z,.36,.32);const t=at({x:q.x,z:q.z,yaw:yaw-mx*.25},0,.258);D.print(PR.burst,t.x,.8,t.z,.15,.15,yaw-mx*.25);}
   gondolas++;}
  else if(f.kind==='fridgeWall'){const g=D.use('glow'),p=at(f,0,-.33),doors=Math.max(1,Math.round(len/1.1)),dw=len/doors;g.box(len-.16,2.14,.012,'#e2f8fd',p.x,1.3,p.z,0,yaw);{const h=at(f,0,.452);g.box(len-.3,.07,.012,S.lampCool,h.x,2.43,h.z,0,yaw);}
   for(let d=0;d<=doors;d++){const q=at(f,-hl+dw*d+(d===0?.07:d===doors?-.07:0),.3);g.box(.035,2.1,.035,S.lampCool,q.x,1.28,q.z,0,yaw);}
   D.use('pool');
   const a2=at(f,-hl+.2,.5),b2=at(f,hl-.2,.5),c2=at(f,hl-.3,1.0),e2=at(f,-hl+.3,1.0);floorQuad(D.pool,[[a2.x,a2.z],[b2.x,b2.z],[c2.x,c2.z],[e2.x,e2.z]],.024,night?'#06181f':'#030f14');count('fridgeLight');}
  else if(f.kind==='riceCase'){const w=Math.min(1.6,len-.6);put('topper',aisleTopper(w,P.trim2),f.x,2.12,f.z-.1,yaw);const p=at(f,0,-.07);D.print(PR.board[3],p.x,2.12+TOPPER.lift+TOPPER.h/2,p.z,w,TOPPER.h,yaw);
   const q=at(f,0,.05);D.use('glow').box(len-.3,.03,.3,S.lampCool,q.x,1.935,q.z,0,yaw);const t=at(f,-mx*(hl-.55),.32);D.print(PR.label[3],t.x,2.06,t.z,.5,.25,yaw);}
  else if(f.kind==='counter'){const hx=-hl+.75,T=tillSet(seed),tp=at(f,.3,-.1);put('till',T.body,tp.x,1.06,tp.z,yaw+Math.PI);D.lit(T.glow,tp.x,1.06,tp.z,yaw+Math.PI);
   const bp=at(f,hx-.3,-.02);put('mascot',luckyBean(seed,.46),bp.x,1.75,bp.z,yaw);
   const lp=at(f,hx+.32,.2);D.use('body').box(.5,.26,.03,S.ink,lp.x,1.9,lp.z-0,0,yaw);const lq=at(f,hx+.32,.22);D.print(PR.label[0],lq.x,1.9,lq.z,.46,.23,yaw);
   const wg=at(f,hx,.0);D.use('glow').box(1.16,.025,.08,'#ffd9a0',wg.x,1.68,wg.z,0,yaw);
   const sp=at(f,1.15,.2);put('sweets',sweetStand(seed),sp.x,1.06,sp.z,yaw);
   const jp=at(f,-.08,.26),J=coinJar();put('jar',J.body,jp.x,1.06,jp.z,yaw);D.pane(J.glass,jp.x,1.06,jp.z,yaw);
   // the counter front: the shop's roundel and the lost-boot notice
   const m0=at(f,-.25,.43);D.use('body').add(new CylinderGeometry(.37,.37,.02,16).rotateX(Math.PI/2),P.trim,m0.x,.56,m0.z,0,yaw);const m1=at(f,-.25,.446);D.print(PR.mark,m1.x,.56,m1.z,.7,.7,yaw);const m2=at(f,1.55,.436);D.use('body').box(.42,.54,.012,S.cream,m2.x,.56,m2.z-0,0,yaw);const m3=at(f,1.55,.448);D.print(PR.poster[3],m3.x,.56,m3.z,.38,.5,yaw);
   // the wall behind the cashier: clock at ten (kick-off), a shelf of cups and tins, the framed match-day menu
   const wz=-2.68,c1=at(f,-1.45,wz);put('clock',wallClock(.24,P.trim),c1.x,2.6,c1.z,yaw);
   const s1=at(f,.1,wz);put('wallShelf',wallShelf(1.7,seed+2,cay?'#b98552':K.wood),s1.x,2.0,s1.z,yaw);const s2=at(f,-.2,wz);put('wallShelf',wallShelf(1.1,seed+9,cay?'#b98552':K.wood),s2.x,2.55,s2.z,yaw);
   const mp=at(f,1.75,wz+.02);D.use('body').box(1.36,.72,.03,P.trim2,mp.x,2.45,mp.z,0,yaw);const mq=at(f,1.75,wz+.04);D.print(PR.menu,mq.x,2.45,mq.z,1.28,.64,yaw);
   for(const [i,lx] of [[0,-1.0],[1,.95]] as const){const L=pendantLamp(seed+i*5,.7+i*.12),q=at(f,lx,-.1);put('pendant',L.body,q.x,3.55,q.z,yaw);D.lit(L.glow,q.x,3.55,q.z,yaw);if(night){const fl=at(f,lx,.95);lightPool(D.use('pool'),fl.x,fl.z,.95,.7,'#1c1407');}}}
  else if(f.kind==='atm'){const p=at(f,.6,-.625);put('board',corkBoard(1.62,.86,seed,cay?'#b98552':K.tealD),p.x,2.42,p.z,yaw);for(let i=0;i<3;i++){const q=at(f,.6-.52+i*.52,-.58);D.print(PR.poster[i],q.x,2.44+(i===1?.03:-.02),q.z,.44,.587,yaw,0);}}
 }
 // ---- hand-placed (main's coordinates; Coral Cay is the mirror image)
 {const cx=mx*1.5+(cay?-.8:0),cz=cay?.15:-.2,C=iceChest(1.8,seed,cay?'#f6a98f':'#e9644f');put('chest',C.body,cx,0,cz);D.lit(C.glow,cx,0,cz);D.pane(C.glass,cx,0,cz);solid(cx,cz,.93,CHEST.d/2+.02);
  D.print(PR.label[1],cx,.46,cz+CHEST.d/2+.012,.56,.28);lightPool(D.use('pool'),cx,cz+.75,1.0,.35,'#030c10');}
 put('spinner',spinnerRack(seed),mx*4.75,0,-1.95);solid(mx*4.75,-1.95,.26,.26);
 {const z=cay?-2.7:-1.6;put('newsRack',newsRack(seed,.8),-mx*6.95,0,z,0);solid(-mx*6.95,z,.45,.3);}
 put('crates',crateStack(seed,3),mx*7.1,0,-4.95,.1);put('crates',crateStack(seed+5,2),mx*6.5,0,-5.2,-.35);put('crates',crateStack(seed+8,1),mx*7.25,0,-4.4,.5);solid(mx*6.85,-4.95,.75,.65);
 put('mop',mopBucket(seed),mx*7.35,0,-2.35,mx*-.6);solid(mx*7.35,-2.35,.25,.25);
 {const x=mx*5.95,z=-3.35;put('floorSign',floorSign(),x,0,z,.5);for(const s of [1,-1])D.print(PR.caution,x+Math.sin(.5)*s*.115,.34,z+Math.cos(.5)*s*.115,.24,.24,.5+(s>0?0:Math.PI),s*-.3*(s>0?1:1));solid(x,z,.2,.2);}
 put('baskets',basketStack(seed,4),mx*-.3+(cay?.0:0),0,5.32,.1);solid(mx*-.3,5.32,.3,.24);put('umbrellas',umbrellaBin(seed),mx*.38,0,5.62);
 put('ballCrate',crate(seed,'balls',.6,.34,.42),mx*4.2,0,5.35,mx*.25);solid(mx*4.2,5.35,.34,.26);
 // ---- light: hanging battens (lens glows at every time of day; a pool under each at night), daylight through the glass front
 // ---- light: the ceiling panels show as their reflections in the polished floor (a dollhouse has no ceiling to hang them from)
 {const pool=D.use('pool'),c=night?'#241f12':day?'#14120b':'#1a1408';for(const z of [4.1,1.5,-1.35,-4.3])for(let x=-6.4;x<=6.5;x+=3.2){floorReflection(pool,mx*(x+(z>0?.5:0)),z,1.5,.3,c);count('panelReflection');}}
 {const posts=[-8,-4,V.doorX-1.15,V.doorX+1.15,4.5,8],pool=D.use('pool');
  for(let i=0;i<posts.length-1;i++){const x0=posts[i]+.1,x1=posts[i+1]-.1;if(x1-x0<.4)continue;
   if(night)windowPatch(pool,x0,x1,6.2,-1.5,.25,'#3a2c12',-.118);else windowPatch(pool,x0,x1,5.95,day?1.5:2.9,day?.45:1.5,day?'#1c170b':'#33200b',.021);count('windowLight');}}
 // ---- the street side (seen in front of the glass): chalk board, newspaper box, planters
 {const y=-.125,ax=mx*.7,az=7.25,ay=mx*.18;put('aFrame',aFrame(.6,.8),ax,y,az,ay);D.print(PR.chalk,ax+Math.sin(ay)*.2,y+.53,az+Math.cos(ay)*.2,.56,.56,ay,-A_FRAME_TILT);
  put('paperBox',paperBox(seed),mx*-4.9,y,6.95,mx*-.1);
  put('planter',planter(seed+1,{pot:'barrel',plant:'bushy',scale:1.25}),mx*-7.3,y,6.85);put('planter',planter(seed+2,{pot:'glazed',plant:'flowers',scale:1.2}),mx*3.2,y,6.9);put('planter',planter(seed+3,{pot:'crate',plant:'rosette',scale:1.2}),mx*6.9,y,6.95);
  put('planter',planter(seed+4,{pot:'tall',plant:'grass',scale:1.15}),-mx*8.9,y,2.2);put('planter',planter(seed+6,{pot:'terracotta',plant:'flowers',scale:1.3}),-mx*8.95,y,-2.4);}
 return {dress:D.done(),obstacles,light:KONBINI_COMIC_LIGHT[time],placed};}
export type {Fixture};
