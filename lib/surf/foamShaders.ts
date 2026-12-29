/** Shaders of the foam (surfFoam.ts says what is what). uFoamTex = foamTexture.ts, uPace = 1, or .5 for reduced motion. */
import { WAVE_GLSL } from './waveShape';

// The table already weights drop by g as the lip pitches. Throw it forward first, then let it fall with g squared.
// Spray and the view from below must meet the same edge as the water.
export const LANDING_GLSL = `vec2 lipLanding(float b,float g,float drop){
 float early=b<3.?1.-g:0.;
 return vec2((1.25+1.5*early)*drop,(early-1.)*drop);}
`;
/** How far the edge of the thrown lip stays behind its longest tongues at the place z of the crest (0..1): round tongues, narrower tears between them, no two alike. n = tongues along the 96 m. */
export const EDGE_GLSL = `${LANDING_GLSL}float lipEdge(float z,float n,float t){float w=6.2831853/96.,m=.5+.5*sin(z*w*max(1.,floor(n*.3))+2.),a=sin(z*w*n*.5+1.3*sin(z*w*floor(n*.45+1.))),c=sin(z*w*(n+.5)+1.1*sin(z*w*(n-1.))+t*.35),e=sin(z*w*(1.5*n+1.)+.9*sin(z*w*n)-t*.5);
 return (1.-sqrt(a*a*.96+.04))*(.35+.55*m)+(1.-sqrt(c*c*.95+.05))*(.42-.26*m)+(1.-sqrt(e*e*.92+.08))*.11;}
// where the nose of the lip points at stage b, and how far it is set back (in H); less than nothing = a tongue runs ahead
vec2 lipOut(float b){return normalize(b<2.?mix(vec2(.45,-.89),vec2(.95,-.30),max(b-1.,0.)):mix(vec2(.95,-.30),vec2(.16,-.98),min(b-2.,1.)));}
float lipBack(float z,float n,float t,float b){return smoothstep(1.05,1.7,b)*(1.-smoothstep(3.1,3.6,b))*(lipEdge(z,n,t)*mix(.14,.36,smoothstep(1.3,2.5,b))-.04);}
`;
/** Middle (xy) and half sizes (zw) of the roll at D, in H; w = 0 where there is none. */
export const ROLL_GLSL = `float rollQ(float D,float L,float hollow){return smoothstep(mix(.5,L+1.35,hollow),mix(2.2,L+2.9,hollow),-D);}
vec4 rollAt(float D,float L,float hollow){
 float m=clamp((-1.35-D)/(L+.35),0.,1.),q=rollQ(D,L,hollow),hi=waveCrest(D,L),pop=exp(-pow((D+L+2.9)/1.1,2.));
 m*=mix(.55,1.,hollow);vec4 ridge=vec4((1.66+.16*m)*(1.+uForm[3].z*sin(uForm[3].x*D+uForm[3].y))/* it stays under the lip when the tunnel breathes */,.0,.10*min(m*9.,1.)+.34*sqrt(m),.02+.08*min(m*9.,1.)+.28*m*m+.18*m)*step(D,-1.35);
 vec4 roll=vec4(.62,.26*hi,1.42,(.74*hi+.42*pop)*mix(.8,1.,hollow));
 return mix(ridge,roll,q);}
`;

/** Turns a slope from the picture into light on a lump. l: 0 = deep crease in the shade, 1 = sunlit. */
const SHADE = `// the light on foam stands higher than a low sun does: a heap needs a lit top and a shaded foot, or it is a flat disc
vec3 foamLight(vec3 N,vec3 V,float h,float thin,float dark){
 vec3 S=normalize(uSun+vec3(-.30,.62,.0));float nl=dot(N,S),to=max(dot(-V,uSun),0.);nl=nl<.25?.25+(nl-.25)*.62:nl;/* the side away from the sun is not one flat grey: the sky lights it */
 float l=.44+.52*(nl-.6*S.y)+.08*N.y+.62*(h-.5);
 // foam is light through and through: soft steps, the deep tone only down in the creases and at the dark end of the tunnel
 vec3 lit=uFoam*mix(vec3(1.),uSunCol,.16),dusk=mix(uShade,uZenith,.20)/* shade has the sky's own violet, never stone grey */,half_=mix(dusk,uFoam,.56),low=mix(dusk*.94,uBody,.16);
 vec3 c=mix(low,half_,smoothstep(.06,.42,l));c=mix(c,lit,smoothstep(.40,.82,l));c=mix(c,mix(uShade*.7,uBody*.7,.5),smoothstep(.30,.08,h)*.45);
 c=mix(c,mix(mix(uDeep,uBody,.30)*.62,mix(uShade,uBody,.42)*.86,smoothstep(.22,.74,l)),dark);
 return c+uSunCol*thin*(.10+.55*to*to*to)*(1.-.7*dark);}
`;
/** The light on froth: every heap has a lit crown, a soft side and a blue hollow beside it, whatever way the sheet under it lies. rel = the lean of its heaps, h = their height (.5 = the middle), full = 0 where it is a thin skin. */
const FROTH = `float teal_=0.;/* 1 = foam on the floor of the tunnel: its shade is the wave's own teal, as in the white water it comes from */vec3 froth(vec3 N,vec3 rel,float h,float full){
 vec3 S=normalize(uSun+vec3(-.10,.70,0.)),dusk=mix(mix(uShade,uZenith,.20),mix(uShade,uBody,.5),teal_);float l=.36+.62*dot(rel,S)+1.25*(h-.5)+.26*(dot(N,S)-.55);
 vec3 c=mix(mix(uBody,dusk,.74)*.94,mix(dusk,uFoam,.34),smoothstep(-.22,.34,l));c=mix(c,mix(dusk,uFoam,.76),smoothstep(.26,.62,l));c=mix(c,uFoam*mix(vec3(1.),uSunCol,.12),smoothstep(.56,1.02,l));
 return mix(mix(uBody,c,.45),c,full);}
`;
const LIGHT = `uniform vec3 uSun,uSunCol,uLow,uZenith,uFoam,uShade,uBody,uDeep;
${SHADE}float haze(float d){return (1.-exp(-d*.0021))*.75;}
`;
/**
 * The foam that lies on the water behind and in front of the broken wave, for surfWave.ts: heaps with a lit and a shaded side, holes the water shows through, lace where it is old.
 * p = place on the sea floor (metres, x along the crest; it wraps at 96), so the foam stays where it was made. The three layers are turned against each other: nothing lines up, nothing repeats.
 */
