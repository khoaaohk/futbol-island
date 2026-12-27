/**
 * How the Current looks (owner, Dec 25 2026): "when entering the current it looks like you're traveling through a wormhole, but made of water? the water needs to look beautiful
 * like the surf game". Inside, the wall is the water of the surf's tunnel (lib/surf/surfWave.ts): the same colours of every hour, light that comes through thin water, silky
 * relief, ribbons of light from the way out, thin torn foam. From outside a clear tube of fast water in the colours of the sea round it.
 * One net of points is laid along the ring by the graphics chip (a picture holds the ring, currentLine.ts): it lies round the lens and glides with it, so nothing is built,
 * sent or thrown away while you ride.
 */
import * as T from 'three';
import {HEAD,VS} from '../surf/reefPaint';
import {CURRENT,RING_N,theRing} from './currentLine';
import {ORIGIN} from './stretch';
import {FINISH,TINT,type Hour,type HourMix,type WaterUniforms} from './water';

/** The surf's own colours (lib/surf/surfLight.ts SURF_LIGHT; tests/under-current.cjs holds every number against it): the light that comes through thick to thin water, the foam, and the bright water at the end. */
export const STREAM_LIGHT={
 day:{deep:'#085898',body:'#10a3b7',gem:'#0aa9b6',leaf:'#3fdcc4',gold:'#92f2d2',rose:'#c2f8ee',shallow:'#61cfc7',foam:'#fff6e4',shade:'#aed4d6',low:'#d6e2d0',mid:'#62b2d8',core:'#f2fff8',halo:'#6fe6da'},
 sunset:{deep:'#1f679c',body:'#22adba',gem:'#12919c',leaf:'#5fd0b4',gold:'#ffbe6a',rose:'#ff8f86',shallow:'#78d2cb',foam:'#fff0e0',shade:'#a4b6cc',low:'#ffc48a',mid:'#f48fa8',core:'#ffe9bd',halo:'#ff9c72'},
 night:{deep:'#103a78',body:'#1f7cb0',gem:'#14638f',leaf:'#3a93b4',gold:'#7fbede',rose:'#8fb4ea',shallow:'#4aa3c8',foam:'#c9d8f8',shade:'#5a70b4',low:'#28306a',mid:'#171e58',core:'#a9cdfb',halo:'#4f86cf'},
} as const;

/** From outside: the light the fast water carries itself, and how much of it (owner, Dec 25 2026: "improve this current view from the outside": at night it was blue on blue, a curtain and no tube). */
export const LIVE={day:['#d2fff2',.98],sunset:['#ffb585',.98],night:['#52dcea',.85]} as const;

/** The water's skin, painted once on the chip (512 x 512, own formula): RG = its slope across and along the way it runs, B = its height, A = torn foam. Long silky ropes that join, part, bend and die out. */
const SILK=`${HEAD}
float soft_(vec2 u,vec2 n,float s){vec2 p=u*n,i=floor(p),f=p-i,q=f*f*f*(f*(f*6.-15.)+10.);vec4 a=vec4(hash(mod(i,n)+s),hash(mod(i+vec2(1.,0.),n)+s),hash(mod(i+vec2(0.,1.),n)+s),hash(mod(i+1.,n)+s))*6.2831853;
 vec4 d=vec4(dot(vec2(cos(a.x),sin(a.x)),f),dot(vec2(cos(a.y),sin(a.y)),f-vec2(1.,0.)),dot(vec2(cos(a.z),sin(a.z)),f-vec2(0.,1.)),dot(vec2(cos(a.w),sin(a.w)),f-1.));return .5+.72*mix(mix(d.x,d.y,q.x),mix(d.z,d.w,q.x),q.y);}
float h(vec2 u){vec2 w=vec2(soft_(u,vec2(2.),61.),soft_(u,vec2(3.,2.),67.))-.5,w2=vec2(soft_(u+w*.2,vec2(5.),71.),soft_(u,vec2(5.),73.))-.5;vec2 a=u+w*vec2(.30,.22)+w2*vec2(.09,.05);
 float n1=soft_(a,vec2(3.,3.),1.),n2=soft_(a+w2*.05,vec2(7.,5.),11.),n3=soft_(a+w*.1,vec2(13.,9.),21.),n4=soft_(a+w2*.1,vec2(29.,17.),31.);
 float big=n1*.9+.42*(1.-abs(2.*n2-1.)*1.6),some=smoothstep(.40,.68,soft_(a,vec2(4.,3.),41.));
 return big+some*(.26*(1.-abs(2.*n3-1.)*1.5)+.10*(n4-.5))+.05*(n3-.5);}
float net(vec2 u,vec2 n,float s){vec2 d=cells(u,n,s);return d.y-d.x;}
void main(){float e=1./512.;vec2 u=vUv;float m=h(u),x=h(u+vec2(e,0.))-h(u-vec2(e,0.)),y=h(u+vec2(0.,e))-h(u-vec2(0.,e));
 vec2 w=vec2(noise(u,vec2(4.),3.),noise(u,vec2(4.),37.))-.5,w2=vec2(noise(u,vec2(11.),13.),noise(u,vec2(11.),47.))-.5,q=u+w*.13+w2*.04;float big=min(net(q,vec2(5.),3.)/.42,1.),mid=min(net(q+w2*.03,vec2(13.),23.)/.5,1.),fine=min(net(q,vec2(37.),61.)/.6,1.);
 float patchy=noise(u+w*.08,vec2(3.),83.)*.6+noise(u,vec2(8.),87.)*.4,web=1.-(big*.52+mid*.34*(.35+.65*big)+fine*.16);
 o=vec4(.5+x*6.,.5+y*6.,clamp(.5+(m-.60)*.85,0.,1.),clamp(web*.92+(patchy-.5)*.75,0.,1.));}`;

