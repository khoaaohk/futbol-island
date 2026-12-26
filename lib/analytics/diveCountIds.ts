/**
 * The underwater world (`uw:`), Dec 26 2026: the only counter ids a dive may send. Pure; loaded with the sea (page.ts -> diveWatch.ts), never with
 * the first page (see surfCountIds.ts). Places, hidden places and animals are read from the sea's own lists, so a new one is counted, allowed
 * and named without a second list; "-" becomes "_".
 *
 * WHERE: time in squares of 80 m, the pieces the sea is made of (seaRegions.ts), added up on the device: `uw:c<column>_<row>`, both counted from 20 so
 * that a sea that grows to any side keeps its old squares. Totals per square, five seconds at a time: no way swum, no order, no time of day.
 */
import {LATER} from './countIds';
import {SEA_LEN} from './surfCountIds';
import {NAMES} from '../under/stretch';
import {SEA_NAMES} from '../under/seaFinds';
import {NOOKS} from '../under/seaPlaces';
import {SEA_IDS} from '../under/seaIds';
import {PIECE,PIECE_X0,PIECE_Z0} from '../under/seaRegions';
export const seaKey=(id:string)=>id.replace(/-/g,'_');
/** The named places, first the four of the first stretch. */
export const DIVE_PLACES:readonly string[]=[...NAMES,...SEA_NAMES].map(p=>seaKey(p.id));
export const DIVE_NOOKS:readonly string[]=NOOKS.map(n=>seaKey(n.id));
export const DIVE_ANIMALS:readonly string[]=SEA_IDS.map(seaKey);
/** How you travel, slowest first (lib/under/travel.ts TRAVEL); `stream` = the Current carries you, whatever you ride. */
export const DIVE_WAYS=['swim','manta','sub','sailfish','stream'] as const;
/** Ways the sea no longer has: their time stays readable, and the server still takes it from a page that was open before (the water jetpack went when the sailfish came). */
export const DIVE_WAYS_GONE=['jet'] as const;
/** The rides, each on its own: `r_` dives with it, `rb_` boosts, `rl_` leaps (only the two that can). A ride that docks one day: `rd_`, one line here and one in diveWatch.ts. */
export const DIVE_RIDES=['manta','sub','sailfish'] as const,DIVE_LEAPERS=['manta','sailfish'] as const;
/** Metres under the surface: up to. */
export const DIVE_DEPTHS=[['5',5],['10',10],['20',20],['40',40],['deep',1e9]] as const;
/** One ride in the Current: metres up to. */
export const DIVE_STREAM=[['s_250',250],['s_1000',1000],['s_2500',2500],['s_far',1e9]] as const;
/** What the hands and the ride did: with the ball (`pass` = it reached an animal; which one: `b_`), and the rest. */
export const DIVE_BALL=['kick','fire','pass','grab','goal','ball'] as const,DIVE_DID=['ping','boost','roll','leap','bump'] as const;
/** The squares: column and row = piece + 20. */
export const SQUARE={size:PIECE,x0:PIECE_X0,z0:PIECE_Z0,off:20,n:40} as const;
export function squareOf(x:number,z:number):string|null{const c=Math.floor((x-SQUARE.x0)/SQUARE.size)+SQUARE.off,r=Math.floor((z-SQUARE.z0)/SQUARE.size)+SQUARE.off;return c>=0&&r>=0&&c<SQUARE.n&&r<SQUARE.n?`c${c}_${r}`:null;}
const CELL=/^uw:c(\d|[1-3]\d)_(\d|[1-3]\d)$/;
/** Column and row of a square's id, or null. */
export function squareAt(id:string):{c:number;r:number}|null{const m=CELL.exec(id);return m?{c:+m[1],r:+m[2]}:null;}
export const DIVE_COUNT_IDS:readonly string[]=['dive','first','phone','t','first_t','phone_t','end_up','end_air','first_up','first_air','first_place','d1','d2','d3','map','pick','there','book','find','s_in','s_m',
 ...SEA_LEN.map(l=>l[0]),...[...DIVE_WAYS,...DIVE_WAYS_GONE].map(w=>'w_'+w),...DIVE_RIDES.flatMap(w=>['r_'+w,'rb_'+w]),...DIVE_LEAPERS.map(w=>'rl_'+w),...DIVE_DEPTHS.flatMap(d=>['z_'+d[0],'m_'+d[0]]),...DIVE_STREAM.map(d=>d[0]),...DIVE_BALL,...DIVE_DID,'p_open',
 ...DIVE_PLACES.flatMap(p=>['p_'+p,'v_'+p,'f_'+p,'g_'+p,'o_'+p]),...DIVE_NOOKS.flatMap(n=>['v_'+n,'f_'+n]),...DIVE_ANIMALS.flatMap(a=>['a_'+a,'b_'+a])].map(i=>'uw:'+i);
const OK=new Set(DIVE_COUNT_IDS);
export const isDiveCountId=(id:string)=>OK.has(id)||CELL.test(id);
LATER.push(isDiveCountId);
