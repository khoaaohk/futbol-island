// The crawl swims FORWARD (Dec 31 2026; the owner: "right now it looks like it's going backwards"): the real rig, the real poser; the hands'
// path in the swimmer's own frame (ahead / over the water line). Under the water a hand goes back, over the water it goes forward.
// Run: node tests/swim-forward.cjs
const assert=require('node:assert/strict'),T=require('three'),{createLoader}=require('./summit-harness.cjs');
const load=createLoader(),{createPlayer}=load('lib/graphics/player.ts'),P=load('lib/graphics/swimPose.ts'),M=load('lib/town/water/swimMotion.ts'),R=load('lib/graphics/swimRipples.ts');
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.message||e));}};
const F=1/60,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),v=new T.Vector3();
function swimmer(pose={}){
 const rig=createPlayer('swim-test','home'),J=n=>rig.root.getObjectByName(n),sh=['left','right'].map(n=>J(n+'-shoulder')),joints=['player-pelvis','armor-torso','player-head','left-shoulder','right-shoulder','left-elbow','right-elbow','left-hip','right-hip','left-knee','right-knee'].map(J);
 const s={w:1,kind:'crawl',phase:0,effort:1,fast:0,entry:'feet',shake:0,under:0,tilt:0,glide:0,bob:0,bank:0,...pose},last=joints.map(()=>null);let time=0;
 const at=n=>{J(n).getWorldPosition(v);rig.root.worldToLocal(v);return {ahead:v.z,up:v.y-P.WATER_LINE,side:v.x};};
 return {s,sh,at,/** one picture; returns the greatest turn of any joint (rad) since the last */step(rate=0,reduced=false){s.phase=(s.phase+rate*F)%(Math.PI*12);time+=F;rig.update(0,0,F,time,reduced,{swim:s});rig.root.updateMatrixWorld(true);
  let most=0;joints.forEach((j,i)=>{const q=j.quaternion.clone();if(last[i])most=Math.max(most,last[i].angleTo(q));last[i]=q;});return most;}};
}
const TEMPO=[['a light stick',M.strokeRate(.2,.2,false,0,false),.3,0],['full stick',M.strokeRate(1,1,false,0,false),1,0],['Swim fast',M.strokeRate(1,1,true,0,false),1,1]];
for(const [name,rate,effort,fast] of TEMPO)ok(name+': each hand goes back under the water and forward over it, the shoulder all the way round',()=>{
 const w=swimmer({effort,fast});for(let i=0;i<120;i++)w.step(rate);
 const n=Math.round(Math.PI*2/rate*60)*3,round=[0,0],far=[[9,-9],[9,-9]],high=[-9,-9],low=[9,9];let was=['left','right'].map(s=>w.at(s+'-hand')),sh=w.sh.map(o=>o.rotation.x),most=0;
 for(let i=0;i<n;i++){most=Math.max(most,w.step(rate));['left','right'].forEach((s,k)=>{const h=w.at(s+'-hand'),d=(h.ahead-was[k].ahead)*60;
   if(h.up<-.1&&was[k].up<-.1)assert(d<.05,`${s} hand under the water goes forward: ${d.toFixed(2)} m/s at ${h.ahead.toFixed(2)}, ${h.up.toFixed(2)}`);
   if(h.up>.25&&was[k].up>.25)assert(d>-.05,`${s} hand over the water goes back: ${d.toFixed(2)} m/s`);
   const t=wrap(w.sh[k].rotation.x-sh[k]);assert(t>0,'the shoulder turns back');round[k]+=t;sh[k]=w.sh[k].rotation.x;
   if(h.up<0){far[k][0]=Math.min(far[k][0],h.ahead);far[k][1]=Math.max(far[k][1],h.ahead);}high[k]=Math.max(high[k],h.up);low[k]=Math.min(low[k],h.up);was[k]=h;});}
 for(const k of [0,1]){assert(Math.abs(round[k]/(Math.PI*6)-1)<.06,'three full circles: '+round[k]);assert(far[k][1]-far[k][0]>.8,'a long pull');assert(high[k]>.45&&low[k]<-.3,'over and under: '+high[k]+' '+low[k]);}
 assert(most<.35,'no jump: '+most.toFixed(3));});
ok('the arms are half a stroke apart; the elbow leaves the water before the hand; the hand enters ahead of the head when the stroke clock turns',()=>{
 const w=swimmer();for(let i=0;i<120;i++)w.step(7.2);let hand=0,elbow=0,enter=[];let was=w.at('left-hand'),we=w.at('left-elbow');
 for(let i=0;i<53;i++){const p0=w.s.phase;w.step(7.2);const h=w.at('left-hand'),e=w.at('left-elbow'),r=w.at('right-hand');if(we.up<0&&e.up>=0)elbow=i;if(was.up<0&&h.up>=0)hand=i;if(was.up>=.05&&h.up<.05)enter.push(p0%(Math.PI*2),h.ahead);assert(h.up<.3||r.up<.1,'one over, one under');was=h;we=e;}
 assert(elbow&&hand&&elbow<hand,`elbow ${elbow}, hand ${hand}`);assert(enter.length===2&&(enter[0]<.5||enter[0]>5.9),'enters at the turn of the clock: '+enter);assert(enter[1]>w.at('player-head').ahead+.1,'ahead of the head');
 assert(Math.abs(R.SWIM_RIPPLE.ahead-enter[1])<.2,'the ring is where the hand enters');});
