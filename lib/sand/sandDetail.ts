/**
 * SAND-2 (Dec 21 2026, `lag_sand`, DARK): the GPU sand DETAIL layer of the sandcastle view: a 2-3 cm height field on the GPU
 * (WebGL2, ping-pong float render targets; half float where float targets are missing or `&sand_gpu=half`), coupled to the CPU
 * sim (lib/sand/sandSim.ts, 12.5 cm: the game's authority: sand budget, waves, towers, the coach).
 *
 * Per sim step (only while the sim is awake; the layer sleeps with it):
 *  - DOWN    the fine field sampled at each CPU cell's centre (a CPU-sized target);
 *  - UPDATE  one pass per fine cell: conservative slumping with the sim's own angles (dry packed sand stands almost upright, soaked packed
 *            sand at 56, loose at 34, under water at 29), the sim's water laid over the fine sand (the coarse water SURFACE meets
 *            the fine sand, so shorelines, wet lines and foam lace are fine-scale), water loosening packed sand,
 *            coarse shape and unpacking it, wetness (1 = just soaked, dries over 30 s), "fresh" sand (moved in the last second,
 *            drawn darker and rougher), and the COUPLING: each CPU cell's fine mean is pulled to the sim's height, so the macro
 *            shape is always the sim's (at its cell centres) and only sub-cell detail is the GPU's own.
 *  - tools are mirrored at fine scale by STAMP passes (lib/sand/sandSim.ts SandHook) with the SAME shape formulas as the sim (SAND-4:
 *    nothing shifts after a stroke): tapered drums, walls with battlements by running length, smooth grooves and heaps.
 * No read-back in play (the probe below is for tests only). Undo / Try again restore the fine field from a GPU copy (half float).
 * Texel: R = sand height above the untouched beach (m; the beach = slope + relief, see groundAt), G = packed 0..1, B = wet 0..1,
 * A = fresh 0..1.
 */
import * as T from 'three';
import {SAND_W,SAND_D,TOWER,towerSize,WALLS,GOAL,BUILD,CREN,CREN_P,WALL_SIDE,WALL_FOOT,DIG_RING,wallEdge,wallPhase,WALL_FRONT,WALL_PIECES,TOWER_EDGE,TOWER_SIDE,TOWER_FOOT,TOWER_IN,TOWER_KEEP,UNPACK,REPACK,WORN,DUG,DUG_TOP,SOAK,SOAKED,SURGE,type SandSim,type SandHook,type SandSnapshot} from './sandSim';

export type DetailCaps={webgl2:boolean;colorFloat:boolean;colorHalf:boolean;floatLinear:boolean};
export type DetailFormat='float'|'half';
/** Which render-target format the detail layer uses (null = no GPU layer: the CPU-only path). `force`: the `sand_gpu` URL value. */
export function pickDetailFormat(c:DetailCaps,force?:string|null):DetailFormat|null{
 if(force==='0'||force==='off'||!c.webgl2)return null;
 const half=c.colorHalf||c.colorFloat;/* EXT_color_buffer_float also makes RGBA16F renderable */
 if(force==='half')return half?'half':null;
 if(c.colorFloat&&c.floatLinear)return 'float';
 return half?'half':null;}
export function detailCaps(gl:WebGLRenderingContext|WebGL2RenderingContext):DetailCaps{
 const w2=typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext;
 const has=(e:string)=>{try{return !!gl.getExtension(e);}catch{return false;}};
 return {webgl2:w2,colorFloat:w2&&has('EXT_color_buffer_float'),colorHalf:w2&&has('EXT_color_buffer_half_float'),floatLinear:has('OES_texture_float_linear')};}
/** Fine grids: 512 x 384 = 3.1 cm cells (phones that run the 12.5 cm sim), 768 x 576 = 2.1 cm (desktops that run the 8 cm sim). */
export const DETAIL_FINE={cols:512,rows:384} as const,DETAIL_ULTRA={cols:768,rows:576} as const;

