/**
 * SANDCASTLE (SAND-8, Dec 21 2026, `lag_sand`): the sound of the sea and of the sand. Owner: "add sound for the waves and digging".
 * All synthesis (filtered noise + envelopes), no files. Loaded with the sand room only.
 *  - Context: the page's shared one for views that cover the island (konbiniSound.ts; the island's own context is suspended under the
 *    cover, and wakes / suspends itself on tab changes, so it cannot be borrowed). Same bus level and mute / volume settings as the island.
 *  - ONE fixed graph, built when the room opens, thrown away when it closes: a stroke or a wave only moves its parameters. No node is made
 *    after `open`, no timers while playing, no analyser, at most one glide per wave phase / scoop (never one per frame).
 *  - The sea is heard from the sim's own waves (sandSea.ts): each one swells in, breaks, runs up and hisses back at ITS times and size, and
 *    every phase waits for the sea's clock, so sound and picture cannot drift apart. Under them a quiet bed whose level, colour and rate wander.
 *  - Clicks: every parameter goes through `glide`, which knows its own value at any time and only ever draws straight lines from it.
 *  - Suspended with the tab hidden and on close (context.suspend: the audio thread sleeps); nothing at all is built while muted.
 */
import {getSoundVolume,isSoundEnabled} from '../games/sound';
import {ISLAND_SFX_MASTER,UI_CLICK} from '../audio/islandSound';
import {konbiniAudioContext,KONBINI_UNLOCK_EVENTS} from '../konbini/konbiniSound';

const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a:number,b:number,k:number)=>a+(b-a)*k;
/** The mix, before the limiter and the island's effects level (ISLAND_SFX_MASTER x volume). Change loudness here. */
export const SAND_MIX={/* owner, Dec 21: the water calmer and quieter (was bed .15, wave 1.15, deep 1.15, foam .6, swell .85, and brighter) */bed:.09,wave:.52,deep:.6,foam:.24,swell:.45,stroke:.85,hit:.85,thump:.5,pop:.16,/** nothing leaves the mix louder than this */ceiling:.9} as const;

export type SoundWave={t0:number;height:number;speed:number;rise:number;hold:number;fall:number;sent?:number};
/** What one wave sounds like. Times are seconds of the sea's clock. */
export function waveSound(w:SoundWave){const size=clamp((w.height-.12)/.7),quick=clamp((w.speed-1.1)/2.9);
 return {size,/** loudness of the break */body:mix(.12,1,Math.pow(size,1.25))*(1+.05*quick),/** the low boom: bigger ones only */deep:Math.pow(clamp((size-.3)/.7),1.4),/** hiss of the foam */foam:mix(.3,1,Math.pow(size,.8)),
  /** colour of the break (Hz): small and quick = light, big and slow = dark */bright:mix(1700,850,size)*mix(.9,1.15,quick),foamHz:mix(4200,2900,size),
  // measured on the sim (_recovery-nov20/sand8/timing.cjs): white water peaks 1.2-1.7 s after the foot arrives, the sheet turns about .6 s after the level has fallen
  from:w.t0-mix(.6,1.3,size),breakAt:w.t0+.2,peakAt:w.t0+w.rise+mix(.25,.4,size)-.15*quick,turnAt:w.t0+w.rise+w.hold+w.fall+mix(.4,1,size),endAt:w.t0+w.rise+w.hold+w.fall+mix(1.8,3.4,size)};}
export type SoundTool='tower'|'wall'|'dig'|'pile'|'smooth'|'flag';
/** What a moving tool sounds like: `speed` m/s on the sand, `wet` 0..1, `water` m deep. Null = this tool is silent until it lands. */
export function strokeSound(tool:SoundTool,speed:number,wet:number,water:number){const v=clamp(speed/3),slosh=clamp((water-.015)/.07),damp=Math.max(clamp(wet),slosh);
 const k=(every:number,peak:number,floor:number,hz:number,rate:number,body:number)=>({/** seconds of one scoop */every,peak:peak*(1-.55*slosh),/** what is left between two */floor,hz:hz*mix(1,.42,damp),rate:rate*mix(1,.62,damp),body:body*mix(1,2.1,damp)*peak,slosh:slosh*mix(.45,1,v)});
 if(tool==='dig')return k(mix(.46,.15,v),mix(.42,1,v),.3,mix(2300,3900,v),mix(.75,1.3,v),.5);
 if(tool==='pile')return k(.24,.5,.72,4300,1.15,.14);
 if(tool==='smooth')return k(mix(.55,.24,v),speed<.05?.05:mix(.18,.6,v),.45,mix(3000,4600,v),mix(.9,1.3,v),.3);
 if(tool==='wall')return k(mix(.34,.16,v),speed<.05?0:mix(.14,.4,v),.5,mix(3200,4200,v),mix(.6,.95,v),.12);
 return null;}

