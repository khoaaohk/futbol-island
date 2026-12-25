/**
 * A coral has two models, a full one near you and a simple one further off (kit.ts). So that nobody sees them take turns, the full one
 * can lie down on the simple one: every corner knows its place there, with the light, the paint and the pattern the simple model has at
 * that place. Where the two change over (field.ts) they are the same picture; from there on the full one takes its own shape, little by little, as
 * you swim up to it. No second drawing, no see-through dots: a few numbers per corner, worked out once while the sea is made.
 *   aQ = place on the simple model / 2 | when it moves (0 with the body, .5 a part that only the full model has; the simple model itself has no aQ: it reads 1)
 *   aT = way it faces there | shade      aK = paint there | light tip      aU = pattern there
 */
import * as T from 'three';
import type {Shape,V3} from './shapes';
/** The nearest point to p on the triangle a b c: where, as shares of the three corners (Ericson, Real-Time Collision Detection 5.1.5). */
const W=new Float64Array(3);
function near(p:ArrayLike<number>,o:number,P:ArrayLike<number>,a:number,b:number,c:number):number{
 const ax=P[a],ay=P[a+1],az=P[a+2],ux=P[b]-ax,uy=P[b+1]-ay,uz=P[b+2]-az,vx=P[c]-ax,vy=P[c+1]-ay,vz=P[c+2]-az,x=p[o]-ax,y=p[o+1]-ay,z=p[o+2]-az;
 const d1=ux*x+uy*y+uz*z,d2=vx*x+vy*y+vz*z,uu=ux*ux+uy*uy+uz*uz,uv=ux*vx+uy*vy+uz*vz,vv=vx*vx+vy*vy+vz*vz;let s=0,t=0;
 const d3=d1-uu,d4=d2-uv,d5=d1-uv,d6=d2-vv,va=d3*d6-d5*d4,vb=d5*d2-d1*d6,vc=d1*d4-d3*d2;
 if(d1<=0&&d2<=0){/* corner a */}else if(d3>=0&&d4<=d3)s=1;else if(vc<=0&&d1>=0&&d3<=0)s=d1/(d1-d3||1);else if(d6>=0&&d5<=d6)t=1;else if(vb<=0&&d2>=0&&d6<=0)t=d2/(d2-d6||1);
 else if(va<=0&&d4-d3>=0&&d5-d6>=0){t=(d4-d3)/(d4-d3+d5-d6||1);s=1-t;}else{const k=1/(va+vb+vc||1);s=vb*k;t=vc*k;}
 W[0]=1-s-t;W[1]=s;W[2]=t;const X=x-ux*s-vx*t,Y=y-uy*s-vy*t,Z=z-uz*s-vz*t;return X*X+Y*Y+Z*Z;}
