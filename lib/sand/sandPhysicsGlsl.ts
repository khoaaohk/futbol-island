/**
 * SAND-5: the passes of the sand + water simulation (lib/sand/sandPhysics.ts runs them). Two state textures, 32-bit:
 *  S (sand)  r = height (m), g = packed 0..1, b = wet 0..1, a = sand carried by the water over this cell (m)
 *  W (water) r = depth (m), g = speed through the +x face, b = speed through the +z face (m/s), a = foam 0..1
 * B (static)  r = the untouched beach (m), g = how fast packed sand lets go there (hand-sized pieces: the 'lump' of SAND_FS, worked out once).
 * State is float RGBA32F where it can be drawn to, else the same bits in RGBA32UI (every WebGL2 device can draw to that): `UINT`.
 *
 * Water: shallow-water equations with momentum on a staggered grid (heights at centres, speeds on faces), upwind, as in Stelling &
 * Duinmeijer 2003 and Chentanez & Mueller 2010: fronts steepen and break by themselves, ground steps are walls and weirs, dry cells
 * are exact. Outflow is limited to what a cell holds, so depth never goes negative. Foam where the surface rises faster than a wave
 * can carry (Kennedy et al. 2000's breaking test). The sea edge both sends the waves in and absorbs what comes back.
 * Sand: slides wherever the slope of the FULL gradient passes the angle of repose (not each axis by itself: that made pyramids), and
 * moves along that gradient, so a pile is a round cone. Every exchange is computed identically from both sides: sand is conserved.
 */
import {PHYS_GROUND_GLSL,MAX_WAVES} from './sandPhysicsCore';
export const MAX_SEGS=48;/* SAND-9: one wall is one pass, so every grain follows its nearest piece */
const HEAD=/* glsl */`precision highp float;precision highp int;precision highp sampler2D;precision highp usampler2D;
#ifdef UINT
#define TEX usampler2D
#define RAW(t,p) uintBitsToFloat(texelFetch(t,p,0))
#define OUT uvec4
#define WR(v) floatBitsToUint(v)
#else
#define TEX sampler2D
#define RAW(t,p) texelFetch(t,p,0)
#define OUT vec4
#define WR(v) (v)
#endif
uniform ivec2 uN;uniform float uC,uSea;uniform vec2 uO;
flat in vec2 vT;/* x = drying time (s), y = 1: only copy */
ivec2 cl(ivec2 p){return clamp(p,ivec2(0),uN-1);}
#define AT(t,p) RAW(t,cl(p))
/* SAND-13, BAR: sea on both sides */
#ifdef BAR
#define TOSEA(p) ((float((p).y)+.5)*uC+uO.y<9.5?1.:-1.)
#else
#define TOSEA(p) 1.
#endif
const ivec2 X=ivec2(1,0),Z=ivec2(0,1);const float G=5.,PULL=.22;
/* SAND-13, ROCKS: stones stand in the water: it breaks on them and runs round them. The sand below goes on as sand. HT = the ground the water meets.
 * SAND-12: how high a stone stands here is worked out once, on the CPU (the beach texture's b) */
#ifdef ROCKS
#define HT(p) (AT(uS,p).r+texelFetch(uB,cl(p),0).b)
#else
#define HT(p) AT(uS,p).r
#endif
vec2 pos(ivec2 p){return uO+(vec2(p)+.5)*uC;}
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`;
export const TILE_VS=/* glsl */`precision highp float;in vec3 position;in vec4 aT;uniform vec2 uTiles;flat out vec2 vT;
void main(){vT=aT.zw;gl_Position=vec4(min((aT.xy+position.xy)*uTiles,1.)*2.-1.,0.,1.);}`;
const TUMBLE=/* glsl */`float tumble(float e,float hf,float df){return uC/uDt*.07*e*mix(smoothstep(.8,1.9,abs(e)/uC),smoothstep(.28,.9,abs(e)/uC),smoothstep(.05,.2,hf-uSea))/* on the beach a tongue flattens sooner: a sheet, not a bulge */*smoothstep(.01,.05,df);}
`;
/** speeds -> discharges (m^2/s) on the faces */
export const FLOW_FS=HEAD+/* glsl */`uniform TEX uW,uS;uniform sampler2D uB;uniform float uDt,uMax;layout(location=0) out OUT o;
${TUMBLE}float cap;
float face(float h0,float d0,float h1,float d1,float u,float adv){float hf=max(h0,h1),e0=max(h0+d0,hf),e1=max(h1+d1,hf),df=max(e0,e1)-hf;if(df<3e-4)return 0.;
 u+=uDt*(-adv-G*(e1-e0)/uC);u/=1.+uDt*(.0045*abs(u)/(df*sqrt(sqrt(df))+1e-5)+.02/(1.+df*200.)+.45*(1.-smoothstep(.02,.14,abs(u))));/* the last: slow leftover sloshing dies out, so a calm sea can sleep */float e=e1-e0,q=clamp(u,-cap,cap)*df;/* a face steeper than water can stand tumbles down: it spreads instead of growing spikes */
 return q-tumble(e,hf,df);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=RAW(uW,p);if(vT.y>.5){o=WR(c);return;}
 vec4 R=AT(uW,p+X),L=AT(uW,p-X),U=AT(uW,p+Z),D=AT(uW,p-Z),RD=AT(uW,p+X-Z),LU=AT(uW,p-X+Z);
 if(c.r+R.r+U.r<=0.){o=WR(vec4(c.r,0.,0.,c.a));return;}
 float h=HT(p),hR=HT(p+X),hU=HT(p+Z);
 float u=c.g,w=c.b,wf=.25*(c.b+R.b+D.b+RD.b),uf=.25*(c.g+L.g+U.g+LU.g);
 float au=(u>0.?u*(u-L.g):u*(R.g-u))+(wf>0.?wf*(u-D.g):wf*(U.g-u)),aw=(w>0.?w*(w-D.b):w*(U.b-w))+(uf>0.?uf*(w-L.b):uf*(R.b-w));
 // where it breaks the water churns: eddies smooth the speed (and no ringing behind a front)
 // A cell-to-cell zigzag only dies out while 4 k + 2 s + 8 nu < 2 (k = (wave speed dt / cell)^2, s = (|u| + |w|) dt / cell): over that
 // it grows into a checkerboard. So the speed cap and nu both follow from what k leaves, in every cell
 float room=1.8-4.*G*max(c.r,max(R.r,U.r))*uDt*uDt/(uC*uC);cap=min(uMax,.36*max(.5,room)*uC/uDt);
 {float nu=min(.012+.075*max(smoothstep(.1,.7,c.a),1.-smoothstep(.01,.04,c.r)),max(0.,room-.28/* SAND-18: the tumbling in face() works like that much more gravity: left out, tall fronts grew single spikes (45-80 cm, now under 20) */-2.*(abs(u)+abs(w))*uDt/uC)*.125),kx=1.-step(c.r*R.r,0.),kz=1.-step(c.r*U.r,0.);u+=kx*nu*(L.g+R.g+U.g+D.g-4.*u);w+=kz*nu*(L.b+R.b+U.b+D.b-4.*w);}
 // SAND-12: what the run-up has spent runs home: on the beach a sheet that no longer climbs feels a steeper slope than it lies on (the nearly level back beach would hold it for half a minute). Not in a moat
 {float to=TOSEA(p);if(c.r>0.&&h>uSea-.02&&w*to<.25){float b=h-texelFetch(uB,p,0).r;aw+=/* SAND-18: a shallow sheet that lies level is a pool: nothing pulls it out of its hollow */mix(1.,smoothstep(.001,.014,(hU+U.r-h-c.r)*to/uC),(1.-smoothstep(.05,.1,c.r))*max(smoothstep(-.01,-.022,b),smoothstep(.02,.04,b))/* only in a hollow or between fallen walls: a film on the plain beach runs off as ever */)*to*PULL*uC*smoothstep(-.02,.12,h-uSea)*smoothstep(-.06,-.02,b)*(1.-smoothstep(-.05,.25,w*to));}}
 // open sides: what reaches them leaves (radiation), nothing is held to a level there, so no kink
 {float k=sqrt(G*max(c.r,.01));if(p.x>=uN.x-2)au=(u-L.g)*k-max(0.,-u)*.03*uC/uDt;if(p.x==0)au=(u-R.g)*k+max(0.,u)*.03*uC/uDt;}if(p.y==uN.y-1)aw=(w-D.b)*sqrt(G*max(c.r,.01));
 o=WR(vec4(c.r,face(h,c.r,hR,R.r,u,au/uC),face(h,c.r,hU,U.r,w,aw/uC),c.a));}`;
