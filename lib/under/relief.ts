/**
 * The big shapes of the sea floor (owner, Dec 25 2026: "too flat and roughly all the same ... more depths in different areas"). Every area has a depth character of its own, so
 * one knows by the ground where one is, and no two neighbours are alike:
 *
 *   west      a short bright shelf, then a wall down to 45 m with a ledge half way; pinnacles before it, a far bank behind the valley
 *   terraces  steps of 6, 14, 24 and 33 m (stadium side, north west)
 *   bars      sand bars and troughs along the north beach
 *   knolls    a bowl of 22 m with round coral hills in it (between the island and Coral Cay)
 *   lagoon    3 to 5 m of still water round Coral Cay, a rim, and the drop outside it
 *   holes     a plateau with deep round blue holes (north east)
 *   hills     rolling hills and saddles, 7 to 24 m (east of the island)
 *   narrows   the strait between Coral Cay and Summit Isle: two sills and a trough
 *   ridge     a long ridge with deep water on both sides (far east)
 *   slope     spurs and grooves that run down from Summit Isle, the Trench cut into them (south east)
 *   dunes     a high plain of sand that breaks off to the south
 *   gardens   wide coral gardens of 4 to 8 m, cut by winding valleys of 20 to 25 m (south)
 *   basin     50 to 58 m deep, with sea mounts that rise to 8 to 16 m under you (south west)
 *
 * Metres of water over the bare floor, before the sand waves, the reefs and the named places (seaFloor.ts). Pure: the same answer every time. Only the bake and the tests ask.
 */
import {MARKS,NOOKS} from './seaPlaces';
import {reefInside} from './reefShape';

