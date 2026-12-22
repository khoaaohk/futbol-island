/**
 * SAND-6 (Dec 21 2026, `lag_sand`, DARK): what the water shaders read. The sim (lib/sand/sandSim.ts, or any engine that fills the same
 * arrays) hands over h, w, wet, foam and the water's velocity once per 1/30 s step; this module turns that into two small GPU textures
 * that are fresh on EVERY drawn frame, so nothing on the screen steps at the sim's beat:
 *  - field   (2 texels a cell): the last two sim states mixed at the drawn moment and smoothed (a quadratic B-spline: no 12.5 cm
 *            stairs along a front). R = water level (carried a little past the water's edge, so a wall or a dry cell never tilts it),
 *            G = water depth, B = wet 0..1, A = white water being made right now;
 *  - foam    the white water itself, CARRIED BY THE WATER: R = fresh, thick foam (lives half a second), G = what is left of it, the
 *            lace (a few seconds), BA = how far this water has travelled (m): the lace pattern is drawn at (place - BA), so it rides,
 *            stretches and slides back with the wave instead of scrolling.
 * Cost: per step one small copy pass (GPU to GPU: the field is still uploaded once a step) and one velocity upload; per drawn frame two
 * passes of about 256 x 192. Where half-float targets are missing `ok` is false and the shaders read the sim's texture directly.
 */
import * as T from 'three';
import {SAND_W,SAND_D} from './sandSim';

/** What an engine has to offer (sandSim does; vx / vz in m/s along x / z). */
export type SurfaceSource={grid:{cols:number;rows:number};cell:number;h:Float32Array;w:Float32Array;wet:Float32Array;foam:Float32Array;/** sand carried by the water, as a height (m) */s:Float32Array;vx:Float32Array;vz:Float32Array};

