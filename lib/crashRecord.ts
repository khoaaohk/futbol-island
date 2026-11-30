/**
 * Crash flight recorder (Nov 30 2026, owner: "so we know what is happening" after one player's iPhone Safari died on every game load).
 * While the game runs, Town overwrites ONE small record in localStorage every ~5 s (visible tab only) and on notable events. A page
 * that leaves on purpose (pagehide) or goes hidden removes it, so a record still there at the next load means the page died while
 * it was on screen. That load (the title or the game) sends it ONCE to /api/error-report as {c:record,k:kind} and removes it. The same
 * record is sent at once for a WebGL context that never came back ('ctx') and for the error boundary ('boundary').
 * PRIVACY (project rule): fixed vocabularies and bucketed numbers only. No name, save code, room / friend code, coordinates, user
 * agent or free text: sanitizeRecord() keeps only the fields below and only values from the lists (the server runs it again).
 */
import {ACTIVITY_IDS,PLACE_IDS} from './analytics/islandIds';
import {FAMILY_RE,OS_RE} from './analytics/deviceFamily';

export const REC_KEY='fi2-crash-rec-v1',REC_MAX_BYTES=900;
export const PHASES=['loading','title','playing','stepup'] as const;
export const CRASH_KINDS=['load','step','play','ctx','boundary'] as const;
export const RIDES=['walk','scooter','bike','moped','jetpack'] as const;
export const QSTATES=['start','stepped','pinned','low','min','resumed','full','always2','fixed','desktop'] as const;
export const SCREENS=['phone_s','phone','phone_l','tablet','desktop'] as const;
/** Breadcrumb verbs; the object after ':' must come from PLACE_IDS / ACTIVITY_IDS / RIDES / a tier digit. */
export const CRUMBS=['enter','act','ride','tier','stepup','ctxlost','ctxback','hidden','shown'] as const;
export type CrashKind=typeof CRASH_KINDS[number];
export type CrashRecord={v:1;s:number;ph:typeof PHASES[number];pl:string;ac:string;rd:string;lk:'comic'|'classic';r:number;sh:number;t:number;q:typeof QSTATES[number];
 ft:0|1|2|3;mp:0|1;np:0|1|2;g:number;tx:number;pr:number;mb:number;cl:number;b:[string,number][];bd:string;sc:typeof SCREENS[number];fm:string;os:string};

const inList=<T extends string>(list:readonly T[],v:unknown):v is T=>typeof v==='string'&&(list as readonly string[]).includes(v);
const num=(v:unknown,max:number,step=1)=>{const n=Number(v);return Number.isFinite(n)&&n>=0?Math.min(max,Math.round(n/step)*step):0;};
const crumbOk=(c:unknown)=>{if(typeof c!=='string')return false;const [verb,obj]=c.split(':');if(!inList(CRUMBS,verb))return false;
 if(obj===undefined)return verb==='stepup'||verb==='ctxlost'||verb==='ctxback'||verb==='hidden'||verb==='shown';
 return verb==='enter'?inList(PLACE_IDS,obj):verb==='act'?inList(ACTIVITY_IDS,obj):verb==='ride'?inList(RIDES,obj):verb==='tier'?/^[0-4]$/.test(obj):false;};
/** Frame time (ms, the median of the last few seconds) -> 0: <20, 1: 20–33, 2: 33–50, 3: >50. */
export const frameBucket=(ms:number):0|1|2|3=>ms<20?0:ms<33?1:ms<50?2:3;
export const peopleBucket=(n:number):0|1|2=>n<=0?0:n<=3?1:2;
export const screenClass=(coarse:boolean,shortSide:number):typeof SCREENS[number]=>!coarse&&shortSide>500?'desktop':shortSide>=600?'tablet':shortSide<380?'phone_s':shortSide>=428?'phone_l':'phone';

