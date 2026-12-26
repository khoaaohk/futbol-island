/**
 * The second cast of the big sea (Dec 25 2026): twelve more kinds, spread over all of it. Pure data in ISLAND metres like castList.ts, which hands it on (`around`, `wild`).
 * MORE = what the places have of their own (each suits its place), and who goes along beside the Current, so that whoever rides in it has something to see. SHORE_MORE = off the
 * beaches. The open sea: two maps of letters, a letter a square of 62 m, one for the swimmers and one for those near the floor. scripts/under/cast-map.cjs draws both maps and the
 * row beside the Current from the depth of the floor, the way of the Current and who already lives there (nobody has a neighbour of its own kind); run it again when the floor
 * or the Current changes. tests/under-sealife.cjs checks every letter.
 */
import type {CastEntry} from './castList';
import {BEACHES,OFFING} from './beachCast';
export const MORE_KINDS=['reef-shark','hammerhead','sunfish','puffer','lionfish','barracuda','cuttlefish','nautilus','lobster','starfish','angler','sailfish'] as const;
export type MoreKind=(typeof MORE_KINDS)[number];
export const isMore=(k:string):k is MoreKind=>(MORE_KINDS as readonly string[]).includes(k);
/** The large ones keep so many metres off the middle of the Current, whatever they do (its tunnel is 4.5 m, 6 at the mouths; then half their own length). */
export const CLEAR:Partial<Record<MoreKind,number>>={'reef-shark':11,hammerhead:12,sunfish:11,sailfish:12,barracuda:10};
type One=Omit<CastEntry,'id'>;
/** Who may come by where nobody new is to be seen: from which depth to which (m), how wide its round; `up` = near the floor, else it comes at your own height. The large ones only where it is deep: never near the beaches. */
export const PASS:readonly {kind:MoreKind;from:number;to:number;range:number;up?:number;n?:number}[]=[{kind:'barracuda',from:11,to:64,range:7},{kind:'cuttlefish',from:3.6,to:22,range:3,up:1.4,n:2},{kind:'reef-shark',from:12,to:46,range:8},{kind:'puffer',from:3.4,to:16,range:3,up:1.2},{kind:'sunfish',from:12,to:99,range:7},{kind:'nautilus',from:18,to:64,range:4,n:3},{kind:'sailfish',from:13,to:99,range:13},{kind:'lionfish',from:4,to:20,range:2.4,up:1.2,n:2},{kind:'hammerhead',from:18,to:99,range:10,n:2}];
const at=(place:string,l:readonly One[]):CastEntry[]=>l.map((e,i)=>({...e,id:place+'+'+i}));
/** Beside the Current, near enough to be seen by whoever rides in it: x, z, metres under the surface, which kind. */
const BESIDE_KINDS:readonly One[]=[{kind:'barracuda',x:0,z:0,range:4},{kind:'reef-shark',x:0,z:0,range:6},{kind:'sunfish',x:0,z:0,range:4},{kind:'sailfish',x:0,z:0,range:12},{kind:'hammerhead',x:0,z:0,range:8,n:2}];
const BESIDE:readonly number[]=[-341,-481,8.7,1,-219,-527,6.6,2,-101,-489,6.7,3,-7,-410,6.8,4,167,-369,6.7,3,271,-428,6.7,4,384,-478,6.8,3,463,-461,6.7,2,553,-474,6.8,1,681,-514,6.7,4,793,-453,6.7,0,913,-440,6.7,3,1040,-399,6.8,4,1087,-275,7.4,0,1086,7,14,2,1070,89,7.9,1,1069,334,12.4,0,1048,460,14,1,875,503,14,2,652,515,8,3,527,509,13.3,4,420,529,4.8,3,295,502,7,2,201,451,7.7,4,69,470,7.2,1,-59,445,7.2,2,-167,493,8.8,3,-257,528,13.3,1,-367,490,9.8,2,-682,379,14,1,-693,254,8.6,3,-629,136,11.8,4,-566,48,5.3,1,-590,-41,10,2,-694,-170,13.7,4,-614,-295,14,1,-515,-333,10.1,2,-418,-366,9.1,4];
export const MORE:readonly CastEntry[]=[
 // crates and every colour: a star or five on the sand, a cuttlefish to show off
 ...at('reef',[{kind:'starfish',x:343,z:238,n:5},{kind:'cuttlefish',x:367,z:245,up:1.3},{kind:'lobster',x:333,z:212,by:'rock'}]),
 // the wreck on white sand: a school hangs over it; at Glow Corner violet on violet
 ...at('stern',[{kind:'barracuda',x:318,z:293,up:8,range:6,n:11},{kind:'lionfish',x:333,z:293,up:1,by:'rock'},{kind:'cuttlefish',x:288,z:283,up:1.4},{kind:'lobster',x:321,z:280}]),
 // the drowned pitch: the shark walks its beat in front of the back line, five stars lie where a five-a-side would stand
 ...at('ground',[{kind:'reef-shark',x:446,z:372,up:4.5,range:15},{kind:'starfish',x:451,z:379,n:5},{kind:'barracuda',x:424,z:384,up:5,range:7}]),
 ...at('caves',[{kind:'lobster',x:236,z:345},{kind:'nautilus',x:226,z:356,up:2.6,n:2},{kind:'lionfish',x:264,z:318,up:1.1,by:'rock'},{kind:'puffer',x:279,z:304,up:2}]),
 ...at('canyon',[{kind:'barracuda',x:630,z:333,up:9,range:7},{kind:'lobster',x:672,z:333},{kind:'nautilus',x:690,z:330,up:5},{kind:'hammerhead',x:676,z:346,down:8,range:16,n:2}]),
 ...at('trench',[{kind:'angler',x:790,z:401,up:2.4},{kind:'angler',x:822,z:409,up:3},{kind:'angler',x:806,z:399,up:6},{kind:'nautilus',x:812,z:410,up:7},{kind:'nautilus',x:778,z:399,up:10},{kind:'hammerhead',x:806,z:404,down:16,range:17,n:3}]),
 ...at('kelp',[{kind:'sunfish',x:872,z:-212,down:5,range:7},{kind:'cuttlefish',x:838,z:-224,up:1.4},{kind:'puffer',x:853,z:-243,up:1.5},{kind:'lionfish',x:806,z:-262,up:1,by:'rock'},{kind:'lobster',x:821,z:-272},{kind:'starfish',x:801,z:-256,n:5}]),
 ...at('dunes',[{kind:'cuttlefish',x:567,z:430,up:1.3},{kind:'starfish',x:545,z:432,n:6},{kind:'sunfish',x:540,z:418,down:5,range:6},{kind:'puffer',x:562,z:447,up:1.3}]),
 ...at('quiet',[{kind:'nautilus',x:906,z:70,up:6},{kind:'angler',x:908,z:100,up:2.2},{kind:'lionfish',x:898,z:84,up:1,by:'rock'},{kind:'lobster',x:910,z:60}]),
 ...at('cup',[{kind:'lionfish',x:314,z:-301,up:.8,by:'rock'},{kind:'lobster',x:302,z:-290},{kind:'starfish',x:317,z:-290,n:5},{kind:'barracuda',x:324,z:-319,up:6,range:6},{kind:'puffer',x:298,z:-284,up:1}]),
 ...at('grotto',[{kind:'puffer',x:520,z:-300,up:1.1},{kind:'starfish',x:504,z:-291,n:5},{kind:'lionfish',x:524,z:-284,up:.9,by:'rock'},{kind:'cuttlefish',x:531,z:-300,up:1.3}]),
 ...at('meadow',[{kind:'puffer',x:768,z:-52,up:1.2},{kind:'starfish',x:752,z:-78,n:6},{kind:'cuttlefish',x:777,z:-77,up:1.2}]),
 ...at('arch',[{kind:'cuttlefish',x:829,z:-32,up:1.3},{kind:'lionfish',x:842,z:-22,up:.9,by:'rock'},{kind:'starfish',x:846,z:-4,n:5},{kind:'barracuda',x:853,z:8,up:9,range:6}]),
 ...at('pool',[{kind:'puffer',x:834,z:198,up:1.1},{kind:'lobster',x:851,z:216,by:'rock'},{kind:'starfish',x:846,z:188,n:5}]),
 ...at('eels',[{kind:'cuttlefish',x:398,z:436,up:1.3},{kind:'starfish',x:376,z:452,n:5},{kind:'puffer',x:379,z:434,up:1.2}]),
 ...at('nursery',[{kind:'puffer',x:-38,z:340,up:1.3},{kind:'starfish',x:-56,z:356,n:5},{kind:'cuttlefish',x:-34,z:358,up:1.3}]),
 ...at('waves',[{kind:'starfish',x:178,z:-292,n:5},{kind:'sunfish',x:200,z:-312,down:4.6,range:6},{kind:'reef-shark',x:200,z:-346,down:7,range:12},{kind:'puffer',x:172,z:-308,up:1.3}]),
 // beside the tops of the sea mounts the hammerheads go round, in the blue holes the lamps of the deep
 ...at('mounts',[{kind:'hammerhead',x:-130,z:310,down:8,range:13,n:3},{kind:'barracuda',x:-318,z:330,down:4.4,range:8,n:11},{kind:'hammerhead',x:-528,z:422,down:8,range:14,n:2},{kind:'sunfish',x:-462,z:266,down:4.4,range:9}]),
 ...at('holes',[{kind:'angler',x:962,z:-262,up:2.4},{kind:'nautilus',x:958,z:-256,up:12},{kind:'reef-shark',x:962,z:-262,down:9,range:16},{kind:'nautilus',x:936,z:-154,up:4},{kind:'angler',x:1012,z:-118,up:2.2}]),
 ...Array.from({length:BESIDE.length/4},(_,n):CastEntry=>({...BESIDE_KINDS[BESIDE[n*4+3]],id:'beside'+n,x:BESIDE[n*4],z:BESIDE[n*4+1],down:BESIDE[n*4+2]})),
];
/** Off every beach something small and friendly; the large ones stay well away from where children first go in. */
export const SHORE_MORE:readonly CastEntry[]=Array.from({length:BEACHES.length/2},(_,n):CastEntry=>{const x=BEACHES[n*2],z=BEACHES[n*2+1],k=n%4;return k%2===0?{id:'beach'+n+'+',kind:'starfish',x:x-6+(n%3)*6,z:z+(k?5:-5),n:5}:{id:'beach'+n+'+',kind:k===1?'puffer':'cuttlefish',x:x-5+(n%3)*5,z:z-4,up:1.3};})
 .concat(Array.from({length:OFFING.length/2},(_,n):CastEntry=>({id:'offing'+n+'+',x:OFFING[n*2]+(n%2?9:-9),z:OFFING[n*2+1]+(n%3-1)*8,...([{kind:'barracuda',up:3,range:6},{kind:'lobster',by:'rock'},{kind:'cuttlefish',up:1.4},{kind:'lionfish',up:1.1,by:'rock'},{kind:'starfish',n:6}] as const)[n%5]})));