/** GLSL: the plot's untouched beach (sandSim.ts baseAt + relief: keep the two in step). */
export const GROUND_GLSL=/* glsl */`
float relief(vec2 p){float t=clamp(min(min(p.x,16.-p.x),min(p.y,12.-p.y))/1.6,0.,1.);
 return t*(.016*sin(p.x*1.9+sin(p.y*.8)*1.3)*sin(p.y*1.4+.7)+.011*sin(p.x*.73+p.y*1.1+1.7)+.006*sin(p.x*3.7-p.y*2.3));}
float groundAt(vec2 p){return max(-1.3,-.5+.1*p.y)+relief(p);}
`;
const HEAD=/* glsl */`precision highp float;precision highp sampler2D;
in vec2 vUv;out vec4 o;
uniform vec2 uTx;uniform float uCellF;
vec2 P(vec2 uv){return uv*vec2(16.,12.);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`+GROUND_GLSL;
const VS=/* glsl */`in vec3 position;in vec2 uv;out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
// the fine field AT each CPU cell's centre (the sim's h is a point sample there: comparing it with a 4 x 4 box mean instead made the
// coupling sharpen every curve, ringing at 25 cm: dimples and a dip at the plot's back edge)
const DOWN=HEAD+/* glsl */`uniform sampler2D uD;uniform vec2 uCTx;
void main(){o=vec4(texture(uD,vUv).r,0.,0.,1.);}`;
const fl=(v:number)=>{const t=String(+v.toFixed(5));return /[.e]/.test(t)?t:t+'.';};
const UPDATE=HEAD+/* glsl */`uniform sampler2D uD,uC,uDown;uniform float uDt,uKc,uDiag,uSurge;uniform vec2 uCSize;
// the sim's ground interpolated exactly as the field texture interpolates (bilinear between CPU cell centres, clamped at the
// rim): comparing the texture's bilinear height with the exact ground left a bias at the plot's back edge that rang at 25 cm
float groundC(vec2 uv){vec2 t=uv*uCSize-.5,i=floor(t),f=fract(t),cs=vec2(16.,12.)/uCSize;
 vec2 a=clamp(i,vec2(0.),uCSize-1.),b=clamp(i+1.,vec2(0.),uCSize-1.);
 float g00=groundAt((a+.5)*cs),g10=groundAt((vec2(b.x,a.y)+.5)*cs),g01=groundAt((vec2(a.x,b.y)+.5)*cs),g11=groundAt((b+.5)*cs);
 return mix(mix(g00,g10,f.x),mix(g01,g11,f.x),f.y);}
