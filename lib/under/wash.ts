/**
 * Water that somebody moved, sand that somebody stirred up, ink that somebody left behind: soft cards, all in ONE draw for the whole sea.
 * A fixed pool that is written only when a card is born; from then on it lives by the clock in the program (it drifts, grows, winds up and is gone). Is none alive the draw is off: a still sea costs nothing.
 * Moved water is what it does to the light: the sea's own net of light wound up into a curl, a little lighter along each line and a little darker beside it, in the water's own colour of the hour (water.ts).
 * Never a white streak, no edge, no smoke. A few specks that were hanging there are carried round with it, so that you see it turn; at night the smallest ones glow where the water is stirred, as they do in a real sea.
 */
import * as T from 'three';
import {WATER_GLSL,type WaterUniforms} from './water';
import type {Tier} from './life/kit';
/** ink, sand: clouds that face the lens. swirl: the curl a tail, a flipper or a wing tip leaves; it turns about its axis. ring, jet: water that was pushed that way, rolling up on both sides of its path: a bell's beat (wide), a push (long). */
export const WASH={ink:0,sand:1,swirl:2,ring:3,jet:4} as const;
export type WashKind=keyof typeof WASH;
/** How many cards there are by tier; on the smallest only the clouds of a bump. */
export const POOL=[36,24,10] as const;
/** Specks a card carries. */
export const SPECKS=[7,6,0] as const;
const VERTEX=/* glsl */`attribute vec4 wA,wB,wC,wD;uniform vec3 uCam;uniform float uTime;varying vec4 vQ,vK;varying vec3 vP;
// wA: where, when. wB: how fast it goes (m/s), how long it lives. wC: half size, how much it grows, strength, kind. wD: what it turns about, or which way it was pushed (in the sea); own number with the way it turns as its sign. position.z: 0 the card, 1.. a speck
void main(){float t=uTime-wA.w,u=t/wB.w,k=floor(wC.w),j=position.z;if(u<0.||u>=1.||j>.5&&k<1.5){gl_Position=vec4(2.,2.,2.,1.);vQ=vK=vec4(0.);vP=vec3(0.);return;}
 float s=wC.x+wC.y*(1.-exp(-t*2.4)),n=abs(wD.w),turn=sign(wD.w);vec3 c=wA.xyz+wB.xyz*(1.-exp(-t*1.9))/1.9,v=c-uCam,a=wD.xyz;float L=max(length(v),.01),l=turn;v/=L;vec3 X=normalize(cross(v,vec3(0.,1.,0.))+vec3(1e-4,0.,0.)),Y=cross(X,v);vec2 q=position.xy;
 float big=k>1.5?s:0.,near=/* a curl right before the lens would be a veil over the picture, and dear */(k>1.5?smoothstep(1.3,3.2,L/s):smoothstep(.35,1.5,L))*(1.-smoothstep(13.+6.*big,19.+8.*big,L))*/* a whale's is seen from as far as the whale */exp(L*.012*max(0.,big-.8)),e=1.,/* what is left of it at this moment */left=k>1.5?smoothstep(0.,.07,u)*(1.-smoothstep(.34,1.,u)):smoothstep(0.,.05,u)*pow(1.-u,1.35);vQ=vec4(q,u,n);
 if(j>.5){/* a speck goes round with the water, the inner ones faster */float h=fract(n*7.31+j*.618),g=fract(n*3.17+j*.755),o=6.283*fract(j*.382+n),r=.16+.66*h,w=o+turn*(2.1*(1.-exp(-t*1.2))+.5*t)/(.22+r);vec3 A=normalize(cross(a,vec3(.31,.17,.94))),B=cross(a,A),p;
  if(k<2.5)p=c+s*(r*(A*cos(w)+B*sin(w))+a*(g-.5)*.5);else{vec3 R=A*cos(o)+B*sin(o);float m=.14+.24*g,y=g*6.283-(1.9*(1.-exp(-t*1.4))+.6*t)/(.3+m);p=c+s*(R*(.46+m*cos(y))+a*(m*sin(y)+.12));}
  float m=max(.006+.008*g,L*.0011);vP=p+(X*q.x+Y*q.y)*m;e=smoothstep(0.,.10,u)*(1.-smoothstep(.45,1.,u));vK=vec4(5.,min(1.,wC.z*1.25)*near*e*(.55+.45*h),exp(-t*1.1)*(.35+.65*g),t);}
 else{if(k>2.5){/* a push: seen from its side, its way goes up the card */vec3 d=a-v*dot(a,v);l=length(d);if(l>.03)Y=d/l;X=cross(v,Y)*-1.;if(k<3.5)Y*=.80;else Y*=1.25;}
  else if(k>1.5){/* a curl: lies across its axis, but always leans to the lens */vec3 N=normalize(a*clamp(-3.*dot(a,v),-1.,1.)-v),d=wB.xyz+vec3(.013,.007,.011);d-=N*dot(d,N);float o=length(d);if(o>1e-3)X=d/o;else X=normalize(cross(N,vec3(.31,.17,.94)));Y=cross(N,X);X*=1.16;}
  vP=c+(X*q.x+Y*q.y)*s;if(k>.5&&k<1.5)vP.y+=s*.42;vK=vec4(wC.w,wC.z*near,l,t);}
 gl_Position=near<=.002||j<.5&&wC.z*near*left*exp(-L*.05)<.007?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const FRAGMENT=/* glsl */`varying vec4 vQ,vK;varying vec3 vP;
