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
uniform sampler2D uReefTop;
void main(){
 vec2 q=vP.xz;vec4 a=texture2D(uTex,q*.043),b=texture2D(uTex,mat2(.8,.6,-.6,.8)*q*.13),c=texture2D(uTex,q*.37);
 float grain=c.a,rip=b.b,cloud=a.g,deep=-vP.y;vec3 n=normalize(vN);
 // the duck dive's floor (lib/surf/duckWorld.ts): pale warm sand in soft ridges, the painted reef lying on it in patches with soft edges, open lanes of sand between them
 float calm=smoothstep(.38,.60,cloud)*(1.-smoothstep(.1,.4,vG.r))*(1.-smoothstep(.02,.16,1.-n.y));
 vec3 g=mix(vec3(.84,.74,.47),vec3(.98,.91,.68),smoothstep(.2,.8,cloud*.6+rip*.25+grain*.25))*(.92+.14*grain)*mix(1.,.90+.14*rip,calm);
 float rock=smoothstep(.40,.62,vG.r+(b.g-.5)*.46+(c.g-.5)*.16);
 vec4 k=texture2D(uCarpet,q*.70),t=texture2D(uReefTop,q*.0417);
 // where the reef lies: near the shore plenty, further down in islands, none in the deep; fields some 30 m wide, so the picture never shows its repeat
 float wide=texture2D(uTex,q*.0173+.31).g,plenty=(1.-smoothstep(10.,17.,deep))*smoothstep(.4,1.4,deep),lie=smoothstep(.62-.24*plenty,.76-.24*plenty,wide+(b.g-.5)*.10)*step(.01,plenty),on=smoothstep(.35,.75,t.a+(b.g-.5)*.5)*lie*(1.-rock);
 g=mix(g,t.rgb*t.rgb*(.62+.5*k.a),on*.90);
 // the living turf at the foot of the gardens and between them
 float grow=vG.g+(b.g-.5)*.55,turf=smoothstep(.46,.72,grow)*(1.-on);float fam=texture2D(uTex,q*.019+.4).g;
 vec3 co=mix(vec3(.16,.40,.34),vec3(.50,.27,.13),smoothstep(.42,.50,fam));co=mix(co,vec3(.52,.13,.26),smoothstep(.55,.62,fam));g=mix(g,co*(.45+.8*k.a)*(.8+.5*k.b),turf*.62);
 g=mix(g,mix(vec3(.23,.17,.30),vec3(.12,.30,.29),smoothstep(.40,.58,b.g))*(.55+1.*k.a)*(.8+.5*k.b),rock);
 // soft shade at the edge of what grows, and under you
 float ao=1.-.42*smoothstep(.04,.30,t.a)*(1.-smoothstep(.45,.8,t.a))*lie*(1.-rock);vec3 sh=vP-uShade.xyz;ao*=1.-uShade.w*exp(-dot(sh,sh)*.42);
 n.xz+=(rip-.5)*calm*vec2(-.10,.18)+(k.rg-.5)*max(max(on,turf)*.5,rock*.6);n=normalize(n);
 float roof=smoothstep(.82,1.,vG.b);vec3 l=lightUp(g*.68,n,vP,(1.-vG.b*.55)*ao)*vec3(1.10,1.,.94)*(1.-.52*roof)*near(vP);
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
