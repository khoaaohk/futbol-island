/** Footballs under water: the three lost ones (shining, slowly turning, a string of bubbles over each) and the old ones that rolled off the ship. */
import * as T from 'three';
import {FINISH,WATER_GLSL,type WaterUniforms} from './water';
import {FLOATING_BALLS,REEF_BALLS,STERN} from './stretch';
/** The lost balls of the whole sea: only the few near you are ever drawn. `list` gives where each lies now, or null while its floor is not here. */
export function createLost(material:T.Material,shape:T.BufferAttribute|T.InterleavedBufferAttribute,list:readonly {x:number;z:number;/** Shines and turns (else it lies in its chest). */lost:boolean}[],y:(i:number)=>number|null){
 const MAX=4,g=new T.InstancedBufferGeometry(),iB=new Float32Array(MAX*4),iQ=new Float32Array(MAX*4),A=new T.InstancedBufferAttribute(iB,4),Q=new T.InstancedBufferAttribute(iQ,4),taken=list.map(()=>-1);A.setUsage(T.DynamicDrawUsage);Q.setUsage(T.DynamicDrawUsage);g.setAttribute('position',shape);g.setAttribute('iB',A);g.setAttribute('iQ',Q);g.instanceCount=0;const mesh=new T.Mesh(g,material);mesh.frustumCulled=false;mesh.name='under-lost';mesh.visible=false;
 return{mesh,take(i:number){taken[i]=0;},/** It was found on an earlier dive. */had(i:number){taken[i]=9;},frame(dt:number,d:{x:number;y:number;z:number}){let n=0;for(let i=0;i<list.length&&n<MAX;i++){const b=list[i],dx=b.x-d.x,dz=b.z-d.z;if(taken[i]>=1.1||dx*dx+dz*dz>4900)continue;const h=y(i);if(h===null)continue;const o=n++*4,r=b.lost?.36:.27;let k=0,up=0;if(taken[i]>=0){taken[i]+=dt;k=Math.min(1,taken[i]/1.1);up=1.4*Math.sin(Math.PI*k);k*=k;}iB[o]=b.x-dx*k;iB[o+1]=h+(d.y+.3-h)*k+up;iB[o+2]=b.z-dz*k;iB[o+3]=r*(1-k*k);iQ[o]=.6;iQ[o+1]=.4;iQ[o+3]=b.lost?1:-.5;}
  g.instanceCount=n;mesh.visible=n>0;if(n)A.needsUpdate=Q.needsUpdate=true;},dispose(){g.dispose();}};}
