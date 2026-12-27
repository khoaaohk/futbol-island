import {ShopDresser,windowPatch,bunting,type ShopDress} from '../town/comicShopInterior';
import {ARCADE_PAINT as A,ARCADE_PRINT as PR,CABINET,arcadeCarpet,floorChevron,arcadeCabinet,cabinetTopper,tokenMachine,arcadeStool,arcadeBin,arcadePlant,arcadeSofa,wallTrim,tubeFrame,wallBurst,wallBall,machinePool,dimPaint,mixPaint,
 type ArcadeArt,type ArcadePrintSpec,type CabinetControls,type CabinetTopper,type CabinetSpec,type CarpetLane} from '../town/comicArcadeInterior';
import type {TimeOfDay} from '../town/fishing/timeOfDay';
/**
 * The Arcade room under the comic look (`?look=comic`, Nov 28 2026): what stands where, each machine's identity, the wording, the
 * light by time of day. Pieces come from the arcade-interior kit (lib/town/comicArcadeInterior.ts). The room's function (which
 * cabinet opens which game, the attract screens, the highlight glow, colliders, the crowd, the claw, the capsule machines, the prize
 * attendant, the exit) is untouched and still built by arcadeRoomScene.ts / arcadeRoomProps.ts; under the look the scene skips its
 * own ~600 rounded boxes and per-machine sign textures and uses this instead: ONE lit mesh, ONE glow mesh, ONE pool mesh, ONE print.
 * Nothing here is solid: every standing piece is outside the walkable floor (|x| <= 14, -11 <= z <= 12) or on an existing collider.
 * Wording is ours (the games' real names from arcadeCatalog.ts; invented bean names on the board) and football runs through it.
 */
export type ArcadeRoomLight={sky:string;upper:string;lower:string;sun:string;hemi:number;direct:number;exposure:number;/** strength of the machines' light on the carpet */pool:number};
/** The room is lit by its machines: at Night a dark room of glowing screens with coloured pools, by Day and at Sunset the door's
 *  light fills it and the pools fade. No real-time lamp lights, no shadow maps. */
