// The World Globe's panel state (plaza-globe, Dec 12 2026): which kiosk's panel is open and the numbers it shows. A tiny external store
// shared by the 3-D globe (globe.ts: the prompt, the data) and its HUD chunk (components/stadium2/GlobeHud.tsx). No React import.
import type {GlobeSnapshot} from './globeData';
import type {GlobeStatId} from './placement';
type L=()=>void;const subs=new Set<L>();let open:GlobeStatId|null=null,snap:GlobeSnapshot|null=null,source:'live'|'saved'|'sample'|null=null;
const emit=()=>{for(const f of [...subs])f();};
export const globePanel={
 subscribe(f:L){subs.add(f);return ()=>{subs.delete(f);};},
 get:()=>open,open(id:GlobeStatId){open=id;emit();},close(){open=null;emit();},
 data:()=>snap,source:()=>source,setData(s:GlobeSnapshot,from:'live'|'saved'|'sample'){snap=s;source=from;emit();},
};
