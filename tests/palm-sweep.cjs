// The palms that sweep to the sea, in the south cove behind ?cove=1 (PALMS-2, Dec 30 2026; lib/town/palmSweep.ts, lib/town/covePalms.ts), headless:
//  1. the plan: 12 to 20 palms, 3 to 5 of them over the water, every one inside the cove and with its foot on dry ground, no two alike, most with coconuts;
//  2. what stays free: the rails and their poles, the streets' views of the sea, the way up to the lookout, the beach's crossings and tables, the dive marker, the fishing post; nobody is walled in, on foot or on wheels;
//  3. the shape: a trunk leaves the ground at a slant and turns up, the crown on its tip, a shore palm's 3 m and more out, no frond at a head;
//  4. the price of a palm: no more than the island's own (tests/palm-art.cjs), and of the whole planting;
//  5. the planting: pieces named and ordered like the island's, every palm's corners its own, posts where the trunk is at a body's height and nowhere else, the camera's crown and the falling leaves at the crown;
//  6. the switch: only the cove's own file knows of it.
// usage: node tests/palm-sweep.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),root=path.resolve(__dirname,'..'),{load}=require('../scripts/surf/bundle.cjs');
const entry=path.join(os.tmpdir(),'palm-sweep-'+process.pid+'.ts'),L=p=>JSON.stringify(path.join(root,'lib',p));
fs.writeFileSync(entry,`import ${L('town/shoreHills/island')};export * as T from ${JSON.stringify(path.join(root,'node_modules/three'))};export * as C from ${L('town/shoreHills/index')};export * as P from ${L('town/covePalms')};export * as S from ${L('town/palmSweep')};export {WALLS} from ${L('town/walls')};
export {TRACK} from ${L('town/trainTrack')};export {ISLAND_SHORE} from ${L('town/shoreline')};export {insidePolygon} from ${L('town/elevation')};export {SWAY_FLAG} from ${L('graphics/islandWind')};export {SAND_SPOTS} from ${L('sand/sandSpots')};export {NPC_SWIMMERS} from ${L('town/npcSwim')};`);
let M;try{M=load(entry);}finally{fs.unlinkSync(entry);}
const {T,C,P,S,WALLS,TRACK,ISLAND_SHORE,insidePolygon,SWAY_FLAG,SAND_SPOTS,NPC_SWIMMERS}=M,all=P.COVE_PALMS;
const dry=(x,z)=>insidePolygon(ISLAND_SHORE,x,z)||C.standsOnHeadland(x,z),toRail=(x,z)=>{let b=1e9;for(let i=0;i<TRACK.n;i++)b=Math.min(b,Math.hypot(TRACK.x[i]-x,TRACK.z[i]-z));return b;};
const tip=p=>{const t=S.sweepLine(p).at(1),l=Math.hypot(...p.to);return {x:p.x+p.to[0]/l*t[0]-p.to[1]/l*t[2],z:p.z+p.to[1]/l*t[0]+p.to[0]/l*t[2],y:t[1],out:Math.hypot(t[0],t[2])};};

// ---- 1. the plan ----
assert(all.length>=12&&all.length<=20,'palms: '+all.length);assert.equal(new Set(all.map(p=>p.id)).size,all.length);
const water=all.filter(p=>{const t=tip(p);return p.kind==='water'&&!dry(t.x,t.z);});assert(water.length>=3&&water.length<=5&&water.length===all.filter(p=>p.kind==='water').length,'over the water: '+water.map(p=>p.id));
for(const p of all){assert(p.x>-130&&p.x<60&&p.z>85&&p.z<245,p.id+' is in the cove');assert(dry(p.x,p.z),p.id+' stands on dry ground');}
for(let i=0;i<all.length;i++)for(let j=0;j<i;j++)assert(Math.abs(all[i].length-all[j].length)>.05||Math.abs(all[i].foot-all[j].foot)>2,all[i].id+' and '+all[j].id+' are alike');
// palms from one foot fan out: no two trunks cross on the ground plan
{const at=(p,t)=>{const [a,,b]=S.sweepLine(p).at(t),l=Math.hypot(...p.to),c=p.to[0]/l,s=p.to[1]/l;return [p.x+c*a-s*b,p.z+s*a+c*b];},cut=(a,b,c,d)=>{const o=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));return o(a,b,c)!==o(a,b,d)&&o(c,d,a)!==o(c,d,b);};
 for(const p of all)for(const q of all)if(p!==q&&Math.hypot(p.x-q.x,p.z-q.z)<3)for(let i=0;i<10;i++)for(let j=0;j<10;j++)assert(!cut(at(p,i/10),at(p,(i+1)/10),at(q,j/10),at(q,(j+1)/10)),p.id+' and '+q.id+' cross');}
