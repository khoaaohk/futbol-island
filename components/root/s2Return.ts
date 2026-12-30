/**
 * CAM-P0g (Dec 16 2026, owner 200 / 201 / 204: "the stadium is missing"; every one of his pictures was a `/play?from=resume` page).
 * `/play?from=arcade|konbini|museum|shop|resume` is the static /island-return page (next.config.mjs rewrite), which imports Town (and so
 * the island's modules) with its own JS: they evaluated BEFORE anything handed the new stadium's west numbers over (on /play that is
 * gameLoader -> stadium2Land.s2Enter, before the game chunk). The world was built without the bowl and the west land while islandPacks
 * (s2t: the switch is not off) streamed the switch-on bake: its baked dressing (ad boards, crowd, scoreboard, arch, screens) floated
 * round an empty footprint, the west beach was sea.
 * This module is the return page's FIRST import (components/IslandReturnWarm.tsx): it repeats the /play page's decision, synchronously,
 * before Town's modules evaluate: the tab's /play load stored s2Enter's answer (stadium2Land.ts S2_RETURN_KEY in sessionStorage); '1' =
 * the numbers are handed over (as s2Enter does: the land + the map art); anything else (no answer: a cold link straight to the return,
 * private mode, the bake gate said off) = the switch is IGNORED for this page (S2_OFF_KEY: the default world AND the default bake,
 * consistent; never the half world). `lag_stadium2=0` / `lag=0`: off as on /play. Not part of /play's first-load JS.
 * HOTFIX-RETURN (Dec 16): s2Enter's phone rule repeated: a phone whose return takes the DEVICE build (a died / failed pre-built record
 * since the stored /play load) ignores the switch too: the stadium is never built on a phone (prebuiltPath is already the page's import).
 * SPEED-1 (Dec 29): the tab's '0' of a phone that built its own island is out of date once the packs have come behind it (lib/town/packsLater.ts,
 * mark 'b<build>'): those are the NEW island's. "Off" asked for the default bake: 0.8 of the 4.7 MB round the square are the same files, 3.9 MB came again on the
 * very line that was too slow. The mark is only written when all of the new island's arrival files are in this browser's cache.
 */
import * as S2 from '@/lib/town/stadium2Land';
import {setS2Land,S2_OFF_KEY} from '@/lib/town/stadium2Gate';
import {prebuiltWanted,packsWarmSeen,PB_WARM_KEY} from '@/lib/prebuiltPath';
export function s2ReturnDecide(search:string,stored:string|null,phoneDevice=false):'on'|'off'|'asked-off'{
 if(/[?&](lag_stadium2|lag)=0(&|$)/.test(search))return 'asked-off';return stored==='1'&&!phoneDevice?'on':'off';}
if(typeof window!=='undefined'){let stored:string|null=null;try{stored=packsWarmSeen()&&localStorage.getItem(PB_WARM_KEY)![0]==='b'?'1':sessionStorage.getItem(S2.S2_RETURN_KEY);}catch{stored=null;}
 let pd=false;if(stored==='1')try{pd=!prebuiltWanted()&&typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;}catch{pd=false;}
 const d=s2ReturnDecide(location.search,stored,pd),G=globalThis as {[k:string]:unknown};
 if(d==='on'){setS2Land(S2 as never);void import('@/lib/town/stadium2/mapArt').then(a=>{S2.S2RT.map=a as never;},()=>{/* no map art */});}
 else if(d==='off')G[S2_OFF_KEY]=true;}
