/** The sea floor you see: one mesh a piece, made from the piece's ready heights. Sand, rock and living crust are painted by the shader. */
import * as T from 'three';
import {depthOf,type Piece} from './tile';
import {FINISH,WATER_GLSL,glColor,type WaterUniforms} from './water';
import {ORIGIN} from './stretch';

export function groundMaterial(U:WaterUniforms,rays:number){return new T.ShaderMaterial({uniforms:U,vertexShader:/* glsl */`
attribute vec3 aG;varying vec3 vP,vN,vG;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=normal;vG=aG;gl_Position=projectionMatrix*viewMatrix*p;}`,
fragmentShader:WATER_GLSL(rays)+/* glsl */`
varying vec3 vP,vN,vG;
uniform sampler2D uCarpet;
void main(){
 vec2 q=vP.xz;vec4 a=texture2D(uTex,q*.043),b=texture2D(uTex,mat2(.8,.6,-.6,.8)*q*.13),c=texture2D(uTex,q*.37);
 float grain=c.a,rip=b.b,cloud=a.g;vec3 n=normalize(vN);
 // sand: warm; long ripples in calm places only
 float calm=smoothstep(.40,.60,cloud)*(1.-smoothstep(.1,.4,vG.r))*(1.-smoothstep(.02,.16,1.-n.y));
 vec3 sand=mix(${glColor('#f7dca6')},${glColor('#fff3d6')},smoothstep(.2,.8,cloud*.7+grain*.4));sand*=mix(1.,.86+.20*rip,calm);sand*=.95+.10*grain;
 vec3 rock=mix(${glColor('#66618a')},${glColor('#a08fa6')},smoothstep(.3,.7,grain*.25+b.g*.45+c.g*.3));
 vec3 alb=mix(sand,rock,smoothstep(.47,.53,vG.r+(b.g-.5)*.9+(c.g-.5)*.35));
 // the living carpet: small round corals in families of colour, dark gaps between, thinning out to single dots on the sand
 vec4 k=texture2D(uCarpet,q*.44);float grow=vG.g*1.08+(b.g-.5)*1.5+(a.g-.5)*.9-.27,on=smoothstep(.0,.10,k.a-(1.-grow)*.95)*smoothstep(.27,.40,grow);
 float fam=texture2D(uTex,q*.047+.4).g*1.5+(k.b-.5)*.12-.25;
 vec3 co=mix(${glColor('#cc7a84')},${glColor('#cf9a66')},smoothstep(.34,.36,fam));co=mix(co,${glColor('#4c9a7c')},smoothstep(.45,.47,fam));co=mix(co,${glColor('#8a6cc0')},smoothstep(.56,.58,fam));co=mix(co,${glColor('#d8c083')},smoothstep(.68,.70,fam));
 co*=.86+.30*k.b;alb=mix(alb,co*vec3(.60,.56,.64),smoothstep(.40,.66,grow)*.85);co*=.40+.74*k.a;
 alb=mix(alb,co,on);
 n.xz+=(rip-.5)*calm*vec2(-.10,.16)+(k.rg-.5)*on*.95;n=normalize(n);
 vec3 l=lightUp(alb,n,vP,1.-vG.b*.72);
 gl_FragColor=vec4(inWater(l,vP),1.);${FINISH}}`});}

const grids=new Map<number,T.BufferAttribute>();
function gridIndex(n:number){let g=grids.get(n);if(!g){const w=n+1,a=new Uint16Array(n*n*6);let k=0;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const q=j*w+i;a[k++]=q;a[k++]=q+w+1;a[k++]=q+1;a[k++]=q;a[k++]=q+w;a[k++]=q+w+1;}
 // the hem: each side goes 3 m down, so two pieces of different fineness never show a gap
 const hem=new Uint16Array(n*4*6);let h=0;const base=w*w;for(let s=0;s<4;s++)for(let i=0;i<n;i++){const top=(t:number)=>s===0?t:s===1?n*w+t:s===2?t*w:t*w+n,a0=top(i),a1=top(i+1),b0=base+s*w+i;for(const v of [a0,b0,a1,a1,b0,b0+1])hem[h++]=v;}
 const all=new Uint16Array(a.length+hem.length);all.set(a);all.set(hem,a.length);g=new T.BufferAttribute(all,1);grids.set(n,g);}return g;}
export function groundGeometry(p:Piece){
 const n=p.n,w=n+1,m=w*w+w*4,pos=new Float32Array(m*3),nor=new Int8Array(m*4),gr=new Uint8Array(m*3),e=p.step*2;
 const write=(k:number,i:number,j:number,drop:number)=>{const y=-depthOf(p,i,j);pos[k*3]=p.x0-ORIGIN.x+i*p.step;pos[k*3+1]=y-drop;pos[k*3+2]=p.z0-ORIGIN.z+j*p.step;
  const a=depthOf(p,i+1,j)-depthOf(p,i-1,j),b=depthOf(p,i,j+1)-depthOf(p,i,j-1),l=Math.hypot(a,e,b);nor[k*4]=a/l*127;nor[k*4+1]=e/l*127;nor[k*4+2]=b/l*127;const g=(j*w+i)*3;gr[k*3]=p.ground[g];gr[k*3+1]=p.ground[g+1];gr[k*3+2]=p.ground[g+2];};
 for(let j=0;j<w;j++)for(let i=0;i<w;i++)write(j*w+i,i,j,0);
 for(let i=0;i<w;i++){write(w*w+i,i,0,3);write(w*w+w+i,i,n,3);write(w*w+w*2+i,0,i,3);write(w*w+w*3+i,n,i,3);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,4,true));g.setAttribute('aG',new T.BufferAttribute(gr,3,true));g.setIndex(gridIndex(n));g.computeBoundingSphere();return g;}
