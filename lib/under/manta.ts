/**
 * The manta you see: a smooth, flat glider with soft wings and a football's panels on its back; you lie on it behind a low glass. Two draws, made
 * here from shapes.ts, nothing to download. The wings are one sheet each that the vertex shader bends: rolled up it is a scroll on your back,
 * open it beats slowly, fast it lies flat. Its numbers are the swimmer's own (swim.ts, `wing`). Nose = +z, your body = the middle.
 */
import * as T from 'three';
import {Shape,rgb,whole,type V3} from './shapes';
import {FINISH,WATER_GLSL,glColor,type WaterUniforms} from './water';
import {ICO} from './sub';
import {MANTA,type SwimState} from './swim';
const CREAM=rgb('#fff6e2'),NAVY=rgb('#16314f'),PALE=rgb('#d9eef0'),W0=.44,SPAN=1.72,BACK=1,JET=2,LIGHT=3;
/** From the middle (0) to the wing tip (1): front edge, back edge, half the thickness. */
const front=(s:number)=>1.02-1.42*Math.pow(s,1.55)+.10*Math.sin(Math.PI*Math.min(1,s*2.2)),rear=(s:number)=>-1.02+.60*Math.pow(s,.75)+.10*Math.sin(Math.PI*s),thick=(s:number)=>.035+.27*Math.pow(Math.max(0,1-s*1.25),1.7);
function body(){const s=new Shape(),mark=(from:number,k:number)=>{for(let i=from;i<s.n;i++)s.p[i*3+2]=k;};
 // back and belly, wing tip to wing tip; the panels are painted by the shader
 for(const e of [1,-1]){const b=s.n;s.sheet(34,12,(u,v)=>{const x=(u*2-1),a=Math.abs(x),q=Math.pow(a,.92),z=rear(q)+(front(q)-rear(q))*v,h=thick(q)*Math.pow(Math.max(0,Math.sin(Math.PI*Math.pow(v,.72))),.62);return[x*SPAN,e*h*(e<0?.62:1),z];},e>0?{c:CREAM,tip:[0,0]}:{c:PALE,ao:[.8,.95]});mark(b,e>0?BACK:0);}
 // a soft edge in your colour all the way round the front
 for(const e of [-1,1]){const p:V3[]=[],r:number[]=[];for(let i=0;i<=12;i++){const q=i/12;p.push([e*q*SPAN,0,front(Math.pow(q,.92))-.015]);r.push(.052*(1-.72*q));}s.tube(p,r,5,{slot:1});}
 // the two horns that steer the water into its mouth
 for(const e of [-1,1])s.tube([[e*.30,.0,.92],[e*.35,-.01,1.10],[e*.32,-.03,1.26],[e*.24,-.04,1.35]],[.085,.08,.06,.028],7,{slot:1,tip:[0,.3]},{flat:.55,ball:true});
 // where the water goes out, and a long tail
 for(const e of [-1,1]){const c=new Shape();c.lathe([0,0,0],[[.075,.22],[.115,.10],[.125,-.10],[.095,-.13],[.02,-.05]],10,{c:NAVY,tip:[0,.15]});const b=s.n;s.add(c,[e*.30,.02,-.98],0,1,Math.PI/2);mark(b,JET);}
 s.tube([[0,.02,-.90],[0,.03,-1.35],[0,.05,-1.80],[0,.10,-2.25]],[.075,.05,.032,.012],6,{c:NAVY,tip:[0,.2]});{const b=s.n;for(const e of [-1,1])s.sheet(3,3,(u,v)=>[e*.018*Math.sin(Math.PI*u),.08+.30*v,-.98-.22*v-.34*u*(1-.55*v)],{slot:1});s.weld(b);}
 // handles, and two small lights in front
 for(const e of [-1,1]){s.tube([[e*.40,.16,.66],[e*.42,.27,.76],[e*.34,.31,.82]],[.03,.03,.034],5,{c:NAVY},{ball:true});const b=s.n;s.blob([e*.155,.02,1.02],[.055,.045,.04],{c:CREAM},{seg:7,rings:4});mark(b,LIGHT);}
 return s;}
