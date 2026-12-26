/**
 * The light under water in the surf (duck dive, the second after a fall, the slow-motion shot): the big sea's own, lib/under/water.ts. One text of GLSL and one
 * table of colours for both, so whoever dives from the board is in the sea they know, at the hour they came from (owner, Dec 26 2026: the dive has to match the
 * under-water world; until then it had colours of its own, and the evening's were mixed out of the day's).
 *
 * What stays the dive's own is what it is liked for: the water is brighter towards the sun and deeper away from it (DIVE), its shafts are a few soft planes in
 * one draw (duckWater.ts createClouds) and not worked out per pixel, and the wave rolls over it all.
 */
import * as T from 'three';
import {WATER_GLSL,setMood,shadeOf,type Hour,type WaterUniforms} from '../under/water';
import {SURF_LIGHT} from './surfLight';

/** The text every material down here shares with the big sea: no rays in the pixels, no lamps. */
export const DIVE_GLSL=WATER_GLSL(0,false,false);
/** `lens` = how deep the eye is held to be in the big sea's table (m), `open` = how deep that sea is where the surf deck stands (m): the blue of the place. The water straight ahead takes `away` of its colour, and towards the sun it gains `sun` of a blue between it and the deep.
 *  `haze`: it swallows so much more a metre than the open sea: the little reef ends some thirty metres off. */
export const DIVE={lens:2.4,open:14,away:.86,sun:1.0,haze:1.25} as const;
/** What the big sea has no word for: how bright the shafts are, foam from below (lit, in the shade), the sky in the window. */
type Own={ray:number;foam:string;shade:string;sky:number};
export const OWN:Record<Hour,Own>={
 day:{ray:.55,foam:'#f4feff',shade:'#6fc3dc',sky:1.25},
 sunset:{ray:.66,foam:'#ffeedd',shade:'#7f8fc4',sky:1.45},
 night:{ray:.50,foam:'#c5dcf6',shade:'#3a5f9c',sky:1.6},
};
export type Shot=Own&{/** What glows by itself: plankton. */bio:number;ahead:string;up:string;down:string;glow:string;/** Light on things, all of it. */light:string;/** The sun or the moon on things, and its brightness. */key:string;sun:number};
const mix=(a:number,b:number,k:number)=>'#'+new T.Color(a).lerp(new T.Color(b),k).getHexString(),hex=(a:number)=>'#'+new T.Color(a).getHexString(),{day,sunset,night}=SURF_LIGHT;
/** Inside the wall, in the slow-motion shot (rideShot.ts): turquoise, light above, deep blue green below; at night the blue of the wave round it (surfLight.ts WAVE_NIGHT). */
export const SHOT_MOOD:Record<Hour,Shot>={
 day:{ahead:'#17a9bd',up:'#a8f6ea',down:'#075471',glow:'#fff3c8',light:'#ffffff',key:hex(day.sunCol),sun:1.25,ray:.7,foam:'#f6fffb',shade:'#7ecfd8',sky:1,bio:0},
 sunset:{ahead:'#12849c',up:'#6fe0cf',down:'#0a3560',glow:'#ffb98a',light:'#ffffff',key:mix(sunset.foam,sunset.rose,.20),sun:1.12,ray:.7,foam:'#fff4e8',shade:'#6cb6c0',sky:1,bio:0},
 night:{ahead:'#174c8a',up:'#6ea3dc',down:'#07204c',glow:'#a8c4f4',light:'#a4bce8',key:hex(night.sunCol),sun:1.15,ray:.6,foam:'#cfe6f8',shade:'#41719f',sky:1,bio:1},
};
/** The light lies in wide fields over the bottom, and they wander: the same sums as `field` and `broad` in the shaders (lib/under/deepLight.ts, water.ts; tests/surf-duck.cjs holds them to it). */
export const lightAt=(x:number,z:number,t:number)=>{const s=(a:number,b:number,v:number)=>{const k=Math.min(1,Math.max(0,(v-a)/(b-a)));return k*k*(3-2*k);},S=Math.sin,K=Math.cos;
 return(.30+.80*s(-.45,.50,S(x*.71+.8*S(z*.47)+t*.16)*K(z*.63-t*.11)+.12))*(.60+.60*s(-.55,.60,S(x*.105+1.6*S(z*.071)+t*.05)*K(z*.087-t*.04)+.35*S(x*.041-z*.053)));};
/** A dive lasts three seconds, so it begins at a moment when they lie over this reef: out of 48 moments from `from` on (s) the best: half of it in the full sun, in pools with shade between them. `slant` = the way the light falls, `floor` = where the bottom lies. */
export const sunny=(slant:{x:number;y:number},floor:number,from:number)=>{let best=from,most=-9;for(let k=0;k<48;k++){const t=from+k*6.7;let m=0,q=0;for(let x=-9;x<=0;x+=3)for(let z=-2.4;z<=2.5;z+=2.4){const l=lightAt(x-slant.x*floor,z-slant.y*floor,t+1.5);m+=l/12;q+=l*l/12;}m=1.4*Math.sqrt(Math.max(0,q-m*m))-Math.abs(m-.66);if(m>most){most=m;best=t;}}return best;};
const V=new T.Vector3(),C=new T.Color(),lin=(h:string,v:T.Vector3)=>{C.set(h);return v.set(C.r,C.g,C.b);};
export const hourOf=(sky:string):Hour=>sky==='sunset'||sky==='night'?sky:'day';
/** The water and the light of an hour: the big sea's row for so shallow a place, then what is the dive's own. The shot keeps its own table: its picture is the wall of the wave. */
export function setWater(U:WaterUniforms,sky:string,shot=false){const h=hourOf(sky);setMood(U,DIVE.lens,{from:h,to:h,k:1},{shade:shadeOf(DIVE.open),more:0,x:-1,z:0});const A=U.uAhead.value;
 if(!shot){U.uSide.value.addScaledVector(V.copy(A).lerp(U.uDown.value,.5),DIVE.sun);A.multiplyScalar(DIVE.away);U.uFog.value.multiplyScalar(DIVE.haze);U.uSides.value.set(.90,.80);return;}
 U.uSides.value.set(1,0);
 const m=SHOT_MOOD[h],up=lin(m.up,U.uUp.value),down=lin(m.down,U.uDown.value),L=lin(m.light,U.uLightC.value).multiplyScalar(1.06);lin(m.ahead,A);lin(m.glow,U.uGlow.value);U.uSide.value.set(0,0,0);U.uFog.value.set(.180,.082,.060);
 lin(m.key,U.uSkinKey.value).multiplyScalar(m.sun);U.uKey.value.multiplyVectors(U.uSkinKey.value,L);/* no warm light close to the lens: it stands in the wall of the wave */U.uFill.value.setScalar(-.613);
 U.uAbove.value.setScalar(.13).addScaledVector(up,.24).addScaledVector(A,.46).multiply(L);U.uBelow.value.setScalar(.02).addScaledVector(down,.55).addScaledVector(A,.25).multiply(L);U.uRayC.value.copy(lin(m.glow,V));U.uBio.value=m.bio;}
