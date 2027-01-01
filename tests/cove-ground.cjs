#!/usr/bin/env node
// The south cove's ground (?cove=1, lib/town/shoreHills): what others build on, and what a player does there.
//  1. the shore line, the headland's ring and the whole coast are the ones the water, the palms and the sea floor were made for
//  2. everybody gets everywhere: the whole headland from the beach, no step a walker or a bike stops at; the trail, the back way, the gully
//  3. off the lookout into deep water, never onto rock, a stone or land; no jump where there is no water
//  4. the wheels roll on the turf and sink in on the sand; beach finds lie on the sand; the sea's animals swim clear of the headland
//  5. 4,300 triangles for all of it, with what the lifted pieces add (about 1,500 of them the bank's sheet, bankSheet.ts; cutting the island's own sand cost 11,974)
//  6. no cut edge where the new ground meets the old sand
// Dec 30 2026. usage: node tests/cove-ground.cjs [-v]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),ts=require('typescript');
const base=path.resolve(process.env.COVE_ROOT||path.join(__dirname,'..')),seen=new Map(),at=p=>[p+'.ts',p+'.tsx',p+'/index.ts',p].find(q=>fs.existsSync(q)&&fs.statSync(q).isFile());
function load(f){f=path.resolve(base,f);if(seen.has(f))return seen.get(f).exports;const m={exports:{}};seen.set(f,m);if(f.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(f,'utf8'));return m.exports;}
 new Function('exports','module','require',ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText)(m.exports,m,id=>id.startsWith('@/')?load(at(path.join(base,id.slice(2)))):id.startsWith('.')?load(at(path.resolve(path.dirname(f),id))):require(id));return m.exports;}
load('lib/town/shoreHills/island.ts');const C=load('lib/town/shoreHills/index.ts');globalThis.__fiCove=C;
// 1
const hash=l=>crypto.createHash('sha1').update(l.map(p=>(p.x??p[0]).toFixed(3)+','+(p.z??p[1]).toFixed(3)).join(' ')).digest('hex').slice(0,12),marks={shore:hash(C.coveShore()),ring:hash(C.newLand()),coast:hash(C.wholeCoast())};if(process.argv.includes('-v'))console.log(JSON.stringify(marks));if(process.argv.includes('--marks'))process.exit(0);
assert.deepEqual(marks,{shore:'d06f17408623',ring:'3673ed91e1ef',coast:'ae20fb7aaa9a'},'the shore line moved: bake the shore, the sea floor and the palms again, then write the new marks here');
const S=load('lib/town/shoreline.ts'),E=load('lib/town/elevation.ts'),J=load('lib/town/shoreHills/leap.ts'),H=load('lib/town/shoreHills/headland.ts'),D=load('lib/town/water/waterDepth.ts');
// 2
const land=(x,z)=>E.insidePolygon(S.ISLAND_SHORE,x,z)||C.standsOnHeadland(x,z),st=.4,key=(i,j)=>i*1000+j,been=new Set(),q=[[45,412]];been.add(key(45,412));
while(q.length){const [i,j]=q.pop(),h=C.coveGround(i*st,j*st);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=i+a,v=j+b,X=u*st,Z=v*st;if(X<-40||X>50||Z<150||Z>240||been.has(key(u,v))||!land(X,Z)||Math.abs(C.coveGround(X,Z)-h)>.55)continue;been.add(key(u,v));q.push([u,v]);}}
const on=(x,z)=>been.has(key(Math.round(x/st),Math.round(z/st)));let all=0,miss=0;for(let x=-36;x<40;x+=.8)for(let z=180;z<236;z+=.8)if(C.standsOnHeadland(x,z)){all++;if(!on(x,z))miss++;}
assert.ok(all>2500&&miss<=4,`headland: ${miss} of ${all} places cannot be reached on foot`);
const slope=l=>{let m=0,p=null;for(let i=1;i<l.length;i++)for(let k=0;k<12;k++){const x=l[i-1][0]+(l[i][0]-l[i-1][0])*k/12,z=l[i-1][1]+(l[i][1]-l[i-1][1])*k/12,h=C.coveGround(x,z);if(p)m=Math.max(m,Math.abs(h-p[2])/Math.max(.01,Math.hypot(x-p[0],z-p[1])));p=[x,z,h];}return m;};
for(const t of C.TRAILS)assert.ok(slope(t.line)<.6,'a trail is steep: '+slope(t.line).toFixed(2));assert.ok(slope(C.GULLY.line)<.8,'the gully is steep');assert.ok(on(C.LOOKOUT.x,C.LOOKOUT.z)&&C.coveGround(C.LOOKOUT.x,C.LOOKOUT.z)>9.5,'the lookout');
// 3
let jumps=0;for(let a=0;a<72;a++){const c=Math.cos(a*Math.PI/36),s=Math.sin(a*Math.PI/36);let x=-22,z=219.6;while(C.standsOnHeadland(x+c*.1,z+s*.1)&&Math.hypot(x+22,z-219.6)<60){x+=c*.1;z+=s*.1;}
 let p=null;for(let k=0;k<20&&!p;k++)p=J.planLeap(1/60,{x,z},c,s,{x:c*3,z:s*3},a%2?'walk':'bike',C.coveGround(x,z),{stands:C.standsOnHeadland,solid:C.solidAt,splash:D.canSplashDown});if(!p)continue;jumps++;
 assert.ok(D.canSplashDown(p.toX,p.toZ)&&!C.swimWallAt(p.toX,p.toZ)&&C.newLandDistance(p.toX,p.toZ)>=2,`a jump ends at ${p.toX.toFixed(1)}, ${p.toZ.toFixed(1)}`);for(const [u,w,,r] of H.HEADLAND_STONES)assert.ok(Math.hypot(p.toX-u,p.toZ-w)>r+.9,'a jump ends on a stone');}
