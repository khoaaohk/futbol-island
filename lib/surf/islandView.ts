/**
 * SURF-ISLE (Dec 23 2026): what stands behind the surfer is the REAL Futbol Island (owner: "it should match with what is built"). While
 * the player walks about the deck, two pictures of it are taken from the water in front of The Point, in the island's own look, light and
 * time of day, and put up at the real bearing, size and height, 190 m out: from the ride you see the north coast and the west end where
 * they are, open sea to the north, and nothing that is not built. Each takes two frames (the picture, then its outline: sky and sea are
 * cut away so the surf's own sky and sea show there), one a frame, so the island never stops for all of it at once.
 */
import * as T from 'three';
import {SEAM} from './islandSeam';

export const VIEW={/** m out: a little nearer than the beach, so the far sea lies behind the picture's foot */far:190,/** the lens, m over the sea */eye:2.4,/** degrees each picture spans along the horizon */span:71,/** middles, degrees from west round by south */at:[43.5,114.5],/** degrees over and under the horizon that are kept */up:13,down:1.3} as const;
const rad=Math.PI/180;
/** Never part of the picture: sea and sky (the surf has its own), what swims or flies by, the deck you stand on. */
const SKIP=/^(sky-dome|surrounding-ocean|clear-water-window|swim-seabed|surf-|main-character|player-|flight-trails|jetpack-|landing-|ball-|hidden-player-pin|sea-life|island-boundary)/;
type Shot={rgb:T.FramebufferTexture;cut:T.WebGLRenderTarget;mesh:T.Mesh;cam:T.PerspectiveCamera;x:number;y:number;w:number;h:number;W:number;H:number;yaw:number};
export interface IslandView{readonly group:T.Group;readonly ready:boolean;readonly fresh:boolean;/** One piece of the work; call it inside the island's own frame, before it draws. True = all there. */step():boolean;/** Lays the pictures round `me` (the surfer, ride metres). */place(me:{x:number;z:number},turn:number):void;/** Another time of day after the picture was taken. */tint(c:readonly [number,number,number]):void;/** The island has changed (the stadium arrived): take them again. */again():void;dispose():void}

