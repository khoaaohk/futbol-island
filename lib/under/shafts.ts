/** The sunlight that falls through a hole: into the caves, into the hidden crowns of stone. One draw for all in sight, one look into a picture a pixel. */
import * as T from 'three';
import type {WaterUniforms} from './water';
/** x, y of the sand, z, radius, height. */
export type Shaft=[number,number,number,number,number];
const MAX=10;
export function createShafts(U:WaterUniforms){const c=new T.CylinderGeometry(1,1,1,18,4,true).translate(0,.5,0),g=new T.InstancedBufferGeometry(),s=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4),h=new T.InstancedBufferAttribute(new Float32Array(MAX),1);
 g.setIndex(c.index);g.setAttribute('position',c.getAttribute('position'));g.setAttribute('iS',s);g.setAttribute('iH',h);g.instanceCount=0;
 // seen from inside as well as from outside, and only one wall of it is ever painted
 const m=new T.ShaderMaterial({uniforms:U,side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:/* glsl */`
attribute vec4 iS;attribute float iH;uniform vec2 uSlant;varying vec3 vP;varying vec3 vN;
void main(){vec3 p=position;vec2 lean=uSlant*.07;/* narrow at the hole, wider on its way down: what leans over the hole stays out of it (a stone inside the beam had a hard dark patch) */float r=iS.w*(1.28-.72*p.y);vP=iS.xyz+vec3(p.x*r+lean.x*p.y*iH,p.y*iH,p.z*r+lean.y*p.y*iH);vN=vec3(p.x,p.y,p.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
fragmentShader:/* glsl */`
uniform vec3 uCam,uRayC,uUp;uniform float uTime,uRay;uniform sampler2D uTex;varying vec3 vP,vN;
void main(){vec2 d=normalize(vP.xz-uCam.xz),n=normalize(vN.xz);float f=abs(dot(n,d)),L=distance(vP,uCam);f*=f;
 float s=.45+.95*smoothstep(.30,.70,texture2D(uTex,vN.xz*.33+uTime*vec2(.011,-.008)).g);
 f*=s*smoothstep(0.,.10,vN.y)*(1.-smoothstep(.44,.96,vN.y))*exp(-L*.030)*smoothstep(.8,4.5,L)*uRay;
 gl_FragColor=vec4(sqrt(max(vec3(0.),uRayC*.34+uUp*.42))*f*.62,1.);}`});
 const mesh=new T.Mesh(g,m);mesh.name='under-shafts';mesh.frustumCulled=false;mesh.renderOrder=6;mesh.visible=false;
 return{mesh,set(l:readonly Shaft[]){const n=Math.min(MAX,l.length);for(let i=0;i<n;i++){s.setXYZW(i,l[i][0],l[i][1],l[i][2],l[i][3]);h.setX(i,l[i][4]);}s.needsUpdate=h.needsUpdate=true;g.instanceCount=n;mesh.visible=n>0;},dispose(){g.dispose();m.dispose();}};}