const sm=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const hash=(i:number,j:number,s:number)=>{let h=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(s,2246822519);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
/** Smooth value noise, -1..1. */
export function hills(x:number,z:number,size:number,seed:number){const u=x/size,v=z/size,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,p=a*a*a*(a*(a*6-15)+10),q=b*b*b*(b*(b*6-15)+10);
 return ((hash(i,j,seed)*(1-p)+hash(i+1,j,seed)*p)*(1-q)+(hash(i,j+1,seed)*(1-p)+hash(i+1,j+1,seed)*p)*q)*2-1;}

export type AreaId='west'|'terraces'|'bars'|'knolls'|'lagoon'|'holes'|'hills'|'narrows'|'ridge'|'slope'|'dunes'|'gardens'|'basin';
/** Where each area lies: it reaches as far as one of its points is the nearest (the lines between them wander). */
const SEEDS:Record<AreaId,readonly (readonly [number,number])[]>={
 west:[[-520,-40],[-620,-60],[-720,-20],[-500,40],[-620,50],[-470,-110],[-730,70]],
 terraces:[[-470,-210],[-420,-280],[-560,-230],[-660,-220],[-750,-200],[-330,-290],[-600,-330],[-450,-400],[-720,-400],[-560,-500],[-740,-560],[-400,-600]],
 bars:[[-240,-290],[-150,-290],[-50,-300],[50,-300],[150,-290]],
 knolls:[[250,-280],[330,-270],[400,-260],[430,-215],[300,-215]],
 lagoon:[[510,-290],[560,-310],[640,-310],[715,-290],[770,-220],[770,-140],[740,-70],[480,-215],[520,-70],[650,-55]],
 holes:[[870,-230],[950,-260],[1050,-240],[960,-160],[1090,-140],[1060,-330],[900,-340],[860,-140],[1170,-240],[830,-330]],
 hills:[[300,-90],[380,-60],[450,-80],[300,20],[400,40],[455,130],[400,150],[300,150],[460,30],[380,215],[455,220]],
 narrows:[[640,-10],[720,-15],[570,-5]],
 ridge:[[880,20],[960,120],[1020,0],[1090,100],[900,200],[1040,240],[1110,-40],[1000,310],[1180,60],[1170,240],[950,-50]],
 slope:[[790,310],[760,420],[860,390],[960,420],[1070,400],[840,520],[980,540],[1090,540],[740,560],[1180,420],[960,640],[800,640]],
 dunes:[[540,285],[470,330],[640,300],[560,420],[640,450],[490,450],[600,530],[450,540],[680,520],[540,630],[690,390]],
 gardens:[[60,290],[160,290],[20,370],[100,390],[200,400],[280,340],[350,300],[340,420],[60,480],[180,490],[300,490],[370,500],[120,580],[260,590],[-5,220],[-40,330],[-20,450]],
 basin:[[-150,210],[-260,230],[-360,220],[-450,190],[-160,320],[-300,360],[-450,330],[-600,220],[-740,190],[-560,400],[-710,380],[-380,480],[-200,480],[-140,420],[-110,560],[-300,600],[-500,580],[-720,560]],
};
export const AREAS=Object.keys(SEEDS) as AreaId[];
const FLAT=AREAS.flatMap((a,k)=>SEEDS[a].map(([x,z])=>[x,z,k] as const)),near=new Float64Array(AREAS.length),weight=new Float64Array(AREAS.length);
/** How much of each area a point has (AREAS' order; together 1). The same array every time. */
function share(x:number,z:number){const X=x+24*hills(x,z,95,601)+7*hills(x,z,31,602),Z=z+24*hills(x,z,95,603)+7*hills(x,z,31,604);near.fill(0);let least=1e9;/* the nearest point of each area, softly: no crease where the next one takes over */
 for(const [a,b,k] of FLAT)near[k]+=Math.exp(-Math.hypot(X-a,Z-b)/11);for(let k=0;k<near.length;k++){near[k]=-11*Math.log(near[k]+1e-40);if(near[k]<least)least=near[k];}
 let sum=0;for(let k=0;k<near.length;k++){const e=(near[k]-least)/15;sum+=weight[k]=e>5?0:Math.exp(-e*e*.7-e*.6);}for(let k=0;k<weight.length;k++)weight[k]/=sum;return weight;}
/** The area a point belongs to. */
export function areaAt(x:number,z:number):AreaId{const w=share(x,z);let b=0;for(let k=1;k<w.length;k++)if(w[k]>w[b])b=k;return AREAS[b];}

/** The first metres off every beach: today's wading shelf (.45 a metre), then it falls away: 2.5 m deep 4.5 m from the land, close to 4 m at nine. */
export function beach(d:number){if(d<=2)return .45*d;if(d<5)return .9+.45*(d-2)+.08*(d-2)*(d-2);const t=Math.min(1,(d-5)/4),u=1-t;return 2.97*(1+2*t)*u*u+3.72*t*u*u+3.9*(3-2*t)*t*t-.16*t*t*u;}

/** What lies over `a`, setting in softly within `r` on both sides. */
const over=(y:number,a:number,r:number)=>y<=a-r?0:y>=a+r?y-a:(y-a+r)**2/(4*r);
/** Something that stands up from the floor: 1 on its top (as wide as `top`), 0 at `foot`; its sides are bent and fluted. */
const stand=(x:number,z:number,cx:number,cz:number,top:number,foot:number,seed:number)=>{const dx=x-cx,dz=z-cz;let r=Math.hypot(dx,dz);if(r>foot*1.35)return 0;const a=Math.atan2(dz,dx);r*=1+.13*Math.sin(a*2+seed)+.08*Math.sin(a*3+seed*1.7)+.045*Math.sin(a*7+seed*2.3);const t=Math.max(0,Math.min(1,(foot-r)/(foot-top)));
 /* steep under the top, a skirt at the foot; on most sides a shoulder half way up, wide enough to rest on: the second level under you */const u=t*(1.3-.3*t),one=u*u*(3-2*u);if(foot<34)return one;const k=sm(-.5,.25,Math.sin(a*2+seed*3.1)+.35*Math.sin(a*5+seed));return one+k*(.46*sm(.04,.34,t)+.54*sm(.56,.90,t)-one);};
/** [x, z, metres of water over its top, half width of the top, foot]. */
type Rise=readonly [number,number,number,number,number];
const MOUNTS:readonly Rise[]=[[-168,296,7.5,17,66],[-318,330,7,20,74],[-203,373,16.6,19,62],[-462,266,12,12,56],[-566,408,6.5,24,82],[-236,470,11,14,72],[-402,512,15,11,54],[-650,262,14,11,56],[-694,506,7.5,19,70],[-86,416,12,11,62],[-520,560,17,10,52],[-90,540,7.5,17,60],[-390,400,24,9,46],[-740,340,19,10,50]];
const TOWERS:readonly Rise[]=[[-548,-66,14,5,21],[-574,-18,19,4,18],[-566,34,11,6,24],[-618,-112,16,5,21],[-640,18,22,5,20],[-590,-150,20,4,18],[-536,84,17,4,18]];
const HOLES:readonly Rise[]=[[962,-262,44,13,33],[1052,-178,36,9,26],[936,-154,31,7,21],[1076,-296,40,11,30],[792,-322,29,6,18],[1012,-118,28,6,18],[1000,-332,33,8,23]];

/** The smaller of two distances, round where they meet; never under 0. */
const soft=(a:number,b:number)=>{const h=Math.max(0,12-Math.abs(a-b));return Math.max(0,Math.min(a,b)-h*h/48);};
/** A smooth sheet (cubic B-spline) over values on a net of `size` metres, each worked out once. */
function sheet(x:number,z:number,size:number,kept:Map<number,number>,of:(x:number,z:number)=>number){const u=x/size,v=z/size,i=Math.floor(u),j=Math.floor(v),w=(f:number)=>[(1-f)**3/6,(3*f**3-6*f*f+4)/6,(-3*f**3+3*f*f+3*f+1)/6,f**3/6],X=w(u-i),Z=w(v-j);let r=0;
 for(let b=0;b<4;b++)for(let a=0;a<4;a++){const k=(i+a+4095)*8192+j+b+4095;let q=kept.get(k);if(q===undefined)kept.set(k,q=of((i+a-1)*size,(j+b-1)*size));r+=X[a]*Z[b]*q;}return r;}
const steep=(e:number,at:number,wide:number)=>sm(at,at+wide,e);
/** Winding lines that run on for hundreds of metres, meet and part (where a noise is 0): metres to the nearest one, at most 44, as a smooth sheet. */
const lines=new Map<string,Map<number,number>>(),cuts=new Map<string,number[]>();
function valley(x:number,z:number,size:number,seed:number){const id=size+'_'+seed;let kept=lines.get(id);if(!kept)lines.set(id,kept=new Map());const n=(a:number,b:number)=>hills(a,b,size,seed)+.42*hills(a,b,size*.47,seed+100),B=48,S=3,
 /* where the line runs through a block of 48 m */block=(i:number,j:number)=>{const k=id+'_'+i+'_'+j;let l=cuts.get(k);if(!l){l=[];const m=B/S,v:number[]=[];for(let b=0;b<=m;b++)for(let a=0;a<=m;a++)v.push(n(i*B+a*S,j*B+b*S));for(let b=0;b<=m;b++)for(let a=0;a<=m;a++){const p=v[b*(m+1)+a];if(a<m){const q=v[b*(m+1)+a+1];if(p>0!==q>0)l.push(i*B+(a+p/(p-q))*S,(j*B+b*S));}if(b<m){const q=v[(b+1)*(m+1)+a];if(p>0!==q>0)l.push(i*B+a*S,j*B+(b+p/(p-q))*S);}}cuts.set(k,l);}return l;};
 return sheet(x,z,4,kept,(X,Z)=>{const i=Math.floor(X/B),j=Math.floor(Z/B);let r=44*44;for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const l=block(i+a,j+b);for(let k=0;k<l.length;k+=2){const q=(l[k]-X)**2+(l[k+1]-Z)**2;if(q<r)r=q;}}return Math.sqrt(r);});}
