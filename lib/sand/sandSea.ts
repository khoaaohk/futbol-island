/**
 * SANDCASTLE (SAND-3, Dec 21 2026, `lag_sand`): the endless sea. PURE, seeded (tests/sand-sim.cjs repeats it).
 * Owner: "be creative with the waves coming in ... more natural and different speeds, not all the same speeds". So there are no
 * rounds: one wave after another for ever, and every wave has its own height, speed, rise / stay / drain time, gap to the next one,
 * angle to the shore and uneven crest. The mood wanders (choppy, rolling, a bigger one, a lull) without a pattern to count.
 * The sim (sandSim.ts) holds its sea edge at `at`'s levels; the water on the beach itself is the sim's own physics.
 * Cost: a pool of POOL waves, their per-column shapes worked out once when a wave is born; no allocation in `at`.
 */
import {openFeel} from './sandPhysicsCore';
export type SandWave={/** seconds at which its foot reaches the beach (the middle of the plot) */t0:number;/** peak above the sea at rest (m) */height:number;
 /** how fast the front travels (m/s) */speed:number;rise:number;hold:number;fall:number;/** radians to the shore */angle:number;/** a bigger one: it can take a bite */big:boolean;
 /** seconds after the wave before it */gap:number;/** asked for with the Wave button: its strength 0..1 (left out = the sea's own) */sent?:number};
export const SEA_GENTLE_S=30;
/** The highest the sea may stand over its rest level (m), overlapping waves included. */
export const SEA_TOP=1.5;
/** The Wave button (owner: "hold to make it stronger", "less you hold the less strong"): one wave from the open sea. `k` 0 = a tap, a gentle
 * one like the sea's own; a third (1 s) = medium; two thirds (2 s) = big, breaks walls; 1 (3 s) = a giant that runs over the whole beach,
 * stays a moment and drains. Its foot reaches the beach `lead` s after the release (it shows offshore after about half a second); `rest` s
 * until the next. The giant stands about 0.4 m deep at the plot's back edge, which is open (SAND-6). */
export function sentWave(k:number){const q=Math.max(0,Math.min(1,k)),mix=(a:number,b:number)=>a+(b-a)*q,speed=mix(1.1,1.9);
 return {height:mix(.32,.9)+.42*q*q*q*q/* SAND-6: only the last second makes the giant: it stands over the whole plot */,speed,rise:mix(.8,1.3),hold:.2+3*q*q*q,fall:mix(1.6,2.8),lead:2.2/speed+.5,rest:mix(2,8)};}
