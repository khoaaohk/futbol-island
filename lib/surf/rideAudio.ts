/**
 * The sound of the ride: calm and tropical (the owner found strong waves too much). One fixed graph; a frame only moves its levels.
 *  bed     the island's own recording of a sheltered beach (public/audio/sand, CC0, as in the sandcastle room), very soft
 *  rush    air and water along the board: brighter and a little louder with speed
 *  hush    inside the tunnel everything else goes behind a curtain and a round, hollow breath takes over
 *  rail    the edge of the board cutting the wave; foam = a low growl at your back
 *  events  splashes, a whoosh, and wooden bars (five notes that always fit), never a buzzer
 * Follows the game's sound switch and volume. Nothing is built before the first touch; it sleeps with the tab.
 */
import {getSoundVolume,isSoundEnabled} from '../games/sound';
import {ISLAND_SFX_MASTER} from '../audio/islandSound';
import {konbiniAudioContext} from '../konbini/konbiniSound';
import type {RideEvent,RideSim} from './rideSim';
type State=RideSim['state'];
/** The mix. Loudness is changed here and nowhere else. */
export const SURF_MIX={bed:.24,rush:.2,hush:.3,rail:.12,foam:.2,splash:.36,note:.17,burst:.6} as const;
const SEA_FILE='/audio/sand/waves-1.m4a',SEA_FROM=.25,SEA_LONG=16;
/** Five notes that always sound well together (C D E G A), from middle C. */
const BAR=[261.6,293.7,329.6,392,440,523.3,587.3,659.3,784,880];
const clamp=(v:number,a=0,b=1)=>v<a?a:v>b?b:v;

const hiss=new Map<number,Float32Array[]>();
/** Three seconds of soft noise, left and right. Worked out once, before the first picture: on the first touch it stopped the page just as the first wave came (9 ms on the Mac itself, more on a phone). */
export function surfNoise(rate:number){let q=hiss.get(rate);if(q)return q;const len=Math.floor(rate*3);q=[0,1].map(ch=>{const d=new Float32Array(len);let a=0,b=0,e=0,s=ch*7919+17;for(let i=0;i<len;i++){s=s*16807%2147483647;const w=s/1073741823.5-1;a=.997*a+w*.03;b=.963*b+w*.07;e=.57*e+w*.1;d[i]=(a+b+e+w*.02)*1.6;}
  const k=Math.floor(rate*.15);for(let i=0;i<k;i++){const u=i/k;d[i]=d[i]*u+d[len-k+i]*(1-u);}return d;});hiss.set(rate,q);return q;}// the loop's seam is mixed over
/** What phones play at; another device works its noise out at the first touch. */
export const USUAL_RATE=48000;

