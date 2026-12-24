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
/** The swell seen from below: [metres from crest to crest, half its height, the way it runs (degrees from south towards east, as SEA_LAYERS of lib/graphics/seaSurfText.ts: 28 and -14, so it is the same sea from above), metres a second].
 *  It only rises: the hollows lie on the water line (y = 0) and the crests stand over it, so nothing that keeps under y = 0 (you, the lens, animals) can ever stick through. */
export const SWELL=[[37,.58,28,3.2],[21,.34,-14,2.5],[12,.17,51,2.0]] as const;
/** How much swell there is for a lens `depth` m down: none while the water line runs over the glass (it is drawn there at y = 0), all of it from `full` on. */
export const swellAt=(depth:number)=>{const x=Math.max(0,Math.min(1,(depth-.3)/.5));return x*x*(3-2*x);};
/** The height of the visible ceiling over the water line at a place (m), `t` = its own clock. The shader's own sum. */
export const swellHeight=(x:number,z:number,t:number)=>SWELL.reduce((h,[m,a,d,v])=>{const k=2*Math.PI/m,r=d*Math.PI/180,w=.5+.5*Math.sin((x*Math.sin(r)+z*Math.cos(r)-v*t)*k);return h+2*a*w*w;},0);
/** A round net that goes with the lens: fine close by, wide far off, out to where the water has swallowed everything. */
export const NET={rings:36,round:44,near:.7,far:98} as const;
function ceiling(){const {rings,round,near,far}=NET,P=new Float32Array((rings*round+1)*3),I:number[]=[];
 for(let i=0;i<rings;i++){const r=near*Math.pow(far/near,i/(rings-1));for(let j=0;j<round;j++){const a=(j+(i%2)*.5)/round*Math.PI*2,o=(i*round+j+1)*3;P[o]=Math.sin(a)*r;P[o+2]=Math.cos(a)*r;}}
 const at=(i:number,j:number)=>i*round+(j%round)+1;for(let j=0;j<round;j++)I.push(0,at(0,j),at(0,j+1));
 for(let i=0;i+1<rings;i++)for(let j=0;j<round;j++){const a=at(i,j),b=at(i,j+1),c=at(i+1,j),d=at(i+1,j+1);if(i%2)I.push(a,d,b,a,c,d);else I.push(a,c,b,b,c,d);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setIndex(I);return g;}
const f4=(v:number)=>v.toFixed(5);
/** xz -> height (z) and slope (xy). */
const SWELL_GLSL=`vec3 swell(vec2 p,float t){vec3 o=vec3(0.);float s,w;${SWELL.map(([m,a,d,v])=>{const k=2*Math.PI/m,r=d*Math.PI/180,x=Math.sin(r)*k,z=Math.cos(r)*k;return`s=p.x*${f4(x)}+p.y*${f4(z)}-t*${f4(v*k)};w=.5+.5*sin(s);o+=vec3(vec2(${f4(x)},${f4(z)})*cos(s)*w,w*w)*${f4(2*a)};`;}).join('')}return o;}`;
export function createSurface(U:WaterUniforms,rays:number,isle=false){const tops=isle?JOINED:TOPS;
 const group=new T.Group(),net=ceiling(),plane=new T.PlaneGeometry(1,1);plane.rotateX(-Math.PI/2);
 const VERT='varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';
 const waves=/* glsl */`
uniform sampler2D uSwell;uniform vec4 uFloat;uniform vec3 uTop[10];
vec2 slope(vec2 q,float d){vec2 a=texture2D(uSwell,q*.021+uTime*vec2(.0052,.0031)).rg-.5,b=texture2D(uSwell,q*.063-uTime*vec2(.010,-.007)).rg-.5;return(a+b*.7)*(.30+1.0/(1.+d*.05));}`;
 const uTop={value:TOPS.day.map(v=>v.clone())},/* how much swell, its clock, how light the floor below is, how rough the small waves */uWave={value:new T.Vector4(0,0,0,1)},V={...U,uTop,uWave},below=new T.ShaderMaterial({uniforms:V,side:T.BackSide,
  vertexShader:`uniform vec4 uWave;varying vec3 vP,vW;${SWELL_GLSL}void main(){vec4 p=modelMatrix*vec4(position,1.);vW=swell(p.xz,uWave.y);p.y+=vW.z*uWave.x;vW*=.75+.25*uWave.x;vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:WATER_GLSL(rays)+/* glsl */`varying vec3 vP,vW;uniform sampler2D uSwell;uniform vec4 uWave;uniform vec3 uTop[10];
// The recipe of the surf's duck dive (lib/surf/duckWater.ts createBelly), for an open sea: long ripples that run in with the swell, a mirror of dark and light, the sky breaking through.
void main(){
 vec3 v=vP-uCam;float L=length(v);v/=L;vec2 q=vP.xz;float t=uWave.y,far=smoothstep(3.,30.,L),d0=v.y-dot(v.xz,vW.xy);
 // the picture of heights is read stretched along the crests (p: x = the way the swell runs), then a shorter set across; which copy to read by hand, so no reading many times over at a flat angle
 const vec2 D=vec2(.4695,.8829);vec2 p=vec2(dot(q,D),D.x*q.y-D.y*q.x),o=vec2(p.x*.91+p.y*.41,p.y*.91-p.x*.41);float lod=log2(1.+.035*L*L/max(vP.y-uCam.y,.25));
 vec3 a=textureLod(uSwell,p*vec2(.082,.030)-t*vec2(.050,.006),max(0.,lod-1.4)).rgb-.5,b=textureLod(uSwell,o*vec2(.250,.115)-t*vec2(.082,-.022),lod).rgb-.5;
 vec2 s=b.xy*vec2(.95,.60)*(1.-.60*far+/* close over the lens the ripples stand steeper (a third reading for finer ones cost a tenth of the picture) */.35*smoothstep(4.5,1.6,L));s=(a.xy*vec2(1.15,.50)+vec2(s.x*.91-s.y*.41,s.y*.91+s.x*.41))*(1.-.40*far)*uWave.w;s=vec2(s.x*D.x-s.y*D.y,s.x*D.y+s.y*D.x);
 vec3 n=normalize(vec3(-vW.x-s.x,1.,-vW.y-s.y)),col=vec3(0.);float c=dot(v,n),k=dot(v,uSunDir)*.5+.5,ry=2.*c*n.y-v.y;k*=k*k;
 // how a ripple leans: dark where it shows the deep, light where it lets the day in; soft at both ends
 float lit=(v.y-ry-2.*dot(v.xz,vW.xy))*1.15+dot(n.xz,uSunDir.xz)*.75+vW.z*.10-.12;lit=mix(.5+.5*lit/(.17+abs(lit)),.42,.22*far);
 // the window: the whole sky pressed into one bright round. No cut: it opens as fast as the light gets through, and near its edge only where a ripple turns to you
 /* close over the lens it opens sooner: the sky breaks through there also when you look ahead */float by=.23*smoothstep(8.,2.,L),open=smoothstep(.605,.775,c+by+(d0+by-.65)*1.15)*smoothstep(.40,.58,d0+by);
 if(open<.99){float down=clamp(ry,0.,1.),hi=clamp(lit*3.4-2.1,0.,1.);vec3 deep=mix(uAhead,uDown,min(1.,down*1.5))*vec3(.32,.74,.86);deep=mix(deep,uUp*vec3(.14,.54,.58),uWave.z*.7*down);
  col=mix(deep,mix(uAhead,uUp,.62)*vec3(.80,1.,1.)*(.62+.60*k)+uGlow*k*.18,lit)+(uTop[6]*.07+uUp*.14+uGlow*(.03+.45*k))*hi+(uUp*.4+uGlow*(.08+.35*k))*open*(1.-open)*2.4;}
 if(open>.01){float g=min(1.,c+by*.8),up=1.-1.77*(1.-g*g),sun=max(0.,dot(v,uSunDir)-dot(s,uSunDir.xz)*.34);vec3 sky=mix(mix(uTop[8],uTop[9],clamp(up*4.,0.,1.)),uTop[2]*uTop[2],clamp(up*1.1-.2,0.,.75));
  sky=mix(sky,sky*.40+uTop[6]*.60,smoothstep(-.02,.24,a.z+b.z*.6));sun*=sun;sun*=sun;float s16=sun*sun;s16*=s16;sky+=uTop[7]*(s16*.14+smoothstep(.985,1.045,sun)*1.2);
  col=mix(col,sky*(.80+.40*lit),open);}
 // the far end melts: by distance, and sooner where you look along the water
 float keep=exp(-max(0.,L-2.)*.027)*(1.-smoothstep(uSight*.55,uSight*.98,L))*smoothstep(-.01,.10,v.y+.9/(L+1.));
 col=mix(waterTint(v),col,keep);/* the beams stand before the far end of the ceiling only: near by they cannot be told from its own light */float fr=1.-keep*2.6;if(fr>0.)col+=(uGlow*.75+.08)*fr*sunRays(v,L);
 gl_FragColor=vec4(col,1.);${FINISH}}`});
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
 const a=new T.Mesh(net,below),b=new T.Mesh(plane,above),s=new T.Mesh(new T.IcosahedronGeometry(1,2),back);
 for(const m of [a,b,s]){m.frustumCulled=false;group.add(m);}a.name='under-ceiling';b.name='under-top';s.name='under-water';a.renderOrder=5;s.renderOrder=10;b.renderOrder=20;b.scale.set(900,1,900);
 let sky:ReturnType<typeof createComicSky>|null=null,coast:ReturnType<typeof createCoast>|null=null;const rim=new T.Color(ISLAND_SKY.horizon);
 return{group,
  /** The island's sky joins (its cloud picture is painted here, once: behind the still picture). */
  addSky(make:typeof createComicSky){sky=make(rim,U.uSunDir.value.clone());sky.mesh.layers.set(0);sky.mesh.renderOrder=9;sky.mesh.name='under-sky';sky.mesh.visible=false;group.add(sky.mesh);uSky.value=1;},
  /** The island on the horizon (coast.ts): the leap waits for it. */
  addCoast(l:Land){coast=createCoast(U,uTop,l);group.add(coast.mesh);},
  /** `floor` = depth of the floor under the lens (m). `drift` false = less motion. */
  frame(cam:T.Vector3,camera:T.Camera,dt:number,drift:boolean,h:HourMix,floor=30){const w=uWave.value;w.x=swellAt(-cam.y)*(drift?1:.5);w.y+=dt*(drift?1:.4);w.w=drift?1:.65;{const to=Math.exp(-floor*.11);w.z=dt>0?w.z+(to-w.z)*(1-Math.exp(-dt*1.5)):to;}for(let i=0;i<10;i++)uTop.value[i].lerpVectors(tops[h.from][i],tops[h.to][i],h.k);rim.setRGB(uTop.value[8].x,uTop.value[8].y,uTop.value[8].z);if(sky&&(sky.mesh.visible=cam.y>-.02))sky.update(camera,h.k>.5?h.to:h.from,dt,drift);a.position.set(cam.x,0,cam.z);b.position.set(cam.x,0,cam.z);{/* not drawn while the whole picture looks below the level: nothing of it can be seen */const m=camera.matrixWorld.elements,p=(camera as T.PerspectiveCamera).projectionMatrix.elements;a.visible=cam.y<=.02&&-m[9]+Math.abs(m[5])/p[5]+Math.abs(m[1])/p[0]>0;}b.visible=cam.y>-.02;if(coast)coast.mesh.visible=b.visible;},
  dispose(){sky?.dispose();coast?.dispose();plane.dispose();net.dispose();s.geometry.dispose();below.dispose();above.dispose();back.dispose();}};}
