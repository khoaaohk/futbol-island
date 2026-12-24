/**
 * The water of a duck dive seen from below: the wave itself (the same table of curves as surfWave.ts, waveShape.ts), the clouds of white water it drives
 * down, their fizz, and the wash that runs over the lens. Coordinates: metres over the sea bed, y = 0 still water, origin where the dive began.
 *
 * Light under water comes from lib/under/water.ts (WATER_GLSL); its colours by time of day are `MOOD` here. What you see through the bright window
 * overhead is the surf page's own sky (surfLight.ts skyAt), so a pink evening is pink from below too.
 */
import * as T from 'three';
import {WAVE_GLSL} from './waveShape';
import {SKY_GLSL,type SurfUniforms} from './surfLight';
import {waveGeometry} from './surfWave';
import {FINISH,WATER_GLSL,waterUniforms,type WaterUniforms} from '../under/water';
import {dice} from '../under/shapes';

type Mood={ahead:string;up:string;down:string;glow:string;/** Light on things (times what lib/under gives them by day). */light:string;ray:number;/** Foam from below: lit, in the shade. */foam:string;shade:string;/** Brightness of the sky in the window. */sky:number};
export const MOOD:Record<string,Mood>={
 day:{ahead:'#14a3c8',up:'#86ecf0',down:'#0b6fa3',glow:'#a6f5e4',light:'#ffffff',ray:1.25,foam:'#f4feff',shade:'#6fc3dc',sky:1},
 sunset:{ahead:'#2b7db4',up:'#d993c4',down:'#2a4a94',glow:'#ffa874',light:'#ffdcc0',ray:1.5,foam:'#ffeedd',shade:'#8f86c4',sky:1},
 night:{ahead:'#123f78',up:'#5b8fc9',down:'#0a2454',glow:'#8fb6ea',light:'#7f9fd8',ray:1.0,foam:'#c5dcf6',shade:'#3a5f9c',sky:1},
};
const lin=(h:string,v:T.Vector3)=>{const c=new T.Color(h);return v.set(c.r,c.g,c.b);};

export type DuckUniforms=WaterUniforms&Record<string,{value:unknown}>&{uOff:{value:T.Vector3};uLightC:{value:T.Vector3};uFoamC:{value:T.Vector3};uShadeC:{value:T.Vector3};uSkyK:{value:number};uFloor:{value:number};uReefAt:{value:T.Vector3};uThru:{value:number}};
/** The under-water set of numbers, sharing the wave's own (tables, pictures, sky). */
export function duckUniforms(surf:SurfUniforms):DuckUniforms{
 const U=waterUniforms() as DuckUniforms;
 for(const n of ['uWaveTab','uWaveArc','uForm','uWave','uRun','uFlow','uRipple','uReefTop','uReefBed','uSun','uSunCol','uLow','uMid','uZenith','uSunH','uGem','uLeaf','uGold','uLean'] as const)(U as Record<string,unknown>)[n]=surf[n];
 (U as Record<string,unknown>).uSkyGlow=surf.uGlow;
 U.uOff={value:new T.Vector3()};U.uLightC={value:new T.Vector3(1,1,1)};U.uFoamC={value:new T.Vector3(1,1,1)};U.uShadeC={value:new T.Vector3()};U.uSkyK={value:1};U.uFloor={value:-4};U.uReefAt={value:new T.Vector3(0,0,1/24)};U.uSight.value=44;U.uThru={value:0};
 return U;}
