// stadium-fix5 (Dec 11 2026, REVIEW-DEC11 #2: the flickering blue slab and red strip): the coplanar sweep over the new stadium's pieces.
// Two faces z-fight when they face the same way, lie within TOL (12 mm) of one plane and overlap by more than MIN_AREA. Pieces: the
// bowl's parts + dress (mount.ts merges them: same box / beam / card geometry), the Drip FC fascia quad, both store fronts (storeFronts.ts
// buildFront, world placed) and the land's paving flats / kerbs (landscape.ts plan, on the terrace). Used by tests/stadium2-dress.cjs.
const fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map(),T=require(require.resolve('three',{paths:[base]}));
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;
 if(file.endsWith('.json')){const j=JSON.parse(fs.readFileSync(file,'utf8'));cache.set(file,{exports:j});return j;}const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):/BufferGeometryUtils/.test(id)?{mergeGeometries:()=>null}:require(require.resolve(id,{paths:[base]}))});return m.exports;}
const TOL=.012,MIN_AREA=.0025;
function partGeometry(p){
 if(p.kind==='box'){const b=p.box,g=new T.BoxGeometry(b.w,b.y1-b.y0,b.d).toNonIndexed();g.translate(b.x,(b.y0+b.y1)/2,b.z);return g;}
 if(p.kind==='mesh'){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p.pos,3));return g;}
 if(p.kind==='obox'){const g=new T.BoxGeometry(p.w,p.y1-p.y0,p.d).toNonIndexed();g.rotateY(p.yaw);g.translate(p.x,(p.y0+p.y1)/2,p.z);return g;}
 if(p.kind==='beam'){const a=new T.Vector3(...p.a),b=new T.Vector3(...p.b),len=a.distanceTo(b),g=new T.BoxGeometry(p.t,p.t,len).toNonIndexed();
  const m=new T.Matrix4().lookAt(a,b,new T.Vector3(0,1,0));m.setPosition(a.clone().add(b).multiplyScalar(.5));g.applyMatrix4(m);return g;}
 const g=new T.PlaneGeometry(p.w,p.h).toNonIndexed();g.rotateY(p.yaw);g.translate(p.x,p.y,p.z);return g;}
/** Faces of one piece: its triangles grouped by plane; each face = plane + its in-plane bounding rectangle. */
function faces(g,src,c,out){const pos=(g.index?g.toNonIndexed():g).getAttribute('position'),A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),n=new T.Vector3(),grp=new Map();
 for(let i=0;i+2<pos.count;i+=3){A.fromBufferAttribute(pos,i);B.fromBufferAttribute(pos,i+1);C.fromBufferAttribute(pos,i+2);n.subVectors(C,B).cross(B.clone().sub(A)).negate();const l=n.length();if(l<1e-9)continue;n.divideScalar(l);
  const q=[Math.round(n.x*100)/100,Math.round(n.y*100)/100,Math.round(n.z*100)/100],d=n.dot(A),k=q.join(',')+'|'+Math.round(d*1000);
  let f=grp.get(k);if(!f){f={n:q,d,pts:[],src,c};grp.set(k,f);}f.pts.push(A.clone(),B.clone(),C.clone());}
 for(const f of grp.values()){const nv=new T.Vector3(...f.n).normalize(),u=Math.abs(nv.y)<.9?new T.Vector3(0,1,0).cross(nv).normalize():new T.Vector3(1,0,0).cross(nv).normalize(),v=nv.clone().cross(u);
  let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;for(const p of f.pts){const a=p.dot(u),b=p.dot(v);u0=Math.min(u0,a);u1=Math.max(u1,a);v0=Math.min(v0,b);v1=Math.max(v1,b);}
  const ctr=f.pts.reduce((s,p)=>s.add(p),new T.Vector3()).divideScalar(f.pts.length);out.push({n:f.n,d:f.d,r:[u0,u1,v0,v1],u,v,nv,src:f.src,c:f.c,at:[+ctr.x.toFixed(1),+ctr.y.toFixed(2),+ctr.z.toFixed(1)]});}}
