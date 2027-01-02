// THE CAVE'S OUTLINES (Jan 2 2027; Khoa: "irregular and more natural, not as perfectly round"): the broken arch, the pool with its bays, the uneven hall with its chimney, the swelling throat, and what widens the ways below.
// One source: cavePlan.ts answers with these, and through it the walk, the swimming, the lens, the hole in the cliff, the meshes, the light and the tests. Pure sums out of small tables, nothing made per call. Island metres; w = metres over the water line.
const clamp=(t:number)=>t<0?0:t>1?1:t,soft=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);},far=(a:number,b:number)=>Math.sqrt(a*a+b*b),TAU=Math.PI*2;
/** Round an angle: made once, read by turning; never a corner in it. */
const ROUND=512,table=(f:(a:number)=>number)=>Float64Array.from({length:ROUND},(_,i)=>f(i/ROUND*TAU)),read=(t:Float64Array,a:number)=>{let k=a/TAU*ROUND;k-=Math.floor(k/ROUND)*ROUND;const i=Math.floor(k),f=k-i;return t[i%ROUND]*(1-f)+t[(i+1)%ROUND]*f;};
/** A hill of height 1 at angle `at`, `wide` rad to each side. */
const hill=(a:number,at:number,wide:number)=>{let d=(a-at)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return Math.exp(-d*d/(wide*wide));};
const at=(x:number,z:number)=>Math.atan2(z,x);

// ---- the way in: a break in the cliff, not an arch (Khoa, Jan 1 2027: "more jagged and irregular"). ARCH is the room one walks and looks in: how high it is at u (metres along the cliff from its middle). RIM is the broken edge that is drawn
// round it: a low left side that leans in, a tooth, the high part far to the right, and a right side that steps back in ledges; with undercuts, so it is a line and no height
export const HALF=5.25;
const ARCH:readonly (readonly [number,number])[]=[[-5.25,.9],[-5.05,2.7],[-4.78,3.55],[-3.55,3.7],[-3.3,4.1],[-2.4,4.25],[-2.15,5.15],[-1.3,5.05],[-1.1,4.45],[-.55,4.55],[-.35,6.1],[.55,6.45],[.85,7.6],[1.9,8.45],[2.75,8.1],[2.98,7.0],[3.7,6.8],[3.95,5.65],[4.7,5.3],[4.95,3.5],[5.25,.9]];
/** The edge as it is drawn, from foot to foot: u, w. Always outside ARCH. */
export const RIM:readonly (readonly [number,number])[]=[[-5.35,-.32],[-5.62,.75],[-5.28,1.35],[-5.52,2.05],[-5.12,2.78],[-5.24,3.42],[-4.68,3.80],[-3.66,3.86],[-3.84,4.34],[-3.05,4.40],[-2.46,4.50],[-2.74,5.22],[-2.05,5.48],[-1.30,5.22],[-1.06,4.60],[-.60,4.72],[-.62,6.20],[-.20,6.62],[.50,6.66],[.66,7.72],[1.20,8.12],[1.75,8.95],[2.35,8.62],[2.95,8.28],[3.28,7.62],[3.12,7.16],[3.95,7.05],[4.55,6.50],[4.30,5.86],[5.05,5.72],[5.85,5.28],[5.45,4.55],[6.45,4.22],[6.70,3.05],[5.85,2.78],[6.10,1.72],[5.42,1.48],[5.62,.75],[5.35,-.32]];
/** A second gap beside it: a window to the left, through the side of the way in. Its edge in the cliff. */
export const WINDOW:readonly (readonly [number,number])[]=[[-6.95,2.05],[-7.45,2.55],[-7.95,2.62],[-7.50,3.55],[-7.72,4.35],[-7.05,5.25],[-6.72,4.45],[-6.28,4.20],[-6.50,3.35],[-6.22,2.60]];
/** The crack that runs on up into the cliff, out of the highest corner of the way in, in one piece: it never goes further to a side than it is wide: u, w, half its width. */
export const CRACK:readonly (readonly [number,number,number])[]=[[1.72,8.40,.74],[1.98,8.98,.55],[1.80,9.46,.45],[2.14,9.96,.37],[2.02,10.42,.29],[2.36,10.94,.21],[2.30,11.38,.14],[2.56,12.0,.03]];
/** What has fallen before the way in, and holds who walks on the beach: u, v, radius, height. */
export const FALLEN:readonly (readonly [number,number,number,number])[]=[[-7.85,-.55,1.25,1.75],[-9.25,-1.45,.8,.85],[-5.85,-2.25,.48,.5],[6.25,-2.75,.85,1.25]];
const ARCHES=420,TOP=Float64Array.from({length:ARCHES+1},(_,i)=>{const u=-HALF+i/ARCHES*2*HALF;let k=1;while(k<ARCH.length-1&&ARCH[k][0]<u)k++;const a=ARCH[k-1],b=ARCH[k],t=clamp((u-a[0])/(b[0]-a[0]));return a[1]+(b[1]-a[1])*(t*.45+.55*t*t*(3-2*t));});
/** NaN beside it. */
export const archTop=(u:number)=>{if(!(u>-HALF&&u<HALF))return NaN;const k=(u+HALF)/(2*HALF)*ARCHES,i=Math.min(ARCHES-1,Math.floor(k));return TOP[i]+(TOP[i+1]-TOP[i])*(k-i);};
/** How far from the throat's middle one walks (as u at the arch). */
export const SIDE=4.5;
/** The smallest outline without a hollow: what is cut out of the cliff; the lip's own stone fills it in again to the real edge. */
const hull=(l:readonly (readonly [number,number])[])=>{const p=[...l].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),half=(q:readonly (readonly [number,number])[])=>{const o:(readonly [number,number])[]=[];for(const c of q){while(o.length>1){const a=o[o.length-2],b=o[o.length-1];if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<=1e-9)o.pop();else break;}o.push(c);}o.pop();return o;};return[...half(p),...half([...p].reverse())].reverse();};
/** Each clockwise when one looks into the rock: the way in, the window, the pieces of the crack. */
export const ARCH_HULL=hull([...RIM.map(([u,w])=>[u*1.008,w+.06] as const),[-5.5,-4],[5.5,-4]]);
export const WINDOW_HULL=hull(WINDOW);
export const CRACK_HULLS=CRACK.slice(1).map((b,i)=>{const a=CRACK[i];return hull([[a[0]-a[2],a[1]-.03],[a[0]+a[2],a[1]-.03],[b[0]+b[2],b[1]],[b[0]-b[2],b[1]]]);});
/** How far inside an outline (u, w) lies (below 0 = outside), metres. */
export const within=(h:readonly (readonly [number,number])[],u:number,w:number)=>{let m=99;for(let i=0;i<h.length;i++){const a=h[i],b=h[(i+1)%h.length],x=b[0]-a[0],y=b[1]-a[1];m=Math.min(m,(y*(u-a[0])-x*(w-a[1]))/Math.sqrt(x*x+y*y));}return m;};