assert.ok(jumps>=40&&jumps<72,jumps+' of 72 ways off the lookout end in a jump');
// 4
const N=load('lib/town/rideSand.ts').naturalSand;assert.ok(N(-2,203)&&!N(-8,213)&&!N(-24.4,220.2)&&N(0,125),'sand and turf under the wheels');
const B=load('lib/town/beachcombing.ts'),w={blocked:()=>false,paved:()=>false},zone=B.BEACH_ZONES.find(z=>z.id==='south-beach'),cs=B.zoneCandidates(zone).filter(c=>B.spotOk(c,w));assert.ok(cs.length>60);for(const c of cs)assert.ok(Math.abs(c.y-(C.coveGround(c.x,c.z)||0)+.105)<.01,'a beach find under the ground');
const A=load('lib/town/seaLifeAreas.ts'),near=[...A.OPEN_SEA_RAY_LOOPS,...A.OPEN_SEA_WHALE_LOOPS,...A.ZONE_LIFE_LOOPS,...load('lib/town/mantaLoops.ts').MANTA_LOOPS,...load('lib/town/coralCay.ts').SHARK_LOOPS];for(const l of near)for(const p of l.points)assert.ok(C.newLandDistance(p.x,p.z)>5&&!C.onNewLand(p.x,p.z),l.id+' swims into the headland');
// 5
const mesh=C.layCove();for(const v of mesh.pos)assert.ok(Number.isFinite(v));for(const i of mesh.index)assert.ok(i*3<mesh.pos.length);const tris=mesh.index.length/3;assert.ok(tris+880<=4300,`${tris} triangles and 880 in the lifted pieces`);
// 6 the new ground's edges on the old sand: the hill's grass has run out there (only the bank's belt goes on), and bare sand is lit as the bank's sheet beside it
const G=load('lib/town/shoreHills/ground.ts');for(const p of G.border()){if(p.kind!==2)continue;const g=G.grass(p.x,p.z,G.skin(p.x,p.z)),b=G.crestGrass(p.x,p.z);assert.ok(g<=Math.max(b,-1)+.05,`grass is cut off at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
 const n=G.bankNormal(p.x,p.z);if(g<-.6)for(let i=0;i<mesh.pos.length;i+=3)if(mesh.mix[i/3*4+3]>0&&Math.hypot(mesh.pos[i]-p.x,mesh.pos[i+2]-p.z)<.01)assert.ok(mesh.nor[i]*n[0]+mesh.nor[i+1]*n[1]+mesh.nor[i+2]*n[2]>.98,`a seam in the sand at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);}
// 7 what stops a swimmer is what is drawn: open sand lets one ashore along its whole length (Dec 30 2026: the old rock line still stood there, unseen, at x 26 to 30), rock does not
{const R=(()=>{const L=G.rockLoft().cols,H2=load('lib/town/shoreHills/headland.ts');return (x,z)=>{let b=1e9;for(let i=0;i<L.length;i++)if(H2.rockPair(i)){const p=L[i].pts[3],q=L[(i+1)%L.length].pts[3],dx=q[0]-p[0],dz=q[2]-p[2],t=Math.max(0,Math.min(1,((x-p[0])*dx+(z-p[2])*dz)/(dx*dx+dz*dz)));b=Math.min(b,Math.hypot(x-p[0]-dx*t,z-p[2]-dz*t));}for(const [u,w,r] of H2.SOLID)b=Math.min(b,Math.hypot(x-u,z-w)-r);return b;};})();let ways=0,shut=0;
 for(let x=-34;x<40;x+=.25)for(let z=226;z<237;z+=.25){const w=C.swimWallAt(x,z),r=R(x,z);if(w){assert.ok(r<1.7,`a wall nobody sees at ${x}, ${z}: the rock is ${r.toFixed(1)} m away`);shut++;}}
 for(const [x0,x1] of [[2.9,5.6],[29,36]])for(let x=x0;x<=x1;x+=.1){for(let z=237;z>229.5;z-=.1){assert.ok(!C.swimWallAt(x,z),`no way ashore at ${x.toFixed(1)}, ${z.toFixed(1)}`);if(C.onNewLand(x,z))assert.ok(C.standsOnHeadland(x,z),`no footing at ${x.toFixed(1)}, ${z.toFixed(1)}`);}ways++;}
 for(const x of [-28,-20,-10,-3,11,15,19,23,25.5]){let hit=false;for(let z=237;z>229;z-=.1)hit||=C.swimWallAt(x,z);assert.ok(hit,'a swimmer goes through the rock at x '+x);}assert.ok(ways>90&&shut>300,ways+' '+shut);}
console.log(`cove-ground: ok, ${all-miss} of ${all} places reached, ${jumps} of 72 ways off the lookout end in the sea, ${cs.length} beach finds, ${tris} triangles`);