/** discharges -> new depth, speeds, foam; the sea edge */
export const DEPTH_FS=HEAD+/* glsl */`uniform TEX uW,uS;uniform sampler2D uB;uniform float uDt,uTime,uZone,uWidth;uniform vec4 uWA[${MAX_WAVES}];uniform vec2 uWB[${MAX_WAVES}];uniform int uWaves;uniform float uDraw;layout(location=0) out OUT o;
// WA = crest time, height, span (s), angle; WB = phase, -
vec3 incoming(vec2 q,float dd){vec3 r=vec3(0.);float c=sqrt(G*dd),x=q.x-uO.x-.5*uWidth,z=q.y-uO.y;
#ifdef BAR
 float far=z>.5*float(uN.y)*uC?1.:0.;if(far>.5)z=float(uN.y)*uC-z;
#endif
 for(int i=0;i<${MAX_WAVES};i++){if(i>=uWaves)break;
#ifdef BAR
  if(abs(uWB[i].y-far)>.5)continue;
#endif
  vec4 a=uWA[i];float ph=uWB[i].x,sn=sin(a.w),cs=cos(a.w);
  float lag=.34*sin(x*.42+ph*1.7)+.16*sin(x*1.15+ph),amp=1.+min(1.,.2/a.y)*(.32*sin(x*.5+ph)+.2*sin(x*1.27+ph*2.3));
  float t=(uTime-a.x-(x*sn+z*cs)/c-lag)/a.z,k=1./cosh(min(20.,abs(t*(t<0.?4.4:3.)))),b=1./cosh(min(20.,abs((t-1.05)*3.)));
  // SAND-18: a tall wave carries a narrow crest on its long back: a third more height out at sea, a steep front, a rounded top
  float pk=smoothstep(.2,.7,a.y),c2=1./cosh(min(20.,abs(t*8.5+.3))),e=a.y*amp*((1.-.28*pk)*k*k+.62*pk*c2*c2-.16*b*b);r+=vec3(e,vec2(sn,cs)*2.*(sqrt(G*max(dd+e,.02))-c));}/* the speed a wave of that height really has (long-wave invariant), also for a giant one */
#ifdef BAR
 if(far>.5)r.z=-r.z;
#endif
 return r;}
${TUMBLE}float lim(float d,float a,float b,float c,float e){float s=max(a,0.)+max(-b,0.)+max(c,0.)+max(-e,0.);return s*uDt>d*uC?d*uC/(s*uDt):1.;}
float dface(float h0,float d0,float h1,float d1){float hf=max(h0,h1);return max(max(h0+d0,h1+d1)-hf,0.);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=RAW(uW,p);if(vT.y>.5){o=WR(c);return;}
 vec4 R=AT(uW,p+X),L=AT(uW,p-X),U=AT(uW,p+Z),D=AT(uW,p-Z);
 float zone=1.-(float(p.y)+.5)*uC/uZone;
#ifdef BAR
 zone=max(zone,1.-(float(uN.y-1-p.y)+.5)*uC/uZone);
#endif
 if(c.r+R.r+L.r+U.r+D.r<=0.&&zone<=0.){o=WR(vec4(0.));return;}
 vec4 LL=AT(uW,p-X-X),LD=AT(uW,p-X-Z),LU=AT(uW,p-X+Z),RD=AT(uW,p+X-Z),DD=AT(uW,p-Z-Z),s=RAW(uS,p);
 float k=uDt/uC,m=lim(c.r,c.g,L.g,c.b,D.b),mL=lim(L.r,L.g,LL.g,L.b,LD.b),mR=lim(R.r,R.g,c.g,R.b,RD.b),mU=lim(U.r,U.g,LU.g,U.b,c.b),mD=lim(D.r,D.g,LD.g,D.b,DD.b);
 float qx=c.g*(c.g>0.?m:mR),qz=c.b*(c.b>0.?m:mU),qL=L.g*(L.g>0.?mL:m),qD=D.b*(D.b>0.?mD:m);
 float d=max(0.,c.r+k*(qL-qx+qD-qz)),h=HT(p);
 float hR=HT(p+X),hU=HT(p+Z),fx=dface(h,c.r,hR,R.r),fz=dface(h,c.r,hU,U.r),u=0.,w=0.;
 /* SAND-21: what tumbles down a steep face moves water, not speed: given to the speeds as well it worked like twice the gravity, and tall fronts rang from cell to cell (up to 76 cm) */
 if(fx>3e-4){float a=max(h,hR);u=(qx+(c.g>0.?m:mR)*tumble(max(hR+R.r,a)-max(h+c.r,a),a,fx))/fx;}if(fz>3e-4){float a=max(h,hU);w=(qz+(c.b>0.?m:mU)*tumble(max(hU+U.r,a)-max(h+c.r,a),a,fz))/fz;}
 // the landward edge lets water out and none in: a flood runs off it, nothing comes back
#ifndef BAR
 if(p.y==uN.y-1)w=max(w,0.);
#endif
 // the side columns copy their neighbour's surface: with the radiating faces, a front runs off the side as if the beach went on
 if(p.x==0||p.x==uN.x-1){bool a=p.x==0;vec4 n=a?R:L;float hn=a?hR:HT(p-X),e=n.r+hn;e-=.012*max(0.,e-max(uSea,hn));/* and slowly off it: a flood drains sideways too, never pours in */d=n.r>0.?max(0.,e-h):0.;w=n.b;c.a=n.a;}
 // foam: born where the surface jumps up, carried by the water, thins out into lace
 float rise=(d-c.r)/uDt,f=c.a,cu=c.r>.003?.5*(qx+qL)/max(c.r,.01):0.,cw=c.r>.003?.5*(qz+qD)/max(c.r,.01):0.;cu=clamp(cu,-2.,2.);cw=clamp(cw,-2.,2.);
 f-=k*((cu>0.?cu*(f-L.a):cu*(R.a-f))+(cw>0.?cw*(f-D.a):cw*(U.a-f)));
 float br=smoothstep(.36,.7,rise/sqrt(G*max(d,.03)))*smoothstep(.008,.03,d);f=max(f,br);
 float sp=length(vec2(cu,cw));f=max(f,.75*smoothstep(1.5,2.2,sp)*smoothstep(.01,.03,d));
 f=max(0.,f-uDt*(f*(d>.12?.55:.28)+.03));
 // SAND-12: a sheet sinks into the sand once it has slowed down, sooner the higher the beach (dry sand under it) and unevenly, so it tears into patches;
 // standing on something built it is gone at once; a moat or a dug hole holds its water and loses it over minutes. At sea level the sand is full
 if(h+d>uSea+.008&&d>0.){vec4 bl=texelFetch(uB,p,0);float b=h-bl.r,hi=smoothstep(.03,.34,h-uSea),k=(.003+.004*(1.-s.b)+.045*hi)*(1.-.8*smoothstep(.3,.9,sp))*(.55+.6*min(bl.g,1.6))+.03*smoothstep(.06,.16,b);
  
  // SAND-18: water that stands still a few millimetres deep is a pool, wherever it lies: it soaks away in 15-30 s. (Told by its level or by the ground under it, part of each pool kept the fast rate and drew the rest dry in 8 s.) The rills stay wet while they run
  k*=1.-.75*max(0.,bl.a)*smoothstep(-.002,-.01,b)*smoothstep(.04,.1,sp);
  // SAND-21: ... and the thin rim of a pool stands over the same full sand: at the beach's own rate it drew the pool dry from its edge, 5 mm/s instead of 2
  k=mix(k,.002,smoothstep(.004,.008,max(d,max(max(R.r,L.r),max(U.r,D.r))))*(1.-smoothstep(.2,.4,sp)));
  d-=uDt*mix(k,.0006,(1.-smoothstep(-.15,-.12,b))*step(-.02,bl.a)/* a dug hole, not a scooped hollow */);}if(d<1e-5)d=0.;if(d<3e-4)f*=.9;
 if(zone>0.){float dd=max(.08,uSea-h);vec3 e=incoming(pos(p),dd);float a=zone*zone*min(1.,uDt*22.);if(p.y<2)a=1.;
#ifdef BAR
  if(p.y>=uN.y-2)a=1.;
#endif
 
  d=mix(d,max(0.,uSea-uDraw+e.x-h),a);u=mix(u,e.y,a);w=mix(w,e.z,a);}
 o=WR(vec4(d,u,w,f));}`;
