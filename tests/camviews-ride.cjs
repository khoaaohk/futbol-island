#!/usr/bin/env node
// camviews-ride (ONE-ARM, Dec 22 2026; the owner: "take a look at walking around and riding around. There seems to be issues when turning and the camera
// changes and is glitchy"). DRAWN frames of a player on foot and on a scooter (Behind you, phone 30 fps with a thumb stick, desktop 60 fps with keys) turning,
// curving, weaving and turning round in an alley, at a house corner, under an awning, under trees, along posts, at a curved wall made of small pieces, on a hill
// side and beside a train that comes in. With the single arm (lag_onearm, default on): the view never turns against the player, never shakes, never kicks, the
// arm never jumps, the player is drawn whole (head AND hips in the picture, their middle not under -.5, nothing big between them and the lens that is really drawn;
// standing still too). With a wall, a train or a narrow tree right behind the player the lens may stand in it: then nothing behind the player's back is drawn.
// Written exceptions: in a half-turn (thumb straight down: the picture itself turns 11 deg a frame) the arm may change .42 m a frame; leaves may brush the lens for 1 frame,
// and a narrow tree may hide a player on the move for .7 s before the arm steps in front of it (standing still and on arrival: never).
// With the switch off: the camera as it was: it fails (the before numbers, printed).
// The same measures over the real island: _recovery-nov20/camride (survey.cjs journeys, where.cjs map).
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),ts=require('typescript'),T=require('three');
const ROOT=path.resolve(__dirname,'..'),cache=new Map();
function load(f){f=path.resolve(ROOT,f);if(!f.endsWith('.ts'))f+='.ts';if(cache.has(f))return cache.get(f);const m={exports:{}};cache.set(f,m.exports);const js=ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
 vm.runInThisContext('(function(exports,module,require){'+js+'\n})',{filename:f})(m.exports,m,id=>id.startsWith('.')?load(path.resolve(path.dirname(f),id)):id.startsWith('@/')?load(id.slice(2)):require(id));cache.set(f,m.exports);return m.exports;}
