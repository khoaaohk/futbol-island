// A very small WebAudio in Node (SAND-8): just what lib/sand/sandSound.ts uses, rendered block by block, so its sound can be measured
// without a browser: clicks, level, silence, node counts. Filters are the spec's biquads; parameters are straight lines and steps.
'use strict';
class Param{constructor(v){this.value0=v;this.ev=[];this.automationRate='a-rate';this.count=0;}
 get value(){return this.last??this.value0;}set value(v){this.value0=v;this.last=v;this.ev.length=0;}
 setValueAtTime(v,t){this.put({t,v,ramp:false});}linearRampToValueAtTime(v,t){this.put({t,v,ramp:true});}
 put(e){if(!Number.isFinite(e.t)||!Number.isFinite(e.v))throw new Error('a bad time or value');this.count++;let i=this.ev.length;while(i>0&&this.ev[i-1].t>e.t)i--;this.ev.splice(i,0,e);}
 cancelScheduledValues(t){this.ev=this.ev.filter(e=>e.t<t);}
 at(t){const E=this.ev;while(E.length>1&&E[1].t<=t)E.shift();if(!E.length||E[0].t>t)return this.last=this.value0;const a=E[0],b=E[1];return this.last=b&&b.ramp?a.v+(b.v-a.v)*(t-a.t)/(b.t-a.t):a.v;}}
class Node{constructor(c){this.c=c;this.in=[];this.out=[];this.L=new Float64Array(128);this.R=new Float64Array(128);this.block=-1;c.made++;c.all.add(this);}
 connect(n){this.out.push(n);n.in.push(this);return n;}
 disconnect(){for(const n of this.out)n.in=n.in.filter(q=>q!==this);this.out=[];this.c.all.delete(this);}
 pull(b,t){if(this.block===b)return;this.block=b;this.L.fill(0);this.R.fill(0);for(const n of this.in){n.pull(b,t);for(let i=0;i<128;i++){this.L[i]+=n.L[i];this.R[i]+=n.R[i];}}this.run(t);}
 run(){}
 lin(p,t){const d=128/this.c.sampleRate,next=p.ev[1]?.t;if(next!==undefined&&next>t&&next<t+d||p.ev.length&&p.ev[0].t>t){const q=new Float64Array(128);for(let i=0;i<128;i++)q[i]=p.at(t+i/this.c.sampleRate);return i=>q[i];}const a=p.at(t),b=(p.ev[1]&&p.ev[1].ramp)?a+(p.ev[1].v-a)*Math.min(1,d/(p.ev[1].t-t)):a;return i=>a+(b-a)*i/128;}}
class Gain extends Node{constructor(c){super(c);this.gain=new Param(1);}run(t){const g=this.lin(this.gain,t);for(let i=0;i<128;i++){const k=g(i);this.L[i]*=k;this.R[i]*=k;}}}
class Pan extends Node{constructor(c){super(c);this.pan=new Param(0);}run(t){const x=(this.pan.at(t)+1)/2*Math.PI/2,a=Math.cos(x),b=Math.sin(x);for(let i=0;i<128;i++){const m=this.L[i];this.L[i]=m*a;this.R[i]=m*b;}}}
class Shaper extends Node{run(){const C=this.curve,n=C.length,f=v=>{const q=(n-1)/2*(v+1);if(q<=0)return C[0];if(q>=n-1)return C[n-1];const k=Math.floor(q);return C[k]+(C[k+1]-C[k])*(q-k);};for(let i=0;i<128;i++){this.L[i]=f(this.L[i]);this.R[i]=f(this.R[i]);}}}
class Biquad extends Node{constructor(c){super(c);this.type='lowpass';this.frequency=new Param(350);this.Q=new Param(1);this.s=[0,0,0,0,0,0,0,0];}
 run(t){const w=2*Math.PI*Math.min(.499,Math.max(0,this.frequency.at(t))/this.c.sampleRate),q=this.Q.at(t),sn=Math.sin(w),cs=Math.cos(w);let b0,b1,b2,al;
  if(this.type==='lowpass'){al=sn/(2*Math.pow(10,q/20));b0=b2=(1-cs)/2;b1=1-cs;}else if(this.type==='bandpass'){al=sn/(2*q);b0=al;b1=0;b2=-al;}else throw new Error('filter '+this.type);
  const a0=1+al,a1=-2*cs/a0,a2=(1-al)/a0;b0/=a0;b1/=a0;b2/=a0;const s=this.s;
  for(const [X,o] of [[this.L,0],[this.R,4]])for(let i=0;i<128;i++){const x=X[i],y=b0*x+b1*s[o]+b2*s[o+1]-a1*s[o+2]-a2*s[o+3];s[o+1]=s[o];s[o]=x;s[o+3]=s[o+2];s[o+2]=y;X[i]=y;}}}
