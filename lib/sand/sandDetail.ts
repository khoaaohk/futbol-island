/**
 * SAND-2 (Dec 21 2026, `lag_sand`, DARK): the GPU sand DETAIL layer of the sandcastle view: a 2-3 cm height field on the GPU
 * (WebGL2, ping-pong float render targets; half float where float targets are missing or `&sand_gpu=half`), coupled to the CPU
 * sim (lib/sand/sandSim.ts, 12.5 cm: the game's authority: sand budget, waves, towers, the coach).
 *
 * Per sim step (only while the sim is awake; the layer sleeps with it):
 *  - DOWN    the fine field sampled at each CPU cell's centre (a CPU-sized target);
 *  - UPDATE  one pass per fine cell: conservative slumping with the sim's own angles (packed sand stands at 73 deg, soaked packed
 *            sand at 56, loose at 34, under water at 29), the sim's water laid over the fine sand (the coarse water SURFACE meets
 *            the fine sand, so shorelines, wet lines and foam lace are fine-scale), water loosening packed sand,
 *            coarse shape and unpacking it, wetness (1 = just soaked, dries over 30 s), "fresh" sand (moved in the last second,
 *            drawn darker and rougher), and the COUPLING: each CPU cell's fine mean is pulled to the sim's height, so the macro
 *            shape is always the sim's (at its cell centres) and only sub-cell detail is the GPU's own.
 *  - tools are mirrored at fine scale by STAMP passes (lib/sand/sandSim.ts SandHook): bucket towers with crisp sides, walls with
 *    CRENELLATIONS cut along their top, spade bites with a rough rim, grainy piles, smoothing.
 * No read-back in play (the probe below is for tests only). Undo / Try again restore the fine field from a GPU copy (half float).
 * Texel: R = sand height above the untouched beach (m; the beach = slope + relief, see groundAt), G = packed 0..1, B = wet 0..1,
 * A = fresh 0..1.
 */
import * as T from 'three';
import {SAND_W,SAND_D,TOWER,WALLS,type SandSim,type SandHook,type SandSnapshot,type WallSize} from './sandSim';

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
const UPDATE=HEAD+/* glsl */`uniform sampler2D uD,uC,uDown;uniform float uDt,uKc;uniform vec2 uCSize;
// the sim's ground interpolated exactly as the field texture interpolates (bilinear between CPU cell centres, clamped at the
// rim): comparing the texture's bilinear height with the exact ground left a bias at the plot's back edge that rang at 25 cm
float groundC(vec2 uv){vec2 t=uv*uCSize-.5,i=floor(t),f=fract(t),cs=vec2(16.,12.)/uCSize;
 vec2 a=clamp(i,vec2(0.),uCSize-1.),b=clamp(i+1.,vec2(0.),uCSize-1.);
 float g00=groundAt((a+.5)*cs),g10=groundAt((vec2(b.x,a.y)+.5)*cs),g01=groundAt((vec2(a.x,b.y)+.5)*cs),g11=groundAt((b+.5)*cs);
 return mix(mix(g00,g10,f.x),mix(g01,g11,f.x),f.y);}
float tanFor(float packHi,float wetHi,bool under){return packHi>.5?(under?1.5:3.2):under?.55:wetHi>.3?1.:.68;}
void main(){vec2 p=P(vUv);vec4 d=texture(uD,vUv);float g=groundAt(p),h=d.r+g;
 vec4 c=texture(uC,vUv);float depth=c.g>.002?max(0.,c.r+c.g-h):0.;
 float dh=0.,landed=0.;
 for(int k=0;k<4;k++){vec2 off=k==0?vec2(-1,0):k==1?vec2(1,0):k==2?vec2(0,-1):vec2(0,1),uv2=vUv+off*uTx;
  if(uv2.x<0.||uv2.x>1.||uv2.y<0.||uv2.y>1.)continue;
  vec4 nb=texture(uD,uv2);float hn=nb.r+groundAt(P(uv2)),diff=hn-h,ad=abs(diff);if(ad<.5*uCellF)continue;
  bool nHi=diff>0.;float packHi=nHi?nb.g:d.g,wetHi=nHi?nb.b:d.b,hLo=nHi?h:hn;vec4 cl=texture(uC,nHi?vUv:uv2);
  bool under=cl.g>.002&&cl.r+cl.g-hLo>.012;float T=tanFor(packHi,wetHi,under)*uCellF;if(ad<=T)continue;
  float m=min((ad-T)*.2,(ad-T)*(under?2.4:6.)*uDt*2.);dh+=nHi?m:-m;if(nHi)landed+=m;}
 // loose sand creeps: a little conservative smoothing rounds slumped cones and crumbs (packed sand keeps its crisp edges)
 {float q=0.;for(int k=0;k<4;k++){vec2 off=k==0?vec2(-1,0):k==1?vec2(1,0):k==2?vec2(0,-1):vec2(0,1),uv2=clamp(vUv+off*uTx,vec2(0.),vec2(1.));
   vec4 nb=texture(uD,uv2);float pa=max(nb.g,d.g);q+=(nb.r+groundAt(P(uv2))-h)*(1.-smoothstep(.3,.6,pa));}dh+=q*.06;}
 float R=d.r+dh,pk=d.g;if(landed>.0015)pk=min(pk,.35);/* what slid down lands loose */
 // the coupling: this CPU cell's fine mean -> the sim's height there
 float cb=c.r-groundC(vUv);R+=uKc*(cb-texture(uDown,vUv).r);
 // water loosens packed fine sand (the sim's own erosion reaches the fine field through the coupling)
 if(depth>.02)pk=max(0.,pk-.42*uDt);
 R=max(R,-.45);
 float wet=c.b;/* the sim's wetness (smooth); a fine-depth test drew a dotted 12.5 cm lattice at every wet edge */
 float fresh=max(d.a-uDt/1.1,clamp(abs(R-d.r)/.005,0.,1.));
 o=vec4(R,pk,wet,fresh);}`;
