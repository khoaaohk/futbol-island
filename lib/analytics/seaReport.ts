/**
 * The admin tab "Surf and underwater" (Dec 26 2026), built on the SERVER from the range's merged counters, like sandReport.ts. Ids: surfCountIds.ts
 * (`wv:`, `bk:`) and diveCountIds.ts (`uw:`), sent by surfWatch.ts, diveWatch.ts and seaDays.ts. Pure (app/admin/SeaSection.tsx imports the types only).
 *
 * Players = tab sessions that did a thing at least once, the unit of Players in Live matches: nothing links a device across days, so someone who comes
 * back another day counts again. Every view has one plain sentence (`say`), made here from the numbers its chart shows, with what they are out of. With
 * fewer than FEW behind it the sentence starts by saying so.
 */
import type {DailyRollup,Merged} from './core';
import {BACK_IDS,SEA_LEN,SEA_SINCE,SEA_UNIT_S,SURF_LEVELS,SURF_POINTS,SURF_TEACHERS} from './surfCountIds';
import {DIVE_DEPTHS,DIVE_LEAPERS,DIVE_RIDES,DIVE_STREAM,DIVE_WAYS,DIVE_WAYS_GONE,SQUARE,seaKey,squareAt} from './diveCountIds';
import {bandMedian} from './liveMatchReport';
import {lasts,one,pct,type Share} from './seaShare';
import {NAMES,ORIGIN} from '../under/stretch';
import {SEA_NAMES} from '../under/seaFinds';
import {NOOKS} from '../under/seaPlaces';
import {BOOK,NAMES as ANIMALS,SEA_IDS} from '../under/seaIds';

/** Under this many of whatever a view is about, its sentence says that it is too early to judge. */
export const FEW=20;
export type Row={id:string;label:string;value:number};
/** One view: its sentence, how many are behind it, and whether that is too few. */
export type Said={say:string;n:number;few:boolean};
/** Island metres. */
export type PlaceRow={id:string;name:string;x:number;z:number;r:number;seconds:number;visits:number;divers:number;finds:number;chosen:number};
export type DeviceRow={label:string;visits:number;rides:number;avgSec:number|null};
export type SurfPart={found:Said&{steps:Row[]};stops:Said&{rows:Row[]};ends:Said&{rows:Row[]};points:Said&{rows:Row[]};moves:Said&{rows:Row[];waves:Row[];rides:number};
 time:Said&{visits:number;players:number;rides:number;avgSec:number|null;medianSec:number|null;rideSec:number|null;perPlayer:number|null;bands:Row[]};again:Said&{share:Share};device:Said&{rows:DeviceRow[]};teachers:Said&{rows:Row[];talks:number;heard:number;drill:Share}};
/** Dives, boosts and leaps are asked of the rides only (null = no ride, or it cannot). */
export type WayRow=Row&{divers:number;dives:number|null;boosts:number|null;leaps:number|null};
export type FirstRow={label:string;dives:number;avgSec:number|null;air:Share;places:number|null};
export type DivePart={who:Said&{swimmers:number;divers:number;dives:number;avgSec:number|null;medianSec:number|null;bands:Row[]};leave:Said&{rows:Row[]};ways:Said&{rows:WayRow[]};
 places:Said&{rows:PlaceRow[];never:string[]};hidden:Said&{rows:{id:string;name:string;divers:number;finds:number}[]};squares:Said&{cells:[number,number,number][];seconds:number};depth:Said&{rows:(Row&{deepest:number})[]};
 stream:Said&{divers:number;rides:number;avgM:number|null;rows:Row[];out:Row[]};animals:Said&{rows:Row[];never:string[];all:number;book:Share};did:Said&{rows:(Row&{times:number})[]};
 first:Said&{rows:FirstRow[]};device:Said&{rows:DeviceRow[]};again:Said&{share:Share}};