/** The net of the wall: rows along the stream, close by the lens and further apart away from it; points round. */
export const NET={rows:104,round:44,near:24,far:56} as const;
/** The same, coarser, for the tube as you see it from outside. */
export const NET_OUT={rows:76,round:40,/** Its rows lie more evenly than the inner net's: a mouth is mostly looked at from 10 to 40 m off, and there it had corners (owner's picture, Dec 25). */near:36,far:44} as const;
/** How the water winds (turns a metre): the lens always sees the same spiral and the water runs along it. A pattern that crossed its own lines would flicker at 30 pictures a second. */
export const WIND=.030;
/** Lobes of the wall: how high (share of the radius), how many round, turns a metre they come towards you, radians a second they turn. The last goes round as one: surges that run along the stream at 34 m/s and overtake you. */
const LOBES=[[.082,2,.0060,-.42],[.055,3,-.0085,.60],[.030,5,.0150,-.8],[.014,8,.0240,1.1],[.050,0,.0310,-6.6]] as const;
/** The three sizes of the relief: tiles round, how much it winds (share of WIND), tiles a metre, metres a second it runs, turns a second. */
const SKINS=[[3,.86,1/50,8.5,.010],[7,1,1/27,10.5,.017],[16,1.15,1/11.5,12.5,.026]] as const;
/** How the large patches (calm and busy, thick and thin) come by: turns a metre. */
const DRIFT=[.0175,.0068,.0113,.0132] as const;

/** Reads the ring: `uAt` = where the net lies (metres along it), samples a metre, the time. */
const ENDS=`float strand=clamp(vC.z,0.,1.);strand=strand*strand*(3.-2.*strand);float ends=smoothstep(0.,.45,strand*1.45-(1.-smoothstep(.22,.86,h+.25*vBd.x)))*smoothstep(0.,.34,vC.z);`;
export const PIPE=/* glsl */`precision highp float;precision highp sampler2D;uniform sampler2D uRing;uniform vec4 uAt;
vec4 ringAt(float s,int row){float f=s*uAt.y,i=floor(f);int k=int(i);return mix(texelFetch(uRing,ivec2(k&${RING_N-1},row),0),texelFetch(uRing,ivec2((k+1)&${RING_N-1},row),0),f-i);}
`;
/** The wall: `uCaps` = the two mouths, metres from the net's middle. wallAt = how far out it lies (x), how it leans round and along (y, z). */
const WALL=/* glsl */`${PIPE}uniform vec4 uCaps,uLobe[5],uDrift,uDriftAt;uniform float uLobeAt[5];
vec3 wallAt(float a,float d){vec3 o=vec3(1.,0.,0.);for(int i=0;i<5;i++){float w=uLobe[i].y*a+uLobe[i].z*d+uLobeAt[i],c=cos(w)*uLobe[i].x;o+=vec3(sin(w)*uLobe[i].x,c*uLobe[i].y,c*uLobe[i].z);}return o;}
`;
/** The net laid along the ring. 'in' = the wall round the lens; past the mouths it runs together into a cap, the bright water you swim out through. 'far' = its inside seen from
 *  outside, 'skin' = its outside: both end at the mouths (`uPools` = the middles of the two calm pools next to the lens; vC.z = 0 in a pool's middle .. 1 from the mouth on, vC.w = the stream's strength). */
