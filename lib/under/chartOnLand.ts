/**
 * The other side of the island's map, on land: components/IslandTravelMap.tsx asks for this file at the first press of its "Sea map" button. The same chart as under water (seaChart.ts), over
 * the island's side inside its dialog, in a tree of its own, with what your saves know (saves.ts, and the finds of the island's own dives). It only shows places: no flag, no "Show me".
 * Nothing of it is left once it is gone.
 */
import {multiplayerEnabled} from '../multiplayer/config';
import {DIVE_FINDS_SAVE_KEY} from '../town/water/reefDiscovery';
import {CHART_CSS,createChart} from './seaChart';
import {chartPlaces,chartTally} from './chartPlaces';
import {otherPlayers} from './crowd';
import {createPalWatch} from './palWatch';
import {BALL_IDS,readKept} from './saves';
type Pt={x:number;z:number};
/** What the island's general rules do for its buttons and text (app/globals.css), here where they do not reach. */
const BASE='*{box-sizing:border-box;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}button{font:inherit;cursor:pointer}@media(hover:hover) and (pointer:fine){button:not(:disabled):hover{filter:var(--btn-hover-filter)}}';
/** The finds of the island's own dives, as isleRoom.ts hands them to the sea's page. */
const dives=():string[]=>{try{const v=JSON.parse(localStorage.getItem(DIVE_FINDS_SAVE_KEY)??'null') as {spots?:Record<string,string[]>}|null;return Object.entries(v?.spots??{}).flatMap(([q,l])=>l.map(f=>q==='ball-crate'?f:q+':'+f));}catch{return[];}};
/** `at` = in the middle of the window; `turn` = back to the island's side there; `shut` = Done. */
export function seaSide(dialog:HTMLElement,o:{you:Pt;at:Pt;turn(at:Pt):void;shut():void}){
 const host=document.createElement('div'),own=host.attachShadow({mode:'open'}),style=document.createElement('style'),root=document.createElement('div'),kept=readKept(),got=new Set([...kept.balls,...dives()]),been=(id:string)=>kept.places.includes(id),pals=multiplayerEnabled()?createPalWatch():null;
 host.setAttribute('data-sea-side','');host.style.cssText='position:absolute;inset:0;z-index:20';style.textContent=BASE+CHART_CSS;own.append(style,root);dialog.append(host);let over=false;
 const chart=createChart(root,{dry:true,places:()=>chartPlaces(been,id=>got.has(id)),tally:()=>chartTally(been,BALL_IDS.filter(i=>got.has(i)).length),you:()=>o.you,next:()=>null,mates:pals?()=>pals.marks(o.you):undefined,crowd:otherPlayers(()=>o.you),go(){},
  open(on){if(!on&&!over)o.shut();},turn(at){over=true;o.turn(at);chart.close();window.setTimeout(gone,260);}});
 const gone=()=>{chart.dispose();host.remove();};chart.open(o.at);
 return{/** At once. */gone};}
