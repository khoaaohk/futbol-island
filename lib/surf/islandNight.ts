/** SURF-ISLE (Dec 23 2026): the surf's colours at night, moonlit like the island's own night (islandLighting.ts). Added next to day and sunset without touching surfLight.ts. */
import type * as T from 'three';
import {SURF_LIGHT,type SurfLight,type SurfSky} from './surfLight';
export const NIGHT:SurfLight={sun:[.3,.36,.88],through:[-.42,.3],sunCol:0x9fb4f0,low:0x2b3f7c,mid:0x171e58,zenith:0x090d36,glow:0x7f93dc,
 deep:0x0a2a58,body:0x14568a,gem:0x146a8e,leaf:0x3f9fb4,gold:0x9fc6e6,reef:0x1c4a78,shallow:0x1f6a9a,sand:0x6f7fa8,foam:0xc9d8f6,foamShade:0x5f78b4,land:0x1a3350,landLit:0x33557a,sandLit:0x6c7ca6,dim:.34};
export type IslandTime='day'|'sunset'|'night';
/** The surf's sky for the island's time. */
export function skyFor(t:IslandTime):SurfSky{(SURF_LIGHT as Record<string,SurfLight>).night=NIGHT;return t as SurfSky;}
/** The foam rim of the opening water. */
export const RIM:Record<IslandTime,string>={day:'#ffffff',sunset:'#ffe9d6',night:'#8fa6d8'};
/** How the island's picture changes when the time is switched while it stands there: the change of the horizon's own colour. */
export function horizonShift(from:IslandTime,to:IslandTime):[number,number,number]{const h=(t:IslandTime)=>{const c=SURF_LIGHT[skyFor(t)].low;return[c>>16&255,c>>8&255,c&255];},a=h(from),b=h(to);return[0,1,2].map(i=>Math.min(2.2,b[i]/a[i])) as [number,number,number];}
/** The surfer's own lamps: weaker and blue at night, so nobody glows. Works both ways. */
export function dimLamps(scene:T.Scene,t:IslandTime){scene.traverse(o=>{const l=o as T.Light;if(!l.isLight)return;const was=(l.userData.day??={i:l.intensity,c:l.color.clone()}) as {i:number;c:T.Color};l.intensity=was.i;l.color.copy(was.c);if(t==='night'){l.intensity*=.5;l.color.lerp({r:.45,g:.55,b:1} as T.Color,.55);}});}