type Side='in'|'clear'|'far'|'skin';
/** The ends of a stream (m). Where it comes out the water shoots on past the mouth, fans out and falls into strands (`out`: how far); where it goes in a wide funnel gathers it (`in`). From `from` metres before a mouth on it starts to come apart. The two are not alike, so you see which way it runs. */
export const FRAY={out:17,in:14,from:15,/** A funnel that would reach through the surface: its upper half is lowered into the room there is up to so far under it, every ring of it to half an ellipse. A straight edge stood there. */lid:.6,/** Not where the water pours out over you: from inside, and from outside so near (m from the lens .. all of it lowered), that mouth opens round and the sky shows through. */near:[12,28]} as const;
/** You on the way in through the side: the wall comes apart round the line from the lens to you (m: wide open, whole again), so much. And so much on the way out, while the lens is still in the tunnel and you are not. */
export const GAP={near:1,far:4.8,k:.6,out:.75} as const;
const VERT=(k:Side,/** You see on into the tunnel through the opening (not on weak phones: there the skin only gets thinner, and the far side lies a little deeper than it is, half a metre at ten, over a metre at forty: always behind the closed wall round you, for the two nets are not the same, up to 5 cm apart, and the one came through the other in patches). */into=true)=>/* glsl */`${WALL}${k==='in'?'':'uniform float uShow;'}${k==='in'||k==='clear'?'':'uniform vec2 uPools;uniform vec3 uSunDir,uFog,uRows;uniform float uSight;varying vec3 vHz;varying vec4 vHk;uniform vec3 uDiver;'+(k==='skin'?'uniform float uGap;varying vec3 vBent;varying float vRun;':'uniform float uThin,uGapFar;')+HAZY}
varying vec3 vP,vN,vT;varying vec4 vC;varying vec3 vBd;
void main(){float u0=position.x,${k==='in'||k==='clear'?`d=u0*(${NET.near.toFixed(1)}+${NET.far.toFixed(1)}*u0*u0)`:'t0=u0*.5+.5-uRows.x,v0=t0/(t0<0.?uRows.x:1.-uRows.x),d=v0*(uRows.y+uRows.z*v0*v0)'},a=position.y*6.2831853,f=1.;float e=d;
${k==='in'?' e=clamp(d,uCaps.x,uCaps.y);float over=abs(d-e),open=max(0.,1.-over/7.)*min(1.,(1.-abs(u0))*24.);open=sqrt(open*(2.-open));f=over;'
 :k==='clear'?` e=clamp(d,uCaps.x-${FRAY.in.toFixed(1)},uCaps.y+${FRAY.out.toFixed(1)});float a0=d-uCaps.x,b0=uCaps.y-d,dp=min(a0,b0),jet=step(b0,a0),open=1.;`
 :` float q1=d-uPools.x,q2=d-uPools.y,q=abs(q1)<abs(q2)?q1:q2,P0=d-q,jet=step(q,0.),dp=abs(q)-${CURRENT.pool.toFixed(1)};float stop_=mix(${(-FRAY.in).toFixed(1)},${(-FRAY.out).toFixed(1)},jet);if(dp<stop_)e=P0+(jet>.5?-1.:1.)*(${CURRENT.pool.toFixed(1)}+stop_);float open=1.;`}
${k==='in'?'':` float span=mix(${(FRAY.in+FRAY.from*.6).toFixed(1)},${(FRAY.out+FRAY.from).toFixed(1)},jet),K=mix(.80,.62,jet),turn=3.*a+e*.21-uAt.z*mix(1.3,4.,jet),wob=1.+.30*sin(a)+.22*sin(turn);f=(dp+mix(${FRAY.in.toFixed(1)},${FRAY.out.toFixed(1)},jet))/span;float go=1.-clamp(f,0.,1.);open=1.+go*go*K*wob-jet*.10*go;
 float into=1.-2.*jet,wx_=clamp(dp/${CURRENT.flare.toFixed(1)},0.,1.),dg=-into*step(f,1.)/span,oa=go*go*K*(.30*cos(a)+.66*cos(turn)),od=2.*go*dg*K*wob+go*go*K*.0462*cos(turn)-jet*.10*dg,dw=-into*${((CURRENT.mouth-CURRENT.r)*6/CURRENT.flare).toFixed(4)}*wx_*(1.-wx_);${k==='clear'?'open*=min(1.,(1.-abs(u0))*24.);':''}`}
 float s=uAt.x+e;vec4 A=ringAt(s,0),B=ringAt(s,1);vec3 to=normalize(B.xyz),side=normalize(vec3(-to.z,0.,to.x)),up=cross(side,to),w=wallAt(a,e);
 vec3 out_=cos(a)*side+sin(a)*up,round_=cos(a)*up-sin(a)*side;vP=A.xyz+out_*(A.w*w.x*open)${k==='in'?'+to*(d-e)*.35':''};vN=${k==='skin'?'':'-'}normalize(${k==='in'?'out_-round_*w.y/w.x-to*w.z*A.w':'out_-round_*(w.y/w.x+oa/open)-to*(A.w*(w.z*open+w.x*od)+dw*w.x*open)'});vT=to;${k==='in'?'':`vec3 o_=vP-A.xyz;float per=1./max(-A.y-${FRAY.lid.toFixed(1)},1.),low=inversesqrt(1.+dot(o_,o_)*per*per),l3=low*low*low*per*per,x1=clamp(go*2.,0.,1.),x2=clamp((abs(d)-${FRAY.near[0].toFixed(1)})*${(1/(FRAY.near[1]-FRAY.near[0])).toFixed(5)},0.,1.),s1=x1*x1*(3.-2.*x1)*step(0.,o_.y),s2=mix(1.,x2*x2*(3.-2.*x2)*uShow,jet),fan=s1*s2,
  fe=12.*x1*(1.-x1)*dg*s2*step(0.,o_.y)+s1*jet*uShow*${(6/(FRAY.near[1]-FRAY.near[0])).toFixed(5)}*x2*(1.-x2)*sign(d),gy=1.+fan*(low-1.-o_.y*o_.y*l3);vP.y=A.y+o_.y*mix(1.,low,fan);vN=normalize(vec3(gy*vN.xz+o_.xz*o_.y*l3*fan*vN.y,vN.y).xzy-to*(o_.y*(low-1.)*fe*vN.y));`}vC=vec4(d,position.y,f,B.w);
 vec4 D=uDrift*e+uDriftAt;float g=a+${(WIND*Math.PI*2).toFixed(5)}*e;vBd=vec3(sin(g*2.+1.1*sin(D.x)+1.6*sin(D.y)),cos(g+D.z+1.2*sin(g+D.y)),sin(g*3.+1.9*sin(D.w)+1.3*sin(g-D.x)))*.5;
${k==='in'||k==='clear'?'':` vec3 see=vP-cameraPosition;float L=length(see);see/=L;${k==='far'?'L*=1.-.28*smoothstep(.45,.98,abs(dot(see,to)));':''}vHk.rgb=exp(-max(0.,L-2.)*uFog);vHz=waterTint(see)*(1.-vHk.rgb);vHk.a=sqrt(vHk.g)*(1.-smoothstep(uSight*.60,uSight*.95,L));
 vec3 me=uDiver-cameraPosition,p_=vP-cameraPosition;float by=max(dot(p_,me)/max(dot(me,me),.01),0.);
