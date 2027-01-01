// The still animals of the baked island: where each one stands (from the kits' own data), the box its triangles are folded in, and a check on the real built world.
// node scripts/animals/places.cjs [write]   writes lib/town/animals/places.data.ts and cuts.data.ts   (20 s, builds the island in Node)
const path=require('node:path'),fs=require('node:fs'),{groundWorld,base}=require('../../tests/lib/ground-world.cjs');
const f2=v=>+v.toFixed(3);
/** A crab's feet and a swimming duck's belly lie under the floor of their row. */const deep=e=>e.kind==='crab'?.1:e.kind==='duck-water'?.3:0;
/** The two data files. Fields of a cut: x, y (floor), z, lowest top, half width, height, y of a starfish's middle (0 = no starfish). */
function write(out){const rows=k=>out.filter(e=>e.kind===k),line=(e,look,more=[])=>'['+[e.x,e.y,e.z,e.yaw%6.283,look,...more].map(f2).join(',')+']',J=l=>'['+l.join(',')+']';
 const still={pigeon:rows('pigeon').map((e,i)=>line(e,[0,1,0,4,0,2,1,0,3,0,1,0,4,1,0,0,2,1,0,3,0][i%21])),gull:rows('gull').map(e=>line(e,0)),duckWater:rows('duck-water').map(e=>line(e,e.white?2:e.drake?0:1)),duckBank:rows('duck-bank').map(e=>line(e,e.white?2:e.drake?0:1)),songbird:rows('songbird').map((e,i)=>line(e,i%3)),crab:rows('crab').map((e,i)=>line(e,i%3))};
 const head='/** Written by scripts/animals/places.cjs from the kits of the baked island. Do not edit. */\n';
 fs.writeFileSync(base+'/lib/town/animals/places.data.ts',head+'/** x, y, z, yaw, which of the kind\'s looks */\nexport const STILL={'+Object.entries(still).map(([k,v])=>k+':'+J(v)).join(',\n ')+'} as const;\n');
 fs.writeFileSync(base+'/lib/town/animals/cuts.data.ts',head+'/** x, floor, z, the lowest top a triangle must have, half width, height, height of a starfish\'s middle (0: another animal) */\nexport const CUTS:readonly (readonly number[])[]=['+out.filter(e=>e.r!==undefined).map(e=>J([e.x,e.y-deep(e),e.z,e.kind==='starfish'?e.y+e.top*.8:deep(e)?e.y-deep(e)/2:e.y+.03,e.r,e.h+deep(e),e.top?e.y+e.top:0].map(f2))).join(',')+'];\n');}
