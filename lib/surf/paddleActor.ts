/**
 * PADDLE-OUT (Dec 24 2026): the player on the island's side of the way into the ride and back: their own figure (whatever they wear), the
 * same board they ride, the splash and the wake. Poses go through the ride's own solver (ridePose.ts), so hands and feet mean the same on
 * both sides; from the landing on the figure copies the ride's surfer joint by joint, so nothing changes when one picture turns into the
 * other. Three draws (board, water, drops), only while it plays. Every joint is put back as it was: `restore()`.
 */
import * as T from 'three';
import {comicKeepTargetAlpha} from '../graphics/comicLook';
import {createSurferPose,DECK,type Hands} from './ridePose';
import {SEAM,ease,part} from './islandSeam';
import {dip,nod,type Root} from './paddleOut';
type Joints=ReturnType<typeof createSurferPose>['joints'];
const mix=(a:number,b:number,k:number)=>a+(b-a)*k,ANKLE=.085,CALM={phase:'sit',normal:{x:0,y:1,z:0},th:0,thRate:0,D:9,airs:0,pt:9,joy:0} as unknown as Parameters<ReturnType<typeof createSurferPose>['update']>[0];
/** The board beside the body: place, turn (Euler XYZ), size. In the backpack, over the shoulder, under the arm, held out in front, on the water. */
type Hold=readonly [number,number,number,number,number,number,number];
const PACK:Hold=[.02,1.18,-.3,-1.57,0,0,.1],HIGH:Hold=[.36,1.62,-.12,-1.15,.1,.5,.86],ARM:Hold=[.43,1.0,.1,-.1,-.05,1.42,1],FRONT:Hold=[0,1.02,.5,-.42,0,0,1],FLAT:Hold=[0,0,0,0,0,0,1];
const DROPS=110;
/** Drops thrown up by the belly, one draw, moved in the vertex shader. */
function dropsMesh(clock:{value:number}){const P:number[]=[],V:number[]=[],I:number[]=[];let q=17;const r=()=>{q=q*16807%2147483647;return q/2147483647;};
 for(let i=0;i<DROPS;i++){const a=r()*6.283,out=.25+r()*.45,s=.012+.034*r()*r(),v=.5+1.7*r(),up=1.3+2.7*r(),n=P.length/3;for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(x*s,y*s,0);V.push(Math.sin(a)*out,Math.cos(a)*out*1.5,v*(.5+.5*Math.abs(Math.sin(a))),up);}I.push(n,n+1,n+2,n,n+2,n+3);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(new Float32Array(P.length).map((_,i)=>i%3===1?1:0),3));g.setAttribute('uv',new T.Float32BufferAttribute(P.flatMap((_,i)=>i%3===2?[]:[Math.sign(P[i])*.5+.5]),2));g.setAttribute('aFly',new T.Float32BufferAttribute(V,4));g.setIndex(I);
 const m=comicKeepTargetAlpha(new T.MeshLambertMaterial({color:'#ffffff',emissive:'#ffffff',emissiveIntensity:.25,transparent:true,depthWrite:false}));
 m.onBeforeCompile=s=>{s.uniforms.uWet=clock;s.vertexShader='uniform float uWet;attribute vec4 aFly;varying vec2 vQ;\n'+s.vertexShader.replace('#include <project_vertex>',`vQ=uv*2.-1.;float t=max(uWet,0.);vec2 d=normalize(aFly.xy);vec3 c=vec3(aFly.x+d.x*aFly.z*t,.05+aFly.w*t-4.9*t*t,aFly.y+d.y*aFly.z*t);
  vec4 mvPosition=modelViewMatrix*vec4(c,1.);mvPosition.xy+=position.xy*(uWet>0.&&c.y>-.05?1.+.2*t:0.);gl_Position=projectionMatrix*mvPosition;`);
  s.fragmentShader='varying vec2 vQ;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n if(dot(vQ,vQ)>1.)discard;');};
 m.customProgramCacheKey=()=>'surf-out-drops';const o=new T.Mesh(g,m);o.frustumCulled=false;o.renderOrder=4;return o;}
