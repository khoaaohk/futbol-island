// WAVES THAT BREAK ON THE WEST CLIFFS (owner, Dec 30 2026: "we also need to add waves crashing on these cliffs and foam too"). Its own lazy chunk: look.ts asks for it when the eye comes near the rock.
// The sea's own wave (islandSea.ts uSeaA, seaLag, the shore map) is what arrives: each place of the foot line knows when the line reaches its stone. A hash of the wave and the place says whether it breaks there and how hard.
// TWO draws: `water` (ONE net per hit, one skin from the stone out to sea: the swell that rolls in, then the heap of white water that is thrown out from the stone and falls back in front of it, then the foam that runs out and opens)
// and `spray` (cards on and in the heap: soft lumps, a crown of drops, a ring where a drop falls back). The heap has a front, a top and a back: every row of the net flies its own way, the inner ones up, the outer ones out (`fly`); the
// cards fly the same sums. It breaks ALONG the rock: `sweep` seconds from one end to the other, the way the wave itself comes in. The wet stone, the streams on it and the froth line are the rock's own (look.ts), out of one small
// picture of the coast (WET). Everything is written once, when it is born, and lives by the clock in the program.
import * as T from 'three';
import {ROLL,WAVES,ISLAND_SEA_UNIFORMS} from '../../graphics/islandSea';
import {SEA_SURF} from '../../graphics/seaSurf';
import {WATER_UNIFORMS} from '../../graphics/waterSurface';
import {comicKeepTargetAlpha} from '../../graphics/comicLook';
import {budgetPhone} from '../../graphics/detailBudget';
import {onNewLand,type FootPoint} from './index';
import {SEAT} from './patch';
import {WET} from './look';
/** Nets at once and cards: desktop, phone, a phone that is warm. */
export const POOL:readonly (readonly [number,number])[]=[[14,520],[11,380],[7,200]];
/** m from the eye: spray; the water stands here; so long before the stone the swell is seen (s); the longest life of a net after it; metres of water in front of the stone. */
export const REACH=80,/** the foam on the water alone */FAR=130,SEA=-.43,LEAD=3.4,LAST=7.6,OUT=9;
/** Columns, rows of a net: 198 faces. */
export const NET=[11,9] as const;
const G=9.8,/** the heap comes down a little slower than a stone would: it is full of air */AIR=7.4,STEP=3,clamp=(v:number,a=0,b=1)=>v<a?a:v>b?b:v;
/** 0..1, always the same for a wave and a place. */
export const dice=(w:number,s:number,n:number)=>{const v=Math.sin(w*127.1+s*311.7+n*74.7)*43758.5453;return v-Math.floor(v);};
/** The height (m) a hit of this strength throws its water. */
export const throwOf=(k:number)=>.6+2.3*Math.pow(k,1.4);
/** How hard wave `w` (its own number, its size) breaks at place `s`: 0 = it only runs up. Small slaps nearly always somewhere, a strong one now and then; two neighbours are strong together. */
export function hard(w:number,size:number,s:number,open:number){const calm=dice(w,0,3);if(dice(w,s,1)>(calm<.12?.35:.68))return 0;const big=dice(w,s>>1,2),r=dice(w,s,8);return clamp(open*(.5+.5*clamp((size-.35)/.8))*(big<.24?.72+.36*r:.38+.36*r),.12,1.08);}
export type Place={/** foot points: middle */x:number;z:number;nx:number;nz:number;/** five of them: x, z, outwards (shorter where other rock or a corner is near) */line:Float32Array;/** 1 on the open sea, more at a corner, little in the channel */open:number;/** the sea's own time (uSeaA.x) at which the line of a wave is at the stone */at:number};
/** The places where it can break: every third foot point that has rock two points to each side. */
export function places(P:readonly FootPoint[],wave:Float32Array):Place[]{const out:Place[]=[];for(let i=2;i<P.length-2;i+=STEP){const p=P[i],five=[P[i-2],P[i-1],p,P[i+1],P[i+2]];if(five.some((q,j)=>q.body!==p.body||q.lies==='beach'||!q.depth||j>0&&q.along-five[j-1].along>4))continue;
 const far=five.map(q=>{let r=OUT;for(let s=1.5;s<=OUT;s+=.75)if(onNewLand(q.x+q.nx*s,q.z+q.nz*s)){r=s-.9;break;}return r;});if(far[2]<2||wave[i]>5)continue;
 for(let j=1;j<5;j++){const a=five[j-1],b=five[j],tx=b.x-a.x,tz=b.z-a.z,g=Math.hypot(tx,tz)||1,c=((b.nx-a.nx)*tx+(b.nz-a.nz)*tz)/g;if(c<0){const m=.7*g/-c;far[j]=Math.min(far[j],m);far[j-1]=Math.min(far[j-1],m);}}
 const line=new Float32Array(20);five.forEach((q,j)=>line.set([q.x,q.z,q.nx*far[j]/OUT,q.nz*far[j]/OUT],j*4));
 const turn=(five[4].nx-five[0].nx)*(five[4].x-five[0].x)+(five[4].nz-five[0].nz)*(five[4].z-five[0].z);
 out.push({x:p.x,z:p.z,nx:p.nx,nz:p.nz,line,open:p.lies==='sea'?clamp(.86+.035*turn,.6,1.12):p.lies==='channel'?.5:.42,at:wave[i]});}return out;}

