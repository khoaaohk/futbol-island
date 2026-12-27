#!/usr/bin/env node
// calm-start (Dec 26 2026): the island's background work after control goes through ONE conductor (lib/conductor.ts). Every stutter of the first seconds came from jobs with timers of their own that met in one picture,
// and iOS Safari has no requestIdleCallback at all: a job written with it runs there in one go. So a new user of it has to be added here by hand, with the reason why it is not a job of the conductor. Run: node tests/calm-starters.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');const base=path.resolve(__dirname,'..');
const OLD='only with &lag_calm=0 (the way back)',PAGE='another page or an open panel, never the running island',TITLE='on the title, before control';
const KNOWN={
 'components/ArcadeRoom.tsx':PAGE,'components/CardCollection.tsx':PAGE,'components/PlayerBookScene.tsx':PAGE,'components/StorePreviews.tsx':PAGE,'components/WorldCupBalls.tsx':PAGE,'components/landing/playLaunch.ts':TITLE,
 'components/root/gameStages.ts':TITLE,'components/root/islandPreload.ts':TITLE,'lib/graphics/fv3Early.ts':TITLE,'lib/rooms/titleRoomWarm.ts':TITLE,
 'components/Town.tsx':'the guide\'s code, 20 s after control, admitted by the calm queue (whose jobs begin in a turn)','components/rooms/RoomLayer.tsx':OLD,'lib/town/trainPassengers.ts':OLD,
 'lib/graphics/geometryCopies.ts':'the memory passes: with the conductor Town drives their steps itself','lib/graphics/loadWarm.ts':'the title\'s pump; in play one program a picture, after the quiet seconds',
 'lib/town/prebuiltIsland.ts':'the packs of the loading; in play Town\'s own budget','lib/town/stadium2Area.ts':'one tiny look at the address, once','lib/ui/idlePrefetch.ts':'fetches code only; its callers in Town are admitted by the calm queue',
 'lib/arcade/gameWarm.ts':PAGE,'lib/audio/stadiumSound.ts':'inside the stadium, while its sound is made','lib/shop/shopSound.ts':'inside the shop','lib/multiplayer/publicWorld.ts':'its start is admitted by the calm queue',
 'lib/town/camViews/far.ts':'the far picture of the low camera views, only when one is chosen'};
const bare=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:'"`])\/\/[^\n]*/g,'$1'),uses=[];
const walk=d=>{for(const e of fs.readdirSync(path.join(base,d),{withFileTypes:true})){const p=d+'/'+e.name;if(e.isDirectory())walk(p);else if(/\.tsx?$/.test(p)&&/\brequestIdleCallback\b/.test(bare(fs.readFileSync(path.join(base,p),'utf8'))))uses.push(p);}};walk('lib');walk('components');
const unknown=uses.filter(p=>!KNOWN[p]);
assert.deepEqual(unknown,[],'a new user of requestIdleCallback. Background work of the island asks lib/conductor.ts instead: `const ms=await conductor.turn(name,{rank,now})` or `inTurns(name,generator,{rank})` (docs/performance-guide.md, "Calm start"). If it truly runs elsewhere, add it to KNOWN with the reason');
assert.ok(uses.length>12,'the search works: '+uses.length);
// the jobs that made the first seconds stutter: each asks the conductor
const has=(f,t)=>assert.ok(bare(fs.readFileSync(path.join(base,f),'utf8')).includes(t),f+': '+t);
has('lib/town/stadium2/mount.ts',"turn('stadium'");has('lib/town/stadium2/mount.ts',"turn('concourse'");has('components/rooms/RoomLayer.tsx',"conductor.turn('room'");has('lib/rooms/roomEnd.ts',"inTurns('room-end'");has('lib/graphics/seaSurfText.ts',"conductor.turn('sea'");
has('components/Town.tsx',"conductor.turn('free'");has('components/Town.tsx',"conductor.turn('townsfolk'");has('components/Town.tsx',"conductor.turn('calm'");has('components/Town.tsx',"conductor.turn('kick'");has('lib/sand/sandIsland.ts',"conductor.turn('sand'");
has('lib/town/trainPassengers.ts',"inTurns('passengers'");has('lib/graphics/divePreview.ts',"turn('dive'");has('lib/town/fishing/deepSeaBoat.ts',"turn('boat'");
console.log('calm-starters: ok, '+uses.length+' known users of the idle callback, none new');
