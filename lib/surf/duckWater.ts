/**
 * The water of a duck dive seen from below: the wave itself (the same table of curves as surfWave.ts, waveShape.ts), the clouds of white water it drives
 * down, their fizz, and the wash that runs over the lens. Coordinates: metres over the sea bed, y = 0 still water, origin where the dive began.
 *
 * Light under water: the big sea's own (duckLight.ts), its colours by time of day too. What you see through the bright window
 * overhead is the surf page's own sky (surfLight.ts skyAt), so a pink evening is pink from below too.
 */
import * as T from 'three';
import {WAVE_GLSL,WAVE_ROWS} from './waveShape';
import {SKY_GLSL,type SurfUniforms} from './surfLight';
import {columns} from './surfWave';
import {FINISH,TINT,waterUniforms,type WaterUniforms} from '../under/water';
import {NET_GLSL} from '../under/deepLight';
import {DIVE_GLSL as WATER,hourOf,OWN,setWater,SHOT_MOOD} from './duckLight';
import {FINS,FIN_ROOT,FIN_SWEEP} from './boardFins';
import {dice} from '../under/shapes';

const lin=(h:string,v:T.Vector3)=>{const c=new T.Color(h);return v.set(c.r,c.g,c.b);};

export type DuckUniforms=WaterUniforms&Record<string,{value:unknown}>&{uOff:{value:T.Vector3};uFoamC:{value:T.Vector3};uShadeC:{value:T.Vector3};uSkyK:{value:number};/** The low sky along the window's rim. */uRim:{value:T.Vector3};/** The shafts under the surface and further down, as the screen shows them (they only add light, so nothing is left to do in the pixel). */uShaft0:{value:T.Color};uShaft1:{value:T.Color};uReefAt:{value:T.Vector3};/** The board in the shot: its tail, where it points, the way out of the water. */uTail:{value:T.Vector3};uNose:{value:T.Vector3};uOut:{value:T.Vector3};/** Where the shot's shafts of light come from. */uShaft:{value:T.Vector3};/** The sky in the window turned to where the shafts come from. */uTurn:{value:T.Vector2};/** Soft shade where the corals stand, and where that picture lies; the surfer's own (duckWorld.ts floorPaint). */uShadeMap:{value:T.Texture|null};uShadeAt:{value:T.Vector2};uUnder:{value:T.Vector4}};
/** The under-water set of numbers, sharing the wave's own (tables, pictures, sky). */
export function duckUniforms(surf:SurfUniforms):DuckUniforms{
 const U=waterUniforms() as DuckUniforms;
 for(const n of ['uWaveTab','uWaveArc','uForm','uWave','uRun','uFlow','uRipple','uReefTop','uReefBed','uSun','uSunCol','uLow','uMid','uZenith','uSunH','uGem','uLeaf','uGold','uLean'] as const)(U as Record<string,unknown>)[n]=surf[n];
 (U as Record<string,unknown>).uSkyGlow=surf.uGlow;
 U.uOff={value:new T.Vector3()};U.uFoamC={value:new T.Vector3(1,1,1)};U.uShadeC={value:new T.Vector3()};U.uSkyK={value:1};U.uRim={value:new T.Vector3()};U.uShaft0={value:new T.Color()};U.uShaft1={value:new T.Color()};U.uFloor.value=-4;U.uReefAt={value:new T.Vector3(0,0,1/24)};U.uSight.value=44;U.uTail={value:new T.Vector3()};U.uNose={value:new T.Vector3(0,0,1)};U.uOut={value:new T.Vector3(1,0,0)};U.uShaft={value:new T.Vector3(.5,.8,.2)};U.uTurn={value:new T.Vector2(1,0)};U.uShadeMap={value:null};U.uShadeAt={value:new T.Vector2()};U.uUnder={value:new T.Vector4()};
 return U;}
/** How far (radians). */
const TURN=1.;
/** The hour's water and light (duckLight.ts setWater: the big sea's), foam, shafts and the sky in the window, and where the light comes from. */
export function setDuckMood(U:DuckUniforms,surf:SurfUniforms,sky:string,shot=false){
 const m=(shot?SHOT_MOOD:OWN)[hourOf(sky)];setWater(U,sky,shot);lin(m.foam,U.uFoamC.value);lin(m.shade,U.uShadeC.value);U.uSkyK.value=m.sky;U.uRay.value=m.ray;{const c=surf.uLow.value;if(hourOf(sky)==='day')U.uRim.value.set(.46,.96,1.12).multiplyScalar(c.r*.3+c.g*.5+c.b*.2);/* by day its cream was a khaki line through green water (as in lib/under/surface.ts) */else U.uRim.value.set(c.r,c.g,c.b);}
 {/* the colour of the big sea's rays, a third of the bright water in it lower down; FINISH (lib/under/water.ts) worked out once */const r=U.uRayC.value,u=U.uUp.value;for(const [o,k] of [[U.uShaft0.value,0],[U.uShaft1.value,.34]] as const){const f=(a:number,b:number)=>{const x=a*1.5*(1-k)+b*k;return x*(1+x*.12)/(1+x*.30);};o.setRGB(f(r.x,u.x),f(r.y,u.y),f(r.z,u.z)).convertLinearToSRGB();}}
 // the sun (or the moon) bends down at the surface: however low it stands, its beams come from high up
 // It stands a little further into the picture (the lens looks out to sea, -x) than over the water, so its light is seen and not only felt; the window's sky turns with it.
 const s=surf.uSun.value,h=Math.hypot(s.x,s.z)||1,q=Math.min(.66,h/1.33),a=Math.atan2(s.z,-s.x),k=shot?0:Math.sign(a)*Math.min(Math.abs(a)*.6,TURN),c=Math.cos(k),n=Math.sin(k),x=(s.x*c-s.z*n)/h,z=(s.x*n+s.z*c)/h;U.uTurn.value.set(c,n);U.uSunDir.value.set(x*q,Math.sqrt(1-q*q),z*q);U.uSlant.value.set(U.uSunDir.value.x/U.uSunDir.value.y,U.uSunDir.value.z/U.uSunDir.value.y);}
