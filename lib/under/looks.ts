/**
 * What each place of the big sea looks like (owner, Dec 25 2026: "each area needs to have its own distinct view, but still blend into each other").
 * One idea a place, that fits in three words; out of it come the colour of its sand, the crust on its reefs and stones, what grows there and what the water does. Everything
 * between the places is the open sea: pale sand, all the colours. Two looks mix over 30 m and more, never along a line: a bed of corals belongs to the one or to the other,
 * by the dice (`lookAt`), the ground does so in shapes of 8 to 20 m (`dye`), the water softly (`moodAt`). Island metres; read by the bake and by the game; no three.js.
 */
import {DIVE_SPOTS} from '../town/water/diveSpots';
import {H,type KindId} from './kinds';
import {HABITATS} from './habitats';
import {BAY,bayAt} from './coveBay';
import {FIRST_PLACES,onPitch,PITCH,type Mood} from './seaPlaces';
import {NAMES,ORIGIN} from './stretch';
export type RGB=readonly [number,number,number];
export type Look={id:string;/** Its number: which patches are its own (never its place in a list: two pieces side by side see different lists). */no?:number;/** Three words. */idea:string;x:number;z:number;/** Wholly itself up to here (m); from here on it mixes. */r:number;
 /** Its sand, times the usual pale one: the tone, and the second tone that lies in it in wide shapes (they are what one sees from high up). */sand:RGB;far:RGB;/** The two crusts of its reefs and stones (light, linear). */a:RGB;b:RGB;
 /** How strong the ripples in the sand are, times the usual. */ripple:number;/** How much of the ground a low green lawn covers. */lawn:number;/** How thick its green lies on the ground, times `lawn` (which also says how many tufts grow and is in the baked files): under .8 the lanes of sand in it join up to stripes. */carpet?:number;/** How much the living crust shines by itself, at every hour. */alive:number;/** How much more than elsewhere the crests of its sand stand out from the troughs. */crest?:number;
 /** What grows: the first kind most of all; its colour, a sister of it, the odd one. */kinds:readonly [KindId,KindId,KindId];hues:readonly [number,number,number];/** The colour of its lamps (0 = none). */lamp:number;/** So many of its beds stay away. */bare:number;/** Every kind and every colour, as in the open sea. */all?:boolean;
 mood:Mood;shade?:Mood};
