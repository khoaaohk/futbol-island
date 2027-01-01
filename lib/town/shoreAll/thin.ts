// Points a ground sheet does not need (?shore=1). The raised ground is cut corner by corner on the height field's lattice (raise.ts laid), also where it is as good as flat
// between two cuts. Here such a point goes: its triangles are handed to one neighbour, if the sheet then stays within TOL of every point that went, at the same tone, lean and edge
// value. Points on a border stay, so no crack opens against what lies beside it. Done once, where the sheet is made (the bake); a phone that reads the bake runs none of it.
import type * as THREE from 'three';
/** metres the sheet may lie off a point that went (all of them together); how far the lean and every other value may be off there */
export const TOL={y:.006,normal:.02,value:.02} as const;
export function thin(g:THREE.BufferGeometry,o:{/** these triangles and their corners stay (by first corner's number in the index) */keep?:(a:number,b:number,c:number)=>boolean}={}):number{
 const I=g.index,P=g.getAttribute('position');if(!I||Object.values(g.attributes).some(a=>!(a as THREE.BufferAttribute).array||(a as {isInterleavedBufferAttribute?:boolean}).isInterleavedBufferAttribute))return 0;
 const n=P.count,t=Array.from(I.array as ArrayLike<number>),m=t.length/3,star:number[][]=Array.from({length:n},()=>[]),alive=new Uint8Array(m).fill(1),err=new Float32Array(m),locked=new Uint8Array(n);
 const names=Object.keys(g.attributes).filter(k=>k!=='position'),X=P.array as ArrayLike<number>,A=names.map(k=>{const a=g.getAttribute(k);return {v:a.array as ArrayLike<number>,s:a.itemSize,tol:k==='normal'?TOL.normal:TOL.value};});
 for(let i=0;i<m;i++){for(let k=0;k<3;k++)star[t[i*3+k]].push(i);if(o.keep?.(t[i*3],t[i*3+1],t[i*3+2]))for(let k=0;k<3;k++)locked[t[i*3+k]]=1;}
 const area=(a:number,b:number,c:number)=>(X[b*3+2]-X[a*3+2])*(X[c*3]-X[a*3])-(X[b*3]-X[a*3])*(X[c*3+2]-X[a*3+2]);
 let gone=0;const one=(v:number)=>{const s=star[v]=star[v].filter(i=>alive[i]);if(locked[v]||s.length<3)return false;
  /* the ring round it, closed and in order: else it lies on a border */const next=new Map<number,number>();for(const i of s){const k=t[i*3]===v?0:t[i*3+1]===v?1:2,a=t[i*3+(k+1)%3],b=t[i*3+(k+2)%3];if(next.has(a)||!(area(t[i*3],t[i*3+1],t[i*3+2])>1e-7))return false;next.set(a,b);}
  const ring:number[]=[];let c=next.keys().next().value as number;for(let k=0;k<s.length;k++){ring.push(c);const d=next.get(c);if(d===undefined)return false;c=d;}if(c!==ring[0]||new Set(ring).size!==ring.length)return false;
  let before=0;for(const i of s)before=Math.max(before,err[i]);let best:number[]|null=null,bestQ=0,bestE=0;
  for(let r=0;r<ring.length;r++){const u=ring[r];let ok=true,worst=1,at=-1;const nt:number[]=[];
   for(let k=1;k<ring.length-1&&ok;k++){const a=ring[(r+k)%ring.length],b=ring[(r+k+1)%ring.length],q=area(u,a,b),L=Math.max((X[a*3]-X[u*3])**2+(X[a*3+2]-X[u*3+2])**2,(X[b*3]-X[a*3])**2+(X[b*3+2]-X[a*3+2])**2,(X[u*3]-X[b*3])**2+(X[u*3+2]-X[b*3+2])**2);if(q<1e-5||L>900){ok=false;break;}worst=Math.min(worst,q/L);
    if(area(u,a,v)>=-1e-7&&area(a,b,v)>=-1e-7&&area(b,u,v)>=-1e-7)at=nt.length;nt.push(u,a,b);}
   if(!ok||at<0||worst<=bestQ)continue;const [a,b,d]=[nt[at],nt[at+1],nt[at+2]],q=area(a,b,d),wa=area(b,d,v)/q,wb=area(d,a,v)/q,wd=1-wa-wb,e=before+Math.abs(X[a*3+1]*wa+X[b*3+1]*wb+X[d*3+1]*wd-X[v*3+1]);if(e>TOL.y)continue;
   if(A.some(({v:V,s,tol})=>{for(let k=0;k<s;k++)if(Math.abs(V[a*s+k]*wa+V[b*s+k]*wb+V[d*s+k]*wd-V[v*s+k])>tol)return true;return false;}))continue;best=nt;bestQ=worst;bestE=e;}
  /* no slivers: they would be drawn in place of what went */if(!best||bestQ<.03)return false;
  s.forEach((i,k)=>{if(k*3<best!.length){for(let c=0;c<3;c++){const p=best![k*3+c];t[i*3+c]=p;star[p].push(i);}err[i]=bestE;}else alive[i]=0;});star[v]=[];for(const p of ring)star[p]=[...new Set(star[p])].filter(i=>alive[i]&&(t[i*3]===p||t[i*3+1]===p||t[i*3+2]===p));return true;};
 for(let pass=0;pass<6;pass++){let k=0;for(let v=0;v<n;v++)if(star[v].length&&one(v))k++;gone+=k;if(k<n*.002)break;}
 if(!gone)return 0;const out:number[]=[];for(let i=0;i<m;i++)if(alive[i])out.push(t[i*3],t[i*3+1],t[i*3+2]);const map=new Int32Array(n).fill(-1);let c=0;for(const i of out)if(map[i]<0)map[i]=c++;
 for(const k of Object.keys(g.attributes)){const a=g.getAttribute(k) as THREE.BufferAttribute,s=a.itemSize,v=new (a.array.constructor as new(n:number)=>Float32Array)(c*s);for(let i=0;i<n;i++)if(map[i]>=0)for(let q=0;q<s;q++)v[map[i]*s+q]=a.array[i*s+q];g.setAttribute(k,new (a.constructor as typeof THREE.BufferAttribute)(v,s,a.normalized));}
 g.setIndex(out.map(i=>map[i]));return m-out.length/3;}
