/**
 * ONE exit from every arcade game back into the Arcade room (owner, Dec 3 2026: "when playing the arcade games and exit the arcade
 * games into the arcade, make sure they all have the same animations"). _recovery-nov20/ARCADE-EXIT-DEC3.md.
 *
 * Every game's Back ("Arcade" on the top bar, "Arcade" on the pause card, the rotate card's Back, a swipe / browser Back on an in-page
 * game) reaches ArcadeRoom's `exitGame`, in-page (components/arcade/GameLayer.tsx) and on the /arcade page alike. It plays the cabinet
 * glow, the mirror of the in-page "power on" glow the game opened with:
 *   cover   the cabinet-colour light glow rises over the game (COVER_MS, ease-in): the game is still under it;
 *   hold    the game is closed; the glow stays while the room draws its first frame (in-page: the paused room resumes at once;
 *           /arcade page: the room scene is built, capped at HOLD_CAP_MS) and the player stands at the game's cabinet;
 *   reveal  the glow fades off the room (REVEAL_MS, ease-out: the same keyframes and length as the power-on).
 * Light, never dark; opacity only (no layout); prefers-reduced-motion: no glow, the game closes at once.
 * No React / DOM here (Node tests read it).
 */
import type {ArcadeCabinetId} from './arcadeCatalog';
import {ARCADE_TABLE_ID,arcadeStand} from './arcadeCatalog';

export const GAME_EXIT_COVER_MS=140;
export const GAME_EXIT_REVEAL_MS=260;// = the power-on glow (GameGlow.module.css .powerOn)
export const GAME_EXIT_HOLD_CAP_MS=1600;
export const GAME_GLOW_DEFAULT='#ffd24a';
export type GameExitPhase='cover'|'hold'|'reveal';

/** Where a player stands to play a cabinet: the spot the room's walkTo() takes them to (lib/arcade/arcadeRoomScene.ts). A game opened
 *  by its own link (/arcade?game=<id>) lands here on Back, as an in-page game does (the player tapped Play there). */
export function arcadeStandSpot(c:{id:ArcadeCabinetId;x:number;z:number;yaw:number}):{x:number;z:number}{
 return c.id===ARCADE_TABLE_ID?{x:c.x+arcadeStand(c.id),z:c.z}:{x:c.x+Math.sin(c.yaw)*arcadeStand(c.id),z:c.z+Math.cos(c.yaw)*arcadeStand(c.id)};
}