/** One parameter, moved in straight lines only. It keeps its own copy of the line, so a new move starts exactly where the old one is
 * (reading `param.value` in the middle of a ramp differs between browsers). */
function glide(p:AudioParam,start:number,now:()=>number){
 const T=[0],V=[start];p.setValueAtTime(start,0);
 const at=(t:number)=>{let i=T.length-1;while(i>0&&T[i]>t)i--;if(i===T.length-1)return V[i];return V[i]+(V[i+1]-V[i])*(t-T[i])/(T[i+1]-T[i]);};
 return {at,/** seconds, value, seconds, value ... each from the one before */to(...q:number[]){let t=now()+.006;const v=at(t);
  // cut the old line at t (the same line up to there), then the new one
  p.cancelScheduledValues(t);p.linearRampToValueAtTime(v,t);let k=T.length;while(k>1&&T[k-1]>=t)k--;T.length=V.length=k;T.push(t);V.push(v);
  if(T.length>24){T.splice(0,T.length-4);V.splice(0,V.length-4);}
  for(let i=0;i<q.length;i+=2){t+=Math.max(.003,q[i]);p.linearRampToValueAtTime(q[i+1],t);T.push(t);V.push(q[i+1]);}}};}
type Glide=ReturnType<typeof glide>;

const RATE=32000,LOOP_S=8;
/** Two 8 s noises (32 kHz, 2 MB, about 20 ms to make): `sea` = rumble to hiss with a slow uneven breath, `grit` = loose grains. */
function noises(c:BaseAudioContext,rnd:()=>number){const n=RATE*LOOP_S,make=(f:(d:Float32Array)=>void,rms:number)=>{const b=c.createBuffer(1,n,RATE),d=b.getChannelData(0);f(d);
   let e=0;for(let i=0;i<n;i++)e+=d[i]*d[i];const k=rms/Math.sqrt(e/n);for(let i=0;i<n;i++)d[i]*=k;
   // the seam: the last 1/8 s blends into what comes before the start
   const x=RATE>>3;for(let i=0;i<x;i++){const q=i/x;d[n-x+i]=d[n-x+i]*Math.sqrt(1-q)+d[x-1-i]*Math.sqrt(q);}return b;};
 const sea=make(d=>{let a=0,b=0,m=1,to=1,left=0;for(let i=0;i<n;i++){const w=rnd()*2-1;a+=(w-a)*.012;b+=(w-b)*.14;if(left--<=0){left=RATE*(.03+rnd()*.12)|0;to=.7+rnd()*.6;}m+=(to-m)*.0012;d[i]=(a*4+b*1.8+w*.42)*m;}},.25);
 const grit=make(d=>{let g=0,fall=.99,q=0;for(let i=0;i<n;i++){if(rnd()<.022){g=Math.max(g,.25+rnd()*rnd());fall=1-1/(RATE*(.0006+rnd()*.0035));}g*=fall;const w=rnd()*2-1;q+=(w-q)*.6;d[i]=q*(g+.07);}},.2);
 return {sea,grit};}

/** The sim, as far as the sound needs it (any later sim with these fields will do). */
export type SandSoundSim={/** SAND-9: an engine without a grid says itself how wet a place is */under?(x:number,z:number):{wet:number;water:number};grid?:{cols:number;rows:number};cell?:number;w?:ArrayLike<number>;wet?:ArrayLike<number>;towers:readonly {alive:boolean}[];crumbCount:number;
 seaTime:number;seaState:{readonly last:SoundWave|null}|null};
export type SandSoundStroke={tool:SoundTool;x:number;z:number};

