#!/usr/bin/env node
// camviews-ride (ONE-ARM, Dec 22 2026; the owner: "take a look at walking around and riding around. There seems to be issues when turning and the camera
// changes and is glitchy"). DRAWN frames of a player on foot and on a scooter (Behind you, phone 30 fps with a thumb stick, desktop 60 fps with keys) turning,
// curving, weaving and turning round in an alley, at a house corner, under an awning, under trees, along posts, at a curved wall made of small pieces, on a hill
// side and beside a train that comes in. With the single arm (lag_onearm, default on): the view never turns against the player, never shakes, never kicks, the
// arm never jumps, the lens is in nothing, the player stays in the picture. With it off: the camera as it was: it fails (the before numbers, printed).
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
 'hill side':{ground:(x)=>Math.max(-4,Math.min(12,x*.75))},
 'train coming in':{walls:[box(-9,2,6,30,7)],train:t=>{const z=Math.max(0,34-t*12),o={train:true,mv:z>0,vx:0,vz:z>0?-12:0};return [box(3.4,z,3,14,3.9,.4,o),box(3.4,z+15,3,14,3.9,.4,o)];}},
};
const MOVES={'turn right':()=>[1,0],'turn left':()=>[-1,0],'slow turn':()=>[.4,0],curve:()=>[.62,-.78],weave:t=>[Math.sin(t*3.4)*.85,-.5],'right and a bit down':()=>[.82,.57],'turn round':t=>t<1.1?[0,1]:[0,-1]};
const HARD=k=>k!=='trees'&&k!=='posts';
function run(place,move,o){const p=PLACES[place],ground=p.ground||flat,tr=p.train?p.train(0):[],W=[...(p.walls||[]),...tr],all=()=>C.boxGrid(W);let walls=all();const ctx={walls:{query:(x,z,r)=>walls.query(x,z,r)},roofs:C.boxGrid(p.roofs||[]),crowns:C.boxGrid(p.crowns||[]),obs:C.boxGrid(p.obs||[]),ground,floor:()=>P.y};
 const phone=o.phone,fps=phone?30:60,dt=1/fps,cam=new T.PerspectiveCamera(40,phone?390/844:1.6,.5,500),d=C.createDirector(()=>ctx,{fast:true,ctl:'a2',one:o.one}),P={x:0,y:ground(0,0),z:0,f:0},tgt=new T.Vector3(),ax={c:C.AX0.c,s:C.AX0.s};let first=true,v={x:0,z:0},t=0,last=[NaN,NaN];const top=o.ride?14:3.7;
 const solid=(x,z)=>walls.query(x,z,.3).some(b=>b.top-P.y>.5&&(b.floor??0)-P.y<1.6&&Math.abs(x-b.x)<b.w/2+.3&&Math.abs(z-b.z)<b.d/2+.3);
 const draw=sp=>{d.pre(cam);tgt.set(P.x+18,P.y+23,P.z+30);if(first){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-dt*4));cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);
  d.post(cam,{dt,px:P.x,py:P.y,pz:P.z,face:P.f,vx:0,vz:0,jv:sp,bits:0,reduced:false,phone,lowFar:150,camFar:300,ride:!!o.ride,lift:0,alt:0});d.end(cam);};
 const snap=()=>{const f=cam.getWorldDirection(new T.Vector3()),c=cam.position,h=d.debug(),q=new T.Vector3(P.x,P.y+1.3,P.z);cam.updateMatrixWorld();q.project(cam);let ins='';for(const k of ['walls','roofs','crowns'])for(const b of ctx[k].query(c.x,c.z,.1))if(Math.max(b.w,b.d)>=O.ONE.big&&Math.abs(c.x-b.x)<b.w/2&&Math.abs(c.z-b.z)<b.d/2&&c.y>(b.floor??-9)&&c.y<b.top)ins=k;if(c.y<ground(c.x,c.z)+.05)ins='ground';
  return {yaw:Math.atan2(f.x,f.z),pit:Math.asin(f.y)*DEG,h:h.hd,L:Math.hypot(c.x-P.x,c.y-P.y-1.6,c.z-P.z),out:d.near>=C.NEAR_HIDE&&(Math.abs(q.x)>1||Math.abs(q.y)>1||q.z>1),ins};};
 draw(0);d.setView('behind',true);const Q=[];const settle=fps;for(let i=0;i<settle+Math.round(3.2*fps);i++){const go=i>=settle,s=go?MOVES[move](t):[0,0];if(s[0]!==last[0]||s[1]!==last[1]){const a=d.axesNow(s[0],s[1]);if(a){ax.c=a.c;ax.s=a.s;}last=s;}
  if(p.train&&go){const T1=p.train(t+dt);W.splice(-T1.length,T1.length,...T1);walls=all();}
  for(let k=0;k<60/fps;k++){const m=Math.min(1,Math.hypot(s[0],s[1])),wx=(s[0]*ax.c+s[1]*ax.s)*top,wz=(-s[0]*ax.s+s[1]*ax.c)*top,e=1-Math.exp(-(o.ride?4:12)/60);v.x+=(wx*(m?1:0)-v.x)*e;v.z+=(wz*(m?1:0)-v.z)*e;const nx=P.x+v.x/60,nz=P.z+v.z/60;if(!solid(nx,P.z))P.x=nx;else v.x=0;if(!solid(P.x,nz))P.z=nz;else v.z=0;P.y=ground(P.x,P.z);}
  const sp=Math.hypot(v.x,v.z);if(sp>.3)P.f=Math.atan2(v.x,v.z);draw(sp);const r=d.stickInput(s[0],s[1]);ax.c=r.c;ax.s=r.s;if(go){t+=dt;Q.push(snap());}}
 const R={frames:Q.length,against:0,kick:0,shake:0,arm:0,pitch:0,out:0,inside:0,off:0,steep:0,why:''};let pu=null,pd=null,pdd=null,pq=null;
 for(let i=1;i<Q.length;i++){const a=Q[i-1],b=Q[i],dy=wrap(b.yaw-a.yaw)*DEG,dh=wrap(b.h-a.h)*DEG,u=dy-dh,dL=b.L-a.L,dp=b.pit-a.pit;if(pu!==null&&Math.abs(u-pu)>2)R.kick++;pu=u;if(Math.abs(dh)>.3&&dy*dh<0&&Math.abs(dy)>.15)R.against++;if(pd!==null){const dd=dy-pd;if(pdd!==null&&dd*pdd<0&&Math.min(Math.abs(dd),Math.abs(pdd))>.7)R.shake++;pdd=dd;}pd=dy;
  if(Math.abs(dL)>.3)R.arm++;if(pq!==null&&Math.abs(dp-pq)>2)R.pitch++;pq=dp;if(b.out)R.out++;if(b.ins){R.inside++;R.why=b.ins;}R.steep=Math.min(R.steep,b.pit);}
 R.bad=R.against+R.kick+R.shake+R.arm+R.pitch+R.out+R.inside;return R;}
