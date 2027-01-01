/**
 * The sailfish comes out of the water and goes back in (owner, Dec 30 2026: "add animation for when this jumps out and lands back into the water, water movement and particles").
 *   before   the water bulges over the nose, a hint of white on it
 *   out      a sheet is pulled up along the body and torn into tongues, drops are thrown ahead and to the sides, a ring of foam stays
 *   flight   water runs off sail, fins, belly and tail in threads; its shade lies on the water and grows as it comes down
 *   in       nose first: narrow and high; flat: broad and low. A crown, the dip, the column out of the middle, drops with a small ring each, ripples, foam that spreads, tears and is gone
 *   below    a white plume and bubbles go down with the body, slow down, rise and thin. They are the same ones from above and from below, so nothing jumps when the lens crosses the line
 * TWO draws: `water` (three patches: what goes along with the body, the last way out, the last way in) and `spray` (a fixed ring of cards). Everything is written once, when it is born, and then lives by the clock in
 * the program. When all is over both are off: a sea without a leap costs nothing. No garbage. Local metres, y = 0 is the water line. Any body that leaps could use it (nose, tail, where it drips: `BODY`).
 */
import * as T from 'three';
import {FINISH,WATER_GLSL,type WaterUniforms} from './water';
import type {Tier} from './life/kit';
import type {SubState} from './drive';
/** Cards by tier (4 numbers x 3 each), and how much of everything is thrown. */
export const DROPS=[450,260,140] as const,SHARE=[1,.58,.32] as const;
/** The rings and spokes of a patch. */
export const NET={round:24,disc:8,crown:3,column:8,/** The column is slim: fewer spokes, more rings. */slim:12} as const;
/** The body: its ends on the long axis (m), and where water runs off it. */
export const BODY={nose:1.9,tail:-1.7,drips:[[0,.95,-.15],[1.05,-.42,-.10],[-1.05,-.42,-.10],[0,-.42,.35],[0,.55,-1.95]]} as const;
/** s: how long a patch lives; the threads run; the flight's drops at most. */
export const LAST={site:3.8,drip:.62} as const;
/** So long after the touch the lens stays over the water (s). */const HOLD=.16;
const PULL=9.8,TAU=Math.PI*2,clamp=(v:number,a=0,b=1)=>v<a?a:v>b?b:v,smooth=(x:number)=>{const u=clamp(x);return u*u*(3-2*u);};
/** How hard it goes through the water, 0..1: by its speed (m/s), a slow one hardly. */
export const force=(speed:number,vy:number)=>clamp(.12+.26*clamp((speed-7)/10)+.42*clamp((speed-16)/5.5)+.20*clamp(Math.abs(vy)/8.6));
/** 0 = nose first, 1 = on its belly. `pitch` rad, down is negative. */
export const flatness=(pitch:number)=>1-smooth((-pitch-.10)/.27);
/** What is where, once a picture (pure: tests/under-leap.cjs). */
export const DROP=0,THREAD=1,MIST=2,BUBBLE=3,PLUME=4;

/** The shape of the water, for the net and for its light: the same numbers in both programs. */
const HIGH=/* glsl */`float up(float a,float b,float t){return smoothstep(a,a+(b-a)*.4,t)*(1.-smoothstep(a+(b-a)*.4,b,t));}
/* the height of the water round the cut (m): it is pulled up or pressed down, swings back, and a few waves run outwards from it */float high(float r,float t,float k,float f,float in_){float s=mix(1.,1.7,f),c=2.1+.5*f,g=c*t-r,w=.085*k*(.7+.5*in_)*sin(g*4.4/(1.+.14*t))*smoothstep(-.2,.6,g)*(1.-smoothstep(1.8+.5*t,3.0+.9*t,g))*exp(-t*.55)*smoothstep(.0,.9,r);
 if(in_<.5)return w+k*(.46*exp(-r*r/1.3)*up(-.10,.34,t)-.36*exp(-r*r/1.9)*up(.16,1.0,t)+.17*exp(-r*r/1.2)*up(.8,1.7,t));
 return w+k*(-.62*exp(-r*r/(1.1*s))*up(.02,.72,t)+.30*exp(-pow(r-1.3*s-1.7*t,2.)/.45)*up(.0,1.05,t)+.36*exp(-r*r/.8)*up(.42,1.35,t)-.12*exp(-r*r/1.6)*up(1.2,2.1,t));}`;
