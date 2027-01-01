/**
 * TREES AND BUSHES (TREES-1, Dec 29 2026; owner: "I like their trees, the bushes and how the vegetation moves", in our own drawing). One builder for every leaf mass of the comic island: the street and park trees, the
 * crafted trees of the kits, the orchard's lobes, bushes, tubs, beds and hedge tops. comicTrees.ts decides what stands where, how high and how wide, and what the game remembers of it (top, reach, lobes: unchanged); this
 * file only draws it.
 *
 * A leaf MASS = a closed, uneven body with round normals, light on top, deep and blue-green below, under leaf CLUMPS: low domes half a
 * metre wide with an uneven rim of tips and gaps, each light at its top and deeper round its edge. They make the billows, the leafy outline and the notches the sky shows through. Six bodies (`BODY`), pose, sizes and tones by seed. Leaves are the same size on a small bush and on a big tree.
 *
 * Two crowns on the same masses, like the palms': the plain one (bodies and a few leaves) beyond LAMP_LOD.near and always in the shadow pass, the fine one (`geometry.userData.near`) only from near. Each mass is one bough
 * (palmArt.ts Bough): it turns about the place where its limb goes in, a bush about its foot. In the walls' file (wallArt.ts), not in the game chunk; without that file, and while the ready-made island is loading (`tree.bare`),
 * the trees are the clusters of comicTrees.ts.
 */
