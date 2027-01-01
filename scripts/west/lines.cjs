// The west's lines on the map, traced from shape.cjs: LAND (closed: the new land at the water line; 1 = rock there), SAND (closed: its beaches), GREEN (closed: for the maps), COAST (open: the main island's water line from the north beach to the south beach).
const S=require('./shape.cjs'),{hyp}=S,B=[-512,-340,-272,150],st=.8;
const old=(x,z)=>S.sd(S.base,x,z),beach=(x,z)=>{let d=-99;for(const s of S.SAND)d=Math.max(d,S.sd(s,x,z));for(const h of S.HIDDEN)d=Math.max(d,Math.min(h[2]-hyp(x-h[0],z-h[1]),99));return d;};
const rock=(x,z)=>{const c=S.column(x,z);let v=S.solid(x,S.SEA,z,{...c,sand:-30});for(const [a,b,r] of S.STONES)if(r>=1.5)v=Math.max(v,r*.86-hyp(x-a,z-b));return v;},clampRock=(x,z)=>Math.max(-9,Math.min(9,rock(x,z)));
function trace(f){const nx=Math.round((B[1]-B[0])/st)+1,nz=Math.round((B[3]-B[2])/st)+1,v=new Float32Array(nx*nz);for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)v[j*nx+i]=i&&j&&i<nx-1&&j<nz-1?f(B[0]+i*st,B[2]+j*st)||-1e-4:-1;
 const seg=new Map(),pt=new Map(),cut=(a,b)=>{const k=a<b?a+':'+b:b+':'+a;if(!pt.has(k)){const t=v[a]/(v[a]-v[b]),i=a%nx,j=(a-i)/nx,u=b%nx,w=(b-u)/nx;pt.set(k,[B[0]+(i+(u-i)*t)*st,B[2]+(j+(w-j)*t)*st]);}return k;};
 for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const q=[j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i],c=[];for(let k=0;k<4;k++){const a=q[k],b=q[(k+1)%4];if(v[a]>0!==v[b]>0)c.push([cut(a,b),v[a]>0]);}
  if(c.length===2){const [a,b]=c[0][1]?c:[c[1],c[0]];seg.set(a[0],b[0]);}else if(c.length===4){for(let k=0;k<4;k++)if(c[k][1])seg.set(c[k][0],c[(k+3)%4][0]);}}
 const out=[];while(seg.size){let [k]=seg.keys();const r=[],s=k;do{r.push(pt.get(k));const n=seg.get(k);seg.delete(k);k=n;}while(k&&k!==s);out.push(r);}
 const area=r=>{let a=0;r.forEach((p,i)=>{const q=r[(i+1)%r.length];a+=p[0]*q[1]-q[0]*p[1];});return Math.abs(a)/2;};return out.filter(r=>area(r)>5).sort((a,b)=>area(b)-area(a));}
function less(r,e,open){const far=(a,b)=>{const A=r[a],Q=r[b%r.length],dx=Q[0]-A[0],dz=Q[1]-A[1],l=dx*dx+dz*dz||1;let m=0,k=-1;for(let i=a+1;i<b;i++){const t=Math.max(0,Math.min(1,((r[i][0]-A[0])*dx+(r[i][1]-A[1])*dz)/l)),d=hyp(r[i][0]-A[0]-t*dx,r[i][1]-A[1]-t*dz);if(d>m){m=d;k=i;}}return [m,k];};
 const keep=new Set(),go=(a,b)=>{const [m,k]=far(a,b);if(m>e){go(a,k);keep.add(k);go(k,b);}};keep.add(0);if(open){go(0,r.length-1);keep.add(r.length-1);}else{const h=r.length>>1;keep.add(h);go(0,h);go(h,r.length);}return [...keep].sort((a,b)=>a-b).map(i=>r[i]);}
const newLand=(x,z)=>Math.max(clampRock(x,z),beach(x,z)),dm=r=>r.flatMap(p=>[Math.round(p[0]*10),Math.round(p[1]*10)]);
const LAND=trace(newLand).map(r=>less(r,.22)).map(r=>({p:dm(r),rock:r.map(p=>clampRock(...p)>beach(...p)-.05&&old(...p)<3?1:0).join('')}));
const SAND=trace(beach).map(r=>less(r,.4)).map(dm);
const GREEN=trace((x,z)=>{const t=S.topAt(x,z);return t.L?Math.min(t.h-.8,S.sd(t.L.foot,x,z)-2.2):-1;}).map(r=>less(r,.9)).map(dm);
const main=trace((x,z)=>Math.max(newLand(x,z),old(x,z)))[0],isOld=p=>Math.abs(old(...p))<.12,edge=p=>p[0]>B[1]-1.7||p[1]>B[3]-1.7;
// the longest stretch that is not the box's own side
let run=[],best=[];for(const p of [...main,...main]){if(edge(p)){if(run.length>best.length)best=run;run=[];}else run.push(p);if(run.length>=main.length)break;}if(run.length>best.length)best=run;
while(best.length>2&&isOld(best[0])&&isOld(best[1]))best.shift();while(best.length>2&&isOld(best[best.length-1])&&isOld(best[best.length-2]))best.pop();
const COAST=dm(less(best,.3,true));
module.exports={LAND,SAND,GREEN,COAST,newLand,beach,old,B};
if(require.main===module)for(const k of ['LAND','SAND','GREEN'])console.log(k,module.exports[k].map(r=>(r.p??r).length/2+(r.rock?' rock '+[...r.rock].filter(c=>c==='1').length:'')+' at '+(r.p??r).slice(0,2)).join(' | '));
if(require.main===module)console.log('COAST',COAST.length/2,COAST.slice(0,2),COAST.slice(-2));
