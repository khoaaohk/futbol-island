/**
 * The little submarine you see: a round football with a glass dome, your own player inside, fins, a screw, one lamp. Two draws: everything
 * solid, and everything clear (the dome and the lamp's beam). Made here from shapes.ts, nothing to download; loaded with the diver.
 * Nose = +z. Local metres round the middle of the hull.
 */
import * as T from 'three';
import {Shape,rgb,whole,type Paint,type V3} from './shapes';
import {FINISH,WATER_GLSL,glColor,type WaterUniforms} from './water';
import {SUB,type SubState} from './drive';
import type {Pack} from './pack';
/** A true ball (owner, Dec 25 2026: "rounder like a ball instead of an oval"). */
const R:V3=[.97,.97,.97],/** The opening: middle (z), radius; the glass: middle (y), radius. */HZ=.04,HR=.66,GY=.80,GR=.735,HINGE:V3=[0,.76,-.66],LAMP:V3=[0,-.30,.95],SCREW=-1.24;
const CREAM=rgb('#fff6e2'),NAVY=rgb('#16314f'),BRASS=rgb('#f0b64a'),DARK=rgb('#0f2438');
/** aP.z says how a corner is painted, aP.x which rigid part it belongs to. */
const BALL=1,TURN=2,LENS=5,BEAM=6,PACK=7;
/** The parts that unfold: twelve panels of the ball first. */
export const PART={belt:12,rim:13,finL:14,finR:15,tail:16,screw:17,lamp:18,scope:19,dome:20,pack:21,whole:22,n:23} as const;
const mark=(s:Shape,from:number,kind:number)=>{for(let i=from;i<s.n;i++)s.p[i*3+2]=kind;},part=(s:Shape,from:number,k:number)=>{for(let i=from;i<s.n;i++)s.p[i*3]=k;};
/** Middles of the ball's twelve dark patches, as the shader paints them (in a ball of radius 1). */
const PH=(1+Math.sqrt(5))/2;export const ICO:V3[]=[[0,1,PH],[0,-1,PH],[1,PH,0],[-1,PH,0],[PH,0,1],[-PH,0,1]];const FIVE:V3[]=ICO.flatMap(v=>{const l=Math.hypot(...v),y=v[1]/l,z=v[2]/l,d:V3=[v[0]/l,y*.9320-z*.3624,z*.9320+y*.3624];return[d,d.map(x=>-x) as V3];});
/** The twelve panels: each patch with its share of the pale ones round it, cut along the seams. */
function panels(s:Shape){const from=s.n,V=FIVE.map(v=>new T.Vector3(...v).normalize()),a=new T.Vector3(),N=4;
 V.forEach((c,i)=>{const start=s.n,by=V.filter(v=>v!==c&&v.dot(c)>.3),x=by[0].clone().addScaledVector(c,-by[0].dot(c)).normalize(),y=new T.Vector3().crossVectors(c,x),ang=(v:T.Vector3)=>Math.atan2(v.dot(y),v.dot(x));by.sort((p,q)=>ang(p)-ang(q));
  const rim=by.map((v,k)=>new T.Vector3().add(c).add(v).add(by[(k+1)%5]).normalize());
  for(let k=0;k<5;k++){const A=rim[k],B=rim[(k+1)%5],b=s.n;for(let j=0;j<=N;j++)for(let m=0;m<=j;m++){a.set(0,0,0).addScaledVector(c,1-j/N).addScaledVector(A,(j-m)/N).addScaledVector(B,m/N).normalize();s.v(a.x*R[0],a.y*R[1],a.z*R[2],Math.acos(Math.max(-1,Math.min(1,-a.y)))/Math.PI,{c:CREAM,ao:[.72,1]});}
   const at=(j:number,m:number)=>b+j*(j+1)/2+m;for(let j=0;j<N;j++)for(let m=0;m<=j;m++){s.idx.push(at(j,m),at(j+1,m),at(j+1,m+1));if(m<j)s.idx.push(at(j,m),at(j+1,m+1),at(j,m+1));}}
  part(s,start,i);});s.weld(from);mark(s,from,BALL);}
