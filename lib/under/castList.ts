/**
 * Who lives where in the big sea. Pure data in ISLAND metres (x east, z south; no three.js), read by cast.ts and the tests. Every place has a cast of its own; between the places
 * the open floor is shared out in squares and every square gets something of its own too (wild), so there is always the next animal to swim to.
 * `up` = metres over the floor. Animals that lie or stand on the floor need none.
 */
import {hasPiece} from './seaPieces';
import {PIECE,PIECE_X0,PIECE_Z0,SEA_EDGE} from './seaRegions';
import {BIG_PLACES} from './seaPlaces';
import {REEFS} from './seaFinds';
import {ORIGIN} from './stretch';
import {BEACHES,OFFING} from './beachCast';
import {MORE,SHORE_MORE,wildMore,type MoreKind} from './castMore';
export type CastKind='turtle'|'dolphin'|'octopus'|'jelly'|'eagle'|'stingray'|'seahorse'|'moray'|'crab'|'angel'|'parrot'|'clown'|'lantern'|'eel'|MoreKind;
export type CastEntry={id:string;kind:CastKind;x:number;z:number;up?:number;/** Metres under the surface instead: it keeps to the upper water, however deep the floor lies. */down?:number;/** How many, how far they roam (m), how big (times usual). */n?:number;range?:number;big?:number;yaw?:number;/** Its home is the nearest of these. */by?:'anemone'|'rock'|'grass';/** Jellies: over how wide a place, how high. */wide?:number;tall?:number;/** A moray that looks out of the wood or stone that is there. */den?:false};
/** Garden eels out on the bare sand; the nearest ones lie on the ways from the first reef to the big places. */
const PLAIN_LIFE:readonly Omit<CastEntry,'id'>[]=[[386,444],[513,352],[268,394],[87,372],[488,-20],[-51,451],[314,-356],[418,-356]].map(([x,z]):Omit<CastEntry,'id'>=>({kind:'eel',x,z})).concat([{kind:'eagle',x:398,z:452,up:3,range:14,n:3},{kind:'turtle',x:-46,z:348,up:2.4,range:10,by:'grass'},{kind:'eagle',x:180,z:-306,up:3.5,range:14,n:2}]);
const at=(place:string,l:readonly (Omit<CastEntry,'id'>)[]):CastEntry[]=>l.map((e,i)=>({...e,id:place+'-'+i}));
export const CAST:readonly CastEntry[]=[
 ...at('reef',[{kind:'turtle',x:353,z:234,up:3,range:8},{kind:'clown',x:342,z:227,by:'anemone'},{kind:'clown',x:358,z:214,by:'anemone'},{kind:'angel',x:357,z:229,up:1.5,range:4},{kind:'parrot',x:340,z:213,up:1.6,range:6},{kind:'crab',x:355,z:244},{kind:'octopus',x:337,z:250},{kind:'stingray',x:362,z:262},{kind:'seahorse',x:391,z:233}]),
 ...at('stern',[{kind:'moray',x:329,z:275.4,yaw:3.2},{kind:'eagle',x:330,z:281,up:9,range:14},{kind:'crab',x:339,z:285},{kind:'angel',x:326,z:284,up:5,range:6},{kind:'jelly',x:298,z:287,up:5,n:11,wide:12,tall:8},{kind:'lantern',x:292,z:286,up:4,range:5},{kind:'jelly',x:330,z:270,up:9,n:5,wide:16,tall:4,big:1.3}]),
 ...at('ground',[{kind:'eagle',x:446,z:372,up:8,range:18},{kind:'stingray',x:438,z:383},{kind:'crab',x:455,z:356},{kind:'angel',x:455,z:391,up:3.4,range:6},{kind:'octopus',x:431,z:352},{kind:'turtle',x:470,z:352,up:5,range:10}]),
 ...at('caves',[{kind:'lantern',x:231,z:353,up:3,range:4},{kind:'jelly',x:232,z:353,up:4.6,n:7,wide:9,tall:3,big:.8},{kind:'moray',x:244.6,z:341.4,yaw:-2.2},{kind:'octopus',x:262,z:319},{kind:'crab',x:221,z:357},{kind:'lantern',x:246,z:373,up:2.4,range:2.4},{kind:'angel',x:270,z:308,up:4,range:6},{kind:'seahorse',x:229,z:349}]),
 ...at('canyon',[{kind:'moray',x:583,z:327,yaw:.4},{kind:'octopus',x:612,z:331},{kind:'jelly',x:636,z:334,up:12,n:7,wide:26,tall:8,big:1.4},{kind:'parrot',x:660,z:338,up:9,range:9},{kind:'crab',x:648,z:333},{kind:'lantern',x:694,z:331,up:4,range:7},{kind:'eagle',x:618,z:334,up:14,range:16}]),
 ...at('trench',[{kind:'lantern',x:792,z:402,up:4,range:8},{kind:'lantern',x:836,z:412,up:4,range:7},{kind:'jelly',x:808,z:405,up:9,n:12,wide:34,tall:14,big:1.6},{kind:'octopus',x:815,z:396},{kind:'moray',x:831,z:397,yaw:.6},{kind:'crab',x:822,z:411},{kind:'jelly',x:772,z:398,up:12,n:6,wide:16,tall:8,big:1.1}]),
 ...at('kelp',[{kind:'seahorse',x:855,z:-224,n:4},{kind:'seahorse',x:846,z:-236},{kind:'turtle',x:852,z:-232,up:5,range:9},{kind:'angel',x:861,z:-232,up:3,range:5},{kind:'crab',x:857,z:-231},{kind:'moray',x:822,z:-261,yaw:.9},{kind:'octopus',x:806,z:-258},{kind:'parrot',x:826,z:-238,up:5,range:8},{kind:'angel',x:812,z:-262,up:1.3,range:5},{kind:'crab',x:818,z:-255},{kind:'clown',x:806,z:-250,by:'anemone'}]),
 ...at('dunes',[{kind:'eagle',x:556,z:434,up:5,range:15,n:3},{kind:'stingray',x:548,z:424},{kind:'stingray',x:574,z:438},{kind:'crab',x:560,z:436},{kind:'crab',x:540,z:444},{kind:'dolphin',x:590,z:420,up:6,range:18},{kind:'octopus',x:549,z:430},{kind:'angel',x:558,z:424,up:3,range:6}]),
 ...at('quiet',[{kind:'jelly',x:907,z:78,up:12,n:10,wide:26,tall:12,big:1.3},{kind:'lantern',x:905,z:58,up:4,range:7},{kind:'octopus',x:902,z:92},{kind:'parrot',x:914,z:112,up:8,range:7},{kind:'seahorse',x:909,z:104},{kind:'crab',x:905,z:74},{kind:'turtle',x:896,z:120,up:7,range:10}]),
 ...at('cup',[{kind:'moray',x:309,z:-296.4,yaw:.2},{kind:'clown',x:304,z:-282,by:'anemone'},{kind:'parrot',x:314,z:-286,up:1.8,range:6},{kind:'turtle',x:309,z:-279,up:2.4,range:8},{kind:'crab',x:299,z:-293},{kind:'angel',x:300,z:-298,up:2,range:4}]),
 ...at('grotto',[{kind:'octopus',x:512,z:-290,big:1.3,by:'rock'},{kind:'clown',x:506,z:-297,by:'anemone'},{kind:'clown',x:519,z:-286,by:'anemone'},{kind:'angel',x:515,z:-297,up:1.8,range:5},{kind:'crab',x:505,z:-284},{kind:'seahorse',x:520,z:-294},{kind:'turtle',x:530,z:-270,up:1.8,range:9}]),
 ...at('meadow',[{kind:'eagle',x:759,z:-62,up:1.9,range:11,n:5,big:1.25},{kind:'stingray',x:755,z:-58,big:1.5},{kind:'stingray',x:770,z:-74},{kind:'turtle',x:765,z:-60,up:2.4,range:8,by:'grass'},{kind:'crab',x:758,z:-73},{kind:'clown',x:752,z:-70,by:'anemone'},{kind:'parrot',x:774,z:-60,up:1.8,range:6}]),
 ...at('arch',[{kind:'seahorse',x:830,z:-6},{kind:'clown',x:840,z:-16,by:'anemone'},{kind:'angel',x:835,z:-13,up:2.6,range:4},{kind:'dolphin',x:852,z:16,up:5,range:16},{kind:'crab',x:828,z:-14},{kind:'octopus',x:842,z:-4,by:'rock'},{kind:'jelly',x:832,z:-9,up:1.4,n:4,wide:6,tall:1.2,big:.9}]),
 ...at('pool',[{kind:'turtle',x:842,z:202,up:2.6,range:7,n:3},{kind:'parrot',x:836,z:210,up:1.8,range:6},{kind:'clown',x:848,z:196,by:'anemone'},{kind:'angel',x:850,z:208,up:1.8,range:4},{kind:'crab',x:838,z:194},{kind:'stingray',x:858,z:214},{kind:'dolphin',x:826,z:236,up:3,range:16}]),
 // the open plains: fields of garden eels, a turtle or some rays that cross
 ...at('plain',PLAIN_LIFE),
 // the ways between
 ...at('way',[{kind:'dolphin',x:398,z:304,up:7,range:17},{kind:'turtle',x:398,z:262,up:4,range:10},{kind:'eagle',x:505,z:408,up:6,range:14},{kind:'dolphin',x:724,z:360,up:10,range:18},{kind:'turtle',x:596,z:376,up:6,range:10},{kind:'octopus',x:408,z:330,by:'rock'}]),
];
/** Off every beach: somebody to swim with and somebody on the floor, never the same pair twice in a row. */
export const SHORE:readonly CastEntry[]=Array.from({length:BEACHES.length/2},(_,n)=>{const x=BEACHES[n*2],z=BEACHES[n*2+1],id='beach'+n,SWIM_:readonly Omit<CastEntry,'id'|'x'|'z'>[]=[{kind:'turtle',up:1.8,range:5},{kind:'eagle',up:1.9,range:7,n:2},{kind:'turtle',up:2,range:6,n:2}];return[{...SWIM_[n%3],id,x,z},{id:id+'l',kind:(['crab','stingray','octopus','stingray'] as const)[n%4],x:x+7-(n%3)*7,z:z+(n%2?6:-6)}];}).flat().concat(Array.from({length:OFFING.length/2},(_,n)=>({id:'offing'+n,x:OFFING[n*2],z:OFFING[n*2+1],...([{kind:'parrot',up:2.2,range:7},{kind:'eagle',up:3,range:11,n:3},{kind:'angel',up:2,range:5},{kind:'turtle',up:3,range:8}] as const)[n%4]})));
const hash=(i:number,j:number,s:number)=>{const v=Math.sin(i*127.1+j*311.7+s*74.7)*43758.5453;return v-Math.floor(v);};
/** Open sea: squares of 62 m, one or two animals in each, far from every named place. */
const CELL=62,HOMES=[...BIG_PLACES.map(p=>({x:p.x,z:p.z,r:p.r+16})),...REEFS.map(p=>({x:p.x+ORIGIN.x,z:p.z+ORIGIN.z,r:p.r+18})),{x:349,z:222,r:44},{x:326,z:287,r:44}];
/** Worked out once a square: asked for several times a second, it was a fifth of all the rubbish made while you swim. */const squares=new Map<number,readonly CastEntry[]>();
export function wild(i:number,j:number):readonly CastEntry[]{const k=(i+512)*1024+j+512;let l=squares.get(k);if(!l)squares.set(k,l=[...square(i,j),...wildMore(i,j)]);return l;}
function square(i:number,j:number):CastEntry[]{const x=(i+.2+.6*hash(i,j,1))*CELL,z=(j+.2+.6*hash(i,j,2))*CELL;if(Math.abs(x-SEA_EDGE.x)>SEA_EDGE.rx-6||Math.abs(z-SEA_EDGE.z)>SEA_EDGE.rz-6||!hasPiece(Math.floor((x-PIECE_X0)/PIECE),Math.floor((z-PIECE_Z0)/PIECE))||HOMES.some(h=>Math.hypot(h.x-x,h.z-z)<h.r)||CAST.some(c=>Math.hypot(c.x-x,c.z-z)<34)||SHORE.some(c=>Math.hypot(c.x-x,c.z-z)<30))return [];
 const a=Math.floor(hash(i,j,3)*8),b=hash(i,j,4),id='w'+i+'_'+j,low=(k:CastKind,n=0):CastEntry=>({id:id+'l'+n,kind:k,x:x+(hash(i,j,5+n)-.5)*22,z:z+(hash(i,j,7+n)-.5)*22}),BIG:readonly CastEntry[]=[{id,kind:'turtle',x,z,up:5,range:11},{id,kind:'dolphin',x,z,up:7,range:18},{id,kind:'eagle',x,z,up:5,range:15},{id,kind:'angel',x,z,up:2.2,range:5},{id,kind:'parrot',x,z,up:2.4,range:8},{id,kind:'jelly',x,z,up:7,n:6,wide:18,tall:6,big:1.2},{id,kind:'eagle',x,z,up:7,range:13,n:3},{id,kind:'turtle',x,z,up:4,range:9,n:2}];
 return [BIG[a],low((['crab','stingray','octopus','crab','stingray'] as const)[Math.floor(b*5)]),...(b>.5?[low(b>.86?'eel':b>.70?'stingray':'crab',1)]:[])];}
/** Everybody who may be near an island point: the fixed cast and the squares round it. */
export function around(x:number,z:number,reach:number):CastEntry[]{const near=(c:CastEntry)=>Math.hypot(c.x-x,c.z-z)<reach,out:CastEntry[]=[];for(const l of [CAST,SHORE,MORE,SHORE_MORE])for(const c of l)if(near(c))out.push(c);for(let j=Math.floor((z-reach)/CELL);j<=Math.floor((z+reach)/CELL);j++)for(let i=Math.floor((x-reach)/CELL);i<=Math.floor((x+reach)/CELL);i++)for(const c of wild(i,j))if(Math.hypot(c.x-x,c.z-z)<reach)out.push(c);return out;}
