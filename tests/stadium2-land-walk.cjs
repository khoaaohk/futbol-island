#!/usr/bin/env node
// Stadium 2's LAND, walked (Dec 10 2026, stadium-land; _recovery-nov20/stadium/LAYOUT-CONTRACT.md): builds the SWITCH-ON comic island
// (lag_stadium2) in Node with the game's own collision (scripts/island-connectivity-core.cjs) and checks, on foot from the spawn:
// the new West station's platform, the walk from it up the station stair to the West Gate (S2_GATE_WALK: every sample reachable, no
// collider within the strip), the West Gate spot, the new land (the stadium's allowed area west of today's bowl and the forecourt's
// free part) and the new beach. Slow (~2 min). Run: node tests/stadium2-land-walk.cjs
'use strict';
process.env.STADIUM2='1';process.env.LOOK=process.env.LOOK||'comic';
const assert=require('node:assert/strict');
const {analyse}=require('../scripts/island-connectivity-core.cjs');
(async()=>{const a=await analyse();const S=a.L('lib/town/stadium2Land.ts'),TT=a.L('lib/town/trainTrack.ts'),SH=a.L('lib/town/shoreline.ts');
 let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
 const reach=(x,z)=>{const c=a.idx(x,z);return c>=0&&!!a.reach[c];};
 ok('the switch-on island was built (coast at x -421, the line on its new straight)',()=>{assert.ok(SH.onIsland(-415,-50)&&!SH.onIsland(-425,-50));const w=TT.TRAIN_STATIONS.find(s=>s.id==='west');assert.ok(Math.abs(TT.trackAt(w.s).x-S.S2_WEST_STATION.x)<2);});
 ok('West station: the forecourt beside the house and the stair foot are reached on foot (the platform itself is a raised walk surface this raster does not flood, as at today\'s station)',()=>{let hit=0;for(let z=-47;z<=-37;z+=1)for(let x=-397;x<=-389;x+=1)if(reach(x,z))hit++;assert.ok(hit>=60,'station forecourt + stair foot cells reached: '+hit);});
 ok('the walk station -> stair -> West Gate: every sample reached, nothing standing in its strip',()=>{const W=S.S2_GATE_WALK;let bad=[];
  for(let k=0;k<W.path.length-1;k++){const [x0,z0]=W.path[k],[x1,z1]=W.path[k+1],L=Math.hypot(x1-x0,z1-z0),ux=(x1-x0)/L,uz=(z1-z0)/L;
   for(let t=0;t<=L;t+=.5)for(const off of [-W.half+.4,0,W.half-.4]){const x=x0+ux*t-uz*off,z=z0+uz*t+ux*off;if(Math.abs(x+369)<.8&&Math.abs(z+53.5)<2.6)continue;/* round3-merge: the West hall's glazed screen centre panel (R2; layout.ts gate-w-screen-panel): walkers pass its two doorways (checked below) */if(!reach(x,z))bad.push(`unreached (${x.toFixed(1)}, ${z.toFixed(1)})`);
    const c=a.idx(x,z);if(c>=0&&a.clutter[c])bad.push(`clutter (${x.toFixed(1)}, ${z.toFixed(1)}): ${(a.clutterBy.get(c)||'')}`);}}
  for(const z of [-50.2,-56.8])for(const x of [-367.5,-369,-370.5])if(!reach(x,z))bad.push(`doorway unreached (${x}, ${z})`);
  assert.deepEqual(bad.slice(0,12),[]);});
 ok('the West Gate spot (y 4.2) is reached and stands on the terrace',()=>{assert.ok(reach(S.S2_WEST_GATE.x,S.S2_WEST_GATE.z));const c=a.idx(S.S2_WEST_GATE.x,S.S2_WEST_GATE.z);assert.ok(Math.abs(a.floor[c]-4.2)<.05,'floor '+a.floor[c]);});
 ok('the new land: >= 95 % of the open cells in the allowed area west of today\'s bowl (x < -275) and on the new beach are reached',()=>{
  let n=0,r=0;for(let x=-384;x< -275;x+=2)for(let z=-168;z<62;z+=2){if(!S.inS2Allowed(x,z))continue;const c=a.idx(x,z);if(c<0||!a.land[c]||a.clutter[c])continue;n++;if(a.reach[c])r++;}
  assert.ok(n>3000&&r/n>=.95,`allowed area: ${r}/${n}`);let nb=0,rb=0;for(let z=-150;z<100;z+=3){const x=-414;const c=a.idx(x,z);if(c<0||!a.land[c]||a.clutter[c])continue;nb++;if(a.reach[c])rb++;}
  assert.ok(nb>40&&rb/nb>=.95,`new beach: ${rb}/${nb}`);});
 console.log(failed?failed+' FAILED':'all passed');process.exit(failed?1:0);})();
