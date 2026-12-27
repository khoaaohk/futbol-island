/** The big shoals: dozens of fish that run along a loop like a ribbon, all of it worked out on the graphics chip (nothing per fish on the processor). The shapes, marks and
 *  tail beats are those of the detailed fish (fish.ts). They open round you, round a ball and round the lens, and close again behind. Football idea: a team that moves as one has no gaps. */
import {PASSING} from './passing';
import * as T from 'three';
import {dice} from '../shapes';
import type {WaterUniforms} from '../water';
import {lifeMaterial,once,triangles,twin,untwin,type Tier,len} from './kit';
import {PAINT,POSE,shoalModel,type ShoalKind} from './fish';
export type Shoal={kind:ShoalKind;/** Middle of the loop (local metres). */x:number;y:number;z:number;/** Half sizes of the loop, how much it rises and falls, which way it is turned. */rx:number;rz:number;ry:number;turn:number;n:number;/** How much of the loop it fills (1 = a full ring). */fill:number;/** Half thickness of the ribbon. */w:number;speed:number;size:number};
const PATH=/* glsl */`attribute vec4 fA,fB,fC;attribute vec2 fD;uniform float uShift;uniform vec4 uOpen,uGate,uPass;
// fA middle + turn | fB rx rz ry speed | fC phase, across, up, seed | fD size, side
vec3 part_(vec3 q,vec3 c,float R,float up){vec3 d=q-c;d.y+=up;float l=max(length(d),.02);return l>R*3.?q:q+d/l*(pow(l*l*l*l+R*R*R*R,.25)-l);}
vec3 at(float t){float a=fC.x+(t-uShift)*fB.w,w=1.+.12*sin(a*3.+fA.w*5.);vec3 q=vec3(cos(a)*fB.x*w,sin(a*2.+fA.w*3.)*fB.z,sin(a)*fB.y*w),r=normalize(vec3(cos(a)*fB.y,0.,sin(a)*fB.x));
 q+=r*fC.y+vec3(0.,fC.z,0.);q+=.12*sin(t*vec3(.9,1.3,.7)+fC.w*vec3(9.,5.,7.));float c=cos(fA.w),s=sin(fA.w);q=vec3(q.x*c+q.z*s,q.y,q.z*c-q.x*s)+fA.xyz;
 q=part_(q,uOpen.xyz,uOpen.w,.1);q=part_(q,uGate.xyz,uGate.w,0.);if(uPass.w>.05)q=part_(q,uPass.xyz,uPass.w*.42,0.);q=part_(q,uCam,3.4,.4);q.y=min(q.y,-.35);return q;}
`;
/** The shader of one kind: the detailed fish's own, with its place taken from the loop. */
/** Where they open and how wide (m): round you, wider and a little behind you the faster you come through; then it closes slowly. One for all shoals. */
export const OPENING={value:new T.Vector4(0,-99,0,2.2)};
/** The same round a ball that flies (ballGame.ts): where, how wide (0 = there is none, nobody moves). It opens as the ball comes and closes softly behind it. */
export const GATE={value:new T.Vector4(0,-99,0,0)};
export function gate(p:{x:number;y:number;z:number}|null,dt:number){const g=GATE.value;if(p){if(g.w<.05||Math.abs(p.x-g.x)+Math.abs(p.y-g.y)+Math.abs(p.z-g.z)>6)g.w=.05;g.x=p.x;g.y=p.y;g.z=p.z;g.w+=(1.55-g.w)*(1-Math.exp(-dt*9));}else if(g.w>0)g.w=Math.max(0,g.w-dt*1.3);}
export function opening(p:{x:number;y:number;z:number;vx?:number;vy?:number;vz?:number},dt:number){const o=OPENING.value,x=p.vx??0,y=p.vy??0,z=p.vz??0,v=Math.sqrt(x*x+y*y+z*z),R=2.2+Math.min(1.7,v*.17),b=v>.5?Math.min(1.2,v*.09)/v:0;o.w+=(R-o.w)*(1-Math.exp(-dt*(R>o.w?8:.8)));o.x=p.x-x*b;o.y=p.y-y*b;o.z=p.z-z*b;}
export function shoalMaterial(U:WaterUniforms,kind:ShoalKind){const m=lifeMaterial(U,{name:'shoal-'+kind,pose:PATH+POSE(kind),paint:PAINT[kind],step:.012,side:T.DoubleSide,uniforms:{uShift:{value:0},uOpen:OPENING,uGate:GATE,uPass:PASSING}});
 m.vertexShader=m.vertexShader.replace('attribute vec4 aSkin,iA,iB;','attribute vec4 aSkin;vec4 iA,iB;').replace('void main(){','void main(){float sp=abs(fB.w)*max(fB.x,fB.y);iA=vec4(uTime*(4.5+sp*2.6)*(.85+.3*fC.w)+fC.w*40.,.55+.25*sp,0.,fC.w);iB=vec4(0.);vec3 o=at(uTime),f=normalize(at(uTime+.18)-o),r=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,r);mat3 B=mat3(r,u,f);float melt=max(uMelt,smoothstep(.64,1.,distance(o,uCam)/min(12.5,20.*fD.x)));')
  .replace('uMelt<0.?iB.w:uMelt','melt').replace(/#ifdef USE_INSTANCING[\s\S]*?#endif/,'').replace('vec4 w=W*vec4(q,1.)','vec4 w=vec4(o+B*q*fD.x,1.)').replace('vN=mat3(W)*N','vN=B*N').replace('W[3].y','o.y');
 if(!m.vertexShader.includes('B*q*fD.x')||m.vertexShader.includes('instanceMatrix'))throw new Error('shoal: the kit has changed');return m;}
export function createShoal(m:ReturnType<typeof shoalMaterial>,s:Shoal,share:number,tier:Tier){
 const built=once('shoal-'+s.kind,()=>shoalModel(s.kind)),n=Math.max(4,Math.round(s.n*share)),r=dice(Math.round(s.x*7+s.z*13+900)),A=new Float32Array(n*4),B=new Float32Array(n*4),C=new Float32Array(n*4),D=new Float32Array(n*2);
 for(let k=0;k<n;k++){const a=r()*6.283,w=Math.sqrt(r())*s.w,taper=s.fill<.9?Math.sin(Math.PI*(k+.5)/n)*.7+.3:1;A.set([s.x,s.y,s.z,s.turn],k*4);B.set([s.rx,s.rz,s.ry,s.speed/((s.rx+s.rz)/2)],k*4);C.set([(k+r())/n*6.283*s.fill,Math.cos(a)*w*taper,Math.sin(a)*w*taper*(s.fill>.9?1.6:.75),r()],k*4);D.set([s.size*(.8+r()*.4),1],k*2);}
 const R=Math.max(s.rx,s.rz)*1.15+s.w+3,geos=[built.near,built.far].map(b=>{const t=twin(b),g=new T.InstancedBufferGeometry();for(const k in t.attributes)g.setAttribute(k,t.attributes[k]);g.setIndex(t.index);g.instanceCount=n;g.boundingSphere=new T.Sphere(new T.Vector3(s.x,s.y,s.z),R);return g;}),OWN=['fA','fB','fC','fD'];
 [[A,4],[B,4],[C,4],[D,2]].forEach(([v,z],i)=>{const a=new T.InstancedBufferAttribute(v as Float32Array,z as number);for(const g of geos)g.setAttribute(OWN[i],a);});
 const mesh=new T.Mesh(geos[1],m),/* the largest is 1.2 times the usual */FULL=Math.min(12.5,20*s.size*1.2)+.3;mesh.name='life-shoal-'+s.kind;
 /** How far the nearest of its fish can be from a place: the ribbon as the shader lays it (at), at thirteen points of it. Not how far its loop is: that is up to 60 m long and mostly empty. */
 const nearest=(c:{x:number;y:number;z:number})=>{const t=(m.uniforms.uTime.value-m.uniforms.uShift.value)*s.speed/((s.rx+s.rz)/2),C=Math.cos(s.turn),S=Math.sin(s.turn);let d=1e9;for(let i=0;i<13;i++){const a=i/12*6.283*s.fill+t,w=1+.12*Math.sin(a*3+s.turn*5),x=Math.cos(a)*s.rx*w,z=Math.sin(a)*s.rz*w;d=Math.min(d,len(x*C+z*S+s.x-c.x,Math.sin(a*2+s.turn*3)*s.ry+s.y-c.y,z*C-x*S+s.z-c.z));}
  return d-s.w*1.6-.5-/* half the way between two points */6.283*s.fill/24*Math.max(s.rx,s.rz)*1.12;};
 /** The place of its ribbon that is nearest to the way from p along d (unit; no way: nearest to p itself), no further than `far`: AT 0..2 where, 3 how far from p, 4 how far aside of the way (rad), 5 which fish of the loop (rad). False = none before you. */
 const seek=(p:{x:number;y:number;z:number},dx:number,dy:number,dz:number,far:number)=>{const way=dx!==0||dy!==0||dz!==0;AT[3]=1e9;AT[4]=9;if(len(s.x-p.x,s.y-p.y,s.z-p.z)-R>far)return false;let best=1e9,at_=0;const last=24;for(let i=0,step=s.fill*6.283/last;i<=last+12;i++){/* first all round, then to both sides of the best one, six times, each time half as far */const n=i-last;let a=i*step;if(n>0){if(n%2===1)step*=.5;a=at_+(n%2===1?step:-step);}
   place(a,PT);const x=PT[0]-p.x,y=PT[1]-p.y,z=PT[2]-p.z,d=Math.sqrt(x*x+y*y+z*z)||1e-6,on=way?(x*dx+y*dy+z*dz)/d:0,off=way?Math.acos(on>1?1:on<-1?-1:on):0,q=way?off*6+d*.05:d;if(q>=best||way&&(on<=0||d>far+s.w))continue;best=q;at_=a;for(let k=0;k<3;k++)AT[k]=PT[k];AT[3]=d;AT[4]=off;AT[5]=a;}
  return best<1e9;},/** Where that fish of the loop is now, into `o` (the ribbon as the shader lays it: at). */place=(a0:number,o:Float64Array)=>{const t=(m.uniforms.uTime.value-m.uniforms.uShift.value)*s.speed/((s.rx+s.rz)/2),a=a0+t,w=1+.12*Math.sin(a*3+s.turn*5),x=Math.cos(a)*s.rx*w,z=Math.sin(a)*s.rz*w,C=Math.cos(s.turn),S=Math.sin(s.turn);o[0]=x*C+z*S+s.x;o[1]=Math.sin(a*2+s.turn*3)*s.ry+s.y;o[2]=z*C-x*S+s.z;};
 return{mesh,s,R,n,seek,place,/** The whole shoal swims somewhere else (only while nobody sees it). */to(x:number,y:number,z:number){s.x=x;s.y=y;s.z=z;for(let k=0;k<n;k++){A[k*4]=x;A[k*4+1]=y;A[k*4+2]=z;}for(const g of geos){g.boundingSphere!.center.set(x,y,z);(g.getAttribute('fA') as T.InstancedBufferAttribute).needsUpdate=true;}},near:triangles(built.near),far:triangles(built.far),
  /** Which shape, or none: by how near the ribbon can be to the eye. */
  look(c:{x:number;y:number;z:number},sight:number){const far=len(s.x-c.x,s.y-c.y,s.z-c.z)-R;mesh.visible=far<sight;/* past this each fish has its simple shape already (melt: twenty of its lengths, some 30 points long on the glass): nobody sees the models change */if(mesh.visible)mesh.geometry=geos[tier>1||far>FULL||nearest(c)>FULL?1:0];},
  dispose(){for(const g of geos)untwin(g,OWN);}};}
export type ShoalMesh=ReturnType<typeof createShoal>;
/** What `seek` found (see there). */
export const AT=new Float64Array(6);const PT=new Float64Array(3);
