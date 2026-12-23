// CONTACT-1 (Dec 22 2026): the ground as it is DRAWN, read from the island's meshes in Node (tests/lib/ground-world.cjs builds the real island).
//  drawnLayers(W, pts, {over, under})  every surface flat enough to stand on, at exact points [{x, z, y}], from y + over down to y - under
//  ground(layers, walk, around)        the ground among them: the top one with company around it (a tuft, a stone or a leaf has none)
//  rasterGround(W, {sx, sz, k, over})  the same on a lattice over the whole island (scripts/gen-ground-drop.cjs)
const SKIP=/bunting|neon|bird|cloud|water|sea-|ocean|foam|caustic|shadow|glow|ring|decal|grounding/i;
function eachTriangle(W,f){const {T,scene}=W,m4=new T.Matrix4(),im=new T.Matrix4(),v=new T.Vector3(),p=new Float64Array(9);scene.updateMatrixWorld(true);
 scene.traverse(o=>{if(!o.isMesh||!o.geometry?.getAttribute('position'))return;let name=o.name;for(let q=o.parent;!name&&q;q=q.parent)name=q.name;if(/Clumps|PalmFrond|Tube/.test(o.geometry.type)||SKIP.test(name))return;for(let q=o;q;q=q.parent)if(q.visible===false)return;
  const pos=o.geometry.getAttribute('position'),idx=o.geometry.index,n=(idx?idx.count:pos.count)/3|0,mat=Array.isArray(o.material)?o.material[0]:o.material,label=name+' '+(mat?.name||'')+' #'+(mat?.color?.getHexString?.()||'');
  for(let c=0;c<(o.isInstancedMesh?o.count:1);c++){m4.copy(o.matrixWorld);if(o.isInstancedMesh){o.getMatrixAt(c,im);m4.multiply(im);}
   for(let q=0;q<n;q++){for(let j=0;j<3;j++){v.fromBufferAttribute(pos,idx?idx.getX(q*3+j):q*3+j).applyMatrix4(m4);p[j*3]=v.x;p[j*3+1]=v.y;p[j*3+2]=v.z;}
    const ux=p[3]-p[0],uy=p[4]-p[1],uz=p[5]-p[2],vx=p[6]-p[0],vy=p[7]-p[1],vz=p[8]-p[2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;if(Math.abs(y)>.5*Math.hypot(x,y,z)&&Math.abs(y)>1e-10)f(p,label);}}});}
const at=(p,x,z)=>{const [ax,ay,az,bx,by,bz,cx,cy,cz]=p,d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz),a=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,b=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d,c=1-a-b;return a<-1e-7||b<-1e-7||c<-1e-7?NaN:a*ay+b*by+c*cy;};
exports.drawnLayers=(W,pts,{over=.4,under=1.2}={})=>{const grid=new Map(),out=pts.map(()=>[]);pts.forEach((p,i)=>{const k=Math.floor(p.x)*8192+Math.floor(p.z);(grid.get(k)??grid.set(k,[]).get(k)).push(i);});
 eachTriangle(W,(p,name)=>{const i0=Math.floor(Math.min(p[0],p[3],p[6])),i1=Math.floor(Math.max(p[0],p[3],p[6])),j0=Math.floor(Math.min(p[2],p[5],p[8])),j1=Math.floor(Math.max(p[2],p[5],p[8]));
  const test=i=>{const P=pts[i],y=at(p,P.x,P.z);if(y===y&&y<=P.y+over&&y>=P.y-under&&!out[i].some(l=>Math.abs(l[0]-y)<1e-4))out[i].push([y,name]);};
  if((i1-i0+1)*(j1-j0+1)>grid.size){for(const l of grid.values()){const q=pts[l[0]],a=Math.floor(q.x),b=Math.floor(q.z);if(a>=i0&&a<=i1&&b>=j0&&b<=j1)l.forEach(test);}}else for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const l=grid.get(i*8192+j);if(l)l.forEach(test);}});
 for(const l of out)l.sort((a,b)=>b[0]-a[0]);return out;};
exports.ground=(layers,walk,around)=>{for(const l of layers){const d=l[0]-walk;let c=0;for(const [m,w] of around)if(m.some(q=>Math.abs(q[0]-w-d)<.03))c++;if(c>=around.length*.6)return l;}return null;};
exports.rasterGround=(W,{x0=-336,z0=-286,x1=820,z1=266,sx=.25,sz=.5,k:K=4,over=.35}={})=>{const {V,travel}=W,land=W.L('lib/town/landmass.ts').onLand,nx=Math.round((x1-x0)/sx)+1,nz=Math.round((z1-z0)/sz)+1,n=nx*nz,walk=new Float32Array(n).fill(NaN),open=new Uint8Array(n),H=Array.from({length:K},()=>new Float32Array(n).fill(-99));
 // points in the middle of their cells; open: natural ground (no deck, no stair) that a body of 0.3 m can stand on
 const X=i=>x0+(i+.5)*sx,Z=j=>z0+(j+.5)*sz;for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=X(i),z=Z(j),a=j*nx+i;if(!land(x,z))continue;const g=V.fieldSurfaceHeight(x,z),y=travel.surface(x,z,g+.6);walk[a]=g;if(Math.abs(y-g)<1e-4&&!travel.hooks.at(x,z,y,.3))open[a]=1;}
 eachTriangle(W,p=>{const i0=Math.max(0,Math.ceil((Math.min(p[0],p[3],p[6])-x0)/sx-.5)),i1=Math.min(nx-1,Math.floor((Math.max(p[0],p[3],p[6])-x0)/sx-.5)),j0=Math.max(0,Math.ceil((Math.min(p[2],p[5],p[8])-z0)/sz-.5)),j1=Math.min(nz-1,Math.floor((Math.max(p[2],p[5],p[8])-z0)/sz-.5));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const a=j*nx+i;if(walk[a]!==walk[a])continue;const y=at(p,X(i),Z(j));if(!(y<=walk[a]+over))continue;let s=0;while(s<K&&H[s][a]>=y)s++;if(s>=K||s&&H[s-1][a]-y<1e-4||Math.abs(H[s][a]-y)<1e-4)continue;for(let r=K-1;r>s;r--)H[r][a]=H[r-1][a];H[s][a]=y;}});
 /** The drop at a cell (NaN: nothing with company around it). */
 const drop=new Float32Array(n).fill(NaN);for(let a=nx+1;a<n-nx-1;a++){if(!open[a])continue;for(let s=0;s<K&&H[s][a]>-90;s++){const d=H[s][a]-walk[a];if(d>.24)continue;let m=0,c=0;for(let p=-1;p<=1;p++)for(let q=-1;q<=1;q++){const b=a+p*nx+q;if(b===a||walk[b]!==walk[b])continue;m++;for(let r=0;r<K;r++)if(Math.abs(H[r][b]-walk[b]-d)<.03){c++;break;}}if(c>=m*.6){drop[a]=-d;break;}}}
 return {x0,z0,sx,sz,nx,nz,X,Z,walk,open,drop};};
