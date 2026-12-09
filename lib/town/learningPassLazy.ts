// night-trim (Dec 9 2026, bundle headroom): the pass-lesson engine half (lib/town/learningPass.ts + lib/passPuzzle, ~40 KB raw /
// ~15 KB gzip) is its own chunk. Town starts the fetch when a coach lesson starts (any lesson phase) and reads it when the child
// calls for the ball (practice -> aim): until it is here that call waits (the kick input stays pending; a moment at most), and
// nothing else in the lesson needs it (the lesson world, aim, pass and replay exist only after that call).
type LP=typeof import('./learningPass');
let mod:LP|null=null,load:Promise<void>|null=null;
let failAt=-1e9;
// rc-34: a failed fetch (offline) is retried at most every 2 s (the pending kick asks every frame), never dead-locks: the call goes through when it lands.
export function loadLessonEngine():void{if(mod||load||performance.now()-failAt<2000)return;load=import('./learningPass').then(m=>{mod=m;},()=>{load=null;failAt=performance.now();/* retried on the next lesson phase / kick */});}
/** The engine module, or null until it is here. */
export const lessonEngine=():LP|null=>mod;