export type BackPart=Said&{rows:{id:string;label:string;share:Share}[]};
export type SeaReport={status:'not_yet'|'empty'|'ok';since:string;/** The range starts before counting did. */partial:boolean;/** The database step (seaStep.ts); null = it could not be asked. */step:'in'|'waiting'|null;visits:number;surf:SurfPart;dive:DivePart;back:BackPart};

// ---- words
const int=(n:number)=>new Intl.NumberFormat('en').format(Math.round(n));
const of=(n:number,all:number)=>`${int(n)} of ${int(all)}`;
const many=(n:number,a:string,b=a+'s')=>`${int(n)} ${n===1?a:b}`;
/** The sentence `f`, or an honest one when hardly anybody is behind it. `a` / `b` = what the view is about, one and many. */
const said=(n:number,a:string,b:string,f:()=>string):Said=>n<=0?{say:`Nothing to tell yet: no ${b} in this range.`,n:0,few:true}:n<FEW?{say:`Too few to judge (${many(n,a,b)}). ${f()}`,n,few:true}:{say:f(),n,few:false};
const best=<R extends {value:number}>(r:readonly R[]):R=>r.reduce((a,b)=>b.value>a.value?b:a);
const low=(s:string)=>s[0].toLowerCase()+s.slice(1);

const STOPS={out:'On the way out to the waves',wait:'On the water, without trying for a wave',try:'Tried, but never stood up',one:'After one ride',more:'After two rides or more'};
const ENDS={ok:'Rode it to the end',lip:'The lip came down on them',foam:'The foam caught them',air:'Landed badly after a jump'};
const MOVES={m_turn:'A turn at the top',m_cut:'A cutback',m_slide:'A slide along the lip',m_air:'A jump',m_tunnel:'Inside the tunnel',m_giant:'A giant wave'};
const WAVES={w_0:'Small',w_1:'Middle',w_2:'Big',w_3:'Biggest'} as const;
/** The island's own characters (lib/surf/deckTalk.ts DECK_CAST). */
const TEACHER:Record<typeof SURF_TEACHERS[number],string>={keola:'Keola, the surf coach',vasco:'Vasco, the goalkeeper',umi:'Umi, the wave watcher',ziggy:'Ziggy, every sport'};
const WAY:Record<typeof DIVE_WAYS[number]|typeof DIVE_WAYS_GONE[number],string>={swim:'Swimming',manta:'Manta glider',sub:'Submarine',sailfish:'Sailfish',stream:'Carried by the Current',jet:'Water jetpack (no longer in the sea)'};
const RIDE={r:'dives with the',rb:'boosts of the',rl:'leaps of the'} as const;
const DEPTH:Record<string,string>={'5':'0–5 m','10':'5–10 m','20':'10–20 m','40':'20–40 m',deep:'Below 40 m'};
const FAR:Record<string,string>={s_250:'Under 250 m',s_1000:'250 m to 1 km',s_2500:'1 to 2.5 km',s_far:'Further'};
const LEAVE={up:'Came up',air:'Ran out of air',closed:'Left the game down there'};
const DID={ping:'Used the sonar',boost:'Boosted',roll:'Did a roll or a loop',leap:'Leapt out of the water',bump:'Bumped into an animal',kick:'Kicked their football',pass:'Passed the ball to an animal',ball:'Found a football',grab:'Took a deep-water ball on board',fire:'Fired a ball from the submarine',goal:'Put a ball through the sunken goal',find:'Found something',book:'Opened the Sea Book',map:'Opened the large map',pick:'Chose a place on the map',there:'Got to the place they chose'};
const BACK={sea:'Surfed or dived on their first day',none:'Did neither on their first day',dive:'Dived on their first day',surf:'Surfed on their first day'};
const PLACES=[...NAMES,...SEA_NAMES];
/** A place by its counter id (`open` = between them). */
export const divePlaceName=(key:string)=>key==='open'?'the open sea, between the places':PLACES.find(p=>seaKey(p.id)===key)?.name??key;

