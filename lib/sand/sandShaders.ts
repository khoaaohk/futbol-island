/**
 * SANDCASTLE (Dec 21 2026, `lag_sand`): the four shader programs of the sandcastle view (lib/sand/sandRoom.ts). They exist only while
 * the player is building (the island's own frame loop is paused then); nothing here is compiled at island load.
 *  - SAND   the plot's sand: the height field as a mesh; per-pixel normals from the field, 3 comic light bands, a sun shadow marched
 *           through the height field (towers and walls shade the beach), wet / dry colour + a sheen on wet sand, grain;
 *  - WATER  the plot's water surface (sand + water depth): OPAQUE, it draws the sand under itself (refracted by the depth, with
 *           caustics), tints it by depth, then sparkle, white water on wave fronts and a foam lace at the edge;
 *  - OUTER  the beach and sea round the plot, analytic (the same slope, the same sea level), fading at its rim into the island's own
 *           beach and sea (the two colours are read back from the island's frame when you sit down);
 *  - PROP   towers, flags, the goal, crumbs, the brush ring: vertex colour x instance colour, the same light bands.
 * Field texture (one per plot, RGBA float / half float, updated once per sim step): R sand height, G water depth, B wetness, A foam.
 * All positions are in plot metres (x along the shore 0..16, z from the sea 0..12); colours are written as display sRGB (the view
 * draws with tone mapping off).
 */
