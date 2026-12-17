// CAM-P0g (Dec 16 2026, owner 200 / 201 / 204: "the stadium is missing" in a /play?from=resume session): the room-trip / resume
// return page (/island-return) imported Town + the island warm-up with its own JS, so the island's modules evaluated before
// gameLoader's stadium entry (stadium2Land.s2Enter) handed the west numbers over: no bowl, no west land, while islandPacks streamed the
// switch-on bake (its dressing floated round an empty footprint). The return page must take Town through the game chunk.
// Run: node tests/return-s2.cjs
const assert=require('assert'),fs=require('fs');
const read=f=>fs.readFileSync(f,'utf8'),code=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'');
const ok=(name,fn)=>{fn();console.log('ok  ',name);};
ok('the return page imports no island module itself',()=>{const w=code(read('components/IslandReturnWarm.tsx'));
 assert(!/from\s+'\.\/Town'|from\s+'@\/components\/Town'/.test(w),'no static Town');assert(!/from\s+'@\/lib\/town\//.test(w),'no static lib/town module');
 assert(/import\('\.\/root\/gameLoader'\)\.then\(L=>L\.loadGameModule\(\)/.test(w)&&!/^import \{[^}]*\} from '\.\/root\/gameLoader'/m.test(w),'Town comes through the game loader (a dynamic import: never in /play\'s first-frame chunks)');
 assert(/m\.warmIslandSteps\(\)/.test(w)&&/setTown\(\(\)=>m\.Town\)/.test(w),'the warm-up and Town are the game chunk\'s');
 const p=code(read('app/island-return/page.tsx'));assert(!/components\/Town|lib\/town\//.test(p),'the page itself pulls no island module');});
ok('the game chunk carries Town; the loader runs the stadium entry first',()=>{
 assert(/export \{default as Town\} from '@\/components\/Town'/.test(read('components/root/Game.tsx')));
 const l=code(read('components/root/gameLoader.ts'));assert(/import\('@\/lib\/town\/stadium2Land'\)\)\.then\(m=>m\.s2Enter\(/.test(l),'s2Enter in the chain');
 assert(/math\?math\.then\(\(\)=>import\('\.\/Game'\)\)/.test(l),'Game after it');});
console.log('return-s2: all ok');