function build(c:AudioContext,rnd:()=>number){
 const now=()=>c.currentTime,B=noises(c,rnd),sources:AudioScheduledSourceNode[]=[],nodes:AudioNode[]=[];
 const keep=<N extends AudioNode>(n:N)=>{nodes.push(n);return n;};
 const gain=(to:AudioNode,v=0)=>{const g=keep(c.createGain());g.connect(to);g.gain.value=v;return {n:g,g:glide(g.gain,v,now)};};
 const filter=(to:AudioNode,type:BiquadFilterType,hz:number,q=.6)=>{const f=keep(c.createBiquadFilter());f.type=type;f.Q.value=q;f.connect(to);try{f.frequency.automationRate='k-rate';}catch{/* older Safari: per sample */}return {n:f,hz:glide(f.frequency,hz,now)};};
 const noise=(b:AudioBuffer,rate:number,...to:AudioNode[])=>{const s=keep(c.createBufferSource());s.buffer=b;s.loop=true;for(const n of to)s.connect(n);s.start(0,rnd()*LOOP_S);sources.push(s);return glide(s.playbackRate,rate,now);};
 const pan=(to:AudioNode,v:number):AudioNode=>{if(!c.createStereoPanner)return to;const p=keep(c.createStereoPanner());p.pan.value=v;p.connect(to);return p;};
 const osc=(to:AudioNode,hz:number)=>{const o=keep(c.createOscillator());o.connect(to);o.start();sources.push(o);return glide(o.frequency,hz,now);};
 // out: mix -> soft limiter (straight up to .6, never over the ceiling) -> the island's level
 const out=gain(c.destination),lim=keep(c.createWaveShaper()),bus=keep(c.createGain()),curve=new Float32Array(4097),top=SAND_MIX.ceiling;
 for(let i=0;i<curve.length;i++){const u=(i/2048-1)*4,a=Math.abs(u);curve[i]=Math.sign(u)*(a<.6?a:.6+(top-.6)*Math.tanh((a-.6)/(top-.6)));}
 lim.curve=curve;bus.gain.value=.25;bus.connect(lim);lim.connect(out.n);
 // the bed: two readings of the noise at wandering rates, one filter, one level
 const bedG=gain(bus),bedF=filter(bedG.n,'lowpass',420,.4),bed={g:bedG.g,hz:bedF.hz,a:noise(B.sea,.71,pan(bedF.n,-.6)),b:noise(B.sea,.93,pan(bedF.n,.6))};
 const waves=[-.3,.35,-.05,.15].map((p,i)=>{const o=pan(bus,p),body=gain(o),deep=gain(o),foam=gain(o),lo=filter(body.n,'lowpass',300,.5),dp=filter(deep.n,'lowpass',105,.9),hi=filter(foam.n,'bandpass',5000,.45);
  noise(B.sea,.8+i*.13,lo.n,dp.n);noise(B.grit,1.45+i*.12,hi.n);return {w:null as SoundWave|null,s:null as ReturnType<typeof waveSound>|null,phase:0,body:body.g,deep:deep.g,foam:foam.g,lo:lo.hz,hi:hi.hz};});
 const swG=gain(bus),swF=filter(swG.n,'lowpass',160,3.2);noise(B.sea,1.07,swF.n);
 // the tool under the finger
 const sG=gain(bus),sF=filter(sG.n,'bandpass',2600,.8),bG=gain(bus),bF=filter(bG.n,'bandpass',400,.6),wG=gain(bus),wF=filter(wG.n,'bandpass',700,1.3);
 const stroke={grit:sG.g,hz:sF.hz,rate:noise(B.grit,1,sF.n),body:bG.g,slosh:wG.g,sloshHz:wF.hz};noise(B.sea,1.21,bF.n,wF.n);
 // what lands: sand pushed up, a pat, a pop, a crumble
 const aG=gain(bus),aF=filter(aG.n,'bandpass',2000,.7);noise(B.grit,.9,aF.n);const pG=gain(bus),pF=filter(pG.n,'lowpass',380,.7);noise(B.sea,1.4,pF.n);
 const tG=gain(bus),tHz=osc(tG.n,90),oG=gain(bus),oHz=osc(oG.n,600),cG=gain(bus),cF=filter(cG.n,'lowpass',1800,.6),cRate=noise(B.grit,.6,cF.n);
 return {out:out.g,bed,waves,swell:{g:swG.g,hz:swF.hz},stroke,shhk:{g:aG.g,hz:aF.hz},pat:pG.g,thump:{g:tG.g,hz:tHz},pop:{g:oG.g,hz:oHz},crumble:{g:cG.g,hz:cF.hz,rate:cRate},
  kill(at:number){for(const s of sources)try{s.stop(at);}catch{/* never started */}},drop(){for(const n of nodes)try{n.disconnect();}catch{/* gone */}}};}