ok('the surge comes with the pull, and there is none at the change of hands',()=>{assert(M.strokeSurge(Math.PI/2,1)>1.07&&M.strokeSurge(Math.PI*1.5,1)>1.07);assert(M.strokeSurge(0,1)<1);
 const w=swimmer();for(let i=0;i<120;i++)w.step(7.2);while(Math.abs(w.s.phase%(Math.PI*2)-Math.PI/2)>.07)w.step(7.2);const h=w.at('left-hand');assert(h.up<-.3,'the left hand is deep in its pull: '+h.up);});
ok('the body lies flat: hips and feet at the surface, the feet behind, the face up',()=>{const w=swimmer();let lo=9,hi=-9;for(let i=0;i<200;i++){w.step(7.2);if(i<60)continue;const a=w.at('left-ankle');lo=Math.min(lo,a.up);hi=Math.max(hi,a.up);assert(a.ahead<-.6,'behind '+a.ahead);}
 assert(lo>-.3&&hi<.15&&hi>-.03,'the kick is at the surface: '+lo.toFixed(2)+' .. '+hi.toFixed(2));assert(w.at('player-head').up>.1);});
ok('nothing snaps: treading to swimming, the glide, a dive and its coast, Swim fast, the splash-down, a wave, and back',()=>{
 for(let lead=0;lead<12;lead++){const w=swimmer({kind:'tread',effort:0}),seen=[];let most=0,where='';const run=(n,rate,f,what)=>{for(let i=0;i<n;i++){f&&f((i+1)/n);const m=w.step(rate);if(m>most){most=m;where=what;}}};
  for(let i=0;i<60+lead*5;i++)w.step(2.2);
  run(40+lead*3,6,()=>{w.s.kind='crawl';w.s.effort=1;},'start');run(40,2.5,k=>w.s.glide=1-Math.exp(-k*40*F*5),'glide');run(30,7.2,k=>w.s.glide=1-k,'on again');
  run(36,5.2,k=>{w.s.under=k*k*(3-2*k);w.s.effort=1;},'dive');run(30,3,k=>w.s.effort=1-.9*k,'coast under');run(40,3,null,'coasting');run(30,5,k=>w.s.effort=.1+.9*k,'swims on under');run(36,5.2,k=>{const u=1-k;w.s.under=u*u*(3-2*u);},'up');
  run(30,10,()=>{w.s.fast=1;},'fast');run(30,7.2,()=>{w.s.fast=0;},'slower');run(20,7.2,k=>{w.s.wave=k;w.s.emoteT=0;},'wave');run(60,7.2,null,'waving');run(20,7.2,k=>{w.s.wave=1-k;},'wave over');
  run(40,2.2,()=>{w.s.kind='tread';w.s.effort=0;},'stop');{const m0=most,w0=where;run(30,0,()=>{w.s.kind='entry';w.s.entry='clean';},'entry');most=m0;where=w0;/* the hit itself is a jolt, as it was */}run(40,7.2,()=>{w.s.kind='crawl';w.s.effort=1;},'from the entry');
  assert(most<.35,`${most.toFixed(2)} rad in one picture (${where}, lead ${lead})`);}});
ok('less motion: a still, stretched shape (one arm ahead, one at the hip), no roll',()=>{const w=swimmer();for(let i=0;i<90;i++)w.step(0,true);const a=w.at('left-hand'),b=w.at('right-hand');assert(a.ahead>.8&&b.ahead<.1,'one ahead, one back');assert(w.step(0,true)<1e-3);});
ok('swimming ends in a walk at every point of the stroke: no arm flips',()=>{const {createPlayer}=require('./summit-harness.cjs').createLoader()('lib/graphics/player.ts');
 for(let k=0;k<48;k++){const rig=createPlayer('a','home'),s={w:1,kind:'crawl',phase:k/48*6.283,effort:1,fast:0,entry:'feet',shake:0,under:0,tilt:0,glide:0,bob:0,bank:0},S=['left-shoulder','right-shoulder'].map(n=>rig.root.getObjectByName(n));let t=0,z=0;
  const st=sw=>{t+=1/60;z+=3.5/60;s.phase+=.12;rig.update(0,z,1/60,t,false,sw?{swim:s}:{});};for(let i=0;i<120;i++)st(1);let L=S.map(o=>o.quaternion.clone()),m=0;
  for(let i=0;i<20;i++){st(0);S.forEach((o,j)=>{m=Math.max(m,L[j].angleTo(o.quaternion));L[j]=o.quaternion.clone();});}assert(m<.6,'point '+k+': '+m.toFixed(2)+' rad in one picture');}});
ok('mixTurn: no seam on the circle, the ends are exact',()=>{for(const k of [.1,.3,.45,.7,.9]){let p=null;for(let a=-7;a<7;a+=.01){const m=P.mixTurn(a,-2.8,k);if(p!==null)assert(Math.abs(wrap(m-p))<.12,'k '+k+' at '+a.toFixed(2));p=m;}}assert.equal(P.mixTurn(1,-2,0),1);assert.equal(P.mixTurn(1,-2,1),-2);});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('swim-forward ok');