assert(all.filter(p=>(p.nuts??5)>=3).length>=all.length*.7,'coconuts on most');assert(all.every(p=>(p.nuts??5)<=7));

// ---- 2. what stays free ----
const POLES=[[-115.9,121.9],[-84.9,113.5],[-52.1,106.1],[-21,106],[7.6,116.8],[26.5,140.1],[31.1,170.4],[31.4,202.9],[54,226.6]],THINGS={'the dive marker':[-12,166,9],'its label':[-12,192.8,6],'the fishing post':[63,234.5,12],'the buoy':[63,258.5,12],
 'tables':[-18.1,110.3,5],'tables 2':[3.4,120,5],'tables 3':[13.4,128,5],'Kiri swims there':[NPC_SWIMMERS.kiri.x,NPC_SWIMMERS.kiri.z,6],'Tavita floats there':[NPC_SWIMMERS.tavita.x,NPC_SWIMMERS.tavita.z,5],'crossing 1':[-72.7,115.6,1.2],'crossing 2':[-66.1,112.6,1.6],'crossing 3':[-59.5,109.7,1.6],'crossing 4':[-52.9,106.8,1.6]};
const segment=(x,z,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));return Math.hypot(x-a.x-t*dx,z-a.z-t*dz);};
// the sand castle place: its plot is 16 m wide, from the water to 17 m inland; nothing of a palm over it, nor in the way out to the sea (its camera looks both ways)
{const q=SAND_SPOTS.find(s=>s.id==='palm-coast');for(const p of all)for(let i=0;i<=20;i++){const [a,,b]=S.sweepLine(p).at(i/20),l=Math.hypot(...p.to),c=p.to[0]/l,s=p.to[1]/l,x=p.x+c*a-s*b-q.x,z=p.z+s*a+c*b-q.z,out=x*q.sx+z*q.sz,side=Math.abs(x*q.sz-z*q.sx),r=i===20?3.4:.6;assert(side-r>8||out-r>16||out+r<-17,p.id+' over the sand castle place: '+side.toFixed(1)+' m beside its middle, '+out.toFixed(1)+' m out');}}
for(const p of all){const t=tip(p),r=toRail(t.x,t.z);assert(toRail(p.x,p.z)>=5.6,p.id+' stands '+toRail(p.x,p.z).toFixed(1)+' m from the rails');assert(r>=5.6,p.id+': its crown hangs '+r.toFixed(1)+' m from the rails');
 for(const [x,z] of POLES)assert(Math.hypot(x-t.x,z-t.z)>4,p.id+': a pole of the railway in its crown');
 for(const [k,[x,z,d]] of Object.entries(THINGS))for(const q of [p,t])assert(Math.hypot(x-q.x,z-q.z)>=d,p.id+' too near '+k+': '+Math.hypot(x-q.x,z-q.z).toFixed(1));
 for(const {line:l} of C.TRAILS)for(let i=1;i<l.length;i++)assert(segment(p.x,p.z,{x:l[i-1][0],z:l[i-1][1]},{x:l[i][0],z:l[i][1]})>3,p.id+' on the way to the lookout');
 assert(Math.hypot(p.x-C.LOOKOUT.x,p.z-C.LOOKOUT.z)>14,p.id+' at the lookout');
 // the streets come down to the sea at x -106..-99 and x 5..16 (the crest is low there): from a street's mouth the bay lies open between them
 assert(!(t.x>-106&&t.x<-92),p.id+' in the view of the west street');}