${k==='far'?` float gap=1.-smoothstep(${GAP.near.toFixed(1)},${GAP.far.toFixed(1)},length(p_-me*by)/max(by,.2)),hole=1.+min(uGapFar,0.)*gap;vHk.a*=${into?'max(uThin*hole,uGapFar*step(.2,by)*gap)':'uThin*hole'};
`:` float gap=uGap*(1.-smoothstep(${GAP.near.toFixed(1)},${GAP.far.toFixed(1)},length(p_-me*min(by,1.))));vC.z=min(vC.z,1.-${GAP.k.toFixed(2)}*gap);vHk.a*=1.-${GAP.k.toFixed(2)}*gap;
 float edge=1.-abs(dot(vN,see));vBent=waterTint(normalize(see-vN*(.35+.4*edge*edge)));float w4=uLobe[4].z*e+uLobeAt[4];vRun=pow(.5+.5*sin(w4+.5*sin(a)),5.)*.7+pow(.5+.5*sin(w4*2.-a+1.3),7.)*.3;
`}`} gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);${k==='far'&&!into?`if(gl_Position.w>.1){vec4 b_=projectionMatrix*viewMatrix*vec4(vP+see*(.2+.03*L),1.);gl_Position.z=b_.z/b_.w*gl_Position.w;}`:''}}`;
const COLOURS='uniform vec3 uDeep,uBody,uGem,uLeaf,uGold,uRose,uShallow,uFoam,uShade,uLow,uMid;';
/** The sea's own haze, for what is seen from outside: it also fades there, so its far end never stands before the water like a wall. */
const HAZY=`uniform vec3 uAhead,uUp,uDown,uGlow,uSide,uOutCol;uniform vec2 uOutDir;
${TINT}
`,HAZE='gl_FragColor.rgb=gl_FragColor.rgb*vHk.rgb+vHz;gl_FragColor.a*=vHk.a;';
const wide_=2*Math.PI*CURRENT.r*WIND,lean_=1/Math.sqrt(1+wide_*wide_),ACROSS=`round_*${lean_.toFixed(4)}+to*${(wide_*lean_).toFixed(4)}`,ALONG=`to*${lean_.toFixed(4)}-round_*${(wide_*lean_).toFixed(4)}`;
/** First of all in the two programs seen from outside: where nobody would see anything it leaves at once (thrown away alone, a point is still worked out to the end on the phones' chips). */
const NOTHING='if(vC.z<.0||vHk.a<.004){discard;return;}';
/** Inside. Part by part: the relief (three sizes of the silk, busy and calm side by side); the light that comes through the wall (thin over your head and towards the sun, thick below); the light on the relief and a silk shine on its crests; the reef under you, large and soft; ribbons of the light from the way out; thin foam drawn out along the water; and by and by the bright water at the end, which also shines round itself (uEnd). */
const INSIDE=(simple:boolean,far=false,clear=false)=>/* glsl */`precision highp float;
varying vec3 vP,vN,vT;varying vec4 vC;varying vec3 vBd;
uniform sampler2D uSilk,uGlowTab,uReefTop,uTex;uniform vec4 uCaps,uSkinL[3];uniform vec2 uSkinAt[3];uniform vec3 uSunDir,uEnd;uniform vec4 uFeel;uniform float uTime,uDim;${COLOURS}uniform vec3 uCore,uHalo;
#define SKIN(i,k) texture2D(uSilk,vec2(vC.y*uSkinL[i].x+vC.x*uSkinL[i].y,vC.x*uSkinL[i].z)+uSkinAt[i]+vBd.xy*k)
${far?'varying vec3 vHz;varying vec4 vHk;':''}void main(){${clear?'float foam_=0.;':''}${clear?'if(vC.z<.0)discard;':''}vec3 V=cameraPosition-vP;${far?NOTHING:''}float dist=length(V);V/=dist;vec3 N=normalize(vN),to=normalize(vT),round_=cross(to,N);
 float busy=smoothstep(-.26,.26,vBd.z),k2=.35+.65*busy;vec4 s1=SKIN(0,vec2(.20,.05)),s2=SKIN(1,vec2(.15,-.06)),s3=vec4(.5);
 vec2 sl=(s1.rg-.5)+(s2.rg-.5)*.85*k2;float h=.5+(s1.b-.5)*.95+(s2.b-.5)*.60*k2;
${simple?'':` float k3=(.35+.65*busy)*smoothstep(26.,7.,dist);if(k3>.03){s3=SKIN(2,vec2(-.1,.07));sl+=(s3.rg-.5)*.6*k3;h+=(s3.b-.5)*.30*k3;}`}
 vec3 n=normalize(N+(${ACROSS})*sl.x*1.7+(${ALONG})*sl.y*.45);float nv=max(dot(n,V),0.),roof=-N.y,sun=dot(-N,uSunDir);
 float thick=(mix(5.0,.86,smoothstep(-.75,.95,roof+.35*max(sun,0.)))+.55*vBd.x)*clamp(1.80-1.6*h,.25,1.8)+uFeel.z;vec4 lit=texture2D(uGlowTab,vec2(thick/6.,.5));
 vec3 col=mix(mix(uDeep,uBody,smoothstep(-.9,.8,roof+.7*(h-.5)))*.62,lit.rgb*(.76+.26*max(sun,0.)),.86);
 float up=dot(n-N,normalize(uSunDir+to*.6));col*=1.+clamp(1.35*up+.95*(h-.5),-.62,.95);col*=1.-vec3(.42,.30,.20)*smoothstep(.3,-.9,roof);
 col+=mix(lit.rgb,uCore,.5)*smoothstep(.66,1.02,h)*(.09+.19*smoothstep(-.3,.8,roof));
${far||clear?'':` float foot=smoothstep(.10,.95,-roof)*uFeel.w*smoothstep(40.,12.,dist);
 if(foot>.02){vec2 g0=vP.xz-V.xz/max(V.y,.34)*2.2,g=g0+(n.xz-N.xz)*1.2*smoothstep(24.,5.,dist);vec4 c=texture2D(uReefTop,g/40.,3.1);c.rgb*=c.rgb;c.rgb=mix(uShallow*(.25+.75*dot(c.rgb,vec3(.3,.5,.2))),c.rgb*1.12,.72);float grown=smoothstep(.26,.86,c.a),net=smoothstep(.30,1.05,texture2D(uTex,(g0+(n.xz-N.xz)*.5)*.075+uTime*vec2(.013,.009)).r)*smoothstep(26.,7.,dist);vec3 bed=mix(uShallow*vec3(.74,1.02,1.04),c.rgb*vec3(1.05,1.,1.10),grown*.86)*(.66+.10*grown+.42*net);col=mix(col,bed*mix(vec3(.60,.92,1.),vec3(1.),.35+.35*grown)*(.50+.95*h),foot*.66);}`}
 vec3 R=reflect(-V,n);float gz=1.-nv,way=abs(dot(R,to))+.10*roof+(h-.5)*.50,wd=mix(.17,.06,smoothstep(2.,12.,dist)),k=(.92*smoothstep(1.13-wd,1.13+wd,way)+.08*smoothstep(.80,1.05,way))*smoothstep(.15,.7,gz)*smoothstep(-.80,.15,roof)*smoothstep(.6,3.6,dist);
 col=mix(col,col*.10+.97*mix(uGold,uRose,smoothstep(-.10,.40,-R.y+(s2.b-.5)*.4))*(.50+.60*h),k*.70*min(.52+uFeel.y,1.));
${simple?'':` float dens=busy*smoothstep(.40,.80,h)*smoothstep(-.32,.40,vBd.x+.3*vBd.y)*smoothstep(24.,8.,dist)*smoothstep(1.,.2,abs(roof+.25));if(dens>.03){vec4 f=texture2D(uSilk,vec2(vC.y*15.+vC.x*uSkinL[1].y*2.1428,vC.x*.19)+uSkinAt[1]*vec2(2.,5.)+vBd.yz*.4);float web=f.a*.72+s2.a*.28,fo=smoothstep(.93-.30*dens,1.06-.24*dens,web);col=mix(col,mix(uShade,uFoam,clamp(.30+.6*h,0.,1.)),fo*(.70-.24*uFeel.y));}`}
${far?` ${ENDS}float along=abs(dot(V,to)),deep=smoothstep(.45,.98,along);col=mix(col,mix(uGem*.95,uHalo*1.12,smoothstep(.40,.80,h)),.55*deep);col=mix(col,uCore,.34*smoothstep(.92,1.,along)*smoothstep(4.,16.,dist)*smoothstep(.3,.8,h));col*=uDim*1.08;
 gl_FragColor=vec4(col,(.12+.52*smoothstep(.38,.84,h)+.44*deep)*ends*smoothstep(.0,.34,dot(N,V)*mix(1.,max(dist,4.5)/4.5,strand)));gl_FragColor.a*=smoothstep(.3,1.8,dist);${HAZE}
 ${FINISH}`:` float g=1.-exp(-pow(dist/36.,1.7)),e=1.-exp(-pow(dist/50.,2.6)),z=max(dot(-V,uEnd),0.);z*=z;z*=z;z*=z;z*=z;col=mix(col,${clear?'mix(uGem*.92,uHalo*1.16,smoothstep(.36,.76,h))':'uHalo*(.74+.52*h)'},g*.74);col+=mix(uHalo,uCore,z)*z*(.10+.26*z);col=mix(col,uCore,max(e,smoothstep(56.,74.,dist)));
 ${clear?ENDS:'float cap=smoothstep(.0,3.,vC.z);col=mix(col,mix(uHalo,uCore,.45+.5*vC.z/7.),cap*.9);'}float keep=min(uFeel.x,max(smoothstep(8.,34.,dist),smoothstep(0.,7.,min(vC.x-uCaps.x,uCaps.y-vC.x))));${clear?`foam_=smoothstep(.60,.80,s2.a*.62+s1.a*.38+.22*(h-.5)+.10*vBd.x)*smoothstep(30.,9.,dist)*busy;col=mix(col,mix(uShade,uFoam,clamp(.30+.6*h,0.,1.)),foam_*.42);float see=.05+.47*smoothstep(.46,.90,h)+.34*gz*gz+.45*k+.5*foam_;see=mix(see,.90,g*(.52+.40*smoothstep(.34,.70,h)))*ends;`:''}${clear?'':`if(keep<.999){float torn=mix(s2.a*.55+(1.-s1.b)*.45,.10+.12*vC.z+(.05-.007*vC.z)*(vBd.x*5.+s2.b*3.),cap),edge=keep*1.5-.25-torn;if(edge<0.)discard;col=mix(uFoam,col,smoothstep(0.,.16,edge));}`}
 col=mix(vec3(dot(col,vec3(.25,.62,.13))),col,1.+.26*uFeel.y)*uDim;vec3 rt=sqrt(max(col,0.));gl_FragColor=vec4(rt*(1.138-.138*rt),${clear?'min(see,1.)*keep*smoothstep(.2,1.4,dist)':'1.'});`}}`;
