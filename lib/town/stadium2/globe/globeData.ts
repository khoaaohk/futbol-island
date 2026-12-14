// The World Globe's DATA (plaza-globe, Dec 12 2026): the aggregate-only snapshot the globe shows, made from the analytics' frozen DAILY
// ROLLUPS (lib/analytics/core.ts DailyRollup: per-day totals, per-country / per-region counts, counter sums). Pure (no I/O): the API
// route (app/api/globe/route.ts) feeds it rows, tests/stadium2-globe.cjs pins its privacy rules.
// PRIVACY (a kids' game): totals and coarse places only. A place is a country's or a US state's / Canadian province's rough middle (whole
// degrees, centroids.ts). round4-Q6 (Dec 13 2026, the place rule): a place QUALIFIES only when at least MIN DIFFERENT players came from it
// ON THE SAME DAY (some day's unique-visitor count for it is >= MIN: `dims.*.v` is unique visitors per day), so one child on five days
// never lights a place (the old rule summed the days). A region that does not qualify folds into its country; the country's own point
// (the rest of it) qualifies by the same per-day rule on that rest; the COUNTRIES total counts qualifying countries only. A shown place's
// size still uses its total over the days, rounded DOWN to a multiple of ROUND (so no one visit can be told apart by comparing two
// snapshots). No id, hash, name, device, day or time of any visit is read or written: only the sums below.
import {COUNTRY_LL,REGION_LL} from './centroids';

export const GLOBE_PRIVACY={min:5,round:5,maxPlaces:300,degree:1} as const;
/** Game areas whose foreground time counts as "minutes played" (core.ts AREAS minus the site's paths / other pages). */
export const GLOBE_PLAY_AREAS=['island','arcade','museum','konbini','shop','controller'] as const;
export type GlobeTotals={/** unique players per day, summed over the days (one player on one day = 1) */players:number;countries:number;
 gamesPlayed:number;minutesPlayed:number;cardsCollected:number;fishCaught:number;goals:number;days:number};
export type GlobePlace={lat:number;lon:number;n:number};
export type GlobeSnapshot={v:1;updatedAt:string;since:string|null;totals:GlobeTotals;places:GlobePlace[]};
type Counts={s?:number;v?:number};
/** The parts of a daily rollup the globe reads (the rest is never touched). */
export type GlobeRollup={day:string;visitors?:number;areaMs?:Record<string,number|undefined>;counts?:Record<string,number>;
 dims?:{country?:Record<string,Counts>;region?:Record<string,Counts>}};

const isGame=(k:string)=>/^gp:p_[a-z]+$/.test(k)||/^lm:[a-z0-9]+_join$/.test(k);
const isCard=(k:string)=>/^en:card_[a-z0-9_]+$/.test(k);
const isGoal=(k:string)=>/^lm:[a-z0-9]+_goal_for$/.test(k);
const floorTo=(n:number,k:number)=>Math.floor(n/k)*k;

