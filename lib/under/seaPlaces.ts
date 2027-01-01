/**
 * The places of the big sea: what each is called, its light, its one football lesson, its lost ball, what stands there. Pure data in ISLAND
 * metres (x east, z south), shared by the bake (place.ts), the world, the map and the tests. The floor under them: seaRegions.ts SEA_PLACES.
 * The seven reefs come from the island's own list (diveSpots.ts): names, finds and words stay theirs. The eight habitats (habitats.ts) follow after the seven first places.
 */
import {HABITATS,HABITAT_MARKS} from './habitats';
import {BAY} from './coveBay';
import {DIVE_SPOTS} from '../town/water/diveSpots';
export type Mood=readonly [number,number,number];
export type BigPlace={id:string;name:string;x:number;z:number;/** From this far you are there. */r:number;/** The water's light here, times the usual one. */mood?:Mood;/** The water between walls, where little light comes: its own shine, how thick it is, how strong the rays stand in it, times the usual. */shade?:Mood;/** Said once, as you arrive. */line:string;/** The lost ball and its lesson. */ball:{x:number;z:number;up:number;title:string;line:string}};
export const FIRST_PLACES:readonly BigPlace[]=[
 {id:'old-ground',name:'The Old Ground',x:446,z:372,r:40,mood:[1.06,1.02,.94],line:'Two teams of fish still play here every day.',ball:{x:446,z:372,up:1.1,title:'Use the whole pitch',line:'Spread out to both side lines. Now there is room in the middle.'}},
 {id:'lantern-caves',name:'Lantern Caves',x:231,z:352,r:40,mood:[.86,.92,1.16],line:'Follow the light from hole to hole.',ball:{x:203,z:372,up:1.2,title:'Call it out',line:'Your teammate cannot see behind. Say “man on” or “time” and you are their eyes.'}},
 {id:'long-canyon',name:'Long Canyon',x:640,z:332,r:58,mood:[.94,.99,1.12],shade:[.64,.72,.80],line:'Four stone bridges. Under, over, or through.',ball:{x:671,z:334,up:1.4,title:'Between the lines',line:'Find the gap between two rows of players, and turn there.'}},
 {id:'trench',name:'The Trench',x:806,z:404,r:58,mood:[.62,.88,1.08],line:'The deepest place. Bring the submarine’s lamp.',ball:{x:838,z:415,up:1.6,title:'They defend deep',line:'Eleven behind the ball? Move it from side to side and wait for one to step out.'}},
 {id:'kelp-forest',name:'Kelp Forest',x:846,z:-232,r:56,mood:[.80,1.06,.84],line:'Weave through the stalks to the clearing.',ball:{x:858,z:-228,up:2.2,title:'Weave with small touches',line:'Between the stalks, many little touches keep the ball near your feet.'}},
 {id:'dunes',name:'Golden Dunes',x:556,z:438,r:52,mood:[1.25,.84,1.10]/* blue, not green: gold seen through green water is khaki */,line:'Something golden sticks out of the sand.',ball:{x:571,z:446,up:.9,title:'Room to run',line:'Nobody near you? Push the ball far ahead and sprint after it.'}},
 {id:'quiet-canyon',name:'Quiet Canyon',x:906,z:86,r:46,mood:[.82,1.02,1.06],shade:[.80,.86,.92],line:'A stone gate, then a long, calm drop.',ball:{x:908,z:60,up:1.4,title:'Breathe before you shoot',line:'One slow breath before a penalty. Then pick your corner and keep to it.'}},
];
export const BIG_PLACES:readonly BigPlace[]=[...FIRST_PLACES,...HABITATS];
/** The pitch of the Old Ground: middle, half length along `yaw`, half width. */
export const PITCH={x:446,z:372,yaw:.42,l:25,w:15} as const;
/** Along and across the pitch at an island point. */
export function onPitch(x:number,z:number){const c=Math.cos(PITCH.yaw),s=Math.sin(PITCH.yaw),dx=x-PITCH.x,dz=z-PITCH.z;return{u:dx*s+dz*c,v:dx*c-dz*s};}
export const pitchPoint=(u:number,v:number)=>{const c=Math.cos(PITCH.yaw),s=Math.sin(PITCH.yaw);return{x:PITCH.x+u*s+v*c,z:PITCH.z+u*c-v*s};};
/** A cave: its way (points), half width and height along it, and the holes in its roof (place on the way 0..1, to the side -1..1, radius). */
export type Cave={id:string;way:readonly (readonly [number,number])[];w:readonly number[];h:readonly number[];holes:readonly (readonly [number,number,number])[]};
export const CAVES:readonly Cave[]=[
 {id:'main',way:[[266,316],[255,325],[246,336],[239,347],[231,353],[220,357],[208,366],[201,379]],w:[5.6,4.9,4.7,6.2,8.6,6.4,4.8,5.6],h:[6.0,5.4,5.2,6.6,8.4,6.8,5.4,6.2],holes:[[.24,.1,2.0],[.55,0,4.2],[.78,-.15,2.1]]},
 {id:'side',way:[[233,354],[238,364],[247,374],[259,380]],w:[5.0,4.4,4.4,5.4],h:[6.2,5.2,5.2,6.0],holes:[[.62,.1,1.9]]},
];
const mix=(a:readonly number[],t:number)=>{const q=Math.max(0,Math.min(.99999,t))*(a.length-1),i=Math.floor(q),f=q-i,s=f*f*(3-2*f);return a[i]+(a[i+1]-a[i])*s;};
/** A soft curve through the points of a way. */
export function wayAt(c:Cave,t:number){const n=c.way.length-1,q=Math.max(0,Math.min(.99999,t))*n,i=Math.floor(q),f=q-i,p=(k:number)=>c.way[Math.max(0,Math.min(n,k))],h=(a:number,b:number,d:number,e:number)=>.5*(2*b+(d-a)*f+(2*a-5*b+4*d-e)*f*f+(3*b-a-3*d+e)*f*f*f),a=p(i-1),b=p(i),d=p(i+1),e=p(i+2);return{x:h(a[0],b[0],d[0],e[0]),z:h(a[1],b[1],d[1],e[1]),w:mix(c.w,t),h:mix(c.h,t)};}
const spines=CAVES.map(c=>Array.from({length:49},(_,i)=>wayAt(c,i/48)));
/** Inside a cave? `k` = 0 in its middle, 1 at its wall; `hole` = 1 under open roof; `t` along it. */
export function caveAt(x:number,z:number){let k=9,hole=0,t=0,w=0;spines.forEach((s,n)=>{s.forEach((p,i)=>{const d=Math.hypot(x-p.x,z-p.z)/p.w;if(d<k){k=d;t=i/48;w=p.w;}});for(const [a,,r] of CAVES[n].holes){const p=wayAt(CAVES[n],a),d=Math.hypot(x-p.x,z-p.z);hole=Math.max(hole,1-Math.max(0,Math.min(1,(d-r*.6)/(r*.8))));}});return{k,hole,t,w};}
/** How high the open water goes over the floor here (m): under a cave's roof a little less than the roof, else no end. */
export function headroom(x:number,z:number){if(x<190||x>276||z<306||z>390)return 99;const C=caveAt(x,z);if(C.k>=1||C.hole>.55)return 99;let h=0;for(const c of CAVES)for(let i=0;i<=24;i++){const p=wayAt(c,i/24),q=Math.hypot(x-p.x,z-p.z)/p.w;if(q<1)h=Math.max(h,p.h*Math.pow(1-Math.pow(q,2.5),.42));}return Math.max(1.6,h-1.5)+C.hole*6;}
/** The lips of stone round the holes in the roof hang deeper than the roof itself: how high over the floor their lower edge is. */
const LIPS=CAVES.flatMap(c=>c.holes.map(([t,,r])=>{const p=wayAt(c,t);return{x:p.x,z:p.z,r,h:p.h*Math.pow(1-Math.pow(Math.min(.97,r*1.04/p.w),2.5),.42)-1.25};}));
/** How high over the floor you may be to pass under those lips (99: none near); `y` = how high you are. The middle of a hole stays free: up through it is the way out, and over the caves nothing holds you. `lens`: it goes down 7 m before the lip and sees you all the way. */
export function underLips(x:number,z:number,y:number,lens=false){let h=99;for(const l of LIPS){const d=Math.hypot(x-l.x,z-l.z)-l.r,o=lens?1.1:.9;if(d>(lens?7:3.4)||y>l.h+o)continue;const a=Math.min(1,lens?(7-d)/4.5:(3.4-d)/2.2),b=Math.min(1,(l.h+o-y)/(o-.2)),c=lens?1:Math.max(0,Math.min(1,(d+l.r*.55)/(l.r*.3))),s=(q:number)=>q*q*(3-2*q),k=s(a)*s(b)*s(c);if(k>0)h=Math.min(h,l.h+(1-k)*1.6);}return h;}
/** From a place in the caves toward the nearest opening, along the way: where a held Up takes you when there is rock over your head. */
export function wayOut(x:number,z:number){let n=0,t=0,best=1e9;spines.forEach((s,k)=>s.forEach((p,i)=>{const d=Math.hypot(x-p.x,z-p.z)/p.w;if(d<best){best=d;n=k;t=i/48;}}));const c=CAVES[n],outs=[...c.holes.map(h=>h[0]),1,...(n===0?[0]:[])],to=outs.reduce((a,b)=>Math.abs(b-t)<Math.abs(a-t)?b:a),d=to-t,p=Math.abs(d)<.07?wayAt(c,to):wayAt(c,t+Math.sign(d)*.09),q=to===0||to===1?wayAt(c,to===1?.93:.07):null;let dx=p.x-x,dz=p.z-z;if(q&&Math.abs(d)<.07){/* a mouth: on and out */dx=p.x-q.x;dz=p.z-q.z;}const l=Math.hypot(dx,dz)||1;return{x:dx/l,z:dz/l};}
const mouths=CAVES.flatMap((c,n)=>n===0?[c.way[0],c.way[c.way.length-1]]:[c.way[c.way.length-1]]);
/** The hill of rock and sand the caves lie in: 0..1, open at every mouth. */
export function caveHill(x:number,z:number){if(Math.abs(x-233)>65||Math.abs(z-348)>65)return 0;const C=caveAt(x,z),s=(a:number,b:number,v:number)=>{const q=Math.max(0,Math.min(1,(v-a)/(b-a)));return q*q*(3-2*q);};let m=s(1.04,1.55,C.k)*(1-s(1.6,3.5,C.k));if(m>0)for(const [a,b] of mouths)m*=s(5.5,13,Math.hypot(x-a,z-b));return m;}
/** The cut in the slope that leads from the deep bay to the main mouth, so you see it from far: 0..1. */
export function caveCut(x:number,z:number){const ax=264,az=317.6,bx=290,bz=296,q=Math.max(0,Math.min(1,((x-ax)*(bx-ax)+(z-az)*(bz-az))/((bx-ax)**2+(bz-az)**2))),d=Math.hypot(x-ax-(bx-ax)*q,z-az-(bz-az)*q),v=Math.max(0,Math.min(1,(9.5-d)/4.5));return v*v*(3-2*v);}
/** What stands in the big sea besides plants: built as you come near, taken away behind you (landmarks.ts). */
export type Mark={id:string;kind:'arch'|'cave'|'ground'|'ship'|'gate'|'columns'|'cup'|'stack'|'ribs'|'anchor'|'drill'|/* the habitats' own (habitatMarks.ts) */'roots'|'boulders'|'vent'|'float'|'stars'|'pen'|'line'|'bommie'|/* the cove's rock, ?cove=1 (coveMarks.ts) */'bluff'|/* under the flag of a dive spot (spotMarks.ts) */'buoy'|/* training dummies one behind the other down a slope (ROWS) */'row';x:number;z:number;yaw:number;/** Size. */s:number;/** Drawn from this far. */r:number;/** Over the floor under it. */up?:number;roll?:number;pitch?:number;/** Which paint, which cave. */n?:number;/** Metres round its middle where the ground is levelled for it (0 = it stands on the ground as it is), and where no plant and no reef comes near. Not given = by its kind. */pad?:number;keep?:number};
export const MARKS:readonly Mark[]=[
 ...[0,1,2,3,4].map(n=>({id:'ground-'+n,kind:'ground' as const,x:446,z:372,yaw:.42,s:1,r:40,n})),
 {id:'cave-main',kind:'cave',x:233,z:348,yaw:0,s:1,r:44,n:0},{id:'cave-side',kind:'cave',x:246,z:368,yaw:0,s:1,r:26,n:1},
 {id:'bridge-1',kind:'arch',x:579,z:320,yaw:1.11,s:.95,r:24},{id:'bridge-2',kind:'arch',x:617,z:338,yaw:1.33,s:1.12,r:26},{id:'bridge-3',kind:'arch',x:654,z:336,yaw:1.82,s:.9,r:24},{id:'bridge-4',kind:'arch',x:699,z:330,yaw:1.39,s:1.15,r:26},
 {id:'trench-ship',kind:'ship',x:824,z:403,yaw:1.1,s:1,r:16,roll:.34,pitch:.10,n:1},{id:'trench-gate',kind:'gate',x:767,z:396,yaw:1.73,s:1.5,r:26},
 {id:'cup-ship',kind:'ship',x:306,z:-303,yaw:1.81,s:1,r:16,roll:-.22,pitch:-.10,n:2},{id:'trawler',kind:'ship',x:814,z:-266,yaw:1.39,s:1,r:16,roll:.20,pitch:-.12,n:3},
 {id:'kelp-stones',kind:'columns',x:858,z:-228,yaw:.3,s:1,r:20},
 {id:'dune-cup',kind:'cup',x:556,z:430,yaw:.6,s:1,r:16,up:-2.2,roll:.30,pitch:.16},
 {id:'quiet-gate',kind:'gate',x:913,z:119,yaw:-.26,s:1.3,r:26},/* straight behind the flag, its gate to it, its old boot at the left foot, the chest beyond: it stood on the flag itself, its crown round the float, and from the island one saw it 6 m aside (owner, Dec 29 2026: "the dive spots don't match with what's underwater") */{id:'moon-arch',kind:'arch',x:835.3,z:-20.2,yaw:.35,s:.42,r:14,up:.3},
 // on the ways between the places: something tall in the blue that calls you on
 {id:'stack-1',kind:'stack',x:404,z:318,yaw:.4,s:1,r:9,n:1},{id:'stack-2',kind:'stack',x:505,z:340,yaw:1.6,s:1.1,r:10,n:2},{id:'stack-3',kind:'stack',x:736,z:356,yaw:2.8,s:1.25,r:11,n:3},{id:'stack-4',kind:'stack',x:640,z:432,yaw:.9,s:1,r:9,n:4},{id:'stack-5',kind:'stack',x:872,z:300,yaw:2.1,s:1.1,r:10,n:5},{id:'stack-6',kind:'stack',x:912,z:-96,yaw:.2,s:1,r:9,n:6},{id:'stack-7',kind:'stack',x:330,z:404,yaw:1.2,s:1,r:9,n:7},{id:'stack-8',kind:'stack',x:894,z:182,yaw:3,s:1,r:9,n:8},
 {id:'ribs-1',kind:'ribs',x:390,z:276,yaw:.75,s:1,r:14,n:1},{id:'ribs-2',kind:'ribs',x:706,z:404,yaw:2.2,s:1,r:14,n:2},{id:'ribs-3',kind:'ribs',x:900,z:-170,yaw:.3,s:1,r:14,n:3},
 // on the deep sand: the lesson of the lost ball stands round it, as training dummies somebody left down here
 {id:'drill-1',kind:'drill',x:671,z:334,yaw:1.45,s:1,r:15,n:1},{id:'drill-2',kind:'drill',x:838,z:415,yaw:1.35,s:1,r:17,n:2},{id:'drill-3',kind:'drill',x:908,z:60,yaw:3.24,s:1,r:15,n:3},
 {id:'anchor-1',kind:'anchor',x:372,z:328,yaw:.8,s:1,r:7},{id:'anchor-2',kind:'anchor',x:600,z:392,yaw:2.4,s:1,r:7},{id:'anchor-3',kind:'anchor',x:868,z:248,yaw:1.1,s:1,r:7},
 // on the long ways of the sea that grew on Dec 25 2026: the next thing to swim to, south, north and west
 {id:'stack-9',kind:'stack',x:380,z:600,yaw:.7,s:1.1,r:10,n:9},{id:'stack-10',kind:'stack',x:-330,z:560,yaw:1.9,s:1.2,r:11,n:10},{id:'stack-11',kind:'stack',x:1060,z:430,yaw:2.6,s:1.15,r:10,n:11},{id:'stack-12',kind:'stack',x:-660,z:100,yaw:.3,s:1.1,r:10,n:12},
 {id:'ribs-4',kind:'ribs',x:330,z:-425,yaw:1.4,s:1,r:14,n:4},{id:'ribs-5',kind:'ribs',x:60,z:600,yaw:.6,s:1,r:14,n:5},{id:'ribs-6',kind:'ribs',x:-380,z:-330,yaw:2.5,s:1,r:14,n:6},
 {id:'anchor-4',kind:'anchor',x:-420,z:-250,yaw:1.7,s:1,r:7},{id:'anchor-5',kind:'anchor',x:-150,z:590,yaw:.4,s:1,r:7},
 ...HABITAT_MARKS,
 // down the first slopes, where every dive begins (ROWS). Last in the list, no pad and no clearing: the ground and all that grows is as it was
 {id:'row-1',kind:'row',x:350,z:281,yaw:0,s:1,r:20,pad:0,keep:0},{id:'row-2',kind:'row',x:268,z:189,yaw:0,s:1,r:14,pad:0,keep:0},
 // the wet half of the seven flags, at the same place
 ...DIVE_SPOTS.map(d=>({id:'buoy-'+d.id,kind:'buoy' as const,x:d.x,z:d.z,yaw:0,s:1,r:3,pad:0,keep:0})),
 ...(BAY?[{id:'cove-rock-west',kind:'bluff' as const,x:-29,z:214,yaw:0,s:1,r:22,n:0,pad:0,keep:0},{id:'cove-rock-south',kind:'bluff' as const,x:5,z:233,yaw:0,s:1,r:24,n:1,pad:0,keep:0}]:[]),
];
/** The marks as the floor, the reefs and the plants were planned round them. The arch was set 6 m behind its flag when the sea was finished (Dec 29 2026): with its new place in the plan, the sand and the corals of six pieces would have moved. place.ts last() makes room for it. */
export const PLANNED:readonly Mark[]=MARKS.map(m=>m.id==='moon-arch'?{...m,x:835,z:-14,yaw:.9}:m);
/** The first slopes were 20 m of bare sand (critic, Dec 28 2026). Now a slalom of training dummies leads down over them to the next garden, with a lamp where it ends, and says once what it is good for. Island metres; `face`: they look up the slope, to whoever comes. */
export const ROWS:Readonly<Record<string,{at:readonly (readonly [number,number])[];face:number;lamp:readonly [number,number];title:string;line:string}>>={
 'row-1':{at:[[353.6,264.6],[351.3,269.6],[352.6,274.4],[349.4,279.2],[350.8,284.4],[347.6,289.2],[349,294.4]],face:3.0,lamp:[345.4,293.8],title:'Slalom',line:'Small touches, head up. Slow into the turn, quick out of it.'},
 'row-2':{at:[[258.4,186.6],[263.2,189.4],[267.8,187.2],[272.4,190.2],[276.6,188.2]],face:-1.65,lamp:[279.4,190.6],title:'Warm up first',line:'Start slowly, then faster. Your legs like it before a match as much as before a dive.'},
};
/** Hidden places, on no map: a window in a fin of rock across a canyon, a roof of stone under a wall, a crown of leaning stones the light falls into. In each a lost football. */
export type Nook={id:string;kind:'window'|'shelf'|'crown';x:number;z:number;/** window: along the canyon; shelf: out from the wall. */yaw:number;s:number;up:number;title:string;line:string};
export const NOOKS:readonly Nook[]=[
 {id:'nook1',kind:'window',x:-221,z:378,yaw:-2.36,s:1.1,up:3.6,title:'Look for the gap',line:'Two defenders side by side? The pass goes between them, into the space behind.'},
 {id:'nook2',kind:'window',x:-223,z:218,yaw:-2.36,s:1,up:3.3,title:'Give and go',line:'Pass, run past your marker, get it back. Two players beat one.'},
 {id:'nook3',kind:'window',x:319,z:-27,yaw:-1.96,s:1,up:3.3,title:'Head up first',line:'Look round before the ball reaches you. Then you know your next pass.'},
 {id:'nook4',kind:'window',x:962.7,z:91.7,yaw:-.79,s:1.05,up:3.4,title:'Bend it round',line:'Hit the ball a little off its middle and follow through. It curls round the wall.'},
 {id:'nook5',kind:'shelf',x:406.4,z:182.6,yaw:-.79,s:1,up:.9,title:'Shield the ball',line:'Side on, arm out, knees bent. Your body stands between them and the ball.'},
 {id:'nook6',kind:'shelf',x:-149.3,z:432.6,yaw:2.75,s:1.15,up:.9,title:'Do not dive in',line:'Stay on your feet and slow them down. Win it when it leaves their foot.'},
 {id:'nook7',kind:'shelf',x:775,z:450,yaw:-.79,s:1,up:.9,title:'Near post, far post',line:'One runs to the near post, one waits at the far post. They cannot mark both.'},
 {id:'nook8',kind:'crown',x:-334,z:262,yaw:2.2,s:1.05,up:1.2,title:'Start with the keeper',line:'A quick throw to a free player at the side turns defending into an attack.'},
 {id:'nook9',kind:'crown',x:98,z:352,yaw:-.5,s:1,up:1.2,title:'Make a triangle',line:'Always two teammates to pass to. Move until you can see both of them.'},
 {id:'nook10',kind:'crown',x:338,z:-62,yaw:.6,s:1,up:1.2,title:'First touch away',line:'Let your first touch take the ball away from the defender, into free space.'},
];
/** How deep a point lies in the shade of a hidden place's stone (0..1), and how far it is from the middle of a crown (m). */
export function nookAt(x:number,z:number){let shade=0,crown=99;const sm=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};for(const n of NOOKS){const dx=x-n.x,dz=z-n.z,d=Math.hypot(dx,dz)/n.s;if(d>9)continue;
  if(n.kind==='shelf'){const u=(dx*Math.cos(n.yaw)-dz*Math.sin(n.yaw))/n.s,v=(dx*Math.sin(n.yaw)+dz*Math.cos(n.yaw))/n.s;shade=Math.max(shade,.96*sm(5.6,3.8,Math.abs(u))*sm(3.6,1.6,Math.abs(v-.7)));}else if(n.kind==='crown'){crown=Math.min(crown,d);shade=Math.max(shade,.80*sm(6.6,4.6,d)*sm(1.2,2.8,d));}}return{shade,crown};}
