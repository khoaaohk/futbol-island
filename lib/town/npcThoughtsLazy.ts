import type {NpcThoughtBook} from './npcChatterTypes';
/**
 * First-visit diet (Dec 1 2026): the authored NPC thoughts (lib/town/npcThoughts.ts, ~100 KB of source, the largest data table in
 * the island's boot chunk) are their own chunk. The island builds its chatter on this book, which starts EMPTY (no bubbles yet) and
 * is filled in place once `loadNpcThoughts()` resolves (Town starts it 3 s after the island is interactive). Chatter is ambient and
 * waits for the player to stand near someone, so a book that fills a moment after the first frame shows nothing different.
 * Consumers that copy the book (stadiumScoreBubbles.withScoreFanBubbles) re-apply through `whenThoughtsFilled`; npcChatter re-indexes
 * its banter when the banter list grows.
 */
export const THOUGHTS:NpcThoughtBook={byNpc:{},byArea:{},banter:[]};
let filled=false,pending:Promise<void>|null=null;
const listeners=new Set<()=>void>();
/** Runs `fn` once the lazy book is filled (at once if it already is). Books other than THOUGHTS are complete already: no call. */
export function whenThoughtsFilled(book:NpcThoughtBook,fn:()=>void){if(book!==THOUGHTS||filled)return;listeners.add(fn);}
/** Loads and fills the book (once; a failed load is retried by the next call). */
export function loadNpcThoughts():Promise<void>{
 if(filled)return Promise.resolve();
 if(!pending)pending=import('./npcThoughts').then(m=>{
  if(filled)return;Object.assign(THOUGHTS.byNpc,m.THOUGHTS.byNpc);Object.assign(THOUGHTS.byArea,m.THOUGHTS.byArea);THOUGHTS.banter.push(...m.THOUGHTS.banter);
  filled=true;listeners.forEach(f=>f());listeners.clear();
 },()=>{pending=null;});
 return pending;
}
