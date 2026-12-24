/**
 * The water of a duck dive seen from below: the wave itself (the same table of curves as surfWave.ts, waveShape.ts), the clouds of white water it drives
 * down, their fizz, and the wash that runs over the lens. Coordinates: metres over the sea bed, y = 0 still water, origin where the dive began.
 *
 * Light under water comes from lib/under/water.ts (WATER_GLSL); its colours by time of day are `MOOD` here. What you see through the bright window
 * overhead is the surf page's own sky (surfLight.ts skyAt), so a pink evening is pink from below too.
 */
import * as T from 'three';
import {WAVE_GLSL,WAVE_ROWS} from './waveShape';
import {SKY_GLSL,type SurfUniforms} from './surfLight';
import {columns} from './surfWave';
import {FINISH,WATER_GLSL,waterUniforms,type WaterUniforms} from '../under/water';
import {dice} from '../under/shapes';

type Mood={ahead:string;up:string;down:string;glow:string;/** Light on things (times what lib/under gives them by day). */light:string;ray:number;/** Foam from below: lit, in the shade. */foam:string;shade:string;/** Brightness of the sky in the window. */sky:number};
export const MOOD:Record<string,Mood>={
 day:{ahead:'#14a3c8',up:'#86ecf0',down:'#0b6fa3',glow:'#a6f5e4',light:'#ffffff',ray:1.25,foam:'#f4feff',shade:'#6fc3dc',sky:1},
 sunset:{ahead:'#1f8bb2',up:'#d79ac6',down:'#1f4f90',glow:'#ffa874',light:'#ffdcc0',ray:1.5,foam:'#ffeedd',shade:'#8f86c4',sky:1},
 night:{ahead:'#123f78',up:'#5b8fc9',down:'#0a2454',glow:'#8fb6ea',light:'#7f9fd8',ray:1.0,foam:'#c5dcf6',shade:'#3a5f9c',sky:1},
};
/** Inside the wall, in the slow-motion shot (rideShot.ts): turquoise, light above, deep blue green below. */
export const SHOT_MOOD:Record<string,Mood>={
 day:{ahead:'#17a9bd',up:'#a8f6ea',down:'#075471',glow:'#fff3c8',light:'#ffffff',ray:.7,foam:'#f6fffb',shade:'#7ecfd8',sky:1},
 sunset:{ahead:'#1a919f',up:'#7ce6d2',down:'#0a3c5a',glow:'#ffb98a',light:'#ffe8d4',ray:.7,foam:'#fff4e8',shade:'#6cb6c0',sky:1},
 night:{ahead:'#11557c',up:'#62aecb',down:'#07224a',glow:'#a8c4f4',light:'#94b4e4',ray:.6,foam:'#cfe6f8',shade:'#41719f',sky:1},
};
const lin=(h:string,v:T.Vector3)=>{const c=new T.Color(h);return v.set(c.r,c.g,c.b);};

export type DuckUniforms=WaterUniforms&Record<string,{value:unknown}>&{uOff:{value:T.Vector3};uLightC:{value:T.Vector3};uFoamC:{value:T.Vector3};uShadeC:{value:T.Vector3};uSkyK:{value:number};uFloor:{value:number};uReefAt:{value:T.Vector3};uThru:{value:number};/** The board in the shot: its tail, where it points, the way out of the water. */uTail:{value:T.Vector3};uNose:{value:T.Vector3};uOut:{value:T.Vector3};/** Where the shot's shafts of light come from. */uShaft:{value:T.Vector3}};
/** The under-water set of numbers, sharing the wave's own (tables, pictures, sky). */
export function duckUniforms(surf:SurfUniforms):DuckUniforms{
 const U=waterUniforms() as DuckUniforms;
 for(const n of ['uWaveTab','uWaveArc','uForm','uWave','uRun','uFlow','uRipple','uReefTop','uReefBed','uSun','uSunCol','uLow','uMid','uZenith','uSunH','uGem','uLeaf','uGold','uLean'] as const)(U as Record<string,unknown>)[n]=surf[n];
 (U as Record<string,unknown>).uSkyGlow=surf.uGlow;
 U.uOff={value:new T.Vector3()};U.uLightC={value:new T.Vector3(1,1,1)};U.uFoamC={value:new T.Vector3(1,1,1)};U.uShadeC={value:new T.Vector3()};U.uSkyK={value:1};U.uFloor={value:-4};U.uReefAt={value:new T.Vector3(0,0,1/24)};U.uSight.value=44;U.uThru={value:0};U.uTail={value:new T.Vector3()};U.uNose={value:new T.Vector3(0,0,1)};U.uOut={value:new T.Vector3(1,0,0)};U.uShaft={value:new T.Vector3(.5,.8,.2)};
 return U;}
