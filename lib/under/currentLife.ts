/**
 * What races along in the Current: bubbles drawn out by the speed, and small fish that run with you. One draw of small bodies; the graphics chip works out where each of them is
 * from the ring's own picture (currentLook.ts), so nothing is sent or thrown away while you ride.
 */
import * as T from 'three';
import {PIPE,type StreamUniforms} from './currentLook';

/** How many; over how many metres round the lens they are spread; how fast each sort goes (m/s): two sorts of bubbles, the fish. */
export const LIFE={bubbles:150,/** From outside. */few:76,fish:34,far:[84,84,72],speed:[15.5,18.5,23.4]} as const;
const hash=(i:number,k:number)=>{const v=Math.sin(i*127.1+k*311.7)*43758.5453;return v-Math.floor(v);};
/** A small fish that looks along +z (rings of four round its spine, a tail, a fin), and four corners for a bubble: whichever a body is not, folds away. */
function shape(){const p:number[]=[],n:number[]=[],part:number[]=[],ix:number[]=[],put=(x:number,y:number,z:number,a:number,b:number,c:number,k=0)=>{p.push(x,y,z);n.push(a,b,c);part.push(k);return part.length-1;};
 const nose=put(0,-.01,.50,0,0,1),rings=[[.30,.115,.075],[.04,.165,.095],[-.27,.055,.028]].map(([z,h,w])=>[put(w,0,z,1,0,0),put(0,h,z,0,1,0),put(-w,0,z,-1,0,0),put(0,-h*.9,z,0,-1,0)]);
 for(let k=0;k<4;k++){const j=(k+1)%4;ix.push(nose,rings[0][k],rings[0][j]);for(let r=0;r<2;r++){const a=rings[r],b=rings[r+1];ix.push(a[k],b[k],a[j],a[j],b[k],b[j]);}}
 const t=put(0,0,-.24,1,0,0),u=put(0,.17,-.50,1,.2,0),v=put(0,0,-.40,1,0,0),w=put(0,-.15,-.50,1,-.2,0);ix.push(t,u,v,t,v,w);ix.push(put(0,.14,.14,.6,.6,0),put(0,.25,-.06,.6,.6,0),put(0,.13,-.12,.6,.6,0));
 const q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>put(x,y,0,0,0,0,1));ix.push(q[0],q[1],q[2],q[0],q[2],q[3]);
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('aN',new T.Float32BufferAttribute(n,3));g.setAttribute('aPart',new T.Float32BufferAttribute(part,1));g.setIndex(ix);
 const m=LIFE.bubbles+LIFE.fish,A=new Float32Array(m*4),B=new Float32Array(m*4);
 for(let i=0;i<m;i++){const fish=i<LIFE.fish,shoal=Math.floor(i/6);/* the fish go in small groups, and they come first: from outside the last bubbles are left out */A[i*4]=fish?hash(shoal,1)+.055*(hash(i,2)-.5):hash(i,1);A[i*4+1]=fish?hash(shoal,3)*.62-.06+.13*(hash(i,4)-.5):hash(i,3);A[i*4+2]=fish?.50+.30*hash(i,5):.22+.72*Math.sqrt(hash(i,5));A[i*4+3]=fish?2:i&1;B[i*4]=fish?.44+.34*hash(i,6):.028+.05*hash(i,6)**2;B[i*4+1]=hash(i,7);B[i*4+2]=fish?(shoal%4+.5)/4:hash(i,8);B[i*4+3]=.7+.6*hash(i,9);}
 g.setAttribute('iA',new T.InstancedBufferAttribute(A,4));g.setAttribute('iB',new T.InstancedBufferAttribute(B,4));g.instanceCount=m;return g;}