/** The open sea, squares of 62 m from the west (i = -13) to the east, from the north (j = -9) to the south. */
export const MAP={i:-13,j:-9,
 /** r reef shark, h hammerheads, s sunfish, f sailfish, b barracuda. */open:['.BrbrBsbf.rsbsfbfrSbfbrsbsfsRfb',
  '.bs..Rf..b..rbfbr...rb.bs.Rbsrs',
  '.Hfb.B.bsrsr.fRSBsfRbfsfRfsR..F',
  '.shsr.sffssfsBsbbf.Ff.sbbsbfbs.',
  '.hf.bbSbS.sBbBS..b.s......br.r.',
  '.R.Hf............s.b.......FB..',
  '.bFrs............b........b.R..',
  '.Rsbsb...........sBb.....b.bSb.',
  '..hRs.............sB.sBB...srb.',
  '..bf.............BBSs....bSFsFB',
  '..sf................b.....b.b.S',
  '....fs...........bs.......b.RB.',
  '.B.rfS.sb.ssb......bs......fbH.',
  '..bhbrbffsFb.b.Bb.....bsbsbfsbs',
  '.hSrfhrssfrB.s...........bsRr..',
  '.b.bsfShfhf..rBrB..h...ff.bfhsH',
  '..s.b..Bsb...b...B.BS.rShfrb..h',
  '..Bs.f.h..hbRs.BBb....B....h.hf',
  '...............................'] as readonly string[],
 /** c cuttlefish, p puffer, l lobster, i lionfish, * starfish, n nautilus, a angler. */low:['.Ia.pC+pil*clicpcic*CiLClipici.',
  '.Np*l*n.*cpl*P*i*pli+p*pilc*lp.',
  '..ncipcnlp*icl*lpicplilc*cipi*c',
  '.a*n.+n*iCpcplpcicP*clIpIp*cp*i',
  '.nnCLNiP.lL.ipli..N.l.Lilccilp.',
  '.a.nan...c......iP.Ic...p..*i*N',
  '..nANP............l.C....+il.C+',
  '.IPLa............L......lip*I.a',
  '..naN............CcnICliiIlpnin',
  '.aL.lp...........IlIIP.....cc*n',
  '.ncPnI...........plcp.......nP.',
  '.Aain*l.lI.ip.....pnc.....ilp*n',
  '..lnPIc..c+nN....Inili.....nlNa',
  '.A+aCl*pilpcp.l..L.PcPli.CinIc.',
  '.ananAnlai+iliipCN*il+...NNC*pa',
  '.naClnan*lnlIncL*cini.i*p.nnnLn',
  '.NaanaiCPnc.nLnLip.lPllinpnalni',
  '.ipn.+.ann.Ip.c*PlCInAnAiAli+..',
  '...............................'] as readonly string[]};