/** The wide bowl the Trench lies in: from its rim one looks down twice. */
const bowl=(x:number,z:number)=>{const a=x-806,b=z-404,u=a*.976+b*.219,v=a*.219-b*.976;return 15*sm(1.2,.5,Math.hypot(u/150,v/88));};
/** `d` = metres to the shore. */
const DEPTH:Record<AreaId,(x:number,z:number,d:number)=>number>={
 west(x,z,d){const e=d+24*hills(x,z,58,401)+9*hills(x,z,24,402),L=.12+.86*sm(-.45,.05,hills(x,z,80,404)),far=sm(20,70,e-46);
  let y=4.1+1.5*sm(12,40,d)+.9*hills(x,z,28,403)+39*((1-L)*steep(e,48,24)+L*(.46*steep(e,46,13)+.54*steep(e,77+6*hills(x,z,33,409),15)))+far*(4*hills(x,z,72,405)+1.8*hills(x,z,30,406));
  for(const [a,b,t,w,f] of TOWERS)y-=over(y,t,3)*stand(x,z,a,b,w,f,a);
  /* the far bank */const q=Math.abs(x+664-24*Math.sin(z/47)-14*hills(x,z,52,407)),k=sm(60,22,q)*sm(130,60,z)*sm(-190,-130,z);y-=Math.max(0,y-(12+6*hills(x,z,46,408)))*k;return y;},
 terraces(x,z,D){const /* the steps go down from the shore, and once more round a flat bank far out */bank=Math.hypot((x+545)*.80,z+452)*(1+.10*Math.sin(3*Math.atan2(z+452,x+545)+1))-70,d=soft(D,bank+34),w=13*hills(x,z,56,411)+6*hills(x,z,22,412),e=d+w,f=d+1.35*w,g=d+1.7*w,lip=(v:number,at:number)=>1.1*sm(at-9,at-2,v)*sm(at+3,at-1,v),cut=sm(19,7,valley(x,z,96,415))*sm(30,56,d);
  return 4+2.1*sm(9,24,d)+8.2*steep(e,31,10)+10*steep(f,64,13)-lip(e,31)-lip(f,64)+9*sm(98,150,g)+.8*hills(x,z,31,413)+cut*(8.5+2.5*hills(x,z,60,414));},
 bars(x,z,d){const e=d+9*hills(x,z,58,421)+4*hills(x,z,22,422),gap=sm(.12,.42,hills(x,z*.35,64,423));return 4+12*sm(17,33,e)-11.6*sm(42,56,e)*sm(86,70,e)*(1-gap)+5*sm(72,92,e)+1.2*hills(x,z,26,424);},
 knolls(x,z,d){const w=9*hills(x,z,44,431);let y=4.2+1*sm(9,20,d)+17*sm(26,50,d+w)+2.4*hills(x,z,60,432)+1.1*hills(x,z,24,433),up=0;const C=47,i=Math.floor(x/C),j=Math.floor(z/C);
  for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const I=i+a,J=j+b;if(hash(I,J,434)>.78)continue;const cx=(I+.22+.56*hash(I,J,435))*C,cz=(J+.22+.56*hash(I,J,436))*C,t=5+8*hash(I,J,437)**1.4,f=22+8*hash(I,J,438);up=Math.max(up,over(y,t,2)*stand(x,z,cx,cz,5,f,I*3+J));}return y-up;},
 lagoon(x,z,d){const e=d+8*hills(x,z,50,441)+4*hills(x,z,19,442),pass=sm(.34,.60,hills(x,z,48,445));
  return 4+.6*hills(x,z,27,443)-.8*sm(39,48,e)*sm(65,56,e)*(1-pass)+5.5*pass*sm(28,46,e)*sm(75,62,e)+19*sm(58,78,e)+4*sm(82,115,e)+3*hills(x,z,44,444)*sm(70,95,e);},
 holes(x,z,d){let y=4.2+1.9*sm(16,44,d+7*hills(x,z,40,454))+2.3*hills(x,z,58,451)+1.3*hills(x,z,27,452);
  for(const [a,b,t,w,f] of HOLES){const r=Math.hypot(x-a,z-b);if(r>f+34)continue;y-=1.8*sm(f+22,f+5,r)*sm(f-3,f+4,r);y+=Math.max(0,t-y)*sm(f+3,w,r*(1+.07*Math.sin(3*Math.atan2(z-b,x-a)+a)));}
  return y+21*sm(1078,1108,x+20*hills(x,z,60,453));},
 hills(x,z,d){const a=17*hills(x,z,70,461),b=17*hills(x,z,70,463),h=Math.sin((x+a)/23.5)*Math.cos((z+b)/25.5+.5)+.42*hills(x,z,30,462);return 4.6+(13.4-9.1*h)*sm(15,44,d+8*hills(x,z,36,464))+1.2*hills(x,z,21,465);},
 narrows(x,z,d){return 4.2+12.2*sm(12,29,d+4*hills(x,z,26,475))*(1-.62*Math.exp(-(((x-604)/15)**2))-.55*Math.exp(-(((x-706)/14)**2)))+1.2*hills(x,z,24,476);},
 ridge(x,z,d){const mid=1006+22*Math.sin(z/58+.6)+8*hills(x,z,52,471),q=x-mid,crest=6+6*sm(.3,1,Math.sin(z/33+1.1))+1.3*hills(x,z,24,473),rough=2.6*hills(x,z,36,472)+1.3*hills(x,z,17,474),
   y=q>0?crest+(41-crest)*(.45*sm(14,30,q)+.55*sm(46,72,q))+rough*sm(18,42,q):crest+(16.5-crest)*sm(15,38,-q)+9*sm(58,100,-q)+rough*sm(18,36,-q),near=4.4+1.4*sm(10,26,d),t=sm(26,54,d+8*hills(x,z,42,477));return near+(y-near)*t;},
 slope(x,z,d){const t=d+13*hills(x,z,66,481),a=Math.atan2(z-150,x-650),spur=Math.sin(a*14+1.6*hills(x,z,90,482)+.4),y=4.6+9*sm(22,52,t)+8*sm(55,108,t)+12*sm(126,206,t);return y-(1.4+6.2*sm(40,90,d))*(.5+.5*spur)*sm(22,60,d)*1.35+4*sm(60,140,d)+2*hills(x,z,30,483)+bowl(x,z)*sm(34,90,d);},
 dunes(x,z,d){return 4.4+1.6*sm(9,24,d)+7.0*sm(24,52,d+8*hills(x,z,48,494))+2.2*hills(x,z,60,491)+21*sm(0,26,z-(478+26*hills(x,z,84,492)+7*hills(x,z,27,493)));},
 gardens(x,z,d){const top=5.3+1.8*hills(x,z,42,501)+.9*hills(x,z,17,502),q=valley(x,z,86,503)+3*hills(x,z,23,505),deep=22+3*hills(x,z,64,506);return top+(deep-top)*sm(26,8,q)*sm(20,44,d)+20*sm(0,30,z-(524+22*hills(x,z,80,507)+8*hills(x,z,26,508)))*sm(8,26,q);},
 basin(x,z,d){const e=d+16*hills(x,z,72,511)+7*hills(x,z,27,512);let y=4.3+2.4*sm(10,34,d)+16*steep(e,52,17)+6*steep(e,104,20)+24*steep(e,166,38)+(3.6*hills(x,z,82,513)+2.2*hills(x,z,35,514))*sm(60,110,e);
  /* saddles from one mount to the next */const s=sm(27,9,valley(x,z,150,516));y-=Math.max(0,y-25-3*hills(x,z,50,517))*s*.92;
  let up=0;for(const [a,b,t,w,f] of MOUNTS){const k=stand(x,z,a,b,w,f,a+b);if(k>0)up=Math.max(up,over(y+1.5*hills(x,z,14,515),t,3)*k);}return y-up;}
};
/** The ground a landmark or a hidden place stands on is level: metres round its middle that stay so. */
const PADS=[...MARKS.filter(m=>m.kind!=='cave').map(m=>({x:m.x,z:m.z,r:m.kind==='ribs'||m.kind==='drill'||m.kind==='ship'?13:m.kind==='stack'?6*(m.s??1):m.kind==='anchor'?5:m.kind==='columns'||m.kind==='cup'?12:m.kind==='gate'?15:16})),...NOOKS.map(n=>({x:n.x,z:n.z,r:n.kind==='crown'?7:9}))] as {x:number;z:number;r:number}[];
/** Clearings between the reefs, with ground of their own: the Eel Garden, the Nursery's hill, the Sand Waves, the garden set by hand (seaFinds.ts, place.ts), and a slope east of the Nursery. Each was a level disc in a skirt of 13 m, a
 *  table with a hard edge (Dec 25 2026). Now it is a low hill with a wandering foot that runs out into the land round it over 30 m, and takes the walls there down with it. `y` = water over its middle, `fall` = how much deeper it is at its foot, `lean` = how it slopes, metres a metre (x, z). */
