/**
 * The admin tab "Surf and sea" (Dec 26 2026), built on the SERVER from the range's merged counters, like sandReport.ts. Ids: surfCountIds.ts (`wv:`,
 * `bk:`) and diveCountIds.ts (`uw:`), sent by surfWatch.ts, diveWatch.ts and seaDays.ts. Pure (app/admin/SeaSection.tsx imports the types only).
 *
 * Players = tab sessions that did a thing at least once, the unit of Players in Live matches: nothing links a device across days, so someone who comes
 * back another day counts again. Every view has one plain sentence (`say`), made here from the same numbers the chart shows, with what they are
 * out of, and says so when there are too few to judge (FEW).
 */
import type {Merged} from './core';
import {SEA_LEN,SEA_SINCE,SEA_UNIT_S,SURF_LEVELS,SURF_POINTS,SURF_TEACHERS} from './surfCountIds';
import {DIVE_DEPTHS,DIVE_STREAM,DIVE_WAYS,SQUARE,seaKey,squareAt} from './diveCountIds';
import {bandMedian} from './liveMatchReport';
import {NAMES,ORIGIN} from '../under/stretch';
import {SEA_NAMES} from '../under/seaFinds';
import {NOOKS} from '../under/seaPlaces';
import {BOOK,NAMES as ANIMALS} from '../under/seaIds';

/** Under this many of whatever a share is out of, a number is shown but not read. */
export const FEW=20;
/** `n` of `of`. */
export type Share={n:number;of:number};
export type Row={id:string;label:string;value:number;note?:string};
/** One view: its sentence, and whether there is enough behind it. */
export type Said={say:string;few:boolean};
export type PlaceRow={id:string;name:string;x:number;z:number;r:number;seconds:number;visits:number;divers:number;finds:number;chosen:number};
export type SurfPart={found:Said&{steps:Row[]};stops:Said&{rows:Row[]};ends:Said&{rows:Row[];firstFall:Share;up:Share};points:Said&{rows:Row[]};moves:Said&{rows:Row[];waves:Row[]};time:Said&{visits:number;players:number;rides:number;avgSec:number|null;medianSec:number|null;rideSec:number|null;perPlayer:number|null;bands:Row[]};
 again:Said&{share:Share};device:Said&{rows:{label:string;visits:number;rides:number}[]};teachers:Said&{rows:Row[];talks:number;heard:number;drill:Share}};
export type DivePart={who:Said&{swimmers:number;divers:number;dives:number;avgSec:number|null;medianSec:number|null;bands:Row[]};leave:Said&{rows:Row[]};ways:Said&{rows:(Row&{divers:number})[]};
 places:Said&{rows:PlaceRow[];never:string[];hidden:Said&{rows:{id:string;name:string;divers:number;finds:number}[]}};squares:Said&{cells:[number,number,number][];seconds:number;open:Share};depth:Said&{rows:(Row&{deepest:number})[]};
 stream:Said&{divers:number;rides:number;avgM:number|null;rows:Row[];out:Row[]};animals:Said&{rows:Row[];never:string[];all:number;book:Share};did:Said&{rows:(Row&{times:number})[];map:{open:number;chosen:number;there:number}};
 first:Said&{rows:{label:string;dives:number;avgSec:number|null;air:Share;places:number|null}[]};device:Said&{rows:{label:string;dives:number;avgSec:number|null}[]};again:Said&{share:Share}};
export type BackPart=Said&{rows:{id:string;label:string;share:Share}[]};
export type SeaReport={status:'not_yet'|'empty'|'ok';since:string;partial:boolean;/** null: the database was not asked. */step:'in'|'waiting'|null;visits:number;surf:SurfPart;dive:DivePart;back:BackPart};

