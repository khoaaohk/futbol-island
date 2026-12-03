// lag_step (first-step, Dec 2 2026; lib/graphics/quality.ts MotionResolution.useStepDelay): no ratio switch on the first step after a rest,
// none at all for moves under STEP_DROP_MS, the drop after 1 s of continuous movement, a tier change while moving held to the stop
// (<= STEP_HOLD_MS), menus / scene caps / a lower heat limit at once; never sharper than the moving ratio after the drop.
const fs=require('fs'),vm=require('vm'),ts=require('typescript'),assert=require('node:assert/strict');
const src=ts.transpileModule(fs.readFileSync('lib/graphics/quality.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const m={exports:{}};const req=n=>new Proxy({},{get:(t,k)=>k==='__esModule'?true:(()=>null)});
vm.runInNewContext(src,{module:m,exports:m.exports,require:req,window:{location:{search:''},matchMedia:()=>({matches:true}),devicePixelRatio:3},navigator:{userAgent:''},Math,Number,URLSearchParams,Infinity});
const Q=m.exports;assert.equal(Q.STEP_DROP_MS,1000);
const make=(step)=>{const r=new Q.MotionResolution(2.5,true,2);r.useHysteresis(true);r.useStepDelay(step);return r;};
const drive=(r,plan)=>{const sw=[];let t=r.__t??10000;for(const [ms,moving,extra] of plan){for(let e=0;e<ms;e+=33,t+=33){const v=r.update(t,moving,extra?.sharpNow,false,extra?.cap);if(v)sw.push([t,v]);}}r.__t=t;return sw;};
// first step after a rest: old = switch on the first moving frame; lag_step = no switch for the first second
{const o=make(false),n=make(true);const so=drive(o,[[3000,false],[600,true]]),sn=drive(n,[[3000,false],[600,true]]);
 assert.equal(so.length,1);assert.equal(so[0][1],2);assert.equal(sn.length,0,'no resize on the first step');}
// short moves (< 1 s) never switch; a still flicker under 250 ms does not restart the clock
{const n=make(true);assert.equal(drive(n,[[3000,false],[700,true],[3000,false],[900,true],[3000,false]]).length,0,'short walks: no switch');
 const f=make(true);const s=drive(f,[[3000,false],[600,true],[99,false],[600,true]]);assert.equal(s.length,1);assert.equal(s[0][1],2,'flicker keeps the clock');}
// a long walk drops once after ~1 s, returns once after the stop (lag_res rules)
{const n=make(true);const s=drive(n,[[3000,false],[3000,true],[4000,false]]);assert.deepEqual(s.map(x=>x[1]),[2,2.5]);assert(s[0][0]-13000>=990&&s[0][0]-13000<1100,'drop at ~1 s: '+(s[0][0]-13000));}
// a tier change while moving is held until the stop (one resize), or until STEP_HOLD_MS
{const n=make(true);n.useLadder(t=>t?{sharp:2.25,moving:1.75}:{sharp:2.5,moving:2},0);drive(n,[[3000,false],[1500,true]]);assert.equal(n.ratio,2);
 n.setTier(1);let s=drive(n,[[2000,true]]);assert.equal(s.length,0,'held while moving');s=drive(n,[[3000,false]]);assert.deepEqual(s.map(x=>x[1]),[2.25],'one switch to the new sharp at the stop (2 -> 2.25)');
 const h=make(true);h.useLadder(t=>t?{sharp:2.25,moving:1.75}:{sharp:2.5,moving:2},0);drive(h,[[3000,false],[1500,true]]);h.setTier(1);s=drive(h,[[7000,true]]);assert.deepEqual(s.map(x=>x[1]),[1.75],'applied after the hold cap');assert(s[0][0]>=10000+3000+1500+6000-80,'hold '+s[0][0]);}
// menus, scene caps and a lower heat limit apply at once
{const n=make(true);drive(n,[[3000,false],[1500,true]]);assert.equal(drive(n,[[33,true,{sharpNow:true}]]).length,1,'menu: sharp at once');
 const c=make(true);drive(c,[[3000,false],[1500,true]]);assert.deepEqual(drive(c,[[33,true,{cap:1.25}]]).map(x=>x[1]),[1.25],'scene cap at once');
 const l=make(true);drive(l,[[3000,false],[1500,true]]);l.setLimit(1.5);assert.deepEqual(drive(l,[[33,true]]).map(x=>x[1]),[1.5],'lower heat limit at once');}
// off = the old behaviour exactly (random stop-and-go: identical switch lists)
{let seed=7;const plan=[];for(let i=0;i<200;i++){seed=(seed*16807)%2147483647;plan.push([(seed%40+1)*50,i%2===0]);}
 const a=new Q.MotionResolution(2.5,true,2);a.useHysteresis(true);const b=make(false);assert.deepEqual(drive(a,plan),drive(b,plan));
 const n=make(true),o=make(false);const sn=drive(n,plan),so=drive(o,plan);assert(sn.length<=so.length,`fewer switches with lag_step (${sn.length} vs ${so.length})`);}
const town=fs.readFileSync('components/Town.tsx','utf8');assert.match(town,/motionResolution\.useStepDelay\(lagOn\('step'\)\)/);
console.log('PASS lag-step: no resize on the first step or short moves, drop after 1 s, tier change held to the stop (<= 6 s), menus / caps / heat limit at once, off = old');
