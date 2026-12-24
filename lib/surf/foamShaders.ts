/** Shaders of the foam (surfFoam.ts says what is what). uFoamTex = foamTexture.ts, uPace = 1, or .5 for reduced motion. */
import { WAVE_GLSL } from './waveShape';

/** Middle (xy) and half sizes (zw) of the roll at D, in H; w = 0 where there is none. */
export const ROLL_GLSL = `vec4 rollAt(float D,float L,float hollow){
 float m=clamp((-1.35-D)/(L+.35),0.,1.),q=smoothstep(mix(.5,L+1.35,hollow),mix(2.2,L+2.9,hollow),-D),hi=waveCrest(D,L),pop=exp(-pow((D+L+2.9)/1.1,2.));
 m*=mix(.55,1.,hollow);vec4 ridge=vec4(1.70+.14*m,.0,.42*sqrt(m),.02+.40*m*m+.24*m)*step(D,-1.35);
 vec4 roll=vec4(.62,.26*hi,1.42,(.74*hi+.42*pop)*mix(.8,1.,hollow));
 return mix(ridge,roll,q);}
`;

/** Turns a slope from the picture into light on a lump. l: 0 = deep crease in the shade, 1 = sunlit. */
const LIGHT = `uniform vec3 uSun,uSunCol,uLow,uFoam,uShade,uBody,uDeep;
// the light on foam stands higher than a low sun does: a heap needs a lit top and a shaded foot, or it is a flat disc
vec3 foamLight(vec3 N,vec3 V,float h,float thin,float dark){
 vec3 S=normalize(uSun+vec3(-.30,.62,.0));float nl=dot(N,S),to=max(dot(-V,uSun),0.);
 float l=.40+.42*nl+.16*N.y+.52*(h-.52)-.40*dark;
 vec3 deep=mix(uShade*.62,uBody*.55,.55),c=mix(deep,uShade*.94,smoothstep(.02,.34,l));c=mix(c,mix(uShade,uFoam,.70),smoothstep(.30,.52,l));c=mix(c,uFoam*mix(vec3(1.),uSunCol,.22),smoothstep(.50,.80,l));
 c=mix(c,mix(uDeep,uShade,.35)*.8,dark*.55*(1.-smoothstep(.35,.85,l)));
 return c+uSunCol*thin*(.10+.55*to*to*to)*(1.-.7*dark);}
float haze(float d){return (1.-exp(-d*.0021))*.75;}
`;
export const BODY_VERT = `${WAVE_GLSL}${ROLL_GLSL}
uniform vec4 uWave,uRun,uBig;uniform float uPace;uniform highp sampler2D uFoamTex;varying vec3 vP,vN;varying vec4 vI,vJ;
float lump(vec2 u){return textureLod(uFoamTex,u,3.).b-.5;}
vec3 at(float a,float D){float H=uWave.x,L=uWave.y,k=4.*uBig.z,z=uRun.z+uWave.z*D*H,t=uRun.x*uPace;vec4 r=rollAt(D,L,uRun.w);float low=1.-smoothstep(.45,.80,r.w),s=a*3.*H*min(r.w*1.3+.2,1.)-t*mix(.5,1.5,1.-low);
  float n=lump(vec2(z,s)/k),m=lump(vec2(z*.5+.7*k,s*.5-t*.12)/k),e=lump(vec2(z*2.,s*2.)/k);
  float grow=1.+mix(.50*n+.75*m+.16*e,.9*n+1.5*m+.3*e,low);r.x+=low*m*.25*step(.03,r.w);
  vec2 o=vec2(-cos(a*3.14159),sin(a*3.14159)*1.12-.12);
  return vec3((r.xy+o*r.zw*vec2(mix(1.,grow,.55),max(grow,.15)))*H,uWave.z*(D*H+(1.-low)*(.75*n+.8*m)*H*sin(clamp(a,0.,1.)*3.14159)));}
void main(){float a=position.x,D=position.y,H=uWave.x,L=uWave.y;vec3 p=at(a,D),pa=at(a+.03,D)-at(a-.03,D),pd=at(a,D+.06)-at(a,D-.06);
 vN=normalize(cross(pd,pa)*uWave.z);vec4 r=rollAt(D,L,uRun.w);if(r.w<.02||D>-1.36)p=vec3(1.74*H,-1.,uWave.z*D*H);
 float low=1.-smoothstep(.45,.80,r.w),x=p.x/H,y=p.y/H;
 // how deep in the tunnel: the end of it stands in the shade of the roof, darkest next to the wall
 float in_=smoothstep(-1.8,-L-1.2,D)*smoothstep(-L-3.8,-L-2.7,D)*(1.-smoothstep(1.35,1.75,x))*(1.-smoothstep(.85,1.05,y));
 float rim=smoothstep(.35,1.0,length(vec2((x-.70)/.95,(y-.30)/.72)));
 vI=vec4(uRun.z+p.z,a*3.*H*min(r.w*1.3+.2,1.)-uRun.x*uPace*mix(.5,1.5,1.-low),D,y);vJ=vec4(in_*mix(.35,1.,rim),low,sin(clamp(a,0.,1.)*3.14159),smoothstep(-1.36,-1.9,D));
 vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const BODY_FRAG = `precision highp float;varying vec3 vP,vN;varying vec4 vI,vJ;uniform vec4 uWave,uRun,uBig;uniform sampler2D uFoamTex;
