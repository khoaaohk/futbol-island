/**
 * SANDCASTLE (SAND-3, Dec 21 2026, `lag_sand`): the castle AS THE PLAYER BUILT IT, beside the one the sea is chewing on. PURE.
 *
 * The waves never stop, so "the field right now" is always half washed away. This keeps a second height field, the plan, that only the
 * player's tools change: it is what gets saved, and what Reset brings back. It also keeps Undo honest: an undo takes back what that one
 * stroke did (and nothing the sea did since), while the waves go on rolling.
 *
 * It wraps the sim's tool functions (TOOLS) once: each call compares the field before and after. Cost: one copy + one pass over the grid
 * per tool call, nothing between strokes.
 */
import {createSandSim,TOWER,type SandSim,type SandSnapshot,type SandTower} from './sandSim';
import {applyPreset,type SandPreset} from './sandSpots';

const TOOLS=['tower','wall','dig','pile','smooth'] as const;
export const UNDO_MAX=6;
/** What the sea may have taken (m^3) before Reset mends the castle instead of starting over. */
export const MEND_FROM=.04;
type Shape={h:Float32Array;pack:Float32Array;towers:SandTower[];walls:SandSnapshot['walls']};
type Entry={/** the plan before */plan:Shape;mine:boolean;fresh:number;/** a whole-castle change: the field before */whole:SandSnapshot|null;
 /** a stroke: the field before it, what the tools changed since, the towers it put up, how many walls were recorded before it */h0:Float32Array;pack0:Float32Array;delta:Float32Array;put:SandTower[];walls0:number};
const same=(a:SandTower,b:SandTower)=>Math.abs(a.x-b.x)<.01&&Math.abs(a.z-b.z)<.01;
const copyTowers=(t:readonly SandTower[])=>t.map(q=>({...q}));

