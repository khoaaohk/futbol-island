// The plants beside the player on the west cliffs (?shore=1; owner, Dec 31 2026: "how do we improve this"). The cliffs' one mesh (look.ts) is full, and what stands beside the lens there was made of a few large faces.
// So within REACH metres of the eye a plant is drawn from here instead, in its fine form (fine.ts): ONE more mesh, one more draw, only while something is near; it throws no shadow of its own (the plain form still does).
// It is grown on the device when somebody comes near, one plant at a time, into buffers that are made once, and kept until its place is needed. Per frame: one pass over some 500 distances, no garbage.
// How it takes a plant's place without a word in look.ts: a plant is laid as TWO entries of its list (pairs), one with its near and its few-faces form, one with the plain form. While the fine form shows, the first is told that the eye is as far
// away as for the plain form, where it has nothing to draw. The fine one is shown first and the other put away one frame later, and the other way round: never a gap.
import type * as THREE from 'three';
import type {WALLS} from '../walls';
import type {Part} from '../coveParts';
import {SKETCH,WEST_SPOTS,type Grown} from './plants';
import {grow,Maker} from './tropic';
import {FINE} from './fine';
import {grassAt,topAt} from './index';
type Art=NonNullable<typeof WALLS.m>;type Mat=THREE.MeshStandardMaterial;
/** Metres from the eye, less on a warm phone as for the lamps; `grow`: metres before that it is made ready. */
export const REACH={shrub:17,low:15.5,small:15,grow:4};
/** Corners (pages of 256) and faces it may hold; over `faces` the reach shrinks. `lens`: metres before the eye where a leaf is gone, and where it is whole again (broad leaves filled a third of the picture). */
/** What is only there beside the player: too small to be seen from farther off, it fades in at the end of its reach and has no place in the cliffs' own mesh, which is full. `first` = the number their corners carry begins there. */
export const ONLY_NEAR={is:(k:number)=>'wl'.includes(WEST_SPOTS[k][0]),first:4096};
export const NEAR_ROOM={page:256,pages:200,phonePages:150,faces:20000,phoneFaces:12000,lens:[1.3,3.4]} as const;
/** For the measurements. */
export const NEAR_SEEN={plants:0,faces:0,corners:0,grown:0,ms:0,worst:0};
/** Two entries for each plant that has a fine form: first all plants in their old order (near and few faces), behind them the plain forms, whose corners are the first ones'. */
export function pairs(all_:readonly Grown[]):Grown[]{const grown=all_.map((g,k)=>ONLY_NEAR.is(k)?{...g,parts:[]}:g),own=grown.map(g=>g.parts.reduce((a,p)=>a+p.n,0)),all=own.reduce((a,n)=>a+n,0),out=grown.map(g=>({...g,spot:{...g.spot},parts:g.parts.map(p=>p.lod===1&&p.idx.length?{...p,idx:new Uint32Array(0)}:p)}));let at=0;
 grown.forEach((g,k)=>{if(!g.parts.length)return;let o=at;const idx:number[]=[];for(const p of g.parts){if(p.lod===1)for(const i of p.idx)idx.push(i+o-all);o+=p.n;}at+=own[k];const P:Part={palm:-1,lod:1,A:g.parts[0].A,idx:Int32Array.from(idx) as unknown as Uint32Array,n:0};out.push({kind:'still',parts:[P],near:g.near,spot:g.spot,box:g.box,foot:g.foot});});return out;}
