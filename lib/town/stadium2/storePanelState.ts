/** Stadium stores (S2, DARK `&lag_stadium2=1`): which store's item panel is open (null = none). Lazy chunk only. */
type L=()=>void;
let open:string|null=null;const ls=new Set<L>();
export const storePanel={
 get:()=>open,
 open(id:string){if(open===id)return;open=id;ls.forEach(l=>l());},
 close(){if(open===null)return;open=null;ls.forEach(l=>l());},
 subscribe(l:L){ls.add(l);return()=>{ls.delete(l);};},
};
/** stadium-trim (Dec 11 2026, first-load JS): the item art, handed in by storeFronts.ts (the ONE importer of itemArt.ts) when its chunk
 *  loads. The panel can only open from the fronts' "Look inside" prompt, so it is always set by then. Importing itemArt from the panel
 *  too made webpack split the shop modules both chunks shared into 7 small async chunks, each one more entry in the first-load webpack
 *  runtime's chunk maps. */
export type StoreArt=Pick<typeof import('./itemArt'),'createBallSpinner'|'drawBoot'|'drawJersey'>;
export const storeArt={} as StoreArt;
/** stadium-shoprooms (Dec 11 2026): the fronts' "Enter" (set by mount.ts s2Stores when Town's in-page rooms are on): true = the shop
 *  room was asked for; false / unset = the item panel opens as before. */
/** stadium-fix8: `inside` = a shop room is on screen (ShopRoomUi sets it): the fronts' prompt stays hidden (it floated inside the room). */
export const storeDoor:{enter:((store:string)=>boolean)|null;inside?:boolean;/** when Enter was tapped (the swap takes a few frames: the island's prompt pass ran once more in between and showed it again) */askedAt?:number}={enter:null,inside:false};