const fwd=new T.Vector3();
export function setDuckMood(U:DuckUniforms,surf:SurfUniforms,sky:string){
 const m=MOOD[sky]??MOOD.day;lin(m.ahead,U.uAhead.value);lin(m.up,U.uUp.value);lin(m.down,U.uDown.value);lin(m.glow,U.uGlow.value);lin(m.light,U.uLightC.value);lin(m.foam,U.uFoamC.value);lin(m.shade,U.uShadeC.value);U.uSkyK.value=m.sky;U.uRay.value=m.ray;
 // the sun (or the moon) bends down at the surface: however low it stands, its beams come from high up
 const s=surf.uSun.value,h=Math.hypot(s.x,s.z)||1,q=Math.min(.70,h/1.33);U.uSunDir.value.set(s.x/h*q,Math.sqrt(1-q*q),s.z/h*q);U.uSlant.value.set(U.uSunDir.value.x/U.uSunDir.value.y,U.uSunDir.value.z/U.uSunDir.value.y);}
/** The beams stand across the view: as setBeams of lib/under does for its own sun. */
export function turnBeams(U:DuckUniforms,camera:T.Camera){camera.getWorldDirection(fwd);const s=U.uSunDir.value,l=Math.hypot(fwd.x,fwd.z)||1,rx=-fwd.z/l,rz=fwd.x/l;let x=-rz*s.y,y=rz*s.x-rx*s.z,z=rx*s.y;const n=1/(Math.hypot(x,y,z)||1);x*=n;y*=n;z*=n;let k=x*fwd.x+y*fwd.y+z*fwd.z;if(k<0){x=-x;y=-y;z=-z;k=-k;}U.uBeam.value.set(x,y,z,Math.max(.25,k));}
/** Everything lib/under lights is lit by this sun's colour here. */
export const tinted=(fs:string)=>fs.replace('uniform vec3 uCam,','uniform vec3 uLightC;uniform vec3 uCam,').replace('vec3 c=alb*l;return','vec3 c=alb*l*uLightC;return');
const WATER=(rays:number)=>tinted(WATER_GLSL(rays));

