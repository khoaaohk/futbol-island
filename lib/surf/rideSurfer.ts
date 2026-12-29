/** What you see of the ride: the bean on its board, the wake it cuts into the wave and the spray of its turns. No textures but one small deck picture. */
import * as T from 'three';
import {boardSeat,handTouch,reachWall,seatBoard} from './rideHand';
import {FINS,FIN_ROOT,FIN_SWEEP} from './boardFins';
import {BOARD,DECK,createSurferPose} from './ridePose';
import {createWash} from './rideWash';
import {foamTexture} from './foamTexture';
import {draught,floatSeat,noseUp,sunkBy} from './rideFloat';
import {TROUGH_T,dOfZ,stageOf,tTop,waveAt,wavePoint,type Sea} from './waveShape';
import type {RideSim} from './rideSim';
import {TRICK} from './rideTricks';
type State=RideSim['state'];
export type BoardColours={deck:string;stripe:string;patch:string};
export const DEFAULT_BOARD:BoardColours={deck:'#fff3d6',stripe:'#f0876a',patch:'#1f4638'};
const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;

/** The outline: full in front, a soft point at the nose, a cut tail. u 0 tail .. 1 nose, half width 0..1. */
const outline=(u:number)=>Math.pow(clamp(Math.sin(Math.PI*Math.pow(clamp(u*.93+.07,0,1),.86)),0,1),.52);
const rocker=(u:number)=>.17*Math.pow(clamp((u-.55)/.45,0,1),2.2)+.05*Math.pow(clamp((.25-u)/.25,0,1),2);
/** One closed body: deck and underside meet in a round rail, at the point of the nose and along the squared-off tail. Three fins stand under it. */
export function boardGeometry(rows=20,cols=8){
 const pos:number[]=[],uv:number[]=[],index:number[]=[],L=BOARD.length,ends=[0,.008,.028,.07],at:number[]=[];
 for(const e of ends)at.push(e/L);for(let r=1;r<rows-5;r++)at.push(ends[3]/L+(1-(ends[3]+.09)/L)*r/(rows-5));for(const e of [.09,.04,.012,0])at.push(1-e/L);
 const last=at.length-1,wide=(u:number,r:number)=>r===last?0:outline(Math.max(u,.035))*BOARD.width/2*([.8,.92,.98][r]??1),full=(u:number,r:number)=>r===0||r===last?0:Math.min(1,Math.pow(Math.min(u*L/.07,(1-u)*L/.16,1),.5));
 for(const side of [1,-1])at.forEach((u,r)=>{const hw=wide(u,r),k=full(u,r);for(let c=0;c<=cols;c++){const a=c===0?-1:c===cols?1:Math.sin((c/cols-.5)*Math.PI),round=Math.pow(Math.max(0,1-Math.pow(Math.abs(a),3)),.5);
   pos.push(a*hw,DECK-BOARD.thick/2+rocker(u)+side*BOARD.thick/2*round*k,(u-.5)*L);uv.push(side>0?(a*hw/BOARD.width+.5)*.5:.5+(a*hw/BOARD.width+.5)*.5,u);}});
 const w=cols+1,n=(last+1)*w;for(let s=0;s<2;s++)for(let r=0;r<last;r++)for(let c=0;c<cols;c++){const i=s*n+r*w+c,j=i+w,end=r===last-1;if(s===0){index.push(i,j,i+1);if(!end)index.push(i+1,j,j+1);}else{index.push(i,i+1,j);if(!end)index.push(i+1,j+1,j);}}
 const body=pos.length/3;
 // swept back, dark, big enough to read in a jump
 for(const [x,z,h] of FINS){const i=pos.length/3,y=FIN_ROOT;for(const [fx,fy,fz] of [[-.012,0,.13],[-.012,0,-.07],[-.003,-h,-FIN_SWEEP],[.012,0,.13],[.012,0,-.07],[.003,-h,-FIN_SWEEP]]){pos.push(x+fx,fy+y,z+fz);uv.push(.75,1-150/512);}index.push(i,i+1,i+2,i+3,i+5,i+4,i,i+2,i+3,i+3,i+2,i+5,i+1,i+4,i+2,i+4,i+5,i+2);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();g.userData.body=body;
 // deck and underside have their own picture, so the rail is there twice: one round normal for both
 const N=g.getAttribute('normal'),seen=new Map<string,number[]>();for(let i=0;i<body;i++){const k=[0,1,2].map(q=>Math.round(pos[i*3+q]*1e5)).join();const same=seen.get(k);if(same)same.push(i);else seen.set(k,[i]);}
 seen.forEach(same=>{if(same.length>1){let x=0,y=0,z=0;for(const i of same){x+=N.getX(i);y+=N.getY(i);z+=N.getZ(i);}const l=Math.hypot(x,y,z);if(l<.2){x=y=0;z=-1;}const m=1/Math.hypot(x,y,z);for(const i of same)N.setXYZ(i,x*m,y*m,z*m);}});
 return g;}
/** Deck (left half) and underside (right half): cream, one stripe, a football's patches round the middle. */
/** One picture for one or more boards, side by side: everybody rides the same kind of board (rideFriends.ts). */
export function boardPicture(...boards:BoardColours[]){const k=document.createElement('canvas');k.width=256*boards.length;k.height=512;const g=k.getContext('2d')!;boards.forEach((c,at)=>{g.save();g.translate(256*at,0);
 const patch=(x:number,y:number,r:number,turn:number)=>{g.beginPath();for(let i=0;i<5;i++){const a=turn+i*Math.PI*.4;g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r*.98);}g.closePath();g.fill();};
 g.fillStyle=c.deck;g.fillRect(0,0,128,512);g.fillStyle=c.stripe;g.fillRect(128,0,128,512);
 g.fillStyle=c.stripe;g.fillRect(0,0,128,92);g.fillRect(0,440,128,72);g.fillRect(58,92,12,348);
 g.fillStyle=c.deck;g.beginPath();g.arc(64,176,47,0,7);g.fill();g.fillStyle=c.patch;patch(64,176,17,-Math.PI/2);g.strokeStyle=c.patch;g.lineWidth=5;g.save();g.beginPath();g.arc(64,176,47,0,7);g.clip();
 for(let i=0;i<5;i++){const a=-Math.PI/2+i*Math.PI*.4;g.beginPath();g.moveTo(64+Math.cos(a)*16,176+Math.sin(a)*16);g.lineTo(64+Math.cos(a)*36,176+Math.sin(a)*36);g.stroke();patch(64+Math.cos(a)*45,176+Math.sin(a)*45,15,a+Math.PI);}
 g.restore();g.beginPath();g.arc(64,176,47,0,7);g.stroke();
 g.fillStyle=c.deck;for(let i=0;i<3;i++)patch(192,150+i*110,22,-Math.PI/2);g.restore();});
 const t=new T.CanvasTexture(k);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;}

