/**
 * Lights are a night thing (owner, Dec 9 2026, on a shot of the town square at Sunset with warm pools under the string lights and
 * lamp posts: "for the sunset mode, we should not show the lights to save on rendering this and heat").
 *
 * The island has three times of day the player picks (Settings: Day / Sunset / Night; lib/town/fishing/timeOfDay.ts), no running
 * clock. Since Nov 27/28 the comic look lit its string bulbs, lamp glass, shop windows, lanterns, the ground glow pools, the
 * carriage lights and the car lamps already at Sunset. Now every ARTIFICIAL light treats Sunset exactly like Day: pools / halos
 * hidden (not drawn), emissive dusk shares 0, bulbs and lamp heads stay plain objects. Night is untouched. The Sunset LOOK itself
 * (sky, sun, warm ambient, water tint, the sun patches inside the train) is not a light and stays.
 *
 * `&sunsetlights=1` restores the old Sunset lights (comparison only).
 */
import {urlSearch} from './comicLook';

let cachedSearch:string|null=null,cachedOn=false;
/** The comparison switch `&sunsetlights=1` (read from the URL, cached per search string). */
export function sunsetLightsOn():boolean{const s=urlSearch();if(s!==cachedSearch){cachedSearch=s;try{cachedOn=new URLSearchParams(s).get('sunsetlights')==='1';}catch{cachedOn=false;}}return cachedOn;}
/** Pure: are the artificial lights in their Sunset (dusk) state for this mode? Only with the comparison switch. */
export const duskLightsFor=(mode:string,escape:boolean):boolean=>mode==='sunset'&&escape;
/** Pure: the time of day the artificial lights follow: Sunset behaves as Day unless the comparison switch is on. */
export const lightModeFor=(mode:string,escape:boolean):string=>mode==='sunset'&&!escape?'day':mode;
/** The island's own: dusk lights now (Sunset + switch). */
export function duskLights(mode:string):boolean{return duskLightsFor(mode,sunsetLightsOn());}
/** The island's own: the time of day the artificial lights follow now. */
export function lightMode(mode:string):string{return lightModeFor(mode,sunsetLightsOn());}