/** What the raw counters are called in the export and in Definitions (daily.ts). */
export const SEA_LABELS:readonly (readonly [string,string])[]=[
 ...([['deck','stood on the surf deck'],['open','pressed Surf'],['play','were out on the water'],['try','paddled for a wave'],['up1','stood up (visits)'],['up2','stood up a second time (visits)'],['up','times stood up'],['ride','rides finished'],['miss','waves missed'],['left','visits ended with Done'],
  ['fall1','first ride ended in a fall'],['fall1_up','rode again after that fall'],['t','units of 5 s'],['r','units of 5 s standing'],['phone','visits on a phone or tablet'],['phone_up','times stood up on a phone or tablet'],['d1','first day with surfing'],['d2','second day with surfing'],['d3','third or later day with surfing'],
  ['talk','talks with a teacher'],['talk_end','talks heard to the end'],['drill','balance board started'],['drill_ok','balance board held for ten seconds']] as const).map(([k,l])=>['wv:'+k,'Surfing: '+l] as const),
 ...Object.entries(ENDS).map(([k,l])=>['wv:end_'+k,'Surfing, end of a ride: '+low(l)] as const),...Object.entries(MOVES).map(([k,l])=>['wv:'+k,'Surfing, rides with: '+low(l)] as const),...Object.entries(WAVES).map(([k,l])=>['wv:'+k,'Surfing, size of the wave: '+low(l)] as const),
 ...SURF_POINTS.map(p=>['wv:'+p[0],'Surfing, points of a ride: '+low(p[1])] as const),...SEA_LEN.flatMap(l=>[['wv:'+l[0],'Surfing, length of a visit: '+low(l[1])],['uw:'+l[0],'Diving, length of a dive: '+low(l[1])]] as const),...SURF_TEACHERS.map(t=>['wv:talk_'+t,'Surfing, talks with '+TEACHER[t]] as const),
 ...([['dive','dives'],['first','first dives of a device'],['phone','dives on a phone or tablet'],['t','units of 5 s'],['first_t','units of 5 s on first dives'],['phone_t','units of 5 s on a phone or tablet'],['end_up','came up'],['end_air','ran out of air'],['first_up','first dives that came up'],['first_air','first dives that ran out of air'],['first_place','places seen on first dives'],
  ['d1','first day with diving'],['d2','second day with diving'],['d3','third or later day with diving'],['s_in','rides in the Current'],['s_m','metres in the Current, in hundreds']] as const).map(([k,l])=>['uw:'+k,'Diving: '+l] as const),
 ...Object.entries(DID).map(([k,l])=>['uw:'+k,'Diving: '+low(l)] as const),...[...DIVE_WAYS,...DIVE_WAYS_GONE].map(w=>['uw:w_'+w,'Diving, units of 5 s: '+low(WAY[w])] as const),...DIVE_RIDES.flatMap(w=>(['r','rb','rl'] as const).filter(k=>k!=='rl'||w!=='sub').map(k=>[`uw:${k}_${w}`,`Diving, ${RIDE[k]} ${low(WAY[w])}`] as const)),...DIVE_DEPTHS.flatMap(([d])=>[['uw:z_'+d,'Diving, units of 5 s at '+low(DEPTH[d])],['uw:m_'+d,'Diving, deepest point of a dive: '+low(DEPTH[d])]] as const),
 ...Object.entries(FAR).map(([k,l])=>['uw:'+k,'Diving, a ride in the Current: '+low(l)] as const),['uw:p_open','Diving, units of 5 s between the places'] as const,
 ...PLACES.flatMap(p=>([['p','units of 5 s at'],['v','visits to'],['f','finds at'],['g','chosen on the map:'],['o','out of the Current near']] as const).map(([k,l])=>[`uw:${k}_${seaKey(p.id)}`,`Diving, ${l} ${p.name}`] as const)),
 ...NOOKS.flatMap(n=>[[`uw:v_${seaKey(n.id)}`,`Diving, visits to the hidden place ${n.title}`],[`uw:f_${seaKey(n.id)}`,`Diving, finds at the hidden place ${n.title}`]] as const),...SEA_IDS.flatMap(a=>[['uw:a_'+seaKey(a),'Diving, met for the first time: '+ANIMALS[a]],['uw:b_'+seaKey(a),'Diving, passed the ball to: '+ANIMALS[a]]] as const),
 ...BACK_IDS.map(i=>[i,`Coming back: ${({i:'visits to the island',n:'new devices',b:'came back within a week'} as Record<string,string>)[i[3]]}${({_sea:', surfed or dived on the first day',_dive:', dived on the first day',_surf:', surfed on the first day'} as Record<string,string>)[i.slice(4)]??''}`] as const),
];

