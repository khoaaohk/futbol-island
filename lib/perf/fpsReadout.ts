/**
 * The owner's on-screen smoothness readout (Dec 2 2026, lag field): open the game with `?fps=1`. Off by default and never shown to
 * players. A small fixed box (top-left, safe-area aware, monospace, pointer-events none) rewritten once a second by direct DOM
 * writes (no React state): fps, frame ms p50 / p95 over the last 5 s, freezes > 100 ms in the last 60 s (count + worst), the
 * render sharpness ratio + drawn megapixels, the heat tier, the place and state, the governor's last step and the load beacon's last
 * shader-warm line, and what the lag field itself costs per frame. Fed by lib/perf/frameStats.ts (no frame loop of its own).
 * Buffers are allocated once when the readout is created.
 */
import {readBeacon} from '../loadBeacon';import {noBlockStats} from '../graphics/noBlockPrograms';import {loadWarmStats} from '../graphics/loadWarm';

export type ReadoutInfo={now:number;ratio:number;mp:number;tier:number;zone:string;state:string;gov:string;cost:number;sending:boolean;vs?:string;f60?:string};
const RING=1024,FREEZES=64;

/** p-th percentile (0..1) of the first n values of `scratch` (sorted in place). */
export function percentile(scratch:Float32Array,n:number,p:number):number{
 if(n<=0)return 0;const v=scratch.subarray(0,n);v.sort();return v[Math.min(n-1,Math.floor(p*(n-1)+.5))];
}

export function createFpsReadout(doc:Document|null=typeof document!=='undefined'?document:null){
 const at=new Float64Array(RING),ms=new Float32Array(RING),scratch=new Float32Array(RING);let head=0,size=0;
 const fAt=new Float64Array(FREEZES),fMs=new Float32Array(FREEZES);let fHead=0,fSize=0;
 let el:HTMLElement|null=null,warm='';let warmAt=-1;
 const mount=()=>{
  if(el||!doc?.body)return;
  el=doc.createElement('div');el.dataset.fpsReadout='';el.setAttribute('aria-hidden','true');
  Object.assign(el.style,{position:'fixed',left:'calc(env(safe-area-inset-left,0px) + 6px)',top:'calc(env(safe-area-inset-top,0px) + 6px)',zIndex:'70',
   font:'600 11px/1.35 ui-monospace,Menlo,monospace',color:'#f4f7f2',background:'rgba(12,20,18,.8)',padding:'5px 7px',borderRadius:'6px',
   pointerEvents:'none',whiteSpace:'pre',maxWidth:'calc(100vw - 12px)',overflow:'hidden'});
  doc.body.appendChild(el);
 };
 return {
  frame(now:number,interval:number,freeze:number){
   at[head]=now;ms[head]=interval;head=(head+1)%RING;if(size<RING)size++;
   if(freeze>0){fAt[fHead]=now;fMs[fHead]=freeze;fHead=(fHead+1)%FREEZES;if(fSize<FREEZES)fSize++;}
  },
  /** Text for the box (exported shape for tests). */
  text(i:ReadoutInfo):string{
   let n=0,span=0;
   for(let k=1;k<=size;k++){const j=(head-k+RING)%RING;if(i.now-at[j]>5000)break;scratch[n++]=ms[j];span+=ms[j];}
   const fps=span>0?n*1000/span:0,p50=percentile(scratch,n,.5),p95=percentile(scratch,n,.95);
   let fc=0,worst=0;for(let k=1;k<=fSize;k++){const j=(fHead-k+FREEZES)%FREEZES;if(i.now-fAt[j]>60000)break;fc++;if(fMs[j]>worst)worst=fMs[j];}
   if(i.now-warmAt>5000||warmAt<0){warmAt=i.now;try{const r=readBeacon();const w=r?.steps.filter(s=>/^(warm|prog|compile|shader|return-warm)/.test(s[0])).pop();warm=w?`${w[0]} @${(w[1]/1000).toFixed(1)}s`:'';}catch{warm='';}}
   return [`${fps.toFixed(0)} fps · p50 ${p50.toFixed(1)} · p95 ${p95.toFixed(1)} ms (5 s)`,
    `freezes >100 ms (60 s): ${fc}${fc?` · worst ${Math.round(worst)} ms`:''}`,
    `sharp ${i.ratio?i.ratio.toFixed(2):'?'} · ${i.mp.toFixed(1)} MP · heat ${i.tier}`,
    `${i.zone||'?'} · ${i.state||'?'}`,
    i.gov?`gov: ${i.gov.slice(0,48)}`:'gov: no step yet',
    warm?`warm: ${warm.slice(0,48)}`:'',
    (()=>{const lw=loadWarmStats();return lw?`loadwarm: ${lw.complete}/${lw.issued} · A ${lw.tierADone}/${lw.tierA} · hold ${lw.holdMs} ms ${lw.holdWhy} · ${lw.warm===1?'warm':lw.warm===0?'cold':'?'} · late ${lw.late} · poll max ${Math.round(lw.pollMaxMs)}`:'';})(),
    (()=>{const nb=noBlockStats();return nb?`noblock: ${nb.waited} late · max ${Math.round(nb.maxWaitMs)} ms · ${nb.standIns} stand-in · ${nb.blocks} blocked · ext ${nb.ext}`:'';})(),
    i.vs?i.vs.slice(0,52):'',i.f60?i.f60.slice(0,60):'',/* lag_fps60: on / wait / off <why> + share of the last 120 frames on the 16.7 ms beat (lib/town/fps60.ts) *//* lag_vsync: measured rate + share of the last 120 frames on target (frameCap.ts vsyncStatus) */
    `lag field ${i.sending?'on':'off (not sending)'} · ${i.cost<.001?'< 0.001':i.cost.toFixed(3)} ms/frame`].filter(Boolean).join('\n');
  },
  render(i:ReadoutInfo){mount();if(el)el.textContent=this.text(i);},
  dispose(){el?.remove();el=null;},
 };
}
export type FpsReadout=ReturnType<typeof createFpsReadout>;