export const FOAM_FIELD = `uniform sampler2D uFoamTex;
${FROTH}vec3 foamField(vec3 water,vec2 p,float dens,vec3 N,vec3 V,float dist,float t,float k){
 vec2 q=p/96./k;const vec2 a1=vec2(8.,3.),a2=vec2(-3.,8.),b1=vec2(20.,-13.),b2=vec2(13.,20.),c1=vec2(41.,58.),c2=vec2(-58.,41.);
 vec4 A=texture2D(uFoamTex,vec2(dot(q,a1),dot(q,a2))+t*.0031),B=texture2D(uFoamTex,vec2(dot(q,b1),dot(q,b2))+(A.xy-.5)*.10-t*.005),C=vec4(.5);
 if(A.b*.42+B.b*.36+dens*.8<.42)return water;/* it cannot show here, whatever the finest layer says */
 float near=1.-smoothstep(12.,38.,dist);if(near>.01)C=mix(C,texture2D(uFoamTex,vec2(dot(q,c1),dot(q,c2))+(B.xy-.5)*.12),near);float by=1.-smoothstep(2.5,7.,dist),thick=smoothstep(.22,.75,dens),h=A.b*.42+B.b*.36+C.b*.22,web=A.a*.30+B.a*.42+C.a*.28;
 // where it is thick it is closed: height rules, the torn picture only where it thins out
 float d=dens*1.02+(h-.50)*mix(1.35,.80,thick)+(web-.45)*mix(.85,.30,thick)-.60-.55*(1.-smoothstep(.05,.26,dens));/* nothing yet where the callers begin (.05): a cut there showed the points of the picture as stairs */
 float film=smoothstep(-.12,.10,d)*(.10+.40*web),al=max(film,smoothstep(-.03,.16+.10*(1.-near)+.16*(1.-smoothstep(.1,.5,dens)),d));if(al<.01)return water;
 vec2 s=(normalize(a1)*(A.x-.5)+normalize(a2)*(A.y-.5))*1.3+(normalize(b1)*(B.x-.5)+normalize(b2)*(B.y-.5))*1.2+(normalize(c1)*(C.x-.5)+normalize(c2)*(C.y-.5))*.9*near;
 if(by>.01){const vec2 e1=vec2(205.,170.),e2=vec2(-170.,205.);vec4 E=texture2D(uFoamTex,vec2(dot(q,e1),dot(q,e2)));s+=(normalize(e1)*(E.x-.5)+normalize(e2)*(E.y-.5))*.7*by;h+=(E.b-.5)*.16*by;}
 vec3 rel=vec3(s.y,0.,s.x);
 return mix(water*(1.-.18*al),froth(N,rel,h,smoothstep(.02,.30,d)),al*mix(.80,.97,smoothstep(.5,2.5,dist)));}
`;
/** Trial numbers (dropped when chosen). */
export const TRY = `uniform vec4 uTry[8];`;
/**
 * White water, cut out of the solid foam (foamSolid.ts), for the sheet of heaps (BODY) and for the wave's own water where it goes over into it: one look on both, so nobody sees where one ends.
 * p = the place in the wave's frame, metres: x to the beach, y up, z along the crest (zs = the same, fixed to the sea). Two sizes of heaps, both grow a little slower than the wave. Along the 96 m
 * of the crest line lies a whole number of blocks, so nothing jumps where it wraps; M = how a block leans along the crest (whole numbers too), or its rows would show.
 */