const HEAD=/* glsl */`uniform vec3 uSf[28];uniform float uNow;uniform sampler2D uSeaFoam;
${''/* the island's froth: white by day, rose under a low sun, blue at night (seaTone.ts); the side to the light and the side that has the sea in it */}vec3 tone(float l,vec3 p){vec3 c=mix(mix(uSf[18],uSf[2],.22),uSf[7],l);return mix(c,uSf[13],(1.-exp(-distance(cameraPosition,p)*uSf[12].y))*.5);}`;
/** The height of the water s metres off the stone, t seconds after the wave got there: a swell comes in, steeper in front, lifts against the stone and goes out again, lower. */
const HIGH=/* glsl */`float up(float a,float b,float t){return smoothstep(a,a+(b-a)*.4,t)*(1.-smoothstep(a+(b-a)*.4,b,t));}
float high(float s,float t,float k){float c=max(-t,0.);c*=${ROLL.toFixed(2)}+.22*c;float x=s-c;${''/* far out a broad rise, steeper and higher the nearer it comes */}
 return (.14+.44*k)*(1.-.25*smoothstep(2.,8.,c))*(.5+.5*smoothstep(0.,2.2,c))*smoothstep(-1.6-.8*step(.36,k)-step(.6,k),-.6-.5*step(.36,k)-1.1*step(.6,k),t)*(1.-smoothstep(0.,.8,t))*exp(-x*x/(x<0.?.6+.4*c:2.2+.45*c))+k*(.24*exp(-s*s/3.)*up(-.5,1.5,t)+.20*exp(-pow(s-.9-1.2*t,2.)/.8)*up(.6,4.2,t));}`;
/** The heap, for the program and for the cards alike. e = -1..1 along the front, a = 0 at the stone .. 1 the front: how high this place throws (share), how it goes up and out (shares of the speed). */
const lump=(e:number,a:number,n:number)=>.84+.14*Math.sin(e*4.3+n*31)+.10*Math.sin(e*9.7+a*5+n*57),rise=(a:number)=>.60+.40*Math.sin(3.1416*Math.min(1,a*1.5))-.42*a*a,away=(a:number)=>.07+.40*a;
const broad=(k:number)=>.62+.36*Math.min(k,1);
const WATER_V=/* glsl */`attribute vec4 l0,l1,l2,l3,l4,iA;varying vec4 vQ,vK,vH;varying vec3 vP,vNo;varying vec2 vN;uniform float uNow;float k,t,num,V0,top;
${HIGH}
${''/* one point of the skin: metres off the stone, metres over the sea, how much of it is thrown water. iA: when it is at the stone, how hard, own number, the sweep */}
float late(float u){return .5*abs(iA.w)+.5*iA.w*u;}
${''/* the ends of a swell hang back: its line is a bow, never a ruler */}float bow(float f,float u){float e=u*u;return f-.7*e*e*smoothstep(0.,-1.2,f);}
vec3 skin(float u,float v){top=.1;float f=t-late(u),e=smoothstep(0.,.75,max(1.-u*u,0.)),s=-.35+${(OUT+.35).toFixed(2)}*pow(v,1.35),h=max(high(max(s,0.),bow(f,u),k),0.)*pow(max(1.-u*u,0.),1.3)*(1.-smoothstep(${(OUT-2).toFixed(1)},${OUT.toFixed(1)},s));if(v>.7||f<=0.)return vec3(s,h,0.);
 float a=min(v*1.5,1.),V=V0*sqrt(e)*(.62+.10*sin(u*4.3+num*31.)),vy=V*(.60+.40*sin(3.1416*min(1.,a*1.5))-.42*a*a),land=vy*${(2/AIR).toFixed(4)},w=smoothstep(0.,.14,f)*(1.-smoothstep(land,land+.6,f)),g=min(f,land),m=min(f,V*${(1.86/AIR).toFixed(3)});top=max(V*.94*m-${(AIR/2).toFixed(1)}*m*m,.1);${''/* the highest this column stands now */}
 return vec3(mix(s,.22+V0*(.07+.40*a)*g,w),h*(1.-.6*w)+max(vy*g-${(AIR/2).toFixed(1)}*g*g,0.),w);}
void main(){float u=position.x,v=position.y;t=uNow-iA.x;k=iA.y;num=iA.z;V0=sqrt(${(2*AIR).toFixed(1)}*(.6+2.3*pow(k,1.4)));float w=.62+.36*min(k,1.),q=(u*w*.5+.5)*4.,j=floor(min(q,3.99));vec4 a=j<1.?l0:j<2.?l1:j<3.?l2:l3,b=j<1.?l1:j<2.?l2:j<3.?l3:l4,f=mix(a,b,q-j);vec2 n=f.zw,al=normalize(b.xy-a.xy);
 vec3 c=skin(u,v);float now=top;vec3 du=skin(u+.05,v)-c,dv=skin(u,v+.03)-c;float W=w*.05*2.*length(b.xy-a.xy);${''/* the skin's own slope, from its neighbours */}vec3 N=normalize(cross(vec3(W,du.x,du.y),vec3(0.,dv.x,dv.y))+vec3(0.,0.,1e-4));vec2 no=normalize(n+1e-5);vNo=vec3(al.x*N.x+no.x*N.y,N.z,al.y*N.x+no.y*N.y);
 vP=vec3(f.x+n.x*c.x,${(SEA+.03).toFixed(2)}+c.y,f.y+n.y*c.x);vQ=vec4(u,c.x,c.y,c.z);vK=vec4(k,num,bow(t-late(u),u),1.-u*u);vH=vec4(q*length(b.xy-a.xy),min(v*1.5,1.),V0*V0*${(.5/AIR).toFixed(4)},now);vN=n;
 gl_Position=t<${(-LEAD).toFixed(1)}||t>${LAST.toFixed(1)}+abs(iA.w)||k<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const WATER_F=HEAD+/* glsl */`varying vec4 vQ,vK,vH;varying vec3 vP,vNo;varying vec2 vN;
