import * as T from 'three';import type {RoomPieces} from '../roomPieces';
import {noBlockSoft} from '@/lib/graphics/noBlockPrograms';
import {warmCompileAsync} from '@/lib/graphics/warmQueue';
import {keepRoomPrograms} from '@/lib/graphics/roomKeep';
import {lagOn} from '@/lib/lagSwitches';
import {wearBackpack} from '@/lib/graphics/backpack';
import {createPlayer,profileFor,type PlayerMotion} from '@/lib/graphics/player';
import {loadCustomization,beanLookFor,playerOutfit} from '@/lib/town/customization';
import {gearOutfit,readIslandGear} from '@/lib/shop/islandGear';
import {getQuizProgress} from '@/lib/town/quizProgress';
import {frameCapSlot} from '@/lib/town/frameCap';
import {tierSettings} from '@/lib/graphics/heatTier';
import {airOf,installComicLook} from '@/lib/graphics/comicLook';
import {skyClouds} from '@/lib/graphics/comicSky';
import {comicRoomTime} from '@/lib/graphics/comicRoomLook';
import {findFloorPath,createStuckWatch} from '@/lib/konbini/konbiniPath';
import {homeSupply} from './homeSupply';
import {CALLS,NANDO,type HomePieceId} from './homeStory';
import {HATCH,BALCONY,SEAT,STAIR_HOLE,NANDO_HELLO,HOME,LADDER,LADDER_HOLE,LOFT,NANDO_AT,SPOTS,STAIR,STARTS,WELL,blocked,collide,frontExit,heightOf,nearKey,nearest,route,spotOf,stairY,step,type Box,type HomeNear,type HomeStart,type Leg,type Walker} from './homeLayout';
import {ahead,corner,createRig,eyeAt,find,look as lookAtThing,pivot,wrap,PITCH,SIT,sitEye,STAIR_YAW,VIEW,VIEWS,ZOOM,type HomeView,type Shift} from './homeCamera';
import {createSpace} from './homeSpace';import {BIT,createCut} from './homeCut';
import {paintPrint,paintTrim,PRINT,TRIM,type Hour} from './homeArt';
import {createKit,GROUPS,LAMP,lightAt,type Group,type V3} from './homeKit';
import {buildHouse,HANG_LAMPS} from './homeHouse';
import {SUN_LOCAL,sunVector} from './homeSun';
import {clothBoxes,createWind} from './homeWind';import {createLife} from './homeLife';
import {edgeSeat} from './homeSeat';
import {buildFurniture,buildPieces} from './homeThings';
import {createHomeView} from './homeView';
import {createHomeWorld} from './homeWorld';
import {homePort} from './homePort';
import {stiltLamps} from '@/lib/town/stilt/door';
import {createCollection} from './homeCollect';
import {leafBox,buildGreen,createFlutter,createLeaves,type Leaf} from './homeGreen';
/**
 * Nando's home, the walk-in room (Dec 31 2026; a plugin of the island page's one RoomLayer: homePlugin.ts, homeRoomModule.ts). It draws on the
 * given renderer and needs NOTHING of the island (no world object, no Town state): with a renderer and a page it runs alone.
 *  - three floors in one scene; still geometry merged per floor / wall / roof (solid with one trim picture, pictures with one print sheet), light
 *    of the hour baked into the colours, no shadow map, no extra lamps;
 *  - the camera follows behind the shoulder (drag to look), stands in the open well on the stair, and glides to a piece while its card is open;
 *  - Nando: his own small life (mends, looks at the sea, turns to you, comes up after you, walks to what you look at);
 *  - the loop runs while the room is open (30 a second on a phone, 20 after 8 s without a touch) and stops behind a card, a talk or a hidden tab.
 */
export type HomeCallbacks={onNear?:(n:HomeNear|null)=>void;onPrompt?:(x:number,y:number,visible:boolean)=>void;onExit?:(way:'door'|'balcony')=>void;onFirstFrame?:()=>void;onSay?:(text:string)=>void;onLevel?:(level:number)=>void;/** another camera view */onView?:(v:HomeView)=>void;/** you sat down / got up */onSit?:(sitting:boolean)=>void};
/** Two lights, one set per hour (the walk-in rooms' own tone rules). */
const LIGHT:Record<Hour,{upper:string;lower:string;sun:string;hemi:number;direct:number;exposure:number}>={
 day:{upper:'#fff6e6',lower:'#d9b48a',sun:'#fff3dc',hemi:1.9,direct:2.1,exposure:1.05},sunset:{upper:'#ffe2cc',lower:'#e0b08c',sun:'#ffac5e',hemi:2.05,direct:2.7,exposure:1.08},/* faces and wood in lamplight, not in moonlight */night:{upper:'#f2ddc6',lower:'#8a6a62',sun:'#ffb468',hemi:1.5,direct:2.5,exposure:1.02}};