const COMMON=/* glsl */`uniform vec3 uTop[10];
/* the sea's own foam: white in the light of the low sky, pink at sunset, blue at night (surface.ts) */vec3 foamC(){return vec3(.86,.94,.96)*(.35+.65*uTop[8])*mix(vec3(.50,.72,1.08),vec3(1.),clamp(dot(uTop[8],vec3(.9)),0.,1.));}
/* what stands over the water, for a lens under it: a pale blur behind the ceiling, not a sharp picture */float over_(float y){return mix(.30,1.,max(smoothstep(-.9,-.05,uCam.y),1.-smoothstep(-.05,.10,y)));}
/* water with the light in it: a thin sheet, between the sea's near colour and the foam */vec3 sheetC(){return mix(uTop[3]*1.18+foamC()*.07,foamC(),.24);}
/* white water in two tones, as the clouds are drawn: the side to the light, and the side away from it, which has the sea in it */vec3 litC(){vec3 f=foamC();return mix(f,vec3(1.,.98,.95)*max(f.r,max(f.g,f.b)),.55)*1.05;}vec3 dimC(){return mix(uTop[3]*1.1,foamC(),.56);}
/* a cloud of round lumps in a card: how deep inside (xy: which way its skin faces) */vec3 lumps(vec2 q,float n,float left){vec3 o=vec3(0.,0.,-1.);for(int i=0;i<5;i++){float a=float(i)*2.4+n*37.,b=fract(n*17.3+float(i)*.618);vec2 c=vec2(cos(a),sin(a))*(i==0?0.:.46);float R=(i==0?.46:.24+.18*b)*left,d=R-length(q-c);if(d>o.z)o=vec3((q-c)/max(R,.01),d);}return o;}
/* patches without a direction (the sea's own picture is drawn out like waves: foam cut with it had teeth like a comb) */float dot_(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),u=p-i;u=u*u*(3.-2.*u);return mix(mix(dot_(i),dot_(i+vec2(1.,0.)),u.x),mix(dot_(i+vec2(0.,1.)),dot_(i+1.),u.x),u.y);}
/* round holes in foam: how far to the next one, joined softly so nothing has a corner */float holes(vec2 p){vec2 i=floor(p),u=p-i;float s=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),c=g+.15+.7*vec2(dot_(i+g),dot_(i+g+37.7))-u;s+=exp(-9.*dot(c,c));}return -log(s+1e-4)/9.;}
${HIGH}
/* seen from below everything lies behind water */vec3 behind(vec3 c,vec3 p){return uCam.y<0.?inWater(c,p):c;}
`;
const WATER_V=/* glsl */`attribute vec4 iA,iB;attribute vec2 iC;uniform vec3 uCam;uniform float uTime;uniform vec4 uSpot,uSpotB;
varying vec4 vQ,vK;varying vec3 vP;varying vec2 vS;
/* iA: x, z, yaw, born. iB: how hard, how flat, 0 = out 1 = in 2 = goes along, own number. iC: how fast it went ahead (m/s), half length of the cut. position: 0..1 outwards or upwards, angle, 0 disc 1 crown 2 column */
${HIGH}
void main(){float along=step(1.5,iB.z),t=uTime-iA.w,k=iB.x,f=iB.y,in_=iB.z,part=position.z,u=position.x,yaw=mix(iA.z,uSpot.z,along);vec2 at=mix(iA.xy,uSpot.xy,along),d=vec2(sin(position.y),cos(position.y)),ahead=vec2(sin(yaw),cos(yaw)),side=vec2(ahead.y,-ahead.x);
 vec3 p=vec3(0.);vQ=vec4(0.);vK=vec4(k,f,in_,t);vS=vec2(0.);bool gone=along<.5&&(t<0.||t>${LAST.site.toFixed(1)});
 if(part<.5){if(along>.5){float b=uSpotB.x,s=uSpotB.y;gone=b<=.004&&s<=.004;float R=u*3.4;vec2 q=d*R;float h=.74*b*exp(-(q.x*q.x/.42+q.y*q.y/1.7));p=vec3(at.x,0.,at.y);p.xz+=side*q.x+ahead*q.y;p.y=h+.015;vQ=vec4(q,R,0.);vK=vec4(b,s,2.,uSpotB.z);vS=p.xz-at;}
  else{/* from below the hollow is hardly one: the ceiling itself stays flat */float R=pow(u,1.45)*mix(6.4,8.2,f)*(.55+.45*k),sky=.10+.90*smoothstep(-.30,.45,uCam.y);vec2 q=d*R;q.y*=1.+.32*(1.-in_)*(1.-u);float h=high(R,t,k,f,in_)*sky;/* low over the water the near edge hides the hollow */if(h<0.)h*=smoothstep(.05,1.05,uCam.y);p=vec3(at.x,0.,at.y);p.xz+=side*q.x+ahead*q.y;p.y=h+.012;vQ=vec4(q,R,0.);vS=p.xz-at;}}
 else if(along>.5)gone=true;
 else if(part<1.5){/* a sheet: its foot stays in the water and widens, its edge flies up and outwards and falls back */
  float a=position.y,w=.5+.5*sin(a*2.+iB.w*17.)*sin(a*3.+iB.w*41.),b=max(0.,t);gone=gone||t>1.15;
  vec2 foot=vec2(d.x*mix(.44,mix(.40,.62,f),in_),d.y*iC.y);float upV=mix((3.6+1.2*w)*(.30+.90*abs(d.x)),mix(4.9+1.3*w,3.4+1.2*w,f),in_)*(.45+.55*k),outV=mix(2.1,mix(1.1,3.3,f),in_)*(.5+.5*k),go=iC.x*mix(.30,mix(.16,.22,f),in_);
  vec2 q=foot+d*outV*b*(.45+.55*u*u);q.y+=go*(1.-exp(-b*1.5))/1.5*(.25+.75*u);float y=(upV*b-${(PULL/2).toFixed(2)}*b*b);gone=gone||y<-.05;y*=u;float lie=high(length(q),t,k,f,in_)*(.10+.90*smoothstep(-.30,.45,uCam.y));if(lie<0.)lie*=smoothstep(.05,1.05,uCam.y);/* it stands on the moving water, not over it */p=vec3(at.x,y+lie-.04,at.y);p.xz+=side*q.x+ahead*q.y;vQ=vec4(a,u,y,1.);vS=vec2(b,w);}
 else{/* the column: the hole closes and throws its middle up. A round foot, a slim neck, a round head that rises out of it; no point anywhere */u=sin(u*1.5708);float b=t-mix(.26,.32,f),v=mix(5.0,4.0,f)*(.5+.5*k),y=v*b-${(PULL/2).toFixed(2)}*b*b;gone=gone||in_<.5||b<0.||y<=-.1;
  float late=smoothstep(.20,.85,b),r=mix(.46,.62,f)*k*(.95*exp(-u*5.5)+mix(.46,.17,late*smoothstep(.0,.6,u))+.36*exp(-pow((u-.80)/.17,2.))*smoothstep(.10,.5,b)*smoothstep(.15,.7,y))*(1.+.07*sin(position.y*3.+iB.w*20.))*sqrt(max(0.,1.-pow(u,7.)))*smoothstep(0.,.10,b);p=vec3(at.x,y*u-.05,at.y);vec2 o=side*d.x+ahead*d.y;p.xz+=o*r+ahead*iC.x*.022*b*(.3+u);vQ=vec4(position.y,u,y,2.);vS=o;}
 vP=p;gl_Position=gone?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`;