/** Keeps only known fields with values from the fixed lists; null when the shape is wrong. Used before storing AND by the server. */
export function sanitizeRecord(o:unknown):CrashRecord|null{
 if(!o||typeof o!=='object'||Array.isArray(o))return null;const x=o as Record<string,unknown>;
 if(x.v!==1||!inList(PHASES,x.ph))return null;
 const crumbs=Array.isArray(x.b)?x.b.filter(c=>Array.isArray(c)&&crumbOk(c[0])).slice(-8).map(c=>[String((c as unknown[])[0]),num((c as unknown[])[1],86_400)] as [string,number]):[];
 return {v:1,s:num(x.s,86_400),ph:x.ph,pl:inList(PLACE_IDS,x.pl)?x.pl:'',ac:inList(ACTIVITY_IDS,x.ac)?x.ac:'',rd:inList(RIDES,x.rd)?x.rd:'',lk:x.lk==='classic'?'classic':'comic',
  r:num(x.r,4,.05),sh:[0,512,1024,1536,2048,4096].includes(Number(x.sh))?Number(x.sh):0,t:num(x.t,4),q:inList(QSTATES,x.q)?x.q:'start',
  ft:([0,1,2,3] as const).includes(x.ft as 0)?x.ft as 0|1|2|3:0,mp:x.mp===1?1:0,np:x.np===2?2:x.np===1?1:0,g:num(x.g,99_999),tx:num(x.tx,99_999),pr:num(x.pr,9_999),mb:num(x.mb,9_999),cl:num(x.cl,99),
  b:crumbs,bd:typeof x.bd==='string'&&/^[A-Za-z0-9._-]{0,40}$/.test(x.bd)?x.bd:'',sc:inList(SCREENS,x.sc)?x.sc:'phone',fm:typeof x.fm==='string'&&FAMILY_RE.test(x.fm)?x.fm:'desktop',os:typeof x.os==='string'&&OS_RE.test(x.os)?x.os:'other'};
}
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const local=():Store|null=>{try{return typeof window==='undefined'?null:window.localStorage;}catch{return null;}};
/** Town: overwrite the one record (sanitized; dropped crumbs first if it is too large). */
export function writeRecord(r:CrashRecord,l:Store|null=local()):boolean{
 const c=sanitizeRecord(r);if(!c)return false;let s=JSON.stringify(c);
 while(s.length>REC_MAX_BYTES&&c.b.length){c.b.shift();s=JSON.stringify(c);}
 if(s.length>REC_MAX_BYTES)return false;try{l?.setItem(REC_KEY,s);return true;}catch{return false;}
}
export function clearRecord(l:Store|null=local()){try{l?.removeItem(REC_KEY);}catch{}}
/** The record a dead page left behind (removed: it is sent once). */
export function takeRecord(l:Store|null=local()):CrashRecord|null{
 try{const s=l?.getItem(REC_KEY);if(!s)return null;l!.removeItem(REC_KEY);return sanitizeRecord(JSON.parse(s));}catch{return null;}
}
/** Body for /api/error-report (lib/siteReports.ts parseErrorReport accepts {c,k}). */
export const crashBody=(r:CrashRecord,k:CrashKind)=>JSON.stringify({c:r,k});
/** Send once (sendBeacon; off under Do Not Track / Global Privacy Control, like components/ErrorBeacon.tsx). */
export function sendCrash(r:CrashRecord|null,k:CrashKind){
 if(!r||typeof navigator==='undefined')return;const n=navigator as Navigator&{globalPrivacyControl?:boolean};
 if(n.doNotTrack==='1'||n.globalPrivacyControl===true||typeof n.sendBeacon!=='function')return;
 try{n.sendBeacon('/api/error-report',new Blob([crashBody(r,k)],{type:'application/json'}));}catch{}
}
/** Next load: a record left behind = the page died on screen; `died` is what the pre-paint boot found (lib/playSession.ts takeDeath). */
export function sendPendingCrash(died:'load'|'step'|null,l:Store|null=local()){const r=takeRecord(l);if(r)sendCrash(r,died??'play');}
/** Server: the stored daily-count key and label (fixed vocabulary only; no ids). */
export function crashKeyLabel(r:CrashRecord,k:CrashKind):{key:string;label:string}{
 const key=`crash|${k}|${r.ph}|${r.pl||'-'}|${r.q}|${r.r}|${r.fm}|${r.os}`.slice(0,200);
 const label=`crash ${k} ${r.fm} ${r.os} ${r.ph} ${r.s}s @${r.pl||'-'} ${r.ac||'-'}/${r.rd||'-'} ${r.lk} r${r.r} sh${r.sh} t${r.t} ${r.q} ft${r.ft} mp${r.mp}/${r.np} g${r.g} tx${r.tx} pr${r.pr} ${r.mb}MB cl${r.cl} ${r.sc} ${r.bd} | ${r.b.map(([c,s])=>`${c}@${s}`).join(' ')}`.slice(0,240);
 return {key,label};
}
