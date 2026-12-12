// The World Globe's DATA (plaza-globe, Dec 12 2026): the aggregate-only snapshot the globe shows, made from the analytics' frozen DAILY
// ROLLUPS (lib/analytics/core.ts DailyRollup: per-day totals, per-country / per-region counts, counter sums). Pure (no I/O): the API
// route (app/api/globe/route.ts) feeds it rows, tests/stadium2-globe.cjs pins its privacy rules.
// PRIVACY (a kids' game): totals and coarse places only. A place is a country's or a US state's / Canadian province's rough middle (whole
// degrees, centroids.ts); a region is shown only when it holds >= MIN players, otherwise its count folds into its country; a country is
// shown only when it holds >= MIN; every shown count is rounded DOWN to a multiple of ROUND (so no one visit can be told apart by
// comparing two snapshots). No id, hash, name, device, day or time of any visit is read or written: only the sums below.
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
 let players=0,ms=0,games=0,cards=0,fish=0,goals=0,since:string|null=null;const country=new Map<string,number>(),region=new Map<string,number>();
 for(const r of rows){if(!r||typeof r.day!=='string')continue;if(!since||r.day<since)since=r.day;players+=num(r.visitors);
  for(const a of GLOBE_PLAY_AREAS)ms+=num(r.areaMs?.[a]);
  for(const [k,v] of Object.entries(r.counts||{})){const n=num(v);if(isGame(k))games+=n;else if(isCard(k))cards+=n;else if(isGoal(k))goals+=n;else if(k==='fi:land')fish+=n;}
  for(const [k,c] of Object.entries(r.dims?.country||{}))if(/^[A-Z]{2}$/.test(k))country.set(k,(country.get(k)??0)+num(c?.v));
  for(const [k,c] of Object.entries(r.dims?.region||{}))if(/^[A-Z]{2}-[A-Z0-9]{1,3}$/.test(k))region.set(k,(region.get(k)??0)+num(c?.v));}
 // places: regions that clear the bar (and have a centre) stand on their own; the rest of the country is its own point
 const byCountry=new Map(country);const out:GlobePlace[]=[];
 for(const [k,n] of region){const ll=REGION_LL[k];if(!ll||n<P.min)continue;const c=k.slice(0,2);byCountry.set(c,Math.max(0,(byCountry.get(c)??0)-n));out.push(pt(ll,n));}
 for(const [c,n] of byCountry){const ll=COUNTRY_LL[c];if(!ll||n<P.min)continue;out.push(pt(ll,n));}
 const merged=new Map<string,GlobePlace>();for(const p of out){const k=p.lat+','+p.lon,o=merged.get(k);if(o)o.n+=p.n;else merged.set(k,{...p});}
 const places=[...merged.values()].map(p=>({...p,n:floorTo(p.n,P.round)})).filter(p=>p.n>=P.min).sort((a,b)=>b.n-a.n||a.lat-b.lat||a.lon-b.lon).slice(0,P.maxPlaces);
 return {v:1,updatedAt:now.toISOString(),since,totals:{players:floorTo(players,P.round),countries:[...country.values()].filter(n=>n>0).length,gamesPlayed:floorTo(games,P.round),
  minutesPlayed:floorTo(Math.round(ms/60000),P.round),cardsCollected:floorTo(cards,P.round),fishCaught:floorTo(fish,P.round),goals:floorTo(goals,P.round),days:rows.length},places};}
function num(v:unknown){const n=Number(v);return Number.isFinite(n)&&n>0?n:0;}
function pt(ll:readonly [number,number],n:number):GlobePlace{const d=GLOBE_PRIVACY.degree;return {lat:Math.round(ll[0]/d)*d,lon:Math.round(ll[1]/d)*d,n};}

/** A snapshot from anywhere (the endpoint, the fallback file) made safe to draw: shape-checked, clamped, places re-rounded. */
export function cleanSnapshot(x:unknown):GlobeSnapshot|null{const s=x as GlobeSnapshot;if(!s||typeof s!=='object'||!s.totals||!Array.isArray(s.places))return null;
 const t=s.totals,n=(v:unknown)=>Math.max(0,Math.floor(num(v)));
 return {v:1,updatedAt:typeof s.updatedAt==='string'?s.updatedAt.slice(0,40):'',since:typeof s.since==='string'?s.since.slice(0,10):null,
  totals:{players:n(t.players),countries:Math.min(n(t.countries),250),gamesPlayed:n(t.gamesPlayed),minutesPlayed:n(t.minutesPlayed),cardsCollected:n(t.cardsCollected),fishCaught:n(t.fishCaught),goals:n(t.goals),days:n(t.days)},
  places:s.places.slice(0,GLOBE_PRIVACY.maxPlaces).map(p=>({lat:Math.max(-89,Math.min(89,Math.round(Number(p?.lat)||0))),lon:Math.max(-180,Math.min(180,Math.round(Number(p?.lon)||0))),n:n(p?.n)})).filter(p=>p.n>=GLOBE_PRIVACY.min)};}

/** Numbers for signs: 12,345 with a thin space (U+202F) between groups (kid-readable, no locale surprises). */
export const fmtStat=(n:number)=>Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,' ');