class Source extends Node{constructor(c){super(c);this.on=Infinity;this.off=Infinity;c.sources++;}start(t=0,o=0,len=Infinity){this.on=Math.max(t,this.c.currentTime);this.pos=o;this.left=len;}stop(t=0){this.off=t;}
 live(t){if(this.over)return false;if(t>=this.off)this.end();return t>=this.on&&t<this.off;}end(){this.over=true;this.c.ended++;const f=this.onended;if(f)queueMicrotask(f);}}
class Buf extends Source{constructor(c){super(c);this.playbackRate=new Param(1);this.loop=false;this.loopStart=0;this.loopEnd=0;}run(t){if(!this.live(t))return;if(!this.loop&&(this.left<=0||this.pos>=this.buffer.length/this.buffer.sampleRate)){this.end();return;}const d=this.buffer.d,n=d.length,r=this.lin(this.playbackRate,t);const from=this.loop&&this.loopEnd>0?this.loopStart*this.buffer.sampleRate:0,to=this.loop&&this.loopEnd>0?this.loopEnd*this.buffer.sampleRate:n,p0=this.pos;let p=this.pos*this.buffer.sampleRate;const k=this.buffer.sampleRate/this.c.sampleRate;for(let i=0;i<128;i++){const j=Math.floor(p),f=p-j;this.L[i]=this.R[i]=d[j%n]*(1-f)+d[(j+1)%n]*f;p+=k*r(i);if(this.loop&&p>=to)p-=to-from;}this.pos=p/this.buffer.sampleRate;if(!this.loop)this.left-=this.pos-p0;}}
class Osc extends Source{constructor(c){super(c);this.frequency=new Param(440);this.ph=0;}run(t){if(!this.live(t))return;const f=this.lin(this.frequency,t);for(let i=0;i<128;i++){this.L[i]=this.R[i]=Math.sin(this.ph);this.ph=(this.ph+2*Math.PI*f(i)/this.c.sampleRate)%(2*Math.PI);}}}
class MiniAudioContext{constructor(rate=48000,state='running'){this.sampleRate=rate;this.block=0;this.made=0;this.sources=0;this.ended=0;this.all=new Set();this.destination=new Node(this);this.state=state;this.fns=new Set();this.resumes=0;}
 get currentTime(){return this.block*128/this.sampleRate;}
 addEventListener(_e,f){this.fns.add(f);}removeEventListener(_e,f){this.fns.delete(f);}
 set(s){if(this.state!==s){this.state=s;for(const f of [...this.fns])f();}return Promise.resolve();}
 resume(){this.resumes++;return this.locked?Promise.reject(new Error('needs a touch')):this.set('running');}suspend(){return this.set('suspended');}
 createBuffer(_ch,n,sampleRate){const d=new Float32Array(n);return {d,sampleRate,length:n,getChannelData:()=>d};}
 createGain(){return new Gain(this);}createBiquadFilter(){return new Biquad(this);}createStereoPanner(){return new Pan(this);}createWaveShaper(){return new Shaper(this);}createBufferSource(){return new Buf(this);}createOscillator(){return new Osc(this);}
 /** render up to time t; returns [left, right] of the new part (nothing while suspended: its clock stands still) */
 render(sec){const n=Math.round(sec*this.sampleRate/128),L=new Float32Array(n*128),R=new Float32Array(n*128);if(this.state!=='running')return [L,R];for(let b=0;b<n;b++){this.destination.pull(this.block,this.currentTime);L.set(this.destination.L,b*128);R.set(this.destination.R,b*128);this.block++;}return [L,R];}}
module.exports={MiniAudioContext};
