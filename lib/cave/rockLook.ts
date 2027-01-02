// How the dry cave looks (lane C): the cliff's own beds of stone (town/shoreWest/look.ts LAYERS, its picture) in the cave's own light: gold from the arch, blue-green from the pool, a shaft of day on the water. Worked out per pixel from places that never move: no lamp, no new
// picture, nothing per frame but the clock. The hour comes from the sea's own colours (graphics/seaSurf.ts), so the arch is gold at sunset and blue at night. `phone`: without the net of light on the roof.
import type * as THREE from 'three';
import {LAYERS,lin} from '../town/shoreWest/look';
import {SAND_TILE} from '../graphics/groundTint';
import {COMIC_GROUND_MARK} from '../graphics/comicLook';
import {SEA_SURF} from '../graphics/seaSurf';
import {PHASE} from './sheet';
import {BOAT,CHIMNEY,LAMP as LANTERN,POOL as P0,ROOM_LAMP,SUN} from './shape';
/** The pool, the Dressing Room's water, the arch. Island metres. */
export const POOL=[P0.x,-.43,P0.z] as const,BATH=[-416,-.43,-180.6] as const,MOUTH=[-437.1,3.4,-203.9] as const;
/** The day's line: the place it falls on, and the way back up it. */
const LAND=[SUN.to[0],SUN.to[1]-.43,SUN.to[2]] as const,UPON=(()=>{const d=[0,1,2].map(i=>SUN.from[i]-SUN.to[i]),l=Math.hypot(...d);return d.map(v=>v/l);})(),LAMP=[LANTERN[0],LANTERN[1]-.43+.02,LANTERN[2]] as const;
/** Water drips here (x, z, from how high, every so many seconds, its start): the spikes over them stand there too (hall.ts). */
export const DRIPS=[[-425.2,-228.6,8.3,3.7,.1],[-430.6,-227.4,8.9,5.1,.6],[-427.6,-221.9,9.2,4.3,.35],[-431.2,-223.2,8.1,6.2,.8],[-424.1,-225.2,8.6,5.6,.5]] as const;
const f=(v:number)=>{const s=v.toFixed(3);return s.includes('.')?s:s+'.';},v3=(a:readonly number[])=>`vec3(${f(a[0])},${f(a[1])},${f(a[2])})`;
/** THE FOUR HOURS, as a painter would mix them (hour = calm: 0 day, .5 sunset, .75 night): the key (what comes down the chimney), the arch, the pool, the shade of the floor and of the roof. Never grey, never black: the shade has a colour of its own. */
const LIGHT=`uniform vec3 uSf[28];uniform float uT,uCall;
float night,dusk;void hour(){float c=uSf[12].x;dusk=c*2.*(1.-smoothstep(.54,.68,c));night=smoothstep(.54,.72,c);}
vec3 by(vec3 d,vec3 s,vec3 n){return mix(mix(d,s,dusk),n,night);}
vec3 dayIn(){return by(vec3(2.5,1.62,.86),vec3(3.0,1.05,.34),vec3(.13,.25,.55));}
vec3 shaftIn(){return by(vec3(3.3,2.80,2.0),vec3(3.3,2.25,1.02),vec3(.34,.62,1.10));}
vec3 poolIn(){return by(vec3(.03,.52,.55),vec3(.07,.34,.46),vec3(.02,.24,.42));}
vec3 shadeLow(){return by(vec3(.040,.120,.255),vec3(.105,.070,.235),vec3(.014,.048,.150));}
vec3 shadeHigh(){return by(vec3(.055,.060,.235),vec3(.150,.040,.190),vec3(.018,.028,.135));}
vec3 lampIn(){return vec3(2.1,.92,.26)*(.55+.45*night+.2*dusk)*(.93+.05*sin(uT*7.3)+.04*sin(uT*12.7+1.));}
/** A net of light, as water throws it on a roof. */
float web(vec2 p){p+=.35*sin(p.yx*1.3+uT*vec2(.5,.4));vec2 a=sin(p*1.9+uT*vec2(.55,-.4)),b=sin(mat2(.6,.8,-.8,.6)*p*2.6-uT*vec2(.35,.5));float l=abs(a.x+a.y+b.x*.8)*.5,m=abs(b.y+a.x-a.y*.8)*.5;return pow(1.-min(l,1.),4.)+.7*pow(1.-min(m,1.),4.);}
/** ... on phones: one web of it. */
float net(vec2 p){p+=.4*sin(p.yx*1.2+uT*vec2(.5,.4));vec2 a=sin(p*2.+uT*vec2(.5,-.4));float l=1.-min(abs(a.x+a.y+.7*sin(p.x*1.1-p.y*1.7-uT*.4))*.5,1.);l*=l;return 1.4*l*l;}
`;
const FALLBACK=()=>({value:Array.from({length:28},()=>({x:0,y:0,z:0}))});
/** uCall: seconds since somebody called (99 = nobody). */
export const clock=()=>({uT:{value:0},uCall:{value:99}});
export type Clock=ReturnType<typeof clock>;
const hourOf=()=>SEA_SURF.m?.SEA_SURF_UNIFORMS.uSf??FALLBACK();
const END='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
export function rockMaterial(T:typeof THREE,c:Clock,phone:boolean):THREE.ShaderMaterial{return new T.ShaderMaterial({name:'cave-rock',side:T.DoubleSide,uniforms:{...c,uSf:hourOf(),uRock:SAND_TILE,uComicMark:COMIC_GROUND_MARK},
 vertexShader:`attribute vec4 aK,aC,aL;varying vec3 vP,vN;varying vec4 vK,vC,vL;uniform float uT;void main(){vec3 p=position;float k=floor(aK.x+.5);if(k==2.)p+=aK.z*aK.z*.05*vec3(sin(uT*1.1+p.x*3.),.4*sin(uT*1.7+p.z*4.),cos(uT*.9+p.z*3.));
if(k==6.&&aC.a>0.){float w=aC.a*aC.a;p+=w*w*1.6*vec3(sin(uT*.55+aK.z*2.1)+.3*sin(uT*1.3+aK.z),0.,cos(uT*.47+aK.z*1.7));}
/* the boat lies on the water: up and down, and a little over to each side */if(k==7.){vec3 m=vec3(${f(BOAT.x)},-.43,${f(BOAT.z)}),d=p-m;float a=.030*sin(uT*.83),b=.022*sin(uT*.61+1.);d+=vec3(-d.y*b,d.x*b+d.z*a,-d.y*a);p=m+d+vec3(.03*sin(uT*.37),.022*sin(uT*.9+.6),.03*sin(uT*.31+2.));}
vP=p;vN=normal;vK=aK;vC=vec4(aC.rgb*aC.rgb,aC.a);vL=aL;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
 fragmentShader:`uniform sampler2D uRock;uniform float uComicMark;varying vec3 vP,vN;varying vec4 vK,vC,vL;
${LIGHT}
void main(){hour();float kind=floor(vK.x+.5),ao=vK.y,room=vK.w;vec3 n=normalize(vN);
if(kind==4.){float q=length((vP-vec3(-433.8,1.0,-212.))*vec3(.16,.34,.16));vec3 s=mix(poolIn()*.45,shadeLow()*.35,smoothstep(.0,1.,q));gl_FragColor=vec4(s,mix(.25,1.,uComicMark));${END}return;}
if(kind==9.){vec3 s=by(vec3(1.5,1.9,2.1),vec3(2.2,1.15,.60),vec3(.10,.20,.46));float q=distance(vP.xz,vec2(${f(CHIMNEY.x)},${f(CHIMNEY.z)}));gl_FragColor=vec4(s*(1.15-.18*q),1.);${END}return;}
if(!gl_FrontFacing&&(kind==2.||kind>5.5))n=-n;vec4 ra=texture2D(uRock,vec2((vP.x+vP.z)*.075,vP.y*.05)),rb=texture2D(uRock,vec2((vP.x-vP.z)*.21,vP.y*.13)+.37);
float lie=smoothstep(.45,.75,n.y);vec2 gq=vec2((vP.x+vP.z)*.61,vP.y*.55);if(lie>0.){ra=mix(ra,texture2D(uRock,mat2(.8,.6,-.6,.8)*vP.xz*.075),lie);rb=mix(rb,texture2D(uRock,vP.zx*.19+.37),lie);}if(lie>.5)gq=vP.xz*.58;
/* broad strokes of the brush: along the beds on a wall, every way on what lies */float br=texture2D(uRock,mix(vec2((vP.x*.8+vP.z*.6)*.035,vP.y*.085),vP.xz*.045,lie)+.61).a-.5,br2=rb.a-.5;
vec3 c;float wet=0.,w0=vP.y+.43,in_=dot(vP.xz-vec2(${f(MOUTH[0])},${f(MOUTH[2])}),vec2(.366,-.93)),deep=smoothstep(4.,15.,in_)*(1.-room),leaf=0.;
if(kind==2.){c=mix(${lin('#2f7a3c')},${lin('#a9d257')},.25+.75*vK.z);c*=.85+.4*rb.b;leaf=1.;}
else if(kind>5.5){c=vC.rgb*(.86+.5*(rb.a-.5)+.2*br);if(kind==8.){vec3 g=c*(ao>.7?2.6*(.93+.05*sin(uT*7.3)+.04*sin(uT*12.7+1.)):.35+.5*night+.25*max(0.,1.-distance(vP,${v3(LAMP)})));gl_FragColor=vec4(g,1.);${END}return;}}
else{vec3 a=vec3(.3);if(kind!=1.){${LAYERS('vP',f(PHASE),.5)}
a=c;/* inside, the stone is pale and cool, so that the light can colour it; its beds stay, its small lines go */float lu=dot(c,vec3(.3,.55,.15));a=mix(c,mix(vec3(lu),c,.38)*vec3(.98,1.0,1.10)*.55+vec3(.118,.120,.142),deep*.80);a=mix(a,mix(vec3(lu),a,.45)*.42+vec3(.190,.172,.180),room*.82);}c=a;
if(kind==1.){/* the floor: sand blown in from the beach in tongues, then smooth stone, dark and wet by the pool */float sand=1.-smoothstep(6.,17.,in_+5.*(ra.a-.5)+4.*(rb.b-.5)+7.*br);vec4 g=texture2D(uRock,vP.xz*.33);
 c=mix(${lin('#7d7480')},${lin('#a89f9c')},smoothstep(.15,.85,ra.a+.3*br))*(.92+.16*rb.a);{vec2 j=mat2(.8,.6,-.6,.8)*vP.xz*.34+.30*(ra.gb-.5)+.16*sin(vP.zx*1.1),i=floor(j),e=fract(j)-.5;float h=fract(sin(dot(i,vec2(41.3,17.9)))*913.7);vec2 d=.5-abs(e);float k=min(d.x,d.y)+.12*(rb.a-.5);c*=.90+.20*h;c*=1.-.26*(1.-smoothstep(.0,.04+fwidth(j.x),k+.03))*step(.35,h)*(1.-.0*lie);}
 float under=step(w0,-.02);c=mix(c,${lin('#dcb67f')}*(.88+.24*g.a),max(sand,room*.92)*(1.-under));if(under>.5)c=mix(${lin('#c9bb96')},${lin('#5d7f86')},smoothstep(.2,1.5,-w0))*(.85+.3*rb.a);wet=(1.-max(sand,room))*(1.-smoothstep(.12,.55,w0+.35*(ra.a-.5)))+room*(1.-smoothstep(.05,.35,w0+.2*(ra.a-.5)));}
else{wet=(1.-smoothstep(.1,1.0,w0+1.2*(ra.a-.5)))*.9+.35*smoothstep(.55,.75,rb.b)*(1.-room);
 if(kind==3.){/* old colour on the stone: rubbed off where the grain stands out, never a flat shape */float keep=smoothstep(.20,.42,.55*rb.a+.45*ra.b+.18*vK.y);c=mix(c,(vC.a>.5?vC.rgb:mix(${lin('#7c2413')},${lin('#b5491c')},vK.z))*(.75+.5*rb.b),keep*.93);}}
 /* green where the day reaches: thick on the block, thinner round it, under the chimney and by the arch */float gr=(kind==3.?0.:1.)*max(smoothstep(2.9,1.1,distance(vP.xz,vec2(${f(LAND[0])},${f(LAND[2])}))+1.3*(rb.b-.5))*(kind==1.?.75:1.),max(.75*smoothstep(4.6,1.5,distance(vP.xz,vec2(${f(CHIMNEY.x)},${f(CHIMNEY.z)}))+2.*br),.6*(1.-smoothstep(9.,20.,in_))*(kind==1.?0.:1.)))*smoothstep(kind==1.?.5:.12,.75,n.y+.5*br)*smoothstep(-.02,.16,w0);gr*=smoothstep(.25,.55,ra.a*.5+rb.b*.5+gr*.35);
 c=mix(c,mix(${lin('#3d7f3a')},${lin('#86b43c')},clamp(.45+1.1*br2+.5*n.y-.2,0.,1.)),gr*.9*(1.-room));leaf=max(leaf,.5*gr);wet*=1.-gr;}
c*=1.-.35*wet;vec3 V=normalize(cameraPosition-vP),l;
vec3 A=${v3(MOUTH)}-vP,Q=${v3(POOL)}+vec3(0.,.25,0.)-vP;float da=length(A),dq=length(Q);A/=da;Q/=dq;
vec3 gold=dayIn(),teal=poolIn(),key=shaftIn();
if(room<.5){/* the arch is a wide window, not a lamp: soft on what faces it, and it reaches far along its own way */float way=max(dot(-A,normalize(vec3(.366,-.10,-.93))),0.),ga=clamp(dot(n,A)*.62+.38,0.,1.);float near=1.-smoothstep(-1.5,4.5,in_);/* the rim itself lies in shade, its floor in the sun: like the cliff and the sand outside */
 l=gold*mix(vec3(1.),vec3(.86,1.08,1.45)*(kind==1.?1.05:.55),near)*ga*(.25+.75*way*way)*1.35/(1.+da*da/34.)*vL.y;
 /* close behind the broken edge everything stands in what the beach throws back: also a face that looks the other way */l+=gold*vec3(.13,.125,.13)*(1.-smoothstep(2.5,11.,in_))*(.6+.4*vL.y);
 /* the day that stands in the small window beside the way in */if(kind==0.)l+=gold*vec3(.60,.74,1.05)*max(vK.z,0.);
 /* the shade: blue below, violet above, and lighter under the chimney where the sky itself looks in */vec3 sh=mix(shadeLow(),shadeHigh(),smoothstep(0.,7.,w0)*(1.-.4*n.y));sh*=(1.+(kind==1.?.18:.5)*br)*(1.-.35*smoothstep(5.,11.,w0));l+=sh*(.70+.30*n.y);
 float u=distance(vP.xz,vec2(${f(CHIMNEY.x)},${f(CHIMNEY.z)}));l+=by(vec3(.50,.80,1.05),vec3(.85,.52,.55),vec3(.06,.13,.30))*(.55*exp(-u*u*.05)*(.45+.55*max(n.y,0.))+1.5*exp(-u*u*.16)*smoothstep(8.5,14.,w0));
 /* the sun itself: one patch with a drawn edge, leaves and roots cut out of it; and what it throws back on everything round it */vec3 o=vP-${v3(LAND)},S=${v3(UPON)};float ax=length(cross(o,S))+.55*(rb.b-.5)+.35*sin(vP.x*2.3+sin(vP.z*3.1+uT*.35))*.35,hit=(1.-smoothstep(${f(SUN.r-.25)},${f(SUN.r+.05)},ax))*(1.-.75*smoothstep(.12,.30,sin(vP.x*3.1+1.+.5*sin(uT*.5))*sin(vP.z*2.7+.3*uT*.3)-.35*br-.28));
 l+=key*hit*(.10+.50*max(dot(n,S),0.)+.12*leaf)*mix(vec3(1.),vec3(1.02,.82,.95),leaf);
 {vec3 B=${v3(LAND)}+vec3(-.4,1.3,.5)-vP;float d=length(B);l+=key*vec3(.52,.36,.20)*clamp(dot(n,B/d)*.65+.35,0.,1.)*1.7/(1.+d*d*d/16.)*vL.x;}
 /* the pool: blue-green from below, moving */float gp=clamp(dot(n,Q)*.65+.35,0.,1.),up=smoothstep(.15,1.6,w0)*(1.-smoothstep(9.,19.,dq))*max(dot(n,Q)*.75+.25,0.)*vL.z;l+=(teal*vec3(1.35,1.5,1.7)+key*vec3(.02,.07,.07))*gp*1.75/(1.+dq*dq*dq/260.)*(.25+.75*vL.z);
 if(up>0.)l+=(teal*1.25+key*vec3(.06,.10,.08))*${phone?'net(vP.xz*.55+vP.y*.32)':'web(vP.xz*.55+vP.y*.32)'}*up*.50*smoothstep(13.,3.5,dq);
 /* the lantern: a small warm room in the dark */{vec3 B=${v3(LAMP)}-vP;float d=length(B);if(d<9.)l+=lampIn()*clamp(dot(n,B/d)*.7+.35,0.,1.)*1.1/(.25+d*d*.55)*smoothstep(9.,5.,d)*vL.w;}
 /* as laid on with a brush: the light in a few steps, their edges soft and uneven */float lu=max(dot(l,vec3(.3,.5,.2)),.004),g=log2(lu)*1.15+(kind==1.?.22:.42)*br+.2*br2,q=floor(g)+smoothstep(.28,.72,fract(g));l*=exp2((q-g)/1.15*.55*deep);
}else{/* the Dressing Room: its water shines from the north, a little warm day falls on the drawings */vec3 W=${v3(BATH)}-vP;float d=length(W);W/=d;l=teal*.58*clamp(dot(n,W)*.6+.4,0.,1.)/(1.+d*d/18.);/* and the sand throws the lamp's gold back up */l+=vec3(.20,.105,.055)*(.55-.45*n.y)*smoothstep(4.5,.5,w0);/* the lit shell at the end of the bench: gold near it, rose further off, violet where it does not reach */vec3 S=${v3([ROOM_LAMP[0],ROOM_LAMP[1]-.43+.12,ROOM_LAMP[2]])}+vec3(-.18,.05,-.12)-vP;float s=length(S);S/=s;l+=mix(vec3(2.7,1.28,.46),vec3(2.1,.62,.34),smoothstep(1.2,5.5,s))*(.94+.04*sin(uT*5.3)+.03*sin(uT*9.1+1.))*clamp(dot(n,S)*.72+.34,0.,1.)*1.9/(.55+s*s*.30);l+=mix(mix(vec3(.10,.085,.17),vec3(.085,.045,.15),smoothstep(.8,4.5,w0)),vec3(.05,.040,.13),.6*night)*(1.+1.2*br);{float lu=max(dot(l,vec3(.3,.5,.2)),.004),g=log2(lu)*1.15+.5*br+.2*br2,q=floor(g)+smoothstep(.28,.72,fract(g));l*=exp2((q-g)/1.15*.5);}
 l+=teal*${phone?'net':'web'}(vP.xz*.8+vP.y*.5)*.55*(1.-smoothstep(2.,7.,d));}
c*=l*(.26+.74*ao);if(vP.y<-.43){c*=mix(vec3(1.),vec3(.45,1.05,1.05),clamp(-w0*.8,0.,1.));/* the pool's bottom goes into its blue with the depth, so that no edge of the shelf is drawn */if(room<.5)c=mix(c,teal*vec3(.55,.42,.62),1.-exp(-1.5*max(-w0-.05,0.)));}{/* what lies in the shade takes the shade's own colour: blue below, violet above, never grey */float lu=dot(c,vec3(.25,.6,.15));vec3 sh=mix(shadeLow(),shadeHigh(),smoothstep(1.,8.,w0));sh/=dot(sh,vec3(.25,.6,.15));c=mix(c,sh*lu,.62*deep*(1.-smoothstep(.03,.17,lu))*(1.-leaf));c=max(vec3(0.),mix(vec3(lu),c,1.28));}/* the island's tone curve takes colour out of what is half lit */
/* a thin shine on wet stone, of the arch and of the water */vec3 R=reflect(-V,n);c+=wet*(1.-leaf)*(gold*pow(max(dot(R,A),0.),26.)*.22*step(room,.5)*vL.y+teal*pow(max(dot(R,Q),0.),12.)*.22);
/* the voice runs along the walls as a thin ring of light (echo.ts) */if(uCall<2.6){float r=distance(vP,${v3(POOL)})-uCall*13.;c+=vec3(.05,.34,.32)*exp(-r*r*.5)*(1.-uCall/2.6);}
gl_FragColor=vec4(c,kind>4.5||kind==2.?1.:mix(.25,1.,uComicMark));${END}}`});}
/** The water of the pool and of the Dressing Room, seen from above: as deep and as blue-green as it is under it, the spot of the shaft, rings where it drips. */
export function poolMaterial(T:typeof THREE,c:Clock,at:readonly number[],r:number,room:boolean,phone=false):THREE.ShaderMaterial{return new T.ShaderMaterial({name:'cave-pool',transparent:true,depthWrite:false,uniforms:{...c,uSf:hourOf(),uAt:{value:new T.Vector4(at[0],at[2],r,room?1:0)}},
 vertexShader:'varying vec3 vP;varying vec2 vU;void main(){vP=position;vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 vP;varying vec2 vU;uniform vec4 uAt;
${LIGHT}
void main(){hour();vec2 p=vP.xz,o=p-uAt.xy;float rr=vU.x,low=vU.y*smoothstep(.55,.85,rr);vec3 V=normalize(cameraPosition-vP);
vec2 s=.030*vec2(cos(p.x*2.1+uT*.9)+cos(p.x*1.3+p.y*1.9-uT*.7),cos(p.y*2.4-uT*.8)+cos(p.y*1.1-p.x*2.2+uT*.6));
${room?'':DRIPS.map(([x,z,h,e,a])=>`{float t=fract(uT/${f(e)}+${f(a)})*${f(e)}-${f(Math.sqrt(2*(h+.43)/9.8))};vec2 d=p-vec2(${f(x)},${f(z)});float l=length(d)+.001,k=l-t*.95;if(t>0.)s+=d/l*.30*sin(k*16.)*exp(-k*k*9.)*exp(-t*1.1);}`).join('\n')}
if(uCall<3.){float k=length(o)-uCall*5.;s+=o/(length(o)+.01)*.25*sin(k*9.)*exp(-k*k*2.)*(1.-uCall/3.);}
vec3 n=normalize(vec3(-s.x,1.,-s.y)),teal=poolIn(),key=shaftIn();float deep=uAt.w>.5?smoothstep(.9,-.9,o.y/uAt.z):(1.-smoothstep(.45,1.,rr))*(1.-.6*low);
/* clear turquoise at the edge, a deep blue in the middle; and from below, toward the way on, a light that is not the day's */vec2 q=p-V.xz/max(V.y,.25)*.9*deep+s*3.;float w=${phone?'net(q*.9)':'web(q*.9)'};
vec3 c=mix(by(vec3(.10,.62,.56),vec3(.16,.44,.48),vec3(.03,.24,.36)),by(vec3(.012,.20,.33),vec3(.045,.13,.30),vec3(.008,.07,.20)),deep);c*=.78+.42*w*(1.-.6*deep);
if(uAt.w<.5){vec2 g=(q-vec2(${f(P0.x+2.5)},${f(P0.z+3.1)}))*vec2(.42,.30);g=mat2(.85,.53,-.53,.85)*g;c+=vec3(.05,.72,.62)*(.75+.5*night)*exp(-dot(g,g)*1.5)*(.62+.25*w+.10*sin(uT*.5));
 /* the shaft stands in the water upside down: how near the mirrored look passes by it */vec3 R=reflect(-V,normalize(n*vec3(.55,1.,.55))),S=${v3(UPON)},K=cross(R,S);float d=abs(dot(vP-${v3(LAND)},K))/max(length(K),.05),a=dot(vP-${v3(LAND)},R),bb=dot(R,S);c+=key*vec3(.20,.24,.20)*exp(-d*d*1.5)*step(0.,dot(${v3(LAND)}-vP,vec3(R.x,0.,R.z))+2.)*(1.-.5*night)*.66;
 /* and where it meets the water it is milk */float h=length(cross(vP-${v3(LAND)},S));c+=key*vec3(.10,.22,.18)*(1.-smoothstep(1.2,2.5,h+.4*w-.2));}
float fr=.02+.98*pow(1.-max(dot(n,V),0.),5.);vec3 R=reflect(-V,n),A=normalize(${v3(MOUTH)}-vP);vec3 dark=shadeHigh()*.55+teal*.10;c=mix(c,mix(dark,dayIn()*.62,smoothstep(.78,.97,dot(R,A))*(1.-uAt.w)),fr*.9);
c+=dayIn()*pow(max(dot(R,A),0.),90.)*.5*(1.-uAt.w);
/* a thin bright line that breathes along the rim, never the same width */float e=rr+.010*sin(atan(o.y,o.x)*13.+uT*.7)+.008*sin(atan(o.y,o.x)*29.-uT*.5),rim=smoothstep(.972,.990,e)*(1.-uAt.w);c=mix(c,teal*1.1+by(vec3(.42,.55,.50),vec3(.60,.42,.36),vec3(.10,.18,.26)),rim*.6);
/* toward the edge the water gets thin: the bottom is seen sloping down into it, furthest over the shelf */float thin=(1.-uAt.w)*smoothstep(.80-.28*low,1.,rr)*(1.-fr);gl_FragColor=vec4(c,mix(mix(.72,.42,low),.97,max(deep,fr))*(1.-.35*rim)*(1.-.62*thin));${END}}`});}
/** The shaft of day from the chimney down to the water: one cone, its edges soft, dust moving in it. */
export function shaftMaterial(T:typeof THREE,c:Clock):THREE.ShaderMaterial{return new T.ShaderMaterial({name:'cave-shaft',transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,uniforms:{...c,uSf:hourOf()},
 vertexShader:'varying vec3 vP,vN;varying vec2 vU;void main(){vP=position;vN=normal;vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 vP,vN;varying vec2 vU;
${LIGHT}
void main(){hour();vec3 V=normalize(cameraPosition-vP);float e=abs(dot(normalize(vN),V)),a=vU.x*6.2832,s=.70+.30*sin(a*3.+.7*sin(uT*.13)+vU.y*1.2)*sin(a*5.-uT*.11),h=smoothstep(0.,.16,vU.y)*mix(1.,.42,vU.y)*(1.-.85*smoothstep(.84,1.,vU.y));gl_FragColor=vec4(shaftIn()*by(vec3(.95,1.,.90),vec3(.72,1.05,.85),vec3(2.2,2.3,2.2))*e*e*s*h*.0105,0.);${END}}`});}
/** Points: 0 a drop that falls, 1 dust in the shaft, 2 a spot of glowing moss (our own fancy; it wakes when somebody calls). aA = kind, its own number, size (m), speed. */
export function sparkMaterial(T:typeof THREE,c:Clock):THREE.ShaderMaterial{return new T.ShaderMaterial({name:'cave-sparks',transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,uniforms:{...c,uSf:hourOf(),uHigh:{value:800}},
 vertexShader:`attribute vec4 aA;uniform float uHigh;varying vec4 vC;${LIGHT}
void main(){hour();vec3 p=position;float s=aA.z;if(aA.x<.5){float t=fract(uT/aA.w+aA.y)*aA.w,g=sqrt(2.*(p.y+.43)/9.8);p.y-=4.9*t*t;vC=vec4(.55,.80,.80,.85)*step(t,g)*(1.-.5*night);}
else if(aA.x<1.5){float k=aA.y*6.28;p+=.35*vec3(sin(uT*.17+k*3.),sin(uT*.11+k*5.),cos(uT*.14+k*2.));vC=vec4(shaftIn()*.34*(.5+.5*sin(uT*.6+k*7.)),0.);}
else{float d=distance(p,${v3(POOL)})-uCall*13.,b=uCall<3.?exp(-d*d*.16):0.;vC=vec4(mix(vec3(.10,.62,.50),vec3(.45,.95,.55),step(.6,aA.y))*(.16+.22*(.5+.5*sin(uT*.8+aA.y*40.))*(1.+2.2*night)+.9*night+1.9*b),0.);s*=1.+.6*b+.7*night;}
gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(s*uHigh*projectionMatrix[1][1]*.5/gl_Position.w,0.,26.);}`,
 fragmentShader:`varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.,a=smoothstep(1.,.15,d);if(a*(vC.r+vC.g)<.004)discard;gl_FragColor=vC*a*a;${END}}`});}