/** `rollups`: the same range day by day: who swam is counted from the first day with the sea only. */
export function buildSea(m:Pick<Merged,'counts'|'countSessions'>,range:{from:string;to:string},rollups:readonly Pick<DailyRollup,'day'|'countSessions'>[]=[],stepIn:boolean|null=null):SeaReport{
 const C=m.counts||{},S=m.countSessions||{},wc=(e:string)=>C['wv:'+e]||0,ws=(e:string)=>S['wv:'+e]||0,uc=(e:string)=>C['uw:'+e]||0,us=(e:string)=>S['uw:'+e]||0,bk=(e:string)=>C['bk:'+e]||0,visits=S['bk:i']||0;
 const ratio=(a:number,b:number)=>b?a/b:null,secs=(units:number)=>units*SEA_UNIT_S,bands=(c:(e:string)=>number)=>SEA_LEN.map((l):Row=>({id:l[0],label:l[1],value:c(l[0])})),rows=(o:Readonly<Record<string,string>>,c:(k:string)=>number)=>Object.entries(o).map(([id,label]):Row=>({id,label,value:c(id)})),big=<R extends Row>(r:R[])=>[...r].sort((a,b)=>b.value-a.value);
 const sum=(r:readonly {value:number}[])=>r.reduce((n,x)=>n+x.value,0);

 // ---- the surf
 const open=wc('open'),surfers=ws('open'),rides=wc('ride'),up=wc('up'),deck=ws('deck'),surfSec=secs(wc('t')),rideSec=ratio(secs(wc('r')),up);
 const steps=([['i','Came to the island',visits],['deck','Stood on the surf deck',deck],['open','Pressed Surf',surfers],['play','Were out on the water',ws('play')],['try','Paddled for a wave',ws('try')],['up1','Stood up',ws('up1')],['up2','Stood up a second time',ws('up2')]] as const).map(([id,label,value]):Row=>({id,label,value}));
 const less=(a:string,b:string)=>Math.max(0,wc(a)-wc(b)),stopN:Record<string,number>={out:less('open','play'),wait:less('play','try'),try:less('try','up1'),one:less('up1','up2'),more:wc('up2')},stops=rows(STOPS,k=>stopN[k]),worst=best(stops.slice(0,4));
 const ends=rows(ENDS,k=>wc('end_'+k)),falls=ends.slice(1),fell=sum(falls),points=SURF_POINTS.map((p):Row=>({id:p[0],label:p[1],value:wc(p[0])})),half=points.findIndex((_,i)=>sum(points.slice(0,i+1))*2>=rides),moves=big(rows(MOVES,wc)),phoneV=wc('phone'),phoneU=wc('phone_up'),pcV=open-phoneV,pcU=up-phoneU;
 const surf:SurfPart={
  found:{steps,...said(visits,'visit to the island','visits to the island',()=>`${of(deck,visits)} visits to the island reached the surf deck (${pct({n:deck,of:visits})}%). ${int(surfers)} of these ${int(Math.max(deck,surfers))} went surfing.`)},
  stops:{rows:stops,...said(open,'surf visit','surf visits',()=>`${of(stopN.more,open)} surf visits had two rides or more.${worst.value?` The others stopped most often here: ${low(worst.label)} (${int(worst.value)}).`:''}`)},
  ends:{rows:ends,...said(rides,'ride','rides',()=>`${of(fell,rides)} rides ended in a fall.${fell?` The most common one: ${low(best(falls).label)}.`:''}${wc('fall1')?` After a fall on their very first ride, ${of(wc('fall1_up'),wc('fall1'))} got up and rode again.`:''}`)},
  points:{rows:points,...said(rides,'ride','rides',()=>`Half of the rides score ${half===0?'fewer than 50':half===points.length-1?'800 or more':`${SURF_POINTS[half][2]-1} or fewer`} points. ${of(points[3].value+points[4].value,rides)} reached 350, where the big waves start.`)},
  moves:{rows:moves,waves:rows(WAVES,wc),rides,...said(rides,'ride','rides',()=>`${moves[0].value?`Most common: ${low(moves[0].label)}, on ${of(moves[0].value,rides)} rides. `:''}${of(wc('m_tunnel'),rides)} rides were inside the tunnel.`)},
  time:{visits:open,players:surfers,rides:up,avgSec:ratio(surfSec,open),medianSec:bandMedian(bands(wc).map(r=>r.value),SEA_LEN),rideSec,perPlayer:ratio(up,surfers),bands:bands(wc),...said(surfers,'surfer','surfers',()=>`A surfer stays ${lasts(ratio(surfSec,open))} at a time and stands up ${one(up/surfers)} times${rideSec===null?'':`, for ${lasts(rideSec)} each`}.`)},
  again:{share:{n:wc('d2'),of:wc('d1')},...said(wc('d1'),'first-time surfer','first-time surfers',()=>`${many(wc('d1'),'device')} surfed for the first time in this range, and ${int(wc('d2'))} surfed on a second day.`)},
  device:{rows:[{label:'Phone or tablet',visits:phoneV,rides:phoneU,avgSec:null},{label:'Computer',visits:pcV,rides:pcU,avgSec:null}],...said(Math.min(phoneV,pcV),'visit on one of the two sides','visits on one of the two sides',()=>`Rides per visit: ${one(phoneU/phoneV)} on a phone or tablet, ${one(pcU/pcV)} on a computer.`)},
  teachers:{rows:big(SURF_TEACHERS.map((t):Row=>({id:t,label:TEACHER[t],value:wc('talk_'+t)}))),talks:wc('talk'),heard:wc('talk_end'),drill:{n:ws('drill_ok'),of:ws('drill')},...said(wc('talk')?deck:0,'player on the deck','talks with a teacher',()=>`${of(ws('talk'),deck)} players on the deck talked with a teacher. ${of(wc('talk_end'),wc('talk'))} talks were heard to the end.`)},
 };

 // ---- under water
 const from=rollups.find(r=>r.countSessions?.['bk:i']||r.countSessions?.['uw:dive'])?.day,swam=from?rollups.reduce((n,r)=>n+(r.day>=from?r.countSessions?.['wa:swim_start']||0:0),0):S['wa:swim_start']||0;
 const dives=uc('dive'),divers=us('dive'),swimmers=Math.max(swam,divers),sec=secs(uc('t')),air=uc('end_air'),rose=uc('end_up'),closed=Math.max(0,dives-air-rose);
 const isRide:ReadonlySet<string>=new Set(DIVE_RIDES),leapers:ReadonlySet<string>=new Set(DIVE_LEAPERS),ways=[...DIVE_WAYS,...DIVE_WAYS_GONE.filter(w=>uc('w_'+w)||us('w_'+w))].map((w):WayRow=>({id:w,label:WAY[w],value:secs(uc('w_'+w)),divers:us('w_'+w),dives:isRide.has(w)?uc('r_'+w):null,boosts:isRide.has(w)?uc('rb_'+w):null,leaps:leapers.has(w)?uc('rl_'+w):null})),toys=ways.filter(w=>w.id!=='swim'&&w.id!=='stream').sort((a,b)=>b.divers-a.divers);
 const places=PLACES.map((p):PlaceRow=>{const k=seaKey(p.id);return{id:p.id,name:p.name,x:p.x+ORIGIN.x,z:p.z+ORIGIN.z,r:p.r,seconds:secs(uc('p_'+k)),visits:uc('v_'+k),divers:us('v_'+k),finds:uc('f_'+k),chosen:uc('g_'+k)};}).sort((a,b)=>b.divers-a.divers||b.seconds-a.seconds||a.name.localeCompare(b.name)),never=places.filter(p=>!p.visits).map(p=>p.name);
 const hidden=NOOKS.map(n=>({id:n.id,name:n.title,divers:us('v_'+seaKey(n.id)),finds:uc('f_'+seaKey(n.id))})).sort((a,b)=>b.divers-a.divers),opened=hidden.filter(h=>h.divers).length;
 const cells=Object.entries(C).flatMap(([id,n]):[number,number,number][]=>{const q=n>0&&id.startsWith('uw:c')?squareAt(id):null;return q?[[SQUARE.x0+(q.c-SQUARE.off)*SQUARE.size,SQUARE.z0+(q.r-SQUARE.off)*SQUARE.size,secs(n)]]:[];}).sort((a,b)=>b[2]-a[2]),cellSec=cells.reduce((n,c)=>n+c[2],0);let halfOf=0;for(let n=0;halfOf<cells.length&&n*2<cellSec;)n+=cells[halfOf++][2];
 const depth=DIVE_DEPTHS.map(([d])=>({id:d,label:DEPTH[d],value:secs(uc('z_'+d)),deepest:uc('m_'+d)})),ended=depth.reduce((n,d)=>n+d.deepest,0);
 const streamIn=uc('s_in'),far=ratio(uc('s_m')*100,streamIn),outAt=big(places.map((p):Row=>({id:p.id,label:p.name,value:uc('o_'+seaKey(p.id))}))).filter(r=>r.value);
 const met=big(BOOK.map((id):Row=>({id,label:ANIMALS[id],value:uc('a_'+seaKey(id))}))),unmet=met.filter(r=>!r.value).map(r=>r.label).sort(),did=Object.entries(DID).map(([id,label])=>({id,label,value:us(id),times:uc(id)})).sort((a,b)=>b.value-a.value);
 const f=uc('first'),fSec=secs(uc('first_t')),fPlaces=uc('first_place'),allPlaces=places.reduce((n,p)=>n+p.visits,0)+NOOKS.reduce((n,k)=>n+uc('v_'+seaKey(k.id)),0),later=dives-f,phoneD=uc('phone'),phoneSec=secs(uc('phone_t')),pcD=dives-phoneD;
 const first:FirstRow[]=[{label:'First dive',dives:f,avgSec:ratio(fSec,f),air:{n:uc('first_air'),of:f},places:ratio(fPlaces,f)},{label:'Later dives',dives:later,avgSec:ratio(sec-fSec,later),air:{n:air-uc('first_air'),of:later},places:ratio(allPlaces-fPlaces,later)}],on=[{label:'Phone or tablet',visits:phoneD,rides:0,avgSec:ratio(phoneSec,phoneD)},{label:'Computer',visits:pcD,rides:0,avgSec:ratio(sec-phoneSec,pcD)}];
 const dive:DivePart={
  who:{swimmers,divers,dives,avgSec:ratio(sec,dives),medianSec:bandMedian(bands(uc).map(r=>r.value),SEA_LEN),bands:bands(uc),...said(swimmers,'swimmer','swimmers',()=>`${of(divers,swimmers)} players who swam also dived (${pct({n:divers,of:swimmers})}%).${dives?` A dive lasts ${lasts(sec/dives)} on average.`:''}`)},
  leave:{rows:[{id:'up',label:LEAVE.up,value:rose},{id:'air',label:LEAVE.air,value:air},{id:'closed',label:LEAVE.closed,value:closed}],...said(dives,'dive','dives',()=>`${of(rose,dives)} dives ended by coming up. ${int(air)} ran out of air. ${int(closed)} left the game while still below, or it stopped by itself.`)},
  ways:{rows:ways,...said(divers,'diver','divers',()=>`${pct({n:ways[0].value,of:sec})}% of the time under water is spent swimming. ${toys[0].divers?`The ride tried most: ${low(toys[0].label)} (${of(toys[0].divers,divers)} divers).`:'Nobody has tried a ride yet.'}`)},
  places:{rows:places,never,...said(divers,'diver','divers',()=>`${places[0].divers?`The place that draws the most divers: ${places[0].name} (${of(places[0].divers,divers)}). `:''}${never.length?`${of(never.length,places.length)} places had no visitor in this range.`:'Every named place had visitors.'}`)},
  hidden:{rows:hidden,...said(divers,'diver','divers',()=>`${of(opened,hidden.length)} hidden places ${opened===1?'was':'were'} found by somebody.`)},
  squares:{cells,seconds:cellSec,...said(dives,'dive','dives',()=>`Half of the time under water is spent in ${many(halfOf,'square')} of 80 by 80 metres. ${pct({n:secs(uc('p_open')),of:sec})}% of all the time is between the named places.`)},
  depth:{rows:depth,...said(ended,'dive','dives',()=>`${of(depth[3].deepest+depth[4].deepest,ended)} dives went deeper than 20 metres. ${pct({n:depth[0].value,of:sec})}% of the time is spent in the first five.`)},
  stream:{divers:us('s_in'),rides:streamIn,avgM:far,rows:rows(FAR,uc),out:outAt,...said(divers,'diver','divers',()=>`${of(us('s_in'),divers)} divers got into the Current.${far?` A ride goes ${int(Math.round(far/10)*10)} metres on average.${outAt[0]?` The way out used most is near ${outAt[0].label}.`:''}`:''}`)},
  animals:{rows:met,never:unmet,all:met.length,book:{n:us('book'),of:divers},...said(divers,'diver','divers',()=>`${of(met.length-unmet.length,met.length)} animals were met for the first time by somebody in this range. ${of(us('book'),divers)} divers opened the Sea Book.`)},
  did:{rows:did,...said(divers,'diver','divers',()=>`${of(us('kick'),divers)} divers kicked a ball down there, ${int(us('ping'))} used the sonar and ${int(us('map'))} opened the large map.`)},
  first:{rows:first,...said(Math.min(f,later),'dive on one of the two sides','dives on one of the two sides',()=>`A first dive lasts ${lasts(first[0].avgSec)}, a later one ${lasts(first[1].avgSec)}. Out of air: ${pct(first[0].air)}% of first dives, ${pct(first[1].air)}% of later ones.`)},
  device:{rows:on,...said(Math.min(phoneD,pcD),'dive on one of the two sides','dives on one of the two sides',()=>`A dive lasts ${lasts(on[0].avgSec)} on a phone or tablet, ${lasts(on[1].avgSec)} on a computer.`)},
  again:{share:{n:uc('d2'),of:uc('d1')},...said(uc('d1'),'first-time diver','first-time divers',()=>`${many(uc('d1'),'device')} dived for the first time in this range, and ${int(uc('d2'))} dived on a second day.`)},
 };

 // ---- who comes back: a link, never a cause
 const group=(id:keyof typeof BACK,of:number,n:number)=>({id,label:BACK[id],share:{n:Math.max(0,Math.min(n,of)),of:Math.max(0,of)}}),g=[group('sea',bk('n_sea'),bk('b_sea')),group('none',bk('n')-bk('n_sea'),bk('b')-bk('b_sea')),group('dive',bk('n_dive'),bk('b_dive')),group('surf',bk('n_surf'),bk('b_surf'))];
 const back:BackPart={rows:g,...said(Math.min(g[0].share.of,g[1].share.of),'new player in the smaller group','new players in the smaller group',()=>`Of the new players who surfed or dived on their first day, ${pct(g[0].share)}% came back within a week; of all other new players ${pct(g[1].share)}%.`)};
 return{status:range.to<SEA_SINCE?'not_yet':open||dives||deck||visits?'ok':'empty',since:SEA_SINCE,partial:range.from<SEA_SINCE&&range.to>=SEA_SINCE,step:stepIn===null?null:stepIn?'in':'waiting',visits,surf,dive,back};
}
