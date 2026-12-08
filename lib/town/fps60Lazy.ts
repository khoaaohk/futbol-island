// rc-28 (Dec 8 2026, bundle trim): lag_fps60 (DARK) code (lib/town/fps60.ts + fps60Badge.ts, ~3.2 KB gzip) loads as its own chunk,
// started when this file is evaluated and only with the switch on; Town reads it when its frame loop is set up (after the island
// download, so it is here by then; if not, that session runs as with the switch off and says `fps60:lazy miss`). The `?fps=1`
// readout's status line lives here so lib/perf/frameStats.ts does not pull the module in.
import {lagOn} from '../lagSwitches';
type Fps60Mod=typeof import('./fps60')&{createFps60Badge:typeof import('./fps60Badge').createFps60Badge};
let mod:Fps60Mod|null=null;
if(typeof window!=='undefined'&&lagOn('fps60'))Promise.all([import('./fps60'),import('./fps60Badge')]).then(([a,b])=>{mod={...a,createFps60Badge:b.createFps60Badge};},()=>{/* stays off */});
/** The loaded module (null until it is here, or with the switch off). */
export const fps60Mod=():Fps60Mod|null=>mod;
let active:{status(now:number):string}|null=null;
export function setActiveFps60(g:{status(now:number):string}|null){active=g;}
/** `?fps=1` readout line ('' while lag_fps60 is off). */
export const fps60Status=()=>active?active.status(typeof performance!=='undefined'?performance.now():0):'';
