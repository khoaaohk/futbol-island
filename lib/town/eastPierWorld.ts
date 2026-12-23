import {paceDue,drainSteps} from '../fastload';/* title-smooth: pace yields inside this builder (idle title slices only) */
// East Jetty scenery (Sep 30 2026; replaces the Sep 29 timber pier). Built inside buildTown with the island's own helpers before
// the batching pass, so every piece joins the existing 50 m spatial paint batches (vertex colours, one shared material per chunk):
// the stone walkway, kerbs, sloping rock armour, foam line and boulders are merged geometry, with no new materials beyond the
// sign canvases and the shared shallows material. No animation, no per-frame work. The causeway's look is reused on purpose:
// the same stone skirt, pale foam line, riprap boulders and fading shallows (coralCayWorld.ts). Lamps reuse the street-lamp
// pieces: the '#ffe8ae' lens is the shared emissive lamp lens and each lamp adds a site to the night light-pool batch.
import {comicOn} from '../graphics/comicLook';import {facadesOn} from './comicFacadesDress';
import {groundingOn} from './grounding';import {bothFaces} from './signPosts';
import {lampPost} from './lampPost';
import * as T from 'three';
import {puffGeo,softOn,softLow} from '../graphics/softBox';
import {islandArch} from './islandArch';
import {seawallX,seawallPier} from './eastCoast';
import type {Obstacle} from './simulation';
import {untaggedProp,type PropTagger} from '../graphics/propReactions';
import {onIsland} from './shoreline';
import {EAST_PIER,JETTY_PATH,JETTY_BEACON,KEEPER_HUT,PIER_KICK_SPOT,coilAt,jettyOffset,walkwayOffset,jettySide,type JettySample} from './eastPier';
import {LIGHTHOUSE,TOWER_FOOT_R} from './lighthouseGallery';
import {buildLighthouseGallery} from './lighthouseGalleryWorld';
type Mesh=T.Mesh;
export type PierTools={
 box:(w:number,h:number,d:number,c:string,x:number,y:number,z:number)=>Mesh;
 cylinder:(r:number,h:number,c:string,x:number,y:number,z:number)=>Mesh;
 put:(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>Mesh;
 sign:(text:string,w:number,h:number,x:number,y:number,z:number,bg?:string,ink?:string,rotation?:number)=>Mesh;
 obstacles:Obstacle[];
 assets:{kind:string;x:number;z:number;w:number;d:number;visualW?:number;visualD?:number;baseY?:number;yaw?:number}[];
 prop?:PropTagger;
};
export type PierLampSite={x:number;z:number;ground:number;region:'east-pier';poolWidth?:number;poolDepth?:number};
const WALK='#e2d5b5',KERB='#bca987',ROCK='#bca987',ROCK2='#d2bc94',FOAM='#f5e9cb',IRON='#384443',POST='#9d805b';
const jitter=(i:number,k=1)=>{const s=Math.sin(i*12.9898+k*78.233)*43758.5453;return s-Math.floor(s);};

export function* buildEastPier__steps({box,cylinder,put,sign,obstacles,assets,prop=untaggedProp}:PierTools){
 const P=EAST_PIER,S=JETTY_PATH,last=S.length-1,lampSites:PierLampSite[]=[];if(paceDue())yield;
 const overWater=(p:{x:number;z:number})=>!onIsland(p.x,p.z);if(paceDue())yield;
 /** Index runs where keep(i) holds. */
 const runs=(keep:(i:number)=>boolean)=>{const out:[number,number][]=[];let a=-1;for(let i=0;i<=last;i++){if(keep(i)){if(a<0)a=i;}else if(a>=0){if(i-1>a)out.push([a,i-1]);a=-1;}}if(a>=0&&last>a)out.push([a,last]);return out;};if(paceDue())yield;
 /** A strip between two signed offsets (+ = right of travel = the spiral's outer side) at heights ya/yb, cut into ≤ 24 m
  *  pieces built relative to their middle sample, so each joins its own chunk. `face` is the wanted normal in the cross-section
  *  (lateral, up); the winding is flipped to match it. */
 function band(a:number,b:number,oa:number,ya:number,ob:number,yb:number,color:string,face:[number,number]){
  for(let i0=a;i0<b;i0+=24){const i1=Math.min(b,i0+24),mid=S[(i0+i1)>>1],pos:number[]=[],idx:number[]=[];
   for(let i=i0;i<=i1;i++){const p=S[i],q=jettySide(p,oa),r=jettySide(p,ob);pos.push(q.x-mid.x,ya,q.z-mid.z,r.x-mid.x,yb,r.z-mid.z);if(i<i1){const k=(i-i0)*2;idx.push(k,k+1,k+2,k+1,k+3,k+2);}}
   // Normal of the first triangle vs the wanted direction at the first sample.
   const v=(j:number)=>new T.Vector3(pos[j*3],pos[j*3+1],pos[j*3+2]),n=new T.Vector3().subVectors(v(1),v(0)).cross(new T.Vector3().subVectors(v(2),v(0)));
   const p0=S[i0],want=new T.Vector3(-p0.tz*face[0],face[1],p0.tx*face[0]);if(n.dot(want)<0)for(let t=0;t<idx.length;t+=3)[idx[t+1],idx[t+2]]=[idx[t+2],idx[t+1]];
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();put(g,color,mid.x,0,mid.z);
  }
 }if(paceDue())yield;
 // ---- Walkway: a stone-paved top (y 0, flush with the promenade), trimmed where it runs into the plaza disc.
 const start=S.findIndex(p=>p.x>=P.x0);if(paceDue())yield;
 // 2 cm proud of the promenade: where the walkway overlaps the promenade paving at the seawall gap, two coplanar
 // surfaces z-fought (flashing boards under the arch, Sep 30 2026). The walking floor stays at deckY.
 band(start,last,-P.kerbHalf,.02,P.kerbHalf,.02,WALK,[0,1]);if(paceDue())yield;
 // Kerbs on both edges, cut where they would cross the plaza or another stretch of walkway (the spiral's join).
 for(const side of [-1,1]){if(paceDue())yield;
  // The kerb's middle line must be clear of the plaza and not nearer to another stretch of walkway than to its own.
  const kerbOk=(i:number)=>{const k=jettySide(S[i],side*(P.kerbHalf+P.railHalf)/2);return S[i].x>=P.wallX+.6&&Math.hypot(k.x-P.cx,k.z-P.cz)>P.plazaEdge&&walkwayOffset(k.x,k.z)>P.kerbHalf-.05;};
  for(const [a,b] of runs(kerbOk)){if(paceDue())yield;
   band(a,b,side*P.kerbHalf,.22,side*P.railHalf,.22,KERB,[0,1]);
   band(a,b,side*P.kerbHalf,0,side*P.kerbHalf,.22,KERB,[-side,0]);
   band(a,b,side*P.railHalf,.22,side*P.railHalf,-.12,KERB,[side,0]);
  }
  // Rock armour sloping into the sea and the foam line where it meets the water (over the sea only).
  const seaOk=(i:number)=>overWater(jettySide(S[i],side*P.flankHalf))&&Math.hypot(jettySide(S[i],side*P.flankHalf).x-P.cx,jettySide(S[i],side*P.flankHalf).z-P.cz)>P.plazaEdge+1.4;
  for(const [a,b] of runs(seaOk)){if(paceDue())yield;
   band(a,b,side*P.railHalf,-.12,side*P.flankHalf,-.5,ROCK,[side,1]);
  }
  // Riprap boulders at the waterline, both sides; skipped where they would sit on another coil's walkway.
  for(let i=start+2;i<last;i+=2){if(paceDue())yield;const p=S[i],o=P.flankHalf-.2+jitter(i,side)*.7,q=jettySide(p,side*o);
   if(!overWater(q)||jettyOffset(q.x,q.z)<P.railHalf+.4)continue;
   const r=.5+jitter(i,side+3)*.45,rock=put(new T.IcosahedronGeometry(r,0),jitter(i,side+5)>.5?ROCK2:ROCK,q.x,-.36,q.z);rock.scale.y=.55;rock.rotation.y=i;}
  // Foam on the armour and the shallows off both flanks: the island-wide moving shoreline (lib/graphics/islandShore.ts).
 }if(paceDue())yield;
 // ---- Plaza at the spiral's centre: paved disc, a stone skirt and a kerb ring open where the walkway comes in.
 {const disc=new T.CircleGeometry(P.plazaEdge-.2,36);disc.rotateX(-Math.PI/2);put(disc,WALK,P.cx,.004,P.cz);
  const skirt=put(new T.CylinderGeometry(P.plazaEdge,P.plazaEdge+1.5,.62,28,1,true),ROCK,P.cx,-.31,P.cz);skirt.userData.skipRoofObstacle=true;
  const N=72;for(let i=0;i<N;i++){if(paceDue())yield;const a0=i/N*Math.PI*2,a1=(i+1)/N*Math.PI*2,am=(a0+a1)/2,r=(P.plazaR+P.plazaEdge)/2,m={x:P.cx+Math.cos(am)*r,z:P.cz+Math.sin(am)*r};
   if(walkwayOffset(m.x,m.z)<=P.walkHalf+.3)continue;
   const seg=box(.4,.22,r*(a1-a0)+.02,KERB,m.x,.11,m.z);seg.rotation.y=-am;}}if(paceDue())yield;
 // ---- Lighthouse at the centre (≈17.8 m): stone plinth, tapered white tower in stacked frusta with red bands, a gallery
 // (balcony ring, railing posts), a glazed lantern room in the shared lamp-lens colour (so it glows at night with every lamp)
 // and a red cap with a finial. A keeper's hut stands at its foot, on the east side away from where the walkway comes in.
 // All static paint geometry: it merges into the chunk's paint batch (one existing shadow caster), no new material.
 {const {x,z,r}=JETTY_BEACON;
  put(new T.CylinderGeometry(r+.5,r+.8,1,16),ROCK,x,.5,z);
  const tiers=[[0,3.4,'#f3ecdc'],[3.4,4.6,'#bf6658'],[4.6,8,'#f3ecdc'],[8,9.2,'#bf6658'],[9.2,12.4,'#f3ecdc']] as const;
  const radiusAt=(y:number)=>r-(r-1.35)*y/12.4;
  for(const [y0,y1,c] of tiers)put(new T.CylinderGeometry(radiusAt(y1),radiusAt(y0),y1-y0,16),c,x,1+(y0+y1)/2,z);
  // A door and two small windows facing the plaza entrance (west).
  box(.12,1.9,1.1,'#2f4f4a',x-radiusAt(.95)+.02,1.95,z);for(const y of [6.2,10.6])box(.12,.7,.5,'#2f4f4a',x-radiusAt(y-1)+.03,y,z);
  // The widened gallery and the ladder (lighthouseGallery.ts / lighthouseLadder.ts / lighthouseGalleryWorld.ts, Oct 26 2026): a
  // flared corbel, a 3.2 m deck you climb or fly up to, a white railing with a gate, and a slim white ladder up the camera side.
  buildLighthouseGallery(put);
  // The lantern stands on a short white watch room, so the lamp (LIGHTHOUSE.lampY, the beam's apex) is 1 m above the railing's
  // top and the beam never crosses the railing or the deck (lighthouseBeam.ts: it starts at the lamp and drops gently outward).
  {const lamp=LIGHTHOUSE.lampY;put(new T.CylinderGeometry(1.12,1.12,lamp-.75-LIGHTHOUSE.top,16),'#f3ecdc',x,(LIGHTHOUSE.top+lamp-.75)/2,z);
   cylinder(1.1,.25,IRON,x,lamp-.87,z);put(new T.CylinderGeometry(1.05,1.05,1.5,12),'#ffe8ae',x,lamp,z);// the lit lantern glass
   for(let k=0;k<6;k++){if(paceDue())yield;const a=k/6*Math.PI*2;box(.07,1.5,.07,IRON,x+Math.cos(a)*1.07,lamp,z+Math.sin(a)*1.07);}
   put(new T.ConeGeometry(1.35,1.3,12),'#bf6658',x,lamp+1.4,z);put(new T.SphereGeometry(.18,8,6),IRON,x,lamp+2.12,z);}
  // Round footprint (the plinth). The ball and jet dashes use the lighthouse's own solids by height instead (lighthouseGallery.ts
  // lighthouseSolid / isLighthouseTower), so a ball can rest on the gallery.
  obstacles.push({x,z,w:TOWER_FOOT_R*2,d:TOWER_FOOT_R*2,cornerRadius:TOWER_FOOT_R});
  // The ladder's foot (its two rails): walkers go round it; you get on by pushing into it (lighthouseLadder.ts).
  obstacles.push({x:x+Math.cos(LIGHTHOUSE.openAt)*LIGHTHOUSE.ladderR,z:z+Math.sin(LIGHTHOUSE.openAt)*LIGHTHOUSE.ladderR,w:.6,d:.6});assets.push({kind:'beacon',x,z,w:(r+.8)*2,d:(r+.8)*2});
  lampSites.push({x,z,ground:.01,region:'east-pier',poolWidth:10,poolDepth:10});
  sign('EAST JETTY LIGHTHOUSE',3,.42,x-r-.97,1.2,z,'#294f43','#f4cc7c',-Math.PI/2);
  // its board and two posts (looks audit, Dec 22 2026: the plate hung in the air 75 cm before the tower)
  put(new T.BoxGeometry(.06,.5,3.1),'#9d805b',x-r-.93,1.2,z);for(const s of [-1.3,1.3])put(new T.BoxGeometry(.1,1.5,.1),'#9d805b',x-r-.86,.72,z+s);
  // Keeper's hut: whitewashed walls, a red pitched roof, a green door facing the plaza.
  // (comic look: the facade kit draws the hut instead: comicFacadesDress.ts OUTPOSTS / SMALL_BUILDINGS, placed by world.ts)
  const h=KEEPER_HUT;if(!(comicOn()&&facadesOn())){box(h.w,h.h,h.d,'#efe6d2',h.x,h.h/2,h.z);
  for(const sd of [-1,1]){if(paceDue())yield;const roof=box(h.w+.5,.14,h.d/2+.55,'#bf6658',h.x,h.h+.45,h.z+sd*(h.d/4+.05));roof.rotation.x=sd*.52;}
  box(.1,1.6,.9,'#477c6a',h.x+h.w/2+.03,.8,h.z);box(.1,.55,.7,'#2f4f4a',h.x-h.w/2-.03,1.45,h.z+.9);}
  obstacles.push({x:h.x,z:h.z,w:h.w+.2,d:h.d+.2});assets.push({kind:'keeper-hut',x:h.x,z:h.z,w:h.w,d:h.d});}if(paceDue())yield;
 // ---- Gate piers close the two cut ends of the seawall (eastCoast.ts gap), like the causeway's; short kerb footprints on the
 // island strip stop walkers stepping round the kerb ends (out over the water the walkway edge itself holds).
 const pierBox=(w:number,h:number,d:number,c:string,x:number,y:number,z:number)=>{const g=puffGeo(w,h,d,{openBottom:true,dome:h<.5?.06:0});return g?put(g,c,x,y,z):box(w,h,d,c,x,y,z);};if(paceDue())yield;// inflate pass: soft gate piers (owner shot 175)
 for(const s of [-1,1]){if(paceDue())yield;const z=P.z+s*(P.railHalf+.55),px=softOn()?seawallX(z)??P.wallX:P.wallX;/* on the wall's line (owner shot 178) */if(!softOn()||!seawallPier(put,px,z)){pierBox(1,1.5,1,'#bca987',px,.55,z);pierBox(1.25,.24,1.25,'#eddfbb',px,1.4,z);}/* leftovers A2: one body with the wall */obstacles.push({x:px,z,w:1,d:1});
  for(let x=P.wallX+.6;x<=P.shoreX+.6;x+=.5)obstacles.push({x,z:P.z+s*(P.railHalf+.15),w:.55,d:.3});}if(paceDue())yield;
 // ---- "EAST JETTY" arch just past the seawall, signed both ways (market-green boards).
 {const x=P.wallX+1.4,pz=P.railHalf+.35,isle=softOn();
  // Inflate pass: the same island gateway as the Coral Cay welcome arch (islandArch.ts), at this arch's size.
  if(isle)for(const p of islandArch({half:pz,postR:.2,postTop:4.45,plankY:4.1,plankH:.72,plankW:pz*2+1,plankT:.5,low:softLow()})){if(paceDue())yield;const m=put(p.geo,p.color,x,0,P.z);if(p.tint)m.userData.vertexTint=p.tint;}
  for(const s of [-1,1]){if(paceDue())yield;if(!isle)box(.34,4.3,.34,POST,x,2.15,P.z+s*pz);obstacles.push({x,z:P.z+s*pz,w:.34,d:.34});}
  if(!isle){box(.5,.7,pz*2+.8,'#477c6a',x,4.1,P.z);box(.62,.12,pz*2+1.1,'#eddfbb',x,4.5,P.z);}
  sign('EAST JETTY',5.6,.62,x-.26,4.1,P.z,isle?'#c99f6b':'#294f43',isle?'#3b2a1a':'#f4cc7c',-Math.PI/2);
  sign('FARMERS MARKET',5.6,.62,x+.26,4.1,P.z,isle?'#c99f6b':'#294f43',isle?'#3b2a1a':'#f4cc7c',Math.PI/2);}if(paceDue())yield;
 // ---- Lamps every 20 m of walkway, alternating sides, standing on the kerb (outside the walkable width).
 const lamp=(x:number,z:number,ground:number)=>{
  prop('lamp',()=>{if(groundingOn()){lampPost(put,x,z,ground,'beach');return;}cylinder(.19,.22,IRON,x,ground+.11,z);cylinder(.065,4.2,IRON,x,ground+2.1,z);box(.62,.12,.62,IRON,x,ground+4.22,z);box(.43,.32,.43,'#ffe8ae',x,ground+3.99,z);});
  // Kerb props stand outside the walkable width (walkHalf 2.4; the kerb line is 2.75 off the centre line), so a footprint
  // stops the ball (it used to pass through) without narrowing the walkway (Oct 3 2026, kick reactions).
  obstacles.push({x,z,w:.38,d:.38});
  assets.push({kind:'pier-lamp',x,z,w:.38,d:.38,visualW:.65,visualD:.65});lampSites.push({x,z,ground:.005,region:'east-pier',poolWidth:8,poolDepth:8});
 };if(paceDue())yield;
 {let k=0;for(let s=10;s<S[last].s-8;s+=20,k++){if(paceDue())yield;const p=S.find(q=>q.s>=s)!,side=k%2?1:-1,q=jettySide(p,side*(P.kerbHalf+P.railHalf)/2);
  if(Math.hypot(q.x-P.cx,q.z-P.cz)<P.plazaEdge+.5||walkwayOffset(q.x,q.z)<P.kerbHalf-.05)continue;lamp(q.x,q.z,.22);}}if(paceDue())yield;
 // ---- Benches on the plaza (backs to the beacon), bollards and lifebuoys on the kerbs.
 const bench=(x:number,z:number,facing:1|-1)=>{
  prop('bench',()=>{box(2,.12,.65,'#a67d55',x,.58,z);box(2,.45,.09,'#a67d55',x,.91,z-facing*.25);
  for(const dx of [-.75,.75])box(.13,.5,.5,'#385a4e',x+dx,.27,z);});
  obstacles.push({x,z,w:2,d:.7});assets.push({kind:'bench',x,z,w:2,d:.7,yaw:facing<0?Math.PI:0});// rc-23: the sitter's yaw (tests/seat-view.cjs read 0 for both: the north one looks away from the lighthouse)
 };if(paceDue())yield;
 bench(P.cx-.8,P.cz-5,-1);if(paceDue())yield;bench(P.cx-.8,P.cz+5,1);if(paceDue())yield;
 const bollard=(x:number,z:number)=>{prop('bollard',()=>{cylinder(.17,.5,IRON,x,.47,z);put(new T.SphereGeometry(.19,8,5,0,Math.PI*2,0,Math.PI/2),IRON,x,.72,z);});obstacles.push({x,z,w:.4,d:.4});};if(paceDue())yield;
 const lifebuoy=(x:number,z:number,yaw:number)=>{
  prop('lifebuoy',()=>{cylinder(.06,1.5,POST,x,.97,z);const ring=put(new T.TorusGeometry(.34,.085,6,14),'#e0513f',x,1.27,z);ring.rotation.y=yaw;
  for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,band2=box(.1,.2,.2,'#fff3df',x+Math.cos(yaw)*Math.cos(a)*.34,1.27+Math.sin(a)*.34,z-Math.sin(yaw)*Math.cos(a)*.34);band2.rotation.set(0,yaw,a);}});
  obstacles.push({x,z,w:.5,d:.5});// the post plus most of the ring's swing
 };if(paceDue())yield;
 const kerbLine=(P.kerbHalf+P.railHalf)/2;if(paceDue())yield;
 for(const x of [252,276])for(const s of [-1,1])bollard(x,P.z+s*kerbLine);if(paceDue())yield;
 for(const th of [Math.PI*.2,-Math.PI*.15,-Math.PI*.75]){if(paceDue())yield;const c=coilAt(th,kerbLine);bollard(c.x,c.z);}if(paceDue())yield;
 for(const [th,side] of [[Math.PI*.35,1],[-Math.PI*.95,1],[-Math.PI*1.3,-1]] as [number,number][]){if(paceDue())yield;const c=coilAt(th,side*kerbLine);lifebuoy(c.x,c.z,Math.atan2(c.tx,c.tz)+Math.PI/2);}if(paceDue())yield;
 {const x=264,z=P.z+kerbLine;lifebuoy(x,z,0);}if(paceDue())yield;
 // ---- Shooting challenge: a painted kick spot on the outer north stretch and a board on the outer kerb beside it.
 box(1.3,.3,1.3,'#f3ecdc',PIER_KICK_SPOT.x,-.147,PIER_KICK_SPOT.z);if(paceDue())yield;
 {const c=coilAt(-Math.PI/2+.32,kerbLine+.05),yaw=Math.atan2(c.tz,-c.tx),ix=c.tz*.07,iz=-c.tx*.07;// faces inward, across the walkway
  // Signs audit (Nov 25 2026): the posts stand behind the backing board (were flush with the faces, over the words' ends).
  const bx=-c.tz*.14,bz=c.tx*.14;
  prop('sign',()=>{for(const d of [-1.3,1.3])cylinder(.07,2.2,POST,c.x+c.tx*d+bx,1.32,c.z+c.tz*d+bz);
  box(3.1,1.05,.12,'#294f43',c.x,1.97,c.z).rotation.y=yaw;
  bothFaces(sign('JETTY SHOOTING CHALLENGE',2.9,.42,c.x+ix,2.27,c.z+iz,'#294f43','#f4cc7c',yaw),.14,.8);
  bothFaces(sign('PICK YOUR SPOT · LAND IT IN THE RING',2.9,.34,c.x+ix,1.77,c.z+iz,'#294f43','#fff0cf',yaw),.14,.8);});
  for(const d of [-1.3,1.3])obstacles.push({x:c.x+c.tx*d+bx,z:c.z+c.tz*d+bz,w:.2,d:.2});}if(paceDue())yield;
 return {lampSites,destination:{name:'East Jetty',x:P.cx,z:P.cz}};
}
/** title-smooth: the same build in one call (other callers, tests); the warm uses buildEastPier__steps. */
export function buildEastPier(...a:Parameters<typeof buildEastPier__steps>){return drainSteps(buildEastPier__steps(...a));}