void main(){float k=vK.x,t=vK.z,side=vK.w,s=vQ.y,h=vQ.z;vec2 nn=normalize(vN+1e-5);vec3 V=normalize(cameraPosition-vP),N=normalize(vNo);vec4 st=texture2D(uSeaFoam,vP.xz*.07+vK.y);
 ${''/* on the water: what floats goes out with the backwash, is drawn long and opens */}float go=2.2*(1.-exp(-max(t,0.)*.40));vec2 at=vP.xz-nn*go-vec2(-nn.y,nn.x)*.20*max(t,0.)+.35*(st.gb-.5);vec4 f=texture2D(uSeaFoam,at*.3125),f2=texture2D(uSeaFoam,vec2(at.y,-at.x)*.23+.37);
 float sun=dot(N,uSf[11]),steep=clamp((1.-N.y)*2.6,0.,1.),flat1=1.-vQ.w;
 ${''/* the sea's own colour, a little deeper on the side that looks at the rock, a little lighter on the lip */}vec3 c=mix(uSf[21],uSf[2],.45);float c0=max(-t,0.);c0*=${ROLL.toFixed(2)}+.22*c0;float lip=exp(-(s-c0)*(s-c0)*1.6)*smoothstep(-3.,-1.4,t)*(1.-smoothstep(0.,.5,t));c=mix(c,uSf[1],.40*steep*smoothstep(.15,-.5,dot(nn,N.xz))+.62*steep);c=mix(c,uSf[17],.50*lip*smoothstep(.06,.30,h));c*=(.90+.20*f.g)*(1.-.28*steep);c=mix(c,uSf[19],pow(1.-clamp(dot(N,V),0.,1.),3.)*.12);
 float body=clamp(steep*.7+h*2.2,0.,.95)*smoothstep(.01,.20,h)*smoothstep(0.,.55,side)*flat1;
 ${''/* raised against the stone it stood there as a pane of glass: there it is thin, and torn */}body*=1.-smoothstep(.04,.22,h)*(1.-smoothstep(.1,1.5,s+1.1*(f.g-.5)+.8*(f2.r-.5)));
 ${''/* the lace: a thread on the swell's lip before it is there, closed froth where the heap falls, then a field that widens, opens, tears and is gone */}
 float old=1.-exp(-max(t-.7,0.)*.55),grow=(.4+(2.+4.2*k)*(1.-exp(-max(t,0.)*.55)))*pow(max(side,0.),.75)*(.75+.8*st.g),edge=smoothstep(grow+.7,grow*.4-.9,s+2.2*(st.r-.5)+1.1*(f2.g-.5)),
 life=t<0.?(.55+.35*k)*smoothstep(-2.0,-.4,t)*exp(-pow(s-c0-.1,2.)*2.4)*(.35+1.2*st.r):edge*mix(.92,.34,old)*smoothstep(0.,.15,t);
 life*=smoothstep(.08,.85,side+.8*(st.b-.5)+.4*(f2.g-.5))*(.70+.40*min(k*1.6,1.))*(1.-smoothstep(1.2+3.6*k,2.+5.4*k,t));life=clamp(life*(1.+.30*smoothstep(45.,100.,distance(cameraPosition,vP))),0.,1.);${''/* from afar lace is nothing: there it stays closed */}
 float foam=smoothstep(1.-life,1.25-life,f.r*.80+.20*f2.r)*smoothstep(.02,.2,life),lit=smoothstep(.05,.85,.55*f.b+.35*f2.b+.4*max(sun,0.)+.35*(f.g-.5));
 c=mix(c,tone(lit,vP),foam);foam*=1.-.8*vQ.w*smoothstep(.12,.5,h);float a=max(body,foam*.95)*(1.-smoothstep(${(OUT-1.6).toFixed(1)},${(OUT-.1).toFixed(1)},s));
 ${''/* the heap: green water low down and behind, froth over it, white where it is high and turned to the light; it opens from its crown as it falls. Its froth lies on the skin and flies with it */}
 if(vQ.w>0.){vec4 g=texture2D(uSeaFoam,vec2(vH.x*.21,(s+h)*.21-.42*t)+vK.y),g2=texture2D(uSeaFoam,vec2(vH.x*.47+.3,(s+h)*.45-.55*t)+vK.y*3.);float d=.6*g.r+.4*g2.r,hi=clamp(h/vH.z,0.,1.),back=dot(N,V)<0.?1.:0.,l=.5+.5*sun*(1.-2.*back);
  float w=.34*l+.42*hi+.60*(g.b-.5)+.40*(g2.b-.5)-.28*back;vec3 deep=mix(uSf[1],uSf[2],.45),m=mix(deep,tone(0.,vP),smoothstep(.10,.34,w));m=mix(m,tone(1.,vP),smoothstep(.50,.66,w));
  float open=clamp(t/(.55+.42*sqrt(vH.z)),0.,2.),hold=1.18-.55*open*open-.35*(1.-smoothstep(0.,.5,side)),on=smoothstep(1.-hold,1.2-hold,d),glass=.30*(1.-smoothstep(.5,1.2,open))*(1.-smoothstep(.15,.60,h/vH.w));m=mix(mix(deep,uSf[17],.5*l),m,on);
  float b=max(on*.92,glass)*smoothstep(.03,.42,h+.5*(d-.5))*(1.-smoothstep(.15,.80,h/vH.w+.9*(d-.5)))*smoothstep(.15,.9,s)*smoothstep(0.,.25,side)*vQ.w;c=mix(c,m,b/max(b+a*(1.-b),.001));a=b+a*(1.-b);${''/* its highest edge is torn, never a drawn line */}a*=1.-vQ.w*smoothstep(.12,.72,h/vH.w+.8*(d-.5))*smoothstep(.1,.3,h);}
 if(a<.004)discard;gl_FragColor=vec4(c,a);
 #include <colorspace_fragment>
}`;
const SPRAY_V=/* glsl */`attribute vec4 sA,sB;attribute vec3 sC;uniform float uNow;varying vec2 vQ;varying vec4 vK;varying vec3 vP;
${''/* sA: where, when. sB: how fast (m/s), how long. sC: half size (m), 0 a drop 1 a lump of white water, own number */}
void main(){float t=uNow-sA.w,k=sC.y,s=sC.x,n=sC.z,u=t/sB.w,a=1.;vec3 p=sA.xyz,v=sB.xyz;vQ=position.xy;gl_Position=vec4(2.,2.,2.,1.);vK=vec4(0.);vP=p;if(t<0.||u>=1.||s<=0.)return;
 if(k<.5){float h=p.y-(${SEA.toFixed(2)}),land=(v.y+sqrt(max(0.,v.y*v.y+${(2*G).toFixed(1)}*h)))/${G.toFixed(1)};
  if(t>land){float w=(t-land)/.6;if(w>=1.||n<.55)return;p+=v*land;p.y=${(SEA+.04).toFixed(2)};s=(.05+.26*w)*(.7+s*8.);p.xz+=position.xy*s;vK=vec4(2.,(1.-w)*.7,w,n);vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);return;}
  p+=v*t;p.y-=${(G/2).toFixed(1)}*t*t;v.y-=${G.toFixed(1)}*t;s*=1.-.45*t/max(land,.05);a=smoothstep(0.,.04,t);}
 else{p+=v*t;p.y=max(p.y-${(AIR/2).toFixed(1)}*t*t,${(SEA-.12).toFixed(2)});s*=.55+.70*(1.-exp(-t*4.))+.45*u;${''/* they widen and melt into each other as they come down */}s*=1.+.7*smoothstep(25.,80.,distance(p,cameraPosition));a=smoothstep(0.,.10,t);}
 vec3 e=p-cameraPosition;float L=max(length(e),.01);e/=L;vec3 X=normalize(cross(e,vec3(0.,1.,0.))+vec3(1e-4,0.,0.)),Y=cross(X,e);
 if(k<.5){vec3 d=v-e*dot(v,e);float l=length(d);if(l>.05){Y=d/l;X=cross(Y,e);}s=max(s,L*.0011);p+=(X*position.x+Y*position.y*(1.+min(1.9,l*.16)))*s;}else p+=(X*position.x+Y*position.y)*s;
 a*=smoothstep(.6,2.,L);vK=vec4(k,a,u,n);vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);${''/* a lump is round: its card, flat to the eye, was cut off where it touched the stone. It is tested as the near side of the ball */}if(k>.5){vec4 q=projectionMatrix*viewMatrix*vec4(p-e*min(s*1.3,L*.5),1.);gl_Position.z=q.z/q.w*gl_Position.w;}}`;
const SPRAY_F=HEAD+/* glsl */`varying vec2 vQ;varying vec4 vK;varying vec3 vP;
${''/* a cloud of round lumps in a card, as the sailfish's splash has them (lib/under/leapFx.ts, branch sailfish-splash) */}vec3 lumps(vec2 q,float n,float left){vec3 o=vec3(0.,0.,-1.);for(int i=0;i<5;i++){float a=float(i)*2.4+n*37.,b=fract(n*17.3+float(i)*.618);vec2 c=vec2(cos(a),sin(a))*(i==0?0.:.20+.30*fract(n*9.1+float(i)*.37));float R=(i==0?.44:.20+.22*b)*left,d=R-length(q-c);if(d>o.z)o=vec3((q-c)/max(R,.01),d);}return o;}
void main(){float k=vK.x,a=vK.y,r=length(vQ),l;if(r>1.)discard;
 if(k>1.5){a*=smoothstep(.60,.76,r)*(1.-smoothstep(.88,1.,r));l=.6;}
 else if(k<.5){vec2 q=vQ;float d=sqrt(max(0.,1.-q.y*q.y))*mix(.30,.92,smoothstep(-1.,.45,q.y))-abs(q.x),e=max(fwidth(q.x),.01);a*=smoothstep(0.,e*1.6,d)*.96;l=smoothstep(-.45,.25,q.x*.45+q.y*.25+d*.5);}
 else{vec4 g=texture2D(uSeaFoam,vQ*.21+vK.w*7.),g2=texture2D(uSeaFoam,vQ*.09+vK.w*3.);vec3 b=lumps(vQ*1.04+.34*(g.gb-.5)+.42*(g2.gb-.5),vK.w,1.);${''/* torn, not balls */}b.z-=mix(.04,.20,vK.z)*smoothstep(.15,.65,g.r);a*=1.-smoothstep(.48,1.,vK.z);a*=smoothstep(0.,.14+.16*vK.z,b.z)*.9*smoothstep(${(SEA-.02).toFixed(2)},${(SEA+.35).toFixed(2)},vP.y);
  vec3 z=normalize(cameraPosition-vP),x=normalize(cross(vec3(0.,1.,0.),z)+vec3(1e-4,0.,0.)),N=normalize(x*(b.x*.8+vQ.x*.6)+cross(z,x)*(b.y*.8+vQ.y*.6)+z*.55);${''/* light from the hour's own side, sea-green shade under it and low in the heap */}
  float w=.42*(.5+.5*dot(N,uSf[11]))+.24*N.y+.40*smoothstep(0.,1.5,vP.y-(${SEA.toFixed(2)}))+.30*(g.b-.5)+.16*smoothstep(.45,.95,vK.z);vec3 c=mix(mix(uSf[1],uSf[2],.68),tone(0.,vP),smoothstep(.06,.30,w));gl_FragColor=vec4(mix(c,tone(1.,vP),smoothstep(.42,.60,w)),a);
  #include <colorspace_fragment>
  return;}
 gl_FragColor=vec4(tone(l,vP),a);
 #include <colorspace_fragment>
}`;

/** On the foot line of a place, e = -1..1 along it: x, z, the way out to sea. */
const F4=[0,0,0,0],foot=(q:Float32Array,e:number)=>{const u=(e*.5+.5)*4,j=Math.min(3,Math.floor(u));for(let i=0;i<4;i++)F4[i]=q[j*4+i]+(q[j*4+4+i]-q[j*4+i])*(u-j);const l=Math.hypot(F4[2],F4[3])||1;F4[2]/=l;F4[3]/=l;return F4;};
export type Crash=ReturnType<typeof createCrash>;
/** `heard`: a hit is there (how hard, metres from the eye). */
export function createCrash(heard:(k:number,d:number)=>void=()=>{},spots:readonly Place[]=places(SEAT.points,SEAT.at)){
 const tier=budgetPhone()?1:0,[NETS,CARDS]=POOL[tier],surf=SEA_SURF.m!,A=ISLAND_SEA_UNIFORMS.uSeaA.value,W=WATER_UNIFORMS as unknown as Record<string,{value:number}>;
 const uniforms={uSf:surf.SEA_SURF_UNIFORMS.uSf,uNow:{value:0},uSeaFoam:surf.FROTH} as Record<string,T.IUniform>,dyn=(n:number,s:number)=>new T.InstancedBufferAttribute(new Float32Array(n*s),s).setUsage(T.DynamicDrawUsage);
 const wg=new T.InstancedBufferGeometry(),pos:number[]=[],idx:number[]=[],[C,R]=NET;for(let j=0;j<=R;j++)for(let i=0;i<=C;i++)pos.push(i/C*2-1,j/R,0);for(let j=0;j<R;j++)/* from the stone outwards: seen from the sea the back is painted first */for(let i=0;i<C;i++){const a=j*(C+1)+i,b=a+C+1;idx.push(a,b,a+1,a+1,b,b+1);}
 wg.setAttribute('position',new T.Float32BufferAttribute(pos,3));wg.setIndex(idx);const line=new T.InstancedInterleavedBuffer(new Float32Array(NETS*24),24).setUsage(T.DynamicDrawUsage) as T.InstancedInterleavedBuffer;['l0','l1','l2','l3','l4','iA'].forEach((k,i)=>wg.setAttribute(k,new T.InterleavedBufferAttribute(line,4,i*4)));wg.instanceCount=0;
 const sg=new T.InstancedBufferGeometry(),sa=dyn(CARDS,4),sb=dyn(CARDS,4),sc=dyn(CARDS,3);sg.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));sg.setIndex([0,1,2,0,2,3]);sg.setAttribute('sA',sa);sg.setAttribute('sB',sb);sg.setAttribute('sC',sc);sg.instanceCount=0;
 const make=(name:string,geo:T.BufferGeometry,vertexShader:string,fragmentShader:string,order:number)=>{const m=comicKeepTargetAlpha(new T.ShaderMaterial({name,uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,side:T.DoubleSide})),o=new T.Mesh(geo,m);o.name=name;o.renderOrder=order;o.frustumCulled=false;o.matrixAutoUpdate=false;o.raycast=()=>{};return o;};
 const water=make('west-crash-water',wg,WATER_V,WATER_F,.8),spray=make('west-crash-spray',sg,SPRAY_V,SPRAY_F,.85),group=new T.Group();group.name='west-crash';/* its places are the shader's, its own sphere lies at 0,0: the low views' content gate (camViews/content.ts) took it for a small thing there and never drew it at the cliffs. It hides itself */group.userData.landmark=true;group.add(water,spray);water.visible=spray.visible=false;
 // ---- the nets: `end` = free again; a hit waits in `due` until it is at the stone
 const L=line.array as Float32Array,end=new Float64Array(NETS).fill(-1),due=new Float64Array(NETS).fill(-1),who=new Int16Array(NETS),power=new Float32Array(NETS),step=new Uint8Array(NETS);
 /* the way along the rock and the seconds it takes: as the wave itself comes in, told by the places on both sides */const sweep=Float32Array.from(spots,(p,s)=>{const a=spots[s-1],b=spots[s+1],near=(q?:Place)=>q&&Math.hypot(q.x-p.x,q.z-p.z)<16?q:p,d=near(b).at-near(a).at||dice(1,s,9)-.5;return Math.sign(d)*clamp(Math.abs(d)*.8,.7,1.3);});
 const P=sa.array as Float32Array,V=sb.array as Float32Array,K=sc.array as Float32Array;let next=0,wet=-1,high=0;let seed=11;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
 let ready=true,now=0,clock=W.uWaterTime.value,said=-9,cards=CARDS;const met=new Float32Array(spots.length*WAVES),/** when a sheltered place slaps by itself; the hidden beach's own stones and the few round them */lone=new Float64Array(spots.length),lee=spots.map(p=>spots.some(q=>q.open<.5&&(q.x-p.x)**2+(q.z-p.z)**2<225));let keep=0;/* nets held free for them while the eye is there */
 /* something breaks at s at the time t: the sheltered places round it have their turn some 5 to 6 s later */const calm=(s:number,t:number)=>{const p=spots[s];for(let i=0;i<spots.length;i++){const q=spots[i];if(lee[i]&&(q.x-p.x)**2+(q.z-p.z)**2<49)lone[i]=t+2.8+1.8*rnd();}};
 const put=(kind:number,x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number,life:number,t:number)=>{const j=next*4,k=next*3;P[j]=x;P[j+1]=y;P[j+2]=z;P[j+3]=t;V[j]=vx;V[j+1]=vy;V[j+2]=vz;V[j+3]=life;K[k]=size;K[k+1]=kind;K[k+2]=rnd();next=(next+1)%cards;if(next>high)high=next;else if(!next)high=cards;if(t+life>wet)wet=t+life;};
 const free=()=>{for(let i=0;i<NETS;i++)if(now>end[i])return i;return -1;};
 const net=(s:number,t:number,k:number,n:number)=>{const i=free();if(i<0)return false;L.set(spots[s].line,i*24);L[i*24+20]=t;L[i*24+21]=k;L[i*24+22]=n;L[i*24+23]=sweep[s];end[i]=t+Math.min(LAST,2+5.4*k)+Math.abs(sweep[s]);due[i]=t;who[i]=s;power[i]=k;step[i]=0;line.needsUpdate=true;return true;};
 /** The hit itself: the cards that fly with the heap. */
 const burst=(s:number,t:number,k:number,d:number,n:number)=>{const q=spots[s].line,H=throwOf(k),V0=Math.sqrt(2*AIR*H),share=(d>55?.45:d>35?.7:1)*(tier?.85:1)*(cards<CARDS?.6:1),w=broad(k),S=sweep[s],most=Math.sqrt(2*G*3.7);
  for(let i=0,lumps=Math.round((12+22*k)*share),all=lumps+Math.round((14+50*k)*share);i<all;i++){const round=i<lumps,/* evenly along the front: none stands alone */e=(round?(i+rnd())/lumps*2-1:rnd()*2-1)*.92,side=Math.sqrt(clamp((1-e*e)/.75)),[x,z,ox,oz]=foot(q,e*w),t0=t+Math.abs(S)*.5+S*.5*e,again=round&&i%4===3,a=round?rnd():.12+.55*rnd(),V=V0*side*lump(e,a,n),g=(rnd()-.5)*(.5+k);
   if(again){/* where the heap falls back into the sea it boils up once more */const l=1.5*V*rise(a)/AIR,o=.3+V0*away(a)*l;put(1,x+ox*o,SEA-.1,z+oz*o,ox*.7-oz*g,1.3+1.2*rnd()*k,oz*.7+ox*g,(.34+.24*rnd())*(.6+.6*k),1.1+.5*rnd(),t0+l-.08);}
   else if(round){/* peaks with a body under them: neighbours along the front throw alike, every other one fills what is below. The high ones thin out just past their top: one that outlived the rest hung there alone, like a flower */const low=i%4===1,f=low?.10+.25*rnd():.48+.28*Math.sin(e*5.2+n*41)*/* a weak one has no peaks */clamp((k-.2)/.7)+.20*rnd(),vy=V*rise(a)*(.44+.46*f),vo=V0*away(a)*(.9+.35*rnd())*(1.25-.25*f);put(1,x+ox*.4,SEA,z+oz*.4,ox*vo-oz*g*.5,vy,oz*vo+ox*g*.5,(.72-.26*f+.16*rnd())*(.55+.6*k)*(.6+.4*side),(low?2:1.6)*vy/AIR+.5,t0+.16*rnd());}
   else{/* the crown: a little faster than the lumps, a few far out towards the one who looks */const far=i%9===0,vy=Math.min(most,V*Math.sqrt(G/AIR)*rise(a)*(.88+.24*rnd())),vo=V0*(far?.30+.30*rnd():away(a)*(1+.5*rnd()));put(0,x+ox*.35,SEA+.1,z+oz*.35,ox*vo-oz*g,vy,oz*vo+ox*g,(far?.035:.021)+.045*Math.pow(rnd(),2.2)*(.6+.6*k),2*vy/G+.75,t0+.22*rnd());}}
  sa.needsUpdate=sb.needsUpdate=sc.needsUpdate=true;if(now-said>3&&d<34){said=now;heard(k,d);}};
 // ---- the wet stone: a picture of the coast, a pixel for 2.5 m: r how wet, g how high (of 8 m), b water still running
 const B=WET.box,cw=WET.w,ch=WET.h,cell=B.z/cw,px=new Uint8Array(cw*ch*4),tex=new T.DataTexture(px,cw,ch);tex.magFilter=tex.minFilter=T.LinearFilter;const damp=new Float32Array(cw*ch),run=new Float32Array(cw*ch),top=new Float32Array(cw*ch),lift=new Float32Array(cw*ch);let soaked=0,at=-1,risen=-1;
 const soak=(s:Place,k:number,H:number,e:number)=>{{const at4=foot(s.line,e*broad(k)),x=at4[0]-s.nx,z=at4[1]-s.nz,h=Math.min(1,H*(1-.6*e*e)*.86/8),i0=Math.floor((x-B.x)/cell-1.5),k0=Math.floor((z-B.y)/cell-1.5);
   for(let n=0;n<16;n++){const X=i0+n%4,Z=k0+(n>>2);if(X<0||Z<0||X>=cw||Z>=ch)continue;const r=Math.hypot(B.x+(X+.5)*cell-x,B.y+(Z+.5)*cell-z),g=clamp(1.5-r/2.6),o=Z*cw+X;if(g<=0)continue;const now1=damp[o]*top[o];if(h*g>now1){if(damp[o]<=0)lift[o]=0;top[o]=h*Math.min(1,.25+.9*g)/* no ruled edge from one pixel to the next */;damp[o]=g;}run[o]=Math.max(run[o],g*(.45+.55*k));}}soaked=now+45;risen=now+1.2;};
 const dry=()=>{const dt=now-at;if(now>soaked||dt<(now<risen?.045:.16))return;at=now;const c=1-Math.exp(-dt*5.5)/* the dark climbs with the water, not ahead of it */,a=Math.exp(-Math.min(dt,1)/11),b=Math.exp(-Math.min(dt,1)/2.6);for(let i=0,j=0;i<damp.length;i++,j+=4){if(damp[i]>0){damp[i]*=a;run[i]*=b;if(damp[i]<.02)damp[i]=run[i]=0;}px[j]=damp[i]*255;lift[i]+=(top[i]-lift[i])*c;px[j+1]=lift[i]*255;px[j+2]=run[i]*Math.min(1,(top[i]?lift[i]/top[i]:0)**2)*255;/* it runs down after it went up */}tex.needsUpdate=true;};
 WET.tex.value=tex;tex.needsUpdate=true;
 const api={group,water,spray,spots,get now(){return now;},/** what lives (tests, the lab): the nets' ends, places, strengths, rows; the cards' births and lives */state:{end,who,power,sweep,net,L,P,V},warm(r:T.WebGLRenderer,cam:T.Camera,scene:T.Scene){const done=()=>{ready=true;};ready=false;try{r.compileAsync(group,cam,scene).then(done,done);}catch{done();}},
  /** Once a picture, with the eye. Off (calm sea, less motion, a slow phone: uWaterDetail 0) and nothing alive = no draw. */
  frame(x:number,y:number,z:number){const t=W.uWaterTime.value;let dt=t-clock;clock=t;if(dt<0||dt>1)dt=0;now+=dt;uniforms.uNow.value=now;const on=W.uWaterDetail.value>.5&&y>SEA;
   if(on&&dt>0){const hot=tier>0&&W.uSunGlitter.value<=0,nets=hot?POOL[2][0]:NETS,want=hot?POOL[2][1]:CARDS;if(want!==cards){cards=want;next=0;}
    let busy=0,by=0;for(let i=0;i<NETS;i++)if(now<=end[i])busy++;
    for(let s=0;s<spots.length;s++){const p=spots[s],dx=x-p.x,dz=z-p.z,d2=dx*dx+dz*dz+(y>30?(y-30)**2:0);if(d2>FAR*FAR)continue;/* the far side of a rock; from the grass behind its brink one looks over it */if(dx*p.nx+dz*p.nz<(y>4?-14:-6))continue;
     for(let i=0;i<WAVES;i++){const a=A[i],o=s*WAVES+i;if(a.y<=0||met[o]===Math.fround(a.w))continue;let left=p.at-a.x+(dice(a.w,s,4)-.5)*.5;if(left>LEAD)continue;const k=hard(a.w,a.y,s,p.open),lead=k>.6?LEAD:k>.36?2.4:1.6;/* the small ones fill the time until the next wave: the foot is never still */if(k<=.6)left+=3.4*dice(a.w,s,9);if(left>lead)continue;met[o]=a.w;if(left<lead-.6)continue;/* it was on its way before we came */
      /* the last nets are for what is near and strong */if(k>.6?busy<(d2<REACH*REACH?nets:nets/2)-keep:k>0&&/* small slaps only where one sees them; farther off the foot line on the rock moves (look.ts) */d2<3600&&busy<(d2<900?nets:nets-2)-keep)if(net(s,now+left,k,dice(a.w,s,5))){busy++;calm(s,now+left);}}
     /* the hidden beach lay dead calm for 14 s: where few waves get in the water slaps a little by itself */if(lee[s]&&d2<1225){by=2;if(now<lone[s])continue;if(now-lone[s]>9)lone[s]=now+2*rnd();else if(busy<nets&&net(s,now+1.6,.13+.11*rnd(),rnd())){busy++;calm(s,now+1.6);}}}keep=by;
    for(let i=0;i<NETS;i++)if(due[i]>=0&&now>=due[i]){const p=spots[who[i]],k=power[i],S=sweep[who[i]];if(!step[i]){const d2=(x-p.x)**2+(z-p.z)**2;if(d2<REACH*REACH)burst(who[i],due[i],k,Math.hypot(x-p.x,y,z-p.z),L[i*24+22]);}
     /* the stone gets wet where the water is, from one end to the other */while(step[i]<9){const e=(step[i]/4-1)*(S<0?-1:1);if(now<due[i]+Math.abs(S)*step[i]/8)break;soak(p,k,throwOf(k)*.8,e);step[i]++;}if(step[i]>8)due[i]=-1;}
    dry();}
   let n=0;for(let i=0;i<NETS;i++)if(now<=end[i])n=i+1;wg.instanceCount=n;if(now>wet)next=high=0;sg.instanceCount=high;water.visible=on&&ready&&n>0;spray.visible=on&&ready&&high>0;},
  dispose(){group.removeFromParent();for(const m of [water,spray]){m.geometry.dispose();(m.material as T.Material).dispose();}tex.dispose();}};group.userData.api=api;return api;
}
