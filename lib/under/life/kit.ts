/**
 * What the detailed animals of the underwater world share (Dec 23 2026): one way to build a smooth body, one program frame, one mesh per kind.
 *
 * SHAPE. Every part is a smooth surface S(u, v) worked out here from a few measurements (no model files). It is read twice: a fine mesh for near,
 * a coarse one for far whose corners lie on the same surface; each near corner also knows the point of the coarse mesh under it (aFar), so near
 * melts into far before they are exchanged and nothing pops.
 * MOVEMENT. A kind writes `vec3 pose(vec3 p, vec4 s)`: where a point of the still body is now. The light's direction is found by posing two more
 * points beside it, so a bent fin is always lit as it lies. The processor writes one matrix and 8 numbers per animal, nothing per corner.
 * PAINT. All marks are worked out per pixel from the still body's own metres: sharp beside you, faded before they flicker. No textures.
 * WATER. water.ts: the same light, light net, haze and rays as every coral. Frame: +z ahead, +y up, metres.
 */
import * as T from 'three';
import {whole} from '../shapes';
import {FINISH,WATER_GLSL,type WaterUniforms} from '../water';
import {act,AROW,strokes,type Trait,leaving} from './act';
import {along,beats,BROW,SLIP,table,TICK,type Swims,type Table} from './body';
export type V3=[number,number,number];
export type Tier=0|1|2;
export type Who={x:number;y:number;z:number;yaw:number};
/** U: the sea's own uniforms. floor: how high the sand lies at a place (y, metres). at: where it lives. */
export type LifeOptions={U:WaterUniforms;tier?:Tier;at?:V3;floor?:(x:number,z:number)=>number;seed?:number;n?:number;scale?:number;/** Hard round things near its home (x, y, z, radius ...), kept up to date by cast.ts. */rocks?:readonly number[];/** Metres to the middle of the Current, and how near the animal may come to it. */off?:(x:number,z:number)=>number;clear?:number};
export type Life={group:T.Object3D;update(t:number,dt:number,player:Who):void;dispose():void;/** The whistle went (at time t): a small answer of its own, wherever it is. */hear?(t:number):void;/** Triangles of one animal near and far, draws, bytes on the graphics chip. */cost:{near:number;far:number;draws:number;kB:number}};