import * as T from 'three';
import {spotHash,FOLIAGE_TYPE} from './broadleafTrees';
import type {Bough} from './palmArt';
type V=readonly number[];
/** Linear tones of a mass: light, middle, deep, deepest. */
export type Tones=readonly [V,V,V,V];
type Pal={top:string;mid:string;under:string};
/** place, normal, colour */
type Corner=number[];
/** A plant's leaves: corners, three a face, and which run of them moves as one. */
export type Leaves={c:Corner[];b:Bough[]};
export const tree={/** the ready-made island: nothing here is drawn, so nothing is built */bare:false};
const PI2=Math.PI*2,mix=(a:number,b:number,t:number)=>a+(b-a)*t,cl=(v:number)=>v<0?0:v>1?1:v;
/** The bodies: [shoulder height, shoulder radius, rim height, rim radius, belly height, how far the top leans, how much one side hangs, two humps]. Unit frame of a mass: 1 = its radius, its top at 1. The last: a fruit rig's ball. */
const BODY=[[.62,.70,.02,.98,-.40,.10,.10,0],[.68,.56,.06,.86,-.52,.06,.06,0],[.56,.84,.14,1.08,-.24,.12,.08,0],[.60,.68,-.04,1.00,-.42,.26,.26,0],[.60,.66,.0,.96,-.36,.05,.06,.18],[.52,.74,-.12,1.02,-.46,.16,.20,.08],[.55,.76,-.20,1.0,-.98,.03,.0,0]] as const;
export const BALL=6;
type MassOpt={/** sides of the body */n:number;/** the plain body: 4 n triangles, else 6 n */far?:boolean;/** how much of the unit radius the body fills */fill:number;/** leaf clumps on it */clumps:number;/** corners of a clump's rim (6) */tips?:number;/** a clump's radius in metres */leaf:number;body?:number;/** lighter or darker as a whole */up?:number;/** a bush: its sides run down past this height (unit frame), no belly */foot?:number;/** a flower's colour: the upper leaves are its blooms */bloom?:V};
/** One mass at `m` (unit frame -> the plant's own space, metres). */
export function mass(out:Corner[],m:T.Matrix4,t:Tones,seed:number,o:MassOpt){
 const h=(k:number)=>spotHash(seed*1.37+k*.61,seed*.71+3.1,k),[sh,sr,rh,rr,by,lean,hang,hump]=BODY[o.body??Math.floor(h(1)*6)],e=m.elements,n=o.n,a0=h(2)*PI2,L=h(3)*PI2,up=o.up??0,N=new T.Matrix3().getNormalMatrix(m).elements,foot=o.foot;
 const place=(p:V)=>[e[0]*p[0]+e[4]*p[1]+e[8]*p[2]+e[12],e[1]*p[0]+e[5]*p[1]+e[9]*p[2]+e[13],e[2]*p[0]+e[6]*p[1]+e[10]*p[2]+e[14]],unit=(x:number,y:number,z:number)=>{const l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l];},
  turn=(x:number,y:number,z:number)=>unit(N[0]*x+N[3]*y+N[6]*z,N[1]*x+N[4]*y+N[7]*z,N[2]*x+N[5]*y+N[8]*z),tone=(v:number)=>{const f=cl(v)*3,i=Math.min(2,Math.floor(f));return [0,1,2].map(q=>mix(t[3-i][q],t[2-i][q],f-i));},
  put=(p:V,q:V,c:V,k=1):Corner=>[p[0],p[1],p[2],q[0],q[1],q[2],c[0]*k,c[1]*k,c[2]*k];
 // the body's surface at a height y (1 = top) and an angle: how far out, and how the hanging side drops it
 const wide=(a:number)=>1+hump*Math.cos(2*(a-L))+.09*Math.sin(3*a+seed*7)+.05*Math.sin(5*a+seed*3),drop=(a:number)=>hang*Math.cos(a-L)+.05*Math.sin(2*a+seed*5);
 const at=(y:number,a:number)=>{const w=wide(a);let r:number;if(y>sh)r=sr*Math.sqrt(cl((1-y)/(1-sh)));else if(y>rh)r=mix(sr,rr,Math.pow((sh-y)/(sh-rh),.75));else r=foot===undefined?rr*Math.sqrt(cl((y-by)/(rh-by))):rr*(1-.12*cl((rh-y)/(rh-foot+.01)));const s=lean*Math.max(0,y);return [Math.cos(a)*r*w+Math.cos(L)*s,y-drop(a)*cl((1-y)*1.2),Math.sin(a)*r*w+Math.sin(L)*s];};
 // the body: a top, a ring of n, the rim (from near 2 n in and out, else n half a step round), a belly (on the ground: none, the rim lies on it). A corner also keeps its place in the unit frame, for the clumps
 const first=out.length;
 {const c=(y:number,a:number,k:number,v:number):Corner=>{const p=at(y,a);if(foot!==undefined&&y<foot)p[1]=y;const q=[p[0]*k,p[1],p[2]*k];return [...put(place(q),turn(p[0],(p[1]+.10)*1.15,p[2]),o.bloom&&v>.4?o.bloom.map(x=>x*.8):tone(v+up)),...q];},f=o.fill,R=o.far?n:2*n,top=c(1,0,f,.78),A:Corner[]=[],B:Corner[]=[],y2=foot===undefined?mix(rh,by,.08):foot-.02;
  for(let k=0;k<n;k++)A.push(c(mix(sh,rh,.10)+.10*(h(10+k)-.5),a0+(k+.35*(h(14+k)-.5))/n*PI2,f*(.96+.08*h(17+k)),.56+.16*(h(20+k)-.5)));
  for(let k=0;k<R;k++){const odd=o.far?h(110+k)>.5:k%2;B.push(c(foot===undefined?y2+(odd?.11:-.08)+.18*(h(30+k)-.5):y2/* on the ground: nothing is drawn under it */,a0+(k+(o.far?.5:0)+.35*(h(50+k)-.5))/R*PI2,f*(odd?o.far?.97:.90:1.06)*(.94+.12*h(70+k)),foot===undefined?odd?.20:.32:odd?.06:.16));}
  const p=[Math.cos(L)*.1,by,Math.sin(L)*.1],low:Corner=[...put(place(p),turn(0,-1,0),tone(.02+up*.5)),...p];
  for(let k=0;k<n;k++){const j=(k+1)%n;out.push(top,A[j],A[k]);if(o.far)out.push(A[k],A[j],B[k],A[j],B[j],B[k]);else{const x=B[2*k],y=B[2*k+1],z=B[(2*k+2)%R];out.push(A[k],y,x,A[k],A[j],y,A[j],z,y);}}if(foot===undefined)for(let k=0;k<R;k++)out.push(B[k],B[(k+1)%R],low);
 }
 if(!o.clumps)return;
 // where the body's own faces lie on the way from its middle through p (unit frame)
 const last=out.length,C0=[Math.cos(L)*lean*.3,rh*.5+.05,Math.sin(L)*lean*.3],inv=m.clone().invert().elements,skin=(p:V):V=>{const d=[p[0]-C0[0],p[1]-C0[1],p[2]-C0[2]];let far=0;
  for(let i=first;i<last;i+=3){const a=out[i],b=out[i+1],c=out[i+2],ux=b[9]-a[9],uy=b[10]-a[10],uz=b[11]-a[11],vx=c[9]-a[9],vy=c[10]-a[10],vz=c[11]-a[11],hx=d[1]*vz-d[2]*vy,hy=d[2]*vx-d[0]*vz,hz=d[0]*vy-d[1]*vx,det=ux*hx+uy*hy+uz*hz;if(Math.abs(det)<1e-9)continue;
   const sx=C0[0]-a[9],sy=C0[1]-a[10],sz=C0[2]-a[11],w=(sx*hx+sy*hy+sz*hz)/det;if(w<-1e-4||w>1.0001)continue;const qx=sy*uz-sz*uy,qy=sz*ux-sx*uz,qz=sx*uy-sy*ux,k=(d[0]*qx+d[1]*qy+d[2]*qz)/det;if(k<-1e-4||w+k>1.0001)continue;far=Math.max(far,(vx*qx+vy*qy+vz*qz)/det);}
  far||=.9;return place([C0[0]+d[0]*far,C0[1]+d[1]*far,C0[2]+d[2]*far]);},back=(p:V)=>[inv[0]*p[0]+inv[4]*p[1]+inv[8]*p[2]+inv[12],inv[1]*p[0]+inv[5]*p[1]+inv[9]*p[2]+inv[13],inv[2]*p[0]+inv[6]*p[1]+inv[10]*p[2]+inv[14]];
 // the clumps: on a spiral from the top down past the rim, each a low dome that lies on the faces, its long tips standing off where the body turns away: light at its top, deeper round its edge
 const S=o.clumps,floor=foot===undefined?by*.80:Math.max(foot+.12,rh-.55);
 for(let i=0;i<S;i++){const u=(i+.5)/S,y=mix(1,floor,Math.pow(u,.80))+(h(90+i)-.5)*.12,a=a0+i*2.39996+(h(130+i)-.5)*.6,q=at(y,a),nn=turn(q[0],(q[1]+.10)*1.05,q[2]),s=o.leaf*(.78+.48*h(210+i)),rise=h(150+i)>.7?.22*s:.05*s,P=skin(q).map((v,k)=>v+nn[k]*rise);
  // the way down along the surface, and across
  let d=[nn[0]*nn[1],nn[1]*nn[1]-1,nn[2]*nn[1]];const dl=Math.hypot(d[0],d[1],d[2]);d=dl<.15?[Math.cos(a),0,Math.sin(a)]:[d[0]/dl,d[1]/dl,d[2]/dl];const c=[nn[1]*d[2]-nn[2]*d[1],nn[2]*d[0]-nn[0]*d[2],nn[0]*d[1]-nn[1]*d[0]];
  const v=.62*cl((y+.42)/1.3)+.21+.30*(h(170+i)-.5)+up,bloom=o.bloom&&y>-.05,step=(w:number)=>bloom?o.bloom!.map(x=>x*(.72+.5*cl(w))):tone(Math.round(cl(w)*12)/12),k=o.tips??6,spin=h(290+i)*PI2;
  const top=put([0,1,2].map(q=>P[q]+nn[q]*.32*s),nn,step(v+.12)),rim:Corner[]=[],cA=step(v-.05),cB=step(v-.20);
  for(let j=0;j<k;j++){const long=j%2===0,an=spin-(j+.45*(h(330+i*7+j)-.5))/k*PI2,r=s*(long?1.04+.28*h(500+i*7+j):.74+.16*h(500+i*7+j)),ca=Math.cos(an),sa=Math.sin(an),g=[0,1,2].map(q=>d[q]*ca+c[q]*sa),under=long?cl(ca)*cl(.6-nn[1])/* a tip that hangs below its mass is a loose sliver from the side: shorter, closer in */:0,X=[0,1,2].map(q=>P[q]+g[q]*r*(1-.3*under)),Y=skin(back(X)),hug=long?.34+.4*under:.9,off=long?(.05+.07*ca)*s:-.03*s;
   rim.push(put([0,1,2].map(q=>mix(X[q],Y[q],hug)+nn[q]*off),unit(nn[0]*.8+g[0]*.6,nn[1]*.8+g[1]*.6,nn[2]*.8+g[2]*.6),long?cA:cB));}
  for(let j=0;j<k;j++)out.push(top,rim[j],rim[(j+1)%k]);}
}
/** What moves a crown moves its fine one and the places its masses turn about too (westPark.ts and stadium2/landscapeBuild.ts set theirs down after they are built). A clone leaves them alone: three.js shares userData. */
const follow=(g:T.BufferGeometry)=>{const own=g.applyMatrix4;g.applyMatrix4=function(this:T.BufferGeometry,m:T.Matrix4){own.call(this,m);const e=m.elements,u=this.userData;(u.near as T.BufferGeometry|undefined)?.applyMatrix4(m);
 if(u.boughs)u.boughs=(u.boughs as number[][]).map(([x,y,z,a,...rest])=>{const c=Math.cos(a),s=Math.sin(a);return [e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14],Math.atan2(e[2]*c+e[10]*s,e[0]*c+e[8]*s),...rest];});return this;} as typeof own;return g;};