const WAVE_IN=`uniform highp sampler2D uWaveTab,uWaveArc;uniform vec4 uWave,uRun;uniform vec3 uOff;`;
export function createBelly(U:DuckUniforms,rays:number){
 const mat=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:`${WAVE_GLSL}${WAVE_IN}
varying vec3 vP,vN;varying vec4 vK,vF;
void main(){// the same curve as surfWave.ts, without the small life of the lip
 float H=uWave.x,L=uWave.y,dir=uWave.z,D=position.y,e=position.z,t=position.x/96.;int k=int(position.x+.5);
 float b=waveStage(D,L),i=min(floor(b),3.),f=b-i,g=f*f*(3.-2.*f),hi=waveCrest(D,L);int s=int(i+.5);
 vec4 A=texelFetch(uWaveTab,ivec2(k,s),0),B=texelFetch(uWaveTab,ivec2(k,s+1),0),c=mix(A,B,g),q=mix(texelFetch(uWaveArc,ivec2(k,s),0),texelFetch(uWaveArc,ivec2(k,s+1),0),g);
 vec2 zz=(B.xy-A.xy)*6.*f*(1.-f)*waveStageSlope(D,L)*dir;zz.y=zz.y*hi+c.y*waveCrestSlope(D,L)*dir;
 vec2 tt=vec2(c.z,c.w*hi);vec3 N=normalize(vec3(-tt.y,tt.x,zz.x*tt.y-zz.y*tt.x)),P=vec3(c.x*H,c.y*hi*H,dir*D*H);
 if(e!=0.){float fall=exp(-abs(e)/(1.2*H));P.x+=e;P.y*=fall;N=normalize(mix(vec3(0.,1.,0.),N,fall));}
 float x=P.x/H,xb=max(-x,0.),Db=D+xb*uWave.w,back=step(t,.4),rl=smoothstep(L+1.5,L+3.2,-D);
 float trail=back*smoothstep(-1.2,-3.2,Db)*(.34+.5*exp(-xb*.5))*exp(-xb*H*.03);
 float land=smoothstep(-.7,-1.7,D)*exp(-pow((x-1.75)/.42,2.))*step(.72,t);// where the lip comes down
 float white=smoothstep(3.02,3.5,b)*step(.18,t)*step(t,.97)*(1.-smoothstep(2.2,3.6,x));
 vF=vec4(clamp(max(max(trail,land),max(white,rl*(1.-smoothstep(1.8,4.2,x))*(1.-back)*.8)),0.,1.),smoothstep(1.5,2.5,b)*(1.-smoothstep(3.1,3.5,b))*step(.5,t),clamp(P.y/H,-.3,1.2),t);
 float flow=t>.525?q.x*H+e:P.x;vK=vec4(uRun.z+P.z,flow+uRun.y,D,q.y*H);
 vP=vec3(P.x-uOff.x,P.y,P.z+uOff.z);vN=N;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
 fragmentShader:`${WATER(rays)}${SKY_GLSL.replace('uZenith,uGlow;','uZenith,uSkyGlow;').replace('+uGlow*k','+uSkyGlow*k')}
varying vec3 vP,vN;varying vec4 vK,vF;uniform sampler2D uSwell,uFlow,uReefBed;uniform vec4 uWave;uniform vec3 uGem,uLeaf,uGold,uFoamC,uShadeC,uReefAt;uniform float uSkyK,uFloor,uLean,uThru;
void main(){
 vec3 v=vP-uCam;float L=length(v);v/=L;float H=uWave.x,far=smoothstep(8.,34.,L),up=smoothstep(.02,.62,vF.z);
 // small ripples lean the big wave
 vec2 s=((texture2D(uSwell,vP.xz*.070+uTime*vec2(.0082,.0061)).rg-.5)*.9+(texture2D(uSwell,vP.xz*.21-uTime*vec2(.013,-.010)).rg-.5)*.55)*(1.-.6*far);
 vec3 N=normalize(vN+vec3(s.x,0.,s.y)*.85);float c=dot(v,N);
 // the window: inside it you look out at the sky, bent by the wave; past its edge the water mirrors the reef
 vec3 out_=refract(v,-N,1.33);float open=smoothstep(.665,.725,c)*step(.001,dot(out_,out_));
 vec3 sky=skyAt(vec3(out_.x,max(out_.y,.02),out_.z))*uSkyK;float ss=max(dot(normalize(out_+1e-4),uSun),0.);sky=sky*(1.-.10*open)+uSunCol*(pow(ss,60.)*.7+pow(ss,700.)*4.);
 sky=mix(vec3(dot(sky,vec3(.3,.5,.2))),sky,1.30)*1.16;sky=mix(sky,uUp,.10);
 vec3 r=reflect(v,-N);r.y=min(r.y,-.06);vec2 hit=vP.xz+r.xz*min((vP.y-uFloor)/-r.y,26.);vec3 bed=texture2D(uReefBed,(hit+uReefAt.xy)*uReefAt.z,1.5).rgb;bed*=bed;
 vec3 mir=mix(waterTint(r),bed*(uUp*.5+uAhead*.55),.42*smoothstep(-.05,-.5,r.y));mir=mir*.86+uAhead*.06;
 float net=texture2D(uTex,vP.xz*.17+s*.26+uTime*vec2(.006,.009)).r,lean=s.x*uSunDir.x+s.y*uSunDir.z;
 mir+=(uUp*.55+uGlow*.25)*(smoothstep(.24,.80,net)*.34+smoothstep(.02,.16,lean)*.34)*(.45+.55*smoothstep(.0,.4,v.y));
 // the belly of the wave: sunlight comes through the wall, green where it is thin; the lines run up it as the wave rolls on
 vec2 o=vK.xy,w=vec2(o.x-uWave.z*uLean*o.y,o.y);vec4 a=texture2D(uFlow,w*vec2(1./4.,1./12.)),a2=texture2D(uFlow,w*vec2(1./1.7,1./6.)+.37);
 float thin=exp(-vK.w*.30),line=a.r*.8+a2.r*.5;vec3 belly=mix(uGem*1.05,mix(uLeaf,uGold,.25+.5*thin),smoothstep(.10,.85,up*.75+.35*thin))*(.72+.60*up);
 belly*=mix(vec3(1.),uLightC,.6);belly=mix(belly*.80,belly*1.35+uGlow*.16,smoothstep(.34,.86,line));
 vec3 col=mix(mir,sky,open*(1.-.55*up));col=mix(col,belly,up*(.92-.22*open));
 col+=(uGlow*.6+.25)*smoothstep(.055,.0,abs(c-.695))*.30*(1.-up*.6);
 // white water from below: bright where it is thin, blue in its depth, torn at its edge
 float fo=vF.x,web=a.g*.62+a2.g*.48,m=smoothstep(1.-fo-.10,1.-fo+.12,web)*smoothstep(.02,.14,fo);
 float roll=texture2D(uFlow,vec2(o.x,o.y*1.0)*vec2(1./9.,1./7.)+s*.05).b,bill=roll*.50+a.b*.28+a2.b*.22;// billows upon billows, their hollows blue
 vec3 foam=mix(mix(uShadeC,uAhead,.45)*.80,uFoamC,smoothstep(.34,.70,bill+.10*(1.-fo)));col=mix(col,foam,m*.94);
 col=mix(col,uGem*.42*uLightC,vF.y*.45*(1.-m));
 float wd=max(0.,L-1.5);vec3 keep=exp(-wd*vec3(.052,.030,.026));
 gl_FragColor=vec4(mix(waterTint(v),col,keep)+(uGlow*.75+.08)*sunRays(v,L)*.8,1.);
 // rideShot.ts: from inside the wall you see out through it where the surfer is
 if(uThru>0.){vec3 to=normalize(uDiver+vec3(0.,.7,0.)-uCam);float see=smoothstep(.10,.99,dot(v,to));
  // blue water with the light standing in it: the sun's lines run through the skin, warm where they are bright
  vec3 w=mix(mix(uAhead,uGem*uLightC,.30)*(.80+.35*up),uUp,.10+.30*smoothstep(-.15,.75,v.y));float l=smoothstep(.40,.92,line);w+=(uUp*.35+uGlow*.38+.05)*l*(.35+.65*up)+uUp*.22*smoothstep(.30,.80,net)*(1.-up);
  w=mix(w,foam,m*.72);w+=(uGlow*.75+.08)*sunRays(v,L)*.7;gl_FragColor=vec4(w,1.-(.66*see*see+.03)*(1.-.55*m)*(1.-.42*l)*(1.-.22*smoothstep(.35,.85,net)));}${FINISH}}`});
 let mesh=new T.Mesh(new T.BufferGeometry(),mat),H=0;mesh.frustumCulled=false;mesh.name='duck-belly';mesh.renderOrder=4;
 // the same skin, see-through, for the flight inside the wall: a twin, so nothing is compiled while it flies
 const clear=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,transparent:true,forceSinglePass:true,vertexShader:mat.vertexShader,fragmentShader:mat.fragmentShader}),skin=new T.Mesh(mesh.geometry,clear);skin.frustumCulled=false;skin.name='duck-skin';skin.renderOrder=4;
 return{mesh,skin,/** The mesh follows the size of the wave. */size(h:number,tier:0|1|2){if(Math.abs(h-H)<.01)return;H=h;mesh.geometry.dispose();skin.geometry=mesh.geometry=waveGeometry(tier,h);},dispose(){mesh.geometry.dispose();mat.dispose();clear.dispose();}};}

/** Where a parcel of white water is: thrown down where the lip lands, dragged under, up again behind the wave. `a` = four dice. Returns place and (age, strength). */
const PLUME=`${WAVE_GLSL}uniform vec4 uWave,uRun;uniform vec3 uOff;
vec3 plume(vec4 a,float life,out float age,out float force){float H=uWave.x,L=uWave.y,dir=uWave.z,n=uTime/life+a.x;age=fract(n);float g=floor(n),j=fract(sin(g*12.989+a.y*78.233)*43758.545),j2=fract(sin(g*39.425+a.z*11.135)*24634.634);
 float D0=-.95-j*(L+7.),c=sqrt(9.81*H/.78),roll=smoothstep(-L-1.4,-L-3.,D0),t=age*life,D=D0-uWave.w*c*t/H*.9;
 float x0=mix(1.72+.35*(j2-.5),.2+1.7*j2,roll)*H,x=x0-c*t*mix(.62,.50,roll),dive=(.18+.62*a.w)*mix(1.,.72,roll)*H,y=-dive*sin(3.14159*pow(age,.62))*1.05-.02*H+.10*H*(a.z-.5);
 float curl=t*(3.2-2.*age)+a.y*6.28;x+=cos(curl)*.22*H*age*(1.-.4*age);y+=sin(curl)*.16*H*age;
 force=smoothstep(-.9,-1.9,D0)*smoothstep(-L-9.,-L-5.,D0);return vec3(x-uOff.x,y,dir*D*H+uOff.z+(a.z-.5)*.5*H);}`;
/** The clouds: soft lumps that boil, one draw. */
export function createClouds(U:DuckUniforms,n:number){
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);const r=dice(19),A=new Float32Array(n*4);for(let i=0;i<n*4;i++)A[i]=r();for(let i=0;i<n;i++)A[i*4]=(i+.5*r())/n;g.setAttribute('aA',new T.InstancedBufferAttribute(A,4));g.instanceCount=n;
 const m=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,vertexShader:`uniform float uTime;uniform vec3 uCam;attribute vec4 aA;varying vec2 q;varying vec4 vI;varying vec3 vP;${PLUME}
void main(){float age,force;vec3 p=plume(aA,2.1,age,force);float H=uWave.x,s=(.17+.30*aA.y)*H*(.45+1.0*sqrt(age))*mix(1.,.8,step(4.,H)),L=distance(p,uCam);
 float a=smoothstep(0.,.05,age)*pow(1.-age,1.25)*force*smoothstep(.9*s+1.6,1.5*s+3.4,L);q=position.xy;float tw=(aA.z-.5)*2.4*age+aA.w*6.28;vI=vec4(a,aA.y,age,tw);vP=p;
 vec4 v=viewMatrix*vec4(p,1.);v.xy+=q*s*1.25;/* its depth lies one radius nearer, so the surface does not slice the puff with a straight edge */vec4 c=projectionMatrix*v,d=projectionMatrix*(v+vec4(0.,0.,min(s*1.3,L*.5),0.));c.z=d.z/d.w*c.w;gl_Position=a<.01?vec4(2.,2.,2.,1.):c;}`,
 fragmentShader:`${WATER(0)}varying vec2 q;varying vec4 vI;varying vec3 vP;uniform sampler2D uFlow;uniform vec3 uFoamC,uShadeC;
void main(){float r=length(q);if(r>1.)discard;float c=cos(vI.w),s=sin(vI.w);vec2 u=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*.115+vI.yz*vec2(3.7,.05);
 float b=texture2D(uFlow,u,1.).b,b2=texture2D(uFlow,u*2.6+.3,1.).b,lump=b*.62+b2*.38,edge=1.-r+(lump-.52)*.95;
 float a=smoothstep(.08,.34,edge)*(1.-smoothstep(.62,.98,r))*vI.x;if(a<.012)discard;
 // round lumps, lit from above through the water, blue underneath
 vec3 n=normalize(vec3(q,sqrt(max(.05,1.-r*r))));float l=clamp(.44+.40*n.y+(lump-.5)*1.5,0.,1.);vec3 col=mix(mix(uShadeC,uAhead,.45)*.85,uFoamC,smoothstep(.26,.74,l));
 vec3 v=vP-uCam;float L=length(v);float keep=exp(-max(0.,L-2.)*.045);gl_FragColor=vec4(mix(waterTint(v/L),col,keep),a*.90);${FINISH}}`});
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=20;mesh.name='duck-clouds';return{mesh,dispose(){g.dispose();m.dispose();}};}
/** Fizz: thousands of bubbles would be nice, a few hundred do: streaks of them in the clouds, specks everywhere, and those the surfer leaves. */
export const TRAIL=44;
export function createFizz(U:DuckUniforms,n:number,specks:number){
 const all=n+specks+TRAIL,p=new Float32Array(all*3),k=new Float32Array(all*4),kind=new Float32Array(all),r=dice(7);for(let i=0;i<all;i++){for(let j=0;j<4;j++)k[i*4+j]=r();kind[i]=i<n?0:i<n+specks?1:2;if(kind[i]===1)for(let j=0;j<3;j++)p[i*3+j]=r()*18;if(kind[i]===2)k[i*4]=-99;}
 const g=new T.BufferGeometry(),P=new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage),K=new T.BufferAttribute(k,4).setUsage(T.DynamicDrawUsage);g.setAttribute('position',P);g.setAttribute('aA',K);g.setAttribute('aT',new T.BufferAttribute(kind,1));
 const m=new T.ShaderMaterial({uniforms:{...U,uPx:{value:900}},transparent:true,depthWrite:false,vertexShader:`uniform float uTime,uPx,uThru;uniform vec3 uCam;attribute vec4 aA;attribute float aT;varying float vA,vB;varying vec3 vP;${PLUME}
void main(){vec3 p;float a,s;vB=1.;
 if(aT<.5){float age,force;p=plume(aA,1.7+.8*aA.y,age,force);p+=(vec3(aA.y,aA.z,aA.w)-.5)*vec3(.7,.42,.7)*uWave.x*(.3+age);a=force*smoothstep(0.,.06,age)*(1.-age*age)*.95;s=.012+.034*aA.w*aA.w;}
 else if(aT<1.5){p=position+vec3(sin(uTime*.31+aA.y*30.)*.6,-uTime*.05,cos(uTime*.23+aA.w*30.)*.6);p=mod(p-uCam+9.,18.)-9.+uCam;a=.42;s=.008+.012*aA.y;vB=0.;}
 else{float t=uTime-aA.x;p=position;p.y+=t*.75+t*t*.35;p.x+=sin(aA.y*30.+t*7.)*.05;p.z+=cos(aA.z*30.+t*6.)*.05;a=t<0.||t>2.2?0.:.95*(1.-smoothstep(1.3,2.2,t));s=(.014+.040*aA.w*aA.w)*(.6+min(1.,t))*(1.+.35*uThru);}
 float L=distance(p,uCam);a*=smoothstep(.35,1.1,L)*exp(-L*.05);if(p.y>-.03+uThru*9.)a=0.;/* inside the wall the water stands higher */vP=p;vA=a;vec4 q=projectionMatrix*viewMatrix*vec4(p,1.);gl_Position=a<.01?vec4(2.,2.,2.,1.):q;gl_PointSize=clamp(s*uPx/q.w,1.5,uPx*.045);}`,
 fragmentShader:`${WATER(0)}varying float vA,vB;varying vec3 vP;uniform vec3 uFoamC;
void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);if(r>1.)discard;vec3 t=waterTint(normalize(vP-uCam));float ring=smoothstep(.45,.85,r)*(1.-smoothstep(.92,1.,r)),hi=smoothstep(.42,.12,length(q-vec2(-.30,-.36)));
 gl_FragColor=vec4(vB>.5?mix(t*1.4+.10,uFoamC,clamp(hi+ring*.6,0.,1.)):t*1.15+.22,vB>.5?(ring*.8+hi+.16)*vA:vA*(1.-r*r));${FINISH}}`});
 const e=new T.Points(g,m);e.frustumCulled=false;e.renderOrder=22;e.name='duck-fizz';let next=0;const b0=n+specks;
 return{points:e,px(h:number,fov:number){m.uniforms.uPx.value=h/(2*Math.tan(fov*Math.PI/360));},
  drop(x:number,y:number,z:number,t:number){const j=b0+next;next=(next+1)%TRAIL;p[j*3]=x;p[j*3+1]=y;p[j*3+2]=z;k[j*4]=t;P.clearUpdateRanges();P.addUpdateRange(b0*3,TRAIL*3);P.needsUpdate=true;K.clearUpdateRanges();K.addUpdateRange(b0*4,TRAIL*4);K.needsUpdate=true;},
  dispose(){g.dispose();m.dispose();}};}
/** The endless blue behind everything. */
export function createDeep(U:DuckUniforms,rays:number){const g=new T.IcosahedronGeometry(1,2),m=new T.ShaderMaterial({uniforms:U,side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
 fragmentShader:`${WATER(rays)}varying vec3 vD;void main(){vec3 d=normalize(vD);gl_FragColor=vec4(waterTint(d)+(uGlow*.75+.08)*sunRays(d,uSight),1.);${FINISH}}`}),mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=8;mesh.name='duck-deep';return{mesh,dispose(){g.dispose();m.dispose();}};}
/** Water over the glass, in screen space, for the half second in which the lens changes sides. */
export function createVeil(U:DuckUniforms){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));const u={...U,uVeil:{value:new T.Vector4(0,0,1,.6)}};
 const m=new T.ShaderMaterial({uniforms:u,transparent:true,depthTest:false,depthWrite:false,vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`uniform vec4 uVeil;uniform float uTime;uniform sampler2D uFlow;uniform vec3 uAhead,uUp,uFoamC,uShadeC;varying vec2 q;
