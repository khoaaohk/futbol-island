/** The water line seen from below (a bright rippling ceiling with the round window of sky and the sun in it), from above (a plain blue
 *  sea you see the reef through), the endless water behind everything and the sky over it. */
import * as T from 'three';
import {FINISH,HOURS,WATER_GLSL,type Hour,type HourMix,type WaterUniforms} from './water';
import {createCoast} from './coast';
import type {createComicSky} from '../graphics/comicSky';
import {ISLE_HOURS} from './isleHours';
import {IMAGE,IMAGE_CORNER,IMAGE_BEHIND,IMAGE_IN,IMAGE_PIXEL,IMAGE_PLACE,images,type Upright} from './postImage';
/** Over the water the sky is the island's own (lib/graphics/comicSky.ts, by day). These are its three stops (tests/under-dive.cjs keeps them equal):
 *  the first still picture shows the bare gradient, the clouds join it before "Dive in". */
export const ISLAND_SKY={horizon:'#dfe0c6',mid:'#62b2d8',zenith:'#1e68bc'} as const;
const stops=(h:Hour)=>{const s=ISLE_HOURS[h];return{horizon:s.low,mid:s.mid,zenith:s.zenith};};
/** The same three for the other hours, and what the eye sees of the sea's top from the air (near, far), the sky pressed into the window from below (rim, middle), the sun or moon in it. */
export const SKY_BY:Record<Hour,{horizon:string;mid:string;zenith:string;near:string;far:string;rim:string;high:string;disc:[number,number,number]}>={
 day:{...ISLAND_SKY,near:'#1cc0cf',far:'#1784c4',rim:'#6fdcf2',high:'#c9f8fd',disc:[1,.96,.80]},
 sunset:{...stops('sunset'),near:'#2f93a6',far:'#8a6fa6',rim:'#f79a92',high:'#ffd9a4',disc:[1.25,.82,.42]},
 night:{...stops('night'),near:'#12507e',far:'#101f56',rim:'#2b5f9c',high:'#6fa6d6',disc:[.75,.88,1.05]},
};
/** A colour as it is on screen (the island's sky writes screen colours). */
const raw=(h:string)=>new T.Vector3(...[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255) as [number,number,number]),lin=(h:string)=>{const c=new T.Color(h);return new T.Vector3(c.r,c.g,c.b);};
const TOPS=Object.fromEntries(HOURS.map(h=>{const s=SKY_BY[h];return[h,[raw(s.horizon),raw(s.mid),raw(s.zenith),lin(s.near),lin(s.far),lin(s.rim),lin(s.high),new T.Vector3(...s.disc),lin(s.horizon),lin(s.mid)]];})) as Record<Hour,T.Vector3[]>;
/** The sea's top from the air, joined to the island: the island's own water of that hour (lib/graphics/seaTone.ts SEA_LOOK, as it looks from two metres up): near, far. */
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
export const NET={rings:36,round:44,near:.7,far:98,/** From deep down the rings right over you stand far closer than the eye can tell: inside of this one only every sixth is drawn. */inner:16,/** So deep (m). */deep:14} as const;
function ceiling(posts:readonly (readonly Upright[])[]){const {rings,round,near,far}=NET,own=rings*round+1,more=images(posts,own),room=posts.length?IMAGE.room:0,P=new Float32Array(own*3+more.at.length),Q=new Float32Array(own*4+more.post.length),I:number[]=[];P.set(more.at,own*3);Q.set(more.post,own*4);
 for(let i=0;i<rings;i++){const r=near*Math.pow(far/near,i/(rings-1));for(let j=0;j<round;j++){const a=(j+(i%2)*.5)/round*Math.PI*2,o=(i*round+j+1)*3;P[o]=Math.sin(a)*r;P[o+2]=Math.cos(a)*r;}}
 const to=(i:number,j:number)=>i*round+(j%round)+1;for(let j=0;j<round;j++)I.push(0,to(0,j),to(0,j+1));
 const deep:number[]=[];for(let j=0;j<round;j++)deep.push(0,to(NET.inner%6,j),to(NET.inner%6,j+1));
 for(let i=0;i+1<rings;i++)for(let j=0;j<round;j++){const a=to(i,j),b=to(i,j+1),c=to(i+1,j),d=to(i+1,j+1),q=i%2?[a,d,b,a,c,d]:[a,c,b,b,c,d];I.push(...q);if(i>=NET.inner)deep.push(...q);}
 for(let i=NET.inner%6;i<NET.inner;i+=6)for(let j=0;j<round;j++){const a=to(i,j),b=to(i,j+1),c=to(i+6,j),d=to(i+6,j+1);deep.push(a,c,b,b,c,d);}
 const at=new T.BufferAttribute(P,3),post=new T.BufferAttribute(Q,4),make=(l:number[])=>{const g=new T.BufferGeometry(),i=new Uint16Array(room+l.length),x=new T.BufferAttribute(i,1);i.set(l,room);x.setUsage(T.DynamicDrawUsage);g.setAttribute('position',at);g.setAttribute('aPost',post);g.setIndex(x);g.setDrawRange(room,l.length);return g;},net=make(I),low=make(deep);
 /* the images of the posts near the lens stand before the net in its index, up against it: only written when one of them changes */const mid=posts.map(g=>[g.reduce((a,u)=>a+u.x,0)/g.length,g.reduce((a,u)=>a+u.z,0)/g.length]),was=new Uint8Array(posts.length);
 return{net,low,/* fx, fz = which way the lens looks: as with the bents themselves, none that stands more than 12 m behind it */show(x:number,z:number,sight:number,fx=0,fz=0){let other=false;for(let i=0;i<mid.length;i++){const dx=mid[i][0]-x,dz=mid[i][1]-z,d=Math.hypot(dx,dz),k=d>sight+(was[i]?3:0)||dx*fx+dz*fz<(was[i]?-14:-12)?0:d<IMAGE.near+(was[i]===2?2:0)?2:1;if(k!==was[i]){was[i]=k;other=true;}}if(!other)return;
  for(const g of [net,low]){const x=g.index!,o=x.array as Uint16Array;let n=room;for(let i=0;i<mid.length;i++){const l=was[i]===2?more.full[i]:was[i]?more.plain[i]:null;if(!l||n<l.length)continue;n-=l.length;o.set(l,n);}x.clearUpdateRanges();x.addUpdateRange(n,room-n);x.needsUpdate=true;g.setDrawRange(n,o.length-n);}}};}