const SLOPE=/* glsl */`
// tan of the steepest slope the UPPER cell can keep; q = its (height, packed, wet, -), under = depth of water at the foot
float repose(vec4 q,float under){float dry=mix(.62,1.5,smoothstep(.12,.4,q.g))+.45*smoothstep(.15,.5,q.b),wet=mix(.42,.8,smoothstep(.12,.5,q.g));
 return mix(dry,wet,smoothstep(.006,.03,under))+/* dry and firm: it stands. Soaked: it only stands while it is whole; softened it leans, sags and rounds, so no teeth and no thin ribs */mix(60.*smoothstep(.55,.66,q.g),60.*smoothstep(.94,.99,q.g)+7.*pow(clamp((q.g-.48)/.46,0.,1.),2.),smoothstep(.45,.8,q.b));}
`;
/** slides + erosion + what the water carries + wetness (stride 1), or only slides between cells `uStride` apart (long slides run fast) */
export const SAND_FS=HEAD+SLOPE+/* glsl */`uniform TEX uW,uS;uniform sampler2D uB,uT;/* SAND-21: 1 where a bucket tower was built: the strongest thing on the beach. It goes from the foot up, in 5-7 s under a giant */uniform float uDt,uErode,uSlim;uniform int uStride;layout(location=0) out OUT o;
// SAND-12: a face to a tile that does not run this step is shut (vT.y = -bits: left 1, right 2, sea side 4, land side 8). Before, this side gave and the
// other never took: sand was lost and made along the sleeping tiles
bool inside(ivec2 p){if(p.x<0||p.y<0||p.x>=uN.x||p.y>=uN.y)return false;
#ifdef ROCKS
 if(texelFetch(uB,p,0).b>.5)return false;/* no sand moves in or out under a stone */
#endif
 int b=int(-vT.y+.5);if(b==0)return true;ivec2 t=(p>>5)-(ivec2(gl_FragCoord.xy)>>5);return !(t.x<0&&(b&1)!=0||t.x>0&&(b&2)!=0||t.y<0&&(b&4)!=0||t.y>0&&(b&8)!=0);}
// sand gained by a from b across one face; t = the slope along the face (height per stride)
float slide(vec4 a,vec4 b,float t,float da,float db,float k){float g=b.r-a.r,m=sqrt(g*g+t*t);if(m<1e-6)return 0.;bool up=g>0.;vec4 hi=up?b:a;float un=up?da:db;
 if(k>0.&&hi.g>.5)hi.g=min(1.,hi.g+.1*k);/* a tower's side stands a good while after the first bites */float T=repose(hi,un)*uC*float(uStride)*(uStride>1?1.05:1.);/* long slides only while it is clearly too steep: the last bit slides cell by cell, so no lip is thrown past the foot */float creep=uStride>1?0.:sign(g)*max(0.,abs(g)-.36*uC)*.05*smoothstep(.01,.05,un)*(1.-smoothstep(.45,.6,hi.g));/* loose sand under water rounds off by itself */
 if(m<=T+.05*uC*float(uStride))return creep;/* grains stick: the last hair of a slide stops, so the sand can sleep */float rate=(uStride>1?.16:mix(.2,.11,smoothstep(.006,.03,un)))*mix(1.,.22,smoothstep(.42,.62,hi.g));/* SAND-12: what still holds together a little slumps slowly, then faster */return rate*(m-T)*g/m+creep;}
// SAND-21: damp sand is the best building sand: only water that MOVES wears it, never wetness, a film or a still pool at its foot. 1 = the sea works here
float works(vec4 w){float s=length(w.gb);return smoothstep(.02,.06,w.r)*mix(.15,1.,smoothstep(.08,.24,w.r))/* small waves only gnaw */*max(smoothstep(.12,.45,s),smoothstep(.2,.32,w.r)*smoothstep(.05,.15,s));}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=RAW(uS,p);if(vT.y>.5){o=WR(c);return;}
#ifdef ROCKS
 if(texelFetch(uB,p,0).b>.5){o=WR(c);return;}
#endif
 int n=uStride;ivec2 sx=X*n,sz=Z*n;
 vec4 R=AT(uS,p+sx),L=AT(uS,p-sx),U=AT(uS,p+sz),D=AT(uS,p-sz);float RU=AT(uS,p+sx+sz).r,RD=AT(uS,p+sx-sz).r,LU=AT(uS,p-sx+sz).r,LD=AT(uS,p-sx-sz).r;
 float tw=c.g>.45||c.b>.3?textureLod(uT,(vec2(p)+.5)/vec2(uN),0.).r:0.;
 vec4 wc=RAW(uW,p),wR=AT(uW,p+sx),wL=AT(uW,p-sx),wU=AT(uW,p+sz),wD=AT(uW,p-sz);
 float gR=0.,gL=0.,gU=0.,gD=0.;
 /* the mask at each face: both sides of a pair see the same */vec4 kf=vec4(0.);if(max(c.g,max(max(R.g,L.g),max(U.g,D.g)))>.5){vec2 q=vec2(p)+.5,e=vec2(.5*float(n),0.),s=1./vec2(uN);kf=vec4(textureLod(uT,(q+e)*s,0.).r,textureLod(uT,(q-e)*s,0.).r,textureLod(uT,(q+e.yx)*s,0.).r,textureLod(uT,(q-e.yx)*s,0.).r);}
 if(inside(p+sx))gR=slide(c,R,.25*(U.r-D.r+RU-RD),wc.r,wR.r,kf.x);if(inside(p-sx))gL=slide(c,L,.25*(U.r-D.r+LU-LD),wc.r,wL.r,kf.y);
 if(inside(p+sz))gU=slide(c,U,.25*(R.r-L.r+RU-LU),wc.r,wU.r,kf.z);if(inside(p-sz))gD=slide(c,D,.25*(R.r-L.r+RD-LD),wc.r,wD.r,kf.w);
 /* SAND-9: soaked sand rounds off: corners and battlements first (small steps along the top), never a whole steep side, and no ribs stay */
 if(n==1&&max(c.b,max(max(R.b,L.b),max(U.b,D.b)))>.3){float a=.022*min(1.,.0025/(uC*uC));vec4 pk4=max(vec4(c.g),vec4(R.g,L.g,U.g,D.g)),a4=a*(1.+3.*smoothstep(vec4(.01),vec4(.05),max(vec4(wc.r),vec4(wR.r,wL.r,wU.r,wD.r)))*(1.-smoothstep(vec4(.45),vec4(.6),pk4)));/* SAND-12: loose sand under water rounds off in seconds: no kite corners, no straight ridges */vec4 wN=vec4(R.b,L.b,U.b,D.b),w=smoothstep(vec4(.3),vec4(.65)/* .3 = this block's own gate: a pair must see the same flow from both sides, or sand is made */,mix(min(vec4(c.b),wN),max(vec4(c.b),wN),.6))/* a dry ledge over a wet foot rounds off too */,g=vec4(R.r-texelFetch(uB,cl(p+X),0).r,L.r-texelFetch(uB,cl(p-X),0).r,U.r-texelFetch(uB,cl(p+Z),0).r,D.r-texelFetch(uB,cl(p-Z),0).r)-(c.r-texelFetch(uB,p,0).r)/* what was built or washed there: the beach's own bars stay */,f=a4*max(w,.6*smoothstep(vec4(.6),vec4(.75),max(vec4(c.b),wN))/* soaked by the sea: a new wall is only damp (.35) */*step(vec4(.45),pk4)*(1.-smoothstep(vec4(.7),vec4(.97),min(vec4(c.g),vec4(R.g,L.g,U.g,D.g)))))/* what the sea has bitten goes on rounding as it dries: no horn stays */*g*exp(-g*g*mix(vec4(3.),vec4(22.),smoothstep(vec4(.75),vec4(.97),pk4)));{/* SAND-12: thin fans and rills even out into the wet beach round them (they faded into nothing before: sand was made and lost there) */float b0=c.r-texelFetch(uB,p,0).r;f+=.0001*uDt/(uC*uC)*g*step(pk4,vec4(.5))*step(vec4(.3),min(vec4(c.b),wN))*step(max(abs(vec4(b0)),abs(g+b0)),vec4(.06));}
  /* SAND-18: loose sand is rounded where it stands steep; a gentle mound or hollow keeps its shape (they blurred away in 8 s, and with them every pool) */f*=mix(smoothstep(vec4(.14),vec4(.45),abs(vec4(R.r,L.r,U.r,D.r)-c.r)/uC),vec4(1.),smoothstep(vec4(.45),vec4(.6),pk4));
  /* SAND-21: a tower that still holds keeps its rim and its battlements */f*=1.-.85*smoothstep(vec4(.6),vec4(.8),pk4)*kf;
  if(inside(p+sx))gR+=f.x;if(inside(p-sx))gL+=f.y;if(inside(p+sz))gU+=f.z;if(inside(p-sz))gD+=f.w;}
 float wk=max(works(wc),max(max(works(wR),works(wL)),max(works(wU),works(wD))));
 float dh=gR+gL+gU+gD,land=max(gR,0.)+max(gL,0.)+max(gU,0.)+max(gD,0.);
 if(n>1){/* SAND-18: with deep water at it standing sand holds first, then lets go in lumps: these four took a wall from whole to gone in 1.2 s under a giant. In shallow
   * water (small and medium waves) they are what they were */
  float SL=uSlim*mix(1.,mix(1.,.03,smoothstep(.58,.8,c.g))*(.4+.6*texelFetch(uB,p,0).g),smoothstep(.28,.42,max(wc.r,max(max(wR.r,wL.r),max(wU.r,wD.r)))));
  {float dp=max(wc.r,max(max(wR.r,wL.r),max(wU.r,wD.r)));SL=mix(SL,uSlim*mix(.01,.015,smoothstep(.26,.45,dp)),tw);}
  SL*=max(wk,.2*(1.-smoothstep(.9,.96,c.g)));/* whole sand with no moving water within 20 cm keeps its hold, however wet; what is bitten already settles slowly */
  // a soaked core with nothing beside it 20 cm off in any direction cannot stay up: it crumbles to a mound, never a spike
  if(uSlim>.5&&c.b>.5&&c.g>.5){float a=c.r-max(max(R.r,L.r),max(U.r,D.r)),e=c.r-max(min(R.r,L.r),min(U.r,D.r));/* (corners the water itself reached go too, slower) */c.g-=uDt*SL*(1.6*smoothstep(.08,.2,a)+.45*smoothstep(.12,.3,e)*smoothstep(.88,.96,c.b));}
  if(uSlim>.5&&c.g>.5){float a=c.r-max(max(R.r,L.r),max(U.r,D.r)),near=max(max(R.b,L.b),max(U.b,D.b));c.g-=uDt*SL*2.6*smoothstep(.02,.1,a)*smoothstep(.5,.75,near);}/* SAND-9: a tip with nothing beside it and a wet foot loses its hold: battlements soften first, no needle is left over a slumped wall */
  // SAND-12: a thin crest over a soaked foot sinks and rounds a little with every wave (measured across it: 20 cm to either side)
  if(uSlim>.5&&c.g>.5){float e=c.r-min(max(R.r,L.r),max(U.r,D.r)),t=c.r-max(min(R.r,L.r),min(U.r,D.r))/* a battlement: lower both ways */,wt=max(max(R.b,L.b),max(U.b,D.b));c.g=max(.45,c.g-uErode*uDt*SL*(.24*smoothstep(.08,.25,e)+.5*smoothstep(.02,.09,t))*smoothstep(.72,.95,wt));}
  // SAND-12: undercut: while the sea works at its foot (soaked, gone soft, a hand lower), standing sand loses its hold from that side inwards, the taller the sooner:
  // a scarp eats its way into a tower as it does into a wall. No water at the foot: it stands as it is
  if(uSlim>.5&&c.g>.5){float a=0.;vec4 q[4]=vec4[4](R,L,U,D);for(int i=0;i<4;i++)a=max(a,smoothstep(.12,.45,c.r-q[i].r)*smoothstep(.95,.995,q[i].b)*(1.-smoothstep(.6,.9,q[i].g)));
   if(a>0.)c.g=max(.45,c.g-uErode*uDt*SL*.21*a*(.4+texelFetch(uB,p,0).g));}
  c.r+=dh;c.g*=1.-clamp(land/.2,0.,1.);o=WR(c);return;}
 float d=wc.r,base=texelFetch(uB,p,0).r;vec2 v=.5*vec2(wc.g+wL.g,wc.b+wD.b);float sp=d>.004?length(v):0.;
 // the bank: fast water at the foot of a slope takes sand from its side (walls are gnawed at the foot, corners round off)
 {vec4 q[4]=vec4[4](R,L,U,D),w4[4]=vec4[4](wR,wL,wU,wD);ivec2 dr[4]=ivec2[4](X,-X,Z,-Z);
  for(int i=0;i<4;i++){if(!inside(p+dr[i]))continue;float g=q[i].r-c.r;if(abs(g)<.6*uC)continue;bool up=g>0.;float dl=up?d:w4[i].r;if(dl<.012)continue;
   // the lower cell's speed from its own faces only, so both sides of the pair see the same number
   vec2 vl=up?vec2(wc.g,wc.b):vec2(w4[i].g,w4[i].b);float hard=up?q[i].g:c.g,s=min(length(vl),mix(1.6,.85,smoothstep(.45,.6,hard)));/* SAND-12: firm sand goes at its own pace, however hard the giant hits: you can watch it go */
   float twf=hard<=.5?0.:i==0?kf.x:i==1?kf.y:i==2?kf.z:kf.w;/* (kf is read only beside firm sand: under .5 one side of a pair may not have it) */
   float m=uErode*uDt*.15*max(0.,s-.12)*min(1.,dl/.06)*min(1.,(abs(g)-.6*uC)/(2.*uC))*mix(1.,.42,hard)*mix(1.,mix(.35,1.,smoothstep(.08,.24,dl)),smoothstep(.6,.9,hard))*mix(1.,.15,twf);dh+=up?m:-m;}}
 // the bed: fast water lifts sand, slow water drops it; only what was built or piled, and a skin of the beach
 float sed=c.a;
 if(d>.004){float built=c.r-base,cap=.075*max(0.,sp-.45)*min(1.,d/.06),can=smoothstep(0.,.04,built)*mix(1.,.3,smoothstep(.3,.8,c.g))*mix(1.,.3,tw);
   if(built<.02){float ch=texelFetch(uB,p,0).a,hol=max(0.,-ch);ch=max(0.,ch);/* the backwash gathers in a few winding rills (rillAt) */
   float vs=v.y*TOSEA(p),l=smoothstep(.12,.35,-vs)*(1.-smoothstep(.05,.12,d)),k=smoothstep(.3,.8,vs);can=max(can,max(l*ch*smoothstep(-.055,-.03,built),.6*k*smoothstep(-.002,.004,built)));cap=max(cap,max(.04*l*ch,.02*k));/* SAND-18: a wave that runs fast over the beach scoops a few hollows (hollowAt), no deeper than their bowl */if(hol>0.)can=max(can,hol*smoothstep(-.15*hol,-.15*hol+.025,built)*smoothstep(.8,1.4,sp));}/* SAND-12: ... and the run-up brings the spare sand of the shallows back up *//* the backwash draws shallow rills in the bare beach; they fill again below */
   if(sed<cap){float e=uErode*uDt*1.7*(cap-sed)*can;c.r-=e;sed+=e;}else{float e=min(sed,uDt*.7*(sed-cap));/* it travels a little: a low fan, not a heap at the foot */c.r+=e;sed-=e;}}
 else if(sed>0.){c.r+=sed;sed=0.;}
 // carried sand rides the water (a little slower than it)
 {float k=uDt/uC,x1=inside(p+X)?clamp(wc.g*k,-.24,.24):0.,x0=inside(p-X)?clamp(wL.g*k,-.24,.24):0.,z1=inside(p+Z)?clamp(wc.b*k,-.24,.24):0.,z0=inside(p-Z)?clamp(wD.b*k,-.24,.24):0.;
  // uses last step's load on every side, so both cells of a face agree
  sed+=(x0>0.?x0*L.a:x0*c.a)-(x1>0.?x1*c.a:x1*R.a)+(z0>0.?z0*D.a:z0*c.a)-(z1>0.?z1*c.a:z1*U.a);}
 c.r+=dh;c.a=sed;
 // packed sand: water on it or against it loosens it, in lumps (some parts hold longer), so walls let go in soft pieces
 {float lump=texelFetch(uB,p,0).g;lump=mix(lump,.65+.35*lump,tw);/* hand-sized pieces and larger: finer ones left ribs and slabs */float lowW=max(max(R.r<c.r-uC?wR.r:0.,L.r<c.r-uC?wL.r:0.),max(U.r<c.r-uC?wU.r:0.,D.r<c.r-uC?wD.r:0.));
  wk=max(wk,works(vec4(d,v,0.)));float wash=(d>.012?.02+.22*max(0.,sp-.2)+.9*pow(max(0.,sp-.55),2.):0.)+(lowW>.012?.025+.09*smoothstep(.02,.2,lowW)+.22*smoothstep(.16,.45,lowW):0.);
  wash=min(wash,mix(.1,.035,smoothstep(.6,.85,c.g)*smoothstep(.22,.4,max(d,lowW))));/* SAND-18: whole sand deep under water holds a moment longer. *//* the giant takes a wall in seconds, not in one: foot first, standing in the water */
  {float L=max(d,lowW);wash=mix(wash,.06*smoothstep(.07,.16,L)+.03*smoothstep(.26,.45,L),tw);}
  wash*=wk;if(c.g>.45)c.g=max(.45,c.g-uErode*uDt*wash*lump*1.45);
  float near=wk;if(c.g>.45&&c.b>.4&&wk<1.){int m=int(.2/uC+.5);ivec2 mx=X*m,mz=Z*m;near=max(near,max(max(works(AT(uW,p+mx)),works(AT(uW,p-mx))),max(works(AT(uW,p+mz)),works(AT(uW,p-mz)))));near=max(near,.2*(1.-smoothstep(.9,.96,c.g)));}
  // a piece gives way as a whole: what is soaked and soft softens the standing sand beside it
  if(c.g>.45&&c.b>.4){vec4 q4=vec4(R.g,L.g,U.g,D.g),up=smoothstep(vec4(.06),vec4(.14),vec4(R.r,L.r,U.r,D.r)-base)*step(vec4(.5),vec4(R.b,L.b,U.b,D.b));vec4 s4=up*max(vec4(0.),c.g-q4);c.g-=near*uErode*uDt*.32*mix(1.,.2,tw)*max(max(s4.x,s4.y),max(s4.z,s4.w))*(.4+lump);}
  c.g*=1.-clamp(land/.25,0.,1.);
  // SAND-12: soaked firm sand holds as one piece: its hold evens out with the standing sand beside it, so no ribs and splinters are left between soft streaks
  if(c.g>.45&&c.b>.5){vec4 q4=vec4(R.g,L.g,U.g,D.g),on=step(vec4(c.r-.3),vec4(R.r,L.r,U.r,D.r))*step(vec4(.44),q4)/* loose ground at its foot is no part of it */;float n4=dot(on,vec4(1.));if(n4>1.)c.g=mix(c.g,max(.45,dot(q4,on)/n4),.12*near*mix(1.,.33,tw)*smoothstep(.5,.8,c.b));}}
 // wet: water on it at once; it creeps a little way up and into dry sand beside it; the sun dries it
 {float up=mix(2.,1.,smoothstep(.6,.8,c.g))/* firm sand draws the wet up a hand's width more */,n4=max(max(R.b-up*max(0.,c.r-R.r),L.b-up*max(0.,c.r-L.r)),max(U.b-up*max(0.,c.r-U.r),D.b-up*max(0.,c.r-D.r))),hw=max(max(wR.r>.004?R.r+wR.r:-9.,wL.r>.004?L.r+wL.r:-9.),max(wU.r>.004?U.r+wU.r:-9.,wD.r>.004?D.r+wD.r:-9.));
  if(d>.0015)c.b=1.;else{float rate=mix(1./95.,1./45.,smoothstep(.08,.5,mix(base,c.r,.3)-uSea));/* dries from the top down (of the beach: a low heap has no pale ring) */c.b=max(0.,c.b-vT.x*rate);if(hw>c.r-.10)c.b=max(c.b,min(.9,c.b+uDt*2.*smoothstep(-.10,.02,hw-c.r)));else if(n4>c.b+.12)c.b+=uDt*.35*(n4-.12-c.b);}}
 o=WR(c);}`;
