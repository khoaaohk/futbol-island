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
import {CLEAR_WIN_UNIFORMS,SWIM_CLEAR_UNIFORMS,WATER_UNIFORMS} from './waterSurface';
import {effectiveTier,subscribeHeatTier} from './heatTier';
import {silhouetteOf,type Silhouette} from '../town/fishing/fishSilhouette';
import {seaMatch} from './seaMatchGate';

type V3=[number,number,number];
type Surface=(u:number,v:number)=>V3;
/** part: what the paint makes of it. a, b: the paint's two measures. flex: how loosely it follows (0 stiff .. 1 a fin's tip). */
type Skin=(u:number,v:number,p:V3)=>[a:number,b:number,flex:number];
export type Patch={part:number;S:Surface;us:number[];vs:number[];/** the coarse mesh's rows and columns (none = gone from afar, drawn into `to`) */fu?:number[];fv?:number[];to?:V3;skin:Skin;ring?:boolean;/** both ends close in one point */ends?:boolean};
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
 });
 // an end left open (3 cm) grew to a hole in the snout with the room for a soft edge (seaVert): one point there, looking straight ahead
 if(p.ends&&(i===0||i===us.length-1)){const w=vs.length,at=(base+i*w)*3,m=[0,0,0,0,0,0];for(let j=0;j<w-1;j++)for(let k=0;k<3;k++){m[k]+=out.pos[at+j*3+k]/(w-1);m[k+3]+=out.nor[at+j*3+k];}
  const l=Math.hypot(m[3],m[4],m[5])||1;for(let j=0;j<w;j++)for(let k=0;k<3;k++){out.pos[at+j*3+k]=out.far[at+j*3+k]=m[k];out.nor[at+j*3+k]=m[k+3]/l;}}
 }yield;
 const w=vs.length;for(let i=0;i+1<us.length;i++)for(let j=0;j+1<w;j++){const a=base+i*w+j,b=a+w,c=b+1,d=a+1,flat=(m:number,n:number)=>length([out.pos[m*3],out.pos[m*3+1],out.pos[m*3+2]],[out.pos[n*3],out.pos[n*3+1],out.pos[n*3+2]])<1e-5;
  const t=(x:number,y:number,z:number)=>{if(!(flat(x,y)||flat(y,z)||flat(z,x)))out.idx.push(...(o>0?[x,y,z]:[x,z,y]));};t(a,b,c);t(a,c,d);}
}
export function geometry(o:Sink,sphere:T.Sphere):T.BufferGeometry{
 const g=new T.BufferGeometry(),A=(n:string,a:number[],k:number)=>g.setAttribute(n,new T.Float32BufferAttribute(a,k));A('position',o.pos,3);A('normal',o.nor,3);A('aFar',o.far,3);A('aSkin',o.skin,4);g.setIndex(o.idx);g.boundingSphere=sphere;return g;
}
/** What lies higher comes first: from above the water nothing is seen twice through a half clear edge. */
const topDown=(p:Patch[])=>{const y=(q:Patch)=>{let s=0;for(const u of q.us)for(const v of q.vs)s+=q.S(u,v)[1];return s/q.us.length/q.vs.length;};return p.map(q=>[q,y(q)] as const).sort((a,b)=>b[1]-a[1]).map(q=>q[0]);};
/** Places along a whale (m) with a band on the water round whatever stands out of it there (its back, its back fin): foam, ripples, the wake behind (part 9; the vertex text lays it on the sea).
 *  normal = half width, height over the axis, height with the fin; aSkin = 9, side (1 + the metres it lies behind the tail), metres out from the skin. */
const FAR_RING=[0,3,5,7,9,11,13,15],RING=[6.6,5.8,4.9,4,3,2,1,.2,-.5,-1,-1.5,-1.9,-2.4,-2.8,-3.8,-5,-7,-10,-14];
function ring(o:Sink,rows:readonly (readonly number[])[],fin:readonly (readonly [number,number])[],far:boolean):void{
 const base=o.pos.length/3,out=far?[-.12,1.6]:[-.12,.7,3.4],n=out.length,nose=rows.reduce((a,r,i)=>r[0]>rows[a][0]?i:a,0);
 (far?RING.filter((_,i)=>FAR_RING.includes(i)):RING).forEach((x,i)=>{let k=nose;while(k<rows.length-1&&rows[k+1][0]>x)k++;const on=x<rows[nose][0]&&k<rows.length-1,a=rows[k],b=rows[Math.min(k+1,rows.length-1)],q=on?(a[0]-x)/(a[0]-b[0]):0,w=on?a[1]+(b[1]-a[1])*q:0,e=a[4]+(b[4]-a[4])*q,h=on?a[2]+(b[2]-a[2])*q:-9;
  let top=h;for(let j=0;j+1<fin.length;j++)if(x<=fin[j][0]&&x>=fin[j+1][0])top=Math.max(h,fin[j][1]+(fin[j+1][1]-fin[j][1])*(fin[j][0]-x)/(fin[j][0]-fin[j+1][0]));
  for(const side of [1,-1])for(const d of out){const at=clamp(x,-6.2,6.3);o.pos.push(at,0,0);o.nor.push(w,h,top);o.far.push(at,0,0);o.skin.push(9,side*(1+Math.max(0,at-x)),d,e/* squareness: a round cut put the foam inside the body */);}
  if(i)for(let j=0;j<n*2;j++)if(j%n<n-1){const c=base+i*n*2+j,d=c-n*2;o.idx.push(...(j<n?[d,c,d+1,c,c+1,d+1]:[d,d+1,c,c,d+1,c+1]));}});
}
function build(patches:Patch[],sphere:T.Sphere,last?:(o:Sink,far:boolean)=>void):Built{
 const n=sink(),f=sink();for(const p of topDown(patches)){put(n,p,p.us,p.vs,true,0);if(p.fu&&p.fv)put(f,p,p.fu,p.fv,false,0);}
 const at=[n.idx.length,f.idx.length];last?.(n,false);last?.(f,true);const near=geometry(n,sphere),far=geometry(f,sphere);
 if(last)[near,far].forEach((g,i)=>{g.addGroup(0,at[i],0);g.addGroup(at[i],g.index!.count-at[i],1);});/* the body and what lies on the water are drawn with different blending */return {near,far};
}
/** An eye, a knob: a little ball. */
const ball=(part:number,at:V3,r:V3,nu:number,nv:number,seed=0):Patch=>({part,S:(u,v)=>{const a=u*Math.PI,b=v*Math.PI*2;return [at[0]+r[0]*Math.sin(a)*Math.cos(b),at[1]+r[1]*Math.cos(a),at[2]+r[2]*Math.sin(a)*Math.sin(b)];},us:spread(0,1,nu),vs:spread(0,1,nv),to:[at[0],at[1]-.15*Math.sign(at[1]||1),at[2]*.8],skin:(_u,_v,p)=>[p[0]-at[0],p[1]-at[1],seed]});

/** A body: rows [x, half width, height over the axis, depth under it, squareness]; the ring starts at the spine. b = metres down from the spine. */
function body(rows:readonly (readonly number[])[],us:number[],nv:number,fu:number[],fnv:number,bend?:(p:V3,co:number)=>void):Patch{
 const S:Surface=(u,v)=>{const [x,w,ht,hb,e]=through(rows,u),a=v*Math.PI*2,co=Math.cos(a),s=Math.sin(a),p:V3=[x,sgnPow(co,e)*(co>=0?ht:hb),sgnPow(s,e)*w];bend?.(p,co);return p;};
 const girth=new Map<number,number[]>(),N=48;
 const down=(u:number,v:number)=>{let g=girth.get(u);if(!g){g=[0];for(let i=1;i<=N;i++)g.push(g[i-1]+length(S(u,(i-1)/N/2),S(u,i/N/2)));girth.set(u,g);}const k=Math.min(v,1-v)*2*N,i=Math.min(N-1,Math.floor(k));return g[i]+(g[i+1]-g[i])*(k-i);};
 return {part:PART.body,ends:true,S,us,vs:spread(0,1,nv),fu,fv:spread(0,1,fnv),/* flex: minus the metres up from the middle of the belly (the humpback's grooves run along it) */skin:(u,v,p)=>[p[0],down(u,v),down(u,v)-down(u,.5)]};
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
  us:[-2.3,-2.21,-2.07,-1.88,-1.66,-1.45,-1.23,-1.02,-.81,-.62,-.46,-.3,-.15,0,.15,.3,.46,.62,.81,1.02,1.23,1.45,1.66,1.88,2.07,2.21,2.3],vs:spread(0,1,16),fu:[-2.3,-1.45,-.62,0,.62,1.45,2.3],fv:spread(0,1,4),/* flex: minus how far in from the wing's edges (0 .. 1): its outline thins out by it */skin:(u,v,p)=>{const c=.5-.5*Math.cos(v*Math.PI*2);return [p[0],Math.abs(u),-2*Math.min(c,1-c)];}};
 const p:Patch[]=[wing];
 // the head fins: flat paddles that reach forward and curl under
 p.push(...both((s,m)=>fin(([[.72,.02,.66],[1.1,.02,.62],[1.36,-.03,.53],[1.47,-.1,.4]] as V3[]).map(m),([[.8,-.02,.36],[1.1,-.05,.38],[1.33,-.11,.36],[1.46,-.13,.37]] as V3[]).map(m),[.075,.055,.035,.012],[-.1,.93,.35*s],6,8,{fu:1})));
 p.push({part:PART.fin,S:(u,v)=>{const a=v*Math.PI*2,r=.055*(1-u*.88);return [-.86-u*2,.035+.02*Math.sin(u*3),0].map((q,k)=>q+(k===1?Math.cos(a)*r:k===2?Math.sin(a)*r:0)) as V3;},us:spread(0,1,8),vs:spread(0,1,6),fu:[0,1],fv:[0,1/3,2/3,1],skin:u=>[u*2,.5,u]});
 p.push(fin([[-.66,.08,0],[-.84,.18,0],[-.98,.21,0]],[[-.98,.03,0],[-1,.12,0],[-1.05,.2,0]],[.03,.02,.01],[0,0,1],3,6,{far:false}));
 p.push(...both(s=>ball(PART.eye,[.8,.035,.655*s],[.06,.05,.05],5,8,s)));
 return make(p,new T.Sphere(new T.Vector3(-.4,0,0),3.2),shade);
}
/** The soft shadow of one of a school on the ground of the shallows (part 8): four corners, drawn last; the vertex text lays them where the light that is bent into the water throws them, SHADE m long and wide. */
const shade=(o:Sink,band:number):void=>{const b=o.pos.length/3;for(const [x,z] of [[1,1],[1,-1],[-1,-1],[-1,1]]){o.pos.push(x,0,z);o.nor.push(0,1,0);o.far.push(x,0,z);o.skin.push(8+band,x,z,0);}o.idx.push(b,b+1,b+2,b,b+2,b+3);};
/** The water round the back fin of a shark that has come up to a swimmer (part 9, two triangles, only near): froth at the fin, the two lines it draws. */
const finWater=(o:Sink,band:number):void=>{shade(o,band);if(band)return;const b=o.pos.length/3;for(const [x,z] of [[.55,.85],[.55,-.85],[-2.3,-.85],[-2.3,.85]]){o.pos.push(x,0,z);o.nor.push(0,1,0);o.far.push(x,0,z);o.skin.push(9,x,z,0);}o.idx.push(b,b+1,b+2,b,b+2,b+3);};
const SHADE={manta:'vec3(2.,0.,2.6)','reef-shark':'vec3(2.,0.,.75)'} as const;
export type TwoInOne={geometry:T.BufferGeometry;far:number;all:number};
function twoInOne(p:Patch[],sphere:T.Sphere,last?:(o:Sink,band:number)=>void):TwoInOne{const o=sink();p=topDown(p);for(const q of p)if(q.fu&&q.fv)put(o,q,q.fu,q.fv,false,10);last?.(o,10);const far=o.idx.length;for(const q of p)put(o,q,q.us,q.vs,true,0);last?.(o,0);return {geometry:geometry(o,sphere),far,all:o.idx.length};}