const WATER_F=WATER_GLSL(0)+COMMON+/* glsl */`varying vec4 vQ,vK;varying vec3 vP;varying vec2 vS;uniform sampler2D uSwell;uniform vec4 uSpot;
float cut(float a,float v){float w=max(fwidth(v),.004);return smoothstep(a-w,a+w,v);}
/* one colour over another, not multiplied */vec4 over(vec4 a,vec3 c,float o){float n=o+a.a*(1.-o);return n<.001?a:vec4((c*o+a.rgb*a.a*(1.-o))/n,n);}
void main(){vec3 foam=foamC(),lit=litC(),dim=dimC();vec4 o=vec4(uTop[3],0.);float k=vK.x,f=vK.y,t=vK.w,L=distance(vP,uCam),low=step(uCam.y,0.);vec3 v=(vP-uCam)/L;
 if(vQ.w<.5){
  /* the small waves of the sea itself (surface.ts, slope): the shape stands on them, and the foam swims with them */vec2 s=((texture2D(uSwell,vP.xz*.021+uTime*vec2(.0052,.0031)).rg-.5)+(texture2D(uSwell,vP.xz*.063-uTime*vec2(.010,-.007)).rg-.5)*.7)*(.30+1./(1.+L*.05))*.8;
  float along=step(1.5,vK.z),r=length(vS),h,far=1.;vec2 G;
  if(along>.5){h=.74*k*exp(-(vQ.x*vQ.x/.42+vQ.y*vQ.y/1.7));vec2 a=vec2(sin(uSpot.z),cos(uSpot.z));G=-2.*h*(vec2(a.y,-a.x)*vQ.x/.42+a*vQ.y/1.7);}
  else{h=high(r,t,k,f,vK.z);G=vS/max(r,.05)*(high(r+.04,t,k,f,vK.z)-high(r-.04,t,k,f,vK.z))*12.5;far=1.-smoothstep(.74,1.,r/(mix(6.4,8.2,f)*(.55+.45*k)));}
  /* the sea's own colour on the bent water: the side towards you lets you look into the deep, the side that falls away from you has the sky on it, the side to the sun is lighter */
  float to=dot(G,normalize(v.xz+1e-4)),sun=-dot(G,normalize(uSunDir.xz+1e-4)),br=texture2D(uTex,vP.xz*.031+s*.2-uTime*.004).r;vec3 sea=mix(uTop[3],uTop[4],smoothstep(4.,60.,L))*(.90+.20*br),c=sea*(1.-.62*smoothstep(.0,.62,to+s.x*.3))*(1.+.30*clamp(sun*1.6,-.6,1.));c=mix(c,mix(mix(uTop[8],uTop[9],.35),sea,.58),.60*smoothstep(.02,.60,-to+s.y*.3));c*=1.-.45*smoothstep(.0,.5,-h);
  o=over(o,c,clamp(length(G)*3.2+abs(h)*2.2,0.,.94)*far*(1.-low));
  if(along>.5){/* where it is about to break: a thin white skin */float n=holes(vP.xz*3.4+s*2.);o=over(o,mix(dim,lit,.5+sun),cut(.52-.44*smoothstep(.12,.62,h),n)*smoothstep(.16,.34,h)*smoothstep(.45,.85,k)*.80);
   /* the shade of body and fins: small and faint from high up, larger and darker the nearer it comes */float z=mix(.62,1.12,t);vec2 q=vQ.xy/z;q.x+=s.x*.9;float hull=length(q/vec2(.56,2.0)),fin=length((vec2(abs(q.x)-.75,q.y+.10+.42*abs(q.x)))/vec2(.62,.24)),e=mix(.70,.22,t),a=max(1.-smoothstep(1.-e,1.+e,hull),.8*(1.-smoothstep(1.-e,1.+e,fin)));o=over(o,uTop[3]*.32,a*vK.y*(1.-low));}
  else{/* foam: froth at first, thrown out; then a carpet full of round holes that grow until only threads and dots are left. It is moved by the small waves and by the ring that runs through it */
   vec2 w=vP.xz+s*1.3-G*.35+vec2(vK.x*7.+vK.z*3.,0.);float n=vn(w*.75+3.),n2=vn(w*1.9),s_=.55+.45*k,R=(.30+mix(1.35,2.1,f)*(1.-exp(-t*2.6))+.30*t)*s_*(1.+(1.-vK.z)*.15),x=r/R+(n-.5)*.85+(n2-.5)*.28,old=smoothstep(.25,3.4,t),d=holes(w*mix(3.6,2.3,smoothstep(0.,1.6,t))+s*2.);
   float thin=mix(.10,-.05,smoothstep(0.,.45,t))+.34*smoothstep(.0,.75,old)+.30*smoothstep(.45,1.12,x)+(n2-.5)*.22+.20*vK.z*smoothstep(.75,.1,x)*(1.-smoothstep(.45,1.,t)),on=smoothstep(0.,.07,t)*(1.-smoothstep(2.7,${LAST.site.toFixed(1)},t))*(1.-smoothstep(1.12,1.30,x));
   float lace=cut(thin-.07,d),thick=cut(thin,d);vec3 white=mix(dim,lit,clamp(.62+sun*1.2-to*.5+(d-thin)*1.4,0.,1.))*(.92+.16*br);
   o=over(o,mix(sea*1.12,foam,.40),lace*on*.42);o=over(o,white,thick*on*mix(.92,.66,old));
   if(low>.5){/* the same foam from below: froth with the light coming through, it flickers */float z=on*(1.-smoothstep(.6,1.1,x)),fl=.78+.30*sin(uTime*7.+n*9.)*n2;o=vec4(mix(uUp*1.15,uTop[6]*uLightC,.45)*fl*(.80+.5*n2),z*(.12+.26*lace+.38*thick)*(1.-.7*old));}}}
 else{float a=vQ.x,u=vQ.y;
  if(vQ.w<1.5){/* tongues with round ends; the sheet runs back into the sea from its edge, it is not torn to pieces */float wob=vK.x*9.+vK.z*2.,fing=.5+.5*sin(a*8.+1.4*sin(a*2.+wob)+wob*3.),fing2=.5+.5*sin(a*5.-wob),edge=mix(1.,.42,smoothstep(.12,.75,t))*(.34+.42*fing+.24*fing2+.10*sin(a*19.+wob*5.)+.05*sin(a*37.-wob*7.)),left=edge-u;
   float in_=cut(0.,left)*smoothstep(.0,.26,vQ.z)*(1.-smoothstep(.60,.95,t))*mix(smoothstep(.25,.75,abs(sin(a))),1.,vK.z);if(in_<.01)discard;float rim=1.-smoothstep(.05,.12,left),run=smoothstep(.45,.75,.5+.5*sin(a*19.+sin(a*3.+wob)*2.+u*1.5)),foot=1.-smoothstep(.04,.34,vQ.z);
   o=vec4(mix(sheetC(),dim,.35+.45*run),mix(.36,.74,vK.z));o=over(o,lit,max(rim*.95,foot*mix(.3,.75,vK.z)));o.a*=in_;}
  else{/* the column: solid white water in two soft tones */if(dot(vS,v.xz)>.12)discard;/* (its far side) */float side=dot(vS,normalize(uSunDir.xz+1e-4))+(u-.45)*.7;o=vec4(mix(dim,lit,smoothstep(-.35,.25,side)),.96*smoothstep(-.06,.12,vP.y)*smoothstep(-.35,.05,uCam.y));}}
 if(vQ.w>.5)o.a*=over_(vP.y);o.a*=smoothstep(.35,1.3,L);if(o.a<.008)discard;gl_FragColor=vec4(behind(o.rgb,vP),o.a);${FINISH}}`;
