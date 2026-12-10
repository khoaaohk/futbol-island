// pixel-roofs (Dec 8 2026): island-presence's named-landmark rule. View-culled stadium roofs (westShown false) are not "missing";
// hidden roofs with the west in view (or an older probe without view data) still fail, as does any other ALWAYS landmark.
const assert = require('assert');
const { namedRows } = require('../scripts/dev/release/presence-named.cjs');
const named = (roof, train = 1) => ({ 'stadium-roof-west': { present: 1, vis: roof }, 'stadium-roof-east': { present: 1, vis: roof }, 'island-line-trains': { present: 1, vis: train }, 'train-a': { present: 1, vis: 0 } });
const ALWAYS = ['island-line-trains', 'stadium-roof-west', 'stadium-roof-east'];
const A = { obs: { named: named(1), always: ALWAYS, view: { westShown: true } } };
const inv = (roof, westShown, train) => ({ obs: { named: named(roof, train), ...(westShown === undefined ? {} : { view: { westShown } }) } });
// the Pixel 7 case: west out of view, game hides the roofs by design -> no row
assert.deepStrictEqual(namedRows(A, inv(0, false), 'B'), []);
// the west IS in view but the roofs are hidden -> real failure, both roofs
assert.deepStrictEqual(namedRows(A, inv(0, true), 'B').map(r => r.kind), ['named visible stadium-roof-west', 'named visible stadium-roof-east']);
// no view data (old probe) -> strict as before
assert.strictEqual(namedRows(A, inv(0, undefined), 'B').length, 2);
// the exemption is only for the roofs: a hidden train with the west out of view still fails
assert.deepStrictEqual(namedRows(A, inv(0, false, 0), 'C').map(r => r.kind), ['named visible island-line-trains']);
// a roof that is GONE (present 0) fails whatever the view
const gone = inv(0, false); gone.obs.named['stadium-roof-west'] = { present: 0, vis: 0 };
assert.deepStrictEqual(namedRows(A, gone, 'B').map(r => r.kind), ['named stadium-roof-west']);
// all visible -> nothing
assert.deepStrictEqual(namedRows(A, inv(1, true), 'C'), []);
// stadium-S1: the new stadium's parts (switch on) are region-culled like the roofs, and still fail when gone or hidden with the west in view
{const n2={'stadium2-east':{present:1,vis:1},'stadium2-base':{present:1,vis:1}},A2={obs:{named:n2,always:['stadium2-east','stadium2-base'],view:{westShown:true}}};
 const x=(vis,westShown)=>({obs:{named:{'stadium2-east':{present:1,vis},'stadium2-base':{present:1,vis}},view:{westShown}}});
 assert.deepStrictEqual(namedRows(A2,x(0,false),'B'),[]);assert.strictEqual(namedRows(A2,x(0,true),'B').length,2);
 assert.deepStrictEqual(namedRows(A2,{obs:{named:{'stadium2-base':{present:1,vis:1}},view:{westShown:false}}},'B').map(r=>r.kind),['named stadium2-east']);}
console.log('presence-named: ok');
