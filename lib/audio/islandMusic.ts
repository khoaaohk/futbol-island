// Local copies of the original island's Towball's Crossing Deluxe soundtrack.
// Oct 7 2026: re-encoded from the 2.55 MB 160 kbps mp3 (with cover art) to 80 kbps AAC-LC, 1.05 MB. It is fetched only once
// the first user gesture unlocks audio (preload none; the src is set inside unlock/play), never on the cold page load.
// Dec 1 2026 (owner: "use less quality for the music", then "reduce that even more", "make sure that it loops seamlessly"):
// the welcome music is now a 25.7 s loop (12 bars at 112 bpm, units 0-5 of the original track, 1134000 samples at 44.1 kHz) cut on the
// bar grid, with an 80 ms linear crossfade of the music that follows the loop's end baked into its head, so end -> start is continuous.
// It ships as Ogg Opus (~104 KB at 32 kbps; HE-AAC was rejected: Chrome decodes it ~960 samples late and WebKit drops the SBR highs,
// so it cannot loop sample-accurately; Opus decodes to exactly 1234286 samples at 48 kHz in Chrome and WebKit, start offset 0).
// It is decoded once (decodeAudioData) and played by an AudioBufferSourceNode with loop = true, loopStart = 0 and loopEnd = the loop
// length: sample-accurate, no <audio> element gap. A browser that cannot decode Opus (canPlayType empty / decode error) falls back to the
// original 1 MB AAC track, decoded the same way and looped over its whole length; only then is that file fetched.
// The decoded loop is ~10 MB of PCM (stereo float32 at 48 kHz). Fetched only after the first gesture, never on the cold page load.
const TRACK_LOOP='/music/01-welcome.loop26-e312bef9.ogg';
const TRACK_ORIGINAL='/music/01-welcome.m4a';
const LOOP_SECONDS=1134000/44100;
/** Heat pass 4 (user decision Sep 26 2026): the music fades out (~1 s) after 30 s with no player input and fades back in on the next
 * input; `onAudible` tells the shared sound context when music stops, so it can suspend while nothing is audible. */
export const MUSIC_IDLE_MS=30000;
/** The island's one idle controller (user decision Sep 26 2026): after MUSIC_IDLE_MS with no real input, and nothing the child
 * started still playing (`active`: an open lesson/play, a card or story film, a voice line), the whole mix fades out: the music
 * here, and `onIdle(true)` lets the sound context fade its master and suspend. The next trusted pointer/touch/key input undoes it. */
export type IslandIdleHooks={active?:()=>boolean;onIdle?:(idle:boolean)=>void};
export const IDLE_FADE_SECONDS=1.5;
/** The stadium crossfade's time constant (s): setTargetAtTime reaches ~95% in 3 × this (~2.4 s). */
export const STADIUM_MUSIC_TC=.8;
type TrackWire={context:AudioContext;gain:GainNode};
/** The music "element": the same small surface the state machine below used on an <audio> (paused, play(), pause(), currentTime,
 *  error, 'play' / 'error' events), backed by one decoded buffer and a looping AudioBufferSourceNode (resumes from where it paused). */
