import {getQuizProgress} from '../town/quizProgress';
import {loadCustomization} from '../town/customization';
import {comicRoomTime} from '../graphics/comicRoomLook';
import {readIslandGear} from '../shop/islandGear';
/**
 * Rooms R4 (the R2 gap "a prepared room keeps the outfit and the time of day it was built with"): a signature of what a prepared
 * room was dressed with: the player's look (outfit, bean look, ball, pack: loadCustomization; rooms-all: plus the Kit Shop gear
 * worn, readIslandGear().key, so a jersey put on in the in-page shop marks a prepared Konbini / Museum stale) and the comic time of day the room's
 * light and dressing were built for, plus anything room-specific (`extra`: the museum's open cases). A room module stores it at
 * prepare and reports `stale()` when it differs; RoomLayer then releases the held room and prepares it again (in the background
 * while near the door, or the cold ring path at the tap), so the room never shows an old outfit / light. Never throws.
 */
export function roomLookSig(extra=''):string{
 try{const p=getQuizProgress();return `${JSON.stringify(loadCustomization(p.completed,p.total))}|${readIslandGear().key}|${comicRoomTime()}|${extra}`;}catch{return `?|${extra}`;}
}