/** Everything between the noise and the ear, for any context (the page's, or one that renders to a file in the check). */
export function buildSurfSound(c:BaseAudioContext){
 const len=Math.floor(c.sampleRate*3),noise=c.createBuffer(2,len,c.sampleRate);
 surfNoise(c.sampleRate).forEach((d,ch)=>noise.getChannelData(ch).set(d));
 const gain=(v:number,to:AudioNode)=>{const g=c.createGain();g.gain.value=v;g.connect(to);return g;},filter=(type:BiquadFilterType,f:number,q:number,to:AudioNode)=>{const n=c.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.connect(to);return n;};
 const limit=c.createDynamicsCompressor();limit.threshold.value=-14;limit.ratio.value=8;limit.attack.value=.004;limit.release.value=.2;limit.connect(c.destination);
 const out=gain(0,limit),curtain=filter('lowpass',14000,.3,out);
 const loop=(to:AudioNode,rate:number,from:number)=>{const s=c.createBufferSource();s.buffer=noise;s.loop=true;s.loopEnd=len/c.sampleRate-.15;s.playbackRate.value=rate;s.connect(to);s.start(0,from);return s;};
 const bed=gain(0,curtain),bedNoise=gain(1,bed),soft=filter('lowpass',620,.2,bedNoise);
 const rush=gain(0,curtain),air=filter('bandpass',700,.45,rush),rail=gain(0,curtain),edge=filter('bandpass',2600,.7,rail);
 const hush=gain(0,out),low=filter('bandpass',330,1.6,hush),mid=filter('bandpass',690,2.4,hush),drag=gain(0,out),palm=filter('bandpass',3600,.8,drag),/* your hand in the wall of the tunnel: a fine hiss, near you, so not behind the curtain */foam=gain(0,out),growl=filter('lowpass',210,.5,foam);
 const sources=[loop(soft,.7,.2),loop(air,1,.9),loop(edge,1.5,1.4),loop(low,.55,.5),loop(mid,.62,1.8),loop(growl,.45,2.1),loop(palm,1.9,.7)];
 // the tunnel breathes slowly
 const slow=c.createOscillator(),sway=c.createGain();slow.frequency.value=.23;sway.gain.value=70;slow.connect(sway);sway.connect(low.frequency);slow.start();
 const to=(p:AudioParam,v:number,s:number)=>p.setTargetAtTime(v,c.currentTime,s);
 /** A soft splash or whoosh: noise through a moving filter. */
 const wash=(at:number,peak:number,f0:number,f1:number,up:number,down:number,q=.5)=>{const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=noise;f.type='bandpass';f.Q.value=q;f.frequency.setValueAtTime(f0,at);f.frequency.exponentialRampToValueAtTime(f1,at+up+down);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(peak,at+up);g.gain.setTargetAtTime(0,at+up,down/3.5);s.connect(f);f.connect(g);g.connect(out);s.start(at,Math.random()*2);s.stop(at+up+down*1.6);};
 /** A wooden bar: the tone, and four times it for the knock. */
 const bar=(at:number,note:number,peak:number,long=.7)=>{const f=BAR[clamp(note,0,BAR.length-1)];for(const [m,p,d] of [[1,1,long],[4,.22,long*.22]] as const){const o=c.createOscillator(),g=c.createGain();o.frequency.value=f*m;g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(peak*p,at+.006);g.gain.setTargetAtTime(0,at+.006,d/4);o.connect(g);g.connect(out);o.start(at);o.stop(at+d*1.5);}};
 const thud=(at:number,peak:number,f0=150,f1=70)=>{const o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(f0,at);o.frequency.exponentialRampToValueAtTime(f1,at+.12);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(peak,at+.005);g.gain.setTargetAtTime(0,at+.01,.05);o.connect(g);g.connect(out);o.start(at);o.stop(at+.4);};
 return{out,
  sea(b:AudioBuffer){const s=c.createBufferSource(),g=gain(0,bed);s.buffer=b;s.loop=true;s.loopStart=SEA_FROM;s.loopEnd=SEA_FROM+SEA_LONG;s.connect(g);s.start(0,SEA_FROM);to(g.gain,2.2,1.2);to(bedNoise.gain,.25,1.2);sources.push(s);},
  level(v:number,s=.08){to(out.gain,v,s);},
  /** The state of the ride, about ten times a second. */
  set(S:Pick<State,'phase'|'v'|'tube'|'carve'|'foamNear'|'cover'|'paddling'|'spec'|'airH'|'inTunnel'|'stall'>){const M=SURF_MIX,on=S.phase==='ride'||S.phase==='popup'||S.phase==='kickout'||S.phase==='lift',fast=on||S.phase==='air'?clamp((S.v/S.spec.peelSpeed-.5)/1.2):0,t=S.tube,under=S.cover>.5||(S as Partial<State>).duck?.k!>.35/* DUCK hook */||(S as Partial<State>).shot===2/* SHOT hook */?1:0;
   to(curtain.frequency,under?320:14000*Math.pow(.05,t),.12);to(bed.gain,M.bed*(1-.55*t)*(on?.7:1),.4);
   to(rush.gain,(on?M.rush*(.3+.7*fast)*(1-.5*t):S.phase==='air'?M.rush*.55:0)*(1+.09*Math.max(0,S.spec.H-2.3)),.12);to(air.frequency,520+900*fast,.15);
   to(rail.gain,on?M.rail*S.carve*S.carve:0,.05);to(hush.gain,M.hush*t*(1-under),t>.5?.25:.09);to(foam.gain,M.foam*S.foamNear,.18);{const hand=S.phase==='ride'&&S.inTunnel&&S.tube>.2?1:0;to(drag.gain,hand*M.rail*(.16+.12*fast+.1*S.stall)*(1-under)*(.8+.4*Math.random()),hand?.12:.06);to(palm.frequency,3000+1500*fast,.15);}},
  event(e:RideEvent,k:number,S:Pick<State,'grade'>,at=c.currentTime+.005){const M=SURF_MIX;
   switch(e){
    case'paddle':wash(at,M.splash*.35,900,420,.03,.3);break;
    case'wavePass':wash(at,M.splash*.5,300,520,.5,1.1);break;
    case'catch':wash(at,M.splash*.7,320,900,.35,.8);break;
    case'stand':{const n=S.grade==='perfect'?[4,6,8]:S.grade==='good'?[4,6]:[4];n.forEach((q,i)=>bar(at+i*.085,q,M.note));break;}
    case'turn':wash(at,M.splash*(.5+.5*k),1500,3200,.05,.45);bar(at+.03,7,M.note*.6,.4);break;
    case'snap':wash(at,M.splash*.4*k,1300,2400,.04,.3);break;
    case'air':wash(at,M.splash*.6,700,2600,.12,.5);bar(at,5,M.note*.6);bar(at+.09,7,M.note*.6);bar(at+.18,9,M.note*.6);break;
    case'land':thud(at,M.splash*.7);wash(at,M.splash*(k>.5?.9:.6),900,380,.02,.5);if(k>.5){bar(at+.08,6,M.note);bar(at+.17,8,M.note);}break;
    case'closing':wash(at,M.splash*.4,260,480,.5,.7);break;
    case'made':bar(at,6,M.note*.8);bar(at+.09,8,M.note*.8);break;
    case'cutback':wash(at,M.splash*.55,1200,2200,.08,.4);break;
    case'tunnelIn':bar(at+.15,0,M.note*.7,1.8);bar(at+.15,2,M.note*.5,1.8);break;
    case'tunnelOut':// the mouth opens: a warm burst, then a little run up the bars, longer the longer you were in
     wash(at,M.burst*(.55+.45*k),380,2300,.07,1.1,.35);wash(at+.05,M.burst*.4,2600,900,.12,1.5,.4);thud(at,M.burst*.5,95,48);{const n=3+Math.round(k*3);for(let i=0;i<n;i++)bar(at+.12+i*.075,3+i,M.note*(.75+.08*i));}break;
    case'fall':wash(at,M.splash*1.1,700,180,.03,1);break;
    case'surface':wash(at,M.splash*.5,500,1300,.04,.3);bar(at+.12,2,M.note*.6);break;
    case'kickout':wash(at,M.splash*.5,700,360,.1,.7);bar(at,4,M.note*.7);bar(at+.12,7,M.note*.7);break;
    case'ballComing':case'give':thud(at,M.splash*.75,190,95);break;
    case'spin':wash(at,M.splash*.3,900,2100,.06,.26);break;
    case'flip':wash(at,M.splash*.38,600,1900,.12,.42);break;
    case'juggle':thud(at,M.splash*.6,180,105);bar(at+.02,6,M.note*.5,.3);break;
    case'bicycle':thud(at,M.splash*1.1,210,85);[4,6,8,10].forEach((n,i)=>bar(at+.05+i*.07,n,M.note*.8));break;
    case'trick':(k>.9?[5,7,9,11]:[5,8]).forEach((n,i)=>bar(at+.12+i*.075,n,M.note*.85));break;
    case'slide':wash(at,M.splash*.45,1500,2600,.15,.8);break;
    case'touch':thud(at,M.splash*.55,170,100);bar(at+.03,5,M.note*.7,.4);break;
    case'ready':bar(at,7,M.note*.75,.35);bar(at+.13,7,M.note*.75,.35);break;
    case'oneTwo':thud(at,M.splash*.55,170,100);[5,7,8,9].forEach((n,i)=>bar(at+.04+i*.08,n,M.note*.85));break;
    case'giveEarly':case'ballLost':wash(at+.25,M.splash*.55,900,420,.02,.4);break;
    default:break;}},
  /** While you wait for a wave: now and then a few quiet bars. */
  idle(){const at=c.currentTime+.05,from=Math.floor(Math.random()*4),n=2+Math.floor(Math.random()*3);for(let i=0;i<n;i++)bar(at+i*(.26+.13*(i%2)),from+[0,2,1,3,2][i],SURF_MIX.note*.32,1.1);},
  drop(){for(const s of sources)try{s.stop();}catch{/* never started */}try{slow.stop();}catch{/* gone */}limit.disconnect();},
 };
}