const WHITE_AT = `${TRY}
uniform highp sampler3D uFoam3;uniform float uPace;const vec2 EYE=vec2(.66,.28);/* the middle of the turn, in H */const vec2 M1=vec2(3.,2.),M2=vec2(-7.,5.);
vec2 blocks(float H){float n=max(floor(uTry[3].w/pow(H,.72)+.5),2.);return vec2(n,floor(uTry[4].x*n)+1.);}
vec3 lies(vec3 p,float n,vec2 m){return vec3(p.xy*n+m*p.z,n*p.z)/96.;}
// the end of the tunnel turns with its water, up the wall, over, and down with the lip; elsewhere the foam lies on the sea while the wave runs on, and tumbles down the front
// E = where the tunnel begins to close (as rollQ has it), in H behind the falling lip
float closes(float L,float hollow){return mix(.5,L+1.35,hollow);}
float turns(float D,float E){return smoothstep(-E+.85,-E-.05,D)*smoothstep(-E-3.2,-E-1.9,D);}
vec3 wheel(vec3 p,float H,float t){float a=t*uTry[4].y,c=cos(a),s=sin(a);vec2 o=p.xy-EYE*H;return vec3(c*o.x-s*o.y,s*o.x+c*o.y,p.z-t*.22);}
`;
export const WHITE = `${WHITE_AT}vec3 back_(vec3 v,float t){float a=t*uTry[4].y,c=cos(a),s=sin(a);return vec3(c*v.x+s*v.y,c*v.y-s*v.x,v.z);}
// lean (xyz) and height of the heaps; the big ones soft, the small ones on their crowns and bent aside by them: no even row of balls. px = the size of a point of the picture, metres
vec4 heaps(vec3 p,float zs,float H,float e,float t,float px){vec2 n=blocks(H);float la=max(log2(max(px*.5*n.x,1e-4)),uTry[4].z),lb=max(log2(max(px*.5*n.y,1e-4)),uTry[4].w);vec4 f=vec4(0.),g=f;
 if(e<1.){vec3 q=vec3(p.x,p.y+t*1.3,zs);vec4 A=textureLod(uFoam3,lies(q,n.x,M1),la);A.rgb-=.5;vec4 B=textureLod(uFoam3,lies(q,n.y,M2)+.37+A.rgb*uTry[5].x,lb);B.rgb-=.5;f=(1.-e)*vec4(A.xy,A.z+dot(A.xy,M1)/n.x,A.a);g=(1.-e)*vec4(B.xy,B.z+dot(B.xy,M2)/n.y,B.a);}
 if(e>0.){vec3 q=wheel(p,H,t);vec4 A=textureLod(uFoam3,q*n.x/96.,la);A.rgb-=.5;vec4 B=textureLod(uFoam3,q.yzx*n.y/96.+.37+A.rgb*uTry[5].x,lb).brga;B.rgb-=.5;f+=e*vec4(back_(A.xyz,t),A.a);g+=e*vec4(back_(B.xyz,t),B.a);}
 float busy=mix(uTry[5].y,1.,smoothstep(.30,.66,f.a));return vec4(f.xyz*uTry[0].z+g.xyz*uTry[0].w*busy,f.a*uTry[1].x+mix(.45,g.a,busy)*(1.-uTry[1].x));}
// the light: a lit crown, a half tone, a shade of the wave's own teal, and where it is thin or deep the turquoise water itself. N = the way the whole mass looks there, s, h = its heaps, p = where (in H). At the end of the
// tunnel sheet, wall and floor look the same way: the light tells of heaps, not of who drew them
vec3 whiteLight(vec3 N,vec3 s,float h,vec3 p,float e,float dir,float thin){vec3 N0=normalize(mix(N,vec3(.12,.42,.80*dir),.90*e));s-=dot(s,N0)*N0;vec3 S=normalize(uSun*vec3(.5,.4,.5)+vec3(uTry[2].x,.80,uTry[2].y*dir));float l=dot(normalize(N0+s),S),k=uTry[1].w-uTry[5].z*e+uTry[2].z*l+uTry[2].w*(h-.5)+e*uTry[5].w*(.8*(p.y-.45)+.5*(p.x-.8));
 vec3 shade=mix(uShade,uBody,uTry[6].x),c=mix(mix(uDeep,uBody,.62),shade,smoothstep(.0,.24,k*mix(.6,1.,smoothstep(uTry[1].y,uTry[1].z,h))));c=mix(c,mix(shade,uFoam,.62),smoothstep(.22,.44,k));c=mix(c,uFoam*mix(vec3(1.),uSunCol,.13),smoothstep(.50,.72,k));
 return mix(c,mix(uBody,uFoam,.34),thin);}
// the whole of it: colour and how much it covers. k = how much foam there is here (0 none, 1 the mass). At the end of the tunnel streaks run through it that follow the turn of the wall: the foam's picture drawn out round the eye, faster than nothing in it, so it is seen to roll
vec4 whiteWater(sampler2D pic,vec3 p,float zs,vec3 N,float k,float e,float H,float dir,float t,float px){vec4 q=heaps(p,zs,H,e,t,px);float h=q.w;vec3 s=q.xyz;
 if(e>0.){vec2 o=p.xy-EYE*H;float r=max(length(o),.02),v=(r+p.z*dir)/H,a=atan(o.x,-o.y)*.15915494+t*uTry[4].y*.15915494,lod=log2(max(px*230./H,1.));
  vec4 A=textureLod(pic,vec2(a+v*uTry[6].y,v*.85-a),lod),B=textureLod(pic,vec2(3.*a+v*uTry[6].y*2.+.3,v*2.1-3.*a)+(A.xy-.5)*.10,lod+1.);float hh=A.b*.5+B.b*.5,lace=A.a*.45+B.a*.55,m=e*mix(uTry[6].z,uTry[6].w,smoothstep(1.,.35,k))*smoothstep(.06,.22,r/H);
  h=mix(h,clamp(hh*1.15+(lace-.5)*.30-.06,0.,1.),m);vec3 er=vec3(o/r,dir);s=mix(s,er*((A.y-.5)*uTry[7].x+(B.y-.5)*uTry[7].y)+vec3(-er.y,er.x,0.)*(A.x-.5)*.6,m*.8);}
 if(k<1.&&e>0.){vec2 o=p.xy-EYE*H;/* its edge reaches out in arms, now here, now there */k+=(textureLod(pic,vec2(2.*(atan(o.x,-o.y)+t*uTry[4].y)*.15915494,.21+t*.017),3.).b-.5)*uTry[7].w*e*k*(1.-k)*4.;}
 float d=k*1.8+(h-.55)*1.25-.84,al=smoothstep(-.04,.14,d);return vec4(whiteLight(N,s,h,p/H,e,dir,(1.-smoothstep(.02,.34,d))*.75),al);}
`;
export const BODY_VERT = `${WAVE_GLSL}${ROLL_GLSL}${WHITE_AT}
uniform vec4 uWave,uRun,uBig;uniform highp sampler2D uFoamTex;varying vec3 vP,vN;varying vec4 vL,vI,vJ;
// the splash outside the lip, where it lands: heaps that stay in their place of the sea and grow while the wave runs on, no two alike, until the broken wave takes them in
vec4 skirtAt(float D,float L,float z,float t){float e=textureLod(uFoamTex,vec2(z*.5,t*.12+.3)/(4.*uBig.z),4.).b,g=textureLod(uFoamTex,vec2(z*1.4,.7-t*.3)/(4.*uBig.z),3.).b,grow=smoothstep(-.80,-2.2,D)*smoothstep(-L-4.2,-L-2.2,D)*mix(.5,1.,uRun.w);
 return vec4(1.86+.24*smoothstep(0.,.6,grow)+.10*(g-.45),-.09,.20+.24*grow+.30*(e-.45),grow*clamp(.25+.75*(e-.45)+.50*(g-.45),.13,.46));}
// the smooth sheet, before any heap: a = 0 its foot in the tunnel, 1 its foot on the beach side
vec4 size_;float roll_;
vec3 sheet(float a,float D){float H=uWave.x,L=uWave.y;bool sk=position.z>.5;float D_=D+uTry[7].z*smoothstep(-L-2.8,-L-.6,D)*step(-L-9.,D);size_=sk?skirtAt(D,L,uRun.z+uWave.z*D*H,uRun.x*uPace):rollAt(D_,L,uRun.w);roll_=sk?.75:rollQ(D_,L,uRun.w);
 float s=sin(clamp(a,0.,1.)*3.14159);return vec3((size_.xy+vec2(-cos(a*3.14159),mix(s,a>.5?s*sqrt(sqrt(s)):s,roll_)*1.12-.12)*size_.zw)*H,uWave.z*D*H);}
void main(){float a=position.x,D=position.y,H=uWave.x,L=uWave.y,t=uRun.x*uPace;bool sk=position.z>.5;float dd=clamp(-.012*D,.03,.20);
 vec3 pa=sheet(a+.03,D)-sheet(a-.03,D),pd=sheet(a,D+dd)-sheet(a,D-dd),p=sheet(a,D);vec4 r=size_;float roll=sk?1.:roll_,low=1.-roll;vN=normalize(cross(pd,pa)*uWave.z);
 float e=sk?0.:turns(D,closes(L,uRun.w));vL=vec4(p,uRun.z+p.z);
 // round heaps on round heaps, pushed out of the sheet: real ones, so they stand before each other and before the light
 vec2 n=blocks(H);float h1=0.,h2=0.,lod=log2(1.+.8*max(-L-3.6-D,0.));/* far back the rows stand wide apart: there only the broad shape */
 if(e<1.){vec3 q=vec3(p.x,p.y+t*1.3,vL.w);h1=(1.-e)*textureLod(uFoam3,lies(q,n.x,M1),1.+lod).a;h2=(1.-e)*textureLod(uFoam3,lies(q,n.y,M2)+.37,1.6+lod).a;}
 if(e>0.){vec3 q=wheel(p,H,t);h1+=e*textureLod(uFoam3,q*n.x/96.,1.).a;h2+=e*textureLod(uFoam3,q.yzx*n.y/96.+.37,1.6).a;}
 float thick=clamp(min(r.z,r.w)*2.6,0.,1.),up=(uTry[0].x*(h1-.42)/n.x+uTry[0].y*(h2-.42)/n.y)*96.*thick*mix(1.,.6,low)*mix(.45,1.,smoothstep(.0,.22,min(a,1.-a)));p+=vN*up;
 if(r.w<.02||!sk&&D>-1.36)p=vec3(1.74*H,-1.,uWave.z*D*H);float x=p.x/H,y=p.y/H;
 // how deep in the tunnel, only for who looks along it: from the beach a shaded, open end was a hole with sky in it
 float in_=smoothstep(-1.45,-1.9,D)*smoothstep(-L-3.8,-L-2.7,D)*(1.-smoothstep(1.50,1.72,x))*(1.-smoothstep(.85,1.05,y));{vec3 cm=cameraPosition-(modelMatrix*vec4(0.,0.,0.,1.)).xyz;in_*=smoothstep(-L-3.,-L-1.6,cm.z*uWave.z/H)*smoothstep(1.95,1.55,cm.x/H)*smoothstep(1.5,1.1,cm.y/H);}
 float under=sk?0.:roll*clamp((2.3-max(x,.6))/1.6,0.,1.)*.60*waveCrest(D,L);/* the water that lies under its front */
 vI=vec4(D,y-under,sin(clamp(a,0.,1.)*3.14159),sk?1.+smoothstep(.03,.12,r.w):smoothstep(-1.36,-1.9,D));vJ=vec4(e,low,sk?0.:in_,thick);
 vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const BODY_FRAG = `precision highp float;precision highp sampler3D;uniform highp vec4 uForm[6];varying vec3 vP,vN;varying vec4 vL,vI,vJ;uniform vec4 uWave,uRun,uBig;uniform sampler2D uFoamTex;
