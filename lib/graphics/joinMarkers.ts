import * as T from 'three';
import {comicFx,fxMaterial,fxQuad,fxInst} from './comicFx';
import {markSize} from './joinLook';
// Join a live game (slice 1, Nov 4 2026): the on-pitch markers for the player who joined.
// - Compass ring at your feet in your bib colour with ONE chevron pointing at the goal you attack (who am I + which way).
// - The pass assist marker: a thin ring at the teammate a Pass reaches, and the compass shape (smaller) at the runner a
//   Forward pass would find, its chevron along his run.
// One shared material (bib colour, set once on join), two small geometries built once, ≤ 3 draw calls and only while
// joined; positions written into existing objects, no per-frame allocation.
// Owner Nov 4 2026 (kids): the Pass target is a bigger, brighter ring with a soft pulsing halo (+1 draw call), and while
// Shoot is held the goal mouth shows five soft glowing aim marks (one InstancedMesh, +1 draw call, only while aiming):
// the picked one large and bright, the others small. Transform / opacity only; reduced motion: no pulse. The head chevron is the existing hidden-
// player pin (lib/graphics/hiddenPlayerMarker.ts pinAt).
function compassShape(inner:number,outer:number,segments:number,rim=0,pointer=true){
  const pos:number[]=[];inner-=rim;outer+=rim;
  for(let i=0;i<segments;i++){
    const a0=i/segments*Math.PI*2,a1=(i+1)/segments*Math.PI*2;
    const p=(r:number,a:number)=>[Math.sin(a)*r,0,Math.cos(a)*r];
    pos.push(...p(inner,a0),...p(outer,a0),...p(outer,a1),...p(inner,a0),...p(outer,a1),...p(inner,a1));
  }
  // chevron beyond the ring along +z (local "forward")
  if(pointer){const o=outer-rim,base=o+.08-rim,tip=o+.55+rim*2,half=.36+rim*1.5,notch=o+.3-rim;pos.push(-half,0,base,0,0,tip,0,0,notch, 0,0,notch,0,0,tip,half,0,base);}
  return pos;
}
function shapeGeometry(pos:number[]){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeBoundingSphere();return g;}
const compassGeometry=(inner:number,outer:number,segments:number)=>shapeGeometry(compassShape(inner,outer,segments));
/** Easy matches: white shapes with a thin dark rim (m), or they are lost on sand and among the lines of a pitch. The rim is the same shape a
 *  little larger, in front of it in the same geometry (nothing writes depth, so the later triangles lie on top): still one draw. */
const RIM=.08;
function rimmed(dark:number[],white:number[]){
  const pos=[...dark,...white],col=new Float32Array(pos.length).fill(1),ink=new T.Color('#12353d');for(let i=0;i<dark.length;i+=3){col[i]=ink.r;col[i+1]=ink.g;col[i+2]=ink.b;}
  const g=shapeGeometry(pos);g.setAttribute('color',new T.Float32BufferAttribute(col,3));return g;
}
/** A flat chevron pointing along local +z (the receiver arrow), built once. */
function chevronGeometry(half:number,len:number,notch:number){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-half,0,0,0,0,len,0,0,notch, 0,0,notch,0,0,len,half,0,0],3));g.computeBoundingSphere();return g;
}
/** Easy matches: the dotted line from me to the team-mate who gets the ball, one strip along local +z; `setDrawRange` shows as much as fits. */
const DASH={len:.44,gap:.36,half:.09,most:60} as const;
function dashGeometry(){
  const pos:number[]=[],col:number[]=[],ink=new T.Color('#12353d');
  for(let i=0;i<DASH.most;i++)for(const r of [RIM*.7,0]){const a=i*(DASH.len+DASH.gap)-r,b=a+DASH.len+r*2,w=DASH.half+r;pos.push(-w,0,a,-w,0,b,w,0,b, -w,0,a,w,0,b,w,0,a);for(let k=0;k<6;k++)r?col.push(ink.r,ink.g,ink.b):col.push(1,1,1);}
  const g=shapeGeometry(pos);g.setAttribute('color',new T.Float32BufferAttribute(col,3));return g;
}
/** Easy matches: the arrow over my own head, a flat white triangle that faces the lens, tip down, dark rim like the rings (the older cone in the
 *  team's colour was pale on sand). At least ARROW_PX wide on the screen; when I become another player it flies over to him (`fly` s). */
