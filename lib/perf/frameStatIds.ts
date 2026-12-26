/**
 * Lag field (Dec 2 2026; owner approved measuring lag on real players' phones, COUNTS ONLY): the ONLY counter ids the smoothness
 * report may send. Pure and dependency-free: countIds.ts (tracker, every page, and the server's allowlist), lib/perf/frameStats.ts
 * (the island) and lib/analytics/smoothReport.ts (admin) import it. The ids ride the existing beat (`k:{id:n}`, tracker.ts ->
 * /api/visit -> analytics_beats.counts -> daily rollups): no new request, table or migration (the SQL accepts any COUNT_KEY_RE id).
 *
 * Every id is `fs:<row>:<metric>`. Rows are coarse labels worked out on the device; never an id, a user agent, a size in pixels
 * beyond a fixed screen class, a time of day or an order of events.
 *   d_<device>_<screen>   device class (iphone / ipad / android / desktop) x screen class (KNOWN_SCREENS or a 40 x 100 px bucket)
 *   p_<zone>              coarse place (ZONES)          s_<state>   what the player is doing (STATES)
 *   g_<path>_<look>       graphics path (pre-built packs / device build) and look (comic / classic)
 *   b_<build8>            build id, first 8 letters/digits
 *   (Dec 2 2026, owner option B: NO browser, pixel-ratio or memory rows: the privacy policy does not cover them. The old r_ / x_
 *   ids are not on this allowlist, so the server drops them if a stale client sends them.)
 *   q_<ratio>             sharpness: render pixel ratio (rounded to 0.25)  h_<tier>    heat tier 0..4
 *   gv                    governor steps (metrics up / down)
 *   m_<minutes>           minutes played this session (MINUTES: 0-2 / 2-5 / 5-10 / 10-20 / 20+ min of frame time; first-step Dec 2)
 *   mh_<minutes>_<tier>   time share per heat tier within each minutes-played bucket (metric t)
 * Metrics (values are whole units; time in UNIT_MS units, see below):
 *   t   time with frames drawn             b0..b5  time in frames of each FRAME_BUCKETS band (device rows only)
 *   s36 time in frames slower than 36 ms   s52     time in frames slower than 52 ms
 *   z1  freezes > 100 ms (count)           z2      freezes > 250 ms (count)
 *   w1..w4 the session's worst freeze reached > 250 ms / > 500 ms / > 1 s / > 2 s (sent once per session and row: countSessions)
 * Time is FRAME TIME (the sum of frame intervals), so a band's share is the share of play spent in such frames (what a player
 * feels), the same on a 30, 60 or 120 Hz screen. Values per beat stay under MAX_COUNT_VALUE (50): see frameStats.ts.
 */
export const FS_PREFIX='fs:';
/** One unit of time in the counters (ms). A ~3 min beat carries <= 44 units of a row's time. */
export const UNIT_MS=5000;
/** Upper edges of the frame-time bands (ms); band 5 is everything slower than 250 ms. */
export const FRAME_BUCKETS=[20,36,52,100,250] as const;
export const BUCKET_LABELS=['≤ 20 ms','21–36 ms','37–52 ms','53–100 ms','101–250 ms','> 250 ms'] as const;
export const FREEZE_MS=[100,250] as const;
/** Worst-freeze bands (ms): w1 > 250, w2 > 500, w3 > 1000, w4 > 2000. */
export const WORST_MS=[250,500,1000,2000] as const;
export const WORST_LABELS=['—','> 250 ms','> 500 ms','> 1 s','> 2 s'] as const;
export const DEVICES=['iphone','ipad','android','desktop'] as const;
export type DeviceClass=typeof DEVICES[number];
/** Portrait css sizes (short x long) of the iPhones and the common small screens; anything else becomes a bucket. */
export const KNOWN_SCREENS=['320x568','375x667','375x812','390x844','393x852','402x874','414x736','414x896','428x926','430x932','440x956',
 '360x780','360x800','384x854','412x915','412x892','768x1024','810x1080','820x1180','834x1194','1024x1366'] as const;
export const ZONES=['spawn','street','pitch','coast','cay','summit','stadium','flying','room_arcade','room_konbini','room_shop','room_museum','other'] as const;
export type Zone=typeof ZONES[number];
export const ZONE_LABEL:Record<string,string>={spawn:'Spawn (Island Square)',street:'Streets & town',pitch:'Pitches',coast:'Beaches, piers & sea',cay:'Coral Cay',
 summit:'Summit Isle',stadium:'Stadium & West Park',flying:'Flying (jetpack / parachute)',room_arcade:'Room: Arcade',room_konbini:'Room: Konbini',
 room_shop:'Room: Kit Shop',room_museum:'Room: Museum',other:'Other / loading'};
export const STATES=['standing','walking','riding','flying','swimming','match','watching'] as const;
export type MoveState=typeof STATES[number];
export const STATE_LABEL:Record<string,string>={standing:'Standing still',walking:'Walking / running',riding:'Riding',flying:'Flying',swimming:'Swimming',
 match:'In a live match',watching:'Lesson / quiz / watching'};