const DROPS=260,CAVE=520,mix=(a:number,b:number,k:number)=>a+(b-a)*k,ease=(v:number)=>{v=clamp(v,0,1);return v*v*(3-2*v);};
/** Water in the air: one instanced quad per drop, drawn out along its flight and lit from above, or (soft = 1) a puff of fine mist. One draw. */
const DROP_VERT=`attribute vec3 at,way;attribute vec3 look;varying vec2 q;varying vec2 k;varying float n,long_,at0,clear_;uniform vec4 cave,run;uniform vec3 me;uniform float shut;
// The tunnel's own drops (look.z = 2): cave = how much, wave height, the surfer's z and D; run = time, metres gone by, direction, speed past the lens.
// Row 60 at the wall, the throw and the landing. Approximate both ride profiles here so these tiny drops need no wave textures.
vec2 dripEdge(float d){
 float rise=smoothstep(-.6,.5,d),fall=smoothstep(.5,1.7,d);
 return vec2(.26+.37*rise+fall*(1.38-.27*fall),.81+.19*rise-fall*(.91+.19*fall));
}
void main(){vec3 a=at,w=way,L=look;bool roof=look.z>1.5;float own=0.,dash=1.;
 if(roof){float H=cave.y,kind=way.x,g=5.5,span=H*3.6,T0=sqrt(2.*.85*H/g)*mix(.95,1.25,way.y),c=run.x/T0+way.z*7.,turn=floor(c),p=fract(c),r=fract(at.x+turn*.618),r2=fract(at.y+turn*.7549);own=fract(r*7.13+r2*3.31);dash=.55*max(fract(r*17.7+r2*5.9)*2.4-1.4,0.);/* every drop its own size, most of them round, a few drawn out: with one measure for all they were the same little pin all over the tunnel */
  float dz=mod(at.z*span-run.y+turn*.37*span,span)-span*.42,D=cave.w+dz/H,t=p*T0;vec2 tip=dripEdge(-D)*H;float z=cave.z+run.z*dz,s=(.006+.008*pow(way.y,5.))*sqrt(H/2.8),y,x,life=smoothstep(0.,.08,p);
  if(kind<.5){// the torn curtain at the lip: strings, then beads
   x=tip.x+(r-.5)*.09*H+.25*t;y=tip.y-.03*H-.5*g*t*t-.3*t;w=vec3(.25,-g*t-.3,-run.w*run.z);s*=1.25;life*=step(-1.75,D)*smoothstep(.12,-.15,D)*(.35+.65*smoothstep(-1.7,-.6,D));}
  else if(kind<1.5){float u=mix(.12,.9,r);x=mix(.06*H,tip.x*.92,u);y=(.60+.24*(1.-pow(abs(2.*u-1.),2.)))*H-.5*g*t*t;w=vec3(0.,-g*t,-run.w*run.z);life*=smoothstep(-.1,-.5,D);
   if(r2>.42){// thrown off the front of the white water that closes the tunnel (shut = its place): with its turn, out of it, and down
    float a=6.2831853*r+.4*turn,R=H*mix(.22,.56,way.y),T1=mix(.35,.8,way.z),tt=p*T1;vec2 u2=vec2(sin(a),-cos(a)),e2=vec2(-u2.y,u2.x);vec3 v0=vec3(u2*mix(.2,1.2,own)-e2*mix(1.,2.8,way.y),mix(.6,3.4,way.z*way.z))*sqrt(H/2.8);
    x=.66*H+u2.x*R+v0.x*tt;y=.28*H+u2.y*R+v0.y*tt-2.9*tt*tt;D=shut-.25+v0.z*tt/H;z=cave.z+run.z*(D-cave.w)*H;w=vec3(v0.xy-vec2(0.,5.8*tt),v0.z*run.z);s*=1.7;life=smoothstep(0.,.06,p)*(1.-p*p)*step(-6.,shut);dash=.5*own;}}
  else if(kind<2.5){// where they land: a tiny crown
   float u=fract(c*2.2),v=u*.32;x=mix(.3*H,tip.x*.9,r)+(way.y-.5)*1.6*v;y=.03+1.5*v-4.6*v*v;w=vec3((way.y-.5)*2.,1.5-9.2*v,-run.w*run.z);s*=.7;life=smoothstep(-.1,-.5,D)*(1.-u);}
  else{x=mix(.25*H,tip.x*.8,r);y=mix(.25,.72,r2)*H+.1*t;w=vec3(0.);s=.42*H*(.35+.4*way.y);life=sin(3.14159*p)*smoothstep(.1,-.5,D)*.55*(.4+.6*smoothstep(-1.8,-.5,D));}
  a=vec3(x,y,z);if(kind<2.5&&y<0.)life=0.;L=vec3(s*step(.01,life)*step(.02,cave.x),look.y,life*cave.x);if(distance(a,cameraPosition)<.4)L.x=0.;}
 vec4 p=viewMatrix*vec4(a,1.);/* the tunnel's breath hangs behind you, never over you */clear_=L.y>.95?smoothstep(.4,2.2,-p.z+(viewMatrix*vec4(me,1.)).z):1.;bool sheet=abs(L.y-.5)<.1;vec3 v=(viewMatrix*vec4(w,0.)).xyz;if(roof)v.xy+=p.xy*v.z/max(-p.z,.6);float soft=L.y,s=L.x*smoothstep(mix(roof?.9:2.,.35,soft),mix(roof?2.4:5.5,1.5,soft),-p.z),l=length(v.xy);vec2 ax=l>.3?v.xy/l:vec2(0.,1.);
 s=min(s,(sheet?.13:mix(roof?.0009+.0034*own*own*own:.006,.6,soft))*-p.z);float draw=mix(1.+(roof?min(l*.010/max(s,.0005),6.)*dash:min(l*.15,1.1)*(.3+.7*fract(float(gl_InstanceID)*.618))/* a long one crossing a round one looked like a bird */),1.,soft);p.xy+=ax*(sheet?(position.y*.5+.5)*2.1:position.y*draw+(roof?1.-draw:0.))*s+vec2(ax.y,-ax.x)*position.x*s*mix(.8,1.,soft);
 long_=draw;at0=float(gl_InstanceID%13);q=position.xy;k=vec2(soft,L.z);n=ax.y*position.y-ax.x*position.x;gl_Position=projectionMatrix*p;}`;