type Own=Omit<Look,'id'|'x'|'z'|'r'|'mood'|'shade'>&{mood?:Mood};
const of=(idea:string,sand:RGB,far:RGB,a:RGB,b:RGB,kinds:Look['kinds'],hues:Look['hues'],o:Partial<Own>={}):Own=>({idea,sand,far,a,b,kinds,hues,ripple:1,lawn:0,alive:0,lamp:0,bare:0,...o});
const OWN:Record<string,Own>={
 // the first bay
 'ball-crate':of('Crates, every colour',[1.03,1,.96],[.97,.92,.95],[.66,.17,.33],[.80,.34,.18],['lettuce','table','stag'],[H.pink,H.orange,H.violet],{all:true,mood:[1.05,1.02,.99]}),
 'kelp-steps':of('Red stairs, kelp',[1.03,.98,.94],[.86,.94,.90],[.72,.13,.21],[.80,.28,.20],['table','lettuce','fan'],[H.red,H.rose,H.orange],{ripple:.8,mood:[1.02,1.02,.95]}),
 'stern-bay':of('Wreck, white sand',[.97,1.01,1.05],[.86,.93,1.02],[.30,.26,.46],[.48,.30,.46],['anemone','stag','fan'],[H.cream,H.peach,H.rose],{ripple:1.7,bare:.35,mood:[.82,.95,1.10]}),
 'glow-corner':of('Violet cups, lamps',[.80,.84,1.08],[.74,.76,1.05],[.22,.16,.54],[.44,.20,.62],['lettuce','glow','fan'],[H.violet,H.lilac,H.pink],{lamp:H.glow,alive:.5,ripple:.6,mood:[.70,.80,1.16]}),
 // the reefs of the island's list
 'captains-cup':of('Galleon, crimson fans',[1.06,.99,.92],[.98,.88,.86],[.70,.10,.17],[.80,.28,.16],['fan','anemone','table'],[H.red,H.rose,H.orange],{mood:[1.12,.99,.95]}),
 'pauls-grotto':of('Pink branch thickets',[1.04,.98,1],[.98,.89,.98],[.78,.24,.48],[.56,.30,.66],['stag','stag','anemone'],[H.pink,H.lilac,H.peach],{mood:[1.12,.93,1.04]}),
 'kelp-trawler':of('Trawler in kelp',[.99,1,.92],[.80,.93,.85],[.80,.36,.16],[.72,.24,.24],['tubes','stag','brain'],[H.orange,H.gold,H.peach],{lawn:.35,mood:[.84,1.07,.86]}),
 'ray-meadow':of('Wide pale plain',[1.10,1.08,1.05],[1,1.02,1.06],[.72,.56,.50],[.66,.48,.52],['buds','brain','anemone'],[H.cream,H.bone,H.peach],{ripple:.5,bare:.75,mood:[1.14,1.10,1.06]}),
 'moon-arch':of('Violet arch, moons',[.98,.97,1.06],[.86,.84,1.04],[.40,.26,.68],[.58,.40,.74],['brain','lettuce','anemone'],[H.cream,H.lilac,H.violet],{mood:[.96,.90,1.16]}),
 'turtle-pool':of('Green turtle lawn',[1.04,1.03,.96],[.94,1.02,.95],[.62,.30,.34],[.70,.44,.38],['brain','anemone','buds'],[H.pink,H.peach,H.cream],{lawn:.95,bare:.55,ripple:.6,mood:[.94,1.12,.96]}),
 // the big places
 'old-ground':of('Drowned football pitch',[1.02,1.01,.98],[.84,.94,.90],[.40,.26,.46],[.66,.28,.30],['tubes','stag','fan'],[H.rose,H.violet,H.orange]),
 'lantern-caves':of('Golden lamps, blue halls',[.62,.78,1.10],[.56,.68,1.05],[.14,.20,.56],[.30,.20,.62],['glow','anemone','tubes'],[H.violet,H.lilac,H.pink],{lamp:H.gold,alive:.35,ripple:.5}),
 'long-canyon':of('Four stone bridges',[.92,.94,1.02],[.78,.81,.96],[.24,.20,.42],[.58,.15,.27],['table','tubes','fan'],[H.orange,H.red,H.rose],{ripple:.8}),
 trench:of('Black blue, lamps',[.40,.50,.84],[.31,.40,.74],[.08,.09,.27],[.17,.11,.38],['glow','tubes','fan'],[H.violet,H.lilac,H.sky],{lamp:H.glow,alive:.8,ripple:.6,bare:.4}),
 'kelp-forest':of('Tall green curtains',[.74,.88,.80],[.55,.78,.69],[.46,.23,.29],[.62,.24,.32],['anemone','brain','fan'],[H.rose,H.peach,H.pink],{lawn:.5,carpet:2,bare:.2}),
 dunes:of('Golden sand waves',/* light gold; its water is blue (seaPlaces.ts) */[1.60,.98,.74],[1.48,.80,.655],[.80,.40,.20],[.74,.28,.22],['fan','anemone','tubes'],[H.orange,H.peach,H.rose],{ripple:2.4,bare:.9,crest:2}),
 'quiet-canyon':of('High lilac walls',[.96,.97,1.06],[.82,.84,1.02],[.52,.42,.76],[.62,.50,.82],['fan','stag','fan'],[H.lilac,H.lilac,H.cream],{ripple:.4}),
 // the plains with a name
 'eel-garden':of('Eels, rose sand',[1.10,.88,.88],[1.01,.79,.84],[.78,.34,.38],[.80,.44,.34],['buds','anemone','brain'],[H.peach,H.rose,H.pink],{ripple:.2,bare:.8,mood:[1.10,.97,1]}),
 nursery:of('Sea grass hill',[1,1,.95],[.80,.94,.86],[.62,.30,.34],[.42,.30,.52],['stag','buds','brain'],[H.lilac,H.peach,H.pink],{lawn:.62,carpet:1.6,bare:.5,mood:[.93,1.08,.94]}),
 'sand-waves':of('White rippled waves',[1.14,1.13,1.12],[.96,1.02,1.08],[.62,.50,.62],[.50,.42,.62],['fan','buds','brain'],[H.cream,H.bone,H.lilac],{ripple:3,bare:1,crest:2.2,mood:[1.02,1.08,1.10]}),
 // the habitats (habitats.ts)
 'mangrove-roots':of('Sunken roots, sponges',[1.05,.95,.86],[.84,.93,.80],[.62,.30,.10],[.40,.20,.24],['tubes','anemone','buds'],[H.gold,H.peach,H.lemon],{lawn:.7,carpet:1.43,bare:.45,ripple:.5}),
 'drop-off':of('Fans on walls',[.90,.94,1.05],[.72,.80,1.02],[.36,.16,.52],[.74,.24,.36],['fan','table','tubes'],[H.gold,H.violet,H.rose],{ripple:.7}),
 'starfish-flats':of('White bars, pools',[1.24,1.19,1.13],[1.04,1.12,1.18],[.80,.46,.40],[.50,.54,.78],['buds','anemone','brain'],[H.rose,H.peach,H.cream],{ripple:1.9,bare:.9,crest:1.7}),
 'lobster-rocks':of('Boulders, crimson crust',[.98,.92,.95],[.82,.80,.90],[.52,.10,.16],[.30,.22,.42],['anemone','tubes','table'],[H.red,H.orange,H.rose],{bare:.45,ripple:.9}),
 'open-blue':of('Only blue water',[.62,.80,1.12],[.52,.70,1.06],[.16,.22,.52],[.22,.32,.62],['fan','buds','tubes'],[H.sky,H.lilac,H.teal],{bare:.95,ripple:1.2}),
 'night-garden':of('Rows of lamps',[.46,.48,.92],[.36,.34,.82],[.34,.10,.50],[.10,.26,.54],['glow','lettuce','anemone'],[H.pink,H.teal,H.violet],{lamp:H.glowViolet,alive:.9,ripple:.4,bare:.3}),
 'deep-vents':of('Black chimneys, embers',[.60,.50,.54],[.52,.43,.52],[.66,.20,.06],[.17,.12,.22],['tubes','anemone','fan'],[H.red,H.cream,H.orange],{alive:.45,bare:.82,ripple:.4}),
 // ?cove=1: the south cove, in the colours it has from above
 'south-cove':of('Coral bay, palms',[1.10,1.11,1.05],[1.03,1.07,1.06],[.74,.28,.46],[.50,.34,.68],['table','stag','brain'],[H.violet,H.pink,H.orange],{all:true,ripple:2.1,crest:1.8,bare:.5,mood:[.99,1.06,1.04]}),
 'cleaning-station':of('Round heads, queue',[1.02,1.02,1.04],[.90,.96,1.05],[.56,.32,.64],[.26,.48,.60],['brain','table','anemone'],[H.sky,H.lilac,H.peach],{}),
};
const at=(id:string,x:number,z:number,r:number,own=id,mood?:Mood,shade?:Mood):Look=>({...OWN[own],id,x,z,r,mood:mood??OWN[own].mood??[1,1,1],shade});
/** The three plains stand here by number (seaFinds.ts reads the plains' own words; tests/under-looks.cjs holds the two together). What is new comes last: the number picks the patches, and the places that were there keep theirs. */
export const LOOKS:readonly Look[]=[...NAMES.filter(n=>n.id!=='reef').map(n=>at(n.id==='glow'?'glow-corner':n.id==='stern'?'stern-bay':'kelp-steps',n.x+ORIGIN.x,n.z+ORIGIN.z,n.r)),...DIVE_SPOTS.map(s=>at(s.id,s.x,s.z,24)),...FIRST_PLACES.map(p=>at(p.id,p.x,p.z,p.r,p.id,p.mood,p.shade)),at('eel-garden',386,444,22),at('nursery',-46,348,30),at('sand-waves',186,-300,30),...HABITATS.map(p=>at(p.id,p.x,p.z,p.r,p.id,p.mood,p.shade)),...(BAY?[at('south-cove',-32,168,66)]:[])].map((l,no)=>({...l,no}));