const VERT=/* glsl */`${PIPE}
attribute vec4 iA,iB;attribute vec3 aN;attribute float aPart;uniform vec3 uRun,uDiver;uniform vec4 uDraw;varying vec3 vN,vP;varying vec4 vK;varying vec2 vQ;
void main(){float fish=step(1.5,iA.w),W=fish>.5?${LIFE.far[2].toFixed(1)}:${LIFE.far[0].toFixed(1)},d=(fract(iA.x+(iA.w<.5?uRun.x:iA.w<1.5?uRun.y:uRun.z))-.5)*W,s=uAt.x+d,t=uAt.z;vec4 A=ringAt(s,0),B=ringAt(s,1);
 vec3 to=normalize(B.xyz),side=normalize(vec3(-to.z,0.,to.x)),up=cross(side,to);float a=6.2831853*iA.y+(fish>.5?.22*sin(t*.5*iB.w+iB.y*6.3):.5*t*(iB.w-1.)+.034*6.28*d),r=A.w*iA.z,live=B.w*(1.-smoothstep(.36,.49,abs(d)/W));
 vec3 P=A.xyz+(cos(a)*side+sin(a)*up)*r;P+=up*fish*.18*sin(t*1.3*iB.w+iB.y*9.);vec3 p=position;vQ=p.xy;vK=vec4(fish,iB.y,iB.z,p.z);vN=vec3(0.,1.,0.);
 if(fish>.5){vec3 e=uDiver-cameraPosition,c=P-cameraPosition;live*=smoothstep(.60,1.35,length(c-e*clamp(dot(c,e)/max(dot(e,e),.01),0.,1.15)));float z=.5-p.z,w=sin(t*13.*iB.w+iB.y*20.-z*5.)*.17*z*z;vN=normalize(side*aN.x+up*aN.y+to*(aN.z+.25*w));P+=(side*(p.x+w)+up*p.y+to*p.z)*(iB.x*live*(1.-aPart));}
 else{vec3 V=normalize(cameraPosition-P),x=normalize(cross(to,V)+1e-4);P+=(x*p.x*iB.x+to*p.y*(iB.x+uDraw.x*iB.w))*live*aPart;}
 vP=P;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`;
const FRAG=/* glsl */`precision highp float;varying vec3 vN,vP;varying vec4 vK;varying vec2 vQ;uniform vec3 uSunDir,uFoam,uCore,uHalo,uBody;uniform vec4 uFeel,uDraw;uniform float uDim;
void main(){vec3 V=cameraPosition-vP;float dist=length(V),a,near=smoothstep(.5,1.6,dist);vec3 c;V/=dist;
 if(vK.x>.5){vec3 n=normalize(vN);if(dot(n,V)<0.)n=-n;float k=vK.z*4.;vec3 b=k<1.?vec3(1.,.52,.10):k<2.?vec3(.86,.94,.90):k<3.?vec3(1.,.26,.20):vec3(.36,.24,.86);b=mix(b,vec3(.95,.93,.82),smoothstep(.1,-.8,vN.y)*.7);b*=1.-.72*smoothstep(.055,.035,distance(vec2(vK.w,vN.y*.13),vec2(.335,.05)));
  c=b*(.46+.52*smoothstep(-.5,.9,n.y)+.30*max(dot(n,uSunDir),0.))*mix(vec3(1.),uCore,.6)+uCore*.22*pow(1.-abs(dot(n,V)),3.);c=mix(c,mix(uBody,uHalo,uFeel.x),1.-exp(-dist*mix(.034,.020,uFeel.x)));a=near;}
 else{float x=1.-vQ.x*vQ.x,y=1.-vQ.y*vQ.y;a=x*y*y*uDraw.y*near*smoothstep(uDraw.z,uDraw.z*.45,dist);c=mix(uFoam,uCore,vK.z);}
 if(a<.03)discard;c*=uDim;vec3 q=sqrt(max(c,0.));gl_FragColor=vec4(q*(1.138-.138*q),a);}`;
export function createCurrentLife(U:StreamUniforms){const g=shape(),own={uRun:{value:new T.Vector3()},/** How long a bubble's streak is, how bright, how far off it is still seen. */uDraw:{value:new T.Vector4(.5,.6,46,0)}},m=new T.ShaderMaterial({uniforms:{...U,...own},vertexShader:VERT,fragmentShader:FRAG,transparent:true,side:T.DoubleSide}),mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.name='current-life';mesh.renderOrder=3;const wrap=(v:number)=>v-Math.floor(v);
 return{mesh,/** `s` = where the lens is, `t` = time, `v` = how fast the lens goes along (m/s). */place(s:number,t:number,v:number,calm:boolean,out=false){g.instanceCount=LIFE.fish+(out?LIFE.few:LIFE.bubbles);own.uRun.value.set(wrap((LIFE.speed[0]*t-s)/LIFE.far[0]),wrap((LIFE.speed[1]*t-s)/LIFE.far[1]),wrap((LIFE.speed[2]*t-s)/LIFE.far[2]));const w=Math.abs(17-v);own.uDraw.value.x=calm?.10:Math.min(.95,.08+.055*w);own.uDraw.value.y=calm?.34:.62;},dispose(){g.dispose();m.dispose();}};}
export type CurrentLife=ReturnType<typeof createCurrentLife>;
