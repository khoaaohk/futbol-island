// ?shore=1 / ?cove=1 in a Node build of the island: hands the cove, the west cliffs and the raised town over before any island module loads, as
// components/root/gameLoader.ts does on the page. `load(repoPath)` is the caller's module loader. Nothing without the switch in `search`.
module.exports=(load,search)=>{const g=load('lib/town/shoreHills/gate.ts'),t=load('lib/town/shoreAll/gate.ts'),q=search||'';if(!g.coveWanted(q))return;const C=load('lib/town/shoreHills/index.ts'),up=t.shoreWanted(q);
 g.setCove(up?load('lib/town/shoreWest/join.ts').withCliffs(C):C);if(up&&!/[?&]notown\b/.test(q)/* tests: the cliffs without the raised town */){t.setShore(load('lib/town/shoreAll/index.ts'));load('lib/town/coveHook.ts');
 if(globalThis.__fiNoFace!==true&&load('lib/town/stadium2Gate.ts').stadium2On(q))load('lib/town/stadium2/faceGate.ts').FACE.m=load('lib/town/stadium2/face.ts');/* the stadium's new outside */}};
