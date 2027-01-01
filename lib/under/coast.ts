/**
 * The island on the horizon, for the one moment you are over the water in the big sea: the leap of the manta and of the sailfish. It stands where it really is, built from the baked map
 * of the sea (public/under/sea.bin, 8 m steps: the outline), low and hazy as it looks from the open sea: a line of sand, green behind it, trees and houses, Summit
 * Isle's hill. One mesh, one draw, drawn only while the lens is over the water. Nearer than NEAR to land nobody leaps (`clear`): from there it would look like cardboard.
 */
import * as T from 'three';
import {FINISH,type WaterUniforms} from './water';
import {GRID,PIECE,PIECE_X0,PIECE_Z0} from './seaRegions';
import {trainLayout} from '../town/trainLayout';
import {trackAt} from '../town/trainTrack';
import {stretches} from './railLine';
import {whole} from './shapes';
import {ORIGIN} from './stretch';
import {cove} from '../town/shoreHills/gate';
/** m from land: from here on they may leap. */
export const NEAR=80;
const CELL=8,X0=PIECE_X0+GRID.i0*PIECE,Z0=PIECE_Z0+GRID.j0*PIECE,/** Summit Isle's top (lib/town/summitIsle.ts): x, z, height, half width. */HILL=[632,118,50,128] as const;
const hash=(a:number,b:number)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v);};
/** The land of the map file, in island metres. Pure (tests/under-isle.cjs). */
export function landOf(file:ArrayBuffer){const v=new DataView(file),w=v.getUint16(0,true),h=v.getUint16(2,true),b=new Uint8Array(file,4),N=cove()?.newLandDistance,/* ?cove=1: its headland too */is=(i:number,j:number)=>i>=0&&j>=0&&i<w&&j<h&&(b[j*w+i]===255||!!N&&N(X0+i*CELL,Z0+j*CELL)<3);
 return{b,w,h,is,/** No land within r metres. */clear(x:number,z:number,r=NEAR){const i=Math.floor((x-X0)/CELL),j=Math.floor((z-Z0)/CELL),n=Math.ceil(r/CELL);for(let q=-n;q<=n;q++)for(let p=-n;p<=n;p++)if(p*p+q*q<=n*n&&is(i+p,j+q))return false;return true;}};}