const SPRAY_V=/* glsl */`attribute vec4 sA,sB;attribute vec3 sC;uniform vec3 uCam;uniform float uTime;varying vec2 vQ;varying vec4 vK;varying vec3 vP;
/* sA: where, when. sB: how fast (m/s), how long. sC: half size (m), kind, own number */
void main(){float t=uTime-sA.w,k=sC.y,s=sC.x,n=sC.z,a=1.,u=t/sB.w;vec3 p=sA.xyz,v=sB.xyz,X,Y;vQ=position.xy;gl_Position=vec4(2.,2.,2.,1.);vK=vec4(0.);vP=p;if(t<0.||u>=1.)return;
 if(k<1.5){float g=${PULL.toFixed(1)},land=(v.y+sqrt(max(0.,v.y*v.y+2.*g*max(0.,p.y))))/g;
  if(t>land){/* it is back: a small ring on the water */float w=(t-land)/.55;if(w>=1.||k>.5&&n<.6||n<.30)return;p+=v*land;p.y=.03;s=(.05+.30*w)*(.6+s*9.);vQ=position.xy;p.xz+=position.xy*s;vK=vec4(5.,(1.-w)*.75,w,n);vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);return;}
  p+=v*t;p.y-=.5*g*t*t;v.y-=g*t;/* it loses water on its way */s*=1.-.50*t/max(land,.05);a=smoothstep(0.,.03,t)*(k<.5?1.:1.-smoothstep(.45,1.,u));}
 else if(k<2.5){p+=v*(1.-exp(-t*2.6))/2.6;p.y-=1.2*t*t;s*=.55+1.15*(1.-exp(-t*4.5));a=smoothstep(0.,.05,u);}
 else if(k<3.5){float d=2.4;p+=v*(1.-exp(-t*d))/d;float r=max(0.,t-.25);p.y+=(.75+.9*n)*r*r/(r+.55);p.x+=sin(n*40.+t*5.)*.07*min(1.,t*2.);p.z+=cos(n*31.+t*4.3)*.07*min(1.,t*2.);if(p.y>-.03)return;a=smoothstep(0.,.06,t)*(1.-smoothstep(.72,1.,u));}
 else{p+=v*(1.-exp(-t*2.1))/2.1;p.y+=.26*t*t/(t+.8);p.y=min(p.y,-.10);s*=.45+1.5*(1.-exp(-t*1.7));a=smoothstep(0.,.07,t)*pow(1.-u,1.35);}
 vec3 e=p-uCam;float L=max(length(e),.01);e/=L;X=normalize(cross(e,vec3(0.,1.,0.))+vec3(1e-4,0.,0.));Y=cross(X,e);
 if(k<1.5){/* drawn out along its way, as far as it goes in a blink */vec3 d=v-e*dot(v,e);float l=length(d);if(l>.05){Y=d/l;X=cross(Y,e);}float z=k<.5?1.+min(2.2,l*.17):4.+min(7.,l*.6)*(1.-.6*u);s=max(s,L*.0011);vec3 c=p-Y*s*(z-1.)*step(.5,k);p=c+(X*position.x+Y*position.y*z)*s;}
 else p+=(X*position.x+Y*position.y)*s;
 a*=smoothstep(.55,1.7,L);/* under the water, seen from above: only close under it, and through its colour */if(k>3.5)a*=smoothstep(1.5,5.,L);if(k>2.5&&uCam.y>0.)a*=.62*exp(min(0.,p.y)*.85);
 vK=vec4(k,a,u,n);vP=p;if(a>.004)gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const SPRAY_F=WATER_GLSL(0)+COMMON+/* glsl */`varying vec2 vQ;varying vec4 vK;varying vec3 vP;
