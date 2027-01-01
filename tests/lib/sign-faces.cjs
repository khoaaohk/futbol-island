// Every lettered face of a built world (tests/lib/ground-world.cjs: its canvases remember what was written on them) and how much of it can be
// seen from in front. Node only; used by tests/signs-clear.cjs.
const {drawnRays}=require('./drawn-rays.cjs');
/** the flat faces whose picture carries text: {name, where, c (middle), n (out of the face), r (right), u (up), w, h, mirrored, upside, two (drawn from behind too), mesh, tris} */
exports.signFaces=(T,scene)=>{const out=[],v=[0,1,2].map(()=>new T.Vector3()),q=[0,1,2,3].map(()=>new T.Vector3());
 scene.updateMatrixWorld(true);scene.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||!o.visible||Array.isArray(o.material))return;const img=o.material?.map?.image,uv=o.geometry.getAttribute('uv'),p=o.geometry.getAttribute('position');if(!img?.texts?.length||!uv||!p)return;for(let a=o.parent;a;a=a.parent)if(!a.visible)return;
  const ix=o.geometry.index,N=Math.floor((ix?ix.count:p.count)/3),at=i=>ix?ix.getX(i):i,P=i=>new T.Vector3().fromBufferAttribute(p,at(i)).applyMatrix4(o.matrixWorld);
  for(let t=0;t+1<N;t++){const A=[P(t*3),P(t*3+1),P(t*3+2)],B=[P(t*3+3),P(t*3+4),P(t*3+5)],na=new T.Vector3().subVectors(A[1],A[0]).cross(new T.Vector3().subVectors(A[2],A[0])),nb=new T.Vector3().subVectors(B[1],B[0]).cross(new T.Vector3().subVectors(B[2],B[0]));
   if(na.lengthSq()<1e-9||nb.lengthSq()<1e-9||Math.abs(na.length()/nb.length()-1)>.02)continue;na.normalize();nb.normalize();if(na.dot(nb)<.999)continue;if(A.filter(a=>B.some(b=>a.distanceTo(b)<1e-3)).length<2)continue;
   // u and v axes on the face from the first triangle's picture coordinates
   const U=[0,1,2].map(k=>[uv.getX(at(t*3+k)),uv.getY(at(t*3+k))]),e1=new T.Vector3().subVectors(A[1],A[0]),e2=new T.Vector3().subVectors(A[2],A[0]),a=U[1][0]-U[0][0],b=U[1][1]-U[0][1],c=U[2][0]-U[0][0],d=U[2][1]-U[0][1],D=a*d-b*c;if(Math.abs(D)<1e-12)continue;
   const r=e1.clone().multiplyScalar(d/D).addScaledVector(e2,-b/D),u=e1.clone().multiplyScalar(-c/D).addScaledVector(e2,a/D);r.normalize();u.normalize();
   const all=[...A,...B],mid=all.reduce((s,x)=>s.add(x),new T.Vector3()).multiplyScalar(1/6);const span=x=>{const l=all.map(y=>y.dot(x));return [Math.min(...l),Math.max(...l)];},R=span(r),V=span(u),cen=mid.clone().addScaledVector(r,(R[0]+R[1])/2-mid.dot(r)).addScaledVector(u,(V[0]+V[1])/2-mid.dot(u));
   const n=o.material.side===1?na.clone().negate():na;const us=[...U,...[3,4,5].map(k=>[uv.getX(at(t*3+k)),uv.getY(at(t*3+k))])],box=[Math.min(...us.map(x=>x[0])),1-Math.max(...us.map(x=>x[1])),Math.max(...us.map(x=>x[0])),1-Math.min(...us.map(x=>x[1]))];
   out.push({name:(img.texts.length<4?img.texts.join(' / '):(o.material.name||o.name)+' '+box.map((x,i)=>Math.round(x*(i%2?img.height:img.width))).join()),c:cen,n,r,u,w:R[1]-R[0],h:V[1]-V[0],mirrored:r.clone().cross(u).dot(n)<0,upside:u.y<-.3,two:o.material.side===2,mesh:o});t++;}});
 return out;};
/** seen(face): how much of its middle part is hidden from standing points in front, {near: by things within `close` m of the face, far: by anything} as the worst share of [front, 35 degrees either side] */
exports.signRays=(T,scene)=>{const R=drawnRays(T,scene,o=>/^decals|shadow|sky|cloud|pool|glow|ocean|sea-|foam|water|wake/i.test((o.name||'')+(o.parent?.name||'')));
 const floor=(x,y,z)=>{const h=R.ray([x,y,z],[0,-1,0],30,1e-3,(o)=>false);return h?h.p[1]:0;};
 const seen=(f,dist,close=.8)=>{const res=[];for(const deg of [0,35,-35]){const a=deg*Math.PI/180,flat=new T.Vector3(f.n.x,0,f.n.z);if(flat.length()<.3)return null;flat.normalize();const d=new T.Vector3(flat.x*Math.cos(a)-flat.z*Math.sin(a),0,flat.z*Math.cos(a)+flat.x*Math.sin(a)),e=f.c.clone().addScaledVector(d,dist);
   const g=floor(e.x,f.c.y+.3,e.z);/* a player's eyes, or the lens behind them */const eyes=[g+1.5,g+3];let best=null;for(const y of eyes){const E=[e.x,y,e.z];let near=0,far=0,n=0,by=null;for(let i=0;i<9;i++)for(let j=0;j<3;j++){n++;const p=f.c.clone().addScaledVector(f.r,(i-4)/8*f.w*.86).addScaledVector(f.u,(j-1)/2*f.h*.6),D=[p.x-E[0],p.y-E[1],p.z-E[2]],L=Math.hypot(...D),h=R.ray(E,D,1-.012/L,.02,o=>o===f.mesh);if(!h)continue;far++;if((1-h.t)*L<close){near++;by=by||[h.m.name.slice(0,40),h.p.map(v=>+v.toFixed(2)).join()];}}
    const s={near:near/n,far:far/n,by};if(!best||s.near<best.near||s.near===best.near&&s.far<best.far)best=s;}res.push({deg,...best});}return res;};
 return {R,seen,floor};};