const STAMP=HEAD+/* glsl */`uniform sampler2D uD;uniform int uMode;uniform vec4 uA,uB,uBox;
bool canAdd(vec2 p){return p.x>=1.&&p.x<=15.&&p.y>=4.4&&p.y<=11.5&&length(p-vec2(8.,10.2))>=1.05;}
bool canDig(vec2 p){return p.x>=1.&&p.x<=15.&&p.y>=1.5&&p.y<=11.5&&length(p-vec2(8.,10.2))>=.9;}
float ramp(float d,float a,float b){return d<=a?1.:d>=b?0.:1.-(d-a)/(b-a);}
void main(){vec2 p=P(vUv);vec4 d=texture(uD,vUv);o=d;if(p.x<uBox.x||p.x>uBox.z||p.y<uBox.y||p.y>uBox.w)return;
 if(uMode==1){/* bucket tower: crisp sides, a rim of loose spill */float r=uB.x,q=length(p-uA.xy),pr=ramp(q,r*.9,r+uCellF*1.5);
  if(pr>0.&&canAdd(p)){float t=uB.z+uB.y*pr-groundAt(p);if(t>d.r){o.r=t;o.g=1.;o.a=1.;}}}
 else if(uMode==2){/* wall: flat top, crenellations cut along it (a merlon every 28 cm, measured along the wall's own line) */
  vec2 a=uA.xy,ab=uA.zw-uA.xy;float L2=max(dot(ab,ab),1e-6),t=clamp(dot(p-a,ab)/L2,0.,1.),perp=length(p-a-t*ab),pr=ramp(perp,uB.x,uB.x+uCellF*1.5);
  if(pr<=0.||!canAdd(p))return;
  vec2 dir=ab/sqrt(L2);float f=fract(dot(p,dir)/.28),m=smoothstep(.12,.2,f)-smoothstep(.62,.7,f),top=perp<uB.x*.9?1.:0.,cren=top*(m*2.-1.)*.045;
  if(uB.w>.5){/* crenels only, on a wall that still stands (a saved castle comes back from its 12.5 cm copy) */if(top>0.&&d.r>uB.y*.85&&d.g>.5){o.r=d.r+cren;}return;}
  float tt=uB.y*pr+cren;if(tt>d.r){o.r=tt;o.g=1.;o.a=1.;}}
 else if(uMode==3){/* spade: a rough bite + a rim of thrown sand */float r=uB.x,q=length(p-uA.xy)/r;
  if(q<1.&&canDig(p)){float k=(1.-q*q)*(1.-q*q)*(.7+.6*noise(p*11.)),dd=min(uB.y*k,d.r+.42);if(dd>0.){o.r=d.r-dd;o.g=max(0.,d.g-dd*6.);o.a=1.;}}
  float q2=length(p-uA.xy)/(r*1.45);if(q2>.72&&q2<1.&&canDig(p)){o.r+=uB.y*.2*(1.-abs(q2-.86)/.14)*(.5+noise(p*17.));o.g*=.5;o.a=1.;}}
 else if(uMode==4){/* pile: loose, grainy */float q=length(p-uA.xy)/uB.x;if(q<1.&&canAdd(p)){float k=(1.-q*q)*(1.-q*q);o.r=d.r+uB.y*k*(.75+.5*noise(p*14.));o.g=d.g*.6;o.a=1.;}}
 else if(uMode==5){/* smooth */float q=length(p-uA.xy)/uB.x;if(q<1.&&canDig(p)){float k=(1.-q*q)*(1.-q*q);
  float m=.25*(texture(uD,vUv+vec2(2,0)*uTx).r+texture(uD,vUv-vec2(2,0)*uTx).r+texture(uD,vUv+vec2(0,2)*uTx).r+texture(uD,vUv-vec2(0,2)*uTx).r);
  o.r=d.r+(m-d.r)*min(1.,uB.y*k*.6);o.a=max(d.a,.5);}}
 else if(uMode==6){/* clear: an untouched beach */o=vec4(0.);}}`;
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
  update:mat(UPDATE,{uD:{value:null},uC:{value:coarse},uDown:{value:down.texture},uDt:{value:1/30},uKc:{value:.35},uCSize:{value:new T.Vector2(cc,cr)}}),
  stamp:mat(STAMP,{uD:{value:null},uMode:{value:0},uA:{value:new T.Vector4()},uB:{value:new T.Vector4()},uBox:{value:new T.Vector4()}}),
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
 const queue:(()=>void)[]=[];
 function stamp(mode:number,ax:number,az:number,bx:number,bz:number,r:number,hgt:number,amt:number,extra:number,pad:number){
  const x0=Math.min(ax,bx)-pad,x1=Math.max(ax,bx)+pad,z0=Math.min(az,bz)-pad,z1=Math.max(az,bz)+pad;
  queue.push(()=>{const u=M.stamp.uniforms;u.uMode.value=mode;(u.uA.value as T.Vector4).set(ax,az,bx,bz);(u.uB.value as T.Vector4).set(r,hgt,amt,extra);(u.uBox.value as T.Vector4).set(x0,z0,x1,z1);pass(M.stamp,b,a.texture);swap();stats.stamps++;});}
 /** rebuild from the CPU field (a saved castle, an undo whose GPU copy is gone), then cut the crenellations of its recorded walls */
 const fromCoarse=()=>{queue.push(()=>{pass(M.fromCoarse,b,null);swap();for(const w of sim.walls)wallStampNow(w[0],w[1],w[2],w[3],w[4]);});};
 function wallStampNow(x0:number,z0:number,x1:number,z1:number,size:WallSize){const W=WALLS[size],u=M.stamp.uniforms,pad=W.half+.12;u.uMode.value=2;(u.uA.value as T.Vector4).set(x0,z0,x1,z1);(u.uB.value as T.Vector4).set(W.half,W.h,0,1);
  (u.uBox.value as T.Vector4).set(Math.min(x0,x1)-pad,Math.min(z0,z1)-pad,Math.max(x0,x1)+pad,Math.max(z0,z1)+pad);pass(M.stamp,b,a.texture);swap();}
 // ---- undo copies (half float, made on demand, at most SNAPS)
 const SNAPS=8,pool:T.WebGLRenderTarget[]=[],owner:(SandSnapshot|null)[]=[];let ring=0;const slotOf=new WeakMap<SandSnapshot,number>();
 const hook:SandHook={
  tower(x,z,g){stamp(1,x,z,x,z,TOWER.r,TOWER.h,g,0,TOWER.r+.1);},
  wall(x0,z0,x1,z1,size){const W=WALLS[size];stamp(2,x0,z0,x1,z1,W.half,W.h,0,0,W.half+.12);},
  dig(x,z,r,amount){stamp(3,x,z,x,z,r,amount,0,0,r*1.5);},
  pile(x,z,r,amount){stamp(4,x,z,x,z,r,amount,0,0,r);},
  smooth(x,z,r,strength){stamp(5,x,z,x,z,r,strength,0,0,r);},
  replaced(why,snap){/* queued work stays: a pending undo copy must still be taken before this */
   if(why==='reset'){stamp(6,0,0,SAND_W,SAND_D,0,0,0,0,1);return;}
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
  flush(stepDt:number){if(!ready){ready=true;queue.unshift(()=>{pass(M.fromCoarse,b,null);swap();});}
   for(let i=0;i<queue.length;i++)queue[i]();queue.length=0;
   if(stepDt>0){pass(M.down,down,a.texture);M.update.uniforms.uDt.value=stepDt;pass(M.update,b,a.texture);swap();stats.steps++;}},
  /** Tests / probes only (a read-back): built height range, wet share, water share and NaN count over a 64 x 48 sample. */
  probe(){const rt=new T.WebGLRenderTarget(64,48,{type:T.UnsignedByteType,format:T.RGBAFormat,depthBuffer:false});pass(M.probe,rt,a.texture);
   const px=new Uint8Array(64*48*4);renderer.readRenderTargetPixels(rt,0,0,64,48,px);rt.dispose();let mx=-1,mn=9,wet=0,water=0,bad=0;
   for(let i=0;i<px.length;i+=4){const r=px[i]/255*2-.5;mx=Math.max(mx,r);mn=Math.min(mn,r);if(px[i+2]>127)wet++;if(px[i+1]>4)water++;if(px[i+3]>127)bad++;}
   const N=64*48;return {maxBuilt:+mx.toFixed(3),minBuilt:+mn.toFixed(3),wet:+(wet/N).toFixed(3),water:+(water/N).toFixed(3),nan:bad,format};},
  dispose(){for(const r of [a,b,down,...pool])r.dispose();for(const m of Object.values(M))m.dispose();quad.geometry.dispose();},
 };
}