export const pct=(s:Share)=>s.of?Math.round(100*s.n/s.of):0;
const int=(n:number)=>new Intl.NumberFormat('en').format(Math.round(n));
const one=(n:number)=>(n<9.95?n.toFixed(1):n.toFixed(0)).replace(/\.0$/,'');
export const mins=(s:number|null)=>s===null?'–':s<60?`${Math.round(s)} s`:`${one(s/60)} min`;
const s_=(n:number,w:string,ws=w+'s')=>`${int(n)} ${n===1?w:ws}`;
const out=(n:number,of:number)=>`${int(n)} of ${int(of)}`;
/** The sentence, or the honest one when hardly anybody is behind it. */
const said=(of:number,what:string,f:()=>string):Said=>of<=0?{say:`Nobody yet: no ${what} in this range.`,few:true}:of<FEW?{say:`Too few to judge: ${what} so far ${int(of)}. ${f()}`,few:true}:{say:f(),few:false};
const top=<R extends {value:number}>(r:readonly R[])=>[...r].sort((a,b)=>b.value-a.value)[0];
const SURF_NAMES:Record<string,string>={m_turn:'A turn at the top',m_cut:'A cutback',m_slide:'A slide along the lip',m_air:'A jump',m_tunnel:'Inside the tunnel',m_giant:'A giant wave'};
const WAY:Record<string,string>={swim:'Swimming',sub:'Submarine',jet:'Water jetpack',manta:'Manta racer',stream:'Carried by the Current'};
const DEPTH:Record<string,string>={'5':'0–5 m','10':'5–10 m','20':'10–20 m','40':'20–40 m',deep:'Below 40 m'};

