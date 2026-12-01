import type {BallHitTarget} from '../graphics/ballReactions';

/**
 * lag_gc (lib/lagSwitches.ts, comic-look audit HITCHES-DEC1 item 5): Town's walk-ball step built its list of ball-hit targets every frame
 * as new arrays (four spreads, a map / filter / flatMap per source, Array.from of every field's rigs) and a new object plus a new id
 * string per townsperson and match player: about 100 objects per frame, the main per-frame garbage in the loop. The same list, in the
 * same order, now refills one array of pooled objects; id strings are made once per entry.
 *
 * The returned array and its objects are rewritten by the next build(): readers use them within the frame (ballReactions.hit copies
 * what it keeps).
 */
type Pos={x:number;y:number;z:number};
type Npc={id:string;position:Pos};
type Field={venue:{id:string};root:{visible:boolean};rigs:Map<string,{root:{visible:boolean;position:Pos}}>};
export type BallTargetSources={npcs:readonly Npc[];volley:readonly Npc[];volleyVisible:boolean;coach:readonly Npc[];fields:readonly Field[]};
export function createBallTargetList(){
 const pool:BallHitTarget[]=[],list:BallHitTarget[]=[],npcIds=new WeakMap<object,string>(),fieldIds=new WeakMap<object,string>();let n=0;
 const put=(id:string,p:Pos)=>{let t=pool[n];if(!t){t={id,x:p.x,y:p.y,z:p.z};pool[n]=t;}else{t.id=id;t.x=p.x;t.y=p.y;t.z=p.z;}list[n]=t;n++;};
 const npcId=(e:Npc)=>{let s=npcIds.get(e);if(s===undefined){s='npc:'+e.id;npcIds.set(e,s);}return s;};
 const npcs=(arr:readonly Npc[])=>{for(let i=0;i<arr.length;i++){const e=arr[i];put(npcId(e),e.position);}};
 return {
  build(s:BallTargetSources):BallHitTarget[]{
   n=0;npcs(s.npcs);if(s.volleyVisible)npcs(s.volley);npcs(s.coach);
   for(let i=0;i<s.fields.length;i++){const f=s.fields[i];if(!f.root.visible)continue;
    for(const [id,rig] of f.rigs){if(!rig.root.visible)continue;let key=fieldIds.get(rig);if(key===undefined){key='field:'+f.venue.id+':'+id;fieldIds.set(rig,key);}put(key,rig.root.position);}}
   list.length=n;return list;
  },
 };
}
/** The old per-frame build (lag_gc=0), kept verbatim for the switch and the equality test. */
export function buildBallTargetsFresh(s:BallTargetSources):BallHitTarget[]{
 return [...s.npcs.map(e=>({id:'npc:'+e.id,...e.position})),...s.volley.filter(()=>s.volleyVisible).map(e=>({id:'npc:'+e.id,...e.position})),...s.coach.map(e=>({id:'npc:'+e.id,...e.position})),...s.fields.flatMap(e=>Array.from(e.rigs.entries()).filter(([,rig])=>e.root.visible&&rig.root.visible).map(([id,rig])=>({id:'field:'+e.venue.id+':'+id,x:rig.root.position.x,y:rig.root.position.y,z:rig.root.position.z})))];
}
