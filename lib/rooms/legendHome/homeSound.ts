import {shopAudioContext} from '@/lib/shop/shopSound';
import {isSoundEnabled,getSoundVolume} from '@/lib/games/sound';
/** Nando's home: the sea under the floor. One short loop of soft noise (made once), two slow swells over it; no file. Quieter behind a card, silent in a hidden tab, stopped on the way out. */
export function createSeaBed(){
 let c:AudioContext|null=null,out:GainNode|null=null,nodes:(AudioBufferSourceNode|OscillatorNode)[]=[],dead=false,quiet=false;
 const level=()=>isSoundEnabled()&&!document.hidden?getSoundVolume()*(quiet?.03:.075):0,ramp=(s=.6)=>{if(c&&out)out.gain.setTargetAtTime(level(),c.currentTime,s/3);};
 return {input(){if(dead)return;if(out){ramp();return;}c=shopAudioContext();if(!c||c.state!=='running')return;
   const n=c.sampleRate*4,buf=c.createBuffer(1,n,c.sampleRate),d=buf.getChannelData(0);let s=7,b=0;for(let i=0;i<n;i++){s=(Math.imul(s,1664525)+1013904223)>>>0;b+=((s/2147483648-1)-b)*.18;d[i]=b*2.2;}for(let i=0;i<4000;i++){const t=i/4000;d[i]=d[i]*t+d[n-4000+i]*(1-t);}
   const src=c.createBufferSource(),f=c.createBiquadFilter(),swell=c.createGain(),lfo=c.createOscillator(),k=c.createGain();src.buffer=buf;src.loop=true;src.loopEnd=(n-4000)/c.sampleRate;f.type='lowpass';f.frequency.value=620;swell.gain.value=.6;lfo.frequency.value=.13;k.gain.value=.38;lfo.connect(k);k.connect(swell.gain);out=c.createGain();out.gain.value=0;src.connect(f);f.connect(swell);swell.connect(out);out.connect(c.destination);src.start();lfo.start();nodes=[src,lfo];ramp(2);},
  duck(v:boolean){quiet=v;ramp();},refresh(){ramp(.2);},fadeOut(){if(c&&out)out.gain.setTargetAtTime(0,c.currentTime,.08);},
  dispose(){dead=true;for(const x of nodes){try{x.stop();}catch{/* over */}x.disconnect();}nodes=[];out?.disconnect();const cc=c;c=null;out=null;if(cc&&cc.state==='running')void cc.suspend().catch(()=>{});}};}