${LIGHT}${WHITE}
void main(){vec3 V=cameraPosition-vP;float dist=length(V);V/=dist;vec3 N0=normalize(vN);float in_=vJ.z;float px=length(fwidth(vP))*.7;vec4 q=heaps(vL.xyz,vL.w,uWave.x,vJ.x,uRun.x*uPace,px);float h=q.w;vec3 c=whiteWater(uFoamTex,vL.xyz,vL.w,N0,1.1,vJ.x,uWave.x,uWave.z,uRun.x*uPace,px).rgb;
 // where it stops: round heaps against what is behind, round toes on the water; old white water opens, creases first
 vec3 s=q.xyz-dot(q.xyz,N0)*N0;float graze=max(dot(normalize(N0+s*.6),V),1.5*dot(N0,V)-.40),d=graze-.03+uTry[3].x*(h-.62)+vJ.x/* in the tunnel its own kind is behind it */;
 float foot=vI.y+(vI.w>1.?.02:.03);d=min(d,foot*uTry[3].y-(1.-h)*.55+vJ.x);
 float old=smoothstep(-uWave.y-3.,-uWave.y-14.,vI.x);d=min(d,h-.95*old+.12);d=min(d,(vI.w>1.?vI.w-1.:vI.w)-(1.-h)*.5);
 float eye=smoothstep(2.8,.7,dist),w=max(fwidth(d),.02)+uTry[3].z;float al=smoothstep(-w*.5,w,d);if(eye>0.)al=clamp(al*(1.-1.1*eye)+(fract(52.983*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5)*.12*eye,0.,1.);if(al<.12)discard;
 c=mix(c,mix(uLow,uBody,.45),haze(dist));gl_FragColor=vec4(c,al*smoothstep(.65,.1,uForm[2].w)/* foam of a wave that is still growing */);
 #include <colorspace_fragment>
}`;
/** One lump: an eight-sided dome that faces the eye, cut round and ragged by alpha. Born where the lip lands, it stays in its place of the sea while the wave runs on, climbs over the roll and sinks. */
export const LUMP_VERT = `${WAVE_GLSL}${ROLL_GLSL}
uniform vec4 uWave,uRun,uBig;uniform float uPace;attribute vec4 aSeed;varying vec3 vX,vY,vZ,vP;varying vec2 vU;varying vec4 vI;
void main(){float H=uWave.x,L=uWave.y,dir=uWave.z,vp=uWave.w*sqrt(9.81*H/.78),len=L+11.,life=len*H/vp,n=uRun.x/life+aSeed.x,u=fract(n),h=fract(sin(floor(n)*12.98+aSeed.z*78.2)*4375.85),h2=fract(h*57.3),h3=fract(h*913.7);
 float D=-1.42-u*len;vec4 r=rollAt(D,L,uRun.w);float big=rollQ(D,L,uRun.w),turn=uRun.x*uPace*(.10+.16*h3)+h,a=3.14159*(fract(turn)*.96+.02),edge=sin(a);
 vec3 c=vec3(r.x-cos(a)*r.z*mix(.86,1.08,h2),r.y+edge*r.w*(mix(.86,.76,big)+.20*h2*h2),0.)*H;c.z=dir*(D+big*.35*(h3-.3))*H;
 float s=H*mix(.055,.105,big)*mix(.45,1.7,h3*h3*h3)*smoothstep(0.,.03,u)*smoothstep(1.,.86,u)*mix(smoothstep(0.,.35,edge),smoothstep(.55,.92,edge),big)/* on the broken wave they stand along its top; on its front they were round stickers */;s*=1.+.12*sin(uRun.x*uPace*2.6+h*20.);s*=mix(1.,.30,smoothstep(-L-4.,-L-11.,D))*smoothstep(2.6,6.5,distance(cameraPosition,(modelMatrix*vec4(c,1.)).xyz));s*=1.-smoothstep(-2.4,-L-1.4,D)*smoothstep(-L-3.8,-L-2.9,D)*(1.-smoothstep(1.4,1.8,c.x/H));
 vec3 wc=(modelMatrix*vec4(c,1.)).xyz,V=normalize(cameraPosition-wc),X=normalize(vec3(V.z,0.,-V.x)),Y=cross(V,X);
 vX=X;vY=Y;vZ=V;vU=position.xy;vP=wc+(X*position.x+Y*position.y+V*position.z)*s;float x=c.x/H,y=c.y/H;
 float in_=smoothstep(-L-.3,-L-1.7,D)*smoothstep(-L-3.8,-L-2.7,D)*(1.-smoothstep(1.35,1.75,x))*(1.-smoothstep(.85,1.05,y));
 vI=vec4(h,h2,in_*mix(.35,1.,smoothstep(.35,1.,length(vec2((x-.70)/.95,(y-.30)/.72)))),s/(2.4*uBig.z));
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
export const LUMP_FRAG = `precision highp float;uniform highp vec4 uForm[6];varying vec3 vX,vY,vZ,vP;varying vec2 vU;varying vec4 vI;uniform vec4 uRun;uniform float uPace;uniform sampler2D uFoamTex;
${LIGHT}${FROTH}
void main(){float q=length(vU);vec4 f=texture2D(uFoamTex,vU*vI.w+vI.xy+vec2(0.,uRun.x*uPace*.03)),g=texture2D(uFoamTex,vU*vI.w*2.6+vI.yx);float h=f.b*.6+g.b*.4,d=1.-q-.55*(1.-h)-.25*(1.-g.a)+.06-.42*smoothstep(.25,-.85,vU.y)/* open below: a heap grows out of the foam, it does not lie on it like a stone */,w=max(fwidth(d),.02);
 float al=smoothstep(-w,w*1.5,d);if(al<.2)discard;vec2 b=vU*.85+(f.xy-.5)*.7+(g.xy-.5)*.4;vec3 N=normalize(vX*b.x+vY*b.y+vZ*sqrt(max(1.-dot(vU,vU),.05))+vec3(0.,.45,0.));float dist=distance(cameraPosition,vP);
 vec3 c=froth(N,(vX*b.x+vY*b.y)*.75+vec3(0.,.12,0.),h,smoothstep(0.,.25,d));if(vI.z>.01)c=mix(c,foamLight(N,vZ,mix(.62,h,smoothstep(0.,.30,d)),0.,vI.z),vI.z);c=mix(c,mix(uLow,uBody,.45),haze(dist));gl_FragColor=vec4(c,al*smoothstep(.65,.1,uForm[2].w)/* foam of a wave that is still growing */);
 #include <colorspace_fragment>
}`;

/** aSeed.w: 0 burst inside the tunnel, 1 burst on the beach side, 2 crown of the broken wave, 3 puff blown out of the tunnel's end; 4 to 6 beads: off the lip, off the bursts, off the broken wave. */
export const SPRAY_VERT = `${WAVE_GLSL}${ROLL_GLSL}${EDGE_GLSL}
uniform highp sampler2D uWaveTab,uWaveArc;uniform vec4 uWave,uRun,uBig;uniform vec3 uSun;uniform float uPace;attribute vec4 aSeed;varying vec2 vU;varying vec4 vI,vK;varying vec3 vX,vZ,vP;
void main(){float H=uWave.x,L=uWave.y,dir=uWave.z,kind=aSeed.w,vp=uWave.w*sqrt(9.81*H/.78),q=sqrt(H/2.6),t=uRun.x;vU=position.xy;vX=vec3(1.,0.,0.);vZ=vec3(0.,0.,1.);vI=vK=vec4(0.);
#if BEADS==0 /* cards and beads are two draws: each gets only its own half of the text */
 {
  float life=(kind<1.5?mix(.75,1.15,aSeed.y):kind<2.5?mix(1.1,1.8,aSeed.y):mix(1.2,1.9,aSeed.y))*q/uPace,n=t/life+aSeed.x*17.,u=fract(n),age=u*life,h=fract(sin(floor(n)*12.98+aSeed.z*78.2)*4375.85),h2=fract(h*57.3),h3=fract(h*913.7);
  float ht,wd,lean,D,al=1.;vec2 b;float up=1.-pow(1.-2.1*u,2.);up=max(up,.0);
  if(kind<1.5){float side=kind<.5?-1.:1.;D=-1.45-h*h*(L+1.);float power=mix(.35,1.,smoothstep(-L-2.,-2.2,D))*mix(.5,1.,uRun.w)*smoothstep(-1.4,-1.85,D-age*vp/H);D-=age*vp/H;
   ht=(kind<.5?mix(.22,.58,h2*h2):mix(.45,1.15,h2*h2))*power*H;b=vec2(kind<.5?1.56-.08*h3:1.92+.20*h3,kind<.5?-.09:.02);wd=(ht*(.34+.40*u)+.05*H)*(.4+.6*max(up,0.));lean=side*(.15+.55*u)*ht*(.4+h3);al=1.-smoothstep(.40,.92,u);}
  else if(kind<2.5){D=-L-2.6-h*8.-age*vp/H*.8;vec4 r=rollAt(D,L,uRun.w);float a=3.14159*(.25+.6*h3);ht=mix(.26,.70,h2*h2)*H*smoothstep(.1,.5,r.w);b=vec2(r.x-cos(a)*r.z*.7,r.y+sin(a)*r.w*1.04);/* it stands on the heaps, not in them */wd=ht*(.75+.6*u)+.10*H;lean=-(.05+.22*u)*ht;al=1.-smoothstep(.4,1.,u);}
  else{D=-L-1.9+u*(1.4+1.6*h3);b=vec2(.62+.45*(h2-.5),.36+.3*(h3-.4)+.12*u);ht=H*mix(.14,.42,sqrt(u))*(.7+.6*h2);wd=ht;lean=0.;up=1.;al=.30*smoothstep(0.,.2,u)*(1.-u)*(1.-u*.4);}
  vec3 c=vec3(b*H,dir*D*H),wc=(modelMatrix*vec4(c,1.)).xyz,V=cameraPosition-wc;float far=length(V);V/=far;vec3 X=normalize(vec3(V.z,0.,-V.x)),Y=kind>2.5?cross(V,X):vec3(0.,1.,0.);
  float v=position.y;if(kind>2.5)v=v*2.-1.;float top=ht*max(up,.12);vP=wc+X*position.x*wd*(kind>2.5?1.:.55+.6*v)+Y*v*(kind>2.5?ht:top)+vec3(lean*v*v,-lean*sign(lean)*v*v*.25*u,0.);
  al*=smoothstep(.9,3.2,far)*step(.02,top);/* a full-height splash must fade before it covers the lens */vI=vec4(h,h2,u,al);float mx=position.x*wd*(kind>2.5?1.:.55+.6*v)+lean*v*v*X.x,my=kind>2.5?v*ht:v*top-abs(lean)*v*v*.25*u;vK=vec4(kind>2.5?1.:0.,vec2(mx,my)/(2.2*max(1.,q)),0.);/* the picture lies on the card in true metres: any other measure bent it into fur */vX=X;vZ=V;
  gl_Position=al<.03?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);}
#else
 if(kind<4.5){// off the edge of the lip: single drops all along it and, now here, now there, a burst from one place; the wind takes them back over the wave
  float j=floor(aSeed.x*8.),sd=fract(aSeed.x*8.),steady=step(.66,aSeed.y),T=mix(1.5+.19*j,mix(.9,1.7,sd),steady),n=t/T+mix(j*.37,aSeed.y*31.,steady),u=fract(n),f0=floor(n),h=fract(sin(f0*12.98+aSeed.z*78.2+sd*31.)*4375.85),h2=fract(h*57.31),h3=fract(h*913.7),h4=fract(h*317.9),hb=fract(sin(f0*7.13+j*3.7)*917.3);
  float late=mix(.45*h4*h4,0.,steady),age=u*T-late,on=mix(step(.25,fract(hb*71.)),1.,steady),D=mix(mix(-L*.35,1.7,hb)+(h+h2-1.)*.42,mix(-L*.3,1.7,h),steady)-vp*max(age+late,0.)/H;/* the drop falls WITH the water of the lip it came off, so its way is counted from the edge as it is now; fixed to the sea it was overtaken and hung inside the tunnel */
  float b=waveStage(D,L),i=min(floor(b),3.),f=b-i,g=f*f*(3.-2.*f),hi=waveCrest(D,L);int s=int(i+.5);float nose=mix(s==2?57.:58.,s==1?57.:58.,s==0?0.:g),kf=fract(nose);int k=int(nose);if(aSeed.z<.70||h4>.30)k+=int((aSeed.z<.70?9.:5.)*fract(h2*7.7));/* also from the underside, up to row 66: that is the edge one sees from the tunnel */float at_=(float(k)-59.)/10.;
  #define ROW(T_,K_) mix(texelFetch(T_,ivec2(K_,s),0),texelFetch(T_,ivec2(K_,s+1),0),g)
  vec2 c=mix(ROW(uWaveTab,k),ROW(uWaveTab,k+1),kf).xy,out_=lipOut(b);float zs=uRun.z+dir*D*H;
  vec3 p=vec3((c*vec2(1.,hi)-out_*exp(-at_*at_)*lipBack(zs,uBig.w,t,b)+lipLanding(b,g,ROW(uWaveArc,k).z))*H,dir*D*H);
  float puff=step(.70,aSeed.z),tuft=puff*step(.30,h4)/* small torn white water that sits on the edge */,thread=step(.65,aSeed.z)*(1.-puff),burst=1.-steady,small=1.-h3;
  vec3 v=(vec3(out_*mix(.15,1.5,h2)*(.5+burst),0.)+vec3(0.,mix(-.5+.5*h4,.3+1.7*h4,burst*step(.4,h2)),(h-.5)*1.8*(.4+burst)))*q*(1.-.7*steady*step(.5,h4));
  if(puff>.5)v=(vec3(out_*.5,0.)*q+vec3(0.,.5+.5*h4,h-.5))*(1.-.45*tuft)-vec3(0.,.75*tuft,0.);p+=v*age;p.x-=puff>.5?0.:mix(.2,.9,small)*age*age;p.y-=mix(mix(1.2,2.6,burst),0.,puff)*age*age;
  float end=smoothstep(1.02,1.35,b)*smoothstep(3.05,2.75,b)*on*step(0.,age),span=T-.45,w=clamp(age/span,0.,1.);
  vec3 wc=(modelMatrix*vec4(p,1.)).xyz,V=cameraPosition-wc;float far=length(V);V/=far;float sunny=pow(max(dot(-V,uSun),0.),5.);
  if(puff>.5){vec3 X=normalize(vec3(V.z,0.,-V.x)),Y=cross(V,X);float R=mix(.07+.26*sqrt(w),.030+.055*sqrt(w),tuft)*(.6+.8*h2)*H;vec2 m=vec2(position.x,position.y*2.-1.)*R;vP=wc+X*m.x+Y*m.y+V*min(R*.9,far*.3)*tuft/* before the water it sits on, which would cut it off straight */;vI=vec4(h,h2,w,max(1.06*(.95*(1.+.35*tuft)*end*smoothstep(0.,.1,w)*(1.-w)*(1.-.4*w)*smoothstep(.5,1.6,far))-.06,0.)/* the last breath of a big soft card shows nothing and covered as many points as the whole */);vK=vec4(1.,m/mix(2.2,1.1,tuft),.35+.65*sunny);vX=X;vZ=V;gl_Position=vI.w<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);return;}
  vec4 e=viewMatrix*vec4(wc,1.);vec3 vv=(viewMatrix*vec4(v.x-age,v.y-1.-4.*age,v.z-dir*vp*.8,0.)).xyz;
  vv.xy+=e.xy*vv.z/max(-e.z,.6);/* a drop moving past the lens streaks out from the centre of the picture */
  vec2 ax=normalize(mix(vv.xy,vec2(.12*(h-.5),-1.),thread*.5)+1e-4);float clear_=smoothstep(.6,1.8,-e.z),r=mix(.007,.050,pow(h3,6.))*q*(1.+.5*burst*h4);
  r=min(max(r,-e.z*.0010),-e.z*.0042);float len_=thread>.5?min(r*mix(8.,16.,h2),-e.z*.028)*(.35+.65*smoothstep(0.,.25,w)):r+min(length(vv.xy)*.011,-e.z*.045)*(.06+.60*h4*h4*h4)/* most of them round, a few drawn out */,wide=thread>.5?r*.55:r;
  e.xy+=ax*position.x*len_+vec2(-ax.y,ax.x)*(position.y*2.-1.)*wide;vI=vec4(h*9.,sunny,w,end*smoothstep(0.,.04,w)*(1.-w*w)*clear_*mix(1.,.6,h4)*mix(1.,.6,thread));vK=vec4(3.,0.,thread,0.);vP=e.xyz;gl_Position=vI.w<.01?vec4(2.,2.,2.,1.):projectionMatrix*e;return;}
 float life=mix(.7,1.5,aSeed.y),n=t/life+aSeed.x*17.,u=fract(n),age=u*life,h=fract(sin(floor(n)*12.98+aSeed.z*78.2)*4375.85),h2=fract(h*57.3),h3=fract(h*913.7);vec3 p,v;float D,size;
 D=kind<5.5?-1.42-h*h*(L+1.):mix(-L-1.8,-L-8.,h);vec4 r=rollAt(D,L,uRun.w);float in_=step(h2,.38);p=kind<5.5?vec3(mix(1.80,1.42,in_)*H,-.02*H,0.):vec3((r.x+r.z*(h2-.4)*.8)*H,(r.y+r.w*.7)*H,0.);
  v=(kind<5.5?vec3(mix(1.6,-1.3,in_)*fract(h2*7.3),2.4+(2.4+1.8*(1.-in_))*h3,(fract(h2*31.)-.5)*1.6):vec3((h2-.45)*3.,2.2+3.*h3*(.4+min(r.w,1.)),(h3-.5)*1.6))*q;size=mix(.0025,.0085,h3*h3*h3);
 p+=v*age+vec3(0.,-4.9*age*age,0.);p.z+=dir*(D*H-vp*age);size*=H*smoothstep(0.,.12,u)*(1.-u*u);
 vec4 c=viewMatrix*(modelMatrix*vec4(p,1.));float s=max(size,-c.z*.0011*step(.0001,size))*smoothstep(.2,2.5,-c.z);vec3 vv=(viewMatrix*vec4(v.x,v.y-9.8*age,v.z-dir*vp*.4,0.)).xyz;vv.xy+=c.xy*vv.z/max(-c.z,.6);vec2 ax=normalize(vv.xy+1e-4);
 s=min(s,-c.z*.0036);float fast=1.+min(length(vv.xy)*.010/max(s,.0004),8.)*(.05+.45*h2*h2);vec2 pq=vec2(position.x,position.y*2.-1.)*s;c.xy+=ax*pq.x*fast+vec2(-ax.y,ax.x)*pq.y;/* drawn out along its way as far as it is fast, never a big one before the lens */vI=vec4(0.,0.,0.,1.);vK=vec4(2.,0.,0.,0.);vP=c.xyz;gl_Position=projectionMatrix*c;
#endif
}`;
export const SPRAY_FRAG = `precision highp float;uniform highp vec4 uForm[6];varying vec2 vU;varying vec4 vI,vK;varying vec3 vX,vZ,vP;uniform vec4 uRun;uniform sampler2D uFoamTex;
${LIGHT}
void main(){
#if BEADS
 if(vK.x>2.5){// a drop off the lip: a bright head and a thin tail. A thread is beaded from the start and parts as it flies
  float y=vU.y*2.-1.,x=vU.x,q=x*x+y*y;if(vK.z>.5){float bead=.5+.5*sin(x*9.+vI.x*3.+sin(x*4.+vI.x)*1.4),w_=mix(.25+.75*bead,bead*1.25-.45,smoothstep(.0,.35,vI.z))*sqrt(max(1.-x*x,0.));q=w_<.05?1.:y*y/(w_*w_);}if(q>=1.)discard;
  vec3 c=mix(mix(uShade,uBody,.22),uFoam,smoothstep(.85,.10,q)*.85);c+=uSunCol*(vI.y*.55+.10)*(1.-.5*q);gl_FragColor=vec4(c,vI.w*(1.-q*q)*.95*smoothstep(.65,.1,uForm[2].w));
  #include <colorspace_fragment>
  return;}
 if(vK.x>1.5){float y=vU.y*2.-1.,x=vU.x,q=x*x+y*y;if(q>1.)discard;gl_FragColor=vec4(mix(mix(uShade,uBody,.35),uFoam,smoothstep(.75,.05,length(vec2(x-.25,y+.2)))),smoothstep(1.,.15,q)*mix(.45,.95,smoothstep(-1.,.4,x))*smoothstep(.65,.1,uForm[2].w));
 #include <colorspace_fragment>
 return;}
 {// mist and tufts at the lip: one look into the picture, no lighting of their own, they carry the light
  vec2 p_=vec2(vU.x,vU.y*2.-1.);float r_=length(p_);if(r_>=1.)discard;vec4 f=texture2D(uFoamTex,vK.yz-vec2(0.,vI.z*.35)+vI.xy);float h_=f.b*.75+f.a*.25,a_=smoothstep(0.,.55,1.-r_-.55*(1.-h_)-.1*vI.z)*vI.w;if(a_<.012)discard;
  gl_FragColor=vec4(mix(mix(uShade,uFoam,smoothstep(.2,.7,h_)),uFoam*.72+uSunCol*.42*vK.w,.70),a_*smoothstep(.65,.1,uForm[2].w));
  #include <colorspace_fragment>
 }
#else
 float u=vI.z,round_=vK.x,x=vU.x,v=vU.y;vec2 at=vK.yz-vec2(0.,u*.35)+vI.xy;vec4 f=texture2D(uFoamTex,at),g=texture2D(uFoamTex,mat2(1.9,-2.3,2.3,1.9)*at+vI.yx);float h=f.b*.6+g.b*.4,d;
 if(round_>.5){float y=v*2.-1.;d=1.-length(vec2(x,y))-.55*(1.-h)-.1*u;}
 else{// every burst has its own fingers: how high the water stands at this place of it
  float fing=textureLod(uFoamTex,vec2(x*.16*(1.+vI.y)+vI.x,vI.y),2.).b*.75+textureLod(uFoamTex,vec2(x*.42+vI.y,vI.x+u*.05),2.).b*.45;
  float top=min((.42+1.05*fing)*(1.-x*x*x*x)*(1.-.35*x*x),.95)/* no finger reaches the end of its card */;d=(top-v)*.9-.34*(1.-h)*(.25+v)-(.40*(1.-g.b)+.22)*u*(.4+v)-.17*(.6-g.a)*(.1+.5*v)+.05;d*=smoothstep(1.,.7,abs(x));}
 float al=smoothstep(0.,mix(.34,.55,round_),d)*vI.w*(round_>.5?1.:smoothstep(.02,.40,v+.30*(1.-x*x)-.16)*.96);if(al<.012)discard;
 vec3 V=normalize(vZ),Y=normalize(cross(V,vX));vec2 b=vec2(x*.75,(round_>.5?v*2.-1.:v*1.1-.35)*.8)+(f.xy-.5)*.8+(g.xy-.5)*.4;vec3 N=normalize(vX*b.x+Y*b.y+V*.75);
 vec3 c=foamLight(N,V,h,(1.-smoothstep(0.,.35,d))*.35,0.);gl_FragColor=vec4(mix(c,mix(uLow,uBody,.45),haze(distance(cameraPosition,vP))),al*smoothstep(.65,.1,uForm[2].w));
 #include <colorspace_fragment>
#endif
}`;
