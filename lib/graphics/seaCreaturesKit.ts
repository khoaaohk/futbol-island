/**
 * The detailed whale shark, humpback and manta (Dec 23 2026; switch sea_surf; a lazy piece, see seaCreatures.ts).
 *
 * SHAPE. Every part is a smooth surface S(u, v) worked out here from a few measurements (no model files): bodies are rings along a
 * spine, fins are wings with a rounded front edge, a real thickness and a thin back edge. Each surface is read twice: a fine mesh for
 * near and a coarse one for far whose corners lie on the same surface. Near vertices also carry the point of the coarse mesh under
 * them (aFar), so the near mesh melts into the far one before they are exchanged: nothing pops.
 * PAINT. All marks are painted in the fragment shader from the body's own measures (metres along the body, metres down from the
 * spine), so they stay round and sharp beside a swimmer and fade out before they flicker far away. No textures.
 * LIGHT. Unlit programs with their own soft light (sun and sky, day / sunset / night from the surf's colours): bright back, shaded
 * flank, pale belly. The water takes red first and adds its own colour by depth, so the light and dark sides stay.
 * MOVEMENT. The spine bends in the vertex shader (a wave from head to tail; an arc in turns; an arch when the humpback dives); the
 * processor only moves a few numbers per animal.
 * HEAT. Same draws as the old animals; near meshes only at heat tiers 0-1 and close by, otherwise meshes no bigger than the old ones.
 */
import * as T from 'three';
import {seaVeilFragment,SEA_VEIL_VERTEX,SEA_VEIL_VERTEX_HEAD} from './seaVeil';
import {SEA_SURF} from './seaSurf';
import {WATER_UNIFORMS} from './waterSurface';
import {effectiveTier,subscribeHeatTier} from './heatTier';
import {silhouetteOf,type Silhouette} from '../town/fishing/fishSilhouette';

type V3=[number,number,number];
type Surface=(u:number,v:number)=>V3;
/** part: what the paint makes of it. a, b: the paint's two measures. flex: how loosely it follows (0 stiff .. 1 a fin's tip). */
type Skin=(u:number,v:number,p:V3)=>[a:number,b:number,flex:number];
export type Patch={part:number;S:Surface;us:number[];vs:number[];/** the coarse mesh's rows and columns (none = gone from afar, drawn into `to`) */fu?:number[];fv?:number[];to?:V3;skin:Skin;ring?:boolean};
export const PART={body:0,fin:1,eye:2,mouth:3,knob:4,flipper:6,fluke:7} as const;