/** The surf's own sky, beside the water's own glow. */
export const SKY=SKY_GLSL.replace(/\buGlow\b/g,'uSkyGlow');

/** The shot's light: a few broad soft shafts that fan out from one place high over the water, never over the face (uDiver = the surfer). */
const SHAFTS=`uniform vec3 uShaft;float faceAt(vec3 v){return smoothstep(.90,.985,dot(v,normalize(uDiver+vec3(0.,.95,0.)-uCam)));}
float shafts(vec3 v){vec3 e=normalize(vec3(uShaft.z,0.,-uShaft.x)),f=cross(uShaft,e);vec2 p=vec2(dot(v,e),dot(v,f));float z=dot(v,uShaft),g=atan(p.y,p.x);
 float a=.5+.5*sin(g*6.+1.2*sin(g*2.+.7)+.22*sin(uTime*.5)),b=.5+.5*sin(g*11.-1.7*sin(g*3.)-uTime*.16);
 return(smoothstep(.42,.95,a)*(.45+.55*b))*smoothstep(-.45,.80,z)*smoothstep(.02,.34,length(p))*(1.-.9*faceAt(v));}
`;
const WAVE_IN=`uniform highp sampler2D uWaveTab,uWaveArc;uniform vec4 uWave,uRun;uniform vec3 uOff;`;
/** The wave's own rows (tight where wall and roof bend), then skirts that run on as open sea. Not surfWave.ts waveGeometry: that one carries the sea net, whose points are metres and not rows. */
export function bellyGeometry(H:number){const cols=columns(2,H),rows:[number,number][]=[-420,-160,-70,-34,-17,-8,-3.5].map(e=>[0,e]),C=cols.length,idx:number[]=[];
 for(let k=0;k<WAVE_ROWS;k++)if(k%(k<30?5:k<42||k>86?3:k<48?2:1)===0||k===WAVE_ROWS-1)rows.push([k,0]);for(const e of [2.5,6,12,22,40,80,220])rows.push([WAVE_ROWS-1,e]);
 const pos=new Float32Array(rows.length*C*3);rows.forEach(([k,e],r)=>cols.forEach((D,c)=>pos.set([k,D,e],(r*C+c)*3)));
 for(let r=rows.length-2;r>=0;r--)for(let c=0;c<C-1;c++){const a=r*C+c,b=a+1,d=a+C;idx.push(a,b,d,b,d+1,d);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(idx);return g;}
/** For the underside, at its corners: the water far away in that direction, and the wide fields of light. Both change slowly, and the underside is half the picture. */
const CORNER=`uniform vec3 uCam,uSunDir,uAhead,uUp,uDown,uGlow,uSide,uOutCol;uniform vec2 uSlant,uOutDir;uniform float uTime;varying vec4 vT;
${TINT}
${NET_GLSL.slice(NET_GLSL.indexOf('float field('))}`;
export function createBelly(U:DuckUniforms){
 const mat=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:`${WAVE_GLSL}${WAVE_IN}${CORNER}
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
 vP=vec3(P.x-uOff.x,P.y,P.z+uOff.z);vN=N;vT=vec4(waterTint(normalize(vP-uCam)),field(vP));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
 fragmentShader:`${WATER}${SKY}
varying vec3 vP,vN;varying vec4 vK,vF,vT;uniform sampler2D uRipple,uFlow,uReefBed;uniform vec4 uWave;uniform vec3 uGem,uLeaf,uFoamC,uShadeC,uReefAt,uRim;uniform float uSkyK,uLean;uniform vec2 uTurn;
void main(){
 vec3 v=vP-uCam;float L=length(v);v/=L;float H=uWave.x,far=smoothstep(3.,20.,L),up=smoothstep(.02,.62,vF.z);
 // ripples with long backs that run in with the swell, and a shorter set across them. Slopes read from one painted picture of heights: round by themselves, and its small copies keep them quiet far away
 vec2 p=vP.xz,q=vec2(p.x*.91+p.y*.41,p.y*.91-p.x*.41);
 /* which copy to read: by hand from distance and height, so no reading many times over at a flat angle */float lod=log2(1.+.066*L*L/max(vP.y-uCam.y,.25));vec4 a=textureLod(uRipple,p*vec2(.082,.036)-uTime*vec2(.038,.006),max(0.,lod-1.6)+.3),b=textureLod(uRipple,q*vec2(.260,.150)-uTime*vec2(.066,-.022),lod+.1);
 vec2 s=(a.xy-.5)*vec2(.86,.44),t=(b.xy-.5)*vec2(.80,.62)*(1.-.75*far);if(L<4.)t+=(textureLod(uRipple,q*vec2(.71,.45)-uTime*vec2(.07,-.03),.8).xy-.5)*vec2(.62,.50)*smoothstep(4.,1.2,L);/* the finest only over your head */s=(s+vec2(t.x*.91-t.y*.41,t.y*.91+t.x*.41))*(1.-.55*far);
 vec3 n=normalize(vN),N=normalize(n+vec3(s.x,0.,s.y));float c=dot(v,N),k=dot(v,uSunDir)*.5+.5,sun=vT.w;k*=k*k;
 // the mirror: the deep and the reef, and light where a ripple leans
 vec3 r=reflect(v,-N);float tilt=r.y-reflect(v,-n).y,lit=tilt*1.15+(s.x*uSunDir.x+s.y*uSunDir.z)*.6-.09;lit=mix(.5+.5*lit/(.21+.14*smoothstep(3.5,1.,L)+abs(lit)),.44,.34*far);r.y=min(r.y,-.06);
 float reef=.42*smoothstep(-.15,-.65,r.y)*smoothstep(.80,.70,c);vec3 dark=waterTint(r)*.80,pale=mix(uAhead,uUp,.72)*(.42+.22*sun+.80*k)+uGlow*k*.25;
 if(reef>.01){/* read only where it is seen */vec3 bed=textureLod(uReefBed,(p+r.xz*min((vP.y-uFloor)/-r.y,26.)+uReefAt.xy)*uReefAt.z,3.6).rgb;dark=mix(dark,bed*bed*(uUp*.55+uAhead*.6),reef);}
 vec3 col=mix(dark,pale,lit);col=max(mix(vec3(dot(col,vec3(.3,.55,.15))),col,1.28),0.);float hi=smoothstep(.62,.92,lit);col+=(uFoamC*.20+uGlow*(.06+.70*k))*hi*(.4+.7*sun);
 // the belly of the wave: glass with the sun behind it, green where it is thin
 float thin=exp(-vK.w*.30);vec3 belly=mix(uAhead*.80,mix(uLeaf,uUp,.5)*1.08,clamp(up*.45+.40*thin+(lit-.5)*.75,0.,1.));
 belly+=mix(uGlow,uSunCol,.4)*(.20+.80*k)*thin*thin*up*(.25+1.1*hi);col=mix(col,belly,up*.88);
 // the window: the whole sky, pressed into one bright round by the water. No cut: it opens as fast as the light gets through, red a little before blue
 float e=c+(dot(v,n)-.70)*1.25;vec3 open=smoothstep(vec3(.598,.606,.614),vec3(.785,.790,.795),vec3(e))*smoothstep(.44,.64,dot(v,n));/* only near the window: no loose scraps of sky */
 if(open.r>.004){
  vec3 o=(v-N*c)*1.33+N*sqrt(max(1.-1.77*(1.-c*c),0.));o=normalize(vec3(o.x*uTurn.x+o.z*uTurn.y,max(o.y,.02),o.z*uTurn.x-o.x*uTurn.y));
  vec3 sky=skyAt(o);float ss=max(dot(o,uSun),0.);sky=mix(vec3(dot(sky,vec3(.3,.5,.2))),sky,1.16)*uSkyK;ss*=ss;float s8=ss*ss;s8*=s8;
  float cl=textureLod(uRipple,o.xz/(o.y+.45)*.24+uTime*.002,1.).b;sky=mix(sky,sky*.42+uFoamC*uSkyK*.56,smoothstep(.50,.62,cl)*smoothstep(.05,.35,o.y));
  sky+=uSunCol*(s8*.55+pow(s8,9.)*3.2);sky*=.86+.28*lit;col=mix(col+(pale*.40+uRim*(.20+.36*k)+uGlow*.30*k)*open.g*(1.-open.g)*2.8,sky,open*(1.-.40*up));}
 // white water from below: bright where it is thin, blue in its depth, torn at its edge
 float m=0.,fo=vF.x;if(fo>.02){/* read only where there is foam, so the size of the picture is worked out by hand */vec2 o=vK.xy,w=vec2(o.x-uWave.z*uLean*o.y,o.y);lod=log2(1.+.45*L);vec4 e1=textureLod(uFlow,w*vec2(1./4.,1./9.),lod),e2=textureLod(uFlow,w*vec2(1./1.7,1./4.)+.37,lod+.8);float roll=textureLod(uFlow,o*vec2(1./9.,1./7.)+s*.05,max(0.,lod-1.)).b,bill=roll*.50+e1.b*.28+e2.b*.22;// billows upon billows, their hollows blue
 float web=e1.g*.48+e2.g*.34+(roll-.5)*.55+.12;m=smoothstep(1.-fo-.24,1.-fo+.26,web)*smoothstep(.02,.22,fo);
 vec3 foam=mix(mix(uShadeC,uAhead,.55)*.72,uFoamC,smoothstep(.36,.66,bill+.16*(lit-.5)+.10*(1.-fo)));foam=mix(mix(uUp,foam,.45),foam,m);col=mix(col,foam,m*.94);}
 col=mix(col,uGem*.42*uLightC,vF.y*.45*(1.-m));
 float keep=exp(-max(0.,L-2.)*.033);
 gl_FragColor=vec4(mix(vT.rgb,col,vec3(keep*keep,keep,keep)),1.);${FINISH}}`});
 let mesh=new T.Mesh(new T.BufferGeometry(),mat),H=0;mesh.frustumCulled=false;mesh.name='duck-belly';mesh.renderOrder=4;
 // the same skin, see-through, for the flight inside the wall: a twin, so nothing is compiled while it flies
 const clear=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,vertexShader:mat.vertexShader,fragmentShader:`${WATER}${SHAFTS}${SKY}
varying vec3 vP,vN;varying vec4 vK,vF;uniform sampler2D uSwell,uFlow;uniform vec3 uFoamC,uShadeC;uniform vec4 uWave;
void main(){vec3 v=vP-uCam;float L=length(v);v/=L;vec2 o=vK.xy;
 // a skin that breathes: three sizes of slow swell, no lines
 vec4 a=texture2D(uSwell,o*vec2(.052,.041)+uTime*vec2(.011,.017)),b=texture2D(uSwell,o*vec2(.128,.105)-uTime*vec2(.019,-.026)),e=texture2D(uSwell,o*.31+uTime*vec2(.04,.05));
 vec2 s=(a.rg-.5)*1.1+(b.rg-.5)*.7+(e.rg-.5)*.30;vec3 n=normalize(vN),t=normalize(cross(n,vec3(1e-3,.2,1.))),N=normalize(n+(t*s.x+cross(n,t)*s.y)*.95);
 float c=abs(dot(v,N)),up=smoothstep(-.05,1.05,vF.z),far=smoothstep(3.,20.,L);
 // looked at flat it is a mirror of the water, looked at straight it lets the evening in
 float mirror=pow(1.-c,2.2),roll=a.b*.6+b.b*.4;
 vec3 water=mix(mix(uDown,uAhead,.55+.45*up),uUp,clamp(.10+.42*up+.28*v.y,0.,.8)),silver=mix(uAhead,uUp,.55)*1.05+.06;
 vec3 w=mix(water,silver,clamp(mirror*.75+(s.x+s.y)*.55,0.,.85));
 vec3 q=refract(v,-N*sign(dot(v,N)),1.33);q=dot(q,q)<.01?v:q;vec3 sky=skyAt(normalize(vec3(q.x,abs(q.y)*.55+.02,q.z)));sky=max(mix(vec3(dot(sky,vec3(.3,.5,.2))),sky,1.45),0.);
 float in_=smoothstep(.55,1.0,c+(s.x-s.y)*1.3)*smoothstep(.20,.36,roll);{float k=in_*(.10+.75*up)*(.30+.70*smoothstep(.24,.36,e.b))*(1.-.6*far);k=smoothstep(.12,.55,k);w=mix(w,sky*vec3(1.35,1.02,.86),k*.88);}/* clear patches of evening, not a grey mixture */float net=texture2D(uTex,o*vec2(.23,.17)+s*.42+uTime*vec2(.010,.014)).r*.6+texture2D(uTex,o*vec2(.44,.36)-s*.40-uTime*vec2(.013,-.02)).r*.4;w+=(uUp*.55+uGlow*.12)*smoothstep(.16,.80,net)*(.16+.36*up)*smoothstep(.6,2.6,L);/* the light net of the ripples */
 float lit=smoothstep(.04,.40,s.x*.8+s.y*.6);w+=(uUp*.42+uGlow*.20)*lit*lit*(.35+.65*up);w*=1.-.30*smoothstep(.04,.40,-s.x*.8-s.y*.6);
 // torn white at the foot of the lip and on the back
 float web=texture2D(uFlow,o*vec2(1./4.,1./9.)).g*.6+texture2D(uFlow,o*vec2(1./1.9,1./4.)+.37).g*.45,m=smoothstep(1.-vF.x-.22,1.-vF.x+.22,web)*smoothstep(.02,.3,vF.x);w=mix(w,mix(uShadeC,uFoamC,smoothstep(.3,.8,web)),m*.62);
 w=mix(waterTint(v),w,exp(-L*.055));float sh=shafts(v);w+=(uGlow*.62+uUp*.12)*sh*.75;
 float see=smoothstep(.80,.985,dot(v,normalize(uDiver+vec3(0.,.62,0.)-uCam)));
 // it never ends in an edge: where it turns away from the eye it melts into the water
 float turn=smoothstep(.0,.38,abs(dot(v,n))+.10*(s.x+s.y));
 gl_FragColor=vec4(w,mix(.54+.26*mirror+.24*in_+.12*sh+.12*lit,.15+.10*lit,see)*turn*smoothstep(-.03,.24,vF.z)/* no edge where the wall runs out over the reef */*smoothstep(.12,.75,L)*(1.-smoothstep(2.+.30*uWave.x,3.6+.62*uWave.x,L))/* only the wall you are in: the far side of the lip and the sea out there would lie over it as grey panels */);${FINISH}}`}),skin=new T.Mesh(mesh.geometry,clear);skin.frustumCulled=false;skin.name='duck-skin';skin.renderOrder=4;
 return{mesh,skin,/** The mesh follows the size of the wave. */size(h:number){if(Math.abs(h-H)<.01)return;H=h;if(!mesh.geometry.index){mesh.geometry.dispose();skin.geometry=mesh.geometry=bellyGeometry(h);return;}/* the same mesh, only its columns move: nothing is made anew as you go under */const at=mesh.geometry.getAttribute('position') as T.BufferAttribute,a=at.array,cols=columns(2,h),C=cols.length;for(let i=0;i<at.count;i++)a[i*3+1]=cols[i%C];at.needsUpdate=true;},dispose(){mesh.geometry.dispose();mat.dispose();clear.dispose();}};}

/** Where a parcel of white water is: thrown down where the lip lands, dragged under, up again behind the wave. `a` = four dice. Returns place and (age, strength). */
const PLUME=`${WAVE_GLSL}uniform vec4 uWave,uRun;uniform vec3 uOff;
vec3 plume(vec4 a,float life,out float age,out float force){float H=uWave.x,L=uWave.y,dir=uWave.z,n=uTime/life+a.x;age=fract(n);float g=floor(n),j=fract(sin(g*12.989+a.y*78.233)*43758.545),j2=fract(sin(g*39.425+a.z*11.135)*24634.634);
 float D0=-.95-j*(L+7.),c=sqrt(9.81*H/.78),roll=smoothstep(-L-1.4,-L-3.,D0),t=age*life,D=D0-uWave.w*c*t/H*.9;
 float x0=mix(1.72+.35*(j2-.5),.2+1.7*j2,roll)*H,x=x0-c*t*mix(.62,.50,roll),dive=(.18+.62*a.w)*mix(1.,.72,roll)*H,y=-dive*sin(3.14159*pow(age,.62))*1.05-.02*H+.10*H*(a.z-.5);
 float curl=t*(3.2-2.*age)+a.y*6.28;x+=cos(curl)*.22*H*age*(1.-.4*age);y+=sin(curl)*.16*H*age;
 force=smoothstep(-.9,-1.9,D0)*smoothstep(-L-9.,-L-5.,D0);return vec3(x-uOff.x,y,dir*D*H+uOff.z+(a.z-.5)*.5*H);}`;
/** In the shot the same parcels are torn off behind the board and its fins: they stream back along the skin, curl, open and thin. Place and (age, strength). */
// The same particles start in three narrow streams, then curl, rise and disperse.
const wakeOrigin=(i:number)=>{const [x,z,h]=FINS[i];return `vec3(${x.toFixed(3)},${(FIN_ROOT-h).toFixed(3)},${(z-FIN_SWEEP).toFixed(3)})`;};
const WAKE=`uniform vec3 uTail,uNose,uOut;uniform float uThru;
vec3 wake(vec4 a,float life,float wide,out float age){float n=uTime/life+a.x;age=fract(n);float j=fract(sin(floor(n)*12.989+a.y*78.233)*43758.545);vec3 side=cross(uOut,uNose);float t=age*life,turn=t*(5.5-2.*age)+a.y*6.28,r=(.008+.34*age*(.4+.9*j))*wide;
 vec3 fin=a.w<.4?${wakeOrigin(0)}:(a.w<.7?${wakeOrigin(1)}:${wakeOrigin(2)});
 return uTail+uNose*(fin.z-t*(1.5+1.1*a.z))+side*(fin.x+(a.z-.5)*.5*age*wide+cos(turn)*r)+uOut*(fin.y-(.16+.40*j)*age+sin(turn)*r*.8)+vec3(0.,.14*t*t,0.);}`;
/**
 * The clouds: soft lumps that boil. In the same draw, after them, `beams` shafts of light: long soft planes that hold the sun's direction and turn to the eye
 * round it, standing in the water round the dive, so some pass in front of the surfer and some behind. They only add light (premultiplied, no cover).
 * A shaft is a ribbon of eight steps from the water line to the floor: how strong it is changes slowly along it and is worked out at its corners, each pixel only
 * looks up its finer rays (they lie over half the picture, several on top of each other).
 */
export function createClouds(U:DuckUniforms,puffs:number,beams:number){const n=puffs+beams;
 const g=new T.InstancedBufferGeometry();/* across; the height of each step: metres, and shares of the floor's depth. For a lump only its first and its last row differ */const rows=[[.06,0],[-.14,0],[-.44,0],[0,.3],[0,.5],[0,.7],[.9,1],[.4,1],[-.1,1]];g.setAttribute('position',new T.Float32BufferAttribute(rows.flatMap(([m,f])=>[-1,m,f,1,m,f]),3));g.setIndex(rows.slice(1).flatMap((_,k)=>[2*k,2*k+1,2*k+3,2*k,2*k+3,2*k+2]));const r=dice(19),A=new Float32Array(n*4);for(let i=0;i<n*4;i++)A[i]=r();for(let i=0;i<n;i++)A[i*4]=(i+.5*r())/n;g.setAttribute('aA',new T.InstancedBufferAttribute(A,4));g.instanceCount=n;
 const m=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,vertexShader:`uniform float uTime,uFloor,uRay;uniform vec3 uCam,uSunDir,uShaft0,uShaft1;attribute vec4 aA;varying vec2 q;varying vec4 vI;varying vec3 vP;${PLUME}${WAKE}
void main(){if(gl_InstanceID>=${puffs}){float i=float(gl_InstanceID-${puffs})+.5,k=i/${beams}.,z=fract(i*.618);vec3 b=vec3(3.4-17.*k+.5*sin(uTime*.13+aA.y*6.),0.,mix(-6.5,6.5,z)*(.40+.60*k)+.4*sin(uTime*.17+aA.z*6.));
  float y=position.y+position.z*uFloor,t=-y/uSunDir.y,w=(.20+1.10*aA.w*aA.w)*(1.+.13*(t+3.));vec3 p=b-uSunDir*t,e=normalize(cross(uSunDir,uCam-b+uSunDir*2.));
  float o=sin(b.x*.71+.8*sin(b.z*.47)+uTime*.16)*cos(b.z*.63-uTime*.11)+.12;/* the bright places of the ceiling, lib/under/deepLight.ts field */p+=e*(position.x*.92*w);float L=distance(p,uCam);t=max(t,0.);
  /* brightest under the surface, gone before the sand */float k_=(.35+.65*(.50+.50*sin(uTime*(.35+.3*aA.z)+aA.y*6.28))*(.35+.90*smoothstep(-.45,.50,o)))*exp(-t*.13)*smoothstep(1.,5.,L)*exp(-L*.05)*smoothstep(-.1,.9,y-uFloor)*smoothstep(.06,-.44,y)*uRay;
  q=vec2(position.x*.92,t);vI=vec4(-1.,aA.y,k_,.20+1.10*aA.w*aA.w);vP=mix(uShaft0,uShaft1,smoothstep(.3,5.,t));gl_Position=uThru>.5||uRay<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);return;}
 float age,force;vec3 p=plume(aA,2.1,age,force);float H=uWave.x,s=(.17+.30*aA.y)*H*(.45+1.0*sqrt(age))*mix(1.,.8,step(4.,H)),L=distance(p,uCam);
 float a=smoothstep(0.,.05,age)*pow(1.-age,1.25)*force*smoothstep(.9*s+1.6,1.5*s+3.4,L);
 if(uThru>.5&&fract(aA.y*7.3)<.8){p=wake(aA,1.15+.6*aA.y,1.,age);s=(.03+.045*aA.w)+(.07+.13*aA.y*aA.y)*age;L=distance(p,uCam);a=smoothstep(0.,.07,age)*pow(1.-age,1.2)*.66*smoothstep(.5,1.4,L);}else if(uThru>.5)a=0.;q=vec2(position.x,position.y>.05&&position.z<.5?1.:-1.);float tw=(aA.z-.5)*2.4*age+aA.w*6.28;vI=vec4(a,aA.y,age,tw);vP=p;
 vec4 v=viewMatrix*vec4(p,1.);vec2 ax=(viewMatrix*vec4(uNose,0.)).xy;ax=uThru>.5?ax/max(length(ax),.2):vec2(1.,0.);/* in the shot drawn out along the way the board goes */v.xy+=(ax*q.x*mix(1.,2.1,uThru)+vec2(-ax.y,ax.x)*q.y)*s*1.25;/* its depth lies one radius nearer, so the surface does not slice the puff with a straight edge */vec4 c=projectionMatrix*v,d=projectionMatrix*(v+vec4(0.,0.,min(s*1.3,L*.5),0.));c.z=d.z/d.w*c.w;gl_Position=a<.01?vec4(2.,2.,2.,1.):c;}`,
 fragmentShader:`${WATER}varying vec2 q;varying vec4 vI;varying vec3 vP;uniform sampler2D uFlow;uniform vec3 uFoamC,uShadeC;uniform float uThru;
void main(){if(vI.x<0.){// a shaft: finer rays inside it that wander sideways
  float e=1.-q.x*q.x,a=e*e*vI.z-.012;if(a<.002)discard;
  float x=q.x*vI.w,t=q.y;float f=texture2D(uTex,vec2(x*.075+vI.y*5.,uTime*.010+vI.y),1.).g*.62+texture2D(uTex,vec2(x*.21-uTime*.010,vI.y*3.+uTime*.016),1.).g*.38;a=1.75*a/(1.+1.4*a)*smoothstep(.37,.66,f);/* it takes a share away of what is behind it, or it burns out the bright sand at its foot */gl_FragColor=vec4(vP*a,a*.72);return;}
 float r=length(q);if(r>1.)discard;float c=cos(vI.w),s=sin(vI.w);vec2 u=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*.115+vI.yz*vec2(3.7,.05);
 float b=texture2D(uFlow,u,1.).b,b2=texture2D(uFlow,u*2.6+.3,1.).b,lump=b*.62+b2*.38,edge=1.-r+(lump-.52)*(.95+.75*uThru);
 float a=smoothstep(.08,.34,edge)*(1.-smoothstep(.62,.98,r))*vI.x;if(a<.012)discard;
 // round lumps, lit from above through the water, blue underneath
 vec3 n=normalize(vec3(q,sqrt(max(.05,1.-r*r))));float l=clamp(.44+.40*n.y+(lump-.5)*1.5+.12*uThru,0.,1.);vec3 col=mix(mix(uShadeC,uAhead,.45)*.85,uFoamC,smoothstep(.26,.74,l));
 vec3 v=vP-uCam;float L=length(v);float keep=exp(-max(0.,L-2.)*.045);gl_FragColor=vec4(mix(waterTint(v/L),col,keep),a*.90);${FINISH}gl_FragColor.rgb*=gl_FragColor.a;}`});
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=20;mesh.name='duck-clouds';return{mesh,dispose(){g.dispose();m.dispose();}};}
/** Fizz: thousands of bubbles would be nice, a few hundred do: streaks of them in the clouds, specks everywhere, and those the surfer leaves. */
export const TRAIL=44;
export function createFizz(U:DuckUniforms,n:number,specks:number){
 const all=n+specks+TRAIL,p=new Float32Array(all*3),k=new Float32Array(all*4),kind=new Float32Array(all),r=dice(7);for(let i=0;i<all;i++){for(let j=0;j<4;j++)k[i*4+j]=r();kind[i]=i<n?0:i<n+specks?1:2;if(kind[i]===1)for(let j=0;j<3;j++)p[i*3+j]=r()*18;if(kind[i]===2)k[i*4]=-99;}
 const g=new T.BufferGeometry(),P=new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage),K=new T.BufferAttribute(k,4).setUsage(T.DynamicDrawUsage);g.setAttribute('position',P);g.setAttribute('aA',K);g.setAttribute('aT',new T.BufferAttribute(kind,1));
 const m=new T.ShaderMaterial({uniforms:{...U,uPx:{value:900}},transparent:true,depthWrite:false,vertexShader:`uniform float uTime,uPx;uniform vec3 uCam;attribute vec4 aA;attribute float aT;varying float vA,vB;varying vec3 vP;${PLUME}${WAKE}
void main(){vec3 p;float a,s;vB=1.;
 if(aT<.5){float age,force;p=plume(aA,1.7+.8*aA.y,age,force);p+=(vec3(aA.y,aA.z,aA.w)-.5)*vec3(.7,.42,.7)*uWave.x*(.3+age);a=force*smoothstep(0.,.06,age)*(1.-age*age)*.95;s=.012+.034*aA.w*aA.w;
  if(uThru>.5){p=wake(aA.yzwx,1.3+1.1*aA.y,1.5,age);p+=(fract(aA.wxy*vec3(7.1,5.3,9.7))-.5)*(.018+.43*age)+vec3(0.,.20*age*age,0.);a=smoothstep(0.,.05,age)*(1.-age*age)*.9;s=.007+.026*aA.z*aA.z*aA.z;}}
 else if(aT<1.5){p=position+vec3(sin(uTime*.31+aA.y*30.)*.6,-uTime*.05,cos(uTime*.23+aA.w*30.)*.6);p=mod(p-uCam+9.,18.)-9.+uCam;a=.42;s=.008+.012*aA.y;vB=0.;if(uThru>.5){p.y+=uTime*(.10+.30*aA.z);p=mod(p-uCam+9.,18.)-9.+uCam;p=uCam+(p-uCam)*.62;s=.007+.040*aA.y*aA.y*aA.y;vB=aA.y>.4?1.:0.;a=.85;}}
 else{float t=uTime-aA.x;p=position;p.y+=t*.75+t*t*.35;p.x+=sin(aA.y*30.+t*7.)*.05;p.z+=cos(aA.z*30.+t*6.)*.05;a=t<0.||t>2.2?0.:.95*(1.-smoothstep(1.3,2.2,t));s=(.014+.040*aA.w*aA.w)*(.6+min(1.,t))*(1.+.35*uThru);}
 float L=distance(p,uCam);a*=smoothstep(.35,1.1,L)*exp(-L*.05);if(p.y>-.03+uThru*9.)a=0.;/* inside the wall the water stands higher */vP=p;vA=a;vec4 q=projectionMatrix*viewMatrix*vec4(p,1.);gl_Position=a<.01?vec4(2.,2.,2.,1.):q;gl_PointSize=clamp(s*uPx/q.w,1.5,uPx*.045);}`,
 fragmentShader:`${WATER}varying float vA,vB;varying vec3 vP;uniform vec3 uFoamC;uniform float uBio;
void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);if(r>1.)discard;vec3 t=waterTint(normalize(vP-uCam));float ring=smoothstep(.45,.85,r)*(1.-smoothstep(.92,1.,r)),hi=smoothstep(.42,.12,length(q-vec2(-.30,-.36)));
 gl_FragColor=vec4(vB>.5?mix(t*1.4+.10,uFoamC,clamp(hi+ring*.6,0.,1.)):t*1.15+.22+uBio*vec3(.10,1.1,1.2),vB>.5?(ring*.8+hi+.16)*vA:vA*(1.-r*r));${FINISH}}`});
 const e=new T.Points(g,m);e.frustumCulled=false;e.renderOrder=22;e.name='duck-fizz';let next=0;const b0=n+specks;
 return{points:e,px(h:number,fov:number){m.uniforms.uPx.value=h/(2*Math.tan(fov*Math.PI/360));},
  /** None of the last dive's own bubbles. */clear(){for(let j=b0;j<all;j++)k[j*4]=-99;K.clearUpdateRanges();K.addUpdateRange(b0*4,TRAIL*4);K.needsUpdate=true;},
  drop(x:number,y:number,z:number,t:number){const j=b0+next;next=(next+1)%TRAIL;p[j*3]=x;p[j*3+1]=y;p[j*3+2]=z;k[j*4]=t;P.clearUpdateRanges();P.addUpdateRange(b0*3,TRAIL*3);P.needsUpdate=true;K.clearUpdateRanges();K.addUpdateRange(b0*4,TRAIL*4);K.needsUpdate=true;},
  dispose(){g.dispose();m.dispose();}};}
/** The endless blue behind everything. */
export function createDeep(U:DuckUniforms){const g=new T.IcosahedronGeometry(1,2),m=new T.ShaderMaterial({uniforms:U,side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
 fragmentShader:`${WATER}${SHAFTS}uniform float uThru;varying vec3 vD;void main(){vec3 d=normalize(vD),c=waterTint(d);if(uThru>.5){float z=max(dot(d,uShaft),0.)*smoothstep(-.12,.35,d.y);c+=uUp*.30*z*z+uGlow*.30*pow(z,6.)+(uGlow*.62+uUp*.12)*shafts(d)*.85;}gl_FragColor=vec4(c,1.);${FINISH}}`}),mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=8;mesh.name='duck-deep';return{mesh,dispose(){g.dispose();m.dispose();}};}
/**
 * The water line over the glass. The moment the lens changes sides (one scene is drawn, never two) a line sweeps across from the side the new one lies on:
 * behind it the new picture, in front of it the last one from before, kept in one copy of the screen, bent along the line. A bright rim, bubbles behind it.
 */
export function createVeil(U:DuckUniforms){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));const size=new T.Vector2();let old:T.FramebufferTexture|null=null,keep=false,has=false;
 const u={...U,/** how far the line is, into the water (1) or out of it (-1), draws at all, width over height */uVeil:{value:new T.Vector4(0,1,0,.6)},/** the side the new picture comes from */uSide:{value:new T.Vector2(0,-1)},uOld:{value:null as T.Texture|null}};
 const m=new T.ShaderMaterial({uniforms:u,transparent:true,depthTest:false,depthWrite:false,vertexShader:'uniform vec4 uVeil;varying vec2 q;void main(){q=position.xy;gl_Position=uVeil.z>.5?vec4(position.xy,0.,1.):vec4(2.,2.,2.,1.);}',
 fragmentShader:`uniform vec4 uVeil;uniform vec2 uSide;uniform float uTime;uniform sampler2D uSwell,uFlow,uOld;uniform vec3 uAhead,uUp,uFoamC;varying vec2 q;