/** Corners -> a leaf geometry with its own tones and round normals (wallArt.ts leafLight puts the light on) and its boughs. */
export function leafGeometry(f:Corner[],b?:Bough[],type=FOLIAGE_TYPE){const n=f.length,p=new Float32Array(n*3),q=new Float32Array(n*3),shade=new Float32Array(n*3);f.forEach((c,i)=>{for(let k=0;k<3;k++){p[i*3+k]=c[k];q[i*3+k]=c[k+3];shade[i*3+k]=c[k+6];}});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(q,3));(g as unknown as {type:string}).type=type;g.userData={leafShade:shade,...(b?{boughs:b}:{})};return follow(g);}
const lin=(()=>{const m=new Map<string,V>(),c=new T.Color();return (hex:string):V=>{let v=m.get(hex);if(!v){c.set(hex);m.set(hex,v=[c.r,c.g,c.b]);}return v;};})(),TONE=new Map<string,Tones>();
/** The four tones of a palette (comicTrees.ts TREE_PAL): its light one a little warmer, its deep ones cooler: leaves in the shade are blue-green, never black. */
export function tonesOf(p:Pal):Tones{const k=p.top+p.mid+p.under;let t=TONE.get(k);if(!t){const a=lin(p.top),b=lin(p.mid),c=lin(p.under),pink=a[0]>a[1];TONE.set(k,t=[pink?a:[a[0]*1.12,a[1]*1.05,a[2]*.82],b,c,pink?[c[0]*.78,c[1]*.7,c[2]*.86]:[c[0]*.60,c[1]*.74,c[2]*.92]]);}return t;}