function pieces(){
 const PT=load(path.join(base,'lib/town/stadium2/parts.ts')),D=load(path.join(base,'lib/town/stadium2/dress.ts')),L=load(path.join(base,'lib/town/stadium2/layout.ts')),LS=load(path.join(base,'lib/town/stadium2/landscape.ts'));
 const P=L.s2Params(),list=[];let id=0;
 const {parts,labels}=PT.s2Parts({}),dr=D.s2Dress();
 for(const p of [...parts,...dr.parts]){/* stadium-shape: a merged 'mesh' piece is one face per quad (6 vertices): its faces' rectangles stay true */
  if(p.kind==='mesh'){for(let i=0;i<p.pos.length;i+=18)list.push({g:partGeometry({...p,pos:p.pos.slice(i,i+18)}),src:(p.id||p.kind)+':'+p.group,c:p.c,id:id++,box:null});continue;}
  list.push({g:partGeometry(p),src:(p.id||p.kind)+':'+p.group,c:p.c,id:id++,box:p.kind==='box'?p.box:null});}
 for(const l of [...labels,...dr.labels])list.push({g:partGeometry({...l,kind:'card'}),src:'label:'+l.text,c:'label',id:id++});
 {const F=L.s2Facade(),f=F.sign,g=new T.PlaneGeometry(f.w,f.h);g.rotateY(F.yaw);g.translate(f.x+.04,f.y,f.z);list.push({g,src:'fascia',c:'fascia',id:id++});}
 try{const SF=load(path.join(base,'lib/town/stadium2/storeFronts.ts')),CAT=load(path.join(base,'lib/town/stadium2/storeCatalog.ts'));
  SF.contractMounts().forEach((m,i)=>{const seq=[],sw={get:c=>{seq.push(c);return 0;}},gs=SF.buildFront(m,CAT.storeById(m.store),i,sw);let k=0;
   for(const g of gs){const c=g.type==='BoxGeometry'?seq[k++]:'quad';let box=null;if(g.type==='BoxGeometry'&&Math.abs(Math.sin(m.yaw))<1e-6){g.computeBoundingBox();const bb=g.boundingBox;box={x:(bb.min.x+bb.max.x)/2,z:(bb.min.z+bb.max.z)/2,w:bb.max.x-bb.min.x,d:bb.max.z-bb.min.z,y0:bb.min.y,y1:bb.max.y};}list.push({g,src:'store:'+m.store,c,id:id++,box});}});}catch(e){list.push({error:'store fronts: '+(e&&e.message)});}
 {const plan=LS.s2LandscapePlan(),Y=P.baseY;for(const f of plan.flats){const g=new T.PlaneGeometry(f.w,f.d);g.rotateX(-Math.PI/2);g.translate(f.x,Y+f.y,f.z);list.push({g,src:'flat:'+f.zone,c:f.c,id:id++});}
  for(const k of plan.kerb){const [ax,az]=k.a,[bx,bz]=k.b,l=Math.hypot(bx-ax,bz-az);if(l<.05)continue;const yaw=-Math.atan2(bz-az,bx-ax),gw=k.zone==='gate-walk-paving';if(!gw&&ax<-205.5&&bx<-205.5)continue;{const W=LS.FC_WALK,mx=(ax+bx)/2,mz=(az+bz)/2;if(!gw&&W&&mx>W.minX-1&&mx<W.maxX+1&&mz>W.minZ-1&&mz<W.maxZ+1)continue;}/* ROUND3-R3: the kerb strip breaks at the central walk (landscapeBuild) */
   const KS=LS.KERB_STRIP||{o0:-.225,o1:.225},io=(KS.o0+KS.o1)/2,nx=-(bz-az)/l,nz=(bx-ax)/l;/* ROUND3-R3: the kerb strip lies o0..o1 inside the line */const g=new T.PlaneGeometry(gw?l+4.5:l+.05,gw?4.5:KS.o1-KS.o0);g.rotateX(-Math.PI/2);g.rotateY(yaw);g.translate((ax+bx)/2+(gw?0:nx*io),Y+(gw?LS.LAND_Y.gateWalk:LS.LAND_Y.kerb),(az+bz)/2+(gw?0:nz*io));list.push({g,src:'kerb:'+k.zone,c:gw?LS.LAND_C.gateWalk:LS.LAND_C.kerb,id:id++});}
  /* night-n3: the plaza's border course (landscapeBuild: the walk edge's stone and level) */
  for(const k of plan.border||[]){const [ax,az]=k.a,[bx,bz]=k.b,l=Math.hypot(bx-ax,bz-az);if(l<.3)continue;const g=new T.PlaneGeometry(l+.02,LS.PLAZA_BORDER.w);g.rotateX(-Math.PI/2);g.rotateY(-Math.atan2(bz-az,bx-ax));g.translate((ax+bx)/2,Y+LS.LAND_Y.edge,(az+bz)/2);list.push({g,src:'border:'+k.zone,c:LS.LAND_C.walkEdge,id:id++});}}
 return list;}