const RISES:readonly {x:number;z:number;r:number;y:number;fall:number;lean?:readonly [number,number]}[]=[{x:386,z:444,r:15,y:10.8,fall:.6},{x:-46,z:348,r:22,y:10.6,fall:3.2},{x:186,z:-300,r:22,y:12,fall:.8},{x:126,z:380,r:18,y:9.6,fall:.7},{x:56,z:340,r:4,y:9.2,fall:0,lean:[-.24,-.03]}],SKIRT=30;
/** Metres from the middle of a rise, as its wandering outline has it. */
const outAt=(p:{x:number;z:number},x:number,z:number)=>{const dx=x-p.x,dz=z-p.z,a=Math.atan2(dz,dx);return Math.hypot(dx,dz)*(1+.13*Math.sin(2*a+p.x)+.08*Math.sin(3*a+p.z))+5*hills(x,z,23,631);};
/** 0 = in one of those clearings (no corals crown their rims), 1 = away from them. */
export const clearOf=(x:number,z:number)=>{let k=1;for(const p of RISES)if(Math.abs(x-p.x)<p.r+34&&Math.abs(z-p.z)<p.r+34)k=Math.min(k,sm(p.r+4,p.r+20,outAt(p,x,z)));return k;};
/** Where the painting seen from the air has a reef, the ground comes up under it: a hill from the deep, so that its corals lie where one sees them from above (from 200 m off the shore on the painting is open sea, and the deep stays deep). 0..1, as a smooth sheet over a net of 11 m. */
const under=new Map<number,number>(),SHEET=11;
const lift=(x:number,z:number)=>sm(.18,.90,sheet(x,z,SHEET,under,(a,b)=>sm(-13,-3,reefInside(a,b))));
const level=new Map<number,number>();
function raw(x:number,z:number,d:number){const w=share(x,z).slice();let y=0;for(let k=0;k<w.length;k++)if(w[k]>.004)y+=w[k]*DEPTH[AREAS[k]](x,z,d);let s=0;for(let k=0;k<w.length;k++)if(w[k]>.004)s+=w[k];return y/s;}
/** 1 = the sea the plan of the reefs was drawn for, 0 = the far sea west, south and east of it. */
export const nearSea=(x:number,z:number)=>sm(-486,-424,x)*sm(1046,984,x)*sm(512,452,z);
/** Metres of water at a point `d` metres off the shore. `shore` tells the distance for another point (a landmark's middle). */
export function reliefAt(x:number,z:number,d:number,shore:(x:number,z:number)=>number){const b=beach(d);if(d<7)return b;let y=raw(x,z,d);/* the sea near the island, over which one flies most: the plan's reefs are hills from the deep, and the deep between them is not the abyss */const home=nearSea(x,z),seen=Math.max(home,sm(270,205,d));if(y>11&&seen>0){y-=over(y,28,6)*.58*seen;y-=over(y,17,6)*.94*lift(x,z)*seen;}
 for(let n=0;n<PADS.length;n++){const p=PADS[n],dx=x-p.x,dz=z-p.z;if(Math.abs(dx)>p.r+13||Math.abs(dz)>p.r+13)continue;const k=sm(p.r+13,p.r,Math.hypot(dx,dz));if(k<=0)continue;let l=level.get(n);if(l===undefined){l=0;for(let q=0;q<9;q++){const X=p.x+(q?Math.cos(q*.785)*p.r*.7:0),Z=p.z+(q?Math.sin(q*.785)*p.r*.7:0);l+=raw(X,Z,shore(X,Z))/9;}level.set(n,l);}y+=(l-y)*k;}
 for(const p of RISES){const dx=x-p.x,dz=z-p.z;if(Math.abs(dx)>p.r+SKIRT+22||Math.abs(dz)>p.r+SKIRT+22)continue;const o=outAt(p,x,z),k=sm(p.r+SKIRT,p.r-4,o);if(k>0)y+=(p.y+p.fall*sm(0,p.r+12,o)+(p.lean?Math.max(-4.4,Math.min(4,dx*p.lean[0]+dz*p.lean[1])):0)+.55*hills(x,z,15,633)+.22*hills(x,z,6.5,634)-y)*k;}
 return b+(y-b)*sm(7,17,d);}

