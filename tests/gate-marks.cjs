#!/usr/bin/env node
// Meshes whose corners the shader places have a sphere of their own at 0,0. The low views' content gate (lib/town/camViews/content.ts) judged
// them by it and left them out of every picture further than ~130 m from there: insects, gulls, ducks, crabs and the waves on the west cliffs
// were never seen in the game (Dec 31 2026). Each must carry the landmark mark or a true sphere. And Town asks for the garden late enough.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),base=path.resolve(__dirname,'..'),src=f=>fs.readFileSync(path.join(base,f),'utf8');
const walk=d=>fs.readdirSync(path.join(base,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):/\.ts$/.test(e.name)?[d+'/'+e.name]:[]);
let n=0;for(const f of ['lib/town/animals','lib/town/insects','lib/town/shoreWest','lib/town/garden'].flatMap(walk)){const s=src(f);if(!/InstancedBufferGeometry/.test(s)&&f!=='lib/town/insects/life.ts'||!/frustumCulled=false/.test(s))continue;n++;assert.ok(/userData\.landmark=true|boundingSphere=new T\.Sphere/.test(s),f+': placed by the shader, no mark for the content gate');}
assert.ok(n>=3,'files looked at '+n);
const t=src('components/Town.tsx'),set=t.indexOf('disposed=false,lastDistrict'),ask=t.indexOf("import('@/lib/town/garden/mount')");assert.ok(set>0&&ask>set,'the garden is asked for after `disposed` exists');
assert.ok(/if\(e\.value\)[^;]*uBug\.uSheet\.value=e\.value/.test(src('lib/town/insects/life.ts')),'the wings keep their picture');assert.ok(/'emote-bubbles'; root\.userData\.landmark = true/.test(src('lib/graphics/emoteBubbles.ts')),'speech bubbles are never far content');
console.log('gate-marks ok',n);