/** Five rests for the training balls, in a bow over the stern. */
export const RESTS:readonly V3[]=[-1.02,-.51,0,.51,1.02].map(a=>{const e=.60-.16*Math.abs(a),c=Math.cos(e),d:V3=[Math.sin(a)*c,Math.sin(e),-Math.cos(a)*c],k=1.16;return[d[0]*R[0]*k,d[1]*R[1]*k,d[2]*R[2]*k];});
export const REST_R=.21;
/** A closed ring along `at`, flat in the plane with normal `N`. */
export const ring=(s:Shape,at:(a:number)=>V3,r:number,n:number,seg:number,P:Paint,N:V3=[0,1,0])=>{const from=s.n,t=new T.Vector3(),o=new T.Vector3(),m=new T.Vector3(...N);s.sheet(n,seg,(u,v)=>{const a=(u===1?0:u)*Math.PI*2,b=(v===1?0:v)*Math.PI*2,p=at(a),q=at(a+.01);t.set(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize();o.crossVectors(t,m).normalize();const c=Math.cos(b)*r,d=Math.sin(b)*r;return[p[0]+o.x*c+m.x*d,p[1]+o.y*c+m.y*d,p[2]+o.z*c+m.z*d];},P);s.weld(from);};
function solidShape(BRASS:V3){const s=new Shape();let n=0;panels(s);let q=s.n;
 // the bumper: a thick soft belt in your colour, brass bolts of light at the sides
 ring(s,a=>[Math.sin(a)*(R[0]+.015),-.10+.05*Math.cos(a),Math.cos(a)*(R[2]+.015)],.085,28,5,{slot:1,tip:[0,0]});part(s,q,PART.belt);q=s.n;
 // the rim the dome sits on
 ring(s,a=>[Math.sin(a)*(HR+.035),.715,HZ+Math.cos(a)*(HR+.035)],.085,24,5,{c:BRASS,tip:[.1,.1]});
 part(s,q,PART.rim);q=s.n;ring(s,a=>[Math.sin(a)*(GR-.03),GY+.035,HZ+Math.cos(a)*(GR-.03)],.034,24,3,{c:BRASS,tip:[.3,.3]});part(s,q,PART.dome);q=s.n;
 // the seat and a small wheel, seen through the glass
 s.blob([0,.40,HZ-.38],[.37,.50,.10],{c:rgb('#2f6a92'),ao:[.6,1],tip:[.25,0]},{seg:14,rings:8});{const w=new Shape();ring(w,a=>[Math.sin(a)*.17,Math.cos(a)*.17,0],.028,14,5,{c:DARK},[0,0,1]);w.tube([[0,0,0],[0,-.05,.22]],[.03,.04],5,{c:DARK});s.add(w,[0,.80,HZ+.47],0,1,-.5);}part(s,q,PART.rim);
 // fins at the sides: soft short wings, swept back
 for(const side of [-1,1]){const b=s.n;s.sheet(5,5,(u,v)=>{const w=.62*(1-.42*v)*Math.sqrt(Math.max(.02,1-Math.pow(v,5)*.75)),z=-.18-.42*v+(u-.5)*w;return[side*(.86+.64*v),-.22-.16*v+.055*Math.sin(Math.PI*u)*(1-v*.7),z];},{slot:1,tip:[0,.35]});s.sheet(5,5,(u,v)=>{const w=.62*(1-.42*v)*Math.sqrt(Math.max(.02,1-Math.pow(v,5)*.75)),z=-.18-.42*v+(u-.5)*w;return[side*(.86+.64*v),-.22-.16*v-.055*Math.sin(Math.PI*u)*(1-v*.7),z];},{slot:1,ao:[.75,.85]});s.weld(b);part(s,b,side<0?PART.finL:PART.finR);}q=s.n;
 // the tail: a cone, four fins and a ring that keeps the screw safe
 {const c=new Shape();c.lathe([0,0,0],[[.50,0],[.36,.16],[.20,.36],[.13,.46]],14,{slot:1,tip:[0,0]});s.add(c,[0,0,-.82],0,1,-Math.PI/2);}
 for(let k=0;k<4;k++){const a=Math.PI/4+k*Math.PI/2,ca=Math.cos(a),sa=Math.sin(a),b=s.n;for(const e of [-1,1])s.sheet(2,4,(u,v)=>{const r=.16+.36*v,z=-.98-.20*v-.20*u*(1-.2*v),h=e*.028*Math.sin(Math.PI*u);return[ca*r-sa*h,sa*r+ca*h,z];},{slot:1});s.weld(b);}
 ring(s,a=>[Math.sin(a)*.53,Math.cos(a)*.53,SCREW-.02],.052,20,5,{c:CREAM,tip:[.1,.1]},[0,0,1]);
 part(s,q,PART.tail);n=q=s.n;for(let k=0;k<3;k++){const a=k*2.0944;s.sheet(3,4,(u,v)=>{const w=(u-.5)*.30*Math.sin(.55+2.2*v),r=.06+.40*v;return[Math.cos(a)*r-Math.sin(a)*w,Math.sin(a)*r+Math.cos(a)*w,SCREW+w*.65];},{c:BRASS,tip:[0,.3]});}s.blob([0,0,SCREW-.03],[.10,.10,.15],{c:BRASS,tip:[.3,.3]},{seg:10,rings:6});mark(s,n,TURN);part(s,q,PART.screw);q=s.n;
 // the lamp under the nose
 {const c=new Shape();c.lathe([0,0,0],[[.13,-.22],[.22,-.10],[.25,.06],[.25,.12],[.20,.13]],16,{c:BRASS,tip:[0,.2]});s.add(c,LAMP,0,1,Math.PI/2);const f=s.n,l=new Shape();l.lathe([0,0,0],[[.205,.10],[.17,.145],[.09,.165],[0,.17]],14,{c:rgb('#a9dbe6')});s.add(l,LAMP,0,1,Math.PI/2);mark(s,f,LENS);}part(s,q,PART.lamp);q=s.n;
 // the look-out
 s.tube([[.52,.42,-.50],[.56,.95,-.58],[.56,1.34,-.58],[.56,1.47,-.50],[.56,1.49,-.36]],[.075,.062,.062,.068,.085],8,{c:NAVY,ao:[.8,1]});{const f=s.n;s.blob([.56,1.49,-.31],[.066,.066,.03],{c:CREAM},{seg:8,rings:4});mark(s,f,LENS);}part(s,q,PART.scope);q=s.n;
 // what the backpack stands on (it hung in the water)
 s.tube([[0,.62,-.66],[0,.74,-.73],[0,.90,-.79]],[.055,.045,.06],6,{c:BRASS,ao:[.8,1]});
 for(const [x,y,z] of RESTS){const l=Math.hypot(x,y,z),d:V3=[x/l,y/l,z/l],k=1-REST_R*.80/l,q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(...d)),v=new T.Vector3();ring(s,a=>{v.set(Math.sin(a)*.145,Math.cos(a)*.145,0).applyQuaternion(q);return[x*k+v.x,y*k+v.y,z*k+v.z];},.030,7,3,{c:BRASS},d);}part(s,q,PART.tail);
 return s;}