void main(){float k=vK.x,a=vK.y,r=length(vQ),w=max(fwidth(r),.01);if(r>1.)discard;vec3 foam=foamC(),c=foam;float above=step(0.,uCam.y);
 if(k>4.5){float e=smoothstep(.62,.74,r)*(1.-smoothstep(.90,1.,r));a*=e;}
 else if(k<1.5){/* a drop: a round head, a tail that thins out behind it; its lower side has the sea in it */vec2 q=vQ;float half_=sqrt(max(0.,1.-q.y*q.y))*(k<.5?mix(.30,.92,smoothstep(-1.,.45,q.y)):mix(.15,.8,smoothstep(-1.,.8,q.y))),d=half_-abs(q.x),e=max(fwidth(q.x),.01);a*=smoothstep(1.2,3.4,distance(vP,uCam))*smoothstep(0.,e*1.6,d);c=mix(dimC(),litC(),smoothstep(-.45,.15,q.x*.45+q.y*.25+d*.5));a*=k<.5?.97:.80;}
 else if(k<2.5||k>3.5){vec3 b=lumps(vQ,vK.w,k<2.5?1.-.95*pow(vK.z,1.4):1.);if(k<2.5){/* white water in the air: round lumps in two tones; they shrink, they do not fade */float e=max(fwidth(b.z),.01);a*=smoothstep(0.,e*1.6,b.z)*mix(.90,.72,vK.z)*smoothstep(1.4,4.2,distance(vP,uCam));c=mix(dimC(),litC(),smoothstep(-.75,.35,vQ.y*.75+vQ.x*.25+b.y*.30+b.x*.12));}
  else{/* under the water a soft cloud */a*=smoothstep(.0,.34,b.z)*.60;c=above>.5?mix(uTop[3]*1.2,foam,.55):mix(uAhead,uUp,.6)*.75+uTop[6]*uLightC*(.36+.18*b.y);}}
 else{/* a bubble: its rim and a glint */float ring=smoothstep(.58,.86,r)*(1.-smoothstep(.92,1.,r)),hi=smoothstep(.32,.12,length(vQ-vec2(-.34,.38)));vec3 t=waterTint(normalize(vP-uCam)),l=.25+.75*uFill;a*=ring*.8+hi+.12;c=above>.5?foam:mix(t*1.5+.12*l,l,hi*.9+ring*.35);}
 if(k<2.5)a*=over_(vP.y);if(a<.008)discard;gl_FragColor=vec4(behind(c,vP),a);${FINISH}}`;

export function createLeapFx(U:WaterUniforms,uTop:{value:T.Vector3[]},tier:Tier,calm=false,/** It goes out, it comes in: how hard, how flat (0..1). For the ear. */heard:(way:'out'|'in',k:number,flat:number)=>void=()=>{}){
 // ---- the two shapes
 const dyn=(n:number,s:number)=>new T.InstancedBufferAttribute(new Float32Array(n*s),s).setUsage(T.DynamicDrawUsage);
 const pos:number[]=[],idx:number[]=[];{const {round:wide,disc,crown,column,slim}=NET,grid=(rows:number,part:number,round:number=wide)=>{const o=pos.length/3;for(let i=0;i<=rows;i++)for(let j=0;j<=round;j++)pos.push(i/rows,j/round*TAU,part);/* what lies ahead first, what lies towards the lens behind you last: nothing sorts it, and drawn round and round it had a seam down its middle */const turn=Array.from({length:round},(_,j)=>j).sort((a,b)=>Math.abs(a+.5-round/2)<Math.abs(b+.5-round/2)?1:-1);for(let i=0;i<rows;i++)for(const j of turn){const a=o+i*(round+1)+j,b=a+round+1;if(part||i)idx.push(a,b,a+1);idx.push(a+1,b,b+1);}};grid(disc,0);grid(crown,1);grid(column,2,slim);}
 const wg=new T.InstancedBufferGeometry(),A=dyn(3,4),B=dyn(3,4),C=dyn(3,2);wg.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),3));wg.setIndex(idx);wg.setAttribute('iA',A);wg.setAttribute('iB',B);wg.setAttribute('iC',C);wg.instanceCount=3;for(let i=0;i<3;i++)A.setW(i,-999);B.setZ(2,2);
 const n=DROPS[tier],sg=new T.InstancedBufferGeometry(),sa=dyn(n,4),sb=dyn(n,4),sc=dyn(n,3);sg.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));sg.setIndex([0,1,2,0,2,3]);sg.setAttribute('sA',sa);sg.setAttribute('sB',sb);sg.setAttribute('sC',sc);sg.instanceCount=n;for(let i=0;i<n;i++)sa.setW(i,-999);
 const uSpot={value:new T.Vector4()},uSpotB={value:new T.Vector4()},look={transparent:true,depthWrite:false,side:T.DoubleSide};
 const wm=new T.ShaderMaterial({name:'under-leap-water',uniforms:{...U,uTop,uSpot,uSpotB},vertexShader:WATER_V,fragmentShader:WATER_F,...look}),sm=new T.ShaderMaterial({name:'under-leap-spray',uniforms:{...U,uTop},vertexShader:SPRAY_V,fragmentShader:SPRAY_F,...look});
 const water=new T.Mesh(wg,wm),spray=new T.Mesh(sg,sm),group=new T.Group();water.name='under-leap-water';spray.name='under-leap-spray';/* over the top of the water (20), under the specks (29, 30) */water.renderOrder=21;spray.renderOrder=22;for(const m of [water,spray]){m.frustumCulled=false;m.visible=false;group.add(m);}
 // ---- what is thrown
 const P=sa.array as Float32Array,V=sb.array as Float32Array,K=sc.array as Float32Array,share=SHARE[tier]*(calm?.42:1);let next=0,seed=7,fresh=false,wet=-1,site=-1;
 const r=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
 const put=(kind:number,x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number,life:number,t:number)=>{const j=next*4,k=next*3;next=(next+1)%n;P[j]=x;P[j+1]=y;P[j+2]=z;P[j+3]=t;V[j]=vx;V[j+1]=vy;V[j+2]=vz;V[j+3]=life;K[k]=size;K[k+1]=kind;K[k+2]=r();fresh=true;if(t+life>wet)wet=t+life;};
 const born=(slot:number,x:number,z:number,yaw:number,t:number,k:number,flat:number,go:number,long:number)=>{A.setXYZW(slot,x,z,yaw,t);B.setXYZW(slot,k,flat,slot,r());C.setXY(slot,go,long);A.needsUpdate=B.needsUpdate=C.needsUpdate=true;site=Math.max(site,t+LAST.site);};
 /** Whole cards out of `x` of them: what is left over counts in the next picture. */const owed=new Float64Array(6),due=(i:number,x:number)=>{owed[i]+=x;const c=Math.floor(owed[i]);owed[i]-=c;return c;};
 // ---- the way of the body
 let hush=0,stage=0/* 0 nothing, 1 on its way up, 2 cutting out, 3 in the air, 4 cutting in */,clock=0,k=0,flat=0,cx=0,cz=0,bump=0,shade=0,nod=0,nodV=0,kick=0,tip=0,hang=false;
 /** Drops out of the cut: to both sides and ahead. `c` = how many. */
 const throwUp=(c:number,h:SubState,t:number,in_:boolean)=>{const s=Math.sin(h.yaw),q=Math.cos(h.yaw),go=Math.hypot(h.vx,h.vz);for(let i=0;i<c;i++){const side=r()<.5?-1:1,a=r(),b=r(),out=side*(in_?.5+(1.4+3.6*flat)*a:.4+2.7*a)*(.5+.5*k),up=(in_?(2.0+(5.0-2.4*flat)*b*(1.1-.5*a)):(1.8+4.9*b*(1.15-.5*a)))*(.45+.55*k),f=go*(in_?.10+.30*r():.28+.50*r()),w=side*(.18+.28*r()),l=(r()-.5)*(in_?.9+flat:1.3);
   put(DROP,cx+q*w+s*l,.04,cz-s*w+q*l,q*out+s*f,up,-s*out+q*f,(.018+.058*Math.pow(r(),2.8)*(.6+.6*k)),1.9,t-r()*.03);}};
 const billow=(c:number,h:SubState,t:number,in_:boolean)=>{const s=Math.sin(h.yaw),q=Math.cos(h.yaw),go=Math.hypot(h.vx,h.vz);for(let i=0;i<c;i++){const side=i%2?1:-1,o=side*(.5+(in_?1.2+2.6*flat:1.3)*r())*(.5+.5*k),f=go*(in_?.10+.22*r():.30+.30*r()),l=(r()-.5)*1.4;put(MIST,cx+q*side*.3+s*l,.12+.15*r(),cz-s*side*.3+q*l,q*o+s*f,(1.1+1.7*r())*(.5+.5*k),-s*o+q*f,(.13+.19*r()*r()+.03)*(.6+.5*k),.42+.30*r(),t);}};
 /** Bubbles and white water that go with the body: in the lee of it. */
 const drag=(c:number,p:number,h:SubState,t:number,deep:number,in_:boolean)=>{const s=Math.sin(h.yaw),q=Math.cos(h.yaw),cp=Math.cos(h.pitch),sp=Math.sin(h.pitch);for(let i=0;i<c+p;i++){const d=BODY.tail*.9+(BODY.nose-BODY.tail)*.8*r(),a=r()*TAU,w=.42+.25*r(),x=h.x+s*cp*d+q*Math.cos(a)*w,y=h.y+sp*d+Math.sin(a)*w,z=h.z+q*cp*d-s*Math.cos(a)*w;if(y>-.05)continue;const m=in_?.30+.45*r():.10+.25*r();
   if(i<c)put(BUBBLE,x,Math.max(deep,y),z,h.vx*m+(r()-.5)*2.4,h.vy*m*(in_?1:.3)+(r()-.5)*1.2,h.vz*m+(r()-.5)*2.4,.022+.075*r()*r(),1.5+1.7*r(),t);else put(PLUME,x,Math.max(deep,y),z,h.vx*m*.8+(r()-.5),h.vy*m*.8,h.vz*m*.8+(r()-.5),(.34+.30*r())*(.6+.5*k),1.5+1.0*r(),t);}};
 return{group,water,spray,n,/** 0 nothing .. 4 going in (tests). */get stage(){return stage;},/** How hard and how flat the last one was. */get last(){return{k,flat};},/** So many cards are alive (tests). */alive(t:number){let c=0;for(let i=0;i<n;i++)if(t>=P[i*4+3]&&t<P[i*4+3]+V[i*4+3])c++;return c;},
  /** The lens gives a little when it lands, once and softly (m, down). */get nod(){return nod;},/** The body answers: 1 at the moment it leaves the water, then less; how far the nose tips over on the way down (rad). */get kick(){return kick;},get tip(){return tip;},/** The lens waits over the water: from shortly before the touch until the crown stands. */get hang(){return !calm&&hang;},/** 0..1: the quiet ring round a floating hull stays away meanwhile. */get hush(){return hush;},
  /** Once a picture, after the body has moved. `floor` = the depth of the ground there (m, negative). */
  frame(h:SubState,dt:number,t:number,floor:number){
   const on=h.here&&h.hull==='sailfish'&&floor<-1.6;if(dt>0){clock+=dt;const sp=Math.sin(h.pitch),cp=Math.cos(h.pitch),s=Math.sin(h.yaw),q=Math.cos(h.yaw),nose=h.y+BODY.nose*sp,tail=h.y+BODY.tail*sp;
    if(!on)stage=0;else if(stage===0){if(h.leaps||h.air&&h.vy>0){stage=1;clock=0;owed.fill(0);}}
    /** Where the body goes through the line: ahead of its middle (m). */const cutAt=()=>{const d=Math.abs(sp)<.09?0:clamp(-h.y/sp,BODY.tail,BODY.nose);cx=h.x+s*cp*d;cz=h.z+q*cp*d;};
    if(stage===1){if(!h.leaps&&!h.air)stage=0;else if(nose>.02){stage=2;clock=0;const v=Math.hypot(h.vx,h.vy,h.vz);k=force(v,h.vy);flat=0;cutAt();born(0,cx,cz,h.yaw,t,k,0,Math.hypot(h.vx,h.vz),.95);throwUp(due(0,60*share),h,t,false);kick=k;heard('out',k,0);}}
    if(stage===2){cutAt();const c=dt/Math.max(.10,(BODY.nose-BODY.tail)/Math.max(8,h.speed));throwUp(due(0,120*share*c*(.4+.6*k)),h,t,false);billow(due(1,13*share*c),h,t,false);drag(due(2,34*share*c),due(3,7*share*c),h,t,floor+.3,false);if(h.air&&tail>.05||clock>.5){stage=3;clock=0;}}
    if(stage===3||stage===2){/* threads: much at first, then only single drops */const run=stage===2?.8:Math.exp(-clock*4.6)*(1-smooth((clock-LAST.drip)/.3));if(h.air&&run>.01){for(let i=0;i<BODY.drips.length;i++){const c=due(4,58*share*run*dt*(i<3?1.25:.9));for(let j=0;j<c;j++){const D=BODY.drips[i],y0=D[1]*(.55+.45*r()),x0=D[0]*(.45+.55*r()),z0=D[2]+(r()-.5)*.7,f=z0*cp-y0*sp,x=h.x+q*x0+s*f,y=h.y+y0*cp+z0*sp,z=h.z-s*x0+q*f;if(y<.08)continue;const m=.74+.17*r();put(r()<.35+.4*run?THREAD:DROP,x,y,z,h.vx*m+q*x0*.5,h.vy*m*.7-.4,h.vz*m-s*x0*.5,(.013+.020*r()),stage===2?.75:.95,t);}}}}
    if(stage===3){const low=Math.min(nose,h.y-.30);if(!h.air||h.vy<0&&low<0){stage=4;clock=0;const v=Math.hypot(h.vx,h.vy,h.vz);k=force(v,h.vy);flat=flatness(h.pitch);cutAt();if(flat>.5){cx=h.x+s*.4;cz=h.z+q*.4;}born(1,cx,cz,h.yaw,t,k,flat,Math.hypot(h.vx,h.vz),.42+.95*flat);throwUp(due(0,(80+40*flat)*share),h,t,true);for(let i=0,c=Math.round((9+3*flat)*share);i<c;i++){const a=r()*TAU,w=.5+1.0*r();put(DROP,cx+Math.sin(a)*.12,.25,cz+Math.cos(a)*.12,Math.sin(a)*w,(3.1+2.3*r())*(.5+.5*k),Math.cos(a)*w,.020+.045*r(),1.7,t+.36+.16*r());}if(!calm)nodV=1.6*k*(1+.35*flat);kick=-.6*k;heard('in',k,flat);}}
    if(stage===4){const c=dt/Math.max(.12,(BODY.nose-BODY.tail)/Math.max(8,h.speed));if(clock<.22){throwUp(due(0,130*share*c*(.4+.6*k)),h,t,true);billow(due(1,(13+8*flat)*share*c),h,t,true);}/* the air it takes along, less and less */const w=Math.exp(-clock*4.2);drag(due(2,420*share*dt*w*k),due(3,80*share*dt*w*k),h,t,floor+.3,true);if(clock>.75||clock>.35&&(h.air||h.leaps))stage=0;}
    hush+=((stage?1:0)-hush)*(1-Math.exp(-dt*(stage?30:3)));
    // what goes along with it: the bulge before, the shade in the air
    const lift=stage===1?smooth((nose+1.75)/1.7)*(.5+.5*clamp(h.speed/20)):0;bump+=(lift-bump)*(1-Math.exp(-dt*(lift>bump?26:14)));if(bump<.004&&!lift)bump=0;const dark=h.air&&on?smooth(1.12-h.y/5.2)*.62*smooth(h.y/.45+.4):0;shade+=(dark-shade)*(1-Math.exp(-dt*16));if(shade<.004&&!dark)shade=0;
    const b=stage===1||stage===2?1:0;uSpot.value.set(h.x+s*cp*BODY.nose*.72*b,h.z+q*cp*BODY.nose*.72*b,h.yaw,1);uSpotB.value.set(bump,shade,clamp(1-(h.y-.3)/3.6),0);
    // the lens: a soft spring, hardly more than a hand; the fins and the nose
    nodV+=(-150*nod-19*nodV)*dt;nod+=nodV*dt;if(Math.abs(nod)<.0004&&Math.abs(nodV)<.004)nod=nodV=0;kick*=Math.exp(-dt*3.4);const down=h.air&&h.vy<0?.13*smooth(-h.vy/7):h.air?-.07*k:0;tip+=(down-tip)*(1-Math.exp(-dt*(h.air?5:9)));if(!h.air&&Math.abs(tip)<.0005)tip=0;}
   hang=on&&(stage===3&&h.air&&h.vy<0&&h.y<-h.vy*.34||stage===4&&clock<HOLD);
   water.visible=t<site||bump>0||shade>0;spray.visible=t<wet;if(fresh){fresh=false;sa.needsUpdate=sb.needsUpdate=sc.needsUpdate=true;}},
  /** Put somewhere else, or it is folded away: nothing of it goes along. */still(){hang=false;stage=0;bump=shade=nod=nodV=kick=tip=hush=0;site=wet=-1;for(let i=0;i<n;i++)P[i*4+3]=-999;for(let i=0;i<2;i++)A.setW(i,-999);A.needsUpdate=true;fresh=true;water.visible=spray.visible=false;},
  dispose(){wg.dispose();sg.dispose();wm.dispose();sm.dispose();}};}
export type LeapFx=ReturnType<typeof createLeapFx>;