const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
const spread=(a:number,b:number,n:number)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
/** A smooth curve through the rows of a table, read at row number u. */
export function through(rows:readonly (readonly number[])[],u:number):number[]{
 const n=rows.length-1,i=Math.min(n-1,Math.max(0,Math.floor(u))),t=clamp(u-i,0,1),p1=rows[i],p2=rows[i+1],p0=i>0?rows[i-1]:p1.map((v,k)=>2*v-p2[k]),p3=i<n-1?rows[i+2]:p2.map((v,k)=>2*v-p1[k]);
 return p1.map((_,k)=>.5*(2*p1[k]+(p2[k]-p0[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t*t+(3*p1[k]-p0[k]-3*p2[k]+p3[k])*t*t*t));
}
const sgnPow=(v:number,e:number)=>Math.sign(v)*Math.abs(v)**e;

/** A wing-shaped part: its front edge and back edge from the root to the tip, its thickness there, and the way its flat side faces. */
export function finSurface(front:V3[],back:V3[],thick:number[],face:V3,shape?:(s:number,p:V3)=>void):Surface{
 const n=front.length-1,t=thick.map(v=>[v]);
 return (u,v)=>{
  const s=u*n,f=through(front,s),b=through(back,s),w=v*Math.PI*2,c=.5-.5*Math.cos(w),side=Math.sin(w)>=0?1:-1;
  const h=side*through(t,s)[0]*2.6*Math.sqrt(c)*(1-c)*Math.sqrt(Math.max(0,1-u**6)),p:V3=[0,1,2].map(k=>f[k]+(b[k]-f[k])*c+face[k]*h) as V3;
  shape?.(u,p);return p;};
}
const length=(a:V3,b:V3)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

type Built={near:T.BufferGeometry;far:T.BufferGeometry};
export type Sink={pos:number[];nor:number[];far:number[];skin:number[];idx:number[]};
export const sink=():Sink=>({pos:[],nor:[],far:[],skin:[],idx:[]});
const put=(...a:Parameters<typeof putting>)=>{for(const _ of putting(...a));};
/** The same a few rows at a time (lib/under/life/giants.ts: never a whole whale in one picture). */
export function* putting(out:Sink,p:Patch,us:number[],vs:number[],toFar:boolean,band:number):Generator<void,void>{
 const base=out.pos.length/3,U0=us[0],U1=us[us.length-1],e=(U1-U0)*2e-3,ev=2e-3;
 const S=p.S,P:V3[][]=us.map(u=>vs.map(v=>S(u,v)));
 // which way is out: the sign of the closed surface's volume
 let vol=0;for(let i=0;i+1<us.length;i++)for(let j=0;j+1<vs.length;j++){const a=P[i][j],b=P[i+1][j],c=P[i+1][j+1],d=P[i][j+1];for(const [x,y,z] of [[a,b,c],[a,c,d]])vol+=x[0]*(y[1]*z[2]-y[2]*z[1])-x[1]*(y[0]*z[2]-y[2]*z[0])+x[2]*(y[0]*z[1]-y[1]*z[0]);}
 const o=vol>=0?1:-1;
 for(let i=0;i<us.length;i++){if(i%4===0)yield;const u0=us[i];vs.forEach((v,j)=>{
  const q=P[i][j],u=clamp(u0,U0+e*2,U1-e*2),a=S(u-e,v),b=S(u+e,v),c=S(u,v-ev),d=S(u,v+ev);
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],X=d[0]-c[0],Y=d[1]-c[1],Z=d[2]-c[2];let nx=(y*Z-z*Y)*o,ny=(z*X-x*Z)*o,nz=(x*Y-y*X)*o;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
  out.pos.push(...q);out.nor.push(nx,ny,nz);
  if(toFar&&p.fu&&p.fv){// the point of the coarse mesh under this one
   const at=(L:number[],w:number)=>{let k=0;while(k<L.length-2&&L[k+1]<w-1e-9)k++;return [k,clamp((w-L[k])/(L[k+1]-L[k]),0,1)] as const;},[ku,fu]=at(p.fu,u0),[kv,fv]=at(p.fv,v),A=S(p.fu[ku],p.fv[kv]),B=S(p.fu[ku+1],p.fv[kv]),C=S(p.fu[ku+1],p.fv[kv+1]),D=S(p.fu[ku],p.fv[kv+1]);
   for(let k=0;k<3;k++)out.far.push((A[k]*(1-fu)+B[k]*fu)*(1-fv)+(D[k]*(1-fu)+C[k]*fu)*fv);
  }else if(toFar&&p.to)out.far.push(...p.to);else out.far.push(...q);
  const s=p.skin(u0,v,q);out.skin.push(p.part+band,s[0],s[1],s[2]);
 });}yield;
 const w=vs.length;for(let i=0;i+1<us.length;i++)for(let j=0;j+1<w;j++){const a=base+i*w+j,b=a+w,c=b+1,d=a+1,flat=(m:number,n:number)=>length([out.pos[m*3],out.pos[m*3+1],out.pos[m*3+2]],[out.pos[n*3],out.pos[n*3+1],out.pos[n*3+2]])<1e-5;
  const t=(x:number,y:number,z:number)=>{if(!(flat(x,y)||flat(y,z)||flat(z,x)))out.idx.push(...(o>0?[x,y,z]:[x,z,y]));};t(a,b,c);t(a,c,d);}
}
export function geometry(o:Sink,sphere:T.Sphere):T.BufferGeometry{
 const g=new T.BufferGeometry(),A=(n:string,a:number[],k:number)=>g.setAttribute(n,new T.Float32BufferAttribute(a,k));A('position',o.pos,3);A('normal',o.nor,3);A('aFar',o.far,3);A('aSkin',o.skin,4);g.setIndex(o.idx);g.boundingSphere=sphere;return g;
}
function build(patches:Patch[],sphere:T.Sphere):Built{
 const n=sink(),f=sink();for(const p of patches){put(n,p,p.us,p.vs,true,0);if(p.fu&&p.fv)put(f,p,p.fu,p.fv,false,0);}
 return {near:geometry(n,sphere),far:geometry(f,sphere)};
}
/** An eye, a knob: a little ball. */
const ball=(part:number,at:V3,r:V3,nu:number,nv:number,seed=0):Patch=>({part,S:(u,v)=>{const a=u*Math.PI,b=v*Math.PI*2;return [at[0]+r[0]*Math.sin(a)*Math.cos(b),at[1]+r[1]*Math.cos(a),at[2]+r[2]*Math.sin(a)*Math.sin(b)];},us:spread(0,1,nu),vs:spread(0,1,nv),to:[at[0],at[1]-.15*Math.sign(at[1]||1),at[2]*.8],skin:(_u,_v,p)=>[p[0]-at[0],p[1]-at[1],seed]});

/** A body: rows [x, half width, height over the axis, depth under it, squareness]; the ring starts at the spine. b = metres down from the spine. */
function body(rows:readonly (readonly number[])[],us:number[],nv:number,fu:number[],fnv:number,bend?:(p:V3,co:number)=>void):Patch{
 const S:Surface=(u,v)=>{const [x,w,ht,hb,e]=through(rows,u),a=v*Math.PI*2,co=Math.cos(a),s=Math.sin(a),p:V3=[x,sgnPow(co,e)*(co>=0?ht:hb),sgnPow(s,e)*w];bend?.(p,co);return p;};
 const girth=new Map<number,number[]>(),N=48;
 const down=(u:number,v:number)=>{let g=girth.get(u);if(!g){g=[0];for(let i=1;i<=N;i++)g.push(g[i-1]+length(S(u,(i-1)/N/2),S(u,i/N/2)));girth.set(u,g);}const k=Math.min(v,1-v)*2*N,i=Math.min(N-1,Math.floor(k));return g[i]+(g[i+1]-g[i])*(k-i);};
 return {part:PART.body,S,us,vs:spread(0,1,nv),fu,fv:spread(0,1,fnv),/* flex: minus the metres up from the middle of the belly (the humpback's grooves run along it) */skin:(u,v,p)=>[p[0],down(u,v),down(u,v)-down(u,.5)]};
}
function fin(front:V3[],back:V3[],thick:number[],face:V3,nu:number,nv:number,o:{far?:boolean;flex?:number;part?:number;shape?:(s:number,p:V3)=>void;fu?:number}={}):Patch{
 const S=finSurface(front,back,thick,face,o.shape),reach=length(front[0],front[front.length-1]);
 return {part:o.part??PART.fin,S,us:spread(0,1,nu),vs:spread(0,1,nv),...(o.far===false?{to:front[0].map((v,i)=>(v+back[0][i])/2) as V3}:{fu:spread(0,1,o.fu??2),fv:spread(0,1,4)}),
  // a: metres out from the root; b: 0 at the front edge .. 1 at the back edge
  skin:(u,v)=>[u*reach,.5-.5*Math.cos(v*Math.PI*2),(o.flex??0)*u*u]};
}
const mirror=(p:V3):V3=>[p[0],p[1],-p[2]],both=(f:(side:1|-1,m:(p:V3)=>V3)=>Patch):Patch[]=>[f(1,p=>p),f(-1,mirror)];

// ------------------------------------------------------------------ whale shark
/** 13 m from the lip to the tip of the tail. The first five rows are the inside of the mouth and the lip rolling out of it. */
const WS_BODY=[[5.1,.02,.01,.01,1],[5.5,.95,.1,.2,.95],[6.12,1.04,.11,.22,.9],[6.34,1.11,.18,.3,.76],[6.3,1.22,.31,.42,.64],[6.02,1.4,.43,.54,.62],[5.4,1.53,.58,.68,.66],[4.5,1.6,.77,.83,.74],[3.4,1.6,.93,.94,.82],[2.2,1.5,1.02,1,.88],[.9,1.33,1,.97,.92],[-.5,1.08,.87,.87,.95],[-1.9,.8,.69,.7,.97],[-3.1,.56,.51,.52,1],[-4.1,.4,.37,.38,1],[-4.8,.33,.27,.28,1],[-5.35,.2,.22,.22,1],[-5.7,.02,.05,.05,1]] as const;
/** The first rows are the inside of the mouth: flex 1 there. */
const inside=(p:Patch):Patch=>{const k=p.skin;return {...p,skin:(u,v,q)=>{const s=k(u,v,q);return [s[0],s[1],clamp(3.4-u,0,1)];}};};
export function whaleSharkModel(make=build):Built{
 const p:Patch[]=[inside(body(WS_BODY,[0,1,2,2.6,3,3.5,4,4.5,5,5.6,6.3,7,7.6,8.3,9,10,11,12,13,14,15,16,17],24,[0,3,5,7,9,11,13,15,17],8))];
 p.push(...both((s,m)=>fin(([[3.2,-.4,1.05],[2.95,-.6,2.05],[2.2,-.92,3.1],[.65,-1.45,4.05]] as V3[]).map(m),([[1.7,-.5,1],[1.62,-.66,1.85],[1.3,-.95,2.8],[.6,-1.47,4.05]] as V3[]).map(m),[.17,.12,.075,.03],[.06,.94,.33*s],10,12,{flex:1})));
 p.push(...both((s,m)=>fin(([[-1.35,-.42,.42],[-1.75,-.68,.85],[-2.25,-.95,1.15]] as V3[]).map(m),([[-2.05,-.4,.38],[-2.15,-.66,.75],[-2.32,-.96,1.14]] as V3[]).map(m),[.06,.045,.02],[0,.8,.6*s],4,8,{far:false,flex:.3})));
 p.push(fin([[.25,.72,0],[-.3,1.32,0],[-.9,1.78,0],[-1.5,1.95,0]],[[-1.65,.6,0],[-1.42,1.02,0],[-1.42,1.5,0],[-1.6,1.93,0]],[.15,.1,.06,.025],[0,0,1],8,12,{flex:.25}));
 p.push(fin([[-2.9,.42,0],[-3.3,.8,0],[-3.75,1,0]],[[-3.6,.36,0],[-3.62,.62,0],[-3.85,.98,0]],[.06,.04,.02],[0,0,1],4,8,{far:false}));
 p.push(fin([[-3.2,-.4,0],[-3.55,-.72,0],[-3.95,-.92,0]],[[-3.8,-.34,0],[-3.82,-.6,0],[-4.04,-.9,0]],[.06,.04,.02],[0,0,1],4,8,{far:false}));
 p.push(fin([[-4.55,.02,0],[-5.3,.78,0],[-6.1,1.66,0],[-6.95,2.35,0]],[[-5.75,-.1,0],[-5.92,.52,0],[-6.35,1.3,0],[-7,2.33,0]],[.15,.1,.065,.03],[0,0,1],10,12,{flex:.8}));
 p.push(fin([[-4.55,-.02,0],[-5.2,-.55,0],[-5.8,-1.1,0],[-6.4,-1.5,0]],[[-5.75,.1,0],[-5.82,-.32,0],[-6.08,-.85,0],[-6.45,-1.48,0]],[.14,.09,.055,.03],[0,0,1],8,12,{flex:.6}));
 p.push(...both(s=>ball(PART.eye,[5.28,-.02,1.5*s],[.15,.15,.1],6,10,s)));
 return make(p,new T.Sphere(new T.Vector3(-.2,0,0),9));
}

// ------------------------------------------------------------------ humpback
/** 14 m. A flat, narrow upper jaw on a deep, wide lower one; a slender tail stock. */
const HB_BODY=[[6.9,.02,.02,.03,1],[6.78,.3,.13,.26,.85],[6.4,.6,.24,.5,.82],[5.7,.9,.36,.84,.82],[4.7,1.16,.52,1.12,.86],[3.5,1.36,.72,1.32,.9],[2.2,1.46,.84,1.38,.94],[.8,1.42,.88,1.24,.96],[-.6,1.25,.86,1.02,.98],[-2,.98,.8,.8,1],[-3.2,.68,.64,.62,1],[-4.3,.42,.47,.46,1],[-5.2,.25,.33,.32,1],[-5.9,.16,.18,.18,1],[-6.3,.02,.04,.04,1]] as const;
const knobs:readonly (readonly [number,number,number])[]=[[6.3,.3,0],[5.75,.4,0],[5.2,.48,0],[6.1,.2,.4],[5.55,.27,.58],[5,.36,.72],[4.45,.46,.8],[5.9,-.12,.78],[5.3,-.18,.98],[4.75,-.2,1.12]];
/** The blow: where it leaves the head. The mist itself is one card in the air (blowMist below), not a part of the whale. */
export const BLOWHOLE:V3=[4.25,.72,0];
export function humpbackModel(make=build):Built{
 const jaw=(p:V3,co:number)=>{if(p[0]>3.9&&co<.12){const k=clamp((p[0]-3.9)/1.2,0,1)*clamp((.12-co)/.2,0,1);p[2]*=1+.09*k;}};
 const p:Patch[]=[body(HB_BODY,[0,.5,1,1.5,2,2.5,3,3.5,4,4.6,5.3,6,6.7,7.3,8,8.7,9.3,10,10.7,11.3,12,13,14],24,[0,2,4,6,8,10,12,14],8,jaw)];
 // the flippers: a third of the whale, with a row of knuckles along the front edge
 const F:V3[]=[[3.5,-.62,.95],[3.15,-.95,2],[2.35,-1.35,3.2],[1.35,-1.72,4.3],[.35,-1.95,5.05]],B:V3[]=[[2.4,-.7,.95],[2.1,-.98,1.9],[1.5,-1.33,3],[.8,-1.68,4.1],[.28,-1.95,5.05]];
 p.push(...both((s,m)=>{const q=fin(F.map(m),B.map(m),[.2,.16,.12,.08,.03],[.1,.93,.34*s],20,8,{flex:1,part:PART.flipper});const S=q.S;q.S=(u,v)=>{const r=S(u,v),c=.5-.5*Math.cos(v*Math.PI*2),k=.13*Math.sin(u*Math.PI*9.5)**2*(1-u*.5)*Math.max(0,1-c*2.2)*Math.min(1,u*6);r[0]+=k;return r;};return q;}));
 p.push(fin([[-1.3,.74,0],[-1.85,1.02,0],[-2.35,1.12,0]],[[-2.95,.55,0],[-2.62,.8,0],[-2.52,1.09,0]],[.16,.08,.03],[0,0,1],5,8,{fu:1}));
 // the flukes: wide, level, with a notch in the middle and a fretted back edge
 p.push(...both((_s,m)=>{const q=fin(([[-5.35,0,0],[-5.95,.02,.8],[-6.6,.05,1.75],[-7.35,.08,2.6]] as V3[]).map(m),([[-6.75,0,0],[-7.2,.02,.7],[-7.32,.05,1.6],[-7.5,.08,2.58]] as V3[]).map(m),[.15,.1,.06,.025],[0,1,0],10,12,{flex:.7,part:PART.fluke});const S=q.S;q.S=(u,v)=>{const r=S(u,v),c=.5-.5*Math.cos(v*Math.PI*2);r[0]-=.05*Math.sin(u*Math.PI*7)*Math.max(0,c*2-1)*(1-u);return r;};return q;}));
 for(const [x,y,z] of knobs)for(const s of z?[1,-1]:[1])p.push(ball(PART.knob,[x,y,z*s],[.12,.075,.1],3,5));
 for(let i=0;i<5;i++)p.push(ball(PART.knob,[-3-i*.5,.68-i*.085,0],[.17,.07,.07],3,5,1));// the knuckles behind the fin
 p.push(...both(s=>ball(PART.eye,[4.02,-.3,1.37*s],[.13,.12,.09],6,10,s)));
 return make(p,new T.Sphere(new T.Vector3(-.3,.6,0),9.5));
}

// ------------------------------------------------------------------ manta
/** Front edge, back edge, thickness over and under, from the middle to the wingtip (half span 2.3 m). */
const MANTA=[[0,.98,-1.02,.26,.15],[.32,1.02,-.95,.24,.14],[.62,.84,-.7,.17,.09],[1,.6,-.5,.105,.05],[1.45,.3,-.4,.065,.03],[1.9,-.08,-.43,.035,.018],[2.15,-.36,-.53,.018,.01],[2.3,-.66,-.7,.004,.004]] as const;
const MZ=MANTA.map(r=>r[0]),mantaRow=(z:number)=>{let i=0;while(i<MZ.length-2&&MZ[i+1]<z)i++;return through(MANTA,i+(z-MZ[i])/(MZ[i+1]-MZ[i]));};
/** Both meshes in ONE geometry: the coarse one first (index 0 .. far), then the fine one, so a school of near and far mantas is one draw. */
export function mantaModel(make=twoInOne):TwoInOne{
 const wing:Patch={part:PART.body,S:(u,v)=>{const r=mantaRow(Math.min(2.3,Math.abs(u))),w=v*Math.PI*2,c=.5-.5*Math.cos(w),up=Math.sin(w)>=0,h=2.1*Math.sqrt(c)*(1-c)**.85;return [r[1]+(r[2]-r[1])*c,up?h*r[3]:-h*r[4],u];},
  us:[-2.3,-2.21,-2.07,-1.88,-1.66,-1.45,-1.23,-1.02,-.81,-.62,-.46,-.3,-.15,0,.15,.3,.46,.62,.81,1.02,1.23,1.45,1.66,1.88,2.07,2.21,2.3],vs:spread(0,1,16),fu:[-2.3,-1.45,-.62,0,.62,1.45,2.3],fv:spread(0,1,4),skin:(u,_v,p)=>[p[0],Math.abs(u),0]};
 const p:Patch[]=[wing];
 // the head fins: flat paddles that reach forward and curl under
 p.push(...both((s,m)=>fin(([[.72,.02,.66],[1.1,.02,.62],[1.36,-.03,.53],[1.47,-.1,.4]] as V3[]).map(m),([[.8,-.02,.36],[1.1,-.05,.38],[1.33,-.11,.36],[1.46,-.13,.37]] as V3[]).map(m),[.075,.055,.035,.012],[-.1,.93,.35*s],6,8,{fu:1})));
 p.push({part:PART.fin,S:(u,v)=>{const a=v*Math.PI*2,r=.055*(1-u*.88);return [-.86-u*2,.035+.02*Math.sin(u*3),0].map((q,k)=>q+(k===1?Math.cos(a)*r:k===2?Math.sin(a)*r:0)) as V3;},us:spread(0,1,8),vs:spread(0,1,6),fu:[0,1],fv:[0,1/3,2/3,1],skin:u=>[u*2,.5,u]});
 p.push(fin([[-.66,.08,0],[-.84,.18,0],[-.98,.21,0]],[[-.98,.03,0],[-1,.12,0],[-1.05,.2,0]],[.03,.02,.01],[0,0,1],3,6,{far:false}));
 p.push(...both(s=>ball(PART.eye,[.8,.035,.655*s],[.06,.05,.05],5,8,s)));
 return make(p,new T.Sphere(new T.Vector3(-.4,0,0),3.2));
}
export type TwoInOne={geometry:T.BufferGeometry;far:number;all:number};
function twoInOne(p:Patch[],sphere:T.Sphere):TwoInOne{const o=sink();for(const q of p)if(q.fu&&q.fv)put(o,q,q.fu,q.fv,false,10);const far=o.idx.length;for(const q of p)put(o,q,q.us,q.vs,true,0);return {geometry:geometry(o,sphere),far,all:o.idx.length};}

// ------------------------------------------------------------------ reef shark
/** A blacktip reef shark in the old shark's measures (3.5 long before its size of 1.7): blunt flat snout, high first back fin, long upper tail lobe. */
const RS_BODY=[[1.42,.015,.012,.015,1],[1.36,.085,.04,.06,.9],[1.2,.165,.095,.115,.9],[1,.22,.155,.165,.92],[.7,.272,.23,.225,.95],[.3,.3,.285,.262,1],[-.15,.28,.275,.245,1],[-.6,.215,.215,.195,1],[-1.05,.135,.14,.135,1],[-1.4,.085,.085,.085,1],[-1.62,.06,.06,.06,1],[-1.78,.01,.015,.015,1]] as const;
export function reefSharkModel():TwoInOne{
 const p:Patch[]=[body(RS_BODY,[0,.5,1,2,3,4,5,6,7,8,9,11],12,[0,2,4,6,8,11],6)];
 p.push(...both((s,m)=>fin(([[.6,-.12,.19],[.35,-.17,.5],[-.14,-.27,.9]] as V3[]).map(m),([[.22,-.14,.19],[.08,-.18,.44],[-.19,-.275,.89]] as V3[]).map(m),[.04,.026,.008],[.05,.95,.25*s],3,8,{flex:1,fu:1})));
 p.push(fin([[.36,.2,0],[.12,.44,0],[-.16,.66,0]],[[-.14,.18,0],[-.11,.38,0],[-.2,.655,0]],[.045,.03,.01],[0,0,1],3,8,{flex:.2,fu:1}));
 p.push(fin([[-.9,.13,0],[-1.02,.22,0],[-1.12,.26,0]],[[-1.1,.11,0],[-1.1,.18,0],[-1.17,.255,0]],[.02,.012,.005],[0,0,1],2,6,{far:false}));
 p.push(fin([[-.92,-.12,0],[-1.04,-.21,0],[-1.16,-.26,0]],[[-1.12,-.1,0],[-1.13,-.18,0],[-1.2,-.255,0]],[.02,.012,.005],[0,0,1],2,6,{far:false}));
 p.push(...both((s,m)=>fin(([[-.42,-.14,.12],[-.55,-.21,.24],[-.7,-.25,.31]] as V3[]).map(m),([[-.64,-.14,.1],[-.67,-.2,.2],[-.74,-.255,.3]] as V3[]).map(m),[.018,.012,.005],[0,.9,.4*s],2,6,{far:false,flex:.3})));
 p.push(fin([[-1.5,.02,0],[-1.8,.29,0],[-2.14,.64,0]],[[-1.82,-.03,0],[-1.92,.2,0],[-2.17,.63,0]],[.045,.028,.01],[0,0,1],3,8,{flex:.8,fu:1}));
 p.push(fin([[-1.5,-.01,0],[-1.74,-.2,0],[-1.98,-.4,0]],[[-1.82,.03,0],[-1.83,-.12,0],[-2,-.395,0]],[.04,.024,.01],[0,0,1],3,8,{flex:.6,fu:1}));
 p.push(...both(s=>ball(PART.eye,[1.03,.035,.205*s],[.036,.036,.022],3,6,s)));
 return twoInOne(p,new T.Sphere(new T.Vector3(-.35,0,0),2.2));
}

// ------------------------------------------------------------------ programs
const lin=(h:string)=>{const c=new T.Color(h);return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;};
export const PAINT={
 wsBack:'#23506f',wsFlank:'#3f84a3',wsBelly:'#f0f3ea',wsMark:'#e9f4ec',wsMouth:'#101b2c',
 hbBack:'#27364d',hbFlank:'#41597a',hbBelly:'#eef1ec',hbGroove:'#5f7890',hbKnob:'#4a6282',
 mtTop:'#17263b',mtTip:'#2f4f70',mtMark:'#eef3f0',mtBelly:'#f3f4ef',mtRim:'#5d7285',
 rsBack:'#5e7078',rsFlank:'#8d9d9b',rsBelly:'#f2f3ea',rsTip:'#1a2027',
} as const;
const C=(k:keyof typeof PAINT)=>lin(PAINT[k]);
const VERT_HEAD=`attribute vec3 aFar;attribute vec4 aSkin;varying vec4 vCrS;varying vec3 vCrP;varying vec3 vCrN;varying float vCrM;`;
/** What the animals share: melt towards the coarse mesh. `cN` is the normal that bends along. */
const VERT_BEGIN=`vCrS=aSkin;vCrP=position;vCrM=0.;vec3 cN=normal;transformed=mix(position,aFar,uCr.w);`;
const VERT_END=`
#ifdef USE_INSTANCING
cN=mat3(instanceMatrix)*cN;
#endif
vCrN=mat3(modelMatrix)*cN;`;
/** Bend the spine into an arc of curvature K (1/m) round the point x0: \`h\` = the axis across it (y or z). */
const ARC=(h:'y'|'z',K:string,x0:string)=>`{float k=${K};k=abs(k)<1e-4?1e-4:k;float f=k*(transformed.x-${x0}),s=sin(f),c=cos(f),h=transformed.${h};transformed.x=${x0}+s/k+h*s;transformed.${h}=(c-1.)/k+h*c;cN=vec3(cN.x*c+cN.${h}*s,${h==='y'?'cN.y*c-cN.x*s,cN.z':'cN.y,cN.z*c-cN.x*s'});}`;
/** uBeat: x phase, y strength, z turn (1/m, + = to the right), w dive arch (1/m). uCr: x time, y (free), z flipper stroke, w melt 0..1. */
const SHARK_VERT=`${VERT_BEGIN}
{float t=max(0.,2.6-transformed.x)/9.6,a=uBeat.y*(.06+1.02*t*t),q=uBeat.x+transformed.x*.62,o=a*sin(q)+.05*uBeat.y*sin(uBeat.x+1.4),sl=a*.62*cos(q)-uBeat.y*step(transformed.x,2.6)*.2125*t*sin(q);
 float fl=aSkin.w*step(.5,aSkin.x);transformed.y+=fl*step(1.,abs(position.z))*(.24*sin(uBeat.x*.5-1.1)-.04);
 o-=fl*step(position.x,-4.)*.16*uBeat.y*cos(q);
 transformed.x-=transformed.z*sl;transformed.z+=o;cN=normalize(vec3(cN.x-cN.z*sl,cN.y,cN.z+cN.x*sl));}
${ARC('z','uBeat.z','1.8')}${VERT_END}`;
const HUMP_VERT=`${VERT_BEGIN}
{
 float t=max(0.,2.2-transformed.x)/9.6,a=uBeat.y*(.03+.92*t*t),q=uBeat.x+transformed.x*.5,o=a*sin(q)+.05*uBeat.y*sin(uBeat.x+1.5),sl=a*.5*cos(q)-uBeat.y*step(transformed.x,2.2)*.1917*t*sin(q);
 if(aSkin.x>5.5&&aSkin.x<6.5){transformed.y+=aSkin.w*(.95*sin(uCr.z)+.1);transformed.x-=aSkin.w*.7*(.5+.5*cos(uCr.z));}
 if(aSkin.x>6.5)o-=aSkin.w*.34*uBeat.y*cos(q);
 transformed.x-=transformed.y*sl;transformed.y+=o;cN=normalize(vec3(cN.x-cN.y*sl,cN.y+cN.x*sl,cN.z));
 ${ARC('y','uBeat.w','(-1.)')}
 ${ARC('z','uBeat.z','1.8')}
}${VERT_END}`;
/** Many on one draw: each keeps its coarse or its fine half by its own distance, melting between 24 and 36 m. */
const MANY=`vCrS=aSkin;vCrP=position;vCrM=0.;vec3 cN=normal;float crD=distance(cameraPosition,(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz),crK=max(uCr.w,smoothstep(24.,36.,crD));bool crFar=aSkin.x>9.5,crGone=crFar?crK<1.:crK>=1.;vCrS.x-=crFar?10.:0.;transformed=mix(position,aFar,crK);`;
const REEF_VERT=`${MANY}
{float ph=uCr.x*2.7+aPhase+.5*sin(uCr.x*.37+aPhase*2.),A=.75+.35*sin(uCr.x*.23+aPhase*3.),t=max(0.,.75-transformed.x)/2.9,a=A*(.012+.34*t*t),q=ph+transformed.x*2.1,o=a*sin(q)+.018*A*sin(ph+2.2),sl=a*2.1*cos(q)-A*step(transformed.x,.75)*.2345*t*sin(q);
 float fl=vCrS.w*step(.5,vCrS.x);if(abs(position.z)>.15)transformed.y+=fl*.07*sin(ph*.31);if(position.x<-1.45)o-=fl*.06*A*cos(q);
 transformed.x-=transformed.z*sl;transformed.z+=o;cN=normalize(vec3(cN.x-cN.z*sl,cN.y,cN.z+cN.x*sl));}
${VERT_END}`;
const MANTA_VERT=`${MANY}
#ifdef USE_INSTANCING_COLOR
vCrT=instanceColor;
#else
vCrT=vec3(1.);
#endif
{float s=abs(transformed.z),w=smoothstep(.25,2.3,s),e=1.+.3*sin(uCr.x*.31+aPhase*1.7),q=uCr.x*1.55+aPhase+.35*sin(uCr.x*.47+aPhase)-s*.75+transformed.x*.45,a=.7*e*w*w,y=a*sin(q)+.1*w;
 float h=clamp((s-.25)/2.05,0.,1.),da=1.4*e*w*2.93*h*(1.-h),sl=clamp(da*sin(q)-a*.75*cos(q),-1.4,1.4)*sign(transformed.z);
 transformed.y+=y-.05*sin(uCr.x*1.55+aPhase-.6);transformed.z*=1.-.13*w*abs(sin(q));cN=normalize(vec3(cN.x-cN.y*a*.45*cos(q),cN.y,cN.z-cN.y*sl));
 if(transformed.x<-1.)transformed.z+=.16*(-1.-transformed.x)*sin(uCr.x*.8+aPhase+transformed.x*.9);
 if(vCrS.x>.5&&transformed.x>.9)transformed.y-=.10*(transformed.x-.9)*(1.+sin(uCr.x*.4+aPhase));}
${VERT_END}`;

/** The marks. In: S (part, a, b, flex), P (place on the still body), n. Out: col, and `wet` for skin that shines. */
const spotFn=`float crH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float crDot(vec2 q,float r,vec2 jit){vec2 i=floor(q),f=fract(q)-.5-(vec2(crH(i),crH(i+7.3))-.5)*jit;float w=fwidth(q.x)+fwidth(q.y);r*=.72+.5*crH(i+3.1);return mix(smoothstep(r+.05+w*.5,r-.05-w*.5,length(f)),r*r*2.6,smoothstep(.5,1.1,w));}
float crLine(float v,float at,float r){float w=fwidth(v);return smoothstep(r+w,r-w*.2,abs(v-at));}
vec3 crEye(vec2 d,float r,vec3 lid){float l=length(d)/r;vec3 c=mix(${lin('#0c1018')},${lin('#5b7f8e')},smoothstep(.6,.66,l));c=mix(c,lid,smoothstep(.84,.95,l));return mix(c,vec3(1.),smoothstep(.27,.2,length(d/r-vec2(.22,.3))));}`;
const SHARK_PAINT=`
if(part<.5){
 float x=S.y,g=S.z,line=2.16+.1*sin(x*1.7)+.05*sin(x*4.3),head=smoothstep(3.3,4.3,x);line=mix(line,1.95,head)*mix(1.,.36,smoothstep(1.2,-5.2,x));
 float belly=smoothstep(line-.16,line+.16,g);
 col=mix(${C('wsBack')},${C('wsFlank')},smoothstep(.1,1.,g/line));
 // three ridges along each side: a lit upper edge over a dark one
 float rr=0.;for(int i=0;i<3;i++){float at=line*(.24+.25*float(i)),k=smoothstep(3.9,2.8,x)*smoothstep(-5.2,-4.,x)*(1.-smoothstep(.02,.12,fwidth(g)));rr+=k*(crLine(g,at-.035,.03)*.5-crLine(g,at+.03,.035)*.55);}
 col*=1.+rr;
 // the checkerboard: pale bars across, a row of spots between two bars; small close spots on the head
 vec2 q=vec2(x/.56,g/.34);float spots=crDot(q+vec2(0.,.15),.27,vec2(.16,.2)),bar=crLine(fract(q.x+.5),.5,.045)*smoothstep(.02,.2,g)*(.62+.38*sin(floor(q.x+.5)*2.4+g*3.));
 float small=crDot(vec2(x,g)/.21,.25,vec2(.5));
 float mark=mix(max(spots,bar*.6),small,head)*(1.-belly)*smoothstep(6.32,6.2,x);
 col=mix(col,${C('wsMark')},mark*.9);
 col=mix(col,${C('wsBelly')},belly);
 // five gill slits over the root of the side fin
 for(int i=0;i<5;i++){float at=3.5-float(i)*.23,c=at+.1*cos((P.y-.1)*2.),k=smoothstep(-.62,-.45,P.y)*smoothstep(.62-.05*float(i),.45-.05*float(i),P.y)*step(.8,abs(P.z));col=mix(col,${C('wsMouth')},crLine(x,c,.026)*k*.85);col*=1.+.25*crLine(x,c-.06,.03)*k;}
 // the mouth, its corner and the pale lip
 float lip=smoothstep(6.16,6.28,x);col=mix(col,mix(${C('wsFlank')},${C('wsBelly')},.55),lip*(1.-belly)*.8);
 col=mix(col,mix(${C('wsMouth')},${lin('#6b4a5c')},smoothstep(5.6,6.3,x)*.55),smoothstep(.35,.6,S.w));
}else if(part<1.5){
 float up=P.y<-.35&&abs(P.z)>.35?smoothstep(-.25,.25,n.y):1.;col=mix(${C('wsFlank')},${C('wsBack')},smoothstep(0.,.5,S.z));
 col=mix(col,${C('wsMark')},crDot(vec2(S.y/.34,S.z*3.2),.2,vec2(.5))*.75*smoothstep(.0,.3,S.y)*up);col=mix(${C('wsBelly')},col,.12+.88*up);col=mix(col,${C('wsFlank')}*1.35,smoothstep(.93,1.,S.z)*.5);
}`;
const HUMP_PAINT=`
if(part<.5||part>3.5&&part<4.5){
 float x=S.y,g=part<.5?S.z:0.,line=1.95+.16*sin(x*1.9+.6)+.08*sin(x*5.1)+.05*sin(x*11.);line*=mix(1.,.5,smoothstep(1.5,-5.,x));line=mix(line,1.2,smoothstep(4.2,6.6,x));
 float belly=smoothstep(line-.07,line+.09,g);
 col=mix(${C('hbBack')},${C('hbFlank')},smoothstep(.2,1.5,g/line));
 // pale scratches and barnacle spots
 col=mix(col,${C('hbKnob')}*1.7,crDot(vec2(x,g)/.6,.09,vec2(.9))*.8);
 // throat grooves: from the chin to the navel, close together, each with a lit and a dark side
 float gr=smoothstep(.1,.9,x)*(part<.5?1.:0.),k=-S.w/.17,fw=fwidth(k);
 vec3 bel=${C('hbBelly')};float low=smoothstep(line-.55,line-.4,g);
 col=mix(col,bel,belly);float fr=fract(k);col=mix(col,mix(${C('hbGroove')},col*.6,1.-belly),gr*low*(1.-smoothstep(.3,.9,fw))*smoothstep(.34,.14,abs(fr-.5))*.85);
 // the line of the mouth, bending down in front of the eye
 float my=.02-.05*(6.8-x)-.32*smoothstep(4.9,4.1,x);col=mix(col,${lin('#0d141f')},crLine(P.y,my,.022)*step(4.05,x)*(part<.5?1.:0.)*.9);
 if(part>3.5)col=mix(${C('hbKnob')},${C('hbBack')},step(.5,S.w));
 // two nostrils
 col=mix(col,${lin('#070b12')},smoothstep(.05,.02,length(vec2((x-4.25)*.35,abs(P.z)-.09)))*step(.2,P.y));
}else if(part>5.5&&part<6.5){
 float up=smoothstep(-.2,.3,n.y),m=crDot(vec2(S.y,S.z*1.3)/.5,.3,vec2(.8));col=mix(${C('hbBelly')},${C('hbFlank')},up*clamp(smoothstep(.45,.75,S.z)*.7+m*.35,0.,.85));col=mix(col,${C('hbBack')},up*smoothstep(1.1,.2,S.y));
}else if(part>6.5){
 float under=smoothstep(.15,-.25,n.y+.0),e=.35+.12*sin(S.y*4.)+.1*sin(S.y*9.+S.z*5.),w=smoothstep(e-.07,e+.07,S.y*.42)*smoothstep(.97,.86,S.z)*smoothstep(.03,.1,S.z);
 col=mix(${C('hbBack')},${C('hbFlank')},S.z*.6);col=mix(col,mix(${C('hbBack')},${C('hbBelly')},w*(1.-.8*crDot(vec2(S.y,S.z*1.6)/.42,.16,vec2(.9)))),vCrUnder);
}else if(part>.5&&part<1.5){col=mix(${C('hbBack')},${C('hbFlank')},S.z*.4);}`;
const MANTA_PAINT=`
if(part<.5){
 float x=S.y,s=S.z;vec2 q=vec2(x,s);
 vec3 top=mix(${C('mtTop')},${C('mtTip')},smoothstep(.5,2.2,s));
 // the pale hooks on the shoulders: a band along the front of each wing, its back edge torn, black between them
 float c1=.66-.52*s,m=smoothstep(.5,.58,s)*smoothstep(1.62,1.2,s)*smoothstep(c1-.34+.13*sin(s*7.),c1-.2+.13*sin(s*7.),x)*smoothstep(c1+.17,c1+.06,x);
 top=mix(top,${C('mtMark')},m*.92);top=mix(top,${C('mtMark')},smoothstep(2.05,2.25,s)*.45);
 vec3 bel=mix(${C('mtBelly')},${C('mtRim')},smoothstep(.2,-.45,x+.25*s)*smoothstep(.5,1.4,s)*.75+smoothstep(1.7,2.3,s)*.6);
 bel=mix(bel,${C('mtTop')},crDot(q/.2,.2,vec2(.8))*step(x,.1)*step(s,.62)*step(-.75,x)*.9);
 for(int i=0;i<5;i++){float at=.52-float(i)*.13;bel=mix(bel,${C('mtTop')},crLine(x+.35*(s-.35),at,.018)*smoothstep(.17,.21,s)*smoothstep(.52-.03*float(i),.46-.03*float(i),s));}
 bel=mix(bel,${lin('#0a111c')},smoothstep(.84,.9,x)*smoothstep(.36,.3,s));
 col=mix(bel,top,smoothstep(-.12,.12,vCrUp));
}else{col=mix(${C('mtTop')},${C('mtTip')},.3);if(P.x>.9)col=mix(${C('mtBelly')},col,smoothstep(-.1,.2,n.y));}
col*=vCrT;`;
/** The sea's own swell and ripples where the eye's ray goes through the surface: the sea's light runs on over the animal, so it lies IN the
 *  water and not on it. The same pictures, places and clock as the ocean's (seaSurfText.ts SURF_BASE / SURF_OVER); nothing if that text changes its names. */
function surfaceLight():string{
 const m=SEA_SURF.m;if(!m?.SEA_LAYERS||!m.swellVert||!m.SEA_SURF_UNIFORMS.uSfSea)return '';
 const back=(k:number)=>{const a=m.SEA_LAYERS[k][1]*Math.PI/180,x=Math.sin(a).toFixed(5),z=Math.cos(a).toFixed(5);return `mat2(${z},-(${x}),${x},${z})`;};
 return `if(under<.5&&inw>0.){vec2 p=cameraPosition.xz+(vVeilW.xz-cameraPosition.xz)*((cameraPosition.y-VEIL_SEA)/max(cameraPosition.y-vVeilY,.01));float t=uVeilTime;vec4 vSeaA;${m.swellVert()}
float wp=sin(p.x*.024+1.6*sin(p.y*.019-p.x*.008)+t*.015);vec2 wq=p*.11;float sN=.5+.5*sin(wq.x+1.7*sin(wq.y*.8))*sin(wq.y*1.2+1.7*sin(wq.x*.7));
vec4 a=texture2D(uSfSea,vSeaA.xy+vec2(sN*.10+wp*.05,sN*.06)),b2=texture2D(uSfSea,vSeaA.zw+vec2(.37+wp*.04,sN*.09)),r1=texture2D(uSfRip,mat2(.09375,-.04167,.04167,.09375)*p+t*vec2(.055143,.07));
vec2 w2=(${back(0)}*(a.xy-.5)*${m.SEA_LAYERS[0][3]}+${back(1)}*(b2.xy-.5)*${m.SEA_LAYERS[1][3]})*.85+(r1.xy-.5)*.42*smoothstep(70.,20.,l);
float face=dot(w2,V.xz),gleam=smoothstep(.02,.15,-.7*dot(w2,uSf[15].xy)-.5*face);c*=1.-.24*inw*smoothstep(.03,.16,face);c=mix(c,c+uSf[17]*.42,gleam*inw*(.55+.45*smoothstep(.2,2.,dw)));}`;
}
const REEF_PAINT=`
if(part<.5){
 float x=S.y,g=S.z,line=(.40+.035*sin(x*4.+.6)+.012*sin(x*13.))*mix(1.,.36,smoothstep(.2,-1.6,x));line=mix(line,.27,smoothstep(.9,1.35,x));float belly=smoothstep(line-.018,line+.022,g);
 col=mix(${C('rsBack')},${C('rsFlank')},smoothstep(.02,.9,g/line));
 col=mix(col,${C('rsBelly')},belly);
 for(int i=0;i<5;i++){float at=.80-float(i)*.062;col=mix(col,${C('rsTip')},crLine(x+.03*cos(P.y*9.),at,.007)*smoothstep(-.13,-.09,P.y)*smoothstep(.11,.07,P.y)*step(.12,abs(P.z))*.85);}
 // the mouth under the snout
 float my=1.17-3.6*P.z*P.z;col=mix(col,${C('rsTip')},crLine(x,my,.012)*step(P.y,-.03)*smoothstep(.17,.14,abs(P.z))*.8);
}else{
 float reach=S.y,tip=0.,edge=0.;if(P.y>.2&&P.x>-.5){tip=smoothstep(.36,.40,reach);edge=smoothstep(.29,.33,reach);}else if(P.x<-1.4){tip=max(smoothstep(P.y>0.?.74:.44,P.y>0.?.80:.5,reach),smoothstep(.90,.95,S.z)*step(P.y,.1));edge=0.;}else{tip=P.x>-.35?smoothstep(.62,.68,reach):smoothstep(.14,.18,reach);}
 col=mix(${C('rsBack')},${C('rsFlank')},S.z*.7);if(abs(P.z)>.1&&P.x>-.9)col=mix(${C('rsBelly')},col,smoothstep(-.1,.25,n.y));col=mix(col,${C('rsBelly')},edge*.85);col=mix(col,${C('rsTip')},tip);
}`;
/** The water over an animal: a net of light on its back, red lost first, the sea's own colour by depth, the surface's light running on over it. Reads c (its colour), n, V, l, dw, inw, under, skin, part. */
const waterOver=()=>`// a faint net of light on the back
if(dw>.05&&l<45.){vec2 q=vVeilW.xz*1.25+vVeilY*.5;float t=uVeilTime*.55;q+=.42*sin(q.yx*1.7+vec2(t,-t*.8));float a=abs(sin(q.x+t*.4)+sin(q.y*1.13-t*.5))*.5,b=1.-a;b*=b;b*=b;c+=c*b*b*1.5*skin*smoothstep(.1,.8,n.y)*exp(-dw*.32)*smoothstep(45.,22.,l);}
// the water over it: red goes first, then the sea's own colour comes in; the light and dark sides stay
float path=mix(dw*(1.+.35*(1.-max(V.y,0.))),.12*l+dw*.25,under);vec3 sea=mix(uSf[1],uSf[16],clamp(.2+dw*.12+l*.003,0.,.85));
c*=exp(-path*vec3(.30,.05,.035));float veil=1.-exp(-path*.25-inw*(.24+l*.0035)*(1.-under));c=mix(c,sea,min(veil,.86));
float rim=1.-abs(dot(n,V));c=mix(c,sea,inw*smoothstep(.6,1.,rim)*min(.12+dw*.12,.55));
${surfaceLight()}`;
/** The same water for animals with a material of their own (zoneLife.ts: turtles, fish, jellies), in place of seaVeil.ts's flat tint, which left one dull shape. Call after patchSeaVeil. */
export function waterFor(s:{uniforms:Record<string,T.IUniform>;fragmentShader:string}):void{
 const flat=seaVeilFragment(false);if(!s.fragmentShader.includes(flat))return;Object.assign(s.uniforms,{uVeilTime:WATER_UNIFORMS.uWaterTime,...seaUniforms()});
 s.fragmentShader=s.fragmentShader.replace(flat,()=>'').replace('#include <common>',()=>'#include <common>\nuniform vec3 uSf[20];uniform sampler2D uSfSea,uSfRip;').replace('#include <colorspace_fragment>',()=>`{vec3 c=gl_FragColor.rgb,n=normalize(vVeilN),V=normalize(cameraPosition-vVeilW);float part=0.,skin=1.,dw=max(VEIL_SEA-vVeilY,0.),l=distance(vVeilW,cameraPosition),under=step(cameraPosition.y,VEIL_SEA),inw=smoothstep(0.,.25,dw);
${waterOver()}
gl_FragColor.rgb=c;}
#include <colorspace_fragment>`);
}
const seaUniforms=()=>{const u=SEA_SURF.m!.SEA_SURF_UNIFORMS;return {uSf:u.uSf,uSfSea:u.uSfSea,uSfRip:u.uSfRip};};
/** Light, water, foam; the picture's own colours, after the tone mapping (as the sea's). */
const finish=(paint:string,lid:string,gloss='.20')=>`{
vec4 S=vCrS;vec3 P=vCrP,n=normalize(vCrN),V=normalize(cameraPosition-vVeilW),col=vec3(.5);float part=S.x,dw=max(VEIL_SEA-vVeilY,0.),l=distance(vVeilW,cameraPosition),under=step(cameraPosition.y,VEIL_SEA);
${paint}
if(part>1.5&&part<2.5)col=crEye(S.yz,${lid});
float inw=smoothstep(0.,.25,dw),skin=part<.5&&S.w>.3?0.:1.;vec3 L=normalize(mix(uSf[11],vec3(0.,1.,0.),.35+.4*inw));
float w=dot(n,L)*.5+.5,lit=.42+.5*smoothstep(.12,.8,w)+.1*smoothstep(.72,.8,w);
vec3 c=col*mix(vec3(.72,.86,1.1)*lit,vec3(lit),smoothstep(.5,1.,lit))*1.12;
c+=col*uSf[1]*.35*smoothstep(.3,-.8,n.y);// light thrown back up on the belly
float gl=smoothstep(.90,1.,dot(reflect(-V,n),L));c+=vec3(${gloss})*gl*gl*(1.-.85*inw)*skin;
if(part>1.5&&part<2.5&&length(S.yz)<.2)c=mix(c,col,.6);
c*=mix(uSf[10],vec3(1.),.12);
${waterOver()}
// a frill of foam where it breaks the surface
if(under<.5){float y=(vVeilY-VEIL_SEA)/max(length(n.xz),.06),k=sin(vVeilW.x*3.1+uCr.x*1.1)*sin(vVeilW.z*2.7-uCr.x*.8)+.6*sin(vVeilW.x*7.3-vVeilW.z*6.1+uCr.x*1.9),k2=sin(vVeilW.x*13.+k*2.)*sin(vVeilW.z*12.-k);
float f=smoothstep(.055+.05*k,.02+.03*k,abs(y-.03*k))*(part>6.5?.4:1.)*smoothstep(-1.1,-.3,k)+.8*smoothstep(.05,.02,abs(y+.16+.07*k))*smoothstep(-.15,.35,k2+.4*k);c=mix(c,mix(uSf[8],uSf[7],.7),min(f,1.)*.9);}
gl_FragColor=vec4(c,1.);}
#include <colorspace_fragment>`;
/** For lib/under/life/giants.ts: the same movement and marks in the under-water world's own light. */
export const CREATURE_TEXT={head:VERT_HEAD,shark:SHARK_VERT,hump:HUMP_VERT,manta:MANTA_VERT,help:spotFn,sharkPaint:SHARK_PAINT,humpPaint:HUMP_PAINT,mantaPaint:MANTA_PAINT,lid:{shark:C('wsFlank'),hump:C('hbBack'),manta:C('mtTop')}} as const;
export type CreatureUniforms={uCr:{value:T.Vector4};uBeat:{value:T.Vector4}};
export type CreatureKind='whale-shark'|'humpback'|'manta'|'reef-shark';
/** One program per kind; the numbers of one animal (or of all mantas) in `u`. */
export function creatureMaterial(kind:CreatureKind,u:CreatureUniforms):T.MeshBasicMaterial{
 const m=new T.MeshBasicMaterial({side:T.FrontSide,toneMapped:false,fog:false}),manta=kind==='manta',shark=kind==='whale-shark',reef=kind==='reef-shark',many=manta||reef,extra=manta?'varying vec3 vCrT;varying float vCrUp;':shark||reef?'':'varying float vCrUnder;';
 const own=many?'attribute float aPhase;':'',more=manta?'vCrUp=normal.y;':shark||reef?'':'vCrUnder=normal.y<0.?1.:0.;';
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u,{uVeilTime:WATER_UNIFORMS.uWaterTime,...seaUniforms()});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform vec4 uCr,uBeat;'+SEA_VEIL_VERTEX_HEAD+VERT_HEAD+extra+own).replace('#include <begin_vertex>','#include <begin_vertex>\n'+(manta?MANTA_VERT:reef?REEF_VERT:shark?SHARK_VERT:HUMP_VERT)+more).replace('#include <project_vertex>','#include <project_vertex>'+SEA_VEIL_VERTEX+(many?'\nif(crGone)gl_Position=vec4(2.,2.,2.,1.);':''));
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nuniform vec4 uCr;uniform vec3 uSf[20];uniform sampler2D uSfSea,uSfRip;uniform float uVeilTime;varying float vVeilY;varying vec3 vVeilW;varying vec4 vCrS;varying vec3 vCrP,vCrN;varying float vCrM;const float VEIL_SEA=-.43;${extra}\n${spotFn}`).replace('#include <colorspace_fragment>',()=>finish(manta?MANTA_PAINT:reef?REEF_PAINT:shark?SHARK_PAINT:HUMP_PAINT,manta?`.05,${C('mtTop')}`:reef?`.034,${C('rsFlank')}`:shark?`.14,${C('wsFlank')}`:`.12,${C('hbBack')}`,many?'.06':shark?'.18':'.07'));
 };
 m.customProgramCacheKey=()=>'sea-creature-1-'+kind;return m;
}
/** How long a blow hangs in the air (s) and the way the wind takes it (m/s, world x and z). */
export const BLOW={length:2.3,wind:[.62,.34]} as const;
/** The humpback's breath: warm air that shoots up as a bushy cone some 3 m high, opens, leans with the wind and is gone in two seconds. ONE upright card
 *  turned to the eye (2 triangles, see-through), drawn only while there is a breath in the air; the cloud, its light and the few drops that fall back are
 *  worked out per pixel. Hangs on the whale, so it starts where the blowhole is. uBlow: x age (s), y which breath. */
function blowMist(){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.boundingSphere=new T.Sphere(new T.Vector3(BLOWHOLE[0],BLOWHOLE[1]+1.7,0),3.4);
 const uBlow={value:new T.Vector2(99,0)},uSf=SEA_SURF.m!.SEA_SURF_UNIFORMS.uSf;
 const m=new T.ShaderMaterial({uniforms:{uBlow,uSf},transparent:true,depthWrite:false,toneMapped:false,vertexShader:`uniform vec2 uBlow;varying vec2 q;varying vec3 vW,vR;
void main(){vec3 o=(modelMatrix*vec4(${BLOWHOLE.map(v=>v.toFixed(2)).join(',')},1.)).xyz,e=cameraPosition-o;e.y=0.;e/=max(length(e),.01);vR=vec3(e.z,0.,-e.x);q=vec2(position.x*2.5,position.y*4.9-.25);
 vec3 w=o+vR*q.x+vec3(0.,q.y,0.)+vec3(${BLOW.wind[0]},0.,${BLOW.wind[1]})*uBlow.x*uBlow.x*(.12+.11*max(q.y,0.));vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);if(cameraPosition.y<-.43)gl_Position=vec4(2.,2.,2.,1.);}`,
 fragmentShader:`uniform vec2 uBlow;uniform vec3 uSf[20];varying vec2 q;varying vec3 vW,vR;
