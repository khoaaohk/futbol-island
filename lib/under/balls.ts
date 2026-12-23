/** Footballs under water: the three lost ones (shining, slowly turning, a string of bubbles over each) and the old ones that rolled off the ship. */
import * as T from 'three';
import {FINISH,WATER_GLSL,type WaterUniforms} from './water';
import {STERN} from './stretch';
export function createBalls(U:WaterUniforms,lost:readonly {x:number;y:number;z:number}[],floor:(x:number,z:number)=>number){
 const old:[number,number,number,number][]=[[-4,2,.3,.9],[6,-4.5,.3,2],[9.5,3.5,.3,1],[-6.5,-1.5,.3,4],[3.4,8.4,.3,2.6],[12,-8,.3,.4],[-3,-9,.3,5]];const c=Math.cos(STERN.yaw),s=Math.sin(STERN.yaw);for(const [u,v] of [[9.6,.4],[10.4,3],[12,2],[14.6,-.6],[8.6,-2.2],[16,2.6]] as const)old.push([STERN.x+s*u+c*v,STERN.z+c*u-s*v,.3,u]);
 const n=lost.length+old.length,g=new T.InstancedBufferGeometry(),ball=new T.IcosahedronGeometry(1,3);g.setAttribute('position',ball.getAttribute('position'));const iB=new Float32Array(n*4),iQ=new Float32Array(n*4),A=new T.InstancedBufferAttribute(iB,4),Q=new T.InstancedBufferAttribute(iQ,4);A.setUsage(T.DynamicDrawUsage);Q.setUsage(T.DynamicDrawUsage);g.setAttribute('iB',A);g.setAttribute('iQ',Q);g.instanceCount=n;
 lost.forEach((b,i)=>{iB.set([b.x,b.y,b.z,.36],i*4);iQ.set([0,0,0,1],i*4);});old.forEach((b,i)=>{const k=i+lost.length;iB.set([b[0],floor(b[0],b[1])+b[2]*.62,b[1],b[2]],k*4);iQ.set([Math.sin(b[3]),b[3]*1.7,Math.cos(b[3]),0],k*4);});
 const P=(1+Math.sqrt(5))/2,V=[[0,1,P],[0,-1,P],[1,P,0],[-1,P,0],[P,0,1],[-P,0,1]].map(v=>{const l=Math.hypot(...v);return`vec3(${v.map(x=>(x/l).toFixed(4)).join(',')})`;});
 const m=new T.ShaderMaterial({uniforms:U,vertexShader:/* glsl */`attribute vec4 iB,iQ;uniform float uTime;varying vec3 vP,vN,vL;varying float vK;void main(){vK=iQ.w;vec3 p=position;vL=p;float a=vK>0.?uTime*.8:iQ.x,b=vK>0.?.5+.2*sin(uTime*.6):iQ.y;p=vec3(p.x*cos(a)+p.z*sin(a),p.y,p.z*cos(a)-p.x*sin(a));p=vec3(p.x,p.y*cos(b)-p.z*sin(b),p.y*sin(b)+p.z*cos(b));vN=p;vP=iB.xyz+p*iB.w;vP.y+=vK*.10*sin(uTime*1.3+iB.x);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
 fragmentShader:WATER_GLSL(0)+/* glsl */`varying vec3 vP,vN,vL;varying float vK;void main(){vec3 l=normalize(vL),n=normalize(vN);
 // twelve dark five-corner patches, seams between the pale ones
 float a=0.,b=0.;${V.map(v=>`{float d=abs(dot(l,${v}));if(d>a){b=a;a=d;}else if(d>b)b=d;}`).join('')}
 float w=fwidth(a)*1.2,patchy=smoothstep(.925-w,.925+w,a),seam=(1.-smoothstep(.006,.016,a-b))*(1.-patchy);
 vec3 c=mix(vec3(.96,.95,.90),vec3(.035,.05,.10),patchy);c=mix(c,vec3(.35,.38,.42),seam*.8);
 if(vK<=0.){float mo=smoothstep(.42,.55,texture2D(uTex,l.xz*.5+vP.xz*.07).g+.18*n.y);c=mix(c,vec3(.20,.52,.40),mo*.65);}
 vec3 o=lightUp(c,n,vP,.75+.25*n.y);vec3 v=normalize(uCam-vP);o+=vK*(c*.40+vec3(1.,.80,.32)*pow(1.-max(0.,dot(n,v)),2.2)*.95);gl_FragColor=vec4(inWater(o,vP),1.);${FINISH}}`});
 const e=new T.Mesh(g,m);e.frustumCulled=false;e.name='under-balls';const group=new T.Group();group.add(e);const taken=lost.map(()=>-1),at0=lost.map(b=>({...b}));
 return{group,at:(i:number)=>at0[i],near:(i:number,p:{x:number;y:number;z:number})=>taken[i]>=0?1e9:Math.hypot(p.x-at0[i].x,p.y-at0[i].y,p.z-at0[i].z),take(i:number){taken[i]=0;},
  frame(t:number,dt:number,d:{x:number;y:number;z:number}){void t;let ch=false;for(let i=0;i<taken.length;i++)if(taken[i]>=0&&taken[i]<1.2){taken[i]+=dt;const u=Math.min(1,taken[i]/1.1),k=u*u,o=i*4;iB[o]=at0[i].x+(d.x-at0[i].x)*k;iB[o+1]=at0[i].y+(d.y+.3-at0[i].y)*k+1.4*Math.sin(Math.PI*u);iB[o+2]=at0[i].z+(d.z-at0[i].z)*k;iB[o+3]=.36*(1-u*u*u);ch=true;}if(ch)A.needsUpdate=true;},
  dispose(){g.dispose();ball.dispose();m.dispose();}};}