/** From outside: clear fast water. Its colour is the sea's own, looked up a little to one side (bent light); long streaks run along it, its edge is bright where you look along its skin, and it goes into the haze as everything does. */
// A round body (light from over it, its own shade below), then the light it carries (uLive): a lit edge, thin threads on the crests (whole bands looked like cloth) and surges (vRun) that show
// which way it runs. That light is painted in, not added: orange added to blue water is grey.
const SKIN_=/* glsl */`precision highp float;
varying vec3 vP,vN,vT;varying vec4 vC;varying vec3 vBd;uniform sampler2D uSilk;uniform vec4 uSkinL[3];uniform vec2 uSkinAt[3];uniform vec3 uSunDir,uKey,uLeaf,uCore,uFoam,uShade,uBody,uGold,uRose;uniform float uDim,uShow;uniform vec3 uLive;
#define SKIN(i,k) texture2D(uSilk,vec2(vC.y*uSkinL[i].x+vC.x*uSkinL[i].y,vC.x*uSkinL[i].z)+uSkinAt[i]+vBd.xy*k,.25)
varying float vRun;varying vec3 vHz,vBent;varying vec4 vHk;void main(){${NOTHING}vec3 d=vP-cameraPosition;float dist=length(d);d/=dist;vec3 N=normalize(vN),to=normalize(vT),round_=cross(N,to);vec4 s1=SKIN(0,vec2(.20,.05)),s2=vec4(.5);if(dist<38.)s2=mix(SKIN(1,vec2(.15,-.06)),s2,smoothstep(24.,38.,dist));float fine=.5;if(dist<30.)fine=mix(SKIN(2,vec2(-.1,.07)).b,.5,smoothstep(16.,30.,dist));
 vec2 sl=(s1.rg-.5)+(s2.rg-.5)*.8;float h=.5+(s1.b-.5)*.95+(s2.b-.5)*.6;vec3 n=normalize(N-(${ACROSS})*sl.x*1.3+(${ALONG})*sl.y*.4);
 float rim=1.-abs(dot(n,d));rim*=rim;float glint=max(dot(reflect(d,n),uSunDir),0.);glint*=glint;glint*=glint;float streak=smoothstep(.52,.90,h);
 ${ENDS}float web=s1.a*.45+s2.a*.55,lace=smoothstep(.62,.95,web+.40*(h-.5)+.25*vBd.x)*smoothstep(26.,9.,dist),face=max(-dot(N,d),0.),soft=smoothstep(.0,mix(.40,.15,strand),face);
 vec3 col=mix(vBent*(1.05+.45*(h-.5)),uBody*uDim,.22)+(uLeaf*(.34*streak+.24*rim)+mix(uGold,uRose,vBd.y+.5)*.55*streak*streak*(.35+.65*max(n.y,0.)))*uDim+uCore*(.45*glint*glint+(.05+.20*streak)*max(n.y,0.))*uDim;col=mix(col,mix(uShade,uFoam,clamp(.35+.7*h,0.,1.))*uDim,lace*.55);
 col*=.74+.34*smoothstep(-.7,.8,n.y);float edge=1.-face;edge*=edge*edge*strand;float crest=smoothstep(.50,.84,h),thread=crest*smoothstep(.46,.70,fine*.62+s2.b*.38);float live=.34*edge+thread*(.38+.85*vRun)+crest*(.07+.16*vRun);col=mix(col,uLive*(.86+.3*vRun),min(live*1.15,.94));
 gl_FragColor=vec4(col,min(.22+.26*rim+.24*streak+.25*glint+.28*lace+.42*edge+.34*thread+.12*vRun*crest,.92)*soft*ends*uShow*smoothstep(.4,2.4,dist));${HAZE}
 ${FINISH}}`;