/** SAND-9: the same slides on the castle as built (dry: no water, no sea): a loose pile lies in the save as it lies on the beach */
export const PLAN_FS=SAND_FS.replace(/AT\(uW,[^()]*\)|RAW\(uW,p\)/g,'vec4(0.)');
/** the tools: one shape a pass (a tower, or up to MAX_SEGS capsule segments of one stroke) */
export const STAMP_FS=HEAD+/* glsl */`uniform TEX uS;uniform sampler2D uB;uniform int uMode,uSegs;uniform vec4 uSeg[${MAX_SEGS}];uniform vec2 uArc[${MAX_SEGS}];uniform vec4 uP,uQ,uKeep;layout(location=0) out OUT o;
float along,seat;
float dist(vec2 q){float b=1e9;along=0.;for(int i=0;i<${MAX_SEGS};i++){if(i>=uSegs)break;vec2 a=uSeg[i].xy,ab=uSeg[i].zw-a;float L2=dot(ab,ab),t=L2>1e-9?clamp(dot(q-a,ab)/L2,0.,1.):0.,d=length(q-a-ab*t);if(d<b){b=d;along=mix(uArc[i].x,uArc[i].y,t);}}return b;}
/* SAND-4's rule: the spade and the smoother keep off standing walls and towers unless the stroke began on one. 1 = firm and built */
float firm(ivec2 p){p=cl(p);return smoothstep(.45,.6,RAW(uS,p).g)*smoothstep(.09,.15,RAW(uS,p).r-texelFetch(uB,p,0).r);}/* SAND-24: from 9 cm, so the smoother wipes the rake's ridges */
float guard(ivec2 p){float f=firm(p);for(int i=0;i<8;i++){float a=float(i)*.7853982;vec2 e=vec2(cos(a),sin(a))/uC;f=max(f,max(firm(p+ivec2(round(e*.13))),.55*firm(p+ivec2(round(e*.26)))));}return 1.-f;}
/* SAND-21: building packs what it stands on and just round it (a worn stump, a slumped heap), and is itself damp, not soaked */
void pack(inout vec4 c,float y,float b,float k){if(y>c.r&&k>.99){c.r=y;c.g=1.;c.b=min(c.b,mix(1.,.4,smoothstep(.04,.3,y-b)));}else if(c.r>b+.03)c.g=max(c.g,k);}
float kern(float q){return q<1.?(1.-q*q)*(1.-q*q):0.;}
float merlon(float a){float f=fract(a);return smoothstep(0.,.1,f)-smoothstep(.55,.65,f);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=RAW(uS,p);o=WR(c);if(vT.y>.5)return;vec2 q=pos(p);
 if(uMode==1){/* bucket tower: P = radius, top height, taper, progress; Q = ground, notches, notch depth */
  float r=length(q-uSeg[0].xy),top=uQ.x+uP.y*uP.w;if(r>uP.x+uC*2.)return;float hgt=max(uP.y,.01);
  // the sides lean in by the taper; one cell of slope at the rim, so it is crisp but not stepped
  float t=1.-smoothstep(uP.x*uP.z-uC*.2,uP.x+uC*.6,r),side=top-(1.-t)*hgt;
  float rim=smoothstep(uP.x*uP.z*.62,uP.x*uP.z*.7,r);if(uQ.y>0.){float a=atan(q.y-uSeg[0].y,q.x-uSeg[0].x)/6.2831853*uQ.y;side-=t>.6?uQ.z*rim*(1.-merlon(a))*uP.w:0.;side-=uQ.z*.35*(1.-rim)*uP.w;}
  if(side>c.r&&t>.0){c.r=side;c.g=1.;c.b=max(c.b,.35);}}
 else if(uMode==2){/* wall: P = half width, height, progress, batter; Q = merlon spacing (0 = smooth), notch depth, -, - */
  float r=dist(q);if(r>uP.x+uP.w+uC)return;float t=1.-smoothstep(uP.x,uP.x+uP.w+uC*.6,r),b=texelFetch(uB,p,0).r,top=b+uP.y*uP.z;
  float y=top-(1.-t)*uP.y;if(uQ.x>0.&&t>.95)y-=uQ.y*uP.z*(1.-merlon(along/uQ.x));if(y>c.r&&t>0.){c.r=y;c.g=1.;c.b=max(c.b,.35);}}
 else if(uMode==3){/* spade: P = radius, depth this step, deepest below the beach, spill; */
  float r=dist(q)/uP.x+(noise(q*5.)-.5)*.22,b=texelFetch(uB,p,0).r;if(r<1.){float e=max(0.,min(uP.y*kern(r)*(.85+.3*noise(q*9.)),c.r-(b-uP.z)));c.r-=e;c.b=max(c.b,min(.6,c.b+e*4.));}
  else if(r<1.5){float e=uP.y*uP.w*(1.-abs(r-1.22)/.28)*(.6+.8*noise(q*13.));if(e>0.){c.r+=e;if(c.g<.55)c.g*=.8;}}}
 else if(uMode==4){/* pour: P = radius, height this step, highest above the beach */
  float r=dist(q)/uP.x;if(r<1.){float b=texelFetch(uB,p,0).r,e=min(uP.y*kern(r),max(0.,b+uP.z-c.r));c.r+=e;c.g*=1.-clamp(e/.02,0.,1.);c.b*=1.-clamp(e/.05,0.,1.);}}
 else if(uMode==5){/* smooth: P = radius, strength 0..1: sand moves between neighbours, none is made */
  if(dist(q)<uP.x+uC*3.){for(int s=1;s<3;s++)for(int i=0;i<4;i++){ivec2 e=(i==0?X:i==1?-X:i==2?Z:-Z)*s,n=p+e;if(n.x<0||n.y<0||n.x>=uN.x||n.y>=uN.y)continue;
    c.r+=(RAW(uS,n).r-RAW(uS,p).r)*.11*uP.y*kern(dist(q+vec2(e)*.5*uC)/uP.x);}
   float k=kern(dist(q)/uP.x);if(c.g<.5)c.g=mix(c.g,.5,k*uP.y*.2);}}
 // ---- SAND-9: today's tools (sandSim.ts / sandDetail.ts shapes), so a castle feels and looks the same on both engines
 else if(uMode==10){/* bucket tower: P = drum edge, side, top (height), share risen; Q = foot radius, foot height, foot start */
  float r=length(q-uSeg[0].xy);if(r>uQ.x+.12)return;float b=texelFetch(uB,p,0).r,f=clamp((uQ.x-r)/(uQ.x-uQ.z),0.,1.),y=b+max(clamp(uP.y*(uP.x-r),0.,uP.z-b),uQ.y*f*f)*uP.w;pack(c,y,b,1.-smoothstep(uQ.x,uQ.x+.12,r));}
 else if(uMode==11){/* a wall along its pieces: P = edge, height, front (m risen), front's length; Q = side, foot height, battlement +-, spacing */
  float r=dist(q);if(r>uP.x+.22)return;float b=texelFetch(uB,p,0).r,u=clamp((uP.z-along)/uP.w,0.,1.),f=clamp((uP.x+.1-r)/.18,0.,1.),top=uP.y+uQ.z*clamp(1.6*cos(along*6.2831853/uQ.w),-1.,1.),y=b+max(min(top,uQ.x*(uP.x-r)),uQ.y*f*f)*u*u*(3.-2.*u);if(u>0.)pack(c,y,b,1.-smoothstep(uP.x+.1,uP.x+.22,r));}
 else if(uMode==12||uMode==13){/* dabs: uSeg = place, amount, direction (9 = none); arc.x = rim thrown; P = radius, floor / height limit; Q = rim radius, mid, half */
  if(length(q-uKeep.xy)<uKeep.z)return;float b=texelFetch(uB,p,0).r,e=0.,m=0.;
  for(int i=0;i<${MAX_SEGS};i++){if(i>=uSegs)break;vec2 a=q-uSeg[i].xy;float L=length(a);e+=uSeg[i].z*kern(L/uP.x);
   if(uMode==12){float w=max(0.,1.-abs(L/uQ.x-uQ.y)/uQ.z);w*=w*(3.-2.*w);if(uSeg[i].w<8.){float k=(a.x*sin(uSeg[i].w)-a.y*cos(uSeg[i].w))/max(L,1e-4);w*=k*k;}m+=uArc[i].x*w;}}
  if(uMode==12){if(uQ.w>.5&&e+m>0.){float g=guard(p);e*=g;m*=g;}float d=min(e,max(0.,c.r-(b-uP.y)));c.r+=m-d;c.g*=max(0.,1.-m*6.);c.g=max(0.,c.g-d*6.);}
  else{e*=clamp((b+uP.y-c.r)/.3,0.,1.);c.r+=e;c.g*=max(0.,1.-e*6.);}}
 else if(uMode==14){/* smooth, at three widths at once: sand moves between neighbours, none is made. P = radius, strength 0..1 */
  if(dist(q)<uP.x+uC*6.)for(int s=1;s<6;s+=2)for(int i=0;i<4;i++){ivec2 e=(i==0?X:i==1?-X:i==2?Z:-Z)*s,n=p+e;if(n.x<0||n.y<0||n.x>=uN.x||n.y>=uN.y)continue;c.r+=(RAW(uS,n).r-RAW(uS,p).r)*.075*uP.y*(uP.z>.5?(1.-firm(p))*(1.-firm(n)):1.)*kern(dist(q+vec2(e)*.5*uC)/uP.x);}}
 else if(uMode==15){/* SAND-24: a rake drawn along its line: the sand under it is levelled (the mean over one tine's width, so older lines go) and pressed into even grooves,
  * one in the middle. The same line twice changes nothing. P = half width, tine to tine, depth; it keeps off walls, towers and the goal */
  if(length(q-uKeep.xy)<uKeep.z)return;float d=1e9,s=0.,w=0.;vec2 n=vec2(1.,0.);
  for(int i=0;i<${MAX_SEGS};i++){if(i>=uSegs)break;vec2 a=q-uSeg[i].xy,ab=uSeg[i].zw-uSeg[i].xy;float L=length(ab);if(L<1e-4)continue;ab/=L;float t=dot(a,ab),e=length(a-ab*clamp(t,0.,L));
   if(e<d){d=e;n=vec2(-ab.y,ab.x);s=dot(a,n)<0.?-e:e;w=1.-smoothstep(0.,.06,max(i==0?-t:0.,i==uSegs-1?t-L:0.));}}
  w*=1.-smoothstep(uP.x,uP.x+uP.y*.4,d);if(w<=0.)return;w*=guard(p);float m=0.,b=texelFetch(uB,p,0).r;
  for(int k=0;k<12;k++){ivec2 e=cl(p+ivec2(round(n*uP.y*((float(k)+.5)/12.-.5)/uC)));m+=clamp(RAW(uS,e).r-texelFetch(uB,e,0).r-c.r+b,-.12,.12)/12.;}
  c.r+=w*(m-uP.z*cos(s/uP.y*6.2831853));c.g=max(c.g,.8*w);/* pressed firm: drawn crisp, the ridges stand */}
 o=WR(c);}`;
