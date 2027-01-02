// The new island's one switch (lib/newIsland.ts): with the build's setting everything is on without a word in the address, ?shore=0 takes all of it back, ?lag=0 too; without the setting only the address counts.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{createLoader}=require('./summit-harness.cjs');const ROOT=path.join(__dirname,'..'),N=createLoader()('lib/newIsland.ts').newIsland,K=['shore','seamatch','garden','animals','leap','hands','cave'];
for(const k of K){assert(!N('',k,false));assert(N('?'+k+'=1',k,false));assert(!N('?'+k+'=0',k,false));assert(N('',k,true),k);assert(N('?a=1',k,true));assert(!N('?'+k+'=0',k,true));assert(!N('?shore=0',k,true),k+' goes with the island');assert(!N('?a=2&shore=0&b=3',k,true));assert(!N('?ashore=1',k,false));}
assert(N('?shore=0&garden=1','garden',true),'asked for by name');
const src=f=>fs.readFileSync(path.join(ROOT,f),'utf8');for(const [f,k] of [['lib/town/shoreAll/gate.ts','shore'],['lib/town/shoreHills/gate.ts','shore'],['lib/graphics/seaMatchGate.ts','seamatch'],['lib/town/garden/gate.ts','garden'],['lib/town/animals/gate.ts','animals'],['lib/under/leapGate.ts','leap'],['lib/town/handTool.ts','hands'],['lib/cave/gate.ts','cave']])assert(src(f).includes(`'${k}')`)&&src(f).includes('newIsland('),f);
// the live build: switched on in the config, baked, and its bake's file goes up
assert(src('next.config.mjs').includes("NEXT_PUBLIC_NEW_ISLAND ?? (process.env.VERCEL ? '1' : '')"));assert(src('scripts/bake-island-build.cjs').includes("FI_BAKE_SHORE??(process.env.VERCEL?'1':'')"));assert(src('.vercelignore').includes('!scripts/shore-hand.cjs'));
// islandPacks.ts says the same in its own words (it is loaded alone)
{const t=src('lib/town/islandPacks.ts');assert(t.includes("NEXT_PUBLIC_NEW_ISLAND==='1'")&&t.includes('NEW_ISLAND&&!/[?&]shore=0(&|$)/'));}
console.log('new island switch ok');