const DROP_FRAG=`varying vec2 q;varying vec2 k;varying float n,long_,at0,clear_;uniform vec3 foam,shade,sun;uniform sampler2D tex;
void main(){
 if(k.x>.25&&k.x<.75){// a sheet of torn water thrown out from the splash (the foam's own picture): fingers at its end, holes that open as it flies
  float u=1.-k.y,v=q.y*.5+.5,x=q.x/(.42+.58*sqrt(v));if(abs(x)>1.)discard;/* narrow where it leaves the water, wide at its torn end */vec2 o=vec2(at0*.377,at0*.619),at=vec2(x*.17,v*.30-u*.16)+o;vec4 f=texture2D(tex,at),g=texture2D(tex,at*2.7+o.yx);
  float h=f.b*.6+g.b*.4,fing=textureLod(tex,vec2(x*.15+o.x,o.y),2.).b*.75+textureLod(tex,vec2(x*.44+o.y,o.x+u*.05),2.).b*.45,top=min((.30+1.0*fing)*(1.-x*x*x*x),.95)/* no finger reaches the end of its card */;
  float d=(top-v)*.9-.42*(1.-h)*(.3+v)-(.55*(1.-g.a)+.30)*u*(.5+v)-.24*(.65-g.a)*(.35+v)-.80*smoothstep(.35,.95,u)*(1.15-g.b)/* it goes by tearing into flecks; made see-through instead it hung in the air like smoke */;d*=smoothstep(1.,.6,abs(x));
  float a=smoothstep(0.,mix(.26,.10,smoothstep(.35,.8,u)),d)*smoothstep(0.,.30,v+.16*(g.b-.5))*(1.-smoothstep(.80,1.,u));if(a<.015)discard;gl_FragColor=vec4(mix(mix(shade,foam,.30),foam,smoothstep(.28,.66,h+.18*v+(g.y-.5)*.5)),a);
  #include <colorspace_fragment>
  return;}
 // a drop is a soft bead; one that flies fast is drawn out and thins towards both its ends, a little fuller in front (round in front and hair-thin behind it was a pin, round at both ends and hard-edged a pill)
 float fast=clamp(long_-1.,0.,1.);vec2 e=k.x>.5?q:vec2(q.x/(1.-.30*fast*(.5-.5*q.y)),q.y);float r=dot(e,e);if(r>1.)discard;float a;vec3 c;
 if(k.x>.5){float lump=.75+.25*sin(q.x*5.+k.y*40.)*sin(q.y*4.+k.y*70.);a=clear_*(1.-r)*(1.-r)*.24*lump*min(1.,k.y*2.2);c=mix(foam,sun,.35);}
 else{// a drop is a little lens: bright rim on top, the sea's colour inside
  c=mix(shade,foam,smoothstep(-.55,.45,n+.25*r));c=mix(c,sun*1.15,.55*smoothstep(.25,.85,n));a=mix(.92,.80,fast)*smoothstep(1.,mix(.30,.05,fast),r)*smoothstep(0.,.22,k.y);}
 gl_FragColor=vec4(c,a);
 #include <colorspace_fragment>
}`;
export type Water={foam:T.Color;shade:T.Color;sun:T.Color};
/** How the board lies on the water: its own slope, stood up a little so a steep wall still reads as riding. */
export function boardFrame(s:Pick<State,'normal'|'nose'>,tilt:number,out:T.Quaternion){bn.set(s.normal.x,s.normal.y,s.normal.z);bf.set(s.nose.x,s.nose.y,s.nose.z);bn.lerp(bu.set(0,1,0),tilt).addScaledVector(bf,-bn.dot(bf)).normalize();br.crossVectors(bn,bf);return out.setFromRotationMatrix(bm.makeBasis(br,bn,bf));}
/** Tricks on top of that: turned round the board's up (a slide along the lip puts it across), flipped backwards over the board's long side round the middle of the body (the surfer stands sideways: that IS a backflip, and from behind you see bean and board side by side, never only the board's belly). `up` = where the sky is for the body (it leans with the wave, not with the flip). */
export function trickFrame(s:Pick<State,'air'|'slide'|'spec'|'phase'>,q:T.Quaternion,pos:T.Vector3,up:T.Vector3){const a=s.air,yaw=a.spin-s.spec.dir*.95*s.slide;if(yaw)q.multiply(bq.setFromAxisAngle(BY,yaw));if(a.spin&&s.phase!=='air')pos.add(bu.set(0,.1*Math.abs(Math.sin(a.spin)),0).applyQuaternion(q));up.set(0,1,0).applyQuaternion(bq.copy(q).invert());
 if(a.flip){pos.add(bu.set(0,TRICK.pivot,0).applyQuaternion(q));q.multiply(bq.setFromAxisAngle(BZ,s.spec.dir*a.flip));pos.sub(bu.set(0,TRICK.pivot,0).applyQuaternion(q));}}
