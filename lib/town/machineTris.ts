/**
 * The triangles of one chunk that touch a vending machine's zone (prebuiltIsland.ts keepMachineTris; flipfix Dec 1 2026), in triangle
 * order, world space, or null when none. `fast` (pack-place, lag_packfast, Dec 3 2026): an identity world matrix + plain Float32 xyz
 * take the same test on the raw arrays (Box3.applyMatrix4 of an identity matrix gives back the same box; the 8 corner transforms +
 * setFromPoints per triangle were ~60 ms of a Pixel-4x placement). tests/pack-place.cjs checks both paths give the same numbers.
 */
import * as T from 'three';

const IDENTITY=new T.Matrix4(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),tb=new T.Box3();
export function machineTris(pos:T.BufferAttribute,idx:T.BufferAttribute|null,matrixWorld:T.Matrix4,near:readonly T.Box3[],fast:boolean):Float32Array|null{
 const n=(idx?idx.count:pos.count)/3|0,out:number[]=[];
 const pa=pos.array,ia=idx?.array;
 if(fast&&pa instanceof Float32Array&&pos.itemSize===3&&!pos.normalized&&!(pos as unknown as {isInterleavedBufferAttribute?:boolean}).isInterleavedBufferAttribute&&matrixWorld.equals(IDENTITY)&&(!ia||ia instanceof Uint16Array||ia instanceof Uint32Array)){
  const nz=near.map(z=>[z.min.x,z.min.y,z.min.z,z.max.x,z.max.y,z.max.z]);
  for(let t=0;t<n;t++){const i0=(ia?ia[t*3]:t*3)*3,i1=(ia?ia[t*3+1]:t*3+1)*3,i2=(ia?ia[t*3+2]:t*3+2)*3;
   const ax=pa[i0],ay=pa[i0+1],az=pa[i0+2],bx=pa[i1],by=pa[i1+1],bz=pa[i1+2],cx=pa[i2],cy=pa[i2+1],cz=pa[i2+2];
   const x0=Math.min(ax,bx,cx),x1=Math.max(ax,bx,cx),y0=Math.min(ay,by,cy),y1=Math.max(ay,by,cy),z0=Math.min(az,bz,cz),z1=Math.max(az,bz,cz);
   let hit=false;for(const z of nz)if(x1>=z[0]&&x0<=z[3]&&y1>=z[1]&&y0<=z[4]&&z1>=z[2]&&z0<=z[5]){hit=true;break;}
   if(hit)out.push(ax,ay,az,bx,by,bz,cx,cy,cz);}
  return out.length?new Float32Array(out):null;}
 for(let t=0;t<n;t++){const i0=idx?idx.getX(t*3):t*3,i1=idx?idx.getX(t*3+1):t*3+1,i2=idx?idx.getX(t*3+2):t*3+2;
  a.fromBufferAttribute(pos,i0);b.fromBufferAttribute(pos,i1);c.fromBufferAttribute(pos,i2);
  tb.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c).applyMatrix4(matrixWorld);if(!near.some(z=>z.intersectsBox(tb)))continue;
  out.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);}
 return out.length?new Float32Array(out):null;
}
