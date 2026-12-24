/** Shaders of the foam (surfFoam.ts says what is what). uFoamTex = foamTexture.ts, uPace = 1, or .5 for reduced motion. */
import { WAVE_GLSL } from './waveShape';

/** Middle (xy) and half sizes (zw) of the roll at D, in H; w = 0 where there is none. */
export const ROLL_GLSL = `vec4 rollAt(float D,float L,float hollow){
 float m=clamp((-1.35-D)/(L+.35),0.,1.),q=smoothstep(mix(.5,L+1.35,hollow),mix(2.2,L+2.9,hollow),-D),hi=waveCrest(D,L),pop=exp(-pow((D+L+2.9)/1.1,2.));
 m*=mix(.55,1.,hollow);vec4 ridge=vec4((1.66+.16*m)*(1.+uForm[3].z*sin(uForm[3].x*D+uForm[3].y))/* it stays under the lip when the tunnel breathes */,.0,.10*min(m*9.,1.)+.34*sqrt(m),.02+.08*min(m*9.,1.)+.28*m*m+.18*m)*step(D,-1.35);
 vec4 roll=vec4(.62,.26*hi,1.42,(.74*hi+.42*pop)*mix(.8,1.,hollow));
 return mix(ridge,roll,q);}
`;

/** Turns a slope from the picture into light on a lump. l: 0 = deep crease in the shade, 1 = sunlit. */
const SHADE = `// the light on foam stands higher than a low sun does: a heap needs a lit top and a shaded foot, or it is a flat disc
vec3 foamLight(vec3 N,vec3 V,float h,float thin,float dark){
 vec3 S=normalize(uSun+vec3(-.30,.62,.0));float nl=dot(N,S),to=max(dot(-V,uSun),0.);
 float l=.44+.52*(nl-.6*S.y)+.08*N.y+.42*(h-.5);
 // foam is light through and through: soft steps, the deep tone only down in the creases and at the dark end of the tunnel
 vec3 lit=uFoam*mix(vec3(1.),uSunCol,.16),half_=mix(uShade,uFoam,.58),low=mix(uShade*.92,uBody,.16);
 vec3 c=mix(low,half_,smoothstep(.06,.42,l));c=mix(c,lit,smoothstep(.40,.82,l));c=mix(c,mix(uShade*.7,uBody*.7,.5),smoothstep(.30,.08,h)*.45);
 c=mix(c,mix(mix(uDeep,uBody,.30)*.62,mix(uShade,uBody,.42)*.86,smoothstep(.22,.74,l)),dark);
 return c+uSunCol*thin*(.10+.55*to*to*to)*(1.-.7*dark);}
`;
const LIGHT = `uniform vec3 uSun,uSunCol,uLow,uFoam,uShade,uBody,uDeep;
${SHADE}float haze(float d){return (1.-exp(-d*.0021))*.75;}
`;
/**
 * The foam that lies on the water behind and in front of the broken wave, for surfWave.ts: heaps with a lit and a shaded side, holes the water shows through, lace where it is old.
 * p = place on the sea floor (metres, x along the crest; it wraps at 96), so the foam stays where it was made. The three layers are turned against each other: nothing lines up, nothing repeats.
 */
