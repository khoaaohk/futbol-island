import {conductor} from '../conductor';import {noBlockFor} from './noBlockPrograms';import {warmFlight} from './warmQueue';
/**
 * calm-start (Dec 26 2026; `&lag_calm=0` = as before): ONE THING AT A TIME FOR THE DRIVER TOO.
 * A program is compiled beside the pictures, but the first DRAW with a program needs its pipeline at once, and that request stands behind every program the driver still compiles, whoever asked for it. Real
 * iPhone XS (Dec 5 to 8): the Arcade's glass cost 26 ms when the driver was free and 0.75 to 1.7 s at the end of the load warm's queue, and the whole picture stood still. So:
 *  - a first draw nobody sees yet (a room's pieces) waits until nothing is on its way (lib/conductor.ts `draws`, two seconds at most);
 *  - a first draw in view waits for it too, a quarter of a second at most (lib/graphics/noBlockPrograms.ts DRAW_LINK_MS);
 *  - while one of them waits, nobody hands over a new program: the load warm (components/Town.tsx passes `conductor.drawing`) and the rooms' queue (`warmFlight`), which otherwise keeps ONE program on its
 *    way instead of four, except for the door the player walks up to (`conductor.rush`).
 */
export function driverQueue(renderer:object){if(!conductor.on)return;
 conductor.driver(()=>noBlockFor(renderer)?.linking()??0,()=>!!noBlockFor(renderer)?.wanted());
 warmFlight(()=>conductor.rush?4:conductor.drawing?0:1);}
