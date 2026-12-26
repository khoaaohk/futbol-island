/**
 * What races along in the Current: small fish that run with you, bubbles, torn water off the wall. Outside the tube fine bubbles are drawn to it, bend round into its way and go along (owner, Dec 26
 * 2026: "fix the in and out of current animation ... maybe don't use those lines": the thick pale streaks that flew off in all directions are gone); where a stream ends the water still pours
 * out and shows its way, before a mouth it still draws in. One draw: every body is a fish with a handful of bubbles, each of them on its own way; the graphics chip works out where all of it is
 * from the ring's own picture (currentLook.ts), so nothing is sent or thrown away while you ride.
 */
import * as T from 'three';
import {PIPE,type StreamUniforms} from './currentLook';

/** The fish; what comes with each: torn water, bubbles that go along inside, fine ones that are drawn to the tube outside. Over how many metres round the lens they are spread (bubbles, fish); how fast each sort goes (m/s): two sorts of bubbles, the fish. */
export const LIFE={fish:34,spray:2,along:3,drawn:4,far:[84,72],speed:[15.5,18.5,23.4]} as const;
const hash=(i:number,k:number)=>{const v=Math.sin(i*127.1+k*311.7)*43758.5453;return v-Math.floor(v);};
/** Its body from nose to tail: where, half its width, its height up and down. */
const ROWS=[[.455,.030,.042,.038],[.34,.058,.092,.082],[.14,.076,.126,.116],[-.08,.066,.112,.104],[-.28,.036,.060,.052],[-.42,.013,.036,.034]] as const;
/** The fish looks along +z; its parts (0 body, 1 tail, 2 fins) and after them four corners for each bubble (3, 4 ..). In the ring's frame left and right are swapped, so its skin is wound the other way round. */
function shape(){const p:number[]=[],n:number[]=[],part:number[]=[],ix:number[]=[],put=(x:number,y:number,z:number,a:number,b:number,c:number,k:number)=>{const l=Math.hypot(a,b,c)||1;p.push(x,y,z);n.push(a/l,b/l,c/l);part.push(k);return part.length-1;};
 const flat=(k:number,...v:(readonly [number,number,number])[])=>v.map(([x,y,z])=>put(x,y,z,1,.15,0,k));
 {const [a,b,c,d,e]=flat(1,[0,.034,-.40],[0,-.032,-.40],[0,0,-.545],[0,.190,-.700],[0,-.182,-.690]);ix.push(a,d,c,a,c,b,b,c,e);}
 {const [a,b,c,d,e,f]=flat(2,[0,.095,.25],[0,.108,.02],[0,.060,-.27],[0,.190,.10],[0,.165,-.09],[0,.105,-.33]);ix.push(a,d,b,d,e,b,b,e,c,e,f,c);}
 {const [a,b,c]=flat(2,[0,-.098,-.06],[0,-.050,-.29],[0,-.160,-.27]);ix.push(a,b,c);}
 const six=[90,30,-30,-90,-150,150].map(d=>d*Math.PI/180),nose=put(0,-.004,.505,0,0,1,0),rows=ROWS.map(([z,w,up,low],i)=>{const q=ROWS[Math.max(0,i-1)],r=ROWS[Math.min(ROWS.length-1,i+1)],lean=(r[2]-q[2])/(q[0]-r[0]);return six.map(a=>{const c=Math.cos(a),s=Math.sin(a),h=s>0?up:low;return put(c*w,s*h,z,c/w,s/h,lean/h*.9,0);});}),skin=(a:number,b:number,c:number)=>{const e=[0,1,2].map(i=>p[b*3+i]-p[a*3+i]),f=[0,1,2].map(i=>p[c*3+i]-p[a*3+i]),m=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],out=m[0]*(n[a*3]+n[b*3]+n[c*3])+m[1]*(n[a*3+1]+n[b*3+1]+n[c*3+1])+m[2]*(n[a*3+2]+n[b*3+2]+n[c*3+2]);if(out>0)ix.push(a,c,b);else ix.push(a,b,c);};
 for(let k=0;k<6;k++){const j=(k+1)%6;skin(nose,rows[0][k],rows[0][j]);for(let r=0;r+1<rows.length;r++){skin(rows[r][k],rows[r+1][k],rows[r][j]);skin(rows[r][j],rows[r+1][k],rows[r+1][j]);}}
 for(const s of [1,-1]){const a=put(s*.070,-.030,.20,s,.5,.2,2),b=put(s*.066,-.062,.14,s,.5,.2,2),c=put(s*.165,-.105,.01,s,.5,.2,2);ix.push(a,b,c);}
 for(let k=0;k<LIFE.spray+LIFE.along+LIFE.drawn;k++){const q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>put(x,y,0,0,0,0,3+k));ix.push(q[0],q[1],q[2],q[0],q[2],q[3]);}
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('aN',new T.Float32BufferAttribute(n,3));g.setAttribute('aPart',new T.Float32BufferAttribute(part,1));g.setIndex(ix);
 const m=LIFE.fish,A=new Float32Array(m*4),B=new Float32Array(m*4),C=new Float32Array(m*4);
 for(let i=0;i<m;i++){const shoal=Math.floor(i/6);/* the fish go in small groups of one kind */A.set([hash(shoal,1)+.055*(hash(i,2)-.5),hash(shoal,3)*.62-.06+.13*(hash(i,4)-.5),.50+.30*hash(i,5),shoal%4],i*4);B.set([.44+.34*hash(i,6),hash(i,7),.7+.6*hash(i,9),0],i*4);C.set([hash(i,11),hash(i,12),hash(i,13),hash(i,14)],i*4);}
 for(const [k,v] of [['iA',A],['iB',B],['iC',C]] as const)g.setAttribute(k,new T.InstancedBufferAttribute(v,4));g.instanceCount=m;return g;}