float h1(vec2 p){p=fract(p*vec2(.1031,.1130)+uBlow.y);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y);}
void main(){float t=uBlow.x,l=clamp(t/${BLOW.length.toFixed(1)},0.,1.),y=q.y,top=3.9*(1.-exp(-4.6*t))-.35*l*l;
 // two breaths side by side at the root (a whale has two nostrils), one cloud above
 float w=.14+(.25+.26*l)*max(y,0.)+.34*sqrt(l)*smoothstep(0.,1.2,y),fork=.10+.16*y;vec2 p=vec2(q.x,y);
 float up=3.4*(1.-exp(-2.6*t));vec2 c=vec2(p.x*1.15,(p.y-up)*.95);float a=ns(c*1.9+vec2(0.,3.)),b=ns(c*4.3+a*1.3),d=ns(c*9.5+b*1.7);float n=a*.52+b*.31+d*.17;
 float x=(q.x+(a-.5)*.55*smoothstep(.2,2.,y))/w,core=exp(-x*x*1.5)*.62+.38*(exp(-pow((q.x-fork)/(w*.55),2.))+exp(-pow((q.x+fork)/(w*.55),2.)));
 float head=smoothstep(top+.15,top-1.05,y+(n-.5)*1.1),foot=smoothstep(-.12,.10,y)*smoothstep(-.7,1.1,y-(t-.55)*1.7);
 float k=core*head*foot,thin=mix(.08,.50,l*l*(3.-2.*l));float mist=smoothstep(thin,thin+.75,k+(n-.5)*.75)*mix(.80,.36,l)*(1.-smoothstep(.66,1.,l))*smoothstep(0.,.07,t);
 // light: the sun's side of the cloud, brighter against the sun, the sea's own shade below
 vec3 V=normalize(cameraPosition-vW),N=normalize(vR*clamp(x,-1.3,1.3)*.8+V*.55+vec3(0.,.45+(b-.5)*1.4,0.)),L=normalize(uSf[11]);
 float lit=smoothstep(-.35,.85,dot(N,L)),glow=pow(max(dot(-V,L),0.),6.);vec3 col=mix(mix(uSf[8],uSf[7],.45),uSf[7],lit)*(1.+.35*glow);
 // drops: thrown out of the crown, falling back
 float dr=0.;for(int i=0;i<9;i++){float s=float(i)+uBlow.y*7.,r=fract(s*.618),r2=fract(s*.367+.21),u=max(0.,t-.12-.2*r2);vec2 o=vec2((r-.5)*2.3*u,(3.9+2.2*r2)*u-3.6*u*u+.1);vec2 e=(q-o)*vec2(1.,.62);dr=max(dr,smoothstep(.034,.014,length(e))*step(.001,u)*step(.05,o.y));}
 float al=max(mist,dr*.75);if(al<.008)discard;gl_FragColor=vec4(mix(col,uSf[7]*1.05,dr),al);
#include <colorspace_fragment>
}`});
 const mesh=new T.Mesh(g,m);mesh.name='humpback-blow';mesh.renderOrder=3;mesh.visible=false;
 return {mesh,/** age of the breath (s), and the whale's clock */set(age:number,clock:number){uBlow.value.set(age,Math.round((clock-age)*2)%64/64);mesh.visible=age<BLOW.length;},dispose(){g.dispose();m.dispose();mesh.removeFromParent();}};
}
export const creatureUniforms=():CreatureUniforms=>({uCr:{value:new T.Vector4(0,99,0,0)},uBeat:{value:new T.Vector4(0,1,0,0)}});

// ------------------------------------------------------------------ the whales' own behaviour
const models=new Map<string,Built&{sil:Silhouette}>();
/** One shape per kind for the whole game (uploaded again by itself if somebody let go of it). */
export function whaleModel(kind:'whale-shark'|'humpback'){
 let m=models.get(kind);if(!m){const b=kind==='humpback'?humpbackModel():whaleSharkModel();
  m={...b,sil:silhouetteOf(b.near,'top')};models.set(kind,m);}
 return m;
}
const ease=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** Melting distance (m from the camera): the near mesh is the far one from MELT.to on. */
export const MELT={from:48,to:70} as const;
/** The whales' day, in seconds of their own clock. Whale shark: comes up until back and fin are out, cruises there, sinks again.
 *  Humpback: cruises at the surface and blows three times, arches, shows its flukes, dives, and comes back. */
export const SHARK_DAY={length:44,rise:[4,11],sink:[19,26],back:-.36} as const;
export const HUMP_DAY={length:62,blows:[2.5,9.5,16.5],arch:[21.5,25.5],down:[23,29.5],slip:[30.5,36],level:[33,41],up:[44,55]} as const;
export type WhalePose={/** how deep the back lies under the water line (m) */depth:number;yaw:number;pitch:number;roll:number;/** true for one step: the flukes have just gone under, a blow has just begun */splash:boolean;blow:boolean};
export function whaleActor(kind:'whale-shark'|'humpback',seed:number,mesh:T.Mesh,mean:number,bob:number){
 const u=creatureUniforms(),material=creatureMaterial(kind,u),model=whaleModel(kind),hump=kind==='humpback',day=hump?HUMP_DAY.length:SHARK_DAY.length;
 const pose:WhalePose={depth:mean,yaw:0,pitch:0,roll:0,splash:false,blow:false};
 let t=(seed*.618%1)*day,clock=seed*7.3,age=99,first=true,wasUp=false,turn=0,depth=mean;
 mesh.geometry=model.near;mesh.material=material;const mist=hump?blowMist():null;if(mist)mesh.add(mist.mesh);
 // the camera's distance is known when it is drawn: the melt follows it at once, the exchange a frame later (they look the same then)
 mesh.onBeforeRender=(_r,_s,camera)=>{const e=camera.matrixWorld.elements,m=mesh.matrixWorld.elements,d=Math.hypot(e[12]-m[12],e[13]-m[13],e[14]-m[14]),weak=effectiveTier()>1;u.uCr.value.w=weak?1:clamp((d-MELT.from)/(MELT.to-MELT.from),0,1);const g=weak||d>MELT.to+1?model.far:model.near;if(mesh.geometry!==g)mesh.geometry=g;};
 return {pose,uniforms:u,material,model,
  /** the day's clock (tests, the lab) */get t(){return t;},set t(v:number){t=v;first=true;},
  /** dt 0 = just stand there. rise: 0 .. 1 how far it has come up under a rider. yaw: where its way leads; held: a rider or the swim back owns the pose. */
  step(dt:number,yaw:number,speed:number,boost:number,rise:number,held:boolean){
   const calm=1-rise,pace=Math.sqrt(boost);pose.splash=pose.blow=false;
   if(held||first){pose.yaw=yaw;if(first)turn=0;}
   if(dt>0){
    clock+=dt;const before=t;if(rise>.9)t=hump?3:27;else t=(t+dt)%day;
    if(!held){const d=wrap(yaw-pose.yaw)*(1-Math.exp(-dt*.9));pose.yaw=wrap(pose.yaw+d);turn+=(d/dt-turn)*(1-Math.exp(-dt*1.2));}else turn+=(0-turn)*(1-Math.exp(-dt*2));

    u.uCr.value.x=clock;u.uBeat.value.x+=dt*pace*(hump?.95:1.3)*(1+.28*Math.sin(clock*.21+seed)+.1*Math.sin(clock*.53));if(u.uBeat.value.x>628.3185)u.uBeat.value.x-=628.3185;
    u.uCr.value.z=clock*.42+.5*Math.sin(clock*.19);
    if(hump){age+=dt;for(const b of HUMP_DAY.blows)if(before<b&&t>=b&&rise<.5){age=0;pose.blow=true;}mist!.set(age,clock);}
   }
   const swell=bob*Math.sin(clock*.33+seed);let want=mean+swell,pitch=0,arch=0,strength=hump?.62:.78;
   if(!hump){const k=ease(SHARK_DAY.rise[0],SHARK_DAY.rise[1],t)*(1-ease(SHARK_DAY.sink[0],SHARK_DAY.sink[1],t));want+=(SHARK_DAY.back+.05*Math.sin(clock*.9)-want)*k;}
   else{const D=HUMP_DAY,dn=ease(D.down[0],D.down[1],t),lv=ease(D.level[0],D.level[1],t),sl=ease(D.slip[0],D.slip[1],t),up=ease(D.up[0],D.up[1],t);
    for(const b of D.blows)want-=.2*ease(b-1.6,b-.2,t)*(1-ease(b+.8,b+3,t));
    want+=dn*1.95+sl*3.1-lv*2.2-up*2.85;pitch=-.92*dn*(1-lv)+.2*ease(43,47,t)*(1-ease(50,55,t));arch=.105*ease(D.arch[0],D.arch[1],t)*(1-ease(27,31,t))-.045*ease(28,31,t)*(1-lv);strength*=1-.75*ease(25,28,t)*(1-lv);
    const high=t>27&&t<D.slip[1]-1.6;if(wasUp&&!high&&dt>0&&rise<.5)pose.splash=true;wasUp=high;}
   strength*=.82+.3*Math.sin(clock*.137+seed*2);
   if(!hump&&dt>0){const v=(want-depth)/dt;pitch=pose.pitch+(clamp(-v*.55,-.2,.2)*calm-pose.pitch)*(1-Math.exp(-dt*1.6));}
   depth=want;pose.depth=want;pose.pitch=hump?pitch*calm:first?0:pitch;
   pose.roll=(clamp(-turn*1.5,-.3,.3)+.045*Math.sin(clock*.29+seed)+(hump?0:.05*Math.sin(u.uBeat.value.x)*strength))*calm;
   u.uBeat.value.y=strength*(1-.5*rise)*Math.min(1.5,.7+.3*pace);u.uBeat.value.z=clamp(turn/Math.max(speed,.3),-.05,.05)*calm;u.uBeat.value.w=arch*calm;first=false;return pose;},
  dispose(){material.dispose();mist?.dispose();}};
}
export type WhaleActor=ReturnType<typeof whaleActor>;

// ------------------------------------------------------------------ mantas
export const NEAR_SCHOOL=64;
/** Mantas and swimmers: they come up for one nearer than `from`..`to` m, and lean over to them for some 4 s every `every` s. */
export const GREET={from:11,to:22,every:12,lean:.62} as const;
const shapes:{manta:TwoInOne|null;'reef-shark':TwoInOne|null}={manta:null,'reef-shark':null};
/** The shared dress of mantas or reef sharks: one shape (coarse and fine in one index: `dress` keeps each group's phases), one program. */
export function schoolOf(kind:'manta'|'reef-shark'){
 const m=shapes[kind]??=kind==='manta'?mantaModel():reefSharkModel(),u=creatureUniforms(),material=creatureMaterial(kind,u),made:T.BufferGeometry[]=[];
 const tier=()=>{const weak=effectiveTier()>1;u.uCr.value.w=weak?1:0;for(const g of made)g.setDrawRange(0,weak||g.userData.away?m.far:m.all);};
 const off=subscribeHeatTier(tier);
 return {material,uniforms:u,model:m,
  dress(phases:T.BufferAttribute|T.InterleavedBufferAttribute){const g=new T.BufferGeometry();for(const n of ['position','normal','aFar','aSkin'])g.setAttribute(n,m.geometry.getAttribute(n));g.setAttribute('aPhase',phases);g.setIndex(m.geometry.index);g.boundingSphere=m.geometry.boundingSphere;made.push(g);tier();return g;},
  turn(t:{yawS:number;lean:number;loop:{speed:number}},yaw:number,dt:number){if(!(t.yawS===t.yawS)){t.yawS=yaw;return;}if(dt<=0)return;const d=clamp(wrap(yaw-t.yawS)*(1-Math.exp(-dt*1.6)),-dt*1.2,dt*1.2);t.yawS=wrap(t.yawS+d);t.lean+=(clamp(-d/dt*1.7,-.6,.6)-t.lean)*(1-Math.exp(-dt*1.1));},
  /** A swimmer near a manta (dx, dz from it): how far it has come up for them (0 .. 1); every GREET.every s it dips the wing on their side (t.tilt, radians). */
  greet(t:{near:number;tilt:number;phase:number},dx:number,dz:number,yaw:number,time:number,on:number,dt:number){
   const d=Math.hypot(dx,dz),k=1-Math.exp(-dt*.8);t.near+=(on*(1-ease(GREET.from,GREET.to,d))-t.near)*k;
   const s=(time+t.phase*3.7)%GREET.every,side=dx*Math.sin(yaw)+dz*Math.cos(yaw);t.tilt+=(GREET.lean*clamp(side/2.5,-1,1)*t.near*ease(0,1.6,s)*(1-ease(3.4,5.4,s))-t.tilt)*(1-Math.exp(-dt*1.8));return t.near;},
  /** A school this far from the player (NEAR_SCHOOL m; the camera is never more than some 20 m from them) draws only its coarse mantas. */
  away(g:T.BufferGeometry,d:number){const a=d>NEAR_SCHOOL;if(a!==!!g.userData.away){g.userData.away=a;g.setDrawRange(0,a||effectiveTier()>1?m.far:m.all);}},
  blend:(s:number)=>ease(0,.28,s)*(1-ease(.72,1,s)),
  tick(dt:number){u.uCr.value.x=(u.uCr.value.x+dt)%6283.185;},
  dispose(){off();material.dispose();for(const g of made)g.dispose();}};
}
