// The sea as one hears it from the land (?shore=1; Khoa, Dec 31 2026, on the west cliffs: "the stadium noise should be lower and should hear the waves and ocean more"). Until then the island had
// no sound of the sea at all but the swimmer's own. One baked loop (three waves of uneven length and strength, each a low swell, a hiss as it breaks and a long run back), one filter, one gain,
// one panner on the island's shared context and effects bus, so the volume setting, mute, hide and idle apply unchanged. No file, no download.
// How loud: how much sea lies near, looked for in eight directions; one direction a tenth of a second (five questions at most), so walking costs next to nothing. Asleep far inland.
import type {StadiumSoundFrame} from './stadiumSound';
export type SeaHost={ctx:()=>AudioContext|null;master:()=>GainNode|null;ok:()=>boolean;changed:()=>void;wake:()=>void;bind?:(s:{active():boolean;stop(now?:boolean):void})=>void};
/** What it needs of a picture: where the player is, h metres up, the camera's right (rx, rz), under water (0..1). */
export type SeaFrame=Pick<StadiumSoundFrame,'x'|'z'|'h'|'rx'|'rz'>&{swimming:boolean};
export const SEA={rate:11025,length:19,tick:.1,gain:.95,/** metres out, and how loud the sea is from there */at:[6,16,30,48,72] as const,loud:[1,.86,.58,.32,.12] as const,/** duller from afar (Hz) */near:3600,far:620,/** the last of it goes when it has been silent this long (s) */stopAfter:4} as const;
const {PI,sin,cos,min,max,hypot,abs}=Math;
/** The three waves of the loop: when each breaks (s), how long it takes to rise and to run out, how strong. */
export const WAVES=[[3.1,2.4,4.4,1],[9.0,1.9,3.6,.72],[15.2,2.6,4.6,.92]] as const;
/** How far wave w has come at second t of the loop, 0..1 (it runs over the seam). */
export const surge=(t:number,w:(typeof WAVES)[number])=>{const [at,up,out]=w,L=SEA.length;let d=t-at;if(d>L/2)d-=L;else if(d<-L/2)d+=L;return d<0?d<-up?0:(1+d/up)**2:Math.exp(-d/out*2.6);};
/** Fills the loop a piece at a time (a phone would stand still for the whole of it); done when it answers true. */
export function bake(d:Float32Array,rate:number,noise:()=>number=Math.random){
 const n=d.length,FADE=min(n>>2,rate>>1),head=new Float32Array(FADE);let i=0,a=0,b=0,c=0;
 return (many:number)=>{for(let k=0;k<many&&i<n+FADE;k++,i++){const t=(i%n)/rate,w=noise()*2-1;let low=0,hiss=0;for(const W of WAVES){const s=surge(t,W)*W[3];low+=s;const e=t-W[0],late=surge((t-.25+SEA.length)%SEA.length,W);/* it hisses only once it breaks, and longest on the way back */if(e>-.25||e<-SEA.length/2)hiss+=late*W[3];}
   a+=(w-a)*.035;b+=(a-b)*.2;c+=(w-c)*.55;const v=.6*(b*4.6*(.34+.66*min(1,low))+(w-c)*.30*min(1,hiss)+(c-a)*.17*(.12+min(1,hiss)));
   if(i<FADE)head[i]=v;if(i<n)d[i]=v;else{/* the end runs into the beginning */const q=(i-n)/FADE;d[i-n]=v*cos(q*PI/2)+head[i-n]*sin(q*PI/2);}}
  return i>=n+FADE;};}