/** The bodies a species' masses have. */
const BODIES:Record<string,readonly number[]>={shade:[0,3,5,4],tall:[1,4,0],blossom:[0,2,5],fruit:[0,2,3],street:[4,1,0,3]};
export type TreeSpec={/** each leaf mass: unit frame -> the tree's own space */lobes:readonly T.Matrix4[];pals:readonly Pal[];sp:string;/** the trunk's foot, bend and fork, and its radius at foot and fork */stem:readonly [V,V,V];foot:number;top:number;seed:number;low?:boolean;/** a kit's crafted tree: drawn alike from near and far */hero?:boolean;/** Summit Isle's: one crown for every distance, and the fruit hangs on these very leaves, so it is built with the ready-made island too */rig?:boolean};
/** One broadleaf tree: its trunk with its limbs, its plain crown and its fine one on the same masses. */
export function treePieces(o:TreeSpec):{plain:Leaves;fine:Leaves;bark:Corner[]}{const {lobes,stem:[a,b,c],seed,hero}=o,h=(k:number)=>spotHash(seed*2.13+k*.37,seed*.59+1.7,k),plain:Leaves={c:[],b:[]},fine:Leaves={c:[],b:[]},bark:Corner[]=[];
 const kinds=BODIES[o.sp],M=lobes.map(m=>{const e=m.elements;return {m,r:Math.hypot(e[0],e[1],e[2]),ry:Math.hypot(e[4],e[5],e[6]),x:e[12],y:e[13],z:e[14]};}),y0=Math.min(...M.map(q=>q.y)),y1=Math.max(...M.map(q=>q.y)),mx=M.reduce((s,q)=>s+q.x/M.length,0),mz=M.reduce((s,q)=>s+q.z/M.length,0),ends:V[]=[];
 M.forEach(({m,r,ry,x,y,z},k)=>{const body=kinds[Math.floor(h(80+k)*kinds.length)],hub:V=[mix(c[0],x,.72),Math.max(c[1],y-ry*.40),mix(c[2],z,.72)],az=Math.atan2(z-c[2],x-c[0]),t=tonesOf(o.pals[k]),s=seed*3.1+k*17.7,p0=plain.c.length,f0=fine.c.length,up=.20*((y-y0)/Math.max(.6,y1-y0)-.5);ends.push(hub);
  if(!hero)mass(plain.c,m,t,s,{n:5,far:true,fill:1.03,clumps:o.rig?2:0,tips:4,leaf:.62,body,up});
  if(!o.rig)mass(fine.c,m,t,s,{n:5,fill:.93,clumps:hero?6:8,leaf:.54,body,up});
  // small masses on the big ones' shoulders and rims break the crown's outline
  const n=o.low?0:hero?1:k<2?1:0,out=Math.hypot(x-mx,z-mz)>.25?Math.atan2(z-mz,x-mx):h(5+k)*PI2;
  for(let j=0;j<n;j++){const high=k%2===0,g=out+(h(10+k)-.5)*1.7,q=r*(.42+.14*h(30+k)),R=r*(high?.62:.96),w=new T.Matrix4().compose(new T.Vector3(x+Math.cos(g)*R,y+ry*(high?.52:.02),z+Math.sin(g)*R),new T.Quaternion().setFromEuler(new T.Euler(Math.sin(g)*.4,h(50+k)*PI2,-Math.cos(g)*.4)),new T.Vector3(q,q*.8,q));
   if(!hero&&!k)mass(plain.c,w,t,s+5,{n:3,far:true,fill:1.08,clumps:0,leaf:.4,up:up+(high?.12:0)});mass(fine.c,w,t,s+5,{n:4,far:true,fill:.95,clumps:hero?3:4,leaf:.40,up:up+(high?.12:0)});}
  if(!hero)plain.b.push([...hub,az,plain.c.length-p0,p0] as unknown as Bough);fine.b.push([...hub,az,fine.c.length-f0,f0] as unknown as Bough);});
 // the trunk: a star of roots, a bend, the fork; it runs on as the first mass's leader, the other limbs leave it a little lower
 const N=5/* sides: a tree with four masses stays at the 151 triangles of the tree before */,wood=(k:number)=>[k,k*1.06,k*1.38]/* cooler than the paint, which the low sun turns orange */,r0=o.foot,r1=o.top,ring=(p:V,r:number,k:number,star=0):Corner[]=>Array.from({length:N},(_,i)=>{const g=i/N*PI2+seed,cs=Math.cos(g),sn=Math.sin(g),w=r*(1+star*(i%2?-1:i===4?.2:1));return [p[0]+cs*w,p[1],p[2]+sn*w,cs,star*1.4,sn,...wood(k)];}),band=(A:Corner[],B:Corner[])=>{for(let i=0;i<N;i++){const j=(i+1)%N;bark.push(A[i],B[i],B[j],A[i],B[j],A[j]);}};
 const limb=(p:V,q:V,ra:number,rb:number,k0:number,k1:number)=>{const D=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],l=Math.hypot(D[0],D[1],D[2])||1,s=Math.hypot(D[0],D[2])||1,u=[-D[2]/s,0,D[0]/s],w=[(D[1]*u[2])/l,(D[2]*u[0]-D[0]*u[2])/l,(-D[1]*u[0])/l],R=(o0:V,r:number,k:number)=>[0,1,2].map((i):Corner=>{const g=i*2.0944+seed,x=[0,1,2].map(v=>u[v]*Math.cos(g)+w[v]*Math.sin(g));return [o0[0]+x[0]*r,o0[1]+x[1]*r,o0[2]+x[2]*r,x[0],x[1],x[2],...wood(k)];}),A=R(p,ra,k0),B=R(q,rb,k1);for(let i=0;i<3;i++){const j=(i+1)%3;bark.push(A[i],B[j],B[i],A[i],A[j],B[j]);}};
 const top=ring(c,r1,.98),lead=(e:V,k:number)=>{const q:Corner=[mix(c[0],e[0],1.1),e[1]+.35,mix(c[2],e[2],1.1),0,1,0,...wood(k)];for(let i=0;i<N;i++)bark.push(top[i],q,top[(i+1)%N]);};
 if(o.low){const f=ring([a[0],a[1]-.06,a[2]],r0*1.3,.66,.2);band(f,top);}
 else{const f=ring([a[0],a[1]-.06,a[2]],r0*1.25,.62,.16),kn=ring([mix(a[0],b[0],.22),mix(a[1],b[1],.26),mix(a[2],b[2],.22)],r0,.84),bend=ring(b,(r0+r1)*.5,.92);band(f,kn);band(kn,bend);band(bend,top);}
 const order=ends.map((e,k)=>({e,s:Math.hypot(e[0]-c[0],e[2]-c[2])})).sort((p,q)=>p.s-q.s);if(order[0]&&!o.low)lead(order[0].e,.7);if(!o.low)order.slice(1,hero?4:3).forEach(({e},k)=>{const d=.34+.16*k,p=[mix(c[0],b[0],d),mix(c[1],b[1],d),mix(c[2],b[2],d)];limb(p,[mix(c[0],e[0],1.05),e[1]+.12,mix(c[2],e[2],1.05)],r1*.80,r1*.34,.86-.05*k,.64);});
 return {plain,fine,bark};}