/** A length. Not Math.hypot: that one is no part of the compiled loop, it is called, and every number that goes in or comes out of it is wrapped up and thrown away (all kinds awake: most of 4.4 kB a picture, heap profile of Dec 25 2026). */
export const len=(x:number,y:number,z=0)=>Math.sqrt(x*x+y*y+z*z);
export const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
export const ease=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
export const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export const spread=(a:number,b:number,n:number)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
export const hash=(i:number)=>{const s=Math.sin(i*12.9898+4.1414)*43758.5453;return s-Math.floor(s);};
/** A smooth curve through the rows of a table, read at row number u. */
export function through(rows:readonly (readonly number[])[],u:number):number[]{
 const n=rows.length-1,i=Math.min(n-1,Math.max(0,Math.floor(u))),t=clamp(u-i,0,1),p1=rows[i],p2=rows[i+1],p0=i>0?rows[i-1]:p1.map((v,k)=>2*v-p2[k]),p3=i<n-1?rows[i+2]:p2.map((v,k)=>2*v-p1[k]);
 return p1.map((_,k)=>.5*(2*p1[k]+(p2[k]-p0[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t*t+(3*p1[k]-p0[k]-3*p2[k]+p3[k])*t*t*t));}
export type Surface=(u:number,v:number)=>V3;
/** a, b: the paint's two measures; flex: what `pose` makes of it. */
export type Skin=(u:number,v:number,p:V3)=>[a:number,b:number,flex:number];
export type Patch={part:number;S:Surface;us:number[];vs:number[];/** The coarse mesh's rows and columns (none = gone from afar, drawn into `to`). */fu?:number[];fv?:number[];to?:V3;skin:Skin;/** Which way is out, for a surface that is not closed. */out?:1|-1;/** Another surface for the coarse mesh alone. */coarse?:{S:Surface;skin:Skin;out:1|-1}};
const sgnPow=(v:number,e:number)=>Math.sign(v)*Math.abs(v)**e;
/** A body along z: rows [z, half width, height over the axis, depth under it, squareness, height of the axis]. a = metres down from the spine, b = the same from the belly. */
export function loft(part:number,rows:readonly (readonly number[])[],us:number[],nv:number,fu:number[]|undefined,fnv:number,o:{flex?:(z:number)=>number;shape?:(p:V3,co:number,u:number)=>void;skin?:Skin;to?:V3}={}):Patch{
 const S:Surface=(u,v)=>{const [z,w,ht,hb,e,y=0]=through(rows,u),a=v*Math.PI*2,co=Math.cos(a),s=Math.sin(a),p:V3=[sgnPow(s,e)*w,y+sgnPow(co,e)*(co>=0?ht:hb),z];o.shape?.(p,co,u);return p;};
 const girth=new Map<number,number[]>(),N=32,down=(u:number,v:number)=>{let g=girth.get(u);if(!g){g=[0];for(let i=1;i<=N;i++)g.push(g[i-1]+dist(S(u,(i-1)/N/2),S(u,i/N/2)));girth.set(u,g);}const k=Math.min(v,1-v)*2*N,i=Math.min(N-1,Math.floor(k));return g[i]+(g[i+1]-g[i])*(k-i);};
 return {part,S,us,vs:spread(0,1,nv),...(fu?{fu,fv:spread(0,1,fnv)}:{to:o.to??S(us[0],0)}),skin:o.skin??((u,v,p)=>{const d=down(u,v);return [d,down(u,.5)-d,o.flex?o.flex(p[2]):0];})};}
/** A wing-shaped part: front and back edge from root to tip, thickness there, the way its flat side faces. a = metres out, b = 0 front .. 1 back edge, flex = 0 root .. 1 tip. */
export function fin(part:number,front:V3[],back:V3[],thick:number[],face:V3,nu:number,nv:number,o:{far?:number|false;fnv?:number;shape?:(u:number,c:number,p:V3)=>void;flex?:number}={}):Patch{
 const n=front.length-1,t=thick.map(v=>[v]),reach=dist(front[0],front[n]);
 const S:Surface=(u,v)=>{const s=u*n,f=through(front,s),b=through(back,s),w=v*Math.PI*2,c=.5-.5*Math.cos(w),side=Math.sin(w)>=0?1:-1,h=side*through(t,s)[0]*2.6*Math.sqrt(c)*(1-c)*Math.sqrt(Math.max(0,1-u**6)),p=[0,1,2].map(k=>f[k]+(b[k]-f[k])*c+face[k]*h) as V3;o.shape?.(u,c,p);return p;};
 return {part,S,us:spread(0,1,nu),vs:spread(0,1,nv),...(o.far===false?{to:front[0].map((v,i)=>(v+back[0][i])/2) as V3}:{fu:spread(0,1,o.far??2),fv:spread(0,1,o.fnv??4)}),skin:(u,v)=>[u*reach,.5-.5*Math.cos(v*Math.PI*2),(o.flex??1)*u]};}
/** A bent tube in the plane x = 0: rows [y, z, half width, half depth]; v = 0 lies to the left of the way it runs (its back, when it runs down). a = row share 0..1, b = share round (0 back .. 1 front). */
export function tube(part:number,rows:readonly (readonly number[])[],us:number[],nv:number,fu?:number[],fnv=4,o:{skin?:Skin;to?:V3;wob?:(u:number,a:number)=>number}={}):Patch{
 const n=rows.length-1,S:Surface=(u,v)=>{const r=through(rows,u),e=.02,a=through(rows,Math.max(0,u-e)),b=through(rows,Math.min(n,u+e)),y=b[0]-a[0],z=b[1]-a[1],l=len(y,z)||1,w=v*Math.PI*2,k=o.wob?o.wob(u,w):1,c=Math.cos(w)*k,s=Math.sin(w)*k;return [s*r[2],r[0]-z/l*c*r[3],r[1]+y/l*c*r[3]];};
 return {part,S,us,vs:spread(0,1,nv),...(fu?{fu,fv:spread(0,1,fnv)}:{to:o.to??S(us[0],0)}),skin:o.skin??((u,v)=>[u/n,Math.min(v,1-v)*2,0])};}
/** A thin leaf between two edges (seen from both sides). a = along, b = 0 at the first edge .. 1 at the second. */
export const leaf=(part:number,A:V3[],B:V3[],nu:number,nv:number,flex=1,far=false):Patch=>({part,S:(u,v)=>{const p=through(A,u*(A.length-1)),q=through(B,u*(B.length-1));return [0,1,2].map(k=>p[k]+(q[k]-p[k])*v) as V3;},us:spread(0,1,nu),vs:spread(0,1,nv),...(far?{fu:[0,1],fv:[0,1]}:{to:[0,1,2].map(k=>(A[0][k]+A[A.length-1][k])/2) as V3}),skin:(u,v)=>[u,v,v*flex],out:1});
/** An eye from afar: a flat hexagon with the eye painted on it (four triangles); without it the animals of the weakest phones had no eyes at all. (tx, tz) = the way that counts as ahead on it. */
export const glance=(at:V3,r:V3,side:1|-1,tx:number,tz:number,flex=0)=>{const fx=tz*side,fz=-tx*side,o=.5*len(fx*r[0],0,fz*r[2]),w=1.1*len(tx*r[0],0,tz*r[2]),h=.93*r[1],k=(u:number,v:number)=>(side>0?4*v:2-4*v)*(1-Math.abs(u-.5))*w;
 return {fu:[0,.5,1],fv:side>0?[-.25,.25]:[.25,.75],coarse:{S:(u:number,v:number)=>[at[0]+fx*o+tx*k(u,v),at[1]+(1-2*u)*h,at[2]+fz*o+tz*k(u,v)] as V3,skin:((u,v)=>[k(u,v),(1-2*u)*h,flex]) as Skin,out:-1 as const}};};
/** The same with two triangles, for those whose coarse mesh has no room: a square inside the eye. */export const square=(p:Patch):Patch=>({...p,fu:[.15,.85]});
/** An eye, a knob. a = metres ahead of its middle, b = metres over it. An eye (part 2, beside the middle) looks a little forward from afar. */
export const ball=(part:number,at:V3,r:V3,nu=5,nv=8,flex=0,to?:V3):Patch=>({part,S:(u,v)=>{const a=u*Math.PI,b=v*Math.PI*2;return [at[0]+r[0]*Math.sin(a)*Math.cos(b),at[1]+r[1]*Math.cos(a),at[2]+r[2]*Math.sin(a)*Math.sin(b)];},us:spread(0,1,nu),vs:part===2&&at[0]>0?spread(-.5,.5,nv):spread(0,1,nv),...(part===2&&at[0]?glance(at,r,at[0]>0?1:-1,at[0]>0?-.25:.25,.97,flex):{}),to:to??[at[0]*.8,at[1],at[2]],skin:(_u,_v,p)=>[p[2]-at[2],p[1]-at[1],flex]});
/** An eye on a stalk is seen from every side: a whole little ball from afar too. */export const round=(p:Patch):Patch=>({...p,coarse:undefined,fu:[0,.5,1],fv:[0,.25,.5,.75,1].map(v=>v+p.vs[0])});
export const mirror=(p:V3):V3=>[-p[0],p[1],p[2]];
export const both=(f:(side:1|-1,m:(p:V3)=>V3)=>Patch):Patch[]=>[f(1,p=>p),f(-1,mirror)];
const dist=(a:V3,b:V3)=>len(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

type Sink={pos:number[];nor:number[];far:number[];skin:number[];idx:number[]};
const sink=():Sink=>({pos:[],nor:[],far:[],skin:[],idx:[]});
function* put(out:Sink,p:Patch,us:number[],vs:number[],toFar:boolean):Generator<void,void>{
 const base=out.pos.length/3,U0=us[0],U1=us[us.length-1],e=(U1-U0)*2e-3,ev=2e-3,S=p.S,P=us.map(u=>vs.map(v=>S(u,v)));
 let vol=0;const m=S((U0+U1)/2,0),q0=S((U0+U1)/2,.5),mid=[0,1,2].map(k=>(m[k]+q0[k])/2);
 if(!p.out)for(let i=0;i+1<us.length;i++)for(let j=0;j+1<vs.length;j++){const c=[P[i][j],P[i+1][j],P[i+1][j+1],P[i][j+1]].map(q=>q.map((v,k)=>v-mid[k]));for(const [x,y,z] of [[c[0],c[1],c[2]],[c[0],c[2],c[3]]])vol+=x[0]*(y[1]*z[2]-y[2]*z[1])-x[1]*(y[0]*z[2]-y[2]*z[0])+x[2]*(y[0]*z[1]-y[1]*z[0]);}
 const o=p.out??(vol>=0?1:-1);
 /* a big patch (a turtle's shell) in several turns */yield;for(let i=0;i<us.length;i++){const u0=us[i];if(i&&i%6===0)yield;vs.forEach((v,j)=>{
  const q=P[i][j],u=clamp(u0,U0+e*2,U1-e*2),a=S(u-e,v),b=S(u+e,v),c=S(u,v-ev),d=S(u,v+ev),x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],X=d[0]-c[0],Y=d[1]-c[1],Z=d[2]-c[2];let nx=(y*Z-z*Y)*o,ny=(z*X-x*Z)*o,nz=(x*Y-y*X)*o;const l=len(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
  out.pos.push(...q);out.nor.push(nx,ny,nz);
  if(toFar&&p.fu&&p.fv){const at=(L:number[],w:number)=>{let k=0;while(k<L.length-2&&L[k+1]<w-1e-9)k++;return [k,clamp((w-L[k])/(L[k+1]-L[k]),0,1)] as const;},[ku,f]=at(p.fu,u0),[kv,g]=at(p.fv,v),G=p.coarse?.S??S,A=G(p.fu[ku],p.fv[kv]),B=G(p.fu[ku+1],p.fv[kv]),C=G(p.fu[ku+1],p.fv[kv+1]),D=G(p.fu[ku],p.fv[kv+1]);
   for(let k=0;k<3;k++)out.far.push((A[k]*(1-f)+B[k]*f)*(1-g)+(D[k]*(1-f)+C[k]*f)*g);}
  else out.far.push(...(toFar&&p.to?p.to:q));
  const s=p.skin(u0,v,q);out.skin.push(p.part,s[0],s[1],s[2]);});}
 const w=vs.length,near=(m:number,n:number)=>len(out.pos[m*3]-out.pos[n*3],out.pos[m*3+1]-out.pos[n*3+1],out.pos[m*3+2]-out.pos[n*3+2])<1e-6;
 for(let i=0;i+1<us.length;i++)for(let j=0;j+1<w;j++){const a=base+i*w+j,b=a+w,c=b+1,d=a+1,t=(x:number,y:number,z:number)=>{if(!(near(x,y)||near(y,z)||near(z,x)))out.idx.push(...(o>0?[x,y,z]:[x,z,y]));};t(a,b,c);t(a,c,d);}}
function geometry(o:Sink,g:T.BufferGeometry):T.BufferGeometry{
 const n=o.pos.length/3,N=new Int8Array(n*4);for(let i=0;i<n;i++)for(let k=0;k<3;k++)N[i*4+k]=Math.round(o.nor[i*3+k]*127);
 g.setAttribute('position',new T.Float32BufferAttribute(o.pos,3));g.setAttribute('normal',new T.BufferAttribute(N,4,true));g.setAttribute('aFar',new T.Float32BufferAttribute(o.far,3));g.setAttribute('aSkin',new T.Float32BufferAttribute(o.skin,4));g.setIndex(new T.BufferAttribute(new Uint16Array(o.idx),1));return g;}
export type Built={near:T.BufferGeometry;far:T.BufferGeometry};
const kept=new Map<string,Built>();
/** A shape is worked out once and kept: animals come and go with the places, their corners stay on the graphics chip. */
export const once=(name:string,make:()=>Built):Built=>{let b=kept.get(name);if(!b)kept.set(name,b=make());return b;};
/** Is it there already; and one that came ready made (ready.ts): whoever was first stays. */
export const known=(name:string)=>kept.get(name),keep=(name:string,b:Built)=>{if(!kept.has(name))kept.set(name,b);};
/** The same corners with room of its own for what each animal does. */
export const twin=(g:T.BufferGeometry)=>{const t=new T.BufferGeometry();for(const k in g.attributes)t.setAttribute(k,g.attributes[k]);t.setIndex(g.index);return t;};
/** Let go of a twin: the shared corners stay. */
export const untwin=(t:T.BufferGeometry,own:readonly string[])=>{for(const k in t.attributes)if(!own.includes(k))t.deleteAttribute(k);t.setIndex(null);t.dispose();};
/** While set, `build` gives back empty shapes and leaves the work here, a patch a step (`ahead`). */
let later:Generator<void,void>[]|null=null;
function* grow(patches:Patch[],b:Built):Generator<void,void>{const n=sink(),f=sink();for(const p of patches){yield* put(n,p,p.us,p.vs,true);yield;if(p.fu&&p.fv){yield* put(f,p.coarse?{...p,...p.coarse}:p,p.fu,p.fv,false);yield;}}geometry(n,b.near);yield;geometry(f,b.far);}
export function build(patches:Patch[]):Built{const b={near:new T.BufferGeometry(),far:new T.BufferGeometry()},w=grow(patches,b);if(later)later.push(w);else whole(w);return b;}
/** A shape before anybody asks for it, a patch a step: `once` finds it ready. */
export function* ahead(name:string,make:()=>Built):Generator<void,void>{if(kept.has(name))return;later=[];let b:Built,l:Generator<void,void>[];try{b=make();}finally{l=later;later=null;}yield;for(const w of l){yield* w;yield;}if(!kept.has(name))kept.set(name,b);}
export const triangles=(g:T.BufferGeometry)=>(g.index?g.index.count:0)/3;
export const bytes=(g:T.BufferGeometry)=>Object.values(g.attributes).reduce((s,a)=>s+(a as T.BufferAttribute).array.byteLength,g.index?.array.byteLength??0);

export const col=(h:string)=>{const c=new T.Color(h);return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;};
/** Small helpers for the paint. lfW-faded: nothing flickers far off. */
const HELP=/* glsl */`
float lfH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float lfN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lfH(i),lfH(i+vec2(1.,0.)),f.x),mix(lfH(i+vec2(0.,1.)),lfH(i+1.),f.x),f.y);}
/** Irregular cells: x = how far from the seam, y = the cell's own number, z = how far from its middle. */
vec3 lfCell(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,h=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=i+g,o=vec2(lfH(c),lfH(c+17.3))*.7+.15;float d=length(g+o-f);if(d<a){b=a;a=d;h=lfH(c+5.1);}else if(d<b)b=d;}return vec3(b-a,h,a);}
float lfDot(vec2 q,float r,float jit){vec2 i=floor(q),f=fract(q)-.5-(vec2(lfH(i),lfH(i+7.3))-.5)*jit;float w=fwidth(q.x)+fwidth(q.y);r*=.7+.5*lfH(i+3.1);return mix(smoothstep(r+.05+w*.5,r-.05-w*.5,length(f)),r*r*2.6,smoothstep(.5,1.1,w));}
float lfLine(float v,float at,float r){float w=fwidth(v);return smoothstep(r+w,r-w*.2,abs(v-at));}
/** A round living eye: pupil, iris, lid, spark. d = metres from its middle (ahead, up). */
vec3 lfEye(vec2 d,float r,vec3 iris,vec3 lid){float l=length(d)/r;vec3 c=mix(vec3(.004,.007,.014),iris*(.75+.5*smoothstep(-.6,.6,-d.y/r)),smoothstep(.56,.64,l));c=mix(c,vec3(.01),smoothstep(.80,.86,l));c=mix(c,lid,smoothstep(.93,1.,l));return mix(c,vec3(1.6),smoothstep(.25,.17,length(d/r-vec2(.24,.34)))+.6*smoothstep(.13,.07,length(d/r+vec2(.26,.30))));}`;
export type Look={/** GLSL: vec3 pose(vec3 p,vec4 s); may read iA, iB, uTime, uMelt, uDiver, uCam. Those are declared below for everybody: declared once more here or in `head` the shader is refused, and in the game the animal is simply not there (tests/under-shaders.cjs). */pose:string;/** GLSL after the corner has its place in the sea (w; may write w, vN) and on the glass (gl_Position). */world?:string;clip?:string;/** GLSL: writes `a` (its colour) from S (part, a, b, flex), P, M (place and light direction on the still body), n, V, vA, vB; may write wet, rim, ao, add. */paint:string;head?:string;/** Size of a step for the light's direction (m). */step?:number;rays?:number;side?:T.Side;uniforms?:Record<string,T.IUniform>;name:string};
/** You as something solid, for every animal's corners (written once a picture by bump.ts): your middle and how round you are (0 = nobody there), half your length, half your width, each with 1 / its length squared; how much shorter you are at the ends across. */
export const YOU_THERE={value:[new T.Vector4(0,0,0,0),new T.Vector4(),new T.Vector4(),new T.Vector4()]};
/** Whatever thin part of an animal reaches into you is bent out round you: a fin, a wing tip, a tentacle never shows through you. `o` = the height of its own middle: what lies right across you goes over or under you as a whole, to the side it is on. */
export const ROUND_YOU=/* glsl */`uniform vec4 uYou[4];vec3 roundYou(vec3 w,float o){vec3 d=w-uYou[0].xyz;float a=clamp(dot(d,uYou[2].xyz)*uYou[2].w,-1.,1.),e=1.-uYou[3].x*abs(a);d-=uYou[1].xyz*clamp(dot(d,uYou[1].xyz)*uYou[1].w,-e,e)+uYou[2].xyz*a;d.y+=o<uYou[0].y?-.12:.12;float l=length(d);return l<uYou[0].w?w+d*(uYou[0].w/max(l,.03)-1.):w;}`;
export function lifeMaterial(U:WaterUniforms,o:Look){
 const uMelt={value:0},m=new T.ShaderMaterial({name:'life-'+o.name,uniforms:{...U,...o.uniforms,uMelt,uYou:YOU_THERE},side:o.side??T.FrontSide,vertexShader:/* glsl */`
attribute vec3 aFar;attribute vec4 aSkin,iA,iB;uniform float uTime,uMelt;uniform vec3 uDiver,uCam;${o.head??''}
varying vec3 vP,vN,vQ,vM;varying vec4 vS,vA,vB;
${o.pose}
${ROUND_YOU}
void main(){vec3 p=mix(position,aFar,uMelt<0.?iB.w:uMelt),n=normal,t=normalize(abs(n.y)<.8?cross(n,vec3(0.,1.,0.)):cross(n,vec3(1.,0.,0.))),b=cross(n,t);float e=${(o.step??.01).toFixed(4)};
 vec3 q=pose(p,aSkin),N=cross(pose(p+t*e,aSkin)-q,pose(p+b*e,aSkin)-q);
 #ifdef USE_INSTANCING
 mat4 W=modelMatrix*instanceMatrix;
 #else
 mat4 W=modelMatrix;
 #endif
 vec4 w=W*vec4(q,1.);vN=mat3(W)*N;${o.world??''}w.xyz=roundYou(w.xyz,W[3].y);vP=w.xyz;vQ=p;vM=n;vS=aSkin;vA=iA;vB=iB;gl_Position=projectionMatrix*viewMatrix*w;${o.clip??''}}`,
 fragmentShader:WATER_GLSL(o.rays??0)+HELP+/* glsl */`
varying vec3 vP,vN,vQ,vM;varying vec4 vS,vA,vB;${o.head??''}
void main(){vec3 n=normalize(vN),P=vQ,M=normalize(vM),V=normalize(uCam-vP);if(!gl_FrontFacing)n=-n;vec4 S=vS;float part=S.x,wet=.25,rim=.35,ao=1.,far=distance(uCam,vP);vec3 a=vec3(.5),add=vec3(0.);
${o.paint}
 vec3 l=lightUp(a,n,vP,ao)+a*uUp*.20*ao;float nv=max(dot(n,V),0.),sun=exp(vP.y*.03);
 // skin that shines a little, and the bright water behind it round the edge
 vec3 h=normalize(uSunDir+V);float g=max(dot(n,h),0.);l+=vec3(.9,1.,.95)*wet*(smoothstep(.93,.985,g)*.32+pow(g,14.)*.16)*sun;l+=(uUp*.8+uAhead*.4)*rim*pow(1.-nv,3.)*(.35+.65*max(n.y,0.));
 l+=add;gl_FragColor=vec4(inWater(l,vP),1.);${FINISH}}`});
 return Object.assign(m,{uMelt});}
/** uMelt below 0: each animal melts by its own iB.w (jellies). */
export type LifeMaterial=ReturnType<typeof lifeMaterial>;

/** What a bump does to the animals of a herd: bump.ts writes the blow, `place` carries it out, the mind reads `hit` (0 nothing .. 1 the height of its answer) and `news` (1 = hit just now; it sets it back).
 *  A row each: 0..2 moved aside by (m) | 3..5 that fast (m/s) | 6 when it was hit (uTime) | 7 how hard 0..1 | 8 to which of its sides it was pushed (its left = 1) | 9 along its nose (forwards = 1) | 10 when it was moved last | 11 when it was last touched | 12..14 which way it was pushed (in the sea) | 15..18 where its middle was when it was last near you, and when */
export const ROW=20;
/** How a kind shakes: seconds its answer takes; whole turns about its long axis; rocking, turned aside, nose up and down (rad); soft as jelly 0..1; `floor`: it stands there and is never lifted, `fixed`: nor moved, `bend`: rooted, it leans aside (its own mind reads how far, rows 0..2). */
export type Shake={last:number;spin:number;rock:number;veer:number;nod:number;soft:number;floor:boolean;fixed:boolean;bend:boolean};
export type Knock={n:number;row:Float32Array;hit:Float32Array;news:Uint8Array;live:Uint8Array;way:Shake;/** Less motion: it is moved and answers, it does not tumble. */calm:boolean;/** What it does then (act.ts): how its kind is, a row of numbers each, the stones round it, whether anybody ever did, the middle of its round. */trait:Trait|null;act:Float64Array;stones:Float64Array;acts:boolean;home:readonly number[]|null;/** The great ones write their beat here (rad): so a fluke is solid where it is drawn. */beat:Float32Array;/** Who swims with a body of its own (body.ts): what it can do, a row of numbers each. */swim:Table|null;body:Float64Array;/** Called by the sonar: until then it may hurry after its mind as fast as it must (s, the water's clock; cast.ts). */haste:Float64Array};
export const knocks=(n:number):Knock=>({n,row:Float32Array.from({length:n*ROW},(_,i)=>[6,10,11,18].includes(i%ROW)?-99:0),hit:new Float32Array(n),news:new Uint8Array(n),live:new Uint8Array(n),way:{last:1.4,spin:0,rock:.2,veer:0,nod:0,soft:0,floor:false,fixed:false,bend:false},calm:false,trait:null,act:new Float64Array(n*AROW),stones:new Float64Array(n*32),acts:false,home:null,beat:new Float32Array(n),swim:null,body:new Float64Array(n*BROW),haste:new Float64Array(1)});
/** A herd's mesh carries them, so the step that finds who is near needs no list of its own. `who`: whose row belongs to the n-th of the draw (jellies change places). */
export type Bumped=T.InstancedMesh&{knock:Knock;who:Int16Array};
/** Bumped into: pushed aside and softly back to its own way, rocking, until its answer is over. `P` as `place` reads it: x y z, pitch, yaw, roll, size, squash. Only for those that were (`live`). */
export function jolt(K:Knock,k:number,P:Float64Array,t:number,r=0,air=false,floor?:(x:number,z:number)=>number){
 const j=k*ROW,R=K.row,w=K.way,busy=K.act[k*AROW]>0;if(busy)act(K,k,P,t,r);const s=t-R[j+6],g=t-R[j+10],dt=g>.1?.1:g>0?g:0,top=P[1];R[j+10]=t;let far=0;
 /* who swims is carried off by the shove and swims back by itself; the others are drawn back softly to where they stand (a swimmer that glides back sideways, as if on a rubber band, is no swimmer) */const own=K.swim!==null&&!busy,back=own?0:5,B=K.body,q_=k*BROW;for(let n=0;n<3;n++){const v=(R[j+3+n]-R[j+n]*back*dt)/(1+3.2*dt),x=w.fixed||w.floor&&n===1?0:R[j+n]+v*dt;R[j+3+n]=v;R[j+n]=x;far+=(x<0?-x:x)+(v<0?-v:v)*.3;if(!w.bend)P[n]+=x;if(own){B[q_+n]+=x;R[j+n]=0;}}
 if(floor&&!w.floor){/* not shoved into the floor (its own way may lie lower) */const f=Math.min(top,floor(P[0],P[2])+r*.25);if(P[1]<f)P[1]=f;}if(!air&&P[1]>-.3&&P[1]>top)P[1]=top>-.3?top:-.3;
 if(s>=w.last||s<0){K.hit[k]=0;/* what is left of the shove is never simply dropped (2 cm in one picture is a twitch of 1 m/s; and whoever was touched by less than that jumped there and back): who swims has it in its body from now on and swims back by itself, the others wait until nobody can see it */const swims=K.swim!==null;if(far<(swims?.02:.0015)&&!(K.act[k*AROW]>0)){K.live[k]=0;if(swims){const B=K.body,q=k*BROW;for(let n=0;n<3;n++){B[q+n]+=R[j+n];B[q+SLIP+n]+=R[j+3+n];}}R.fill(0,j,j+6);}return;}
 let up=s/.09,down=(s/w.last-.42)/.58;up=up>1?1:up;down=down<0?0:down;const e=up*up*(3-2*up)*(1-down*down*(3-2*down)),p=R[j+7],a=R[j+8],b=R[j+9];K.hit[k]=e*(.55+.45*p);if(K.calm)return;
 /* a firm bump turns the playful ones right round; the end of a whole turn is its beginning */const L=w.last<1.5?w.last:1.5,u=s<L?s/L:1,turn=w.spin&&p>.42&&!(K.swim&&busy)/* (who swims and answers turns over with its body, in its play) */?w.spin*6.28318530718*u*u*(3-2*u)*(a<0?-1:1):0,q=(.45+.55*p)*Math.exp(-s*2.3);
 P[5]+=turn+w.rock*q*(a<0?-.35+.65*a:.35+.65*a)*Math.sin(s*8.6);/* a long body is not turned aside in a tenth of a second */const v_=K.swim?Math.min(1,s/(.16+r*.12)):1;P[4]+=w.veer*(.4+.6*p)*a*(K.swim?v_*v_*(3-2*v_)*(1-down*down*(3-2*down)):e);P[3]-=w.nod*q*(b+R[j+13]*.7)*Math.sin(s*7.4);P[7]=w.soft*q*Math.sin(s*13);}
/** All animals of a kind: one draw. `put` one, then `show` once a frame: near or far shape by the nearest one's distance, hidden past `see`. */
export function herd(o:{name:string;built:Built;material:LifeMaterial;n:number;U:WaterUniforms;tier:Tier;/** How big one is (m, half). */r:number;/** Melting distance (m). */from?:number;to?:number;see?:number;/** Lives on the floor: it does not make room for the lens (the lens goes round it, cast.ts). */firm?:boolean;/** It may leave the water. */air?:boolean;/** Making room for the lens it does not go into the floor. */floor?:(x:number,z:number)=>number;/** Two draws of the same animals share what a bump did to them. */knock?:Knock;/** It swims: it goes along its nose, turns and changes its speed as a body can (body.ts). Its mind only says where to. */swim?:Swims}){
 const near=twin(o.built.near),far=twin(o.built.far),shy=2+o.r*.9,off=new Float32Array(o.n*3),/** Where the floor was asked last (x, z), and how high it is there (y). */low=new Float64Array(o.n*3).fill(1e9),when=new Float32Array(o.n).fill(-9);
 const iA=new T.InstancedBufferAttribute(new Float32Array(o.n*4),4),iB=new T.InstancedBufferAttribute(new Float32Array(o.n*4),4);for(const a of [iA,iB])a.setUsage(T.DynamicDrawUsage);for(const g of [near,far]){g.setAttribute('iA',iA);g.setAttribute('iB',iB);}
 const mesh=new T.InstancedMesh(near,o.material,o.n);mesh.name='life-'+o.name;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.boundingSphere=new T.Sphere(new T.Vector3(),1);mesh.castShadow=mesh.receiveShadow=false;
 const M=mesh.instanceMatrix.array as Float32Array,from=o.from??9,to=o.to??14,see=o.see??62;
 // nothing swims across the lens: it makes room in a soft curve, and what cannot get away in time (you race past) is small for that moment.
 // No garbage: numbers go through P, because a number handed to a function that is not compiled into its caller is wrapped up and thrown away (x, y, z, pitch, yaw, roll, size)
 const /** When it was drawn last (a row, because a plain number that changes is wrapped up anew each time). */shown=new Float64Array(1),P=new Float64Array(8),K=o.knock??knocks(o.n),who=Int16Array.from({length:o.n},(_,i)=>i),/** Room for the lens: so far aside, into `off`. */room=(i:number,none:boolean)=>{const c=o.U.uCam.value,j=i*3,t=o.U.uTime.value,gone=t-when[i],dt=gone>.1?.1:gone>0?gone:0,fresh=gone>.5;when[i]=t;const dx=P[0]-c.x,dy=P[1]-c.y+.35,dz=P[2]-c.z,D=dx*dx+dy*dy+dz*dz;let w=0;
  if(D<shy*shy*9&&!none){const d=Math.sqrt(D)||.01;w=(Math.sqrt(Math.sqrt(D*D+shy*shy*shy*shy))-d)/d;}else if(!off[j]&&!off[j+1]&&!off[j+2])return false;const k=fresh?1:1-Math.exp(-dt*5),top=2.6*dt;
  for(let n=0;n<3;n++){let g=((n===0?dx:n===1?dy*.8:dz)*w-off[j+n])*k;if(!fresh)g=Math.min(top,Math.max(-top,g));const v=off[j+n]+g;off[j+n]=w===0&&v<1e-3&&v>-1e-3?0:v;}return true;},
 /** Aside with it, not through the bright line, not into the floor. */over=(i:number)=>{const j=i*3,y=P[1],lid=y>-.3?y:-.3;P[0]+=off[j];P[1]=o.air&&y>-.3?y:Math.min(y+off[j+1]*/* (who swims steers past it to the side by itself, body.ts: nobody dives away under it) */(K.swim?.25:1),Math.min(lid,-.12));P[2]+=off[j+2];/* no rare branches here: the first time one is taken the engine drops its fast version of this for all animals */if(o.floor&&!K.swim/* (that body looks for itself) */){/* the floor is asked again when it is a hand's breadth further, not in every picture: each question wraps three numbers up and throws them away */const a=P[0]-low[j],b=P[2]-low[j+2];if(a*a+b*b>.02){low[j]=P[0];low[j+2]=P[2];low[j+1]=o.floor(P[0],P[2]);}P[1]=Math.max(P[1],/* (its own way may lie lower) */Math.min(y,low[j+1]+o.r*.2));}},
 /** What cannot get away in time. */small=()=>{const c=o.U.uCam.value,X=P[0]-c.x,Y=P[1]-c.y,Z=P[2]-c.z,D=X*X+Y*Y+Z*Z;if(D>shy*shy)return;const q=Math.sqrt(D),m=Math.min(1,Math.max(0,(q/shy-.35)/.45));P[6]*=.15+.85*m*m*(3-2*m);},
 /** Turned as three.js does it for YXZ (first the roll, then the pitch, then the yaw), written straight into the row of matrices. */
 place=(i:number)=>{P[7]=0;const own=who[i];/* who swims steers round the lens; the others are eased aside */if(K.swim){const busy=K.act[own*AROW]>1;if(!o.firm&&room(i,busy)&&!busy)over(i);/* (1: it was touched and has not begun yet) */if(!(K.act[own*AROW]>1)){TICK[0]=o.U.uTime.value;along(K,own,P,mesh.visible,leaving(K,own,TICK[0]));}}if(K.live[own])jolt(K,own,P,o.U.uTime.value,o.r,!!o.air,o.floor);if(!o.firm){if(!K.swim&&room(i,false))over(i);small();}const j=i*16,h=P[6]*(1-P[7]),s=P[6]*(1+P[7]*.6),a=Math.cos(P[3]),b=-Math.sin(P[3]),c=Math.cos(P[4]),d=Math.sin(P[4]),e=Math.cos(P[5]),f=Math.sin(P[5]);
  M[j]=(c*e+d*f*b)*s;M[j+1]=a*f*s;M[j+2]=(c*f*b-d*e)*s;M[j+3]=0;M[j+4]=(d*e*b-c*f)*h;M[j+5]=a*e*h;M[j+6]=(d*f+c*e*b)*h;M[j+7]=0;M[j+8]=a*d*s;M[j+9]=-b*s;M[j+10]=a*c*s;M[j+11]=0;M[j+12]=P[0];M[j+13]=P[1];M[j+14]=P[2];M[j+15]=1;};
 if(o.swim)K.swim=table(o.swim,o.r,o.floor);
 return {mesh:Object.assign(mesh,{knock:K,who}) as Bumped,material:o.material,/** What it was hit with (see `Knock`), and which row belongs to the i-th of the draw. */hit:K.hit,news:K.news,blow:K.row,/** It is at its answer (act.ts): its own mind only waits. */busy:(k:number)=>K.act[k*AROW]>0,who,/** For the hot loops: write P (x, y, z, pitch, yaw, roll, size), then place(i). `put` does the same with numbers handed over. */P,place,iA:iA.array as Float32Array,iB:iB.array as Float32Array,
  put(i:number,x:number,y:number,z:number,pitch:number,yaw:number,roll:number,size:number){P[0]=x;P[1]=y;P[2]=z;P[3]=pitch;P[4]=yaw;P[5]=roll;P[6]=size;place(i);},
  /** Upload and choose the shape; false = too far to be seen (nothing is uploaded or drawn). */
  show():boolean{const c=o.U.uCam.value,cx=c.x,cy=c.y,cz=c.z,count=mesh.count,end=count*16;let d=1e18,x=0,y=0,z=0,k=0;for(let j=12;j<end;j+=16){const a=M[j],b=M[j+1],e=M[j+2],u=a-cx,v=b-cy,w=e-cz,q=u*u+v*v+w*w;if(q<d)d=q;x+=a;y+=b;z+=e;}d=Math.sqrt(d)-o.r;x/=count;y/=count;z/=count;
   mesh.visible=d<see;if(!mesh.visible)return false;if(K.acts)strokes(K,who,iA.array as Float32Array,mesh.count);if(K.swim){const t=o.U.uTime.value,g=t-shown[0];shown[0]=t;TICK[1]=g>0&&g<.1?g:g>0?.1:0;beats(K,who,iA.array as Float32Array,iB.array as Float32Array,mesh.count);}for(let j=12;j<end;j+=16){const u=M[j]-x,v=M[j+1]-y,w=M[j+2]-z,q=u*u+v*v+w*w;if(q>k)k=q;}const ball=mesh.boundingSphere!,at=ball.center;at.x=x;at.y=y;at.z=z;ball.radius=Math.sqrt(k)+o.r*1.6;
   const weak=o.tier>1;o.material.uMelt.value=weak?1:clamp((d-from)/(to-from),0,1);mesh.geometry=weak||d>=to?far:near;mesh.instanceMatrix.needsUpdate=iA.needsUpdate=iB.needsUpdate=true;return true;},
  cost:{near:triangles(o.built.near),far:triangles(o.built.far),draws:1,kB:Math.round((bytes(o.built.near)+bytes(o.built.far))/1024)},
  dispose(){mesh.dispose();for(const g of [near,far])untwin(g,['iA','iB']);o.material.dispose();}};}

/** A swimmer that turns towards a place no faster than its body allows, leans into the turn and keeps off sand and surface. */
export type Mover={x:number;y:number;z:number;yaw:number;pitch:number;roll:number;turn:number;speed:number;/** Where it last asked for the floor, and what it heard (`sound`). */fx:number;fz:number;fy:number};
export const mover=(x:number,y:number,z:number,yaw=0):Mover=>({x,y,z,yaw,pitch:0,roll:0,turn:0,speed:0,fx:1e9,fz:0,fy:-1e3});
/** Its first place: over the floor that is there, even when its round leads over a hill. */
export function wake(m:Mover,floor:(x:number,z:number)=>number,room:number):Mover{const y=floor(m.x,m.z)+room;if(m.y<y)m.y=Math.min(-.6,y);return m;}
/** One step towards a place: to x, y, z, how fast, how quickly it turns, how far it leans, dt. Numbers lie in TO, not in the call: seven handed over would be wrapped up and thrown away in every picture. */
export const TO=new Float64Array(7);
export function steer(s:Mover,tx:number,ty:number,tz:number,speed:number,rate:number,lean:number,dt:number){TO[0]=tx;TO[1]=ty;TO[2]=tz;TO[3]=speed;TO[4]=rate;TO[5]=lean;TO[6]=dt;go(s);}
export function go(s:Mover){const rate=TO[4],dt=TO[6];
 const dx=TO[0]-s.x,dz=TO[2]-s.z,l=Math.sqrt(dx*dx+dz*dz),want=clamp(wrap(Math.atan2(dx,dz)-s.yaw)*1.4,-rate,rate);s.turn+=(want-s.turn)*(1-Math.exp(-dt*1.8));s.yaw=wrap(s.yaw+s.turn*dt);
 s.pitch+=(clamp(Math.atan2(TO[1]-s.y,Math.max(l,1.5)),-.65,.65)-s.pitch)*(1-Math.exp(-dt*1.1));s.roll+=(-s.turn*TO[5]-s.roll)*(1-Math.exp(-dt*2));s.speed+=(TO[3]-s.speed)*(1-Math.exp(-dt*1.2));
 const c=Math.cos(s.pitch);s.x+=Math.sin(s.yaw)*c*s.speed*dt;s.z+=Math.cos(s.yaw)*c*s.speed*dt;s.y+=Math.sin(s.pitch)*s.speed*dt;}
/** The floor under it, into `fy`: asked again every 15 cm (sooner where it is close), not in every picture. ahead = and so many metres before its nose, whichever is higher: a long animal goes up before the slope does. */
export function sound(s:{x:number;y:number;z:number;yaw?:number;fx:number;fz:number;fy:number},floor:(x:number,z:number)=>number,ahead=0){const a=s.x-s.fx,b=s.z-s.fz;if(a*a+b*b>(s.y-s.fy<.8?.0025:.0225)){s.fx=s.x;s.fz=s.z;s.fy=floor(s.x,s.z);if(ahead){const w=s.yaw??0,g=floor(s.x+Math.sin(w)*ahead,s.z+Math.cos(w)*ahead);if(g>s.fy)s.fy=g;}}}
/** The way out of the Current (BANK) and how much it matters here: 0 = it is far, 1 = no nearer. A large one bends its way with it, and `ashore` keeps it out for certain. */
export const BANK={x:0,z:0,over:0,wet:0};
export function bank(o:LifeOptions,s:{x:number;z:number}){BANK.over=BANK.wet=0;if(!o.off)return;const c=o.clear??11,x=s.x,z=s.z,d=o.off(x,z);if(d>c+7)return;const a=o.off(x+1,z)-o.off(x-1,z),b=o.off(x,z+1)-o.off(x,z-1),l=Math.sqrt(a*a+b*b)||1;BANK.x=a/l;BANK.z=b/l;BANK.over=c-d;BANK.wet=clamp(1-(d-c)/7,0,1);}
/** After its step: what is still too near the Current goes back out, a little each picture. */
export function ashore(s:{x:number;z:number},dt:number){if(BANK.over>0){const k=BANK.over*Math.min(1,dt*4);s.x+=BANK.x*k;s.z+=BANK.z*k;}}
/** Never through stone: out of the round things near its home, softly; r = how much room it needs. */
export function past(s:{x:number;y:number;z:number},rocks:readonly number[]|undefined,r:number,dt:number){if(rocks)for(let i=0;i<rocks.length;i+=4){const dx=s.x-rocks[i],dy=s.y-rocks[i+1],dz=s.z-rocks[i+2],R=rocks[i+3]+r,q=dx*dx+dy*dy+dz*dz;if(q>=R*R||q<1e-6)continue;const d=Math.sqrt(q),k=(R/d-1)*Math.min(1,dt*6);s.x+=dx*k;s.y+=dy*k;s.z+=dz*k;}}
/** Two of a kind keep r metres between them, each giving way by half. */
export function apart(a:{x:number;y:number;z:number},b:{x:number;y:number;z:number},r:number,dt:number){const x=a.x-b.x,y=a.y-b.y,z=a.z-b.z,q=x*x+y*y+z*z;if(q>=r*r)return;const l=Math.sqrt(x*x+z*z),k=(r-Math.sqrt(q))*Math.min(1,dt*3)*.5,ux=l>.01?x/l:1,uz=l>.01?z/l:0;a.x+=ux*k;a.z+=uz*k;b.x-=ux*k;b.z-=uz*k;}
/** Two of a group never swim through each other (owner, Dec 26 2026: two hammerheads did). Their middle lines, `l` to each side and as far ahead as they get in half a second, keep `r` metres between them: they give way early and softly, and where their ways
 *  cross the upper one goes over, the lower one under. `share` = how much of it a does (the rest b); `flat` = they stand on the floor. */
export function abreast(a:{x:number;y:number;z:number;yaw:number;speed?:number},b:{x:number;y:number;z:number;yaw:number;speed?:number},r:number,l:number,dt:number,share=.5,flat=false){
 const x=a.x-b.x,y=flat?0:a.y-b.y,z=a.z-b.z,la=l+(a.speed??0)*.5,lb=l+(b.speed??0)*.5,R=r*1.8,far=la+lb+R;if(x*x+y*y+z*z>=far*far)return;const A=Math.sin(a.yaw),C=Math.cos(a.yaw),D=Math.sin(b.yaw),E=Math.cos(b.yaw),d=A*D+C*E,c=A*x+C*z,f=D*x+E*z,q=1-d*d;
 let s=q>.02?(d*f-c)/q:0;s=s<-l?-l:s>la?la:s;let t=d*s+f;t=t<-l?-l:t>lb?lb:t;s=d*t-c;s=s<-l?-l:s>la?la:s;const X=x+A*s-D*t,Z=z+C*s-E*t,h=Math.sqrt(X*X+y*y+Z*Z);if(h>=R)return;
 /* over and under first, aside where there is room */const ux=h>.01?X:C,uy=flat?0:y+(y>=0?.7:-.7)*r,uz=h>.01?Z:-A,m=Math.sqrt(ux*ux+uy*uy+uz*uz)||1,/* never a jump: at most a metre a second */k=Math.min(1.1,1.9*(1-h/R)*Math.min(1,r)+(h<r?(r-h)*5:0))*Math.min(.1,dt)/m,g=k*share*2,e=k*(1-share)*2;a.x+=ux*g;a.y+=uy*g;a.z+=uz*g;b.x-=ux*e;b.y-=uy*e;b.z-=uz*e;}
/** Room in a small school: the i-th of n fish is eased aside from those it is about to swim in. F: a row a fish of N numbers, x y z first, the seventh its heading. ROOM: how far apart (m; their length counts half: they swim side by side) and the seconds of this picture (handed over like this they cost nothing). Never a jump: 1.4 m/s at most. */
export const ROOM=new Float64Array(2);
export function room(F:Float32Array,N:number,n:number,i:number){const j=i*N,r=ROOM[0],far=4*r*r;let s=9,c=0;for(let q=0;q<n;q++){if(q===i)continue;const g=q*N,x=F[j]-F[g],y=F[j+1]-F[g+1],z=F[j+2]-F[g+2];if(x*x+y*y+z*z>=far)continue;if(s>1){s=Math.sin(F[j+6]);c=Math.cos(F[j+6]);}const l=.5*(x*s+z*c),X=x-l*s,Z=z-l*c,d=Math.sqrt(X*X+y*y+Z*Z);if(d>=r)continue;const k=Math.min(1.4,3.4*(1-d/r))*Math.min(.1,ROOM[1]),e=i<q?1:-1;if(d>.01){F[j]+=X*k/d;F[j+1]+=y*k/d;F[j+2]+=Z*k/d;}else{F[j]+=c*e*k;F[j+2]-=s*e*k;}}}
/** The same as `aside`, worked out from where you are. */
export function yieldTo(s:{x:number;y:number;z:number},p:Who,r:number,dt:number){const x=p.x-s.x,y=p.y-s.y,z=p.z-s.z,q=x*x+y*y+z*z;if(q<r*r&&q>1e-4){const d=Math.sqrt(q),k=(r-d)*Math.min(1,dt*5)/d;s.x-=x*k;s.y-=y*k*.6;s.z-=z*k;}}
/** Never through the swimmer: closer than r it is eased aside. dx, dy, dz = from it to them, d = how far. */
export function aside(s:{x:number;y:number;z:number},dx:number,dy:number,dz:number,d:number,r:number,dt:number){if(d<r&&d>.01){const k=(r-d)*Math.min(1,dt*5)/d;s.x-=dx*k;s.y-=dy*k*.6;s.z-=dz*k;}}
