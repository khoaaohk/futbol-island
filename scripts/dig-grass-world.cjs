// The built island as triangles on a grid, for the buried marks in the grass (Jan 1 2027): scripts/bake-dig-grass.cjs picks the places with it,
// tests/digging.cjs looks at them again. The shipped look: comic, the big stadium, the raised shore. The mainland's sheets come from
// fields.ts, which buildTown does not build.
const path=require('path'),{loadIslandWorld}=require('./island-world-load.cjs');
const CELL=4,SKIP=/ocean|sky|water|night-pool|sea-/;
async function loadDigWorld(base=path.resolve(__dirname,'..'),opts={}){
 const W=await loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1&shore=1',...opts}),{T,L,scene}=W;
 L('lib/town/fields.ts').buildFormatFields(scene);scene.updateMatrixWorld(true);
 const meshes=[],cells=new Map(),v=new T.Vector3(),m=new T.Matrix4();let cap=1<<20,n=0,tri=new Float32Array(cap*9),of=new Uint16Array(cap);
 const addMesh=(o,M,id)=>{const g=o.geometry,p=g.attributes.position,ix=g.index,c=ix?ix.count:p.count,from=Math.max(0,g.drawRange.start),to=Math.min(c,g.drawRange.start+g.drawRange.count),a=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(M);a[i*3]=v.x;a[i*3+1]=v.y;a[i*3+2]=v.z;}
  for(let i=from;i+2<to;i+=3){if(n===cap){cap*=2;const t=new Float32Array(cap*9);t.set(tri);tri=t;const q=new Uint16Array(cap);q.set(of);of=q;}
   let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let k=0;k<3;k++){const j=(ix?ix.getX(i+k):i+k)*3,o9=n*9+k*3;tri[o9]=a[j];tri[o9+1]=a[j+1];tri[o9+2]=a[j+2];x0=Math.min(x0,a[j]);x1=Math.max(x1,a[j]);z0=Math.min(z0,a[j+2]);z1=Math.max(z1,a[j+2]);}
   if(!(x1-x0<900&&z1-z0<900))continue;of[n]=id;for(let cx=Math.floor(x0/CELL);cx<=Math.floor(x1/CELL);cx++)for(let cz=Math.floor(z0/CELL);cz<=Math.floor(z1/CELL);cz++){const key=cx*4096+cz;let q=cells.get(key);if(!q)cells.set(key,q=[]);q.push(n);}n++;}};
 scene.traverse(o=>{if(!o.isMesh||!o.geometry.attributes.position||SKIP.test(o.name))return;for(let p=o;p;p=p.parent)if(!p.visible)return;const id=meshes.push(o.name||'(no name)')-1;
  if(o.isInstancedMesh)for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);addMesh(o,m,id);}else addMesh(o,o.matrixWorld,id);});
 /** What a plumb line at (x, z) meets, the highest first: [height, mesh name]. */
 function plumb(x,z){const out=[];for(const t of cells.get(Math.floor(x/CELL)*4096+Math.floor(z/CELL))??[]){const o=t*9,ax=tri[o],az=tri[o+2],bx=tri[o+3],bz=tri[o+5],cx=tri[o+6],cz=tri[o+8],d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-9)continue;
   const a=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,b=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d,c=1-a-b;if(a>=-1e-5&&b>=-1e-5&&c>=-1e-5)out.push([a*tri[o+1]+b*tri[o+4]+c*tri[o+7],meshes[of[t]]]);}
  return out.sort((p,q)=>q[0]-p[0]);}
 const seg=(x,z,ax,az,bx,bz)=>{const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-ax-t*dx,z-az-t*dz);};
 /** Names of what stands within r of (x, z) between two heights over the plane there (`ground(x, z)`), the ground's own sheets not counted. */
 function standing(x,z,r,lo,hi,ground,sheet){const seen=new Set();for(let cx=Math.floor((x-r)/CELL);cx<=Math.floor((x+r)/CELL);cx++)for(let cz=Math.floor((z-r)/CELL);cz<=Math.floor((z+r)/CELL);cz++)for(const t of cells.get(cx*4096+cz)??[]){const name=meshes[of[t]];if(seen.has(name)||sheet(name))continue;
   const o=t*9,y0=Math.min(tri[o+1],tri[o+4],tri[o+7]),y1=Math.max(tri[o+1],tri[o+4],tri[o+7]),g=ground(x,z);if(y1<g+lo||y0>g+hi)continue;
   if(Math.min(seg(x,z,tri[o],tri[o+2],tri[o+3],tri[o+5]),seg(x,z,tri[o+3],tri[o+5],tri[o+6],tri[o+8]),seg(x,z,tri[o+6],tri[o+8],tri[o],tri[o+2]))<r)seen.add(name);}
  for(let k=0;k<9;k++){const a=k*.7854,q=k?r*.7:0;for(const [y,name] of plumb(x+Math.cos(a)*q,z+Math.sin(a)*q)){const e=y-ground(x,z);if(e>lo&&e<hi&&!sheet(name))seen.add(name);}}
  return [...seen];}
 return {...W,plumb,standing,meshes,triangles:n};
}
/** Every {x, z} in the tables of what Town mounts beside the built world: people, machines, balls, stalls, jobs, insects, flowers, trees with fruit. */
function mountedPoints(L){const out=[],seen=new Set(),walk=(v,d,src)=>{if(!v||typeof v!=='object'||d>6||seen.has(v))return;seen.add(v);if(typeof v.x==='number'&&typeof v.z==='number')out.push({x:v.x,z:v.z,r:typeof v.r==='number'&&v.r<4?v.r:1.2,src});else if(Array.isArray(v)&&v.length>=2&&v.length<=3&&v.every(q=>typeof q==='number'))out.push({x:v[0],z:v[v.length-1],r:1.2,src});for(const k of Object.keys(v))walk(v[k],d+1,src);};
 const missing=[];for(const [f,names] of Object.entries(MOUNTED)){let m;try{m=L(f);}catch(e){missing.push(f+': '+e.message);continue;}for(const n of names){const v=m[n];if(v===undefined){missing.push(f+' '+n);continue;}try{walk(typeof v==='function'?v():v,0,n);}catch(e){missing.push(f+' '+n+': '+e.message);}}}
 // the planting Town mounts on the raised shore (rows [kind, x, z, size ...] and palms {x, z}): a fern stood in a mark by the stadium bank (Jan 1 2027)
 const rows=[['shoreAll/bankGreen','bankSpots'],['shoreWest/plants','WEST_SPOTS'],['shoreAll/isleBanks','isleSpots'],['shoreAll/northGreen','northPlants'],['shoreAll/eastGreen','EAST_PLANTS']],palms=[['shoreAll/bankGreen','bankPalms'],['shoreAll/eastGreen','eastPalms'],['shoreAll/isleBanks','islePalms'],['shoreAll/northBeachPalms','northBeachPalms'],['shoreAll/northGreen','northPalms'],['shoreAll/northGreen','northRocks'],['shoreAll/eastGreen','EAST_ROCKS']];
 for(const [list,plant] of [[rows,true],[palms,false]])for(const [f,n] of list){let v;try{v=L('lib/town/'+f+'.ts')[n];if(typeof v==='function')v=v();}catch(e){missing.push(f+' '+n+': '+e.message);continue;}if(!v?.length){missing.push(f+' '+n);continue;}for(const q of v)out.push(plant?{x:q[1],z:q[2],r:q[3]*.6,src:n}:{x:q.x,z:q.z,r:q.r??.4,src:n});}
 return {points:out,missing};}