// SAND-4: the axis neighbours one step, the diagonal ones the next (as the sim): round cones, not square pyramids
vec2 nbr(int k){return uDiag>.5?(k==0?vec2(-1,-1):k==1?vec2(1,1):k==2?vec2(1,-1):vec2(-1,1)):(k==0?vec2(-1,0):k==1?vec2(1,0):k==2?vec2(0,-1):vec2(0,1));}
float tanFor(float packHi,float wetHi,bool under,float up){return packHi>.5?(under?1.5:1.5+6.5*(packHi*2.-1.)):under?.55:up<${fl(DUG_TOP)}?${fl(DUG)}:wetHi>.3?1.:.68;}
void main(){vec2 p=P(vUv);vec4 d=texture(uD,vUv);float g=groundAt(p),h=d.r+g;
 vec4 c=texture(uC,vUv);float depth=c.g>.002?max(0.,c.r+c.g-h):0.;
 float dh=0.,landed=0.,far=uDiag>.5?uCellF*1.41421356:uCellF;
 for(int k=0;k<4;k++){vec2 off=nbr(k),uv2=vUv+off*uTx;
  if(uv2.x<0.||uv2.x>1.||uv2.y<0.||uv2.y>1.)continue;
  vec4 nb=texture(uD,uv2);float hn=nb.r+groundAt(P(uv2)),diff=hn-h,ad=abs(diff);if(ad<.5*far)continue;
  bool nHi=diff>0.;float packHi=nHi?nb.g:d.g,wetHi=nHi?nb.b:d.b,hLo=nHi?h:hn;vec4 cl=texture(uC,nHi?vUv:uv2);
  bool under=cl.g>.002&&cl.r+cl.g-hLo>.012;float T=tanFor(packHi,wetHi,under,nHi?nb.r:d.r)*far;if(ad<=T)continue;
  float m=min((ad-T)*.2,(ad-T)*(under?2.4:6.)*uDt*2.);dh+=nHi?m:-m;if(nHi)landed+=m;}
 // loose sand creeps: a little conservative smoothing rounds slumped cones and crumbs (packed sand keeps its crisp edges)
 {float q=0.;for(int k=0;k<4;k++){vec2 off=nbr(k),uv2=clamp(vUv+off*uTx,vec2(0.),vec2(1.));
   vec4 nb=texture(uD,uv2);float pa=max(nb.g,d.g);q+=(nb.r+groundAt(P(uv2))-h)*(1.-smoothstep(.3,.6,pa)+.3*smoothstep(.3,.6,pa)*(1.-smoothstep(.84,.96,pa)));/* a worn wall loses its ribs and sharp edges, a new one keeps them */}dh+=q*.06;}
 float R=d.r+dh,pk=d.g;if(landed>.0015)pk=min(pk,.35);/* what slid down lands loose */
 // the coupling: this CPU cell's fine mean -> the sim's height there
 float cb=c.r-groundC(vUv);float off2=cb-texture(uDown,vUv).r;
 // built (packed) sand keeps its own crisp shape: the sim only moves it once it is really lower or higher there (SAND-4)
 R+=uKc*sign(off2)*max(0.,abs(off2)-.045*smoothstep(.2,.7,d.g));
 // water loosens packed fine sand (the sim's own erosion reaches the fine field through the coupling)
 if(depth>.02)pk=max(0.,pk-${fl(UNPACK)}*(1.+${fl(SURGE.unpack)}*uSurge)*uDt);
 if(c.b>${fl(SOAKED)})pk=max(0.,pk-${fl(SOAK)}*(1.+${fl(SURGE.soak)}*uSurge)*uDt);/* soaked all through: it goes soft and round */
 else if(depth<=.004&&pk>.2&&pk<${fl(WORN)})pk=min(${fl(WORN)},pk+${fl(REPACK)}*uDt);/* drained: it sets again, as the sim's */
 if(c.b>.93&&uSurge>.05&&c.r-groundC(vUv)<.6)pk=min(pk,.15);/* SAND-6: the sim has let go of it: a loose mound, no hard core that stands on as a spike */
 R=max(R,-.45);
 float wet=c.b;/* the sim's wetness (smooth); a fine-depth test drew a dotted 12.5 cm lattice at every wet edge */
 float fresh=max(d.a-uDt/1.1,clamp(abs(R-d.r)/.005,0.,1.));
 o=vec4(R,pk,wet,fresh);}`;
// SAND-4: one pass applies up to DABS dabs / wall pieces of one kind (a frame's worth of a stroke). The shapes are the sim's own, formula
// for formula (sandSim.ts wall / dig / pile / tower), so the fine field equals the sim's at every CPU cell's centre and the coupling has
// nothing left to pull after a stroke.
export const DABS=WALL_PIECES;
const STAMP=HEAD+`#define DABS ${DABS}
`+/* glsl */`uniform sampler2D uD,uC,uWas,uGuard;uniform vec2 uCSize;uniform int uMode,uN;uniform vec4 uA[DABS],uB[DABS],uK,uBox;uniform vec2 uGoal;/* SAND-10: the goal can be moved */
bool canAdd(vec2 p){return p.x>=${fl(BUILD.x0)}&&p.x<=${fl(BUILD.x1)}&&p.y>=${fl(BUILD.z0)}&&p.y<=${fl(BUILD.z1)}&&length(p-uGoal)>=${fl(GOAL.r+.3)};}
bool canDig(vec2 p){return p.x>=${fl(BUILD.x0)}&&p.x<=${fl(BUILD.x1)}&&p.y>=${fl(BUILD.digZ0)}&&p.y<=${fl(BUILD.z1)}&&length(p-uGoal)>=${fl(GOAL.r+.15)};}
// the sim's height round here, without its cells' corners (a quadratic B-spline)
float coarseH(vec2 uv){vec2 t=uv*uCSize,i=floor(t),f=t-i-.5,w0=.5*(.5-f)*(.5-f),w1=.75-f*f,w2=.5*(.5+f)*(.5+f);float a=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float wx=x<0?w0.x:x>0?w2.x:w1.x,wy=y<0?w0.y:y>0?w2.y:w1.y;a+=wx*wy*texture(uC,(i+vec2(x,y)+.5)/uCSize).r;}return a;}
void main(){vec2 p=P(vUv);vec4 d=texture(uD,vUv);o=d;if(p.x<uBox.x||p.x>uBox.z||p.y<uBox.y||p.y>uBox.w)return;
 if(uMode==6){/* clear: an untouched beach */o=vec4(0.);return;}
 if(uMode==9){/* a tower melted: its core lets go and slides into a mound */for(int i=0;i<uN;i++)if(length(p-uA[i].xy)<.45)o.g=min(o.g,.4);return;}
 bool add=canAdd(p),dg=canDig(p);
 if(uMode==1||uMode==8){/* bucket tower. uA = x, z, ground, how far up; uK.x = its height, uK.y = its size (SAND-24) */if(length(p-uGoal)<${fl(TOWER_KEEP)})return;
  for(int i=0;i<uN;i++){float L=length(p-uA[i].xy)/uK.y;if(L>=${fl(TOWER_FOOT.r)})continue;
   float dr=clamp(${fl(TOWER_SIDE)}*uK.y*(${fl(TOWER_EDGE)}-L),0.,max(0.,uA[i].z+uK.x-${fl(TOWER_IN)}*uK.y-groundAt(p))),f=clamp((${fl(TOWER_FOOT.r)}-L)/${fl(TOWER_FOOT.r-.42)},0.,1.),h=max(dr,${fl(TOWER_FOOT.h)}*uK.y*f*f)*uA[i].w;
   if(uMode==8){o.r=o.a>.2?max(o.r,h):h>.1?h:min(o.r,h);o.g=h>.1?1.:o.g;o.a=.25;}
   else if(h>o.r){o.r=h;o.g=1.;o.a=1.;}}}
 else if(uMode==2||uMode==7){/* a whole wall. uA = its pieces, uB = battlement metres at a piece's two ends; uK = edge, top, front; uWas = the sand when it was begun */
  if(!add)return;float w=9.,s=0.;vec2 on=p;for(int i=0;i<uN;i++){vec2 a=uA[i].xy,ab=uA[i].zw-a;float t=clamp(dot(p-a,ab)/max(dot(ab,ab),1e-9),0.,1.),e=length(p-a-t*ab);if(e<w){w=e;s=mix(uB[i].x,uB[i].y,t);on=a+t*ab;}}
  if(w>=uK.x+.1)return;
  float f=clamp((uK.x+.1-w)/.18,0.,1.),h=max(min(uK.y+${fl(CREN)}*clamp(1.6*cos(s*${fl(2*Math.PI/CREN_P)}),-1.,1.),${fl(WALL_SIDE)}*(uK.x-w)),${fl(WALL_FOOT)}*f*f);
  if(uMode==7){/* a saved castle comes back from its coarse copy: where the sim says the wall still stands its own shape is cut again */
   if(coarseH(on/P(vec2(1.)))-groundAt(on)>uK.y*.68){o.r=d.a>.2?max(d.r,h):h>.1?h:min(d.r,h);o.g=h>.1?1.:d.g;o.a=.25;}return;}
  float ws=texture(uWas,vUv).r,k=smoothstep(0.,1.,(uK.z-s)/${fl(WALL_FRONT)});if(k<=0.||ws>=uK.y-${fl(CREN)}-.01)return;/* a wall top that stood before is not cut or filled again */
  h=mix(min(0.,ws),h,k);if(h>o.r){o.r=h;o.g=1.;o.a=1.;}}
 else if(uMode==3){/* spade. uA = x, z, amount, rim; uB = direction; uK = r, may it cut into a wall */float R=uK.x*${fl(DIG_RING.scale)},G=uK.y>.5?1.:texture(uGuard,vUv).r;if(!dg||G<=0.)return;
  for(int i=0;i<uN;i++){vec2 v=p-uA[i].xy;float L=length(v),q=L/uK.x;
   if(q<1.){float k=(1.-q*q)*(1.-q*q),dd=min(uA[i].z*k*G,o.r+.42);if(dd>0.){o.r-=dd;o.g=max(0.,o.g-dd*6.);o.a=max(o.a,min(1.,dd*60.));}}
   float w=1.-abs(L/R-${fl(DIG_RING.mid)})/${fl(DIG_RING.half)};if(w>0.){w=w*w*(3.-2.*w);vec2 u=uB[i].xy;float c=(v.x*u.y-v.y*u.x)/L;if(dot(u,u)>0.)w*=c*c;w*=uA[i].w*G;o.r+=w;o.g*=max(0.,1.-w*6.);o.a=max(o.a,min(1.,w*60.));/* fades in with the rim: no dark outline */}}}
 else if(uMode==4){/* pile. uA = x, z, amount; uK = r */if(!add)return;
  for(int i=0;i<uN;i++){float q=length(p-uA[i].xy)/uK.x;if(q<1.){float k=(1.-q*q)*(1.-q*q),u=uA[i].z*k*clamp((1.25-o.r)/.3,0.,1.);o.r+=u;if(o.g<=.5)o.g*=max(0.,1.-u*6.);/* a wall it lands on stays firm */o.a=max(o.a,min(1.,u*60.));}}}
 else if(uMode==5){/* smooth: the fine sand goes to the sim's own smoothed surface. uA = x, z, strength; uK = r, may it touch a wall */if(!dg)return;float keep=1.,G=uK.y>.5?1.:texture(uGuard,vUv).r;
  for(int i=0;i<uN;i++){float q=length(p-uA[i].xy)/uK.x;if(q<1.)keep*=1.-min(1.,uA[i].z*.6)*min(1.,2.*(1.-q*q)*(1.-q*q))*G;}
  if(keep<1.){o.r=mix(coarseH(vUv)-groundAt(p),d.r,keep);o.a=max(d.a,.4*(1.-keep));}}}`;
const FROM_COARSE=HEAD+/* glsl */`uniform sampler2D uC;uniform vec2 uCSize;
void main(){vec2 p=P(vUv),t=vUv*uCSize-.5,i=floor(t),f=smoothstep(.15,.85,fract(t));vec4 c=texture(uC,(i+f+.5)/uCSize);
 float R=c.r-groundAt(p);o=vec4(R,R>.2?1.:0.,c.g>.003?1.:0.,0.);}`;
const COPY=/* glsl */`precision highp float;precision highp sampler2D;in vec2 vUv;out vec4 o;uniform sampler2D uD;void main(){o=texture(uD,vUv);}`;
const PROBE=HEAD+/* glsl */`uniform sampler2D uD,uC;
void main(){vec4 d=texture(uD,vUv),c=texture(uC,vUv);float h=d.r+groundAt(P(vUv)),depth=c.g>.002?max(0.,c.r+c.g-h):0.;
 bool bad=isnan(d.r)||isinf(d.r)||isnan(d.g)||isnan(d.b)||isnan(d.a);
 o=vec4(clamp((d.r+.5)/2.,0.,1.),clamp(depth*4.,0.,1.),d.b,bad?1.:0.);}`;

export type SandDetail=ReturnType<typeof createSandDetail>;
export function createSandDetail(o:{renderer:T.WebGLRenderer;render:(s:T.Scene,c:T.Camera)=>void;sim:SandSim;coarse:T.Texture;format:DetailFormat;size:{cols:number;rows:number}}){
 const {renderer,render,sim,coarse,format}=o,{cols,rows}=o.size,cellF=SAND_W/cols,{cols:cc,rows:cr}=sim.grid;
 const type=format==='float'?T.FloatType:T.HalfFloatType;
 const mkRT=(w:number,h:number,t:T.TextureDataType=type)=>new T.WebGLRenderTarget(w,h,{type:t,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,
  wrapS:T.ClampToEdgeWrapping,wrapT:T.ClampToEdgeWrapping,depthBuffer:false,stencilBuffer:false,generateMipmaps:false});
 let a=mkRT(cols,rows),b=mkRT(cols,rows);const down=mkRT(cc,cr);
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;scene.add(quad);
 const shared={uTx:{value:new T.Vector2(1/cols,1/rows)},uCellF:{value:cellF}};
 const mat=(fragmentShader:string,u:Record<string,T.IUniform>)=>new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:VS,fragmentShader,uniforms:{...shared,...u},depthTest:false,depthWrite:false});
 const M={
  down:mat(DOWN,{uD:{value:null},uCTx:{value:new T.Vector2(1/cc,1/cr)}}),
  update:mat(UPDATE,{uD:{value:null},uC:{value:coarse},uDown:{value:down.texture},uDt:{value:1/30},uKc:{value:.35},uDiag:{value:0},uSurge:{value:0},uCSize:{value:new T.Vector2(cc,cr)}}),
  stamp:mat(STAMP,{uD:{value:null},uWas:{value:null},uGuard:{value:null},uC:{value:coarse},uCSize:{value:new T.Vector2(cc,cr)},uMode:{value:0},uN:{value:0},uA:{value:Array.from({length:DABS},()=>new T.Vector4())},uB:{value:Array.from({length:DABS},()=>new T.Vector4())},uK:{value:new T.Vector4()},uBox:{value:new T.Vector4()},uGoal:{value:new T.Vector2()}}),
  fromCoarse:mat(FROM_COARSE,{uC:{value:coarse},uCSize:{value:new T.Vector2(cc,cr)}}),
  copy:mat(COPY,{uD:{value:null}}),
  probe:mat(PROBE,{uD:{value:null},uC:{value:coarse}}),
 };
 const stats={passes:0,steps:0,stamps:0,restores:0,format,cell:+(cellF*100).toFixed(2)};
 function pass(m:T.RawShaderMaterial,target:T.WebGLRenderTarget,src:T.Texture|null){quad.material=m;if('uD' in m.uniforms)m.uniforms.uD.value=src;
  const was=renderer.getRenderTarget();renderer.setRenderTarget(target);render(scene,cam);renderer.setRenderTarget(was);stats.passes++;}
 const swap=()=>{const t=a;a=b;b=t;};
 // ---- the queue: the sim's hooks fire inside its calls (pointer events, undo); the GPU work runs in the room's frame, in order,
 // after the CPU field has been packed into its texture (a restore / decode rebuilds from it)
 type V4=[number,number,number,number];type Batch={mode:number;k:V4;a:V4[];b:V4[];box:V4};
 const queue:((()=>void)|Batch)[]=[];
 /** One pass for a batch: up to DABS dabs of one kind. */
 function run(q:Batch){const u=M.stamp.uniforms;u.uMode.value=q.mode;(u.uGoal.value as T.Vector2).set(sim.goal.x,sim.goal.z);u.uN.value=q.a.length;(u.uK.value as T.Vector4).set(...q.k);(u.uBox.value as T.Vector4).set(...q.box);
  q.a.forEach((v,i)=>{(u.uA.value as T.Vector4[])[i].set(...v);(u.uB.value as T.Vector4[])[i].set(...q.b[i]);});pass(M.stamp,b,a.texture);swap();stats.stamps++;}
 const batch=(mode:number,k:V4):Batch=>({mode,k,a:[],b:[],box:[1e9,1e9,-1e9,-1e9]});
 function put(q:Batch,a4:V4,b4:V4,x1:number,z1:number,pad:number){q.a.push(a4);q.b.push(b4);const B=q.box;B[0]=Math.min(B[0],a4[0]-pad,x1-pad);B[1]=Math.min(B[1],a4[1]-pad,z1-pad);B[2]=Math.max(B[2],a4[0]+pad,x1+pad);B[3]=Math.max(B[3],a4[1]+pad,z1+pad);}
 /** Queue a dab; dabs of one kind in a row share a pass. */
 function stamp(mode:number,k:V4,a4:V4,b4:V4,x1:number,z1:number,pad:number){let q=queue[queue.length-1];
  if(!q||typeof q==='function'||q.mode!==mode||q.a.length>=DABS||q.k.some((v,i)=>v!==k[i])){q=batch(mode,k);queue.push(q);}put(q,a4,b4,x1,z1,pad);}
 /** rebuild from the CPU field (a saved castle, an undo whose GPU copy is gone), then cut the shape of its towers and walls that still stand */
 const cutWalls=()=>{let q:Batch|null=null;
  for(const t of sim.towers){if(!t.alive||sim.towerHealth(t)<.8)continue;const S=towerSize(t);if(!q||q.a.length>=DABS||q.k[1]!==S){if(q)run(q);q=batch(8,[TOWER.h*S,S,0,0]);}put(q,[t.x,t.z,t.g,1],[0,0,0,0],t.x,t.z,TOWER_FOOT.r);}
  const ph=wallPhase(sim.walls);
  for(let i=0;i<sim.walls.length;i++){const w=sim.walls[i],e=wallEdge(w[4]);if(!q||q.mode!==7||q.a.length>=DABS||q.k[0]!==e){if(q)run(q);q=batch(7,[e,WALLS[w[4]].h,0,0]);}
   put(q,[w[0],w[1],w[2],w[3]],[ph[i][0],ph[i][1],0,0],w[2],w[3],e+.1);}if(q)run(q);};
 const fromCoarse=()=>{queue.push(()=>{pass(M.fromCoarse,b,null);swap();cutWalls();});};
 // ---- undo copies (half float, made on demand, at most SNAPS)
 const SNAPS=8,pool:T.WebGLRenderTarget[]=[],owner:(SandSnapshot|null)[]=[];let ring=0;const slotOf=new WeakMap<SandSnapshot,number>();
 /** the sand just before the newest wall (what already stood is not cut again while it rises); made with the first wall */let was:T.WebGLRenderTarget|null=null;
 /** where walls and towers stand (sandSim.ts guard): one byte a sim cell, uploaded when it changed */
 const guardTex=new T.DataTexture(new Uint8Array(sim.grid.cols*sim.grid.rows),sim.grid.cols,sim.grid.rows,T.RedFormat,T.UnsignedByteType);guardTex.minFilter=guardTex.magFilter=T.LinearFilter;guardTex.generateMipmaps=false;M.stamp.uniforms.uGuard.value=guardTex;
 let guardAt=-1;const guard=()=>{const g=sim.guard();if(sim.guardRev===guardAt)return;guardAt=sim.guardRev;(guardTex.image.data as Uint8Array).set(g);guardTex.needsUpdate=true;};
 const hook:SandHook={
  tower(x,z,g,k,S){stamp(1,[TOWER.h*S,S,0,0],[x,z,g,k],[0,0,0,0],x,z,TOWER_FOOT.r);},
  wall(segs,ph,size,front,first){const e=wallEdge(size),q=batch(2,[e,WALLS[size].h,front,0]);
   segs.forEach((w,i)=>put(q,[w[0],w[1],w[2],w[3]],[ph[i][0],ph[i][1],0,0],w[2],w[3],e+.1));if(first)queue.push(()=>{was??=mkRT(cols,rows,T.HalfFloatType);pass(M.copy,was,a.texture);M.stamp.uniforms.uWas.value=was.texture;});queue.push(q);},
  dig(x,z,r,amount,tx,tz,rim,meant){guard();stamp(3,[r,meant?1:0,0,0],[x,z,amount,rim],[tx,tz,0,0],x,z,r*DIG_RING.scale);},
  pile(x,z,r,amount){stamp(4,[r,0,0,0],[x,z,amount,0],[0,0,0,0],x,z,r);},
  smooth(x,z,r,strength,meant){guard();stamp(5,[r,meant?1:0,0,0],[x,z,strength,0],[0,0,0,0],x,z,r);},
  melt(x,z){stamp(9,[0,0,0,0],[x,z,0,0],[0,0,0,0],x,z,.5);},
  replaced(why,snap){/* queued work stays: a pending undo copy must still be taken before this */
   if(why==='reset'){const q=batch(6,[0,0,0,0]);put(q,[0,0,0,0],[0,0,0,0],SAND_W,SAND_D,1);queue.push(q);return;}
   const k=snap?slotOf.get(snap):undefined;
   if(why==='restore'&&snap&&k!==undefined&&owner[k]===snap){queue.push(()=>{pass(M.copy,b,pool[k].texture);swap();stats.restores++;});return;}
   fromCoarse();},
  snapshot(snap){const k=ring++%SNAPS;owner[k]=snap;slotOf.set(snap,k);
   queue.push(()=>{if(owner[k]!==snap)return;if(!pool[k])pool[k]=mkRT(cols,rows,T.HalfFloatType);pass(M.copy,pool[k],a.texture);});},
 };
 let ready=false;
 return {hook,stats,cols,rows,cellF,
  /** the current fine field (changes every pass: read it after flush) */get texture(){return a.texture;},
  /** tests: the current target (read-back) */get target(){return a;},
  /** Run the queued stamps, then (when the sim stepped) one update. Call after the CPU field texture was refreshed. */
  flush(stepDt:number){if(!ready){ready=true;queue.unshift(()=>{pass(M.fromCoarse,b,null);swap();cutWalls();});}
   for(let i=0;i<queue.length;i++){const q=queue[i];if(typeof q==='function')q();else run(q);}queue.length=0;
   if(stepDt>0){pass(M.down,down,a.texture);M.update.uniforms.uDt.value=stepDt;M.update.uniforms.uDiag.value=stats.steps&1;M.update.uniforms.uSurge.value=sim.surge;pass(M.update,b,a.texture);swap();stats.steps++;}},
  /** Tests / probes only (a read-back): built height range, wet share, water share and NaN count over a 64 x 48 sample. */
  probe(){const rt=new T.WebGLRenderTarget(64,48,{type:T.UnsignedByteType,format:T.RGBAFormat,depthBuffer:false});pass(M.probe,rt,a.texture);
   const px=new Uint8Array(64*48*4);renderer.readRenderTargetPixels(rt,0,0,64,48,px);rt.dispose();let mx=-1,mn=9,wet=0,water=0,bad=0;
   for(let i=0;i<px.length;i+=4){const r=px[i]/255*2-.5;mx=Math.max(mx,r);mn=Math.min(mn,r);if(px[i+2]>127)wet++;if(px[i+1]>4)water++;if(px[i+3]>127)bad++;}
   const N=64*48;return {maxBuilt:+mx.toFixed(3),minBuilt:+mn.toFixed(3),wet:+(wet/N).toFixed(3),water:+(water/N).toFixed(3),nan:bad,format};},
  dispose(){guardTex.dispose();for(const r of [a,b,down,was,...pool])r?.dispose();for(const m of Object.values(M))m.dispose();quad.geometry.dispose();},
 };
}