// ---- the throat behind it: it bends to the right, draws together and lifts again before the hall. At the front (v < .5) it is the arch itself
const bump=(v:number,c:number,w:number)=>{const d=(v-c)/w;return d*d<1?(1-d*d)*(1-d*d):0;};
export const throatMid=(v:number)=>v<.5?0:.85*bump(v,6.5,6);
export const throatWide=(v:number)=>v<.5?1:1-.13*bump(v,4.2,3.7)+.08*bump(v,10.5,4);
export const throatTall=(v:number)=>v<.5?1:1-.13*bump(v,5,4.5);
/** u as it would be at the arch. */
export const throatU=(u:number,v:number)=>(u-throatMid(v))/throatWide(v);
export const throatTop=(u:number,v:number)=>archTop(throatU(u,v))*throatTall(v);

// ---- the hall: an oval pulled out and pushed in. Angles are the oval's own: 0 east, pi/2 south (the arch lies at 1.9), pi west, -pi/2 the back
export const HALL={x:-428.7,z:-225,rx:16,rz:13.6,roof:12,walk:.9} as const;
/** The alcove in the back to the right, seen from the arch. */
export const ALCOVE=-.72;
const LOBE=table(a=>.985+.035*Math.sin(2*a+.9)+.030*Math.sin(3*a+2.1)+.016*Math.sin(5*a+.4)+.15*hill(a,ALCOVE,.25)-.085*hill(a,-.17,.20)-.085*hill(a,-1.32,.20)+.06*hill(a,-2.05,.30)-.07*hill(a,2.85,.22)-.06*hill(a,.85,.25));
export const lobe=(a:number)=>read(LOBE,a);
export const hallQ=(x:number,z:number)=>{const X=(x-HALL.x)/HALL.rx,Z=(z-HALL.z)/HALL.rz;return X===0&&Z===0?0:far(X,Z)/read(LOBE,at(X,Z));};
/** The chimney the day falls in by: its middle, how wide, how high its end. */
export const CHIMNEY={x:-432.4,z:-223.4,r:2.7,up:5} as const;
/** How high the roof would be at (x, z) if the wall were far: low in the west, a hollow over the pool, the chimney. */
export const hallHigh=(x:number,z:number)=>{const c=far(x-CHIMNEY.x,z-CHIMNEY.z)/CHIMNEY.r,l=c*c;return 11.3-2.9*soft(-434.5,-444,x)-1.5*soft(-420,-413,x)+.55*Math.sin(x*.55+1.1*Math.sin(z*.4))+.45*Math.sin(z*.62+x*.21)+(l<6?CHIMNEY.up*Math.exp(-l*l):0);};
export const hallDome=(x:number,z:number)=>{const q=hallQ(x,z);return q<1?hallHigh(x,z)*Math.sqrt(1-Math.pow(q,2.6)):NaN;};

