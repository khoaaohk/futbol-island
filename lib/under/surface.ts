/** The water line seen from below (a bright rippling ceiling with the round window of sky and the sun in it), from above (a plain blue
 *  sea you see the reef through), the endless water behind everything and the sky over it. */
import * as T from 'three';
import {FINISH,HOURS,WATER_GLSL,type Hour,type HourMix,type WaterUniforms} from './water';
import {createCoast,type Land} from './coast';
import type {createComicSky} from '../graphics/comicSky';
/** Over the water the sky is the island's own (lib/graphics/comicSky.ts, by day). These are its three stops (tests/under-dive.cjs keeps them equal):
 *  the first still picture shows the bare gradient, the clouds join it before "Dive in". */
export const ISLAND_SKY={horizon:'#8ccdf0',mid:'#6cbcf5',zenith:'#1d6fdc'} as const;
/** The same three for the other hours, and what the eye sees of the sea's top from the air (near, far), the sky pressed into the window from below (rim, middle), the sun or moon in it. */
export const SKY_BY:Record<Hour,{horizon:string;mid:string;zenith:string;near:string;far:string;rim:string;high:string;disc:[number,number,number]}>={
 day:{...ISLAND_SKY,near:'#1cc0cf',far:'#1784c4',rim:'#6fdcf2',high:'#c9f8fd',disc:[1,.96,.80]},
 sunset:{horizon:'#ffc796',mid:'#f48fa8',zenith:'#6858c2',near:'#2f93a6',far:'#8a6fa6',rim:'#f79a92',high:'#ffd9a4',disc:[1.25,.82,.42]},
 night:{horizon:'#28306a',mid:'#171e58',zenith:'#090d36',near:'#12507e',far:'#101f56',rim:'#2b5f9c',high:'#6fa6d6',disc:[.75,.88,1.05]},
};
/** A colour as it is on screen (the island's sky writes screen colours). */
const raw=(h:string)=>new T.Vector3(...[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255) as [number,number,number]),lin=(h:string)=>{const c=new T.Color(h);return new T.Vector3(c.r,c.g,c.b);};
const TOPS=Object.fromEntries(HOURS.map(h=>{const s=SKY_BY[h];return[h,[raw(s.horizon),raw(s.mid),raw(s.zenith),lin(s.near),lin(s.far),lin(s.rim),lin(s.high),new T.Vector3(...s.disc),lin(s.horizon),lin(s.mid)]];})) as Record<Hour,T.Vector3[]>;
/** The sea's top from the air, joined to the island: the island's own water of that hour (lib/graphics/seaSurfText.ts LOOK, as it looks from two metres up): near, far. */
export const TOP_BY:Record<Hour,readonly [string,string]>={day:['#16b0d2','#1488bd'],sunset:['#1f8a9b','#46658f'],night:['#125a88','#10245c']};
const JOINED=Object.fromEntries(HOURS.map(h=>[h,TOPS[h].map((v,i)=>i===3||i===4?lin(TOP_BY[h][i-3]):v)])) as Record<Hour,T.Vector3[]>;
export function createSurface(U:WaterUniforms,rays:number,isle=false){const tops=isle?JOINED:TOPS;
 const group=new T.Group(),plane=new T.PlaneGeometry(1,1);plane.rotateX(-Math.PI/2);
 const VERT='varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';
 const waves=/* glsl */`
uniform sampler2D uSwell;uniform vec4 uFloat;uniform vec3 uTop[10];
vec2 slope(vec2 q,float d){vec2 a=texture2D(uSwell,q*.021+uTime*vec2(.0052,.0031)).rg-.5,b=texture2D(uSwell,q*.063-uTime*vec2(.010,-.007)).rg-.5;return(a+b*.7)*(.30+1.0/(1.+d*.05));}`;
 const uTop={value:TOPS.day.map(v=>v.clone())},V={...U,uTop},below=new T.ShaderMaterial({uniforms:V,side:T.BackSide,vertexShader:VERT,fragmentShader:WATER_GLSL(rays)+waves+/* glsl */`varying vec3 vP;
void main(){
 vec3 v=vP-uCam;float L=length(v);v/=L;vec2 s=slope(vP.xz,L);
 // which way the light came from, through this bit of wave: past the edge of the window the water mirrors the deep
 vec3 n=normalize(vec3(s.x,1.,s.y));float c=dot(v,n);
 float open=smoothstep(.66,.735,c);
 float net=texture2D(uTex,vP.xz*.066+s*.16+uTime*vec2(.004,.006)).r,fine=texture2D(uTex,vP.xz*.17-s*.2-uTime*vec2(.008,.003)).r;
 // the mirror: deep blue, turquoise where the back of a wave leans to the light, and long bright lines
 float lean=s.x*uSunDir.x+s.y*uSunDir.z;vec3 mir=mix(uAhead*vec3(.45,.66,.80),uAhead*vec3(.6,.86,.92)+uUp*vec3(.10,.17,.20),smoothstep(-.16,.34,lean+v.y*.16));
 float line=smoothstep(.20,.62,net),thin=smoothstep(.30,.85,fine),edge=smoothstep(.010,.0,abs(lean-.10-.03*net));
 mir+=(uUp*.85+vec3(.18,.18,.16)*uKey)*(line*.40+thin*.12+edge*.30)*(.40+.60*smoothstep(.02,.35,v.y));
 vec3 sky=mix(uTop[5],uTop[6],smoothstep(.70,1.,c));float sun=max(0.,dot(normalize(v+vec3(s.x,0.,s.y)*.8),uSunDir));
 sky=sky*(.92+.25*net)+uTop[7]*(pow(sun,40.)*.55+pow(sun,420.)*3.);
 float rimw=smoothstep(.09,.0,abs(c-.70));vec3 col=mix(mir,sky,open)+uTop[6]*rimw*.17;col+=uGlow*pow(sun,10.)*.18;
 float w=max(0.,L-2.);vec3 keep=exp(-w*vec3(.040,.024,.021));
 gl_FragColor=vec4(mix(waterTint(v),col,keep)+(uGlow*.75+.08)*sunRays(v,L),1.);${FINISH}}`});
 const above=new T.ShaderMaterial({uniforms:V,transparent:true,depthWrite:false,vertexShader:VERT,fragmentShader:WATER_GLSL(0)+waves+/* glsl */`varying vec3 vP;
void main(){vec3 v=vP-uCam;float L=length(v);v/=L;vec2 s=slope(vP.xz,L)*.8;vec3 n=normalize(vec3(s.x,1.,s.y)),r=reflect(v,n);
 float f=.03+.97*pow(1.-max(0.,-dot(v,n)),5.);float net=texture2D(uTex,vP.xz*.07+s*.3+uTime*.005).r;
 vec3 sea=mix(uTop[3],uTop[4],smoothstep(4.,60.,L)),sky=mix(uTop[8],uTop[9],smoothstep(0.,.2,r.y));
 vec3 c=mix(sea,sky,min(1.,f*1.1))+uFill*smoothstep(.25,.9,net)*.20*exp(-L*.03)+uTop[7]*pow(max(0.,dot(r,normalize(uSunDir+vec3(0.,-.35,0.)))),240.)*1.6*exp(-L*.012);
 float al=clamp(.34+f*.8+smoothstep(3.,46.,L)*.62,0.,1.);
 if(uFloat.w>.01){vec2 q=vP.xz-uFloat.xy;float cs=cos(uFloat.z),sn=sin(uFloat.z);q=vec2(q.x*cs-q.y*sn,(q.x*sn+q.y*cs)*.84);float r=length(q)+(net-.4)*.16+s.x*.5,w=(smoothstep(.62,.70,r)*(1.-smoothstep(.74,.98,r))+.45*smoothstep(1.16,1.22,r)*(1.-smoothstep(1.24,1.42,r)))*uFloat.w;c=mix(c,vec3(.93,1.,1.),w);al=mix(al,1.,w*.9);}
 ${isle?/* the island's sea: its colour holds, the sky lies on it only far out, the low sun breaks into sparks (no flat sheet of light) */`float far_=smoothstep(12.,160.,L),br=texture2D(uTex,vP.xz*.031+s*.2-uTime*.004).r;c=mix(sea,sky,f*(.16+.22*far_))*(.90+.20*br)+uTop[8]*smoothstep(.55,.95,net)*.16*exp(-L*.05)+uTop[7]*pow(max(0.,dot(r,normalize(uSunDir+vec3(0.,-.35,0.)))),160.)*smoothstep(.62,.9,net)*.8*exp(-L*.02);al=clamp(.80+f+smoothstep(2.,14.,L)*.2,0.,1.);if(uFloat.w>.01){vec2 q=vP.xz-uFloat.xy;float r2=length(q)+(net-.4)*.3+s.x*.5,w=(smoothstep(.7,.9,r2)*(1.-smoothstep(1.1,1.5,r2))+.5*smoothstep(1.9,2.1,r2)*(1.-smoothstep(2.1,2.6,r2)))*uFloat.w;c=mix(c,vec3(.86,.94,.96)*(.35+.65*uTop[8]),w*.9);al=mix(al,1.,w*.9);}`:''}
 gl_FragColor=vec4(c,al);${FINISH}}`});
 const uSky={value:0},back=new T.ShaderMaterial({uniforms:{...U,uSky,uTop},side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',fragmentShader:WATER_GLSL(rays)+/* glsl */`varying vec3 vD;uniform float uSky;uniform vec3 uTop[10];
void main(){vec3 d=normalize(vD);vec3 c;
 // over the water: the island's sky is drawn before this (until it is there: its gradient, mixed as it mixes it)
 if(uCam.y>0.&&d.y>-uCam.y/380.-.004){if(uSky>.5)discard;float h=max(0.,d.y);gl_FragColor=vec4(mix(mix(uTop[0],uTop[1],smoothstep(0.,.2,h)),uTop[2],smoothstep(.1,.8,h)),1.);return;}
 c=waterTint(d)+(uGlow*.75+.08)*sunRays(d,uSight);
 gl_FragColor=vec4(c,1.);${FINISH}}`});
 const a=new T.Mesh(plane,below),b=new T.Mesh(plane,above),s=new T.Mesh(new T.IcosahedronGeometry(1,2),back);
 for(const m of [a,b,s]){m.frustumCulled=false;group.add(m);}a.name='under-ceiling';b.name='under-top';s.name='under-water';a.renderOrder=5;s.renderOrder=10;b.renderOrder=20;a.scale.set(400,1,400);b.scale.set(900,1,900);
 let sky:ReturnType<typeof createComicSky>|null=null,coast:ReturnType<typeof createCoast>|null=null;const rim=new T.Color(ISLAND_SKY.horizon);
 return{group,
  /** The island's sky joins (its cloud picture is painted here, once: behind the still picture). */
  addSky(make:typeof createComicSky){sky=make(rim,U.uSunDir.value.clone());sky.mesh.layers.set(0);sky.mesh.renderOrder=9;sky.mesh.name='under-sky';sky.mesh.visible=false;group.add(sky.mesh);uSky.value=1;},
  /** The island on the horizon (coast.ts): the leap waits for it. */
  addCoast(l:Land){coast=createCoast(U,uTop,l);group.add(coast.mesh);},
  frame(cam:T.Vector3,camera:T.Camera,dt:number,drift:boolean,h:HourMix){for(let i=0;i<10;i++)uTop.value[i].lerpVectors(tops[h.from][i],tops[h.to][i],h.k);rim.setRGB(uTop.value[8].x,uTop.value[8].y,uTop.value[8].z);if(sky&&(sky.mesh.visible=cam.y>-.02))sky.update(camera,h.k>.5?h.to:h.from,dt,drift);a.position.set(cam.x,0,cam.z);b.position.set(cam.x,0,cam.z);a.visible=cam.y<=.02;b.visible=cam.y>-.02;if(coast)coast.mesh.visible=b.visible;},
  dispose(){sky?.dispose();coast?.dispose();plane.dispose();s.geometry.dispose();below.dispose();above.dispose();back.dispose();}};}
