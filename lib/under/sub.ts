/**
 * The little submarine you see: a round football with a glass dome, your own player inside, fins, a screw, one lamp. Two draws: everything
 * solid, and everything clear (the dome and the lamp's beam). Made here from shapes.ts, nothing to download; loaded with the diver.
 * Nose = +z. Local metres round the middle of the hull.
 */
import * as T from 'three';
import {Shape,rgb,type Paint,type V3} from './shapes';
import {FINISH,WATER_GLSL,glColor,type WaterUniforms} from './water';
import {SUB,type SubState} from './drive';
const R:V3=[.96,.88,1.14],/** The opening: middle (z), radius; the glass: middle (y), radius. */HZ=.10,HR=.66,GY=.80,GR=.735,HINGE:V3=[0,.76,-.60],LAMP:V3=[0,-.30,1.10],SCREW=-1.42;
const CREAM=rgb('#fff6e2'),NAVY=rgb('#16314f'),BRASS=rgb('#f0b64a'),DARK=rgb('#0f2438');
/** aP.z says which part a corner belongs to. */
const BALL=1,TURN=2,LID=3,LENS=5,BEAM=6;
const mark=(s:Shape,from:number,part:number)=>{for(let i=from;i<s.n;i++)s.p[i*3+2]=part;};
/** Five rests for the training balls, in a bow over the stern. */
export const RESTS:readonly V3[]=[-1.02,-.51,0,.51,1.02].map(a=>{const e=.60-.16*Math.abs(a),c=Math.cos(e),d:V3=[Math.sin(a)*c,Math.sin(e),-Math.cos(a)*c],k=1.16;return[d[0]*R[0]*k,d[1]*R[1]*k,d[2]*R[2]*k];});
export const REST_R=.21;
/** A closed ring along `at`, flat in the plane with normal `N`. */
const ring=(s:Shape,at:(a:number)=>V3,r:number,n:number,seg:number,P:Paint,N:V3=[0,1,0])=>{const from=s.n,t=new T.Vector3(),o=new T.Vector3(),m=new T.Vector3(...N);s.sheet(n,seg,(u,v)=>{const a=(u===1?0:u)*Math.PI*2,b=(v===1?0:v)*Math.PI*2,p=at(a),q=at(a+.01);t.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize();o.crossVectors(t,m).normalize();const c=Math.cos(b)*r,d=Math.sin(b)*r;return[p[0]+o.x*c+m.x*d,p[1]+o.y*c+m.y*d,p[2]+o.z*c+m.z*d];},P);s.weld(from);};
function solidShape(){const s=new Shape();
 let n=s.n;s.blob([0,0,0],R,{c:CREAM,ao:[.72,1]},{seg:28,rings:16});mark(s,n,BALL);
 // the bumper: a thick soft belt in your colour, brass bolts of light at the sides
 ring(s,a=>[Math.sin(a)*(R[0]+.015),-.10+.05*Math.cos(a),Math.cos(a)*(R[2]+.015)],.085,32,6,{slot:1,tip:[0,0]});
 // the rim the dome sits on
 ring(s,a=>[Math.sin(a)*(HR+.035),.735,HZ+Math.cos(a)*(HR+.035)],.075,26,6,{c:BRASS,tip:[.1,.1]});
 n=s.n;ring(s,a=>[Math.sin(a)*(GR-.03),GY+.035,HZ+Math.cos(a)*(GR-.03)],.034,26,4,{c:BRASS,tip:[.3,.3]});mark(s,n,LID);
 // the seat and a small wheel, seen through the glass
 s.blob([0,.40,HZ-.38],[.37,.50,.10],{c:rgb('#2f6a92'),ao:[.6,1],tip:[.25,0]},{seg:14,rings:8});{const w=new Shape();ring(w,a=>[Math.sin(a)*.17,Math.cos(a)*.17,0],.028,14,5,{c:DARK},[0,0,1]);w.tube([[0,0,0],[0,-.05,.22]],[.03,.04],5,{c:DARK});s.add(w,[0,.80,HZ+.47],0,1,-.5);}
 // fins at the sides: soft short wings, swept back
 for(const side of [-1,1]){const b=s.n;s.sheet(5,5,(u,v)=>{const w=.62*(1-.42*v)*Math.sqrt(Math.max(.02,1-Math.pow(v,5)*.75)),z=-.18-.42*v+(u-.5)*w;return[side*(.86+.64*v),-.22-.16*v+.055*Math.sin(Math.PI*u)*(1-v*.7),z];},{slot:1,tip:[0,.35]});s.sheet(5,5,(u,v)=>{const w=.62*(1-.42*v)*Math.sqrt(Math.max(.02,1-Math.pow(v,5)*.75)),z=-.18-.42*v+(u-.5)*w;return[side*(.86+.64*v),-.22-.16*v-.055*Math.sin(Math.PI*u)*(1-v*.7),z];},{slot:1,ao:[.75,.85]});s.weld(b);}
 // the tail: a cone, four fins and a ring that keeps the screw safe
 {const c=new Shape();c.lathe([0,0,0],[[.50,0],[.36,.16],[.20,.36],[.13,.46]],14,{slot:1,tip:[0,0]});s.add(c,[0,0,-1.0],0,1,-Math.PI/2);}
 for(let k=0;k<4;k++){const a=Math.PI/4+k*Math.PI/2,ca=Math.cos(a),sa=Math.sin(a),b=s.n;for(const e of [-1,1])s.sheet(2,4,(u,v)=>{const r=.16+.36*v,z=-1.16-.20*v-.20*u*(1-.2*v),h=e*.028*Math.sin(Math.PI*u);return[ca*r-sa*h,sa*r+ca*h,z];},{slot:1});s.weld(b);}
 ring(s,a=>[Math.sin(a)*.53,Math.cos(a)*.53,SCREW-.02],.052,20,5,{c:CREAM,tip:[.1,.1]},[0,0,1]);
 n=s.n;for(let k=0;k<3;k++){const a=k*2.0944;s.sheet(3,4,(u,v)=>{const w=(u-.5)*.30*Math.sin(.55+2.2*v),r=.06+.40*v;return[Math.cos(a)*r-Math.sin(a)*w,Math.sin(a)*r+Math.cos(a)*w,SCREW+w*.65];},{c:BRASS,tip:[0,.3]});}s.blob([0,0,SCREW-.03],[.10,.10,.15],{c:BRASS,tip:[.3,.3]},{seg:10,rings:6});mark(s,n,TURN);
 // the lamp under the nose
 {const c=new Shape();c.lathe([0,0,0],[[.13,-.22],[.22,-.10],[.25,.06],[.25,.12],[.20,.13]],16,{c:BRASS,tip:[0,.2]});s.add(c,LAMP,0,1,Math.PI/2);const f=s.n,l=new Shape();l.lathe([0,0,0],[[.205,.10],[.17,.145],[.09,.165],[0,.17]],14,{c:rgb('#a9dbe6')});s.add(l,LAMP,0,1,Math.PI/2);mark(s,f,LENS);}
 // the look-out
 s.tube([[.52,.42,-.50],[.56,.95,-.58],[.56,1.34,-.58],[.56,1.47,-.50],[.56,1.49,-.36]],[.075,.062,.062,.068,.085],8,{c:NAVY,ao:[.8,1]});{const f=s.n;s.blob([.56,1.49,-.31],[.066,.066,.03],{c:CREAM},{seg:8,rings:4});mark(s,f,LENS);}
 for(const [x,y,z] of RESTS){const l=Math.hypot(x,y,z),d:V3=[x/l,y/l,z/l],k=1-REST_R*.80/l,q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(...d)),v=new T.Vector3();ring(s,a=>{v.set(Math.sin(a)*.145,Math.cos(a)*.145,0).applyQuaternion(q);return[x*k+v.x,y*k+v.y,z*k+v.z];},.030,9,4,{c:BRASS},d);}
 return s;}