const KINDS=[LIFE.spray+2.5,LIFE.spray+LIFE.along+2.5].map(v=>v.toFixed(1));
const VERT=/* glsl */`${PIPE}
uniform vec2 uPools;attribute vec4 iA,iB,iC;attribute vec3 aN;attribute float aPart;uniform vec4 uRun,uDraw;uniform vec3 uDiver;varying vec3 vN,vP;varying vec4 vK;varying vec2 vQ;
void main(){float t=uAt.z,fish=1.-step(2.5,aPart),spray=(1.-fish)*step(aPart,${KINDS[0]}),drawn=step(${KINDS[1]},aPart);vec4 q=fract(iC+aPart*vec4(.8566749,.7338919,.6287067,.5385973));
 float quick=step(.5,q.z),pace=.42*(.7+.6*q.w),age=fract(t*pace+q.y),late=1.-age,W=fish>.5?${LIFE.far[1].toFixed(1)}:${LIFE.far[0].toFixed(1)},d=(fract(fish>.5?iA.x+uRun.z:q.x+mix(uRun.x,uRun.y,quick*(1.-spray)))-.5)*W+drawn*13.*late*late,s=uAt.x+d;vec4 A=ringAt(s,0),B=ringAt(s,1);
 vec3 to=normalize(B.xyz),side=normalize(vec3(-to.z,0.,to.x)),up=cross(side,to);float end=1.-smoothstep(.36,.49,abs(d)/W),live=B.w*end,wide=1.2+1.9*q.w,a=fish>.5?6.2831853*iA.y+.22*sin(t*.5*iB.z+iB.y*6.3):6.2831853*fract(q.y*7.3+q.z*5.1)+.3*t*(q.w-.5)+.2136*d+drawn*1.5*age*age;
 float r=A.w*(fish>.5?iA.z:spray>.5?.98-.30*age:mix(.22+.72*sqrt(q.w),.50+.35*q.z+wide*pow(late,1.6),drawn));live*=mix(1.,uDraw.w*smoothstep(0.,.18,age)*smoothstep(0.,.20,late),drawn)*(1.-uDraw.w*spray);
 float j1=d-uPools.x,j2=d-uPools.y,j=abs(j1)<abs(j2)?j1:j2,jet=(1.-fish)*smoothstep(-32.,-17.,j)*step(j,17.),suck=(1.-fish)*smoothstep(1.,8.,j)*step(j,26.),near=clamp((26.-j)/22.,0.,1.);
 live=mix(live,(1.-smoothstep(-6.,16.,j))*end,jet);r=mix(r,A.w*(.12+.80*q.z)*(1.+max(0.,j+20.)*.022),jet);live=mix(live,smoothstep(1.,9.,j)*end,suck);r=mix(r,A.w*(.25+.75*q.z)*(.85+1.35*near*near),suck);a+=suck*near*near*1.6;
 vec3 ray=cos(a)*side+sin(a)*up,P=A.xyz+ray*r,p=position;vQ=p.xy;vN=vec3(0.,1.,0.);
 if(fish>.5){P+=up*.18*sin(t*1.3*iB.z+iB.y*9.);vec3 e=uDiver-cameraPosition,c=P-cameraPosition;live*=smoothstep(2.2,5.,length(c))*smoothstep(.60,1.35,length(c-e*clamp(dot(c,e)/max(dot(e,e),.01),0.,1.15)));float z=.5-p.z,b=t*13.*iB.z+iB.y*20.-z*5.,w=sin(b)*.15*z*z;
  vN=normalize(side*aN.x+up*aN.y+to*(aN.z+aN.x*(.30*z*sin(b)-.75*z*z*cos(b))));P+=(side*(p.x+w)+up*p.y+to*p.z)*(iB.x*live);vQ=p.zy;vK=vec4(1.,iA.w,aPart,live);}
 else{vec3 V=normalize(cameraPosition-P),y;float x_,y_;
  if(spray>.5){live*=smoothstep(3.,6.5,length(P-cameraPosition));y=to-ray*mix(mix(-.22,-.30*q.z,jet),.85*near,suck);float g=.45+.75*age;x_=(.30+.42*q.w*q.z)*g;y_=(1.8+2.2*q.z)*g;vK=vec4(3.,q.y,mix(age,.12+.5*age,jet),live);}
  else{y=to*(mix(${LIFE.speed[0].toFixed(1)},${LIFE.speed[1].toFixed(1)},quick)-drawn*26.*late*pace-uDraw.x)+ray*(3.*jet-6.*near*suck-drawn*(1.-suck)*(1.-jet)*A.w*wide*1.6*pow(late,.6)*pace)+(cos(a)*up-sin(a)*side)*(drawn*3.*age*pace*r);y-=V*dot(y,V);float v=length(y);float pour=max(jet,suck);x_=(.080+.13*q.w*q.w+.015*drawn)*(1.+.75*pour);y_=x_*(1.15+.5*q.z)+min(.46,uRun.w*v*(.25+.75*pour));y+=up*.001;vK=vec4(0.,x_/y_,q.z,live);}
  y=normalize(y);P+=(normalize(cross(y,V)+1e-4)*p.x*x_+y*p.y*y_)*live;}
 vP=P;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`;
