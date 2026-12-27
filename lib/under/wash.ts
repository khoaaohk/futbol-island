/**
 * Water that somebody moved, sand that somebody stirred up, ink that somebody left behind: soft cards, all in ONE draw for the whole sea.
 * A fixed pool that is written only when a card is born; from then on it lives by the clock in the program (it drifts, grows, turns and is gone). Is none alive the draw is off: a still sea costs nothing.
 * The water's own colours of the hour (water.ts): a wake is a little more light on one side of a curl and a little less on the other, never a white streak.
 */
import * as T from 'three';
import {WATER_GLSL,type WaterUniforms} from './water';
import type {Tier} from './life/kit';
/** ink, sand: clouds that face the lens. swirl: the curl a tail, a flipper or a wing tip leaves. ring: water pushed away, lies across its way. jet: a short push. */
export const WASH={ink:0,sand:1,swirl:2,ring:3,jet:4} as const;
export type WashKind=keyof typeof WASH;
/** How many cards there are by tier; on the smallest only the clouds of a bump. */
export const POOL=[36,24,10] as const;
const VERTEX=/* glsl */`attribute vec4 wA,wB,wC,wD;uniform vec3 uCam;uniform float uTime;varying vec4 vQ,vK;varying vec3 vP;
// wA: where, when. wB: how fast it goes (m/s), how long it lives. wC: half size, how much it grows, strength, kind. wD: its axis (in the sea), own number with the way it turns as its sign
void main(){float t=uTime-wA.w,u=t/wB.w;if(u<0.||u>=1.){gl_Position=vec4(2.,2.,2.,1.);vQ=vK=vec4(0.);vP=vec3(0.);return;}
 float k=wC.w,s=wC.x+wC.y*(1.-exp(-t*2.4));vec3 c=wA.xyz+wB.xyz*(1.-exp(-t*1.9))/1.9,v=c-uCam;float L=max(length(v),.01);v/=L;vec3 X=normalize(cross(v,vec3(0.,1.,0.))+vec3(1e-4,0.,0.)),Y=cross(X,v);
 if(k>2.5&&k<3.5){X=normalize(cross(wD.xyz,vec3(.31,.17,.94)));Y=cross(wD.xyz,X);}
 else if(k>1.5){/* along its way, as the lens sees it */vec3 a=wD.xyz-v*dot(wD.xyz,v);float l=length(a);if(l>.05){a/=l;Y=cross(a,v)*(k>3.5?.62:1.);X=a*(1.+.35*l);}}
 vec2 q=position.xy;vP=c+(X*q.x+Y*q.y)*s;if(k>.5&&k<1.5)vP.y+=s*.42;
 float near=smoothstep(.35,1.5,L)*(1.-smoothstep(13.,19.,L));vQ=vec4(q,u,abs(wD.w));vK=vec4(k,wC.z*near,sign(wD.w),t);gl_Position=near<=.002?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const FRAGMENT=/* glsl */`varying vec4 vQ,vK;varying vec3 vP;