/* colours are laid on as they are seen (a colour that is first thinned out and then made ready for the screen comes out far too light) */vec3 seen(vec3 c){return linearToOutputTexel(vec4(max(c,0.),1.)).rgb;}
/* the net of light out of focus: broad and soft, whatever the size on the screen */float net(vec2 p){return smoothstep(LOW,HIGH,textureLod(uTex,p,BLUR).r);}
vec2 wind(vec2 q,float a){float c=cos(a),s=sin(a);return vec2(q.x*c-q.y*s,q.x*s+q.y*c);}
void main(){vec2 q=vQ.xy;float r=length(q);if(r>1.)discard;float u=vQ.z,k=vK.x,t=vK.w,n=vQ.w;vec3 v=vP-uCam;float L=length(v),haze=exp(-L*.05)*(1.-smoothstep(-.30,-.02,vP.y));vec4 o=vec4(0.);/* half the points of a card show nothing: they stop before the dear part */
 if(k<1.5){/* a cloud: billows that turn into one another, thin at the edge */vec2 p=q*.17+vec2(n*3.7,n*5.1);vec4 a=texture2D(uTex,p+t*.012),b=texture2D(uTex,p*2.3-t*.02);float f=a.g*.65+b.g*.35,d=(1.-smoothstep(.15,1.,r+(.5-f)*.9))*(1.-smoothstep(.62,1.,r))*smoothstep(0.,.05,u)*pow(1.-u,1.35);if(d*vK.y<.006)discard;
  vec3 w=waterTint(v/L),c=k<.5?mix(vec3(.018,.016,.030),w*.55,clamp(L*.02+u*.45,0.,.85)):mix(uSandLit*(uFill*.55+dot(uKey,vec3(.10,.11,.08)))*(.44+.56*f),w,clamp(L*.035+u*.30,0.,.9));o=vec4(seen(c),1.)*clamp(d*vK.y*(k<.5?1.25:1.15),0.,.92);}
 else if(k>4.5){/* a speck: a grain in the light; by night it is its own little lamp */float a=1.-r*r;a*=a*vK.y*haze;o=vec4(seen(waterTint(v/L)*1.5+.30*uFill+vec3(.05,.62,.58)*uBio*vK.z)*a,a*.8);}
 else{/* the net of light, wound up more and more, its middle first */vec2 g=texture2D(uTex,q*.13+vec2(n*3.1,n*1.7)).gb-.5,p,at=vec2(n*5.3,n*2.9);float roll=.65+WOUND*(1.-exp(-t*1.3)),left=min(1.,vK.y*1.4)*max(1.,vK.y)*smoothstep(0.,.07,u)*(1.-smoothstep(.34,1.,u))*haze,e,f,h;
  if(k<2.5){e=left*smoothstep(.0,.24,r)*(1.-smoothstep(.30,1.,r+g.x*.9));if(e<.006)discard;p=wind(q,-vK.z*(roll/(r+.22)+t*.35))*FINE+at;f=net(p);h=net(p+SIDE);}
  else{/* two of them side by side, and the water that runs through between */vec2 m=vec2(abs(q.x)-.46,q.y-.10)/.55;float s=length(m),b=(1.-smoothstep(.02,.36,abs(q.x)+g.y*.3))*smoothstep(-1.,-.30,q.y)*(1.-smoothstep(-.05,.45,q.y));e=smoothstep(0.,.20,s)*(1.-smoothstep(.36,1.,s+g.x*.7));float z=b/(e+b+.001);e=left*max(e,b*.75)*mix(.3,1.,smoothstep(.2,.7,vK.z));if(e<.006)discard;
   p=wind(m,roll/(s+.22)+t*.35)*FINE*.62+at+step(0.,q.x)*.37;vec2 y=vec2(q.x*.30,q.y*.13-t*.05)+at;f=mix(net(p),net(y),z);h=mix(net(p+SIDE),net(y+SIDE),z);}
  /* light is laid on top, shade takes away from whatever is behind it, so blue stays blue. keep: how much of the floor under it is seen there (the sea's own haze). The net on bright sand is as white as a screen can be: right over it the shade does the work, in the sand's own colour (from far off that would be a brown ring in the blue), and light takes the place of some sand, or white would turn cold */float D=v.y<0.?L*(1.+fract(k)*66./max(-v.y,.001)):999.;vec3 keep=exp(-max(0.,D-2.)*uFog)*(1.-smoothstep(uSight*.66,uSight*.97,D));float sand=keep.g,near=smoothstep(.76,.95,sand),dark=mix(max(h-f,0.)*SHADE,max(h-f,0.)*mix(.13,.35,near)+(1.-f)*(k<2.5?mix(.31,.84,near):mix(.19,.50,near)),sand)*e;
  o=vec4(seen(mix(waterTint(v/L)*.62+.30*uFill+.34*uRayC,uSandLit*uKey*vec3(.36,.46,.15+.37*uBio),keep)+vec3(.02,.20,.36)*uBio)*(f*e*LIGHT)+seen(waterTint(v/L)*vec3(.45,.55,.20+.30*uBio)+uSandLit*uFill*vec3(.28,.22,.12))*(dark*near),dark+sand*.4*(f*e*LIGHT));}
 if(o.a+o.r+o.g+o.b<.002)discard;gl_FragColor=o;}`.replace(/WOUND/g,'1.15').replace(/FINE/g,'.15').replace(/LOW/g,'.20').replace(/HIGH/g,'.42').replace(/BLUR/g,'4.6').replace(/SIDE/g,'vec2(.030,.040)').replace(/LIGHT/g,'.29').replace(/SHADE/g,'.31');
export function createWash(U:WaterUniforms,tier:Tier,sand:readonly [number,number,number]=[.70,.57,.37]){
 const n=POOL[tier],g=new T.InstancedBufferGeometry(),names=['wA','wB','wC','wD'] as const,rows=names.map(()=>new Float32Array(n*4)),marks=rows.map(a=>new T.InstancedBufferAttribute(a,4).setUsage(T.DynamicDrawUsage));
 const corners:number[]=[],index:number[]=[];for(let j=0;j<=SPECKS[tier];j++){corners.push(-1,-1,j,1,-1,j,1,1,j,-1,1,j);index.push(...[0,1,2,0,2,3].map(v=>v+j*4));}g.setAttribute('position',new T.BufferAttribute(new Float32Array(corners),3));g.setIndex(index);names.forEach((k,i)=>g.setAttribute(k,marks[i]));g.instanceCount=n;for(let i=0;i<n;i++)rows[0][i*4+3]=-999;
 const m=new T.ShaderMaterial({name:'under-wash',uniforms:{...U,uSandLit:{value:new T.Vector3(...sand)}},vertexShader:VERTEX,fragmentShader:WATER_GLSL(0)+'uniform vec3 uSandLit;uniform float uBio;\n'+FRAGMENT,transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,side:T.DoubleSide});
 const mesh=new T.Mesh(g,m);mesh.name='under-wash';mesh.frustumCulled=false;mesh.renderOrder=29;mesh.visible=false;let next=0,until=-1,fresh=false;const [A,B,C,D]=rows;
 const wash={mesh,rows,n,/** So many are alive (tests). */alive(t:number){let k=0;for(let i=0;i<n;i++)if(t>=A[i*4+3]&&t<A[i*4+3]+B[i*4+3])k++;return k;},
  /** So many places are free now. */room(t:number){let k=0;for(let i=0;i<n;i++)if(t>=A[i*4+3]+B[i*4+3])k++;return k;},
  /** The numbers of the next card lie in here before `put`: x y z, how fast (m/s) x y z, half size, how much it grows, strength, seconds, axis x y z, which way it turns (±1), how high over the floor (m). */N:new Float64Array(15),
  put(kind:WashKind,t:number){/* a place nobody needs any more; are all taken, the one that is nearly over */let at=next,least=1e9;for(let i=0;i<n;i++){const q=(next+i)%n,left=A[q*4+3]+B[q*4+3]-t;if(left<=0){at=q;break;}if(left<least){least=left;at=q;}}const j=at*4,N=wash.N;next=(at+1)%n;A[j]=N[0];A[j+1]=N[1];A[j+2]=N[2];A[j+3]=t;B[j]=N[3];B[j+1]=N[4];B[j+2]=N[5];B[j+3]=N[9];C[j]=N[6];C[j+1]=N[7];C[j+2]=N[8];C[j+3]=WASH[kind]+.02+Math.min(.42,Math.max(0,N[14])/66);D[j]=N[10];D[j+1]=N[11];D[j+2]=N[12];D[j+3]=(N[13]<0?-1:1)*(.05+(next*.618)%1);const e=t+N[9];if(e>until)until=e;fresh=true;},
  /** A cloud of ink or sand where somebody was, thrown the way (x y z in the sea) it did not go; `s` = how large (m), `k` = how much of it, 0..1. */
  cloud(kind:'ink'|'sand',x:number,y:number,z:number,wx:number,wy:number,wz:number,s:number,k:number,t:number){const N=wash.N,c=kind==='ink'?[5,4,3][tier]:[4,3,2][tier];for(let i=0;i<c;i++){const a=i*2.39996+x*3,r=i?s*.55:0,q=i?1-.11*i:1.15;N[0]=x+Math.cos(a)*r;N[1]=y+(kind==='ink'?Math.sin(a*1.7)*r*.7:0);N[2]=z+Math.sin(a)*r;N[3]=wx+Math.cos(a)*.5*s;N[4]=wy+(kind==='ink'?.10:.16)*(1+i%2);N[5]=wz+Math.sin(a)*.5*s;N[6]=s*q*(kind==='ink'?.55:.5);N[7]=s*q*(kind==='ink'?1.35:1.15);N[8]=(.45+.55*k)*(i?.8:1);N[9]=(kind==='ink'?2.9:2.1)*(.75+.35*((i*.618)%1))+.6*k;N[10]=N[12]=0;N[11]=1;N[13]=i%2?1:-1;wash.put(kind,t);}},
  /** Once a picture: is anybody alive, and what was born goes over. */
  frame(t:number){mesh.visible=t<until;if(fresh){fresh=false;for(const a of marks)a.needsUpdate=true;}},
  dispose(){g.dispose();m.dispose();}};return wash;}
export type Wash=ReturnType<typeof createWash>;