const fwd=new T.Vector3();
export function setDuckMood(U:DuckUniforms,surf:SurfUniforms,sky:string,shot=false){
 const M=shot?SHOT_MOOD:MOOD,m=M[sky]??M.day;lin(m.ahead,U.uAhead.value);lin(m.up,U.uUp.value);lin(m.down,U.uDown.value);lin(m.glow,U.uGlow.value);lin(m.light,U.uLightC.value);lin(m.foam,U.uFoamC.value);lin(m.shade,U.uShadeC.value);U.uSkyK.value=m.sky;U.uRay.value=m.ray;
 // the sun (or the moon) bends down at the surface: however low it stands, its beams come from high up
 const s=surf.uSun.value,h=Math.hypot(s.x,s.z)||1,q=Math.min(.70,h/1.33);U.uSunDir.value.set(s.x/h*q,Math.sqrt(1-q*q),s.z/h*q);U.uSlant.value.set(U.uSunDir.value.x/U.uSunDir.value.y,U.uSunDir.value.z/U.uSunDir.value.y);}
/** The beams stand across the view: as setBeams of lib/under does for its own sun. */
export function turnBeams(U:DuckUniforms,camera:T.Camera){camera.getWorldDirection(fwd);const s=U.uSunDir.value,l=Math.hypot(fwd.x,fwd.z)||1,rx=-fwd.z/l,rz=fwd.x/l;let x=-rz*s.y,y=rz*s.x-rx*s.z,z=rx*s.y;const n=1/(Math.hypot(x,y,z)||1);x*=n;y*=n;z*=n;let k=x*fwd.x+y*fwd.y+z*fwd.z;if(k<0){x=-x;y=-y;z=-z;k=-k;}U.uBeam.value.set(x,y,z,Math.max(.25,k));}
/** Everything lib/under lights is lit by this sun's colour here. */
export const tinted=(fs:string)=>fs.replace('uniform vec3 uCam,','uniform vec3 uLightC;uniform float uThru;uniform vec3 uCam,').replace('vec3 c=alb*l;return','vec3 c=alb*l*uLightC;return')
 // inside the wall (uThru) the water is thicker: lighter above, darker below, and the reef sinks into it
 .replace('smoothstep(.02,.95,d.y)','smoothstep(.02-.14*uThru,.95-.33*uThru,d.y)').replace('smoothstep(.0,-.8,d.y)','smoothstep(.05*uThru,-.8+.15*uThru,d.y)')
 .replace('exp(-max(0.,w-3.)*vec3(.056,.029,.026))','exp(-max(0.,w-3.)*vec3(.056,.029,.026)-uThru*w*vec3(.150,.082,.076))');
/** The surf's own sky, beside the water's own glow. */
export const SKY=SKY_GLSL.replace(/\buGlow\b/g,'uSkyGlow');
const WATER=(rays:number)=>tinted(WATER_GLSL(rays));