type Mound={at:V;r:V;yaw:number};
/** A bush's mounds: `lobes` = [place, radii, yaw] in the bush's own space, `foot` the ground's height there (none: closed underneath, a clipped ball on a stem). It turns about its foot, each mound in its own time. */
function mounds(lobes:readonly Mound[],p:Pal,seed:number,foot:number|undefined,near:boolean,bloom?:V,bed=false/* a small thing that stands in hundreds: fewer clumps */):Leaves{const out:Leaves={c:[],b:[]},t=tonesOf(p);
 lobes.forEach(({at,r,yaw},k)=>{const n0=out.c.length,size=(r[0]+r[2])/2,s=seed*2.3+k*11.9,f=foot===undefined?undefined:Math.min(-.12,(foot-at[1])/r[1]),m=new T.Matrix4().compose(new T.Vector3(at[0],at[1],at[2]),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw),new T.Vector3(r[0],r[1],r[2])),leaf=Math.min(.44,.10+.36*size),big=cl((size-.35)/.5);
  mass(out.c,m,t,s,near?{n:big>.4?5:4,far:big<.7,fill:.94,clumps:Math.round((bed?.6+3.4*size:2+6*size)+10*Math.max(0,size-1)),leaf,foot:f,up:.06,bloom}:{n:4,far:true,fill:1.03,clumps:bloom?2:bed?1:0,tips:4,leaf,foot:f,up:.06,bloom});
  out.b.push([at[0],Math.max(foot??at[1]-r[1]*.8,at[1]-3.5),at[2],s*2.4%PI2,out.c.length-n0,n0] as unknown as Bough);});return out;}