const MOUNTED={'lib/town/coralCayNpcs.ts':['CORAL_CAY_NPCS'],'lib/town/summitIsleNpcs.ts':['SUMMIT_ISLE_NPCS'],'lib/town/stadiumNpcs.ts':['STADIUM_NPCS'],'lib/town/stationNpcs.ts':['STATION_NPCS'],'lib/town/townsfolkCast.ts':['TOWNSFOLK_CAST'],'lib/town/practiceNpcs.ts':['PRACTICE_NPCS'],
 'lib/town/coinQuest.ts':['COIN_QUEST'],'lib/town/stadiumBalls.ts':['STADIUM_BALL_SPOTS'],'lib/town/summitBalls.ts':['SUMMIT_BALL_SPOTS','TREE_BALL_TREES'],'lib/gashapon/machines.ts':['islandGashaponMachines'],'lib/town/vendingCatalog.ts':['VENDING_MACHINES'],
 'lib/town/fishing/fishSpots.ts':['FISH_SPOTS','MARKET_STAND'],'lib/town/water/diveSpots.ts':['DIVE_SPOTS'],'lib/town/jobs/jobCatalog.ts':['JOBS'],'lib/town/jobs/bugSpecies.ts':['BUG_HOMES','FIREFLY_HOMES'],'lib/town/shoreWest/tropicLife.ts':['FLOWER_PLACES'],'lib/town/ballCannon.ts':['CANNON'],
 'lib/town/stadiumOrchard.ts':['ORCHARD_LEGACY'],'lib/town/stadium2/landscape.ts':['S2_WAYFIND_SIGNS'],'lib/town/westParkLayout.ts':['PARK_SIGNS','POND_BENCHES'],'lib/town/coralCay.ts':['CAY_LANDMARKS','CAY_HUTS','CAY_HOMES'],'lib/town/summitIsle.ts':['SUMMIT_LANDMARKS']};
module.exports={loadDigWorld,mountedPoints};