const OPEN:Readonly<Record<string,One>>={r:{kind:'reef-shark',x:0,z:0,down:6,range:10},h:{kind:'hammerhead',x:0,z:0,down:9,range:14,n:2},s:{kind:'sunfish',x:0,z:0,down:4.6,range:8},f:{kind:'sailfish',x:0,z:0,down:4.6,range:19},b:{kind:'barracuda',x:0,z:0,up:3.6,range:7}};
const LOW:Readonly<Record<string,One>>={c:{kind:'cuttlefish',x:0,z:0,up:1.4},p:{kind:'puffer',x:0,z:0,up:1.4},l:{kind:'lobster',x:0,z:0,by:'rock'},i:{kind:'lionfish',x:0,z:0,up:1.1,by:'rock'},'*':{kind:'starfish',x:0,z:0,n:5},n:{kind:'nautilus',x:0,z:0,up:6},a:{kind:'angler',x:0,z:0,up:2.6}};
const hash=(i:number,j:number,s:number)=>{const v=Math.sin(i*127.1+j*311.7+s*74.7)*43758.5453;return v-Math.floor(v);};
/** Where in its square the swimmer (0) or the one near the floor (1) has its home; `other` = the second spot, for squares whose first one is land, a slope or somebody else's (a capital letter on the map, + for a star). */
export const homeIn=(i:number,j:number,low:0|1,other=false)=>({x:(i+.14+.72*hash(i,j,21+low*2+(other?10:0)))*62,z:(j+.14+.72*hash(i,j,22+low*2+(other?10:0)))*62});
export function wildMore(i:number,j:number):CastEntry[]{const out:CastEntry[]=[];for(const low of [0,1] as const){const c=(low?MAP.low:MAP.open)[j-MAP.j]?.[i-MAP.i],small=c==='+'?'*':c?.toLowerCase(),e=small&&(low?LOW:OPEN)[small];if(e)out.push({...e,...homeIn(i,j,low,c!==small),id:'m'+i+'_'+j+(low?'l':'')});}return out;}