/** `water(x, z)`: open sea there. */
export function createSeaAmbience(host:SeaHost,water:(x:number,z:number)=>boolean){
 let acc=0,look=0,quiet=0,loud=0,side=0,buf:AudioBuffer|null=null,work:((many:number)=>boolean)|null=null,g:{src:AudioBufferSourceNode;f:BiquadFilterNode;gain:GainNode;pan:StereoPannerNode|null}|null=null,lastG=-1,lastF=-1,lastP=-9;const dirs=new Float32Array(8),debug={loud:0,side:0,playing:false,asked:0};
 function stop(now=false){const s=g,c=host.ctx();if(!s)return;g=null;lastG=lastF=-1;lastP=-9;debug.playing=false;const over=()=>{for(const n of [s.src,s.f,s.gain,s.pan])n?.disconnect();host.changed();};s.src.onended=over;try{if(now||!c)s.src.stop();else{const t=c.currentTime;s.gain.gain.cancelScheduledValues(t);s.gain.gain.setTargetAtTime(0,t,.25);s.src.stop(t+1.2);}}catch{over();}}
 function start(c:AudioContext,m:GainNode){const src=c.createBufferSource(),f=c.createBiquadFilter(),gain=c.createGain(),pan=c.createStereoPanner?.()??null;src.buffer=buf;src.loop=true;f.type='lowpass';f.Q.value=.3;f.frequency.value=SEA.far;gain.gain.value=0;src.connect(f);f.connect(gain);if(pan){gain.connect(pan);pan.connect(m);}else gain.connect(m);src.start(c.currentTime,Math.random()*SEA.length);g={src,f,gain,pan};debug.playing=true;}
 host.bind?.({active:()=>!!g,stop});
 return {debug,
  /** Every picture; it works ten times a second. `crowd`: 0..1, how far one is in the stadium (its own noise covers the sea there). */
  update(dt:number,f:SeaFrame,crowd=0){acc+=dt;if(acc<SEA.tick)return;const step=min(.5,acc);acc=0;
   {const a=look*PI/4,u=sin(a),v=cos(a);let w=0;for(let i=0;i<SEA.at.length;i++){debug.asked++;if(water(f.x+u*SEA.at[i],f.z+v*SEA.at[i])){w=SEA.loud[i];break;}}dirs[look]=w;look=(look+1)%8;}
   let most=0,sum=0,x=0,z=0;for(let i=0;i<8;i++){const w=dirs[i];most=max(most,w);sum+=w;x+=w*sin(i*PI/4);z+=w*cos(i*PI/4);}
   const open=sum/8,/* all round there is sea: no surf far out */out=open>.95?.55:1,high=1/(1+max(0,f.h-24)/45),want=(.72*most+.28*open)*out*high*(1-min(1,max(0,crowd-.5)*2))*(f.swimming?.35:1);
   loud+=(want-loud)*min(1,step/.9);const l=hypot(x,z),p=l>.01?(x*f.rx+z*f.rz)/max(l,1)*.55*(1-open):0;side+=(max(-.55,min(.55,p))-side)*min(1,step/.5);debug.loud=loud;debug.side=side;
   if(loud<.012){quiet+=step;if(g&&quiet>SEA.stopAfter)stop();else if(g&&lastG!==0){lastG=0;const c=host.ctx();if(c)g.gain.gain.setTargetAtTime(0,c.currentTime,.5);}return;}quiet=0;
   const c=host.ctx();if(!c)return;/* no touch yet: nothing is made */if(!buf||work){if(!buf){buf=c.createBuffer(1,SEA.rate*SEA.length,SEA.rate);work=bake(buf.getChannelData(0),SEA.rate);}if(work&&work(16000))work=null;return;}
   if(!host.ok()){if(g)stop();host.wake();return;}if(!g){const m=host.master();if(!m)return;start(c,m);}
   const t=c.currentTime,v=SEA.gain*loud,hz=SEA.far+(SEA.near-SEA.far)*most*most;if(abs(v-lastG)>.006){lastG=v;g!.gain.gain.setTargetAtTime(v,t,.35);}if(abs(hz-lastF)>40){lastF=hz;g!.f.frequency.setTargetAtTime(hz,t,.35);}if(g!.pan&&abs(side-lastP)>.02){lastP=side;g!.pan.pan.setTargetAtTime(side,t,.3);}},
  dispose(){stop(true);buf=null;work=null;}};}
export type SeaAmbience=ReturnType<typeof createSeaAmbience>;