export type Land=ReturnType<typeof landOf>;
/** Positions and colours (screen colours, 0..1) of the far coast, LOCAL metres. Pure. In steps: some 20 000 triangles are too much for one picture. */
export const coastShape=(L:Land)=>whole(coastSteps(L));
export function* coastSteps(L:Land):Generator<void,{p:Float32Array;c:Uint8Array}>{/* written where they stay: turning 300 000 numbers of a list into an array was one step of 9 ms */let P=new Float32Array(72000),C=new Uint8Array(72000),N=0;const col=(h:number)=>[(h>>16)/255,(h>>8&255)/255,(h&255)/255],SAND=col(0xf0dba8),GREEN=[col(0x6fa05c),col(0x5c8f55),col(0x86ad66)],TREE=[col(0x47794a),col(0x54874d),col(0x3f6f4b)],WALL=[col(0xe8dcc8),col(0xd9b99a),col(0xc8cfd2),col(0xe6c9b0)],ROOF=col(0xa86f58),DARK=.8;
 const tri=(a:readonly number[],b:readonly number[],c:readonly number[],k:readonly number[],s=1)=>{if(N+9>P.length){const p=P,c=C;P=new Float32Array(p.length*2);P.set(p);C=new Uint8Array(P.length);C.set(c);}
   for(let e=0;e<3;e++){const q=e?e>1?c:b:a;P[N]=q[0]-ORIGIN.x;P[N+1]=q[1]+.43;P[N+2]=q[2]-ORIGIN.z;for(let n=0;n<3;n++)C[N+n]=Math.round(Math.min(1,k[n]*s)*255);N+=3;}};
 // how far inland, in steps of 16 m
 const n=L.w>>1,m=L.h>>1,at=(i:number,j:number)=>L.is(i*2,j*2)&&L.is(i*2-1,j*2)&&L.is(i*2,j*2-1)&&L.is(i*2-1,j*2-1)?1:0,X=(i:number)=>X0+i*16,Z=(j:number)=>Z0+j*16,own=cove(),hill=(x:number,z:number)=>{const c=own?.coveGround(x,z)??0;if(c>1)return c;const r=Math.hypot(x-HILL[0],(z-HILL[1])*1.12)/HILL[3];return r>=1?0:HILL[2]*Math.min(1,1.18*(1-r*r*(3-2*r)));};
 const inner=(i:number,j:number)=>at(i,j)&&at(i-1,j)&&at(i+1,j)&&at(i,j-1)&&at(i,j+1),y=(i:number,j:number)=>{if(!at(i,j))return-.6;const u=hill(X(i),Z(j));return inner(i,j)?Math.max(1.6+hash(i,j)*1.4,u):.5;};
 for(let j=0;j<m;j++){if(j%5===4)yield;for(let i=0;i<n;i++){const k=at(i,j)+at(i+1,j)+at(i,j+1)+at(i+1,j+1);if(!k)continue;const a=[X(i),y(i,j),Z(j)],b=[X(i+1),y(i+1,j),Z(j)],c=[X(i),y(i,j+1),Z(j+1)],d=[X(i+1),y(i+1,j+1),Z(j+1)],g=GREEN[Math.floor(hash(i*3,j)*3)],q=k<4||Math.max(a[1],b[1],c[1],d[1])<1?SAND:g,s=1-.22*Math.max(0,Math.min(1,(a[1]+c[1]-b[1]-d[1])/14+.3));tri(a,c,b,q,s);tri(b,c,d,q,s*.96);}}
 // trees and houses along the shores (further in nobody sees them from the water)
 for(let j=1;j<m;j++){if(j%3===2)yield;for(let i=1;i<n;i++){if(!inner(i,j)||inner(i-1,j)&&inner(i+1,j)&&inner(i,j-1)&&inner(i,j+1)&&hash(i,j*5)>.20)continue;const x=X(i)+(hash(i,j*7)-.5)*12,z=Z(j)+(hash(i*7,j)-.5)*12;if(own?.onNewLand(X(i),Z(j)))continue;const f=Math.max(1,hill(x,z)),r=hash(i*11,j*3),far=f>6;
  if(!far&&r>.66){const W=3.5+hash(i,j*13)*4,D=3+hash(i*13,j)*3,H=f+3.5+hash(i*5,j*11)*hash(i,j*19)*10,k=WALL[Math.floor(hash(i*2,j*9)*4)],p=[[x-W,z-D],[x+W,z-D],[x+W,z+D],[x-W,z+D]];for(let e=0;e<4;e++){const a=p[e],b=p[(e+1)%4],s=e%2?DARK:1;tri([a[0],0,a[1]],[a[0],H,a[1]],[b[0],H,b[1]],k,s);tri([a[0],0,a[1]],[b[0],H,b[1]],[b[0],0,b[1]],k,s);tri([a[0]*1.0,H,a[1]],[x,H+1.5,z],[b[0],H,b[1]],ROOF,s);}}
  else for(let t=0;t<(far?2:3);t++){const X1=x+(hash(i+t,j*17)-.5)*15,Z1=z+(hash(i*17,j+t)-.5)*15,g=Math.max(1,hill(X1,Z1)),H=g+(far?4:6)+hash(i*t+1,j)*4,R=2.4+hash(i,j+t)*2,k=TREE[(i+j+t)%3];/* a round crown on its stem */const ring=(e:number,r:number,y:number)=>[X1+Math.cos(e*1.2566)*R*r,g+(H-g)*y,Z1+Math.sin(e*1.2566)*R*r];for(let e=0;e<5;e++){const s=.80+.20*Math.cos(e*1.2566),A=ring(e,1,.52),B=ring(e+1,1,.52),A1=ring(e,.72,.86),B1=ring(e+1,.72,.86),A0=ring(e,.6,.30),B0=ring(e+1,.6,.30),top=[X1,H,Z1];tri(A1,top,B1,k,s*1.1);tri(A,A1,B1,k,s);tri(A,B1,B,k,s);tri(A0,A,B,k,s*.78);tri(A0,B,B0,k,s*.78);}{const q=[.45,.40,.34];tri([X1-.35,0,Z1],[X1,g+(H-g)*.5,Z1],[X1+.35,0,Z1],q);tri([X1,0,Z1-.35],[X1,g+(H-g)*.5,Z1],[X1,0,Z1+.35],q);}}}}
 yield;
 // the Island Line on its trestles from shore to shore (owner, Dec 29 2026: the tracks are there wherever you look from): the deck's side and its top, and every post
 {const W=col(0x7d6048),TOP=col(0x9b8468),lay=trainLayout(),t={x:0,z:0,tx:1,tz:0};for(const e of stretches()){const row=[{...trackAt(e.from,t),bed:lay.piers[e.a].bed},...lay.piers.slice(e.a,e.b+1),{...trackAt(e.to,t),bed:lay.piers[e.b].bed}].map(q=>({x:q.x,z:q.z,tx:q.tx,tz:q.tz,bed:q.bed}));
  for(let i=0;i+1<row.length;i++){const a=row[i],b=row[i+1],at=(q:typeof a,v:number,y:number)=>[q.x+q.tz*v,q.bed+y,q.z-q.tx*v];for(const v of [-1.3,1.3]){tri(at(a,v,-.45),at(b,v,-.45),at(b,v,.12),W);tri(at(a,v,-.45),at(b,v,.12),at(a,v,.12),W);}tri(at(a,-1.3,.12),at(b,-1.3,.12),at(b,1.3,.12),TOP);tri(at(a,-1.3,.12),at(b,1.3,.12),at(a,1.3,.12),TOP);}
  for(let k=e.a;k<=e.b;k++){const p=lay.piers[k],h=p.main?.42:.24;for(const v of [-1.1,1.1])for(const [du,dv] of [[h,0],[0,h]]){const at=(s:number,y:number)=>[p.x+p.tx*du*s+p.tz*(v+dv*s),y,p.z+p.tz*du*s-p.tx*(v+dv*s)];tri(at(-1,-1.2),at(1,-1.2),at(1,p.bed-.4),W,du?.82:1);tri(at(-1,-1.2),at(1,p.bed-.4),at(-1,p.bed-.4),W,du?.82:1);}}}}
 yield;return{p:P.slice(0,N),c:C.slice(0,N)};}
export function createCoast(U:WaterUniforms,uTop:{value:T.Vector3[]},s:{p:Float32Array;c:Uint8Array}){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(s.p,3));g.setAttribute('tone',new T.BufferAttribute(s.c,3,true));
 const m=new T.ShaderMaterial({uniforms:{uTop,uKey:U.uKey,uFill:U.uFill,uCam:U.uCam},side:T.DoubleSide,vertexShader:'attribute vec3 tone;varying vec3 vC,vP;void main(){vC=tone*tone;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  /* the hour's light on it (white by day), then the air: at 100 m clear, across the sea pale */
  fragmentShader:`uniform vec3 uTop[10],uCam;varying vec3 vC,vP;void main(){float L=distance(vP,uCam);vec3 low=uTop[8],m=vec3(max(low.r,max(low.g,low.b))),lit=mix(vec3(1.),low/m,.28)*(.18+.62*dot(low,vec3(.33)));gl_FragColor=vec4(mix(vC*lit,low,(1.-exp(-max(0.,L-70.)*.0030))*.92),1.);${FINISH}}`});
 const mesh=new T.Mesh(g,m);mesh.name='under-coast';mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=1;return{mesh,dispose(){g.dispose();m.dispose();}};}