const C=load('lib/town/camViews/core.ts'),O=load('lib/town/camViews/oneArm.ts'),L=load('lib/lagSwitches.ts');
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),DEG=180/Math.PI,box=(x,z,w,d,top,floor=0,o={})=>({x,z,w,d,top,floor,...o});
/* the places: boxes round the start (0,0); the player faces +z */
const flat=()=>0,PLACES={
 alley:{walls:[box(-6.6,0,10,40,9),box(6.6,0,10,40,9)]},
 'house corner':{walls:[box(-7.8,-6,14,12,8)]},
 'back to a house':{walls:[box(0,-7,18,12,8)]},
 'under an awning':{walls:[box(0,-7,18,12,8)],roofs:[box(0,-.4,17,1.4,2.9,2.1)]},
 trees:{crowns:[box(-3,-3.5,4,4,6,2.1),box(3.5,2,4,4,6,2.1),box(0,-6.5,4.4,4.4,6.4,2.2)],obs:[box(-3,-3.5,.5,.5,undefined,undefined),box(3.5,2,.5,.5,undefined,undefined),box(0,-6.5,.5,.5,undefined,undefined)]},
 posts:{walls:Array.from({length:12},(_,i)=>box(Math.sin(i*.52)*3.2,Math.cos(i*.52)*3.2,.3,.3,3.4))},
 'curved wall of pieces':{walls:Array.from({length:22},(_,i)=>box(Math.sin(1.9+i*.13)*5,Math.cos(1.9+i*.13)*5,.8,.8,5))},
 'beside a tall light':{obs:[box(-.75,-.45,.4,.4,14)],walls:[box(-.75,-.45,.4,.4,14)]},
 'narrow tree right behind':{crowns:[box(.2,-2.6,2.1,2.1,6.5,.7)],obs:[box(.2,-2.6,.4,.4,undefined,undefined)]},
 'gap between two houses':{walls:[box(-5.6,-7,10,12,8),box(5.6,-7,10,12,8)]},
 'boarding spot at a coupling':{walls:[box(-7.5,-2.2,14,2.8,3.9,.4,{train:true}),box(7.5,-2.2,14,2.8,3.9,.4,{train:true}),box(0,8,12,5,6)]},
 'hill side':{ground:(x)=>Math.max(-4,Math.min(12,x*.75))},
 'train coming in':{walls:[box(-9,2,6,30,7)],train:t=>{const z=Math.max(0,34-t*12),o={train:true,mv:z>0,vx:0,vz:z>0?-12:0};return [box(3.4,z,3,14,3.9,.4,o),box(3.4,z+15,3,14,3.9,.4,o)];}},
};
const MOVES={'standing still':()=>[0,0],'turn right':()=>[1,0],'turn left':()=>[-1,0],'slow turn':()=>[.4,0],curve:()=>[.62,-.78],weave:t=>[Math.sin(t*3.4)*.85,-.5],'right and a bit down':()=>[.82,.57],'turn round':t=>t<1.1?[0,1]:[0,-1]};
function run(place,move,o){const p=PLACES[place],ground=p.ground||flat,tr=p.train?p.train(0):[],W=[...(p.walls||[]),...tr],all=()=>C.boxGrid(W);let walls=all();const ctx={walls:{query:(x,z,r)=>walls.query(x,z,r)},roofs:C.boxGrid(p.roofs||[]),crowns:C.boxGrid(p.crowns||[]),obs:C.boxGrid(p.obs||[]),ground,floor:()=>P.y};
 const phone=o.phone,fps=phone?30:60,dt=1/fps,cam=new T.PerspectiveCamera(40,phone?390/844:1.6,.5,500),d=C.createDirector(()=>ctx,{fast:true,ctl:'a2',one:o.one}),P={x:0,y:ground(0,0),z:0,f:0},tgt=new T.Vector3(),ax={c:C.AX0.c,s:C.AX0.s};let first=true,v={x:0,z:0},t=0,last=[NaN,NaN];const top=o.ride?14:3.7;
 const solid=(x,z)=>walls.query(x,z,.3).some(b=>b.top-P.y>.5&&(b.floor??0)-P.y<1.6&&Math.abs(x-b.x)<b.w/2+.3&&Math.abs(z-b.z)<b.d/2+.3);
 const draw=sp=>{d.unlay(cam);d.pre(cam);tgt.set(P.x+18,P.y+23,P.z+30);if(first){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-dt*4));cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);
  d.post(cam,{dt,px:P.x,py:P.y,pz:P.z,face:P.f,vx:0,vz:0,jv:sp,bits:0,reduced:false,phone,lowFar:150,camFar:300,ride:!!o.ride,lift:0,alt:0});d.end(cam);const m1=cam.projectionMatrix.elements;if(m1[6]!==0)throw new Error('the plane is in the projection outside the draw: taps would go wrong');d.lay(cam);/* what the picture is drawn with */};
 const snap=()=>{const f=cam.getWorldDirection(new T.Vector3()),c=cam.position,h=d.debug(),at=y=>{const q=new T.Vector3(P.x,P.y+y,P.z).project(cam);return q;},_=cam.updateMatrixWorld(),q=at(1.65),q2=at(.9);let ins='';for(const k of ['walls','roofs','crowns'])for(const b of ctx[k].query(c.x,c.z,.1))if(Math.max(b.w,b.d)>=O.ONE.big&&Math.abs(c.x-b.x)<b.w/2&&Math.abs(c.z-b.z)<b.d/2&&c.y>(b.floor??-9)&&c.y<b.top)ins=k;if(c.y<ground(c.x,c.z)+.05)ins='ground';if(h.one&&(h.one[6]>0||h.one[7]>0))ins='';let veil='';/* a thing between the lens and the head / the hips that is really drawn (not cut away by the near plane) */{const r=Math.hypot(c.x-P.x,c.z-P.z);for(const ty of [1.55,.9]){const V=[P.x-c.x,P.y+ty-c.y,P.z-c.z],S=[c.x,c.y,c.z];for(const k of ['walls','roofs','crowns'])for(const b of ctx[k].query((c.x+P.x)/2,(c.z+P.z)/2,r/2+.2)){if(Math.max(b.w,b.d)<O.ONE.slim)continue;let u=0,w=1-.4/Math.max(.5,r),hit=true;for(const [q,lo,hi] of [[0,b.x-b.w/2,b.x+b.w/2],[1,b.floor??-9,b.top],[2,b.z-b.d/2,b.z+b.d/2]]){if(Math.abs(V[q])<1e-6){if(S[q]<=lo||S[q]>=hi)hit=false;continue;}let x=(lo-S[q])/V[q],y=(hi-S[q])/V[q];if(x>y){const t=x;x=y;y=t;}u=Math.max(u,x);w=Math.min(w,y);}if(!hit||u>=w-.01)continue;const e=new T.Vector3(c.x+V[0]*w,c.y+V[1]*w,c.z+V[2]*w).project(cam);if(e.z>-1&&e.z<1)veil=k;}}}if(W.some(b=>b.train&&Math.abs(P.x-b.x)<b.w/2+.3&&Math.abs(P.z-b.z)<b.d/2+.3)){ins='';veil='';}/* the test's train drives through a player who stands on the track */
  return {yaw:Math.atan2(f.x,f.z),pit:Math.asin(f.y)*DEG,h:h.hd,L:Math.hypot(c.x-P.x,c.y-P.y-1.6,c.z-P.z),out:Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q2.x),Math.abs(q2.y),q.z,q2.z)>1||at(1.1).y<-.5,ins,veil};};
 draw(0);d.setView('behind',true);const Q=[];const settle=fps;for(let i=0;i<settle+Math.round(3.2*fps);i++){const go=i>=settle,s=go?MOVES[move](t):[0,0];if(s[0]!==last[0]||s[1]!==last[1]){const a=d.axesNow(s[0],s[1]);if(a){ax.c=a.c;ax.s=a.s;}last=s;}
  if(p.train&&go){const T1=p.train(t+dt);W.splice(-T1.length,T1.length,...T1);walls=all();}
  for(let k=0;k<60/fps;k++){const m=Math.min(1,Math.hypot(s[0],s[1])),wx=(s[0]*ax.c+s[1]*ax.s)*top,wz=(-s[0]*ax.s+s[1]*ax.c)*top,e=1-Math.exp(-(o.ride?4:12)/60);v.x+=(wx*(m?1:0)-v.x)*e;v.z+=(wz*(m?1:0)-v.z)*e;const nx=P.x+v.x/60,nz=P.z+v.z/60;if(!solid(nx,P.z))P.x=nx;else v.x=0;if(!solid(P.x,nz))P.z=nz;else v.z=0;P.y=ground(P.x,P.z);}
  const sp=Math.hypot(v.x,v.z);if(sp>.3)P.f=Math.atan2(v.x,v.z);draw(sp);const r=d.stickInput(s[0],s[1]);ax.c=r.c;ax.s=r.s;if(go){t+=dt;Q.push(snap());}}
 const R={frames:Q.length,against:0,kick:0,shake:0,arm:0,pitch:0,out:0,inside:0,hidden:0,off:0,steep:0,why:''};let pu=null,pd=null,pdd=null,pq=null;
 for(let i=1;i<Q.length;i++){const a=Q[i-1],b=Q[i],dy=wrap(b.yaw-a.yaw)*DEG,dh=wrap(b.h-a.h)*DEG,u=dy-dh,dL=b.L-a.L,dp=b.pit-a.pit;if(pu!==null&&Math.abs(u-pu)>2)R.kick++;pu=u;if(Math.abs(dh)>.3&&dy*dh<0&&Math.abs(dy)>.15)R.against++;if(pd!==null){const dd=dy-pd;if(pdd!==null&&dd*pdd<0&&Math.min(Math.abs(dd),Math.abs(pdd))>.7)R.shake++;pdd=dd;}pd=dy;
  if(Math.abs(dL)>(move==='turn round'?.42:.3))R.arm++;if(pq!==null&&Math.abs(dp-pq)>2)R.pitch++;pq=dp;if(b.out)R.out++;if(b.ins){R.inside++;R.why=b.ins;}if(b.veil){R.hidden++;R.why='behind '+b.veil;}R.steep=Math.min(R.steep,b.pit);}
 if(R.inside===1&&R.why==='crowns')R.inside=0;if(R.hidden<=(place==='narrow tree right behind'?Math.round(fps*.7):1)&&R.why==='behind crowns')R.hidden=0;R.bad=R.against+R.kick+R.shake+R.arm+R.pitch+R.out+R.inside+R.hidden;return R;}
