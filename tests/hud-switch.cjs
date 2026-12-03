// ?hud=0 (first-step, Dec 2 2026): a dev-only switch that hides the island's DOM HUD (visibility:hidden) to measure its compositing cost.
const fs=require('fs'),assert=require('node:assert/strict');
const town=fs.readFileSync('components/Town.tsx','utf8'),css=fs.readFileSync('app/globals.css','utf8');
assert.match(town,/get\('hud'\)==='0'\)parent\.parentElement\?\.setAttribute\('data-hud','0'\)/,'Town sets data-hud=0 only for ?hud=0');
assert.match(css,/\.town-app\[data-hud="0"\]>\*:not\(\.town-scene\),\.town-app\[data-hud="0"\]>\*:not\(\.town-scene\) \*\{visibility:hidden!important\}/,'the canvas host stays, the rest is hidden');
for(const dir of ['app','components','lib'])(function walk(d){for(const f of fs.readdirSync(d,{withFileTypes:true})){const p=d+'/'+f.name;if(f.isDirectory())walk(p);else if(/\.(tsx?|css)$/.test(f.name))assert(!/['"`][^'"`\s]*[?&]hud=0/.test(fs.readFileSync(p,'utf8')),'never linked: '+p);}})(dir);
console.log('PASS hud switch: ?hud=0 hides the DOM HUD, canvas kept, never linked');
