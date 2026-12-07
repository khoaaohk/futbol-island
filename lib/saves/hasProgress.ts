// rc-26 (Dec 7 2026): moved out of lib/saves/snapshot.ts (re-exported there) so the walk-start first-ever check in Town costs a few
// hundred bytes before the first frame, not the whole snapshot module.
/** "This device has an island too": real progress beyond a fresh start (the welcome coins and a chosen look don't count). */
export function hasProgress(keys:Record<string,string|null|undefined>):boolean{
 const json=(k:string)=>{try{return JSON.parse(keys[k]??'null');}catch{return null;}};
 const quiz=json('futbol-island-quiz-progress-v1');if(Array.isArray(quiz)&&quiz.length)return true;
 const quests=json('futbol-island-quests-v1');if(quests&&((Array.isArray(quests.steps)&&quests.steps.length)||(Array.isArray(quests.visits)&&quests.visits.length)))return true;
 // The starter kit (3 cards in the Backpack, the welcome coins) is not progress: every new device has it.
 const starter=new Set<string>(json('fi2-backpack-v1')?.starter?.cards??[]);
 const cards=json('fi2-player-cards-v1');if(Array.isArray(cards)&&cards.some(c=>!starter.has(c)))return true;
 const wallet=json('fi2-arcade-wallet-v1')/* = snapshot.ts WALLET_KEY_NAME (tests/walk-start.cjs pins it) */;
 if(wallet&&wallet.runs&&typeof wallet.runs==='object')for(const id of Object.keys(wallet.runs))if(!id.startsWith('island-starter-coins')&&!id.startsWith('daily-play:'))return true;
 const fish=json('fi2-fishbook-v1');if(fish&&typeof fish==='object'&&Object.keys(fish.species??fish.caught??{}).length)return true;
 // Gashapon toys (QA Nov 9 2026, owner recommended): a toy can be bought with the starter coins alone (no run receipt), so owned
 // toys count as progress on their own.
 const toys=json('fi2-gashapon-v1');if(toys&&typeof toys.owned==='object'&&toys.owned&&Object.values(toys.owned).some(o=>!!o&&typeof o==='object'&&Number((o as {n?:unknown}).n)>0))return true;
 return false;
}