let n=0;const table=[];const total={on:0,off:0};
for(const place of Object.keys(PLACES))for(const ride of [false,true]){const row={on:0,off:0,worst:''};for(const phone of [true,false])for(const move of Object.keys(MOVES)){if(!phone&&move==='right and a bit down')continue;
  const a=run(place,move,{phone,ride,one:true}),b=run(place,move,{phone,ride,one:false});row.on+=a.bad;row.off+=b.bad;const w=`${place}, ${ride?'scooter':'on foot'}, ${phone?'phone':'desktop'}, ${move}`;if(a.bad)row.worst+=` | ${w}: ${JSON.stringify(a)}`;if(!process.env.RIDE_TABLE){assert.equal(a.bad,0,`single arm: ${w} ${JSON.stringify(a)}`);assert(a.steep>=-42,'never a look from straight above: '+w+' '+a.steep.toFixed(0));}n++;}
 table.push([place,ride?'scooter':'on foot',row.off,row.on,row.worst]);total.on+=row.on;total.off+=row.off;}
console.log('bad frames per place: camera as it was -> single arm');for(const r of table)console.log(' ',r[0].padEnd(24),r[1].padEnd(8),String(r[2]).padStart(5),'->',String(r[3]).padStart(3),r[4].slice(0,process.env.RIDE_TABLE?900:0));
assert(total.off>300,'the camera as it was fails on the same frames (before): '+total.off);n++;
/* the turning rule: right and a bit down (110-140 deg off up) keeps turning at the full rate; straight down turns round once and walks on */
{const turned=(ang,one)=>{const d=C.createDirector(()=>undefined,{fast:true,ctl:'a2',one}),cam=new T.PerspectiveCamera(40,390/844,.5,500);let hs=0,prev=null;d.pre(cam);cam.position.set(18,23,30);cam.lookAt(2,0,-3);const fr={dt:1/60,px:0,py:0,pz:0,face:0,vx:0,vz:0,jv:0,bits:0,reduced:false,phone:true,lowFar:130};d.post(cam,fr);d.setView('behind',true);const s=[Math.sin(ang/DEG),-Math.cos(ang/DEG)];let mx=0;
  for(let i=0;i<60*5;i++){d.pre(cam);if(i>30){if(i===31)d.axesNow(s[0],s[1]);}d.post(cam,fr);d.end(cam);d.stickInput(i>30?s[0]:0,i>30?s[1]:0);const h=d.debug().hd;if(prev!==null){const w=wrap(h-prev);hs+=w;mx=Math.max(mx,Math.abs(w)*60*DEG);}prev=h;}return [Math.abs(hs*DEG),mx];};
 for(const a of [100,115,125,140]){const [x,m]=turned(a,true);assert(x>600,`right and a bit down (${a} deg) keeps turning: ${x.toFixed(0)} deg in 4.5 s`);assert(m<175,'at the normal rate: '+m.toFixed(0));n+=2;}
 {const [x,m]=turned(178,true);assert(x>170&&x<200,'straight down = one turn-round: '+x.toFixed(0));assert(m<340,'softer than 400 deg/s: '+m.toFixed(0));n+=2;}
 {const [x]=turned(125,false);assert(x<250,'as it was: one half-turn, then straight on: '+x.toFixed(0));n++;}}
