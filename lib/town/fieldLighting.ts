import {STADIUM_BASE} from './westElevation';
import {fieldLightLayout} from './fieldLightLayout';
import * as T from 'three';
import {groundingOn,UPRIGHT_SINK} from './grounding';
import type {PropSpec} from '../graphics/propReactions';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {VENUES,STADIUM_VENUE,FIELD_SURFACE_Y,type Format,type Venue,venueFloor} from './venues';
import {MASTS} from './stadiumSeats';
import {STADIUM} from './westParkLayout';
import {STADIUM_NIGHT,setStadiumNight} from './stadiumNight';
import {KNOCKOUT_ROOF} from '../games/rooftopKnockout';import {lateAlways} from './elevation';
import {createPitchVisibility} from './pitchVisibility';
import {nightWarmOn,installSpotGuard,poolVisible} from '../graphics/nightWarm';
import {SoftBoxGeometry,puffLevel,softLow} from '../graphics/softBox';
import {comicOn} from '../graphics/comicLook';
import {lagOn} from '../lagSwitches';
import {singlePoolSpot,type PoolPitch} from './stadiumLag';
/** Inflate pass 2 (owner shot 180: "make all the lights more rounded too instead of sharp corners"): floodlight banks, arms, bases
 *  and lens panels are puffed soft boxes (same sizes / positions / glow; same merged meshes: 0 draws). `?soft=0` = the old boxes. */
const lightBox=(w:number,h:number,d:number,maxR?:[number,number,number])=>{const p=puffLevel();return p>0?new SoftBoxGeometry(w,h,d,{puff:p,seg:Math.min(w,h,d)<.15||softLow()?0:1,maxR,dome:maxR?-1:undefined/* flat faces where lenses lie */}):new T.BoxGeometry(w,h,d);};
/** Flat lens panels keep flat faces (round corners only), so they lie on the bank's faces instead of curling off as chips. */
const PANEL:[number,number,number]=[.08,.015,.08];

type LightingVenue=Omit<Venue,'id'>&{id:Format|'knockout'|'stadium'};
/** reach: the pooled spots' corner offsets from the pitch centre (x across, z along). */
type FieldEntry={venue:LightingVenue;root:T.Group;surface?:T.MeshStandardMaterial;height:number;side:number;reach:{x:number;z:number};dayColor:T.Color;nightColor:T.Color;nightEmission:T.Color};
/** West Stadium mast heads (stadiumWorld.ts): 6 × 3.4 m faces 30.5 m up, turned to the pitch centre. */
const MAST_HEAD={y:30.5,w:6,h:3.4,front:.25} as const;
/** Four visible floodlight banks per court, with four shared real non-shadow lights
 * shared by the relevant pitch. Far pitches retain a modest material fill.
 * The light count is fixed within night (lessons and pitch changes never recompile); outside night the pool is hidden
 * (heat audit pass 2), so only entering and leaving night switch shader variants. */
