/**
 * Something large (the sea) is made inside somebody else's pictures (the island's), a bite at a time. Dec 25 2026 (round 25): the same work, the same few
 * milliseconds a beat of the screen, but nothing waits for nothing any more. Before, 277 ms of work took 3.3 s until "Dive goes at once" and 5.8 s in all:
 *
 *  a step after an await went on in the NEXT picture (its script starts again only when this one is over), 33 ms each on a phone, some 90 times
 *   ->  what is left of a beat's share is offered again as soon as this script is over;
 *  the island draws every second beat on a phone; the beat between carried nothing
 *   ->  it carries a share too, the larger one: nothing else is done in it;
 *  programs and files were waited for one after the other
 *   ->  `until` asks once a beat beside the rest.
 *
 * What draws into the picture (`d`) is done only just before a whole one is drawn: anywhere else it would be seen. No clock runs when nothing waits.
 */
export interface Job{/** true = it has more steps: it keeps its place. */f:()=>boolean|void;n:string;/** It draws into the picture. */d?:boolean}
export interface BitesOptions{/** False = given up: nothing is done any more. */alive():boolean;/** Which beat of the screen this is (undefined = cannot be told). */beat?():unknown;/** Runs f when this script is over, before the browser does anything else. */soon?(f:()=>void):void;now?():number;/** A step that took longer than it should. */slow?(n:string,ms:number):void;/** What one beat spent. */spent?(ms:number):void}
/** So many turns of waiting promises are looked through before a beat is given up as empty (an await in an await in an await needs three each). */const TURNS=12;
export function createBites(o:BitesOptions){
 const now=o.now??(()=>performance.now()),soon=o.soon??((f:()=>void)=>queueMicrotask(f)),queue:Job[]=[],asks:{f:()=>boolean;ok:()=>void}[]=[],/** The longest step of each sort [ms, how many, ms in all]: for the checks. */took=new Map<string,[number,number,number]>();
 let full=false,beat:unknown,/** The beat of the last picture. */pic:unknown,used=0,/** Something was done in this beat: who waited for it goes on when this script is over. */stirred=false,also:()=>boolean=()=>false,/** Something waits in that list. */theirs:()=>boolean=()=>false,/** Steps done in all. */done=0;
 const bite=<R,>(f:()=>R,n='other',d=false)=>new Promise<R>((ok,no)=>{queue.push({n,d,f:()=>{try{ok(f());}catch(e){no(e as Error);}}});}),
 /** Work too large for one beat: as many of its steps as fit, the rest in the next one. A step that says true fills its picture (a new program's first drawing: the graphics chip has more to do with it than this side can see). */
 chew=<R,>(w:Generator<unknown,R>,n:string,d=false)=>new Promise<R>((ok,no)=>{queue.push({n,d,f:()=>{if(!o.alive())return;try{const r=w.next();if(!r.done){if(r.value===true)full=true;return true;}ok(r.value);}catch(e){no(e as Error);}}});}),
 /** Asked once a beat, beside everything else, until it says true. */
 until=(f:()=>boolean)=>new Promise<void>(ok=>{asks.push({f,ok});}),
 ask=()=>{for(const q of asks.slice())if(q.f()){asks.splice(asks.indexOf(q),1);stirred=true;q.ok();}},
 /** The next step of what draws, or of what does not; false = none waits. */
 step=(d:boolean)=>{const j=queue.find(j=>!!j.d===d);if(!j)return false;const b=now();if(!j.f()){const i=queue.indexOf(j);if(i>=0)queue.splice(i,1);}const ms=now()-b,t=took.get(j.n);if(t){t[0]=Math.max(t[0],ms);t[1]++;t[2]+=ms;}else took.set(j.n,[ms,1,ms]);if(ms>14)o.slow?.(j.n,Math.round(ms));return true;},
 /** A new beat has a new share. */fresh=()=>{const b=o.beat?.();if(b===undefined||b===null||b!==beat){beat=b;used=0;stirred=false;}},spend=(ms:number)=>{used+=ms;stirred=true;o.spent?.(used);};
 return{queue,took,bite,chew,until,ask,step,
  /** Steps of somebody who keeps a list of his own: taken when nothing waits here. `more` = something waits there: without it nobody asked for the next beat, and on a phone that is behind the pieces of the sea lay there for good (Dec 27 2026: the lift that never came). */also(f:()=>boolean,more:()=>boolean=()=>false){also=f;theirs=more;},
  /** Just before a whole picture is drawn: what draws into it, `lot` ms at most, but always one step. */
  draw(lot:number,most=8){fresh();pic=beat;full=false;ask();const a=now();let n=0;while(n<most&&!full&&(!n||now()-a<lot)&&o.alive()&&step(true))n++;done+=n;if(n)spend(now()-a);return n;},
  /** One beat's share of all the rest: `lot` ms in a beat with a picture, `free` in one without. The same beat asks twice (its picture, and the one who looks for beats without one: where every beat has a picture they are the same): it has only one. true = something was done. */
  share(lot:number,free=lot){fresh();if(pic!==beat)lot=free;ask();let dry=stirred?0:TURNS,did=false;
   /* `from`: what an await sets free runs between two of these turns; it is time of this beat too */let from=-1;
   const go=()=>{if(!o.alive())return;if(from>=0){spend(now()-from);from=-1;}if(used>=lot)return;soon(()=>{from=now();});const a=now();let n=0;while(used+now()-a<lot&&o.alive()&&(step(false)||also()))n++;done+=n;if(n){spend(now()-a);dry=0;did=true;}if(dry++<TURNS)soon(go);};go();return did;},
  /** Something waits that can be done. */get waits(){return queue.length>0||asks.length>0||theirs();},/** The same without what nobody waits for (underWorld.ts `late`). */get needs(){return asks.length>0||theirs()||queue.some(j=>j.n!=='late draw');},get done(){return done;},clear(){queue.length=0;asks.length=0;}};}
export type Bites=ReturnType<typeof createBites>;
