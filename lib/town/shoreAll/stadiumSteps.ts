// The new steps round the raised stadium (?shore=1): the West Gate's wide flight, which carries the station's stairs on up to the ring walk, and the
// pond balcony's. One walks on the slope under them (plateau.data.ts); a tread lies within a hand of it. Cut stone like the terrace's own stairs, low
// stepped cheeks at both ends. They join the chunks' paint: no draw more.
import type * as THREE from 'three';
import {plateau} from './index';
import {STEPS} from './ways';
type Tools={T:typeof THREE;put:(g:THREE.BufferGeometry,color:string,x:number,y:number,z:number)=>THREE.Mesh;was:(x:number,z:number)=>number};
const LOOK={tread:'#c2c8cb',nose:'#aab1b6',cheek:'#98a0a9',coping:'#ccd2d5',rise:.17,cheekW:.36,cheekUp:.34} as const;
export function buildSteps({T,put,was}:Tools){let triangles=0;const ground=(x:number,z:number)=>plateau(x,z)+was(x,z);
 const box=(along:'x'|'z',s0:number,s1:number,t0:number,t1:number,lo:number,hi:number,color:string)=>{const a=(s0+s1)/2,b=(t0+t1)/2,g=along==='x'?new T.BoxGeometry(s1-s0,hi-lo,t1-t0):new T.BoxGeometry(t1-t0,hi-lo,s1-s0);put(g,color,along==='x'?a:b,(lo+hi)/2,along==='x'?b:a);triangles+=12;};
 /* a bar that follows the slope: a box of six parts, its corners set to the ground */
 const ramp=(along:'x'|'z',s0:number,s1:number,t:number,w:number,lo:(s:number)=>number,hi:(s:number)=>number,color:string)=>{const len=s1-s0,mid=(s0+s1)/2,g=along==='x'?new T.BoxGeometry(len,1,w,6,1,1):new T.BoxGeometry(w,1,len,1,1,6),P=g.getAttribute('position'),y0=lo(mid);for(let i=0;i<P.count;i++){const s=mid+(along==='x'?P.getX(i):P.getZ(i));P.setY(i,(P.getY(i)>0?hi(s):lo(s))-y0);}g.computeVertexNormals();put(g,color,along==='x'?mid:t,y0,along==='x'?t:mid);triangles+=52;};
 const flight=(along:'x'|'z',lo:number,hi:number,t0:number,t1:number,notch?:{to:number;t0:number;t1:number})=>{const mid=(t0+t1)/2,at=(s:number)=>along==='x'?ground(s,mid):ground(mid,s),y0=at(lo),y1=at(hi),n=Math.max(2,Math.round(Math.abs(y1-y0)/LOOK.rise)),run=(hi-lo)/n;
  for(let i=0;i<n;i++){const a=lo+i*run,b=a+run,y=at((a+b)/2);const c=i%2?LOOK.tread:LOOK.nose;if(notch&&a<notch.to-.05){box(along,a,b,t0,notch.t0,y-.32,y,c);box(along,a,b,notch.t1,t1,y-.32,y,c);}else box(along,a,b,t0,t1,y-.32,y,c);}
  for(const side of [t0-LOOK.cheekW/2,t1+LOOK.cheekW/2]){ramp(along,lo-.2,hi+.2,side,LOOK.cheekW,s=>at(s)-.6,s=>at(s)+LOOK.cheekUp-.1,LOOK.cheek);ramp(along,lo-.25,hi+.25,side,LOOK.cheekW+.1,s=>at(s)+LOOK.cheekUp-.1,s=>at(s)+LOOK.cheekUp,LOOK.coping);}};
 flight('x',STEPS.west.lo,STEPS.west.hi+.5/* the ring walk's edge */,STEPS.west.z0,STEPS.west.z1,{to:-383,t0:-46.5,t1:-37.5}/* the station's own flight comes up here */);flight('z',STEPS.pond.hi,STEPS.pond.lo,STEPS.pond.x-STEPS.pond.half,STEPS.pond.x+STEPS.pond.half);
 return triangles;}
