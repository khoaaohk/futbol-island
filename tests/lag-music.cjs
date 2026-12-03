// lag_music (lag3, Dec 2 2026; _recovery-nov20/LAG3-DEC2.md): the music element is loaded and routed into the island's prepared
// (suspended) context under the loading card, so the first input only resumes the context and plays an already-loaded element.
// Off (no prepare call) = today's path, pinned by music-continuity.cjs; here: what prepare changes and what it must not change.
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript'),assert=require('node:assert/strict');
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
const src=ts.transpileModule(fs.readFileSync('lib/audio/islandMusic.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
function fixture(){
 const log=[];let audio;const doc={hidden:false,addEventListener(){},removeEventListener(){}};
 class Audio{constructor(){audio=this;this.paused=true;this.preload='';this.pending=[];this.listeners={};}canPlayType(){return 'maybe';}addEventListener(t,f){(this.listeners[t]??=[]).push(f);}set src(v){this.url=v;log.push('src');}getAttribute(){return this.url;}removeAttribute(){delete this.url;}load(){log.push('load:'+this.preload);}pause(){this.paused=true;}play(){log.push('play');const d=deferred();this.pending.push(d);return d.promise;}finish(){this.paused=false;this.pending.shift().resolve();}}
 class AudioContext{constructor(){this.state='suspended';this.currentTime=0;this.destination={};this.pending=[];}createGain(){log.push('gain');const g={gain:{value:0,cancelScheduledValues(){},setTargetAtTime(v){g.gain.value=v;log.push('ramp:'+v);}},connect(){},disconnect(){}};return g;}createMediaElementSource(){log.push('mes');return {connect(){},disconnect(){}};}resume(){log.push('resume');const d=deferred();this.pending.push(d);return d.promise;}finish(){this.state='running';this.pending.shift().resolve();}suspend(){this.state='suspended';return Promise.resolve();}close(){this.state='closed';return Promise.resolve();}}
 const m={exports:{}};vm.runInNewContext(src,{exports:m.exports,module:m,Audio,window:{AudioContext},document:doc,setTimeout,clearTimeout,Math,Number});
 const ctx=new AudioContext();let adopted=0;
 return {m:m.exports,ctx,log,get audio(){return audio},shared:()=>{adopted++;return ctx;},adopted:()=>adopted,AudioContext};
}
(async()=>{
 // 1. prepare: src + load (preload auto) + gain + media-element source on the prepared context; nothing plays, nothing resumes, gain 0.
 {const f=fixture();const music=f.m.createIslandMusic(true,.25,f.shared);music.prepare(f.ctx);
  assert.deepEqual(f.log,['src','load:auto','gain','mes'],'prepare loads the element and routes it, nothing else');
  assert.equal(f.adopted(),0,'prepare adopts nothing (the sound module still sees no context until the first gesture)');
  music.setVolume(.6);music.setStadiumFade(.5);assert.equal(f.log.filter(x=>x.startsWith('ramp')).length,0,'no gain ramps before the first gesture (it fades in from 0 at the first play, as before)');
  assert.equal(music.getState().unlocked,false);assert.equal(f.audio.paused,true);
  music.prepare(f.ctx);assert.equal(f.log.length,4,'prepare runs once');
  // 2. first gesture: no src, no load, no node construction: adopt + resume + play inside the gesture, one fade-in ramp.
  f.log.length=0;music.setStadiumFade(0);music.unlock();
  assert.deepEqual(f.log.filter(x=>!x.startsWith('ramp')),['resume','play'],'the first input only resumes the context and plays the loaded element');
  assert.equal(f.adopted(),1,'the shared context is adopted where the old path adopted it');
  assert.deepEqual(f.log.filter(x=>x.startsWith('ramp')),['ramp:0.6'],'one fade-in to the set volume');
  f.ctx.finish();await flush();f.audio.finish();await flush();for(let i=0;i<30;i++)music.unlock();assert.equal(f.log.filter(x=>x==='play').length,1,'steering never restarts it');
  music.dispose();}
 // 3. music off: prepare does nothing (no download), and the old unlock-time path still works if turned on later.
 {const f=fixture();const music=f.m.createIslandMusic(false,.25,f.shared);music.prepare(f.ctx);assert.deepEqual(f.log,[],'music off: no download, no routing');
  music.setEnabled(true);assert.deepEqual(f.log.filter(x=>!x.startsWith('ramp')),['gain','mes','resume','src','play'],'enabled later: today\'s unlock path');music.dispose();}
 // 4. no prepared context (lag_audio off / sound muted and music off): only the element is preloaded; the gesture builds the nodes as before.
 {const f=fixture();const music=f.m.createIslandMusic(true,.25,f.shared);music.prepare(null);assert.deepEqual(f.log,['src','load:auto']);f.log.length=0;music.unlock();
  assert.deepEqual(f.log.filter(x=>!x.startsWith('ramp')),['gain','mes','resume','play'],'no src again; nodes built in the gesture as before');music.dispose();}
 // 5. a closed context is never routed into.
 {const f=fixture();const music=f.m.createIslandMusic(true,.25,f.shared);f.ctx.state='closed';music.prepare(f.ctx);assert.deepEqual(f.log,['src','load:auto']);music.dispose();}
 // 6. a source error before the gesture moves to the next source but cannot start playback.
 {const f=fixture();const music=f.m.createIslandMusic(true,.25,f.shared);music.prepare(f.ctx);for(const fn of f.audio.listeners.error)fn();assert.equal(f.log.includes('play'),false,'no play before the first gesture');assert.match(f.audio.url,/\.webm$/);music.dispose();}
 // 7. Town wiring: behind lagOn('music'), only when the music setting is on, routed into the sound module's prepared context.
 const town=fs.readFileSync('components/Town.tsx','utf8');assert.match(town,/if\(lagOn\('music'\)&&savedMusic\)music\.prepare\(sound\.peekContext\(\)\);/);
 const sw=fs.readFileSync('lib/lagSwitches.ts','utf8');assert.match(sw,/\|'music'/);
 console.log('PASS lag-music: prepare loads + routes the element with no sound and no gain change; the first gesture only resumes + plays; music off / no context / closed context / source errors behave as before');
})().catch(e=>{console.error(e);process.exit(1);});
