/**
 * The rhythm of the sea (SAND-3, Dec 21 2026; its own file since ISLAND-SEA, Dec 22 2026): which wave comes next, how big, how fast, how long it stays. PURE, seeded, no imports.
 * ONE source for the sand castle's sea (sandSea.ts, simulated) and the main island's beaches (lib/graphics/islandSea.ts, drawn), so both beaches breathe the same way.
 */
export type SandWave={/** seconds at which its foot reaches the beach (the middle of the plot) */t0:number;/** peak above the sea at rest (m) */height:number;
 /** how fast the front travels (m/s) */speed:number;rise:number;hold:number;fall:number;/** radians to the shore */angle:number;/** a bigger one: it can take a bite */big:boolean;
 /** seconds after the wave before it */gap:number;/** asked for with the Wave button: its strength 0..1 (left out = the sea's own) */sent?:number};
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
export const ease=(x:number)=>x<=0?0:x>=1?1:x*x*(3-2*x);
/** Wave after wave: `next` is the one to come, `schedule` takes it and makes the one after. `gap` = this beach's own share of the time between waves. */
export function createRhythm(rnd:()=>number,gentleFor:number){
 let prev:SandWave|null=null,mood=.35,lull=false,next=nextWave(rnd,null,0,gentleFor>0,false);
 return {get next(){return next;},schedule(gap=1){const p=next;prev=p;
  // the mood drifts at random; now and then (more likely after a bigger one) the sea takes a breath
  mood=Math.max(0,Math.min(1,mood+(rnd()-.5)*.55+(.42-mood)*.12));if(p.big)mood*=.55;
  lull=!lull&&rnd()<(p.big?.5:.09);next=nextWave(rnd,prev,mood,p.t0<gentleFor-3,lull);if(gap!==1){next.gap*=gap;next.t0=p.t0+next.gap;}}};
}