function clearShape(){const s=new Shape();let n=s.n;const p:[number,number][]=[];for(let i=0;i<=7;i++){const a=.02+i/7*(Math.PI/2-.02);p.push([Math.cos(a)*GR,Math.sin(a)*GR]);}p[7][0]=0;s.lathe([0,GY,HZ],p,26,{c:CREAM});part(s,n,PART.dome);
 n=s.n;const len=9.5;s.sheet(16,4,(u,v)=>{const k=v*v,a=u*Math.PI*2,r=.18+2.5*k;return[Math.sin(a)*r,LAMP[1]-len*k*.17+Math.cos(a)*r,LAMP[2]+.2+len*k];},{c:CREAM,tip:[0,1]});mark(s,n,BEAM);part(s,n,PART.whole);return s;}
/** The backpack's own model goes along as one more part of the hull (number `as`): it ends up behind your seat. */
export function withPack(g:T.BufferGeometry,pack:Pack|null,as:number=PART.pack){if(!pack)return g;const n0=g.getAttribute('position').count,n=pack.body,P=pack.geometry.getAttribute('position'),N=pack.geometry.getAttribute('normal'),C=pack.geometry.getAttribute('color');
 const seen=new Map<string,number>(),pos:number[]=[],nor:number[]=[],col:number[]=[],idx:number[]=[];for(let i=0;i<n;i++){const k=[P.getX(i),P.getY(i),P.getZ(i),N.getX(i),N.getY(i),N.getZ(i),C.getX(i),C.getY(i)].map(v=>v.toFixed(3)).join();let j=seen.get(k);if(j===undefined){j=pos.length/3;seen.set(k,j);pos.push(P.getX(i),P.getY(i),P.getZ(i));nor.push(N.getX(i),N.getY(i),N.getZ(i),0);col.push(C.getX(i),C.getY(i),C.getZ(i));}idx.push(j+n0);}
 const m=pos.length/3,grow=(name:string,add:number[],k:number)=>{const a=g.getAttribute(name) as T.BufferAttribute,A=a.array as Float32Array,o=new (A.constructor as Float32ArrayConstructor)(A.length+add.length);o.set(A);add.forEach((v,i)=>{o[A.length+i]=a.normalized?Math.round(v*k):v;});g.setAttribute(name,new T.BufferAttribute(o,a.itemSize,a.normalized));};
 grow('position',pos,1);grow('normal',nor,127);grow('color',col,255);const M:number[]=[],Q:number[]=[];for(let i=0;i<m;i++){M.push(0,0,1,0);Q.push(as,0,PACK);}grow('aM',M,255);grow('aP',Q,1);
 const I=g.index!.array;g.setIndex(new T.BufferAttribute(Uint16Array.from([...Array.from(I),...idx]),1));return g;}