${LIGHT}
void main(){vec3 V=cameraPosition-vP;float dist=length(V);V/=dist;vec3 N0=normalize(vN);float k=uBig.z;
 vec4 f=texture2D(uFoamTex,vI.xy/(3.*k)),g=texture2D(uFoamTex,vI.xy/(1.2*k)+.37);
 vec2 s=(f.xy-.5)*1.5+(g.xy-.5)*.9;float h=f.b*.62+g.b*.38;
 vec3 A=vec3(0.,0.,1.),B=normalize(cross(A,N0)+vec3(1e-4)),N=normalize(N0+A*s.x-B*s.y*uWave.z);
 float web=f.a*.5+g.a*.5,graze=dot(N0,V);
 // where it stops: lace at the foot, torn fingers at the top of the low ridge, ragged against what is behind
 float foot=1.-smoothstep(-.06,mix(.20,.12,vJ.y),vI.w),cut=max(foot*.95,(1.-smoothstep(.02,.50,graze))*.72);cut=max(cut,vJ.y*smoothstep(.75,1.,vJ.z)*.5);cut=mix(1.,cut,vJ.w);
 float d=web*.62+h*.5-cut*.82,w=max(fwidth(d),.02);float al=smoothstep(-w,w*1.5,d-.02);if(al<.2)discard;
 vec3 c=foamLight(N,V,h,(1.-smoothstep(0.,.22,d))*.6,vJ.x);
 // thin foam lets the water through
 c=mix(mix(uBody,uShade,.45),c,smoothstep(.0,.20,d)*.8+.2);
 c=mix(c,mix(uLow,uBody,.45),haze(dist));gl_FragColor=vec4(c,al);
 #include <colorspace_fragment>
}`;

/** One lump: an eight-sided dome that faces the eye, cut round and ragged by alpha. Born where the lip lands, it stays in its place of the sea while the wave runs on, climbs over the roll and sinks. */
export const LUMP_VERT = `${WAVE_GLSL}${ROLL_GLSL}
uniform vec4 uWave,uRun,uBig;uniform float uPace;attribute vec4 aSeed;varying vec3 vX,vY,vZ,vP;varying vec2 vU;varying vec4 vI;
void main(){float H=uWave.x,L=uWave.y,dir=uWave.z,vp=uWave.w*sqrt(9.81*H/.78),len=L+11.,life=len*H/vp,n=uRun.x/life+aSeed.x,u=fract(n),h=fract(sin(floor(n)*12.98+aSeed.z*78.2)*4375.85),h2=fract(h*57.3),h3=fract(h*913.7);
 float D=-1.42-u*len;vec4 r=rollAt(D,L,uRun.w);float big=smoothstep(.4,.8,r.w),turn=uRun.x*uPace*(.10+.16*h3)+h,a=3.14159*(fract(turn)*.96+.02),edge=sin(a);
 vec3 c=vec3(r.x-cos(a)*r.z*mix(.75,1.,h2),r.y+edge*r.w*(.70+.42*h2*h2),0.)*H;c.z=dir*(D+big*.35*(h3-.3))*H;
 float s=H*mix(.05,.23,big)*mix(.45,1.35,h3*h3)*smoothstep(0.,.03,u)*smoothstep(1.,.86,u)*smoothstep(0.,.35,edge);s*=1.+.12*sin(uRun.x*uPace*2.6+h*20.);
 vec3 wc=(modelMatrix*vec4(c,1.)).xyz,V=normalize(cameraPosition-wc),X=normalize(vec3(V.z,0.,-V.x)),Y=cross(V,X);
 vX=X;vY=Y;vZ=V;vU=position.xy;vP=wc+(X*position.x+Y*position.y+V*position.z)*s;float x=c.x/H,y=c.y/H;
 float in_=smoothstep(-1.8,-L-1.2,D)*smoothstep(-L-3.8,-L-2.7,D)*(1.-smoothstep(1.35,1.75,x))*(1.-smoothstep(.85,1.05,y));
 vI=vec4(h,h2,in_*mix(.35,1.,smoothstep(.35,1.,length(vec2((x-.70)/.95,(y-.30)/.72)))),s/(2.4*uBig.z));
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
export const LUMP_FRAG = `precision highp float;varying vec3 vX,vY,vZ,vP;varying vec2 vU;varying vec4 vI;uniform vec4 uRun;uniform float uPace;uniform sampler2D uFoamTex;
${LIGHT}
void main(){float q=length(vU);vec4 f=texture2D(uFoamTex,vU*vI.w+vI.xy+vec2(0.,uRun.x*uPace*.03)),g=texture2D(uFoamTex,vU*vI.w*2.6+vI.yx);float h=f.b*.6+g.b*.4,d=1.-q-.42*(1.-h)-.22*(1.-g.a),w=max(fwidth(d),.02);
 float al=smoothstep(-w,w*1.5,d);if(al<.2)discard;vec2 b=vU*.95+(f.xy-.5)*1.3+(g.xy-.5)*.8;vec3 N=normalize(vX*b.x+vY*b.y+vZ*sqrt(max(1.-dot(vU,vU),.05)));float dist=distance(cameraPosition,vP);
 vec3 c=foamLight(N,vZ,h,(1.-smoothstep(0.,.25,d))*.7,vI.z);c=mix(c,mix(uLow,uBody,.45),haze(dist));gl_FragColor=vec4(c,al);
 #include <colorspace_fragment>
}`;

/** aSeed.w: 0 burst inside the tunnel, 1 burst on the beach side, 2 crown of the broken wave, 3 puff blown out of the tunnel's end; 4 to 6 beads: off the lip, off the bursts, off the broken wave. */
export const SPRAY_VERT = `${WAVE_GLSL}${ROLL_GLSL}
uniform highp sampler2D uWaveTab;uniform vec4 uWave,uRun;uniform float uPace;attribute vec4 aSeed;varying vec2 vU;varying vec4 vI,vK;varying vec3 vX,vZ,vP;
void main(){float H=uWave.x,L=uWave.y,dir=uWave.z,kind=aSeed.w,vp=uWave.w*sqrt(9.81*H/.78),q=sqrt(H/2.6),t=uRun.x;vU=position.xy;vX=vec3(1.,0.,0.);vZ=vec3(0.,0.,1.);vI=vK=vec4(0.);
 if(kind<3.5){
  float life=(kind<1.5?mix(.75,1.15,aSeed.y):kind<2.5?mix(1.1,1.8,aSeed.y):mix(1.2,1.9,aSeed.y))*q/uPace,n=t/life+aSeed.x*17.,u=fract(n),age=u*life,h=fract(sin(floor(n)*12.98+aSeed.z*78.2)*4375.85),h2=fract(h*57.3),h3=fract(h*913.7);
  float ht,wd,lean,D,al=1.;vec2 b;float up=1.-pow(1.-2.1*u,2.);up=max(up,.0);
  if(kind<1.5){float side=kind<.5?-1.:1.;D=-1.45-h*h*(L+1.);float power=mix(.35,1.,smoothstep(-L-2.,-2.2,D))*mix(.5,1.,uRun.w);D-=age*vp/H;
   ht=(kind<.5?mix(.12,.40,h2*h2):mix(.22,.72,h2*h2))*power*H;b=vec2(kind<.5?1.44-.10*h3:1.78+.16*h3,-.09);wd=ht*(.50+.45*u)+.06*H;lean=side*(.25+.7*u)*ht*(.5+h3);al=1.-smoothstep(.55,1.,u);}
  else if(kind<2.5){D=-L-2.6-h*8.-age*vp/H*.8;vec4 r=rollAt(D,L,uRun.w);float a=3.14159*(.25+.6*h3);ht=mix(.18,.55,h2*h2)*H*smoothstep(.1,.5,r.w);b=vec2(r.x-cos(a)*r.z*.7,r.y+sin(a)*r.w*.72);wd=ht*(.6+.5*u)+.08*H;lean=(.15+.5*u)*ht;al=1.-smoothstep(.4,1.,u);}
  else{D=-L-1.9+u*(1.4+1.6*h3);b=vec2(.62+.45*(h2-.5),.36+.3*(h3-.4)+.12*u);ht=H*mix(.14,.42,sqrt(u))*(.7+.6*h2);wd=ht;lean=0.;up=1.;al=.55*smoothstep(0.,.2,u)*(1.-u)*(1.-u*.4);}
  vec3 c=vec3(b*H,dir*D*H),wc=(modelMatrix*vec4(c,1.)).xyz,V=cameraPosition-wc;float far=length(V);V/=far;vec3 X=normalize(vec3(V.z,0.,-V.x)),Y=kind>2.5?cross(V,X):vec3(0.,1.,0.);
  float v=position.y;if(kind>2.5)v=v*2.-1.;float top=ht*max(up,.12);vP=wc+X*position.x*wd*(kind>2.5?1.:.55+.6*v)+Y*v*(kind>2.5?ht:top)+vec3(lean*v*v,-lean*sign(lean)*v*v*.25*u,0.);
  al*=smoothstep(.35,1.5,far)*step(.02,top);vI=vec4(h,h2,u,al);vK=vec4(kind>2.5?1.:0.,wd/(2.2*max(1.,q)),max(top,ht*.4)/(2.2*max(1.,q)),smoothstep(-1.8,-L-1.2,D)*(1.-smoothstep(1.3,1.7,b.x))*step(-L-3.,D)*.8);vX=X;vZ=V;
  gl_Position=al<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);return;}
 float life=mix(.7,1.5,aSeed.y),n=t/life+aSeed.x*17.,u=fract(n),age=u*life,h=fract(sin(floor(n)*12.98+aSeed.z*78.2)*4375.85),h2=fract(h*57.3),h3=fract(h*913.7);vec3 p,v;float D,size;
 if(kind<4.5){D=mix(-1.5,.7,h);float b=waveStage(D,L),i=min(floor(b),3.),f=b-i,g=f*f*(3.-2.*f);int s=int(i+.5);vec4 c=mix(texelFetch(uWaveTab,ivec2(49,s),0),texelFetch(uWaveTab,ivec2(49,s+1),0),g);
  p=vec3(c.xy*H,0.);v=vec3(-.5-2.2*h2,1.2+2.6*h3,0.)*q;size=smoothstep(1.1,1.7,b)*mix(.0025,.006,h2*h2);}
 else{D=kind<5.5?-1.42-h*h*(L+1.):mix(-L-1.8,-L-8.,h);vec4 r=rollAt(D,L,uRun.w);float in_=step(h2,.38);p=kind<5.5?vec3(mix(1.80,1.42,in_)*H,-.02*H,0.):vec3((r.x+r.z*(h2-.4)*.8)*H,(r.y+r.w*.7)*H,0.);
  v=(kind<5.5?vec3(mix(1.6,-1.3,in_)*fract(h2*7.3),2.4+(2.4+1.8*(1.-in_))*h3,(fract(h2*31.)-.5)*1.6):vec3((h2-.45)*3.,2.2+3.*h3*(.4+min(r.w,1.)),(h3-.5)*1.6))*q;size=mix(.0025,.0085,h3*h3*h3);}
 p+=v*age+vec3(0.,-4.9*age*age,0.);p.z+=dir*(D*H-vp*age);size*=H*smoothstep(0.,.12,u)*(1.-u*u);
 vec4 c=viewMatrix*(modelMatrix*vec4(p,1.));float s=max(size,-c.z*.0011*step(.0001,size))*smoothstep(.2,2.5,-c.z);vec3 vv=(viewMatrix*vec4(v.x,v.y-9.8*age,v.z-dir*vp*.4,0.)).xyz;vec2 ax=normalize(vv.xy+1e-4),pq=vec2(position.x,position.y*2.-1.)*s;
 c.xy+=ax*pq.x*2.+vec2(-ax.y,ax.x)*pq.y;vI=vec4(0.,0.,0.,1.);vK=vec4(2.,0.,0.,0.);vP=c.xyz;gl_Position=projectionMatrix*c;}`;
export const SPRAY_FRAG = `precision highp float;varying vec2 vU;varying vec4 vI,vK;varying vec3 vX,vZ,vP;uniform vec4 uRun;uniform sampler2D uFoamTex;
${LIGHT}
void main(){
 if(vK.x>1.5){float y=vU.y*2.-1.,q=vU.x*vU.x+y*y;if(q>1.)discard;gl_FragColor=vec4(mix(uShade,uFoam,.75+.35*y*-1.*sign(-1.)),smoothstep(1.,.55,q));
 #include <colorspace_fragment>
 return;}
 float u=vI.z,round_=vK.x,x=vU.x,v=vU.y;vec2 at=vec2(x*vK.y,v*vK.z*(round_>.5?2.:1.)-u*.35)+vI.xy;vec4 f=texture2D(uFoamTex,at),g=texture2D(uFoamTex,at*2.7+vI.yx);float h=f.b*.6+g.b*.4,d;
 if(round_>.5){float y=v*2.-1.;d=1.-length(vec2(x,y))-.55*(1.-h)-.1*u;}
 else{// every burst has its own fingers: how high the water stands at this place of it
  float fing=textureLod(uFoamTex,vec2(x*.16*(1.+vI.y)+vI.x,vI.y),2.).b*.75+textureLod(uFoamTex,vec2(x*.42+vI.y,vI.x+u*.05),2.).b*.45;
  float top=(.18+.80*fing)*(1.-x*x*x*x)*(1.-.35*x*x);d=(top-v)*1.1-.50*(1.-h)*(.35+v)-(.30*(1.-g.a)+.25)*u*(.4+v)+.08;d*=smoothstep(1.,.75,abs(x));}
 float al=smoothstep(0.,mix(.16,.45,round_),d)*vI.w*(round_>.5?1.:smoothstep(-.02,.16,v)*.96);if(al<.012)discard;
 vec3 V=normalize(vZ),Y=normalize(cross(V,vX));vec2 b=vec2(x*.75,(round_>.5?v*2.-1.:v*1.1-.35)*.8)+(f.xy-.5)*1.4+(g.xy-.5)*.7;vec3 N=normalize(vX*b.x+Y*b.y+V*.75);
 vec3 c=foamLight(N,V,h,(1.-smoothstep(0.,.35,d))*.9,vK.w);gl_FragColor=vec4(mix(c,mix(uLow,uBody,.45),haze(distance(cameraPosition,vP))),al);
 #include <colorspace_fragment>
}`;