/** `live` (the island): silent until it says yes; the ride is made while the player still walks about the deck. */
export function createRideAudio(may:()=>boolean=()=>true){
 if(isSoundEnabled())surfNoise(USUAL_RATE);
 let c:AudioContext|null=null,g:ReturnType<typeof buildSurfSound>|null=null,closed=false,since=0,check=0,rest=3,level=0;
 const wanted=()=>isSoundEnabled()?ISLAND_SFX_MASTER*getSoundVolume():0,EVENTS=['pointerdown','pointerup','touchend','keydown'] as const;
 const touch=()=>{if(closed||!may()||document.hidden||wanted()<=0)return;
  if(!g){c=konbiniAudioContext();if(!c)return;g=buildSurfSound(c);level=wanted();g.level(level,.5);const mine=g,ctx=c;fetch(SEA_FILE).then(r=>r.ok?r.arrayBuffer():Promise.reject(new Error('no sea'))).then(b=>ctx.decodeAudioData(b)).then(b=>{if(!closed&&g===mine)mine.sea(b);}).catch(()=>{/* the soft noise stays */});}
  else if(c&&c.state!=='running'&&c.state!=='closed')void c.resume().catch(()=>{});};
 const hidden=()=>{if(!c||closed)return;if(document.hidden)void c.suspend().catch(()=>{});else if(level>0)void c.resume().catch(()=>{});};
 for(const e of EVENTS)addEventListener(e,touch,true);document.addEventListener('visibilitychange',hidden);
 const live=()=>g&&c?.state==='running';
 return{/** A tap that came before `may` said yes. */wake:touch,
  event(e:RideEvent,k:number,S:State){if(live()&&level>0)g!.event(e,k,S);},
  update(S:State,dt:number){if(!g||!c)return;check+=dt;if(check>1){check=0;const v=wanted();if(v!==level){level=v;g.level(v);if(v<=0){const q=c;setTimeout(()=>{if(level<=0)void q.suspend().catch(()=>{});},400);}else void c.resume().catch(()=>{});}}
   if(!live())return;since+=dt;if(since<.09)return;since=0;g.set(S);if(S.phase==='sit'){rest-=.09;if(rest<0){rest=5+Math.random()*3;g.idle();}}},
  get running(){return!!live();},
  dispose(){closed=true;for(const e of EVENTS)removeEventListener(e,touch,true);document.removeEventListener('visibilitychange',hidden);g?.level(0,.03);const n=g,q=c;g=null;c=null;if(n)setTimeout(()=>{n.drop();void q?.suspend().catch(()=>{});},150);},
 };
}