/** The shot's light: a few broad soft shafts that fan out from one place high over the water, never over the face (uDiver = the surfer). */
const SHAFTS=`uniform vec3 uShaft;float faceAt(vec3 v){return smoothstep(.90,.985,dot(v,normalize(uDiver+vec3(0.,.95,0.)-uCam)));}
float shafts(vec3 v){vec3 e=normalize(vec3(uShaft.z,0.,-uShaft.x)),f=cross(uShaft,e);vec2 p=vec2(dot(v,e),dot(v,f));float z=dot(v,uShaft),g=atan(p.y,p.x);
 float a=.5+.5*sin(g*6.+1.2*sin(g*2.+.7)+.22*sin(uTime*.5)),b=.5+.5*sin(g*11.-1.7*sin(g*3.)-uTime*.16);
 return(smoothstep(.50,1.,a)*(.62+.38*b))*smoothstep(-.45,.80,z)*smoothstep(.02,.34,length(p))*(1.-.9*faceAt(v));}
`;
const WAVE_IN=`uniform highp sampler2D uWaveTab,uWaveArc;uniform vec4 uWave,uRun;uniform vec3 uOff;`;
/** The wave's own rows (tight where wall and roof bend), then skirts that run on as open sea. Not surfWave.ts waveGeometry: that one carries the sea net, whose points are metres and not rows. */
export function bellyGeometry(H:number){const cols=columns(2,H),rows:[number,number][]=[-420,-160,-70,-34,-17,-8,-3.5].map(e=>[0,e]),C=cols.length,idx:number[]=[];
 for(let k=0;k<WAVE_ROWS;k++)if(k%(k<30?5:k<42||k>86?3:k<48?2:1)===0||k===WAVE_ROWS-1)rows.push([k,0]);for(const e of [2.5,6,12,22,40,80,220])rows.push([WAVE_ROWS-1,e]);
 const pos=new Float32Array(rows.length*C*3);rows.forEach(([k,e],r)=>cols.forEach((D,c)=>pos.set([k,D,e],(r*C+c)*3)));
 for(let r=rows.length-2;r>=0;r--)for(let c=0;c<C-1;c++){const a=r*C+c,b=a+1,d=a+C;idx.push(a,b,d,b,d+1,d);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(idx);return g;}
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
 fragmentShader:`${WATER(rays)}${SKY}
varying vec3 vP,vN;varying vec4 vK,vF;uniform sampler2D uSwell,uFlow,uReefBed;uniform vec4 uWave;uniform vec3 uGem,uLeaf,uGold,uFoamC,uShadeC,uReefAt;uniform float uSkyK,uFloor,uLean;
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
 gl_FragColor=vec4(mix(waterTint(v),col,keep)+(uGlow*.75+.08)*sunRays(v,L)*.8,1.);${FINISH}}`});
 let mesh=new T.Mesh(new T.BufferGeometry(),mat),H=0;mesh.frustumCulled=false;mesh.name='duck-belly';mesh.renderOrder=4;
 // the same skin, see-through, for the flight inside the wall: a twin, so nothing is compiled while it flies
 const clear=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,vertexShader:mat.vertexShader,fragmentShader:`${WATER(0)}${SHAFTS}${SKY}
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
 float in_=smoothstep(.55,1.0,c+(s.x-s.y)*1.3)*smoothstep(.20,.36,roll);w=mix(w,sky*vec3(1.18,.98,.88),in_*(.14+.58*up)*(.45+.55*smoothstep(.22,.40,e.b))*(1.-.6*far));float net=texture2D(uTex,o*vec2(.23,.17)+s*.42+uTime*vec2(.010,.014)).r*.6+texture2D(uTex,o*vec2(.44,.36)-s*.40-uTime*vec2(.013,-.02)).r*.4;w+=(uUp*.55+uGlow*.12)*smoothstep(.16,.80,net)*(.16+.36*up)*smoothstep(.6,2.6,L);/* the light net of the ripples */
 float lit=smoothstep(.04,.40,s.x*.8+s.y*.6);w+=(uUp*.42+uGlow*.20)*lit*lit*(.35+.65*up);w*=1.-.30*smoothstep(.04,.40,-s.x*.8-s.y*.6);
 // torn white at the foot of the lip and on the back
 float web=texture2D(uFlow,o*vec2(1./4.,1./9.)).g*.6+texture2D(uFlow,o*vec2(1./1.9,1./4.)+.37).g*.45,m=smoothstep(1.-vF.x-.22,1.-vF.x+.22,web)*smoothstep(.02,.3,vF.x);w=mix(w,mix(uShadeC,uFoamC,smoothstep(.3,.8,web)),m*.62);
 w=mix(waterTint(v),w,exp(-L*.055));float sh=shafts(v);w+=(uGlow*.16+uUp*.52)*sh*.50;
 float see=smoothstep(.80,.985,dot(v,normalize(uDiver+vec3(0.,.62,0.)-uCam)));
 // it never ends in an edge: where it turns away from the eye it melts into the water
 float turn=smoothstep(.0,.38,abs(dot(v,n))+.10*(s.x+s.y));
 gl_FragColor=vec4(w,mix(.54+.26*mirror+.24*in_+.12*sh+.12*lit,.15+.10*lit,see)*turn*smoothstep(.12,.75,L)*(1.-smoothstep(2.+.30*uWave.x,3.6+.62*uWave.x,L))/* only the wall you are in: the far side of the lip and the sea out there would lie over it as grey panels */);${FINISH}}`}),skin=new T.Mesh(mesh.geometry,clear);skin.frustumCulled=false;skin.name='duck-skin';skin.renderOrder=4;
 return{mesh,skin,/** The mesh follows the size of the wave. */size(h:number){if(Math.abs(h-H)<.01)return;H=h;mesh.geometry.dispose();skin.geometry=mesh.geometry=bellyGeometry(h);},dispose(){mesh.geometry.dispose();mat.dispose();clear.dispose();}};}

