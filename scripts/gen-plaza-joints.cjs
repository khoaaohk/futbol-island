#!/usr/bin/env node
// calm-start (Dec 26 2026): the plaza's joint grid, computed once here instead of on every phone (258 ms of small steps on a phone-slow Chrome while the player takes the first steps).
//   node scripts/gen-plaza-joints.cjs          writes lib/town/stadium2/plazaJoints.ts
//   node scripts/gen-plaza-joints.cjs --check  says whether the table still is what the plan gives (tests/stadium2-joints-baked.cjs does the same)
const fs=require('fs'),path=require('path'),ROOT=path.resolve(__dirname,'..'),FILE=path.join(ROOT,'lib/town/stadium2/plazaJoints.ts');
const {createLoader}=require(path.join(ROOT,'tests/summit-harness.cjs'));
// The big stadium's land is handed over before any island module loads, as components/root/gameLoader.ts does on the page: without it the plan is the old, smaller plaza's (95 joints, 78 of them ending nowhere).
const withLand=f=>{const was=globalThis.__fiStadium2Land;globalThis.__fiStadium2Land=createLoader()('lib/town/stadium2Land.ts');try{return f(createLoader()('lib/town/stadium2/landscape.ts'));}finally{if(was===undefined)delete globalThis.__fiStadium2Land;else globalThis.__fiStadium2Land=was;}};
const joints=()=>withLand(LS=>LS.s2PlazaJoints());
const text=()=>{const J=joints();
 return `/** MADE BY scripts/gen-plaza-joints.cjs, never by hand: the rects of landscape.ts s2PlazaJoints (x0, x1, z0, z1; ${J.length} joints). A change of the plaza's plan: run the script again (tests/stadium2-joints-baked.cjs says when). */\nexport const PLAZA_JOINTS:readonly number[]=[${J.map(r=>[r.x0,r.x1,r.z0,r.z1].join(',')).join(',\n')}];\n`;};
module.exports={text,FILE,withLand,joints};
if(require.main===module){const t=text();if(process.argv.includes('--check')){const ok=fs.existsSync(FILE)&&fs.readFileSync(FILE,'utf8')===t;console.log(ok?'plaza joints: up to date':'plaza joints: OLD, run node scripts/gen-plaza-joints.cjs');process.exit(ok?0:1);}fs.writeFileSync(FILE,t);console.log('wrote',path.relative(ROOT,FILE),t.length,'bytes');}
