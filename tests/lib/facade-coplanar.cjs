// Coplanar overlap finder for a comicFacade build (tests/comic-facades.cjs; Nov 28 2026 flicker fix).
// A pair is a fight when two triangles face the same way, lie within `tol` of the same plane, overlap by more than 2 mm in it,
// and differ in colour or in layer (shell / mid / lit / fine are different meshes; lit glows).
// tol: 2 mm for pairs with a near-only (fine) piece; 15 mm for pairs that both stay in the far level of detail.
function tris(B){const out=[];const add=(layer,g,tint,c)=>{const P=g.getAttribute('position'),I=g.index;const n=I?I.count:P.count;
  for(let i=0;i<n;i+=3){const ids=[0,1,2].map(k=>I?I.getX(i+k):i+k),p=ids.map(j=>[P.getX(j),P.getY(j),P.getZ(j)]);
   const col=c||(tint?[tint[ids[0]*3],tint[ids[0]*3+1],tint[ids[0]*3+2]].map(v=>v.toFixed(3)).join(','):'');out.push({layer,p,col});}};
 B.shell.forEach((s,i)=>add('shell',s.g,null,s.c+'#'+i));for(const l of ['mid','fine','lit','pane','paneN'])if(B[l])add(l,B[l].geometry,B[l].tint);
 for(const m of B.masses){const g=m.kit.geometry.clone();g.translate((m.x0+m.x1)/2,m.y0,(m.z0+m.z1)/2);add('mass',g,m.kit.tint);}return out;}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function overlap2(A,B2,eps){for(const T of [A,B2])for(let i=0;i<3;i++){const a=T[i],b=T[(i+1)%3],ax=[-(b[1]-a[1]),b[0]-a[0]],l=Math.hypot(ax[0],ax[1])||1;ax[0]/=l;ax[1]/=l;
  const pa=A.map(p=>p[0]*ax[0]+p[1]*ax[1]),pb=B2.map(p=>p[0]*ax[0]+p[1]*ax[1]);if(Math.min(Math.max(...pa),Math.max(...pb))-Math.max(Math.min(...pa),Math.min(...pb))<eps)return false;}return true;}
function coplanar(B,opt={}){const T=tris(B),far=new Set(['shell','mid','lit','pane','paneN','mass']),hits=[];
 for(const t of T){const n=cross(sub(t.p[1],t.p[0]),sub(t.p[2],t.p[0])),l=Math.hypot(...n);t.area=l/2;if(l<1e-9){t.skip=true;continue;}t.n=n.map(v=>v/l);t.d=dot(t.n,t.p[0]);
  t.key=t.n.map(v=>Math.round(v*50)).join(',');const xs=t.p.map(p=>p[0]),ys=t.p.map(p=>p[1]),zs=t.p.map(p=>p[2]);t.bb=[Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys),Math.min(...zs),Math.max(...zs)];}
 const groups=new Map();for(const t of T)if(!t.skip&&t.area>2e-5){(groups.get(t.key)||groups.set(t.key,[]).get(t.key)).push(t);}
 for(const g of groups.values()){g.sort((a,b)=>a.d-b.d);for(let i=0;i<g.length;i++){const a=g[i];for(let j=i+1;j<g.length&&g[j].d-a.d<.0151;j++){const b=g[j];
   if(a.layer===b.layer&&a.col===b.col)continue;const both=far.has(a.layer)&&far.has(b.layer),tol=both?.015:.002;if(b.d-a.d>=tol)continue;if(dot(a.n,b.n)<.9995)continue;
   if(a.bb[1]<b.bb[0]||b.bb[1]<a.bb[0]||a.bb[3]<b.bb[2]||b.bb[3]<a.bb[2]||a.bb[5]<b.bb[4]||b.bb[5]<a.bb[4])continue;
   const u=Math.abs(a.n[0])<.9?cross(a.n,[1,0,0]):cross(a.n,[0,1,0]),ul=Math.hypot(...u);u[0]/=ul;u[1]/=ul;u[2]/=ul;const v=cross(a.n,u),pr=t=>t.p.map(p=>[dot(p,u),dot(p,v)]);
   if(!overlap2(pr(a),pr(b),.002))continue;const c=a.p[0];hits.push({why:`${a.layer}/${b.layer} ${(b.d-a.d)*1000|0}mm`,at:c.map(v=>v.toFixed(2)).join(',')+' n'+a.n.map(v=>v.toFixed(1)).join(',')});if(hits.length>(opt.max||5000))return hits;}}}
 return hits;}
module.exports={coplanar};
