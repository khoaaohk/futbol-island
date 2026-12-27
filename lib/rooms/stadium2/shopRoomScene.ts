import * as T from 'three';import type {RoomPieces} from '../roomPieces';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {noBlockSoft} from '@/lib/graphics/noBlockPrograms';
import {warmCompileAsync} from '@/lib/graphics/warmQueue';
import {keepRoomPrograms} from '@/lib/graphics/roomKeep';
import {lagOn} from '@/lib/lagSwitches';
import {wearBackpack} from '@/lib/graphics/backpack';
import {createPlayer,profileFor,type PlayerMotion} from '@/lib/graphics/player';
import {loadCustomization,beanLookFor,playerOutfit} from '@/lib/town/customization';
import {gearOutfit,readIslandGear} from '@/lib/shop/islandGear';
import {getQuizProgress} from '@/lib/town/quizProgress';
import {npcDress} from '@/lib/town/beanLooks';
import {frameCapSlot} from '@/lib/town/frameCap';
import {tierSettings} from '@/lib/graphics/heatTier';
import {installComicLook} from '@/lib/graphics/comicLook';
import {comicRoomTime} from '@/lib/graphics/comicRoomLook';
import {findFloorPath,createStuckWatch} from '@/lib/konbini/konbiniPath';
import type {NpcDefinition} from '@/lib/town/npcDialogues';
import {SR_ROOM,SR_DOOR,SR_ARRIVE,SR_ARRIVE_TO,shopRoomObstacles,shopRoomBlocked,shopRoomCollide,shopRoomExiting,shopRoomNearest,type ShopRoomLayout,type Fixture,type Display} from './shopRoomLayout';
import {SR_ATLAS,itemCell,LOGO_RECT,BAND_RECT,nameRect,type Rect} from './shopRoomAtlas';
/**
 * stadium-shoprooms (Dec 11 2026): the stadium's Club Shop / Matchday Store as walk-in rooms on the ISLAND renderer (rooms R4 plugin,
 * lib/rooms/stadium2/shopRoomModule.ts). The Kit Shop room's engine rules, on a smaller data-driven room (shopRoomLayout.ts):
 *  - the SAME materials as the Kit Shop room (lib/shop/shopScene.ts): solid = MeshLambertMaterial({vertexColors}), glow =
 *    MeshBasicMaterial({vertexColors, toneMapped:false}), print = MeshBasicMaterial({map, alphaTest:.5, toneMapped:false}), blob
 *    shadows = an InstancedMesh of a transparent MeshBasicMaterial, the stand ring = MeshBasicMaterial({color, toneMapped:false}); the
 *    same two lights (hemisphere + one directional, no shadow map), the same comic install and room render state, so the programs are
 *    the Kit Shop room's (+0) and both shops share every one of them;
 *  - the same perspective follow camera (frameRoom / placeCamera), walk (3 m/s, the Museum's pace), keys + stick + tap-to-walk, exit
 *    through the door gap, the loop that sleeps when nothing moves and the 30 fps phone cap;
 *  - built in slices (each `yield` = one host slice): shell, each fixture group, the displays, the merge, you, the keeper.
 * Static geometry: 3 merged meshes (solid, glow, print) + the ring + 2 blob shadows; no textures but the shared 512 px atlas.
 */
export type ShopRoomNear={kind:'look';item:string}|{kind:'talk'};
export type ShopRoomCallbacks={onNear?:(n:ShopRoomNear|null)=>void;onPrompt?:(x:number,y:number,visible:boolean)=>void;onExit?:()=>void;onFirstFrame?:()=>void};
/** The day / sunset / night light: the Kit Shop's comic presets (lib/shop/shopComicDress.ts SHOP_COMIC_LIGHT; tests pin equality). */
export const SR_LIGHT={day:{sky:'#efe6d2',upper:'#fff3e0',lower:'#f0d8b0',sun:'#fff1d8',hemi:1.25,direct:3.2,exposure:1.05},
 sunset:{sky:'#ecd3b4',upper:'#ffe2c8',lower:'#e0b088',sun:'#ffcf96',hemi:1.25,direct:3.0,exposure:1.05},
 night:{sky:'#3a3f66',upper:'#d8d6f4',lower:'#8f84a8',sun:'#fff0d2',hemi:1.15,direct:2.7,exposure:1}} as const;
/** The keeper as an island NPC definition (the existing conversation sheet + bean rig). */
export function keeperDef(L:ShopRoomLayout):NpcDefinition{const k=L.keeper;
 return {id:k.id,name:k.name,role:k.role,x:L.clerk.x,z:L.clerk.z,character:k.character,face:k.face as NpcDefinition['face'],clothing:'classic',
  look:{skin:k.skin,hair:k.hair as never},greeting:k.greeting,lines:k.lines,
  topics:[{id:'shop',question:'What is in the shop?',answer:L.store==='club-shop'?'Club shirts, a supporters’ scarf, a ball and boots. Walk up to one and tap Look to see it close.':'Match balls, boots and a matchday shirt. Walk up to one and tap Look to see it close.',
   followUp:{question:'Can I take one home?',answer:'Everything here is on show to look at and learn from. Your own kit is designed in the Kit Shop on the island.'}}]};
}