/** Seconds of holding for a full wave. */
export const CHARGE_S=3;
/** How far the sea draws back while a full wave is being charged (m). */
export const DRAW_BACK=.07;
const POOL=8;
export function seaRandom(seed:number){let a=seed>>>0;return ()=>{a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
/** The next wave after `prev`. `mood` 0 = flat calm .. 1 = the bigger waves are about. */
function nextWave(rnd:()=>number,prev:SandWave|null,mood:number,gentle:boolean,lull:boolean):SandWave{
 const r=(a:number,b:number)=>a+(b-a)*rnd();
 for(let k=0;;k++){
  const big=!gentle&&!(prev?.big)&&rnd()<.01+.16*mood*mood,mid=!big&&rnd()<.25+.4*mood;
  const height=gentle?r(.15,.32):big?r(.48,.6):mid?r(.34,.52):r(.17,.34),
   // choppy (short, steep, quick) .. rolling (long and slow): independent of the height, so small ones can race and big ones stroll
   roll=rnd(),speed=r(1.1,1.9)+(1-roll)*1.9+height*.7,rise=.5+roll*1.3+r(0,.3),hold=.15+roll*(big?.7:1.2)+r(0,.25),fall=1.2+roll*1.7+r(0,.6),
   gap=lull?r(7,9):Math.max(3,Math.min(9,r(3,5.2)+roll*1.8+(big?1:0))),angle=(rnd()<.5?-1:1)*r(.02,.17);
  const w={t0:prev?prev.t0+gap:.4,height,speed,rise,hold,fall,angle,big,gap:prev?gap:0};
  if(!prev||k>20)return w;
  // never two neighbours alike
  const far=(a:number,b:number,s:number)=>Math.abs(a-b)/s;
  if(far(w.height,prev.height,.1)+far(w.speed,prev.speed,.6)+far(w.rise+w.hold+w.fall,prev.rise+prev.hold+prev.fall,.9)+far(w.gap,prev.gap,.9)>2.2
   &&far(w.speed,prev.speed,1)>.15)return w;}}
const ease=(x:number)=>x<=0?0:x>=1?1:x*x*(3-2*x);

export function createSea(seed:number,cols:number,width:number,gentleFor=SEA_GENTLE_S){
 const F=openFeel(),/** SAND-14: this beach's own sea: the same endless variety, higher or lower, longer or shorter, closer or further apart */own=(w:SandWave):SandWave=>({...w,height:.15+(w.height-.15)*F.height,rise:w.rise*F.long,hold:w.hold*F.long,fall:w.fall*F.long,angle:w.angle*F.slant});
 const rnd=seaRandom(seed),pool=Array.from({length:POOL},()=>({w:null as SandWave|null,/** seconds each column is late */lag:new Float32Array(cols),/** each column's share of the height */gain:new Float32Array(cols),end:0}));
 let prev:SandWave|null=null,mood=.35,lull=false,born=0,restTo=-99,/** 0..1: how much of a wave the player is holding back; `drawn` follows it */charge=0,drawn=0,was=0,last:SandWave|null=null,next=nextWave(rnd,null,0,gentleFor>0,false);
 function spawn(w:SandWave){let s=pool[0];for(const q of pool){if(q.w===null){s=q;break;}if(q.end<s.end)s=q;}s.w=w;born++;last=w;let late=0;
  const k1=.35+rnd()*.4,k2=.9+rnd()*.8,k3=.25+rnd()*.35,k4=.8+rnd()*.7,p1=rnd()*6.283,p2=rnd()*6.283,p3=rnd()*6.283,p4=rnd()*6.283,a1=.18+rnd()*.3,a2=.08+rnd()*.14,b1=.08+rnd()*.1,b2=.03+rnd()*.06;
  for(let x=0;x<cols;x++){const m=(x+.5)/cols*width;s.lag[x]=(m-width/2)*Math.tan(w.angle)/w.speed+a1*Math.sin(m*k1+p1)+a2*Math.sin(m*k2+p2);
   s.gain[x]=1+b1*Math.sin(m*k3+p3)+b2*Math.sin(m*k4+p4)-(b1+b2)*.4;late=Math.max(late,s.lag[x]);}
  if(w.sent!==undefined)for(let x=0;x<cols;x++)s.gain[x]=1+(s.gain[x]-1)*.35;
  s.end=late+w.t0+w.rise+w.hold+w.fall+1;}
 function schedule(){const p=next;prev=p;
  // the mood drifts at random; now and then (more likely after a bigger one) the sea takes a breath
  mood=Math.max(0,Math.min(1,mood+(rnd()-.5)*.55+(.42-mood)*.12));if(p.big)mood*=.55;
  lull=!lull&&rnd()<(p.big?.5:.09);next=nextWave(rnd,prev,mood,p.t0<gentleFor-3,lull);if(F.gap!==1){next.gap*=F.gap;next.t0=p.t0+next.gap;}}
 /** Bring in the waves that are due by time t (born early: the offshore part arrives first). */
 function advance(t:number){const dt=Math.max(0,Math.min(.2,t-was));was=t;drawn+=(charge-drawn)*Math.min(1,dt*2.5);while(next.t0-2.6<=t){spawn(own(next));schedule();}for(const s of pool)if(s.w!==null&&t>s.end)s.w=null;}
 const ready=(t:number)=>t>=restTo;
 /** Send one wave of `strength` 0..1 at time t. False (and nothing happens) while the last one rests: they cannot be stacked into a flood. */
 function bigWave(t:number,strength=1):boolean{charge=0;if(!ready(t))return false;const {lead,rest,...w}=sentWave(strength);restTo=t+rest;
  spawn({...w,t0:t+lead,angle:(rnd()-.5)*.12,big:true,gap:0,sent:Math.max(0,Math.min(1,strength))});return true;}
 /** Height over the rest level at column x and `off` metres offshore of the beach's foot (negative = inland), at time t. */
 function at(t:number,x:number,off:number){let q=0,top=0;
  for(let k=0;k<POOL;k++){const s=pool[k],w=s.w;if(w===null)continue;const u=t-w.t0-s.lag[x]+off/w.speed;if(u<=0)continue;const v=u-w.rise-w.hold;if(v>=w.fall)continue;
   const a=w.height*s.gain[x]*(u<w.rise?ease(u/w.rise):v<=0?1:1-ease(v/w.fall));if(w.sent===undefined)q+=a*a;else if(a>top)top=a;/* a sent wave does not add to the others: the higher one shows */}
  const own=q===0?0:Math.sqrt(q),a=own>top?own:top;return (a>SEA_TOP?SEA_TOP:a)-drawn*DRAW_BACK;}
 /** how hard the sent wave on the beach bites, 0..1: nothing below a 1 s hold, then steeply up */
 const force=(t:number)=>{let f=0;for(const s of pool){const w=s.w;if(w===null||w.sent===undefined||t<w.t0||t>s.end)continue;const k=Math.max(0,(w.sent-.3)/.7),v=t-w.t0-w.rise-w.hold;f=Math.max(f,k*k*(v>0?1-ease((v-1)/w.fall):1))/* it bites until the water has nearly gone: what still stands then goes soft too */;}return f;};
 return {advance,at,force,bigWave,ready,/** the player holds a wave back (0 = let go of without sending): the sea draws back a little */hold(k:number){charge=Math.max(0,Math.min(1,k));},/** 0..1, smoothed: for the far sea's swell */get drawn(){return drawn;},/** is any wave on its way in or draining at time t */active(t:number){if(drawn>.02||charge>0)return true;for(const s of pool)if(s.w!==null&&t<s.end&&t>s.w.t0-3.2)return true;return false;},
  /** the wave born last, and how many so far */get last(){return last;},get born(){return born;}};
}
export type SandSea=ReturnType<typeof createSea>;
