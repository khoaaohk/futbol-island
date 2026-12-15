'use client';
/**
 * The World Globe's HUD (plaza-globe, Dec 12 2026; DARK `lag_stadium2`): the world-anchored "See the numbers" prompt at each kiosk
 * (placed by lib/town/stadium2/globe/globe.ts from Town's HUD block, like the shop prompts) and the stats panel while one is open.
 * Rendered into its own root by the stadium's shop hook (lib/town/stadium2/mount.ts): Town carries no import for it.
 * Words for 7-10 year olds; numbers with thin spaces; no links out.
 */
import {useEffect,useRef,useSyncExternalStore} from 'react';
import {globePanel} from '@/lib/town/stadium2/globe/globePanelState';
import {fmtStat,statParts,globeTopCountries,type GlobeSnapshot} from '@/lib/town/stadium2/globe/globeData';
import type {GlobeStatId} from '@/lib/town/stadium2/globe/placement';
import styles from './GlobePanel.module.css';
import hud from './StadiumHud.module.css';// week-W6: the stadium's phone HUD layout rules (lazy, with this chunk)

const ROWS:readonly {id:GlobeStatId|'fish'|'goals';label:string;get:(s:GlobeSnapshot)=>number;say:string}[]=[
 {id:'players',label:'Player visits',get:s=>s.totals.players,say:'Each player counts once a day.'},
 {id:'countries',label:'Countries',get:s=>s.totals.countries,say:'Places where at least five kids played on the same day.'},
 {id:'games',label:'Games played',get:s=>s.totals.gamesPlayed,say:'Arcade games and live matches.'},
 {id:'minutes',label:'Minutes played',get:s=>s.totals.minutesPlayed,say:'All the time spent playing, added up.'},
 {id:'cards',label:'Cards collected',get:s=>s.totals.cardsCollected,say:'Football cards added to binders.'},
 {id:'fish',label:'Fish caught',get:s=>s.totals.fishCaught,say:'Fish landed at the island’s fishing spots.'},
];

function when(iso:string){const t=Date.parse(iso);if(!Number.isFinite(t))return 'a little while ago';const m=Math.round((Date.now()-t)/60000);
 if(m<2)return 'just now';if(m<60)return `${m} minutes ago`;const h=Math.round(m/60);if(h<48)return `${h} hour${h===1?'':'s'} ago`;return new Date(t).toLocaleDateString(undefined,{month:'long',day:'numeric'});}

export default function GlobeHud(){
 const open=useSyncExternalStore(globePanel.subscribe,globePanel.get,()=>null);
 return <>
  <button type="button" className={`store-enter-prompt ${hud.go}`} data-s2globe-go="" aria-label="See the World Globe numbers" hidden
   onClick={e=>{const id=e.currentTarget.dataset.s2globeGo as GlobeStatId|undefined;if(id)globePanel.open(id);}}>See the numbers</button>
  {open&&<GlobePanel stat={open} onClose={()=>globePanel.close()}/>}
 </>;
}

function GlobePanel({stat,onClose}:{stat:GlobeStatId;onClose:()=>void}){
 const data=useSyncExternalStore(globePanel.subscribe,globePanel.data,()=>null),source=globePanel.source();
 const close=useRef<HTMLButtonElement>(null);
 useEffect(()=>{close.current?.focus();const k=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};window.addEventListener('keydown',k);return ()=>window.removeEventListener('keydown',k);},[onClose]);
 const main=ROWS.find(r=>r.id===stat)??ROWS[0],reduced=typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 return <div className={styles.root} role="dialog" aria-modal="true" aria-labelledby="s2-globe-title" data-s2-globe-panel="" {...(reduced?{'data-reduced':''}:{})}
  onPointerDown={e=>{if(e.target===e.currentTarget)onClose();}}>
  <div className={styles.sheet}>
   <div className={styles.head}><h2 id="s2-globe-title" className={styles.title}>The World Globe</h2>
    <button ref={close} type="button" className={styles.close} onClick={onClose}>Close</button></div>
   <div className={styles.body}>
    <section className={styles.hero} aria-label={main.label}>
     <p className={styles.kicker}>{statParts(main.label,null).label/* ROUND3-R3: "Label:" then the big number */}</p>
     <p className={styles.big}>{data?fmtStat(main.get(data)):'…'}</p>
     <p className={styles.say}>{main.say}</p>
    </section>
    <ul className={styles.list}>
     {ROWS.filter(r=>r.id!==main.id).map(r=><li key={r.id} className={styles.row}><span className={styles.label}>{statParts(r.label,null).label}</span><span className={styles.num}>{statParts(r.label,data?r.get(data):null).num}</span></li>)}
    </ul>
    {/* polish2-P3: where the players come from, as text too (countries only, the snapshot's rounded counts) */}
    {data&&data.places.length?<p className={styles.say} data-s2globe-top="">Most players from: {globeTopCountries(data).map(c=>`${c.name} (${fmtStat(c.n)})`).join(', ')}</p>:null}
   </div>
   <p className={styles.foot}>{source==='sample'?<strong>Sample data (a local test build, not real players). </strong>:null}{data?<>Updated {when(data.updatedAt)}{source==='saved'?' (saved numbers)':''}. </>:'Loading the numbers. '}
    The globe shows players by country, never who they are.</p>
   {/* round4-Q6 (privacy policy s.18: a new use is "clearly shown in the game"): the football purpose + the place rule, kid words */}
   <p className={styles.foot} data-s2globe-rule="">Football is played all over the world. These are totals of everyone together. A place shows only when at least five players came from it on the same day.</p>
  </div>
 </div>;
}
