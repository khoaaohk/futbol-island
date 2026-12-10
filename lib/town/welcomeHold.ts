// welcome6 (Dec 10 2026, DARK `&lag_welcomeprep=6`; _recovery-nov20/WELCOME6-DEC10.md). The real XS (shift 15): with the light welcome
// the Arcade room's prepare finished ~3 s earlier and its last synchronous step (the whole-room warm draw: first uses of ~38 room
// programs, 7 uploads, plus any program still compiling = a synchronous link wait) landed ~1 s after the card opened: an early tap
// waited 2.8-3.0 s. This tiny shared state (no imports) lets the room hold that step while the welcome card is open.
// Written by welcomeWarm (open) and IslandOnboarding (close); read by the room (lib/rooms/roomFirstUse6.ts).
let openAt=0,closedAt=0,isOpen=false,heldSince=0;
/** After the card closes the room still waits this long (the island's first walking frames go first). */
export const HOLD_AFTER_CLOSE_MS=800,HOLD_CAP_MS=12_000;
export function welcomeOpened6():void{isOpen=true;openAt=performance.now();}
export function welcomeClosed6():void{if(!isOpen)return;isOpen=false;closedAt=performance.now();}
/** True while the welcome card is open (or closed less than HOLD_AFTER_CLOSE_MS ago); never longer than HOLD_CAP_MS per hold. */
export function welcomeHold6():boolean{
 const t=performance.now(),on=isOpen||(closedAt>0&&t-closedAt<HOLD_AFTER_CLOSE_MS);
 if(!on){heldSince=0;return false;}
 if(!heldSince)heldSince=t;
 return t-heldSince<HOLD_CAP_MS;
}
/** For beacons / tests: when the card opened (0 = not yet). */
export function welcomeOpenAt6():number{return openAt;}
