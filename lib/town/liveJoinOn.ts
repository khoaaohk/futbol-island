// Am I playing in a live match right now? One flag per page (liveJoinRuntime sets it on join and leave), for React cards that must wait until the
// final whistle: the "+20 daily play coins" card used to pop up over the goal in the middle of a match (Dec 29 2026).
type Store={on:boolean;subs:Set<()=>void>};
const store:Store=((globalThis as {__fi2LiveJoinOn?:Store}).__fi2LiveJoinOn??={on:false,subs:new Set()});
export const liveJoinOn={
  get:()=>store.on,
  set(on:boolean){if(store.on===on)return;store.on=on;store.subs.forEach(f=>f());},
  subscribe(f:()=>void){store.subs.add(f);return ()=>{store.subs.delete(f);};},
};