/** water keeps its surface when the sand under it was raised by a tool or replaced by an undo (uAll = and, dug under the sea, the hole is full at once: it swirls, it does not boil) */
export const REFIT_FS=HEAD+/* glsl */`uniform TEX uW,uS,uOld;uniform float uAll;uniform vec4 uStir,uPush;layout(location=0) out OUT o;
/* a tool working under water stirs it: uStir = place, radius, spin; uPush = the stroke's own speed */
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=RAW(uW,p);if(vT.y<.5){if(uStir.z>0.&&c.r>.03){vec2 q=(pos(p)-uStir.xy)/uStir.z;float k=exp(-dot(q,q)*2.);c.gb+=k*(uPush.xy+uStir.w*vec2(-q.y,q.x));c.a=max(c.a,.3*k*min(1.,length(uPush.xy)*5.));}float e=RAW(uS,p).r-RAW(uOld,p).r;if(e>0.)c.r=max(0.,c.r-e);else if(uAll>.5&&c.r>.05&&RAW(uOld,p).r+c.r<uSea+.06)c.r-=e;}o=WR(c);}`;
/** what the picture is drawn from: two half-float textures with smooth sampling. A = built height, water surface over the sea, wet, foam; B = flow x, z, packed, carried sand */
export const SHOW_FS=HEAD+/* glsl */`uniform TEX uW,uS;uniform sampler2D uB;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
const ivec2 RING[4]=ivec2[4](ivec2(3,1),ivec2(-1,3),ivec2(-3,-1),ivec2(1,-3));
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 s=RAW(uS,p),w=RAW(uW,p);float e=s.r+w.r;
 if(w.r<.0015){/* dry: the neighbours' surface runs on under the sand, so the water's edge is where the two meet, finer than a cell */
  float a=0.,n=0.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ivec2 q=cl(p+ivec2(i,j));float d=RAW(uW,q).r;if(d>=.0015){a+=RAW(uS,q).r+d;n+=1.;}}
  e=n>0.?min(a/n,s.r+.004):s.r-.02;}
 /* SAND-12 (moved here from the view's pass: that ran over the whole field in every drawn frame, this runs once a step where something moves): churned
  * and deep water shows no single cells and no hard creases, its surface is read a hand's width wide; wet fades into dry, no cut edge */
 else{float k=.85*max(smoothstep(.03,.14,w.r),smoothstep(.25,.7,w.a)*smoothstep(.01,.04,w.r));if(k>.01){float a=0.;for(int i=0;i<4;i++){ivec2 q=cl(p+RING[i]);float d=RAW(uW,q).r;a+=d<.0015?e:RAW(uS,q).r+d;}e=mix(e,a*.25,k);}}
 if(w.r<.02)/* under water all is wet */s.b=mix(s.b,.25*(AT(uS,p+ivec2(-2,-2)).b+AT(uS,p+ivec2(3,-1)).b+AT(uS,p+ivec2(-3,1)).b+AT(uS,p+ivec2(2,2)).b),.65);
 float uL=AT(uW,p-X).g,wD=AT(uW,p-Z).b;
 o0=vec4(s.r-texelFetch(uB,p,0).r,e-uSea,s.b,w.a);o1=vec4(.5*(w.g+uL),.5*(w.b+wD),s.g,s.a);}`;