/** Where a parcel of white water is: thrown down where the lip lands, dragged under, up again behind the wave. `a` = four dice. Returns place and (age, strength). */
const PLUME=`${WAVE_GLSL}uniform vec4 uWave,uRun;uniform vec3 uOff;
vec3 plume(vec4 a,float life,out float age,out float force){float H=uWave.x,L=uWave.y,dir=uWave.z,n=uTime/life+a.x;age=fract(n);float g=floor(n),j=fract(sin(g*12.989+a.y*78.233)*43758.545),j2=fract(sin(g*39.425+a.z*11.135)*24634.634);
 float D0=-.95-j*(L+7.),c=sqrt(9.81*H/.78),roll=smoothstep(-L-1.4,-L-3.,D0),t=age*life,D=D0-uWave.w*c*t/H*.9;
 float x0=mix(1.72+.35*(j2-.5),.2+1.7*j2,roll)*H,x=x0-c*t*mix(.62,.50,roll),dive=(.18+.62*a.w)*mix(1.,.72,roll)*H,y=-dive*sin(3.14159*pow(age,.62))*1.05-.02*H+.10*H*(a.z-.5);
 float curl=t*(3.2-2.*age)+a.y*6.28;x+=cos(curl)*.22*H*age*(1.-.4*age);y+=sin(curl)*.16*H*age;
 force=smoothstep(-.9,-1.9,D0)*smoothstep(-L-9.,-L-5.,D0);return vec3(x-uOff.x,y,dir*D*H+uOff.z+(a.z-.5)*.5*H);}`;
