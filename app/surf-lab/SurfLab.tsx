'use client';
/**
 * /surf-lab (review page, lib/dev/labRoutes.ts): one surf wave, full screen. Tap the water for the next view; ?hud=1 shows the frame time;
 * ?view=beach|chase|tunnel, ?time=day|sunset|night (else the player's own setting), ?size=puddle|wall|green|giant|huge, ?tier=0|1|2 start it in one state (no tier: the phone's heat decides). window.__surf is the world.
 */
import {useEffect,useRef,useState} from 'react';
import type {SurfView,SurfWorld} from '@/lib/surf/surfWorld';
import type {SurfSky} from '@/lib/surf/surfLight';
import {readTimeOfDay} from '@/lib/town/fishing/timeOfDay';
import {requestAnyOrientation} from '@/lib/orientationMode';
const VIEWS:[SurfView,string][]=[['beach','Beach'],['chase','Ride'],['tunnel','Tunnel']];
const SIZES=[['wall','Small'],['green','Big'],['giant','Giant'],['huge','Huge']] as const;
type Size='puddle'|(typeof SIZES)[number][0];
const CSS=`.surf-lab{position:fixed;inset:0;overflow:hidden;background:#6cbcf5;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;font-family:var(--btn-font,Arial,Helvetica,sans-serif)}
.surf-lab canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.surf-lab-bar{position:absolute;left:max(12px,env(safe-area-inset-left));right:max(12px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));display:flex;flex-wrap:wrap;gap:8px;justify-content:center;pointer-events:none}
.surf-lab-set{display:flex;padding:3px;border-radius:999px;background:#0b3f5c;pointer-events:auto}
.surf-lab-set button{min-width:44px;height:44px;padding:0 14px;border:0;border-radius:999px;background:transparent;color:#fff;font:800 15px/1 var(--btn-font,Arial,Helvetica,sans-serif);cursor:pointer}
.surf-lab-set button[aria-pressed=true]{background:#fff;color:#0b3f5c}
.surf-lab-set button:focus-visible{outline:3px solid #ffd15c;outline-offset:1px}
.surf-lab-set button:active{transform:scale(.96)}
.surf-lab-hud{position:absolute;top:max(10px,env(safe-area-inset-top));left:12px;padding:6px 10px;border-radius:8px;background:#0b3f5c;color:#fff;font:700 13px/1.35 var(--btn-font,Arial,sans-serif);font-variant-numeric:tabular-nums;white-space:pre;pointer-events:none}
.surf-lab-sorry{position:absolute;inset:0;display:grid;place-content:center;padding:32px;text-align:center;color:#0b3f5c;font-weight:700}`;
export default function SurfLab(){
 const canvas=useRef<HTMLCanvasElement>(null),hud=useRef<HTMLDivElement>(null),world=useRef<SurfWorld|null>(null);
 const [view,setView]=useState<SurfView>('tunnel'),[size,setSize]=useState<Size>('green'),[sky,setSky]=useState<SurfSky>('sunset'),[showHud,setShowHud]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{let gone=false,timer:ReturnType<typeof setInterval>|undefined;const q=new URLSearchParams(location.search);
  void Promise.all([import('@/lib/surf/surfWorld'),import('@/lib/surf/waveShape')]).then(([{createSurfWorld},{WAVE_PRESETS}])=>{if(gone||!canvas.current)return;
   const v=q.get('view') as SurfView|null,s=(q.get('time')??q.get('sky')) as SurfSky|null,z=q.get('size') as Size|null,tier=q.get('tier');
   const start={view:VIEWS.some(x=>x[0]===v)?v!:'tunnel',sky:s==='day'||s==='sunset'||s==='night'?s:readTimeOfDay(),size:z&&z in WAVE_PRESETS?z:'green'} as {view:SurfView;sky:SurfSky;size:Size};
   const w=createSurfWorld(canvas.current,{view:start.view,sky:start.sky,spec:WAVE_PRESETS[start.size],tier:tier==='0'||tier==='1'||tier==='2'?Number(tier) as 0|1|2:undefined});
   world.current=w;(window as unknown as {__surf?:SurfWorld}).__surf=w;setView(start.view);setSky(start.sky);setSize(start.size);w.start();
   if(q.get('hud')==='1'){setShowHud(true);timer=setInterval(()=>{if(hud.current)hud.current.textContent=`${w.stats.fps.toFixed(0)} pictures a second, slowest ${w.stats.worst.toFixed(0)} ms\n${w.stats.ms.toFixed(1)} ms of script, ${w.stats.draws} draws, ${(w.stats.triangles/1000).toFixed(1)}k triangles\n${w.renderer.domElement.width} x ${w.renderer.domElement.height}, water ${w.tier}`;w.stats.worst=0;},1000);}
  }).catch(e=>{console.error(e);if(!gone)setFailed(true);});
  return()=>{gone=true;clearInterval(timer);world.current?.dispose();world.current=null;};},[]);
 useEffect(()=>requestAnyOrientation(),[]);/* no "turn your phone" card here */
 const look=(v:SurfView)=>{setView(v);if(world.current)world.current.view=v;};
 const next=()=>look(VIEWS[(VIEWS.findIndex(x=>x[0]===view)+1)%VIEWS.length][0]);
 const big=async(s:Size)=>{setSize(s);const {WAVE_PRESETS}=await import('@/lib/surf/waveShape');world.current?.setSpec(WAVE_PRESETS[s]);};
 const light=(s:SurfSky)=>{setSky(s);world.current?.setSky(s);};
 return <main className="surf-lab"><style>{CSS}</style>
  <canvas ref={canvas} onClick={next} aria-label="A surf wave. Tap for the next view."/>
  {failed&&<p className="surf-lab-sorry">The wave could not start in this browser.</p>}
  {showHud&&<div ref={hud} className="surf-lab-hud" aria-hidden="true"/>}
  <div className="surf-lab-bar">
   <div className="surf-lab-set" role="group" aria-label="View">{VIEWS.map(([v,name])=><button key={v} type="button" aria-pressed={view===v} onClick={()=>look(v)}>{name}</button>)}</div>
   <div className="surf-lab-set" role="group" aria-label="Wave size">{SIZES.map(([s,name])=><button key={s} type="button" aria-pressed={size===s} onClick={()=>void big(s)}>{name}</button>)}</div>
   <div className="surf-lab-set" role="group" aria-label="Time of day">{([['day','Day'],['sunset','Sunset'],['night','Night']] as const).map(([s,name])=><button key={s} type="button" aria-pressed={sky===s} onClick={()=>light(s)}>{name}</button>)}</div>
  </div>
 </main>;
}