export function aggregateGlobe(rows:readonly GlobeRollup[],now:Date=new Date()):GlobeSnapshot{const P=GLOBE_PRIVACY;
 let players=0,ms=0,games=0,cards=0,fish=0,goals=0,since:string|null=null;
 /* per place: the total over the days (its size) and the best single day (its qualification: round4-Q6 per-day rule) */
 const country=new Map<string,{n:number;best:number}>(),region=new Map<string,{n:number;best:number}>(),days:{c:Map<string,number>;r:Map<string,number>}[]=[];
 const add=(m:Map<string,{n:number;best:number}>,k:string,v:number)=>{const o=m.get(k);if(o){o.n+=v;o.best=Math.max(o.best,v);}else m.set(k,{n:v,best:v});};
 for(const r of rows){if(!r||typeof r.day!=='string')continue;if(!since||r.day<since)since=r.day;players+=num(r.visitors);
  for(const a of GLOBE_PLAY_AREAS)ms+=num(r.areaMs?.[a]);
  for(const [k,v] of Object.entries(r.counts||{})){const n=num(v);if(isGame(k))games+=n;else if(isCard(k))cards+=n;else if(isGoal(k))goals+=n;else if(k==='fi:land')fish+=n;}
  const dc=new Map<string,number>(),dr=new Map<string,number>();
  for(const [k,c] of Object.entries(r.dims?.country||{}))if(/^[A-Z]{2}$/.test(k)){const v=num(c?.v);dc.set(k,(dc.get(k)??0)+v);add(country,k,v);}
  for(const [k,c] of Object.entries(r.dims?.region||{}))if(/^[A-Z]{2}-[A-Z0-9]{1,3}$/.test(k)){const v=num(c?.v);dr.set(k,(dr.get(k)??0)+v);add(region,k,v);}
  days.push({c:dc,r:dr});}
 // places: a region with a centre that QUALIFIES (>= MIN players on one day) stands on its own; the rest of its country is the country's point,
 // which qualifies by the same rule on the rest (that day's country count less that day's counts of its standing regions)
 const standing=new Set<string>(),out:GlobePlace[]=[];
 for(const [k,o] of region){const ll=REGION_LL[k];if(!ll||o.best<P.min)continue;standing.add(k);out.push(pt(ll,o.n));}
 const rest=new Map<string,{n:number;best:number}>();
 for(const d of days)for(const [c,v] of d.c){let sub=0;for(const [k,rv] of d.r)if(standing.has(k)&&k.slice(0,2)===c)sub+=rv;add(rest,c,Math.max(0,v-sub));}
 for(const [c,o] of rest){const ll=COUNTRY_LL[c];if(!ll||o.best<P.min)continue;out.push(pt(ll,o.n));}
 const merged=new Map<string,GlobePlace>();for(const p of out){const k=p.lat+','+p.lon,o=merged.get(k);if(o)o.n+=p.n;else merged.set(k,{...p});}
 const places=[...merged.values()].map(p=>({...p,n:floorTo(p.n,P.round)})).filter(p=>p.n>=P.min).sort((a,b)=>b.n-a.n||a.lat-b.lat||a.lon-b.lon).slice(0,P.maxPlaces);
 return {v:1,updatedAt:now.toISOString(),since,totals:{players:floorTo(players,P.round),countries:[...country.values()].filter(o=>o.best>=P.min).length/* round4-Q6: qualifying countries only */,gamesPlayed:floorTo(games,P.round),
  minutesPlayed:floorTo(Math.round(ms/60000),P.round),cardsCollected:floorTo(cards,P.round),fishCaught:floorTo(fish,P.round),goals:floorTo(goals,P.round),days:rows.length},places};}
function num(v:unknown){const n=Number(v);return Number.isFinite(n)&&n>0?n:0;}
function pt(ll:readonly [number,number],n:number):GlobePlace{const d=GLOBE_PRIVACY.degree;return {lat:Math.round(ll[0]/d)*d,lon:Math.round(ll[1]/d)*d,n};}

/** A snapshot from anywhere (the endpoint, the fallback file) made safe to draw: shape-checked, clamped, places re-rounded. */
export function cleanSnapshot(x:unknown):GlobeSnapshot|null{const s=x as GlobeSnapshot;if(!s||typeof s!=='object'||!s.totals||!Array.isArray(s.places))return null;
 const t=s.totals,n=(v:unknown)=>Math.max(0,Math.floor(num(v)));
 return {v:1,updatedAt:typeof s.updatedAt==='string'?s.updatedAt.slice(0,40):'',since:typeof s.since==='string'?s.since.slice(0,10):null,
  totals:{players:n(t.players),countries:Math.min(n(t.countries),250),gamesPlayed:n(t.gamesPlayed),minutesPlayed:n(t.minutesPlayed),cardsCollected:n(t.cardsCollected),fishCaught:n(t.fishCaught),goals:n(t.goals),days:n(t.days)},
  places:s.places.slice(0,GLOBE_PRIVACY.maxPlaces).map(p=>({lat:Math.max(-89,Math.min(89,Math.round(Number(p?.lat)||0))),lon:Math.max(-180,Math.min(180,Math.round(Number(p?.lon)||0))),n:n(p?.n)})).filter(p=>p.n>=GLOBE_PRIVACY.min)};}

/** Numbers for signs: 28,980 / 1,234,567: a COMMA between thousands groups (ROUND4-Q7, owner Dec 13: "add , for the numbers to separate
 *  thousands"), written by hand (en-US grouping, never locale-dependent). */
