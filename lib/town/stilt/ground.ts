/** What ties the house to the sea (Khoa, Dec 31 2026: "looks like nandos is just floating"): two thin pictures on the water, from every height and distance. No second pass, no picture file.
 *   sheet   the shade it throws away from the sun, darkest right under the decks, and a ring of froth round every post and rock that breathes with the swell
 *   mirror  the far form's own triangles laid on the water along the eye's ray: what stands over the water as it mirrors there (broken by the ripples, gone with the height), what goes down into it as one sees it through the water */
import * as T from 'three';
import {WATER_UNIFORMS} from '../../graphics/waterSurface';
import {comicKeepTargetAlpha} from '../../graphics/comicLook';
import {FLOORS,POSTS,ROCKS,WATER} from './plan';
import {skyAt,sunAt} from './kit';
const f=(n:number)=>n.toFixed(3);
export function groundSheet(){const P:number[]=[],Q:number[]=[],I:number[]=[],q=1.25,x0=-17,z0=-24,nx=44,nz=34,k:number[]=[];
 const deck=(u:number,v:number)=>{let m=9;for(const g of FLOORS)if(g.y<2)m=Math.min(m,Math.hypot(Math.max(g.r[0]-u,0,u-g.r[1]),Math.max(g.r[2]-v,0,v-g.r[3])));return Math.max(0,1-m/1.5);};
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const u=x0+i*q,v=z0+j*q;let s=0;for(const [a,c] of [[0,0],[.45,.45],[-.45,.45],[.45,-.45],[-.45,-.45]])s+=sunAt([u+a,WATER,v+c],.1)?0:.2;for(const r of ROCKS)if(Math.hypot((u-r.u-.8)/1.25,v-r.v+.5)<r.r)s=Math.max(s,.7);
   const e=i===0||j===0||i===nx||j===nz?0:Math.min(1,s*.62+deck(u,v)*.50+(1-skyAt([u,WATER+.1,v]))*.25);k.push(e);P.push(u,WATER+.015,v);Q.push(e,0,0,0);}
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i;if(k[a]+k[a+1]+k[a+nx+1]+k[a+nx+2]>.02)I.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2);}
 const ring=(u:number,v:number,r:number,w:number)=>{const i=P.length/3;for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){P.push(u+x*r*1.5,WATER+.03,v+y*r*1.5*w);Q.push(u*1.7+v,x*1.5,y*1.5,r);}I.push(i,i+2,i+1,i,i+3,i+2);};
 for(const p of POSTS)ring(p.u-p.du*.1,p.v-p.dv*.1,p.r*1.9+.22,1);for(const r of ROCKS)ring(r.u,r.v,r.r*1.32,.88);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('aQ',new T.Float32BufferAttribute(Q,4));g.setIndex(I);g.boundingSphere=new T.Sphere(new T.Vector3(3,0,-4),36);
 const m=comicKeepTargetAlpha(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uWaterNight:WATER_UNIFORMS.uWaterNight,uWaterTime:WATER_UNIFORMS.uWaterTime},
  vertexShader:`attribute vec4 aQ;varying vec4 vQ;varying vec2 vP;void main(){vQ=aQ;vec4 w=modelMatrix*vec4(position,1.);vP=w.xz;float d=max(distance(cameraPosition,w.xyz),.01);vec4 mv=viewMatrix*w;mv.xyz*=1.-min(.06,.12/max(d,1.));gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform vec3 uWaterNight;uniform float uWaterTime;varying vec4 vQ;varying vec2 vP;void main(){float t=uWaterTime,a,n=clamp((1.-uWaterNight.y)/.225,0.,1.);vec3 c;
 if(vQ.w<.01){float w=.13*sin(vP.x*2.1+t*1.1+1.6*sin(vP.y*1.3-t*.3))+.11*sin(vP.y*2.9-t*1.3+vP.x);a=smoothstep(.06,.85,vQ.x+w*step(.01,vQ.x))*mix(.56,.46,n);c=vec3(.004,.07,.15);}
 else{float r=length(vQ.yz),q=atan(vQ.z,vQ.y),s=.72+.05*sin(t*1.1+vQ.x),e=s+.09*sin(q*3.+t*.9+vQ.x)+.06*sin(q*7.-t*1.3+vQ.x),b=.17+.08*sin(q*4.-t*.7+vQ.x*2.);a=smoothstep(e+b,e+b*.55,r)*smoothstep(e-b-.12,e-b*.3,r)*(.62+.2*sin(q*2.+t+vQ.x));
  /* a second, thinner one that runs out */float o=fract(t*.16+vQ.x*.37),e2=.8+.6*o;a=max(a,(1.-smoothstep(.02,.07,abs(r-e2-.05*sin(q*5.+vQ.x))))*(1.-o)*smoothstep(0.,.2,o)*.45*step(-.2,sin(q*3.+vQ.x*2.+o*2.)));a*=1.-.5*n;c=mix(vec3(.90,1.,.99),vec3(.95,.82,.80),n);}
 if(a<.004)discard;gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a);}`}));m.blendSrc=T.OneFactor;m.name='stilt-ground';return {g,m};}
