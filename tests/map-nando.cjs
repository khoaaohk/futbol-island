#!/usr/bin/env node
// Nando's home stands on both maps, where it stands in the world (?shore=1). Jan 1 2027.
'use strict';const assert=require('node:assert/strict'),fs=require('node:fs'),L=require('./summit-harness.cjs').createLoader(),{STILT_MAP:M,STILT_AT:A}=L('lib/town/stilt/door.ts'),{FLOORS}=L('lib/town/stilt/plan.ts'),{WEST_PLACES}=L('lib/town/seaMarks.ts');
const own=[...M.walks,...M.decks],near=(a,b)=>Math.abs(a-b)<.06;
for(const r of M.walks)assert(FLOORS.some(f=>near(f.r[0]+A.x,r[0])&&near(f.r[1]+A.x,r[1])&&near(f.r[2]+A.z,r[2])&&near(f.r[3]+A.z,r[3])),'no such walk '+r);
for(const f of FLOORS){const x=(f.r[0]+f.r[1])/2+A.x,z=(f.r[2]+f.r[3])/2+A.z;assert(own.some(r=>x>r[0]-3&&x<r[1]+3&&z>r[2]-3&&z<r[3]+3),'a floor far off the drawing '+f.r);}
const p=WEST_PLACES.find(q=>q.id==='nando');assert(p&&p.x===A.x&&p.z===A.z);assert(/NANDO’S HOME/.test(fs.readFileSync(__dirname+'/../lib/town/mapLayout.ts','utf8')));
console.log('map-nando ok');