const OWN='[data-sand-hud] button:not([data-sand-wave])';
export function createSandSound(o:{/** tests and offline renders */context?:()=>AudioContext|null;rnd?:()=>number}={}){
 const rnd=o.rnd??Math.random,r=(a:number,b:number)=>a+(b-a)*rnd(),M=SAND_MIX;
 let c:AudioContext|null=null,g:ReturnType<typeof build>|null=null,opened=false,closed=false,leaving=false,listening=false,lastWave:SoundWave|null=null;
 let tool:SoundTool|null=null,px=0,pz=0,v=0,left=0,heardV=0,moved=false,dead=0,crumbs=-1,crumbWait=0,charging=false,/** 1 = the tool moves sand, falls to .3 while it has nothing to do (the hole is as deep as it goes) */bite=1;
 const level=()=>isSoundEnabled()?ISLAND_SFX_MASTER*getSoundVolume():0;
 const live=()=>!!g&&!!c&&!closed&&c.state==='running'&&!(typeof document!=='undefined'&&document.hidden);
 // ---- starting: iOS and Chrome only let a touch start the sound; until then nothing is scheduled
 function wake(){if(closed||leaving||document.hidden||level()===0)return;if(!g)ready();if(c&&c.state!=='running'&&c.state!=='closed')void c.resume().catch(()=>{});else listen(false);}
 function listen(on:boolean){if(on===listening)return;listening=on;for(const e of KONBINI_UNLOCK_EVENTS)on?window.addEventListener(e,wake,true):window.removeEventListener(e,wake,true);}
 const state=()=>{if(closed||!c)return;const run=c.state==='running';listen(!run);if(run&&!leaving)g?.out.to(.01,0,.5,level());};
 function ready(){if(g||closed||level()===0)return;try{c=o.context?o.context():konbiniAudioContext();if(!c)return;g=build(c,rnd);c.addEventListener?.('statechange',state);state();bedMoves(1.2);}catch{g=null;}}
 const hidden=()=>{if(closed||!c)return;if(document.hidden){lift();cancel();void c.suspend().catch(()=>{});}else{settings();void c.resume().catch(()=>{});}};
 const settings=()=>{if(closed||leaving)return;if(!g)ready();else if(live()){const q=level();g.out.to(.08,q);}if(g&&c&&level()===0)void c.suspend().catch(()=>{});else if(c?.state==='suspended')void c.resume().catch(()=>{});};
 /** The island's own button click, at its level: this HUD lies outside the island's tree, where that sound is wired. */
 const click=(e:Event)=>{const b=(e.target as Element|null)?.closest?.(OWN) as HTMLButtonElement|null;if(!b||b.disabled||!live())return;const p=g!.pop;p.g.to(.004,0);p.hz.to(.004,UI_CLICK.from,UI_CLICK.duration,UI_CLICK.to);p.g.to(.005,0,UI_CLICK.attack,UI_CLICK.level,.03,UI_CLICK.level*.3,.055,0);};

 // ---- the sea
 function bedMoves(sec:number){if(!g)return;const b=g.bed;b.g.to(sec,M.bed*r(.6,1)*(charging?.6:1));b.hz.to(sec,r(260,480));b.a.to(sec*1.3,r(.62,.8));b.b.to(sec*1.3,r(.84,1.03));}
 function hear(w:SoundWave){lastWave=w;if(!live())return;const all=g!.waves;let s=all[0];for(const q of all){if(!q.w){s=q;break;}if((q.s?.endAt??0)<(s.s?.endAt??0))s=q;}s.w=w;s.s=waveSound(w);s.phase=0;bedMoves(r(2.5,4.5));}
 /** Each wave's next phase, when the sea's clock gets there. */
 function sea(t:number){for(const q of g!.waves){const s=q.s;if(!s)continue;let p=q.phase;const marks=[s.from,s.breakAt,s.peakAt,s.turnAt,s.endAt];while(p<5&&t>=marks[p])p++;if(p===q.phase)continue;q.phase=p;
   const d=p<5?Math.max(.05,marks[p]-t):.1,A=M.wave*s.body,D=M.deep*s.deep,F=M.foam*s.foam;
   if(p===1){q.body.to(d*.6,A*.1,d*.4,A*.3);q.lo.to(.02,240,d,mix(420,700,1-s.size));q.deep.to(d,D*.35);q.hi.to(.02,s.foamHz*.8);}
   else if(p===2){q.body.to(d*.5,A*.6,d*.5,A);q.lo.to(d,s.bright);q.deep.to(d*.8,D);q.foam.to(d,F*.45);}
   else if(p===3){q.body.to(d*.3,A*.75,d*.35,A*.45,d*.35,A*.26);q.lo.to(d*.4,s.bright*.6,d*.6,s.bright*.42);q.deep.to(d*.35,D*.45,d*.65,D*.12);q.foam.to(d*.4,F,d*.35,F*.6,d*.25,F*.45);q.hi.to(d,s.foamHz);}
   else if(p===4){q.body.to(d*.4,A*.12,d*.6,0);q.deep.to(d*.5,0);q.foam.to(d*.32,F*.66,d*.33,F*.3,d*.35,0);q.hi.to(d,s.foamHz*1.35);}
   else{q.body.to(.1,0);q.deep.to(.1,0);q.foam.to(.1,0);q.w=null;q.s=null;q.phase=0;}}}
 function calm(sec:number){for(const q of g!.waves)if(q.s){q.body.to(sec,0);q.deep.to(sec,0);q.foam.to(sec,0);q.w=null;q.s=null;q.phase=0;}}

 // ---- the finger
 function scoop(k:NonNullable<ReturnType<typeof strokeSound>>,first=false){const s=g!.stroke,e=k.every*r(.82,1.2),p=k.peak*r(.82,1.1)*M.stroke*(first?1:bite),h=k.hz*r(.88,1.14),up=first?.018:e*r(.28,.42),f=1-up/e;
  s.grit.to(up,p,e*f*.5,p*mix(k.floor,1,.45),e*f*.5,p*k.floor);s.hz.to(first?.004:up,h*1.12,e*f,h*.86);s.rate.to(first?.004:up,k.rate*r(.92,1.1));s.body.to(up,k.body*M.stroke*bite*r(.8,1.1),e*f,k.body*k.floor*bite*M.stroke);
  s.slosh.to(up*1.6,k.slosh*M.stroke*r(.7,1.2),e*.7,k.slosh*M.stroke*.35);s.sloshHz.to(first?.004:up,r(420,620),e*f,r(750,1250));left=e;heardV=v;}
 const under=(sim:SandSoundSim|null)=>{if(!sim)return {wet:0,water:0};if(sim.under)return sim.under(px,pz);if(!sim.grid||!sim.cell||!sim.wet||!sim.w)return {wet:0,water:0};const {cols,rows}=sim.grid,i=clamp(Math.floor(pz/sim.cell),0,rows-1)*cols+clamp(Math.floor(px/sim.cell),0,cols-1);return {wet:sim.wet[i]||0,water:sim.w[i]||0};};
 function lift(){if(!tool)return;tool=null;if(!g)return;const s=g.stroke;s.grit.to(.07,0);s.body.to(.07,0);s.slosh.to(.12,0);}
 function cancel(){if(!charging)return;charging=false;if(!g)return;g.swell.g.to(.3,0);g.swell.hz.to(.3,160);}
 function crumble(k:number){const q=g!.crumble,a=M.hit*k,l=mix(.45,1,k);q.rate.to(.01,r(.5,.72));q.hz.to(.01,mix(1500,2300,k)*r(.9,1.1),l,650);q.g.to(.025,a*r(.8,1),.07*l,a*.35,.06*l,a*r(.6,.85),.14*l,a*.28,.08*l,a*r(.35,.6),.6*l,0);if(k>.6)thump(.12,.3,70);}
 /** a soft low knock `at` seconds from now */
 function thump(at:number,k:number,hz:number){const t=g!.thump,q=hz*r(.94,1.07);t.hz.to(Math.max(.004,at-.004),q*1.7,.05,q,.14,q*.8);t.g.to(at,0,.007,M.thump*k,.05,M.thump*k*.45,.15,0);g!.pat.to(at,0,.006,M.hit*k*.9,.035,M.hit*k*.3,.08,0);}

 return {
  /** The room opens (inside or just after the tap on Build). */
  open(){if(opened)return;opened=true;document.addEventListener('visibilitychange',hidden);window.addEventListener('storage',settings);document.addEventListener('click',click,true);ready();},
  /** Once a drawn frame. Finds new waves, falling towers and the stroke's speed by itself. */
  frame(dt:number,sim:SandSoundSim,s:SandSoundStroke|null){
   const last=sim.seaState?.last??null;if(!live()){if(s){px=s.x;pz=s.z;}crumbs=sim.crumbCount;return;}
   if(last&&last!==lastWave)hear(last);if(sim.seaState)sea(sim.seaTime);else calm(.4);
   let n=0;for(const t of sim.towers)if(!t.alive)n++;const fell=n>dead;dead=n;crumbWait-=dt;
   const broke=crumbs<0?0:sim.crumbCount-crumbs;if(crumbWait<=0||broke<0)crumbs=sim.crumbCount;
   if(fell){crumble(1);crumbWait=1;}else if(crumbWait<=0&&broke>2&&!tool){crumble(clamp(.16+broke*.03,.16,.5));crumbWait=r(.35,.7);}
   if(!s||!tool)return;
   const go=Math.hypot(s.x-px,s.z-pz)/Math.max(dt,.004);px=s.x;pz=s.z;v+=(Math.min(6,go)-v)*Math.min(1,dt*(go>v?20:9));if(v<.02)v=0;left-=dt;
   // the next scoop when this one is over, or at once when the finger clearly speeds up or stops
   if(left<=0||(!moved&&v>.1)||(v>heardV*1.7+.35&&left>.05)||(v<heardV*.3&&heardV>.4)){if(v>.1)moved=true;const u=under(sim),k=strokeSound(tool,v,u.wet,u.water);if(k)scoop(k);}},
  /** A finger goes down with a tool: heard at once. */
  press(s:SandSoundStroke,sim:SandSoundSim){tool=s.tool;px=s.x;pz=s.z;v=heardV=0;moved=false;left=0;bite=1;if(!live())return;const u=under(sim),k=strokeSound(s.tool,0,u.wet,u.water);if(k)scoop(k,true);},
  lift,
  /** Every dab of dig / pile / smooth: did it move sand? */
  dab(did:boolean){bite+=((did?1:.3)-bite)*.12;},
  /** Something was built: `secs` = how long it takes to rise on screen. */
  built(what:string,secs=.45){if(!live())return;const a=g!.shhk;crumbWait=1.2;
   if(what==='wall'){a.hz.to(.004,1300,secs,3900*r(.9,1.1),.12,2600);a.g.to(secs*.55,M.hit*.42,secs*.4,M.hit*.75,.1,M.hit*.2,.12,0);thump(secs,.7,88);}
   else if(what==='tower'){const t=Math.min(secs,.3);a.hz.to(.004,2300,t,1500);a.g.to(.03,M.hit*.5,t*.7,M.hit*.35,.08,0);thump(t*.55,.85,104);const p=g!.pop;p.hz.to(t+.16,r(430,500),.06,r(850,960));p.g.to(t+.16,0,.008,M.pop,.05,M.pop*.4,.09,0);}
   else if(what==='flag'){const p=g!.pop;p.hz.to(.004,r(430,500),.06,r(850,960));p.g.to(.004,0,.008,M.pop,.05,M.pop*.4,.09,0);}},
  /** The Wave button: held ... */
  charge(){if(!live())return;charging=true;const s=g!.swell;s.g.to(.12,M.swell*.07,1,M.swell*.24,2,M.swell*.62);s.hz.to(.01,150,3.1,560);g!.bed.g.to(1.5,M.bed*.5);},
  /** ... let go at strength 0..1: the whoosh. The wave itself is heard like every other one, at its own times ... */
  send(k:number){if(!charging)return;charging=false;if(!g)return;const s=g.swell,p=M.swell*mix(.2,.8,k);s.g.to(.09,p,.16+.2*k,p*.55,.3+.45*k,0);s.hz.to(.12+.08*k,mix(1100,1900,k),.5+.4*k,320,.1,160);bedMoves(1.5);},
  /** ... or taken away. */
  cancel,
  /** Done: everything is quiet before the island's sound comes back. */
  leave(sec=.75){if(leaving||closed)return;lift();cancel();leaving=true;if(live())g!.out.to(sec,0);},
  close(){if(closed)return;closed=true;tool=null;if(opened){listen(false);document.removeEventListener('visibilitychange',hidden);window.removeEventListener('storage',settings);document.removeEventListener('click',click,true);}
   const n=g,q=c;g=null;c=null;if(!n||!q)return;q.removeEventListener?.('statechange',state);n.out.to(.02,0);n.kill(q.currentTime+.04);setTimeout(()=>{n.drop();void q.suspend?.().catch(()=>{});},80);},
  get live(){return live();},
 };
}
export type SandSound=ReturnType<typeof createSandSound>;