export const FOAM_FIELD = `uniform sampler2D uFoamTex;
${SHADE}
vec3 foamField(vec3 water,vec2 p,float dens,vec3 N,vec3 V,float dist,float t,float k){
 vec2 q=p/96./k;const vec2 a1=vec2(8.,3.),a2=vec2(-3.,8.),b1=vec2(20.,-13.),b2=vec2(13.,20.),c1=vec2(41.,58.),c2=vec2(-58.,41.);
 vec4 A=texture2D(uFoamTex,vec2(dot(q,a1),dot(q,a2))+t*.0031),B=texture2D(uFoamTex,vec2(dot(q,b1),dot(q,b2))+(A.xy-.5)*.10-t*.005),C=texture2D(uFoamTex,vec2(dot(q,c1),dot(q,c2))+(B.xy-.5)*.12);
 float near=1.-smoothstep(12.,45.,dist),h=A.b*.42+B.b*.36+C.b*.22,web=A.a*.30+B.a*.42+C.a*.28,d=dens*.95+(h-.50)*1.35+(web-.45)*mix(1.,.7,dens)-.62;
 float al=smoothstep(-.03,.10+.10*(1.-near),d);if(al<.01)return water;
 vec2 s=normalize(a1)*(A.x-.5)+normalize(a2)*(A.y-.5);s=s*1.3+(normalize(b1)*(B.x-.5)+normalize(b2)*(B.y-.5))*1.2+(normalize(c1)*(C.x-.5)+normalize(c2)*(C.y-.5))*.8*near;
 vec3 n=normalize(N+vec3(s.y,0.,s.x)*1.9);vec3 c=foamLight(n,V,.36+(h-.5)*2.6,(1.-smoothstep(0.,.18,d))*.3,0.);
 return mix(water*(1.-.18*al),mix(mix(uBody,uShade,.55),c,smoothstep(0.,.16,d)*.75+.25),al*.97);}
`;
export const BODY_VERT = `${WAVE_GLSL}${ROLL_GLSL}
uniform vec4 uWave,uRun,uBig;uniform float uPace;uniform highp sampler2D uFoamTex;varying vec3 vP,vN;varying vec4 vI,vJ;varying vec2 vR;
float lump(vec2 u){return (textureLod(uFoamTex,u,3.).b-.45)*.62;}
vec3 at(float a,float D){float H=uWave.x,L=uWave.y,k=4.*uBig.z,z=uRun.z+uWave.z*D*H,t=uRun.x*uPace;vec4 r=rollAt(D,L,uRun.w);float low=1.-smoothstep(.45,.80,r.w),s=a*3.*H*min(r.w*1.3+.2,1.)-t*mix(.5,1.5,1.-low);
  float n=lump(vec2(z,s)/k),m=lump(vec2(z*.5+.7*k,s*.5-t*.12)/k),e=lump(vec2(z*2.,s*2.)/k);
  float grow=1.+mix(.22*n+.55*m,.5*n+1.3*m,low);r.x+=low*m*.25*step(.03,r.w);
  vec2 o=vec2(-cos(a*3.14159),sin(a*3.14159)*1.12-.12);
  return vec3((r.xy+o*r.zw*vec2(mix(1.,grow,.55),max(grow,.15)))*H,uWave.z*(D*H+(1.-low)*(.35*n+.9*m)*H*sin(clamp(a,0.,1.)*3.14159)));}
void main(){float a=position.x,D=position.y,H=uWave.x,L=uWave.y;vec3 p=at(a,D),pa=at(a+.03,D)-at(a-.03,D),pd=at(a,D+.06)-at(a,D-.06);
 vN=normalize(cross(pd,pa)*uWave.z);vec4 r=rollAt(D,L,uRun.w);if(r.w<.02||D>-1.36)p=vec3(1.74*H,-1.,uWave.z*D*H);
 float low=1.-smoothstep(.45,.80,r.w),x=p.x/H,y=p.y/H;
 // how deep in the tunnel: the end of it stands in the shade of the roof, darkest next to the wall
 float in_=smoothstep(-1.45,-1.9,D)*smoothstep(-L-3.8,-L-2.7,D)*(1.-smoothstep(1.50,1.72,x))*(1.-smoothstep(.85,1.05,y));
 vI=vec4(uRun.z+p.z,a*3.*H*min(r.w*1.3+.2,1.)-uRun.x*uPace*mix(.5,1.5,1.-low),D,y);vJ=vec4(in_,low,sin(clamp(a,0.,1.)*3.14159),smoothstep(-1.36,-1.9,D));
 // seen from the front the mass turns round the middle of the tunnel like a wheel: up the wall, over, down with the lip
 float tn=uRun.x*uPace*.55+1.7*length(p.xy-vec2(.66,.28)*H)/H,cs=cos(tn),sn=sin(tn);vec2 e=p.xy-vec2(.66,.28)*H;vR=vec2(cs*e.x-sn*e.y,sn*e.x+cs*e.y);
 vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const BODY_FRAG = `precision highp float;varying vec2 vR;varying vec3 vP,vN;varying vec4 vI,vJ;uniform vec4 uWave,uRun,uBig;uniform sampler2D uFoamTex;