/** the CPU's small copy: one texel for 4 x 4 cells, two halves side by side. Right half: water surface, flow x, z (depth-weighted), foam. Left half: r = mean built height, g = deepest water, b = water speed + 10 x sand moved (1e-5 m), a = mean packed + 2 when wet but not under water */
export const COPY_FS=HEAD+/* glsl */`uniform TEX uW,uS,uOld,uPlan;uniform sampler2D uB;uniform int uHalf;layout(location=0) out OUT o;
void main(){ivec2 g=ivec2(gl_FragCoord.xy);
 /* SAND-9: the castle as built (mean height over the beach), its packed share */
 if(g.x>=uHalf*2){ivec2 q=ivec2(g.x-uHalf*2,g.y)*4;float a=0.,k=0.,n=0.;for(int j=0;j<4;j++)for(int i=0;i<4;i++){ivec2 p=q+ivec2(i,j);if(p.x>=uN.x||p.y>=uN.y)continue;vec4 s=RAW(uPlan,p);a+=s.r-texelFetch(uB,p,0).r;k+=s.g;n+=1.;}n=max(n,1.);o=WR(vec4(a/n,k/n,0.,0.));return;}
 if(g.x>=uHalf){vec4 a=vec4(0.);float dd=0.,n=0.,e=0.;ivec2 q=ivec2(g.x-uHalf,g.y)*4;
  for(int j=0;j<4;j++)for(int i=0;i<4;i++){ivec2 p=cl(q+ivec2(i,j));vec4 w=RAW(uW,p);float h=RAW(uS,p).r;n+=1.;if(w.r>.003){e+=(h+w.r)*w.r;a.yzw+=w.gba*w.r;dd+=w.r;}else a.x+=h;}
  o=WR(dd>0.?vec4(e,a.yzw)/dd:vec4(a.x/n,0.,0.,0.));return;}
 ivec2 q=g*4;float b=0.,k=0.,d=0.,v=0.,m=0.,wt=0.,n=0.;
 for(int j=0;j<4;j++)for(int i=0;i<4;i++){ivec2 p=q+ivec2(i,j);if(p.x>=uN.x||p.y>=uN.y)continue;vec4 s=RAW(uS,p),w=RAW(uW,p);n+=1.;b+=s.r-texelFetch(uB,p,0).r;k+=s.g;d=max(d,w.r);
  if(w.r>.003)v=max(v,max(abs(w.g),abs(w.b)));m=max(m,abs(s.r-RAW(uOld,p).r));if(w.r<.0015)wt=max(wt,s.b);if(!(abs(s.r)<50.)||!(abs(w.r)<50.)||!(abs(w.g)+abs(w.b)<50.))v=1e6;}
 n=max(n,1.);o=WR(vec4(b/n,d,min(v,9.)+10.*min(floor(m*1e5),999.)+(v>1e5?1e6:0.),k/n+(wt>.02?2.:0.)));}`;
