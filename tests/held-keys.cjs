// The keys a player holds (lib/town/heldKeys.ts): a screenshot never leaves one held. Dec 31 2026. usage: node tests/held-keys.cjs
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),ts=require('typescript'),base=path.resolve(__dirname,'..'),m={exports:{}};
new Function('module','exports',ts.transpileModule(fs.readFileSync(path.join(base,'lib/town/heldKeys.ts'),'utf8'),{compilerOptions:{module:1,target:99}}).outputText)(m,m.exports);const {cmdKey,holdKey}=m.exports,T=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');
const K=new Set(),down=(key,o={})=>{if(!cmdKey(K,{key,...o}))holdKey(K,{key,...o});},up=key=>{if(key==='Meta')K.clear();K.delete(key.toLowerCase());},sy=()=>(K.has('s')||K.has('arrowdown')?1:0)-(K.has('w')||K.has('arrowup')?1:0);
down('s');down('Meta',{metaKey:true});down('4',{metaKey:true});/* the release of s never arrives */down('w');assert.equal(sy(),-1,'forward goes after a screenshot');up('w');assert.equal(sy(),0);
down('ArrowDown');down('ArrowUp');assert.equal(sy(),-1,'the last of two opposite ones counts');up('ArrowUp');K.clear();down('w');down('a');assert(K.has('w')&&K.has('a'),'diagonals stay');down('w',{repeat:true});assert(K.has('a'));K.clear();
down('W');assert.equal(sy(),-1);up('w');down('r',{metaKey:true});assert.equal(K.size,0,'Cmd+R is the browser\'s');
assert(/if\(cmdKey\(keys,e\)\)return;/.test(T)&&/holdKey\(keys,e\);if\(e\.repeat\)return;/.test(T)&&/if\(e\.key==='Meta'\)keys\.clear\(\);/.test(T));console.log('held-keys: ok');
