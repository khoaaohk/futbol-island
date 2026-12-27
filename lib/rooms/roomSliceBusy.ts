/** roomtex (Dec 6 2026, DARK with &lag_roomslice=1): "the player is flying" for the room slices (lib/rooms/roomSlice.ts roomSliceStep):
 *  Town sets it (rideRef === 'jetpack') only with the switch; the Arcade room module reads it. Tiny on purpose (Town's main chunk). */
let busy:(()=>boolean)|null=null;
export function roomSliceBusySet(fn:(()=>boolean)|null){busy=fn;}
/** calm-start (lib/conductor.ts `draws`): the room piece that comes next draws something for the first time. */
export let roomDraws=false;export function roomDrawsNext(v:boolean){roomDraws=v;}
export function roomSliceBusy():boolean{try{return !!busy?.();}catch{return false;}}
