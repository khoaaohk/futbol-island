/**
 * The third cast of the big sea (Dec 25 2026): twenty more kinds. Pure data in ISLAND metres like castMore.ts; castList.ts hands it on (`around`, `wild`), so the map and the Sea
 * Book know these homes too. THIRD = what the places have of their own; SHORE_THIRD = off the beaches; the open sea: two more maps of letters over the same squares as castMore.ts.
 * scripts/under/cast-map.cjs draws them (`third write`) from the floor, the way of the Current and who already lives there. tests/under-sealife.cjs checks every home.
 */
import {inWood} from './coveBay';
import type {CastEntry} from './castList';
import {BEACHES,OFFING} from './beachCast';
export const THIRD_KINDS=['orca','manatee','sea-lion','flying-fish','tuna','grouper','blue-tang','boxfish','trumpetfish','sea-dragon','tiger-shark','sawfish','giant-squid','dumbo','mantis-shrimp','hermit-crab','sea-slug','giant-clam','sea-urchin','oarfish'] as const;
export type ThirdKind=(typeof THIRD_KINDS)[number];
export const isThird=(k:string):k is ThirdKind=>(THIRD_KINDS as readonly string[]).includes(k);
/** Metres off the middle of the Current, whatever they do. The orca keeps the whales' distance; the squid is only where it is calm. */
export const CLEAR_THIRD:Partial<Record<ThirdKind,number>>={orca:20,manatee:12,'sea-lion':9,tuna:10,'tiger-shark':13,sawfish:12,'giant-squid':24,oarfish:12};
type One=Omit<CastEntry,'id'>;
/** Who comes by where nobody new is to be seen (castMore.ts PASS): the large ones only where it is deep. */
export const PASS_THIRD:readonly {kind:ThirdKind;from:number;to:number;range:number;up?:number;n?:number}[]=[{kind:'tuna',from:14,to:99,range:9,n:5},{kind:'sea-lion',from:4.5,to:40,range:5},{kind:'orca',from:26,to:99,range:12},{kind:'grouper',from:5,to:34,range:3,up:1.8},{kind:'blue-tang',from:3.4,to:18,range:3,up:1.6},{kind:'tiger-shark',from:16,to:99,range:10},{kind:'boxfish',from:3.4,to:20,range:2,up:1.2},{kind:'manatee',from:3.4,to:8,range:4,up:1.4},{kind:'dumbo',from:26,to:99,range:2.4,up:2.6}];
const at=(place:string,l:readonly One[]):CastEntry[]=>l.map((e,i)=>({...e,id:place+'~'+i}));
/** Beside the Current: x, z, metres under the surface, which kind. */
const BESIDE_KINDS:readonly One[]=[{kind:'tuna',x:0,z:0,range:6},{kind:'tiger-shark',x:0,z:0,range:8},{kind:'orca',x:0,z:0,range:10}];
const BESIDE:readonly number[]=[-277,-503,10.9,0,-127,-493,9.1,1,16,-370,8.1,0,238,-467,11.7,2,382,-436,11.2,0,535,-473,22.2,2,709,-513,22.8,1,833,-431,22.8,2,989,-493,23.1,0,1132,-496,23.4,1,1238,-390,23.2,2,1179,-274,17.1,0,1222,-110,14.4,1,1233,40,23.3,2,1172,199,23.8,1,1245,298,18.6,2,1224,431,19.8,0,1204,616,22.5,1,1095,690,21.2,2,929,680,20.8,0,789,683,18.8,1,671,640,13.9,2,486,669,23.2,0,368,649,17.4,1,221,634,13.8,2,70,687,15.1,0,-56,643,21.7,1,-205,639,19.9,2,-353,687,21.7,0,-482,689,22.8,1,-625,638,17.4,2,-788,652,20.9,0,-866,509,15.1,1,-863,359,21.4,2,-856,197,19.6,0,-858,60,22.7,1,-873,-93,22.6,2,-846,-199,21.3,0,-795,-336,23,1,-622,-369,16.1,2,-478,-377,6.5,1,-338,-429,13.2,2];
export const THIRD:readonly CastEntry[]=[
 // the first reef: somebody to play with, a house that walks, a door that shuts
 ...at('reef',[{kind:'sea-lion',x:372,z:228,up:4,range:7},{kind:'blue-tang',x:348,z:204,up:1.7,range:3},{kind:'hermit-crab',x:349,z:247},{kind:'giant-clam',x:352,z:240},{kind:'boxfish',x:363,z:236,up:1.2},{kind:'sea-urchin',x:336,z:240}]),
 // a grouper lives in every good wreck
 ...at('stern',[{kind:'grouper',x:336,z:271,up:2},{kind:'trumpetfish',x:308,z:293,up:1.7},{kind:'mantis-shrimp',x:326,z:299}]),
 // the drowned pitch: three walk about under half footballs, and somebody rakes the sand
 ...at('ground',[{kind:'hermit-crab',x:445,z:364},{kind:'sawfish',x:440,z:374,up:.9,range:9},{kind:'sea-slug',x:459,z:371},{kind:'boxfish',x:463,z:384,up:1.2}]),
 ...at('caves',[{kind:'mantis-shrimp',x:240,z:362},{kind:'sea-slug',x:224,z:348},{kind:'sea-urchin',x:256,z:326},{kind:'trumpetfish',x:273,z:314,up:1.6}]),
 ...at('canyon',[{kind:'dumbo',x:625,z:335,up:2.4},{kind:'oarfish',x:656,z:332,up:8},{kind:'grouper',x:604,z:333,up:2},{kind:'sea-urchin',x:642,z:327}]),
 ...at('trench',[{kind:'giant-squid',x:808,z:405,up:17,range:8},{kind:'dumbo',x:798,z:405,up:2.4},{kind:'dumbo',x:829,z:406,up:3},{kind:'oarfish',x:784,z:400,up:12},{kind:'oarfish',x:818,z:404,up:9}]),
 // weed that swims, and who eats weed
 ...at('kelp',[{kind:'sea-dragon',x:850,z:-228,up:1.6,by:'grass'},{kind:'sea-dragon',x:838,z:-239,up:1.6,by:'grass'},{kind:'sea-lion',x:858,z:-220,up:5,range:8},{kind:'sea-urchin',x:843,z:-227},{kind:'sea-urchin',x:812,z:-250},{kind:'boxfish',x:831,z:-247,up:1.2},{kind:'hermit-crab',x:864,z:-240},{kind:'trumpetfish',x:817,z:-242,up:1.6}]),
 ...at('dunes',[{kind:'sawfish',x:556,z:430,up:.8,range:9},{kind:'hermit-crab',x:552,z:443},{kind:'hermit-crab',x:567,z:422},{kind:'flying-fish',x:556,z:444,down:1.2,range:12},{kind:'giant-clam',x:546,z:419}]),
 ...at('quiet',[{kind:'dumbo',x:906,z:84,up:2.6},{kind:'dumbo',x:904,z:110,up:2.4},{kind:'oarfish',x:905,z:95,up:10,range:2.4},{kind:'sea-slug',x:901,z:66}]),
 ...at('cup',[{kind:'blue-tang',x:303,z:-269,up:1.6,range:3},{kind:'giant-clam',x:319,z:-296},{kind:'hermit-crab',x:303,z:-300},{kind:'sea-urchin',x:296,z:-288},{kind:'sea-lion',x:324,z:-312,up:5,range:8}]),
 ...at('grotto',[{kind:'mantis-shrimp',x:525,z:-303},{kind:'trumpetfish',x:502,z:-289,up:1.6},{kind:'sea-slug',x:509,z:-304},{kind:'boxfish',x:527,z:-276,up:1.1},{kind:'grouper',x:534,z:-307,up:1.8}]),
 // the seagrass: who grazes here all day
 ...at('meadow',[{kind:'manatee',x:765,z:-70,range:6},{kind:'manatee',x:747,z:-62,range:5},{kind:'sea-dragon',x:751,z:-66,up:1.3,by:'grass'},{kind:'sea-urchin',x:769,z:-62},{kind:'hermit-crab',x:744,z:-76},{kind:'giant-clam',x:777,z:-66}]),
 ...at('arch',[{kind:'blue-tang',x:834,z:-18,up:1.8,range:3},{kind:'trumpetfish',x:845,z:-11,up:1.6},{kind:'sea-lion',x:858,z:8,up:7,range:8},{kind:'giant-clam',x:837,z:-5},{kind:'sea-urchin',x:824,z:-7}]),
 ...at('pool',[{kind:'boxfish',x:824,z:189,up:1.2},{kind:'blue-tang',x:820,z:206,up:1.7,range:3},{kind:'hermit-crab',x:832,z:203},{kind:'giant-clam',x:838,z:217},{kind:'sea-slug',x:853,z:197}]),
 ...at('eels',[{kind:'flying-fish',x:386,z:448,down:1.2,range:13},{kind:'sea-slug',x:391,z:428},{kind:'hermit-crab',x:369,z:441}]),
 ...at('nursery',[{kind:'manatee',x:-46,z:344,range:6},{kind:'sea-dragon',x:-55,z:346,up:1.4,by:'grass'},{kind:'boxfish',x:-29,z:350,up:1.2}]),
 ...at('waves',[{kind:'sea-lion',x:189,z:-298,up:5,range:8},{kind:'flying-fish',x:204,z:-334,down:1.2,range:13},{kind:'mantis-shrimp',x:176,z:-284},{kind:'sea-urchin',x:190,z:-315}]),
 // the eight habitats (habitats.ts)
 ...at('roots',inWood([{kind:'manatee',x:-17,z:176,range:5},{kind:'manatee',x:-3,z:160,range:4,big:.85},{kind:'hermit-crab',x:-12,z:165},{kind:'sea-urchin',x:-21,z:161},{kind:'sawfish',x:-31,z:164,up:.8,range:5,big:.8},{kind:'trumpetfish',x:2,z:179,up:1.5},{kind:'sea-slug',x:-6,z:190}])),
 ...at('wall',[{kind:'orca',x:-580,z:34,down:11,range:16},{kind:'tuna',x:-540,z:-34,down:8,range:12},{kind:'tiger-shark',x:-548,z:72,down:21,range:13},{kind:'grouper',x:-468,z:31,up:2,by:'rock'},{kind:'grouper',x:-454,z:2,up:1.8},{kind:'blue-tang',x:-457,z:17,up:1.7,range:3},{kind:'trumpetfish',x:-447,z:12,up:1.6},{kind:'mantis-shrimp',x:-492,z:38},{kind:'oarfish',x:-526,z:27,up:10},{kind:'giant-squid',x:-562,z:32,up:12,range:8},{kind:'sea-urchin',x:-487,z:28}]),
 ...at('flats',[{kind:'giant-clam',x:-541,z:-445},{kind:'giant-clam',x:-520,z:-464},{kind:'giant-clam',x:-553,z:-433},{kind:'sawfish',x:-524,z:-434,up:.8,range:8},{kind:'hermit-crab',x:-526,z:-449},{kind:'hermit-crab',x:-543,z:-462},{kind:'sea-urchin',x:-536,z:-471},{kind:'sea-urchin',x:-505,z:-452},{kind:'sea-slug',x:-559,z:-447},{kind:'sea-lion',x:-577,z:-462,up:3,range:8},{kind:'flying-fish',x:-530,z:-492,down:1.2,range:13},{kind:'mantis-shrimp',x:-517,z:-439}]),
 ...at('rocks',[{kind:'sea-lion',x:-190,z:-420,up:11,range:8,n:2},{kind:'grouper',x:-168,z:-409,up:2,by:'rock'},{kind:'grouper',x:-210,z:-424,up:2,by:'rock'},{kind:'mantis-shrimp',x:-180,z:-417},{kind:'mantis-shrimp',x:-198,z:-394},{kind:'sea-slug',x:-182,z:-439},{kind:'sea-urchin',x:-202,z:-418},{kind:'sea-urchin',x:-170,z:-447},{kind:'hermit-crab',x:-196,z:-441},{kind:'trumpetfish',x:-179,z:-396,up:1.6}]),
 // the open blue: the fast and the great
 ...at('blue',[{kind:'orca',x:672,z:-448,down:13,range:17},{kind:'tuna',x:700,z:-446,down:8,range:13},{kind:'tuna',x:661,z:-461,down:17,range:12},{kind:'flying-fish',x:686,z:-438,down:1.2,range:13},{kind:'flying-fish',x:708,z:-468,down:1.2,range:13},{kind:'tiger-shark',x:656,z:-446,down:25,range:14},{kind:'giant-squid',x:642,z:-434,up:10,range:8},{kind:'oarfish',x:664,z:-460,up:13}]),
 // who is there at night only: slugs like lanterns, ears in the dark
 ...at('night',[{kind:'sea-slug',x:178,z:608},{kind:'sea-slug',x:194,z:600},{kind:'dumbo',x:180,z:592,up:2.6},{kind:'dumbo',x:196,z:622,up:2.6},{kind:'oarfish',x:169,z:606,up:9},{kind:'mantis-shrimp',x:174,z:601},{kind:'sea-urchin',x:201,z:588},{kind:'hermit-crab',x:178,z:618}]),
 ...at('vents',[{kind:'giant-squid',x:962,z:604,up:15,range:8},{kind:'dumbo',x:931,z:567,up:2.6},{kind:'dumbo',x:957,z:569,up:3},{kind:'oarfish',x:929,z:577,up:10},{kind:'hermit-crab',x:950,z:597},{kind:'sea-urchin',x:939,z:577},{kind:'mantis-shrimp',x:957,z:609}]),
 // the cleaning station: a grouper waits its turn with its mouth open
 ...at('station',[{kind:'grouper',x:1130,z:20,up:2.2,by:'rock'},{kind:'grouper',x:1143,z:38,up:2,by:'rock'},{kind:'blue-tang',x:1135,z:33,up:2.6,range:3.4},{kind:'blue-tang',x:1123,z:28,up:1.8,range:3},{kind:'tuna',x:1168,z:14,down:9,range:12},{kind:'giant-clam',x:1128,z:44},{kind:'sea-lion',x:1149,z:36,up:4.4,range:8},{kind:'trumpetfish',x:1141,z:19,up:1.6},{kind:'mantis-shrimp',x:1119,z:34},{kind:'sea-slug',x:1127,z:21},{kind:'boxfish',x:1137,z:23,up:1.4}]),
 ...at('mounts',[{kind:'tuna',x:-121,z:319,down:5,range:10},{kind:'sea-lion',x:-318,z:330,up:3.4,range:8},{kind:'blue-tang',x:-323,z:321,up:1.8,range:3},{kind:'grouper',x:-543,z:422,up:1.8},{kind:'sawfish',x:-551,z:411,up:.8,range:8},{kind:'flying-fish',x:-458,z:260,down:1.2,range:13},{kind:'sea-slug',x:-463,z:255},{kind:'sea-dragon',x:-319,z:341,up:1.4,by:'grass'}]),
 // the blue hole is thirty metres deep and nothing moves in it
 ...at('holes',[{kind:'giant-squid',x:962,z:-262,up:9,range:5},{kind:'dumbo',x:955,z:-269,up:2.4},{kind:'oarfish',x:967,z:-254,up:14},{kind:'sea-slug',x:934,z:-158},{kind:'mantis-shrimp',x:1010,z:-122}]),
 // the ways between
 ...at('ways',[{kind:'hermit-crab',x:396,z:276},{kind:'boxfish',x:404,z:318,up:1.3},{kind:'sea-lion',x:500,z:396,up:6,range:8},{kind:'tuna',x:716,z:366,down:7,range:12},{kind:'grouper',x:410,z:338,up:1.8,by:'rock'}]),
 ...Array.from({length:BESIDE.length/4},(_,n):CastEntry=>({...BESIDE_KINDS[BESIDE[n*4+3]],id:'beside~'+n,x:BESIDE[n*4],z:BESIDE[n*4+1],down:BESIDE[n*4+2]})),
];
/** Off every beach and beside every stone before it one more (a letter each, drawn by the script like the maps; a capital = on the other side): small and friendly ones, now and then somebody who likes to play or to graze. */
const SHORE_KINDS:Readonly<Record<string,Omit<One,'x'|'z'>>>={h:{kind:'hermit-crab'},q:{kind:'mantis-shrimp'},s:{kind:'sea-slug'},c:{kind:'giant-clam'},u:{kind:'sea-urchin'},b:{kind:'boxfish',up:1.1},t:{kind:'trumpetfish',up:1.5},a:{kind:'blue-tang',up:1.4,range:2.6},l:{kind:'sea-lion',up:2,range:6},m:{kind:'manatee',range:4},g:{kind:'grouper',up:1.8},d:{kind:'sea-dragon',up:1.4,by:'grass'}};
const COAST=[...BEACHES,...OFFING],B=BEACHES.length/2;
export const shoreHome=(n:number,other:boolean)=>({x:COAST[n*2]+(other===(n%2===0)?-9:9),z:COAST[n*2+1]+(n%3-1)*2});
const ROW='MLbadSCmBAlmdmsdGLcGlqclTqhsbuhbAlcMGmDQglbLtmQlsDDLLCGqhCg.MbuGMLLltlADcmdmQALTucHTuBSlBcdDlaLgtcAaBlsAllSClHLdgCqtBlqLgCumDCdLAghBg';
export const SHORE_THIRD:readonly CastEntry[]=[...ROW].flatMap((c,n):CastEntry[]=>{const small=c.toLowerCase(),e=SHORE_KINDS[small];return e?[{...e,...shoreHome(n,c!==small),id:(n<B?'beach'+n:'offing'+(n-B))+'~'}]:[];});
/** The open sea: the same squares as castMore.ts MAP. */
export const MAP_THIRD={i:-15,j:-10,
 /** o orca, m manatee, l sea lion, f flying fish, t tuna, g grouper, b blue tang, k tiger shark, w sawfish, q giant squid, r oarfish, d sea dragon. */open:['....................................',
  '.Oq.KmdlkQD..w.owrtlKdBQ.OloqRwGf.q.',
  '.R.FGb.gd...f.gldK.B.W.RL..l.flqrl.W',
  'GqtQ.d.b.kR.bdf...LgdFlFgrlqgmq..bg.',
  '...g..F.dwtfkTwlbwtk.wkWFwdkWtflFq..',
  '.LfbwtLtbf.MFMBgMmbgm.d.ddFdBF.drO.r',
  '.WDmdrkR.dDd.........fw...mL.wmgfm..',
  '..glFoqm...........MwMd....dfmdblWf.',
  '..q.gRfW............fGm....bGWl.rq..',
  'q.mlbk.r...........GDfgfGfW.tf.mo...',
  '..gDf..............f..wmd..LD.kdk...',
  '.ROlrt.f...........w.bf.....f.bForf.',
  '....qorB..W.m......mWf......wLDgqTg.',
  '..brtkDgwdBbfD.d...gD.bM......tbrfL.',
  'Q.qfRQ.LTwFTfbwdbWf....fbDMbWWgMLdlr',
  '..KLt.o.gfOBlg...l.fB.Md..dlflKFgm..',
  '.RtqOM.or.grkbwFmfd.l.d.Tl....Qowrg.',
  '.gL.rftqKqTw.f..lDbgm.t.DbdklfrTkf..',
  '.fqo.Kr.bg.dOmgBfw.LdgrOkqtqgwklbd..',
  '...rblmDmfKRqTordk.fOblmgrwm.o..fl.R',
  '.qO..TGfgl...Fl.gBdt..FD.l...lkFGtQ.',
  '...l.r......R......G.L...r........w.'] as readonly string[],
 /** h hermit crab, m mantis shrimp, s sea slug, c giant clam, u sea urchin, b boxfish, t trumpetfish, d dumbo. */low:['....................................',
  '..hBdm.dhutudMDDu.uHtBdhmddhm.dmHBd.',
  '.u.tU.tbDsMbHhBtmhBdmUcmuh.uMu..uMh.',
  '.hSMcbTshdB..usbcsmsutb.DdddH..SBds.',
  '.DbDhbU.mctshm.su..tsmhcsb.bscMhCMdH',
  '.Sm.sU.TuhuMTstmcHbM.B.hCthsmt.tubu.',
  '.ubchd.H..........C.ShU...bHcmCbdCs.',
  '.mDtbddm..........shcUt.....St..HTH.',
  '.huhsbuT...........usbsm...Tmbc.cMu.',
  '.bctMHD............mTTS.sMt.hMtUudh.',
  '..S.B..............sBuB....hBdch....',
  '.Md.tsDhs..........hUhu.....tU.b.d..',
  '.uDHmbhs....s.c....tbTb.....m.UThSU.',
  '.SBtttumBsHmuthm...shSM......dm.sdm.',
  '.hDu.bm.d.T.HdCubuMc..u.cbhsMtScbt.S',
  '.m..dd.Bdub..hTmsTch..MmSsD.Ubmu.C..',
  '.d.U.cUdThMC.ucubtcbt..UtcU..htshb.h',
  '.h.hD.d.UsTUB.stu..mcMuSub..B.bdmdm.',
  'm..t..S.t.Db.cMBc.Tsu.DBdmD.dS.Scu..',
  '.u.Mb.hbC.Sd..hD.bTH.tHTudhCdM.b..sD',
  '.h.ds....DHBmUD.DCumbm....s.B.us.dhB',
  '.U..u...........b.B..D.......D.T....'] as readonly string[]};