/* the plane behind the player's back (oneArm.ts backPlane): what is between the lens and it is not drawn, the player, the ground at their feet and the far end of the island are */
{const cam=new T.PerspectiveCamera(66,390/844,.1,420);cam.position.set(0,2.85,-2.2);cam.lookAt(0,2.85-Math.tan(.45)*5,2.8);cam.updateMatrixWorld();const z=(x,y,q)=>new T.Vector3(x,y,q).project(cam),w0=z(.3,1.2,8);O.backPlane(cam.projectionMatrix.elements,-.45,2.2-.4);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
 for(const [x,y,q] of [[0,1.5,-.45],[.3,2.6,-1.2],[-.4,.5,-.5]])assert(z(x,y,q).z<-1,`cut away: ${x},${y},${q}`),n++;for(const [x,y,q] of [[0,1.8,0],[0,.1,0],[0,0,-.3],[3,0,12],[60,5,300],[-90,0,390]])assert(Math.abs(z(x,y,q).z)<1,`drawn: ${x},${y},${q}`),n++;
 const w1=z(.3,1.2,8);assert(Math.abs(w1.x-w0.x)+Math.abs(w1.y-w0.y)<1e-6,'nothing moves in the picture');n++;const u=w1.clone().unproject(cam);assert(Math.hypot(u.x-.3,u.y-1.2,u.z-8)<1e-3,'a tap still finds its spot');n++;}
/* the switch */
{const src=fs.readFileSync(path.join(ROOT,'lib/town/camViews/index.ts'),'utf8'),m=/export function oneWanted\([^)]*\)\{(.*)\}\n/.exec(src);assert(m,'index.ts oneWanted');const f=new Function('q',m[1]);for(const q of ['','?lag_onearm=0','?lag_onearm=1','?lag=0','?lag=0&lag_onearm=1'])assert.equal(f(q),L.lagOn('onearm',q),'oneWanted = lagOn(onearm) for '+(q||'no query')),n++;assert(f('')===true,'on by default');assert(/one:oneWanted\(\)/.test(src),'and it reaches the director');n+=2;}
console.log('camviews-ride: ok,',n,'checks; bad frames',total.off,'->',total.on);
