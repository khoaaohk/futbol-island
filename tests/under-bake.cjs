// The bake skips a piece without water: bakePiece never comes back from one (Dec 30 2026: 6_-3 held the machine for three hours).
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{spawnSync}=require('child_process');
const base=path.resolve(__dirname,'..'),src=fs.readFileSync(path.join(base,'lib/under/seaPieces.ts'),'utf8');assert(/hasPiece/.test(src));
const file=path.join(base,'public/under/6_-3.bin');assert(!fs.existsSync(file),'6_-3 lies on land and has no file');
const r=spawnSync(process.execPath,[path.join(base,'scripts/bake-under.cjs'),'6_-3'],{cwd:base,encoding:'utf8',timeout:30000});
assert.equal(r.error,undefined,'it hangs: '+r.error);assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/6_-3: no water, skipped/);assert(!fs.existsSync(file),'and it writes none');
console.log('under-bake: a piece on land is skipped, said out loud, and no file is written');
