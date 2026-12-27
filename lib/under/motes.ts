/** The small life of the water in one draw: drifting specks round the eye, bubble springs, the diver's breath; and the halos of the lamps. */
import {PASS_GLSL,PASSING} from './life/passing';
import * as T from 'three';
import {WATER_GLSL,type WaterUniforms} from './water';
import {dice} from './shapes';
export const BREATH=140;
export function createMotes(U:WaterUniforms,vents:readonly {x:number;y:number;z:number}[],lost:readonly {x:number;y:number;z:number}[],specks:number,/** So many chimneys may smoke at once. */stacks=0){
 const each=34,PUFFS=16,n=specks+vents.length*each+lost.length*7+stacks*PUFFS+BREATH,p=new Float32Array(n*3),k=new Float32Array(n*4),r=dice(3);let i=0;
 for(let q=0;q<specks;q++,i++){p.set([r()*30,r()*30,r()*30],i*3);k.set([0,r(),r(),r()],i*4);}
 for(const v of vents)for(let q=0;q<each;q++,i++){p.set([v.x,v.y,v.z],i*3);k.set([1,q/each,r(),r()],i*4);}
 for(const v of lost)for(let q=0;q<7;q++,i++){p.set([v.x,v.y,v.z],i*3);k.set([1.5,q/7,r(),r()],i*4);}
 /* smoke of the deep chimneys: soft dark clouds; none until one stands near (a point above the line is not drawn) */const s0=i;for(let v=0;v<stacks;v++)for(let q=0;q<PUFFS;q++,i++){p[i*3+1]=99;k.set([3,q/PUFFS,r(),r()],i*4);}
 const b0=i;for(let q=0;q<BREATH;q++,i++)k.set([2,-99,r(),r()],i*4);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage));g.setAttribute('aK',new T.BufferAttribute(k,4).setUsage(T.DynamicDrawUsage));
 const m=new T.ShaderMaterial({uniforms:{...U,uPx:{value:900},uRush:{value:0},/** So far the water has carried them (m). */uDrift:{value:new T.Vector3()},uPass:PASSING},transparent:true,depthWrite:false,vertexShader:/* glsl */`
attribute vec4 aK;uniform float uTime,uPx,uRush;uniform vec3 uCam,uDrift;${PASS_GLSL}varying float vA,vB;varying vec3 vD;varying vec3 vP;
void main(){vec3 p=position;float s,a;vB=1.;
 if(aK.x<.5){p+=vec3(sin(uTime*.21+aK.y*30.),uTime*-.05+sin(uTime*.3+aK.z*20.)*.4,cos(uTime*.17+aK.w*30.))*.9;p=mod(p+uDrift-uCam+15.,30.)-15.+uCam;/* somebody large goes by: they are carried round and after it (wake.ts) */if(uPass.w>.05){vec4 b=passing(p);float w=b.w*b.w*min(1.4,.25*uPass.w);p+=(b.xyz*.5+cross(b.xyz,vec3(sin(aK.y*9.),1.,cos(aK.z*7.)))*sin(uTime*1.9+aK.w*6.))*w;}float d=distance(p,uCam);s=(.018+.022*aK.y)*(1.+.9*uRush);a=min(1.,.55*(1.+.9*uRush))*(1.-smoothstep(9.,14.5,d))*smoothstep(.6,2.2,d);vB=0.;}
 else if(aK.x<1.7){float L=aK.x<1.2?1.:.45,top=-p.y,T=top/(1.15+.3*aK.z)/(aK.x<1.2?1.:1.),u=fract(aK.y+uTime/T);float h=u*top;p.y+=h;float sp=(.10+h*.045)*L;p.x+=sin(aK.z*40.+uTime*2.3+h*1.4)*sp+(aK.w-.5)*sp*2.;p.z+=cos(aK.w*40.+uTime*2.+h*1.2)*sp+(aK.z-.5)*sp*2.;s=(.05+.11*aK.w*aK.w)*(1.+h*.05)*L*1.15;a=.85*smoothstep(0.,.03,u);}
 else if(aK.x>2.5){float u=fract(aK.y+uTime*.085),h=u*13.;p.y+=h;p.x+=.9*u*u*sin(aK.z*20.+uTime*.35)*2.+u*2.2+(aK.z-.5)*u*2.4;p.z+=.9*u*u*cos(aK.w*20.+uTime*.3)*2.+(aK.w-.5)*u*2.4;s=(.95+4.6*u*(1.-.28*u))*(.85+.3*aK.z);float d=distance(p,uCam);a=.86*smoothstep(0.,.05,u)*(1.-smoothstep(.45,1.,u))*smoothstep(1.2,4.5,d);vB=2.+u;}
 else{float t=uTime-aK.y;p.y+=t*1.25+t*t*.12;p.x+=sin(aK.z*30.+t*4.)*.10*min(1.,t);p.z+=cos(aK.w*30.+t*3.4)*.10*min(1.,t);s=(.035+.075*aK.z)*(aK.z>1.?1.2+.4*min(1.,t):.6+min(1.,t));a=t<0.||t>5.?0.:.9*(1.-smoothstep(3.6,5.,t))*smoothstep(.5,1.7,distance(p,uCam));}
 if(p.y>-.03)a=0.;vP=p;vA=a;vec4 q=projectionMatrix*viewMatrix*vec4(p,1.);gl_Position=a<=0.?vec4(2.,2.,2.,1.):q;gl_PointSize=max(1.5,s*uPx/q.w);if(vB>1.5)gl_PointSize=min(190.,gl_PointSize);
 /* in a boost the specks are drawn out a little, away from the middle of the picture (they were white lines, ten times as long: owner, Dec 26 2026, "maybe don't use those lines") */vD=vec3(1.,0.,1.);if(vB<.5&&uRush>.01){vec2 e=vec2(q.x*projectionMatrix[1][1]/projectionMatrix[0][0],q.y)/max(.1,q.w);float o=length(e);vD=vec3(e/max(o,.001),1.+2.5*uRush*smoothstep(.12,.55,o));gl_PointSize=min(130.,gl_PointSize*vD.z);}}`,
 fragmentShader:WATER_GLSL(0)+/* glsl */`varying float vA,vB;varying vec3 vP,vD;
void main(){vec2 q=gl_PointCoord*2.-1.;q=vec2(q.x*vD.x-q.y*vD.y,(q.x*vD.y+q.y*vD.x)*vD.z);float r=length(q);if(r>1.)discard;vec3 v=vP-uCam;float L=length(v);vec3 t=waterTint(v/L);
 if(vB>1.5){float u=vB-2.;vec2 g=gl_PointCoord-.5;float n=.5+.25*sin(g.x*9.+vP.y*1.7)+.25*cos(g.y*8.-vP.x*1.3);vec3 c=mix(vec3(.030,.026,.040),t*.60,clamp(L*.013+u*.26,0.,.86))+vec3(1.15,.34,.07)*pow(1.-u,9.)*(1.-r)*exp(-L*.03);gl_FragColor=vec4(c,vA*pow(1.-r*r,1.6)*(.62+.6*n)*exp(-L*.012));}else{
 vec3 w=.25+.75*uFill;float ring=smoothstep(.62,.88,r)*(1.-smoothstep(.93,1.,r)),hi=smoothstep(.30,.12,length(q-vec2(-.34,-.38)));
 float a=vB>.5?(ring*.75+hi+.10)*vA:vA*(1.-r*r);vec3 c=vB>.5?mix(t*1.5+.12*w,w,hi*.9+ring*.35):mix(t*1.2+.32*uFill,w,clamp((vD.z-1.)*.25,0.,.85));
 gl_FragColor=vec4(c,a*exp(-L*.035));}
#include <colorspace_fragment>
}`});
 const e=new T.Points(g,m);e.frustumCulled=false;e.renderOrder=30;e.name='under-motes';let next=0;
 return{points:e,
  /** The springs and the strings of bubbles stand on the floor as it is known now. */
  settle(v:readonly {y:number}[],l:readonly {y:number}[]){let j=specks;for(const b of v)for(let q=0;q<each;q++,j++)p[j*3+1]=b.y;for(const b of l)for(let q=0;q<7;q++,j++)p[j*3+1]=b.y;const a=g.getAttribute('position') as T.BufferAttribute;a.clearUpdateRanges();a.needsUpdate=true;},
  /** The mouths that smoke now (at most `stacks`; none = no smoke). */
  smoke(l:readonly (readonly [number,number,number])[]){for(let v=0;v<stacks;v++)for(let q=0;q<PUFFS;q++)p.set(l[v]??[0,99,0],(s0+v*PUFFS+q)*3);const a=g.getAttribute('position') as T.BufferAttribute;a.clearUpdateRanges();a.needsUpdate=true;},
  size(h:number,fov:number){m.uniforms.uPx.value=h/(2*Math.tan(fov*Math.PI/360));},/** 0..1: a boost, the water streaks past the lens. */rush(v:number){m.uniforms.uRush.value=v;},/** The water runs (m/s; the Current draws you, or carries you along): the specks go with it. */drift(v:{x:number;y:number;z:number},dt:number){const d=m.uniforms.uDrift.value as T.Vector3;d.set((d.x+v.x*dt)%30,(d.y+v.y*dt)%30,(d.z+v.z*dt)%30);},
  /** A breath: a few bubbles from (x, y, z). `big` > 1 = a wake: larger ones, all there at once. */
  puff(x:number,y:number,z:number,t:number,count=5,wide=1,big=1){for(let q=0;q<count;q++){const j=b0+next,a=next*2.4;next=(next+1)%BREATH;p[j*3]=x+(wide>1?Math.cos(a)*.07*wide:(q%3-1)*.05);p[j*3+1]=y+(wide>1?Math.sin(a*1.7)*.07*wide:0);p[j*3+2]=z+(wide>1?Math.sin(a)*.07*wide:(q%2-.5)*.07);k[j*4+1]=t+(big>1?0:q*.07);k[j*4+2]=big>1?1.01+(big-1)*(.35+.65*((next*.618)%1)):(next*.618)%1;}for(const [n2,s] of [['position',3],['aK',4]] as const){const a=g.getAttribute(n2) as T.BufferAttribute;a.clearUpdateRanges();a.addUpdateRange(b0*s,BREATH*s);a.needsUpdate=true;}},
  dispose(){g.dispose();m.dispose();}};}
