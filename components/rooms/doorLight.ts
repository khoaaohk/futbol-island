/**
 * Rooms door (Dec 2 2026, owner: "it should have the door effect like the konbini" for ALL rooms): the ONE door transition of the
 * in-page rooms, pure (no React, Node-tested in tests/rooms-inpage.cjs). Drawn by RoomDoor.tsx as a screen-space light that opens at
 * the door's projected spot (a door-shaped slit of light, then a soft light that grows over the screen), the swap under full light,
 * then the light clears off the room. Leaving is the reverse: the light gathers over the room, the swap, then it narrows back into the
 * door where the player stands on the island. Transform + opacity only; never dark, never a spinner or text. Each room tints the light
 * (DOOR_TINTS); the motion is the same for all. prefers-reduced-motion: a plain 120 ms cross-fade, no travel.
 */
export type DoorTint={core:string;mid:string;edge:string};
/** The room's light: Konbini = its warm shop white (KonbiniDoorSlide's), museum = gallery warm, Kit Shop = white, arcade = its neon pink. */
export const DOOR_TINTS:Readonly<Record<string,DoorTint>>={
 konbini:{core:'#ffffff',mid:'#fffbef',edge:'#e8f6f3'},
 museum:{core:'#fffdf8',mid:'#f8f0e0',edge:'#f1e2c6'},
 shop:{core:'#ffffff',mid:'#f6f5f1',edge:'#e7ebee'},
 arcade:{core:'#fff6fc',mid:'#ffc2ec',edge:'#ff6fcf'},
};
export const doorTint=(room:string):DoorTint=>DOOR_TINTS[room]??DOOR_TINTS.konbini;
/** open = tap -> full light (the swap happens under it); reveal = light clears off the room; close = light gathers over the room;
 *  clear = light narrows into the island door; reduced = every step of the reduced-motion cross-fade. */
export const DOOR_MS={open:180,openHeld:150,reveal:260,close:140,clear:300,reduced:120} as const;
/** hold = not ready yet: the door is open partway (with the progress ring at it) until the room is ready, then `open` finishes it.
 *  depart = a real page load follows (a cabinet game, the fallback page): the light stays up until the page goes. */
export type DoorPhase='hold'|'open'|'reveal'|'close'|'clear'|'depart';
export type DoorView={phase:DoorPhase;x:number;y:number;room:string;n:number;from?:DoorPhase};
/** The light element is GLOW_PX wide (a small layer, scaled on the compositor); this is the scale at which it covers the whole screen
 *  from (x, y): its radius reaches past the farthest corner (the gradient's solid part ends at 80 %). */
export const GLOW_PX=200;
export function coverScale(x:number,y:number,w:number,h:number):number{
 const far=Math.hypot(Math.max(x,w-x),Math.max(y,h-y));return Math.max(1,(far*2/.8)/GLOW_PX);
}
/** A door's screen spot from its projected NDC point (clamped inside the screen like the ring). */
export function doorSpot(ndcX:number,ndcY:number,w:number,h:number):{x:number;y:number}{
 const x=(ndcX*.5+.5)*w,y=(-ndcY*.5+.5)*h;
 return {x:Math.max(40,Math.min(w-40,Number.isFinite(x)?x:w/2)),y:Math.max(60,Math.min(h-60,Number.isFinite(y)?y:h/2))};
}
type Step={set(phase:DoorPhase|null):void;wait(ms:number):Promise<void>;reduced:boolean;dead?():boolean};
/** ENTER, once the room is ready: door-open -> swap (under full light) -> door-clear (reveal) -> gone. `swap` resolves true when the
 *  room is the view; false (fallback / ignored) leaves the decision to the caller (the light is NOT cleared here). */
export async function doorEnter(p:Step&{swap():Promise<boolean>;frames():Promise<void>;held?:boolean}):Promise<boolean>{
 p.set('open');await p.wait(p.reduced?DOOR_MS.reduced:p.held?DOOR_MS.openHeld:DOOR_MS.open);// held: the door is already open partwayif(p.dead?.())return false;
 const ok=await p.swap();if(!ok||p.dead?.())return false;
 await p.frames();if(p.dead?.())return true;// the room's first frames are on screen before the light lifts
 p.set('reveal');await p.wait(p.reduced?DOOR_MS.reduced:DOOR_MS.reveal);if(!p.dead?.())p.set(null);return true;
}
/** LEAVE: door-close (light over the room) -> swap (the island back) -> door-clear (the light narrows into the door) -> gone. */
export async function doorLeave(p:Step&{swap():Promise<void>}):Promise<void>{
 p.set('close');await p.wait(p.reduced?DOOR_MS.reduced:DOOR_MS.close);
 await p.swap();
 p.set('clear');await p.wait(p.reduced?DOOR_MS.reduced:DOOR_MS.clear);if(!p.dead?.())p.set(null);
}