/** Draws the far form's geometry a second time, flat on the water. */
export function mirrorMaterial(){const m=comicKeepTargetAlpha(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uWaterNight:WATER_UNIFORMS.uWaterNight,uWaterTime:WATER_UNIFORMS.uWaterTime},
  vertexShader:`attribute vec3 color;varying vec3 vC;varying vec4 vR;void main(){vec4 w=modelMatrix*vec4(position,1.);const float S=${f(WATER)};float h=w.y-S,eye=cameraPosition.y-S,low=-max(abs(h),.001);vec3 to=vec3(w.x,S+low,w.z)-cameraPosition;/* the place on the water where the eye's ray meets it */float k=eye/(eye-low);vec3 p=cameraPosition+to*k;p.y=S+.022;
  vC=color*color;vR=vec4(p.xz-modelMatrix[3].xz,h,length(p-cameraPosition));vec4 mv=viewMatrix*vec4(p,1.);mv.xyz*=1.-min(.05,.10/max(vR.w,1.));gl_Position=eye<.15?vec4(2.,2.,2.,1.):projectionMatrix*mv;}`,
  fragmentShader:`uniform vec3 uWaterNight;uniform float uWaterTime;varying vec3 vC;varying vec4 vR;void main(){float t=uWaterTime,n=clamp((1.-uWaterNight.y)/.225,0.,1.),h=abs(vR.z);
 /* soft patches that lie on the water itself and drift with it (Khoa, Dec 31 2026, over the strokes before, which were measured along each corner's own line of sight: dark scratches up and down): three long ripples that bend each other, the same for every piece, so what lies over one another breaks at the same places */
  vec2 p=vR.xy;float y=p.y+.5*sin(p.x*.55+t*.4),w=.48*sin(y*2.3+t*.9+1.1*sin(p.x*.8-t*.3))+.32*sin(y*4.1-t*1.3+p.x*1.1)+.20*sin(p.x*1.7+y*1.2+t*.7),e=.55+fwidth(y)*2.;
  /* from close by one sees the posts through the water themselves, and the mirror is only a breath */float by=smoothstep(22.,75.,vR.w),cut=smoothstep(-e,e,w-mix(mix(-.1,-1.1,by),.75,smoothstep(.2,9.,h))),a=(vR.z<0.?.60*by*(1.-smoothstep(.2,3.4,h)):mix(.15,.46,by)*(1.-smoothstep(mix(.3,2.,by),mix(5.5,10.5,by),h)))*cut*smoothstep(260.,170.,vR.w);if(a<.004)discard;
  vec3 c=mix(vec3(.006,.085,.14),vC*mix(vec3(.50,.58,.62),vec3(.40,.34,.40),n),vR.z<0.?.12:.34)*mix(1.,.55,max(0.,n-.7)*3.3);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a);}`}));m.blendSrc=T.OneFactor;m.name='stilt-mirror';return m;}