/** S / W written straight from another texture (float data: a load, an undo) or the sea at rest */
export const FILL_FS=HEAD+/* glsl */`uniform sampler2D uB,uFrom;uniform TEX uS;uniform int uMode;layout(location=0) out OUT o;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);float b=texelFetch(uB,p,0).r;
 if(uMode==0)o=WR(vec4(b,.45,b<uSea?1.:0.,0.));/* the untouched beach */
 else if(uMode==1){vec4 f=texelFetch(uFrom,p,0);o=WR(vec4(b+f.r,f.g,f.b,0.));}/* built, packed, wet */
 else if(uMode==3){vec4 f=texelFetch(uFrom,p,0);o=WR(vec4(b+f.r,mod(f.g,32.)/31.,f.b,0.));}/* SAND-9: an undo copy (SNAP_FS): the sand */
 else if(uMode==4){vec4 f=texelFetch(uFrom,p,0);o=WR(vec4(b+f.a,floor(f.g/32.)/31.,0.,0.));}/* ... the castle as built */
 else if(uMode==5){vec4 s=RAW(uS,p);o=WR(vec4(s.r,s.g,.2,0.));}/* the other field's sand: the castle mended */
 else o=WR(vec4(b<uSea?max(0.,uSea-RAW(uS,p).r):0.,0.,0.,0.));}/* the sea at rest */`;
