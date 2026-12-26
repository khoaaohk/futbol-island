/** Room for an animal: bare floor near its home, and the hard things it has to go round. V = the field's solid things (x, y, z, radius, soft). */
import * as T from 'three';
import {wreckPush,type Solid} from './wrecks';
const q=new T.Vector3();
/** The nearest spot with no stone and no wreck within r metres; is there none, half the room will do. */
export function bareFloor(V:readonly number[],boxes:readonly Solid[],bed:(x:number,z:number)=>number,x:number,z:number,r:number):{x:number;z:number}{
 const ok=(X:number,Z:number,r:number)=>{for(let i=0;i<V.length;i+=5){const R=V[i+3]+r;if(!V[i+4]&&Math.abs(V[i]-X)<R&&Math.hypot(V[i]-X,V[i+2]-Z)<R)return false;}
  for(const s of boxes){q.set(X,bed(X,Z)+.5,Z).applyMatrix4(s.inv);if(Math.abs(q.x)<(s.reach?.[0]??8)&&Math.abs(q.z)<(s.reach?.[1]??14)&&wreckPush(s,q,r))return false;}return true;};
 for(const room of [r,r*.5])for(let k=0;k<60;k++){const a=k*2.4,d=.75*Math.sqrt(k),X=x+Math.cos(a)*d,Z=z+Math.sin(a)*d;if(ok(X,Z,room))return{x:X,z:Z};}return{x,z};}
/** The stones within m metres that reach higher than `low`, into `out` (x, y, z, radius ...). */
export function stonesNear(V:readonly number[],x:number,z:number,m:number,low:number,out:number[]){out.length=0;for(let i=0;i<V.length;i+=5){const R=V[i+3]+m;if(!V[i+4]&&V[i+1]+V[i+3]>low&&Math.abs(V[i]-x)<R&&Math.abs(V[i+2]-z)<R)out.push(V[i],V[i+1],V[i+2],V[i+3]);}}
