/**
 * The Point floats (owner, Dec 25 2026: "the platform should be shifting with the waves a bit"): it rises and leans with the swell that passes 22 m out (seaSwell.ts keeps the
 * water beside the deck calm) and with a slow float of its own. One pose for all: what is drawn (islandLook.ts, islandLamps.ts: uSway) and what one stands on (islandPlace.ts).
 * It is added when the deck is drawn, after its shadow was looked up: the island keeps its shadow picture for many frames, and a deck that moved in it would flicker.
 * Pure (tests/surf-isle.cjs).
 */
import {POINT} from './islandArea';
/** The most it does: m up or down, m per m along x and along z. */
export const SWAY={up:.1,x:.010,z:.012,/** m from the deck's middle to where the swell is asked */ask:34} as const;
/** x = up (m), y = lean along x, z = lean along z. */
export type Sway={value:{x:number;y:number;z:number}};
const clamp=(v:number,m:number)=>Math.max(-m,Math.min(m,v));
/** One step: `t` s on the deck's clock, `lift` the drawn swell's height (m, never under 0). */
export function stepSway(s:Sway,dt:number,t:number,lift?:(x:number,z:number,seen?:boolean)=>number){
 const R=SWAY.ask,e=lift?lift(POINT.x+R,POINT.z,true):0,w=lift?lift(POINT.x-R,POINT.z,true):0,n=lift?lift(POINT.x,POINT.z-R,true):0,o=lift?lift(POINT.x,POINT.z+R,true):0,k=1-Math.exp(-dt/.9),v=s.value;
 v.x+=(clamp(.040*Math.sin(t*.83)+.018*Math.sin(t*1.37+1)+(e+w+n+o)*.04,SWAY.up)-v.x)*k;
 v.y+=(clamp(.0042*Math.sin(t*.71+.6)+.0018*Math.sin(t*1.13)+(e-w)*.006,SWAY.x)-v.y)*k;
 v.z+=(clamp(.0055*Math.sin(t*.62+2.1)+.0022*Math.sin(t*1.21+.4)+(o-n)*.007,SWAY.z)-v.z)*k;}
/** How far the deck stands over its place at x, z (island metres). */
export const swayAt=(s:Sway,x:number,z:number)=>s.value.x+(x-POINT.x)*s.value.y+(z-POINT.z)*s.value.z;
/** The same in a vertex program: `p` in the island's metres. */
export const SWAY_GLSL=`uniform vec3 uSway;float swayAt(vec2 p){return uSway.x+dot(p-vec2(${POINT.x.toFixed(1)},${POINT.z.toFixed(1)}),uSway.yz);}`;
