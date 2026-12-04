import * as T from 'three';
import {lagOn} from '../lagSwitches';

/**
 * lag_nightwarm (Dec 3 2026, _recovery-nov20/NIGHT-WARM-DEC3.md): night needs NO new shader programs.
 *
 * Why: three r169 puts the scene's light COUNTS into every program's cache key. The stadium's pooled floodlight (lib/town/fieldLighting.ts,
 * one SpotLight with lag_lights, four without) was hidden by day and shown at night, so switching to night re-keyed every lit program on
 * the island AND the warm queue's light signature (warmQueue.ts `warm:lights`): ~100 programs issued at once. On the real iPhone XS the
 * first uses of two of them waited ~1.2 s each behind that compile burst in WebKit's GPU process (`nb:first ? 1155 / 1199 frame`, no
 * `nb:block`: they had reported complete), 3.4 s of freezes in total.
 *
 * Fix: the pool is in the light set at ALL times (intensity 0 by day, as before), so day and night share one program per material, and the
 * spot loop in three's lights_fragment_begin is guarded by a uniform test on the light's colour (colour = colour * intensity: 0 by day). The
 * test reads a uniform, so every pixel takes the same branch: by day the spot math is skipped (no per-pixel cost, which is why the pool
 * was hidden by day, fieldLighting.ts:147); a skipped light added exactly 0 before (directLight.color = 0), so the picture is identical.
 * Off (default until a real iPhone runs it): today's behaviour.
 */
export function nightWarmOn():boolean{return lagOn('nightwarm');}

const SPOT_BLOCK='#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )';
const SPOT_PICK='spotLight = spotLights[ i ];';
export const SPOT_GUARD_MARK='/* nightwarm spot guard */';
/** three's lights_fragment_begin with every spot light's work wrapped in `if (colour > 0)`; null when the markers are missing / already done. */
export function guardSpotChunk(chunk:string):string|null{
 if(chunk.includes(SPOT_GUARD_MARK))return null;
 const b=chunk.indexOf(SPOT_BLOCK);if(b<0)return null;
 const p=chunk.indexOf(SPOT_PICK,b);if(p<0)return null;
 const r=chunk.indexOf('RE_Direct(',p);if(r<0)return null;
 const end=chunk.indexOf(';',r);const blockEnd=chunk.indexOf('#endif',chunk.indexOf('#pragma unroll_loop_end',b));if(end<0||blockEnd<0||end>blockEnd)return null;
 const at=p+SPOT_PICK.length;
 return chunk.slice(0,at)+`\n\t\t${SPOT_GUARD_MARK} if ( spotLight.color.r + spotLight.color.g + spotLight.color.b > 0.0 ) {`+chunk.slice(at,end+1)+'\n\t\t}'+chunk.slice(end+1);
}
let installed=false;
/** Patch three's chunk table once (before the first program with a spot light is compiled: islandWarm's stand-in lights, Town's field
 *  lighting). Programs compiled before it have no spot light (the pool is the only spot on the island), so nothing compiled is stale. */
export function installSpotGuard():boolean{
 if(installed)return true;
 const table=T.ShaderChunk as unknown as Record<string,string>;const out=guardSpotChunk(table.lights_fragment_begin);
 if(!out)return table.lights_fragment_begin.includes(SPOT_GUARD_MARK);
 table.lights_fragment_begin=out;installed=true;return true;
}
/** The pool's visibility: always with lag_nightwarm (the guard skips it by day), else night-only as before. */
export function poolVisible(night:boolean,blend:number,warm:boolean):boolean{return warm||night||blend>0;}
