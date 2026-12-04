import {lagOn} from '@/lib/lagSwitches';
/**
 * lag_roomkeep (Dec 2 2026, smooth-warm2; lib/lagSwitches.ts, DEFAULT ON, `&lag_roomkeep=0` = before): a room's preparation near its
 * door (museum / konbini / shop / arcade `prepareGpu`: compileAsync of the whole room, then one warm draw) links 16-39 programs. Only one
 * room is held prepared; the next door releases it, its materials are disposed and three deletes every program whose use count drops
 * to 0, so the next pass by that door links the very same programs again (the tour: 666 programs created after frame 0, 204 distinct).
 * Here the programs a preparation links are given one extra use (three's own `usedTimes`), so a released room's programs stay in the
 * renderer's program cache and the next preparation acquires them by cache key instead of linking them. Nothing is drawn or uploaded;
 * the picture is the same (the same programs three would link). Bounded: only programs made inside the wrapped synchronous calls, each
 * kept once (the set of distinct room programs, ~100 on a full tour); released at the renderer's dispose with everything else.
 */
type Prog={usedTimes?:number};
type R={info:{programs?:Prog[]|null}};
const kept=new WeakMap<object,Set<Prog>>();let made=0;
/** Run `fn` (a synchronous compile / draw of a room); the programs it created are kept when lag_roomkeep is on. `on` overrides the switch (tests). */
export function keepRoomPrograms<T>(renderer:R,fn:()=>T,on:boolean=lagOn('roomkeep')):T{
 if(!on)return fn();
 let before:Set<Prog>|null=null;try{before=new Set(renderer.info.programs??[]);}catch{before=null;}
 try{return fn();}
 finally{
  if(before)try{const list=renderer.info.programs??[];let s=kept.get(renderer);
   for(const p of list){if(before.has(p)||typeof p.usedTimes!=='number')continue;made++;if(!s){s=new Set();kept.set(renderer,s);}if(!s.has(p)){p.usedTimes++;s.add(p);}}
   if(typeof window!=='undefined')(window as unknown as {__fiRoomProgs?:number}).__fiRoomProgs=made;/* measurement read-out: programs linked inside room preparations so far */
  }catch{/* best effort: an unkept program links again, as before */}
 }
}
/** How many programs the rooms keep on this renderer (beacon / tests). */
export function keptRoomPrograms(renderer:object):number{return kept.get(renderer)?.size??0;}