const f4=(v:number)=>v.toFixed(5);
/** xz -> height (z) and slope (xy). */
/** Where the railway hangs low over the water (pier 24, 52, 58) the swell lies down under it, as much as its beams need: they stood in the sea like stubs. `over` = the underside of the deck's girders over the water line (m): the beams below them hang .40 lower. */
export const lieLow=(over:number)=>Math.max(LOW[2],Math.min(1,(over-LOW[0])*LOW[1]));
const LOW=[.4,.45,.04] as const,LOW_DECK=`if(uDeckC.w>0.){vec2 e=p-uDeckA.xy;float u=dot(e,uDeckA.zw),q=abs(dot(e,vec2(uDeckA.w,-uDeckA.z))-u*u*(.5*uDeckB.x+u*uDeckB.y*.1667));w*=1.-(1.-clamp((uDeckB.z+uDeckB.w*u-${f4(LOW[0])})*${f4(LOW[1])},${f4(LOW[2])},1.))*(1.-smoothstep(2.5,10.,q))*(1.-smoothstep(24.,44.,abs(u)))*smoothstep(uDeckC.x-12.,uDeckC.x-3.,u)*(1.-smoothstep(uDeckC.y+3.,uDeckC.y+12.,u))*uDeckC.w;}`;
const SWELL_GLSL=`vec3 swell(vec2 p,float t){vec3 o=vec3(0.);float s,w;${SWELL.map(([m,a,d,v])=>{const k=2*Math.PI/m,r=d*Math.PI/180,x=Math.sin(r)*k,z=Math.cos(r)*k;return`s=p.x*${f4(x)}+p.y*${f4(z)}-t*${f4(v*k)};w=.5+.5*sin(s);o+=vec3(vec2(${f4(x)},${f4(z)})*cos(s)*w,w*w)*${f4(2*a)};`;}).join('')}return o;}`;
/** How bright the sky stands in the window (the surf's own: duckLight.ts OWN sky). */
const SKY_K:Record<Hour,number>={day:1.25,sunset:1.45,night:2.3};
/** Slope and height of the swell at a place, as the ceiling wears it: calm round what floats, low under a low deck. */
const WAVE=`${SWELL_GLSL}
vec3 wave(vec2 p){vec3 w=swell(p,uWave.y);if(uCalm.w>0.)w*=1.-uCalm.w*(1.-smoothstep(uCalm.z,uCalm.z*2.2+2.,distance(p,uCalm.xy)));${LOW_DECK}return w;}
`;
/** `posts` = what comes up through the water line, a bent of the railway each (trestle.ts): the ceiling shows them going on (postImage.ts). */
export function createSurface(U:WaterUniforms,rays:number,isle=false,posts:readonly (readonly Upright[])[]=[]){const tops=isle?JOINED:TOPS;
 const group=new T.Group(),{net,low,show}=ceiling(posts),plane=new T.PlaneGeometry(1,1);plane.rotateX(-Math.PI/2);
 const VERT='varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';
 const waves=/* glsl */`
uniform sampler2D uSwell;uniform vec4 uFloat;uniform vec3 uTop[10];
vec2 slope(vec2 q,float d){vec2 a=texture2D(uSwell,q*.021+uTime*vec2(.0052,.0031)).rg-.5,b=texture2D(uSwell,q*.063-uTime*vec2(.010,-.007)).rg-.5;return(a+b*.7)*(.30+1.0/(1.+d*.05));}`;
 const uTop={value:TOPS.day.map(v=>v.clone())},/* how much swell, its clock, how light the floor below is, how rough the small waves */uWave={value:new T.Vector4(0,0,0,1)},uSkyK={value:1.25},/* the railway overhead (trestle.ts createDeck): its nearest point and the way it runs; how it bends, and how that changes, how high its underside hangs and climbs; where it begins and ends, its sleepers, how much of it there is */uDeckA={value:new T.Vector4(0,0,1,0)},uDeckB={value:new T.Vector4()},uDeckC={value:new T.Vector4()},/* what floats next to you lies on calm water: x, z, how far round it, how calm (afloat.ts) */uCalm={value:new T.Vector4(0,0,1,0)},V={...U,uTop,uWave,uSkyK,uDeckA,uDeckB,uDeckC,uCalm},below=new T.ShaderMaterial({uniforms:V,side:T.BackSide,
  /* Right under the top the water hung between the lens and your head: a swimmer without one, on every way up (Dec 25 2026). There the ceiling is held to be up to 2.9 times as far off as it is, in the depth only: what is close behind it shows. */
  vertexShader:`uniform vec3 uCam;uniform vec4 uWave,uCalm,uDeckA,uDeckB,uDeckC;varying vec3 vP,vW;${WAVE}${IMAGE_CORNER}void main(){vec4 p;float fore=0.;vPost=vec4(0.);vPostC=vec4(0.);if(aPost.z>0.){p=postImage();vW=vec3(0.);fore=p.w;p.w=1.;}else{p=modelMatrix*vec4(position,1.);vW=wave(p.xz);p.y+=vW.z*uWave.x;}vW*=.75+.25*uWave.x;vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;gl_Position.z-=projectionMatrix[3][2]*.65*smoothstep(-1.3,-.6,uCam.y);gl_Position.z+=projectionMatrix[3][2]*fore;}`,
  fragmentShader:WATER_GLSL(rays)+/* glsl */`varying vec3 vP,vW;varying vec4 vPostC;varying vec4 vPost;uniform sampler2D uSwell;uniform vec4 uWave,uCalm,uDeckA,uDeckB,uDeckC;uniform vec3 uTop[10];uniform float uSkyK;${WAVE}${IMAGE_IN}
/* is this under the railway's deck? u = metres along it */float deckAt(vec2 p,float soft,out float u){vec2 e=p-uDeckA.xy;u=dot(e,uDeckA.zw);float q=dot(e,vec2(uDeckA.w,-uDeckA.z))-u*u*(.5*uDeckB.x+u*uDeckB.y*.1667);return(1.-smoothstep(1.3-soft,1.3+soft,abs(q)))*smoothstep(uDeckC.x-1.,uDeckC.x+1.,u)*(1.-smoothstep(uDeckC.y-1.,uDeckC.y+1.,u))*uDeckC.w;}
// The surf's duck dive (lib/surf/duckWater.ts createBelly) over an open sea: the same ripples, mirror, window and sky, its own numbers. There a wave leans over
// you and lets the sky in; here the skin itself leans a little towards the eye (lean), more on the backs of the swell, so the sky breaks through ahead of you too.
void main(){
 vec3 at=vP,sl=vW;${IMAGE_PLACE}vec3 v=at-uCam;float L=length(v);v/=L;float t=uWave.y,far=smoothstep(3.,20.,L);
 // the far end melts: by distance, and sooner where you look along the water; where it has gone, nothing of it is worked out
 float keep=exp(-max(0.,L-2.)*.036)*(1.-smoothstep(uSight*.55,uSight*.98,L))*smoothstep(-.01,.08,v.y+.9/(L+1.));vec3 col=waterTint(v);float bowed=0.,pane=0.;if(keep>.008){
 const vec2 D=vec2(.4695,.8829);vec2 w=at.xz,p=vec2(dot(w,D),D.x*w.y-D.y*w.x),q=vec2(p.x*.91+p.y*.41,p.y*.91-p.x*.41);float lod=log2(1.+.066*L*L/max(at.y-uCam.y,.25));
 vec3 a=textureLod(uSwell,p*vec2(.082,.036)-t*vec2(.038,.006),max(0.,lod-1.6)).rgb,b=textureLod(uSwell,q*vec2(.260,.150)-t*vec2(.066,-.022),lod).rgb;
 vec2 s=(a.xy-.5)*vec2(.86,.44),z=(b.xy-.5)*vec2(.80,.62)*(1.-.75*far);s=(s+vec2(z.x*.91-z.y*.41,z.y*.91+z.x*.41))*2.5*(1.-.55*far)*uWave.w;if(L<5.)s+=(textureLod(uSwell,q*vec2(.71,.45)-t*vec2(.07,-.03),.8).xy-.5)*vec2(1.5,1.2)*smoothstep(5.,1.4,L)*uWave.w;s=vec2(s.x*D.x-s.y*D.y,s.x*D.y+s.y*D.x);
 vec2 flat_=normalize(v.xz+1e-4);bowed=dot(s,vec2(-flat_.y,flat_.x));float lean=(.43+1.1*(a.z-.42)+.9*dot(sl.xy,-flat_))*smoothstep(44.,10.,L)*smoothstep(0.,.40,length(v.xz));/* none straight overhead: which way is ahead flips there, and it stood in the sky as a pin prick */
 vec3 n=normalize(vec3(-sl.x,1.,-sl.y)+vec3(flat_.x,0.,flat_.y)*lean),N=normalize(n+vec3(-s.x,0.,-s.y));float c=dot(v,N),k=dot(v,uSunDir)*.5+.5,sun=field(at);k*=k*k;
 // the mirror: the deep, and light where a ripple leans
 vec3 r=reflect(v,-N);float tilt=r.y-reflect(v,-n).y,lit=tilt*1.15+dot(N.xz-n.xz,uSunDir.xz)*.6-.09;lit=mix(.5+.5*lit/(.21+.14*smoothstep(3.5,1.,L)+abs(lit)),.44,.34*far);r.y=min(r.y,-.06);
 float reef=.42*smoothstep(-.15,-.65,r.y)*smoothstep(.80,.70,c)*uWave.z;vec3 dark=mix(waterTint(r)*.62+uUp*.17,vec3(.62,.58,.40)*(uUp*.55+uAhead*.6),reef),pale=mix(uAhead,uUp,.72)*(.42+.22*sun+.80*k)+uGlow*k*.25;
 vec3 skin=mix(dark,pale,lit),foam=mix(uTop[6],vec3(1.),.5)*uLightC;skin=max(mix(vec3(dot(skin,vec3(.3,.55,.15))),skin,1.28),0.);float hi=smoothstep(.62,.92,lit);skin+=(foam*.16+uGlow*(.06+.70*k))*hi*(.4+.7*sun);
 float e0=dot(v,n);skin*=1.-.20*smoothstep(.20,.60,e0)*(1.-.6*far);/* the mirror darkens towards the window's rim: that sets the window off */
 /* the railway's deck: a long dark band, the water under it gets no light from above */float along=0.;if(uDeckC.w>0.)skin*=1.-.36*deckAt(w+s*.8,1.0,along);
 // the window: the whole sky pressed into one bright round. No cut: it opens as fast as the light gets through
 /* the ripples fray its rim, they do not cut it to pieces: they count for little more than half in it, and it opens over some twenty degrees */float e=e0+(c-e0)*.58+(e0-.70)*1.25;vec3 open=vec3(smoothstep(.44,.915,e))*smoothstep(.36,.68,e0);pane=open.g;${IMAGE_BEHIND}
 if(open.r>.004){
  /* the sky in its own order: the horizon along the rim, the zenith in the middle, the low light higher up on the side of the sun (it was one flat rose with violet in it) */float up=sqrt(max(0.,1.-1.777*(1.-e*e)))*(1.14-.50*k),ss=max(0.,dot(v,uSunDir)-dot(s,uSunDir.xz)*.34);/* by day the low sky at the rim is a pale blue green, through the green water its cream was a khaki line; at sunset it keeps its fire */float noon=clamp(7.25-5.*uSkyK,0.,1.);vec3 low_=mix(uTop[8],dot(uTop[8],vec3(.3,.5,.2))*vec3(.46,.96,1.12),noon);vec3 sky=mix(mix(low_,uTop[9],smoothstep(.10,.62,up)),mix(uTop[2]*uTop[2],uTop[2],.22),smoothstep(.42,1.12,up)*.82);sky=mix(vec3(dot(sky,vec3(.3,.5,.2))),sky,1.12)*uSkyK;
  float cl=textureLod(uSwell,w*.021+s*.10+t*.002,0.).b;sky=mix(sky,sky*.42+foam*.45,smoothstep(.44,.78,cl)*.42);/* the middle of it is the brightest */sky*=1.+.30*smoothstep(.70,1.,e0);ss*=ss;float s8=ss*ss;s8*=s8;
  sky+=uTop[7]*(s8*.30+smoothstep(.985,1.045,ss)*1.2);sky*=.86+.28*lit;/* and in the window the deck itself, where the bent light finds it, its sleepers a light rhythm close by */if(uDeckC.w>0.){float c1=min(.98,1.333*length(v.xz)),u;vec2 hit=w+flat_*(max(0.,uDeckB.z+uDeckB.w*along-at.y)*c1/sqrt(1.-c1*c1))+s*1.2;float o=deckAt(hit,.12+.012*L,u);o*=1.-.24*smoothstep(.30,.44,abs(fract(u+uDeckC.z)-.5))*smoothstep(18.,7.,L);sky=mix(sky,uUp*.07+vec3(.014,.011,.008),o*.90);}skin=mix(skin+(pale*.26+low_*(.22+.40*k)+uGlow*.30*k)*open.g*(1.-open.g)*(1.5-1.3*noon),sky,open);/* and light finds its way further down than the ripples do */keep=mix(keep,min(1.,keep*1.32),open.g);}
 col=mix(col,skin,keep);}
 ${IMAGE_PIXEL}
 float fr=1.-keep*2.6;if(fr>0.)col=rayed(col,min(1.,fr)*sunRays(v*L));
 gl_FragColor=vec4(col,1.);${FINISH}}`});
 const above=new T.ShaderMaterial({uniforms:V,transparent:true,depthWrite:false,vertexShader:VERT,fragmentShader:WATER_GLSL(0)+waves+/* glsl */`varying vec3 vP;
void main(){vec3 v=vP-uCam;float L=length(v);v/=L;vec2 s=slope(vP.xz,L)*.8;vec3 n=normalize(vec3(s.x,1.,s.y)),r=reflect(v,n);
 float f=.03+.97*pow(1.-max(0.,-dot(v,n)),5.);float net=texture2D(uTex,vP.xz*.07+s*.3+uTime*.005).r;
 vec3 sea=mix(uTop[3],uTop[4],smoothstep(4.,60.,L)),sky=mix(uTop[8],uTop[9],smoothstep(0.,.2,r.y));
 vec3 c=mix(sea,sky,min(1.,f*1.1))+uFill*smoothstep(.25,.9,net)*.20*exp(-L*.03)+uTop[7]*pow(max(0.,dot(r,normalize(uSunDir+vec3(0.,-.35,0.)))),240.)*1.6*exp(-L*.012);
 float al=clamp(.34+f*.8+smoothstep(3.,46.,L)*.62,0.,1.);
 if(abs(uFloat.w)>.01){vec2 q=vP.xz-uFloat.xy;float cs=cos(uFloat.z),sn=sin(uFloat.z);q=vec2(q.x*cs-q.y*sn,(q.x*sn+q.y*cs)*.84);/* the sailfish: only its slim dome is out */if(uFloat.w<0.)q.x*=1.5;float r=length(q)+(net-.4)*.16+s.x*.5,w=(smoothstep(.62,.70,r)*(1.-smoothstep(.74,.98,r))+.45*smoothstep(1.16,1.22,r)*(1.-smoothstep(1.24,1.42,r)))*abs(uFloat.w);c=mix(c,vec3(.93,1.,1.),w);al=mix(al,1.,w*.9);}
 ${isle?/* the island's sea: its colour holds, the sky lies on it only far out, the low sun breaks into sparks (no flat sheet of light) */`float far_=smoothstep(12.,160.,L),br=texture2D(uTex,vP.xz*.031+s*.2-uTime*.004).r;c=mix(sea,sky,f*(.16+.22*far_))*(.90+.20*br)+uTop[8]*smoothstep(.55,.95,net)*.16*exp(-L*.05)+uTop[7]*pow(max(0.,dot(r,normalize(uSunDir+vec3(0.,-.35,0.)))),160.)*smoothstep(.62,.9,net)*.8*exp(-L*.02);al=clamp(.80+f+smoothstep(2.,14.,L)*.2,0.,1.);if(abs(uFloat.w)>.01){vec2 q=vP.xz-uFloat.xy;if(uFloat.w<0.)q=vec2((q.x*cos(uFloat.z)-q.y*sin(uFloat.z))*1.5,q.x*sin(uFloat.z)+q.y*cos(uFloat.z));float r2=length(q)+(net-.4)*.3+s.x*.5,w=(smoothstep(.7,.9,r2)*(1.-smoothstep(1.1,1.5,r2))+.5*smoothstep(1.9,2.1,r2)*(1.-smoothstep(2.1,2.6,r2)))*abs(uFloat.w);c=mix(c,vec3(.86,.94,.96)*(.35+.65*uTop[8]),w*.9);al=mix(al,1.,w*.9);}`:''}
 gl_FragColor=vec4(c,al);${FINISH}}`});
 const uSky={value:0},back=new T.ShaderMaterial({uniforms:{...U,uSky,uTop},side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',fragmentShader:WATER_GLSL(rays)+/* glsl */`varying vec3 vD;uniform float uSky;uniform vec3 uTop[10];
void main(){vec3 d=normalize(vD);vec3 c;
 // over the water: the island's sky is drawn before this (until it is there: its gradient, mixed as it mixes it)
 if(uSky>-.5&&uCam.y>0.&&d.y>-uCam.y/380.-.004){if(uSky>.5)discard;float h=max(0.,d.y);gl_FragColor=vec4(mix(mix(uTop[0],uTop[1],smoothstep(0.,.2,h)),uTop[2],smoothstep(.1,.8,h)),1.);return;}
 c=rayed(waterTint(d),sunRays(d*uSight));
 gl_FragColor=vec4(c,1.);${FINISH}}`});
 const a=new T.Mesh(net,below),b=new T.Mesh(plane,above),s=new T.Mesh(new T.IcosahedronGeometry(1,2),back);
 // The backdrop shader cancels camera translation. Its unit sphere fills the
 // screen even far from the origin. Deferring it exposes the clear colour
 // between the seabed and ceiling while the two views overlap on a dive.
 s.userData.nbEssential=true;
 for(const m of [a,b,s]){m.frustumCulled=false;group.add(m);}a.name='under-ceiling';b.name='under-top';s.name='under-water';a.renderOrder=5;s.renderOrder=10;b.renderOrder=20;b.scale.set(900,1,900);
 let sky:ReturnType<typeof createComicSky>|null=null,coast:ReturnType<typeof createCoast>|null=null,apart=false;const rim=new T.Color(ISLAND_SKY.horizon);
 return{group,/** The sky and the top of the water in the colours of the hour (leapFx.ts reads them). */tops:uTop,
  /** The island's sky joins (its cloud picture is painted here, once: behind the still picture). */
  addSky(make:typeof createComicSky,clouds?:T.Texture|null){sky=make(rim,U.uSunDir.value.clone(),clouds);sky.mesh.layers.set(0);sky.mesh.renderOrder=9;sky.mesh.name='under-sky';sky.mesh.visible=false;group.add(sky.mesh);uSky.value=1;},
  /** The island on the horizon (coast.ts): the leap waits for it. */
  addCoast(s:Parameters<typeof createCoast>[2]){coast=createCoast(U,uTop,s);group.add(coast.mesh);},
  /** The railway over the lens (trestle.ts writes it). */deck:[uDeckA.value,uDeckB.value,uDeckC.value] as const,/** Which posts' images there are for a lens at `x`, `z` that sees so far. */show,/** The calm water round what floats (afloat.ts writes it). */calm:uCalm.value,
  /** `floor` = depth of the floor under the lens (m). `drift` false = less motion. */
  /** While the island is drawn above the water line: no sky, no coast and no top of the water of the sea's own. The first two nobody sees (28,000 triangles, the draws of 44 plants); the third lay as a dark sheet over the floor below the line, for a tenth of a second, and right at the lens with a straight cut. */set apart(v:boolean){apart=v;},
  frame(cam:T.Vector3,camera:T.Camera,dt:number,drift:boolean,h:HourMix,floor=30){a.geometry=-cam.y>NET.deep+(a.geometry===low?-.6:.6)?low:net;const w=uWave.value;w.x=swellAt(-cam.y)*(drift?1:.5);w.y+=dt*(drift?1:.4);w.w=drift?1:.65;uSkyK.value=SKY_K[h.from]+(SKY_K[h.to]-SKY_K[h.from])*h.k;{const to=Math.exp(-floor*.11);w.z=dt>0?w.z+(to-w.z)*(1-Math.exp(-dt*1.5)):to;}for(let i=0;i<10;i++)uTop.value[i].lerpVectors(tops[h.from][i],tops[h.to][i],h.k);rim.setRGB(uTop.value[8].x,uTop.value[8].y,uTop.value[8].z);if(sky&&(sky.mesh.visible=cam.y>-.02))sky.update(camera,h.k>.5?h.to:h.from,dt,drift);a.position.set(cam.x,0,cam.z);b.position.set(cam.x,0,cam.z);{/* not drawn while the whole picture looks below the level: nothing of it can be seen */const m=camera.matrixWorld.elements,p=(camera as T.PerspectiveCamera).projectionMatrix.elements;a.visible=cam.y<=(apart?-.015:.02)&&-m[9]+Math.abs(m[5])/p[5]+Math.abs(m[1])/p[0]>0;}b.visible=cam.y>-.02&&!apart;if(coast)coast.mesh.visible=b.visible;if(apart&&sky)sky.mesh.visible=false;uSky.value=apart?-1/* water in every direction: under a crest of the line you look over its horizon, and there it was black */:sky?1:0;},
  dispose(){sky?.dispose();coast?.dispose();plane.dispose();net.dispose();low.dispose();s.geometry.dispose();below.dispose();above.dispose();back.dispose();}};}
