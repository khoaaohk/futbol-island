'use client';
/**
 * title-smooth (Dec 2 2026): the game's code evaluated in STAGES while the player is on the title (gameLoader.ts, idle loads only).
 * One `import('./Game')` evaluated Town's whole module graph in one task: 340-720 ms of parse + evaluation on a WebKit phone, the
 * title's longest freeze. Here the graph is required leaves first, one stage per idle slot (requestIdleCallback; Safari: a short timer
 * after the frame), so each task evaluates one slice of it: three, the raised-ground regions (their height grids built a few rows per
 * slot), the hunt's spot tables, the island builders, Town. Each `import()` here is also a webpack split point, so the shared modules
 * move into their own chunks and each chunk script is parsed in its own task. gameLoader.ts then imports './Game' (only the rest is
 * left to evaluate). Downloads are not added: the title's prefetch (gamePrefetch.ts) already fetches every file of the Game chunk set.
 * A Play / Start tap (an eager loadGameModule) promotes the load: the remaining stages are skipped and './Game' evaluates the rest at
 * once, exactly as before. Nothing here runs on the Play path from a cold title (gameLoader imports './Game' directly then).
 */
/** Safari has no requestIdleCallback: the gap between stages (a timer: the frame after a stage paints first). */
export const STAGE_GAP_MS=8;
/** A grid-building slot stops after this long (the raised-ground regions' height grids, a few rows at a time). */
export const STAGE_SLICE_MS=20;
type Promote=()=>void;
const now=()=>performance.now();
export async function runGameStages(register:(promote:Promote)=>void):Promise<void>{
 let eager=false,wake:(()=>void)|null=null;
 register(()=>{eager=true;const w=wake;wake=null;w?.();});
 const gap=():Promise<void>=>new Promise(resolve=>{
  if(eager){resolve();return;}
  const w=window as Window&{requestIdleCallback?:(cb:()=>void,o?:{timeout:number})=>number;cancelIdleCallback?:(id:number)=>void};
  let cancel=()=>{};const go=()=>{cancel();wake=null;resolve();};wake=go;
  if(w.requestIdleCallback){const id=w.requestIdleCallback(go,{timeout:400});cancel=()=>w.cancelIdleCallback?.(id);}
  else{const id=setTimeout(go,STAGE_GAP_MS);cancel=()=>clearTimeout(id);}
 });
 const stages:(()=>Promise<unknown>)[]=[
  ()=>import('three'),
  ()=>Promise.all([import('@/lib/town/westElevation'),import('@/lib/town/coralCayElevation')]),
  async()=>{const E=await import('@/lib/town/elevation');for(;;){const t=now();if(E.prepareRegions(()=>now()-t>=STAGE_SLICE_MS))return;await gap();if(eager)return;}},
  ()=>import('@/lib/town/coinQuest'),
  ()=>import('@/lib/town/world'),
  // Town's own heavy dependencies (outside the builders), so Town's chunk (and its parse) is smaller
  ()=>Promise.all([import('@/lib/graphics/player'),import('@/lib/graphics/vendingMachines')]),
  ()=>Promise.all([import('@/lib/town/jobs/jobScene'),import('@/lib/town/fishing/underwater'),import('@/lib/town/fieldRuntime')]),
  ()=>Promise.all([import('@/lib/audio/stadiumSound'),import('@/lib/town/trainRide'),import('@/lib/town/trainRunning')]),
  ()=>import('@/components/Town'),
 ];
 for(const stage of stages){
  await gap();if(eager)return;
  try{await stage();}catch{return;/* a failed chunk: './Game' retries the download as before */}
 }
 await gap();
}