export function* shopRoomBody(canvas:HTMLCanvasElement,renderer:T.WebGLRenderer,L:ShopRoomLayout,atlas:HTMLCanvasElement){
 const mobile=matchMedia('(pointer:coarse)').matches,reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
 const comic=installComicLook(renderer),CL=SR_LIGHT[comic?comicRoomTime():'day'],S=L.scheme;
 const roomState={tone:comic?renderer.toneMapping:T.NoToneMapping,exposure:comic?CL.exposure:1,shadows:false};
 let islandState:{tone:T.ToneMapping;exposure:number;shadows:boolean}|null=null;const sizeTmp=new T.Vector2();
 function applyRoomState(){if(islandState)return;islandState={tone:renderer.toneMapping,exposure:renderer.toneMappingExposure,shadows:renderer.shadowMap.enabled};renderer.toneMapping=roomState.tone;renderer.toneMappingExposure=roomState.exposure;renderer.shadowMap.enabled=roomState.shadows;}
 function restoreIslandState(){if(!islandState)return;renderer.toneMapping=islandState.tone;renderer.toneMappingExposure=islandState.exposure;renderer.shadowMap.enabled=islandState.shadows;islandState=null;}
 function draw(){renderer.setRenderTarget(null);renderer.getSize(sizeTmp);renderer.setViewport(0,0,sizeTmp.x,sizeTmp.y);renderer.render(scene,camera);}
 const scene=new T.Scene();scene.background=new T.Color(comic?CL.sky:'#f4f2ed');
 const camera=new T.PerspectiveCamera(40,1,.1,80);
 scene.add(new T.HemisphereLight(comic?CL.upper:'#ffffff',comic?CL.lower:'#ddd7cc',comic?CL.hemi:2.1));const sun=new T.DirectionalLight(comic?CL.sun:'#fff4e4',comic?CL.direct:1.05);sun.position.set(-4,9,8);scene.add(sun);
 yield;

 // ---- Builders (the Kit Shop's: vertex paint with a baked gradient, uv dropped on the solid / glow lists) --------------------------
 const solid:T.BufferGeometry[]=[],glow:T.BufferGeometry[]=[],print:T.BufferGeometry[]=[];
 const color=new T.Color(),c2=new T.Color(),m4=new T.Matrix4(),q=new T.Quaternion(),eu=new T.Euler(),v=new T.Vector3(),sv=new T.Vector3();
 type Place={x?:number;y?:number;z?:number;rx?:number;ry?:number;rz?:number};
 function place(geo:T.BufferGeometry,{x=0,y=0,z=0,rx=0,ry=0,rz=0}:Place){const g=geo.index?geo.toNonIndexed():geo;if(g!==geo)geo.dispose();eu.set(rx,ry,rz);q.setFromEuler(eu);m4.compose(v.set(x,y,z),q,sv.set(1,1,1));g.applyMatrix4(m4);return g;}
 function paint(g:T.BufferGeometry,hex:string,low?:string,range:[number,number]=[0,SR_ROOM.h]){const pos=g.getAttribute('position'),n=pos.count,a=new Float32Array(n*3);color.set(hex);if(low)c2.set(low);
  for(let i=0;i<n;i++){let r=color.r,gg=color.g,b=color.b;if(low){const t=T.MathUtils.clamp((pos.getY(i)-range[0])/(range[1]-range[0]),0,1);r=c2.r+(color.r-c2.r)*t;gg=c2.g+(color.g-c2.g)*t;b=c2.b+(color.b-c2.b)*t;}a[i*3]=r;a[i*3+1]=gg;a[i*3+2]=b;}
  g.setAttribute('color',new T.BufferAttribute(a,3));return g;}
 const box=(w:number,h:number,d:number,hex:string,p:Place,low?:string,range?:[number,number])=>{const g=paint(place(new T.BoxGeometry(w,h,d),p),hex,low,range);g.deleteAttribute('uv');solid.push(g);return g;};
 const cyl=(r0:number,r1:number,h:number,seg:number,hex:string,p:Place)=>{const g=paint(place(new T.CylinderGeometry(r0,r1,h,seg),p),hex);g.deleteAttribute('uv');solid.push(g);return g;};
 const shine=(geo:T.BufferGeometry,hex:string,p:Place)=>{const g=paint(place(geo,p),hex);g.deleteAttribute('uv');g.deleteAttribute('normal');glow.push(g);return g;};
 /** A plane showing atlas rect r (w x h metres), facing +z unless turned. */
 const quad=(r:Rect,w:number,h:number,p:Place)=>{const g=new T.PlaneGeometry(w,h),uv=g.getAttribute('uv');
  for(let i=0;i<uv.count;i++)uv.setXY(i,(r.x+uv.getX(i)*r.w)/SR_ATLAS,1-(r.y+(1-uv.getY(i))*r.h)/SR_ATLAS);print.push(place(g,p));};
 const {halfW:HW,back:BK,front:FR,h:RH}=SR_ROOM,midZ=(FR+BK)/2,depth=FR-BK;

 // ---- Shell: tiled floor, back + side walls (gradient), base boards, cap trims, the low shopfront sill with the door gap
 box(HW*2,.2,depth,S.floorB,{y:-.1,z:midZ});
 for(let ix=0;ix<7;ix++)for(let iz=0;iz<5;iz++)if((ix+iz)%2===0){/* stadium-fix7: push the PLACED geometry (place() returns a non-indexed copy and disposes its input): pushing the disposed indexed plane made mergeGeometries return null, so the whole solid draw (floor, walls, fixtures, counter) was missing */const g=paint(place(new T.PlaneGeometry(2,depth/5),{x:-HW+1+ix*2,y:.004,z:BK+depth/10+iz*depth/5,rx:-Math.PI/2}),S.floorA);g.deleteAttribute('uv');solid.push(g);}
 box(HW*2+.6,RH,.3,S.wall,{y:RH/2,z:BK-.15},S.wallLow);
 for(const sx of [-1,1]){box(.3,RH,depth,S.wall,{x:sx*(HW+.15),y:RH/2,z:midZ},S.wallLow);box(.34,.1,depth+.3,S.ink,{x:sx*(HW+.15),y:RH+.05,z:midZ});box(.04,.14,depth,S.ink,{x:sx*(HW-.02),y:.07,z:midZ});}
 box(HW*2+.6,.1,.34,S.ink,{y:RH+.05,z:BK-.15});box(HW*2,.14,.04,S.ink,{y:.07,z:BK+.02});
 box(HW*2,.12,.05,S.trim,{y:RH-.5,z:BK+.03});// a gold dado line round the top of the back wall
 const dl=SR_DOOR.x-SR_DOOR.half-.05,dr=SR_DOOR.x+SR_DOOR.half+.05;
 box(dl+HW+.3,.5,.18,S.wall,{x:(dl-HW-.3)/2,y:.25,z:FR+.05},S.wallLow);box(HW+.3-dr,.5,.18,S.wall,{x:(dr+HW+.3)/2,y:.25,z:FR+.05},S.wallLow);
 for(const px of [-HW-.15,dl,dr,HW+.15])box(.14,1.1,.16,S.ink,{x:px,y:.55,z:FR+.05});
 box(2.6,.012,.9,S.feature,{y:.012,z:FR-.5});// the entrance mat in the shop's colour
 // ---- The brand wall: a feature panel in the store colour, a cream board framed in gold, the MLS GO art on it, the name board under
 {/* stadium-fix7: the whole brand wall sits under ~3.7 m (the top of the frame on the back wall from the arrival view): the mark was cropped at the top edge *//* stadium-fix8: and a little lower again (the desktop arrival frame's top edge meets the back wall at ~3.7 m: the panel top 3.5) */const pw=5.6,ph=2.6,py=2.2;box(pw,ph,.08,S.feature,{y:py,z:BK+.05},S.featureLow,[py-ph/2,py+ph/2]);
  const bw=L.brand==='logo'?2.7:4.8,bh=L.brand==='logo'?1.4:.82,by=L.brand==='logo'?2.6:2.95;
  box(bw+.16,bh+.16,.06,S.trim,{y:by,z:BK+.1});box(bw,bh,.05,S.cream,{y:by,z:BK+.13});
  if(L.brand==='logo')quad(LOGO_RECT,bw-.1,(bw-.1)*LOGO_RECT.h/LOGO_RECT.w,{y:by,z:BK+.165});
  else quad(BAND_RECT,bw-.1,(bw-.1)*BAND_RECT.h/BAND_RECT.w,{y:by,z:BK+.165});
  const nr=nameRect(L.store),nw=2.6;quad(nr,nw,nw*nr.h/nr.w,{y:L.brand==='logo'?1.45:2.2,z:BK+.11});
  if(L.brand==='band'){/* under the banner: a row of ball pictures on the panel (the match balls in the shop) */
   const balls=['ocean-ball','classic-ball','sunset-ball'];balls.forEach((id,k)=>{const c=itemCell(id);if(c)quad(c,.62,.62,{x:-.9+k*.9,y:1.42,z:BK+.11});});}
  // three pendant lamps over the floor (lit lenses + ink rods)
  /* stadium-fix7: the pendants hung in front of the shirts and the mark from the shop camera: a lit track along the top of the back wall instead */
  box(HW*2-.4,.1,.16,S.ink,{y:RH-.28,z:BK+.2});shine(new T.BoxGeometry(HW*2-.6,.04,.1),'#fff3c4',{y:RH-.35,z:BK+.22});}
 yield;

 // ---- Fixtures (one per slice) ------------------------------------------------------------------------------------------------
 const shirtCols=L.store==='club-shop'?[[S.feature,S.cream],['#2b6f86','#f7f3ea'],[S.cream,S.feature],['#203a33','#2f8f5a']]:[[S.feature,S.trim],['#e9644f',S.feature],['#f7f3ea','#2a5bd7'],[S.trim,S.feature]];
 /** A folded stack (n shirts) on a shelf top at (x, y, z). */
 const stack=(x:number,y:number,z:number,k:number,n=3,ry=0)=>{for(let s=0;s<n;s++){const c=shirtCols[(k+s)%shirtCols.length];box(.42,.07,.34,s%2?c[1]:c[0],{x,y:y+.035+s*.072,z,ry});}};
 /** A flat filler shirt on a hanger (body + two sleeves, the shopfront card's silhouette in 3D, 3 boxes). */
 const hangShirt=(x:number,y:number,z:number,k:number)=>{const c=shirtCols[k%shirtCols.length];box(.7,.82,.05,c[0],{x,y,z});box(.26,.26,.05,c[0],{x:x-.44,y:y+.25,z,rz:.5});box(.26,.26,.05,c[0],{x:x+.44,y:y+.25,z,rz:-.5});box(.7,.1,.055,c[1],{x,y:y+.18,z});};
 const scarf=(x:number,y:number,z:number,w:number,h:number,a:string,b:string,n=5)=>{const sh=h/n;for(let i=0;i<n;i++)box(w,sh-.01,.04,i%2?b:a,{x,y:y+h/2-sh/2-i*sh,z});box(w,.12,.045,b,{x,y:y-h/2-.04,z});};
 const ballQuad=(id:string,r:number,x:number,y:number,z:number)=>{const c=itemCell(id);if(c)quad(c,r*2,r*2,{x,y,z});};
 for(const f of L.fixtures){build(f);yield;}
 function build(f:Fixture){const x0=f.x-f.w/2,x1=f.x+f.w/2;
  switch(f.kind){
   case 'rail':{// a shirt rail on the back wall: two posts, a wood bar, filler shirts between the two catalogue shirts
    for(const px of [x0+.1,x1-.1])box(.08,2.4,.08,S.ink,{x:px,y:1.2,z:f.z});box(f.w,.06,.06,S.wood,{x:f.x,y:2.35,z:f.z});
    const shown=L.displays.filter(d=>d.kind==='hang'&&Math.abs(d.z-f.z)<1).map(d=>d.x);
    for(let k=0,xx=x0+.55;xx<x1-.3;xx+=.85,k++)if(shown.every(sx=>Math.abs(sx-xx)>.7))hangShirt(xx,1.75,f.z+.18,k);
    box(f.w-.2,.5,.6,S.wood,{x:f.x,y:.25,z:f.z+.05});for(let k=0;k<4;k++)stack(x0+.55+k*(f.w-1.1)/3,.5,f.z+.05,k,2);break;}
   case 'scarfWall':{// a pegboard in the store colour with scarves: the catalogue scarf in the middle, fillers either side
    box(f.w,2.6,.06,S.featureLow,{x:f.x,y:1.75,z:f.z});box(f.w+.12,.08,.1,S.trim,{x:f.x,y:3.08,z:f.z+.02});
    const cols:[string,string][]=[[S.feature,S.cream],['#2b6f86',S.cream],[S.cream,S.feature],['#203a33',S.trim]];
    [-1.5,-.8,.8,1.5].forEach((dx,k)=>{const [a,b]=cols[k];box(.05,.05,.12,S.trim,{x:f.x+dx,y:2.55,z:f.z+.08});scarf(f.x+dx,1.75,f.z+.11,.34,1.4,a,b);});
    box(f.w-.2,.5,.5,S.wood,{x:f.x,y:.25,z:f.z+.1});break;}
   case 'cubbies':{// the ball wall: a 4 x 2 grid of cubbies; the catalogue balls sit in two, filler balls in the rest
    box(f.w,2.3,.06,S.featureLow,{x:f.x,y:1.65,z:f.z-.2});
    for(const yy of [.5,1.25,2.0,2.75])box(f.w,.06,.5,S.cream,{x:f.x,y:yy,z:f.z});for(let k=0;k<=4;k++)box(.06,2.3,.5,S.cream,{x:x0+k*f.w/4,y:1.65,z:f.z});
    const shown=L.displays.filter(d=>d.kind==='ball').map(d=>d.x),fill=['sunset-ball','classic-ball','ocean-ball'];let n=0;
    for(let r=0;r<3;r++)for(let c=0;c<4;c++){const cx=x0+(c+.5)*f.w/4,cy=.8+r*.75;if(r===1&&shown.some(sx=>Math.abs(sx-cx)<.4))continue;ballQuad(fill[n++%3],.22,cx,cy,f.z+.1);}break;}
   case 'bootWall':{// the boot wall: a panel, two long shelves; the catalogue boots on the middle shelf, shoe boxes + filler boots
    box(f.w,2.3,.06,S.featureLow,{x:f.x,y:1.65,z:f.z-.2});
    for(const yy of [.6,1.22,1.95,2.68])box(f.w,.05,.45,S.cream,{x:f.x,y:yy,z:f.z});
    const fill=['retro-boots','fins-boots','track-boots'];
    for(let k=0;k<4;k++){const c=itemCell(fill[k%3]);if(c){quad(c,.72,.42,{x:x0+.55+k*(f.w-1.1)/3,y:2.18,z:f.z+.12});}}
    for(let k=0;k<6;k++)box(.52,.26,.34,k%2?S.trim:S.feature,{x:x0+.4+k*(f.w-.8)/5,y:.75,z:f.z+.02});
    for(let k=0;k<5;k++)box(.52,.2,.34,k%2?S.feature:'#e9644f',{x:x0+.6+k*(f.w-1.2)/4,y:2.81,z:f.z+.02});break;}
   case 'shelf':{// a side-wall shelf unit with folded shirt stacks (the Kit Shop's west wall, shorter)
    const side=Math.sign(f.x);box(.06,2.4,f.d,S.featureLow,{x:f.x+side*f.w/2-side*.04,y:1.2,z:f.z});
    for(const yy of [.45,1.15,1.85])box(f.w,.05,f.d,S.cream,{x:f.x,y:yy,z:f.z});
    for(const yy of [.45,1.15,1.85])for(let k=0;k<4;k++)stack(f.x,yy+.025,f.z-f.d/2+.45+k*(f.d-.9)/3,k+Math.round(yy*3),3,Math.PI/2);break;}
   case 'mirror':{// the fitting mirror: a gold frame round a pale glass (unlit) on the side wall, a little stool
    const side=Math.sign(f.x);box(.06,2.2,f.d+.14,S.trim,{x:f.x+side*.08,y:1.25,z:f.z});shine(new T.PlaneGeometry(f.d,2),'#dfeef2',{x:f.x+side*.04,y:1.25,z:f.z,ry:-side*Math.PI/2});
    box(.5,.42,.5,S.wood,{x:f.x-side*.55,y:.21,z:f.z+.9});break;}
   case 'table':{// the centre display table: wood top on ink legs, folded stacks, a ball stand
    box(f.w,.08,f.d,S.wood,{x:f.x,y:.88,z:f.z});box(f.w-.2,.7,f.d-.2,S.cream,{x:f.x,y:.45,z:f.z},S.wallLow,[0,.9]);
    for(let k=0;k<3;k++)stack(f.x-f.w/2+.45+k*.5,.92,f.z,k,3);
    cyl(.1,.14,.16,10,S.ink,{x:f.x+.65,y:1.0,z:f.z});break;}
   case 'gearTable':{// matchday gear: cones, bottles, bibs, a ball net
    box(f.w,.08,f.d,S.wood,{x:f.x,y:.88,z:f.z});box(f.w-.2,.7,f.d-.2,S.cream,{x:f.x,y:.45,z:f.z},S.wallLow,[0,.9]);
    for(let k=0;k<4;k++)cyl(0,.11,.26,8,k%2?'#f08a3c':S.trim,{x:f.x-1+k*.26,y:1.05,z:f.z-.3});
    for(let k=0;k<3;k++){cyl(.06,.06,.26,8,k%2?S.accent:S.feature,{x:f.x+.3+k*.2,y:1.05,z:f.z-.35});cyl(.03,.04,.05,6,S.cream,{x:f.x+.3+k*.2,y:1.2,z:f.z-.35});}
    box(.5,.06,.36,'#8ccf5a',{x:f.x-.6,y:.95,z:f.z+.25});box(.5,.06,.36,'#f4c542',{x:f.x-.6,y:1.01,z:f.z+.25});
    ballQuad('classic-ball',.2,f.x+.55,1.13,f.z+.25);ballQuad('ocean-ball',.2,f.x+.95,1.13,f.z+.2);break;}
   case 'plinth':case 'stand':{// a display plinth (boots on top) / a shirt stand (pole + cross bar, the shirt hangs on it)
    box(f.w,.9,f.d,S.cream,{x:f.x,y:.45,z:f.z},S.wallLow,[0,.9]);box(f.w+.08,.06,f.d+.08,S.trim,{x:f.x,y:.93,z:f.z});
    if(f.kind==='stand'){box(.06,1.6,.06,S.ink,{x:f.x,y:1.7,z:f.z});box(.9,.05,.05,S.ink,{x:f.x,y:2.42,z:f.z+.04});}break;}
   case 'counter':{// the till counter: a body in the store colour, a wood top, the till, a stack of paper bags
    box(f.w,.95,f.d,S.feature,{x:f.x,y:.475,z:f.z},S.featureLow,[0,1]);box(f.w+.14,.07,f.d+.14,S.wood,{x:f.x,y:.985,z:f.z});
    box(.4,.26,.3,S.ink,{x:f.x,y:1.15,z:f.z-.6});box(.36,.2,.03,'#9ad1e6',{x:f.x,y:1.2,z:f.z-.44});
    box(.3,.36,.18,S.cream,{x:f.x,y:1.2,z:f.z+.7});box(.3,.05,.18,S.trim,{x:f.x,y:1.4,z:f.z+.7});break;}
   case 'bench':{box(f.w,.08,f.d,S.wood,{x:f.x,y:.44,z:f.z});for(const sx of [-1,1])box(.08,.4,f.d-.1,S.ink,{x:f.x+sx*(f.w/2-.12),y:.2,z:f.z});break;}
  }
 }
 // ---- The catalogue displays: the item's picture on the print atlas, on its fixture ---------------------------------------------
 for(const d of L.displays)display(d);
 function display(d:Display){const c=itemCell(d.item);
  if(d.kind==='scarf'){const st=L.store==='club-shop'?[L.scheme.feature,L.scheme.cream]:[L.scheme.feature,L.scheme.trim];box(.06,.06,.16,L.scheme.trim,{x:d.x,y:d.y+d.h/2+.06,z:d.z-.04});scarf(d.x,d.y,d.z,d.w,d.h,st[0],st[1],7);return;}
  if(!c)return;
  if(d.kind==='hang'){box(.04,.22,.03,'#b9bcbe',{x:d.x,y:d.y+d.h/2+.06,z:d.z-.02});box(.5,.03,.03,'#b9bcbe',{x:d.x,y:d.y+d.h/2-.02,z:d.z-.02});}
  if(d.kind==='ball')cyl(.09,.13,.12,10,L.scheme.ink,{x:d.x,y:d.y-d.h/2-.02,z:d.z});
  quad(c,d.w,d.h,{x:d.x,y:d.y,z:d.z+.02});
 }
 yield;

 // ---- Merge into three draws (the Kit Shop's materials, exactly) -----------------------------------------------------------------
 const atlasTex=new T.CanvasTexture(atlas);atlasTex.colorSpace=T.SRGBColorSpace;atlasTex.anisotropy=4;atlasTex.name='s2-shoproom-atlas';
 const solidMat=new T.MeshLambertMaterial({vertexColors:true});
 const glowMat=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
 const printMat=new T.MeshBasicMaterial({map:atlasTex,alphaTest:.5,toneMapped:false});
 const merged:T.Mesh[]=[];let tris=0;
 for(const [list,mat,name] of [[solid,solidMat,'s2shop-solid'],[glow,glowMat,'s2shop-glow'],[print,printMat,'s2shop-print']] as const){
  const g=mergeGeometries(list as T.BufferGeometry[]);list.forEach(x=>x.dispose());if(!g){console.warn('[s2shop] merge failed: '+name);continue;}g.computeBoundingSphere();tris+=(g.index?g.index.count:g.attributes.position.count)/3;
  const mesh=new T.Mesh(g,mat);mesh.name=name;mesh.matrixAutoUpdate=false;scene.add(mesh);merged.push(mesh);}
 const ringMat=new T.MeshBasicMaterial({color:'#ffffff',toneMapped:false});
 const ring=new T.Mesh(new T.RingGeometry(.62,.72,40),ringMat);ring.rotation.x=-Math.PI/2;ring.position.y=.02;ring.visible=false;ring.name='s2shop-ring';scene.add(ring);
 const shadowGeo=new T.CircleGeometry(1,20);shadowGeo.rotateX(-Math.PI/2);
 const shadowMat=new T.MeshBasicMaterial({color:'#2a2722',transparent:true,opacity:.16,depthWrite:false});
 const shadows=new T.InstancedMesh(shadowGeo,shadowMat,2);shadows.frustumCulled=false;shadows.renderOrder=1;shadows.name='s2shop-blob-shadows';scene.add(shadows);
 const so=new T.Object3D();
 function placeShadow(i:number,px:number,pz:number,s:number){so.position.set(px,.02,pz);so.scale.set(s,1,s*.75);so.updateMatrix();shadows.setMatrixAt(i,so.matrix);shadows.instanceMatrix.needsUpdate=true;}
 yield;

 // ---- You (dressed as on the island, the Kit Shop gear worn) and the keeper behind the counter ------------------------------------
 const progress=getQuizProgress(),custom=loadCustomization(progress.completed,progress.total);
 const player=createPlayer('you','home',true,true);player.setAppearance(custom);player.setBeanLook(beanLookFor(custom),gearOutfit(playerOutfit(custom),readIslandGear()));
 const pack=wearBackpack(player.root,playerOutfit(custom));player.root.name='s2shop-player';scene.add(player.root);
 yield;
 const kdef=keeperDef(L),keeper=createPlayer(kdef.id,'neutral',true,true);keeper.setProfile(profileFor('npc',41));
 {const d=npcDress(kdef);d.look.headwear='cap';d.look.headwearColor=L.keeper.top;d.look.headwearColor2=L.keeper.top2;keeper.setBeanLook(d.look,{...d.outfit,shirt:L.keeper.top,shirt2:L.keeper.top2});}
 keeper.root.name='s2shop-keeper';scene.add(keeper.root);
 const kMotion:PlayerMotion={travelMode:'walk',facing:L.clerk.yaw,ready:.15};let kFacing=L.clerk.yaw,kSettle=.9,kWave=0,kNear=false;
 keeper.update(L.clerk.x,L.clerk.z,0,0,reduced,{...kMotion,resumePose:true});placeShadow(1,L.clerk.x,L.clerk.z,.42*keeper.profileScale);
 yield;

 // ---- State --------------------------------------------------------------------------------------------------------------------
 const obstacles=shopRoomObstacles(L);obstacles.push({minX:L.clerk.x-.4,maxX:L.clerk.x+.4,minZ:L.clerk.z-.4,maxZ:L.clerk.z+.4});
 const blocked=(px:number,pz:number)=>shopRoomBlocked(px,pz,obstacles);
 let cb:ShopRoomCallbacks={};
 let x:number=SR_ARRIVE.x,z:number=SR_ARRIVE.z,vx=0,vz=0,yaw=Math.PI,time=0,frame=0,last=0,slot=0,disposed=false,covered=true,leaving=false,settle=1,draws=0,frames=0,poses=0,firstFrameSent=false,listening=false;
 let target:{x:number;z:number}|null=null,route:{x:number;z:number}[]=[],near:ShopRoomNear|null=null,nearKey='',promptVisible=false;const stuck=createStuckWatch(.5);
 const keys=new Set<string>(),stick={x:0,z:0},motion:PlayerMotion={travelMode:'walk'};
 const ray=new T.Raycaster(),ndc=new T.Vector2(),floor=new T.Plane(new T.Vector3(0,1,0),0),hit=new T.Vector3(),projected=new T.Vector3(),box3=new T.Box3();
 const frameMs=()=>{const t=tierSettings();return mobile?Math.max(1000/30,t.frameMs):t.cap30Everywhere?t.frameMs:0;};
 // ---- Camera: the Kit Shop's perspective view from the front, following you, clamped to the room
 let aspect=1,camX=0,camZ=0,dist=12.5,pitch=.66,xr=0,viewportW=1,viewportH=1,viewportLeft=0,viewportTop=0;
 function frameRoom(){const portrait=aspect<.8,vfov=portrait?56:aspect<1.2?48:42;dist=13.5;/* stadium-fix7: the Kit Shop's (lib/shop/shopScene.ts frameRoom) */pitch=portrait?.86:.68;camera.fov=vfov;camera.aspect=aspect;camera.updateProjectionMatrix();
  const halfVis=dist*Math.tan(T.MathUtils.degToRad(vfov/2))*aspect;xr=Math.max(0,HW+.8-halfVis);}
 const wantX=()=>T.MathUtils.clamp(x,-xr,xr),wantZ=()=>aspect<.8?T.MathUtils.clamp(z-1.9,BK+2.2,FR-3.4/* the Kit Shop's */):T.MathUtils.clamp(z-.8,BK+2.6,FR-2.4);
 function placeCamera(){const ly=.9;camera.position.set(camX*.8,ly+Math.sin(pitch)*dist,camZ+Math.cos(pitch)*dist);camera.lookAt(camX,ly,camZ);camera.updateMatrixWorld();}
 const anchorOf=(n:ShopRoomNear)=>{if(n.kind==='talk')return {x:L.clerk.x,y:2.3,z:L.clerk.z};const d=L.displays.find(e=>e.item===n.item)!;return {x:d.x,y:d.y+d.h/2+.35,z:d.z};};
 const standOf=(n:ShopRoomNear)=>n.kind==='talk'?L.talk:L.displays.find(e=>e.item===n.item)!.stand;
 function walkTo(n:ShopRoomNear){const s=standOf(n);route=findFloorPath({x,z},s,blocked);target=route.shift()??{x:s.x,z:s.z};stuck.reset();wake();}

 function tick(now:number){frame=0;if(disposed||covered||document.hidden)return;
  const interval=frameMs();if(interval>0){const nx=frameCapSlot(now,slot,interval);if(nx<0){frame=requestAnimationFrame(tick);return;}slot=nx;}
  const dt=Math.max(.001,Math.min(.05,last?(now-last)/1000:1/60));last=now;time+=dt;frames++;
  let ix=stick.x+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft')),iz=stick.z+Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
  if(ix||iz){target=null;route=[];}
  else if(target){const dx=target.x-x,dz=target.z-z,d=Math.hypot(dx,dz);
   if(!leaving&&stuck.step(target,d,dt)){target=null;route=[];stuck.reset();}
   else if(d<.12){target=route.shift()??null;}else{ix=dx/d*Math.min(1,d*2.2);iz=dz/d*Math.min(1,d*2.2);}}
  const len=Math.max(1,Math.hypot(ix,iz)),resp=1-Math.exp(-dt*12),top=3;vx+=(ix/len*top-vx)*resp;vz+=(iz/len*top-vz)*resp;
  const ox=x,oz=z,pos={x:x+vx*dt,z:z+vz*dt};shopRoomCollide(pos,obstacles);x=pos.x;z=pos.z;vx=(x-ox)/dt;vz=(z-oz)/dt;const speed=Math.hypot(vx,vz);
  if(!leaving&&shopRoomExiting(x,z,vz)){leaving=true;keys.clear();stick.x=stick.z=0;target=null;route=[];cb.onExit?.();}
  if(Math.hypot(ix,iz)>.08)yaw=Math.atan2(ix,iz);
  const youMoving=speed>.03||!!target;
  motion.facing=yaw;motion.intentHeading=speed>.08?Math.atan2(vx,vz):undefined;motion.stopDistance=target?Math.hypot(target.x-x,target.z-z):undefined;motion.dribbling=false;
  if(youMoving||settle>0){player.update(x,z,dt,time,reduced,motion);placeShadow(0,x,z,.42);poses++;}
  // the keeper turns to you when you come close and waves once; poses only while something changes
  const kdx=x-L.clerk.x,kdz=z-L.clerk.z,close=Math.hypot(kdx,kdz)<4.5;if(close!==kNear){kNear=close;kSettle=Math.max(kSettle,.6);if(close&&!reduced)kWave=1.4;}
  const want=close?Math.atan2(kdx,kdz):L.clerk.yaw,turn=Math.atan2(Math.sin(want-kFacing),Math.cos(want-kFacing));kFacing=Math.abs(turn)<.002?want:kFacing+turn*(1-Math.exp(-dt*6));kWave=Math.max(0,kWave-dt);kSettle=Math.max(0,kSettle-dt);
  const kMove=Math.abs(turn)>.01||kWave>0||kSettle>0||(close&&youMoving);
  if(kMove){kMotion.facing=kFacing;if(close){kMotion.lookX=x;kMotion.lookY=1.3;kMotion.lookZ=z;}else{kMotion.lookX=kMotion.lookY=kMotion.lookZ=undefined;}kMotion.called=kWave>0?Math.sin(Math.min(1,kWave/1.4)*Math.PI)*.9:0;keeper.update(L.clerk.x,L.clerk.z,dt,time,reduced,kMotion);poses++;}
  const n=leaving?null:shopRoomNearest(L,x,z),key=n?(n.kind==='talk'?'talk':'look:'+n.item):'';
  if(key!==nearKey){nearKey=key;near=n;cb.onNear?.(n);ring.visible=!!n;if(n){const s=standOf(n);ring.position.set(s.x,.02,s.z);}}
  const follow=reduced?1:1-Math.exp(-dt*5),cx=wantX(),cz=wantZ();camX+=(cx-camX)*follow;camZ+=(cz-camZ)*follow;placeCamera();
  if(near){const a=anchorOf(near);projected.set(a.x,a.y,a.z).project(camera);const vis=Math.abs(projected.x)<.92&&projected.y<.85&&projected.y>-.8&&projected.z<1;
   cb.onPrompt?.((projected.x*.5+.5)*viewportW,(-projected.y*.5+.5)*viewportH,vis);promptVisible=vis;}else if(promptVisible){promptVisible=false;cb.onPrompt?.(0,0,false);}
  draw();draws++;if(!firstFrameSent){firstFrameSent=true;cb.onFirstFrame?.();}
  const you=youMoving||keys.size>0||Math.hypot(stick.x,stick.z)>.02||Math.abs(camX-cx)>.005||Math.abs(camZ-cz)>.005||kMove;
  if(you)settle=.5;else settle-=dt;
  if(settle>0||leaving)frame=requestAnimationFrame(tick);else{last=0;slot=0;}
 }
 function wake(){if(!frame&&!covered&&!disposed&&!document.hidden){settle=Math.max(settle,.3);last=0;slot=0;frame=requestAnimationFrame(tick);}}
 function resize(){const w=canvas.clientWidth||1,h=canvas.clientHeight||1;viewportW=w;viewportH=h;const r=canvas.getBoundingClientRect();viewportLeft=r.left;viewportTop=r.top;
  aspect=w/h;frameRoom();if(draws===0){camX=wantX();camZ=wantZ();}placeCamera();wake();}
 function clearInput(){keys.clear();stick.x=stick.z=0;target=null;route=[];vx=vz=0;wake();}
 function key(e:KeyboardEvent){if(leaving||covered)return;
  if(!/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code)||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement)return;
  e.preventDefault();if(e.type==='keydown')keys.add(e.code);else keys.delete(e.code);wake();}
 function visibility(){if(document.hidden){keys.clear();stick.x=stick.z=0;cancelAnimationFrame(frame);frame=0;}else wake();}
 const observer=new ResizeObserver(resize);
 function listen(on:boolean){if(on===listening)return;listening=on;
  if(on){observer.observe(canvas);window.addEventListener('keydown',key);window.addEventListener('keyup',key);window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',visibility);}
  else{observer.disconnect();window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('blur',clearInput);document.removeEventListener('visibilitychange',visibility);}}
 /** Every entry is a fresh arrival at the door (the scene is kept between visits while the host holds it). */
 function arriveVisit(){x=SR_ARRIVE.x;z=SR_ARRIVE.z;vx=vz=0;yaw=Math.PI;leaving=false;firstFrameSent=false;settle=1;draws=0;route=[];near=null;nearKey='';promptVisible=false;ring.visible=false;keys.clear();stick.x=stick.z=0;kWave=0;kSettle=.6;stuck.reset();
  player.update(x,z,0,0,reduced,{facing:yaw,resumePose:true,travelMode:'walk'});placeShadow(0,x,z,.42);resize();target={x:SR_ARRIVE_TO.x,z:SR_ARRIVE_TO.z};}
 const counts=()=>({triangles:tris,draws:merged.length+2,materials:5,atlas:SR_ATLAS});
 return {
  get layout(){return L;},get keeper(){return kdef;},
  setCallbacks(next:ShopRoomCallbacks){cb=next;if(firstFrameSent&&!covered&&!disposed)next.onFirstFrame?.();if(near&&!covered)next.onNear?.(near);},
  setStick(a:number,b:number){if(leaving)return;stick.x=a;stick.z=b;wake();},
  /** A tap: a display or the keeper walks you to it; the floor walks there. */
  pick(clientX:number,clientY:number):string|null{if(leaving||covered)return null;ndc.set((clientX-viewportLeft)/viewportW*2-1,1-(clientY-viewportTop)/viewportH*2);ray.setFromCamera(ndc,camera);
   let best:ShopRoomNear|null=null,bd=Infinity;
   for(const d of L.displays){box3.min.set(d.x-d.w/2-.1,d.y-d.h/2-.1,d.z-.3);box3.max.set(d.x+d.w/2+.1,d.y+d.h/2+.1,d.z+.3);if(ray.ray.intersectBox(box3,hit)){const dd=hit.distanceToSquared(ray.ray.origin);if(dd<bd){bd=dd;best={kind:'look',item:d.item};}}}
   box3.min.set(L.clerk.x-.45,0,L.clerk.z-.45);box3.max.set(L.clerk.x+.45,2,L.clerk.z+.45);if(ray.ray.intersectBox(box3,hit)){const dd=hit.distanceToSquared(ray.ray.origin)-4;if(dd<bd){best={kind:'talk'};}}
   if(best){walkTo(best);return best.kind==='talk'?'talk':best.item;}
   if(ray.ray.intersectPlane(floor,hit)){route=findFloorPath({x,z},{x:T.MathUtils.clamp(hit.x,-HW+.5,HW-.5),z:T.MathUtils.clamp(hit.z,BK+.6,FR-.5)},blocked);target=route.shift()??null;stuck.reset();wake();}return null;},
  /** The keeper waves (the conversation opened). */
  greet(){if(!reduced)kWave=1.6;kSettle=Math.max(kSettle,.4);wake();},
  setCovered(value:boolean){if(value===covered)return;covered=value;if(value){keys.clear();stick.x=stick.z=0;cancelAnimationFrame(frame);frame=0;}else wake();},
  clearInput,
  /** Check hooks (scripts): stand somewhere; the state. */
  debugPlace(px:number,pz:number,a=yaw){if(leaving)return;x=px;z=pz;yaw=a;vx=vz=0;target=null;route=[];settle=.5;wake();},
  /** Check hook: where a display ('look' item id) or the keeper ('talk') is on screen now (CSS px), for scripted taps. */
  screenOf(id:string){const a=anchorOf(id==='talk'?{kind:'talk'}:{kind:'look',item:id});projected.set(a.x,a.y-.45,a.z).project(camera);return {x:viewportLeft+(projected.x*.5+.5)*viewportW,y:viewportTop+(-projected.y*.5+.5)*viewportH};},
  get state(){return {x,z,yaw,near:nearKey||null,leaving,covered,sleeping:frame===0,frames,draws,poses,counts:counts(),render:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}};},
  threeScene:scene,counts,
  /** Programs + uploads on the island renderer without touching the canvas: the Kit Shop room's prepareGpu, step for step. */
  async prepareGpu(step?:()=>Promise<void>,/** calm-start (lib/rooms/roomPieces.ts): the warm draw below in pieces first */pieces?:RoomPieces){if(disposed)return;renderer.getSize(sizeTmp);const w=Math.max(1,sizeTmp.x*.25|0),h=Math.max(1,sizeTmp.y*.25|0);
   resize();placeCamera();renderer.initTexture(atlasTex);/* the 512 px atlas: one upload, its own slice */if(step)await step();if(disposed)return;
   const warm=new T.WebGLRenderTarget(w,h,{depthBuffer:true,colorSpace:T.SRGBColorSpace});warm.texture.internalFormat='RGBA8';(warm as unknown as {isXRRenderTarget:boolean}).isXRRenderTarget=true;
   let pending:Promise<unknown>|null=null;const shell=new T.Scene();
   shell.onBeforeRender=()=>{try{pending=typeof renderer.compileAsync==='function'?renderer.compileAsync(scene,camera):(renderer.compile(scene,camera),null);}catch{pending=null;}};
   if(lagOn('warm'))pending=warmCompileAsync(renderer,scene,camera,{target:warm,enter:applyRoomState,exit:restoreIslandState,tag:'s2shop'});
   else{applyRoomState();const prev=renderer.getRenderTarget();try{renderer.setRenderTarget(warm);keepRoomPrograms(renderer,()=>noBlockSoft(renderer,()=>renderer.render(shell,camera)));}finally{renderer.setRenderTarget(prev);restoreIslandState();}}
   if(pending)await (pending as Promise<unknown>).catch(()=>{});if(disposed){warm.dispose();return;}if(step)await step();if(disposed){warm.dispose();return;}
   const draw=()=>{applyRoomState();const prev2=renderer.getRenderTarget();try{renderer.setRenderTarget(warm);keepRoomPrograms(renderer,()=>noBlockSoft(renderer,()=>renderer.render(scene,camera)));}finally{renderer.setRenderTarget(prev2);restoreIslandState();}};
   try{if(pieces)await pieces(scene,renderer,()=>{if(!disposed)draw();});if(!disposed)draw();}finally{warm.dispose();}},
  activate(){if(disposed)return;applyRoomState();listen(true);covered=false;arriveVisit();wake();},
  deactivate(){covered=true;cancelAnimationFrame(frame);frame=0;keys.clear();stick.x=stick.z=0;listen(false);restoreIslandState();},
  renderNow(){if(!disposed){draw();draws++;}},
  gpuBytes(){let b=0;for(const mesh of [...merged,ring])for(const a of Object.values(mesh.geometry.attributes))b+=(a as T.BufferAttribute).array.byteLength;return b+SR_ATLAS*SR_ATLAS*4*1.34;},
  dispose(){disposed=true;cancelAnimationFrame(frame);frame=0;listen(false);restoreIslandState();pack?.dispose();player.dispose();keeper.dispose();
   for(const mesh of merged)mesh.geometry.dispose();ring.geometry.dispose();shadowGeo.dispose();shadows.dispose();
   for(const mt of [solidMat,glowMat,printMat,ringMat,shadowMat])mt.dispose();atlasTex.dispose();/* the shared 2D atlas canvas stays (shopRoomAtlas.ts) */},
 };
}
export type ShopRoomScene=ReturnType<typeof shopRoomBody> extends Generator<unknown,infer R,unknown>?R:never;