/** The sweep: every same-facing face pair within TOL of one plane that overlaps > MIN_AREA (different pieces). sameColour pairs are listed
 *  only with `all` (identical colour + normal shade the same: no visible flicker). Adjacent kerb segments of one polyline are skipped. */
function sweep({all=false}={}){const list=pieces(),err=list.filter(p=>p.error).map(p=>p.error),F=[];
 for(const p of list)if(!p.error){const f0=F.length;faces(p.g,p.src,p.c,F);for(let i=f0;i<F.length;i++)F[i].pid=p.id;}
 const buckets=new Map();for(const f of F){const k=f.n.join(','),b=Math.floor(f.d/TOL);let m=buckets.get(k);if(!m){m=new Map();buckets.set(k,m);}(m.get(b)||m.set(b,[]).get(b)).push(f);}
 const solids=list.filter(p=>p.box).map(p=>({id:p.id,b:p.box}));
 /** A face is BURIED (never seen) when the air 5 mm in front of it is inside another solid box at its centre and 4 inset corners. */
 const buried=f=>{const pts=[[.5,.5],[.05,.05],[.95,.05],[.05,.95],[.95,.95]].map(([x,y])=>{const a=f.r[0]+(f.r[1]-f.r[0])*x,b=f.r[2]+(f.r[3]-f.r[2])*y;return f.u.clone().multiplyScalar(a).add(f.v.clone().multiplyScalar(b)).add(f.nv.clone().multiplyScalar(f.d+.005));});
  return pts.every(q=>solids.some(({id,b})=>id!==f.pid&&q.x>b.x-b.w/2&&q.x<b.x+b.w/2&&q.z>b.z-b.d/2&&q.z<b.z+b.d/2&&q.y>b.y0&&q.y<b.y1));};
 const pairs=[];
 for(const m of buckets.values())for(const [b,arr] of m){const cand=[...arr,...(m.get(b+1)||[])];
  for(let i=0;i<arr.length;i++)for(let j=i+1;j<cand.length;j++){const a=arr[i],c=cand[j];if(a.pid===c.pid)continue;const gap=Math.abs(a.d-c.d);if(gap>=TOL)continue;
   const w=Math.min(a.r[1],c.r[1])-Math.max(a.r[0],c.r[0]),h=Math.min(a.r[3],c.r[3])-Math.max(a.r[2],c.r[2]);if(w<=0||h<=0||w*h<=MIN_AREA)continue;
   if(a.src.startsWith('kerb:')&&c.src===a.src)continue;
   if(buried(a)||buried(c))continue;if(a.nv.y<-.9&&Math.abs(a.d+4.2)<.02)continue;/* bottoms on the terrace */
   const same=a.c===c.c;if(same&&!all)continue;pairs.push({a,b:c,gap,area:w*h,sameColour:same,where:a.at});}}
 return {faces:F.length,pairs,errors:err};}
module.exports={sweep,load,TOL,MIN_AREA};