const TAB=256;
export type CurrentLook=ReturnType<typeof createCurrentLook>;
export type StreamUniforms=CurrentLook['shared'];
export function createCurrentLook(renderer:T.WebGLRenderer,U:WaterUniforms,tier:0|1|2){
 const R=theRing(),n=RING_N,bend=new Float32Array(n*8);for(let i=0;i<n;i++){const a=i*4,b=(n+i)*4,o=i*3;bend[a]=R.at[o]-ORIGIN.x;bend[a+1]=R.at[o+1];bend[a+2]=R.at[o+2]-ORIGIN.z;bend[a+3]=R.wide[i];bend[b]=R.to[o];bend[b+1]=R.to[o+1];bend[b+2]=R.to[o+2];bend[b+3]=R.flow[i];}
 const ring=new T.DataTexture(bend,n,2,T.RGBAFormat,T.FloatType);ring.needsUpdate=true;
 const silk=new T.WebGLRenderTarget(512,512,{depthBuffer:false,stencilBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping});silk.texture.anisotropy=Math.min(tier?4:8,renderer.capabilities.getMaxAnisotropy());
 const tab=new T.DataTexture(new Uint16Array(TAB*4),TAB,1,T.RGBAFormat,T.HalfFloatType);tab.minFilter=tab.magFilter=T.LinearFilter;
 const col=(c:string)=>({value:new T.Color(c)}),L=STREAM_LIGHT.day,turns=(k:number)=>Math.round(k*R.length)/R.length;
 const full=Math.PI*2,lobes=LOBES.map(([h,m,k])=>new T.Vector4(h,m,(m*WIND+turns(k))*full,turns(k)*full)),skins=SKINS.map(([m,w,k])=>new T.Vector4(m,m*w*WIND,turns(k),0)),drift=new T.Vector4(...DRIFT.map(k=>turns(k)*full) as [number,number,number,number]);
 const own={uRing:{value:ring},uAt:{value:new T.Vector4(0,1/R.step,0,0)},uCaps:{value:new T.Vector4(-1e3,1e3,0,0)},uPools:{value:new T.Vector2(-1e3,1e3)},uLobe:{value:lobes},uLobeAt:{value:new Float32Array(5)},uSilk:{value:silk.texture},uGlowTab:{value:tab},uSkinL:{value:skins},uSkinAt:{value:SKINS.map(()=>new T.Vector2())},uFeel:{value:new T.Vector4(1,0,0,1)},/** How much of the tube's far side is seen through it. */uThin:{value:1},/** How much of its outside, while the lens goes out through the wall. */uShow:{value:1},/** How far the wall has opened round you, on the way in through the side. */uGap:{value:0},/** How far you see on into the tunnel through that. Below 0: how far its wall has opened between the lens in it and you outside. */uGapFar:{value:0},/** How the rows of the outer nets lie: the share of them behind the lens, and how far apart. */uRows:{value:new T.Vector3(.5,NET_OUT.near,NET_OUT.far)},uDrift:{value:drift},uDriftAt:{value:new T.Vector4()},uEnd:{value:new T.Vector3()},
  uDeep:col(L.deep),uBody:col(L.body),uGem:col(L.gem),uLeaf:col(L.leaf),uGold:col(L.gold),uRose:col(L.rose),uShallow:col(L.shallow),uFoam:col(L.foam),uShade:col(L.shade),uLow:col(L.low),uMid:col(L.mid),uCore:col(L.core),uHalo:col(L.halo),uLive:col('#fff'),uDim:{value:1}};
 const shared={...own,uSunDir:U.uSunDir,uReefTop:U.uReefTop,uTex:U.uTex,uTime:U.uTime,uDiver:U.uDiver},hazy={...shared,uKey:U.uKey,uAhead:U.uAhead,uUp:U.uUp,uDown:U.uDown,uGlow:U.uGlow,uSide:U.uSide,uFog:U.uFog,uOutCol:U.uOutCol,uOutDir:U.uOutDir,uSight:U.uSight};
 // the net
 const lay=(rows:number,round:number)=>{const P=new Float32Array(rows*(round+1)*3),I=new Uint16Array((rows-1)*round*6),g=new T.BufferGeometry();for(let j=0,o=0;j<rows;j++)for(let i=0;i<=round;i++){P[o++]=j/(rows-1)*2-1;P[o++]=i/round;P[o++]=0;}
  for(let j=0,o=0;j<rows-1;j++)for(let i=0;i<round;i++){const a=j*(round+1)+i,b=a+round+1;I[o++]=a;I[o++]=b;I[o++]=a+1;I[o++]=a+1;I[o++]=b;I[o++]=b+1;}g.setAttribute('position',new T.BufferAttribute(P,3));g.setIndex(new T.BufferAttribute(I,1));return g;},net=lay(NET.rows,NET.round),netOut=lay(NET_OUT.rows,NET_OUT.round);
 /** The wall round you is clear water: the reef goes by outside. Weak phones keep the closed one, with nothing drawn behind it. */const clear=tier<2;
 const inside=new T.ShaderMaterial({uniforms:shared,vertexShader:VERT(clear?'clear':'in'),fragmentShader:INSIDE(tier===2||clear,false,clear),side:clear?T.BackSide:T.DoubleSide,transparent:clear}),far_=new T.ShaderMaterial({uniforms:hazy,vertexShader:VERT('far',clear),fragmentShader:INSIDE(true,true),side:T.BackSide,transparent:true,depthWrite:false}),skin_=new T.ShaderMaterial({uniforms:hazy,vertexShader:VERT('skin'),fragmentShader:SKIN_,transparent:true,depthWrite:false});
 /* the wall goes first: what lies behind it costs nothing then */const mesh=(m:T.Material,name:string,order:number)=>{const w=new T.Mesh(name==='wall'?net:netOut,m);w.frustumCulled=false;w.name='current-'+name;w.renderOrder=order;return w;},wall=mesh(inside,'wall',clear?11:-10),far=mesh(far_,'far',1),skin=mesh(skin_,'skin',4);
 const c1=new T.Color(),steps=[[.03,.34],[.36,.66],[.70,.90],[.86,.97]] as const,names=['deep','gem','leaf','gold','rose'] as const,shown=names.map(()=>new T.Color());
 /** The colours of the hour, or between two of them. */
 function hour(h:HourMix){for(const k of Object.keys(L) as (keyof typeof L)[]){const u=(own as unknown as Record<string,{value:T.Color}>)['u'+k[0].toUpperCase()+k.slice(1)];u.value.set(STREAM_LIGHT[h.from][k]).lerp(c1.set(STREAM_LIGHT[h.to][k]),h.k);}
  names.forEach((k,i)=>shown[i].copy((own as unknown as Record<string,{value:T.Color}>)['u'+k[0].toUpperCase()+k.slice(1)].value));const d=tab.image.data as unknown as Uint16Array;
  for(let i=0;i<TAB;i++){const thr=Math.exp(-(((i+.5)/TAB)*6)*.72);c1.copy(shown[0]);steps.forEach(([a,b],k)=>c1.lerp(shown[k+1],T.MathUtils.smoothstep(thr,a,b)*(k===3?.8:1)));d[i*4]=T.DataUtils.toHalfFloat(c1.r);d[i*4+1]=T.DataUtils.toHalfFloat(c1.g);d[i*4+2]=T.DataUtils.toHalfFloat(c1.b);d[i*4+3]=T.DataUtils.toHalfFloat(thr);}tab.needsUpdate=true;
  const calm={day:0,sunset:.5,night:.75},dim={day:1,sunset:.97,night:.66};own.uFeel.value.y=calm[h.from]+(calm[h.to]-calm[h.from])*h.k;own.uDim.value=dim[h.from]+(dim[h.to]-dim[h.from])*h.k;own.uLive.value.set(LIVE[h.from][0]).multiplyScalar(LIVE[h.from][1]).lerp(c1.set(LIVE[h.to][0]).multiplyScalar(LIVE[h.to][1]),h.k);}
 const wrap=(v:number)=>v-Math.floor(v);
 /** Where the net lies (metres along the ring), the time, and whether the lens looks on or back along the stream. */
 /** The rows of the outer nets lie where you look (`along` = 1 with the stream .. -1 against it): half of them lay behind you, and in front the strands bent at every row, the tunnel's inner edge was jagged (Dec 26 2026). There are no more rows for it. */
 function rows(along:number){const x=Math.max(0,Math.min(1,(Math.abs(along)-.2)/.6)),k=x*x*(3-2*x),near=NET_OUT.near+24*k;own.uRows.value.set(.5-.34*k*Math.sign(along),near,NET_OUT.near+NET_OUT.far-near);}
 function place(s:number,t:number,lens:T.Vector3,on=1){own.uAt.value.x=s;own.uAt.value.z=t;for(let i=0;i<5;i++)own.uLobeAt.value[i]=(s*lobes[i].w+LOBES[i][3]*t+i*1.9)%full;const q=s-9*t,D=own.uDriftAt.value;D.set(q*drift.x%full,q*drift.y%full,q*drift.z%full,q*drift.w%full);
  for(let i=0;i<3;i++){const S=SKINS[i];own.uSkinAt.value[i].set(wrap(-S[4]*S[0]*t+i*.37),wrap((s-S[3]*t)*skins[i].z+i*.29));}
  const k=Math.floor(wrap((s+on*46)/R.length)*n)&(n-1),o=k*3;own.uEnd.value.set(R.at[o]-ORIGIN.x-lens.x,R.at[o+1]-lens.y,R.at[o+2]-ORIGIN.z-lens.z).normalize();}
 /** The pictures it needs, painted once. */
 function paint(){const m=new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:VS,fragmentShader:SILK,depthTest:false,depthWrite:false}),g=new T.BufferGeometry(),sc=new T.Scene(),was=renderer.getRenderTarget();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));const tri=new T.Mesh(g,m);tri.frustumCulled=false;sc.add(tri);renderer.setRenderTarget(silk);renderer.render(sc,new T.Camera());renderer.setRenderTarget(was);m.dispose();g.dispose();}
 hour({from:'day' as Hour,to:'day' as Hour,k:1});
 return{clear,wall,far,skin,own,shared,ring:R,hour,place,rows,paint,dispose(){ring.dispose();silk.dispose();tab.dispose();net.dispose();netOut.dispose();inside.dispose();far_.dispose();skin_.dispose();}};}
