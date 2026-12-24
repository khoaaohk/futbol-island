// A new wave may not make anything new: the mesh of the water, the foam and the mist are moved to its height and tunnel, and must then be exactly the ones that would have been built for it.
const assert=require('assert');const {load}=require('../scripts/surf/bundle.cjs');
const W=load('lib/surf/surfWave.ts'),F=load('lib/surf/surfFoam.ts'),M=load('lib/surf/surfMist.ts'),L=load('lib/surf/surfLight.ts'),R=load('lib/surf/rideWaves.ts');
const spec=(H,tunnelLen,hollow,dir=1)=>({H,tunnelLen,hollow,peelSpeed:6,dir}),light=[-.4,.19],list=[spec(1.3,3.8,1),spec(2.4,2.6,1),spec(2.8,3.4,1),spec(5.7,3.2,.9),spec(6.6,4.2,1,-1),spec(9.2,3.4,.9)];
const same=(a,b,what)=>{const g=a.geometry,h=b.geometry;assert.deepStrictEqual(Object.keys(g.attributes),Object.keys(h.attributes));for(const k in g.attributes)assert.deepStrictEqual(g.attributes[k].array,h.attributes[k].array,what+' '+k);assert.deepStrictEqual(g.index.array,h.index.array,what+' index');assert.deepStrictEqual(g.groups.map(q=>[q.start,q.count,q.materialIndex]),h.groups.map(q=>[q.start,q.count,q.materialIndex]),what+' groups');};
for(const tier of [0,1,2]){const U=L.surfUniforms(),V=L.surfUniforms(),w=new W.SurfWave(U,tier,list[0],light),f=new F.SurfFoam(U,tier,list[0]),m=new M.SurfMist(U,tier,list[0]),was=[w.mesh,...f.group.children,m.mesh].map(o=>o.geometry);
 for(const s of [...list,...list.slice().reverse()]){w.setSpec(s,light);f.setSpec(s);m.setSpec(s);const what=`tier ${tier} H ${s.H} tunnel ${s.tunnelLen}`;
  same(w.mesh,new W.SurfWave(V,tier,s,light).mesh,'wave '+what);same(f.group.children[0],new F.SurfFoam(V,tier,s).group.children[0],'foam '+what);same(m.mesh,new M.SurfMist(V,tier,s).mesh,'mist '+what);
  assert.deepStrictEqual(U.uWaveTab.value.image.data,V.uWaveTab.value.image.data);assert.deepStrictEqual(U.uWaveArc.value.image.data,V.uWaveArc.value.image.data);assert.deepStrictEqual(U.uWave.value,V.uWave.value);
  assert.ok([w.mesh,...f.group.children,m.mesh].every((o,i)=>o.geometry===was[i]),'nothing made anew: '+what);}
 // the same curve and light again: no picture is sent to the chip
 const v=U.uWaveTab.value.version;w.setSpec({...list[0],H:3},light);w.setSpec({...list[0],H:4},light);assert.ok(U.uWaveTab.value.version<=v+1,'curves sent once');}
// the same from below
{const D=load('lib/surf/duckWater.ts'),b=D.createBelly(D.duckUniforms(L.surfUniforms())),g=(b.size(3),b.mesh.geometry);for(const H of [1.3,9.2,2.4,5.7]){b.size(H);assert.strictEqual(b.mesh.geometry,g);assert.strictEqual(b.skin.geometry,g);assert.deepStrictEqual(g.attributes.position.array,D.bellyGeometry(H).attributes.position.array);}}
// every tunnel and curve a visit can send is known before
const rnd=R.seeded(3);for(let i=0;i<200;i++){const q=R.pickWave(i%4,'',rnd,1,1).spec;assert.ok(R.TUNNELS.includes(q.tunnelLen)&&R.HOLLOWS.includes(q.hollow));}
// the words of a picture: toLocaleString and Intl load language tables at their first use, 45 to 60 ms in the middle of a ride (SurfEnd is outside the ride)
const fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'..');for(const f of [...fs.readdirSync(path.join(root,'lib/surf')).map(f=>'lib/surf/'+f),'components/surf/SurfHud.tsx'])assert.ok(!/\.toLocale\w*\(|\bIntl\./.test(fs.readFileSync(path.join(root,f),'utf8')),f+' asks for the language tables during a ride');
// the ride on the window is for tests only: every file goes through testHook.ts, which a production build leaves empty
for(const d of ['lib/surf','components/surf'])for(const f of fs.readdirSync(path.join(root,d)))if(f!=='testHook.ts')assert.ok(!/__surfRide?\b/.test(fs.readFileSync(path.join(root,d,f),'utf8')),d+'/'+f+' puts the ride on the window: use showRide / hideRide of testHook.ts');
const {points}=load('lib/surf/rideCoach.ts');for(const v of [0,7,999,1000,12345,1234567])assert.strictEqual(points(v),v.toLocaleString('en-US'));
console.log('ok a new wave moves the meshes it finds: 3 weights, 12 changes each');process.exit(0);
