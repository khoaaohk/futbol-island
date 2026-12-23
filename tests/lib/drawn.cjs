// What is drawn, for the walking checks (tests/ground-boxes.cjs, tests/ground-audit.cjs): every visible triangle of the built island in world space with
// an 8 m index, and the cut of the drawn shapes at a height. Node only, no browser.
const CELL=8,key=(a,b)=>(a+4096)*8192+(b+4096);
/** {n, P: 9 floats a triangle, M: mesh id of each, soft: by mesh id, near(x0,x1,z0,z1,fn)} */
exports.triangles=(T,scene)=>{const list=[];scene.updateMatrixWorld(true);const vis=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};let n=0;
 scene.traverse(o=>{if(!o.isMesh||!o.geometry||!o.geometry.attributes.position||!vis(o))return;const m=Array.isArray(o.material)?o.material[0]:o.material;if(!m||m.visible===false||m.transparent&&m.opacity<.05)return;
  const g=o.geometry,c=g.index?g.index.count:g.attributes.position.count,dr=g.drawRange,cnt=Math.min(c,dr&&dr.count!==Infinity?dr.count:c),inst=o.isInstancedMesh?o.count:1;list.push({o,m,g,cnt,inst});n+=Math.floor(cnt/3)*inst;});
 const P=new Float32Array(n*9),M=new Uint16Array(n),names=[],soft=[];let k=0;const v=new T.Vector3(),mw=new T.Matrix4(),im=new T.Matrix4();
 for(const {o,m,g,cnt,inst} of list){const id=names.length;let nm=o.name;for(let p=o.parent;!nm&&p;p=p.parent)nm=p.name;names.push(nm||'?');soft.push(!!(m.transparent&&m.opacity<.9||/shadow|grounding|glow|night|light-wash|halo|pool|decal|road-marks/i.test(nm||'')));
  const pos=g.attributes.position,ix=g.index;for(let q=0;q<inst;q++){if(o.isInstancedMesh){o.getMatrixAt(q,im);mw.multiplyMatrices(o.matrixWorld,im);}else mw.copy(o.matrixWorld);
   for(let i=0;i+2<cnt;i+=3){for(let j=0;j<3;j++){v.fromBufferAttribute(pos,ix?ix.getX(i+j):i+j).applyMatrix4(mw);P[k*9+j*3]=v.x;P[k*9+j*3+1]=v.y;P[k*9+j*3+2]=v.z;}M[k++]=id;}}}
 const big=new Set(),count=new Map(),cells=(i,fn)=>{const o=i*9,x0=Math.min(P[o],P[o+3],P[o+6]),x1=Math.max(P[o],P[o+3],P[o+6]),z0=Math.min(P[o+2],P[o+5],P[o+8]),z1=Math.max(P[o+2],P[o+5],P[o+8]);if(!(x1-x0<200)||!(z1-z0<200)){big.add(i);return;}for(let a=Math.floor(x0/CELL);a<=Math.floor(x1/CELL);a++)for(let b=Math.floor(z0/CELL);b<=Math.floor(z1/CELL);b++)fn(key(a,b));};
 for(let i=0;i<k;i++)cells(i,q=>count.set(q,(count.get(q)||0)+1));const grid=new Map();for(const [q,c] of count)grid.set(q,{a:new Uint32Array(c),n:0});for(let i=0;i<k;i++)cells(i,q=>{const g=grid.get(q);g.a[g.n++]=i;});
 const stamp=new Uint32Array(k);let st=0;
 return {n:k,P,M,names,soft,near(x0,x1,z0,z1,fn){st++;for(let a=Math.floor(x0/CELL);a<=Math.floor(x1/CELL);a++)for(let b=Math.floor(z0/CELL);b<=Math.floor(z1/CELL);b++){const g=grid.get(key(a,b));if(g)for(let i=0;i<g.n;i++){const t=g.a[i];if(stamp[t]===st)continue;stamp[t]=st;fn(t);}}for(const t of big)fn(t);}};};
/** The drawn outline cut at height y within `rad` of (x, z), as closed rings: [{cx, cz, r, n}] (middle, radius of the circle round it, pieces). */
exports.rings=(D,x,z,y,rad)=>{const {P,M,soft}=D,seg=[];D.near(x-rad,x+rad,z-rad,z+rad,t=>{if(soft[M[t]])return;const i=t*9,ya=P[i+1],yb=P[i+4],yc=P[i+7];if(Math.max(ya,yb,yc)<y||Math.min(ya,yb,yc)>y)return;const h=[];
  for(let k=0;k<3;k++){const a=i+k*3,b=i+(k+1)%3*3;if((P[a+1]>y)!==(P[b+1]>y)){const u=(y-P[a+1])/(P[b+1]-P[a+1]);h.push([P[a]+(P[b]-P[a])*u,P[a+2]+(P[b+2]-P[a+2])*u]);}}if(h.length===2&&Math.hypot((h[0][0]+h[1][0])/2-x,(h[0][1]+h[1][1])/2-z)<rad)seg.push(h);});
 const id=p=>Math.round(p[0]*50)+','+Math.round(p[1]*50),par=new Map(),find=k=>{while(par.get(k)!==k){par.set(k,par.get(par.get(k)));k=par.get(k);}return k;};for(const s of seg)for(const p of s)if(!par.has(id(p)))par.set(id(p),id(p));for(const s of seg)par.set(find(id(s[0])),find(id(s[1])));
 const G=new Map();for(const s of seg){const r=find(id(s[0]));(G.get(r)||G.set(r,[]).get(r)).push(...s);}
 return [...G.values()].map(g=>{let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const p of g){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1]);}const cx=(x0+x1)/2,cz=(z0+z1)/2;let r=0;for(const p of g)r=Math.max(r,Math.hypot(p[0]-cx,p[1]-cz));return {cx,cz,r,n:g.length/2};});};