const ARROW={half:.44,high:.64,rim:.1,px:22,most:3.4,over:2.45,fly:.3,arc:1.3} as const;
function arrowGeometry(){
  const {half:w,high:h,rim}=ARROW,side=Math.hypot(w,h),r=w*2*h/(2*w+2*side),cy=h-r,tri=(k:number)=>[-w*k,cy+(h-cy)*k,0, 0,cy-cy*k,0, w*k,cy+(h-cy)*k,0];// grown about its inner circle: the same rim on all three sides
  return rimmed(tri((r+rim)/r),tri(1));
}
function ringGeometry(inner:number,outer:number,segments:number){const g=new T.RingGeometry(inner,outer,segments);g.rotateX(-Math.PI/2);return g;}
/** The mark's drawing on the screen, at least (CSS px; its ring is three quarters of it), and at most (m): from far away it was 24 px of thin line. */
const MARK_PX=54,MARK_MAX=3.2,MARK_LOW=.4;/* … and never under this share of it: 16 px across */
/** `easy` (Dec 29 2026, lib/town/match/easyMatch.ts): white means the ball and me. My ring is white, the team-mate who gets my pass wears ONE bigger
 *  white ring with a dotted line from me to him, and ONE bright mark in the goal (a pale disc under an orange ring, MARK_PX on the screen where the goal has the room: joinLook.markRoom) shows where a shot goes. No halo, no arrow. */