/** Soft light round every lamp (added to what is behind it). */
export function createHalos(U:WaterUniforms,max:number){
 const p=new Float32Array(max*3),c=new Uint8Array(max*3),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3,true));g.setDrawRange(0,0);let n=0;
 const m=new T.ShaderMaterial({uniforms:{...U,uPx:{value:900}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:/* glsl */`attribute vec3 color;uniform float uTime,uPx,uBio;uniform vec3 uCam;varying vec3 vC;void main(){vec3 o=uCam-position;float L=length(o);vec4 q=projectionMatrix*viewMatrix*vec4(position,1.),k=projectionMatrix*viewMatrix*vec4(position+o*min(1.3/max(L,.1),.35),1.);/* it lies a little nearer than its lamp: the sand cut its lower half off along a hard line */vC=color*exp(-L*.045)*(.75+.25*sin(uTime*1.3+position.x*.7+position.z*.5))*(1.+uBio*.45)*smoothstep(1.,4.,L);gl_Position=L>46.?vec4(2.,2.,2.,1.):vec4(q.xy,k.z/k.w*q.w,q.w);gl_PointSize=min(260.,2.7*uPx/q.w);}`,
 fragmentShader:'varying vec3 vC;void main(){float r=length(gl_PointCoord*2.-1.);float a=max(0.,1.-r);gl_FragColor=vec4(vC*a*a*.42,1.);}'});
 const e=new T.Points(g,m);e.frustumCulled=false;e.renderOrder=28;e.visible=false;e.name='under-halos';
 return{points:e,size(h:number,fov:number){m.uniforms.uPx.value=h/(2*Math.tan(fov*Math.PI/360));},
  get count(){return n;},/** Start again from none. */clear(){n=0;g.setDrawRange(0,0);e.visible=false;},
  add(x:number,y:number,z:number,col:T.Color){if(n>=max)return;p.set([x,y,z],n*3);c.set([col.r*255,col.g*255,col.b*255],n*3);n++;g.setDrawRange(0,n);e.visible=true;for(const a of ['position','color'])g.getAttribute(a).needsUpdate=true;},dispose(){g.dispose();m.dispose();}};}