${LIGHT}
void main(){vec3 V=cameraPosition-vP;float dist=length(V);V/=dist;vec3 N0=normalize(vN);float k=uBig.z;
 float fr=smoothstep(.40,.72,abs(N0.z));vec4 f=texture2D(uFoamTex,vI.xy/(3.*k)),g=texture2D(uFoamTex,vI.xy/(1.2*k)+.37),f2=texture2D(uFoamTex,vR/(2.6*k)+.21),g2=texture2D(uFoamTex,vR/(1.1*k)+.63);
 vec2 s=((f.xy-.5)*.9+(g.xy-.5)*.5)*(1.-fr),s2=((f2.xy-.5)*.9+(g2.xy-.5)*.5)*fr;f=mix(f,f2,fr);g=mix(g,g2,fr);float h=f.b*.62+g.b*.38;
 vec3 A=vec3(0.,0.,1.),B=normalize(cross(A,N0)+vec3(1e-4)),N=normalize(N0+A*s.x-B*s.y*uWave.z+vec3(s2,0.));
 float web=f.a*.5+g.a*.5,graze=dot(N0,V);
 // where it stops: lace at the foot, torn fingers at the top of the low ridge, ragged against what is behind
 float foot=1.-smoothstep(-.06,mix(.20,.12,vJ.y),vI.w),cut=max(foot*.95,(1.-smoothstep(.02,.50,graze))*.72);cut=max(cut,vJ.y*smoothstep(.75,1.,vJ.z)*.5);cut=mix(1.,cut,vJ.w);float rad=length(vR)/uWave.x;cut=max(cut,vJ.x*smoothstep(.62,.95,rad)*.92);
 float d=web*.62+h*.5-cut*.82,w=max(fwidth(d),.02);float al=smoothstep(-w,w*1.5,d-.02);if(al<.2)discard;
 vec3 c=foamLight(N,V,mix(.6,h,smoothstep(0.,.25,d)),(1.-smoothstep(0.,.22,d))*.6,0.);
 // the end of the tunnel stands in the shade: dark water between turning heaps, their crowns catch what comes in through the way out, most of it low on the lip's side
 if(vJ.x>.01){float glow=1.-smoothstep(.0,.85,length(vP.xy/uWave.x-vec2(.92,.26))),v=.30+.62*(f.b-.5)+.34*(g.b-.5)+.30*(dot(N,normalize(vec3(.45,.75,.35)))-.55)+.34*glow-.30*smoothstep(.45,.95,rad)+.30*smoothstep(-uWave.y-1.9,-uWave.y+.4,vI.z);
  vec3 e=mix(mix(uDeep,uBody,.30)*.52,mix(uBody,uShade,.45)*.62,smoothstep(.04,.26,v));e=mix(e,mix(uShade,uFoam,.22)*.92,smoothstep(.26,.48,v));e=mix(e,uFoam*mix(vec3(1.),uSunCol,.18),smoothstep(.50,.82,v)*.92);c=mix(c,e,vJ.x);}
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
 vec3 c=vec3(r.x-cos(a)*r.z*mix(.86,1.08,h2),r.y+edge*r.w*(.86+.34*h2*h2),0.)*H;c.z=dir*(D+big*.35*(h3-.3))*H;
 float s=H*mix(.055,.20,big)*mix(.45,1.7,h3*h3*h3)*smoothstep(0.,.03,u)*smoothstep(1.,.86,u)*smoothstep(0.,.35,edge);s*=1.+.12*sin(uRun.x*uPace*2.6+h*20.);s*=1.-smoothstep(-2.4,-L-1.4,D)*smoothstep(-L-3.8,-L-2.9,D)*(1.-smoothstep(1.4,1.8,c.x/H));
 vec3 wc=(modelMatrix*vec4(c,1.)).xyz,V=normalize(cameraPosition-wc),X=normalize(vec3(V.z,0.,-V.x)),Y=cross(V,X);
 vX=X;vY=Y;vZ=V;vU=position.xy;vP=wc+(X*position.x+Y*position.y+V*position.z)*s;float x=c.x/H,y=c.y/H;
 float in_=smoothstep(-L-.3,-L-1.7,D)*smoothstep(-L-3.8,-L-2.7,D)*(1.-smoothstep(1.35,1.75,x))*(1.-smoothstep(.85,1.05,y));
 vI=vec4(h,h2,in_*mix(.35,1.,smoothstep(.35,1.,length(vec2((x-.70)/.95,(y-.30)/.72)))),s/(2.4*uBig.z));
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
export const LUMP_FRAG = `precision highp float;varying vec3 vX,vY,vZ,vP;varying vec2 vU;varying vec4 vI;uniform vec4 uRun;uniform float uPace;uniform sampler2D uFoamTex;
${LIGHT}
void main(){float q=length(vU);vec4 f=texture2D(uFoamTex,vU*vI.w+vI.xy+vec2(0.,uRun.x*uPace*.03)),g=texture2D(uFoamTex,vU*vI.w*2.6+vI.yx);float h=f.b*.6+g.b*.4,d=1.-q-.55*(1.-h)-.25*(1.-g.a)+.06,w=max(fwidth(d),.02);
 float al=smoothstep(-w,w*1.5,d);if(al<.2)discard;vec2 b=vU*.85+(f.xy-.5)*.7+(g.xy-.5)*.4;vec3 N=normalize(vX*b.x+vY*b.y+vZ*sqrt(max(1.-dot(vU,vU),.05)));float dist=distance(cameraPosition,vP);
 vec3 c=foamLight(N,vZ,mix(.62,h,smoothstep(0.,.30,d)),(1.-smoothstep(0.,.25,d))*.7,vI.z);c=mix(c,mix(uLow,uBody,.45),haze(dist));gl_FragColor=vec4(c,al);
 #include <colorspace_fragment>
}`;

/** aSeed.w: 0 burst inside the tunnel, 1 burst on the beach side, 2 crown of the broken wave, 3 puff blown out of the tunnel's end; 4 to 6 beads: off the lip, off the bursts, off the broken wave. */
export const SPRAY_VERT = `${WAVE_GLSL}${ROLL_GLSL}
uniform highp sampler2D uWaveTab;uniform vec4 uWave,uRun;uniform float uPace;attribute vec4 aSeed;varying vec2 vU;varying vec4 vI,vK;varying vec3 vX,vZ,vP;
void main(){float H=uWave.x,L=uWave.y,dir=uWave.z,kind=aSeed.w,vp=uWave.w*sqrt(9.81*H/.78),q=sqrt(H/2.6),t=uRun.x;vU=position.xy;vX=vec3(1.,0.,0.);vZ=vec3(0.,0.,1.);vI=vK=vec4(0.);
 if(kind<3.5){
  float life=(kind<1.5?mix(.75,1.15,aSeed.y):kind<2.5?mix(1.1,1.8,aSeed.y):mix(1.2,1.9,aSeed.y))*q/uPace,n=t/life+aSeed.x*17.,u=fract(n),age=u*life,h=fract(sin(floor(n)*12.98+aSeed.z*78.2)*4375.85),h2=fract(h*57.3),h3=fract(h*913.7);
  float ht,wd,lean,D,al=1.;vec2 b;float up=1.-pow(1.-2.1*u,2.);up=max(up,.0);
  if(kind<1.5){float side=kind<.5?-1.:1.;D=-1.45-h*h*(L+1.);float power=mix(.35,1.,smoothstep(-L-2.,-2.2,D))*mix(.5,1.,uRun.w)*smoothstep(-1.4,-1.85,D-age*vp/H);D-=age*vp/H;
   ht=(kind<.5?mix(.22,.58,h2*h2):mix(.45,1.15,h2*h2))*power*H;b=vec2(kind<.5?1.56-.08*h3:1.78+.16*h3,-.09);wd=(ht*(.34+.40*u)+.05*H)*(.4+.6*max(up,0.));lean=side*(.15+.55*u)*ht*(.4+h3);al=1.-smoothstep(.40,.92,u);}
  else if(kind<2.5){D=-L-2.6-h*8.-age*vp/H*.8;vec4 r=rollAt(D,L,uRun.w);float a=3.14159*(.25+.6*h3);ht=mix(.25,.70,h2*h2)*H*smoothstep(.1,.5,r.w);b=vec2(r.x-cos(a)*r.z*.7,r.y+sin(a)*r.w*.72);wd=ht*(.6+.5*u)+.08*H;lean=(.15+.5*u)*ht;al=1.-smoothstep(.4,1.,u);}
  else{D=-L-1.9+u*(1.4+1.6*h3);b=vec2(.62+.45*(h2-.5),.36+.3*(h3-.4)+.12*u);ht=H*mix(.14,.42,sqrt(u))*(.7+.6*h2);wd=ht;lean=0.;up=1.;al=.30*smoothstep(0.,.2,u)*(1.-u)*(1.-u*.4);}
  vec3 c=vec3(b*H,dir*D*H),wc=(modelMatrix*vec4(c,1.)).xyz,V=cameraPosition-wc;float far=length(V);V/=far;vec3 X=normalize(vec3(V.z,0.,-V.x)),Y=kind>2.5?cross(V,X):vec3(0.,1.,0.);
  float v=position.y;if(kind>2.5)v=v*2.-1.;float top=ht*max(up,.12);vP=wc+X*position.x*wd*(kind>2.5?1.:.55+.6*v)+Y*v*(kind>2.5?ht:top)+vec3(lean*v*v,-lean*sign(lean)*v*v*.25*u,0.);
  al*=smoothstep(.35,1.5,far)*step(.02,top);vI=vec4(h,h2,u,al);vK=vec4(kind>2.5?1.:0.,wd/(2.2*max(1.,q)),max(top,ht*.4)/(2.2*max(1.,q)),smoothstep(-1.8,-L-1.2,D)*(1.-smoothstep(1.3,1.7,b.x))*step(-L-3.,D)*.0);vX=X;vZ=V;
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
  float top=(.42+1.05*fing)*(1.-x*x*x*x)*(1.-.35*x*x);d=(top-v)*.9-.34*(1.-h)*(.25+v)-(.34*(1.-g.a)+.22)*u*(.4+v)-.17*(.6-g.a)*(.3+v)+.05;d*=smoothstep(1.,.7,abs(x));}
 float al=smoothstep(0.,mix(.34,.55,round_),d)*vI.w*(round_>.5?1.:smoothstep(.02,.40,v+.30*(1.-x*x)-.16)*.96);if(al<.012)discard;
 vec3 V=normalize(vZ),Y=normalize(cross(V,vX));vec2 b=vec2(x*.75,(round_>.5?v*2.-1.:v*1.1-.35)*.8)+(f.xy-.5)*.8+(g.xy-.5)*.4;vec3 N=normalize(vX*b.x+Y*b.y+V*.75);
 vec3 c=foamLight(N,V,h,(1.-smoothstep(0.,.35,d))*.9,vK.w);gl_FragColor=vec4(mix(c,mix(uLow,uBody,.45),haze(distance(cameraPosition,vP))),al);
 #include <colorspace_fragment>
}`;