const COMMON=/* glsl */`
precision highp float;
uniform sampler2D uField;
uniform vec2 uCell;      // one field texel in uv
uniform float uCellM;    // one field cell in metres
uniform float uTime,uSea,uWetTo,uAppear;
uniform vec3 uSandCol,uSeaCol,uSun;
varying vec3 vPos;       // plot metres
varying vec3 vWorld;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float beach(float z){return z<12.?max(-1.3,-.5+.1*z):.7+.03*min(z-12.,8.);}
vec4 fieldAt(vec2 p){return texture2D(uField,p/vec2(16.,12.));}
void dissolve(){if(uAppear<1.&&hash(floor(gl_FragCoord.xy*.5))>uAppear)discard;}
float bands(float l){return .7+.16*smoothstep(.2,.26,l)+.14*smoothstep(.5,.56,l)+.07*smoothstep(.8,.86,l);}
// sand seen from above: p plot xz, h its height, n its normal, wet 0..1, shade 0..1 (in the sun shadow), built = metres above the beach
vec3 sandLook(vec2 p,float h,vec3 n,float wet,float shade,float built,vec3 view){
 float l=max(dot(n,uSun),0.)*(1.-.75*shade);
 vec3 c=uSandCol*mix(vec3(1.),vec3(1.03,.97,.88),smoothstep(.03,.14,built));
 float g=noise(p*42.),sp=step(.982,hash(floor(p*26.)));
 c*=.965+.07*g;c*=1.-.16*sp*(1.-wet);
 c*=1.-.05*smoothstep(.03,.14,built)*smoothstep(.5,.56,fract(h*12.));// packed sand shows its layers
 c*=bands(l);
 c*=mix(vec3(1.),vec3(.7,.66,.6),wet*.9);
 float sheen=pow(max(dot(reflect(-uSun,n),view),0.),18.)*wet*(1.-shade);
 return c+vec3(.9,.95,1.)*smoothstep(.45,.6,sheen)*.2;}
// water of depth d over sand colour 'under'
vec3 waterTint(vec3 under,float d){
 vec3 shallow=mix(uSeaCol,vec3(.42,.86,.82),.62),deep=uSeaCol;
 vec3 c=mix(under,shallow,(1.-exp(-d*7.))*.7);
 return mix(c,deep,1.-exp(-d*1.6));}
float caustic(vec2 p){vec2 q=p*2.6+vec2(uTime*.22,uTime*.16);float a=noise(q+noise(q*1.7+uTime*.3)*1.6),b=noise(q*1.9-vec2(uTime*.2,0.));return smoothstep(.62,.9,1.-abs(a-b)*3.2);}
`;
const VERT_HEAD=/* glsl */`
uniform sampler2D uField;
uniform float uSea,uTime;
varying vec3 vPos;varying vec3 vWorld;
`;
export const SAND_VERT=VERT_HEAD+/* glsl */`
void main(){vec4 f=texture2D(uField,position.xz/vec2(16.,12.));vec3 p=vec3(position.x,f.r,position.z);vPos=p;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const SAND_FRAG=COMMON+/* glsl */`
void main(){dissolve();
 vec2 p=vPos.xz;vec4 f=fieldAt(p);float e=uCellM;
 float hl=fieldAt(p-vec2(e,0.)).r,hr=fieldAt(p+vec2(e,0.)).r,hu=fieldAt(p-vec2(0.,e)).r,hd=fieldAt(p+vec2(0.,e)).r;
 vec3 n=normalize(vec3(hl-hr,2.*e,hu-hd));
 // the sun's shadow through the height field: five steps towards the sun
 vec2 dir=normalize(uSun.xz);float rise=uSun.y/length(uSun.xz),sh=0.;
 for(int i=0;i<5;i++){float s=i==0?.1:i==1?.22:i==2?.4:i==3?.66:1.;sh=max(sh,smoothstep(.0,.07,fieldAt(p+dir*s).r-(f.r+rise*s)-.02));}
 vec3 view=normalize(cameraPosition-vWorld);
 vec3 c=sandLook(p,f.r,n,f.b,sh,f.r-beach(p.y),view);
 gl_FragColor=vec4(c,1.);}`;
export const WATER_VERT=VERT_HEAD+/* glsl */`
void main(){vec4 f=texture2D(uField,position.xz/vec2(16.,12.));vec3 p=vec3(position.x,f.r+f.g+(f.g>.003?.004:-.03),position.z);vPos=p;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const WATER_FRAG=COMMON+/* glsl */`
void main(){dissolve();
 vec2 p=vPos.xz;vec4 f=fieldAt(p);float d=f.g;if(d<.004)discard;
 float e=uCellM;vec3 view=normalize(cameraPosition-vWorld);
 // the surface: the field's slope + small ripples
 float sl=fieldAt(p-vec2(e,0.)).r+fieldAt(p-vec2(e,0.)).g,sr=fieldAt(p+vec2(e,0.)).r+fieldAt(p+vec2(e,0.)).g,su=fieldAt(p-vec2(0.,e)).r+fieldAt(p-vec2(0.,e)).g,sd=fieldAt(p+vec2(0.,e)).r+fieldAt(p+vec2(0.,e)).g;
 vec2 rip=vec2(noise(p*5.+vec2(uTime*.7,0.))-.5,noise(p*5.+vec2(7.,uTime*.6))-.5)*.05;
 vec3 n=normalize(vec3(sl-sr+rip.x,2.*e,su-sd+rip.y));
 // the sand under it, refracted by the depth
 vec2 q=p-view.xz/max(view.y,.35)*d*.3+n.xz*d*.4;vec4 g=fieldAt(q);float e2=e;
 vec3 ns=normalize(vec3(fieldAt(q-vec2(e2,0.)).r-fieldAt(q+vec2(e2,0.)).r,2.*e2,fieldAt(q-vec2(0.,e2)).r-fieldAt(q+vec2(0.,e2)).r));
 vec3 under=sandLook(q,g.r,ns,1.,0.,g.r-beach(q.y),view);
 under*=1.+.55*caustic(q)*smoothstep(.0,.07,d)*exp(-d*2.2);
 vec3 c=waterTint(under,d);
 float spec=pow(max(dot(reflect(-uSun,n),view),0.),70.);c+=vec3(1.)*smoothstep(.35,.55,spec)*.55;
 c+=vec3(.08,.1,.1)*pow(1.-max(dot(n,view),0.),3.);
 // white water: wave fronts (the field's foam), broken up; and a lace at the edge
 float fm=smoothstep(.3,.72,f.a*(.3+1.2*noise(p*6.+vec2(0.,uTime*.9)))*(.62+.38*noise(p*21.)));
 c+=vec3(1.)*.1*smoothstep(.72,.95,noise(vec2(p.x*1.3+uTime*.12,p.y*6.-uTime*.45)))*smoothstep(.05,.25,d);
 float lace=smoothstep(.024,.006,d)*(.45+.55*noise(p*16.+uTime));
 c=mix(c,vec3(1.),clamp(max(fm*.92,lace*.8),0.,1.));
 gl_FragColor=vec4(c,1.);}`;
export const OUTER_VERT=VERT_HEAD+/* glsl */`
float beach(float z){return z<12.?max(-1.3,-.5+.1*z):.7+.03*min(z-12.,8.);}
void main(){vec3 p=position;float h=beach(p.z);p.y=max(h,uSea+(h<uSea?.004:-.03));
 if(p.x>.01&&p.x<15.99&&p.z>.01&&p.z<11.99)p.y-=3.;// under the plot: the plot's own meshes cover it
 vPos=p;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const OUTER_FRAG=COMMON+/* glsl */`
void main(){dissolve();
 vec2 p=vPos.xz;float h=beach(p.y),sea=uSea+.012*sin(p.x*.8+uTime*.9)*step(h,uSea),d=sea-h;
 vec3 view=normalize(cameraPosition-vWorld),n=normalize(vec3(0.,1.,-.1));
 vec3 c;
 if(d>.004){vec3 under=sandLook(p,h,n,1.,0.,0.,view);under*=1.+.55*caustic(p)*smoothstep(0.,.07,d)*exp(-d*2.2);c=waterTint(under,d);
  vec2 rip=vec2(noise(p*5.+vec2(uTime*.7,0.))-.5,noise(p*5.+vec2(7.,uTime*.6))-.5)*.05;vec3 nw=normalize(vec3(rip.x,.25,rip.y));
  float spec=pow(max(dot(reflect(-uSun,nw),view),0.),70.);c+=vec3(1.)*smoothstep(.35,.55,spec)*.55;
  float lace=smoothstep(.024,.006,d)*(.45+.55*noise(p*16.+uTime));c=mix(c,vec3(1.),lace*.85);}
 else c=sandLook(p,h,n,smoothstep(uWetTo+.02,uWetTo-.02,h),0.,0.,view);
 // the rim fades into the island's own beach and sea
 float out_=max(max(-p.x,p.x-16.),max(-p.y*.62,p.y-12.));
 gl_FragColor=vec4(c,1.-smoothstep(3.5,8.5,out_));}`;
export const PROP_VERT=/* glsl */`
uniform vec3 uSun;
varying vec3 vCol;varying float vL;
void main(){
 mat4 m=modelMatrix;
 #ifdef USE_INSTANCING
 m=m*instanceMatrix;
 #endif
 vec3 c=vec3(1.);
 #ifdef USE_COLOR
 c=color;
 #endif
 #ifdef USE_INSTANCING_COLOR
 c*=instanceColor;
 #endif
 vCol=c;vec3 n=normalize(mat3(m)*normal);vL=max(dot(n,normalize(mat3(modelMatrix)*uSun)),0.);
 gl_Position=projectionMatrix*viewMatrix*m*vec4(position,1.);}`;
export const PROP_FRAG=/* glsl */`
precision highp float;
uniform float uAppear;
varying vec3 vCol;varying float vL;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){if(uAppear<1.&&hash(floor(gl_FragCoord.xy*.5))>uAppear)discard;
 float b=.7+.16*smoothstep(.2,.26,vL)+.14*smoothstep(.5,.56,vL)+.07*smoothstep(.8,.86,vL);
 gl_FragColor=vec4(vCol*b,1.);}`;