// ------------------------------------------------------------------ reef shark
/** A blacktip reef shark in the old shark's measures (3.5 long before its size of 1.7): blunt flat snout, high first back fin, long upper tail lobe. */
const RS_BODY=[[1.42,.015,.012,.015,1],[1.36,.085,.04,.06,.9],[1.2,.165,.095,.115,.9],[1,.22,.155,.165,.92],[.7,.272,.23,.225,.95],[.3,.3,.285,.262,1],[-.15,.28,.275,.245,1],[-.6,.215,.215,.195,1],[-1.05,.135,.14,.135,1],[-1.4,.085,.085,.085,1],[-1.62,.06,.06,.06,1],[-1.78,.01,.015,.015,1]] as const;
export function reefSharkModel(make=twoInOne):TwoInOne{
 const p:Patch[]=[body(RS_BODY,[0,.5,1,2,3,4,5,6,7,8,9,11],12,[0,2,4,6,8,11],6)];
 p.push(...both((s,m)=>fin(([[.6,-.12,.19],[.35,-.17,.5],[-.14,-.27,.9]] as V3[]).map(m),([[.22,-.14,.19],[.08,-.18,.44],[-.19,-.275,.89]] as V3[]).map(m),[.04,.026,.008],[.05,.95,.25*s],3,8,{flex:1,fu:1})));
 p.push(fin([[.36,.2,0],[.12,.44,0],[-.16,.66,0]],[[-.14,.18,0],[-.11,.38,0],[-.2,.655,0]],[.045,.03,.01],[0,0,1],3,8,{flex:.2,fu:1}));
 p.push(fin([[-.9,.13,0],[-1.02,.22,0],[-1.12,.26,0]],[[-1.1,.11,0],[-1.1,.18,0],[-1.17,.255,0]],[.02,.012,.005],[0,0,1],2,6,{far:false}));
 p.push(fin([[-.92,-.12,0],[-1.04,-.21,0],[-1.16,-.26,0]],[[-1.12,-.1,0],[-1.13,-.18,0],[-1.2,-.255,0]],[.02,.012,.005],[0,0,1],2,6,{far:false}));
 p.push(...both((s,m)=>fin(([[-.42,-.14,.12],[-.55,-.21,.24],[-.7,-.25,.31]] as V3[]).map(m),([[-.64,-.14,.1],[-.67,-.2,.2],[-.74,-.255,.3]] as V3[]).map(m),[.018,.012,.005],[0,.9,.4*s],2,6,{far:false,flex:.3})));
 p.push(fin([[-1.5,.02,0],[-1.8,.29,0],[-2.14,.64,0]],[[-1.82,-.03,0],[-1.92,.2,0],[-2.17,.63,0]],[.045,.028,.01],[0,0,1],3,8,{flex:.8,fu:1}));
 p.push(fin([[-1.5,-.01,0],[-1.74,-.2,0],[-1.98,-.4,0]],[[-1.82,.03,0],[-1.83,-.12,0],[-2,-.395,0]],[.04,.024,.01],[0,0,1],3,8,{flex:.6,fu:1}));
 p.push(...both(s=>ball(PART.eye,[1.03,.035,.205*s],[.036,.036,.022],3,6,s)));
 return make(p,new T.Sphere(new T.Vector3(-.35,0,0),2.2),finWater);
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

/** The marks. In: S (part, a, b, flex), P (place on the still body), n. Out: col, and `wet` for skin that shines. The last number of crDot / crLine = how wide a point of the picture is there (fwidth, taken before an `if`): a whale fills the
 *  picture beside a swimmer, so what a place cannot have (gills on the back, the dots of the head on the tail) is not worked out there (Dec 27 2026). */
const spotFn=`float crH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float crDot(vec2 q,float r,vec2 jit,float w){vec2 i=floor(q),f=fract(q)-.5-(vec2(crH(i),crH(i+7.3))-.5)*jit;r*=.72+.5*crH(i+3.1);return mix(smoothstep(r+.05+w*.5,r-.05-w*.5,length(f)),r*r*2.6,smoothstep(.5,1.1,w));}
float crDot(vec2 q,float r,vec2 jit){return crDot(q,r,jit,fwidth(q.x)+fwidth(q.y));}
float crLine(float v,float at,float r,float w){return smoothstep(r+w,r-w*.2,abs(v-at));}
float crLine(float v,float at,float r){return crLine(v,at,r,fwidth(v));}
vec3 crEye(vec2 d,float r,vec3 lid){float l=length(d)/r;vec3 c=mix(${lin('#0c1018')},${lin('#5b7f8e')},smoothstep(.6,.66,l));c=mix(c,lid,smoothstep(.84,.95,l));return mix(c,vec3(1.),smoothstep(.27,.2,length(d/r-vec2(.22,.3))));}`;
const SHARK_PAINT=`
if(part<.5){
 float x=S.y,g=S.z,head=smoothstep(3.3,4.3,x),line=mix(2.16+.1*sin(x*1.7)+.05*sin(x*4.3),1.95,head)*mix(1.,.36,smoothstep(1.2,-5.2,x)),belly=smoothstep(line-.16,line+.16,g),wx=fwidth(x),wg=fwidth(g);
 col=mix(${C('wsBack')},${C('wsFlank')},smoothstep(.1,1.,g/line));
 ${''/* three ridges along each side: a lit upper edge over a dark one; the nearest of them */}
 float rk=smoothstep(3.9,2.8,x)*smoothstep(-5.2,-4.,x)*(1.-smoothstep(.02,.12,wg));if(rk>0.){float at=line*(.24+.25*clamp(floor(g/line*4.-.46),0.,2.));col*=1.+rk*(crLine(g,at-.035,.03,wg)*.5-crLine(g,at+.03,.035,wg)*.55);}
 ${''/* the checkerboard: pale bars across, a row of spots between two bars; small close spots on the head */}
 if(belly<1.&&x<6.32){float mark=0.;
  if(head<1.){vec2 q=vec2(x/.56,g/.34);mark=max(crDot(q+vec2(0.,.15),.27,vec2(.16,.2),wx/.56+wg/.34),.6*crLine(fract(q.x+.5),.5,.045,wx/.56)*smoothstep(.02,.2,g)*(.62+.38*sin(floor(q.x+.5)*2.4+g*3.)));}
  if(head>0.)mark=mix(mark,crDot(vec2(x,g)/.21,.25,vec2(.5),(wx+wg)/.21),head);
  col=mix(col,${C('wsMark')},mark*(1.-belly)*smoothstep(6.32,6.2,x)*.9);}
 col=mix(col,${C('wsBelly')},belly);
 ${''/* five gill slits over the root of the side fin; the nearest */}
 if(x>2.3&&x<3.8&&abs(P.z)>.8){float at=3.5+.1*cos((P.y-.1)*2.),i=clamp(floor((at-x)/.23+.5),0.,4.),c=at-i*.23,k=smoothstep(-.62,-.45,P.y)*smoothstep(.62-.05*i,.45-.05*i,P.y);col=mix(col,${C('wsMouth')},crLine(x,c,.026,wx)*k*.85);col*=1.+.25*crLine(x,c-.06,.03,wx)*k;}
 ${''/* the mouth, its corner and the pale lip */}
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
 ${''/* pale scratches and barnacle spots */}
 float k=-S.w/.17,fw=fwidth(k),wy=fwidth(P.y);col=mix(col,${C('hbKnob')}*1.7,crDot(vec2(x,g)/.6,.09,vec2(.9))*.8);
 col=mix(col,${C('hbBelly')},belly);
 ${''/* throat grooves: from the chin to the navel, close together, each with a lit and a dark side */}
 if(part<.5&&x>.1&&g>line-.55)col=mix(col,mix(${C('hbGroove')},col*.6,1.-belly),smoothstep(.1,.9,x)*smoothstep(line-.55,line-.4,g)*(1.-smoothstep(.3,.9,fw))*smoothstep(.34,.14,abs(fract(k)-.5))*.85);
 ${''/* the line of the mouth, bending down in front of the eye */}
 if(part<.5&&x>4.05)col=mix(col,${lin('#0d141f')},crLine(P.y,.02-.05*(6.8-x)-.32*smoothstep(4.9,4.1,x),.022,wy)*.9);
 if(part>3.5)col=mix(${C('hbKnob')},${C('hbBack')},step(.5,S.w));
 ${''/* two nostrils */}
 col=mix(col,${lin('#070b12')},smoothstep(.05,.02,length(vec2((x-4.25)*.35,abs(P.z)-.09)))*step(.2,P.y));
}else if(part>5.5&&part<6.5){
 float up=smoothstep(-.2,.3,n.y),m=crDot(vec2(S.y,S.z*1.3)/.5,.3,vec2(.8));col=mix(${C('hbBelly')},${C('hbFlank')},up*clamp(smoothstep(.45,.75,S.z)*.7+m*.35,0.,.85));col=mix(col,${C('hbBack')},up*smoothstep(1.1,.2,S.y));
}else if(part>6.5){
 float under=smoothstep(.15,-.25,n.y+.0),e=.35+.12*sin(S.y*4.)+.1*sin(S.y*9.+S.z*5.),w=smoothstep(e-.07,e+.07,S.y*.42)*smoothstep(.97,.86,S.z)*smoothstep(.03,.1,S.z);
 col=mix(${C('hbBack')},${C('hbFlank')},S.z*.6);col=mix(col,mix(${C('hbBack')},${C('hbBelly')},w*(1.-.8*crDot(vec2(S.y,S.z*1.6)/.42,.16,vec2(.9)))),vCrUnder);
}else if(part>.5&&part<1.5){col=mix(${C('hbBack')},${C('hbFlank')},S.z*.4);}`;
const MANTA_PAINT=`
if(part<.5){
 float x=S.y,s=S.z,up=smoothstep(-.12,.12,vCrUp),wq=(fwidth(x)+fwidth(s))/.2,wl=fwidth(x+.35*s);vec2 q=vec2(x,s);
 vec3 top=vec3(0.),bel=top;
 if(up>0.){top=mix(${C('mtTop')},${C('mtTip')},smoothstep(.5,2.2,s));
 ${''/* the pale hooks on the shoulders: a band along the front of each wing, its back edge torn, black between them */}
 float c1=.66-.52*s,m=smoothstep(.5,.58,s)*smoothstep(1.62,1.2,s)*smoothstep(c1-.34+.13*sin(s*7.),c1-.2+.13*sin(s*7.),x)*smoothstep(c1+.17,c1+.06,x);
 top=mix(top,${C('mtMark')},m*.92);top=mix(top,${C('mtMark')},smoothstep(2.05,2.25,s)*.45);}
 if(up<1.){${''/* its underside, not to be seen from above: a tenth of the picture's time */}bel=mix(${C('mtBelly')},${C('mtRim')},smoothstep(.2,-.45,x+.25*s)*smoothstep(.5,1.4,s)*.75+smoothstep(1.7,2.3,s)*.6);
 bel=mix(bel,${C('mtTop')},crDot(q/.2,.2,vec2(.8),wq)*step(x,.1)*step(s,.62)*step(-.75,x)*.9);
 for(int i=0;i<5;i++){float at=.52-float(i)*.13;bel=mix(bel,${C('mtTop')},crLine(x+.35*(s-.35),at,.018,wl)*smoothstep(.17,.21,s)*smoothstep(.52-.03*float(i),.46-.03*float(i),s));}
 bel=mix(bel,${lin('#0a111c')},smoothstep(.84,.9,x)*smoothstep(.36,.3,s));}
 col=mix(bel,top,up);
}else{col=mix(${C('mtTop')},${C('mtTip')},.3);if(P.x>.9)col=mix(${C('mtBelly')},col,smoothstep(-.1,.2,n.y));}
col*=vCrT;`;
// ------------------------------------------------------------------ in the water (Dec 26 2026, owner: "from above it still looks like they are flat and just floating")
/** The animals are drawn OVER the finished sea and let it through: what stands in the picture already (this hour's colour at this place, its waves, glints and foam) IS the water over them. They used to be solid
 *  and mixed a turquoise of their own, so on the dark sunset sea they were green stickers with cut-out edges. One layer: what is nearer the eye comes first in the index and writes its depth, the rest behind it is not drawn.
 *  No program more than before; a near whale is drawn in three goes of its one program (CORE below). vSeaK: x metres offshore, y how see-through the sea is here (there an animal hides the corals under it; round a swimmer only as far out as waterSurface.ts swimClearAlpha lets one see the ground), z what the distance and `uCr.y` leave of it (0 .. 1: never there or gone at once). */
/** Set before the program is made, never in onBeforeCompile: the blending is part of three's key for a program, and changed after that the same one is made a second time at the next change of the lights. */
export const seaBlend=<M extends T.Material>(m:M):M=>{m.blending=T.CustomBlending;m.blendSrc=T.OneFactor;m.blendDst=T.OneMinusSrcAlphaFactor;m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneFactor;return m;};
const SEA_LINKS='uniform vec3 uSf[24];uniform sampler2D uSfSea,uSfRip,uSeaFoam;varying vec3 vSeaK;';
const SEA_VERT_HEAD=`varying vec3 vSeaK;uniform sampler2D uIsleTex;uniform vec4 uIsleBox,uClearWin;uniform float uSwimClear;uniform vec2 uSwimXZ;`;
/** A wave between the eye and a body (Dec 27 2026). Belly and tail were cut off in one hard line for a swimmer: they are put just before the FLAT sea, and where the line of sight is that low a wave of two centimetres at the rim of the
 *  animal's calm water stood in front of them. Now they are put where the line of sight goes into the wave (R = how high that is over the flat sea, looked for from .7 m down); the longer the way through the wave, the less is seen.
 *  The sea's own waves (seaSwell.ts), read at the corners; nothing where there are none. */
/** A near whale is drawn as a solid CORE and round it the see-through SKIN (Dec 27 2026). All of it see-through, the sea under it was worked out as well: a whale filling a swimmer's picture cost 1.7 pictures of sea. One program for
 *  core, skin and the band on the water; the core is put in front of the skin where the skin hides the sea beside it, and here BEHIND the sea where it does not: at the soft outline, deep down, behind a wave, in clear water, in the haze.
 *  No `discard` in it: with one the graphics chip cannot leave out the sea under it. crPush = metres away from the eye; a skin that is not there (vSeaK.z) goes behind the sea too, it would hide what is drawn later. */
const CORE=`float crPush=.5-.5*min(vSeaK.z*25.,1.);if(uCore>.5){vec3 v=normalize(cameraPosition-vlW.xyz);float k=dot(normalize(vCrN),v),m=min(vlD*.5,1.),r=min(vCrS.z,1.-vCrS.z),q=vCrS.x>.5&&vCrS.x<1.5||vCrS.x>5.5?clamp(r/(.1+.2*m),0.,1.)*step(.12,k)*step(vCrP.y>0.&&abs(vCrP.z)<.3?0.:.55,vCrS.y):clamp((k-.05-.45*m)*6.,0.,1.);
 crPush=q*(1.-smoothstep(1.6,2.8,vlD))*step(.999,vSeaK.z)*step(vSeaK.y,.001)>.5?0.:4000.;}`;
const crestHead=()=>SEA_SURF.m!.swellHead(SEA_SURF.m!.swellVert()).replace('uWaterTime','uVeilTime')+'void main() {';
const CREST='if(uSwAt.w>0.){float h=cameraPosition.y-VEIL_SEA,R=0.,r=.7;vec2 to=(cameraPosition.xz-vlS.xz)/h;for(int i=0;i<7;i++){if(r<h*.9)R=max(R,r*smoothstep(.6,1.,swellAt(vlS.xz+to*r).x/r));r*=.57;}R=R*1.7+.016;vSeaK.z*=1.-smoothstep(.8,4.,R*distance(cameraPosition,vlS)/h);vlS+=(cameraPosition-vlS)*min(R/h,.5);}';
/** The depth trick of seaVeil.ts with room for a soft edge: under water a corner stands out along its normal by a tenth of its depth, `room` m at most. gone = metres from the eye where the last of it is lost in the haze. */
/** Some of the sea's OWN words (seaSurfText.ts), from `a` up to `b`: what a whale shows of the water cannot be another water than the one beside it. */
const seaWords=(k:'SURF_BASE'|'SURF_OVER',a:string,b:string)=>{const s=SEA_SURF.m![k],i=s.indexOf(a),j=s.indexOf(b,i);return i<0||j<0?'':s.slice(i,j);};
/** At a whale's corners: the slow noise of the waves (vCrW), the water's tint (vCrHue), and the sea's colour here (vCrLow) with its patches and, round a low lens, the pale ground seen through it (the picture of the ground at its smallest: its mean). */
const seaHere=()=>`vCrW=sin(vlW.x*.024+1.6*sin(vlW.z*.019-vlW.x*.008)+uVeilTime*.015);{float d=vSeaK.x,D=max(d,0.);vec3 k=smoothstep(vec3(5.,30.,225.),vec3(26.,120.,320.),vec3(D)),low=mix(mix(mix(uSf[21],uSf[2],k.x),uSf[1],k.y),uSf[0],k.z);vCrHue=low/max(max(low.g,low.b),.002);
 D*=1.-min(D*.025,1.)*(1.1*iS.b-.55-.14*vCrW);k=smoothstep(vec3(5.,30.,225.),vec3(26.,120.,320.),vec3(D));low=mix(mix(mix(uSf[21],uSf[2],k.x),uSf[1],k.y),uSf[0],k.z);low+=(uSf[21]-low)*(iS.b*iS.b*(.35-.35*k.z));
 if(d>10.&&cameraPosition.y<9.&&cameraPosition.y>VEIL_SEA){vec3 sfV=cameraPosition-vlW.xyz;float sfL=length(sfV),see=1.,deck=99.,pxS=0.,calm=uSf[12].x,R=min(iS.a,2.);sfV/=sfL;vec2 vWaterXZ=vlW.xz,sfW=vec2(0.),sfR=sfW,gx=vec2(9.),gy=gx;vec4 lc=vec4(.6);${seaWords('SURF_BASE','see=smoothstep(44.','/* deeper: more')}}}
 vCrLow=low;}`;
const seaVert=(normal:string,room:string,gone:readonly [number,number],here:string,flat='')=>`
{vec4 vlP=vec4(transformed,1.);
#ifdef USE_INSTANCING
 vlP=instanceMatrix*vlP;
#endif
 vec4 vlW=modelMatrix*vlP;vVeilY=vlW.y;vVeilW=vlW.xyz;
 vec2 iC=clamp(vlW.xz,uIsleBox.xy,uIsleBox.xy+uIsleBox.zw);vec4 iS=textureLod(uIsleTex,(iC-uIsleBox.xy)/uIsleBox.zw,0.);vSeaK.x=iS.r+length(vlW.xz-iC);${flat==='ring'?seaMatch()?.whale(seaHere())??seaHere():''}
 vSeaK.y=max(uClearWin.z*(1.-smoothstep(uClearWin.w*.7,uClearWin.w,distance(vlW.xz,uClearWin.xy)))*(1.-smoothstep(16.,26.,vSeaK.x)),uSwimClear*(1.-smoothstep(4.,9.5,distance(vlW.xz,uSwimXZ)))*(1.-smoothstep(7.,20.,vSeaK.x)));
 vSeaK.z=${here}*(1.-smoothstep(${gone[0].toFixed(1)},${gone[1].toFixed(1)},distance(vlW.xyz,cameraPosition)));
 ${flat[0]==='v'?`bool flat8=vCrS.x>7.5;if(flat8){vec3 at=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz,d=mat3(modelMatrix)*(mat3(instanceMatrix)*(position*(vCrS.x>8.5?vec3(1.):${flat})));vec2 L=uSf[11].xz*.75;float up=max(at.y-VEIL_SEA+min(.05+4.2*(1.-exp(-max(vSeaK.x,0.)/3.4)),3.),0.);
 vCrP=vec3(uSf[10].g*(1.-smoothstep(28.,70.,vSeaK.x))*smoothstep(.15,.8,up),0.,0.);vlW.xyz=vec3(at.x+d.x,at.y-up,at.z+d.z);vlW.xz-=L*up/sqrt(1.-dot(L,L));vVeilW=vlW.xyz;vVeilY=vlW.y;vCrN=vec3(0.,1.,0.);
 if(vCrS.x>8.5){vCrP=vec3(position.x*1.7,smoothstep(.02,.24,at.y+1.1-VEIL_SEA)*(1.-crK),position.z*1.7);vVeilY=VEIL_SEA;vlW.xyz=vVeilW=vec3(at.x+d.x,VEIL_SEA,at.z+d.z);}
 if((vCrS.x>8.5?vCrP.y:vCrP.x)<.02||cameraPosition.y<VEIL_SEA+.05)crGone=true;}`:''}${flat==='ring'?`bool flat9=aSkin.x>8.5;if(flat9){float h=VEIL_SEA-vlW.y,ht=max(normal.y,0.),q=clamp(h/max(ht,.01),0.,1.),k=1.;vec2 sd=normalize((mat3(modelMatrix)*vec3(0.,0.,1.)).xz);float ex=abs(aSkin.y)-1.;
 vCrS.y=k*smoothstep(.8,.05,h-normal.z);vCrS.w=k*uRun;float wide=min(aSkin.z,mix(1.4,9.,min(uRun*50.,1.)));${''/* the long lines behind it need the whole band, a slow whale does not */}vCrP=vec3(position.x-ex,k*smoothstep(.20,-.04,h-normal.z)*smoothstep(-1.3*ht-.25,-.8*ht,h),wide);
 vlW.xz+=sd*sign(aSkin.y)*(normal.x*pow(1.-pow(q,2./aSkin.w),.5*aSkin.w)+.02+wide)-vec2(sd.y,-sd.x)*ex;vlW.y=vVeilY=VEIL_SEA;vVeilW=vlW.xyz;}
 if(flat9&&(cameraPosition.y<VEIL_SEA+.05||VEIL_SEA-modelMatrix[3].y>2.7))gl_Position=vec4(2.,2.,2.,1.);else `:''}if((${flat==='ring'?'flat9||':flat[0]==='v'?'flat8||':''}vlW.y<VEIL_SEA)&&cameraPosition.y>VEIL_SEA+.005){
  float vlD=max(VEIL_SEA-vlW.y,0.);vlW.xyz+=normalize(${normal})*min(vlD*.10,${room})${flat[0]==='v'?'*(flat8?0.:1.)':''};
  vlW.xz+=vec2(sin(uVeilTime*.9+vlW.x*.55+vlW.y),cos(uVeilTime*.8+vlW.z*.5))*.04*min(vlD,2.);
  gl_Position=projectionMatrix*viewMatrix*vlW;
  vec3 vlS=cameraPosition+(vlW.xyz-cameraPosition)*((cameraPosition.y-VEIL_SEA)/(cameraPosition.y-min(vlW.y,VEIL_SEA)));${flat==='ring'?'vCrW=sin(vlS.x*.024+1.6*sin(vlS.z*.019-vlS.x*.008)+uVeilTime*.015);':''}${CREST}
  float vlNear=projectionMatrix[3][2]/(projectionMatrix[2][2]-1.)*1.05,vlV=-(viewMatrix*vec4(vlS,1.)).z;
  if(vlV<vlNear)vlS=cameraPosition+(vlS-cameraPosition)*(vlNear/max(vlV,1e-4));
  vec3 vlDir=normalize(cameraPosition-vlS);
  vec4 vlA=projectionMatrix*viewMatrix*vec4(vlS,1.),vlB=projectionMatrix*viewMatrix*vec4(vlS-vlDir,1.);
  float vlZ=vlA.z/vlA.w,vlSt=vlB.z/vlB.w-vlZ;
  ${flat==='ring'?CORE:''}gl_Position.z=(vlZ+vlSt*(min(vlD,SEA_DEPTH_SPAN)*SEA_DEPTH_STEP-SEA_DEPTH_NEAR${flat==='ring'?'-(flat9?.03:0.)+crPush':flat[0]==='v'?'-(vCrS.x>8.5?.03:0.)':''}))*gl_Position.w;}${''/* what stands out of the water comes toward the eye by the same 12 cm: the inside of the mouth, under the line, was drawn over the dry skin above it, a dark hole in the head */}
 else if(cameraPosition.y>VEIL_SEA+.005){vec4 q=projectionMatrix*viewMatrix*vec4(vlW.xyz+normalize(cameraPosition-vlW.xyz)*SEA_DEPTH_NEAR,1.);gl_Position.z=q.z/q.w*gl_Position.w;}${flat==='ring'?'\n if(uCore>.5&&(cameraPosition.y<VEIL_SEA+.005||distance(cameraPosition,modelMatrix[3].xyz)>160.))gl_Position=vec4(2.,2.,2.,1.);':''}}`;
/** The sea's surface where the eye's ray goes through it: the ocean's own waves (seaSurfText.ts SURF_BASE / SURF_OVER: the same pictures, places, clock and sums). Out: V, l, dw (metres under the line), inw, under;
 *  face, el, shade, gleam, fr, cap as there; o = how far aside (in points of the picture) the bent ray meets the animal. */
function surfaceOver(bend=1,whale=false):string{
 const m=SEA_SURF.m,back=(k:number)=>{const a=m!.SEA_LAYERS[k][1]*Math.PI/180,x=Math.sin(a).toFixed(5),z=Math.cos(a).toFixed(5);return `mat2(${z},-(${x}),${x},${z})`;};
 return `float under=step(cameraPosition.y,VEIL_SEA),dw=max(VEIL_SEA-vVeilY,0.),l=distance(vVeilW,cameraPosition),inw=smoothstep(0.,.22,dw),hC=max(cameraPosition.y-VEIL_SEA,.01),face=0.,el=1.,shade=0.,gleam=0.,fr=0.,cap=0.,px=0.,far=0.,sfH=0.;vec4 a=vec4(.5),b2=vec4(.5,.5,.4,0.),r1=vec4(.5);vec2 w2=vec2(0.),r=w2,rp=w2;bool wade=false;
vec3 V=(cameraPosition-vVeilW)/l;vec2 p=cameraPosition.xz+(vVeilW.xz-cameraPosition.xz)*hC/(hC+dw),pX=dFdx(p),pY=dFdy(p),o=vec2(0.);
${m?.SEA_LAYERS&&m.SEA_SURF_UNIFORMS.uSfSea?`${''/* dry skin needs none of it */}if(dw>0.){float t=uVeilTime;px=max(length(pX),length(pY));vec4 vSeaA;${m.swellVert()}
far=clamp(vSeaK.x*.009-2.07,0.,1.);float wp=${whale?'vCrW':'sin(p.x*.024+1.6*sin(p.y*.019-p.x*.008)+t*.015)'},keep=(.51+.49*smoothstep(-.75,.75,wp))*min(.72+.024*vSeaK.x,1.)*(.42+.58*far);
wade=px<.038&&vSeaK.x>10.&&cameraPosition.y<9.;${''/* low by the water the sea has ripples in place of its small layer and its whitecaps */}
a=texture2D(uSfSea,vSeaA.xy+vec2(.05+wp*.05,.03));{float q=wade?0.:clamp(1.3-px*.9,0.,1.)*clamp(vSeaK.x*.125-1.6,0.,1.);vec2 at=vSeaA.zw+vec2(.37+wp*.04,.045),aX=dFdx(at),aY=dFdy(at);if(q>0.)b2=mix(b2,textureGrad(uSfSea,at,aX,aY),q);}
r1=mix(r1,texture2D(uSfRip,.16*p+t*vec2(.055143,.07)),smoothstep(.12,.04,px));rp=r1.xy-.5;w2=(${back(0)}*(a.xy-.5)*${m.SEA_LAYERS[0][3]}+${back(1)}*(b2.xy-.5)*${m.SEA_LAYERS[1][3]})*keep;r=rp*(vSeaK.x>50.?wade?.47*clamp(1.6-px*42.,0.,1.):0.:.71)${''/* further out the sea keeps its small ripples to patches, but for those right by a low lens: they glittered all over the whale and not beside it */}*smoothstep(12.,5.,cameraPosition.y);
face=dot(w2+r*.6,V.xz);el=clamp(V.y-face*2.2,0.,1.);float fl=1.-el;shade=smoothstep(.02,-.14,face);sfH=((a.b-.42)*.85+(b2.b-.4)*.5)*keep;gleam=smoothstep(.06,.32,abs(dot(w2*.45+r,uSf[15].xy))+.5*face+.125*sfH);
fr=clamp((.03+.55*fl*fl*fl)*(uSf[22].x+uSf[22].y*gleam-.3*shade),0.,.5);cap=smoothstep(.34,.5+min(px*.3,.3),b2.a*smoothstep(.55,.82,a.b)*far);
vec2 q=-(w2*${(1.2*bend).toFixed(2)}+rp*${(.1*bend).toFixed(3)})*min(dw,3.);float d=pX.x*pY.y-pX.y*pY.x;o=clamp(vec2(q.x*pY.y-q.y*pY.x,q.y*pX.x-q.x*pX.y)/(abs(d)<1e-9?1e-9:d),-40.,40.)*(1.-under);}`:''}`;
}
/** Colour c of an animal's skin at normal n -> what is laid over the picture: light from above, the water's own loss, the surface over it. `edge` 0 .. 1 = its soft outline. */
const throughSea=(own=false,dots=false,wet='1.',/** how bright the skin stays under water at night */moon='.86',whale=false)=>`${whale?'vec3 low=vCrLow,hue=vCrHue':'vec3 kD=smoothstep(vec3(5.,30.,225.),vec3(26.,120.,320.),vec3(vSeaK.x)),low=mix(mix(mix(uSf[21],uSf[2],kD.x),uSf[1],kD.y),uSf[0],kD.z),hue=low/max(max(low.g,low.b),.002)'}${''/* before the first hour is set all is 0 */},c,Lw=normalize(mix(uSf[11],vec3(0.,1.,0.),.30+.35*inw)),sunL=uSf[6]*uSf[10].g,amb=uSf[3]*.18+uSf[4]*.36+uSf[5]*.30;
${''/* under water the light comes from the water all round, and what is left of the sun has lost its gold (gold on a grey back was olive) */}
amb=mix(amb,amb*.35+hue*(.19+.23*uSf[10].g),inw);sunL=mix(sunL,dot(sunL,vec3(.3,.55,.15))*vec3(1.,.96,1.10),(.55+.3*inw)*smoothstep(.75,.5,uSf[12].x));
{${own?'c=col;':'float w=smoothstep(-.35,1.,dot(n,Lw));c=mix(col,max(col,vec3(.30,.34,.42)),.55*smoothstep(.5,.75,uSf[12].x)*smoothstep(-.2,.8,n.y))'/* moonlight on a dark back: black on a black sea was not to be seen */+'*(amb*(.60+.40*n.y)+sunL*(.06+w*w))*(1.3+.6*uSf[12].x+.15*smoothstep(.5,.75,uSf[12].x));'}
${''/* a faint net of light on the back */}
if(dw>.05&&l<60.){vec2 q=(vVeilW.xz+.3*o*vec2(length(pX),length(pY)))*1.25+vVeilY*.5;float t=uVeilTime*.55;q+=.42*sin(q.yx*1.7+vec2(t,-t*.8));float a=abs(sin(q.x+t*.4)+sin(q.y*1.13-t*.5))*.5,b=1.-a;b*=b;b*=b;c+=col*sunL*b*b*1.3*skin*smoothstep(.1,.8,n.y)*exp(-dw*.32)*smoothstep(60.,30.,l);}}
${''/* a back is darker than the water round it by day; the whale shark's skin only between its dots: dimmed as a whole it was a net without a body from the air */}${own?'':`c*=mix(mix(${wet},${dots?'clamp(.1+2.2*dot(c,vec3(.3,.55,.15)),0.,.76)':'.64'},inw),mix(1.,${moon},inw),smoothstep(.5,.75,uSf[12].x));`}float path=dw/sqrt(1.-(1.-V.y*V.y)*.565)+l*.0035,T=exp(-path*${own?'.23-.45*inw':'.18'});c*=1.25/(1.+.8*max(c.r,max(c.g,c.b)));c*=exp(-path*vec3(.24,.03,.0))${own?'':'*mix(vec3(1.),hue,.42*(1.-exp(-dw*1.4)))'};${own?/* brown times blue is olive: the shell goes over to a grey of the water's own */'c=mix(c,dot(c,vec3(.3,.55,.15))*(.45+1.1*hue),.55*inw);':''}`;
/** A thin line of froth where the surface cuts a small animal. h = metres from the line along the skin. */
const lineOf=(w:number,k:number)=>`q=smoothstep(${w.toFixed(3)},0.,h+${(w/3).toFixed(3)}*sin(vVeilW.x*23.+vVeilW.z*19.+uVeilTime*3.))*smoothstep(45.,15.,l)*(1.-under)*${k.toFixed(2)};`;
const REEF_PAINT=`
if(part<.5){
 float x=S.y,g=S.z,line=(.40+.035*sin(x*4.+.6)+.012*sin(x*13.))*mix(1.,.36,smoothstep(.2,-1.6,x));line=mix(line,.27,smoothstep(.9,1.35,x));float belly=smoothstep(line-.018,line+.022,g);
 col=mix(${C('rsBack')},${C('rsFlank')},smoothstep(.02,.9,g/line));
 col=mix(col,${C('rsBelly')},belly);
 for(int i=0;i<5;i++){float at=.80-float(i)*.062;col=mix(col,${C('rsTip')},crLine(x+.03*cos(P.y*9.),at,.007)*smoothstep(-.13,-.09,P.y)*smoothstep(.11,.07,P.y)*step(.12,abs(P.z))*(.85-.5*smoothstep(.5,.75,uSf[12].x)));}
 ${''/* the mouth under the snout */}
 float my=1.17-3.6*P.z*P.z;col=mix(col,${C('rsTip')},crLine(x,my,.012)*step(P.y,-.03)*smoothstep(.17,.14,abs(P.z))*.8);
}else{
 float reach=S.y,tip=0.,edge=0.;if(P.y>.2&&P.x>-.5){tip=smoothstep(.36,.40,reach);edge=smoothstep(.29,.33,reach);}else if(P.x<-1.4){tip=max(smoothstep(P.y>0.?.74:.44,P.y>0.?.80:.5,reach),smoothstep(.90,.95,S.z)*step(P.y,.1));edge=0.;}else{tip=P.x>-.35?smoothstep(.62,.68,reach):smoothstep(.14,.18,reach);}
 col=mix(${C('rsBack')},${C('rsFlank')},S.z*.7);if(abs(P.z)>.1&&P.x>-.9)col=mix(${C('rsBelly')},col,smoothstep(-.1,.25,n.y));col=mix(col,${C('rsBelly')},edge*.85);col=mix(col,${C('rsTip')},tip);
}`;
/** The water between an animal and an eye that is under the surface itself. */
const waterRound=`float path=.12*l+dw*.25;vec3 sea=mix(uSf[1],uSf[16],clamp(.2+dw*.12+l*.003,0.,.85));c*=exp(-path*vec3(.30,.05,.035));c=mix(c,sea,min(1.-exp(-path*.25),.86));c=mix(c,sea,inw*smoothstep(.6,1.,1.-abs(dot(n,V)))*min(.12+dw*.12,.55));`;
/** What comes out: the surface's shade, mirror and gleam lie over the animal as over the sea beside it, foam hides it; where the sea is see-through (vSeaK.y) it stands solid in the water's own colour. */
const SEA_OUT=`c*=1.-.32*shade*inw;c=mix(c,mix(uSf[19],uSf[5],.5*el),fr*inw);c+=uSf[17]*(gleam*.26*inw);c=mix(c,uSf[13],(1.-exp(-l*uSf[12].y))*(.12+.65*(1.-el)));
float A=mix(1.,T*(1.-cap),inw);{float B=A+(1.-A)*vSeaK.y*.92;c=mix(low,c,A/max(B,.001));A=B;}A*=edge;`;
/** The sea beside a whale, whole, for the solid core (vec3 sea): its colour with the swell's light and dark and the look's own step for colours, then the sea's own words for all that lies on it (shade, mirror, the glints and the path of light, whitecaps, the air),
 *  with its own numbers close to a low lens: a taller swell that leans less, calmer ripples. */
const seaBeside=()=>`vec3 dV=dFdx(V);if(A<.996){${''/* a dry back hides it */}float lo=smoothstep(12.,5.,cameraPosition.y),near=smoothstep(.05,.012,px)*lo,q=(.42+.58*max(far,near))/(.42+.58*far);sfH*=q;vec4 diffuseColor=vec4(mix(vCrLow,uSf[1],near*.42)*(1.+clamp(sfH,-.24,.30)*vec3(1.2,.50,.25)),1.);
#include <color_fragment>
vec3 sfV=V,outgoingLight=diffuseColor.rgb;vec4 gSea=vec4(0.);vec2 vWaterXZ=p,sfW=w2*q,sfR=rp*(wade?.465*(vSeaK.x>50.?clamp(1.6-px*42.,0.,1.):1.):vSeaK.x>50.?0.:.71)*lo;float sfL=l*hC/(hC+dw),pxS=px,out0=far,see=0.,cap=b2.a*smoothstep(.55,.82,a.b)*far;if(px<.05)sfW*=min(1.,(.04+.008*sfL)/max(length(sfW),.001));
${seaWords('SURF_OVER','float swimFoam','if(deck<4.)').replace(/dFdx\(sfV\)/g,'dV')/* inside an `if` there is none */}${seaWords('SURF_OVER','c=mix(c,mix(uSf[18]','/* the mirror stands')}${seaWords('SURF_OVER','c=mix(c,uSf[13]','outgoingLight=c;')}sea=c;}}`;
/** The same water for animals with a material of their own (zoneLife.ts: turtles, fish, jellies), in place of seaVeil.ts's flat tint, which left one dull shape. Call after patchSeaVeil, in the material's own onBeforeCompile. */
export function waterFor(s:{uniforms:Record<string,T.IUniform>;vertexShader:string;fragmentShader:string}):void{
 const flat=seaVeilFragment(false);if(!s.fragmentShader.includes(flat))return;Object.assign(s.uniforms,{uVeilTime:WATER_UNIFORMS.uWaterTime,...seaUniforms()});
 s.vertexShader=s.vertexShader.replace(SEA_VEIL_VERTEX,()=>'\nvVeilN=normal;\n#ifdef USE_INSTANCING\nvVeilN=mat3(instanceMatrix)*vVeilN;\n#endif\nvVeilN=mat3(modelMatrix)*vVeilN;'+seaVert('vVeilN','0.'/* flat faces, each with its own normal: room pulled them apart (cracks in the jelly's bell) */,[120,155],'1.')).replace('#include <common>',()=>'#include <common>\n'+SEA_VERT_HEAD).replace('void main() {',crestHead);
 s.fragmentShader=s.fragmentShader.replace(flat,()=>'').replace('#include <common>',()=>'#include <common>\n'+SEA_LINKS).replace('#include <colorspace_fragment>',()=>`float seaA=1.;{${surfaceOver(.2)}
vec3 col=gl_FragColor.rgb,n=normalize(vVeilN);float skin=1.,edge=mix(1.,smoothstep(.0,.35,dot(n,V)),min(dw,1.)*(1.-under));
if(under>.5){vec3 c=col;${waterRound}gl_FragColor.rgb=c;}else{${throughSea(true)}
${''/* a turtle that comes up to breathe: its wet shell has the sky in it and, once the gold of day is gone, the colour of the hour (gold in the dark is olive); a line of froth where the sea cuts it */}
float dry=1.-inw,f=1.-max(dot(n,V),0.),h=abs(VEIL_SEA-vVeilY)/max(sqrt(max(1.-n.y*n.y,0.)),.2),q=0.;c=mix(c,dot(c,vec3(.3,.55,.15))*vec3(.86,.98,1.34),dry*(.25*smoothstep(.0,.5,uSf[12].x)+.5*smoothstep(.5,.75,uSf[12].x)));c=mix(c,mix(uSf[4],uSf[5],.4),dry*(.02+.2*f*f*f));
c+=uSf[6]*uSf[10].g*pow(max(dot(reflect(-V,n),normalize(uSf[11]+vec3(0.,.35,0.))),0.),60.)*.5*dry;
${SEA_OUT}${lineOf(.03,.5)}c=mix(c,uSf[7],q);gl_FragColor.rgb=c;seaA=max(A,q);}
seaA*=vSeaK.z;if(seaA<.02)discard;}
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*seaA,seaA);`);
}
const seaUniforms=()=>{const u=SEA_SURF.m!.SEA_SURF_UNIFORMS;return {uSf:u.uSf,uSfSea:u.uSfSea,uSfRip:u.uSfRip,uSeaFoam:SEA_SURF.m!.FROTH,uIsleTex:WATER_UNIFORMS.uIsleTex,uIsleBox:WATER_UNIFORMS.uIsleBox,...CLEAR_WIN_UNIFORMS,uSwimClear:SWIM_CLEAR_UNIFORMS.uSwimClear,uSwimXZ:SWIM_CLEAR_UNIFORMS.uSwimXZ,...SEA_SURF.m!.SWELL_SEEN,uSunGlitter:WATER_UNIFORMS.uSunGlitter,uSfBed:u.uSfBed,uSwPic:u.uSfSea,uSwIsle:WATER_UNIFORMS.uIsleTex,uSwIsleBox:WATER_UNIFORMS.uIsleBox,uSwDeck:u.uSfAt,...seaMatch()?.SEA_MATCH_UNIFORMS};};
/** The band on the water: torn froth by the skin, small ripples running out from it, two long lines behind one that swims fast. P = place along the body, how far it stands out, metres from the skin; S.y how near under the line, S.w speed. */
const RING_PAINT=`float d=max(vCrP.z,0.)/(1.+.028*l)${''/* wider from afar: a hand's breadth of foam is lost there */},x=vCrP.x,t=uCr.x,run=vCrS.w,tail=smoothstep(3.,-6.,x),back=2.2-x,life=vCrP.y*(.86*exp(-d*4.2)+.30*exp(-d*.9)*tail);if(run>.001){float v=abs(d-.2-.26*back);life+=run*(.75*smoothstep(.5+.05*back,.0,v)+.45*tail*smoothstep(1.3,.0,d))*smoothstep(0.,2.,back)*exp(-max(back-4.,0.)*.13);}life*=.72+.28*sin(x*1.9+2.*sin(x*.7-t*.4));
vec2 at=p*.55+vec2(.013,-.02)*t,aX=dFdx(at),aY=dFdy(at);float f=0.;vec3 F=vec3(0.);if(life>.02){F=textureGrad(uSeaFoam,at,aX,aY).rgb;f=smoothstep(1.-life,1.24-life,F.r*.94+.06*F.g+.12*smoothstep(12.,45.,l))*smoothstep(.02,.45,life);}
float g=min(run*50.,1.),w=sin(d*7.5-t*2.3+1.3*sin(x*.9+.4*t)),q=vCrS.y*exp(-d*1.15)*smoothstep(mix(1.4,3.3,g),mix(.8,2.,g),d)*(.55+.45*sin(x*1.3+t*.5));
vec3 c=mix(mix(uSf[0]*.55,mix(uSf[4],uSf[17],.5),step(0.,w)),mix(uSf[18],uSf[7],smoothstep(.10,.75,F.b)),f);float A=max(f*.78,w*w*q*.26)*vSeaK.z;gl_FragColor=A>=.012?linearToOutputTexel(vec4(c,A)):vec4(0.);`;
/** finWater: P = metres before (+) and behind the fin, how far it stands out (0 .. 1), metres aside. */
const FIN_PAINT=`float x=vCrP.x,z=abs(vCrP.z),back=max(-x,0.),t=uCr.x,d=length(vec2(max(abs(x)-.22,0.),z)),arm=.05+.25*back,out1=abs(z-arm),end=smoothstep(3.8,2.4,back)*smoothstep(.05,.45,back);vec4 F=texture2D(uSeaFoam,p*.9+vec2(.02,-.03)*t);
float life=vCrP.y*(.95*exp(-d*8.)+(1.2*smoothstep(.10+.06*back,0.,out1)*exp(-back*.38)+.6*exp(-z*7.-back*.7))*end);life*=.78+.22*sin(x*5.+2.*sin(x*2.3-t*1.3));
float f=smoothstep(1.-life,1.24-life,F.r*.94+.06*F.g)*smoothstep(.02,.4,life),w=sin((back+z*z*1.4)*13.+t*1.5),q=vCrP.y*end*exp(-back*.7)*smoothstep(arm+.12,arm-.12,z),l1=vCrP.y*end*exp(-back*.55)*smoothstep(.10+.05*back,0.,out1);
vec3 c=mix(mix(uSf[0]*.55,mix(uSf[4],uSf[17],.5),step(0.,w+l1*9.)),mix(uSf[18],uSf[7],smoothstep(.10,.75,F.b)),max(f,l1*.85));float A=max(f*.85,max(w*w*q*.26,l1*.46))*vSeaK.z;if(A<.012)discard;gl_FragColor=vec4(c,A);`;
/** A school's shadow on the ground: soft at its rim, softer the higher they swim. */
const shadePaint=(far:string)=>`${throughSea().replace('vec3 kD','vec3 col=vec3(0.),n=vec3(0.,1.,0.);float skin=0.;vec3 kD')}float A=vCrP.x*.52*smoothstep(.05,.45,V.y)*smoothstep(1.,.1,${far})*vSeaK.z;if(A<.012)discard;gl_FragColor=vec4(low*vec3(.10,.30,.42),A);`;
/** Marks, light, water, foam; the picture's own colours, after the tone mapping (as the sea's). */
const finish=(paint:string,lid:string,gloss:string,flat:string,many:boolean)=>`if(vCrS.x>7.5){${''/* what lies flat on the water (foam, ripples, a shadow) needs nothing of the surface's sums: the band round a whale is as wide as the whale */}float l=distance(vVeilW,cameraPosition),dw=max(VEIL_SEA-vVeilY,0.),inw=smoothstep(0.,.22,dw),part=vCrS.x;vec3 V=(cameraPosition-vVeilW)/l;vec2 p=vVeilW.xz,o=vec2(0.),pX=o,pY=o;vec4 S=vCrS;
${flat}}else{${surfaceOver(many?.4:1,!many)}
vec4 S=vCrS+dFdx(vCrS)*o.x+dFdy(vCrS)*o.y;vec3 P=vCrP+dFdx(vCrP)*o.x+dFdy(vCrP)*o.y,n=normalize(vCrN+dFdx(vCrN)*o.x+dFdy(vCrN)*o.y),col=vec3(.5);float part=vCrS.x,A=1.;
${paint}
if(part>1.5&&part<2.5)col=crEye(S.yz,${lid});
float skin=part<.5&&S.w>.3?0.:1.;vec3 c;
if(under>.5){vec3 L=normalize(mix(uSf[11],vec3(0.,1.,0.),.35+.4*inw));float w=dot(n,L)*.5+.5,lit=.42+.5*smoothstep(.12,.8,w)+.1*smoothstep(.72,.8,w);
c=col*mix(vec3(.72,.86,1.1)*lit,vec3(lit),smoothstep(.5,1.,lit))*1.12;c+=col*uSf[1]*.35*smoothstep(.3,-.8,n.y);c*=mix(uSf[10],vec3(1.),.12);${waterRound}}
else{
${''/* the outline: gone where the skin turns away, softer the deeper it lies; a fin's edges and tip thin out */}
float m=min(dw*${many?'.8':'.5'},1.),k=dot(n,V),k0=dot(normalize(vCrN),V),rim,edge=1.;${many?'':'if(uCore<.5)'/* the core ends before the outline grows soft */}{rim=k0*length(dFdx(V))*l/max(length(vec2(dFdx(k0),dFdy(k0)))*2.,1e-6);edge=mix(1.,max(smoothstep(.0,.12+.55*m,k)*smoothstep(0.,.12,k0),smoothstep(.0,${many?'.03+.12':'.05+.22'}*m,rim)*smoothstep(0.,.05,k0)),min(dw*4.,1.));
if(part>.5&&part<1.5||part>5.5){float r=min(S.z,1.-S.z);edge=mix(1.,smoothstep(.0,.10,k)*(.55+.45*smoothstep(-.02,.05+${many?'.12':'.2'}*m,r)),min(dw*4.,1.));}${many?'':'edge*=1.-smoothstep(.1,.3,k-k0)*smoothstep(.2,.1,l*max(length(dFdx(V)),length(dFdy(V)))/max(max(length(dFdx(vVeilW)),length(dFdy(vVeilW))),1e-6))*min(dw*4.,1.);'/* on a strip of skin seen nearly from its edge the bent ray landed half a metre up the back: a row of dark dots along the belly */}}
${''/* a fin on the back stands before the back, not before the sea: soft there it left a hole round itself */}if(part>.5&&part<1.5&&P.y>0.&&${paint===REEF_PAINT?'abs(P.z)<.06&&P.x>-1.4':paint===MANTA_PAINT?'abs(P.z)<.05':paint===SHARK_PAINT?'abs(P.z)<.2&&P.x>-4.5':'abs(P.z)<.2'})${paint===REEF_PAINT?'{if(P.y<.285-.16*max(-P.x,0.))discard;edge=1.;}'/* its foot inside the body showed through the back's soft edge */:'edge=1.;'}
${/* a manta's wing is one thin blade */paint===MANTA_PAINT?'if(part<.5)edge=mix(1.,smoothstep(-.02,.07,k)*(1.-.45*m*smoothstep(.10*m,.0,-.5*S.w*max(2.05-.9*S.z,.05)))*smoothstep(2.32,2.29-.12*m,S.z),min(dw*4.,1.));else if(P.x<-1.)edge*=mix(1.,smoothstep(-2.86,-1.9,P.x),min(dw*4.,1.));else if(part<1.5)edge=mix(1.,edge,.35);if(edge<.15)discard;':''}
${''/* a thin upright blade is lit through, not black against the back it stands on */}
if(part>.5&&part<1.5)n=normalize(n+vec3(0.,.8,0.));
${paint===MANTA_PAINT?/* from the air a wing that is bent up had no light on it at all: a flat black cut-out on the evening sea (the owner's picture, Dec 27 2026). Its slopes keep a third of what lies on its flat back */'{float y=max(n.y,0.);if(part<1.5)col+=vec3(.045,.078,.105)*vCrT*(under>.5?pow(y,40.):.34+.80*pow(y,9.))*smoothstep(.3,.9,vCrUp);}':''}vec3 cS;{${throughSea(false,paint===SHARK_PAINT,many?'1.':paint===SHARK_PAINT?'clamp(.14+2.*dot(c,vec3(.3,.55,.15)),0.,.8)':'.7',paint===REEF_PAINT?'1.35':'.86',!many)}${paint===MANTA_PAINT?'c=mix(c,dot(c,vec3(.3,.55,.15))*(.45+1.1*hue),(.15+.7*smoothstep(.0,.2,vCrT.r-vCrT.b))*inw);'/* a tan stingray in blue water was olive */:''}
${''/* wet skin over the line: the high sky in it (a back looks up: with the pale horizon it was a grey patch, and grey beside so much blue is seen as brown), the sun on it */}
float dry=1.-inw;if(dry>0.){float f=1.-max(k,0.),cool=min(abs(uSf[12].x-.5)*4.,1.);c=mix(c*mix(vec3(1.),vec3(.84,.98,1.16),dry*cool),mix(uSf[4],mix(uSf[5],uSf[3],f*f),.45),dry*(${many?'.04+.16':'.07+.6'}*f*f*f));${''/* the pink evening sky in a dark skin is seen as maroon beside so much blue */}c=mix(c,dot(c,vec3(.3,.55,.15))*vec3(.92,.98,1.22),.65*dry*(1.-cool));c+=mix(uSf[6],vec3(dot(uSf[6],vec3(.3,.55,.15))),(.5+.4*smoothstep(.5,.0,uSf[12].x))*smoothstep(.75,.5,uSf[12].x))*uSf[10].g*pow(max(dot(reflect(-V,n),normalize(uSf[11]+vec3(0.,.35,0.))),0.),80.)*(${gloss}*3.4)*dry*skin;}
${SEA_OUT}cS=c;gl_FragColor.a=A;}c=cS;A=gl_FragColor.a;}
${''/* froth where the surface cuts a back, a fin or the tip of a wing: as thick on a steep side as on a flat one; round a whale it is broken, and wider from afar (it was lost there: the whale lay on the water) */}{float s=sqrt(max(1.-n.y*n.y,0.)),h=abs(VEIL_SEA-vVeilY)/max(s,.2),q=0.;${many?lineOf(.09,.75):'float w=.16+.007*l;if(h<w&&under<.5)q=smoothstep(0.,.6,1.-h/w+1.1*textureLod(uSeaFoam,vVeilW.xz*.55+vec2(.013,-.02)*uVeilTime,log2(max(l*.16,1.))).r-.88)*smoothstep(150.,80.,l)*(.7+.08*smoothstep(15.,45.,l))*smoothstep(.04,.28,s)/* not over a flat head that is just coming up */;'}c=mix(c,uSf[7],q);A=max(A,q);}
A*=vSeaK.z;${many?'if(A<.02)discard;gl_FragColor=vec4(c,A);':''}${many?'}\n#include <colorspace_fragment>':`if(uCore>.5){vec3 sea=vec3(0.);${seaBeside()}gl_FragColor=vec4(mix(linearToOutputTexel(vec4(max(sea,0.),1.)).rgb,linearToOutputTexel(vec4(max(c,0.),1.)).rgb,A),1.);${''/* as the picture's own blending mixes the skin with the sea: in the screen's numbers, not in light. Below 0 (a mirror in the shade) there is no such number: the red went out, a turquoise back at sunset */}}
else gl_FragColor=A>=.02?linearToOutputTexel(vec4(c,A)):vec4(0.);}`}`;
/** For lib/under/life/giants.ts: the same movement and marks in the under-water world's own light. */
export const CREATURE_TEXT={head:VERT_HEAD,shark:SHARK_VERT,hump:HUMP_VERT,manta:MANTA_VERT,help:spotFn,sharkPaint:SHARK_PAINT,humpPaint:HUMP_PAINT,mantaPaint:MANTA_PAINT,lid:{shark:C('wsFlank'),hump:C('hbBack'),manta:C('mtTop')}} as const;
export type CreatureUniforms={uCr:{value:T.Vector4};uBeat:{value:T.Vector4};/** how strong a wake (0 .. 1) */uRun:{value:number}};
export type CreatureKind='whale-shark'|'humpback'|'manta'|'reef-shark';
/** One program per kind; the numbers of one animal (or of all mantas) in `u`. */
export function creatureMaterial(kind:CreatureKind,u:CreatureUniforms,/** a whale's three draws of its one program: CORE */part:'skin'|'core'|'ring'='skin'):T.MeshBasicMaterial{
 const m=seaBlend(new T.MeshBasicMaterial({side:T.FrontSide,toneMapped:false,fog:false,premultipliedAlpha:true})),manta=kind==='manta',shark=kind==='whale-shark',reef=kind==='reef-shark',many=manta||reef,extra=manta?'varying vec3 vCrT;varying float vCrUp;':shark||reef?'':'varying float vCrUnder;',deep=many?'':'varying vec3 vCrLow,vCrHue;varying float vCrW;';
 const own=many?'attribute float aPhase;':'',more=manta?'vCrUp=normal.y;':shark||reef?'':'vCrUnder=normal.y<0.?1.:0.;';
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u,{uCore:{value:part==='core'?1:0},uVeilTime:WATER_UNIFORMS.uWaterTime,...seaUniforms()});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform vec4 uCr,uBeat;uniform float uRun,uCore;uniform vec3 uSf[24];uniform sampler2D uSfBed;'+SEA_VEIL_VERTEX_HEAD+SEA_VERT_HEAD+(seaMatch()?.SEA_MATCH_HEAD??'')+VERT_HEAD+extra+deep+own).replace('#include <begin_vertex>','#include <begin_vertex>\n'+(manta?MANTA_VERT:reef?REEF_VERT:shark?SHARK_VERT:HUMP_VERT)+more).replace('#include <project_vertex>','#include <project_vertex>'+(manta?'\nfloat crSize=1.;\n#ifdef USE_INSTANCING\ncrSize=length(instanceMatrix[0].xyz);\n#endif\n':'')+seaVert('vCrN',manta?'.04*crSize*step(vCrS.x,.5)'/* bodies only: a tail or a fin made thicker was a stick with a cut end */:(reef?'.05':'.16')+'*step(vCrS.x,.5)',many?[150,205]:WHALE_HAZE,many?'1.':'uCr.y',many?SHADE[kind as 'manta']:'ring')+(many?'\nif(crGone)gl_Position=vec4(2.,2.,2.,1.);':'')).replace('void main() {',crestHead);
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nuniform vec4 uCr;uniform float uCore,uSunGlitter;${SEA_LINKS}uniform float uVeilTime;varying float vVeilY;varying vec3 vVeilW;varying vec4 vCrS;varying vec3 vCrP,vCrN;varying float vCrM;const float VEIL_SEA=-.43;${extra}${deep}\n${spotFn}${many?'':SEA_SURF.m!.SURF_FN.replace(/uWaterTime/g,'uVeilTime')/* what the sea's words call; one clock */}`).replace('#include <colorspace_fragment>',()=>finish(manta?MANTA_PAINT:reef?REEF_PAINT:shark?SHARK_PAINT:HUMP_PAINT,manta?`.05,${C('mtTop')}`:reef?`.034,${C('rsFlank')}`:shark?`.14,${C('wsFlank')}`:`.12,${C('hbBack')}`,many?'.06':shark?'.18':'.07',manta?shadePaint('abs(S.y)*1.05+abs(S.z)*.95'):reef?`if(part>8.5){${FIN_PAINT}}else{${shadePaint('length(vec2(S.y,S.z*(1.+.5*max(-S.y,0.))))')}}`:RING_PAINT,many));
 };
 m.customProgramCacheKey=()=>'sea-creature-3-'+kind;/* the core is mixed like the skin (its alpha is 1): on Apple's chips the blending is part of what is prepared, without it the core had to be prepared anew (70 to 80 ms) just when a whale has come close */if(part==='skin'&&!many)m.depthFunc=T.LessDepth;/* where the core stands (the very same depth) the skin is not drawn */if(part==='ring')m.depthWrite=false;return m;
}
/** first-draw: an animal with the humpback's program and no body, for the title: Town makes the humpback itself, and then its program came too late to be made ready while the island is built. */
export const humpbackProgram=()=>{const m=new T.Mesh(geometry(sink(),new T.Sphere()),creatureMaterial('humpback',creatureUniforms()));m.name='open-sea-humpback-program';return m;};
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
 ${''/* two breaths side by side at the root (a whale has two nostrils), one cloud above */}
 float w=.14+(.25+.26*l)*max(y,0.)+.34*sqrt(l)*smoothstep(0.,1.2,y),fork=.10+.16*y;vec2 p=vec2(q.x,y);
 float up=3.4*(1.-exp(-2.6*t));vec2 c=vec2(p.x*1.15,(p.y-up)*.95);float a=ns(c*1.9+vec2(0.,3.)),b=ns(c*4.3+a*1.3),d=ns(c*9.5+b*1.7);float n=a*.52+b*.31+d*.17;
 float x=(q.x+(a-.5)*.55*smoothstep(.2,2.,y))/w,core=exp(-x*x*1.5)*.62+.38*(exp(-pow((q.x-fork)/(w*.55),2.))+exp(-pow((q.x+fork)/(w*.55),2.)));
 float head=smoothstep(top+.15,top-1.05,y+(n-.5)*1.1),foot=smoothstep(-.12,.10,y)*smoothstep(-.7,1.1,y-(t-.55)*1.7);
 float k=core*head*foot,thin=mix(.08,.50,l*l*(3.-2.*l));float mist=smoothstep(thin,thin+.75,k+(n-.5)*.75)*mix(.80,.36,l)*(1.-smoothstep(.66,1.,l))*smoothstep(0.,.07,t);
 ${''/* light: the sun's side of the cloud, brighter against the sun, the sea's own shade below */}
 vec3 V=normalize(cameraPosition-vW),N=normalize(vR*clamp(x,-1.3,1.3)*.8+V*.55+vec3(0.,.45+(b-.5)*1.4,0.)),L=normalize(uSf[11]);
 float lit=smoothstep(-.35,.85,dot(N,L)),glow=pow(max(dot(-V,L),0.),6.);vec3 col=mix(mix(uSf[8],uSf[7],.45),uSf[7],lit)*(1.+.35*glow);
 ${''/* drops: thrown out of the crown, falling back */}
 float dr=0.;for(int i=0;i<9;i++){float s=float(i)+uBlow.y*7.,r=fract(s*.618),r2=fract(s*.367+.21),u=max(0.,t-.12-.2*r2);vec2 o=vec2((r-.5)*2.3*u,(3.9+2.2*r2)*u-3.6*u*u+.1);vec2 e=(q-o)*vec2(1.,.62);dr=max(dr,smoothstep(.034,.014,length(e))*step(.001,u)*step(.05,o.y));}
 float al=max(mist,dr*.75);if(al<.008)discard;gl_FragColor=vec4(mix(col,uSf[7]*1.05,dr),al);
#include <colorspace_fragment>
}`});
 const mesh=new T.Mesh(g,m);mesh.name='humpback-blow';mesh.renderOrder=3;mesh.visible=false;
 return {mesh,/** age of the breath (s), and the whale's clock */set(age:number,clock:number){uBlow.value.set(age,Math.round((clock-age)*2)%64/64);mesh.visible=age<BLOW.length;},dispose(){g.dispose();m.dispose();mesh.removeFromParent();}};
}
export const creatureUniforms=():CreatureUniforms=>({uCr:{value:new T.Vector4(0,1,0,0)},uBeat:{value:new T.Vector4(0,1,0,0)},uRun:{value:0}});