/** Facing the other way counts as this far off (m, squared): the top of a plate does not land on its underside. */
const TURN=.012;
/** `fit` = how much wider, higher, lighter the simple model is drawn (field.ts FIT); `g`, `h` = both with their corners and light, the simple one already fitted. */
export function* lieDown(full:Shape,g:T.BufferGeometry,simple:Shape,h:T.BufferGeometry,fit:readonly [number,number,number]):Generator<void,void>{
 const n=full.n,m=simple.n,I=simple.idx,t=I.length/3,fn=g.getAttribute('normal').array as Int8Array,sn=h.getAttribute('normal').array as Int8Array,sp=h.getAttribute('position').array as Float32Array,sc=h.getAttribute('color').array as Uint8Array,fc=g.getAttribute('color').array as Uint8Array;
 // both in the simple model's own size before it was fitted: the same finger, the same rim
 const P=new Float32Array(m*3);for(let i=0;i<m*3;i++)P[i]=sp[i]/fit[i%3===1?1:0];
 const ball=new Float32Array(t*4);for(let k=0;k<t;k++){const a=I[k*3]*3,b=I[k*3+1]*3,c=I[k*3+2]*3;for(let j=0;j<3;j++)ball[k*4+j]=(P[a+j]+P[b+j]+P[c+j])/3;for(const q of [a,b,c])ball[k*4+3]=Math.max(ball[k*4+3],Math.hypot(P[q]-ball[k*4],P[q+1]-ball[k*4+1],P[q+2]-ball[k*4+2]));}
 const Q=new Int16Array(n*4),N=new Int8Array(n*4),K=new Uint8Array(n*4),U=new Float32Array(n*2),at=new Float32Array(n*3),w=new Float64Array(3),grown=new Uint8Array(n);
 const put=(i:number,a:number,b:number,c:number,wa:number,wb:number,wc:number)=>{for(let j=0;j<3;j++){const v=P[a*3+j]*wa+P[b*3+j]*wb+P[c*3+j]*wc;at[i*3+j]=v;Q[i*4+j]=Math.round(v*fit[j===1?1:0]*.5*32767);}
  let x=sn[a*4]*wa+sn[b*4]*wb+sn[c*4]*wc,y=sn[a*4+1]*wa+sn[b*4+1]*wb+sn[c*4+1]*wc,z=sn[a*4+2]*wa+sn[b*4+2]*wb+sn[c*4+2]*wc;const l=Math.hypot(x,y,z)||1;N[i*4]=Math.round(x/l*127);N[i*4+1]=Math.round(y/l*127);N[i*4+2]=Math.round(z/l*127);
  const mix=(v:number[],s:number,o:number)=>v[a*s+o]*wa+v[b*s+o]*wb+v[c*s+o]*wc;N[i*4+3]=Math.round(Math.max(0,Math.min(1,mix(simple.m,4,2)))*127);K[i*4+3]=Math.round(Math.max(0,Math.min(1,mix(simple.m,4,1)))*255);for(let j=0;j<3;j++)K[i*4+j]=Math.round(sc[a*3+j]*wa+sc[b*3+j]*wb+sc[c*3+j]*wc);
  /* a pattern that goes once round has a seam: a corner beside it keeps its own */for(let j=0;j<2;j++){const v=mix(simple.p,3,j),own=full.p[i*3+j];U[i*2+j]=Math.abs(v-own)>.5?own:v;}};
 const seek=(p:ArrayLike<number>,o:number,slot:number,i:number):number=>{let best=1e9,tri=0;const x=p[o],y=p[o+1],z=p[o+2],nx=i<0?0:fn[i*4]/127,ny=i<0?0:fn[i*4+1]/127,nz=i<0?0:fn[i*4+2]/127;
  for(let k=0;k<t;k++){const a=I[k*3],b=I[k*3+1],c=I[k*3+2];if(slot>=0&&Math.abs(simple.m[a*4]-slot)>.2)continue;const dx=x-ball[k*4],dy=y-ball[k*4+1],dz=z-ball[k*4+2],r=ball[k*4+3],d0=Math.sqrt(dx*dx+dy*dy+dz*dz)-r;if(d0>0&&d0*d0>=best)continue;
   let d=near(p,o,P,a*3,b*3,c*3);if(d>=best)continue;if(i>=0)d+=TURN*(1-(nx*(sn[a*4]*W[0]+sn[b*4]*W[1]+sn[c*4]*W[2])+ny*(sn[a*4+1]*W[0]+sn[b*4+1]*W[1]+sn[c*4+1]*W[2])+nz*(sn[a*4+2]*W[0]+sn[b*4+2]*W[1]+sn[c*4+2]*W[2]))/127);
   if(d<best){best=d;tri=k;w[0]=W[0];w[1]=W[1];w[2]=W[2];}}return best>=1e9?-1:tri;};
 const same=new Map<string,number[]>();let last='',root=0;
 for(let i=0;i<n;i++){if(i%48===47)yield;const slot=full.m[i*4];
  if(Number.isFinite(full.from[i*3])){/* it grows out of the simple model where its foot is nearest */const key=full.from[i*3]+','+full.from[i*3+1]+','+full.from[i*3+2];if(key!==last){last=key;root=i;const k=seek(full.from,i*3,-1,-1);put(i,I[k*3],I[k*3+1],I[k*3+2],w[0],w[1],w[2]);}else for(let j=0;j<3;j++){at[i*3+j]=at[root*3+j];Q[i*4+j]=Q[root*4+j];}
   Q[i*4+3]=16384;grown[i]=1;for(let j=0;j<3;j++){N[i*4+j]=fn[i*4+j];K[i*4+j]=fc[i*3+j];}N[i*4+3]=Math.round(Math.max(0,Math.min(1,full.m[i*4+2]))*127);K[i*4+3]=Math.round(Math.max(0,Math.min(1,full.m[i*4+1]))*255);U[i*2]=full.p[i*3];U[i*2+1]=full.p[i*3+1];continue;}
  let k=seek(full.pos,i*3,slot,i);if(k<0)k=seek(full.pos,i*3,-1,i);put(i,I[k*3],I[k*3+1],I[k*3+2],w[0],w[1],w[2]);const key=Math.round(full.pos[i*3]*2000)+','+Math.round(full.pos[i*3+1]*2000)+','+Math.round(full.pos[i*3+2]*2000),l=same.get(key);/* a sharp corner: each side keeps its own light, but they do not part */if(l){for(let j=0;j<3;j++){at[i*3+j]=at[l[0]*3+j];Q[i*4+j]=Q[l[0]*4+j];}l.push(i);}else same.set(key,[i]);}
 yield;// and every corner of the simple model is reached by one of the full one, or its outline would be cut there; corners on one another go together
 const taken=new Map<string,true>();for(let j=0;j<m;j++){if(j%64===63)yield;const key=Math.round(P[j*3]*2000)+','+Math.round(P[j*3+1]*2000)+','+Math.round(P[j*3+2]*2000)+','+simple.m[j*4];if(taken.has(key))continue;let best=.02,i0=-1;const x=P[j*3],y=P[j*3+1],z=P[j*3+2],nx=sn[j*4],ny=sn[j*4+1],nz=sn[j*4+2];
  for(let i=0;i<n;i++){if(grown[i]||Math.abs(full.m[i*4]-simple.m[j*4])>.2)continue;const dx=at[i*3]-x,dy=at[i*3+1]-y,dz=at[i*3+2]-z,d=dx*dx+dy*dy+dz*dz;if(d<best&&fn[i*4]*nx+fn[i*4+1]*ny+fn[i*4+2]*nz>0){best=d;i0=i;}}
  if(i0<0)continue;taken.set(key,true);const l=same.get(Math.round(full.pos[i0*3]*2000)+','+Math.round(full.pos[i0*3+1]*2000)+','+Math.round(full.pos[i0*3+2]*2000))??[i0];for(const i of l){put(i,j,j,j,1,0,0);grown[i]=2;}}
 g.setAttribute('aQ',new T.BufferAttribute(Q,4,true));g.setAttribute('aT',new T.BufferAttribute(N,4,true));g.setAttribute('aK',new T.BufferAttribute(K,4,true));g.setAttribute('aU',new T.BufferAttribute(U,2));}
/** Where the change is, as shares of the distance `r` at which the simple model takes over: [all its own shape, just like the simple one], for the body and for what grows out of it. Evenly in between: no moment in which it goes faster. */
export const BODY_AT=[.70,.98] as const,PART_AT=[.52,.94] as const;
export const MORPH_GLSL=/* glsl */`if(aQ.w<.9){float r=iB.w*63.75*uFine,h=.4*iP.w*abs(iR.w);vec3 d=iP.xyz-uCam;d.y=max(0.,abs(d.y+h)-h);vec2 e=aQ.w<.2?vec2(${BODY_AT[0].toFixed(2)},${(1/(BODY_AT[1]-BODY_AT[0])).toFixed(3)}):vec2(${PART_AT[0].toFixed(2)},${(1/(PART_AT[1]-PART_AT[0])).toFixed(3)});float k=clamp((length(d)/max(r,.1)-e.x)*e.y,0.,1.);
   p=mix(p,aQ.xyz*2.,k);n=mix(n,aT.xyz,k);m.yz=mix(m.yz,vec2(aK.w,aT.w),k);own=mix(own,aK.rgb,k);pat=mix(pat,aU,k);}`;