export {SHORE_KINDS};
export const OPEN_THIRD:Readonly<Record<string,One>>={o:{kind:'orca',x:0,z:0,down:11,range:16},m:{kind:'manatee',x:0,z:0,range:5},l:{kind:'sea-lion',x:0,z:0,up:4,range:8},f:{kind:'flying-fish',x:0,z:0,down:1.2,range:13},t:{kind:'tuna',x:0,z:0,down:5,range:12},g:{kind:'grouper',x:0,z:0,up:1.8,by:'rock'},b:{kind:'blue-tang',x:0,z:0,up:1.7,range:3.2},k:{kind:'tiger-shark',x:0,z:0,down:8,range:13},w:{kind:'sawfish',x:0,z:0,up:.8,range:8},q:{kind:'giant-squid',x:0,z:0,up:12,range:9},r:{kind:'oarfish',x:0,z:0,up:8},d:{kind:'sea-dragon',x:0,z:0,up:1.5,by:'grass'}};
export const LOW_THIRD:Readonly<Record<string,One>>={h:{kind:'hermit-crab',x:0,z:0},m:{kind:'mantis-shrimp',x:0,z:0},s:{kind:'sea-slug',x:0,z:0},c:{kind:'giant-clam',x:0,z:0},u:{kind:'sea-urchin',x:0,z:0},b:{kind:'boxfish',x:0,z:0,up:1.2},t:{kind:'trumpetfish',x:0,z:0,up:1.6},d:{kind:'dumbo',x:0,z:0,up:2.6}};
const hash=(i:number,j:number,s:number)=>{const v=Math.sin(i*127.1+j*311.7+s*74.7)*43758.5453;return v-Math.floor(v);};
/** Where in its square the swimmer (0) or the one near the floor (1) has its home; `other` = one of three more spots, for squares whose first one is land, a slope or somebody else's. */
export const homeThird=(i:number,j:number,low:0|1,other=0)=>({x:(i+.10+.80*hash(i,j,51+low*2+other*10))*62,z:(j+.10+.80*hash(i,j,52+low*2+other*10))*62});
export function wildThird(i:number,j:number):CastEntry[]{const out:CastEntry[]=[];for(const low of [0,1] as const){const c=(low?MAP_THIRD.low:MAP_THIRD.open)[j-MAP_THIRD.j]?.[i-MAP_THIRD.i];if(!c||c==='.')continue;const small=c.toLowerCase(),e=(low?LOW_THIRD:OPEN_THIRD)[small];if(e)out.push({...e,...homeThird(i,j,low,c===small?0:1),id:'t'+i+'_'+j+(low?'l':'')});}return out;}