// ---- Edges, tops and hollows: how much higher a place lies than the ground 12 m round it (m; under 0 in a hollow). Asked for every plant, so it is worked out once on a net of 4 m.
const NET=4,RING=3,nodes=new Map<number,number>(),bulge=new Map<number,number>(),key=(i:number,j:number)=>(i+4096)*8192+j+4096;
export function crownAt(x:number,z:number,shore:(x:number,z:number)=>number){const at=(i:number,j:number)=>{const k=key(i,j);let y=nodes.get(k);if(y===undefined){const X=i*NET,Z=j*NET;nodes.set(k,y=reliefAt(X,Z,shore(X,Z),shore));}return y;},
  of=(i:number,j:number)=>{const k=key(i,j);let c=bulge.get(k);if(c===undefined){const o=at(i,j);c=0;for(const [a,b] of [[RING,0],[-RING,0],[0,RING],[0,-RING],[2,2],[-2,2],[2,-2],[-2,-2]])c+=(Math.max(-9,Math.min(9,at(i+a,j+b)-o)))/8;bulge.set(k,c);}return c;},
  u=x/NET,v=z/NET,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;return(of(i,j)*(1-a)+of(i+1,j)*a)*(1-b)+(of(i,j+1)*(1-a)+of(i+1,j+1)*a)*b;}
const tilts=new Map<number,number>();
/** How steep the landscape is round a place, metres a metre. */
export const tiltAt=(x:number,z:number,shore:(x:number,z:number)=>number)=>sheet(x,z,10,tilts,(a,b)=>{const y=(p:number,q:number)=>reliefAt(p,q,shore(p,q),shore);return Math.hypot(y(a+5,b)-y(a-5,b),y(a,b+5)-y(a,b-5))/10;});