/** In the shot the same parcels are torn off behind the board and its fins: they stream back along the skin, curl, open and thin. Place and (age, strength). */
const WAKE=`uniform vec3 uTail,uNose,uOut;uniform float uThru;
vec3 wake(vec4 a,float life,float wide,out float age){float n=uTime/life+a.x;age=fract(n);float j=fract(sin(floor(n)*12.989+a.y*78.233)*43758.545);vec3 side=normalize(cross(uNose,uOut));float t=age*life,turn=t*(5.5-2.*age)+a.y*6.28,r=(.03+.34*age*(.4+.9*j))*wide;
 return uTail+uNose*(.42*a.w*a.w-.08-t*(1.5+1.1*a.z))-uOut*(.10+(.16+.40*j)*age)+side*((a.z-.5)*(.30+.5*age)*wide+cos(turn)*r)+uOut*(sin(turn)*r*.8-.02)+vec3(0.,.14*t*t,0.);}`;
/** The clouds: soft lumps that boil, one draw. */
export function createClouds(U:DuckUniforms,n:number){
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);const r=dice(19),A=new Float32Array(n*4);for(let i=0;i<n*4;i++)A[i]=r();for(let i=0;i<n;i++)A[i*4]=(i+.5*r())/n;g.setAttribute('aA',new T.InstancedBufferAttribute(A,4));g.instanceCount=n;
 const m=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,vertexShader:`uniform float uTime;uniform vec3 uCam;attribute vec4 aA;varying vec2 q;varying vec4 vI;varying vec3 vP;${PLUME}${WAKE}
void main(){float age,force;vec3 p=plume(aA,2.1,age,force);float H=uWave.x,s=(.17+.30*aA.y)*H*(.45+1.0*sqrt(age))*mix(1.,.8,step(4.,H)),L=distance(p,uCam);
 float a=smoothstep(0.,.05,age)*pow(1.-age,1.25)*force*smoothstep(.9*s+1.6,1.5*s+3.4,L);
 if(uThru>.5&&fract(aA.y*7.3)<.8){p=wake(aA,1.15+.6*aA.y,1.,age);s=(.03+.045*aA.w)+(.07+.13*aA.y*aA.y)*age;L=distance(p,uCam);a=smoothstep(0.,.07,age)*pow(1.-age,1.2)*.66*smoothstep(.5,1.4,L);}else if(uThru>.5)a=0.;q=position.xy;float tw=(aA.z-.5)*2.4*age+aA.w*6.28;vI=vec4(a,aA.y,age,tw);vP=p;
 vec4 v=viewMatrix*vec4(p,1.);vec2 ax=(viewMatrix*vec4(uNose,0.)).xy;ax=uThru>.5?ax/max(length(ax),.2):vec2(1.,0.);/* in the shot drawn out along the way the board goes */v.xy+=(ax*q.x*mix(1.,2.1,uThru)+vec2(-ax.y,ax.x)*q.y)*s*1.25;/* its depth lies one radius nearer, so the surface does not slice the puff with a straight edge */vec4 c=projectionMatrix*v,d=projectionMatrix*(v+vec4(0.,0.,min(s*1.3,L*.5),0.));c.z=d.z/d.w*c.w;gl_Position=a<.01?vec4(2.,2.,2.,1.):c;}`,
 fragmentShader:`${WATER(0)}varying vec2 q;varying vec4 vI;varying vec3 vP;uniform sampler2D uFlow;uniform vec3 uFoamC,uShadeC;
void main(){float r=length(q);if(r>1.)discard;float c=cos(vI.w),s=sin(vI.w);vec2 u=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*.115+vI.yz*vec2(3.7,.05);
 float b=texture2D(uFlow,u,1.).b,b2=texture2D(uFlow,u*2.6+.3,1.).b,lump=b*.62+b2*.38,edge=1.-r+(lump-.52)*(.95+.75*uThru);
 float a=smoothstep(.08,.34,edge)*(1.-smoothstep(.62,.98,r))*vI.x;if(a<.012)discard;
 // round lumps, lit from above through the water, blue underneath
 vec3 n=normalize(vec3(q,sqrt(max(.05,1.-r*r))));float l=clamp(.44+.40*n.y+(lump-.5)*1.5+.12*uThru,0.,1.);vec3 col=mix(mix(uShadeC,uAhead,.45)*.85,uFoamC,smoothstep(.26,.74,l));
 vec3 v=vP-uCam;float L=length(v);float keep=exp(-max(0.,L-2.)*.045);gl_FragColor=vec4(mix(waterTint(v/L),col,keep),a*.90);${FINISH}}`});
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=20;mesh.name='duck-clouds';return{mesh,dispose(){g.dispose();m.dispose();}};}
/** Fizz: thousands of bubbles would be nice, a few hundred do: streaks of them in the clouds, specks everywhere, and those the surfer leaves. */
export const TRAIL=44;
export function createFizz(U:DuckUniforms,n:number,specks:number){
 const all=n+specks+TRAIL,p=new Float32Array(all*3),k=new Float32Array(all*4),kind=new Float32Array(all),r=dice(7);for(let i=0;i<all;i++){for(let j=0;j<4;j++)k[i*4+j]=r();kind[i]=i<n?0:i<n+specks?1:2;if(kind[i]===1)for(let j=0;j<3;j++)p[i*3+j]=r()*18;if(kind[i]===2)k[i*4]=-99;}
 const g=new T.BufferGeometry(),P=new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage),K=new T.BufferAttribute(k,4).setUsage(T.DynamicDrawUsage);g.setAttribute('position',P);g.setAttribute('aA',K);g.setAttribute('aT',new T.BufferAttribute(kind,1));
 const m=new T.ShaderMaterial({uniforms:{...U,uPx:{value:900}},transparent:true,depthWrite:false,vertexShader:`uniform float uTime,uPx;uniform vec3 uCam;attribute vec4 aA;attribute float aT;varying float vA,vB;varying vec3 vP;${PLUME}${WAKE}
void main(){vec3 p;float a,s;vB=1.;
 if(aT<.5){float age,force;p=plume(aA,1.7+.8*aA.y,age,force);p+=(vec3(aA.y,aA.z,aA.w)-.5)*vec3(.7,.42,.7)*uWave.x*(.3+age);a=force*smoothstep(0.,.06,age)*(1.-age*age)*.95;s=.012+.034*aA.w*aA.w;
  if(uThru>.5){p=wake(aA.yzwx,1.3+1.1*aA.y,1.5,age);p+=(fract(aA.wxy*vec3(7.1,5.3,9.7))-.5)*(.10+.35*age)+vec3(0.,.20*age*age,0.);a=smoothstep(0.,.05,age)*(1.-age*age)*.9;s=.007+.026*aA.z*aA.z*aA.z;}}
 else if(aT<1.5){p=position+vec3(sin(uTime*.31+aA.y*30.)*.6,-uTime*.05,cos(uTime*.23+aA.w*30.)*.6);p=mod(p-uCam+9.,18.)-9.+uCam;a=.42;s=.008+.012*aA.y;vB=0.;if(uThru>.5){p.y+=uTime*(.10+.30*aA.z);p=mod(p-uCam+9.,18.)-9.+uCam;p=uCam+(p-uCam)*.62;s=.007+.040*aA.y*aA.y*aA.y;vB=aA.y>.4?1.:0.;a=.85;}}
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
 fragmentShader:`${WATER(rays)}${SHAFTS}varying vec3 vD;void main(){vec3 d=normalize(vD),c=waterTint(d);if(uThru>.5){float z=max(dot(d,uShaft),0.);c+=uUp*.30*z*z+uGlow*.30*pow(z,6.)+(uGlow*.16+uUp*.52)*shafts(d)*.55;}else c+=(uGlow*.75+.08)*sunRays(d,uSight);gl_FragColor=vec4(c,1.);${FINISH}}`}),mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=8;mesh.name='duck-deep';return{mesh,dispose(){g.dispose();m.dispose();}};}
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