export const clamp=(x:number)=>Math.max(0,Math.min(1,x)),smooth=(x:number)=>{x=clamp(x);return x*x*(3-2*x);},/** Goes a little too far and settles: it snaps on. */snap=(x:number)=>{x=clamp(x)-1;return 1+2.4*x*x*x+1.4*x*x;};
/** Where the pack hangs on the hull: behind the seat, over the balls' rests. */
const PACK_AT=new T.Vector3(0,.97,-.80),PACK_SIZE=1.12,UP=new T.Vector3(0,1,0),SIDE=new T.Vector3(1,0,0),ZED=new T.Vector3(0,0,1),BACK=FIVE.reduce((m,v)=>v[2]+Math.abs(v[0])*.5-v[1]*.3<m[2]+Math.abs(m[0])*.5-m[1]*.3?v:m);
/** When the other parts come (from, to on the way 0..1), where each has its middle. */
const COMES:readonly (readonly [number,number,number,V3])[]=[[PART.belt,.50,.76,[0,-.1,0]],[PART.rim,.42,.66,[0,.735,HZ]],[PART.finL,.60,.82,[-.9,-.22,-.2]],[PART.finR,.64,.86,[.9,-.22,-.2]],[PART.tail,.52,.74,[0,0,-.92]],[PART.screw,.66,.90,[0,0,SCREW]],[PART.lamp,.62,.84,LAMP],[PART.scope,.70,.92,[.52,.5,-.5]]];
const v0=new T.Vector3(),v1=new T.Vector3(),v2=new T.Vector3(),v3=new T.Vector3(),v4=new T.Vector3(),v5=new T.Vector3(),NONE=new T.Quaternion(),q1=new T.Quaternion(),q2=new T.Quaternion(),q3=new T.Quaternion(),qg=new T.Quaternion(),mg=new T.Matrix4(),mi=new T.Matrix4(),mt=new T.Matrix4(),mr=new T.Matrix4().makeScale(...R),mq=new T.Matrix4().makeScale(1/R[0],1/R[1],1/R[2]);
/** The start of anything that comes out of the backpack, and the end of anything that goes back in: it pops, then rides to its place `to` on
 *  what it became. Writes the pack's matrix; `out` = its middle, `v0` = away from your back. */
export function leavePack(k:number,at:T.Vector3,turn:T.Quaternion,size:number,to:T.Vector3,big:number,o:T.Matrix4,mid:T.Vector3,calm:boolean){const pop=calm?0:Math.sin(Math.PI*clamp(k/.16))*.28,g=smooth((k-.10)/.42);v0.set(0,0,-1).applyQuaternion(turn);
 mid.lerpVectors(at,to,g).addScaledVector(v0,.10*size*Math.sin(Math.PI*clamp(k/.3)));q1.copy(turn).slerp(NONE,g);o.compose(mid,q1,v1.setScalar((size+(big-size)*g)*(1+pop)));}