/** What a plant shows from far and in the shadows, with its fine crown for world.ts batchObject to put beside it. */
const crown=(far:Leaves,near?:Leaves)=>{const g=leafGeometry(far.c,far.b);if(near)g.userData.near=leafGeometry(near.c,near.b);return g;};
let BARE:T.BufferGeometry|undefined;/** the ready-made island: the piece is counted, never drawn */const bare=<G extends T.BufferGeometry>(g:G)=>{g.userData.near=BARE??=leafGeometry([[0,0,0,0,1,0,0,0,0],[0,0,0,0,1,0,0,0,0],[0,0,0,0,1,0,0,0,0]]);return g;};
/** The drawing in place of comicTrees.ts' clusters (`old`: what the game measures stays theirs). */
export function drawTree(old:{leaves:T.BufferGeometry;bark:T.BufferGeometry;shade:Float32Array;triangles:number},o:TreeSpec){if(tree.bare&&!o.rig){bare(old.leaves);return;}const S=treePieces(o);old.leaves.computeBoundingBox();const low=old.leaves.boundingBox!.min.y;for(const l of [S.plain.c,S.fine.c])for(const c of l)if(c[1]<low)c[1]=low/* leaves hang no lower than those the game measures */;old.leaves=crown(S.plain,o.rig?undefined:S.fine);old.leaves.computeBoundingBox();old.shade=old.leaves.userData.leafShade;old.bark=leafGeometry(S.bark,undefined,'TreeBark');old.triangles=(S.plain.c.length+S.bark.length)/3;}
export function drawBush(old:{leaves:T.BufferGeometry;shade:Float32Array;triangles:number},lobes:readonly Mound[],p:Pal,seed:number,foot?:number){if(tree.bare){bare(old.leaves);return;}const f=mounds(lobes,p,seed,foot,false);old.leaves=crown(f,mounds(lobes,p,seed,foot,true));old.shade=old.leaves.userData.leafShade;old.triangles=f.c.length/3;}
/** A shrub in a tub, a clump in a bed (or inside a kit: then it is this one from near too). */
export function drawClump(old:T.BufferGeometry,r:V,seed:number,foot:number,p:Pal,flower?:string){if(tree.bare)return bare(old);const L=[{at:[0,0,0],r:r.map(v=>v*1.06),yaw:seed*2.7%PI2}],b=flower?lin(flower):undefined;return crown(mounds(L,p,seed,foot,false,b,true),mounds(L,p,seed,foot,true,b,true));}
/** An orchard lobe: a whole leafy ball, the one the fruit rig hangs its fruit on. */
export function drawLobe(old:T.BufferGeometry,r:number,seed:number,sides:number,p:Pal){if(tree.bare)return bare(old);const m=new T.Matrix4().makeScale(r*1.04,r*1.04,r*1.04),make=(near:boolean):Leaves=>{const c:Corner[]=[];mass(c,m,tonesOf(p),seed*3.7+1,near?{n:5,fill:.94,clumps:Math.round(5+4*r),leaf:.48,body:BALL}:{n:sides,far:true,fill:1,clumps:0,leaf:.4,body:BALL});return {c,b:[[0,-r*.8,0,seed*2.4%PI2,c.length,0] as unknown as Bough]};};return crown(make(false),make(true));}
/** A hedge-top swell (unit radius, its lower half sunk in the hedge): a six-toothed cap of its own size, a few leaves on it from near. */
export function drawSwell(old:T.BufferGeometry,seed:number,p:Pal){if(tree.bare)return bare(old);const h=(k:number)=>spotHash(seed*1.37,seed*.71+3.1,k),t=tonesOf(p),k0=.80+.42*h(21),hi=.72+.62*h(22),c:Corner[]=[],R:V[]=[];
 for(let k=0;k<6;k++){const a=k*1.0472+.5*(h(k+30)-.5),r=(k%2?.86:1.10)*(.90+.2*h(k))*k0;R.push([Math.cos(a)*r,k%2?.10:-.05,-Math.sin(a)*r]);}
 const C=(q:V,ny:number,v:V):Corner=>{const l=Math.hypot(q[0],ny,q[2])||1;return [q[0],q[1],q[2],q[0]/l,ny/l,q[2]/l,...v];},top=C([.25*(h(23)-.5),hi,.25*(h(24)-.5)],1.2,t[0]);for(let k=0;k<6;k++)c.push(C(R[k],.7,t[k%2?1:2]),C(R[(k+1)%6],.7,t[k%2?2:1]),top);
 const near:Leaves={c:[],b:[]};mass(near.c,new T.Matrix4().makeScale(k0,hi,k0),t,seed,{n:4,far:true,fill:.94,clumps:3,leaf:.5,body:2,foot:-.1,up:.12});return crown({c,b:[]},near);}