vec3 hash(vec2 p){vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));h+=dot(h,h.yzx+33.33);return fract((h.xxy+h.yzz)*h.zyx);}
vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(.0031)),vec3(1./2.4))-.055,step(.0031,c));}
/** Round bubbles: how much, and their light. */
vec2 bubbles(vec2 p,float n,float dense){p*=n;vec2 i=floor(p),f=fract(p)-.5;vec3 h=hash(i);if(h.z>dense)return vec2(0.);float r=.14+.30*h.x*h.x,d=length(f-(h.xy-.5)*(1.-2.*r)*.9)/r;if(d>1.)return vec2(0.);vec2 k=(f-(h.xy-.5)*(1.-2.*r)*.9)/r;return vec2(smoothstep(1.,.80,d)*(.22+.55*smoothstep(.45,.95,d)),smoothstep(.5,.1,length(k-vec2(-.35,.4)))+.75*smoothstep(.5,.95,d));}
void main(){float k=uVeil.x,asp=uVeil.w,ext=abs(uSide.x)*asp+abs(uSide.y);vec2 p=vec2(q.x*asp,q.y);float c=.5-.5*dot(p,uSide)/ext,w=dot(p,vec2(-uSide.y,uSide.x)),lump=texture2D(uSwell,vec2(w*.23,uTime*.35+c*.12)).b*1.7;
 float line=mix(-.16,1.20,k)+.045*sin(w*2.1+1.+uTime*2.)+.022*sin(w*5.3-uTime*7.)+(lump-.5)*.13,e=(line-c)*ext;// > 0: the new picture
 vec3 rim=mix(uFoamC,uUp,.35);if(e<0.){float n=exp(e*9.)*min(1.,(1.-c)*5.);vec2 to=(q-uSide*vec2(1./asp,1.)*n*.16)*.5+.5;vec3 o=texture2D(uOld,clamp(to,.002,.998)).rgb;o=mix(o,enc(uAhead*.55),exp(e*26.)*.55);gl_FragColor=vec4(mix(o,enc(rim),smoothstep(-.016,.0,e)),1.);return;}
 float edge=exp(-e*30.),film=exp(-e*5.5),dense=clamp(.95-e*1.7,0.,1.),froth=smoothstep(.50,.72,texture2D(uFlow,vec2(w,c*ext)*.55+uTime*.05).b*.6+texture2D(uFlow,vec2(w,c*ext)*1.5+.3).b*.4+.16-e*2.6);vec2 z=vec2(w,c*ext*2.);vec2 a=bubbles(z,9.,dense*.8),b=bubbles(z+3.7,19.,dense),d=bubbles(z+9.1,38.,dense);
 float al=max(max(a.x,b.x),d.x*.9)*smoothstep(0.,.12,dense);vec3 col=mix(uAhead*1.15,rim,clamp(edge+.25*film,0.,1.));col=mix(col,rim*1.05,clamp(max(froth*.8,max(max(a.y*a.x,b.y*b.x),d.x)),0.,1.));
 gl_FragColor=vec4(enc(col),clamp(max(edge*.96,max(max(film*(uVeil.y>0.?.52:.30),froth*.62),al*.85)),0.,1.)*(1.-smoothstep(.92,1.,k)));}`});
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=99;mesh.name='duck-veil';mesh.visible=false;
 return{mesh,/** `k` 0..1 the line on its way (>= 1: none). `last` = this picture is needed as "the one before": it is copied once it is drawn. */
  set(k:number,way:number,sx:number,sy:number,aspect:number,last:boolean){const on=k<1;keep=last&&!on;mesh.visible=on||keep;const l=Math.hypot(sx,sy);u.uVeil.value.set(k,way,on?1:0,aspect);if(l>1e-3)u.uSide.value.set(sx/l,sy/l);},
  /** Right after the picture is drawn (the mesh is its last piece). */
  copy(r:T.WebGLRenderer,now=keep){if(!now)return;r.getDrawingBufferSize(size);if(!old||old.image.width!==size.x||old.image.height!==size.y){old?.dispose();old=new T.FramebufferTexture(size.x,size.y);old.minFilter=old.magFilter=T.LinearFilter;u.uOld.value=old;}r.copyFramebufferToTexture(old);has=true;},
  get has(){return has;},dispose(){g.dispose();m.dispose();old?.dispose();}};}