/** Its colours (linear): back, flank, line, fins. Belly and lines light, scales, gill and eye on all four: an orange snapper, a silver-blue fusilier, a red one, a violet one. */
const FRAG=/* glsl */`precision highp float;varying vec3 vN,vP;varying vec4 vK;varying vec2 vQ;uniform sampler2D uSilk;uniform vec3 uShade,uSunDir,uFoam,uCore,uHalo,uBody;uniform vec4 uFeel,uDraw;uniform float uDim;
void main(){vec3 V=cameraPosition-vP;float dist=length(V),a,near=smoothstep(.5,1.6,dist);vec3 c;V/=dist;
 if(vK.x>2.){vec4 f=texture2D(uSilk,vec2(vQ.x*.13+vQ.y*vQ.y*.03+vK.y*7.3,vQ.y*.085+vK.y*3.1-vK.z*.10));float wide=mix(1.,.35,smoothstep(-.2,1.,vQ.y)),m=max(0.,1.-vQ.x*vQ.x/(wide*wide))*smoothstep(-1.,.45,vQ.y)*smoothstep(1.,.55,vQ.y),w=f.a*.50+f.b*.50+.30*m-.34*vK.z;a=smoothstep(.50,.95,w)*m*smoothstep(0.,.10,vK.z)*smoothstep(1.,.55,vK.z)*vK.w*smoothstep(1.5,4.,dist)*smoothstep(52.,22.,dist)*.9;c=mix(mix(uShade,uFoam,clamp(w,0.,1.)),uCore,.25);c=mix(c,mix(uBody,uHalo,.4),1.-exp(-dist*.022));}
 else if(vK.x>.5){float skin=step(vK.z,.5),z=vQ.x,y=vQ.y;if(skin>.5&&!gl_FrontFacing)discard;vec3 n=normalize(vN);if(dot(n,V)<0.)n=-n;
  vec3 back,flank,line,fin;if(vK.y<.5){back=vec3(.80,.10,.012);flank=vec3(1.,.36,.03);line=vec3(1.,.88,.62);fin=vec3(1.,.44,.06);}else if(vK.y<1.5){back=vec3(.018,.155,.47);flank=vec3(.36,.63,.80);line=vec3(1.,.62,.05);fin=vec3(.96,.66,.10);}else if(vK.y<2.5){back=vec3(.62,.02,.06);flank=vec3(1.,.20,.14);line=vec3(1.,.72,.55);fin=vec3(1.,.55,.10);}else{back=vec3(.07,.03,.46);flank=vec3(.27,.24,.88);line=vec3(.45,.90,1.);fin=vec3(1.,.62,.08);}
  if(skin>.5){c=mix(flank,back,smoothstep(.012,.080,y));c=mix(c,vec3(.88,.94,.94),smoothstep(-.012,-.078,y));vec2 g=vec2(z*30.,y*30.);g.x+=step(.5,fract(g.y*.5))*.5;float px=fwidth(g.x),on=smoothstep(.29,.24,z)*smoothstep(-.44,-.36,z);
   c*=1.+on*(1.-smoothstep(.5,1.5,px))*(.10-.34*smoothstep(.28,.52,length(fract(g)-.5)));float w=.006+px*.012;c=mix(c,line,smoothstep(w*2.,w,abs(y-.030-.07*z+.25*z*z))*on*.95);c*=1.-.42*smoothstep(.010,.004,abs(z-.272+1.5*y*y))*smoothstep(.10,.07,abs(y));c*=1.-.5*smoothstep(.006,.002,abs(y+.016-.1*(z-.44)))*smoothstep(.42,.45,z);
   float e=length(vec2(z-.372,y-.028));c=mix(c,vec3(.95,.92,.74),smoothstep(.038,.034,e));c=mix(c,vec3(.006,.009,.016),smoothstep(.025,.021,e));c+=.9*smoothstep(.010,.006,length(vec2(z-.381,y-.038)));}
  else{float ray=abs(fract((vK.z<1.5?y/max(.05,-z-.30)*2.2:z*13.+y*4.))-.5)*2.;c=mix(fin,flank,.18)*(.74+.34*ray);}
  c*=(.56+.42*smoothstep(-.7,.8,n.y)+.32*max(dot(n,uSunDir),0.))*mix(vec3(1.),uCore,.6);c+=uCore*skin*(.30*pow(max(dot(reflect(-V,n),uSunDir),0.),18.)+.16*pow(1.-abs(dot(n,V)),3.));c=mix(c,mix(uBody,uHalo,uFeel.x),1.-exp(-dist*mix(.034,.020,uFeel.x)));a=near*mix(.88,1.,skin);}
 else{vec2 g=vec2(vQ.x,vQ.y/vK.y)*1.5,k=floor(g+.5),m=k*vec2(.6667,.6667*vK.y);vec4 h=fract(sin(vec4(1.,2.3,3.1,4.7)*(dot(k,vec2(12.9898,78.233))+vK.z*43.17))*43758.5453);float tail=smoothstep(.70,.40,vK.y),head=mix(1.,smoothstep(-1.05,.45,m.y),tail),size=(.16+.26*h.x*h.x)*(.55+.45*head),px=fwidth(g.x)/size;
  vec2 o=(g-k-(h.yz-.5)*(1.-2.*size))/size;float e=1.-dot(o,o),full=mix(1.1-1.15*dot(m,m),head*(1.05-.95*m.x*m.x/(.12+.88*head*head)),tail);
  a=((.36+.64*smoothstep(.62,.10,e))*smoothstep(0.,.16+px,e)+.6*smoothstep(.34,.10,length(o-vec2(-.32,.34))))*step(h.w,full)*step(abs(m.y),1.02-.5*vK.y*step(.5,tail))*mix(1.25,.7,smoothstep(.6,1.8,px))*uDraw.y*smoothstep(1.2,3.2,dist)*smoothstep(uDraw.z,uDraw.z*.45,dist);c=mix(uFoam,uCore,vK.z);}
 if(a<.03)discard;c*=uDim;vec3 q=sqrt(max(c,0.));gl_FragColor=vec4(q*(1.138-.138*q),a);}`;