export function createIslandView(o:{renderer:T.WebGLRenderer;scene:T.Scene;plain:(s:T.Object3D,c:T.Camera)=>void;borrow:<R>(f:()=>R)=>R;start:{x:number;z:number};layers:number;own:()=>T.Object3D[]}):IslandView{
 const {renderer,scene}=o,group=new T.Group(),shots:Shot[]=[],old:Shot[]=[],white=new T.MeshBasicMaterial({color:'#ffffff',fog:false,side:T.DoubleSide});let n=0;group.name='surf-real-island';
 /** Hides things for one drawing. */
 const without=<R,>(more:boolean,f:()=>R):R=>{const off:T.Object3D[]=[],hide=(q:T.Object3D)=>{if(q.visible){q.visible=false;off.push(q);}};
  for(const q of o.own())hide(q);scene.traverseVisible(q=>{if(q.parent===scene&&SKIP.test(q.name)&&(more||!/^(sky-dome|surrounding-ocean)/.test(q.name))){off.push(q);return;}
   if(more){const m=(q as T.Mesh).material as T.Material|T.Material[]|undefined;if(m&&((q as T.Sprite).isSprite||(q as T.Points).isPoints||(q as T.Line).isLine||(Array.isArray(m)?m.every(x=>x.transparent):m.transparent)))off.push(q);}});
  for(const q of off)q.visible=false;try{return f();}finally{for(const q of off)q.visible=true;}};
 const photograph=(k:number)=>{const gl=renderer.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,tall=H>W,yaw=VIEW.at[k]*rad,cam=new T.PerspectiveCamera(),half=Math.tan(VIEW.span/2*rad),L=tall?H:W,S=tall?W:H;
  // the long side of the screen lies along the horizon: an upright phone holds the lens on its side, and nothing of its sharpness is lost
  cam.layers.mask=o.layers;cam.near=1;cam.far=1100;cam.aspect=W/H;cam.fov=2*Math.atan(tall?half:half*S/L)/rad;cam.position.set(o.start.x,SEAM.sea+VIEW.eye,o.start.z);cam.lookAt(o.start.x-Math.cos(yaw)*10,SEAM.sea+VIEW.eye,o.start.z+Math.sin(yaw)*10);if(tall)cam.rotateZ(Math.PI/2);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
  const px=L/2/half,up=Math.min(S/2,Math.ceil(Math.tan(VIEW.up*rad)*px)),down=Math.min(S/2,Math.ceil(Math.tan(VIEW.down*rad)*px)),mid=S/2;
  // turned a quarter to the left, the picture's up is the screen's right... `x`,`y` count from the lower left corner
  const x=tall?Math.floor(mid-down):0,y=tall?0:Math.floor(mid-down),w=tall?up+down:W,h=tall?H:up+down;
  renderer.setRenderTarget(null);without(false,()=>renderer.render(scene,cam));renderer.setRenderTarget(null);const rgb=new T.FramebufferTexture(w,h);rgb.minFilter=rgb.magFilter=T.LinearFilter;renderer.copyFramebufferToTexture(rgb,new T.Vector2(x,y));
  const R=VIEW.far,hw=half*R,y0=-down/px*R,y1=up/px*R,g=new T.PlaneGeometry(2*hw,y1-y0),uv=g.getAttribute('uv');g.translate(0,VIEW.eye+(y0+y1)/2,0);
  // the plane is seen from the surfer: its right is the picture's right
  for(let i=0;i<4;i++){const u=uv.getX(i),v=uv.getY(i);if(tall)uv.setXY(i,v,1-u);}
  const cut=new T.WebGLRenderTarget(w,h,{format:T.RedFormat,samples:4,generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  const mat=new T.ShaderMaterial({uniforms:{t:{value:rgb},m:{value:cut.texture},c:{value:new T.Vector3(1,1,1)}},transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'uniform sampler2D t,m;uniform vec3 c;varying vec2 v;void main(){float a=texture2D(m,v).r;if(a<.02)discard;gl_FragColor=vec4(texture2D(t,v).rgb*c,a);}'});
  const mesh=new T.Mesh(g,mat);mesh.renderOrder=-5;mesh.frustumCulled=false;mesh.name='surf-real-island-'+k;mesh.visible=false;group.add(mesh);shots.push({rgb,cut,mesh,cam,x,y,w,h,W,H,yaw});};
 const outline=(s:Shot)=>{s.cam.setViewOffset(s.W,s.H,s.x,s.H-s.y-s.h,s.w,s.h);const bg=scene.background,fog=scene.fog,over=scene.overrideMaterial,clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
  o.borrow(()=>without(true,()=>{scene.background=null;scene.fog=null;scene.overrideMaterial=white;renderer.setClearColor('#000000',0);renderer.setRenderTarget(s.cut);try{o.plain(scene,s.cam);}finally{scene.background=bg;scene.fog=fog;scene.overrideMaterial=over;renderer.setClearColor(clear,alpha);renderer.setRenderTarget(null);}}));};
 return{group,/* while new ones are made the old ones stay */get ready(){return n>=4||old.length>0;},get fresh(){return n>=4;},
  step(){if(n<4){if(n%2===0)photograph(n/2);else outline(shots[(n-1)/2]);n++;if(n===4){drop(old);for(const q of shots)q.mesh.visible=true;}}return n>=4;},
  place(me,turn){const c=Math.cos(turn),s=Math.sin(turn);for(const q of [...old,...shots]){const x=-Math.cos(q.yaw),z=Math.sin(q.yaw),rx=x*c-z*s,rz=x*s+z*c;q.mesh.position.set(me.x+rx*VIEW.far,0,me.z+rz*VIEW.far);q.mesh.rotation.y=Math.atan2(-rx,-rz);}},
  tint(c){for(const q of [...old,...shots])(q.mesh.material as T.ShaderMaterial).uniforms.c.value.set(...c);},
  again(){if(n<4)return;old.push(...shots.splice(0));n=0;},
  dispose(){drop(old);drop(shots);white.dispose();group.removeFromParent();}};
 function drop(list:Shot[]){for(const q of list){q.rgb.dispose();q.cut.dispose();q.mesh.geometry.dispose();(q.mesh.material as T.Material).dispose();q.mesh.removeFromParent();}list.length=0;}
}