/** Is a day of the range counted? The dashboard's daily series ask the same (daily.ts). */
export function buildSea(m:Pick<Merged,'counts'|'countSessions'>,range:{from:string;to:string},stepIn:boolean|null=null):SeaReport{
 const C=m.counts||{},S=m.countSessions||{},wc=(e:string)=>C['wv:'+e]||0,ws=(e:string)=>S['wv:'+e]||0,uc=(e:string)=>C['uw:'+e]||0,us=(e:string)=>S['uw:'+e]||0,b=(e:string)=>C['bk:'+e]||0,visits=S['bk:i']||0;
 const bands=(c:(e:string)=>number)=>SEA_LEN.map((l):Row=>({id:l[0],label:l[1],value:c(l[0])})),avg=(sum:number,n:number)=>n?sum/n:null;

 // ---- the surf
 const open=wc('open'),surfers=ws('open'),rides=wc('ride'),up=wc('up'),deck=ws('deck');
 const steps:Row[]=[{id:'i',label:'Came to the island',value:visits},{id:'deck',label:'Stood on the surf deck',value:deck},{id:'open',label:'Pressed Surf',value:surfers},{id:'play',label:'Were out on the water',value:ws('play')},{id:'try',label:'Paddled for a wave',value:ws('try')},{id:'up1',label:'Stood up',value:ws('up1')},{id:'up2',label:'Stood up a second time',value:ws('up2')}];
 const lost=(a:string,z:string)=>Math.max(0,wc(a)-wc(z)),stopRows:Row[]=[{id:'out',label:'On the way out to the waves',value:lost('open','play')},{id:'wait',label:'Sat on the water, tried for no wave',value:lost('play','try')},{id:'try',label:'Tried, never stood up',value:lost('try','up1')},{id:'one',label:'After one ride',value:lost('up1','up2')},{id:'more',label:'After two rides or more',value:wc('up2')}];
 const ends:Row[]=[{id:'ok',label:'Rode it to the end',value:wc('end_ok')},{id:'lip',label:'The lip came down on them',value:wc('end_lip')},{id:'foam',label:'The foam caught them',value:wc('end_foam')},{id:'air',label:'Landed badly after a jump',value:wc('end_air')}];
 const points=SURF_POINTS.map((p):Row=>({id:p[0],label:p[1],value:wc(p[0])})),moves=Object.keys(SURF_NAMES).map((k):Row=>({id:k,label:SURF_NAMES[k],value:wc(k)})).sort((a,z)=>z.value-a.value),waves=SURF_LEVELS.map((k,i):Row=>({id:k,label:['Small','Middle','Big','Biggest'][i],value:wc(k)}));
 const surfSec=wc('t')*SEA_UNIT_S,surfMed=bandMedian(bands(wc).map(r=>r.value),SEA_LEN),phoneV=wc('phone'),phoneU=wc('phone_up'),talks=Array.from({length:SURF_TEACHERS},(_,i):Row=>({id:'talk_'+(i+1),label:'Teacher '+(i+1),value:wc('talk_'+(i+1))})).filter(r=>r.value>0).sort((a,z)=>z.value-a.value);
 const worst=top(stopRows.slice(0,4)),falls=ends.slice(1),fell=falls.reduce((n,r)=>n+r.value,0),typical=points.find((_,i)=>points.slice(0,i+1).reduce((n,r)=>n+r.value,0)*2>=rides);
 const surf:SurfPart={
  found:{steps,...said(visits,'visits to the island',()=>`${out(deck,visits)} visits to the island stood on the surf deck (${pct({n:deck,of:visits})}%), and ${out(surfers,Math.max(deck,surfers))} of those went surfing.`)},
  stops:{rows:stopRows,...said(open,'surf visits',()=>`${out(stopRows[4].value,open)} surf visits had two rides or more.${worst.value?` Where most of the others stop: ${worst.label.toLowerCase()} (${int(worst.value)}).`:''}`)},
  ends:{rows:ends,firstFall:{n:wc('fall1'),of:wc('up1')},up:{n:wc('fall1_up'),of:wc('fall1')},...said(rides,'finished rides',()=>`${out(fell,rides)} rides end in a fall${fell?`, mostly: ${top(falls).label.toLowerCase()}`:''}.${wc('fall1')?` After a fall on the very first ride, ${out(wc('fall1_up'),wc('fall1'))} got up and rode again.`:''}`)},
  points:{rows:points,...said(rides,'finished rides',()=>`Half of the rides score ${typical?.id==='p_0'?'under 50':typical?.id==='p_4'?'800 points or more':`up to ${typical?.label.split('–')[1]}`} points. ${out(points[3].value+points[4].value,rides)} reach 350, where the big waves start.`)},
  moves:{rows:moves,waves,...said(rides,'finished rides',()=>`${moves[0].value?`The most common thing on a wave: ${moves[0].label.toLowerCase()}, on ${out(moves[0].value,rides)} rides`:'Rides so far go straight along the wave'}. ${out(wc('m_tunnel'),rides)} were inside the tunnel.`)},
  time:{visits:open,players:surfers,rides:up,avgSec:avg(surfSec,open),medianSec:surfMed,rideSec:avg(wc('r')*SEA_UNIT_S,up),perPlayer:avg(up,surfers),bands:bands(wc),...said(surfers,'surfers',()=>`A surfer takes ${one(up/surfers)} rides of about ${mins(avg(wc('r')*SEA_UNIT_S,up)??0)} and stays ${mins(surfSec/open)} at a time.`)},
  again:{share:{n:wc('d2'),of:wc('d1')},...said(wc('d1'),'devices on their first surf day',()=>`${out(wc('d2'),wc('d1'))} devices that surfed for the first time surfed again on another day.${wc('d3')?` Days with surfing after that: ${int(wc('d3'))}.`:''}`)},
  device:{rows:[{label:'Phone or tablet',visits:phoneV,rides:phoneU},{label:'Computer',visits:open-phoneV,rides:up-phoneU}],...said(Math.min(phoneV,open-phoneV),'visits on the smaller side',()=>`Rides per visit: ${one(phoneU/phoneV)} on a phone or tablet, ${one((up-phoneU)/(open-phoneV))} on a computer.`)},
  teachers:{rows:talks,talks:wc('talk'),heard:wc('talk_end'),drill:{n:wc('drill_ok'),of:wc('drill')},...said(deck,'players on the deck',()=>wc('talk')?`${out(ws('talk'),deck)} players on the deck talked with a teacher; ${out(wc('talk_end'),wc('talk'))} talks were heard to the end.`:'Nobody on the deck has talked with a teacher yet.')},
 };

 // ---- under water
 const dives=uc('dive'),divers=us('dive'),swimmers=Math.max(S['wa:swim_start']||0,divers),sec=uc('t')*SEA_UNIT_S,med=bandMedian(bands(uc).map(r=>r.value),SEA_LEN),air=uc('end_air'),upEnd=uc('end_up'),closed=Math.max(0,dives-air-upEnd);
 const leave:Row[]=[{id:'up',label:'Came up',value:upEnd},{id:'air',label:'Ran out of air',value:air},{id:'closed',label:'Left the game down there',value:closed}];
 const ways=DIVE_WAYS.map(w=>({id:w,label:WAY[w],value:uc('w_'+w)*SEA_UNIT_S,divers:us('w_'+w)})),rides_=ways.filter(w=>w.id!=='swim'&&w.id!=='stream'),wayTop=top(rides_.map(w=>({...w,value:w.divers})));
 const places=[...NAMES,...SEA_NAMES].map((p):PlaceRow=>{const k=seaKey(p.id);return{id:p.id,name:p.name,x:p.x+ORIGIN.x,z:p.z+ORIGIN.z,r:p.r,seconds:uc('p_'+k)*SEA_UNIT_S,visits:uc('v_'+k),divers:us('v_'+k),finds:uc('f_'+k),chosen:uc('g_'+k)};}).sort((a,z)=>z.divers-a.divers||z.seconds-a.seconds||a.name.localeCompare(z.name)),never=places.filter(p=>!p.visits).map(p=>p.name);
 const hidden=NOOKS.map(n=>({id:n.id,name:n.title,divers:us('v_'+seaKey(n.id)),finds:uc('f_'+seaKey(n.id))})).sort((a,z)=>z.divers-a.divers),nooks=hidden.filter(h=>h.divers>0).length;
 const cells=Object.entries(C).flatMap(([id,n]):[number,number,number][]=>{const q=id.startsWith('uw:c')?squareAt(id):null;return q&&n>0?[[SQUARE.x0+(q.c-SQUARE.off)*SQUARE.size,SQUARE.z0+(q.r-SQUARE.off)*SQUARE.size,n*SEA_UNIT_S]]:[];}).sort((a,z)=>z[2]-a[2]),cellSec=cells.reduce((n,c)=>n+c[2],0),half=(()=>{let n=0,i=0;while(i<cells.length&&n*2<cellSec)n+=cells[i++][2];return i;})();
 const depth=DIVE_DEPTHS.map(d=>({id:d[0],label:DEPTH[d[0]],value:uc('z_'+d[0])*SEA_UNIT_S,deepest:uc('m_'+d[0])})),bottomed=depth.reduce((n,d)=>n+d.deepest,0),deep20=depth.slice(3).reduce((n,d)=>n+d.deepest,0);
 const sIn=uc('s_in'),sRows=DIVE_STREAM.map((d,i):Row=>({id:d[0],label:['Under 250 m','250 m – 1 km','1 – 2.5 km','Further'][i],value:uc(d[0])})),sOut=places.map((p):Row=>({id:p.id,label:p.name,value:uc('o_'+seaKey(p.id))})).filter(r=>r.value>0).sort((a,z)=>z.value-a.value),sM=avg(uc('s_m')*100,sIn);
 const book=BOOK.map((id):Row=>({id,label:ANIMALS[id],value:uc('a_'+seaKey(id))})).sort((a,z)=>z.value-a.value||a.label.localeCompare(z.label)),unseen=book.filter(r=>!r.value).map(r=>r.label);
 const didRows=([['ping','Used the sonar'],['boost','Boosted'],['roll','Did a roll or a loop'],['leap','Leapt out of the water'],['kick','Kicked their own ball'],['ball','Found a football'],['grab','Took a deep-water ball on board'],['fire','Fired a ball from the submarine'],['goal','Put a ball through the sunken goal'],['find','Found something'],['book','Opened the Sea Book'],['map','Opened the large map'],['pick','Chose a place on the map']] as const).map(([id,label])=>({id,label,value:us(id),times:uc(id)})).sort((a,z)=>z.value-a.value),kicks=['kick','fire'].reduce((n,k)=>n+uc(k),0);
 const f=uc('first'),fSec=uc('first_t')*SEA_UNIT_S,fPlaces=uc('first_place'),allVisits=places.reduce((n,p)=>n+p.visits,0)+NOOKS.reduce((n,k)=>n+uc('v_'+seaKey(k.id)),0),later=dives-f,phoneD=uc('phone'),phoneSec=uc('phone_t')*SEA_UNIT_S;
 const firstRows=[{label:'First dive',dives:f,avgSec:avg(fSec,f),air:{n:uc('first_air'),of:f},places:avg(fPlaces,f)},{label:'Later dives',dives:later,avgSec:avg(sec-fSec,later),air:{n:air-uc('first_air'),of:later},places:avg(allVisits-fPlaces,later)}];
 const dive:DivePart={
  who:{swimmers,divers,dives,avgSec:avg(sec,dives),medianSec:med,bands:bands(uc),...said(swimmers,'swimmers',()=>`${out(divers,swimmers)} players who went swimming also dived (${pct({n:divers,of:swimmers})}%).${dives?` A dive lasts ${mins(sec/dives)} on average.`:''}`)},
  leave:{rows:leave,...said(dives,'dives',()=>`${out(upEnd,dives)} dives end by coming up. ${int(air)} ran out of air, and ${int(closed)} closed the game while still below (or it stopped by itself).`)},
  ways:{rows:ways,...said(divers,'divers',()=>`${pct({n:ways[0].value,of:sec})}% of the time below is spent swimming.${wayTop.divers?` The ride most divers try: ${wayTop.label.toLowerCase()} (${out(wayTop.divers,divers)}).`:' Nobody has tried a ride yet.'}`)},
  places:{rows:places,never,hidden:{rows:hidden,...said(divers,'divers',()=>`${out(nooks,hidden.length)} hidden places have been found.`)},...said(divers,'divers',()=>`${places[0].divers?`Most divers get to ${places[0].name} (${out(places[0].divers,divers)}). `:''}${never.length?`${out(never.length,places.length)} places have had no visitor yet.`:'Every named place has had visitors.'}`)},
  squares:{cells,seconds:cellSec,open:{n:uc('p_open')*SEA_UNIT_S,of:sec},...said(dives,'dives',()=>`Half of all time below is spent in ${s_(half,'square')} of 80 by 80 metres. ${pct({n:uc('p_open')*SEA_UNIT_S,of:sec})}% of it is between the named places.`)},
  depth:{rows:depth,...said(bottomed,'dives',()=>`${out(deep20,bottomed)} dives go deeper than 20 metres. ${pct({n:depth[0].value,of:sec})}% of the time is spent in the first five.`)},
  stream:{divers:us('s_in'),rides:sIn,avgM:sM,rows:sRows,out:sOut,...said(divers,'divers',()=>`${out(us('s_in'),divers)} divers got into the Current.${sM?` A ride goes ${int(Math.round(sM/10)*10)} metres on average${sOut[0]?`; most get out near ${sOut[0].label}`:''}.`:''}`)},
  animals:{rows:book,never:unseen,all:book.length,book:{n:us('book'),of:divers},...said(divers,'divers',()=>`${out(us('book'),divers)} divers opened the Sea Book. ${unseen.length?`${out(unseen.length,book.length)} animals have not been met by anybody yet.`:'Every animal has been met by somebody.'}`)},
  did:{rows:didRows,map:{open:us('map'),chosen:uc('pick'),there:uc('there')},...said(divers,'divers',()=>`${out(us('kick'),divers)} divers kicked a ball down there (${s_(kicks,'kick')} in all).${uc('pick')?` Places chosen on the map: ${int(uc('pick'))}, reached on the same dive: ${int(uc('there'))}.`:''}`)},
  first:{rows:firstRows,...said(Math.min(f,later),'dives on the smaller side',()=>`A first dive lasts ${mins(firstRows[0].avgSec)}, a later one ${mins(firstRows[1].avgSec)}. Out of air: ${pct(firstRows[0].air)}% of first dives, ${pct(firstRows[1].air)}% of later ones.`)},
  device:{rows:[{label:'Phone or tablet',dives:phoneD,avgSec:avg(phoneSec,phoneD)},{label:'Computer',dives:dives-phoneD,avgSec:avg(sec-phoneSec,dives-phoneD)}],...said(Math.min(phoneD,dives-phoneD),'dives on the smaller side',()=>`A dive lasts ${mins(avg(phoneSec,phoneD))} on a phone or tablet and ${mins(avg(sec-phoneSec,dives-phoneD))} on a computer.`)},
  again:{share:{n:uc('d2'),of:uc('d1')},...said(uc('d1'),'devices on their first dive day',()=>`${out(uc('d2'),uc('d1'))} devices that dived for the first time dived again on another day.${uc('d3')?` Days with diving after that: ${int(uc('d3'))}.`:''}`)},
 };

 // ---- who comes back: a link, never a cause
 const g=(id:string,label:string,of:number,n:number)=>({id,label,share:{n:Math.min(n,of),of}}),rows=[g('sea','Surfed or dived on their first day',b('n_sea'),b('b_sea')),g('none','Did neither on their first day',b('n')-b('n_sea'),b('b')-b('b_sea')),g('dive','Dived on their first day',b('n_dive'),b('b_dive')),g('surf','Surfed on their first day',b('n_surf'),b('b_surf'))];
 const back:BackPart={rows,...said(Math.min(rows[0].share.of,rows[1].share.of),'new devices in the smaller group',()=>`New players who surfed or dived on their first day: ${pct(rows[0].share)}% came back on another day within a week. All other new players: ${pct(rows[1].share)}%.`)};
 const any=open||dives||deck;
 return{status:range.to<SEA_SINCE?'not_yet':any?'ok':'empty',since:SEA_SINCE,partial:range.from<SEA_SINCE&&range.to>=SEA_SINCE,step:stepIn===null?null:stepIn?'in':'waiting',visits,surf,dive,back};
}
