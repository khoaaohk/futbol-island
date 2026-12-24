/** The sea floor you see: one mesh a piece, made from the piece's ready heights. Sand, rock and living crust are painted by the shader. */
import * as T from 'three';
import {depthOf,type Piece} from './tile';
import {FINISH,WATER_GLSL,glColor,type WaterUniforms} from './water';
import {ORIGIN} from './stretch';

export function groundMaterial(U:WaterUniforms,rays:number){return new T.ShaderMaterial({uniforms:U,vertexShader:/* glsl */`
attribute vec3 aG;varying vec3 vP,vN,vG;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=normal;vG=aG;gl_Position=projectionMatrix*viewMatrix*p;}`,
fragmentShader:WATER_GLSL(rays)+/* glsl */`
varying vec3 vP,vN,vG;
uniform sampler2D uCarpet;uniform vec4 uShade;
void main(){
 vec2 q=vP.xz;vec4 a=texture2D(uTex,q*.043),b=texture2D(uTex,mat2(.8,.6,-.6,.8)*q*.13),c=texture2D(uTex,q*.37);
 float grain=c.a,rip=b.b,cloud=a.g;vec3 n=normalize(vN);
 // sand: warm and clean; long ripples in calm places, broad soft swells of tone, nothing that looks like a stain
 float calm=smoothstep(.38,.60,cloud)*(1.-smoothstep(.1,.4,vG.r))*(1.-smoothstep(.02,.16,1.-n.y));
 vec3 sand=mix(${glColor('#eadec8')},${glColor('#f9f0df')},smoothstep(.2,.8,cloud*.75+grain*.35));sand*=mix(1.,.88+.17*rip,calm);sand*=.96+.08*grain;
 vec3 rock=mix(${glColor('#5f6a94')},${glColor('#8f97b4')},smoothstep(.3,.7,grain*.2+b.g*.5+c.g*.3));
 vec3 alb=mix(sand,rock,smoothstep(.40,.62,vG.r+(b.g-.5)*.46+(c.g-.5)*.16));
 // the living turf at the foot of the gardens: one quiet colour a place, soft edges, no single dots out on the sand
 vec4 k=texture2D(uCarpet,q*.70);float grow=vG.g+(b.g-.5)*.55,on=smoothstep(.46,.72,grow);
 float fam=texture2D(uTex,q*.019+.4).g;
 vec3 co=mix(${glColor('#86a98a')},${glColor('#4f9c98')},smoothstep(.40,.47,fam));co=mix(co,${glColor('#c0958c')},smoothstep(.55,.62,fam));
 co*=(.66+.40*k.a)*(.94+.12*k.b);alb=mix(alb,co,on*.92);
 n.xz+=(rip-.5)*calm*vec2(-.10,.16)+(k.rg-.5)*on*.4;n=normalize(n);
 /* the waves let the sun through in some places and not in others: wide fields of light and shade */float roof=smoothstep(.82,1.,vG.b);vec3 l=lightUp(alb,n,vP,1.-vG.b*.55)*(1.-.52*roof)*(.80+.26*smoothstep(.34,.60,cloud)),sh=vP-uShade.xyz;l*=1.-uShade.w*exp(-dot(sh,sh)*.42);
 /* pale warm sand with a crisp net of light: the water's green is taken back a little (bare), the shade between the lines goes down, the lines up; then a soft shoulder, so close to the lens nothing burns out */
 float bare=(1.-smoothstep(.40,.62,vG.r))*(1.-on*.8),deep=exp(vP.y*.058),line=gNet/(deep*(.45+.55*smoothstep(1.,4.5,-vP.y)));
 l*=mix(vec3(1.),mix(vec3(1.,1.,1.),vec3(1.17,1.02,.90),min(1.,uKey.x))*(.87+(.28+.24*min(1.,uKey.x))*smoothstep(.20,.85,line)*(.35+.65*deep)),bare*(1.-.6*roof));
 float br=dot(l,vec3(.3,.55,.15)),hi=max(0.,br-.46);l*=(min(br,.46)+hi/(1.+hi*1.9))/max(br,.001);
 gl_FragColor=vec4(inWater(l,vP),1.);${FINISH}}`});}

const grids=new Map<number,T.BufferAttribute>();
function gridIndex(n:number){let g=grids.get(n);if(!g){const w=n+1,a=new Uint16Array(n*n*6);let k=0;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const q=j*w+i;a[k++]=q;a[k++]=q+w+1;a[k++]=q+1;a[k++]=q;a[k++]=q+w;a[k++]=q+w+1;}
 // the hem: each side goes 3 m down, so two pieces of different fineness never show a gap
 const hem=new Uint16Array(n*4*6);let h=0;const base=w*w;for(let s=0;s<4;s++)for(let i=0;i<n;i++){const top=(t:number)=>s===0?t:s===1?n*w+t:s===2?t*w:t*w+n,a0=top(i),a1=top(i+1),b0=base+s*w+i;for(const v of [a0,b0,a1,a1,b0,b0+1])hem[h++]=v;}
 const all=new Uint16Array(a.length+hem.length);all.set(a);all.set(hem,a.length);g=new T.BufferAttribute(all,1);grids.set(n,g);}return g;}
/** `into` = a piece that was taken away: its buffers are used again, so nothing new is made while you travel. */
export function groundGeometry(p:Piece,into?:T.BufferGeometry){
 const n=p.n,w=n+1,m=w*w+w*4,A=(k:string)=>into?.getAttribute(k).array,pos=(A('position') as Float32Array)??new Float32Array(m*3),nor=(A('normal') as Int8Array)??new Int8Array(m*4),gr=(A('aG') as Uint8Array)??new Uint8Array(m*3),e=p.step*2;
 const write=(k:number,i:number,j:number,drop:number)=>{const y=-depthOf(p,i,j);pos[k*3]=p.x0-ORIGIN.x+i*p.step;pos[k*3+1]=y-drop;pos[k*3+2]=p.z0-ORIGIN.z+j*p.step;
  const a=depthOf(p,i+1,j)-depthOf(p,i-1,j),b=depthOf(p,i,j+1)-depthOf(p,i,j-1),l=Math.hypot(a,e,b);nor[k*4]=a/l*127;nor[k*4+1]=e/l*127;nor[k*4+2]=b/l*127;const g=(j*w+i)*3;gr[k*3]=p.ground[g];gr[k*3+1]=p.ground[g+1];gr[k*3+2]=p.ground[g+2];};
 for(let j=0;j<w;j++)for(let i=0;i<w;i++)write(j*w+i,i,j,0);
 for(let i=0;i<w;i++){write(w*w+i,i,0,3);write(w*w+w+i,i,n,3);write(w*w+w*2+i,0,i,3);write(w*w+w*3+i,n,i,3);}
 if(into){for(const k of ['position','normal','aG'])into.getAttribute(k).needsUpdate=true;into.computeBoundingSphere();return into;}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,4,true));g.setAttribute('aG',new T.BufferAttribute(gr,3,true));g.setIndex(gridIndex(n));g.computeBoundingSphere();return g;}