let n=0;const table=[];const total={on:0,off:0};
for(const place of Object.keys(PLACES))for(const ride of [false,true]){const row={on:0,off:0,worst:''};for(const phone of [true,false])for(const move of Object.keys(MOVES)){if(!phone&&move==='right and a bit down')continue;
  const a=run(place,move,{phone,ride,one:true}),b=run(place,move,{phone,ride,one:false});row.on+=a.bad;row.off+=b.bad;const w=`${place}, ${ride?'scooter':'on foot'}, ${phone?'phone':'desktop'}, ${move}`;if(a.bad)row.worst+=` | ${w}: ${JSON.stringify(a)}`;if(!process.env.RIDE_TABLE){assert.equal(a.bad,0,`single arm: ${w} ${JSON.stringify(a)}`);assert(a.steep>=-55.01,'never steeper than 55 deg down: '+w);}n++;}
 table.push([place,ride?'scooter':'on foot',row.off,row.on,row.worst]);total.on+=row.on;total.off+=row.off;}
console.log('bad frames per place: camera as it was -> single arm');for(const r of table)console.log(' ',r[0].padEnd(24),r[1].padEnd(8),String(r[2]).padStart(5),'->',String(r[3]).padStart(3),r[4].slice(0,process.env.RIDE_TABLE?900:0));
assert(total.off>300,'the camera as it was fails on the same frames (before): '+total.off);n++;
/* the turning rule: right and a bit down (110-140 deg off up) keeps turning at the full rate; straight down turns round once and walks on */
{const turned=(ang,one)=>{const d=C.createDirector(()=>undefined,{fast:true,ctl:'a2',one}),cam=new T.PerspectiveCamera(40,390/844,.5,500);let hs=0,prev=null;d.pre(cam);cam.position.set(18,23,30);cam.lookAt(2,0,-3);const fr={dt:1/60,px:0,py:0,pz:0,face:0,vx:0,vz:0,jv:0,bits:0,reduced:false,phone:true,lowFar:130};d.post(cam,fr);d.setView('behind',true);const s=[Math.sin(ang/DEG),-Math.cos(ang/DEG)];let mx=0;
  for(let i=0;i<60*5;i++){d.pre(cam);if(i>30){if(i===31)d.axesNow(s[0],s[1]);}d.post(cam,fr);d.end(cam);d.stickInput(i>30?s[0]:0,i>30?s[1]:0);const h=d.debug().hd;if(prev!==null){const w=wrap(h-prev);hs+=w;mx=Math.max(mx,Math.abs(w)*60*DEG);}prev=h;}return [Math.abs(hs*DEG),mx];};
 for(const a of [100,115,125,140]){const [x,m]=turned(a,true);assert(x>600,`right and a bit down (${a} deg) keeps turning: ${x.toFixed(0)} deg in 4.5 s`);assert(m<175,'at the normal rate: '+m.toFixed(0));n+=2;}
 {const [x,m]=turned(178,true);assert(x>170&&x<200,'straight down = one turn-round: '+x.toFixed(0));assert(m<340,'softer than 400 deg/s: '+m.toFixed(0));n+=2;}
 {const [x]=turned(125,false);assert(x<250,'as it was: one half-turn, then straight on: '+x.toFixed(0));n++;}}
/* the switch */
{const src=fs.readFileSync(path.join(ROOT,'lib/town/camViews/index.ts'),'utf8'),m=/export function oneWanted\([^)]*\)\{(.*)\}\n/.exec(src);assert(m,'index.ts oneWanted');const f=new Function('q',m[1]);for(const q of ['','?lag_onearm=0','?lag_onearm=1','?lag=0','?lag=0&lag_onearm=1'])assert.equal(f(q),L.lagOn('onearm',q),'oneWanted = lagOn(onearm) for '+(q||'no query')),n++;assert(f('')===true,'on by default');assert(/one:oneWanted\(\)/.test(src),'and it reaches the director');n+=2;}
console.log('camviews-ride: ok,',n,'checks; bad frames',total.off,'->',total.on);
