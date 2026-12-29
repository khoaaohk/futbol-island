// The town's paint batches (lib/town/world.ts, Dec 29 2026, comic look): one paint in one cell is one draw.
//  1. nothing that does not cast keeps a batch of its own beside the casting batch of its paint and cell (three with far lamps apart);
//  2. the fold changes no picture: the same triangles are drawn, the same ones are in the shadow pass (a few late kerb pieces fewer);
//  3. roofs and lawns are guests: with them the island has fewer batches than the release before them (993), and no big one more;
//  4. a folded batch still draws as one range: what casts first, then what does not, then the kerb, then what is only drawn from near.
const assert=require('node:assert/strict'),path=require('node:path'),base=path.resolve(__dirname,'..'),{loadIslandWorld}=require('../scripts/island-world-load.cjs');
const read=async extra=>{const {scene}=await loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'+extra}),rows=[];scene.traverse(o=>{if(!o.isMesh||!o.name.startsWith('island-chunk-'))return;const g=o.geometry,all=g.index?g.index.count:g.attributes.position.count;rows.push({name:o.name.slice(13),mat:o.material.uuid,cast:o.castShadow,all,shadow:o.userData.shadowCount??all,lod:o.userData.lampLod,corners:g.attributes.position.count,range:g.drawRange.count,pieces:o.userData.pieces,before:o.onBeforeShadow,after:o.onAfterShadow,g});});return rows;};
(async()=>{const now=await read(''),was=await read('&dev_trim_fold=0'),sum=(l,f)=>l.reduce((s,x)=>s+f(x),0);
 const use=new Map();for(const x of now)use.set(x.mat,(use.get(x.mat)??0)+1);const paint=[...use].sort((a,b)=>b[1]-a[1])[0][0],names=new Set(now.map(x=>x.name));
 // 1
 const beside=now.filter(x=>x.mat===paint&&x.name.endsWith(':false')&&names.has(x.name.slice(0,-5)+'true'));assert.deepEqual(beside.filter(x=>!x.lod?.farIdx).map(x=>x.name),[],'two draws for one paint in one cell');assert.ok(beside.length<=3,beside.length+' batches stay apart (a far lamp in them must come first in the draw, where it would cast)');
 // 2
 assert.equal(sum(now,x=>x.all),sum(was,x=>x.all),'the same triangles are drawn');const a=sum(now,x=>x.cast?x.shadow:0)/3,b=sum(was,x=>x.cast?x.shadow:0)/3;assert.ok(a<=b&&b-a<2000,`shadow triangles ${b} -> ${a}`);
 // 3
 assert.ok(now.length<was.length-60,`${was.length} -> ${now.length} batches`);assert.ok(now.length<=960,`${now.length} batches (release before: 993)`);assert.ok(now.filter(x=>x.name.endsWith(':cd')).length<=79,'no new batch of casting dressing');assert.ok(now.filter(x=>x.corners>65535).length<=4,'no more batches that need long indices');
 // 4
 let folded=0;for(const x of now){if(!x.cast||x.shadow===x.all)continue;const near=x.lod?.nearIdx??0;assert.ok(x.shadow<=x.all-near,x.name+': what is near only never casts');x.before.call({},null);assert.equal(x.g.drawRange.count,x.shadow,x.name+': the shadow pass stops before what does not cast');x.after.call({},null);assert.equal(x.g.drawRange.count,Infinity);assert.equal(x.pieces.starts.length,x.pieces.kinds.length);for(let i=1;i<x.pieces.starts.length;i++)assert.ok(x.pieces.starts[i]>x.pieces.starts[i-1],'pieces in order');folded++;}
 assert.ok(folded>100,folded+' batches stop their shadow early');
 console.log(`town batches passed: ${was.length} -> ${now.length} batches, ${Math.round(sum(now,x=>x.all)/3)} triangles, shadow ${b} -> ${a}`);
})().catch(e=>{console.error(e);process.exit(1);});
