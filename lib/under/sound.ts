/**
 * The sound under water, made on the spot (nothing to download): a low calm hush that opens near the surface, bubbles with each breath, a
 * soft two-note hum that grows near something to find, a small rising chime for a find. It follows the island's own sound switch
 * (`fi2-sound-muted`, `fi2-sound-volume`), begins only from a touch, and rests while the page is hidden.
 */
import {getSoundVolume,isSoundEnabled} from '../games/sound';
export function createUnderSound(){
 let ctx:AudioContext|null=null,out:GainNode,low:BiquadFilterNode,hush:GainNode,hum:GainNode,motor:GainNode|null=null,folds:GainNode|null=null,noise:AudioNode|null=null,tone:OscillatorNode[]=[],gone=false,checked=0,touched=false,wetted=false;
/** The sea's sound under water beside the island's music (Khoa, Jan 1 2027: "it can be a little loud"): .9 before, 4 dB down. */
const LEVEL=.56;
 const volume=()=>isSoundEnabled()?getSoundVolume():0;
 const build=()=>{const c=ctx=new AudioContext();out=c.createGain();out.gain.value=0;const soft=c.createDynamicsCompressor();out.connect(soft).connect(c.destination);
  // brown noise, four seconds, its ends eased into each other
  const n=c.sampleRate*4,b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);let v=0;for(let i=0;i<n;i++){v=(v+(Math.random()*2-1)*.02)/1.02;d[i]=v*3.2;}for(let i=0,e=c.sampleRate>>1;i<e;i++){const k=i/e;d[i]=d[i]*Math.sqrt(k)+d[n-e+i]*Math.sqrt(1-k);}
  const s=c.createBufferSource();s.buffer=b;s.loop=true;s.loopEnd=3.5;low=c.createBiquadFilter();low.type='lowpass';low.frequency.value=320;low.Q.value=.4;hush=c.createGain();hush.gain.value=.5;s.connect(low).connect(hush).connect(out);s.start();noise=s;
  // the slow breathing of the sea
  const l=c.createOscillator(),lg=c.createGain();l.frequency.value=.09;lg.gain.value=.16;l.connect(lg).connect(hush.gain);l.start();
  hum=c.createGain();hum.gain.value=0;for(const [f,g] of [[392,.5],[587.3,.28],[393.5,.4]] as const){const o=c.createOscillator(),q=c.createGain();o.type='sine';o.frequency.value=f;q.gain.value=g;o.connect(q).connect(hum);o.start();}hum.connect(out);};
 /** One round bubble: a short tone that slides up. */
 const blip=(at:number,f:number,g:number)=>{const c=ctx!,o=c.createOscillator(),a=c.createGain();o.frequency.setValueAtTime(f,at);o.frequency.exponentialRampToValueAtTime(f*1.9,at+.09);a.gain.setValueAtTime(0,at);a.gain.linearRampToValueAtTime(g,at+.012);a.gain.exponentialRampToValueAtTime(.0004,at+.13);o.connect(a).connect(out);o.start(at);o.stop(at+.15);};
 const on=()=>!!ctx&&ctx.state==='running'&&!document.hidden&&volume()>0;
 const vis=()=>{if(!ctx)return;if(document.hidden)void ctx.suspend();else if(touched&&volume()>0)void ctx.resume();};document.addEventListener('visibilitychange',vis);
 return{
  /** Behind the load: opening the sound card takes 60 to 80 ms, which would be a hitch on the first tap. It stays silent (suspended) until a touch wakes it. */
  prepare(){if(gone||ctx||volume()===0)return;try{build();if(ctx!.state==='running')void ctx!.suspend();}catch{ctx=null;}},
  /** Back on the island: silent until the next dive wakes it. */
  rest(){touched=false;void ctx?.suspend().catch(()=>{});},
  /** Call from a touch. */
  wake(){if(gone||volume()===0)return;touched=true;try{if(!ctx)build();if(ctx!.state!=='running')void ctx!.resume();}catch{ctx=null;}},
  bubbles(n=6){if(!on())return;const t=ctx!.currentTime;for(let i=0;i<n;i++)blip(t+i*.075+Math.random()*.05,260+Math.random()*420,.05);},
  splash(){if(!on())return;const t=ctx!.currentTime;low.frequency.cancelScheduledValues(t);low.frequency.setValueAtTime(3200,t);low.frequency.exponentialRampToValueAtTime(360,t+1.3);this.bubbles(14);},
  /** The sailfish breaks through the top (leapFx.ts): the sea's own noise, bright and short; `k` = how hard (louder, longer), `flat` = on its belly: lower, with a thump. */
  spray(k:number,flat=0,in_=false){if(!on()||!noise)return;const c=ctx!,t=c.currentTime,f=c.createBiquadFilter(),g=c.createGain(),len=.45+.75*k;f.type='bandpass';f.Q.value=.5;f.frequency.setValueAtTime(3400-1500*flat,t);f.frequency.exponentialRampToValueAtTime(620-200*flat,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.25+1.15*k,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+len);noise.connect(f).connect(g).connect(out);window.setTimeout(()=>{try{noise?.disconnect(f);}catch{/* the sound card is shut */}g.disconnect();},(len+.1)*1000);if(in_){this.bump(.25+.5*k*(.5+.5*flat));this.bubbles(5+Math.round(11*k));}},
  /** How much of the glass is under water (0..1), told while you go through: the sea is heard as far as it is seen, bright at the line and dull below it, and the bubbles are those one sees. */
  wet(k:number){if(!on())return;const t=ctx!.currentTime;if(k>.02&&!wetted){wetted=true;this.bubbles(14);}else if(k<=0)wetted=false;low.frequency.setTargetAtTime(3200*Math.pow(.1125,k),t,.03);out.gain.setTargetAtTime(volume()*LEVEL*k,t,.04);},
  /** Something comes out of the backpack (or goes back in): the pack pops, a row of soft panel clicks upward (or down), a round knock as it shuts. */
  fold(out_:boolean){if(!on())return;const c=ctx!,t=c.currentTime;if(folds){const f=folds;f.gain.cancelScheduledValues(t);f.gain.setTargetAtTime(0,t,.02);}const g=folds=c.createGain();g.gain.value=1;g.connect(out);
   const tap=(at:number,f:number,v:number,len:number)=>{const o=c.createOscillator(),a=c.createGain();o.type='triangle';o.frequency.setValueAtTime(f*1.3,at);o.frequency.exponentialRampToValueAtTime(f,at+.04);a.gain.setValueAtTime(0,at);a.gain.linearRampToValueAtTime(v,at+.006);a.gain.exponentialRampToValueAtTime(.0004,at+len);a.gain.linearRampToValueAtTime(0,at+len+.01);o.connect(a).connect(g);o.start(at);o.stop(at+len+.02);};
   const row=[294,330,392,440,494,587],k=out_?1:.85;row.forEach((f,i)=>tap(t+(.16+i*.115)*k,out_?f:row[5-i],.055,.12));if(out_)tap(t+1.12,196,.13,.3);else tap(t+.92,147,.13,.28);this.bubbles(out_?9:7);},
  /** A ball is passed: a round knock and a few bubbles; k = how firm. */
  kick(k=.5){if(!on())return;const c=ctx!,t=c.currentTime,o=c.createOscillator(),a=c.createGain();o.type='triangle';o.frequency.setValueAtTime(210+90*k,t);o.frequency.exponentialRampToValueAtTime(82,t+.12);a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(.08+.16*k,t+.006);a.gain.exponentialRampToValueAtTime(.0005,t+.22);o.connect(a).connect(out);o.start(t);o.stop(t+.24);this.bubbles(2+Math.round(k*4));},
  /** Off you go: a soft tone that climbs. */
  rush(k=1){if(!on())return;const c=ctx!,t=c.currentTime,o=c.createOscillator(),a=c.createGain();o.type='sine';o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(150+230*k,t+.45);a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(.09*k,t+.12);a.gain.exponentialRampToValueAtTime(.0005,t+.6);o.connect(a).connect(out);o.start(t);o.stop(t+.62);this.bubbles(Math.round(9*k));},
  /** The sonar: one clear note and its echo further off. */
  ping(){if(!on())return;const c=ctx!,t=c.currentTime;for(const [at,g] of [[0,.11],[.55,.045],[1.15,.018]] as const){const o=c.createOscillator(),a=c.createGain();o.type='sine';o.frequency.setValueAtTime(880,t+at);o.frequency.exponentialRampToValueAtTime(840,t+at+.5);a.gain.setValueAtTime(0,t+at);a.gain.linearRampToValueAtTime(g,t+at+.012);a.gain.exponentialRampToValueAtTime(.0004,t+at+.75);o.connect(a).connect(out);o.start(t+at);o.stop(t+at+.78);}},
  tap(){if(!on())return;blip(ctx!.currentTime,520,.05);},
  bump(k=1){if(!on())return;const c=ctx!,t=c.currentTime,o=c.createOscillator(),a=c.createGain();o.frequency.setValueAtTime(130,t);o.frequency.exponentialRampToValueAtTime(58,t+.14);a.gain.setValueAtTime(0,t);a.gain.linearRampToValueAtTime(.22*k,t+.01);a.gain.exponentialRampToValueAtTime(.0005,t+.24);o.connect(a).connect(out);o.start(t);o.stop(t+.26);},
  /** The little motor: 0 = off, up to 1 at full speed. Made when it is first needed. */
  drive(k:number){if(!on())return;const c=ctx!,t=c.currentTime;if(!motor){if(k<=0)return;motor=c.createGain();motor.gain.value=0;const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=420;for(const [q,g] of [[62,.6],[93.5,.3],[124.6,.16]] as const){const o=c.createOscillator(),a=c.createGain();o.type='triangle';o.frequency.value=q;a.gain.value=g;o.connect(a).connect(f);o.start();tone.push(o);}f.connect(motor).connect(out);}
   motor.gain.setTargetAtTime(k>0?.05+.10*k:0,t,.25);tone.forEach((o,i)=>o.frequency.setTargetAtTime([62,93.5,124.6][i]*(.8+.55*k),t,.3));},
  find(){if(!on())return;const c=ctx!,t=c.currentTime;[523.3,659.3,784,1046.5].forEach((f,i)=>{const o=c.createOscillator(),a=c.createGain();o.type='triangle';o.frequency.value=f;a.gain.setValueAtTime(0,t+i*.11);a.gain.linearRampToValueAtTime(.12,t+i*.11+.02);a.gain.exponentialRampToValueAtTime(.0005,t+i*.11+.9);o.connect(a).connect(out);o.start(t+i*.11);o.stop(t+i*.11+1);});},
  /** A few times a second: how deep (m), how near a find is (0..1), whether under water, how fast the Current rushes by (0..1). */
  tick(depth:number,near:number,under:number,flow=0){if(!ctx||document.hidden)return;const v=volume(),t=ctx.currentTime;if(v===0){if(ctx.state==='running'&&++checked>6){checked=0;void ctx.suspend();}out.gain.setTargetAtTime(0,t,.05);return;}checked=0;if(ctx.state!=='running')return;
   out.gain.setTargetAtTime(v*LEVEL,t,.3);hush.gain.setTargetAtTime(.28+.34*under+.52*flow,t,.4);low.frequency.setTargetAtTime(Math.max(150,460-depth*13)+(1-under)*900+620*flow,t,.7);hum.gain.setTargetAtTime(near*near*.085*(.75+.25*Math.sin(t*2.2)),t,.25);},
  get state(){return ctx?ctx.state:'none';},
  dispose(){gone=true;document.removeEventListener('visibilitychange',vis);void ctx?.close().catch(()=>{});ctx=null;},
 };}
export type UnderSound=ReturnType<typeof createUnderSound>;
