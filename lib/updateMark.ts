/**
 * lib/buildUpdate.ts's "come straight back in" mark, without lib/playSession.ts (asset-stable2, Dec 8 2026;
 * _recovery-nov20/ASSET-STABLE2-DEC8.md). buildUpdate runs on every marketing page (NetSaveNotice); importing playSession put the
 * game's session / crash-mark code and lib/loadSwitches.ts into a chunk every marketing page loads. NO imports. Same storage, key and
 * rule as playSession.ts markUpdateReload (tests/marketing-no-game-code.cjs runs both on the same marks).
 */
type Store=Pick<Storage,'getItem'|'setItem'>;
export const PLAY_MARK_KEY='fi2-playing-v1';
const store=():Store|null=>{try{return typeof window==='undefined'?null:window.sessionStorage;}catch{return null;}};
/** Just before buildUpdate's own reload: a tab that is playing keeps its mark, refreshed and flagged `update`. */
export function markUpdateReload(now=Date.now(),s:Store|null=store()){
 try{const m=JSON.parse(s?.getItem(PLAY_MARK_KEY)??'null');if(m&&m.v===1&&typeof m.at==='number')s?.setItem(PLAY_MARK_KEY,JSON.stringify({...m,at:now,update:1}));}catch{/* no marker: as before */}
}
