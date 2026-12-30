/** Room for an animal: bare floor near its home, and the hard things it has to go round. V = the field's solid things (x, y, z, radius, soft). */
import * as T from 'three';
import {beyond,wreckPush,type Solid} from './wrecks';
const q=new T.Vector3();
/** The nearest spot with no stone and no wreck within r metres; is there none, half the room will do. */
export function bareFloor(V:readonly number[],boxes:readonly Solid[],bed:(x:number,z:number)=>number,x:number,z:number,r:number):{x:number;z:number}{
 const ok=(X:number,Z:number,r:number)=>{for(let i=0;i<V.length;i+=5){const R=V[i+3]+r;if(!V[i+4]&&Math.abs(V[i]-X)<R&&Math.hypot(V[i]-X,V[i+2]-Z)<R)return false;}
  for(const s of boxes){if(beyond(s,X,Z))continue;q.set(X,bed(X,Z)+.5,Z).applyMatrix4(s.inv);if(Math.abs(q.x)<(s.reach?.[0]??8)&&Math.abs(q.z)<(s.reach?.[1]??14)&&wreckPush(s,q,r))return false;}return true;};
 for(const room of [r,r*.5])for(let k=0;k<60;k++){const a=k*2.4,d=.75*Math.sqrt(k),X=x+Math.cos(a)*d,Z=z+Math.sin(a)*d;if(ok(X,Z,room))return{x:X,z:Z};}return{x,z};}
/** A wreck or a wall as balls (x, y, z, radius ...), for those who swim about it: rows of them in its hull, in each of its boxes and along its posts (masts and ropes thinner than a fist are left out). Worked out once. */
const BALLS=new WeakMap<Solid,number[]>();
function ballsOf(s:Solid):number[]{let l=BALLS.get(s);if(l)return l;l=[];const put=(x:number,y:number,z:number,r:number)=>{q.set(x,y,z).applyMatrix4(s.mat);l!.push(q.x,q.y,q.z,r);};
 const h=s.hull;if(h){const n=Math.ceil((h.u1-h.u0)/1.5);for(let i=0;i<=n;i++){const u=h.u0+(h.u1-h.u0)*i/n,W=h.half(u),H=h.top(u)+(u>h.rail[0]&&u<h.rail[1]?h.rail[2]:.12);put(0,H*.68,u,Math.hypot(W,H*.30));put(0,H*.28,u,Math.hypot(W*.8,H*.26));}}
 for(const [x,y,z,a,c,e] of s.boxes){const thin=Math.min(a,c,e),mid=a+c+e-thin-Math.max(a,c,e),g=Math.min(2.4,Math.max(thin*2,mid>.6?1.7:.9)),[i,j,k]=[a,c,e].map(v=>Math.max(1,Math.ceil(v*2/g-.2))),r=Math.hypot(a/i,c/j,e/k);for(let u=0;u<i;u++)for(let v=0;v<j;v++)for(let w=0;w<k;w++)put(x+a*((u*2+1)/i-1),y+c*((v*2+1)/j-1),z+e*((w*2+1)/k-1),r);}
 for(const [x,y,z,X,Y,Z,w] of s.posts??[]){if(w<.12)continue;const n=Math.max(1,Math.ceil(Math.hypot(X-x,Y-y,Z-z)/(w*1.4+.5)));for(let i=0;i<=n;i++)put(x+(X-x)*i/n,y+(Y-y)*i/n,z+(Z-z)*i/n,w+.2);}
 BALLS.set(s,l);return l;}
/** What a swimmer has to go round within m metres: the stones, the wrecks and the walls. */
export function hardNear(V:readonly number[],boxes:readonly Solid[],x:number,z:number,m:number,low:number,out:number[]){stonesNear(V,x,z,m,low,out);for(const s of boxes){/* what says how far it reaches is left aside at once (the bents of the railway: 59 solids of 1,800 balls) */if(s.reach){const e=s.mat.elements,R=(s.far??Math.hypot(s.reach[0],s.reach[1]))+m;if(Math.abs(e[12]-x)>R||Math.abs(e[14]-z)>R)continue;}const l=ballsOf(s);for(let i=0;i<l.length;i+=4){const R=l[i+3]+m;if(l[i+1]+l[i+3]>low&&Math.abs(l[i]-x)<R&&Math.abs(l[i+2]-z)<R)out.push(l[i],l[i+1],l[i+2],l[i+3]);}}}
/** The stones within m metres that reach higher than `low`, into `out` (x, y, z, radius ...). */
export function stonesNear(V:readonly number[],x:number,z:number,m:number,low:number,out:number[]){out.length=0;for(let i=0;i<V.length;i+=5){const R=V[i+3]+m;if(!V[i+4]&&V[i+1]+V[i+3]>low&&Math.abs(V[i]-x)<R&&Math.abs(V[i+2]-z)<R)out.push(V[i],V[i+1],V[i+2],V[i+3]);}}
