/**
 * ONE PLAN for the outer reef (owner, Dec 24 2026: the coral must not look like a pattern "and needs to match with the underwater world ... little canyons, reefs on both sides you can swim through").
 * The ocean's surface draws it (REEF_PLAN_GLSL, seaSurfText.ts) and the world under water raises its walls from it (reefPlanAt): what one sees from the air is what stands below.
 * mass > 0 = reef, the more the taller; winding sandy lanes (|lane| small) cut through it, so a lane has a reef on both sides. Pure, in island metres; no picture, no read.
 * Long winding double walls with a sandy lane between them (a canyon to swim through), wide torn reefs with small lagoons inside, and between all that open plains of bare sand (owner: "some areas where it's just flat sand").
 * Eight bent waves whose lengths share no common step: nothing repeats within the sea. CHANGE A NUMBER HERE ONLY: both worlds follow (tests/reef-plan.cjs).
 */
const A=[.013,.017,.031,.036],B=[.009,-.007,.022,-.025],C=[.014,.019,.052,.083],Q=[.013,-.010,.021,-.047],E=[1.5,1.6,6.5,7.7],WIDE=1.6,TEAR=[.45,.4],/** How the reef follows the sand lanes: OUT x + IN / x over the distance x to a lane's middle. It ends towards the open sand, and is cut through all along the lane, whatever else says reef (a canyon under water, reef on both sides). */OUT=3.6,IN=.262,MORE=2.29;
const f=(n:number)=>{const s=String(n);return s.includes('.')?s:s+'.';},v=(a:readonly number[])=>`vec4(${a.map(f).join(',')})`;
/** In: vWaterXZ. Out: float reef (over 0 = coral; up to about 2.5 in the heart of a big one), vec4 w. */
export const REEF_PLAN_GLSL=`vec4 w=sin(vWaterXZ.xyxy*${v(A)}+vWaterXZ.yxyx*${v(B)});float reef=w.x*w.y*${f(WIDE)};w=sin(vWaterXZ.xyxy*${v(C)}+vWaterXZ.yxyx*${v(Q)}+w.wzyx*${v(E)});w.x=abs(w.x+.8*w.y)+.01;reef+=dot(w.xzw,vec3(-${f(OUT)},${TEAR}))-${f(IN)}/w.x+${f(MORE)};`;/* one dot of three, not a dot of two and a product: two steps less a pixel, the island's far view had one too many (tests/sea-surf.cjs) */
export function reefPlanAt(x:number,z:number){const a=(i:number)=>i%2?Math.sin(z*A[i]+x*B[i]):Math.sin(x*A[i]+z*B[i]),b=(i:number)=>Math.sin((i%2?z:x)*C[i]+(i%2?x:z)*Q[i]+a(3-i)*E[i]);
 const L=Math.abs(b(0)+.8*b(1))+.01;return a(0)*a(1)*WIDE+b(2)*TEAR[0]+b(3)*TEAR[1]-L*OUT-IN/L+MORE;}
/** 0 in the middle of a lane, more to both sides (the bake keeps every canyon wide enough to swim). */
export function reefLaneAt(x:number,z:number){const a=(i:number)=>i%2?Math.sin(z*A[i]+x*B[i]):Math.sin(x*A[i]+z*B[i]);return Math.abs(Math.sin(x*C[0]+z*Q[0]+a(3)*E[0])+.8*Math.sin(z*C[1]+x*Q[1]+a(2)*E[1]));}