// from the street at x 11 the way out over the bay: a corridor 5 m wide from the beach to the headland's tip
for(const p of all){const t=tip(p);for(const q of [p,t])assert(segment(q.x,q.z,{x:11,z:110},{x:3,z:190})>2.4,p.id+' stands in the view from the street at x 11: '+segment(q.x,q.z,{x:11,z:110},{x:3,z:190}).toFixed(1));}

// ---- the planting, on a stand-in island ----
const scene=new T.Scene(),paint=new T.MeshStandardMaterial({vertexColors:true}),lend=new T.Mesh(new T.BufferGeometry(),paint);lend.name='island-chunk-0:0:x';lend.userData.pieces={kinds:['palm'],starts:[0]};scene.add(lend);
const town={obstacles:[],roofObstacles:[],assets:[],propSpecs:[],visible:true,setVisible(v){this.visible=v;},dispose(){this.gone=true;}},run=g=>{for(;;){const r=g.next();if(r.done)return r.value;}};
// the palms alone; what grows round them in the same pieces: tests/cove-plants.cjs. Their ground is drawn a tenth of a metre under the height one walks at, bank and headland alike
const ground=C.drawn;for(const p of all)assert(Math.abs(ground(p.x,p.z)+.1-C.coveGround(p.x,p.z))<1e-9);
let near2=3600;const t0=performance.now(),made=run(P.plantPalms(scene,town,ground,()=>near2)),ms=performance.now()-t0;assert(made&&made.meshes.length);

// ---- 3. shape, 4. price ----
let far=0,near=0,most=[0,0],corners=0,low=[9,''];
made.grown.forEach((q,k)=>{const p=all[k],t=tip(p),part=l=>q.parts.filter(r=>r.lod===l).reduce((a,r)=>a+r.idx.length/3,0),f=part(1)+part(0),n=part(2)+part(0);far+=f;near+=n;most=[Math.max(most[0],f),Math.max(most[1],n)];corners+=q.parts.reduce((a,r)=>a+r.n,0);
 assert(Math.hypot(q.record.x-t.x,q.record.z-t.z)<1e-6&&Math.abs(q.record.canopyHeight-q.record.baseY-t.y)<1e-6,p.id+': its crown sits on its tip');
 assert(p.foot<p.tip,p.id+' turns up');if(p.kind==='shore'||p.kind==='water')assert(t.out>=2.7&&t.out<=7.2,p.id+' leans '+t.out.toFixed(1)+' m out');assert(t.y>=5.2,p.id+' is '+t.y.toFixed(1)+' m high');
 for(const r of q.parts){const [pos,nor,col,uv]=r.A.map(a=>a[0]);for(let i=0;i<r.n;i++){for(let w=0;w<3;w++)assert(Number.isFinite(pos[i*3+w])&&Number.isFinite(nor[i*3+w])&&col[i*3+w]>=0);
   if(uv[i*2+1]%1!==0&&r.lod){const x=pos[i*3],z=pos[i*3+2],y=pos[i*3+1];assert(Math.hypot(x-q.record.x,z-q.record.z)<=3.62,p.id+': a frond '+Math.hypot(x-q.record.x,z-q.record.z).toFixed(2)+' m out');const free=dry(x,z)?y-ground(x,z):y+1.1;if(free<low[0])low=[free,p.id];}}}});
// the paint shows one side: a leaf has a triangle for each, everything else (trunk, rings, coconuts, the ribs on the underside) faces the way its light does
for(const [k,q] of made.grown.entries())for(const r of q.parts){const [P,N]=r.A.map(a=>a[0]),key=l=>l.map(i=>[0,1,2].map(w=>P[i*3+w].toFixed(4)).join()).sort().join('|'),T3=[],twin=new Map();
 for(let i=0;i<r.idx.length;i+=3){const l=[r.idx[i],r.idx[i+1],r.idx[i+2]],v=(a,b)=>[0,1,2].map(w=>P[b*3+w]-P[a*3+w]),a=v(l[0],l[1]),b=v(l[0],l[2]),c=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],n=[0,1,2].map(w=>l.reduce((s,i)=>s+N[i*3+w],0)),h=key(l);twin.set(h,(twin.get(h)??0)+1);T3.push([h,c[0]*n[0]+c[1]*n[1]+c[2]*n[2],Math.hypot(...c)*Math.hypot(...n)]);}
 const one=T3.filter(([h])=>twin.get(h)===1),bad=one.filter(([,d,m])=>d<-.05*m);assert(bad.length<=one.length*.02,all[k].id+' (level '+r.lod+'): '+bad.length+' of '+one.length+' one-sided triangles look inwards');}