const VS=/* glsl */`in vec3 position;in vec2 uv;out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const HEAD=/* glsl */`precision highp float;precision highp sampler2D;in vec2 vUv;out vec4 o;uniform vec2 uCS,uPlot;
`;
const COPY=HEAD+/* glsl */`uniform sampler2D uB;void main(){o=texelFetch(uB,ivec2(vUv*uCS),0);}`;
const MIX=HEAD+/* glsl */`uniform sampler2D uA,uB;uniform float uK;
void main(){
 // the sim's outermost columns and back rows are its boundary (they never get wet): the picture is taken from the ones next to them
 vec2 t=vec2(clamp(vUv.x*uCS.x,3.5,uCS.x-3.5),min(vUv.y*uCS.y,uCS.y-3.5)),i=floor(t),f=t-i-.5,w0=.5*(.5-f)*(.5-f),w1=.75-f*f,w2=.5*(.5+f)*(.5+f);
 float L=0.,C=0.,D=0.,W=0.,F=0.,low=0.;ivec2 hi=ivec2(uCS)-1;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float k=(x<0?w0.x:x>0?w2.x:w1.x)*(y<0?w0.y:y>0?w2.y:w1.y);ivec2 q=clamp(ivec2(i)+ivec2(x,y),ivec2(0),hi);
  vec4 v=texelFetch(uB,q,0);v.gba=mix(texelFetch(uA,q,0).gba,v.gba,uK);/* the water is blended, the sand is always the newest: a stroke shows at once */float c=k*smoothstep(0.,.006,v.g);L+=c*(v.r+v.g);C+=c;D+=k*v.g;W+=k*v.b;F+=k*v.a;low+=k*v.r;}
 // SAND-6: a wider look round (0.4 m): the high-water mark fades from wet to dry over about half a metre, and a thin sheet's rim is a round
 // line, not the cells' corners. Where water stands the sand is wet, and nothing outside the mark turns wet.
 float bw=0.,bd=0.;vec2 c0=t/uCS;for(int j=0;j<12;j++){float a=float(j)*2.399963;vec4 v=texture(uB,clamp(c0+vec2(cos(a),sin(a))*.6*sqrt((float(j)+.5)/12.)/uPlot,vec2(3.5/uCS.x,.5/uCS.y),vec2(1.-3.5/uCS.x,1.-3.5/uCS.y)));bw+=v.b/12.;bd+=v.g/12.;}
 W=mix(min(W,smoothstep(.12,.95,bw)*max(W,bw)),W,smoothstep(.002,.012,D));D=mix(min(bd*1.15-.003,D*2.+.006),D,smoothstep(.02,.09,max(D,bd)));
 o=vec4(C>.0005?L/C:low-.1,D,W,F);}`;
const FOAM=HEAD+/* glsl */`uniform sampler2D uP,uF,uV;uniform float uDt;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 v=texture(uV,vUv).rg*uDt;vec4 q=texture(uP,vUv-v/uPlot),s=texture(uF,vUv);vec2 p=vUv*uPlot;
 float n=noise((p-q.ba)*2.3),born=s.a*smoothstep(.1,.6,n*.75+s.a*.6);
 float r=max(q.r*exp(-uDt/.42),born),g=max(q.g*exp(-uDt/(s.g>.012?1.1+2.8*n*n:1.2+2.*n)),min(1.,r*1.05));
 vec2 d=(q.ba+v)*exp(-uDt*(g<.03?5.:.5+4.*smoothstep(.3,1.3,length(v)/max(uDt,.001))));
 o=vec4(r,g,d);}`;

export function createSandSurface(o:{renderer:T.WebGLRenderer;render:(s:T.Scene,c:T.Camera)=>void;sim:SurfaceSource;floatOk:boolean;/** half-float render targets */targets:boolean}){
 const {renderer,render,sim,floatOk}=o,{cols,rows}=sim.grid,n=cols*rows,Data=floatOk?Float32Array:Uint16Array;
 const tex=(ch:number,format:T.PixelFormat)=>{const t=new T.DataTexture(new Data(n*ch),cols,rows,format,floatOk?T.FloatType:T.HalfFloatType);t.minFilter=t.magFilter=T.LinearFilter;t.generateMipmaps=false;return t;};
 const raw=tex(4,T.RGBAFormat),vel=tex(4,T.RGBAFormat)/* velocity x, z; carried sand */,FX=Math.min(256,cols*2),FZ=Math.round(FX*SAND_D/SAND_W);
 const rt=(w:number,h:number)=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false,stencilBuffer:false,generateMipmaps:false});
 const ok=o.targets,prev=ok?rt(cols,rows):null,mixed=ok?rt(cols*2,rows*2):null;let fa=ok?rt(FX,FZ):null,fb=ok?rt(FX,FZ):null;
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;scene.add(quad);
 const both={uCS:{value:new T.Vector2(cols,rows)},uPlot:{value:new T.Vector2(SAND_W,SAND_D)}};
 const mat=(fragmentShader:string,u:Record<string,T.IUniform>)=>new T.RawShaderMaterial({glslVersion:T.GLSL3,vertexShader:VS,fragmentShader,uniforms:{...both,...u},depthTest:false,depthWrite:false});
 const M={copy:mat(COPY,{uB:{value:raw}}),mix:mat(MIX,{uA:{value:prev?.texture??null},uB:{value:raw},uK:{value:1}}),
  foam:mat(FOAM,{uP:{value:null},uF:{value:mixed?.texture??null},uV:{value:vel},uDt:{value:0}})};
 function pass(m:T.RawShaderMaterial,to:T.WebGLRenderTarget){quad.material=m;const was=renderer.getRenderTarget();renderer.setRenderTarget(to);render(scene,cam);renderer.setRenderTarget(was);}
 let first=true,stale=true,span=0,lastK=0;
 const edge=new T.Vector2();
 /** How the front runs on beyond the plot: metres inland per metre outwards at each side, from the plot's own water. */
 function slopes(dt:number){const z0=Math.ceil(2.2/sim.cell),front=(m:number)=>{let a=0;const x0=Math.round(m/sim.cell);for(let j=0;j<4;j++){let z=z0;const x=x0+j;while(z<rows-3&&sim.w[z*cols+x]>.008)z++;a+=z;}return a*.25*sim.cell;};
  const k=Math.min(1,dt/.35),c=(v:number)=>Math.max(-.32,Math.min(.32,v)),l=c((front(.6)-front(2.4))/1.8),r=c((front(SAND_W-1.1)-front(SAND_W-2.9))/1.8);
  edge.x+=(l-edge.x)*k;edge.y+=(r-edge.y)*k;}
 return {dbg:mixed,/** the sim's latest state as uploaded (R height, G water, B wet, A foam): the detail layer couples to it */raw,ok,edge,
  get field():T.Texture{return mixed?mixed.texture:raw;},/** velocity x, z (m/s), carried sand (x 0.1 m) */flow:vel as T.Texture,get foam():T.Texture{return fa?fa.texture:raw;},
  /** The sim moved on by `dt` seconds (0 = a tool or an undo changed the sand between two steps: the new sand shows at once, the water's blend runs on). */
  push(dt:number){const {h,w,wet,foam,vx,vz,s}=sim;
   if(prev&&!first&&dt>0)pass(M.copy,prev);// the state the texture still holds becomes the previous one
   if(floatOk){const d=raw.image.data as unknown as Float32Array,v=vel.image.data as unknown as Float32Array;for(let i=0,k=0,j=0;i<n;i++,k+=4,j+=4){d[k]=h[i];d[k+1]=w[i];d[k+2]=wet[i];d[k+3]=foam[i];v[j]=vx[i];v[j+1]=vz[i];v[j+2]=s[i]*10;}}
   else{const d=raw.image.data as unknown as Uint16Array,v=vel.image.data as unknown as Uint16Array,f=T.DataUtils.toHalfFloat;for(let i=0,k=0,j=0;i<n;i++,k+=4,j+=4){d[k]=f(h[i]);d[k+2]=f(wet[i]);if(w[i]>0){d[k+1]=f(w[i]);d[k+3]=f(foam[i]);v[j]=f(vx[i]);v[j+1]=f(vz[i]);v[j+2]=f(s[i]*10);}else d[k+1]=d[k+3]=v[j]=v[j+1]=v[j+2]=0;}}
   raw.needsUpdate=true;if(ok)vel.needsUpdate=true;if(dt>0){span=dt;lastK=0;slopes(dt);}stale=true;
   if(prev&&first){first=false;pass(M.copy,prev);}},
  /** Before each draw: `late` = seconds the clock is past the sim's last step (the picture runs one step behind it), `dt` = this frame. */
  frame(late:number,dt:number){if(!mixed||!fa||!fb)return;
   const k=span>0?Math.max(0,Math.max(lastK,Math.min(1,1-(1/30-late)/span))):1;
   if(stale||k!==lastK){lastK=k;stale=false;M.mix.uniforms.uK.value=k;pass(M.mix,mixed);}
   if(dt>0){M.foam.uniforms.uP.value=fa.texture;M.foam.uniforms.uDt.value=Math.min(dt,.1);pass(M.foam,fb);const t=fa;fa=fb;fb=t;}},
  dispose(){for(const t of [raw,vel,prev,mixed,fa,fb])t?.dispose();for(const m of Object.values(M))m.dispose();quad.geometry.dispose();}};
}
export type SandSurface=ReturnType<typeof createSandSurface>;