if(process.argv[3]){write(JSON.parse(fs.readFileSync(process.argv[3],'utf8')));process.exit(0);}
(async()=>{const W=await groundWorld('?look=comic&lag_stadium2=1'),{L,T,world,scene}=W,D=require('../../tests/lib/drawn.cjs').triangles(T,scene);
 const P=L('lib/town/comicProps.ts'),{rnd,seedAt}=P,Z=L('lib/town/comicPlazaDress.ts'),H=L('lib/town/comicHarbourDress.ts'),K=L('lib/town/comicParkDress.ts'),B=L('lib/town/comicBeachDress.ts'),E=L('lib/town/elevation.ts'),lift=(x,z)=>E.regionLift(x,z);
 const out=[],turn=(x,z,yaw,lx,lz)=>[x+lx*Math.cos(yaw)+lz*Math.sin(yaw),z-lx*Math.sin(yaw)+lz*Math.cos(yaw)];
 const add=(kind,row,yaw,y,lx,ly,lz,own,r,h,tris,more={})=>{const [x,z]=turn(row[1],row[2],yaw,lx,lz);out.push({kind,x:f2(x),y:f2(y+ly),z:f2(z),yaw:f2(yaw+own),r,h,tris,...more});};
 for(const d of Z.COMIC_PLAZAS)for(const row of d.rows)if(row[0]==='pigeons'&&Z.PLAZA_TIER.pigeons<=d.density){const s=seedAt(row[1],row[2]),n=row[4]??5,R=row[5]??.9;for(let i=0;i<n;i++){const a=rnd(s,i)*6.28,q=Math.sqrt(rnd(s,i+20))*R;add('pigeon',row,row[3]??0,d.floor+lift(row[1],row[2]),Math.sin(a)*q,0,Math.cos(a)*q,rnd(s,i+40)*6.28,.37,.42,84);}}
 for(const d of H.COMIC_HARBOUR)for(const row of d.rows)if(/^gull/.test(row[0])&&H.HARBOUR_TIER[row[0]]<=d.density){const s=seedAt(row[1],row[2]),on=row[0]==='gullOn',h=(row[4]??(on?1.08:1.3))+(on?0:.04);add('gull',row,row[3]??0,d.floor+lift(row[1],row[2]),0,h,0,rnd(s,1)*6.28,.4,.4,124);}
 for(const d of K.COMIC_PARKS)for(const row of d.rows){if(K.PARK_TIER[row[0]]>d.density)continue;const s=seedAt(row[1],row[2]),y=(d.ground?d.ground(row[1],row[2]):K.PARK_ON_WATER.has(row[0])?-.015:K.PARK_LAWN_Y)+lift(row[1],row[2]);
  if(row[0]==='ducks'||row[0]==='swim'){const n=row[4]??3,swim=row[0]==='swim',white=rnd(s,1)>.7;for(let i=0;i<n;i++){const a=i*2.3+rnd(s,2)*6,q=i?.5+.4*rnd(s,3+i):0;add(swim?'duck-water':'duck-bank',row,row[3]??0,y,Math.cos(a)*q,0,Math.sin(a)*q,rnd(s,10+i)*6.28,.40,swim?.42:.52,swim?60:84,{white,drake:!white&&i%2===0});}}
  if(row[0]==='birdbox'){const h=row[4]??2.4;if(rnd(s,2)>.5)add('songbird',row,row[3]??0,y,.02,h+.37,0,0,.12,.13,26,{post:f2(h)});else out.push({kind:'(box without a bird)',x:row[1],z:row[2],y:f2(y+h),yaw:row[3]??0});}}
 for(const d of B.COMIC_BEACHES)for(const row of [...d.rows,...B.shoreRows(d)]){const [kit,x,z,yaw=0,a]=row,s=seedAt(x,z);
  if(kit==='crab')add('crab',row,yaw,0,0,0,0,0,.45*(a??1),.36*(a??1),0,{s:a??1,beach:d.id});
  if(kit==='starfish'){const r=a??.24;add('starfish',row,yaw,0,0,0,0,0,r*1.2,r*.33,10,{top:f2(r*.3),beach:d.id});}
  if(kit==='tide'&&rnd(s,4)>.6){const R=a??.9,aa=rnd(s,40)*6.28,q=R*(.25+.75*rnd(s,41)),r=.2+rnd(s,41)*.06;add('starfish',row,yaw,0,Math.cos(aa)*q,0,Math.sin(aa)*q,0,r*1.2,r*.33,10,{top:f2(r*.3),beach:d.id});}}
 // on the real build: which triangles lie in the box
 for(const e of out){if(e.r===undefined)continue;let n=0,lo=1e9,hi=-1e9;const lowest=e.y-.03,need=e.kind==='starfish'?e.y+e.top*.8:e.y+.03;const S=new Map();
  D.near(e.x-e.r,e.x+e.r,e.z-e.r,e.z+e.r,t=>{const i=t*9;let top=-1e9;for(let k=0;k<3;k++){const x=D.P[i+k*3],y=D.P[i+k*3+1],z=D.P[i+k*3+2];if(Math.abs(x-e.x)>e.r||Math.abs(z-e.z)>e.r||y<lowest||y>e.y+e.h)return;top=Math.max(top,y);}if(top<need)return;n++;lo=Math.min(lo,D.P[i+1]);hi=Math.max(hi,top);S.set(D.names[D.M[t]],(S.get(D.names[D.M[t]])||0)+1);});
  e.found=n;e.where=[...S].map(q=>q.join(':')).join(' ');}
 const c={};for(const e of out)c[e.kind]=(c[e.kind]||0)+1;console.log(JSON.stringify(c));for(const e of out)if(e.kind!=='starfish')console.log(e.kind,e.x,e.y,e.z,'yaw',e.yaw,'want',e.tris,'found',e.found,e.where||'');
 const st=out.filter(e=>e.kind==='starfish');console.log('starfish',st.map(e=>e.beach[0]+Math.round(e.x)+','+Math.round(e.z)+':'+e.found).join(' '));
 if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify(out));if(process.argv[2]==='write')write(out);
})().catch(e=>{console.error(String(e.stack||e).slice(0,900));process.exit(1);});
