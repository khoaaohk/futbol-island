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
import {createSandSim,TOWER,towerSize,type SandSim,type SandSnapshot,type SandTower} from './sandSim';
import {applyPreset,type SandPreset} from './sandSpots';
import type {PropsPort,PropsStep} from './sandProps';/* SAND-10 */

/** Every sim function that builds. rise / settle: a wall or tower that is still coming up after its stroke ended (SAND-4). */
const TOOLS=['tower','wall','wallPath','dig','pile','smooth','rise','settle'] as const;
export const UNDO_MAX=6;
/** What the sea may have taken (m^3) before Reset mends the castle instead of starting over. */
export const MEND_FROM=.04;
type Shape={h:Float32Array;pack:Float32Array;towers:SandTower[];walls:SandSnapshot['walls']};
type Entry={/** SAND-10: goal, ball, free flags */props?:PropsStep;/** the castle before a wave the player sent */wave:boolean;/** the plan before */plan:Shape;mine:boolean;/** a whole-castle change: the field before */whole:SandSnapshot|null;
 /** a stroke: the field before it, what the tools changed since, the towers it put up, how many walls were recorded before it */h0:Float32Array;pack0:Float32Array;delta:Float32Array;put:SandTower[];/** flags on melted towers that a new tower took the place of */gone:SandTower[];walls0:number};
const same=(a:SandTower,b:SandTower)=>Math.abs(a.x-b.x)<.01&&Math.abs(a.z-b.z)<.01;
const copyTowers=(t:readonly SandTower[])=>t.map(q=>({...q}));