assert(low[0]>=1.8,'a frond at a head: '+low);assert(most[0]<=358&&most[1]<=900,'a palm: '+most);

// ---- 5. the planting ----
let total=0;for(const m of made.meshes){const g=m.geometry,u=m.userData,ix=g.index.array,n=u.whole;total+=n/3;assert(/^island-chunk--?\d+:\d+:/.test(m.name)&&m.material===paint&&m.castShadow&&m.receiveShadow&&!m.matrixAutoUpdate);
 assert(u.shadowCount+u.lampLod.nearIdx===n&&u.lampLod.farIdx<u.shadowCount);assert(g.index.usage===T.DynamicDrawUsage&&g.index.count>=n+u.lampLod.nearIdx+u.shadowCount-u.lampLod.farIdx,'room for the picture\'s own list');assert.equal(u.pieces.starts.length,u.pieces.kinds.length);let top=0;for(const v of ix)top=Math.max(top,v);assert.equal(top,g.attributes.position.count-1);
 const cam=new T.PerspectiveCamera(60,.5,.1,1e7),c=g.boundingSphere.center,look=(x,y,z,away)=>{cam.position.set(x,y,z);const d=away?-1:1;cam.lookAt(x+d*(c.x-x),y+d*(c.y-y),z+d*(c.z-z));cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();m.onBeforeRender(0,0,cam);return {...g.drawRange};};
 m.onBeforeRender(0,0,new T.OrthographicCamera());assert.equal(g.drawRange.count,0,'a trunk over the water is no land on the shore map');
 // one run at every distance: from far, with all of them in the picture, the plain run at the front; else each palm that is in the picture once and whole, trunk and crown, the crown fine within its reach and plain beyond, and of what is not in it
 // no more than what stands beside it (three metres) or was in it a moment ago (6,000 corners). Nothing at all while none of them is in the picture
 {const own=made.grown.filter((_,k)=>m.name==='island-chunk-'+(all[k].cell==='0:2'?'0:3':all[k].cell)+':cove-palms'),lods=[1,0,2].flatMap(l=>own.flatMap((q,i)=>q.parts.filter(r=>r.lod===l).map(r=>[i,l,r.idx.length]))),whole=(i,l)=>own[i].parts.filter(r=>r.lod===l).reduce((a,r)=>a+r.idx.length,0),ball=own.map(q=>q.box.getBoundingSphere(new T.Sphere()));assert.equal(own.length,u.lampLod.lamps);
  const has=()=>{const n=own.map(()=>[0,0,0]),r=g.drawRange,at=u.pieces.starts;for(let i=r.start;i<r.start+r.count;i++){const v=ix[i];let p=at.length-1;while(at[p]>v)p--;n[lods[p][0]][lods[p][1]]++;}return n;},deep=i=>{const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));return Math.min(...f.planes.map(p=>p.distanceToPoint(ball[i].center)))+ball[i].radius;};
  const right=(where,fine)=>{const l=has();let extra=0;own.forEach((_,i)=>{const d=deep(i),[p,t,f]=[l[i][1],l[i][0],l[i][2]];if(d>=0||t){assert.equal(t,whole(i,0),where+': trunk '+i);const k=fine(i);if(k!==null)assert(k?f===whole(i,2)&&!p:p===whole(i,1)&&!f,where+': crown '+i+' is '+(k?'fine':'plain')+' and nothing else');else assert(f===whole(i,2)&&!p||p===whole(i,1)&&!f,where+': one crown on trunk '+i);}else assert(!p&&!f);if(d<-3)extra+=p+t+f;});assert(extra<=9000,where+': '+extra+' corners of what is not in the picture');};
  near2=1e-3;assert.deepEqual(look(c.x,900,c.z+900),{start:0,count:u.shadowCount});assert.equal(look(c.x,900,c.z+900,true).count,0,'nothing of it in the picture, nothing drawn');
  for(let k=0;k<own.length;k++){const q=own[k].record,r=look(q.x,q.canopyHeight,q.z),v=g.index.version;assert.equal(r.start,n);right('palm '+k+' from its crown',i=>deep(i)>=0?i===k:null);look(q.x+.001,q.canopyHeight,q.z);assert.equal(g.index.version,v,'nothing is written while nothing comes in or changes');}
  near2=1e9;let r=look(c.x,c.y+30,c.z+.01);right('all near',()=>true);assert(r.start+r.count<=g.index.count);for(let a=0;a<40;a++){cam.position.set(c.x,c.y+2,c.z);cam.lookAt(c.x+Math.cos(a*.35),c.y+2,c.z+Math.sin(a*.35));cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();m.onBeforeRender(0,0,cam);if(g.drawRange.count)right('turning '+a,()=>true);}near2=0;assert.deepEqual(look(c.x,900,c.z+900),{start:0,count:u.shadowCount});}
 m.onBeforeShadow();assert.deepEqual({...g.drawRange},{start:0,count:u.shadowCount});m.onAfterShadow();assert.equal(g.drawRange.count,Infinity);
 for(const v of [g.attributes.position,g.attributes.normal,g.attributes.color,g.attributes.uv])assert(v.array instanceof Float32Array);let sway=0;for(let i=0;i<g.attributes.uv.count;i++)if(g.attributes.uv.getY(i)<SWAY_FLAG/2)sway++;assert.equal(sway,g.attributes.uv.count,'every corner knows the wind');}