// ------------------------------------------------------------------ the whales' own behaviour
const models=new Map<string,Built&{sil:Silhouette}>();
/** One shape per kind for the whole game (uploaded again by itself if somebody let go of it). */
export function whaleModel(kind:'whale-shark'|'humpback'){
 let m=models.get(kind);if(!m){const hump=kind==='humpback',b=(hump?humpbackModel:whaleSharkModel)((p,sphere)=>build(p,sphere,(n,far)=>ring(n,hump?HB_BODY:WS_BODY,hump?[[-1.3,.74],[-1.85,1.02],[-2.35,1.12],[-2.52,1.09],[-2.8,.7]]:[[.25,.72],[-.3,1.32],[-.9,1.78],[-1.5,1.95],[-1.62,1.9]],far)));m={...b,sil:silhouetteOf(b.near,'top')/* the ring has no area of its own */};models.set(kind,m);}
 return m;
}
const ease=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** A whale goes into the haze between these distances (m from the camera). In it there is no solid core: further off than this and the whale's own half length it is not even sent to the chip. */
const WHALE_HAZE=[170,235] as const;
/** Melting distance (m from the camera): the near mesh is the far one from MELT.to on. */
export const MELT={from:48,to:70} as const;
/** The whales' day, in seconds of their own clock. Whale shark: comes up until back and fin are out, cruises there, sinks again.
 *  Humpback: cruises at the surface and blows three times, arches, shows its flukes, dives, and comes back. */
