/**
 * round5-traffic (Dec 14 2026, owner: "keep the fourth train and let cars drive the new road"). With lag_stadium2 on, the town's own cars
 * (the same 9 cars + 2 pickups: nothing new) can drive the stadium road + its two links as part of the town's lane graph. The traffic
 * (lib/graphics/streetTraffic.ts, first-load) calls `s2RoadExt(nodes)` through the handed-over land object (`__fiStadium2Land`, as
 * trainSchedule.ts reads S2_TRAINS); this adds 3 nodes (the road's two corners + the stub's corner) and 4 links joining the town's north
 * T (-45,-159) and south T (-45,65), and returns the lane points for those links (roadLinkLanes.data.ts, generated from the road's own
 * geometry). Cars pick the loop by the traffic's own rule (the least-visited exit at each node). Switch off: never called.
 * Lives in the lazy land chunk (lib/town/stadium2Land.ts re-exports it): 0 first-load bytes beyond the one call.
 */
import {RL_NODES,RL_LANES} from './roadLinkLanes.data';
type Node={id:number;x:number;z:number;links:number[]};
type P={x:number;z:number};
/** The town's T's the loop joins. */
export const RL_T={N:[-45,-159],S:[-45,65]} as const;
export function s2RoadExt(nodes:Node[]):((from:number,to:number)=>P[]|null)|null{
 const at=(p:readonly number[])=>nodes.find(n=>Math.abs(n.x-p[0])<.6&&Math.abs(n.z-p[1])<.6);
 const N=at(RL_T.N),S=at(RL_T.S);if(!N||!S)return null;
 const ids:Record<string,number>={N:N.id,S:S.id},add=(k:keyof typeof RL_NODES)=>{const p=RL_NODES[k];ids[k]=nodes.length;nodes.push({id:nodes.length,x:p[0],z:p[1],links:[]});};
 add('cN');add('cS');add('cT');
 const link=(a:string,b:string)=>{nodes[ids[a]].links.push(ids[b]);nodes[ids[b]].links.push(ids[a]);};
 link('N','cN');link('cN','cS');link('cS','cT');link('cT','S');
 const lanes=new Map<string,P[]>();for(const k in RL_LANES){const [a,b]=k.split('>');lanes.set(ids[a]+':'+ids[b],RL_LANES[k].map(p=>({x:p[0],z:p[1]})));}
 return (from,to)=>lanes.get(from+':'+to)??null;
}