function clearShape(){const s=new Shape();let n=s.n;const p:[number,number][]=[];for(let i=0;i<=7;i++){const a=.02+i/7*(Math.PI/2-.02);p.push([Math.cos(a)*GR,Math.sin(a)*GR]);}p[7][0]=0;s.lathe([0,GY,HZ],p,26,{c:CREAM});mark(s,n,LID);
 n=s.n;const len=9.5;s.sheet(16,4,(u,v)=>{const k=v*v,a=u*Math.PI*2,r=.18+2.5*k;return[Math.sin(a)*r,LAMP[1]-len*k*.17+Math.cos(a)*r,LAMP[2]+.2+len*k];},{c:CREAM,tip:[0,1]});mark(s,n,BEAM);return s;}
export function createSub(U:WaterUniforms,o:{colour:string;second:string}){
 const uni={...U,uSpin:{value:0},uLid:{value:0},uLit:{value:0},uClub:{value:new T.Color(o.colour)},uClub2:{value:new T.Color(o.second)}};
 const PH=(1+Math.sqrt(5))/2,V=[[0,1,PH],[0,-1,PH],[1,PH,0],[-1,PH,0],[PH,0,1],[-PH,0,1]].map(v=>{const l=Math.hypot(...v);return`vec3(${v.map(x=>(x/l).toFixed(4)).join(',')})`;});
 const VERT=/* glsl */`attribute vec3 color,aP;attribute vec4 aM;uniform float uSpin,uLid;varying vec3 vP,vN,vC,vL;varying vec4 vS;
void main(){vec3 p=position,n=normal;vL=p;float k=aP.z;
 if(k>1.5&&k<2.5){float c=cos(uSpin),s=sin(uSpin);p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c);n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);}
 else if(k>2.5&&k<3.5){float c=cos(uLid),s=sin(uLid);vec2 q=p.yz-vec2(${HINGE[1]},${HINGE[2]});p.yz=vec2(q.x*c+q.y*s,q.y*c-q.x*s)+vec2(${HINGE[1]},${HINGE[2]});n.yz=vec2(n.y*c+n.z*s,n.z*c-n.y*s);}
 vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;vC=color;vS=vec4(aM.xyz,k);gl_Position=projectionMatrix*viewMatrix*w;}`;
 const solid=new T.ShaderMaterial({uniforms:uni,side:T.DoubleSide,vertexShader:VERT,fragmentShader:WATER_GLSL(0)+/* glsl */`uniform vec3 uClub,uClub2;uniform float uLit;varying vec3 vP,vN,vC,vL;varying vec4 vS;
void main(){float k=vS.w;bool inside=!gl_FrontFacing;vec3 n=normalize(vN);if(inside)n=-n;vec3 c=vS.x>.75?uClub:vC;float ao=vS.z,gloss=.55;
 if(k>.5&&k<1.5){if(vL.y>.3&&length(vL.xz-vec2(0.,${HZ}))<${HR})discard;
  // the football: twelve dark five-corner patches, clean seams between the pale ones
  vec3 l=normalize(vL/vec3(${R.join(',')}));l=vec3(l.x,l.y*.9320+l.z*.3624,l.z*.9320-l.y*.3624);float a=0.,b=0.;${V.map(v=>`{float d=abs(dot(l,${v}));if(d>a){b=a;a=d;}else if(d>b)b=d;}`).join('')}
  float w=fwidth(a)*.8,p=smoothstep(.930-w,.930+w,a),e=fwidth(a-b)*.9,seam=1.-smoothstep(.010-e*.5,.010+e+.004,a-b);
  c=mix(mix(c,${glColor('#9fb0b8')},seam*(1.-p)),${glColor('#16314f')},p);if(inside){c=${glColor('#1d4763')};ao=.8;gloss=0.;}}
 vec3 o=lightUp(c,n,vP,ao*(.80+.20*n.y));vec3 v=normalize(uCam-vP);float sun=exp(vP.y*.045);
 // wet paint: the sun and the bright water above lie on it
 o+=gloss*(vec3(1.,.97,.9)*pow(max(0.,dot(n,normalize(v+uSunDir))),46.)*.9*sun+uUp*pow(1.-max(0.,dot(n,v)),3.)*.55*(.5+.5*n.y))+c*.10*uLit;
 if(k>4.5&&k<5.5)o=mix(o*1.15,vec3(1.35,1.18,.78),uLit)+vec3(.05);
 gl_FragColor=vec4(inWater(o,vP),1.);${FINISH}}`});
 const clear=new T.ShaderMaterial({uniforms:uni,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,vertexShader:VERT,fragmentShader:WATER_GLSL(0)+/* glsl */`uniform float uLit;varying vec3 vP,vN,vC,vL;varying vec4 vS;
void main(){vec3 n=normalize(vN),v=uCam-vP;float L=length(v);v/=L;float f=abs(dot(n,v)),keep=exp(-max(0.,L-3.)*.034);
 if(vS.w>4.){float k=vS.y,a=(1.-k)*(1.-k)*smoothstep(.0,.04,k)*pow(f,1.6)*smoothstep(.6,2.2,L);gl_FragColor=vec4(vec3(1.,.86,.55)*a*uLit*.85*keep,0.);return;}
 // the dome: nearly nothing in the middle, a bright edge, two bold glints
 vec3 l=normalize(vL-vec3(0.,${GY},${HZ}));float e=pow(1.-f,2.4),g=gl_FrontFacing?1.:.35;vec3 t=mix(uAhead,uUp*1.15+.08,n.y*.5+.5);t=sqrt(max(t,0.));
 float h1=dot(l,normalize(vec3(.58,.80,-.08))),h2=dot(l,normalize(vec3(.46,.87,-.03))),b1=dot(l,normalize(vec3(-.46,.80,-.38))),b2=dot(l,normalize(vec3(-.34,.87,-.36)));
 float hl=smoothstep(.885,.905,h1)*(1.-smoothstep(.900,.925,h2))+smoothstep(.900,.920,b1)*(1.-smoothstep(.915,.940,b2))+smoothstep(.9925,.9955,dot(l,normalize(vec3(.30,.93,.20))));
 float a=.05+.50*e;vec3 c=t*a*1.25+vec3(.95,1.,1.)*min(1.,hl)*.50*exp(vP.y*.030);gl_FragColor=vec4(c*g*keep,a*g*keep);}`});
 const root=new T.Group(),a=new T.Mesh(solidShape().geometry(),solid),b=new T.Mesh(clearShape().geometry(),clear);root.name='submarine';root.rotation.order='YXZ';a.name='under-sub';b.name='under-sub-glass';b.renderOrder=13;
 a.geometry.computeBoundingSphere();b.geometry.boundingSphere=new T.Sphere(new T.Vector3(0,0,4),8.5);root.add(a,b);a.visible=b.visible=false;let lit=0,spin=0,lastY=0,heave=0,since=9;
 return{root,solid:a,clear:b,uniforms:uni,get lit(){return lit;},
  /** `depth` of the eye: under about 11 m the lamp comes on by itself. */
  frame(h:SubState,dt:number,t:number,reduced:boolean){a.visible=b.visible=h.here;if(!h.here)return;const still=1-Math.min(1,h.speed/2.5),calm=reduced?0:1;
   // coming up fast it bobs like a cork before it lies still (only its picture: the numbers stay under the line)
   if(dt>0){const v=(h.y-lastY)/dt;if(h.y>=SUB.rest-.02){if(v>1.2&&since>1){heave=Math.min(.34,v*.055);since=0;}}lastY=h.y;since+=dt;}const cork=calm*heave*Math.exp(-since*1.9)*Math.sin(since*5.4)*(since<4?1:0);
   root.position.set(h.x,h.y+cork+calm*still*.05*Math.sin(t*1.25),h.z);root.rotation.set(cork*.35-h.pitch-.07*(h.power-Math.min(1,h.speed/8.4))+calm*still*.015*Math.sin(t*.9),h.yaw,h.roll+calm*still*.03*Math.sin(t*1.05+.6));root.updateMatrixWorld();
   const on=-h.y>(lit>.5?9.5:11.5)?1:0;lit+=(on-lit)*(1-Math.exp(-dt*(on?4:3)));if(dt===0&&on)lit=1;uni.uLit.value=lit;spin=(spin+dt*(1.2+3.2*h.speed+10*h.power))%6.283185;uni.uSpin.value=spin;uni.uLid.value=1.75*h.hatch;},
  dispose(){a.geometry.dispose();b.geometry.dispose();solid.dispose();clear.dispose();}};}
export type Sub=ReturnType<typeof createSub>;
/** Where the screw's bubbles leave, where the lamp sits. */
export const WAKE=new T.Vector3(0,.02,SCREW-.25),NOSE=new T.Vector3(...LAMP);