export function createSandPlan(sim:SandSim,mine:boolean){
 const n=sim.h.length,{cols,rows}=sim.grid,area=sim.cell*sim.cell,before=new Float32Array(n),undo:Entry[]=[],none=new Float32Array(0);
 let plan:Shape={h:sim.h.slice(),pack:sim.pack.slice(),towers:copyTowers(sim.towers),walls:sim.walls.slice()},yours=mine,open:Entry|null=null,/** SAND-10 (sandProps.ts), set by the room */props:PropsPort|null=null,/** the last stroke, while its wall or tower is still rising */late:Entry|null=null;
 const keepPlan=():Shape=>({h:plan.h.slice(),pack:plan.pack.slice(),towers:copyTowers(plan.towers),walls:plan.walls.slice()});
 function push(whole:SandSnapshot|null,wave=false){const e:Entry={props:props?.take(wave||whole!==null),wave,plan:keepPlan(),mine:yours,whole,h0:whole?none:sim.h.slice(),pack0:whole?none:sim.pack.slice(),delta:whole?none:new Float32Array(n),put:[],gone:[],walls0:sim.walls.length};
  undo.push(e);if(undo.length>UNDO_MAX)undo.shift();return e;}
 // ---- the tools, recorded
 const tools=sim as unknown as Record<string,(...a:unknown[])=>number|null>;
 /** What changed in rows z0..z1, columns x0..x1 goes into the stroke's own record and into the plan. */
 function record(e:Entry|null,x0:number,x1:number,z0:number,z1:number){for(let z=z0;z<=z1;z++)for(let i=z*cols+x0,to=z*cols+x1;i<=to;i++){const d=sim.h[i]-before[i];if(d===0)continue;if(e)e.delta[i]+=d;
   if(d>0?sim.h[i]>plan.h[i]:sim.h[i]<plan.h[i]){plan.h[i]=sim.h[i];plan.pack[i]=sim.pack[i];}}}
 for(const name of TOOLS){const run=tools[name];
  // SAND-4: a brush dab touches a small square: only that is looked at (a fast stroke has dozens of dabs in one frame)
  if(name==='dig'||name==='pile'||name==='smooth'){tools[name]=(...a)=>{const x=a[0] as number,z=a[1] as number,far=(a[2] as number)*2+3*sim.cell,cl=(v:number,m:number)=>Math.max(0,Math.min(m-1,Math.floor(v/sim.cell)));
    const x0=cl(x-far,cols),x1=cl(x+far,cols),z0=cl(z-far,rows),z1=cl(z+far,rows);for(let j=z0;j<=z1;j++)before.set(sim.h.subarray(j*cols+x0,j*cols+x1+1),j*cols+x0);
    const r=run(...a);if(r!==null)record(open,x0,x1,z0,z1);return r;};continue;}
  tools[name]=(...a)=>{
   before.set(sim.h);const had=new Set(sim.towers),r=run(...a),e=name==='rise'||name==='settle'?late:open;
   record(e,0,cols-1,0,rows-1);
   for(const t of had)if(!sim.towers.includes(t))e?.gone.push({...t});
   for(const t of sim.towers){if(had.has(t))continue;plan.towers=plan.towers.filter(q=>Math.hypot(q.x-t.x,q.z-t.z)>=TOWER.r*1.2*towerSize(t)||sim.towers.some(s=>s!==t&&s.alive&&same(s,q)));const whole={...t};delete whole.up;plan.towers.push(whole);e?.put.push(whole);}
   if(!sim.rising)late=null;return r;};}
 /** Loose heaps in the plan slide to their resting slope, as they do on the beach. */
 function settle(){const T=.68*sim.cell,q=plan.h,p=plan.pack;for(let k=0;k<16;k++){let any=false;for(let z=2;z<rows-3;z++)for(let x=2;x<cols-3;x++){const i=z*cols+x;
   for(let e=0;e<2;e++){const j=e?i+cols:i+1,d=q[i]-q[j],hi=d>0?i:j,ad=d>0?d:-d;if(ad<=T||p[hi]>.5)continue;const m=(ad-T)*.25;q[hi]-=m;q[d>0?j:i]+=m;any=true;}}if(!any)break;}}
 /** The plan as a snapshot the sim can take. */
 const shape=():SandSnapshot=>({...sim.snapshot(),h:plan.h.slice(),pack:plan.pack.slice(),towers:plan.towers.map(t=>({...t,alive:true})),walls:plan.walls.slice()});
 const missing=()=>{let a=0;for(let i=0;i<n;i++)if(plan.h[i]>sim.h[i])a+=plan.h[i]-sim.h[i];return a*area;};
 return {
  get props(){return props;},set props(p:PropsPort|null){props=p;},get canUndo(){return undo.length>0;},/** the player built here (else it is the coach's shape) */get mine(){return yours;},
  /** what a save holds */get castle(){return plan;},shape,missing,
  /** before a wave the player sent: Undo brings the castle back as it is now */mark(){sim.settle();const k=undo.length;/* wave after wave keeps two steps, so the building steps are not pushed out */if(k>1&&undo[k-1].wave&&undo[k-2].wave)undo.pop();push(sim.snapshot(),true);},
  /** a stroke starts */begin(){sim.settle();open=push(null);},
  /** the stroke is over. `did` = it changed something */
  end(did:boolean){if(!open)return;const e=open;open=null;if(!did){const k=undo.indexOf(e);if(k>=0)undo.splice(k,1);return;}if(sim.rising)late=e;settle();yours=true;plan.walls=sim.walls.slice();
   for(const p of plan.towers){const t=sim.towers.find(q=>same(q,p));if(t)p.flag=t.flag;}},
  /** Take the last step back; the sea keeps rolling. False = nothing to undo. */
  undo():boolean{open=null;sim.settle();late=null;const e=undo.pop();if(!e)return false;if(e.props)props?.back(e.props);
   if(e.whole)sim.restore(e.whole,true);/* with the flags that stood on melted towers */
   else{const h=sim.h.slice(),pack=sim.pack.slice();
    // what is left of the sand this stroke put up goes; a hole it dug fills up to where it was: never past the height before the stroke
    for(let i=0;i<n;i++){const d=e.delta[i];if(d===0)continue;h[i]=d>0?Math.max(Math.min(h[i],e.h0[i]),h[i]-d):Math.min(Math.max(h[i],e.h0[i]),h[i]-d);pack[i]=e.pack0[i];}
    const towers=[...copyTowers(sim.towers).filter(t=>!e.put.some(q=>same(q,t))),...copyTowers(e.gone)];for(const t of towers){const p=e.plan.towers.find(q=>same(q,t));if(p)t.flag=p.flag;}
    sim.restore({...sim.snapshot(),h,pack,towers,walls:sim.walls.slice(0,e.walls0)},true);}
   plan=e.plan;yours=e.mine;return true;},
  /** Reset: the castle as you built it. When the sea has taken nothing, back to the shape this beach started with. Both can be undone. */
  reset(preset:SandPreset):'mended'|'fresh'{sim.settle();late=null;const mend=missing()>MEND_FROM||sim.towers.filter(t=>t.alive).length<plan.towers.length;open=null;push(sim.snapshot());
   if(mend){props?.mend();sim.restore(shape(),true);return 'mended';}props?.home();
   const s=createSandSim(sim.grid);applyPreset(s,preset);const snap=s.snapshot();sim.restore(snap,true);plan={h:snap.h.slice(),pack:snap.pack.slice(),towers:copyTowers(snap.towers),walls:snap.walls.slice()};yours=false;return 'fresh';},
 };
}
export type SandPlan=ReturnType<typeof createSandPlan>;
