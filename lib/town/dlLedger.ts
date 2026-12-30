/** The download ledger of `&lag_dlarea=1` / `=log` (lib/town/dlArea.ts): what a first visit downloaded until its first picture and in the minute
 *  after, by kind. A measuring tool: fetched only with the switch (SPEED-1, Dec 29 2026: it was in everybody's first download). */
import {beacon} from '../loadBeacon';
export type DlBucket='p'|'t'|'j'|'s'|'a'|'o';
/** The ledger bucket of a URL: p = island packs, t = pictures (KTX2 / raw atlases / the basis transcoder), j = JS, s = other island files
 *  (manifest, side files, snapshot leftovers, shore field), a = audio, o = the rest (HTML, CSS, fonts, images, API). Pure. */
export function dlBucket(url:string):DlBucket{
 const u=String(url).split('?')[0];
 if(/\/island\/p\/[0-9a-f]{16}\.bin$/.test(u))return 'p';
 if(/\.(ktx2|rgbz)$/.test(u)||/\/basis\//.test(u))return 't';
 if(/\/island\//.test(u))return 's';
 if(/\/_next\/static\/.*\.js$/.test(u))return 'j';
 if(/\.(mp3|m4a|aac|ogg|wav|opus)$/.test(u))return 'a';
 return 'o';
}
/** One ledger line from entries {name, transferSize, encodedBodySize, responseEnd (page clock)}: bytes that ended in (from, to] (epoch ms). Pure. */
export function dlLedger(entries:readonly {name:string;transferSize?:number;encodedBodySize?:number;responseEnd:number}[],origin:number,from:number,to:number){
 const b:Record<DlBucket,number>={p:0,t:0,j:0,s:0,a:0,o:0};let n=0,all=0;
 for(const e of entries){const end=origin+e.responseEnd;if(!(end>from&&end<=to))continue;const by=e.transferSize||e.encodedBodySize||0;if(!by)continue;
  b[dlBucket(e.name)]+=by;all+=by;n++;}
 return {all,n,b};
}
const mb=(x:number)=>(x/1048576).toFixed(x>=1048576*10?0:1).replace(/^0\./,'.');
export function dlLedgerText(tag:string,l:ReturnType<typeof dlLedger>):string{
 return `dl:${tag} ${mb(l.all)}MB ${l.n} p${mb(l.b.p)} t${mb(l.b.t)} j${mb(l.b.j)} s${mb(l.b.s)}${tag==='f0'?'':' a'+mb(l.b.a)} o${mb(l.b.o)}`;
}
/** One line for everything that ended in (from, to] (epoch ms). */
export function ledgerLine(tag:string,from:number,to:number){
 try{const P=performance;const es=P.getEntriesByType('resource') as PerformanceResourceTiming[];
  beacon(dlLedgerText(tag,dlLedger(es,P.timeOrigin,from,to)));}catch{/* no Resource Timing */}
}