assert.equal(town.propSpecs.length,all.length);const seen=new Map();for(const s of town.propSpecs){assert(s.kind==='palm'&&s.parts.length>=4&&s.parts.length<=16);let n=0;for(const q of s.parts){n+=q.count;for(let i=q.start;i<q.start+q.count;i++){const k=q.attribute,L=seen.get(k)??seen.set(k,new Uint8Array(k.count)).get(k);assert(!L[i],'two palms share a corner');L[i]=1;const x=k.getX(i),y=k.getY(i),z=k.getZ(i);assert(x>=s.min.x-1e-3&&x<=s.max.x+1e-3&&y>=s.min.y-1e-3&&y<=s.max.y+1e-3&&z>=s.min.z-1e-3&&z<=s.max.z+1e-3);}}assert(n<8000);}
for(const [k,L] of seen)assert(L.every(v=>v),'corners of no palm');
made.grown.forEach((q,k)=>{const p=all[k],line=S.sweepLine(p),rad=S.trunkRadius(p),l=Math.hypot(...p.to),c=p.to[0]/l,s=p.to[1]/l;
 for(let i=0;i<=60;i++){const t=i/60*.985,[a,h,b]=line.at(t),x=p.x+c*a-s*b,z=p.z+s*a+c*b,y=q.foot.y+h,r=rad(t),walk=dry(x,z)?ground(x,z)+.1:-.6,post=q.posts.some(o=>Math.hypot(o.x-x,o.z-z)<o.cornerRadius+.1),beam=q.beams.some(o=>Math.abs(o.x-x)<=o.w/2+.06&&Math.abs(o.z-z)<=o.d/2+.06&&y>o.floor-.06&&y<o.top+.06);
  if(y-r<walk+1.6)assert(post,p.id+': one walks through its trunk at '+t.toFixed(2));if(y-r>walk+2.15)assert(!q.posts.some(o=>Math.hypot(o.x-x,o.z-z)<.05),p.id+': a post under a free arch');assert(post||beam,p.id+': a ball flies through its trunk at '+t.toFixed(2));}
 for(const o of q.beams)assert(Math.max(o.w,o.d)<.9&&o.top>o.floor,p.id+': a piece of trunk one could land on');});