export function createCurrentLife(U:StreamUniforms){const g=shape(),own={/** Where the two sorts of bubbles and the fish are now; how long the lens is open (s): that much of its way a bubble draws. */uRun:{value:new T.Vector4()},/** How fast the lens goes along (m/s); how bright a bubble is; how far off it is still seen; 0 = the wall is round you .. 1 = you are outside. */uDraw:{value:new T.Vector4(0,.6,46,0)}},m=new T.ShaderMaterial({uniforms:{...U,...own},vertexShader:VERT,fragmentShader:FRAG,transparent:true,/* the thin edge of one splash cut a straight piece out of the next */depthWrite:false,side:T.DoubleSide}),mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.name='current-life';mesh.renderOrder=14;const wrap=(v:number)=>v-Math.floor(v);
 return{mesh,/** `s` = where the lens is, `t` = time, `v` = how fast the lens goes along (m/s), `out` = 1 outside .. 0 inside. */place(s:number,t:number,v:number,calm:boolean,out=0){own.uRun.value.set(wrap((LIFE.speed[0]*t-s)/LIFE.far[0]),wrap((LIFE.speed[1]*t-s)/LIFE.far[0]),wrap((LIFE.speed[2]*t-s)/LIFE.far[1]),calm?.008:.036);own.uDraw.value.set(v,calm?.34:.62,46,out);},dispose(){g.dispose();m.dispose();}};}
export type CurrentLife=ReturnType<typeof createCurrentLife>;
