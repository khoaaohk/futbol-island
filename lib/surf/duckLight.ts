/**
 * The light under water in the surf (duck dive, the second after a fall, the slow-motion shot): one text of GLSL that every material down there shares, so
 * sand, corals, fish, board and surfer stand in the same light. It takes the place of lib/under's WATER_GLSL (same names, same uniforms, `tinted`).
 *
 * What it does: the sun comes from above (bent at the surface) as a warm key, the water fills from all sides in its own turquoise, the pale sand throws warm
 * light back up, a fine net of light runs over whatever looks up. On the way to the eye the water swallows red first, then green, and what is left is a clear
 * blue, brighter towards the sun and deep away from it. Shafts are not worked out per pixel: they are a few soft planes in one draw (duckWater.ts createClouds).
 */
import * as T from 'three';
import {WATER_GLSL} from '../under/water';
import {DEEP_GLSL,createDeepSkin} from '../under/deepLight';
import {SURF_LIGHT} from './surfLight';

export type Mood={ahead:string;up:string;down:string;glow:string;/** Light on things, all of it. */light:string;/** The sun or the moon on things, its brightness, and in the shafts. */key:string;sun:number;ray:number;/** Foam from below: lit, in the shade. */foam:string;shade:string;/** Brightness of the sky in the window. */sky:number;/** Plankton that glows by itself. */bio:number};
const mix=(a:number,b:number,k:number)=>'#'+new T.Color(a).lerp(new T.Color(b),k).getHexString(),hex=(a:number)=>'#'+new T.Color(a).getHexString(),{day,sunset,night}=SURF_LIGHT;
/** All out of the surf's own table of the times of day (surfLight.ts), so the dive has the evening you came from. */
export const MOOD:Record<string,Mood>={
 day:{ahead:mix(day.body,day.deep,.12),up:mix(day.shallow,day.leaf,.45),down:mix(day.deep,day.body,.25),glow:mix(day.glow,day.leaf,.35),light:'#ffffff',key:hex(day.sunCol),sun:1.55,ray:.55,foam:'#f4feff',shade:'#6fc3dc',sky:1.25,bio:0},
 sunset:{ahead:mix(sunset.gem,day.deep,.70),up:mix(sunset.shallow,sunset.leaf,.4),down:mix(sunset.deep,day.deep,.55),glow:mix(sunset.sunCol,sunset.gold,.4),light:'#ffffff',key:mix(sunset.glow,sunset.rose,.25),sun:1.30,ray:.90,foam:'#ffeedd',shade:'#7f8fc4',sky:1.45,bio:0},
 night:{ahead:mix(night.body,night.deep,.55),up:mix(night.shallow,night.leaf,.4),down:mix(night.deep,night.zenith,.35),glow:mix(night.glow,night.gold,.4),light:'#8fa6d8',key:hex(night.sunCol),sun:1.15,ray:.45,foam:'#c5dcf6',shade:'#3a5f9c',sky:1.6,bio:1},
};
/** Inside the wall, in the slow-motion shot (rideShot.ts): turquoise, light above, deep blue green below. */
export const SHOT_MOOD:Record<string,Mood>={
 day:{ahead:'#17a9bd',up:'#a8f6ea',down:'#075471',glow:'#fff3c8',light:'#ffffff',key:hex(day.sunCol),sun:1.25,ray:.7,foam:'#f6fffb',shade:'#7ecfd8',sky:1,bio:0},
 sunset:{ahead:'#12849c',up:'#6fe0cf',down:'#0a3560',glow:'#ffb98a',light:'#ffffff',key:mix(sunset.foam,sunset.rose,.20),sun:1.12,ray:.7,foam:'#fff4e8',shade:'#6cb6c0',sky:1,bio:0},
 night:{ahead:'#11557c',up:'#62aecb',down:'#07224a',glow:'#a8c4f4',light:'#a4bce8',key:hex(night.sunCol),sun:1.15,ray:.6,foam:'#cfe6f8',shade:'#41719f',sky:1,bio:1},
};

/** One text with the big sea (lib/under/deepLight.ts). */
export {DEEP_GLSL,createDeepSkin};
/** lib/under's own light out, this one in. */
export const tinted=(fs:string)=>{for(const n of [0,2,3])fs=fs.replace(WATER_GLSL(n),()=>DEEP_GLSL);return fs;};