/** A kit's crafted tree: one geometry from near and far, its bark (no bough) after its leaves. */
export function drawHero(o:TreeSpec,wood:V){const S=treePieces({...o,hero:true}),n=S.fine.c.length;for(const c of S.bark)S.fine.c.push([...c.slice(0,6),c[6]*wood[0],c[7]*wood[1],c[8]*wood[2]]);const g=leafGeometry(S.fine.c,S.fine.b);return {geometry:g,tint:g.userData.leafShade as Float32Array,leaves:n/3};}
/** A banana's or papaya's leaf (summitOrchard.ts), in place of a flat box and with as many faces (12): folded along its rib, bent over beyond its middle, seen from both sides. Its origin is the stem's top, it runs along x and rises by `rise`.
 *  Marked as a palm's leaflet is: the rib's light line down its middle, its halves catch the light differently; it swings about the stem's top. */
export function drawPaddle(len:number,wide:number,rise:number):T.BufferGeometry{const up=rise+.22,down=rise-.55,x1=Math.cos(up)*len*.52,y1=Math.sin(up)*len*.52,x2=x1+Math.cos(down)*len*.46,y2=y1+Math.sin(down)*len*.46,P:number[]=[],N:number[]=[],U:number[]=[],S:number[]=[];
 const c=(x:number,y:number,z:number,e:number,mark:number,shade:number)=>[x,y,z,-Math.sin(e),Math.cos(e),mark*.42,mark,shade],M0=c(0,0,0,up,0,.8),M1=c(x1,y1,0,rise-.15,0,1.1),T1=c(x2,y2,0,down,0,1.16);
 for(const s of [-1,1]){const E1=c(x1*.42,y1*.42+wide*.10,s*wide*.46,up,s,.92),E2=c(mix(x1,x2,.42),mix(y1,y2,.42)+wide*.02,s*wide*.5,down,s,1);for(const t of [[M0,E1,M1],[E1,E2,M1],[M1,E2,T1]])for(const q of [t,[t[0],t[2],t[1]]])for(const v of s>0?q:[q[0],q[2],q[1]]){const l=Math.hypot(v[3],v[4],v[5]);P.push(v[0],v[1],v[2]);N.push(v[3]/l,v[4]/l,v[5]/l);U.push(0,v[6]);S.push(v[7]*(v===T1?1.08:1),v[7],v[7]*.94);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));(g as unknown as {type:string}).type='PalmFrondPlane';g.userData={leafShade:new Float32Array(S),boughs:[[0,0,0,0,P.length/3,0]]};return follow(g);}
/** world.ts batchObject: a plant's fine crown rides on its plain one, a piece of its own beside it, drawn from near in its place (lampPost.ts LAMP_LOD). Its lamp stands on a 9 m grid: trees side by side share one. */
export function fineCrown(o:T.Mesh,at:T.Vector3):T.Mesh|undefined{const g=o.geometry.userData,u=o.userData;if(g.boughs||g.near)u.once||=1/* stored once; `true` is the mark of the lawns' own trees (world.ts lawnLife) */;if(!g.near)return;if(!o.castShadow)return;/* the smallest beds cast nothing and share the draw of what does: a far version there would come first, where it casts, or need a draw of its own. The plain one from near too */const lamp=[Math.round(at.x/9)*9,at.y+2,Math.round(at.z/9)*9],f=new T.Mesh(g.near as T.BufferGeometry,o.material);
 f.position.copy(o.position);f.quaternion.copy(o.quaternion);f.scale.copy(o.scale);f.parent=o.parent;f.castShadow=o.castShadow;f.receiveShadow=o.receiveShadow;f.userData={...u,lampNear:lamp};u.lampFar=lamp;return f;}
