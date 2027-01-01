// Rays against everything that is drawn: every triangle of a built world (tests/lib/ground-world.cjs), sorted into columns of 2 m. Node only.
// A triangle seen from behind is no hit when its material is drawn from the front only, as on the screen.
const C=2,KEY=(i,j)=>(i+4096)*8192+j+4096;
/** skip(mesh): leave a mesh out. ray(o, d, far, from?) -> {t, k (triangle), m (mesh), n:[x,y,z], front} | null: the first drawn face from `from` metres on. */
exports.drawnRays=(T,scene,skip=()=>false)=>{
 const P=[],M=[],I=[],meshes=[],v=new T.Vector3(),w=new T.Matrix4(),im=new T.Matrix4();scene.updateMatrixWorld(true);
 scene.traverse(o=>{if(!o.isMesh||!o.visible||o.isSkinnedMesh)return;const g=o.geometry,a=g?.getAttribute?.('position'),m=Array.isArray(o.material)?o.material[0]:o.material;if(!a||!m||m.visible===false||m.colorWrite===false||m.opacity===0||skip(o,m))return;for(let q=o.parent;q;q=q.parent)if(!q.visible)return;
  const ix=g.index,start=g.drawRange.start||0,n0=ix?ix.count:a.count,end=Math.min(n0,start+(Number.isFinite(g.drawRange.count)?g.drawRange.count:n0)),id=meshes.push({o,m,side:m.side})-1;
  for(let q=0;q<(o.isInstancedMesh?o.count:1);q++){w.copy(o.matrixWorld);if(o.isInstancedMesh){o.getMatrixAt(q,im);w.multiply(im);}const flip=w.determinant()<0;
   for(let i=start;i+2<end;i+=3){for(let c=0;c<3;c++){const k=flip?[0,2,1][c]:c;v.fromBufferAttribute(a,ix?ix.getX(i+k):i+k).applyMatrix4(w);P.push(v.x,v.y,v.z);}M.push(id);I.push(q,ix?ix.getX(i):i);}}});
 const F=new Float32Array(P);P.length=0;const n=M.length,cells=new Map(),seen=new Uint32Array(n);let turn=0;
 for(let t=0;t<n;t++){const i=t*9,x0=Math.floor(Math.min(F[i],F[i+3],F[i+6])/C),x1=Math.floor(Math.max(F[i],F[i+3],F[i+6])/C),z0=Math.floor(Math.min(F[i+2],F[i+5],F[i+8])/C),z1=Math.floor(Math.max(F[i+2],F[i+5],F[i+8])/C);if((x1-x0)*(z1-z0)>40000)continue;/* the far sea and sky */
  for(let a=x0;a<=x1;a++)for(let b=z0;b<=z1;b++){const k=KEY(a,b);let l=cells.get(k);if(!l)cells.set(k,l=[]);l.push(t);}}
 const hit=(t,o,d)=>{const i=t*9,ax=F[i],ay=F[i+1],az=F[i+2],e1x=F[i+3]-ax,e1y=F[i+4]-ay,e1z=F[i+5]-az,e2x=F[i+6]-ax,e2y=F[i+7]-ay,e2z=F[i+8]-az,px=d[1]*e2z-d[2]*e2y,py=d[2]*e2x-d[0]*e2z,pz=d[0]*e2y-d[1]*e2x,det=e1x*px+e1y*py+e1z*pz;if(Math.abs(det)<1e-12)return NaN;const s=meshes[M[t]].side;if(s!==2&&(s===1)===(det>0))return NaN;
  const q=1/det,tx=o[0]-ax,ty=o[1]-ay,tz=o[2]-az,u=(tx*px+ty*py+tz*pz)*q;if(u<-1e-6||u>1+1e-6)return NaN;const qx=ty*e1z-tz*e1y,qy=tz*e1x-tx*e1z,qz=tx*e1y-ty*e1x,v=(d[0]*qx+d[1]*qy+d[2]*qz)*q;if(v<-1e-6||u+v>1+1e-6)return NaN;return (e2x*qx+e2y*qy+e2z*qz)*q;};
 const ray=(o,d,far,from=1e-4,no=null)=>{turn++;let i=Math.floor(o[0]/C),j=Math.floor(o[2]/C);const si=d[0]>0?1:-1,sj=d[2]>0?1:-1,dx=Math.abs(C/d[0]),dz=Math.abs(C/d[2]);let tx=d[0]?((d[0]>0?(i+1)*C:i*C)-o[0])/d[0]:Infinity,tz=d[2]?((d[2]>0?(j+1)*C:j*C)-o[2])/d[2]:Infinity,best=far,k=-1;
  for(;;){const l=cells.get(KEY(i,j));if(l)for(const t of l){if(seen[t]===turn)continue;seen[t]=turn;const h=hit(t,o,d);if(h>=from&&h<best&&!(no&&no(meshes[M[t]].o,t))){best=h;k=t;}}const end=Math.min(tx,tz);if(end>=best||end===Infinity)break;if(tx<tz){i+=si;tx+=dx;}else{j+=sj;tz+=dz;}}
  if(k<0)return null;const q=k*9,ux=F[q+3]-F[q],uy=F[q+4]-F[q+1],uz=F[q+5]-F[q+2],vx=F[q+6]-F[q],vy=F[q+7]-F[q+1],vz=F[q+8]-F[q+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,L=Math.hypot(nx,ny,nz)||1;return {t:best,k,m:meshes[M[k]].o,n:[nx/L,ny/L,nz/L],p:[o[0]+d[0]*best,o[1]+d[1]*best,o[2]+d[2]*best]};};
 return {ray,F,M,meshes,count:n,/** a hit's instance and first corner */triOf:t=>({inst:I[t*2],vert:I[t*2+1]}),at:(x,z)=>cells.get(KEY(Math.floor(x/C),Math.floor(z/C)))||[]};
};