/** Foam where you went in, and the wake behind the board: one flat sheet that lies on the water. */
function foamMesh(u:{wet:{value:number};go:{value:number};at:{value:T.Vector4}}){const g=new T.PlaneGeometry(9,12);g.rotateX(-Math.PI/2);
 const m=comicKeepTargetAlpha(new T.MeshLambertMaterial({color:'#ffffff',transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}));
 m.onBeforeCompile=s=>{s.uniforms.uWet=u.wet;s.uniforms.uGo=u.go;s.uniforms.uIn=u.at;s.vertexShader='varying vec2 vP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vP=position.xz;');
  s.fragmentShader=`varying vec2 vP;uniform float uWet,uGo;uniform vec4 uIn;
float oh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float on(vec2 p){vec2 i=floor(p),q=fract(p);q*=q*(3.-2.*q);return mix(mix(oh(i),oh(i+vec2(1,0)),q.x),mix(oh(i+vec2(0,1)),oh(i+vec2(1,1)),q.x),q.y);}
`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 {vec2 w=vP-uIn.xy;float t=max(uWet,0.),R=.75+2.3*(1.-exp(-1.6*t)),l=length(w*vec2(1.,.72)),n=on(w*3.1+7.)*.6+on(w*7.3)*.4,web=smoothstep(.10,.34,abs(on(w*2.2+t*.12)-.5)*2.);
  float ring=smoothstep(.5+.28*t,.0,abs(l-R))*exp(-1.5*t),bed=smoothstep(R,R*.35,l)*exp(-2.1*t);float a=step(0.,uWet)*(ring*(.45+.75*n)+bed*(1.-.75*web*min(1.,t*2.5)));
  /* the wake: two soft arms and churned water behind the tail; +z is the nose */float b=max(0.,-vP.y-.55),wide=.16+.27*b,arm=smoothstep(.16+.05*b,.0,abs(abs(vP.x)-wide)),fade=exp(-.42*b)*smoothstep(0.,.35,b);a+=uGo*fade*(arm*(.30+.45*n)+.40*smoothstep(wide,.0,abs(vP.x))*smoothstep(.42,.75,n));
  /* the hands: small rings each side */for(int i=0;i<2;i++){float sd=i==0?-1.:1.,p=fract(uIn.z+(i==0?0.:.5)),rr=length(vP-vec2(sd*.50,.1-.9*p));a+=uGo*.5*smoothstep(.07,.0,abs(rr-.08-.42*p))*(1.-p)*(1.-p);}
  a*=smoothstep(4.5,3.4,max(abs(vP.x),abs(vP.y)*.75));if(a<.01)discard;diffuseColor.a*=min(a,.92);}`);};
 m.customProgramCacheKey=()=>'surf-out-foam';const o=new T.Mesh(g,m);o.frustumCulled=false;o.renderOrder=3;return o;}

export function createPaddleActor(body:T.Object3D,scene:T.Object3D,rideBoard:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>){
 const orders=new Map<T.Object3D,T.EulerOrder>();body.traverse(o=>{orders.set(o,o.rotation.order);});
 const pose=createSurferPose(body),J=pose.joints,flat=(j:Joints)=>[j.pelvis,j.torso,j.lumbar,j.chest,j.head,...j.hip,...j.knee,...j.ankle,...j.shoulder,...j.elbow,...j.hand],mine=flat(J);for(const o of mine)o.rotation.reorder(orders.get(o)!);/* the island's own walk goes on until `begin` */
 const group=new T.Group(),mat=rideBoard.material.clone(),board=new T.Mesh(rideBoard.geometry,mat),u={wet:{value:-1},go:{value:0},at:{value:new T.Vector4()}},drops=dropsMesh(u.wet),foam=foamMesh(u);
 group.name='surf-out';board.castShadow=true;group.add(board,foam,drops);group.visible=false;scene.add(group);
 const spot=(o:T.Object3D)=>({p:new T.Vector3(),q:new T.Quaternion(),s:new T.Vector3(),o}),kept=mine.map(spot),from=mine.map(spot),place={p:new T.Vector3(),q:new T.Quaternion(),v:true};let on=false,stride=0,settle=0,had=0,splashX=0,splashZ=0;
 const M=new T.Matrix4(),B=new T.Matrix4(),L=new T.Matrix4(),e=new T.Euler(),q=new T.Quaternion(),q2=new T.Quaternion(),v=new T.Vector3(),s1=new T.Vector3(),bp=new T.Vector3(),bq=new T.Quaternion(),bs=new T.Vector3(1,1,1),X=new T.Vector3(1,0,0);
 const h:[number,number,number,number,number,number,number]=[...PACK];let held=PACK as Hold;
 const hold=(a:Hold,b:Hold,k:number)=>{for(let i=0;i<7;i++)h[i]=mix(a[i],b[i],k);held=h;};
 /** Running or walking: feet by the way gone, so they do not slide. `free` = the arm without the board. */
 const legs=(H:Hands,gone:number,speed:number,lean:number)=>{const a=Math.min(1,speed/1.6),fast=Math.min(1,speed/5),len=mix(1.15,2.1,fast),p=gone/len*2*Math.PI,reach=mix(.2,.43,fast)*a;stride=p;
  H.body(0,mix(.86,.80,fast*a)+.035*a*Math.abs(Math.sin(p)),0,.02,0,lean+.2*fast*a,0,.06);
  for(let i=0;i<2;i++){const f=p+i*Math.PI,up=Math.max(0,-Math.sin(f));H.foot(i,i?.11:-.11,ANKLE+a*mix(.12,.34,fast)*up,reach*Math.cos(f)-.05*fast,0,a*(Math.cos(f)<-.2?.7*fast:Math.cos(f)>.5?-.2:0)+.5*up*fast*a);}
  H.hand(0,-.34,mix(.84,1.0,fast*a),.04-.34*a*Math.cos(p+Math.PI)*-1);H.head(-.05,0,0);};
 const carry=(H:Hands)=>H.hand(1,.47,.74,.12);
 const fill=(r:Root,back:boolean)=>(H:Hands)=>{switch(r.part){
  case'take':{const u=r.u,up=ease(u/.45),down=ease((u-.42)/.5);legs(H,r.gone,r.speed,.04+.12*Math.sin(Math.PI*u));/* the hand goes over the shoulder to the backpack, pulls the board out and tucks it under the arm */
   H.hand(1,mix(mix(.3,.22,up),.47,down),mix(mix(.85,1.52,up),.74,down)+.22*Math.sin(Math.PI*Math.min(1,down)),mix(mix(.05,-.24,up),.12,down));H.head(-.05,.45*Math.sin(Math.PI*Math.min(1,u*1.15)),0);
   if(u<.3)hold(PACK,PACK,0);else if(u<.6)hold(PACK,HIGH,ease((u-.3)/.3));else hold(HIGH,ARM,ease((u-.6)/.4));return 16;}
  case'run':legs(H,r.gone,r.speed,.06);carry(H);{const k=ease(part(r.u,[.74,1]));hold(ARM,FRONT,k);if(k>0){H.hand(1,mix(.47,.3,k),mix(.74,1.0,k),mix(.12,.42,k));H.hand(0,mix(-.34,-.3,k),mix(.95,1.0,k),mix(.1,.42,k));}}return 24;
  case'leap':{const u=r.u,k=ease(u),l=ease(u*1.25);H.body(0,mix(.86,DECK+.27,k),mix(0,-.3,k),mix(.15,1.32,l),0,.25*(1-k),0,-.12);H.foot(0,-.12,mix(ANKLE,DECK+.12,k)+.42*Math.sin(Math.PI*Math.min(1,u*1.05)),mix(-.38,-1.08,l),0,1.15);H.foot(1,.12,mix(ANKLE+.2,DECK+.12,k)+.3*Math.sin(Math.PI*Math.min(1,u*1.05)),mix(-.2,-1.06,l),0,1.2);
   hold(FRONT,FLAT,ease(u*1.1));for(let i=0;i<2;i++)H.hand(i,(i?1:-1)*.29,h[1]+DECK+.02,h[2]+.12);H.head(-.65,0,0);return 26;}
  case'water':H.lying(back?.9:Math.min(1,Math.max(0,r.wet*2.2-.3)),0);hold(FLAT,FLAT,0);return 14;
  case'turn':H.lying(.35+.6*ease(r.u),0);hold(FLAT,FLAT,0);return 9;
  case'swim':H.lying(1,0);hold(FLAT,FLAT,0);return 12;
  case'climb':{/* hands on the ramp, a knee under, up, the board comes along under the arm */const u=r.u,k=ease(u*1.05);H.body(0,mix(DECK+.27,.84,k),mix(-.3,0,k),mix(1.3,.05,k),0,.55*Math.sin(Math.PI*u)+.1,0,.1);H.foot(0,-.12,mix(DECK+.12,ANKLE,ease(u*1.5)),mix(-1.05,.2,ease(u*1.35)),0,.9*(1-ease(u*1.35)));H.foot(1,.12,mix(DECK+.12,ANKLE,ease(u*1.1))+.16*Math.sin(Math.PI*u),mix(-1.05,-.2,ease(u*1.1)),0,1.0*(1-k));
   hold(FLAT,ARM,ease((u-.18)/.82));H.hand(0,-.3,mix(.1,.9,k),mix(.5,.15,k));H.hand(1,mix(.29,.47,k),mix(.1,.74,k),mix(.4,.12,k));H.head(-.5*(1-k),0,0);return 18;}
  case'walk':{legs(H,r.gone,r.speed,.05);const k=r.u;if(k<.55){carry(H);hold(ARM,ARM,0);}else{const up=ease((k-.55)/.22),down=ease((k-.8)/.2);if(k<.78)hold(ARM,HIGH,up);else hold(HIGH,PACK,ease((k-.78)/.16));H.hand(1,mix(mix(.47,.22,up),.3,down),mix(mix(.74,1.5,up),.86,down),mix(mix(.12,-.22,up),.05,down));}return 20;}
 }};
 const joints=(from:Joints,k:number)=>{const F=flat(from);for(let i=0;i<mine.length;i++){if(k>=1){mine[i].position.copy(F[i].position);mine[i].quaternion.copy(F[i].quaternion);}else{mine[i].position.lerp(F[i].position,k);mine[i].quaternion.slerp(F[i].quaternion,k);}}};
 return{group,joints:J,/** what makes its programs ahead */show(o:boolean){group.visible=o;},
  begin(ride?:Joints/* in the ride's pose, not the one on the deck */){on=true;had=0;settle=0;for(const k of kept){k.p.copy(k.o.position);k.q.copy(k.o.quaternion);k.s.copy(k.o.scale);k.o.rotation.reorder('XYZ');}if(ride)joints(ride,1);for(const k of from){k.p.copy(k.o.position);k.q.copy(k.o.quaternion);}place.p.copy(body.position);place.q.copy(body.quaternion);place.v=body.visible;group.visible=true;u.wet.value=-1;u.go.value=0;},
  /**
   * One picture. `ride`: from the landing on, the ride's surfer and where it lies in the island (a matrix from its mount to the island); it
   * takes over within a third of a second, `k` 0..1.
   */
  update(r:Root,dt:number,back:boolean,ride?:{joints:Joints;mount:T.Matrix4;k:number;paddling:number}){if(!on)return;
   settle+=dt;pose.update(CALM,dt,1,0,0,false,false,0,undefined,0,fill(r,back));
   if(had<1){/* from however they stood */had=Math.min(1,had+dt/.22);const k=ease(had);for(const o of from){o.o.position.lerpVectors(o.p,v.copy(o.o.position),k);q.copy(o.o.quaternion);o.o.quaternion.copy(o.q).slerp(q,k);}}
   const wet=r.wet;bp.set(r.x,r.y,r.z);bq.setFromEuler(e.set(0,r.yaw,0));if(r.part==='leap')bq.multiply(q.setFromAxisAngle(X,.16*Math.sin(Math.PI*r.u)));
   if(ride&&ride.k>0){ride.mount.decompose(v,q,s1);bp.lerp(v,ride.k);bq.slerp(q,ride.k);joints(ride.joints,ride.k);}
   if(r.part==='water'){bp.y+=dip(wet);bq.multiply(q2.setFromAxisAngle(X,-nod(wet)));}
   const floating=back&&(r.part==='turn'||r.part==='swim');if(floating)bp.y+=.02;
   body.position.copy(bp);body.quaternion.copy(bq);body.visible=true;body.updateMatrixWorld(true);M.compose(bp,bq,bs);
   L.compose(v.set(held[0],held[1],held[2]),q.setFromEuler(e.set(held[3],held[4],held[5],'XYZ')),s1.setScalar(held[6]));B.multiplyMatrices(M,L);B.decompose(board.position,board.quaternion,board.scale);board.visible=held[6]>.14;
   // the water: the sheet goes with the board, the splash stays on its place
   if(wet>0&&u.wet.value<=0){splashX=bp.x;splashZ=bp.z;drops.position.set(bp.x,SEAM.sea,bp.z);drops.quaternion.setFromEuler(e.set(0,r.yaw,0));}u.wet.value=wet>0?wet:-1;drops.visible=wet<1.2;
   e.setFromQuaternion(bq,'YXZ');const yaw=e.y,c=Math.cos(yaw),s=Math.sin(yaw),dx=splashX-bp.x,dz=splashZ-bp.z;foam.visible=drops.visible||wet>0||floating;foam.position.set(bp.x,SEAM.sea+.02,bp.z);foam.rotation.set(0,yaw,0);const want=wet>0?Math.min(1,wet*1.4)*(ride?.paddling??1):floating?ease(settle*2.5):0;u.go.value+=(want-u.go.value)*(1-Math.exp(-dt*6));u.at.value.set(dx*c-dz*s,dx*s+dz*c,(u.at.value.z+dt*.98)%1,0);group.updateMatrixWorld(true);},
  /** A lens in your own head ("Your eyes") sees no inside of it: body and board only from a step away. */near(c:{x:number;y:number;z:number}){if(on&&Math.hypot(c.x-body.position.x,c.y-body.position.y-1.55,c.z-body.position.z)<.72)body.visible=board.visible=false;},
  /** Everything as it was before `begin`; `keep` = they stay visible where they stood. */
  restore(){if(!on)return;on=false;for(const k of kept){k.o.position.copy(k.p);k.o.rotation.reorder(orders.get(k.o)!);k.o.quaternion.copy(k.q);k.o.scale.copy(k.s);}body.position.copy(place.p);body.quaternion.copy(place.q);body.visible=place.v;body.updateMatrixWorld(true);group.visible=false;},
  dispose(){this.restore();group.removeFromParent();mat.dispose();for(const m of [foam,drops]){m.geometry.dispose();(m.material as T.Material).dispose();}},
 };
}
export type PaddleActor=ReturnType<typeof createPaddleActor>;