export const fmtStat=(n:number)=>{const r=Math.round(n),s=Math.abs(r).toString().replace(/\B(?=(\d{3})+(?!\d))/g,',');return r<0?'-'+s:s;};
/** ROUND3-R3 (owner Dec 12: "add a ':' before the numbers ... 'COUNTRIES:36'"): every globe stat reads LABEL, a colon, a THIN space
 *  (U+2009, about a third of a space: the digits never touch the colon at the pills' small size), then the number (fmtStat's separators).
 *  The ONE helper for the sphere's pills, the kiosk panels and the info panel: `label` = "LABEL:", `num` = the number or '…', `text` both. */
export const STAT_GAP='\u2009';
export const statParts=(label:string,n:number|null|undefined)=>{const num=n==null?'…':fmtStat(n);return {label:label+':',num,text:label+':'+STAT_GAP+num};};

/* ---- polish2-P3 (owner: "what about the effects to show where the players are coming from?") -------------------------------------- */
/** SAMPLE DATA (made up, NOT players): ~40 plausible places so a local build (the endpoint answers 503 there, the fallback is empty) still
 *  shows the points, pings and arcs. Used ONLY when nothing real loaded AND the page runs on a local host (globeSampleAllowed): the live
 *  site never shows it. The kiosk panel says "Sample data" whenever it is on. */
const SAMPLE_PLACES:readonly (readonly [string,number])[]=[['US-CA',900],['US-TX',650],['US-NY',520],['US-FL',430],['US-IL',260],['US-WA',190],['US-GA',150],['US-OH',120],
 ['CA-ON',240],['CA-BC',140],['MX',380],['BR',420],['AR',260],['CO',150],['CL',90],['PE',70],['GB',480],['ES',450],['FR',300],['DE',280],['IT',260],
 ['PT',160],['NL',150],['IE',80],['SE',70],['PL',90],['TR',110],['NG',180],['GH',90],['EG',100],['MA',110],['ZA',120],['KE',60],['IN',300],
 ['JP',220],['KR',150],['CN',100],['ID',140],['PH',160],['VN',80],['AU',230],['NZ',60],['SA',90],['AE',70]];
export const GLOBE_SAMPLE:GlobeSnapshot=(()=>{const places:GlobePlace[]=[];for(const [k,n] of SAMPLE_PLACES){const ll=REGION_LL[k]??COUNTRY_LL[k];if(ll)places.push({lat:ll[0],lon:ll[1],n});}
 places.sort((a,b)=>b.n-a.n);const players=places.reduce((s,p)=>s+p.n,0);
 return {v:1,updatedAt:'2026-12-12T00:00:00.000Z',since:null,totals:{players,countries:new Set(SAMPLE_PLACES.map(([k])=>k.slice(0,2))).size,gamesPlayed:players*3,minutesPlayed:players*41,cardsCollected:players*7,fishCaught:players*2,goals:players*5,days:30},places};})();
/** The sample set is allowed only on a local host (a local build or dev server): never on the live site. */
export const globeSampleAllowed=(host:string)=>/^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/.test(host);
/** "Most players from": the places folded back into their countries (a state / province point counts for its country), the busiest
 *  first, with the snapshot's own rounded counts (the privacy rule: >= 5, multiples of 5). Country names by the browser (Intl). */
export function globeTopCountries(s:GlobeSnapshot,n=6):{code:string;name:string;n:number}[]{const at=new Map<string,string>();
 for(const [k,ll] of Object.entries(COUNTRY_LL))if(!at.has(ll[0]+','+ll[1]))at.set(ll[0]+','+ll[1],k);for(const [k,ll] of Object.entries(REGION_LL))at.set(ll[0]+','+ll[1],k.slice(0,2));
 const by=new Map<string,number>();for(const p of s.places){const c=at.get(p.lat+','+p.lon);if(c)by.set(c,(by.get(c)??0)+p.n);}
 let names:{of(c:string):string|undefined}|null=null;try{names=new Intl.DisplayNames(['en'],{type:'region'});}catch{/* the code */}
 return [...by.entries()].sort((a,b)=>b[1]-a[1]).slice(0,n).map(([code,c])=>({code,name:names?.of(code)??code,n:c}));}
