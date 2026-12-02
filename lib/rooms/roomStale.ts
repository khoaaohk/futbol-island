import {getQuizProgress} from '../town/quizProgress';
import {loadCustomization} from '../town/customization';
import {comicRoomTime} from '../graphics/comicRoomLook';
/**
 * Rooms R4 (the R2 gap "a prepared room keeps the outfit and the time of day it was built with"): a signature of what a prepared
 * room was dressed with: the player's look (outfit, bean look, ball, pack: loadCustomization) and the comic time of day the room's
 * light and dressing were built for, plus anything room-specific (`extra`: the museum's open cases). A room module stores it at
 * prepare and reports `stale()` when it differs; RoomLayer then releases the held room and prepares it again (in the background
 * while near the door, or the cold ring path at the tap), so the room never shows an old outfit / light. Never throws.
 */
export function roomLookSig(extra=''):string{
 try{const p=getQuizProgress();return `${JSON.stringify(loadCustomization(p.completed,p.total))}|${comicRoomTime()}|${extra}`;}catch{return `?|${extra}`;}
}
