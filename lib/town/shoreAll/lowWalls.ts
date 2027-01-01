// The raised town's low walls (?shore=1): Beach Kitchen, the Boardwalk, behind the Kit Shop. Coursed stone like the stadium terrace's, stepped where the
// ground runs out, a coping one sees from both sides, one collider a wall so nobody walks through the step. They join the chunks' paint: no draw more.
import type * as THREE from 'three';
import {WALLS,plateau} from './index';
import {buildSteps} from './stadiumSteps';
type Tools={T:typeof THREE;put:(g:THREE.BufferGeometry,color:string,x:number,y:number,z:number)=>THREE.Mesh;obstacles:{x:number;z:number;w:number;d:number}[];/** the ground without the raise */was:(x:number,z:number)=>number};
export const WALL_LOOK={stone:'#c9bda4',plinth:'#a99c84',coping:'#e6dcc6',thick:.42,cope:.14,over:.16,course:4} as const;
/** Lower than this the ground runs through: a kerb, no wall. */
const LEAST=.12;
export function buildWalls({T,put,obstacles,was}:Tools){let triangles=0;const L=WALL_LOOK;
 for(const w of WALLS){let a0=NaN,a1=NaN;const spot=(s:number,u:number)=>w.axis==='x'?[w.at+u,s] as const:[s,w.at+u] as const,g=(s:number,u:number)=>{const [x,z]=spot(s,u);return plateau(x,z)+was(x,z);};
  const slab=(s0:number,s1:number,lo:number,hi:number,color:string,half:number)=>{const len=s1-s0,[x,z]=spot((s0+s1)/2,-w.up*(L.thick/2-.02));put(new T.BoxGeometry(w.axis==='x'?half*2:len,hi-lo,w.axis==='x'?len:half*2),color,x,(lo+hi)/2,z);triangles+=12;};
  for(let s=w.from;s<w.to;s+=L.course){const e=Math.min(w.to,s+L.course),mid=(s+e)/2,hi=Math.max(g(s+.01,w.up*.02),g(e-.01,w.up*.02),g(mid,w.up*.02)),lo=Math.min(g(s+.01,-w.up*.02),g(e-.01,-w.up*.02),g(mid,-w.up*.02));if(hi-lo<LEAST)continue;if(a0!==a0)a0=s;a1=e;
   slab(s,e,lo-.35,hi+L.over-L.cope,L.stone,L.thick/2);slab(s,e,lo-.35,lo+.22,L.plinth,L.thick/2+.05);slab(s,e,hi+L.over-L.cope,hi+L.over,L.coping,L.thick/2+.07);}
  if(a0===a0){const [x,z]=spot((a0+a1)/2,-w.up*(L.thick/2-.02));obstacles.push(w.axis==='x'?{x,z,w:L.thick+.1,d:a1-a0}:{x,z,w:a1-a0,d:L.thick+.1});}}
 return triangles+buildSteps({T,put,was});}