export const PATHS=['pb','dev','und'] as const;
/** Minutes-played buckets (session frame time, hidden time excluded): edges in minutes, then the labels (first-step, Dec 2 2026). */
export const MINUTE_EDGES=[2,5,10,20] as const;
export const MINUTES=['0_2','2_5','5_10','10_20','20p'] as const;
export const MINUTE_LABEL:Record<string,string>={'0_2':'Minutes 0–2','2_5':'Minutes 2–5','5_10':'Minutes 5–10','10_20':'Minutes 10–20','20p':'20+ minutes'};
/** Bucket index (0..4) of a session's played frame time (ms). */
export function minuteIndex(ms:number):number{let i=0;while(i<MINUTE_EDGES.length&&ms>=MINUTE_EDGES[i]*60000)i++;return i;}
export const LOOKS=['comic','classic'] as const;
export const ROW_METRICS={d:['t','b0','b1','b2','b3','b4','b5','z1','z2','w1','w2','w3','w4'],p:['t','s36','s52','z1','z2','w1','w2','w3','w4'],
 s:['t','s36','s52','z1','z2','w1','w2','w3','w4'],g:['t','s36','s52','z1','z2'],b:['t','s36','s52','z1','z2'],
 q:['t'],h:['t'],gv:['up','down'],m:['t','s36','s52','z1','z2','w1','w2','w3','w4'],mh:['t']} as const;
export type RowKind=keyof typeof ROW_METRICS;

const SCREEN_RE=/^(\d{3,4}x\d{3,4}|s\d{3,4}x\d{3,4})$/;
const ROW_RES:Record<RowKind,RegExp>={
 d:/^d_(iphone|ipad|android|desktop)_(\d{3,4}x\d{3,4}|s\d{3,4}x\d{3,4})$/,
 p:new RegExp('^p_('+ZONES.join('|')+')$'),s:new RegExp('^s_('+STATES.join('|')+')$'),
 g:/^g_(pb|dev|und)_(comic|classic)$/,b:/^b_[A-Za-z0-9]{1,8}$/,
 q:/^q_[0-4](_(25|5|75))?$/,h:/^h_[0-4]$/,gv:/^gv$/,
 m:new RegExp('^m_('+MINUTES.join('|')+')$'),mh:new RegExp('^mh_('+MINUTES.join('|')+')_[0-4]$'),
};
/** The row kind of a row label (the part between `fs:` and the metric), or null. */
export function rowKind(row:string):RowKind|null{
 const k=(row.startsWith('gv')?'gv':row.split('_')[0]) as RowKind;
 return k in ROW_RES&&ROW_RES[k].test(row)?k:null;
}
/** True only for a lag-field id this file allows (the server's allowlist calls this for every `fs:` id). */
export function isFrameStatId(id:string):boolean{
 if(typeof id!=='string'||!id.startsWith(FS_PREFIX))return false;
 const p=id.slice(3).split(':');if(p.length!==2)return false;
 const k=rowKind(p[0]);if(!k)return false;
 return (ROW_METRICS[k] as readonly string[]).includes(p[1]);
}
export const fsId=(row:string,metric:string)=>FS_PREFIX+row+':'+metric;
export const isScreenClass=(s:string)=>SCREEN_RE.test(s);

/** Screen class from the screen's css size: a known size (either orientation), else a 40 x 100 px bucket `s<short>x<long>`. */
export function screenClass(w:number,h:number):string{
 const a=Math.round(Math.min(w,h))||0,b=Math.round(Math.max(w,h))||0;
 const exact=`${a}x${b}`;if((KNOWN_SCREENS as readonly string[]).includes(exact))return exact;
 const sa=Math.min(9960,Math.max(100,Math.round(a/40)*40)),sb=Math.min(9900,Math.max(100,Math.round(b/100)*100));
 return `s${sa}x${sb}`;
}
/** Device class from the existing device family word (lib/analytics/deviceFamily.ts). */
export function deviceClassOf(family:string):DeviceClass{
 return family.startsWith('iphone')?'iphone':family.startsWith('ipad')?'ipad':family.startsWith('android')?'android':'desktop';
}
export const ratioLabel=(r:number)=>{const v=Math.min(4,Math.max(0,Math.round((Number(r)||0)*4)/4));return String(v).replace('.','_');};
export const buildLabel=(id:string)=>(String(id||'').replace(/^dpl_/,'').replace(/[^A-Za-z0-9]/g,'').slice(0,8))||'none';
/** Band index (0..5) of one frame interval. */
export function bucketOf(ms:number):number{return ms<=20?0:ms<=36?1:ms<=52?2:ms<=100?3:ms<=250?4:5;}
/** Worst band (0 none, 1..4) of a freeze. */
export function worstBand(ms:number):number{return ms>2000?4:ms>1000?3:ms>500?2:ms>250?1:0;}

/**
 * Coarse zone of an analytics place id (lib/analytics/islandIds.ts PLACE_IDS). Flying overrides the place (the caller passes the state).
 */
export function zoneOfPlace(place:string|null|undefined):Zone{
 switch(place){
  case 'island_square':return 'spawn';
  case 'field_7v7':case 'field_futsal':case 'field_9v9':case 'field_11v11':case 'beach_court':case 'summit_pitch':return 'pitch';
  case 'palm_coast':case 'east_jetty':case 'south_pier':case 'ferry_dock':case 'north_beach':case 'causeway':case 'sandbars':case 'deep_sea_boat':case 'west_beach':case 'sea':case 'surf_platform':case 'surf_sea':return 'coast';
  case 'cay_town':case 'cay_konbini':case 'hostel':case 'farm':case 'sharks_beach':case 'coral_cay':return 'cay';
  case 'summit_sandbar':case 'summit_isle':return 'summit';
  case 'stadium':case 'stadium_plaza':case 'stadium_park':return 'stadium';
  case null:case undefined:case '':return 'other';
  default:return 'street';
 }
}
/** Rooms are their own pages: /arcade, /konbini, /shop, /museum. */
export function roomZone(pathname:string):Zone|null{
 const top=(pathname||'').split('/')[1]||'';
 return top==='arcade'?'room_arcade':top==='konbini'?'room_konbini':top==='shop'?'room_shop':top==='museum'?'room_museum':null;
}
