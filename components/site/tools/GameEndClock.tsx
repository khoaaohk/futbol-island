'use client';
import {useEffect,useState} from 'react';
import {ADULT,cleanSetup,clock24,guessStart,readGame,readTime,sinceKickOff,whistles,type GameSetup,type Reading} from '@/lib/site/tools/gameEnd';
import {store} from './toolAudio';
import s from './newTools.module.css';
/**
 * "¿Cuántos minutos faltan?" (Dec 27 2026; the top of /es/tools/soccer-playing-time-calculator). The reader gives the kick-off
 * time; the board says about how long is left, the minute of the game and when it ends (lib/site/tools/gameEnd.ts). The server
 * renders an example (kick-off 19:00, seen at 20:21), so the first paint has the final height and says "Ejemplo" until the
 * device's own time is read. Until the reader sets a start, the answer begins with "Si empezó a esa hora": the start is a guess. It redraws once a minute and only while the page is visible (AGENTS.md heat rule). Nothing is sent
 * anywhere; the start time stays on this device for four hours, so a reload during the game keeps it.
 */
export type EndPreset={id:string;label:string;half:number};
type Saved={at:number;start:number;set:boolean;preset:string;setup:GameSetup};
const KEY='fi-game-end-v1',KEEP=4*60*60*1000,EXAMPLE={start:19*60,now:20*60+21};
const nowMin=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()+d.getSeconds()/60;};
const dur=(m:number)=>m<60?`${m} min`:`${Math.floor(m/60)} h${m%60?` ${m%60} min`:''}`;
const local=(m:number)=>{const x=((Math.round(m)%1440)+1440)%1440;try{return new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit'}).format(new Date(2026,0,1,Math.floor(x/60),x%60));}catch{return clock24(x);}};
const STAGE={before:'Antes del partido',first:'Primer tiempo',rest:'Descanso',second:'Segundo tiempo',over:'Final'} as const;
function words(r:Reading,g:GameSetup,set:boolean){
 const added=r.toEnd-r.play-(r.stage==='first'?g.rest:0),list=(x:readonly (string|false)[])=>{const y=x.filter(Boolean);return `${y.length>1?`${y.slice(0,-1).join(', ')} y ${y[y.length-1]}`:y[0]}.`;};
 if(r.stage==='before')return {top:'Empieza en',big:dur(r.toNext),under:`Dura unos ${whistles(g).end} minutos, con el descanso y el tiempo añadido.`};
 if(r.stage==='over')return {top:'Según la hora de inicio',big:'Ya terminó',under:'Si hay tiempo extra, son 30 minutos más y su tiempo añadido.'};
 const top=!set?'Si empezó a esa hora, faltan unos':r.toEnd===1?'Falta':'Faltan unos',big=`${r.toEnd} min`;
 if(r.stage==='rest')return {top,big,under:`El segundo tiempo empieza en unos ${r.toNext} min.`};
 if(r.stage==='first')return {top,big,under:list([`${r.play} de juego`,g.rest>0&&`${g.rest} de descanso`,added>0&&`${added} de tiempo añadido`])};
 return {top,big,under:r.play>0?list([`${r.play} de juego`,added>0&&`${added} de tiempo añadido`]):'Solo queda el tiempo añadido.'};
}
export default function GameEndClock({presets}:{presets:readonly EndPreset[]}){
 const [start,setStart]=useState(EXAMPLE.start),[set,setSet]=useState(false),[now,setNow]=useState<number|null>(null);
 const [preset,setPreset]=useState(presets[0].id),[g,setG]=useState<GameSetup>(ADULT);
 /* the device's clock, once a minute while the page is visible */
 useEffect(()=>{
  let id:ReturnType<typeof setTimeout>|undefined;
  const tick=()=>{clearTimeout(id);if(document.visibilityState!=='visible')return;setNow(nowMin());id=setTimeout(tick,60050-Date.now()%60000);};
  const v=store.get<Saved>(KEY);
  const kept=v&&typeof v.start==='number'&&Date.now()-v.at<KEEP?v:null;
  if(kept){setG(cleanSetup(kept.setup));if(presets.some(p=>p.id===kept.preset))setPreset(kept.preset);}
  if(kept?.set){setStart(kept.start);setSet(true);}else setStart(guessStart(nowMin()));
  tick();document.addEventListener('visibilitychange',tick);
  return ()=>{clearTimeout(id);document.removeEventListener('visibilitychange',tick);};
 },[]);// eslint-disable-line react-hooks/exhaustive-deps
 const save=(x:{start?:number;preset?:string;setup?:GameSetup})=>{const v:Saved={at:Date.now(),start,set:set||x.start!==undefined,preset,setup:g,...x};setStart(v.start);setSet(v.set);setPreset(v.preset);setG(v.setup);setNow(nowMin());store.set(KEY,v);};
 const live=now!==null,r=readGame(g,sinceKickOff(now??EXAMPLE.now,start)),w=words(r,g,set),show=live?local:clock24;
 const num=(label:string,value:number,options:readonly number[],set:(n:number)=>void)=><label className={s.label}>{label}
  <select className={s.input} value={value} onChange={e=>set(Number(e.target.value))}>{options.map(n=><option key={n} value={n}>{n} min</option>)}</select></label>;
 const upTo=(n:number)=>Array.from({length:n+1},(_,i)=>i);
 return <div className={s.tool} data-tool="game-end">
  <div className={`${s.panel} ${s.startRow}`}>
   <label className={s.label}>¿A qué hora empezó el partido?
    <input className={s.input} type="time" value={clock24(start).padStart(5,'0')} onChange={e=>{const v=readTime(e.target.value);if(v!==null)save({start:v});}}/></label>
   <button type="button" className={s.btn} onClick={()=>save({start:Math.floor(nowMin())})}>Empieza ahora</button>
  </div>
  <section className={s.board} aria-label="Cuánto falta para que termine el partido">
   <div className={s.boardTop}>{w.top}{live?<span>{STAGE[r.stage]}</span>:<em className={s.example}>Ejemplo</em>}</div>
   <p className={w.big.length>7?`${s.clock} ${s.clockLong}`:s.clock}>{w.big}</p>
   <p className={s.under}>{w.under}</p>
   <div className={s.pair}>
    {r.stage==='before'?<div><span>Hora de inicio</span><b>{show(start)}</b></div>:<div><span>Minuto del partido</span><b>{r.minute}{r.plus>0&&`+${r.plus}`}′</b></div>}
    <div><span>Hora del final</span><b>{show(start+whistles(g).end)}</b></div>
   </div>
  </section>
  <div className={s.panel}>
   <div className={s.grid}>
    <label className={`${s.label} ${s.wide}`}>Tipo de partido
     <select className={s.input} value={preset} onChange={e=>{const p=presets.find(x=>x.id===e.target.value);if(p)save({preset:p.id,setup:p===presets[0]?ADULT:{half:p.half,rest:10,added:[0,0]}});}}>{presets.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
    {num('Añadido, 1.er tiempo',g.added[0],upTo(20),n=>save({setup:{...g,added:[n,g.added[1]]}}))}
    {num('Añadido, 2.º tiempo',g.added[1],upTo(20),n=>save({setup:{...g,added:[g.added[0],n]}}))}
    <div className={s.wide}>{num('Descanso',g.rest,upTo(15),n=>save({setup:{...g,rest:n}}))}</div>
   </div>
   <p className={s.hint}>Es un cálculo con la hora de tu teléfono, no el marcador oficial: esta página no recibe datos del partido. Si viste cuánto añadió el árbitro, ponlo aquí y el resultado será más exacto.</p>
  </div>
 </div>;
}