/** Every part's place on its way from the pack (k = 0) to the hull (k = 1). `at`, `turn`, `size`: the pack on your back, in the hull's frame. */
export function unfold(k:number,at:T.Vector3,turn:T.Quaternion,size:number,out:T.Matrix4[],calm=false){
 if(k>=1){for(let i=0;i<PART.n;i++)out[i].identity();out[PART.pack].compose(PACK_AT,NONE,v1.setScalar(PACK_SIZE));return;}
 out[PART.whole].identity();leavePack(k,at,turn,size,PACK_AT,PACK_SIZE,out[PART.pack],v2,calm);
 // the panels: a stack as small as the pack's badge comes out of it, grows, and slides round you from the back: sides first, the nose last
 const big=.10+.90*smooth((k-.05)/.34);qg.setFromUnitVectors(v3.set(...BACK).normalize(),v0).slerp(NONE,smooth((k-.08)/.36));
 v4.set(BACK[0]*R[0],BACK[1]*R[1],BACK[2]*R[2]).applyQuaternion(qg).multiplyScalar(big);v4.subVectors(v2,v4).multiplyScalar(1-smooth((k-.06)/.40));
 mg.compose(v4,qg,v1.setScalar(k<.03?0:big));
 const az0=Math.atan2(BACK[0],BACK[2]),el0=Math.asin(BACK[1]);
 // (all breathe out together, each in its own layer: so none cuts through another)
 const puff=calm?0:.18*Math.sin(Math.PI*clamp((k-.16)/.52));
 for(let i=0;i<12;i++){const c=FIVE[i],far=Math.acos(Math.max(-1,Math.min(1,c[0]*BACK[0]+c[1]*BACK[1]+c[2]*BACK[2])))/Math.PI,a=.18+.24*far,f=smooth((k-a)/.36);
  if(c===BACK)mi.makeScale(1+puff,1+puff,1+puff);else{const e=Math.atan2(c[0],c[2])-az0,d=Math.atan2(Math.sin(e),Math.cos(e)),el1=Math.asin(c[1]);
   q1.setFromAxisAngle(UP,az0+d*f).multiply(q2.setFromAxisAngle(SIDE,-(el0+(el1-el0)*f)));q3.setFromAxisAngle(UP,az0+d).multiply(q2.setFromAxisAngle(SIDE,-el1)).invert();q1.multiply(q3);
   mi.makeRotationFromQuaternion(q1).scale(v1.setScalar(1+.022*(i+1)*(1-smooth((f-.55)/.45))+puff));}
  out[i].copy(mg).multiply(mr).multiply(mi).multiply(mq);}
 // the rest flies out of the pack and snaps on
 for(const [n,a,b,c] of COMES){const u=clamp((k-a)/(b-a));if(u<=0){out[n].makeScale(0,0,0);continue;}const f=calm?smooth(u):snap(u),m=smooth(u);v3.lerpVectors(v2,v5.set(...c),m);if(!calm){const w=.35*Math.sin(Math.PI*m);v3.x+=c[0]*w;v3.y+=(c[1]<0?-.6:.5)*w;v3.z+=c[2]*w*.5;}
  q1.setFromAxisAngle(n===PART.screw||n===PART.tail?ZED:n===PART.lamp?SIDE:UP,calm||n===PART.rim||n===PART.belt?0:(1-m)*(n===PART.finL?1.3:n===PART.finR?-1.3:n===PART.screw?5:.8));
  out[n].compose(v3,q1,v1.setScalar(n===PART.belt?(1+(1-m)*.22)*Math.min(1,u*5):.25+.75*f)).multiply(mt.makeTranslation(-c[0],-c[1],-c[2]));}
 // last the glass: up from behind the seat, and shut
 {const u=clamp((k-.70)/.28),f=calm?smooth(u):snap(u);if(u<=0)out[PART.dome].makeScale(0,0,0);else{q1.setFromAxisAngle(SIDE,-1.75*(1-f));out[PART.dome].compose(v3.set(...HINGE),q1,v1.setScalar(.35+.65*smooth(u*2.2))).multiply(mt.makeTranslation(-HINGE[0],-HINGE[1],-HINGE[2]));}}
}
/** Gold next to a gold shirt reads as one: then the metal is pale steel. */
export const metal=(club:string):V3=>{const a={h:0,s:0,l:0};new T.Color(club).getHSL(a);return a.s>.35&&a.l>.3&&a.h>.06&&a.h<.19?rgb('#d5e4e8'):BRASS;};
type SubLook={colour:string;second:string;pack?:Pack|null};
export const createSub=(U:WaterUniforms,o:SubLook)=>whole(subSteps(U,o));
/** In steps, as everything that is made while you are on the island. */
export function* subSteps(U:WaterUniforms,o:SubLook){
 const parts=Array.from({length:PART.n},()=>new T.Matrix4()),uni={...U,uSpin:{value:0},uPart:{value:parts},uLit:{value:0},/** 1 = you look out from inside: no glass before the lens. */uIn:{value:0},uClub:{value:new T.Color(o.colour)}};
 const V=ICO.map(v=>{const l=Math.hypot(...v);return`vec3(${v.map(x=>(x/l).toFixed(4)).join(',')})`;});
 const VERT=/* glsl */`attribute vec3 color,aP;attribute vec4 aM;uniform float uSpin;uniform mat4 uPart[${PART.n}];varying vec3 vP,vN,vC,vL;varying vec4 vS;
void main(){vec3 p=position,n=normal;vL=p;float k=aP.z;
 if(k>1.5&&k<2.5){float c=cos(uSpin),s=sin(uSpin);p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c);n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);}
 mat4 q=uPart[int(aP.x+.5)];p=(q*vec4(p,1.)).xyz;n=mat3(q)*n;
 vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;vC=color;vS=vec4(aM.xyz,k);gl_Position=projectionMatrix*viewMatrix*w;}`;
 const solid=new T.ShaderMaterial({uniforms:uni,side:T.DoubleSide,vertexShader:VERT,fragmentShader:WATER_GLSL(0)+/* glsl */`uniform vec3 uClub;uniform float uLit;varying vec3 vP,vN,vC,vL;varying vec4 vS;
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
 const clear=new T.ShaderMaterial({uniforms:uni,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,vertexShader:VERT,fragmentShader:WATER_GLSL(0)+/* glsl */`uniform float uLit,uIn;varying vec3 vP,vN,vC,vL;varying vec4 vS;
void main(){vec3 n=normalize(vN),v=uCam-vP;float L=length(v);v/=L;float f=abs(dot(n,v)),keep=exp(-max(0.,L-3.)*.034);
 if(vS.w>4.){float k=vS.y,a=(1.-k)*(1.-k)*smoothstep(.0,.04,k)*pow(f,1.6)*smoothstep(.6,2.2,L);gl_FragColor=vec4(vec3(1.,.86,.55)*a*uLit*.85*keep,0.);return;}
 // the dome: nearly nothing in the middle, a bright edge, two bold glints
 vec3 l=normalize(vL-vec3(0.,${GY},${HZ}));float e=pow(1.-f,2.4),g=gl_FrontFacing?1.:.35;vec3 t=mix(uAhead,uUp*1.15+.08,n.y*.5+.5);t=sqrt(max(t,0.));
 float h1=dot(l,normalize(vec3(.58,.80,-.08))),h2=dot(l,normalize(vec3(.46,.87,-.03))),b1=dot(l,normalize(vec3(-.46,.80,-.38))),b2=dot(l,normalize(vec3(-.34,.87,-.36)));
 float hl=smoothstep(.885,.905,h1)*(1.-smoothstep(.900,.925,h2))+smoothstep(.900,.920,b1)*(1.-smoothstep(.915,.940,b2))+smoothstep(.9925,.9955,dot(l,normalize(vec3(.30,.93,.20))));
 if(uIn>.5)discard;float a=.05+.50*e;vec3 c=t*a*1.25+vec3(.95,1.,1.)*min(1.,hl)*.50*exp(vP.y*.030);gl_FragColor=vec4(c*g*keep,a*g*keep);}`});
 yield;const hull=solidShape(metal(o.colour));yield;const hullG=yield* hull.steps();yield;const packed=withPack(hullG,o.pack??null);yield;const glassG=yield* clearShape().steps();yield;
 const root=new T.Group(),a=new T.Mesh(packed,solid),b=new T.Mesh(glassG,clear);root.name='submarine';root.rotation.order='YXZ';a.name='under-sub';b.name='under-sub-glass';b.renderOrder=13;
 a.geometry.computeBoundingSphere();b.geometry.boundingSphere=new T.Sphere(new T.Vector3(0,0,4),8.5);root.add(a,b);a.visible=b.visible=false;let lit=0,lampOn=false,spin=0,lastY=0,heave=0,since=9,whole=false;const at=new T.Vector3(),size=new T.Vector3(),turn=new T.Quaternion(),mw=new T.Matrix4();
 return{root,solid:a,clear:b,uniforms:uni,get lit(){return lit;},get lampOn(){return lampOn;},
  /** `depth` of the eye: under about 11 m the lamp comes on by itself. */
  frame(h:SubState,dt:number,t:number,reduced:boolean,/** Your own choice; null = by itself. */lamp:boolean|null=null,/** The start of a boost, 0..1. */surge=0,/** It dips a fin while you drift. */dip=0){a.visible=b.visible=h.here;if(!h.here){lit=0;return;}const still=1-Math.min(1,h.speed/2.5),calm=reduced?0:h.k;
   // coming up fast it bobs like a cork before it lies still (only its picture: the numbers stay under the line)
   if(dt>0){const v=(h.y-lastY)/dt;if(h.y>=SUB.rest-.02){if(v>1.2&&since>1&&h.k>=1){heave=Math.min(.34,v*.055);since=0;}}lastY=h.y;since+=dt;}const cork=calm*heave*Math.exp(-since*1.9)*Math.sin(since*5.4)*(since<4?1:0);
   root.position.set(h.x,h.y+cork+calm*still*.05*Math.sin(t*1.25),h.z);root.rotation.set(cork*.35-h.pitch-.07*(h.power-Math.min(1,h.speed/SUB.top))+(reduced?0:.03*h.boost+.24*surge)+calm*still*.015*Math.sin(t*.9),h.yaw,h.roll+dip+calm*still*.03*Math.sin(t*1.05+.6));/* off it goes: long and slim for a moment */{const q=reduced?0:surge;const z=h.size??1;root.scale.set(z*(1-.07*q),z*(1-.07*q),z*(1+(.16-.36*(1-z))*q));}root.updateMatrixWorld();
   b.visible=h.k>.7;const on=h.k>.9&&(lamp??-h.y>(lit>.5?9.5:11.5))?1:0;lampOn=!!on;/* boosting, the fins lie flat against the hull */if(whole)for(const [n,s] of [[PART.finL,-1],[PART.finR,1]] as const){if(h.boost>.004)parts[n].makeTranslation(s*.80,-.22,-.1).multiply(mt.makeRotationY(s*.75*h.boost)).multiply(mt.makeTranslation(-s*.80,.22,.1));else parts[n].identity();}lit+=(on-lit)*(1-Math.exp(-dt*(on?4:3)));if(dt===0&&on)lit=1;uni.uLit.value=lit;spin=(spin+dt*(1.2+2.2*h.speed+10*h.power+30*h.boost))%6.283185;uni.uSpin.value=spin;},
  /** After the diver has moved: every part on its way out of the pack or back. `worn` = the pack on your back (world). */
  open(h:SubState,worn:T.Matrix4|null,reduced:boolean){if(!h.here||h.k>=1&&whole)return;if(worn)mw.copy(root.matrixWorld).invert().multiply(worn).decompose(at,turn,size);else{at.set(0,.3,-.4);turn.identity();size.setScalar(1);}unfold(h.k,at,turn,size.x,parts,reduced);whole=h.k>=1;},
  dispose(){a.geometry.dispose();b.geometry.dispose();solid.dispose();clear.dispose();}};}
export type Sub=ReturnType<typeof createSub>;
/** Where the screw's bubbles leave, where the lamp sits. */
export const WAKE=new T.Vector3(0,.02,SCREW-.25),NOSE=new T.Vector3(...LAMP);