export function createJoinMarkers(scene:T.Scene,easy=false){
  // Comic look: the solid team-colour rings / chevrons stay; the three additive glows become drawn shapes from the effects atlas
  // (the Pass halo an open drawn ring, the aim marks inked targets, the call ping a drawn ring that pops off). Same meshes and draws.
  const fx=comicFx(),flat=(g:T.BufferGeometry)=>{g.rotateX(-Math.PI/2);return g;};
  const material=new T.MeshBasicMaterial({color:'#ffd23f',transparent:true,opacity:.92,depthWrite:false,side:T.DoubleSide});
  const compassGeo=easy?rimmed(compassShape(.72,.92,40,RIM),compassShape(.72,.92,40)):compassGeometry(.72,.9,40);
  const make=(g:T.BufferGeometry,name:string)=>{const m=new T.Mesh(g,material);m.name=name;m.visible=false;m.renderOrder=3;m.frustumCulled=false;scene.add(m);return m;};
  const compass=make(compassGeo,'join-compass'),forward=make(compassGeo,'join-forward-target');forward.scale.setScalar(.7);
  const passMat=new T.MeshBasicMaterial({color:'#ffd23f',transparent:true,opacity:1,depthWrite:false,side:T.DoubleSide,toneMapped:false});
  const haloMat=fx?fxMaterial({color:'#ffd23f',opacity:.3,cut:.05,name:'comic-fx-join-halo'}):new T.MeshBasicMaterial({color:'#ffd23f',transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide,toneMapped:false,blending:T.AdditiveBlending});
  const passGeo=easy?rimmed(compassShape(.92,1.2,44,RIM,false),compassShape(.92,1.2,44,0,false)):ringGeometry(.6,.86,40),haloGeo=fx?flat(fxQuad('ripple',1.62)):ringGeometry(.86,1.32,40);
  const pass=new T.Mesh(passGeo,passMat),halo=new T.Mesh(haloGeo,haloMat);pass.name='join-pass-target';halo.name='join-pass-halo';
  // Receiver arrow (Nov 7 2026): a chevron just short of the Pass ring pointing along the pass (you → him), so the kid sees WHO
  // the pass goes to even in a crowd. Shares the ring's material; +1 draw call only while the ring shows. Static (no pulse).
  const arrowGeo=easy?dashGeometry():chevronGeometry(.42,.62,.3),arrow=new T.Mesh(arrowGeo,passMat);arrow.name='join-pass-arrow';
  for(const m of [pass,halo,arrow]){m.visible=false;m.renderOrder=3;m.frustumCulled=false;scene.add(m);}
  // Aim marks: a soft glow + ring drawn once into a 64 px canvas; five billboards in one instanced draw.
  const cv=document.createElement('canvas');cv.width=cv.height=64;const cx=cv.getContext('2d');
  if(cx){const g=cx.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.28,'rgba(255,255,255,.9)');g.addColorStop(.5,'rgba(255,255,255,.28)');g.addColorStop(1,'rgba(255,255,255,0)');cx.fillStyle=g;cx.fillRect(0,0,64,64);cx.strokeStyle='rgba(255,255,255,.95)';cx.lineWidth=4;cx.beginPath();cx.arc(32,32,22,0,Math.PI*2);cx.stroke();}
  const aimTex=new T.CanvasTexture(cv);aimTex.colorSpace=T.SRGBColorSpace;
  const aimGeo:T.BufferGeometry=fx?fxQuad('target',.5):new T.PlaneGeometry(1,1),aimMat=fx?fxMaterial({color:'#ffffff',name:'comic-fx-join-aim'}):new T.MeshBasicMaterial({map:aimTex,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending});
  const aims=fxInst(new T.InstancedMesh(aimGeo,aimMat,5));aims.name='join-aim-marks';aims.visible=false;aims.renderOrder=4;aims.frustumCulled=false;scene.add(aims);
  const aimM=new T.Matrix4(),aimP=new T.Vector3(),aimS=new T.Vector3(),aimC=new T.Color(),AIM_ON=new T.Color('#fff4cf'),AIM_OFF=new T.Color('#e9b94a').multiplyScalar(.7),AIM_EASY=new T.Color('#ff5a1f');
  for(let i=0;i<5;i++)aims.setColorAt(i,AIM_OFF);
  let aimSel=-2,jumpAt=-9,jumped=false;
  const plate=easy&&fx?new T.Mesh(fxQuad('disc',.42),fxMaterial({color:'#fff6dc',depthTest:false,name:'comic-fx-join-mark'})):null;let viewH=844;
  if(plate){plate.name='join-aim-plate';plate.visible=false;plate.renderOrder=5;plate.frustumCulled=false;scene.add(plate);}
  if(easy){material.color.set('#ffffff');material.opacity=1;passMat.color.set('#ffffff');material.vertexColors=passMat.vertexColors=true;material.toneMapped=false;haloMat.dispose();aimMat.depthTest=false;/* over players and net: always seen */aims.count=1;aims.renderOrder=6;aims.setColorAt(0,AIM_EASY);}
  const mine=easy?new T.Mesh(arrowGeometry(),new T.MeshBasicMaterial({color:'#ffffff',vertexColors:true,transparent:true,depthTest:false/* teammates never hide it */,depthWrite:false,side:T.DoubleSide,toneMapped:false})):null,flyV=new T.Vector3();let flyAt=-9,flyDue=false;
  if(mine){mine.name='join-my-arrow';mine.visible=false;mine.renderOrder=11;mine.frustumCulled=false;scene.add(mine);}
  // Teammates calling for the ball (Nov 5 2026, MatchSim.teamCallers): a soft ring pinging out round the caller's head (his arm is
  // up: choreo's `called` pose), up to two at once. One shared ring geometry, a material each (its own opacity); +1 draw call per
  // caller, only while one calls to the joined human. Transform / opacity only; reduced motion: a still ring.
  const pingGeo=fx?flat(fxQuad('ring',1.3)):ringGeometry(.8,1,32),pings=[0,1].map(i=>{const m=new T.Mesh(pingGeo,fx?fxMaterial({color:'#fff4cf',opacity:0,dash:.45,dashN:8,cut:.18,name:'comic-fx-join-ping'}):new T.MeshBasicMaterial({color:'#fff4cf',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,toneMapped:false,blending:T.AdditiveBlending}));m.name='join-call-ping-'+i;m.visible=false;m.renderOrder=4;m.frustumCulled=false;scene.add(m);return m;});
  return {
    setColour(hex:string){if(easy){for(const m of pings)(m.material as T.MeshBasicMaterial).color.set(hex).lerp(AIM_ON,.45);return;}material.color.set(hex);passMat.color.set(hex).lerp(AIM_ON,.25);haloMat.color.set(hex);for(const m of pings)(m.material as T.MeshBasicMaterial).color.set(hex).lerp(AIM_ON,.45);},
    hide(){if(mine)mine.visible=false;compass.visible=pass.visible=halo.visible=arrow.visible=forward.visible=aims.visible=false;pings[0].visible=pings[1].visible=false;},
    /** Caller `i` (0 / 1) calling for the ball at world (x, y ground, z) with weight `w` 0..1 (NaN x or w 0 hides it): a ring at head
     *  height that pings out and fades, ~1.25 a second. */
    callPing(i:number,x:number,y:number,z:number,w:number,time:number,reduced:boolean){const m=pings[i];if(!m)return;m.visible=Number.isFinite(x)&&w>0;if(!m.visible)return;
      const f=reduced?.5:(time*1.25+i*.4)%1,mat=m.material as T.MeshBasicMaterial;m.position.set(x,y+2.2,z);m.scale.setScalar(.32+.42*f);mat.opacity=w*(reduced?.75:.95*(1-f*f));},
    /** Your feet: ring + chevron toward the goal (world yaw of the attack direction). */
    you(x:number,y:number,z:number,attackYaw:number,time=0,reduced=false){if(jumped){jumped=false;jumpAt=time;}/* I am another player now: the ring closes in on him */const j=easy&&!reduced?Math.max(0,1-(time-jumpAt)/.28):0;compass.scale.setScalar(1+1.4*j*j);compass.visible=true;compass.position.set(x,y+.135,z);compass.rotation.y=attackYaw;},
    /** Easy: I became another player (the next `you` closes the ring in on him). */
    jump(){jumped=flyDue=true;},
    /** Easy: the arrow over my head (x, z; y = the ground under me). */
    arrowOver(x:number,y:number,z:number,camera:T.Camera,time:number,reduced:boolean){
      if(!mine)return;if(!mine.visible&&typeof innerHeight==='number')viewH=innerHeight||viewH;if(flyDue){flyDue=false;if(mine.visible&&!reduced){flyAt=time;flyV.copy(mine.position);}}
      const px=ARROW.px*2*Math.hypot(camera.position.x-x,camera.position.y-y,camera.position.z-z)/(viewH*(camera.projectionMatrix.elements[5]||1)*ARROW.half*2),k=Math.max(1,Math.min(ARROW.most,px||1)),f=Math.min(1,Math.max(0,(time-flyAt)/ARROW.fly)),e=1-(1-f)**3;
      mine.visible=true;mine.scale.setScalar(k);mine.quaternion.copy(camera.quaternion);mine.position.set(x,y+ARROW.over+(reduced?0:Math.sin(time*6)*.06*k),z);
      if(f<1&&!reduced){mine.position.lerpVectors(flyV,mine.position,e);mine.position.y+=Math.sin(f*Math.PI)*ARROW.arc;}
    },
    hideArrow(){if(mine)mine.visible=false;},
    /** Hide only the compass (a goal replay with no shooter to ring). */
    hideYou(){compass.visible=false;},
    /** The assist's Pass target (NaN hides it); (fromX, fromZ) the passer: the receiver arrow points from him along the pass. */
    passTarget(x:number,y:number,z:number,time:number,reduced:boolean,fromX=NaN,fromZ=NaN){pass.visible=Number.isFinite(x);halo.visible=pass.visible&&!easy;
      if(easy){const dx=x-fromX,dz=z-fromZ,d=Math.hypot(dx,dz),n=pass.visible&&d>3?Math.min(DASH.most,Math.floor((d-2.6+DASH.gap)/(DASH.len+DASH.gap))):0;arrow.visible=n>0;
        if(n>0){arrowGeo.setDrawRange(0,n*12);arrow.position.set(fromX+dx/d*1.35,y+.13,fromZ+dz/d*1.35);arrow.rotation.y=Math.atan2(dx,dz);}
        if(pass.visible){pass.position.set(x,y+.14,z);pass.scale.setScalar(reduced?1:1+.07*Math.sin(time*4.2));}return;}
      {const dx=x-fromX,dz=z-fromZ,d=Math.hypot(dx,dz);arrow.visible=pass.visible&&d>3;if(arrow.visible){arrow.position.set(x-dx/d*1.95,y+.14,z-dz/d*1.95);arrow.rotation.y=Math.atan2(dx,dz);}}
      if(!pass.visible)return;pass.position.set(x,y+.14,z);halo.position.set(x,y+.13,z);
      const w=reduced?0:Math.sin(time*4.2);pass.scale.setScalar(1+.06*w);halo.scale.setScalar(1+.12*w);haloMat.opacity=reduced?.3:.24+.14*(w*.5+.5);},
    /** Shoot held: the five aim marks on the goal mouth (`pts` = 5 world points, x y z each; null hides them), `sel` the
     *  picked one (-1 = auto-aim, all small). Billboards facing the camera; colours written only when the pick changes. */
    aim(pts:ArrayLike<number>|null,sel:number,camera:T.Camera,time:number,reduced:boolean,size=1.25,room=0){
      if(pts&&!aims.visible&&typeof innerHeight==='number')viewH=innerHeight||viewH;aims.visible=!!pts;if(plate)plate.visible=!!pts;if(!pts)return;
      if(easy){aimP.set(pts[0],pts[1],pts[2]);const px=MARK_PX*2*aimP.distanceTo(camera.position)/(viewH*(camera.projectionMatrix.elements[5]||1)),k=markSize(Math.max(size,Math.min(MARK_MAX,px||0)),room,sel>0,time,reduced,(px||0)*MARK_LOW);
       aimS.set(k,k,k);aimM.compose(aimP,camera.quaternion,aimS);aims.setMatrixAt(0,aimM);aims.instanceMatrix.needsUpdate=true;if(plate){plate.position.copy(aimP);plate.quaternion.copy(camera.quaternion);plate.scale.copy(aimS);}return;}/* one mark; `sel` 1 = pressed, the ball is on its way there */
      for(let i=0;i<5;i++){const on=i===sel,k=on?1.25*(reduced?1:1+.08*Math.sin(time*7)):sel<0?.8:.66;aimP.set(pts[i*3],pts[i*3+1],pts[i*3+2]);aimS.set(k,k,k);aimM.compose(aimP,camera.quaternion,aimS);aims.setMatrixAt(i,aimM);}
      aims.instanceMatrix.needsUpdate=true;
      if(sel!==aimSel){aimSel=sel;for(let i=0;i<5;i++)aims.setColorAt(i,aimC.copy(i===sel?AIM_ON:AIM_OFF));if(aims.instanceColor)aims.instanceColor.needsUpdate=true;}
    },
    /** The Forward-pass runner (NaN hides it); chevron along his run toward the goal. */
    forwardTarget(x:number,y:number,z:number,yaw:number){forward.visible=Number.isFinite(x);if(!forward.visible)return;forward.position.set(x,y+.14,z);forward.rotation.y=yaw;},
    dispose(){if(mine){mine.removeFromParent();mine.geometry.dispose();(mine.material as T.Material).dispose();}[compass,pass,halo,arrow,forward,aims,...pings].forEach(m=>m.removeFromParent());if(plate){plate.removeFromParent();plate.geometry.dispose();(plate.material as T.Material).dispose();}pingGeo.dispose();pings.forEach(m=>(m.material as T.Material).dispose());compassGeo.dispose();material.dispose();passGeo.dispose();haloGeo.dispose();arrowGeo.dispose();passMat.dispose();haloMat.dispose();aimGeo.dispose();aimMat.dispose();aimTex.dispose();aims.dispose();},
  };
}
