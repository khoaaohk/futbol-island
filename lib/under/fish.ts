/** The schools: one model, one draw for each fineness, all the swimming is worked out on the graphics chip. A school runs along its own
 *  loop like a ribbon (or turns on the spot like a slow whirl) and opens round the diver. */
import * as T from 'three';
import {FINISH,WATER_GLSL,type WaterUniforms} from './water';
import {dice} from './shapes';
export type School={x:number;y:number;z:number;/** The loop's half sizes. */rx:number;rz:number;ry:number;turn:number;n:number;/** How much of the loop it fills (1 = a full ring). */fill:number;/** Half thickness of the ribbon (m). */w:number;speed:number;size:number;tall:number;colours:[string,string,string];/** 0 plain, 1 bands, 2 line. */mark:0|1|2;near?:boolean};
function fishGeometry(fine:boolean){
 // rings along the body (z: nose .5 .. tail -.34), then tail and two fins as flat leaves
 const R:[number,number,number][]=fine?[[.46,.035,.03],[.30,.15,.075],[.08,.20,.10],[-.16,.13,.065],[-.36,.035,.02]]:[[.46,.02,.02],[.12,.19,.09],[-.34,.03,.02]],seg=fine?6:4,p:number[]=[],ix:number[]=[],w=seg+1;
 for(const [z,h,b] of R)for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2+Math.PI/2;p.push(Math.cos(a)*b,Math.sin(a)*h,z);}
 for(let j=0;j<R.length-1;j++)for(let i=0;i<seg;i++){const q=j*w+i;ix.push(q,q+1,q+w+1,q,q+w+1,q+w);}
 const leaf=(...v:number[])=>{const b=p.length/3;p.push(...v);for(let i=1;i<v.length/3-1;i++)ix.push(b,b+i,b+i+1);};
 leaf(0,.0,-.30,0,.21,-.60,0,.07,-.50,0,-.07,-.50,0,-.21,-.60);leaf(0,.17,.20,0,.29,-.06,0,.12,-.22);if(fine){leaf(0,-.16,.06,0,-.25,-.12,0,-.10,-.20);leaf(.08,-.02,.16,.21,-.09,.0,.07,-.07,.04);leaf(-.08,-.02,.16,-.21,-.09,.0,-.07,-.07,.04);}
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(p),3));g.setIndex(ix);g.computeVertexNormals();return g;}
export function createFish(U:WaterUniforms,schools:readonly School[],share=1){
 const m=new T.ShaderMaterial({uniforms:{...U,uShift:{value:0}},side:T.DoubleSide,vertexShader:/* glsl */`
attribute vec4 fA,fB,fC;attribute vec4 fD;attribute vec3 fE,fF,fG;
uniform float uTime,uShift;uniform vec3 uDiver,uCam;varying vec3 vP,vN,vL,vA,vB,vC;varying float vM;
// fA loop middle + turn | fB rx rz ry speed | fC phase, across, up, seed | fD size tall mark wobble
vec3 at(float t){float a=fC.x+(t-uShift)*fB.w;float w=1.+.12*sin(a*3.+fA.w*5.);vec3 q=vec3(cos(a)*fB.x*w,sin(a*2.+fA.w*3.)*fB.z,sin(a)*fB.y*w);
 vec3 r=normalize(vec3(cos(a)*fB.y,0.,sin(a)*fB.x));q+=r*fC.y+vec3(0.,fC.z,0.);q+=.12*fD.w*sin(t*vec3(.9,1.3,.7)+fC.w*vec3(9.,5.,7.));
 float c=cos(fA.w),s=sin(fA.w);q=vec3(q.x*c+q.z*s,q.y,q.z*c-q.x*s)+fA.xyz;
 vec3 d=q-uDiver;float l=length(d);q+=d/max(l,.05)*(1.-smoothstep(.6,4.6,l))*2.5;q.y=min(q.y,-.35);return q;}
void main(){float sp=sign(fB.w);vec3 o=at(uTime),f=normalize(at(uTime+.18)-o);
 vec3 r=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,r);vec3 p=position;vL=p;p.y*=fD.y;
 float wag=sin(uTime*(9.-fD.x*3.)*(.8+.4*fC.w)+fC.w*40.+p.z*4.)*(.42-p.z)*(.42-p.z)*.34;p.x+=wag;
 vP=o+(r*p.x+u*p.y+f*p.z)*fD.x;vN=r*normal.x+u*normal.y/fD.y+f*normal.z;vA=fE;vB=fF;vC=fG;vM=fD.z;
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
 fragmentShader:WATER_GLSL(0)+/* glsl */`varying vec3 vP,vN,vL,vA,vB,vC;varying float vM;
void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
 vec3 a=mix(vB,vA,smoothstep(-.035,.035,vL.y+.02));
 float band=vM<.5?0.:vM<1.5?max(smoothstep(.055,.035,abs(vL.z-.20)),smoothstep(.055,.035,abs(vL.z+.06))):smoothstep(.045,.03,abs(vL.y-.015))*step(vL.z,.3);
 a=mix(a,vC,max(band,smoothstep(-.30,-.34,vL.z)));
 float e=length(vec2(vL.z-.335,(vL.y-.035)*1.05));a=mix(a,vec3(1.),smoothstep(.052,.044,e));a=mix(a,vec3(.01,.02,.05),smoothstep(.032,.024,e));
 vec3 l=lightUp(a,n,vP,1.);l+=a*uUp*.12;gl_FragColor=vec4(inWater(l,vP),1.);${FINISH}}`});
 const group=new T.Group(),geos:T.BufferGeometry[]=[];group.name='under-fish';
 const base={near:fishGeometry(true),far:fishGeometry(false)};geos.push(base.near,base.far);
 for(const one of schools){const near=!!one.near,list=[one];let n=0;for(const s of list)n+=Math.max(4,Math.round(s.n*share));if(!n)continue;
  const g=new T.InstancedBufferGeometry(),src=near?base.near:base.far,A=new Float32Array(n*4),B=new Float32Array(n*4),C=new Float32Array(n*4),D=new Float32Array(n*4),E=new Uint8Array(n*3),F=new Uint8Array(n*3),G=new Uint8Array(n*3);let k=0;g.setIndex(src.index);for(const a of ['position','normal'])g.setAttribute(a,src.getAttribute(a));
  list.forEach((s)=>{const r=dice(geos.length*77+5),c=s.colours.map(h=>new T.Color(h)),N=Math.max(4,Math.round(s.n*share));
   for(let i=0;i<N;i++,k++){const a=r()*6.283,w=Math.sqrt(r())*s.w,taper=s.fill<.9?Math.sin(Math.PI*(i+.5)/N)*.7+.3:1,z=s.size*(.8+r()*.4);A.set([s.x,s.y,s.z,s.turn],k*4);B.set([s.rx,s.rz,s.ry,s.speed/((s.rx+s.rz)/2)],k*4);C.set([(i+r())/N*6.283*s.fill,Math.cos(a)*w*taper,Math.sin(a)*w*taper*(s.fill>.9?1.6:.75),r()],k*4);D.set([z,s.tall,s.mark,1],k*4);
    [E,F,G].forEach((b,j)=>{b[k*3]=c[j].r*255;b[k*3+1]=c[j].g*255;b[k*3+2]=c[j].b*255;});}});
  ([['fA',A,4],['fB',B,4],['fC',C,4],['fD',D,4],['fE',E,3],['fF',F,3],['fG',G,3]] as [string,Float32Array|Uint8Array,number][]).forEach(([nm,v,z])=>g.setAttribute(nm,new T.InstancedBufferAttribute(v,z,v instanceof Uint8Array)));
  g.instanceCount=n;const mesh=new T.Mesh(g,m);g.boundingSphere=new T.Sphere(new T.Vector3(one.x,one.y,one.z),Math.max(one.rx,one.rz)*1.15+one.w+3);mesh.name='under-fish-'+(near?'near':'far');group.add(mesh);geos.push(g);}
 return{group,
  /** All schools are at the start of their run at time t. */
  meet(t:number){m.uniforms.uShift.value=t;},dispose(){geos.forEach(g=>g.dispose());m.dispose();}};}
