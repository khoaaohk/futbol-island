/**
 * The sound of a duck dive, made on the spot on the ride's own sound context: a plunge, the hush of the deep, the rumble of the wave as it rolls over (felt
 * more than heard), bubbles, and the burst when you come up. Follows the island's sound switch; silent and free while you are above water.
 */
import {getSoundVolume,isSoundEnabled} from '../games/sound';
import {ISLAND_SFX_MASTER} from '../audio/islandSound';
import {konbiniAudioContext} from '../konbini/konbiniSound';
import {USUAL_RATE} from './rideAudio';
import type {DuckState} from './duckSim';
export const DUCK_MIX={hush:.34,rumble:.62,roar:.20,bubble:.055,plunge:.34,burst:.42} as const;
const rumbles=new Map<number,Float32Array>();
/** Three seconds of deep noise, worked out once before the first picture: made at the first dive it stopped the page as you went under. */
export function duckNoise(rate:number){let d=rumbles.get(rate);if(d)return d;const n=rate*3;d=new Float32Array(n);let v=0,s=91;for(let i=0;i<n;i++){s=s*16807%2147483647;v=(v+(s/1073741823.5-1)*.022)/1.02;d[i]=v*3.2;}const e=rate>>1;for(let i=0;i<e;i++){const k=i/e;d[i]=d[i]*Math.sqrt(k)+d[n-e+i]*Math.sqrt(1-k);}rumbles.set(rate,d);return d;}
export function buildDuckSound(c:BaseAudioContext){
 const n=c.sampleRate*3,b=c.createBuffer(1,n,c.sampleRate);b.getChannelData(0).set(duckNoise(c.sampleRate));
 const limit=c.createDynamicsCompressor();limit.threshold.value=-14;limit.ratio.value=8;limit.connect(c.destination);const out=c.createGain();out.gain.value=0;out.connect(limit);
 const loops:AudioBufferSourceNode[]=[],lane=(type:BiquadFilterType,f:number,q:number,rate:number)=>{const x=c.createBufferSource(),l=c.createBiquadFilter(),g=c.createGain();x.buffer=b;x.loop=true;x.loopEnd=2.5;x.playbackRate.value=rate;l.type=type;l.frequency.value=f;l.Q.value=q;g.gain.value=0;x.connect(l).connect(g).connect(out);x.start();loops.push(x);return{l,g};};
 const hush=lane('lowpass',290,.5,.8),rumble=lane('lowpass',95,1.1,.55),roar=lane('bandpass',420,.7,1.3);
 const blip=(at:number,f:number,g:number)=>{const o=c.createOscillator(),a=c.createGain();o.frequency.setValueAtTime(f,at);o.frequency.exponentialRampToValueAtTime(f*1.9,at+.08);a.gain.setValueAtTime(0,at);a.gain.linearRampToValueAtTime(g,at+.01);a.gain.exponentialRampToValueAtTime(.0004,at+.12);o.connect(a).connect(out);o.start(at);o.stop(at+.14);};
 const wash=(at:number,g0:number,f0:number,f1:number,up:number,down:number)=>{const x=c.createBufferSource(),l=c.createBiquadFilter(),g=c.createGain();x.buffer=b;x.playbackRate.value=2.4;l.type='bandpass';l.Q.value=.35;l.frequency.setValueAtTime(f0,at);l.frequency.exponentialRampToValueAtTime(f1,at+up+down);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(g0*3,at+up);g.gain.setTargetAtTime(0,at+up,down/3.5);x.connect(l).connect(g).connect(out);x.start(at);x.stop(at+up+down*1.6);};
 const to=(p:AudioParam,x:number,k:number)=>p.setTargetAtTime(x,c.currentTime,k);
 return{out,level(x:number,k=.06){to(out.gain,x,k);},
  /** `under` 0..1 the ear is in the water, `over` 0..1 the wave is above it. */
  set(under:number,over:number,rolled:number){const M=DUCK_MIX,o=Math.max(over,rolled);to(hush.g.gain,M.hush*under,.08);to(hush.l.frequency,240+260*o,.12);to(rumble.g.gain,M.rumble*under*(.10+o*o),.14);to(rumble.l.frequency,75+70*o,.15);to(roar.g.gain,M.roar*under*(o*o+rolled),.12);},
  bubbles(k:number,at=c.currentTime+.01){for(let i=0;i<k;i++)blip(at+i*.055+Math.random()*.05,240+Math.random()*520,DUCK_MIX.bubble*(.5+.5*Math.random()));},
  plunge(at=c.currentTime+.005){wash(at,DUCK_MIX.plunge,1500,210,.03,.7);this.bubbles(12,at+.12);},
  burst(k:number,at=c.currentTime+.005){wash(at,DUCK_MIX.burst*(.6+.4*k),420,2600,.05,.9);wash(at+.12,DUCK_MIX.burst*.35,2600,1300,.1,1.2);},
  drop(){for(const x of loops)try{x.stop();}catch{/* never started */}limit.disconnect();}};}
export function createDuckAudio(){
 if(isSoundEnabled())duckNoise(USUAL_RATE);
 let c:AudioContext|null=null,g:ReturnType<typeof buildDuckSound>|null=null,since=0,next=.3,was=false,quiet=true;const volume=()=>isSoundEnabled()?ISLAND_SFX_MASTER*getSoundVolume():0;
 return{
  /** Once a picture. `live` = the ride's own sound is awake (it starts and sleeps the context; this file only plays on it). */
  update(under:boolean,K:DuckState,live:boolean,dt:number){
   if(!live||!under&&!was&&(quiet||!g))return;if(!g){if(!under||volume()<=0)return;c=konbiniAudioContext();if(!c)return;g=buildDuckSound(c);}
   if(under&&!was){quiet=false;g.level(volume(),.02);g.plunge();}else if(!under&&was){g.burst(K.grade==='clean'?1:.5);since=0;}was=under;
   since+=dt;if(!under&&since>2.4){quiet=true;g.set(0,0,0);g.level(0);return;}g.set(under?1:0,K.over,K.rolled);if(under){next-=dt;if(next<0){next=.25+Math.random()*.5*(1-K.over);g.bubbles(K.over>.3||K.rolled>.2?5:2);}}},
  dispose(){g?.level(0,.03);const n=g;g=null;if(n)setTimeout(()=>n.drop(),150);}};}