const LOOK_BACK=8000;
/** The view one chose last, as long as the page is open. */
let lastView:HomeView='behind';
/** Coming in, one looks out: across the water, between the sunset side and the open sea. */
const entryYaw=()=>Math.PI+.5;
/** The first picture (HOME2): the eye stands by the back corner and looks along the sun's own bearing: Nando on the left with his face to us, you walking in from the left to the right third, the sun, the headland and the sea between and behind. The same place for a wide screen and an upright phone; it goes over into the camera behind you with the first step or look. */
const HELLO={eye:[2.4,1.95,2.97],at:[.43,1.5,-1.3],tallEye:[3.3,2.2,3.1],tallAt:[.43,1.62,-1.3]} as const;
export function* homeBody(canvas:HTMLCanvasElement,renderer:T.WebGLRenderer,startAt:HomeStart=homeSupply.start??'door'){
 const mobile=matchMedia('(pointer:coarse)').matches,reduced=matchMedia('(prefers-reduced-motion:reduce)').matches,comic=installComicLook(renderer),hour=comicRoomTime() as Hour,CL=LIGHT[hour]??LIGHT.day;
 /* the house outside and this room ask the same switch; the lab has no island and goes by the hour */const lent=homePort()?.isle;LAMP.on=lent?stiltLamps(lent.nightY()):hour==='night'?1:0;
 const state={tone:comic?renderer.toneMapping:T.NoToneMapping,exposure:comic?CL.exposure:1};let island:{tone:T.ToneMapping;exposure:number;shadows:boolean}|null=null;const sizeTmp=new T.Vector2();
 const applyRoomState=()=>{if(island)return;island={tone:renderer.toneMapping,exposure:renderer.toneMappingExposure,shadows:renderer.shadowMap.enabled};renderer.toneMapping=state.tone;renderer.toneMappingExposure=state.exposure;renderer.shadowMap.enabled=false;};
 const restoreIslandState=()=>{if(!island)return;renderer.toneMapping=island.tone;renderer.toneMappingExposure=island.exposure;renderer.shadowMap.enabled=island.shadows;island=null;};
 const draw=()=>{renderer.setRenderTarget(null);renderer.getSize(sizeTmp);renderer.setViewport(0,0,sizeTmp.x,sizeTmp.y);renderer.render(scene,camera);};
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.12,2400);camera.layers.enable(1);
 scene.add(new T.HemisphereLight(CL.upper,CL.lower,CL.hemi));const sun=new T.DirectionalLight(CL.sun,CL.direct);/* after dark the light on faces comes from the lamps in the room, not from the sea */if(LAMP.on>.5)sun.position.set(2.2,4.4,4.6);else sun.position.set(...sunVector(hour)).multiplyScalar(10);scene.add(sun);
 yield;
 // ---- pictures, then the house in slices
 const trim=new T.CanvasTexture(paintTrim());trim.colorSpace=T.SRGBColorSpace;trim.wrapS=T.RepeatWrapping;trim.anisotropy=4;trim.name='home-trim';yield;
 const pg=paintPrint();let pr=pg.next();while(!pr.done){yield;pr=pg.next();}const print=new T.CanvasTexture(pr.value);print.colorSpace=T.SRGBColorSpace;print.anisotropy=4;print.name='home-print';yield;
 /* with the one house outside (lib/town/stilt 'stilt-around') its porch, walk and balcony are seen through the doors; without it the room brings its own */const own=!homePort()?.isle?.scene.getObjectByName('stilt-around');/* where everything stands, for the camera: written down while it is built */const space=createSpace();const kit=createKit(hour,HANG_LAMPS,{bit:BIT,add:space.add});yield* buildHouse(kit,hour,own);yield;yield* buildFurniture(kit,own);yield;yield* buildPieces(kit);yield;const leafList:Leaf[]=[];yield* buildGreen(kit,leafList,own);yield;for(const t of clothBoxes(own))space.add(t,BIT.cloth);for(let i=0;i<leafList.length;i++){space.add(leafBox(leafList[i]),BIT.leaves);if(i%400===399)yield;}yield;
 kit.beam([[HATCH.x0,.012,HATCH.z0],[HATCH.x1,.012,HATCH.z0],[HATCH.x1,.012,HATCH.z1],[HATCH.x0,.012,HATCH.z1]],'#bfe9ee',.045);
 const G=kit.merge();yield;
 const solidMat=new T.MeshLambertMaterial({map:trim,vertexColors:true}),printMat=new T.MeshBasicMaterial({map:print,vertexColors:true,alphaTest:.5,toneMapped:false}),glowMat=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
  shadeMat=new T.MeshBasicMaterial({map:print,vertexColors:true,transparent:true,depthWrite:false,toneMapped:false}),beamMat=new T.MeshBasicMaterial({side:T.DoubleSide,map:print,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
 /* the same five, open where they stand between the lens and the player (homeCut.ts) */const cut=createCut(space),cutOf=new Map<T.Material,T.Material>([[solidMat,cut.of(solidMat,'s')],[printMat,cut.of(printMat,'p')],[glowMat,cut.of(glowMat,'g')]] as [T.Material,T.Material][]);
 const swaps:{mesh:T.Mesh;plain:T.Material;cut:T.Material;bit:number}[]=[];
 const parts:Record<Group,T.Mesh[]>={g0:[],b0:[],c0:[],g1:[],g2:[],n:[],s:[],e:[],w:[],roof:[]},merged:T.Mesh[]=[];let tris=0;
 const mesh=(g:T.BufferGeometry|null|undefined,m:T.Material,name:string,group?:Group,order=0)=>{if(!g)return;tris+=g.getAttribute('position').count/3;g.computeBoundingBox();const o=new T.Mesh(g,m);o.name='home-'+name;o.matrixAutoUpdate=false;o.renderOrder=order;scene.add(o);merged.push(o);if(group)parts[group].push(o);const c=cutOf.get(m);if(c)swaps.push({mesh:o,plain:m,cut:c,bit:BIT[group??name]});};
 for(const g of GROUPS){mesh(G.solid[g],solidMat,g,g);mesh(G.print[g],printMat,g+'-print',g);}mesh(G.glow,glowMat,'glow');mesh(G.shade,shadeMat,'shade',undefined,1);mesh(G.beams,beamMat,'beams',undefined,2);
 const ringMat=new T.MeshBasicMaterial({color:'#fff3cf',toneMapped:false,transparent:true,opacity:.85}),ring=new T.Mesh(new T.RingGeometry(.36,.42,36),ringMat);ring.rotation.x=-Math.PI/2;ring.visible=false;ring.name='home-ring';scene.add(ring);
 const shadowGeo=new T.CircleGeometry(1,18);shadowGeo.rotateX(-Math.PI/2);const shadowMat=new T.MeshBasicMaterial({color:'#24142a',transparent:true,opacity:.26,depthWrite:false}),shadows=new T.InstancedMesh(shadowGeo,shadowMat,2);shadows.frustumCulled=false;shadows.renderOrder=3;shadows.name='home-blobs';scene.add(shadows);const so=new T.Object3D();
 const shadowAt=(i:number,x:number,y:number,z:number,s:number)=>{/* it falls away from the sun, long when the sun is low; after dark the lamps are overhead */const long=hour==='sunset'?2.6:hour==='day'?1.15:.8;so.position.set(x-SUN_LOCAL.x*s*(long-.8),y+.03,z-SUN_LOCAL.z*s*(long-.8));so.rotation.set(0,Math.atan2(SUN_LOCAL.x,SUN_LOCAL.z),0);so.scale.set(s,1,s*long);so.updateMatrix();shadows.setMatrixAt(i,so.matrix);shadows.instanceMatrix.needsUpdate=true;};
 yield;
 /* outside lies the island itself, drawn into this picture before the room (homeWorld.ts); without an island (the model test page) a plain sky and sea */
 const isle=homePort()?.isle,world=isle?createHomeWorld(renderer,isle):null,view=world?null:createHomeView(hour,skyClouds.t);if(view){scene.background=view.horizon;scene.add(view.group);}
 let over=false;if(world){scene.onBeforeRender=(_r,_s,cam,target)=>{over=renderer.autoClear;world.under(cam as T.PerspectiveCamera,target as unknown as T.WebGLRenderTarget|null,restoreIslandState,applyRoomState);airOf(scene);/* the island's air and night were set for its picture: the room has its own light (the floor turned blue at night) */renderer.autoClear=false;};scene.onAfterRender=()=>{renderer.autoClear=over;};}yield;
 const leaves=createLeaves(leafList,hour,HANG_LAMPS),flutter=createFlutter(hour);leafList.length=0;swaps.push({mesh:leaves.mesh,plain:leaves.mesh.material,cut:cut.of(leaves.mesh.material,'l'),bit:BIT.leaves});tris+=leaves.triangles+flutter.triangles;scene.add(leaves.mesh,flutter.mesh);yield;
 const lit:V3=[1,1,1];lightAt(hour,HANG_LAMPS,1,HOME.floors[2]+.7,3.4,lit);const found=createCollection((lit[0]+lit[1]+lit[2])/3);scene.add(found.group);
 yield;
 // ---- you, and Nando
 const wind=createWind(hour,HANG_LAMPS,print,own);tris+=wind.triangles;swaps.push({mesh:wind.cloth,plain:wind.cloth.material,cut:cut.of(wind.cloth.material,'c'),bit:BIT.cloth});const life=createLife(hour,HANG_LAMPS,own);scene.add(wind.group,life.group);yield;
 const progress=getQuizProgress(),custom=loadCustomization(progress.completed,progress.total),player=createPlayer('you','home',true,true);player.setAppearance(custom);player.setBeanLook(beanLookFor(custom),gearOutfit(playerOutfit(custom),readIslandGear()));const pack=wearBackpack(player.root,playerOutfit(custom));player.root.name='home-player';scene.add(player.root);
 yield;
 const nando=createPlayer(NANDO.id,'neutral',true,true);nando.setProfile({...profileFor('npc',63)});nando.setBeanLook({body:'#7f9fb0',skin:'#a86f48',build:'wide',eyes:'happy',mouth:'smile',blush:'#c9765a',hair:{style:'tuft',color:'#ece8e2'},headwear:'cap',headwearColor:'#23407c',headwearColor2:'#e9b93e'},{kind:'casual',shirt:'#f0e2c2',shirt2:'#3f9f98',shorts:'#6a5a4a',socks:'#f7f4ea',boots:'#7a5236',number:null});nando.root.name='home-nando';scene.add(nando.root);
 const beard=whiskers(nando.root);yield;
 // ---- state
 let cb:HomeCallbacks={};const w:Walker={x:0,z:0,level:0,stair:false},n:Walker={x:NANDO_AT[0].x,z:NANDO_AT[0].z,level:0,stair:false};
 let start:HomeStart=startAt,vx=0,vz=0,yaw=0,time=0,frame=0,last=0,slot=0,disposed=false,covered=true,leaving=false,frames=0,draws=0,firstSent=false,listening=false,idleAt=0,active=false;
 let legs:Leg[]=[],near:HomeNear|null=null,key='',promptVisible=false,want:HomeNear|null=null,lastLevel=-1,climb:{from:Walker;to:Leg;t:number}|null=null;const stuck=createStuckWatch(.6),keys=new Set<string>(),stick={x:0,z:0},motion:PlayerMotion={travelMode:'walk'},nMotion:PlayerMotion={travelMode:'walk'};
 /* held = s the picture still belongs to the player's finger; drag = s since it last moved */const rig=createRig(space),cam={yaw:2,pitch:.16,reach:4.4,zoom:1,view:lastView,tx:0,ty:1,tz:0,held:0,drag:0,stair:0,input:2,focus:null as HomePieceId|'talk'|null,f:0,lx:0,lz:0,ly:0},far:Shift={yaw:0,pitch:0,d:0},fo={x:0,y:0,z:0,yaw:0},fp=new T.Vector3(),ft=new T.Vector3(),look=new T.Vector3();
 let aspect=1,vw=1,vh=1,vl=0,vt=0,coverLeft=0;
 const ray=new T.Raycaster(),ndc=new T.Vector2(),hit=new T.Vector3(),projected=new T.Vector3(),box3=new T.Box3(),plane=new T.Plane(new T.Vector3(0,1,0),0);
 const nBox=():Box[]=>N.mode==='home'&&n.level===w.level&&!n.stair?[{minX:n.x-.3,maxX:n.x+.3,minZ:n.z-.3,maxZ:n.z+.3}]:[];
 // ---- Nando's mind
 const N={mode:'home' as 'home'|'go',legs:[] as Leg[],yaw:NANDO_AT[0].work as number,act:'mend' as 'mend'|'sea'|'greet',until:6,wave:0,since:0,visit:0,piece:null as HomePieceId|null,speed:0,called:false,said:new Set<string>()};
 const say=(id:string,text:string)=>{if(N.said.has(id))return;N.said.add(id);cb.onSay?.(text);};
 const nGo=(level:0|1,x:number,z:number)=>{N.legs=route(n,{level,x,z},findFloorPath);N.mode='go';};
 const nHome=()=>{const h=NANDO_AT[n.level===0?0:1];nGo(n.level===0?0:1,h.x,h.z);};
 function visitPiece(id:HomePieceId){N.piece=id;N.visit=0;const s=spotOf(id);if(s.level!==n.level||n.stair||s.level===2)return;const tx=Math.cos(s.face),tz=-Math.sin(s.face);let best:[number,number]|null=null,bd=Infinity;for(const k of [-1.1,1.1,-1.4,1.4]){const px=s.stand.x+tx*k+Math.sin(s.face)*.1,pz=s.stand.z+tz*k+Math.cos(s.face)*.1;if(blocked(s.level,px,pz))continue;const d=Math.hypot(px-n.x,pz-n.z);if(d<bd){bd=d;best=[px,pz];}}if(best&&bd>.5&&bd<6)nGo(s.level as 0|1,best[0],best[1]);}
 let early=0;/* seconds in which Nando has eyes for their guest only */
 function stepNando(dt:number){N.since+=dt;early=Math.max(0,early-dt);let moving=false,ty:number|undefined;N.wave=Math.max(0,N.wave-dt);
  if(N.mode==='go'){const l=N.legs[0];if(!l)N.mode='home';else{const dx=l.x-n.x,dz=l.z-n.z,d=Math.hypot(dx,dz),ahead=Math.hypot(w.x+0-n.x-dx/(d||1)*.55,w.z-n.z-dz/(d||1)*.55)<.42&&w.level===n.level&&!covered,v=ahead?0:l.by==='stair'?.95:1.25;
    N.speed+=(v-N.speed)*(1-Math.exp(-dt*7));const m=Math.min(d,N.speed*dt);if(d<.06){N.legs.shift();if(l.by==='stair'){n.stair=false;n.level=l.level;}}else{n.x+=dx/d*m;n.z+=dz/d*m;if(l.by==='stair'){const s=n.z>STAIR.z0&&n.z<STAIR.z1;n.stair=s;if(!s)n.level=n.z>=STAIR.z1?1:0;}if(N.speed>.06){N.yaw+=wrap(Math.atan2(dx,dz)-N.yaw)*(1-Math.exp(-dt*7));moving=true;}}}}
  if(N.mode==='home'){N.speed=0;const at=NANDO_AT[n.level===0?0:1],home=Math.hypot(n.x-at.x,n.z-at.z)<.5,dw=Math.hypot(w.x-n.x,w.z-n.z),close=w.level===n.level&&dw<2.6;
   if(N.piece&&!cam.focus){N.visit+=dt;if(N.visit>3.5){N.piece=null;if(!home&&!close)nHome();}}else if(!home&&!close&&N.since>7&&!greetOn&&early<=0){N.since=0;nHome();}
   if(N.since>N.until){N.since=0;N.act=N.act==='mend'?'sea':'mend';N.until=N.act==='mend'?11:6;}
   if(N.piece&&n.level===w.level){const s=spotOf(N.piece);ty=Math.atan2(s.at[0]-n.x,s.at[2]-n.z);if(dw<2.5&&(cam.f>.5||N.visit<1.2)&&Math.sin(time*.8)>.2)ty=Math.atan2(w.x-n.x,w.z-n.z);}else if(hello>0){hello-=dt;ty=Math.PI+.5;if(hello<=0){N.wave=2;}}else if(greetOn)ty=Math.atan2(w.x*.45+camera.position.x*.55-n.x,w.z*.45+camera.position.z*.55-n.z);else if(close||N.wave>0||early>0&&w.level===n.level)ty=Math.atan2(w.x-n.x,w.z-n.z);else ty=home?(N.act==='mend'?at.work:Math.PI+.6):undefined;
   if(ty!==undefined)N.yaw+=wrap(ty-N.yaw)*(1-Math.exp(-dt*4));
   // up after you, down after you
   if(N.piece===null&&!cam.focus){const lv=w.level===0?0:1;if(!w.stair&&lv!==n.level)N.speed=0;if(!w.stair&&lv!==(n.level===0?0:1)){upFor+=dt;if(upFor>1.6){upFor=0;const h=NANDO_AT[lv];nGo(lv as 0|1,h.x,h.z);}}else upFor=0;}
   if(close&&!N.called){N.called=true;if(!reduced)N.wave=1.5;}else if(!close&&dw>5)N.called=false;}
  const mend=N.mode==='home'&&N.act==='mend'&&!N.piece&&Math.abs(wrap(N.yaw-NANDO_AT[n.level===0?0:1].work))<.35&&n.level===0,sees=w.level===n.level&&!moving&&!mend;
  nMotion.facing=N.yaw;nMotion.lookX=sees?w.x:undefined;nMotion.lookZ=sees?w.z:undefined;nMotion.lookY=sees?1.3:undefined;nMotion.called=N.wave>0?Math.sin(Math.min(1,N.wave/1.5)*Math.PI)*.95:0;/* bends down once, works there by fits and starts, and comes up when he is done: the whole move in a loop stood him up every 2.4 s (Jan 1 2027) */if(mend&&bench<=.6){if(bench<.3&&!turnWork)bench=Math.min(.3,bench+dt*.3);else{turnWork+=dt*3*Math.max(.12,.55+.6*Math.sin(time*.55));bench=.45-.15*Math.cos(turnWork);}}else if(bench>0){turnWork=0;bench+=dt*(moving?1.1:.45);if(bench>=1)bench=0;}
  nMotion.job=bench>0&&!reduced?{kind:'twist',progress:bench,upper:true}:undefined;nMotion.travelMode='walk';
  if(N.piece&&cam.f>.4&&!moving&&!reduced)nMotion.called=Math.max(nMotion.called??0,.34+.2*Math.sin(time*1.7));
  nando.update(n.x,n.z,dt,time,reduced,nMotion);const y=heightOf(n);
  nando.root.position.y=y;shadowAt(1,n.x,y,n.z,.32*nando.profileScale);return moving;}
 let upFor=0,hello=0,bench=0/* how far through the work move (jobPoses.ts twist) */,turnWork=0;
 // ---- the place to sit: feet over the water, the camera comes to rest, nothing asks for anything
 const seat=edgeSeat(player);let sitting=false,sat=0,sitK=0,sitD=3;const se={x:0,y:0,z:0};
 const stand=()=>{if(!sitting)return;sitting=false;cam.pitch=VIEW[cam.view].pitch;cam.yaw=cam.input=Math.PI-.35;cam.held=1.5;w.x=SEAT.x;w.z=SEAT.z;cb.onSit?.(false);};
 // ---- camera
 let eyeX=0,eyeY=0,eyeZ=0,fov=0;const wantFov=()=>{const tall=aspect<.8,V=VIEW[cam.focus||sitting||greetOn?'behind':cam.view];return tall?V.tallFov:aspect<1.25?V.fov+4:V.fov;};
 function frameRoom(){fov=wantFov();camera.fov=fov;camera.aspect=aspect;camera.updateProjectionMatrix();}
 let talkSet=false,greetOn=false;const spot={x:0,feet:0,z:0},other={x:0,feet:0,z:0};
 /** The close look: a card is open. The eye stands free (homeCamera.ts `look`); the card takes the lower half of a phone, the right side of a wide screen: the eye turns, so that the thing stands in what is left. */
 function focusOf(id:HomePieceId|'talk'){const tall=aspect<.8,fv=Math.tan(T.MathUtils.degToRad(camera.fov/2));let d:number;
  if(id==='talk'){if(!talkSet){talkSet=true;const at={x:n.x,feet:heightOf(n)-.1,z:n.z},aim={yaw:wrap(Math.atan2(w.x-n.x,w.z-n.z)+Math.PI-.5),pitch:.1,reach:2.5};find(space,at,aim,null,{x:w.x,feet:heightOf(w),z:w.z},far);eyeAt(space,at,aim.yaw+far.yaw,aim.pitch+far.pitch,far.d,fo);}ft.set(n.x,heightOf(n)+1.05,n.z);}
  else{const s=spotOf(id);d=s.near*(tall?1.12:1.02);const b=s.face+(s.level===0||id==='boots'||id==='ball'?.3:.14)*(s.at[0]>0?1:-1)*(Math.abs(Math.sin(s.face))>.5?0:1);if(!lookAtThing(space,s.at,Math.max(...s.half),b,d,id==='kitchen'||id==='notebook'||id==='trunk'?.62:.16,fo)){fo.x=camera.position.x;fo.y=camera.position.y;fo.z=camera.position.z;}ft.set(...s.at);}
  fp.set(fo.x,fo.y,fo.z);d=fp.distanceTo(ft);if(tall)ft.y-=d*fv*.46;else{const l=Math.hypot(ft.x-fp.x,ft.z-fp.z)||1,m=d*fv*aspect*.34,rx=-(ft.z-fp.z)/l,rz=(ft.x-fp.x)/l;ft.x+=rx*m;ft.z+=rz*m;}}
 /** Three's own test asks a ball round the whole wall; the box is far tighter. */
 const frustum=new T.Frustum(),pv=new T.Matrix4(),sees=(m:T.Mesh)=>frustum.intersectsBox(m.geometry.boundingBox!);
 function placeCamera(dt:number,snap=false){const tall=aspect<.8,feet=heightOf(w),V=VIEW[sitting||greetOn?'behind':cam.view],ease=(q:number)=>snap||reduced?1:1-Math.exp(-dt*q);
  cam.drag=Math.max(0,cam.drag-dt);spot.x=w.x;spot.feet=climb?climbY:sitting?-.45:feet;spot.z=w.z;other.x=n.x;other.z=n.z;other.feet=n.level===w.level&&!n.stair?heightOf(n):-50;
  cam.reach=(tall?V.tall:V.reach)*cam.zoom*(w.level===2&&cam.view!=='close'?.8:1);
  if(snap)rig.cut();const first=snap&&greetOn;if(first){const h=tall?HELLO.tallEye:HELLO.eye;rig.put(h[0],h[1],h[2]);}
  const e=rig.step(snap?.001:dt,spot,cam,other,greetOn||cam.view==='corner'&&cam.drag<=0&&!sitting,climb||sitting||snap?undefined:ahead(w,vx,vz));
  /* where the lens points: you, the greeting, or half way to the thing beside you */let lx=w.x,ly=spot.feet+(tall?1.6:1.5),lz=w.z;if(greetOn){const h=tall?HELLO.tallAt:HELLO.at;lx=h[0];ly=h[1];lz=h[2];}else if(sitting){ly=.72;lz-=tall?SIT.tallOut:SIT.out;}else if(cam.view==='close'&&near){const a=near.kind==='look'?spotOf(near.id).at:near.kind==='talk'?[n.x,heightOf(n)+1.2,n.z]:null,q=tall?.24:.42;if(a){lx+=(a[0]-lx)*q;ly+=(a[1]-ly)*q;lz+=(a[2]-lz)*q;}}else if(cam.view==='corner')ly-=.5;
  const kt=ease(greetOn?3:9);cam.tx+=(lx-cam.tx)*kt;cam.ty+=(ly-cam.ty)*kt;cam.tz+=(lz-cam.tz)*kt;
  if(greetOn&&(cam.focus||sitting||climb||w.level!==0))greetOn=false;
  /* beside the one who sits, out over the water; it glides there and back */sitK+=((sitting?1:0)-sitK)*ease(3.2);if(sitting&&snap)sitK=1;if(sitK<.002)sitK=0;if(sitK){const want=(tall?SIT.tall:SIT.reach)*cam.zoom,d=sitEye(space,cam.yaw,cam.pitch,want,se);sitD+=(d-sitD)*(d<sitD?1:ease(4));sitEye(space,cam.yaw,cam.pitch,sitD,se);const k=sitK*sitK*(3-2*sitK);eyeX=e.x+(se.x-e.x)*k;eyeY=e.y+(se.y-e.y)*k;eyeZ=e.z+(se.z-e.z)*k;}else{eyeX=e.x;eyeY=e.y;eyeZ=e.z;}
  const f=cam.focus?1:0;cam.f+=(f-cam.f)*ease(5.5);if(Math.abs(f-cam.f)<.004)cam.f=f;
  const wf=wantFov();if(Math.abs(wf-fov)>.02){fov+=(wf-fov)*ease(5);camera.fov=fov;camera.updateProjectionMatrix();}
  if(cam.focus)focusOf(cam.focus);const q=cam.f*cam.f*(3-2*cam.f);camera.position.set(eyeX+(fp.x-eyeX)*q,eyeY+(fp.y-eyeY)*q,eyeZ+(fp.z-eyeZ)*q);look.set(cam.tx+(ft.x-cam.tx)*q,cam.ty+(ft.y-cam.ty)*q,cam.tz+(ft.z-cam.tz)*q);camera.lookAt(look);camera.updateMatrixWorld();frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  /* what stands in the line to the player opens; with a card open nothing has to */const mask=cam.f>.5?space.by(camera.position.x,camera.position.y,camera.position.z):cut.aim(camera.position.x,camera.position.y,camera.position.z,w.x,spot.feet,w.z,sitting?0:spot.feet);for(const o of swaps)o.mesh.material=mask&o.bit?o.cut:o.plain;
  // the floors and walls nobody sees
  for(const g of ['n','s','e','w','g0','b0','c0','g1','roof'] as const)for(const m of parts[g])m.visible=sees(m);
  const lv=w.stair?1:w.level,loft=lv===2||camera.position.y>4.2;for(const m of parts.g2)m.visible=loft;found.group.visible=lv===2;player.root.visible=cam.f<.55;}
 // ---- a frame
 const frameMs=()=>{const t=tierSettings();const base=mobile?Math.max(1000/30,t.frameMs):t.cap30Everywhere?t.frameMs:0;return performance.now()-idleAt>LOOK_BACK?Math.max(base,50):base;};
 function anchor(q:HomeNear){if(q.kind==='look'){const s=spotOf(q.id);return [s.at[0],s.at[1]+s.half[1]+.12,s.at[2]];}if(q.kind==='talk')return [n.x,heightOf(n)+1.95,n.z];if(q.kind==='up')return [LADDER.x,HOME.floors[1]+1.9,LADDER.foot];if(q.kind==='down')return [LADDER.x,HOME.floors[2]+1.15,LADDER.top];if(q.kind==='sit')return [SEAT.x,.75,SEAT.edge];return [BALCONY.x,HOME.floors[1]+1.75,-HOME.hd];}
 function standOf(q:HomeNear){if(q.kind==='look'){const s=spotOf(q.id);return {level:s.level,...s.stand};}if(q.kind==='talk'){const a=Math.atan2(w.x-n.x,w.z-n.z);let x=n.x+Math.sin(a)*1.1,z=n.z+Math.cos(a)*1.1;const p={x,z};collide(n.level,p);x=p.x;z=p.z;return {level:n.level,x,z};}if(q.kind==='sit')return {level:0 as const,x:SEAT.x,z:SEAT.z};return {level:w.level,x:w.x,z:w.z};}
 function tick(now:number){frame=0;if(disposed||!active||document.hidden)return;
  const interval=frameMs();if(interval>0){const nx=frameCapSlot(now,slot,interval);if(nx<0){frame=requestAnimationFrame(tick);return;}slot=nx;}
  const dt=Math.max(.001,Math.min(.06,last?(now-last)/1000:1/60));last=now;time+=dt;frames++;advance(dt);draw();draws++;if(!firstSent){firstSent=true;cb.onFirstFrame?.();}
  if(covered){coverLeft-=dt;if(coverLeft<=0){last=0;slot=0;return;}}frame=requestAnimationFrame(tick);}
 function advance(dt:number){
  // -- input: the stick is read in the picture's frame; on the stair the picture turns, so a held stick keeps its first meaning
  let sx=stick.x+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),sz=stick.z+Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));const held=Math.hypot(sx,sz)>.08&&!covered&&!leaving;
  cam.stair=w.stair?1:Math.max(0,cam.stair-dt);const seen=rig.seen();if(!held)cam.input=seen;else if(!w.stair)cam.input+=wrap(seen-cam.input)*(1-Math.exp(-dt*(cam.stair>0?1.2:7)));
  let ix=0,iz=0;if(sitting){sat+=dt;if(held&&sat>.5)stand();}
  if(held){legs=[];want=null;greetOn=false;idleAt=performance.now();const s=Math.sin(cam.input),c=Math.cos(cam.input);ix=-sz*s-sx*c;iz=-sz*c+sx*s;const l=Math.max(1,Math.hypot(ix,iz));ix/=l;iz/=l;}
  if(climb){climb.t=Math.min(1,climb.t+dt/1.05);const a=climb.t,e=a*a*(3-2*a),h0=HOME.floors[climb.from.level],h1=HOME.floors[climb.to.level],up=h1>h0,q=up?Math.max(0,(a-.7)/.3):Math.min(1,a/.3);w.x=climb.from.x+(climb.to.x-climb.from.x)*e;w.z=climb.from.z+(climb.to.z-climb.from.z)*q;climbY=h0+(h1-h0)*(up?Math.min(1,a/.82):Math.max(0,(a-.18)/.82));if(climb.t>=1){w.level=climb.to.level;w.x=climb.to.x;w.z=climb.to.z;climb=null;legs.shift();}vx=vz=0;}
  else if(!held&&legs.length&&!covered){const l=legs[0];if(l.by==='ladder'){beginClimb(l);}else{const dx=l.x-w.x,dz=l.z-w.z,d=Math.hypot(dx,dz);if(!leaving&&stuck.step(l,d,dt)){legs=[];want=null;stuck.reset();}else if(d<(legs.length>1?.16:.1))legs.shift();else{const k=Math.min(1,legs.length>1?1:d*2.4);ix=dx/d*k;iz=dz/d*k;}}
   if(!legs.length&&want){const q=want;want=null;arrive(q);}}
  const resp=1-Math.exp(-dt*12),top=2.9;vx+=(ix*top-vx)*resp;vz+=(iz*top-vz)*resp;const ox=w.x,oz=w.z;
  if(sitting){w.x=SEAT.x;w.z=SEAT.edge;vx=vz=0;}else if(!climb){if(w.stair&&held){const up=Math.max(-1,Math.min(1,iz*1.25));vz+=(up*top*.82-vz)*resp;vx=0;}step(w,vx*dt,vz*dt,nBox());vx=(w.x-ox)/dt;vz=(w.z-oz)/dt;}
  const speed=Math.hypot(vx,vz);if(!leaving&&!climb&&frontExit(w,ix*2)){leaving=true;keys.clear();stick.x=stick.z=0;legs=[];cb.onExit?.('door');}
  if(Math.hypot(ix,iz)>.08&&!climb)yaw=Math.atan2(ix,iz);if(greetOn&&!legs.length&&!held&&speed<.4)yaw+=wrap(Math.atan2(n.x-w.x,n.z-w.z)+.35-yaw)*(1-Math.exp(-dt*5));if(climb)yaw=0;else if(sitting)yaw=Math.PI+.12;else if(cam.focus==='talk')yaw=Math.atan2(n.x-w.x,n.z-w.z);
  const feet=climb?climbY:heightOf(w);motion.facing=yaw;motion.intentHeading=speed>.1?Math.atan2(vx,vz):undefined;motion.stopDistance=legs.length?Math.hypot(legs[0].x-w.x,legs[0].z-w.z):undefined;motion.job=climb?{kind:'pull',progress:(climb.t*3)%1}:undefined;
  seat.swing(reduced?0:time);seat.w=Math.min(1,sat*3);motion.trick=sitting?seat:undefined;
  player.update(w.x,w.z,dt,time,reduced,motion);player.root.position.y=feet-(sitting?seat.drop*seat.w:0);shadowAt(0,w.x,climb||sitting?-50:feet,w.z,.3);
  const lv=w.level;if(lv!==lastLevel&&!w.stair&&!climb){if(lastLevel>=0){if(lv===1&&lastLevel===0)say('up',CALLS.up);if(lv===2)say('loft',CALLS.loft);if(lv===0)say('down',CALLS.down);}lastLevel=lv;cb.onLevel?.(lv);}
  stepNando(dt);
  // -- what is near
  const q=leaving||climb||covered||sitting?null:nearest(w,n.stair?null:n),nk=nearKey(q);if(!covered&&nk!==key){key=nk;near=q;cb.onNear?.(q);ring.visible=!!q&&(q.kind==='look');if(q&&q.kind==='look'){const s=spotOf(q.id);ring.position.set(s.stand.x,HOME.floors[s.level]+.035,s.stand.z);}}
  // -- the camera turns after you while you walk, never while you look around
  cam.held=Math.max(0,cam.held-dt);const toStair=w.stair||legs[0]?.by==='stair';
  if(climb)cam.yaw+=wrap(.25-cam.yaw)*(1-Math.exp(-dt*3));else if(toStair&&cam.held<=0)cam.yaw+=wrap(STAIR_YAW-cam.yaw)*(1-Math.exp(-dt*4));else if(speed>.6&&cam.held<=0&&cam.view!=='corner'){const d=wrap(Math.atan2(vx,vz)-cam.yaw);if(Math.abs(d)<2.5)cam.yaw+=Math.sin(Math.max(-1.57,Math.min(1.57,d)))*dt*(legs.length?1.5:.95);}
  else if(cam.view==='close'&&near?.kind==='look'&&speed<.3&&cam.held<=0){const s=spotOf(near.id);/* from the side, so that you do not stand before it; the side nearer to the middle of the house */const to=Math.atan2(s.at[0]-w.x,s.at[2]-w.z),out=(a:number)=>Math.abs(w.x-Math.sin(a)*1.9)+Math.abs(w.z-Math.cos(a)*1.9);cam.yaw+=wrap((out(to+1)<out(to-1)?to+1:to-1)-cam.yaw)*(1-Math.exp(-dt*3));}
  placeCamera(dt);
  if(near&&!covered){const a=anchor(near);projected.set(a[0],a[1],a[2]).project(camera);const vis=Math.abs(projected.x)<1.4&&projected.z<1&&projected.z>-1;const px=T.MathUtils.clamp((projected.x*.5+.5)*vw,70,vw-70),py=T.MathUtils.clamp((-projected.y*.5+.5)*vh,vh*.2,vh*(aspect<.8?.62:.72));cb.onPrompt?.(px,vis?py:vh*.5,true);promptVisible=true;}else if(promptVisible){promptVisible=false;cb.onPrompt?.(0,0,false);}
  // -- small life: curtains, sea, fish
  if(!reduced)leaves.update(time);wind.update(camera,time,!reduced);if(!reduced)life.update(time,dt);flutter.update(camera,time,!reduced);world?.step(dt,reduced);view?.update(camera,dt,!reduced);
  if(hour==='night'&&!covered&&w.level===0&&w.z<-1.4&&frames>200)say('night',CALLS.night);}
 let climbY=0;
 function beginClimb(l:Leg){climb={from:{...w},to:l,t:0};climbY=HOME.floors[w.level];if(!legs.length||legs[0]!==l)legs=[l];near=null;key='';cb.onNear?.(null);ring.visible=false;}
 function sit(){if(sitting||leaving||climb)return;clearInput();sitting=true;sat=0;cam.yaw=SIT.yaw;cam.pitch=SIT.pitch;cam.held=0;cam.zoom=1;near=null;key='';cb.onNear?.(null);ring.visible=false;cb.onSit?.(true);wake();}
 function arrive(q:HomeNear){if(q.kind==='sit'){sit();return;}if(q.kind==='look'){const s=spotOf(q.id);yaw=Math.atan2(s.at[0]-w.x,s.at[2]-w.z);}else if(q.kind==='talk')yaw=Math.atan2(n.x-w.x,n.z-w.z);}
 function walkTo(q:HomeNear){greetOn=false;const s=standOf(q);want=q;legs=route(w,s,findFloorPath,nBox());stuck.reset();idleAt=performance.now();if(!legs.length||Math.hypot(w.x-s.x,w.z-s.z)<.15){legs=[];want=null;arrive(q);}wake();}
 function wake(){idleAt=performance.now();if(!frame&&active&&!disposed&&!document.hidden){last=0;slot=0;frame=requestAnimationFrame(tick);}}
 function resize(){const cw=canvas.clientWidth||1,ch=canvas.clientHeight||1;vw=cw;vh=ch;const r=canvas.getBoundingClientRect();vl=r.left;vt=r.top;aspect=cw/ch;frameRoom();if(covered&&active)coverLeft=Math.max(coverLeft,.3);if(active)wake();}
 function clearInput(){keys.clear();stick.x=stick.z=0;legs=[];want=null;vx=vz=0;}
 function onKey(e:KeyboardEvent){if(leaving||covered)return;if(!/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code)||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement)return;e.preventDefault();if(e.type==='keydown')keys.add(e.code);else keys.delete(e.code);wake();}
 const visibility=()=>{if(document.hidden){keys.clear();stick.x=stick.z=0;cancelAnimationFrame(frame);frame=0;}else if(!covered)wake();};
 const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(resize);
 function listen(on:boolean){if(on===listening)return;listening=on;const f=on?'addEventListener':'removeEventListener' as const;if(on)observer?.observe(canvas);else observer?.disconnect();window[f]('keydown',onKey as EventListener);window[f]('keyup',onKey as EventListener);window[f]('blur',clearInput);document[f]('visibilitychange',visibility);}
 function arriveVisit(){const s=STARTS[start];Object.assign(w,{x:s.x,z:s.z,level:s.level,stair:false});vx=vz=0;yaw=s.yaw;leaving=false;firstSent=false;covered=false;climb=null;legs=s.to?[{...s.to,by:'walk',level:s.level}]:[];want=null;near=null;key='';ring.visible=false;keys.clear();stick.x=stick.z=0;stuck.reset();lastLevel=-1;
  const lv=s.level===0?0:1,h=NANDO_AT[lv];Object.assign(n,{x:h.x,z:h.z,level:lv,stair:false});N.mode='home';N.legs=[];N.piece=null;N.act='mend';N.since=0;N.until=9;N.yaw=h.work;N.called=false;stand();if(start==='door'){Object.assign(n,NANDO_HELLO);N.yaw=Math.PI;N.called=true;N.act='sea';hello=reduced?0:1.1;}N.said.clear();N.said.add('down');cam.focus=null;cam.f=0;cam.stair=0;cam.zoom=1;cam.drag=0;cam.yaw=cam.input=start==='door'?entryYaw():s.yaw;cam.pitch=VIEW[cam.view].pitch;cam.held=start==='door'?4.5:0;greetOn=start==='door';early=start==='door'?25:0;idleAt=performance.now();
  player.update(w.x,w.z,0,0,reduced,{facing:yaw,resumePose:true,travelMode:'walk'});player.root.position.y=heightOf(w);nando.update(n.x,n.z,0,0,reduced,{facing:N.yaw,resumePose:true,travelMode:'walk'});nando.root.position.y=heightOf(n);resize();placeCamera(0,true);}
 /** First floor met along the ray: its height, its place. */
 function floorHit():{level:0|1|2;x:number;z:number;d:number}|null{let best:{level:0|1|2;x:number;z:number;d:number}|null=null;for(const l of [0,1,2] as const){plane.constant=-HOME.floors[l];if(!ray.ray.intersectPlane(plane,hit))continue;const {x,z}=hit;if(Math.abs(x)>HOME.hw||Math.abs(z)>HOME.hd)continue;if(l===1&&(x>WELL.minX&&z<WELL.maxZ||x>STAIR_HOLE.minX&&z<STAIR_HOLE.maxZ&&z>STAIR_HOLE.minZ))continue;if(l===2&&(Math.abs(x)>LOFT.maxX||z<LOFT.minZ||x>LADDER_HOLE.minX&&x<LADDER_HOLE.maxX&&z<LADDER_HOLE.maxZ))continue;const d=hit.distanceTo(ray.ray.origin);if(!best||d<best.d)best={level:l,x,z,d};}return best;}
 const counts=()=>({triangles:Math.round(tris),draws:merged.length,leaves:leaves.triangles/4,parts:Object.fromEntries(merged.map(m=>[m.name.slice(5),Math.round(m.geometry.getAttribute('position').count/3)])),found:found.counts,empty:found.empty});
 return {
  hour,setCallbacks(next:HomeCallbacks){cb=next;if(firstSent&&!covered&&!disposed)next.onFirstFrame?.();if(near&&!covered)next.onNear?.(near);},
  /** Where the next visit begins. */setStart(s:HomeStart){start=s;},
  setStick(a:number,b:number){if(leaving)return;stick.x=a;stick.z=b;wake();},
  /** Drag to look (CSS pixels). */
  look(dx:number,dy:number){if(leaving||covered)return;if(cam.drag<=0&&!sitting)rig.rebase(cam);cam.yaw=wrap(cam.yaw-dx*.0062);cam.pitch=T.MathUtils.clamp(cam.pitch+dy*.0045,PITCH[0],PITCH[1]);cam.held=6;cam.drag=.7;greetOn=false;wake();},
  /** Two fingers or the wheel: nearer, farther (factor). */
  zoom(f:number){if(leaving||covered||!(f>0))return;if(cam.drag<=0&&!sitting)rig.rebase(cam);cam.zoom=T.MathUtils.clamp(cam.zoom*f,ZOOM[0],ZOOM[1]);cam.held=Math.max(cam.held,2);cam.drag=.7;greetOn=false;wake();},
  get view(){return cam.view;},
  /** The camera button: behind you, the whole room, close up. */
  nextView(){if(leaving||covered)return cam.view;cam.view=lastView=VIEWS[(VIEWS.indexOf(cam.view)+1)%VIEWS.length];cam.zoom=1;cam.held=0;cam.drag=0;greetOn=false;cam.pitch=VIEW[cam.view].pitch;cam.yaw=rig.seen();if(cam.view==='corner'){spot.x=w.x;spot.z=w.z;spot.feet=heightOf(w);cam.reach=VIEW.corner.reach;corner(space,spot,cam);}rig.cut();cb.onView?.(cam.view);wake();return cam.view;},
  /** A tap: a piece or Nando walks you to it (any floor), the floor walks there. */
  pick(clientX:number,clientY:number):string|null{if(leaving||covered||climb)return null;ndc.set((clientX-vl)/vw*2-1,1-(clientY-vt)/vh*2);ray.setFromCamera(ndc,camera);if(sitting){stand();return null;}const floor=floorHit();let best:HomeNear|null=null,bd=floor?floor.d+.35:Infinity;
   for(const s of SPOTS){if(s.id==='hooks'&&best)continue;const [x,y,z]=s.at,[a,b,c]=s.half;box3.min.set(x-a-.08,y-b-.08,z-c-.08);box3.max.set(x+a+.08,y+b+.08,z+c+.08);if(ray.ray.intersectBox(box3,hit)){const d=hit.distanceTo(ray.ray.origin)+(s.id==='hooks'?.4:0);if(d<bd){bd=d;best={kind:'look',id:s.id};}}}
   const hy=heightOf(n);box3.min.set(n.x-.42,hy,n.z-.42);box3.max.set(n.x+.42,hy+1.8,n.z+.42);if(ray.ray.intersectBox(box3,hit)&&hit.distanceTo(ray.ray.origin)<bd)best={kind:'talk'};
   if(best){walkTo(best);return best.kind==='look'?best.id:best.kind;}
   if(floor){greetOn=false;const p={x:floor.x,z:floor.z};collide(floor.level,p,nBox());legs=route(w,{level:floor.level,...p},findFloorPath,nBox());want=null;stuck.reset();wake();}return null;},
  /** The ladder's button. */
  climb(){if(climb||leaving)return;const to:Leg=w.level===2?{...LADDER.at,by:'ladder',level:1}:{...LADDER.on,by:'ladder',level:2};legs=[to];beginClimb(to);wake();},
  /** The place at the edge: sit down (moving gets one up again). */
  sit(){walkTo({kind:'sit'});},standUp(){stand();wake();},
  /** The balcony door's button. */
  balcony(){if(leaving)return;leaving=true;clearInput();cb.onExit?.('balcony');},
  /** The camera goes to a piece (or to Nando) and he comes along; null = back. */
  focus(id:HomePieceId|'talk'|null){if(id&&id!=='talk')visitPiece(id);if(id==='talk'){talkSet=cam.focus==='talk';N.legs=[];N.mode='home';N.piece=null;N.since=0;if(!reduced)N.wave=1.2;}cam.focus=id;if(id)focusOf(id);coverLeft=2.6;wake();},
  setCovered(v:boolean){if(v===covered)return;covered=v;if(v){clearInput();coverLeft=2.6;wake();}else{idleAt=performance.now();key='';near=null;wake();}},
  clearInput,callVisitor(){life.call();return life;},/** Lab only: the seated pose. */seatPose:seat,
  debugPlace(level:0|1|2,x:number,z:number,a=yaw,pitch=cam.pitch){if(leaving)return;Object.assign(w,{x,z,level,stair:false});greetOn=false;yaw=cam.yaw=cam.input=a;cam.pitch=pitch;vx=vz=0;legs=[];cam.held=1;placeCamera(0,true);wake();},
  /** Test hook: time by hand (the loop is not needed). */
  debugStep(sec:number){for(let t=0;t<sec;t+=1/30){time+=1/30;advance(1/30);}draw();},debugGo(level:0|1|2,x:number,z:number){legs=route(w,{level,x,z},findFloorPath,nBox());stuck.reset();wake();return legs.length;},
  screenOf(id:string){const q:HomeNear=id==='talk'?{kind:'talk'}:{kind:'look',id:id as HomePieceId},a=q.kind==='look'?spotOf(q.id).at:[n.x,heightOf(n)+1,n.z];projected.set(a[0],a[1],a[2]).project(camera);return {x:vl+(projected.x*.5+.5)*vw,y:vt+(-projected.y*.5+.5)*vh,front:projected.z<1};},
  get state(){return {x:w.x,z:w.z,level:w.level,stair:w.stair,feet:heightOf(w),yaw,near:nearKey(near)||null,leaving,covered,sleeping:frame===0,frames,draws,climbing:!!climb,sitting,legs:legs.length,nando:{x:n.x,z:n.z,level:n.level,stair:n.stair,mode:N.mode,act:N.act},cam:camera.position.toArray(),counts:counts(),render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}};},
  threeScene:scene,camera,counts,/** What the island outside costs in a picture. */get outside(){return world?.stats??null;},/** Lab: with everything of the island drawn again, to compare. */outsideAll(on:boolean){world?.all(on);},
  /** Programs + uploads on the page's renderer without touching the canvas (the walk-in rooms' own way). */
  async prepareGpu(stepUp?:()=>Promise<void>,pieces?:RoomPieces){if(disposed)return;renderer.getSize(sizeTmp);const rw=Math.max(1,sizeTmp.x*.25|0),rh=Math.max(1,sizeTmp.y*.25|0);active=false;resize();arrivePose();renderer.initTexture(trim);if(stepUp)await stepUp();if(disposed)return;renderer.initTexture(print);if(stepUp)await stepUp();if(disposed)return;
   const warm=new T.WebGLRenderTarget(rw,rh,{depthBuffer:true,colorSpace:T.SRGBColorSpace});warm.texture.internalFormat='RGBA8';(warm as unknown as {isXRRenderTarget:boolean}).isXRRenderTarget=true;let pending:Promise<unknown>|null=null;const shell=new T.Scene();shell.onBeforeRender=()=>{try{pending=typeof renderer.compileAsync==='function'?renderer.compileAsync(scene,camera):(renderer.compile(scene,camera),null);}catch{pending=null;}};
   /* both faces of the room: the plain one and the one that opens before the lens (homeCut.ts) */for(const cutNow of [true,false]){for(const o of swaps)o.mesh.material=cutNow?o.cut:o.plain;
    if(lagOn('warm'))pending=warmCompileAsync(renderer,scene,camera,{target:warm,enter:applyRoomState,exit:restoreIslandState,tag:cutNow?'home-cut':'home'});else{applyRoomState();const prev=renderer.getRenderTarget();try{renderer.setRenderTarget(warm);keepRoomPrograms(renderer,()=>noBlockSoft(renderer,()=>renderer.render(shell,camera)));}finally{renderer.setRenderTarget(prev);restoreIslandState();}}
    if(pending)await (pending as Promise<unknown>).catch(()=>{});if(disposed){warm.dispose();return;}if(stepUp)await stepUp();if(disposed){warm.dispose();return;}}
   const all=()=>{for(const cutNow of [true,false]){for(const o of swaps)o.mesh.material=cutNow?o.cut:o.plain;allOnce();}},allOnce=()=>{applyRoomState();const prev2=renderer.getRenderTarget(),was=scene.children.map(o=>o.visible),culled=merged.map(m=>m.frustumCulled);scene.children.forEach(o=>o.visible=true);merged.forEach(m=>m.frustumCulled=false);try{renderer.setRenderTarget(warm);keepRoomPrograms(renderer,()=>noBlockSoft(renderer,()=>renderer.render(scene,camera)));}finally{renderer.setRenderTarget(prev2);scene.children.forEach((o,i)=>o.visible=was[i]);merged.forEach((m,i)=>m.frustumCulled=culled[i]);restoreIslandState();}};
   try{if(pieces)await pieces(scene,renderer,()=>{if(!disposed)all();});if(!disposed)all();}finally{warm.dispose();}},
  activate(){if(disposed)return;applyRoomState();listen(true);active=true;arriveVisit();wake();},
  deactivate(){active=false;covered=true;cancelAnimationFrame(frame);frame=0;keys.clear();stick.x=stick.z=0;listen(false);restoreIslandState();},
  renderNow(){if(!disposed){draw();draws++;}},
  gpuBytes(){let b=0;for(const m of merged)for(const a of Object.values(m.geometry.attributes))b+=(a as T.BufferAttribute).array.byteLength;return b+(PRINT*PRINT+TRIM*TRIM)*4*1.34;},
  dispose(){disposed=true;active=false;cancelAnimationFrame(frame);frame=0;listen(false);restoreIslandState();pack?.dispose();beard.dispose();player.dispose();nando.dispose();view?.dispose();found.dispose();leaves.dispose();flutter.dispose();wind.dispose();life.dispose();for(const m of merged)m.geometry.dispose();ring.geometry.dispose();shadowGeo.dispose();shadows.dispose();for(const m of [solidMat,printMat,glowMat,shadeMat,beamMat,ringMat,shadowMat])m.dispose();cut.dispose();trim.dispose();print.dispose();scene.clear();},
 };
 function arrivePose(){const s=STARTS[start];Object.assign(w,{x:s.x,z:s.z,level:s.level,stair:false});cam.yaw=cam.input=start==='door'?entryYaw():s.yaw;player.update(w.x,w.z,0,0,reduced,{facing:s.yaw,resumePose:true,travelMode:'walk'});player.root.position.y=heightOf(w);nando.update(n.x,n.z,0,0,reduced,{facing:N.yaw,resumePose:true,travelMode:'walk'});placeCamera(0,true);view?.update(camera,0,false);}
}
/** White whiskers under his smile, on the bean's own face. */
function whiskers(root:T.Object3D){const dims=root.userData.beanBody as {faceY:number;point:(u:number,a:number)=>T.Vector3;faceU:number}|undefined,chest=root.getObjectByName('player-chest'),mat=new T.MeshLambertMaterial({color:'#f1eee8'}),geos:T.BufferGeometry[]=[],group=new T.Group();
 if(dims&&chest){const torsoY=chest.position.y+(chest.parent&&chest.parent.name==='player-lumbar'?chest.parent.position.y:0);const u=dims.faceU-.115;for(const a of [-.52,-.27,0,.27,.52]){const p=dims.point(u-(.03*(1-Math.abs(a)*1.4)),a),g=new T.SphereGeometry(.075-.03*Math.abs(a),8,6);g.scale(1,1.05-Math.abs(a)*.3,.5);const m=new T.Mesh(g,mat);m.position.set(p.x,p.y-torsoY,p.z-.005);m.rotation.y=a;geos.push(g);group.add(m);}for(const s of [-1,1]){const p=dims.point(dims.faceU-.035,s*.17),g=new T.SphereGeometry(.045,8,5);g.scale(1.25,.5,.5);const m=new T.Mesh(g,mat);m.position.set(p.x,p.y-torsoY,p.z+.004);m.rotation.set(0,s*.17,-s*.35);geos.push(g);group.add(m);}chest.add(group);}
 return {dispose(){group.removeFromParent();geos.forEach(g=>g.dispose());mat.dispose();}};}
export type HomeScene=ReturnType<typeof homeBody> extends Generator<unknown,infer R,unknown>?R:never;
void stairY;
