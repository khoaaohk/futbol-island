/** The sailfish's leap throws water (leapFx.ts; owner, Dec 30 2026). `?leap=1` = on, `?leap=0` = off; without either newIsland.ts decides. Off = the leap as it was, and the file is not fetched. */
import {newIsland} from '../newIsland';
export const leapWanted=(q:string=typeof location==='undefined'?'':location.search)=>newIsland(q,'leap');
