#!/usr/bin/env node
// stadium2-no-leftovers (Y4, Dec 15 2026; owner, iPhone, from a front-row seat: "there is the string of flags on the field"): with the new
// stadium on (lag_stadium2), no OLD-WORLD decoration stands inside the new bowl. The West Steps' bunting line (comicMatchdayDress.ts
// WEST_STEPS, -283.7, -15.2 -> -21.8, 3.4 m up) was passed through stadium2Land.ts s2Matchday UNSHIFTED while its masts were dropped: it
// hung over the pitch by the south penalty arc. Checks: (1) every matchday place's rows and hung lines (switch on) lie outside the bowl's
// footprint; (2) the switch-on world built in Node: no comic dress mesh (userData.comicDress / cloth, i.e. the island's painted props,
// bunting, flags) has a vertex inside the footprint (inset 2 m), before the batching pass merges them; (3) switch off: the West Steps
// keep their bunting (the old world unchanged).   Run: node tests/stadium2-no-leftovers.cjs   (builds the switch-on world once, ~2 min)
const assert=require('node:assert/strict'),path=require('node:path');const base=path.resolve(__dirname,'..');
let failed=0;const ok=async(n,f)=>{try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
(async()=>{const {loadIslandWorld}=require('../scripts/island-world-load.cjs');let S=null;const seen=new Map();
 const inBowl=(x,z,m=2)=>Math.abs(x-S.x)<S.bowlW/2-m&&Math.abs(z-S.z)<S.bowlL/2-m;
 const scan=root=>{root.updateMatrixWorld(true);root.traverse(o=>{const g=o.geometry,u=o.userData||{};if(!g||!g.getAttribute||seen.has(o.uuid)||!(u.comicDress||u.cloth)||u.stadiumPaint)return;const p=g.getAttribute('position');if(!p)return;
  const e=o.matrixWorld.elements;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),wx=e[0]*x+e[4]*y+e[8]*z+e[12],wz=e[2]*x+e[6]*y+e[10]*z+e[14];
   if(inBowl(wx,wz)){seen.set(o.uuid,{name:o.name||o.parent&&o.parent.name||o.type,at:[+wx.toFixed(1),+(e[1]*x+e[5]*y+e[9]*z+e[13]).toFixed(1),+wz.toFixed(1)],keys:Object.keys(u).join('|')});return;}}});};
 const W=await loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1',onStep:(sc,_i,L)=>{S??=L('lib/town/stadium2Land.ts').S2_STADIUM;scan(sc);}});scan(W.scene);
 await ok('switch on: every matchday place (rows + hung bunting / bulb lines) stands outside the new bowl',()=>{const M=W.L('lib/town/comicMatchdayDress.ts').COMIC_MATCHDAY,bad=[];
  for(const d of M){for(const r of d.rows)if(inBowl(r[1],r[2],0))bad.push([d.id,r[0],r[1],r[2]]);for(const l of d.lines??[])for(const t of [0,.25,.5,.75,1]){const x=l[1]+(l[3]-l[1])*t,z=l[2]+(l[4]-l[2])*t;if(inBowl(x,z,0)){bad.push([d.id,l[0],l[1],l[2],l[3],l[4]]);break;}}}
  assert.deepEqual(bad,[],'old dress inside the bowl: '+JSON.stringify(bad));});
 await ok('switch on, the built world: no island comic dress mesh (props, bunting, flags) has a vertex inside the bowl (inset 2 m)',()=>{
  assert.equal(seen.size,0,JSON.stringify([...seen.values()].slice(0,8)));});
 await ok('switch off: the West Steps keep their bunting line (the old world unchanged)',async()=>{let L0=null;await loadIslandWorld(base,{search:'?look=comic',before:L=>{L0=L;throw new Error('stop: modules only');}}).catch(e=>{if(!L0)throw e;});const D=L0('lib/town/comicMatchdayDress.ts');
  const ws=D.COMIC_MATCHDAY.find(d=>d.id==='west-steps');assert.ok(ws&&ws.lines.length===1&&ws.lines[0][1]===-283.7&&ws.rows.length>5);});
 console.log(failed?failed+' FAILED':'all passed');process.exit(failed?1:0);})().catch(e=>{console.error(e);process.exit(1);});