/** A low bent glass in front of your face, open at the back. */
function glass(){const s=new Shape();s.sheet(12,6,(u,v)=>{const a=(u-.5)*2.3,l=.12+.88*v,r=.60*Math.sqrt(l);return[Math.sin(a)*r,.10+.66*Math.pow(l,.85)*Math.cos(a*.72),1.16-.62*l-.20*(1-Math.cos(a))];},{c:CREAM,tip:[0,1]});return s;}
/** Where the water leaves (local). */
export const MANTA_JETS:readonly V3[]=[[-.30,.02,-1.15],[.30,.02,-1.15]];
const DROP=-.40,soft=(x:number)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export const createManta=(U:WaterUniforms,o:{colour:string})=>whole(mantaSteps(U,o));
/** In steps, as everything that is made while you are on the island. */
export function* mantaSteps(U:WaterUniforms,o:{colour:string}){
 const uni={...U,uCurl:{value:5},uBeat:{value:0},uPh:{value:0},uTurn:{value:0},uBack:{value:0},uLit:{value:0},uIn:{value:0},uClub:{value:new T.Color(o.colour)}},V=ICO.map(v=>{const l=Math.hypot(...v);return`vec3(${v.map(x=>(x/l).toFixed(4)).join(',')})`;});
 const VERT=/* glsl */`attribute vec3 color,aP;attribute vec4 aM;uniform float uCurl,uBeat,uPh,uTurn,uBack;varying vec3 vP,vN,vC,vL;varying vec4 vS;
void main(){vec3 p=position,n=normal;vL=p;float e=sign(p.x),t=abs(p.x)-${W0.toFixed(2)};
 if(t>0.){p.z-=uBack*t*t;float c=uCurl+uBeat*sin(uPh-t*1.5)+e*uTurn;c=abs(c)<.002?.002:c;float a=c*t,s=sin(a),k=cos(a);p.x=e*(${W0.toFixed(2)}+s/c-s*position.y);p.y=(1.-k)/c+k*position.y;n=vec3(n.x*k-e*n.y*s,e*n.x*s+n.y*k,n.z);}
 vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;vC=color;vS=vec4(aM.xyz,aP.z);gl_Position=projectionMatrix*viewMatrix*w;}`;
 const solid=new T.ShaderMaterial({uniforms:uni,side:T.DoubleSide,vertexShader:VERT,fragmentShader:WATER_GLSL(0)+/* glsl */`uniform vec3 uClub;uniform float uLit;varying vec3 vP,vN,vC,vL;varying vec4 vS;
void main(){vec3 n=normalize(vN),v=normalize(uCam-vP);if(dot(n,v)<0.)n=-n;vec3 c=vS.x>.75?uClub:vC;float k=vS.w;
 if(k>.5&&k<1.5){vec3 l=normalize(vec3(vL.x*.92,.62,vL.z*.98+.04));l=vec3(l.x,l.y*.9320-l.z*.3624,l.z*.9320+l.y*.3624);float a=0.,b=0.;${V.map(v=>`{float d=abs(dot(l,${v}));if(d>a){b=a;a=d;}else if(d>b)b=d;}`).join('')}
  float w=fwidth(a)*.8,p=smoothstep(.935-w,.935+w,a),e=fwidth(a-b)*.9,seam=1.-smoothstep(.010-e*.5,.010+e+.004,a-b);c=mix(mix(c,${glColor('#9fb0b8')},seam*(1.-p)),${glColor('#16314f')},p);}
 float ao=vS.z*(.80+.20*n.y);vec3 o=lightUp(c,n,vP,ao);float sun=exp(vP.y*.045);
 o+=.5*(vec3(1.,.97,.9)*pow(max(0.,dot(n,normalize(v+uSunDir))),46.)*.9*sun+uUp*pow(1.-max(0.,dot(n,v)),3.)*.5*(.5+.5*n.y));
 if(k>1.5&&k<2.5)o+=vec3(.25,.85,.95)*uLit*smoothstep(-1.02,-1.10,vL.z);if(k>2.5)o=mix(o,vec3(1.3,1.2,.9),.75);
 gl_FragColor=vec4(inWater(o,vP),1.);${FINISH}}`});
 const clear=new T.ShaderMaterial({uniforms:uni,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,vertexShader:VERT,fragmentShader:WATER_GLSL(0)+/* glsl */`uniform float uIn;varying vec3 vP,vN,vC,vL;varying vec4 vS;
void main(){if(uIn>.5)discard;vec3 n=normalize(vN),v=normalize(uCam-vP);float f=abs(dot(n,v)),e=pow(1.-f,2.2),rim=smoothstep(.90,.95,vS.y),hl=smoothstep(.03,.0,abs(vL.x+.22-vL.y*.25))*smoothstep(.2,.35,vS.y)*smoothstep(.85,.7,vS.y);
 vec3 t=sqrt(max(uUp*1.1+.08,0.));float a=.08+.46*e;a=mix(a,.85,rim);gl_FragColor=vec4(t*a*1.2+vec3(.95,1.,1.)*(hl*.35+rim*.2),a);}`});
 yield;const skin=body();yield;const skinG=yield* skin.steps();yield;const paneG=yield* glass().steps();yield;
 const root=new T.Group(),a=new T.Mesh(skinG,solid),b=new T.Mesh(paneG,clear);root.name='manta';root.rotation.order='YXZ';a.name='under-manta';b.name='under-manta-glass';b.renderOrder=13;for(const m of [a,b])m.geometry.boundingSphere=new T.Sphere(new T.Vector3(0,0,-.3),2.3);root.add(a,b);a.visible=b.visible=false;let ph=0,beat=.3,turn=0,back=0,stroke=9,was=0;const jets=MANTA_JETS.map(()=>new T.Vector3()),tips=[-1,1].map(()=>new T.Vector3()),down=new T.Vector3();
 return{root,uniforms:uni,/** Where the water leaves (world). */jets,/** The wing tips (world): two thin strings in a boost. */tips,
  /** `lie` = the diver on it: his place and turn. It comes out of the pack on his back, slips under him, and the wings roll out. */
  frame(s:SwimState,lie:T.Object3D,dt:number,reduced:boolean){const k=s.wing,small=1-(s.size??1);a.visible=k>.02;b.visible=k>.6;if(!a.visible)return;const grow=soft(k/.5),out=soft((k-.30)/.70);
   beat+=((reduced?.05:.34*(1-Math.min(1,s.speed/(MANTA.top*1.15)))+.05)*(1-.7*s.boost)-beat)*(1-Math.exp(-dt*3));ph=(ph+dt*(1.5+2.6*s.effort*(1-Math.min(1,s.speed/(MANTA.top*1.23)))))%6.283185;turn+=(s.yawV*.16-turn)*(1-Math.exp(-dt*5));
   /* a boost: up with both wings, down once hard, then they lie swept back */if(s.surge>.12&&was<=.12)stroke=0;was=s.surge;stroke+=dt/.62;const one=reduced||stroke>1?0:(stroke<.36?Math.sin(stroke/.36*1.571):Math.cos((stroke-.36)/.64*4.712)*(1-(stroke-.36)/.64*.8));back+=((.42+.20*(reduced?0:1))*s.boost-back)*(1-Math.exp(-dt*6));uni.uBack.value=back*out;uni.uCurl.value=5.4*(1-out)+.05-.10*s.boost+(.62*one+small*.9)*out;uni.uBeat.value=beat*out;uni.uPh.value=ph;uni.uTurn.value=turn*out;uni.uLit.value=s.boost;
   /* smaller in the sea cave, and its wings a little up */const z=1-small*grow;root.quaternion.copy(lie.quaternion);{const k=.14+.86*grow,q=reduced?0:s.surge;root.scale.set(k*z*(1-.08*q),k*z,k*z*(1+(.15-.33*(1-z))*q));}down.set(0,.30+(DROP-.30)*soft(k/.62),-.12*(1-grow)).multiplyScalar(z).applyQuaternion(root.quaternion);root.position.copy(lie.position).add(down);b.scale.setScalar(Math.max(.01,soft((k-.6)/.4)));root.updateMatrixWorld();jets.forEach((v,i)=>root.localToWorld(v.set(...MANTA_JETS[i])));tips.forEach((v,i)=>{const e=i?1:-1,t=SPAN-W0;let c=uni.uCurl.value+uni.uBeat.value*Math.sin(ph-t*1.5)+e*uni.uTurn.value;if(Math.abs(c)<.002)c=.002;root.localToWorld(v.set(e*(W0+Math.sin(c*t)/c),(1-Math.cos(c*t))/c,-.42-uni.uBack.value*t*t));});},
  dispose(){a.geometry.dispose();b.geometry.dispose();solid.dispose();clear.dispose();}};}
export type Manta=ReturnType<typeof createManta>;