const hash=(i:number,j:number,s:number)=>{let h=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(s,2246822519);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
const sm=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** A soft field, 0 to 1. */
const soft=(x:number,z:number,size:number,s:number)=>{const u=x/size,v=z/size,i=Math.floor(u),j=Math.floor(v),p=u-i,q=v-j,a=p*p*(3-2*p),b=q*q*(3-2*q);return(hash(i,j,s)*(1-a)+hash(i+1,j,s)*a)*(1-b)+(hash(i,j+1,s)*(1-a)+hash(i+1,j+1,s)*a)*b;};
/** Over so many metres a look fades into the open sea. */
export const MIX=38;
/** The looks that reach into a square of the sea: none for most of it. */
export const looksNear=(x0:number,z0:number,size:number):readonly Look[]=>LOOKS.filter(l=>Math.hypot(Math.max(x0-l.x,0,l.x-x0-size),Math.max(z0-l.z,0,l.z-z0-size))<l.r+MIX+16);
const part=new Float64Array(LOOKS.length),out_=new Float64Array(LOOKS.length);
/** How much of each of these looks a place has; answer: of all together (0..1, the rest is the open sea). Its edge wanders by some 12 m; where two places meet, the nearer one leads. */
function shares(near:readonly Look[],x:number,z:number){if(!near.length)return 0;const w=18*(soft(x,z,27,301)-.5)+8*(soft(x,z,11,302)-.5);let least=1e9,top=0,sum=0;for(let k=0;k<near.length;k++){const l=near[k],s=Math.hypot(x-l.x,z-l.z)-l.r+w;out_[k]=s;if(s<least)least=s;}
 for(let k=0;k<near.length;k++){const f=1-sm(-3,MIX,out_[k]),e=f*Math.exp((least-out_[k])/9);part[k]=e;sum+=e;if(f>top)top=f;}if(sum>0)for(let k=0;k<near.length;k++)part[k]*=top/sum;return top;}
/** Whose look something has that stands here, by dice (0..1): null = the open sea's. */
export function lookAt(near:readonly Look[],x:number,z:number,dice:number):Look|null{const t=shares(near,x,z);if(dice>=t)return null;let q=0;for(let k=0;k<near.length;k++){q+=part[k];if(dice<q)return near[k];}return near[near.length-1];}
/** The water's light at a place (writes both): its tint, and what walls do to it. */
const GOLD=LOOKS.findIndex(l=>l.id==='dunes');
export function moodAt(x:number,z:number,tint:[number,number,number],shade:[number,number,number]):number{tint[0]=tint[1]=tint[2]=shade[0]=shade[1]=shade[2]=1;shares(LOOKS,x,z);for(let k=0;k<LOOKS.length;k++)if(part[k]>.001)for(let c=0;c<3;c++){tint[c]+=part[k]*(LOOKS[k].mood[c]-1);shade[c]+=part[k]*((LOOKS[k].shade?.[c]??1)-1);}return part[GOLD];}

/** How thick the lawn of a place is here, with holes in it. */
export const lawnAt=(l:Look,x:number,z:number)=>l.lawn*sm(.16,.40,soft(x,z,14,361)*.7+soft(x,z,6,362)*.3);
/** The two crusts of the ground at a place (0..1 each): what stands there in stone wears them too. */
export function crustAt(x:number,z:number,d=20){const o=new Uint8Array(DYE);dye(looksNear(x-1,z-1,2),x,z,d,o,0);return{a:[o[4],o[5],o[6]] as const,b:[o[8],o[9],o[10]] as const};}
// ---- The ground. Twelve numbers a corner: sand r g b, lawn | first crust r g b, how alive | second crust r g b, ripples (in a lawn: how light the green is).
export const DYE=12;const SAND=1.6,RIPPLE=3,V=new Float64Array(DYE),T=new Float64Array(DYE);
/** The open sea's three crusts, two at a time: in some regions rose and orange, in others violet and rose, orange and violet. */
const ROSE:RGB=[.62,.17,.33],ORANGE:RGB=[.80,.33,.18],VIOLET:RGB=[.33,.22,.62];
/** The colours of a corner of the ground, `d` metres down; `o` = where in `to`. */
export function dye(near:readonly Look[],x:number,z:number,d:number,to:Uint8Array,o:number,/** -1 in a trough .. 1 on a crest of the sand. */crest=0){
 const wide=soft(x,z,112,311),pair=soft(x,z,74,312),p=.68*soft(x,z,31,313)+.32*soft(x,z,12,314),low=sm(4.5,9,d),
  /* the open sand is a little warmer here, a little cooler there; in it lie wide shapes where low growth has taken hold (greener, darker) or broken coral (a breath of mauve) */warm=(wide-.5)*low,green=sm(.57,.70,p)*low*sm(40,24,d),mauve=sm(.36,.24,p)*low,u=sm(.30,.42,pair),v=sm(.58,.70,pair);
 V[0]=(1+.09*warm)*(1-.17*green)*(1-.09*mauve);V[1]=(1-.02*warm)*(1-.045*green)*(1-.15*mauve);V[2]=(1-.10*warm)*(1-.09*green)*(1-.05*mauve);V[3]=0;/* crests are swept clean and pale, in the troughs lies what is darker */{const c=low*(crest>0?.035*crest:.075*crest);V[0]*=1+1.25*c;V[1]*=1+c;V[2]*=1+.8*c;}
 for(let c=0;c<3;c++){V[4+c]=(ROSE[c]*(1-u)+VIOLET[c]*u)*(1-v)+ORANGE[c]*v;V[8+c]=(ORANGE[c]*(1-u)+ROSE[c]*u)*(1-v)+VIOLET[c]*v;}V[7]=0;V[11]=1;
 if(shares(near,x,z)>0){const shore=sm(1.6,3.4,d);for(let k=0;k<near.length;k++){const w=part[k];if(w<.004)continue;const l=near[k],/* a place comes in shapes, not as a veil: where a field of 8 to 20 m is under its share, it is there */n=.62*soft(x,z,19,321+l.no!)+.38*soft(x,z,8,341+l.no!),/* its rim takes some 6 m: at 3 m one saw where gold sand ended */e=(w*1.66-.33-n)/.62+.5,on=e<=0?0:e>=1?1:e*e*(3-2*e);if(on<=0)continue;
   const q=sm(.44,.62,p);for(let c=0;c<3;c++){T[c]=l.sand[c]+(l.far[c]-l.sand[c])*q;T[4+c]=l.a[c];T[8+c]=l.b[c];}{const h=(l.crest??1)*(crest>0?.035*crest:.085*crest);T[0]*=1+1.3*h;T[1]*=1+h;T[2]*=1+.6*h;}T[3]=Math.min(1,lawnAt(l,x,z)*(l.carpet??1));T[7]=l.alive;T[11]=T[3]>.2?.9+1.2*p:l.ripple;
   if(l.id==='old-ground'){/* the pitch: a lawn mown in stripes, worn thin in places */const P=onPitch(x,z),in_=sm(2.6,.2,Math.abs(P.u)-PITCH.l)*sm(2.6,.2,Math.abs(P.v)-PITCH.w);if(in_>0){T[3]=in_*(.95-.55*sm(.60,.80,soft(x,z,9,363)));T[11]=1.45+1.15*Math.max(-1,Math.min(1,2.6*Math.sin((P.u+PITCH.l)/PITCH.l*4*Math.PI)));}}
   for(let c=0;c<DYE;c++)V[c]+=(T[c]-V[c])*on*shore;}}
 /* the cove's shallows (?cove=1) are as pale as they are from above: the light close under the top is turned down for everybody (water.ts softTop), here the sand gives it back */if(BAY&&d<4.6){const k=bayAt(x,z)*(1-sm(.8,4.6,d)),q=bayAt(x,z)*(1-sm(1.2,2.6,d));V[0]*=1+.30*k+.06*q;V[1]*=1+.38*k+.17*q;V[2]*=1+.52*k+.08*q;V[11]+=1.1*q;}
 const w=(k:number,v:number)=>{to[o+k]=Math.max(0,Math.min(255,Math.round(v*255)));};for(let c=0;c<3;c++){w(c,V[c]/SAND);w(4+c,V[4+c]);w(8+c,V[8+c]);}w(3,V[3]);w(7,V[7]);w(11,V[11]/RIPPLE);}