export type Near={mesh:THREE.Mesh;frame(eye:THREE.Camera,near2:number):void};
/** `rows` = pairs(what growWest grew of WEST_SPOTS, without the palms): the first entries' `spot` is what this moves. */
export function createNear(T:typeof THREE,cliffs:THREE.Mesh,rows:readonly Grown[],art:Art,phone:boolean):Near{const N=WEST_SPOTS.length,{page}=NEAR_ROOM,pages=phone?NEAR_ROOM.phonePages:NEAR_ROOM.pages,room=page*pages,most=phone?NEAR_ROOM.phoneFaces:NEAR_ROOM.faces;
 const pos=new Float32Array(room*3),nor=new Int8Array(room*4),col=new Float32Array(room*3),uv=new Float32Array(room*2),mix=new Uint8Array(room*4),who=new Uint16Array(room),index=new Uint16Array(most*3*1.35|0),g=new T.BufferGeometry(),put=(k:string,a:THREE.TypedArray,s:number,norm=false)=>{const b=new T.BufferAttribute(a,s,norm);g.setAttribute(k,b);return b;},attrs=[put('position',pos,3),put('normal',nor,4,true),put('color',col,3),put('uv',uv,2),put('aShore',who,1)];put('aMix',mix,4);
 const list=new T.BufferAttribute(index,1).setUsage(T.DynamicDrawUsage);g.setIndex(list);g.setDrawRange(0,0);g.boundingSphere=cliffs.geometry.boundingSphere?.clone()??null;
 const base=cliffs.material as Mat,data=base.userData;base.userData={};const m=base.clone();base.userData=data;m.userData={};m.name='west-near-plants';m.side=T.DoubleSide;/* a leaf is one face, seen from both sides and lit alike on both: half the faces of the plain forms, which carry each twice */const hit={value:new T.Vector4()}/* a plant that a ball shook: how far its top is out, and which (+1) */,high={value:new T.Vector2(0,1)},small={value:REACH.small as number};
 m.onBeforeCompile=(sh,r)=>{base.onBeforeCompile.call(base,sh,r);sh.uniforms.uHit=hit;sh.uniforms.uHigh=high;sh.uniforms.uSmall=small;const cut=(k:'vertexShader'|'fragmentShader',a:string,b:string)=>{const o=sh[k].replace(a,()=>b);if(o===sh[k])throw new Error('near plants: '+a);sh[k]=o;};
  cut('vertexShader','#include <common>','#include <common>\nuniform vec4 uHit;uniform vec2 uHigh;uniform float uSmall;varying float vLens;');
  cut('vertexShader','#include <begin_vertex>',`#include <begin_vertex>\nfloat nearId=mod(aShore,4096.);if(abs(nearId+1.-uHit.w)<.5){float hk=clamp((position.y-uHigh.x)*uHigh.y,0.,1.2);transformed+=uHit.xyz*hk*hk;}vLens=smoothstep(${NEAR_ROOM.lens[0].toFixed(2)},${NEAR_ROOM.lens[1].toFixed(2)},distance(cameraPosition,transformed));if(aShore>4095.)vLens=min(vLens,1.-smoothstep(uSmall*.76,uSmall*.96,distance(cameraPosition,transformed)));`);
  cut('fragmentShader','#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing\s*\?\s*1\.0\s*:\s*-\s*1\.0/,'1.0'));
  cut('fragmentShader','#include <common>','#include <common>\nvarying float vLens;');cut('fragmentShader','void main() {','void main() {\nif(vLens<.995&&vLens<=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;');};
 m.customProgramCacheKey=()=>base.customProgramCacheKey.call(base)+'-near1';
 const mesh=new T.Mesh(g,m);mesh.name='west-near-plants';mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.castShadow=false;mesh.receiveShadow=true;mesh.userData.landmark=true;
 // where each one's distance is measured from
 const at=new Float32Array(N*3),ball=new Float32Array(N*4),far=new Float32Array(N),on=new Uint8Array(N),drawn=new Uint8Array(N),lists:(Uint16Array|null)[]=new Array(N).fill(null),held:(number[]|null)[]=new Array(N).fill(null),last=new Float64Array(N),free=Array.from({length:pages},(_,i)=>pages-1-i),rest=new Float32Array(N*3),top=new Uint32Array(N).fill(0),cheap=cliffs.geometry.getAttribute('position').array as Float32Array;
 /* a reach cut for want of room (below) grows back */const full=new Float32Array(N);const home=rows.slice(0,N).map(r=>({x:r.spot.x,y:r.spot.y,z:r.spot.z}));let start=cheapStart();
 for(let k=0;k<N;k++){const r=rows[k],b=r.box,y0=b.min.y,y1=b.max.y,ky=WEST_SPOTS[k][0];at.set([r.foot.x,y0+.6,r.foot.z],k*3);far[k]=('sv'.includes(ky)?0:'rh'.includes(ky)?REACH.shrub:'wl'.includes(ky)?REACH.small:REACH.low)*(phone?.85:1);full[k]=far[k];
  ball.set([(b.min.x+b.max.x)/2,(y0+y1)/2,(b.min.z+b.max.z)/2,Math.hypot(b.max.x-b.min.x,y1-y0,b.max.z-b.min.z)/2],k*4);const n=r.parts.reduce((a,p)=>a+p.n,0);let hi=start;for(let i=start;i<start+n;i++)if(cheap[i*3+1]>cheap[hi*3+1])hi=i;top[k]=n?hi:0;for(let q=0;q<3;q++)rest[k*3+q]=cheap[top[k]*3+q];start+=n;}
 function cheapStart(){/* the plants lie behind the rock and the ground */const all=rows.reduce((a,r)=>a+r.parts.reduce((b,p)=>b+p.n,0),0);return cliffs.geometry.getAttribute('position').count-all;}
 const drop=(k:number)=>{for(const p of held[k]??[])free.push(p);held[k]=null;lists[k]=null;};
 const make=(k:number,now:number)=>{const t=performance.now();const M=new Maker(FINE);grow(WEST_SPOTS[k],grassAt,topAt,art,M);const raw=M.raw(M.last.kind,M.last.y,art);
  const need=Math.ceil(raw.n/page);while(free.length<need){let old=-1;for(let i=0;i<N;i++)if(held[i]&&!on[i]&&i!==k&&(old<0||last[i]<last[old]))old=i;if(old<0)return false;drop(old);}
  const p=held[k]=[] as number[];for(let i=0;i<need;i++)p.push(free.pop()!);const to=(i:number)=>p[i>>8]*page+(i&255);
  for(let i=0;i<raw.n;i++){const o=to(i);for(let q=0;q<3;q++){pos[o*3+q]=raw.P[i*3+q];nor[o*4+q]=Math.round(raw.N[i*3+q]*127);col[o*3+q]=raw.C[i*3+q];}uv[o*2]=raw.U[i*2];uv[o*2+1]=raw.U[i*2+1];who[o]=k+(ONLY_NEAR.is(k)?ONLY_NEAR.first:0);}
  for(const a of attrs)for(const q of p)a.addUpdateRange(q*page*a.itemSize,page*a.itemSize);for(const a of attrs)a.needsUpdate=true;{const l=new Uint16Array(raw.idx.length);for(let i=0;i<l.length;i++)l[i]=to(raw.idx[i]);lists[k]=l;}last[k]=now;const d=performance.now()-t;NEAR_SEEN.grown++;NEAR_SEEN.ms+=d;NEAR_SEEN.worst=Math.max(NEAR_SEEN.worst,d);return true;};
 const V=new T.Matrix4(),F=new T.Frustum(),hidden=new Uint8Array(N);let tick=0,share=1,waits=0;
 const compose=()=>{let w=0;for(let k=0;k<N;k++)if(drawn[k]){const l=lists[k]!;if(w+l.length>index.length){drawn[k]=0;on[k]=0;continue;}index.set(l,w);w+=l.length;}g.setDrawRange(0,w);list.clearUpdateRanges();list.addUpdateRange(0,w);list.needsUpdate=true;NEAR_SEEN.faces=w/3;};
 /** Is it in the picture, or a step beside it (what is drawn already: three steps)? */const seen=(b:Float32Array,k:number,was:number)=>{const x=b[k*4],y=b[k*4+1],z=b[k*4+2],r=b[k*4+3]+(was?3:1);for(const p of F.planes)if(p.normal.x*x+p.normal.y*y+p.normal.z*z+p.constant<-r)return false;return true;};
 const sketch=Math.sqrt(SKETCH*.6);
 mesh.onBeforeRender=(_r,_s,eye)=>{if((eye as THREE.OrthographicCamera).isOrthographicCamera)g.setDrawRange(0,0);};
 return {mesh,frame(eye,near2){const e=eye.matrixWorld.elements,X=e[12],Y=e[13],Z=e[14],warm=Math.min(1,Math.sqrt(near2/3600))*share,away=Math.sqrt(near2)*sketch;tick++;small.value=REACH.small*(phone?.85:1)*warm;V.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);F.setFromProjectionMatrix(V);let changed=false,next=-1,nd=1e9,plants=0,faces=0,shaken=-1,sd=1e-5;
  for(let k=0;k<N;k++){const R=far[k]*warm;if(!R)continue;const q=k*3,d2=(at[q]-X)**2+(at[q+1]-Y)**2+(at[q+2]-Z)**2,s=rows[k].spot;
   if(d2>(R+REACH.grow)**2){if(on[k]){on[k]=0;}}else if(!lists[k]){const d=Math.sqrt(d2)-R;if(d<nd){nd=d;next=k;}}else{last[k]=tick;on[k]=d2<(on[k]?R*1.08:R)**2?1:0;}
   let see=0;if(on[k]){see=seen(ball,k,drawn[k])?1:0;
    /* a ball shakes the plain one's corners (propReactions.ts): the fine one follows its top */const o=top[k]*3,j=k*3,h=Math.abs(cheap[o]-rest[j])+Math.abs(cheap[o+1]-rest[j+1])+Math.abs(cheap[o+2]-rest[j+2]);if(h>sd){sd=h;shaken=k;}}
   /* the plain one goes only when the fine one was already in the last picture, and is back before that goes */if(on[k]&&(drawn[k]||!see)){hidden[k]=1;}else if(hidden[k]){hidden[k]=0;s.x=home[k].x;s.y=home[k].y;s.z=home[k].z;if(drawn[k])see=drawn[k];}
   if(hidden[k]){s.x=X;s.y=Y+away;s.z=Z;}
   if(see!==drawn[k]){drawn[k]=see;changed=true;}if(see){plants++;faces+=lists[k]!.length/3;}}
  if(changed)compose();if(faces>most)share=Math.max(.45,share*.97);else if(faces<most*.75&&share<1)share=Math.min(1,share*1.004);NEAR_SEEN.plants=plants;
  if(shaken>=0){const o=top[shaken]*3,j=shaken*3,y0=rows[shaken].foot.y;hit.value.set(cheap[o]-rest[j],cheap[o+1]-rest[j+1],cheap[o+2]-rest[j+2],shaken+1);high.value.set(y0,1/Math.max(.4,rest[j+1]-y0));}else hit.value.w=0;
  if(next>=0&&(nd<0||++waits>3)){waits=0;if(!make(next,tick))far[next]*=.9;}if(!(tick%120))for(let k=0;k<N;k++)if(far[k]<full[k])far[k]=Math.min(full[k],far[k]*1.05);mesh.visible=plants>0||tick<4;}};}