function createLoopTrack(){
  const listeners:Record<string,Array<()=>void>>={};
  const emit=(type:string)=>{for(const fn of listeners[type]??[])fn();};
  let wire:TrackWire|null=null,buffer:AudioBuffer|null=null,loopEnd=0,loading:Promise<boolean>|null=null;
  let node:AudioBufferSourceNode|null=null,offset=0,startedAt=0,errorCode:number|null=null;
  const sources=()=>{
    const list:string[]=[];
    try{if(typeof Audio==='function'){const probe=new Audio();if(typeof probe.canPlayType!=='function'||probe.canPlayType('audio/ogg; codecs="opus"'))list.push(TRACK_LOOP);}else list.push(TRACK_LOOP);}catch{list.push(TRACK_LOOP);}
    list.push(TRACK_ORIGINAL);return list;
  };
  const load=():Promise<boolean>=>loading??(loading=(async()=>{
    for(const url of sources()){
      try{
        const response=await fetch(url);if(!response.ok)throw new Error('http '+response.status);
        const bytes=await response.arrayBuffer();
        const decoded=await new Promise<AudioBuffer>((resolve,reject)=>{const pending=wire!.context.decodeAudioData(bytes,resolve,reject);if(pending&&typeof pending.then==='function')pending.then(resolve,reject);});
        buffer=decoded;loopEnd=url===TRACK_LOOP?Math.min(LOOP_SECONDS,decoded.duration):decoded.duration;return true;
      }catch{/* try the next source */}
    }
    errorCode=4;emit('error');return false;
  })());
  const stopNode=()=>{
    if(!node||!wire)return;
    offset=loopEnd>0?(offset+Math.max(0,wire.context.currentTime-startedAt))%loopEnd:0;
    try{node.stop();}catch{/* already stopped */}
    try{node.disconnect();}catch{/* already disconnected */}
    node=null;
  };
  const startNode=()=>{
    if(node||!buffer||!wire||track.paused)return;
    const next=wire.context.createBufferSource();
    next.buffer=buffer;next.loop=true;next.loopStart=0;next.loopEnd=loopEnd;next.connect(wire.gain);
    startedAt=wire.context.currentTime;next.start(0,offset%loopEnd);node=next;
  };
  const track={
    paused:true,loop:true,
    get currentTime(){return node&&wire&&loopEnd>0?(offset+Math.max(0,wire.context.currentTime-startedAt))%loopEnd:offset;},
    get error(){return errorCode===null?null:{code:errorCode};},
    attach(context:AudioContext,gain:TrackWire['gain']){wire={context,gain};},
    addEventListener(type:string,fn:()=>void){(listeners[type]??(listeners[type]=[])).push(fn);},
    play():Promise<void>{
      track.paused=false;emit('play');
      if(track.paused||!wire)return Promise.resolve();
      return load().then(ok=>{if(!ok)throw new Error('music decode failed');startNode();});
    },
    pause(){track.paused=true;stopNode();},
    dispose(){track.pause();buffer=null;loading=null;wire=null;},
  };
  return track;
}
const clock=()=>typeof performance!=='undefined'?performance.now():Date.now();
const timers=typeof setTimeout==='function'&&typeof window!=='undefined'&&typeof window.addEventListener==='function';
export function createIslandMusic(initialEnabled=true,initialVolume=.04,sharedContext?:()=>AudioContext|null,onAudible?:(audible:boolean)=>void,idleHooks:IslandIdleHooks={}){
  const audio=createLoopTrack();
  let context:AudioContext|null=null,gain:GainNode|null=null;
  let volume=Math.max(0,Math.min(1,initialVolume));
  let mediaPaused=false,bottleOpen=false,sceneActive=true,pageActive=true;
  let enabled=initialEnabled,ducked=false,unlocked=false,disposed=false,idle=false,lastInput=clock(),audibleNow=false;
  let idleTimer:ReturnType<typeof setTimeout>|undefined;
  /** DRIP FC Stadium (lib/audio/stadiumSound.ts): 0..1, how far the stadium's sound has faded the music out (1 = out, paused). */
  let stadiumFade=0;
  const level=()=>volume*(1-stadiumFade);
  const audible=(on:boolean)=>{if(on===audibleNow)return;audibleNow=on;onAudible?.(on);};
  let pauseTimer:ReturnType<typeof setTimeout>|undefined;
  let resumePending:Promise<void>|null=null,suspendPending:Promise<void>|null=null,playPending:Promise<void>|null=null,gainTarget=0,retryPlay=false;
  const allowed=()=>enabled&&!bottleOpen&&!mediaPaused&&!ducked&&!idle&&sceneActive&&pageActive&&!(typeof window!=='undefined'&&/^\/arcade(?:\/|$)/.test(window.location?.pathname??''))&&stadiumFade<1&&!document.hidden&&!disposed;
  const clear=()=>{if(pauseTimer!==undefined)clearTimeout(pauseTimer);pauseTimer=undefined;};
  // Anything that starts the element while music is not allowed (iOS resuming it after an interruption, a lock-screen play) stops at once.
  if(typeof audio.addEventListener==='function')audio.addEventListener('play',()=>{if(!allowed())audio.pause();});
  function fade(target:number,seconds:number){
    if(!gain||!context||gainTarget===target)return;
    gainTarget=target;
    gain.gain.cancelScheduledValues(context.currentTime);
    gain.gain.setTargetAtTime(target,context.currentTime,seconds);
  }
  function pause(immediate=false,fadeSeconds=.06){
    clear();
    fade(0,fadeSeconds);
    const stop=()=>{
      audio.pause();audible(false);
      if(!sharedContext&&context?.state==='running'&&!suspendPending)suspendPending=context.suspend().catch(()=>{}).finally(()=>{
        suspendPending=null;
        if(allowed())play();
      });
    };
    if(immediate)stop();else pauseTimer=setTimeout(stop,fadeSeconds>.1?Math.round(fadeSeconds*3600):260);
  }
  function play(userGesture=false){
    if(!unlocked||!allowed()||!context||!gain)return;
    clear();
    if(suspendPending)return;
    const current=context;
    const start=(allowSuspended=false)=>{
      if(!allowed()){if(!disposed)pause(true);return;}
      if(current.state!=='running'&&!allowSuspended)return;
      // Pointer events may unlock repeatedly while steering. Only real state
      // changes fade the music, and a loading play request is never duplicated.
      fade(level(),stadiumFade>0?STADIUM_MUSIC_TC:.3);audible(true);
      if(audio.paused&&playPending){retryPlay=true;return;}
      if(audio.paused){
        try{
          retryPlay=false;
          playPending=audio.play().then(()=>{if(!allowed())audio.pause();}).catch(()=>{}).finally(()=>{
            playPending=null;
            if(retryPlay&&allowed()&&audio.paused){retryPlay=false;play();}
          });
        }catch{/* The next user gesture may retry a browser-blocked play. */}
      }
    };
    if(current.state==='running'){start();return;}
    if(!resumePending)resumePending=current.resume().then(()=>start()).catch(()=>{}).finally(()=>{resumePending=null;});
    // iOS requires media.play() in the actual tap, not after resume resolves.
    if(userGesture)start(true);
  }
  function unlock(){
    // The first real gesture always unlocks, even while music isn't allowed yet (the arrival replay, a menu, a duck): the old
    // early return threw those taps away, so music only started on a later tap that happened to land at an allowed moment
    // (e.g. the Paths icon). Unlocked, it starts as soon as it is allowed, including on the first move (Sep 30 2026).
    if(!enabled||disposed)return;
    try{
      if(!context){
        const AC=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
        if(!AC)return;
        context=sharedContext?sharedContext():new AC();if(!context)return;gain=context.createGain();gain.gain.value=0;
        gain.connect(context.destination);audio.attach(context,gain);
      }
      const first=!unlocked;unlocked=true;
      if(allowed()){play(true);return;}
      // Not allowed right now: prime the element inside this gesture (iOS only lets media start from a tap) at zero gain; the
      // 'play' listener pauses it again at once, and a later play() without a gesture is then permitted.
      if(first&&audio.paused){try{void audio.play().then(()=>{if(!allowed())audio.pause();}).catch(()=>{});}catch{}}
    }catch{/* Keep exploration working when audio is unavailable. */}
  }
  // Idle pause: one timer, re-armed only when it fires (inputs just stamp the time). Any pointer/key/wheel input resumes in the gesture.
  // Playback the child started counts as activity: the fade waits until MUSIC_IDLE_MS after it ends.
  const checkIdle=()=>{idleTimer=undefined;if(disposed)return;if(!idle&&idleHooks.active?.())lastInput=clock();const quiet=clock()-lastInput;if(quiet<MUSIC_IDLE_MS){idleTimer=setTimeout(checkIdle,Math.min(MUSIC_IDLE_MS-quiet,5000));return;}
    if(!idle){idle=true;if(!audio.paused||playPending)pause(false,IDLE_FADE_SECONDS/3.6);idleHooks.onIdle?.(true);}};
  // Only real input (isTrusted): a synthetic or programmatic event never wakes the mix.
  const input=(event:Event)=>{if(event&&event.isTrusted===false)return;lastInput=clock();if(idleTimer===undefined&&!disposed)idleTimer=setTimeout(checkIdle,MUSIC_IDLE_MS);if(idle){idle=false;idleHooks.onIdle?.(false);play(true);}};
  const INPUTS=['pointerdown','pointermove','keydown','wheel','touchstart'] as const;
  if(timers){for(const type of INPUTS)window.addEventListener(type,input,{capture:true,passive:true});idleTimer=setTimeout(checkIdle,MUSIC_IDLE_MS);}
  const bottle=(event:Event)=>{bottleOpen=Boolean((event as CustomEvent).detail);if(bottleOpen)pause();else play();};
  document.addEventListener('fi2-bottle-ocean',bottle);
  const pageHide=()=>{pageActive=false;pause(true);};
  const pageShow=()=>{pageActive=true;play();};
  if(timers){window.addEventListener('pagehide',pageHide);window.addEventListener('pageshow',pageShow);}
  return {
    unlock,
    setSceneActive(value:boolean){sceneActive=value;if(value)play();else pause(true);},
    setMediaPaused(value:boolean){mediaPaused=value;if(value)pause(true);else play();},
    setVolume(value:number){if(!Number.isFinite(value))return;volume=Math.max(0,Math.min(1,value));if(allowed())fade(level(),.08);},
    setEnabled(value:boolean){enabled=value;if(value)unlock();else pause();},
    /** The stadium crossfade (Town, from stadiumSound.musicFade, already quantised with hysteresis): the music eases to
     *  volume × (1 − value) over ~2.4 s, and at 1 fades out and pauses (no decoding inside the bowl); it comes back the same way. */
    setStadiumFade(value:number){const v=Number.isFinite(value)?Math.max(0,Math.min(1,value)):0;if(v===stadiumFade)return;const was=stadiumFade;stadiumFade=v;
      if(v>=1){if(!audio.paused||playPending)pause(false,STADIUM_MUSIC_TC);return;}if(was>=1){play();return;}if(allowed())fade(level(),STADIUM_MUSIC_TC);},
    setDucked(value:boolean){if(ducked===value)return;ducked=value;if(value)pause();else play();},
    visibility(){if(document.hidden)pause(true);else play();},
    getState(){return {sceneActive,pageActive,idle,enabled,ducked,unlocked,paused:audio.paused,time:audio.currentTime,track:'01-welcome',level:volume,stadiumFade,volume:gain?.gain.value??0,contextState:context?.state??'locked',disposed,sharedContext:!!sharedContext,error:audio.error?.code??null};},
    dispose(){if(disposed)return;if(timers){window.removeEventListener('pagehide',pageHide);window.removeEventListener('pageshow',pageShow);}document.removeEventListener('fi2-bottle-ocean',bottle);if(timers){for(const type of INPUTS)window.removeEventListener(type,input,{capture:true});if(idleTimer!==undefined)clearTimeout(idleTimer);}disposed=true;clear();audible(false);audio.dispose();gain?.disconnect();if(context&&!sharedContext)void context.close().catch(()=>{});},
  };
}