void main(){float k=uVeil.x,off=uVeil.y,way=uVeil.z;vec2 u=vec2(q.x*uVeil.w,q.y)*.5;
 vec4 a=texture2D(uFlow,u*.80+vec2(.13,uTime*(way>0.?-.75:.55))),b=texture2D(uFlow,u*2.1+vec2(.4,uTime*(way>0.?-1.3:.9)));float lump=a.b*.6+b.b*.4,y=q.y*.5+.5;
 float cover,foam;
 if(off<.5){// a swell of water rises over the glass from below (coming up: the bubbles close in from above)
  float e=(way>0.?1.-y:y)*1.0,edge=k*1.5-(1.-e)*1.0-(lump-.5)*.35;cover=smoothstep(-.02,.10,edge);foam=1.-smoothstep(.02,.45,edge)*.55;}
 else{// it runs off: under water the bubbles stream up and thin out, above it the sheet tears and slides down
  float e=(way>0.?y:1.-y),edge=(k-.56)*2.1+(lump-.5)*1.5+(e-.5)*.7*(1.-k);cover=smoothstep(-.08,.34,edge)*mix(.72,1.,smoothstep(.75,1.,k));foam=.35+.35*(1.-smoothstep(.0,.8,edge));}
 vec3 c=mix(mix(uAhead*1.12,uUp,.08+.22*y)*(.80+.4*lump),mix(uShadeC,uFoamC,smoothstep(.30,.70,lump)),foam*smoothstep(.36,.60,lump+.16*foam));
 gl_FragColor=vec4(c,k>=.995?1.:cover);
#include <colorspace_fragment>
}`});
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=99;mesh.name='duck-veil';mesh.visible=false;
 return{mesh,set(k:number,clearing:boolean,way:number,aspect:number){mesh.visible=k>.001;u.uVeil.value.set(k,clearing?1:0,way,aspect);},dispose(){g.dispose();m.dispose();}};}