/** Which way the body straightens up; never jumps, also on a wall that hangs over. */
export const rollOf=(up:T.Vector3)=>clamp(Math.asin(clamp(-up.x,-1,1)),-1.25,1.25);
export const pitchOf=(up:T.Vector3)=>clamp(Math.asin(clamp(up.z,-1,1)),-.9,.9);
const BZ=new T.Vector3(0,0,1),BY=new T.Vector3(0,1,0),bq=new T.Quaternion();
const bn=new T.Vector3(),bf=new T.Vector3(),br=new T.Vector3(),bu=new T.Vector3(),bm=new T.Matrix4();
export function createSurfer(rigRoot:T.Object3D,colours:BoardColours=DEFAULT_BOARD,water:Water={foam:new T.Color('#ffffff'),shade:new T.Color('#8fcfe6'),sun:new T.Color('#fff3cf')},sea?:()=>Sea/** the open sea as it is drawn now */){
 const root=new T.Group(),mount=new T.Group();root.name='surfer';mount.name='surfer-mount';root.add(mount);mount.add(rigRoot);rigRoot.position.set(0,0,0);rigRoot.rotation.set(0,0,0);
 const pose=createSurferPose(rigRoot);
 const board=new T.Mesh(boardGeometry(),new T.MeshStandardMaterial({map:boardPicture(colours),roughness:.38,emissive:'#ffffff',emissiveIntensity:.24}));board.material.emissiveMap=board.material.map;/* the underside keeps its colours in a jump, against the sky */board.name='surfboard';mount.add(board);
 const weed=new T.Mesh(new T.TorusGeometry(.17,.035,5,12,4.2),new T.MeshStandardMaterial({color:'#4d8f5b',roughness:.8}));weed.name='seaweed';weed.rotation.set(1.35,0,.6);weed.position.set(0,.16,0);weed.visible=false;pose.joints.head.add(weed);
 /** With the lens at your own eyes nothing of your head may be in the picture, whatever you wear: everything but arms and legs goes. */
 const parts:T.Object3D[]=[];rigRoot.traverse(m=>{if((m as T.Mesh).isMesh&&m.name!=='bean-limbs')parts.push(m);});const limbs=rigRoot.getObjectByName('bean-limbs');const shown=parts.map(()=>true);let eyes=false;
 const lather=foamTexture();
 const wash=createWash(water,lather.texture),touch=handTouch(),seat=boardSeat(),up2=new T.Vector3(),shoulder=new T.Vector3(),local=new T.Vector3();root.add(wash.mesh);
 // drops
 const dp=new Float32Array((DROPS+CAVE)*3),dv=new Float32Array((DROPS+CAVE)*3),dk=new Float32Array((DROPS+CAVE)*3),dl=new Float32Array(DROPS),dt0=new Float32Array(DROPS),ds=new Float32Array(DROPS),dg=new T.InstancedBufferGeometry();
 dg.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));dg.setIndex([0,1,2,0,2,3]);dg.instanceCount=DROPS;/* the drops of the tunnel: seeds only, they fall in the vertex shader; the kinds are mixed, so fewer drops are fewer of each */for(let i=DROPS;i<DROPS+CAVE;i++){const o=i*3,m=((i-DROPS)*.381966)%1;dp[o]=(i*.61803)%1;dp[o+1]=(i*.75488)%1;dp[o+2]=(i*.56984)%1;dv[o]=m<.42?0:m<.84?1:m<.96?2:3;dv[o+1]=(i*.4142)%1;dv[o+2]=(i*.7321)%1;dk[o]=1;dk[o+1]=m<.96?0:1;dk[o+2]=2;}
 const ia=(n:string,a:Float32Array)=>{const k=new T.InstancedBufferAttribute(a,3).setUsage(T.DynamicDrawUsage);dg.setAttribute(n,k);return k;},aAt=ia('at',dp),aWay=ia('way',dv),aLook=ia('look',dk);
 const drops=new T.Mesh(dg,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{foam:{value:water.foam},shade:{value:water.shade},sun:{value:water.sun},tex:{value:lather.texture},me:{value:root.position.clone()},cave:{value:new T.Vector4()},run:{value:new T.Vector4()},shut:{value:-99}},vertexShader:DROP_VERT,fragmentShader:DROP_FRAG}));drops.frustumCulled=false;drops.name='surf-spray';drops.renderOrder=4;root.add(drops);
 // where you come down: the board's own shadow on the water with a soft neon green line round it (owner, Dec 23) that closes as you fall. Only while you fly.
 const mark=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,uniforms:{k:{value:0}},vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 q;uniform float k;/* a rounded board: below 0 inside */float b(vec2 p,float s){p/=s;float l=length(vec2(p.x/.32,p.y));return(l-1.)*l/max(length(vec2(p.x/.1024,p.y)),.001)*s;}void main(){float s=mix(.93,.62,k),d=b(q,s),e=abs(d),line=1.-smoothstep(.008,.03,e),glow=exp(-e*e*170.),in_=1.-smoothstep(-.05,.01,d),sh=(1.-smoothstep(-.10,.05,b(q,.58)))*.30,a=smoothstep(.0,.14,k)*(1.-smoothstep(.97,1.,max(abs(q.x),abs(q.y))));float g=clamp(line*.45+glow*.30+in_*.07,0.,.62);gl_FragColor=vec4(mix(vec3(.01,.13,.24),mix(vec3(.03,1.,.22),vec3(.45,1.,.55),line*.5),g/max(g+sh*(1.-g),.001)),(g+sh*(1.-g))*a);\n#include <colorspace_fragment>\n}'}));mark.visible=false;mark.name='surf-landing';mark.renderOrder=2;root.add(mark);
 /** The leash: only while bean and board are apart. */
 const LEASH=12,leash=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({color:'#23404a',roughness:.6}));{const ix:number[]=[];for(let i=0;i<LEASH;i++)for(let e=0;e<4;e++){const a=i*4+e,b=i*4+(e+1)%4;ix.push(a,b,a+4,b,b+4,a+4);}leash.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array((LEASH+1)*12),3).setUsage(T.DynamicDrawUsage));leash.geometry.setAttribute('normal',new T.BufferAttribute(new Float32Array((LEASH+1)*12).map((_,i)=>i%3===1?1:0),3));leash.geometry.setIndex(ix);leash.frustumCulled=false;leash.visible=false;leash.name='surf-leash';root.add(leash);}
 let sunk=1,rise=.05,gust=2.5,handDue=0,primed=false;const lite=typeof navigator!=='undefined'&&((navigator as Navigator&{deviceMemory?:number}).deviceMemory??8)<4;
 let crowned=false,fellX=1e9,fellZ=0;
 let next=0,due=0,seed=1,big=1;const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
 const w=wavePoint(),n=new T.Vector3(),f=new T.Vector3(),r=new T.Vector3(),up=new T.Vector3(),q=new T.Quaternion(),turn=new T.Quaternion(),AX=new T.Vector3(.3,.2,1).normalize(),AZ=new T.Vector3(0,0,1),AR=new T.Vector3(1,0,0),AY=new T.Vector3(0,1,0),tilt={v:0};
 const spray=(x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number)=>{const i=next;next=(next+1)%DROPS;dp[i*3]=x;dp[i*3+1]=y;dp[i*3+2]=z;dv[i*3]=vx;dv[i*3+1]=vy;dv[i*3+2]=vz;dl[i]=dt0[i]=.45+rnd()*.5;ds[i]=Math.min(size*.6,.022)*big;dk[i*3+1]=0;};
 /** A puff of fine mist: grows, thins, hardly falls. */
 const mist=(x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number,life:number,soft=1/** 1 = only seen beyond you, .9 = everywhere */)=>{spray(x,y,z,vx,vy,vz,size);const i=(next+DROPS-1)%DROPS;ds[i]=size*big;dl[i]=dt0[i]=life;dk[i*3+1]=soft;};
 /** A torn sheet of white water: it stands on the place it was thrown from, shoots out, opens and is gone. */
 const ball=(x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number,life:number)=>{mist(x,y,z,vx,vy,vz,size,life);dk[((next+DROPS-1)%DROPS)*3+1]=.5;};
 const burst=(s:State,count:number,force:number)=>{for(let i=0;i<count;i++)spray(s.pos.x+(rnd()-.5)*.8,s.pos.y+.1,s.pos.z+(rnd()-.5)*1.2,(rnd()-.35)*force,(.5+rnd())*force,(rnd()-.5)*force,.025+rnd()*rnd()*.08);};
 /** The breath of the tunnel as it lets you go: mist and drops shot past you out of the mouth. `k` 0..1 = how long you were in. */
 const spit=(s:State,k:number)=>{const d=s.spec.dir,H=s.spec.H,run=s.v;
  for(let i=0;i<110+60*k;i++){const a=rnd()*6.28,q=(.35+.65*rnd())*H*.42;spray(H*.5+Math.cos(a)*q,H*.48+Math.sin(a)*q*.85,s.pos.z-d*(.6+rnd()*2.6),Math.cos(a)*(1+2*rnd()),Math.sin(a)*1.6+1.5*rnd(),d*(run+1.5+rnd()*(5+4*k)),.007+rnd()*rnd()*.022);}
  for(let i=0;i<9+6*k;i++){const a=rnd()*6.28,q=(.80+.30*rnd())*H*.42;mist(H*.5+Math.cos(a)*q,H*.5+Math.sin(a)*q*.8,s.pos.z-d*(.8+rnd()*2.4),Math.cos(a)*1.1,Math.sin(a)*.7+.5,d*(run+.6+rnd()*(3+2*k)),.22+rnd()*.34,.9+rnd()*.7);}};
 /** While you are in there: a small gust that carries drops and mist past you, out of the mouth. */
 const breathOut=(s:State)=>{const d=s.spec.dir,H=s.spec.H;for(let i=0;i<34;i++){const a=rnd()*6.28,q=(.4+.6*rnd())*H*.36;spray(H*.5+Math.cos(a)*q,H*.48+Math.sin(a)*q*.8,s.pos.z-d*(1.5+rnd()*2.5),Math.cos(a),Math.sin(a)+1.2*rnd(),d*(s.v+3+rnd()*4),.03);}for(let i=0;i<5;i++){const a=rnd()*6.28,q=(.85+.25*rnd())*H*.4;mist(H*.5+Math.cos(a)*q,H*.5+Math.sin(a)*q*.8,s.pos.z-d*(1+rnd()*2),0,.3,d*(s.v+2+rnd()*2),.22+rnd()*.22,1.1);}};
 /** A fan of water thrown off the top or up by a landing. */
 const fan=(s:State,count:number,force:number)=>{for(let i=0;i<count*.6;i++){const u=rnd(),a=(u-.5)*2.6;spray(s.pos.x-s.nose.x*.6+(rnd()-.5)*.3,s.pos.y+.08,s.pos.z-s.nose.z*.6+(rnd()-.5)*.5,-Math.cos(a)*force*(.25+.4*rnd())+s.normal.x*force*.35,force*(.55+.6*rnd()),Math.sin(a)*force*.8+s.spec.dir*s.v*.45,.01+rnd()*rnd()*.045);if(i%3===0)mist(s.pos.x-s.nose.x*.7,s.pos.y+.25,s.pos.z-s.nose.z*.7,-.5-rnd(),force*(.3+.3*rnd()),(rnd()-.5)*force*.9+s.spec.dir*s.v*.45,.22+rnd()*.34,.8);}};
 /** The newest sheet is already open, full of holes: small ones near the lens must not look like cards. */
 const torn=()=>{dl[(next+DROPS-1)%DROPS]*=.66+.12*rnd();};
 /** Water torn off the board as it leaves the lip: sheets that hang off the tail and drops behind them. */
 const tear=(s:State,k:number)=>{const run=s.spec.dir*s.v,c=Math.sqrt(big);for(let i=0;i<22+8*k;i++){const u=i/(22+8*k),e=i%2?-1:1;/* a curtain: the later a drop left the lip, the higher it still flies */ball(s.pos.x-s.nose.x*(1.1-.9*u)+e*.16,s.pos.y-.05-s.nose.y*(1.1-.9*u),s.pos.z-s.nose.z*(1.1-.9*u),e*(.3+.5*rnd())-.3,(1.2+(3.4+2*k)*u)*(.85+.3*rnd()),run*(.5+.45*u),(.09+.11*rnd())*c,.44+.36*u);torn();}for(let i=0;i<40;i++)spray(s.pos.x-s.nose.x*rnd(),s.pos.y,s.pos.z-s.nose.z*rnd(),(rnd()-.6)*2.4,2+(2+2*k)*rnd(),run*(.4+.5*rnd()),.012+rnd()*rnd()*.04);};
 /** The landing: a wing of white water to each side of the board. */
 const wings=(s:State,k:number)=>{const run=s.spec.dir*s.v,c=Math.sqrt(big);r.crossVectors(n.set(s.normal.x,s.normal.y,s.normal.z),f.set(s.nose.x,s.nose.y,s.nose.z));for(let i=0;i<84;i++){const e=i%4<2?1:-1,u=rnd()*1.5-.9,p=1.2+(1.6+k)*rnd(),x=s.pos.x+f.x*u+r.x*e*.26,y=s.pos.y+f.y*u+r.y*e*.26,z=s.pos.z+f.z*u+r.z*e*.26,vx=r.x*e*p+n.x*.8,vy=r.y*e*p+1.3+(1.4+1.3*k)*rnd(),vz=r.z*e*p+run*(.55+.3*rnd());if(i%2===0){ball(x,y,z,vx,vy*.8,vz,(.12+.17*rnd())*c,.6+.35*rnd());torn();}else spray(x,y,z,vx*1.2,vy*1.2,vz,.012+rnd()*rnd()*.04);}};
 return{root,pose,board,wash,/** the foam's picture, for the friends' wash too */lather:lather.texture,burst,spit,fan,tear,wings,spray,
  update(s:State,dt:number,reduced:boolean,own:boolean/** the lens is at the surfer's own head */){
   dt=Math.min(dt,.05);big=Math.pow(Math.max(1,s.spec.H/2.8),.55);/* seen from further away: bigger drops */const dir=s.spec.dir,riding=s.phase==='ride'||s.phase==='popup'||s.phase==='kickout'||s.phase==='lift'||s.phase==='air';
   tilt.v+=((riding?.3:0)-tilt.v)*(1-Math.exp(-dt*6));
   boardFrame(s,tilt.v,q);n.copy(bn);f.copy(bf);
   mark.visible=s.phase==='air'&&s.airU<.98;if(mark.visible){const L=s.landing;mark.position.set(L.x+L.nx*.05,L.y+L.ny*.05,L.z);up.set(L.nx,L.ny,L.nz);r.set(0,0,dir).addScaledVector(up,-L.nz*dir).normalize();mark.quaternion.setFromRotationMatrix(bm.makeBasis(bu.crossVectors(r,up),r,up));mark.scale.setScalar(.95+.7*(big-1));(mark.material as T.ShaderMaterial).uniforms.k.value=s.airU;}
   if(riding)q.multiply(turn.setFromAxisAngle(AZ,pose.lean*.62));
   mount.position.set(s.pos.x,s.pos.y+(s.phase==='sit'||s.phase==='paddle'||s.phase==='duck'?s.foamUp:0),s.pos.z);if(riding||s.phase==='fall')trickFrame(s,q,mount.position,up);else up.set(0,1,0).applyQuaternion(turn.copy(q).invert());mount.quaternion.copy(q);
   // In the water, not on it: a hand's width deeper, the tail deeper than the nose; more when you sit still or lean hard. In the air it lets go.
   {const deep=draught(s);sunk+=(deep-sunk)*(1-Math.exp(-dt*(deep?7:16)));rise+=(noseUp(s,sunk)-rise)*(1-Math.exp(-dt*7));const nose=rise+.05*s.stall*sunk;mount.quaternion.multiply(turn.setFromAxisAngle(AR,-nose));mount.position.addScaledVector(n,-.052*sunk-.02*s.carve*sunk);r.set(0,0,1).applyQuaternion(mount.quaternion);up2.set(0,1,0).applyQuaternion(mount.quaternion);mount.position.addScaledVector(up2,seatBoard(s,mount.position,r,up2,DECK,dt,seat,sea&&deep&&s.t<0&&s.phase!=='duck'?floatSeat(mount.position,r,up2,DECK,s,sea()):0));}
   // In the tunnel the back hand drags in the wall: from where the shoulder is to the real surface.
   mount.updateWorldMatrix(true,true);pose.joints.shoulder[dir>0?0:1].getWorldPosition(shoulder);reachWall(s,shoulder,dt,touch);if(touch.on>0)rigRoot.worldToLocal(local.set(touch.x,touch.y,touch.z));
   pose.sky.copy(up);pose.update(s,dt,dir,rollOf(up),pitchOf(up),reduced,own,touch.on,local,touch.lean);
   if(touch.on>.5&&!reduced){handDue+=dt*(26+50*s.stall+4*s.v);while(handDue>1){handDue--;const p=(1+1.4*rnd())*(1+.7*s.stall);spray(touch.x+touch.nx*.05,touch.y+touch.ny*.05,touch.z+touch.nz*.05,touch.nx*p*.45+(rnd()-.5)*.4,touch.ny*p*.45+.7*rnd()+.4,touch.nz*p*.45+dir*s.v*(.25+.25*rnd()),.016+.02*rnd()*rnd());dl[(next+DROPS-1)%DROPS]*=.55;/* along the wall and soon gone: it must not fly across the head */}}
   // A wipeout: first both go together (foam under the tail, or the nose digs in), then they part: the bean rolls in the foam, the board shoots up on its leash.
   if(s.phase==='fall'){const u=s.pt,v=Math.max(0,u-.4),c=s.cause,tip=(reduced?.4:1)*ease(u/.4)*(c==='foam'?.62:c==='air'?-.5:.3);
    board.quaternion.setFromAxisAngle(AR,tip);rigRoot.quaternion.copy(board.quaternion);board.position.set(0,c==='lip'?-.25*ease(u/.4):.35*Math.max(0,tip),0);rigRoot.position.copy(board.position);
    if(v>0){const k=ease(v/.35),a=reduced?0:-dir*(c==='air'?-1:1)*v*7.5;rigRoot.quaternion.slerp(turn.setFromAxisAngle(AX,a),Math.min(1,v*9));r.set(0,.72,0).applyQuaternion(rigRoot.quaternion);
     rigRoot.position.lerp(up.set(-r.x,mix(.72,.16,ease(v/.5))-r.y+.14*Math.sin(v*9),-r.z),Math.min(1,v*9));
     const fly=Math.min(1,v/.95);board.position.set(-dir*.2*k,.2+(1.1+.5*big)*Math.sin(fly*Math.PI*.86),(1.25+.2*big)*k);board.quaternion.setFromAxisAngle(AR,tip+(reduced?-1:-(tip+4.4)*ease(fly*.9)));}}
   else if(s.phase==='back'){const k=1-ease((s.pt-.35)/.5);rigRoot.position.set(0,-sunkBy(s),0);rigRoot.quaternion.identity();board.position.set(-.5*k,s.below>0?-.16:.02*Math.sin(s.pt*9)*k,.7*k);board.quaternion.setFromAxisAngle(AY,.7*k);}
   else{rigRoot.position.set(0,0,0);rigRoot.quaternion.identity();board.position.set(0,0,0);board.quaternion.identity();}
   leash.visible=s.phase==='fall'&&s.pt>.4||s.phase==='back'&&s.pt<1.2;
   if(leash.visible){mount.updateWorldMatrix(true,true);const a=pose.joints.ankle[dir>0?0:1].getWorldPosition(up),b=r.set(0,DECK,-.8).applyMatrix4(board.matrixWorld),P=leash.geometry.attributes.position as T.BufferAttribute,sag=Math.max(0,1.9-a.distanceTo(b))*.45;let at=0;
    for(let i=0;i<=LEASH;i++){const m=i/LEASH,x=a.x+(b.x-a.x)*m,y=a.y+(b.y-a.y)*m-sag*4*m*(1-m)+.05*Math.sin(m*9+s.pt*7)*(1-Math.abs(2*m-1)),z=a.z+(b.z-a.z)*m;for(let e=0;e<4;e++){const g=e*Math.PI/2;P.setXYZ(at++,x+.016*Math.cos(g),y+.016*Math.sin(g),z+.012*Math.sin(g+.8));}}P.needsUpdate=true;}
   /* white water spreads where you went in, and lies round you when you come up */{const F=s.phase==='fall'&&s.pt>.3,B=s.phase==='back'&&s.below<=0&&s.pt<2.2;wash.patch(s.pos.x,s.pos.y,s.pos.z,F?.7+1.5*ease((s.pt-.3)/.7)*Math.sqrt(big):B?1.5+.5*s.pt:0,F?ease((s.pt-.3)/.15):B?1-ease((s.pt-.3)/1.9):0,s.normal);}
   wash.update(s,dt,mount,touch);
   weed.visible=s.phase==='back'&&s.below<=0&&s.pt<.9;
   if(own!==eyes){eyes=own;for(let i=0;i<parts.length;i++)if(own)shown[i]=parts[i].visible;else parts[i].visible=shown[i];}if(eyes)for(let i=0;i<parts.length;i++)parts[i].visible=false;/* standing up, arms and knees would fill the picture from so near: only the board is drawn; sitting and paddling your hands and legs are there */if(limbs)limbs.visible=!eyes||s.phase==='sit'||s.phase==='paddle'||s.phase==='back'||s.phase==='duck'||s.phase==='kickout'&&s.pt>1;/* a flip turns the board through the lens: not drawn while it is upside down */mount.visible=!eyes||Math.abs(s.air.flip-Math.round(s.air.flip/6.2832)*6.2832)<.35;
   // spray: off the tail, to the outside of the turn, more the harder you turn
   if(riding&&s.phase!=='lift'&&s.phase!=='air'){due+=dt*(4+80*Math.pow(s.carve,1.4)+26*clamp(s.v/s.spec.peelSpeed-.75,0,1)+40*s.slide)*(reduced?.4:1);const side=s.thRate>0?1:-1;
    while(due>1){due--;const p=(1.2+4.6*s.carve*(.4+rnd()*.6))*big;r.crossVectors(n,f);const out=side*dir*(.5+rnd()*.6);
     spray(s.pos.x-f.x*.75+(rnd()-.5)*.16,s.pos.y-f.y*.75+.03,s.pos.z-f.z*.75+(rnd()-.5)*.16,r.x*p*out+n.x*p*.7-f.x*1.6,Math.abs(r.y*p*out)*.4+n.y*p*.55+.5,r.z*p*out-f.z*1.6,.014+rnd()*rnd()*.03*(1+s.carve));if(s.carve>.25&&rnd()<.34)mist(s.pos.x-f.x*.8,s.pos.y-f.y*.8+.1,s.pos.z-f.z*.8,r.x*p*out*.7+n.x*p*.5,n.y*p*.5+.8,r.z*p*out*.7-f.z*1.2,.16+.3*rnd()*s.carve,.55+rnd()*.4,.9);}}
   else if(s.phase==='air'&&s.pt<.4&&!reduced){due+=dt*90*(1-s.pt/.4);while(due>1){due--;spray(s.pos.x-f.x*.7+(rnd()-.5)*.3,s.pos.y-f.y*.7,s.pos.z-f.z*.7+(rnd()-.5)*.3,(rnd()-.5)*1.6,1+rnd()*2,dir*s.v*.7+(rnd()-.5)*1.6,.015+rnd()*rnd()*.045);}}// water running off the board
   else if(s.phase==='paddle'&&s.paddling>.4){due+=dt*16;while(due>1){due--;const sd=rnd()<.5?-1:1;spray(s.pos.x+sd*.4*s.nose.z,s.pos.y+.05,s.pos.z-sd*.4*s.nose.x,(rnd()-.5)*.8,1+rnd(),(rnd()-.5)*.8,.018+rnd()*.03);}}
   else if(s.phase==='fall'){// torn sheets out of the place of the splash, and many small drops
    const u=s.pt,gone=u>.4,behind=s.cause==='foam'&&!gone,b=Math.sqrt(big);due+=dt*(gone?150*(1.3-u):110)*(reduced?.5:1);
    while(due>1){due--;const a=rnd()*6.28,c=Math.cos(a),e=Math.sin(a);
     if(rnd()<(gone?.13:.05)){const R=(gone?.55:.35)*b;ball(s.pos.x+c*R,s.pos.y-.02,s.pos.z+e*R-(behind?dir*.55:0),c*1.5,1.5+rnd()*1.3,e*1.5+(behind?dir*2.5:0),.22+.22*rnd(),.38+.26*rnd());}
     else spray(s.pos.x+c*.6*rnd(),s.pos.y+rnd()*.3,s.pos.z+e*.6*rnd()-(behind?dir*.5:0),c*(1+2.2*rnd()),1.4+rnd()*2.8,e*(1+2.2*rnd())+(behind?dir*2:0),.012+rnd()*rnd()*.03);}
    if(gone&&!crowned){crowned=true;for(let i=0;i<84;i++){const a=i*2.39996,c=Math.cos(a),e=Math.sin(a),p=(1.2+rnd()*2)*b;if(i%6)spray(s.pos.x+c*.4,s.pos.y+.1,s.pos.z+e*.4,c*p,2.4+rnd()*3,e*p,.012+rnd()*rnd()*.035);else ball(s.pos.x+c*.38*b,s.pos.y-.03,s.pos.z+e*.38*b,c*1.7,1.9+rnd()*1.1,e*1.7,.34+.24*rnd(),.5+.2*rnd());}}}
   else if(s.phase==='back'){if(crowned)dl.fill(0);/* another place of the sea now: what flew there stays there */if(s.below>0)crowned=true;else{const up_=crowned;crowned=false;if(up_)for(let i=0;i<46;i++){const a=i*2.39996,c=Math.cos(a),e=Math.sin(a);if(i%8)spray(s.pos.x+c*.25,s.pos.y+.1,s.pos.z+e*.25,c*(.6+1.6*rnd()),1.6+rnd()*2,e*(.6+1.6*rnd()),.012+rnd()*rnd()*.03);else ball(s.pos.x+c*.25,s.pos.y-.03,s.pos.z+e*.25,c*1.1,1.5,e*1.1,.2+.14*rnd(),.45);}
    if(s.pt<.9){due+=dt*24;while(due>1){due--;const a=rnd()*6.28;spray(s.pos.x+(rnd()-.5)*.4,s.pos.y+.9,s.pos.z+(rnd()-.5)*.4,Math.cos(a)*1.6,1.3,Math.sin(a)*1.6,.02);}}}}
   // the foam behind you: it spits past before it takes you
   if(s.foamNear>.05&&s.phase==='ride'){due+=dt*70*s.foamNear;while(due>1){due--;const a=rnd()*6.28,q=.5+rnd()*.9;spray(s.pos.x+.7+Math.cos(a)*q,s.pos.y+.6+Math.sin(a)*q*.8,s.pos.z-dir*(1.1+rnd()),(rnd()-.5)*1.4,(rnd()-.2)*1.6,dir*(5+rnd()*5),.02+rnd()*rnd()*.07);}}
   /* the white water is carried along with you */const gx=s.phase==='fall'&&fellX<1e8?s.pos.x-fellX:0,gz=s.phase==='fall'&&fellX<1e8?s.pos.z-fellZ:0;fellX=s.phase==='fall'?s.pos.x:1e9;fellZ=s.pos.z;
   for(let i=0;i<DROPS;i++){const o=i*3;if(dl[i]>0&&(gx||gz)){const c=dk[o+1]===.5?1:.75;dp[o]+=gx*c;dp[o+2]+=gz*c;}if(dl[i]<=0){dk[o]=0;continue;}dl[i]-=dt;const soft=dk[o+1]>.4,slow=soft?1-dt*1.1:1-dt*.25;dv[o]*=slow;dv[o+2]*=slow;dv[o+1]-=(dk[o+1]===.5?3.4:soft?.9:8.6)*dt;dp[o]+=dv[o]*dt;dp[o+1]+=dv[o+1]*dt;dp[o+2]+=dv[o+2]*dt;const left=Math.max(0,dl[i]/dt0[i]);dk[o+2]=left;dk[o]=dl[i]<=0?0:dk[o+1]===.5?ds[i]*(1-Math.pow(1-Math.min(1,(1-left)*2.2),2))*(.85+.4*(1-left)):soft?ds[i]*(1.9-.9*left):ds[i];}
   // the tunnel drips: only its uniforms move
   {const U=drops.material.uniforms;(U.me.value as T.Vector3).set(s.pos.x,s.pos.y,s.pos.z);const c=U.cave.value as T.Vector4,g=U.run.value as T.Vector4,want=clamp(s.tube*1.2,0,1)*(s.phase==='ride'||s.phase==='popup'?1:0),span=s.spec.H*3.6;c.x+=(want-c.x)*(1-Math.exp(-dt*3));c.y=s.spec.H;c.z=s.pos.z;c.w=s.D;g.x=(g.x+dt)%900;g.y=(g.y+dt*s.v*.8)%span;g.z=dir;g.w=s.v*.8;{const h=s.spec.hollow??1;U.shut.value=-(.5+(s.spec.tunnelLen+.85)*h);}dg.instanceCount=c.x<.02?DROPS:DROPS+Math.round(CAVE*(reduced?.3:lite?.5:1));
    if(c.x>.8&&!reduced&&(gust-=dt)<0){gust=2.6+rnd()*3;breathOut(s);}}
   {let live=(drops.material.uniforms.cave.value as T.Vector4).x>.02;for(let i=0;i<DROPS&&!live;i++)live=dl[i]>0;drops.visible=live;}/* nothing in the air: no draw */
   if(primed){for(const a of [aAt,aWay,aLook]){a.clearUpdateRanges();a.addUpdateRange(0,DROPS*3);}}primed=true;
   aAt.needsUpdate=aWay.needsUpdate=aLook.needsUpdate=true;
  },
  /** Another time of day: `glow` = how much the board keeps of its own colours. */
  relight(w:Water,glow:number){const u=drops.material.uniforms;(u.foam.value as T.Color).copy(w.foam);(u.shade.value as T.Color).copy(w.shade);(u.sun.value as T.Color).copy(w.sun);board.material.emissiveIntensity=.24*glow;wash.relight(w,glow===1?'#0b3a4c':glow<.6?'#07142c':'#2b2a52');},
  dispose(){root.removeFromParent();wash.dispose();lather.dispose();for(const o of [board,drops,mark,weed,leash]){o.geometry.dispose();const k=o.material as T.Material&{map?:T.Texture};k.map?.dispose();k.dispose();}},
 };
}
