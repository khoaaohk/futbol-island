// The stadium terrace's top as cells instead of one fan (?shore=1). The fan's triangles are 130 m long and a hand wide: cut over the slopes they never
// followed the ground. Here: squares of 32 m where the raise is even, down to 4 m where it bends, cut to the terrace's outline. Flat still: raise.ts lifts it.
import {townLift} from './index';
type P={x:number;z:number};
const EVEN=.03,BIG=32,SMALL=4;
/** Where the ring walk's paving bends down onto the west steps: finer cells, and the lawn a little lower, so that no blade shows through the stone. */
const PAVED={x0:-388,x1:-368,z0:-80,z1:-26,low:.06},paved=(x:number,z:number,s=0)=>x+s>PAVED.x0&&x<PAVED.x1&&z+s>PAVED.z0&&z<PAVED.z1;
export const terraceDip=(x:number,z:number)=>paved(x,z)?PAVED.low:0;
/** Part of a convex outline inside a square. */
function clip(o:readonly P[],x0:number,z0:number,x1:number,z1:number):P[]{let l:P[]=o as P[];for(const [ax,at,sg] of [['x',x0,1],['x',x1,-1],['z',z0,1],['z',z1,-1]] as const){const out:P[]=[];for(let i=0;i<l.length;i++){const a=l[i],b=l[(i+1)%l.length],da=(a[ax]-at)*sg,db=(b[ax]-at)*sg;if(da>=0)out.push(a);if(da>0&&db<0||da<0&&db>0){const t=da/(da-db);out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});}}l=out;if(!l.length)break;}return l;}
const even=(x:number,z:number,s:number)=>{const a=townLift(x,z),b=townLift(x+s,z),c=townLift(x,z+s),d=townLift(x+s,z+s);for(let j=0;j<=s;j+=2)for(let i=0;i<=s;i+=2){const u=i/s,v=j/s,y=u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);if(Math.abs(townLift(x+i,z+j)-y)>EVEN)return false;}return true;};
/** Corners (x, z) and triangles that look up. `holes`: what is cut out of the outline's edge (the notch of the station's flight). */
export function terraceTop(o:readonly P[],holes:readonly {x0:number;x1:number;z0:number;z1:number}[]=[]):{pts:P[];index:number[]}{const pts:P[]=[],index:number[]=[],ids=new Map<string,number>(),id=(p:P)=>{const k=p.x.toFixed(3)+','+p.z.toFixed(3);let i=ids.get(k);if(i===undefined){i=pts.length;ids.set(k,i);pts.push(p);}return i;};
 const hull=o,xs=o.map(p=>p.x),zs=o.map(p=>p.z),X0=Math.floor(Math.min(...xs)/BIG)*BIG,X1=Math.max(...xs),Z0=Math.floor(Math.min(...zs)/BIG)*BIG,Z1=Math.max(...zs);
 const put=(x:number,z:number,s:number)=>{const l=clip(hull,x,z,x+s,z+s);if(l.length<3)return;if(s>(paved(x,z,s)?2:SMALL)&&!even(x,z,s)){const h=s/2;put(x,z,h);put(x+h,z,h);put(x,z+h,h);put(x+h,z+h,h);return;}
  const c=holes.find(k=>k.x0<x+s&&k.x1>x&&k.z0<z+s&&k.z1>z);if(!c){fan(l);return;}
  const zs2=[z,Math.max(z,c.z0),Math.min(z+s,c.z1),z+s];for(let k=0;k<3;k++)if(zs2[k+1]>zs2[k])for(const [a,b] of k===1?[[x,c.x0],[c.x1,x+s]]:[[x,x+s]])if(b>a)fan(clip(hull,a,zs2[k],b,zs2[k+1]));};
 const fan=(l:P[])=>{const q=l.map(id).filter((v,i,a)=>v!==a[(i+1)%a.length]);for(let i=2;i<q.length;i++){const a=pts[q[0]],b=pts[q[i-1]],c=pts[q[i]],s2=(b.z-a.z)*(c.x-a.x)-(b.x-a.x)*(c.z-a.z);if(Math.abs(s2)<1e-4)continue;if(s2>0)index.push(q[0],q[i-1],q[i]);else index.push(q[0],q[i],q[i-1]);}};
 for(let z=Z0;z<Z1;z+=BIG)for(let x=X0;x<X1;x+=BIG)put(x,z,BIG);return {pts,index};}
