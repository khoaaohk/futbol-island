// The movement keys a player holds (Khoa, Dec 31 2026: "stuck here, unable to move forward", with nothing in the way, right after a screenshot). While Cmd is down macOS never says that another key was let go,
// so after Cmd+Shift+4 a "back" could stay held for good, and with it "forward" added up to nothing. Now Cmd lets go of everything, keys pressed with Cmd are the computer's and not the game's, and of two
// opposite directions the one pressed last counts.
const OPPOSITE:Readonly<Record<string,readonly string[]>>={w:['s','arrowdown'],arrowup:['s','arrowdown'],s:['w','arrowup'],arrowdown:['w','arrowup'],a:['d','arrowright'],arrowleft:['d','arrowright'],d:['a','arrowleft'],arrowright:['a','arrowleft']};
type Key={key:string;metaKey?:boolean;repeat?:boolean};
/** True: the press belongs to the computer (Cmd is down), the game leaves it alone. */
export function cmdKey(keys:Set<string>,e:Key){if(e.key!=='Meta'&&!e.metaKey)return false;keys.clear();return true;}
export function holdKey(keys:Set<string>,e:Key){const k=e.key.toLowerCase();if(!e.repeat)for(const o of OPPOSITE[k]??[])keys.delete(o);keys.add(k);}
