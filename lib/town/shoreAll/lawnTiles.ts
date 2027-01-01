// The raised lawn dealt out anew (?shore=1). Its tiles were made from the flat lawn, whose triangles run right across the island: one tile reached from the
// stadium to the square, so every view paid for the slopes of the whole island. Once cut and lifted, the pieces are small: here they go to as many tiles as
// before, neighbours together, and what is out of sight is not drawn.
import type * as THREE from 'three';
type T3=typeof THREE;
export function dealTiles(T:T3,group:THREE.Object3D){const list=group.children.filter(c=>(c as THREE.Mesh).isMesh&&(c as THREE.Mesh).geometry.index) as THREE.Mesh[];if(list.length<2)return;
 const names=Object.keys(list[0].geometry.attributes);if(list.some(m=>names.some(n=>!m.geometry.getAttribute(n))||!m.matrix.equals(list[0].matrix)))return;
 // three corners a triangle: [mesh, corner, corner, corner], sorted by where its middle is
 const n=list.reduce((s,m)=>s+m.geometry.index!.count/3,0),own=new Uint16Array(n),a=new Uint32Array(n*3),cx=new Float32Array(n),cz=new Float32Array(n);let k=0;
 list.forEach((m,q)=>{const I=m.geometry.index!,P=m.geometry.getAttribute('position');for(let i=0;i<I.count;i+=3,k++){own[k]=q;let x=0,z=0;for(let c=0;c<3;c++){const v=I.getX(i+c);a[k*3+c]=v;x+=P.getX(v)/3;z+=P.getZ(v)/3;}cx[k]=x;cz[k]=z;}});
 const parts:number[][]=[],split=(ids:number[],tiles:number)=>{if(tiles<2){parts.push(ids);return;}let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const i of ids){x0=Math.min(x0,cx[i]);x1=Math.max(x1,cx[i]);z0=Math.min(z0,cz[i]);z1=Math.max(z1,cz[i]);}const by=x1-x0>z1-z0?cx:cz,l=tiles>>1;ids.sort((p,q)=>by[p]-by[q]);const cut=Math.round(ids.length*l/tiles);split(ids.slice(0,cut),l);split(ids.slice(cut),tiles-l);};
 split(Array.from({length:n},(_,i)=>i),list.length);
 const made=parts.map(ids=>{const at=new Map<number,number>(),from:[number,number][]=[],index:number[]=[];for(const i of ids)for(let c=0;c<3;c++){const v=a[i*3+c],key=own[i]*4194304+v;let w=at.get(key);if(w===undefined){w=from.length;at.set(key,w);from.push([own[i],v]);}index.push(w);}
  const g=new T.BufferGeometry();for(const name of names){const A0=list[0].geometry.getAttribute(name),size=A0.itemSize,arr=new (A0.array.constructor as Float32ArrayConstructor)(from.length*size);from.forEach(([m,v],i)=>{const s=list[m].geometry.getAttribute(name).array;for(let q=0;q<size;q++)arr[i*size+q]=s[v*size+q];});g.setAttribute(name,new T.BufferAttribute(arr,size,A0.normalized));}
  g.setIndex(index);g.computeBoundingBox();g.computeBoundingSphere();return g;});
 list.forEach((m,i)=>{m.geometry.dispose();m.geometry=made[i];});}