/** SAND-9: the same field at another cell size (the governor's lighter tier): bilinear, all four values */
export const ADOPT_FS=HEAD+/* glsl */`uniform TEX uS;uniform ivec2 uM;layout(location=0) out OUT o;
void main(){vec2 t=gl_FragCoord.xy/vec2(uN)*vec2(uM)-.5,f=fract(t);ivec2 i=ivec2(floor(t)),m=uM-1;
#define Q(a,b) RAW(uS,clamp(i+ivec2(a,b),ivec2(0),m))
 o=WR(mix(mix(Q(0,0),Q(1,0),f.x),mix(Q(0,1),Q(1,1),f.x),f.y));}`;
/** ... and an undo copy (its g holds two packings: never blended) */
export const RESHOT_FS=HEAD+/* glsl */`uniform sampler2D uF;uniform ivec2 uM;layout(location=0) out vec4 o;void main(){o=texelFetch(uF,min(ivec2(gl_FragCoord.xy/vec2(uN)*vec2(uM)),uM-1),0);}`;
export const SNAP_FS=HEAD+/* glsl */`uniform TEX uS,uPlan;uniform sampler2D uB;layout(location=0) out vec4 o;
/* one undo copy: the sand (r height, b wet), the castle as built (a height), both packings in g */void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 s=RAW(uS,p),k=RAW(uPlan,p);float b=texelFetch(uB,p,0).r;o=vec4(s.r+s.a-b,floor(clamp(s.g,0.,1.)*31.+.5)+32.*floor(clamp(k.g,0.,1.)*31.+.5),s.b,k.r-b);}`;
/** For the view's shaders: declare it, then sandNow(p) / sandFlow(p) at plot metres. uPA,uPB = previous, uNA,uNB = now, uMix = blend. */
export const SAND_SAMPLE_GLSL=/* glsl */`uniform sampler2D uPA,uNA,uPB,uNB;uniform float uMix;uniform vec4 uArea;
vec2 sandUv(vec2 p){return (p-uArea.xy)/uArea.zw;}
/* built height over the beach, water surface over the sea, wet, foam */vec4 sandNow(vec2 p){vec2 u=sandUv(p);return mix(texture2D(uPA,u),texture2D(uNA,u),uMix);}
/* flow x, z (m/s), packed, carried sand */vec4 sandFlow(vec2 p){vec2 u=sandUv(p);return mix(texture2D(uPB,u),texture2D(uNB,u),uMix);}
`+PHYS_GROUND_GLSL;