export const ARCADE_COMIC_LIGHT:Record<TimeOfDay,ArcadeRoomLight>={
 day:{sky:'#d9d0ee',upper:'#fbf4ff',lower:'#a79ad6',sun:'#fff1d8',hemi:1.7,direct:2.7,exposure:1.05,pool:.045},
 sunset:{sky:'#e9bf9c',upper:'#ffdcc6',lower:'#9478b4',sun:'#ffc48a',hemi:1.45,direct:2.5,exposure:1.05,pool:.085},
 night:{sky:'#120f2a',upper:'#9a80d8',lower:'#4a2f72',sun:'#c0acff',hemi:.52,direct:.8,exposure:1,pool:.2},
};
type Identity={art:ArcadeArt;style:number;crest:CabinetSpec['crest'];controls:CabinetControls;topper:CabinetTopper;body:string;side:string;deck:string;bg:string;fg:string;accent:string};
const I=(art:ArcadeArt,style:number,crest:CabinetSpec['crest'],controls:CabinetControls,topper:CabinetTopper,body:string,side:string,deck:string,bg:string,fg:string,accent:string):Identity=>({art,style,crest,controls,topper,body,side,deck,bg,fg,accent});
/** One identity per game: no two machines share a silhouette + crest + roof piece + paint, and no two row neighbours share any one. */
export const ARCADE_MACHINES:Record<string,Identity>={
 pinball:I('pinball',2,'ears','ball','beacon','#2b3a78','#2f8fd8','#1c2552','#60e9f2',A.paper,A.pink),
 kitrush:I('kit',1,'peak','twin','pennant','#4a2a62','#e0489f','#2c1840',A.pink,A.paper,A.sun),
 runner:I('boot',0,'flat','stick','boot','#243c5e','#19b5a5','#16263e',A.sun,A.red,A.red),
 snake:I('snake',3,'arch','dome','star','#3a2a6e','#e6ae22','#241a48','#2b2356',A.sun,A.teal),
 tennis:I('tennis',2,'peak','stick','ball','#3d2f84','#8d6be0','#261d58',A.violet,A.paper,A.teal),
 puzzle:I('pass',1,'flat','ball','cones','#234a44','#3f9a50','#16302c','#3f9a50',A.paper,A.sun),
 lineup:I('blocks',0,'ears','twin','pennant','#4a2a3e','#f0452e','#301a28',A.paper,A.red,A.red),
 trophydrop:I('cup',3,'arch','dome','cup','#4a3a2a','#e6ae22','#30251a',A.red,A.sun,A.paper),
 rollball:I('maze',2,'flat','stick','ball','#243c6a','#4a9fe0','#172646','#4a9fe0',A.paper,A.sun),
 ballblaster:I('blast',1,'peak','twin','star','#3a2038','#f0452e','#261424','#2b2356',A.paper,A.red),
 keepyuppy:I('juggle',3,'peak','dome','ball','#1f4a50','#e6ae22','#143034',A.teal,A.sun,A.paper),
 popup:I('target',0,'flat','stick','cones','#4a2a3e','#f0452e','#301a28',A.paper,A.red,A.red),
 flickit:I('curve',1,'arch','ball','pennant','#243c6a','#2f8fd8','#172646',A.sun,A.paper,'#2f8fd8'),
 footgolf:I('golf',2,'ears','stick','star','#234a34','#3f9a50','#163022','#3f9a50',A.paper,A.sun),
 airhockey:I('puck',0,'flat','stick','none','#1f4a50','#19b5a5','#143034',A.teal,A.paper,A.sun),
};
export type ArcadeDressCabinet={id:string;short:string;color:string;x:number;z:number;yaw:number};
const TABLE='airhockey';
/** The high-score board: invented bean names (no real player, club or brand), one line per game in the room. */
const BOARD_BEANS=['MIRO BEAN','PIP','TILDA T','GOLAZO GUS','NUTMEG NAN','KEEPER KAI','LOLA LOB','VOLLEY VAL','DINK','BIG TOE BO'] as const;
export function arcadePrintSpec(cabinets:readonly ArcadeDressCabinet[],gameWord:string):ArcadePrintSpec{
 const m=cabinets.map(c=>{const id=ARCADE_MACHINES[c.id]??ARCADE_MACHINES.runner;return {title:c.short,bg:id.bg,fg:id.fg,accent:id.accent,art:id.art};});
 return {sign:{title:'THE ARCADE',sub:`${gameWord.toUpperCase()} GAMES · ALL FOOTBALL · FREE PLAY`},machines:m,
  board:{title:'TOP BEANS',rows:BOARD_BEANS.map((n,i)=>[n,cabinets[(i*4+1)%cabinets.length].short,String(98400-i*7350-(i*i*137)%900)] as const),foot:'BEAT A SCORE · RING THE BELL'},
  posters:[{title:'SCAN FIRST',lines:['Look up before','the ball arrives'],bg:A.teal,fg:A.paper,accent:A.sun,art:'pass'},
   {title:'BOTH FEET',lines:['Ten touches left,','ten touches right'],bg:A.sun,fg:A.red,accent:A.red,art:'juggle'},
   {title:'CAY CUP NIGHT',lines:['High score wins','the golden boot'],bg:'#2b2356',fg:A.sun,accent:A.pink,art:'cup'},
   {title:'FAIR PLAY',lines:['Shake hands.','Good game, bean!'],bg:A.pink,fg:A.paper,accent:A.paper,art:'kit'}],
  labels:[{title:'CHANGE',sub:'coins for the capsules',bg:A.cyan,fg:A.ink},{title:'TICKETS',sub:'feed me your wins',bg:A.sun,fg:A.ink},{title:'REFRESH',sub:'water at half-time',bg:A.teal,fg:A.paper},
   {title:'CLAW CLUB',sub:'steady hands',bg:A.pink,fg:A.paper},{title:'CAPSULES',sub:'turn the dial',bg:A.violet,fg:A.paper},{title:'LOUNGE',sub:'half-time talk',bg:A.paper,fg:A.red}],
  wide:{title:'PRIZES & TICKETS',sub:'FOOTBALL FAVOURITES',bg:'#2b2356',fg:A.sun},wide2:{title:'WIN · SWAP · SHARE',sub:'ask the attendant',bg:A.red,fg:A.paper},mat:{title:'KICK OFF!',bg:'#2b2356',fg:A.sun}};}
