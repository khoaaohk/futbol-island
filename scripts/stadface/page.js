// the live swap: lays a packed direction over the running build's own stadium meshes (same meshes, same materials, same draws). Browser job helpers.
const FD='/private/tmp/claude-501/s/424999657570/scratchpad/face';
const swap=async d=>{const data=d==='today'?null:JSON.parse(H.fs.readFileSync(FD+'/face-'+d+'.json','utf8'));return H.p.evaluate(data=>{const F=window.__fi2,O=window.__orig||(window.__orig={}),out=[];const f=b=>{const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new Float32Array(u.buffer);};
 const M=[];F.scene.traverse(m=>{if(m.isMesh&&/^stadium2-(outer|east|west|north|south|entrances)$/.test(m.name))M.push(m);});
 for(const m of M){const k=m.uuid;if(!O[k])O[k]={g:m.geometry,near:m.userData.s2Near,all:m.userData.s2All};const o=O[k];if(m.geometry!==o.g)m.geometry.dispose();
  if(!data){m.geometry=o.g;m.userData.s2Near=o.near;m.userData.s2All=o.all;continue;}const e=data[m.name];if(!e)continue;const G=Object.getPrototypeOf(o.g).constructor,BA=o.g.attributes.position.constructor,g=new G();
  for(const [n,q,s] of [['position','pos',3],['normal','nor',3],['color','col',3],['uv','uv',2]])g.setAttribute(n,new BA(f(e[q]),s));g.computeBoundingSphere();g.computeBoundingBox();
  if(m.name==='stadium2-outer'){const set=g.setDrawRange.bind(g),st=e.start,N=e.n,near=e.near;g.setDrawRange=(a,c)=>c===0?set(0,0):c===near&&window.__tier!=='near'?set(0,near):set(st,N-st);g.setDrawRange(0,N);}
  m.geometry=g;m.userData.s2Near=e.near;m.userData.s2All=e.n;out.push(m.name+':'+(o.near||0)/3+'/'+(o.all||0)/3+'>'+e.near/3+'/'+e.n/3);}
 return out;},data);};
const stats=()=>H.p.evaluate(()=>new Promise(r=>{const F=window.__fi2,R=F.renderer||F.gl;let s=[];const t=()=>{if(R)s.push([R.info.render.calls,R.info.render.triangles]);if(s.length>5||!R){const o=[];F.scene.traverse(m=>{if(m.name==='stadium2-outer')o.push(m.geometry.drawRange.start,m.geometry.drawRange.count);});r([s.slice(-2),o]);}else requestAnimationFrame(t);};requestAnimationFrame(t);}));