export const SHARK_DAY={length:44,rise:[4,11],sink:[19,26],back:-.16} as const;
export const HUMP_DAY={length:62,blows:[2.5,9.5,16.5],arch:[21.5,25.5],down:[23,29.5],slip:[30.5,36],level:[33,41],up:[44,55]} as const;
export type WhalePose={/** how deep the back lies under the water line (m) */depth:number;yaw:number;pitch:number;roll:number;/** true for one step: the flukes have just gone under, a blow has just begun */splash:boolean;blow:boolean};
export function whaleActor(kind:'whale-shark'|'humpback',seed:number,mesh:T.Mesh,mean:number,bob:number){
 const u=creatureUniforms(),material=creatureMaterial(kind,u),model=whaleModel(kind),hump=kind==='humpback',day=hump?HUMP_DAY.length:SHARK_DAY.length;
 const pose:WhalePose={depth:mean,yaw:0,pitch:0,roll:0,splash:false,blow:false};
 let t=(seed*.618%1)*day,clock=seed*7.3,age=99,first=true,wasUp=false,turn=0,depth=mean,seen=0,close=true;
 const ring=creatureMaterial(kind,u,'ring'),solid=creatureMaterial(kind,u,'core'),core=new T.Mesh(model.near,[solid]);core.name='swim-sea-core';/* prepared with the whale (warmTrim.ts), and not a name the swell looks for (seaSwell.ts quiet) */core.renderOrder=.38;/* before the sea (seaSwell.ts .39, ocean .4): the chip need not work out the sea behind it */core.matrixAutoUpdate=false;core.visible=false;core.raycast=()=>{};/* only a drawing: a tap is for the whale's own mesh */mesh.add(core);
 mesh.geometry=model.near;mesh.material=[material,ring];const mist=hump?blowMist():null;if(mist)mesh.add(mist.mesh);
 // the camera's distance is known when it is drawn: the melt follows it at once, the exchange a frame later (they look the same then)
 mesh.onBeforeRender=core.onBeforeRender=(_r,_s,camera)=>{const e=camera.matrixWorld.elements,m=mesh.matrixWorld.elements,d=Math.hypot(e[12]-m[12],e[13]-m[13],e[14]-m[14]),weak=effectiveTier()>1;close=d<WHALE_HAZE[0]+12;u.uCr.value.w=weak?1:clamp((d-MELT.from)/(MELT.to-MELT.from),0,1);const g=weak||d>MELT.to+1?model.far:model.near;if(mesh.geometry!==g)mesh.geometry=core.geometry=g;};
 return {pose,uniforms:u,material,model,
  /** Comes out of the haze and goes back into it in two and a half seconds (openSeaLife.ts lets only the nearest few show). false = nothing left to draw. */
  show(on:boolean,dt:number){seen=clamp(seen+(on?dt:-dt)/2.5,0,1);u.uCr.value.y=ease(0,1,seen);core.visible=seen>=1&&close;return seen>0||on;},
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
    const low=1-ease(19.5,22.5,t)*(1-ease(36,44,t));want+=.62*low;for(const b of D.blows){want-=.82*ease(b-1.6,b-.2,t)*(1-ease(b+.8,b+3,t));pitch+=.06*(ease(b-1.7,b-.6,t)-2*ease(b-.3,b+1.4,t)+ease(b+1.6,b+3.4,t));}
    want+=dn*1.95+sl*3.1-lv*2.2-up*2.85;pitch+=-.92*dn*(1-lv)+.2*ease(43,47,t)*(1-ease(50,55,t));arch=.105*ease(D.arch[0],D.arch[1],t)*(1-ease(27,31,t))-.045*ease(28,31,t)*(1-lv);strength*=1-.75*ease(25,28,t)*(1-lv);
    const high=t>27&&t<D.slip[1]-1.6;if(wasUp&&!high&&dt>0&&rise<.5)pose.splash=true;wasUp=high;}
   strength*=.82+.3*Math.sin(clock*.137+seed*2);
   if(!hump&&dt>0){const v=(want-depth)/dt;pitch=pose.pitch+(clamp(-v*.55,-.2,.2)*calm-pose.pitch)*(1-Math.exp(-dt*1.6));}
   depth=want;pose.depth=want;{const w=ease(.5,-.1,want)*clamp((speed*pace-1)/2.2,0,1);u.uRun.value+=(w-u.uRun.value)*(1-Math.exp(-dt*1.1));}pose.pitch=hump?pitch*calm:first?0:pitch;
   pose.roll=(clamp(-turn*1.5,-.3,.3)+.045*Math.sin(clock*.29+seed)+(hump?0:.05*Math.sin(u.uBeat.value.x)*strength))*calm;
   u.uBeat.value.y=strength*(1-.5*rise)*Math.min(1.5,.7+.3*pace);u.uBeat.value.z=clamp(turn/Math.max(speed,.3),-.05,.05)*calm;u.uBeat.value.w=arch*calm;first=false;return pose;},
  dispose(){material.dispose();ring.dispose();solid.dispose();mist?.dispose();}};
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
