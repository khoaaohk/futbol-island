/** The other players, as the sea's room needs them (isleRoom.ts): when somebody in the water is near enough to fetch what draws them (pals.ts): a friend of your party, on the public island anybody; and your
 *  friends for the two maps. Those go by the rules of the island's maps (town/friendMarks.ts): never you, nobody you hid; busy and away ones pale; and nobody of the public island: there the large map has
 *  its nameless dots (crowd.ts), and a place with a name is only ever a friend's. */
import {Zone} from '../../multiplayer/protocol';
import {publicDraw} from '../graphics/remotePublic';
import {roomText} from '../multiplayer/presence';
import {hiddenFriends,memoPoses,partyConnection} from '../multiplayer/roomParty';
import {partyStore} from '../multiplayer/store';
import {friendDots} from '../town/friendMarks';
import {CHART_AT,type ChartMate} from './seaChart';
import {ORIGIN} from './stretch';
import type {UnderWorld} from './underWorld';
/** So near (m) somebody in the water is on the way into your sight: at the Current's 28 m/s still some seconds off. */
export const CALL=160;
const EDGE={minX:CHART_AT.x,maxX:CHART_AT.x+CHART_AT.w,minZ:CHART_AT.z,maxZ:CHART_AT.z+CHART_AT.h};
export function createPalWatch(){const conn=partyConnection(),live=()=>conn.status==='live'||conn.status==='reconnecting',world_=()=>conn.kind==='world',wet=(id:number)=>memoPoses().get(id)?.[6]===Zone.Sea;let at=0,asked=false;
 return{
  /** As often as you like; it looks a few times a second. */
  look(world:UnderWorld,now=performance.now()){if(asked||now<at)return;at=now+400;if(!live())return;const you=partyStore.get().you,hidden=hiddenFriends(),pub=world_(),S=world.state;
   for(const [id,b] of memoPoses())if(id!==you&&b[6]===Zone.Sea&&!hidden.has(id)&&!(pub&&publicDraw.hidden(id))&&Math.hypot(b[0]/10-ORIGIN.x-S.x,b[2]/10-ORIGIN.z-S.z)<CALL){asked=true;world.addPals().catch(e=>{console.warn(e);asked=false;at=now+6000;});return;}},
  /** Where they are (island metres), the nearest to `you` first. */
  marks(you:{x:number;z:number}):ChartMate[]{if(!live()||world_())return[];const s=partyStore.get(),far=(m:ChartMate)=>Math.hypot(m.x-you.x,m.z-you.z);
   return friendDots(s.members,s.you,partyStore.spot,hiddenFriends(),[],EDGE).map(d=>{const sea=!d.indoors&&wet(d.id);return{id:d.id,x:d.x,z:d.z,hex:d.hex,initial:d.initial,dim:d.dim,name:d.name,sea,text:d.indoors?d.room>=0?roomText(d.room)+'.':'Inside.':d.presence==='busy'?'Busy right now.':d.presence==='away'?'Away for a moment.':sea?'In the sea.':'On land.'};}).sort((a,b)=>far(a)-far(b));},
 };}