assert.equal(town.assets.length,all.length);town.setVisible(false);assert(made.meshes.every(m=>!m.visible)&&!town.visible);
// nobody is walled in: every place of the beach one could reach before can be reached with the palms there, on foot (.4 m) and on wheels (.75 m)
const B={x0:-130,x1:60,z0:96,z1:236},N=[Math.round((B.x1-B.x0)*2),Math.round((B.z1-B.z0)*2)],open=new Uint8Array(N[0]*N[1]);for(let i=0;i<N[0];i++)for(let j=0;j<N[1];j++)open[i+j*N[0]]=dry(B.x0+i/2,B.z0+j/2)?1:0;
const reach=G=>{const D=new Uint8Array(G.length),Q=[(Math.round((-60-B.x0)*2))+(Math.round((101-B.z0)*2))*N[0]];assert(G[Q[0]]);D[Q[0]]=1;while(Q.length){const v=Q.pop(),i=v%N[0];for(const [d,ok] of [[1,i<N[0]-1],[-1,i>0],[N[0],1],[-N[0],1]]){const w=v+d;if(ok&&w>=0&&w<G.length&&G[w]&&!D[w]){D[w]=1;Q.push(w);}}}return D;},before=reach(open);
for(const [who,r,most] of [['on foot',.4,0],['on wheels',.75,6]]){const G=open.slice();for(const o of town.obstacles){const R=o.cornerRadius+r;for(let i=0;i<N[0];i++)for(let j=0;j<N[1];j++)if(Math.hypot(B.x0+i/2-o.x,B.z0+j/2-o.z)<R)G[i+j*N[0]]=0;}const after=reach(G);let lost=0;for(let v=0;v<G.length;v++)if(before[v]&&G[v]&&!after[v])lost++;assert(lost<=most,who+' '+lost+' places of the beach are shut off');}
town.dispose();assert(town.gone&&made.meshes.every(m=>!m.parent));
{const s=new T.Scene();s.add(new T.Mesh());assert.equal(run(C.plantPalms(s,{...town,propSpecs:[],obstacles:[],roofObstacles:[],assets:[]},()=>0)),null,'no paint, no palms');}

// ---- 6. the switch ----
const files=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(d,e.name)):/\.tsx?$/.test(e.name)?[path.join(d,e.name)]:[]);
for(const f of [...files(path.join(root,'lib')),...files(path.join(root,'components'))]){const s=fs.readFileSync(f,'utf8').replace(/^import type [^;]*;/gm,'')/* a type loads nothing */,n=path.relative(root,f);if(n==='lib/town/shoreWest/plants.ts'||n==='lib/town/shoreWest/near.ts'/* their fine forms, asked for by join.ts alone */||n==='lib/town/shoreWest/sketch.ts'/* a plant's far form, out of plants.ts */)continue;if(n==='lib/town/shoreAll/northGreen.ts'||n==='lib/town/shoreAll/bankGreen.ts'/* the stadium's bank, asked for by northGreen.ts alone */){for(const g of [...files(path.join(root,'lib')),...files(path.join(root,'components'))])if(!/^lib\/town\/shoreAll\//.test(path.relative(root,g)))assert(!/^\s*(?:import|export) (?!type)[^;]*from '[^']*(?:shoreAll'|shoreAll\/index'|northGreen'|bankGreen')/m.test(fs.readFileSync(g,'utf8')),'the raised town comes with ?shore=1 alone: '+g);continue;}/* the north hills, in the raised town's own chunk */if(n==='lib/under/coveShore.ts'){assert(/BAY\?\(await import\('\.\/coveShore'\)\)/.test(fs.readFileSync(path.join(root,'lib/under/underWorld.ts'),'utf8')),'the palms seen from below come with the cove alone');continue;}/* the west cliffs' own chunk, fetched by ?shore=1 alone (tests/cove-plants.cjs, 8) */if(/from '[^']*covePalms'|import\('[^']*covePalms'\)/.test(s))assert.equal(n,'lib/town/shoreHills/index.ts','only the cove\'s own file asks for its palms: '+n);if(/from '[^']*palmSweep'/.test(s))assert(['lib/town/covePalms.ts','lib/town/shoreWest/covePalmKin.ts'/* ?shore=1 alone */].includes(n),n);}
console.log(`palm sweep OK: ${all.length} palms (${water.length} over the water), a palm at most ${most[0]} triangles from far and in the shadows, ${most[1]} from near; all ${far} / ${near}, ${corners} corners in ${made.meshes.length} pieces, ${town.obstacles.length} posts, ${town.roofObstacles.length} pieces of trunk in the air, lowest frond ${low[0].toFixed(2)} m over the ground (${low[1]}), planted in ${ms.toFixed(0)} ms`);