export function createBalls(U:WaterUniforms,lost:readonly {x:number;y:number;z:number}[],floor:(x:number,z:number)=>number,more:readonly {x:number;y:number;z:number;r:number;/** -.5 white and clean, -1 brown leather */look:number}[]=[],/** Training balls of the deep: orange, shining until the submarine has them. */deep:readonly {x:number;y:number;z:number}[]=[]){
 const old:[number,number,number,number][]=REEF_BALLS.map((b,i)=>[b[0],b[1],.27,i*1.3+.4]);const c=Math.cos(STERN.yaw),s=Math.sin(STERN.yaw);for(const [u,v] of [[1.6,3.1],[2.3,3.9],[.7,4.5],[1.9,5.6],[3.4,5.2],[.2,6.3]] as const)old.push([STERN.x+s*u+c*v,STERN.z+c*u-s*v,.3,u]);
 /** Clean ones: afloat over the reef (seen from below too), and the two of the first final and the stitched one, in their places. */
 const clean:[number,number,number,number,number][]=[...FLOATING_BALLS.map(b=>[b[0],b[1],.30,0,-.5] as [number,number,number,number,number]),...more.map(b=>[b.x,b.z,b.r,b.y,b.look] as [number,number,number,number,number])],own=0,L0=1,n0=L0+lost.length+old.length,n1=n0+clean.length,n=n1+deep.length,g=new T.InstancedBufferGeometry(),ball=new T.IcosahedronGeometry(1,2);g.setAttribute('position',ball.getAttribute('position'));const iB=new Float32Array(n*4),iQ=new Float32Array(n*4),A=new T.InstancedBufferAttribute(iB,4),Q=new T.InstancedBufferAttribute(iQ,4);A.setUsage(T.DynamicDrawUsage);Q.setUsage(T.DynamicDrawUsage);g.setAttribute('iB',A);g.setAttribute('iQ',Q);g.instanceCount=n;iB.set([0,-99,0,0],own*4);iQ.set([0,0,0,-.5],own*4);deep.forEach((b,i)=>{iB.set([b.x,b.y,b.z,.33],(n1+i)*4);iQ.set([0,0,0,.7],(n1+i)*4);});
 lost.forEach((b,i)=>{iB.set([b.x,b.y,b.z,.36],(i+L0)*4);iQ.set([0,0,0,1],(i+L0)*4);});old.forEach((b,i)=>{const k=i+lost.length+L0;iB.set([b[0],floor(b[0],b[1])+b[2]*.62,b[1],b[2]],k*4);iQ.set([Math.sin(b[3]),b[3]*1.7,Math.cos(b[3]),0],k*4);});
 clean.forEach((b,i)=>{const k=(i+n0)*4;iB.set([b[0],b[3],b[1],b[2]],k);iQ.set([i*.9,.4+i,0,b[4]],k);});
 const P=(1+Math.sqrt(5))/2,V=[[0,1,P],[0,-1,P],[1,P,0],[-1,P,0],[P,0,1],[-P,0,1]].map(v=>{const l=Math.hypot(...v);return`vec3(${v.map(x=>(x/l).toFixed(4)).join(',')})`;});
 const m=new T.ShaderMaterial({uniforms:U,vertexShader:/* glsl */`attribute vec4 iB,iQ;uniform float uTime;varying vec3 vP,vN,vL;varying float vK;void main(){vK=iQ.w;vec3 p=position;vL=p;float a=vK>0.?uTime*.8:iQ.x,b=vK>0.?.5+.2*sin(uTime*.6):iQ.y;bool roll=vK<-.45&&vK>-.52;if(roll)p=vec3(p.x,p.y*cos(b)-p.z*sin(b),p.y*sin(b)+p.z*cos(b));p=vec3(p.x*cos(a)+p.z*sin(a),p.y,p.z*cos(a)-p.x*sin(a));if(!roll)p=vec3(p.x,p.y*cos(b)-p.z*sin(b),p.y*sin(b)+p.z*cos(b));vN=p;vP=iB.xyz+p*iB.w;vP.y+=(vK>0.?.10:iB.y>-.01?.09:0.)*sin(uTime*1.3+iB.x);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
 fragmentShader:WATER_GLSL(0)+/* glsl */`varying vec3 vP,vN,vL;varying float vK;void main(){vec3 l=normalize(vL),n=normalize(vN);
 // twelve dark five-corner patches, seams between the pale ones
 float a=0.,b=0.;${V.map(v=>`{float d=abs(dot(l,${v}));if(d>a){b=a;a=d;}else if(d>b)b=d;}`).join('')}
 float w=fwidth(a)*1.2,patchy=smoothstep(.925-w,.925+w,a),seam=(1.-smoothstep(.006,.016,a-b))*(1.-patchy);
 vec3 c=mix(vec3(.96,.95,.90),vec3(.035,.05,.10),patchy);c=mix(c,vec3(.35,.38,.42),seam*.8);
 if(vK>.95)c=mix(c,vec3(1.,.60,.07),patchy);// a lost one: golden patches, not to be taken for your own
 if(vK>0.&&vK<.9||vK<-.55&&vK>-.75)c*=vec3(1.,.50,.12)*1.06;
 if(vK<-.75)c=mix(vec3(.62,.33,.14),vec3(.22,.10,.04),(1.-smoothstep(.010,.030,min(fract(l.x*3.+.5),1.-fract(l.x*3.+.5))))+seam*.25);
 if(vK==0.){float mo=smoothstep(.42,.55,texture2D(uTex,l.xz*.5+vP.xz*.07).g+.18*n.y);c=mix(c,vec3(.20,.52,.40),mo*.65);}
 vec3 o=lightUp(c,n,vP,.75+.25*n.y);vec3 v=normalize(uCam-vP);o+=max(vK,0.)*(c*.40+vec3(1.,.80,.32)*pow(1.-max(0.,dot(n,v)),2.2)*.95);gl_FragColor=vec4(inWater(o,vP),1.);${FINISH}}`});
 const e=new T.Mesh(g,m);e.frustumCulled=false;e.name='under-balls';const group=new T.Group();group.add(e);
 /* your own is always close to the lens: a round one of its own; the others rest while none of them is near */const mg=new T.InstancedBufferGeometry(),fine=new T.IcosahedronGeometry(1,7),mB=new Float32Array([0,-99,0,0]),mQ=new Float32Array([0,0,0,-.5]),MA=new T.InstancedBufferAttribute(mB,4),MQ=new T.InstancedBufferAttribute(mQ,4);mg.setAttribute('position',fine.getAttribute('position'));mg.setAttribute('iB',MA);mg.setAttribute('iQ',MQ);mg.instanceCount=1;const mine=new T.Mesh(mg,m);mine.frustumCulled=false;mine.name='under-ball-own';group.add(mine);const taken=lost.map(()=>-1),at0=lost.map(b=>({...b}));
 return{group,material:m,shape:ball.getAttribute('position'),
  /** On the floor as it is known now. */
  settle(l:readonly {x:number;y:number;z:number}[]){l.forEach((b,i)=>{at0[i].y=b.y;if(taken[i]<0)iB[(i+L0)*4+1]=b.y;});old.forEach((b,i)=>{iB[(i+lost.length+L0)*4+1]=floor(b[0],b[1])+b[2]*.62;});A.needsUpdate=true;},
  /** Your own ball: rolling the way it goes. */
  own(x:number,y:number,z:number,r:number,yaw:number,turn:number){mB[0]=x;mB[1]=y;mB[2]=z;mB[3]=r;mQ[0]=yaw;mQ[1]=turn%6.283185;MA.needsUpdate=MQ.needsUpdate=true;},
  /** One training ball: where, how big, turned how; `held` = on the submarine. */
  deep(i:number,x:number,y:number,z:number,r:number,held:boolean,yaw=0){const k=(n1+i)*4;iB[k]=x;iB[k+1]=y;iB[k+2]=z;iB[k+3]=r;if(held){iQ[k]=yaw+i*1.3;iQ[k+1]=.5+i;iQ[k+3]=-.6;}A.needsUpdate=true;if(held)Q.needsUpdate=true;},
  /** The far ones cost nothing until one is near. */
  deepOn(on:boolean,home=true){g.instanceCount=on?n:home?n1:0;e.visible=on||home;},
  at:(i:number)=>at0[i],near:(i:number,p:{x:number;y:number;z:number})=>taken[i]>=0?1e9:Math.hypot(p.x-at0[i].x,p.y-at0[i].y,p.z-at0[i].z),take(i:number){taken[i]=0;},/** It was found on an earlier dive. */had(i:number){taken[i]=9;},
  frame(t:number,dt:number,d:{x:number;y:number;z:number}){void t;let ch=false;for(let i=0;i<taken.length;i++)if(taken[i]>=0&&taken[i]<1.2){taken[i]+=dt;const u=Math.min(1,taken[i]/1.1),k=u*u,o=(i+L0)*4;iB[o]=at0[i].x+(d.x-at0[i].x)*k;iB[o+1]=at0[i].y+(d.y+.3-at0[i].y)*k+1.4*Math.sin(Math.PI*u);iB[o+2]=at0[i].z+(d.z-at0[i].z)*k;iB[o+3]=.36*(1-u*u*u);ch=true;}if(ch)A.needsUpdate=true;},
  dispose(){g.dispose();mg.dispose();ball.dispose();fine.dispose();m.dispose();}};}