export function createSandPlan(sim:SandSim,mine:boolean){
 const n=sim.h.length,{cols,rows}=sim.grid,area=sim.cell*sim.cell,before=new Float32Array(n),undo:Entry[]=[],none=new Float32Array(0);
 let plan:Shape={h:sim.h.slice(),pack:sim.pack.slice(),towers:copyTowers(sim.towers),walls:sim.walls.slice()},yours=mine,/** sand the player put up since the last reward (m^3) */fresh=0,open:Entry|null=null;
 const keepPlan=():Shape=>({h:plan.h.slice(),pack:plan.pack.slice(),towers:copyTowers(plan.towers),walls:plan.walls.slice()});
 function push(whole:SandSnapshot|null){const e:Entry={plan:keepPlan(),mine:yours,fresh,whole,h0:whole?none:sim.h.slice(),pack0:whole?none:sim.pack.slice(),delta:whole?none:new Float32Array(n),put:[],walls0:sim.walls.length};
  undo.push(e);if(undo.length>UNDO_MAX)undo.shift();return e;}
 // ---- the tools, recorded
 const tools=sim as unknown as Record<string,(...a:unknown[])=>number|null>;
 for(const name of TOOLS){const run=tools[name];tools[name]=(...a)=>{
   before.set(sim.h);const had=sim.towers.length,r=run(...a),e=open;let up=0;
   for(let i=0;i<n;i++){const d=sim.h[i]-before[i];if(d===0)continue;if(e)e.delta[i]+=d;
    if(d>0){up+=d;if(sim.h[i]>plan.h[i]){plan.h[i]=sim.h[i];plan.pack[i]=sim.pack[i];}}else if(sim.h[i]<plan.h[i]){plan.h[i]=sim.h[i];plan.pack[i]=sim.pack[i];}}
   if(name!=='smooth')fresh+=up*area;
   for(const t of sim.towers.slice(had)){plan.towers=plan.towers.filter(q=>Math.hypot(q.x-t.x,q.z-t.z)>=TOWER.r*1.2||sim.towers.some(s=>s!==t&&s.alive&&same(s,q)));plan.towers.push({...t});e?.put.push({...t});}
   return r;};}
 /** Loose heaps in the plan slide to their resting slope, as they do on the beach. */
 function settle(){const T=.68*sim.cell,q=plan.h,p=plan.pack;for(let k=0;k<16;k++){let any=false;for(let z=2;z<rows-3;z++)for(let x=2;x<cols-3;x++){const i=z*cols+x;
   for(let e=0;e<2;e++){const j=e?i+cols:i+1,d=q[i]-q[j],hi=d>0?i:j,ad=d>0?d:-d;if(ad<=T||p[hi]>.5)continue;const m=(ad-T)*.25;q[hi]-=m;q[d>0?j:i]+=m;any=true;}}if(!any)break;}}
 /** The plan as a snapshot the sim can take. */
 const shape=():SandSnapshot=>({...sim.snapshot(),h:plan.h.slice(),pack:plan.pack.slice(),towers:plan.towers.map(t=>({...t,alive:true})),walls:plan.walls.slice()});
 const missing=()=>{let a=0;for(let i=0;i<n;i++)if(plan.h[i]>sim.h[i])a+=plan.h[i]-sim.h[i];return a*area;};
 return {
  get canUndo(){return undo.length>0;},/** the player built here (else it is the coach's shape) */get mine(){return yours;},get fresh(){return fresh;},rewarded(){fresh=0;for(const e of undo)e.fresh=0;},
  /** what a save holds */get castle(){return plan;},shape,missing,
  /** before a wave the player sent: Undo brings the castle back as it is now */mark(){if(!open)push(sim.snapshot());},
  /** a stroke starts */begin(){open=push(null);},
  /** the stroke is over. `did` = it changed something */
  end(did:boolean){if(!open)return;open=null;if(!did){undo.pop();return;}settle();yours=true;plan.walls=sim.walls.slice();
   for(const p of plan.towers){const t=sim.towers.find(q=>same(q,p));if(t)p.flag=t.flag;}},
  /** Take the last step back; the sea keeps rolling. False = nothing to undo. */
  undo():boolean{open=null;const e=undo.pop();if(!e)return false;
   if(e.whole)sim.restore({...e.whole,towers:e.whole.towers.filter(t=>t.alive)},true);
   else{const h=sim.h.slice(),pack=sim.pack.slice();
    // what is left of the sand this stroke put up goes; a hole it dug fills up to where it was: never past the height before the stroke
    for(let i=0;i<n;i++){const d=e.delta[i];if(d===0)continue;h[i]=d>0?Math.max(Math.min(h[i],e.h0[i]),h[i]-d):Math.min(Math.max(h[i],e.h0[i]),h[i]-d);pack[i]=e.pack0[i];}
    const towers=copyTowers(sim.towers).filter(t=>t.alive&&!e.put.some(q=>same(q,t)));for(const t of towers){const p=e.plan.towers.find(q=>same(q,t));if(p)t.flag=p.flag;}
    sim.restore({...sim.snapshot(),h,pack,towers,walls:sim.walls.slice(0,e.walls0)},true);}
   plan=e.plan;yours=e.mine;fresh=Math.min(fresh,e.fresh);return true;},
  /** Reset: the castle as you built it. When the sea has taken nothing, back to the shape this beach started with. Both can be undone. */
  reset(preset:SandPreset):'mended'|'fresh'{const mend=missing()>MEND_FROM||sim.towers.filter(t=>t.alive).length<plan.towers.length;open=null;push(sim.snapshot());
   if(mend){sim.restore(shape(),true);return 'mended';}
   const s=createSandSim(sim.grid);applyPreset(s,preset);const snap=s.snapshot();sim.restore(snap,true);plan={h:snap.h.slice(),pack:snap.pack.slice(),towers:copyTowers(snap.towers),walls:snap.walls.slice()};yours=false;fresh=0;return 'fresh';},
 };
}
export type SandPlan=ReturnType<typeof createSandPlan>;