/* colours are laid on as they are seen (a colour that is first thinned out and then made ready for the screen comes out far too light) */vec3 seen(vec3 c){return linearToOutputTexel(vec4(max(c,0.),1.)).rgb;}
void main(){vec2 q=vQ.xy;float r=length(q);if(r>1.)discard;float u=vQ.z,k=vK.x,t=vK.w,n=vQ.w;vec3 v=vP-uCam;float L=length(v),haze=exp(-L*.05);vec3 w=waterTint(v/L);vec4 o=vec4(0.);
 if(k<1.5){/* a cloud: billows that turn into one another, thin at the edge */vec2 p=q*.17+vec2(n*3.7,n*5.1);vec4 a=texture2D(uTex,p+t*.012),b=texture2D(uTex,p*2.3-t*.02);float f=a.g*.65+b.g*.35,d=(1.-smoothstep(.15,1.,r+(.5-f)*.9))*(1.-smoothstep(.62,1.,r))*smoothstep(0.,.05,u)*pow(1.-u,1.35);
  vec3 c=k<.5?mix(vec3(.018,.016,.030),w*.55,clamp(L*.02+u*.45,0.,.85)):mix(uSandLit*(uFill*.55+dot(uKey,vec3(.10,.11,.08)))*(.44+.56*f),w,clamp(L*.035+u*.30,0.,.9));o=vec4(seen(c),1.)*clamp(d*vK.y*(k<.5?1.25:1.15),0.,.92);}
 else{float a=atan(q.y,q.x),l=log(r+.09),e,h;vec2 g=texture2D(uTex,q*.11+vec2(n,n*1.7)+t*.015).gb-.5;
  if(k<2.5){/* a curl: two arms that wind up while it fades */float ph=a*vK.z*2.-l*3.1-t*2.6+g.x*3.2;h=sin(ph);e=smoothstep(.04,.30,r)*(1.-smoothstep(.42,1.,r+g.y*.35));}
  else if(k<3.5){/* a ring that widens */float R=.72+g.x*.16,x=(r-R)/(.13+.10*u);h=-x*1.4;e=exp(-x*x);}
  else{/* a push: a soft head and what follows it */float x=q.x*1.1,y=q.y;h=sin(y*5.+g.x*4.+x*2.);e=(1.-smoothstep(.2,1.,r+g.y*.3));}
  e*=vK.y*smoothstep(0.,.14,u)*(1.-u)*(1.-u)*haze;float up=max(h,0.),dn=max(-h,0.);/* a little more light here, a little less there */o=vec4(seen(w*.55+.10*uRayC)*up*e*.5,dn*e*.30);}
 if(o.a+o.r+o.g+o.b<.002)discard;gl_FragColor=o;}`;
export function createWash(U:WaterUniforms,tier:Tier,sand:readonly [number,number,number]=[.70,.57,.37]){
 const n=POOL[tier],g=new T.InstancedBufferGeometry(),names=['wA','wB','wC','wD'] as const,rows=names.map(()=>new Float32Array(n*4)),marks=rows.map(a=>new T.InstancedBufferAttribute(a,4).setUsage(T.DynamicDrawUsage));
 g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);names.forEach((k,i)=>g.setAttribute(k,marks[i]));g.instanceCount=n;for(let i=0;i<n;i++)rows[0][i*4+3]=-999;
 const m=new T.ShaderMaterial({name:'under-wash',uniforms:{...U,uSandLit:{value:new T.Vector3(...sand)}},vertexShader:VERTEX,fragmentShader:WATER_GLSL(0)+'uniform vec3 uSandLit;\n'+FRAGMENT,transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,side:T.DoubleSide});
 const mesh=new T.Mesh(g,m);mesh.name='under-wash';mesh.frustumCulled=false;mesh.renderOrder=29;mesh.visible=false;let next=0,until=-1,fresh=false;const [A,B,C,D]=rows;
 const wash={mesh,rows,n,/** So many are alive (tests). */alive(t:number){let k=0;for(let i=0;i<n;i++)if(t>=A[i*4+3]&&t<A[i*4+3]+B[i*4+3])k++;return k;},
  /** The numbers of the next card lie in here before `put`: x y z, how fast (m/s) x y z, half size, how much it grows, strength, seconds, axis x y z, which way it turns (±1). */N:new Float64Array(14),
  put(kind:WashKind,t:number){const j=next*4,N=wash.N;next=(next+1)%n;A[j]=N[0];A[j+1]=N[1];A[j+2]=N[2];A[j+3]=t;B[j]=N[3];B[j+1]=N[4];B[j+2]=N[5];B[j+3]=N[9];C[j]=N[6];C[j+1]=N[7];C[j+2]=N[8];C[j+3]=WASH[kind];D[j]=N[10];D[j+1]=N[11];D[j+2]=N[12];D[j+3]=(N[13]<0?-1:1)*(.05+(next*.618)%1);const e=t+N[9];if(e>until)until=e;fresh=true;},
  /** A cloud of ink or sand where somebody was, thrown the way (x y z in the sea) it did not go; `s` = how large (m), `k` = how much of it, 0..1. */
  cloud(kind:'ink'|'sand',x:number,y:number,z:number,wx:number,wy:number,wz:number,s:number,k:number,t:number){const N=wash.N,c=kind==='ink'?[5,4,3][tier]:[4,3,2][tier];for(let i=0;i<c;i++){const a=i*2.39996+x*3,r=i?s*.55:0,q=i?1-.11*i:1.15;N[0]=x+Math.cos(a)*r;N[1]=y+(kind==='ink'?Math.sin(a*1.7)*r*.7:0);N[2]=z+Math.sin(a)*r;N[3]=wx+Math.cos(a)*.5*s;N[4]=wy+(kind==='ink'?.10:.16)*(1+i%2);N[5]=wz+Math.sin(a)*.5*s;N[6]=s*q*(kind==='ink'?.55:.5);N[7]=s*q*(kind==='ink'?1.35:1.15);N[8]=(.45+.55*k)*(i?.8:1);N[9]=(kind==='ink'?2.9:2.1)*(.75+.35*((i*.618)%1))+.6*k;N[10]=N[12]=0;N[11]=1;N[13]=i%2?1:-1;wash.put(kind,t);}},
  /** Once a picture: is anybody alive, and what was born goes over. */
  frame(t:number){mesh.visible=t<until;if(fresh){fresh=false;for(const a of marks)a.needsUpdate=true;}},
  dispose(){g.dispose();m.dispose();}};return wash;}
export type Wash=ReturnType<typeof createWash>;