export type ArcadeDress={dress:ShopDress;light:ArcadeRoomLight;placed:Record<string,number>;
 /** Every standing (solid-looking) piece's footprint centre and radius: tests keep them off the walkable floor. */
 standing:{name:string;x:number;z:number;r:number}[]};
const H=Math.PI/2;
/** The walked lines: door to the capsule pair, round it both sides, up to the row, along the row, across to the counter and the table. */
export const ARCADE_LANES:readonly CarpetLane[]=[[[0,12],[0,7.6]],[[0,7.6],[-2.3,4.6],[-2.3,-2.6],[0,-5.4],[0,-7.9]],[[0,7.6],[2.3,4.6],[2.3,-2.6],[0,-5.4]],[[-11.6,-7.9],[11.6,-7.9]],[[2.3,1.2],[9.4,1.6]],[[-2.3,.2],[-7.2,-1]]];
/** All in one go. */
export function dressArcade(cabinets:readonly ArcadeDressCabinet[],time:TimeOfDay,gasha:readonly {x:number;z:number;color:string}[]=[]):ArcadeDress{const it=dressArcadeSteps(cabinets,time,gasha);for(;;){const r=it.next();if(r.done)return r.value;}}
/** perf-dec23: the same dressing in pieces (81 ms in one go on a slow phone, while the player walks up to the door). */
export function* dressArcadeSteps(cabinets:readonly ArcadeDressCabinet[],time:TimeOfDay,gasha:readonly {x:number;z:number;color:string}[]=[]):Generator<undefined,ArcadeDress,void>{
 const D=new ShopDresser(),L=ARCADE_COMIC_LIGHT[time],placed:Record<string,number>={},standing:ArcadeDress['standing']=[],seed=23;
 const count=(k:string)=>{placed[k]=(placed[k]??0)+1;};
 const at=(f:{x:number;z:number;yaw:number},lx:number,lz:number)=>({x:f.x+lx*Math.cos(f.yaw)+lz*Math.sin(f.yaw),z:f.z-lx*Math.sin(f.yaw)+lz*Math.cos(f.yaw)});
 const stand=(name:string,x:number,z:number,r:number)=>{standing.push({name,x,z,r});count(name);};
 const body=D.use('body'),glow=D.use('glow'),pool=D.use('pool'),night=time==='night',day=time==='day';
 // ---- shell: the carpet is the picture (the dollhouse camera shows mostly floor), then the back wall
 D.put(arcadeCarpet(32,24,{lanes:ARCADE_LANES,seed,clear:(x,z)=>!cabinets.some(c=>c.id!==TABLE&&Math.hypot(x-c.x,z-c.z)<1.1)}),0,.01,0);count('carpet');
 body.box(32.3,8,.3,A.wall,0,4,-12.05).box(32.6,.12,.42,A.ink,0,8.06,-12.05);
 for(const s of [-1,1]){body.box(.3,5,24.4,A.wallD,s*15.85,2.5,0).box(.42,.1,24.6,A.ink,s*15.85,5.05,0);
  for(const z of [-9,-1,8]){body.box(.75,3.8,.75,mixPaint(A.dado,A.teal,.35),s*15.3,1.9,z).box(.95,.12,.95,A.ink,s*15.3,3.86,z);}
  glow.box(.05,.05,24,s<0?A.pink:A.cyan,s*15.62,.4,0);
  // the camera-side wall is cut to a sill with a gap for the door; two short posts carry the door lamps
  body.box(12.5,.5,.24,A.dado,s*9.3,.25,12.2).box(12.6,.06,.3,A.ink,s*9.3,.53,12.2).box(.3,1.3,.3,A.wallD,s*3,.65,12.2);glow.box(.24,.2,.24,A.sun,s*3,1.4,12.2);}
 body.box(31.4,.012,.34,'#1d1a4c',0,.018,11.86).box(31.4,.014,.07,A.sun,0,.02,11.64);// the carpet's edge course along the sill
 {const t=wallTrim(31.4,seed);D.put(t.body,0,0,-11.9);D.lit(t.glow,0,0,-11.9);count('trim');}
 yield;
 // ---- the room's own sign: painted board, comic bursts either side, a tube frame, lettering on the atlas
 body.box(18.2,3.4,.1,'#1a1436',0,6,-11.86);D.put(wallBurst(2.5,mixPaint(A.wall,A.pink,.45),12,seed),-12.4,6.1,-11.89);D.put(wallBurst(2.5,mixPaint(A.wall,A.cyan,.4),12,seed+1),12.4,6.1,-11.89);
 D.lit(tubeFrame(18.9,3.9,A.cyan,A.pink),0,6,-11.76);D.print(PR.sign,0,6.02,-11.79,14.4,3.3);count('sign');
 for(const s of [-1,1]){D.put(wallBall(.95),s*12.4,6.1,-11.875);count('wall ball');}
 yield;
 // ---- the high-score board (west end of the back wall) and the poster wall (east end)
 body.box(2.76,3.72,.08,A.sun,-13.85,3.75,-11.86).box(2.9,.14,.3,A.ink,-13.85,1.82,-11.78);D.print(PR.board,-13.85,3.75,-11.81,2.56,3.52);count('score board');
 [[12.55,3.3],[14.2,3.45],[12.7,5.25],[14.3,5.3]].forEach(([x,y],i)=>{body.box(1.44,1.7,.05,i%2?A.paper:A.ink,x,y,-11.87,0,0,(i%2?-1:1)*.03);D.print(PR.poster[i],x,y,-11.84,1.36,1.61,0,0);count('poster');});
 yield;
 // ---- machines: one identity each (ARCADE_MACHINES), a pool of its own colour on the carpet
 const machine=(c:ArcadeDressCabinet,i:number)=>{const id=ARCADE_MACHINES[c.id]??ARCADE_MACHINES.runner,pc=dimPaint(c.color,L.pool*.42);
  if(c.id===TABLE){D.print(PR.marquee[i],c.x,1.13,c.z+2.33,2.2,.55);machinePool(pool,c.x,c.z,2.5,3.3,dimPaint(c.color,L.pool*.26));count('table sign');return;}
  const k=arcadeCabinet({style:id.style,body:id.body,side:id.side,trim:c.color,deck:id.deck,controls:id.controls,topper:id.topper,crest:id.crest,seed:i});D.put(k.body,c.x,0,c.z,c.yaw);D.lit(k.glow,c.x,0,c.z,c.yaw);count('cabinet');
  const t=cabinetTopper(id.topper,c.color,i),tp=at(c,0,id.crest==='flat'?.2:-.28);if(t.body)D.put(t.body,tp.x,CABINET.h+(id.crest==='flat'?.03:0),tp.z,c.yaw+(i%3-1)*.3,1.3);if(t.glow)D.lit(t.glow,tp.x,CABINET.h,tp.z,c.yaw,1.3);
  const m=at(c,0,CABINET.marqueeZ),a=at(c,0,CABINET.kickZ+.006);D.print(PR.marquee[i],m.x,CABINET.marqueeY,m.z,CABINET.marqueeW,CABINET.marqueeH,c.yaw);D.print(PR.art[i],a.x,CABINET.kickY,a.z,CABINET.kickS,CABINET.kickS,c.yaw);
  if(c.yaw!==0){const sd=c.yaw>0?-1:1,p=at(c,sd*.958,.05);D.print(PR.art[i],p.x,1.95,p.z,1.15,1.15,c.yaw+sd*H);}// a wall machine shows one flank: its side art
  const f=at(c,0,2),mt=at(c,0,1.45);machinePool(pool,f.x,f.z,1.15,1.7,pc,c.yaw);
  body.box(2,.012,1.5,'#1d1a4c',mt.x,.02,mt.z,0,c.yaw).box(1.7,.014,.09,mixPaint(c.color,A.carpet,.35),mt.x+Math.sin(c.yaw)*.62,.022,mt.z+Math.cos(c.yaw)*.62,0,c.yaw);};// a rubber mat with a toe line in the machine's colour
 for(let i=0;i<cabinets.length;i++){machine(cabinets[i],i);yield;}
 yield;
 // ---- change machine and ticket eater (north-east corner, against the back wall), bin + stools + plant under the board
 {const ch=tokenMachine('change','#2f8fd8'),tk=tokenMachine('tickets',A.red);D.put(ch.body,12.75,0,-11.55);D.lit(ch.glow,12.75,0,-11.55);D.put(tk.body,14.15,0,-11.55);D.lit(tk.glow,14.15,0,-11.55);stand('change machine',12.75,-11.55,.5);stand('ticket eater',14.15,-11.55,.5);
  D.print(PR.label[0],12.75,1.62,-11.285,.78,.31);D.print(PR.label[1],14.15,1.62,-11.285,.78,.31);
  machinePool(pool,12.75,-10.6,.8,.7,dimPaint(A.cyan,L.pool*.3));machinePool(pool,14.15,-10.6,.8,.7,dimPaint(A.sun,L.pool*.3));}
 D.put(arcadeBin(A.teal),-12.75,0,-11.5);stand('bin',-12.75,-11.5,.22);D.put(arcadePlant(seed,A.pink),-15,0,-11.3);stand('plant',-15,-11.3,.3);
 D.put(arcadeStool(A.red),-13.6,0,-11.45);stand('stool',-13.6,-11.45,.24);D.put(arcadeStool(A.sun),-14.3,0,-11.4);stand('stool',-14.3,-11.4,.24);
 yield;
 // ---- lounge (the room's own sofa spot and collider), door: mat, arrows, plants, the day's light
 D.put(arcadeSofa('#6a3f9a',A.pink),-13,0,2.5);count('sofa');
 D.put(arcadePlant(seed+4,A.sun),-15,0,11.2);stand('plant',-15,11.2,.3);D.put(arcadePlant(seed+9,A.teal),15,0,11.2);stand('plant',15,11.2,.3);D.put(arcadeStool(A.teal),14.85,0,7.3);stand('stool',14.85,7.3,.24);D.put(arcadeBin(A.pink),14.95,0,-6.6);stand('bin',14.95,-6.6,.22);
 body.box(4.2,.03,1.5,A.red,0,.025,11.15).box(3.9,.034,1.2,'#2b2356',0,.027,11.15);D.print(PR.mat,0,.05,11.15,3.5,.875,0,-H);count('mat');
 for(const z of [9.5,8.5])D.put(floorChevron(A.sun,1.5),0,.01,z);for(const x of [5.2,6.4])D.put(floorChevron(A.pink,1.3),x,.01,1.4,-H);for(const x of [-4.6,-5.7])D.put(floorChevron(A.cyan,1.3),x,.01,-.4,H+.22);count('arrows');
 if(!night)windowPatch(pool,-2.6,2.6,12.05,day?4.4:8.2,day?.9:3.2,day?'#261e10':'#3a2210');
 yield;
 // ---- prize counter (props: at 13,-2 turned -60 degrees): its sign, a counter board, bunting over the shelf, warm light
 {const P={x:13,z:-2,yaw:-Math.PI/3},pz=(lx:number,lz:number)=>at(P,lx-10,lz+9.6),s=pz(10,-10.52),f=pz(10,-7.2),bn=pz(7.3,-10.2),w=pz(10,-6.2);
  D.print(PR.wide,s.x,4.08,s.z,3.4,1.06,P.yaw);D.print(PR.wide2,f.x,.56,f.z,2.5,.62,P.yaw);D.put(bunting(5.4,seed,[A.sun,A.pink,A.teal,A.paper,A.red]),bn.x,3.62,bn.z,P.yaw);count('prize sign');
  machinePool(pool,w.x,w.z,2.9,1.5,dimPaint('#ffcf8a',L.pool*.32),P.yaw);}
 yield;
 // ---- vending (12.6,9.6 turned -60), claw (-12,8 turned +60), capsule pair: labels and pools
 {const V={x:12.6,z:9.6,yaw:-Math.PI/3},p=at(V,0,.84),f=at(V,0,1.9);D.print(PR.label[2],p.x,2.88,p.z,1.12,.45,V.yaw);machinePool(pool,f.x,f.z,1.3,1.2,dimPaint(A.teal,L.pool*.34),V.yaw);}
 {const C={x:-12,z:8,yaw:Math.PI/3},f=at(C,0,1.8);machinePool(pool,f.x,f.z,1.5,1.3,dimPaint(A.pink,L.pool*.34),C.yaw);}
 for(const g of gasha)machinePool(pool,g.x,g.z+.9,.8,.9,dimPaint(g.color,L.pool*.36));
 yield;
 return {dress:yield* D.doneSteps(),light:L,placed,standing};}
