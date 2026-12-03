// lag_audio (first-step, Dec 2 2026): islandSound.prepare() constructs the context while the island loads (held suspended, invisible),
// and the first unlock / getContext only adopts + resumes it: no construction on the first island touch, no sound before it.
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript'),assert=require('node:assert/strict');
const made=[];let started=0;const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){},exponentialRampToValueAtTime(){},setTargetAtTime(v){this.value=v;}}),node=()=>({connect(){},disconnect(){},gain:param(),frequency:param(),Q:param(),start(){started++;},stop(){}});
class AudioContext{constructor(){made.push(this);this.state=AudioContext.startRunning?'running':'suspended';this.currentTime=1;this.sampleRate=100;this.destination={};this.resumes=0;this.suspends=0;}createGain(){return node()}createBuffer(){return {getChannelData:()=>new Float32Array(100)}}createOscillator(){return node()}createBufferSource(){return node()}createBiquadFilter(){return node()}resume(){this.resumes++;this.state='running';this.onstatechange?.();return Promise.resolve()}suspend(){this.suspends++;this.state='suspended';return Promise.resolve()}close(){this.state='closed';return Promise.resolve()}}
const src=ts.transpileModule(fs.readFileSync('lib/audio/islandSound.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
function load(){const m={exports:{}},listeners=new Map();vm.runInNewContext(src,{module:m,exports:m.exports,window:{AudioContext},navigator:{audioSession:{type:'auto'}},document:{hidden:false,addEventListener:(n,f)=>listeners.set(n,f),removeEventListener:n=>listeners.delete(n)},performance:{now:()=>0},setTimeout:()=>0,clearTimeout(){},Math,Map,Set,Number,Promise,Float32Array});return m.exports;}
const {createIslandSound}=load();
for(const running of [false,true]){/* WebKit / Chrome without activation: suspended; Chrome after the title tap: running -> suspended at once */
 AudioContext.startRunning=running;made.length=0;started=0;
 const s=createIslandSound(false,.5);s.prepare();assert.equal(made.length,1,'prepare constructs');const c=made[0];
 assert.equal(c.state,'suspended','held suspended (no audio thread while loading)');s.prepare();assert.equal(made.length,1,'once');
 s.ui('click');s.ball('kick');assert.equal(started,0,'no sound before the first unlock: the spare is invisible');assert.equal(s.debug.unlocked,false);
 s.unlock();assert.equal(made.length,1,'the first touch constructs nothing');assert.equal(c.state,'running','the touch resumes it');assert.equal(s.getContext(),c);
 c.currentTime+=1;s.ui('click');assert(started>0,'sounds play after the touch');s.dispose();assert.equal(c.state,'closed');
}
{AudioContext.startRunning=false;made.length=0;const s=createIslandSound(true,.5);s.prepare();assert.equal(made.length,1);s.unlock();assert.equal(made[0].state,'suspended','muted: unlock stays a no-op as before');
 assert.equal(s.getContext(),made[0],'the music path (sharedContext) adopts the same spare');assert.equal(made.length,1);s.dispose();}
{made.length=0;const s=createIslandSound(false,.5);s.unlock();assert.equal(made.length,1,'without prepare (lag_audio=0): constructed on unlock as before');s.dispose();}
{made.length=0;const s=createIslandSound(false,.5);s.prepare();s.dispose();assert.equal(made[0].state,'closed','an unused spare is closed on dispose');}
const town=fs.readFileSync('components/Town.tsx','utf8');assert.match(town,/if\(lagOn\('audio'\)&&!\(savedMuted&&!savedMusic\)\)sound\.prepare\(\);/);
console.log('PASS first-touch audio: prepared context held suspended + invisible, the first unlock only resumes it, mute / music paths adopt it, disposal closes it');
