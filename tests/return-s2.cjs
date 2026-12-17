// CAM-P0g (Dec 16 2026, owner 200 / 201 / 204: "the stadium is missing", all on /play?from=resume): the room / resume return page
// (/island-return) imported Town with its own JS, so the island's modules evaluated before anything handed the new stadium's west
// numbers over: a world without the bowl / west land under the switch-on bake's floating dressing. Now components/root/s2Return.ts,
// the return page's FIRST import, repeats the tab's /play decision (stadium2Land.s2Enter -> sessionStorage) synchronously; no decision
// = the switch is ignored (default world + default bake: consistent, never the half world). /play's first-load JS is untouched.
// Run: node tests/return-s2.cjs
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const read=f=>fs.readFileSync(f,'utf8'),code=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'');
const ok=(name,fn)=>{fn();console.log('ok  ',name);};
ok('s2Return is the return page\'s first import, before Town / the warm-up / anything of the island',()=>{
 const w=read('components/IslandReturnWarm.tsx').split('\n').filter(l=>/^import /.test(l));assert.match(w[0],/^import '\.\/root\/s2Return';/);
 assert(w.some(l=>/from '\.\/Town'/.test(l)),'Town stays a static import (no chunk change on /play)');
 const p=code(read('app/island-return/page.tsx')).split('\n').filter(l=>/^import /.test(l)&&!/^import type/.test(l));assert.match(p[0],/IslandReturnWarm/,'the page imports the warm wrapper first');});
ok('the decision: /play stores s2Enter\'s answer; the return repeats it; nothing stored = the switch ignored (S2_OFF_KEY)',()=>{
 const L=code(read('lib/town/stadium2Land.ts'));assert(/sessionStorage\.setItem\(S2_RETURN_KEY,G\.__fiStadium2Land\?'1':'0'\)/.test(L)&&L.indexOf('sessionStorage.setItem(S2_RETURN_KEY')>L.indexOf('if(g.on)G.__fiStadium2Land=m'),'stored with the final answer');
 const R=code(read('components/root/s2Return.ts'));assert(/setS2Land\(S2 as never\)/.test(R)&&/G\[S2_OFF_KEY\]=true/.test(R)&&/import \* as S2 from '@\/lib\/town\/stadium2Land'/.test(R));
 const out=ts.transpileModule(read('components/root/s2Return.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;const m={exports:{}};
 vm.runInNewContext(out,{module:m,exports:m.exports,require:()=>({S2_RETURN_KEY:'fi2-s2-on',S2RT:{},setS2Land(){},S2_OFF_KEY:'x',prebuiltWanted:()=>true})});const D=m.exports.s2ReturnDecide;
 assert.equal(D('?from=resume&lag_camviews=1','1'),'on');assert.equal(D('?from=resume','0'),'off');assert.equal(D('?from=arcade',null),'off');assert.equal(D('?from=resume&lag_stadium2=0','1'),'asked-off');assert.equal(D('?from=resume&lag=0','1'),'asked-off');
 assert.equal(D('?from=resume','1',true),'off','HOTFIX-RETURN: a phone on the device build ignores the switch (s2Enter\'s rule)');assert(/!prebuiltWanted\(\)&&.*pointer:coarse/.test(R),'the phone rule reads the page\'s pre-built decision');});
console.log('return-s2: all ok');