// ---- the pool: bays, tongues of rock between them, and two places where stones stand in the water
export const POOL={x:-428,z:-226} as const;
const POOLR=table(a=>5.95+.50*Math.sin(2*a+.5)+.42*Math.sin(3*a-1.3)+.20*Math.sin(5*a+1.1)+.10*Math.sin(8*a)-1.05*hill(a,-.88,.20)-.85*hill(a,2.55,.17)-.55*hill(a,.62,.14)+.35*hill(a,1.15,.25));
export const poolRadius=(a:number)=>read(POOLR,a);
/** The pool's radius toward (x, z). */
export const poolToward=(x:number,z:number)=>read(POOLR,at(x-POOL.x,z-POOL.z));
/** Metres to the rim from inside (below 0: outside), told square to the rim, not along the radius. */
export const poolInset=(x:number,z:number)=>{const X=x-POOL.x,Z=z-POOL.z,a=at(X,Z),r=read(POOLR,a),g=(read(POOLR,a+.03)-read(POOLR,a-.03))/.06/r;return (r-far(X,Z))/Math.sqrt(1+g*g);};
/** Where a shelf of rock lies a hand under the water, to step in from (toward the arch and the west bay): 0..1. */
export const shelf=(x:number,z:number)=>{const a=at(x-POOL.x,z-POOL.z);return Math.max(hill(a,1.75,.55),.9*hill(a,-2.3,.38));};

/** What stands in the hall and holds who walks or swims (round, x, z, radius, its height over the water): the mossy block with the ball, the stones in the water, the boat (two), the shelf with the lantern, which has its back to the wall. Each of the others leaves a way past it on one side at least. */
export const BLOCKS:readonly (readonly [number,number,number,number])[]=[[-424.05,-230.75,1.35,1.5],[-432.9,-222.7,.85,1.3],[-422.9,-222.3,.7,.8],[-424.35,-226.9,.62,.5],[-424.2,-225.5,.62,.5],[-416.35,-234.1,.95,1.6]];
/** The boat lies between the fourth and the fifth: its middle, the way its bow points (rad, 0 = east, toward its stone). */
export const BOAT={x:-424.28,z:-226.2,yaw:1.46} as const;
/** The day comes in up here and falls down there: the block with the ball, half in the water. */
export const SUN={from:[-432.4,15.2,-223.4],to:[-424.2,1.0,-230.4],r:2.15} as const;
/** The lantern in the alcove. */
export const LAMP=[-416.35,1.75,-234.1] as const;
/** The lit shell in the Dressing Room, at the end of its bench. */
export const ROOM_LAMP=[-412.75,1.50,-175.12] as const;
export const blocked=(x:number,z:number,r=0)=>{for(let i=0;i<BLOCKS.length;i++){const b=BLOCKS[i],X=x-b[0],Z=z-b[1],q=b[2]+r;if(X*X+Z*Z<q*q)return i;}return -1;};

// ---- below: only ever wider than the plan's points say. Nothing at the mouth in the north shore (its lip and the sea's own rules are made to measure), and round the pool its own outline
const E={x:-407.6,z:-246.6} as const,L={x:-416,z:-178} as const;
/** Metres the walls stand further out here, and the roof (x .8) higher. */
export const widen=(x:number,z:number)=>{const e=far(x-E.x,z-E.z);if(e<7)return 0;const l=far(x-L.x,z-L.z);if(l<7)return 0;/* (nor at the Dressing Room, whose roof is open as far as its own round) */const s=Math.sin(x*.43+1.9*Math.sin(z*.21))*Math.sin(z*.39+1.3*Math.sin(x*.17)+.8),k=.5+.5*s;return 1.25*k*k*soft(7,13,e)*soft(7,11,l)*soft(-1,-6,(x-E.x)*.567-(z-E.z)*.823)/* (and not past the line on which the sea begins) */;};
/** ... and at the pool: its outline against the plan's own 6 m. */
export const poolWiden=(x:number,z:number,half:number)=>{const X=x-POOL.x,Z=z-POOL.z,d=far(X,Z);return d>10?0:(read(POOLR,at(X,Z))-half)*(1-soft(6.5,10,d));};
/** Columns of stone that stand from floor to roof in the large caverns: x, z, radius; well beside the ways. */
export const PILLARS:readonly (readonly [number,number,number])[]=[[-398,-198,1.45],[-381.5,-173.2,1.6],[-379.2,-210.9,1.2]];
/** The Silver Gate: the stone goal across the way out (caveDress.ts draws it; the lens keeps under its bar). */
export const GOAL=(()=>{const x=-385.6,z=-224.4,l=Math.hypot(16,13);return{x,z,ox:-16/l,oz:-13/l,half:3.9,bar:-5.05} as const;})();