/** How far past the stadium bowl's walls (m) the four pooled floodlights move to the stadium, and how far before they let go. */
export const STADIUM_POOL_RANGE={enter:60,leave:75} as const;
export function createFieldLighting(scene:T.Scene,roots:Map<string,T.Group>,surfaces:Map<string,T.MeshStandardMaterial>,goal:T.MeshStandardMaterial,markings:T.MeshStandardMaterial){
 const dayMarkings=markings.color.clone(),nightMarkings=new T.Color().setRGB(2,2,2);
 const steel=new T.MeshStandardMaterial({color:'#596269',roughness:.72});
 const lenses=new T.MeshStandardMaterial({color:'#f5eed5',emissive:'#fff0cf',emissiveIntensity:0,roughness:.45});
 const owned:T.BufferGeometry[]=[],entries:FieldEntry[]=[],fixtures:T.Mesh[]=[];
 /** Kick reactions (lib/graphics/propReactions.ts): each post's vertex runs in the two merged fixture meshes. */
 const propSpecs:PropSpec[]=[];
 const up=lateAlways(KNOCKOUT_ROOF.x,KNOCKOUT_ROOF.z),roofRoot=new T.Group();roofRoot.name='rooftop-floodlights';roofRoot.position.set(KNOCKOUT_ROOF.x,KNOCKOUT_ROOF.height+up,KNOCKOUT_ROOF.z);scene.add(roofRoot);
 const roofVenue:LightingVenue={id:'knockout',name:'Rooftop Knockout',x:KNOCKOUT_ROOF.x,z:KNOCKOUT_ROOF.z,elevation:KNOCKOUT_ROOF.height,lift:up,width:24,length:44,players:7,goalWidth:0,goalHeight:0,surface:'#6e9b67',shape:''};
 for(const v of [...VENUES,roofVenue]){
  const root=v.id==='knockout'?roofRoot:roots.get(v.id)!,body:T.BufferGeometry[]=[],glass:T.BufferGeometry[]=[];
  const {height,side,posts}=fieldLightLayout(v);
  const box=(list:T.BufferGeometry[],w:number,h:number,d:number,x:number,y:number,z:number,tilt=0)=>{const g=lightBox(w,h,d,list===glass?PANEL:h>.5&&w>1.5?[.24,.13,.13]:undefined);g.rotateZ(tilt);g.translate(x,y,z);list.push(g);};
  const postPieces:{body:[number,number];glass:[number,number]}[]=[];
  for(const {x,z,hand} of posts){const body0=body.length,glass0=glass.length;
   const pole=new T.CylinderGeometry(.13,.22,height,8);pole.translate(x,FIELD_SURFACE_Y+height/2,z);body.push(pole);
   // Leftovers A (Nov 26 night): the base block runs on to 15 cm under the LAWN (the mast stands past the pitch's edge, where the
   // lawn lies at -0.112: the block's foot hung ~22 cm over it). Rooftop posts keep theirs.
   {const foot=v.id==='knockout'||(v.elevation??0)>0||!groundingOn()?FIELD_SURFACE_Y:-.112-UPRIGHT_SINK.mast,top=FIELD_SURFACE_Y+.28;box(body,.75,top-foot,.75,x,(top+foot)/2,z);}
   box(body,1.6,.14,.22,x-hand*.5,height+.08,z);
   // The bank tilts inward; its pale lower face visibly explains pitch illumination.
   const tilt=hand*.22,bankX=x-hand*.7;
   box(body,2.05,.55,.52,bankX,height,z,tilt);
   const pf=puffLevel()>0;// puffed: the panels sit inside the bank's flat faces (no chips over the rounded edges)
   for(let panel=0;panel<3;panel++){box(glass,pf?.46:.52,.12,pf?.3:.44,bankX+(panel-1)*.61,height-(pf?.25:.3),z,tilt);box(glass,pf?.46:.52,.045,pf?.3:.44,bankX+(panel-1)*.61,height+(pf?.27:.3),z,tilt);}
   postPieces.push({body:[body0,body.length],glass:[glass0,glass.length]});
  }
  // Vertex start of every piece once merged (mergeGeometries concatenates in order), and each post's bounds.
  const starts=(list:T.BufferGeometry[])=>{let n=0;return list.map(g=>{const s=n;n+=g.getAttribute('position').count;return s;}).concat(n);};
  const bodyStarts=starts(body),glassStarts=starts(glass),postBounds=postPieces.map(({body:[b0,b1],glass:[g0,g1]})=>{const box=new T.Box3();for(const g of [...body.slice(b0,b1),...glass.slice(g0,g1)]){g.computeBoundingBox();box.union(g.boundingBox!);}return box;});
  const fixtureMeshes:T.Mesh[]=[];
  for(const [list,material,name]of [[body,steel,'floodlight-structure'],[glass,lenses,'floodlight-panels']] as const){
   const geometry=mergeGeometries(list)!;list.forEach(g=>g.dispose());geometry.computeBoundingSphere();owned.push(geometry);
   const mesh=new T.Mesh(geometry,material);mesh.name=name;mesh.castShadow=false;mesh.receiveShadow=false;mesh.matrixAutoUpdate=false;root.add(mesh);fixtures.push(mesh);fixtureMeshes.push(mesh);
  }
  const [bodyMesh,glassMesh]=fixtureMeshes,o=root.position;
  postPieces.forEach(({body:[b0,b1],glass:[g0,g1]},i)=>{const b=postBounds[i];propSpecs.push({kind:'pole',offset:{x:o.x,y:o.y,z:o.z},
   min:{x:b.min.x+o.x,y:b.min.y+o.y,z:b.min.z+o.z},max:{x:b.max.x+o.x,y:b.max.y+o.y,z:b.max.z+o.z},
   parts:[{attribute:bodyMesh.geometry.getAttribute('position') as T.BufferAttribute,start:bodyStarts[b0],count:bodyStarts[b1]-bodyStarts[b0]},{attribute:glassMesh.geometry.getAttribute('position') as T.BufferAttribute,start:glassStarts[g0],count:glassStarts[g1]-glassStarts[g0]}]});});
  const surface=surfaces.get(v.id);if(surface){surface.emissive.copy(surface.color);surface.emissiveIntensity=0;}
  const dayColor=surface?.color.clone()??new T.Color(v.surface),nightColor=dayColor.clone(),nightEmission=v.id==='futsal'?dayColor.clone():new T.Color('#b9d8b0');
  entries.push({venue:v,root,surface,height,side,reach:{x:v.id==='knockout'?v.width/2:side-.7,z:v.length/2+(v.id==='knockout'?1.5:2.3)},dayColor,nightColor,nightEmission});
 }
 // West Stadium (Nov 13 2026): its masts are stadiumWorld.ts paint; here they get 4 × 12 lit lenses (the shared lens material, one
 // merged mesh: 1 draw) and one soft glow per head (4 points, one additive draw, night only) that reads from across the island.
 // The pitch, lines and lower stands take the night blend through STADIUM_NIGHT (stadiumNight.ts); the four pooled real spots
 // move to the mast heads while the player is in or near the bowl (never by camera score: the bowl is huge from afar).
 const stadiumRoot=new T.Group();stadiumRoot.name='stadium-floodlights';stadiumRoot.position.y=STADIUM_BASE;/* the west terrace (?elev=1) */scene.add(stadiumRoot);
 const stadiumLenses:T.BufferGeometry[]=[],glowPoints:number[]=[];
 for(const m of MASTS){const yaw=Math.atan2(-m.sx,-m.sz),fx=Math.sin(yaw),fz=Math.cos(yaw),hy=m.y??MAST_HEAD.y;
  /* stadium-shape4 (lag_stadium2): the rim banks are tilted (m.t) and their lenses are single faces (2 triangles, not a 12-triangle box) */
  for(let col=0;col<4;col++)for(let row=0;row<3;row++){const g=m.t?new T.PlaneGeometry(1.25,.85):new T.BoxGeometry(1.25,.85,.08);g.translate((col-1.5)*1.42,(row-1)*1.02,MAST_HEAD.front+.04);if(m.t)g.rotateX(m.t);g.rotateY(yaw);g.translate(m.x,hy,m.z);stadiumLenses.push(g);}
  glowPoints.push(m.x+fx*1.2,hy,m.z+fz*1.2);}
 const stadiumLensGeometry=mergeGeometries(stadiumLenses)!;stadiumLenses.forEach(g=>g.dispose());stadiumLensGeometry.computeBoundingSphere();owned.push(stadiumLensGeometry);
 const stadiumLensMesh=new T.Mesh(stadiumLensGeometry,lenses);stadiumLensMesh.name='stadium-floodlight-panels';stadiumLensMesh.castShadow=stadiumLensMesh.receiveShadow=false;stadiumLensMesh.matrixAutoUpdate=false;stadiumRoot.add(stadiumLensMesh);fixtures.push(stadiumLensMesh);
 const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=64;
 {const c=glowCanvas.getContext('2d');if(c){const grad=c.createRadialGradient(32,32,0,32,32,32);if(comicOn()){/* lighting 2 (Nov 28 2026): the mast heads glow softly: no hot core, a longer fade */grad.addColorStop(0,'rgba(255,240,208,.62)');grad.addColorStop(.3,'rgba(255,234,196,.3)');grad.addColorStop(.65,'rgba(255,230,190,.08)');grad.addColorStop(1,'rgba(255,230,190,0)');}else{grad.addColorStop(0,'rgba(255,246,222,1)');grad.addColorStop(.25,'rgba(255,236,200,.55)');grad.addColorStop(1,'rgba(255,230,190,0)');}c.fillStyle=grad;c.fillRect(0,0,64,64);}}
 const glowMap=new T.CanvasTexture(glowCanvas),glowGeometry=new T.BufferGeometry();glowGeometry.setAttribute('position',new T.Float32BufferAttribute(glowPoints,3));glowGeometry.computeBoundingSphere();owned.push(glowGeometry);
 const glowMaterial=new T.PointsMaterial({map:glowMap,size:18,sizeAttenuation:true,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
 const stadiumGlow=new T.Points(glowGeometry,glowMaterial);stadiumGlow.name='stadium-floodlight-glow';stadiumGlow.matrixAutoUpdate=false;stadiumGlow.visible=false;stadiumRoot.add(stadiumGlow);
 const stadiumMast=Math.abs(MASTS[0].x-STADIUM.x),stadiumEnd=Math.abs(MASTS[0].z-STADIUM.z);
 const stadiumEntry:FieldEntry={venue:{...STADIUM_VENUE,id:'stadium'},root:stadiumRoot,height:MAST_HEAD.y-.35-venueFloor(STADIUM_VENUE),side:stadiumMast,reach:{x:stadiumMast-1,z:stadiumEnd-1},dayColor:new T.Color(),nightColor:new T.Color(),nightEmission:new T.Color()};
 entries.push(stadiumEntry);
 /** In the bowl or on its doorstep (the stands, the concourse, the ring), at any seat height. */
 // Owner, Nov 13 2026: the floodlights went dark just outside the stadium and when flying over it. The pooled spots now stay on the
 // stadium out across the plaza and park (60 m past the bowl to switch on, 75 m to let go) and up to 40 m above the mast heads.
/* see STADIUM_POOL_RANGE */ const nearStadium=(p:{x:number;y:number;z:number},margin:number)=>p.y<MAST_HEAD.y+40&&Math.abs(p.x-STADIUM.x)<=STADIUM.bowlW/2+margin&&Math.abs(p.z-STADIUM.z)<=STADIUM.bowlL/2+margin;
 const lightRoot=new T.Group();lightRoot.name='field-floodlight-pool';scene.add(lightRoot);
 // lag_lights (Dec 2 2026, lib/town/stadiumLag.ts; default ON since Dec 2 verify, &lag_lights=0 off): ONE real spot over the lit pitch instead of four (every lit program on
 // the island carried the four at night: ~15 % of the GPU frame at the stadium); same mean brightness on the pitch, same night-only rule.
 const oneSpot=lagOn('lights');
 const warmPool=nightWarmOn()&&installSpotGuard();// lag_nightwarm: the pool stays in every program's light set by day (intensity 0, skipped by the guard): night links no new programs
 const spots=(oneSpot?[0]:[0,1,2,3]).map(i=>{const light=new T.SpotLight('#fff0d5',0,180,1.18,.72,2);light.name='shared-pitch-floodlight-'+i;light.castShadow=false;lightRoot.add(light,light.target);return light;});
 const visibility=createPitchVisibility();let chosen:FieldEntry|undefined,lastMode='',blend=0,scanAge=1;
 let lightGain=0,strength=0,settled=false,teaching=false;goal.emissive.set('#fff0d5');
 function select(camera:T.Camera,isolated:Format|null,roofActive:boolean,player?:{x:number;y:number;z:number}){
  if(isolated)return entries.find(e=>e.venue.id===isolated);
  if(roofActive)return entries.find(e=>e.venue.id==='knockout');
  // Projected corners can cross the near plane when walking on a large pitch.
  // Occupancy wins before camera scoring, with a wider exit margin to avoid edge flicker.
  if(player&&nearStadium(player,chosen===stadiumEntry?STADIUM_POOL_RANGE.leave:STADIUM_POOL_RANGE.enter))return stadiumEntry;
  if(player)for(const entry of entries){if(entry===stadiumEntry)continue;const v=entry.venue,margin=entry===chosen?5:2;if(entry.root.visible&&Math.abs(player.y-(venueFloor(v)+FIELD_SURFACE_Y))<4&&Math.abs(player.x-v.x)<=v.width/2+margin&&Math.abs(player.z-v.z)<=v.length/2+margin)return entry;}
  let best:FieldEntry|undefined,bestScore=Infinity,currentScore=Infinity;
  camera.updateMatrixWorld();
  for(const entry of entries){if(!entry.root.visible||entry===stadiumEntry)continue;const v=entry.venue,score=visibility(camera,v.x,venueFloor(v)+FIELD_SURFACE_Y,v.z,v.width,v.length);if(entry===chosen)currentScore=score;if(score<bestScore){bestScore=score;best=entry;}}
  return chosen&&currentScore<bestScore+.12?chosen:best;
 }
 function place(entry:FieldEntry){const v=entry.venue,y=venueFloor(v)+entry.height;
  if(oneSpot){const pitch:PoolPitch={x:v.x,z:v.z,ground:venueFloor(v)+FIELD_SURFACE_Y,elevation:venueFloor(v),width:v.width,length:v.length,height:entry.height,reachX:entry.reach.x,reachZ:entry.reach.z,futsal:v.id==='futsal'};
   const o=singlePoolSpot(pitch),sp=spots[0];sp.position.set(o.px,o.py,o.pz);sp.target.position.set(o.tx,o.ty,o.tz);sp.angle=o.angle;sp.penumbra=o.penumbra;sp.decay=o.decay;sp.distance=o.distance;sp.target.updateMatrixWorld();
   strength=o.intensity;lightRoot.userData.format=v.id;return;}
  for(let i=0;i<4;i++){const hand=i%2?1:-1,end=i<2?-1:1;spots[i].position.set(v.x+hand*entry.reach.x,y,v.z+end*entry.reach.z);spots[i].target.position.set(v.x-hand*v.width*.12,venueFloor(v)+FIELD_SURFACE_Y,v.z-end*v.length*.12);spots[i].distance=Math.hypot(v.width,v.length)+entry.height+15;}
  strength=Math.pow(Math.hypot(entry.reach.x,entry.reach.z,entry.height),2)*.85*(v.id==='futsal'?.82:.5);lightRoot.userData.format=v.id;
 }
 return {propSpecs,
  /** fastload-1 fl_prelink (Dec 1 2026): the spot pool's visibility for this time of day BEFORE the first update (Town's link gate runs
   *  before frame 0: with the pool visible by default it linked every lit program with 4 spot lights that a day / sunset frame never
   *  draws, and none of the warm island's programs matched). Same rule as update(): visible at night (blend is 0 before the first frame). */
  prime(mode:string){lightRoot.visible=poolVisible(mode==='night',blend,warmPool);},
  update(mode:string,camera:T.Camera,isolated:Format|null,dt:number,reduced=false,roofActive=false,player?:{x:number;y:number;z:number}){
  const nextTeaching=isolated!==null;
  if(teaching!==nextTeaching){
   teaching=nextTeaching;for(const fixture of fixtures)fixture.visible=!teaching;setStadiumNight(STADIUM_NIGHT.value,teaching);// the stadium's night dressing hides in lessons too
   scanAge=1;
   if(teaching){chosen=undefined;strength=0;lightGain=0;for(const spot of spots)spot.intensity=0;lightRoot.userData.active=null;lightRoot.userData.format=null;}
  }
  roofRoot.visible=!isolated;
  const night=mode==='night',changed=mode!==lastMode;lastMode=mode;
  if(!night&&blend===0&&settled)return;
  scanAge+=dt;let next=chosen;
  if(night&&!teaching&&(changed||roofActive||scanAge>=.12)){next=select(camera,isolated,roofActive,player);scanAge=0;}
  const targetChanged=next!==chosen;if(targetChanged){chosen=next;lightGain=0;if(chosen)place(chosen);else{strength=0;lightRoot.userData.format=null;}}
  const oldBlend=blend,oldGain=lightGain;const target=night?1:0,k=reduced?1:1-Math.exp(-Math.min(.1,dt)*4);
  blend=T.MathUtils.lerp(blend,target,k);if(Math.abs(blend-target)<.0005)blend=target;
  const targetGain=night&&chosen?1:0;lightGain=T.MathUtils.lerp(lightGain,targetGain,k);if(Math.abs(lightGain-targetGain)<.0005)lightGain=targetGain;
  // Out of night mode (once the fade has finished) all four pooled spots are at intensity 0, yet every lit fragment on
  // the island would still evaluate them (about a third of the phone colour pass in emulation). Hiding the pool drops
  // them from the shader: pixel-identical, at the cost of one shader-variant switch when night starts and after it ends.
  // Within night (including zero-intensity teaching views) the pool stays visible, so lessons never recompile.
  lightRoot.visible=poolVisible(night,blend,warmPool);// lag_nightwarm: always in the light set (guarded by colour in the shader, lib/graphics/nightWarm.ts)
  stadiumGlow.visible=blend>0&&!teaching;
  if(changed||oldBlend!==blend){lenses.emissiveIntensity=blend*2.1;setStadiumNight(blend);glowMaterial.opacity=blend*.85;
  for(const entry of entries){if(!entry.surface)continue;entry.surface.color.copy(entry.dayColor).lerp(entry.nightColor,blend);entry.surface.emissive.copy(entry.nightEmission);entry.surface.emissiveIntensity=blend*(entry.venue.id==='futsal'?.246:.025);}
  goal.emissiveIntensity=blend*.16;markings.color.copy(dayMarkings).lerp(nightMarkings,blend);}
  if(changed||targetChanged||oldBlend!==blend||oldGain!==lightGain)for(const spot of spots)spot.intensity=strength*blend*lightGain;
  settled=blend===target;lightRoot.userData.blend=blend;lightRoot.userData.active=chosen?.venue.id??null;
 },dispose(){for(const geometry of owned)geometry.dispose();steel.dispose();lenses.dispose();glowMaterial.dispose();glowMap.dispose();setStadiumNight(0,false);lightRoot.removeFromParent();roofRoot.removeFromParent();stadiumRoot.removeFromParent();}};
}
