#!/usr/bin/env node
// The ride camera never looks THROUGH a station (owner, Dec 23 2026, photo at Kick-about Sands: "The train is seeing through the stations": the lens stood behind the halt's
// shelter and its name board for the whole stop). The REAL ride camera (trainRide.ts + camViews/rideClear.ts) on the REAL running trains, one lap per view, phone and
// desktop; every halt's shelter (wall + roof) and board and every station's boards where they are built (stationSpot), and on the open line two rows of trees and a house.
// Counted: frames with something solid between the lens and the player / the train, frames with the lens in something, moves over 1 m or 12 deg a frame (in the train's own
// frame; at the tunnel's mouth the outside views have their own hand-over). Without rideClear.ts the same laps fail (the numbers before, printed).
// The same on the whole drawn island (655,000 triangles): _recovery-nov20/trainview/loop.cjs.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),T=require('three'),{makeLoader,base}=require('./lib/s2load.cjs');
const c2d=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),getImageData:()=>({data:new Uint8ClampedArray(4)})},{get:(o,k)=>o[k]??(()=>{}),set:()=>true});
/* the modules run in their own context: a document and the hook go in through the loader's Math-like globals */
const src=fs.readFileSync(path.join(base,'tests/lib/s2load.cjs'),'utf8').replace("path.resolve(__dirname,'../..')",JSON.stringify(base)).replace('console,Math,','console,Math,document:globalThis.__doc,get __fiRide(){return globalThis.__fiRide;},');
globalThis.__doc={createElement:()=>({width:0,height:0,getContext:()=>c2d,style:{}})};const m={exports:{}};new Function('module','require','__dirname',src)(m,require,__dirname);const load=m.exports.makeLoader();
const RN=load('lib/town/trainRunning.ts'),R=load('lib/town/trainRide.ts'),tt=load('lib/town/trainTrack.ts'),TS=load('lib/town/trainSchedule.ts'),TL=load('lib/town/trainLayout.ts'),K=load('lib/town/camViews/rideClear.ts');
const walls=[],roofs=[],crowns=[],box=(l,p,w,d,floor,top)=>l.push({x:p.x,z:p.z,w,d,floor,top});let halts=0;
/* the camera's own boxes for shelters and boards (props.ts), from the colliders railStops.ts s2Halt / trainWorld.ts buildStation put there */
{const obs=[],cell=(st,u,v,w)=>{const p=TL.stationSpot(st,u,v);obs.push({x:p.x,z:p.z,w,d:w,train:true});},row=(st,u,hw)=>{const k=Math.ceil(hw*2/.5);for(let i=0;i<=k;i++)cell(st,u-hw+hw*2*i/k,3.57,.45);};
 for(const st of tt.TRAIN_STATIONS)if(st.halt){halts++;for(let u=-4.4;u<=1.41;u+=.58)cell(st,u,5.2,.6);cell(st,-4.4,2.7,.3);cell(st,1.4,2.7,.3);row(st,10,2.1);}else{row(st,9.5,1.5);row(st,-12.5,1);}
 const ys=(x,z)=>{let b=null,d=1e9;for(const st of tt.TRAIN_STATIONS){const p=TL.stationSpot(st,0,3);const e=Math.hypot(p.x-x,p.z-z);if(e<d){d=e;b=p.y;}}return b;},B=load('lib/town/camViews/props.ts').propCamBoxes(obs,[],ys);walls.push(...B.walls);roofs.push(...B.roofs);}
assert(halts>=2,'the halts are there');
/* the open line: trees 5.5 m out on both sides, a long house */
{const free=s=>!tt.inTunnelS(s)&&tt.TRAIN_STATIONS.every(q=>{const d=Math.abs(q.s-s);return Math.min(d,tt.TRACK.length-d)>70;});let s=0,rows=0;while(rows<3&&s<tt.TRACK.length){if(free(s)&&free(s+60)){const side=rows===1?-1:1;for(let i=0;i<4;i++){const q=tt.trackAt(s+i*13,{x:0,z:0,tx:1,tz:0});const y=TL.trainLayout().profile.bed?0:0;box(rows===2?walls:crowns,{x:q.x-q.tz*side*7.5,z:q.z+q.tx*side*7.5},rows===2?6:3.6,rows===2?6:3.6,y+(rows===2?-3:1.5),y+9);}rows++;s+=260;}else s+=10;}assert.equal(rows,3);}
const grid=l=>({query:(x,z,r)=>l.filter(b=>Math.abs(b.x-x)<=b.w/2+r&&Math.abs(b.z-z)<=b.d/2+r)}),ctx={walls:grid(walls),roofs:grid(roofs),crowns:grid(crowns)},all=[...walls,...roofs,...crowns];
const run=RN.createTrainRunning(new T.Scene()),ASP={phone:390/660,desk:1.6},DEG=180/Math.PI;
const hit=(a,b,o,m=0)=>{let t0=0,t1=1;for(const [p,d,lo,hi] of [[a.x,b.x-a.x,o.x-o.w/2-m,o.x+o.w/2+m],[a.z,b.z-a.z,o.z-o.d/2-m,o.z+o.d/2+m],[a.y,b.y-a.y,o.floor-m,o.top+m]]){if(Math.abs(d)<1e-9){if(p<lo||p>hi)return false;continue;}const u=(lo-p)/d,v=(hi-p)/d;t0=Math.max(t0,Math.min(u,v));t1=Math.min(t1,Math.max(u,v));}return t0<=t1;};
function lap(view,asp,seat,clear,look){globalThis.__fiRide=clear?K.createRideClear(()=>ctx):undefined;
 const ride=R.createTrainRide({run:()=>run,place:()=>{},seat:()=>{},taken:(k,j)=>j!==seat,cue:()=>{},ground:()=>-2}),cam=new T.PerspectiveCamera(40,ASP[asp],1,500),dt=1/30;let t=TS.TRAIN_STOPS[0].arrive+3;
 const tick=()=>run.update({dt,camera:cam,player:{x:0,y:0,z:0},nowSec:t,riding:ride.train});tick();const st=TS.TRAIN_STOPS[0].station,p=R.platformSpot(tt.TRAIN_STATIONS.findIndex(s=>s.id===st.id),st.s,{x:0,y:0,z:0,yaw:0});run.states.find(s=>s.at===0).doors=1;ride.want(p.x,p.z,p.y,true);assert(ride.board(),'on board');
 const step=()=>{t+=dt;tick();ride.frame(dt,false);cam.position.set(p.x+18,p.y+30,p.z+30);ride.applyCamera(cam,dt,false);};for(let i=0;i<60;i++)step();if(view!=='seat')ride.setView(view);
 if(look){for(let i=0;i<60;i++){ride.holdPlayer(-1);step();}ride.holdPlayer(0);}for(let i=0;i<60;i++)step();
 const q={hid:0,ins:0,far:0,turn:0,stop:0,n:0},pos={},f=new T.Vector3(),e=new T.Vector3();let pe=null,pf=null;
 for(let i=0;i<TS.LAP/dt;i++){step();q.n++;const s=run.states[ride.train].s;run.seatPose(ride.train,ride.seat,pos);const c=cam.position,o=tt.trackAt(s,{x:0,z:0,tx:1,tz:0}),mouth=[tt.TUNNEL.west.s,tt.TUNNEL.east.s].some(w=>Math.abs(s-12-w)<60);
  const P=view==='seat'?[{x:pos.x,y:pos.y+1,z:pos.z}]:[-6,-12.2,-18].map(u=>{const a=tt.trackAt(tt.wrapS(s+u),{x:0,z:0,tx:1,tz:0});return {x:a.x,y:pos.y+1.3,z:a.z};}),near=all.filter(b=>Math.abs(b.x-c.x)<70&&Math.abs(b.z-c.z)<70);
  const h=P.filter(a=>near.some(b=>hit(c,a,b))).length;if(h>=(view==='seat'?1:2)){q.hid++;if(run.states[ride.train].at>=0)q.stop++;}if(near.some(b=>hit(c,c,b,.1)))q.ins++;
  const dx=c.x-pos.x,dz=c.z-pos.z;e.set(dx*o.tx+dz*o.tz,c.y-pos.y,dz*o.tx-dx*o.tz);cam.getWorldDirection(f);f.set(f.x*o.tx+f.z*o.tz,f.y,f.z*o.tx-f.x*o.tz);if(pe&&!mouth){if(e.distanceTo(pe)>1.15)q.far++;if(f.angleTo(pf)*DEG>12)q.turn++;}pe=e.clone();pf=f.clone();}
 q.turned=ride&&R.trainRideStore.get().moved;ride.finish();ride.dispose();return q;}
let n=0;const sum={a:0,b:0};const L=[['seat','phone',1],['seat','phone',8],['seat','desk',5],['seat','phone',1,true],['front','phone',1],['back','phone',1],['left','phone',1],['right','desk',1],['left','desk',1],['above','phone',1]];
for(const [v,a,s,look] of L){const A=lap(v,a,s,true,look),B=lap(v,a,s,false,look),w=v+' '+a+' seat '+s+(look?' turned by the player':'');sum.a+=A.hid+A.ins;sum.b+=B.hid+B.ins;console.log(' ',w.padEnd(40),'hidden',(B.hid/30).toFixed(1)+' s ->',(A.hid/30).toFixed(1)+' s; lens in something',(B.ins/30).toFixed(1)+' s ->',(A.ins/30).toFixed(1)+' s; over 1 m',B.far,'->',A.far);
 assert(A.stop<=3,w+': at a stop nothing stands before the train ('+A.stop+' frames)');assert(A.hid<=30,w+': on the line at most a glimpse ('+A.hid+' frames a lap)');assert(A.ins<=6,w+': the lens in nothing ('+A.ins+')');assert.equal(A.turn,0,w+': no kick');assert(A.far===0,w+': no jump ('+A.far+')');if(look)assert(A.turned,'the view the player chose is kept');n+=5;}
assert(sum.b>1000,'without it the same laps fail: '+sum.b);
const I=fs.readFileSync(path.join(base,'lib/town/camViews/index.ts'),'utf8');assert(I.includes('__fiRide=createRideClear(solids)'),'the camera views hand it over');assert(!/from '\.\/camViews\/rideClear'/.test(fs.readFileSync(path.join(base,'lib/town/trainRide.ts'),'utf8').replace(/import type[^\n]*/g,'')),'not in the first load');n+=3;
console.log('train-ride-clear: ok,',n,'checks; bad frames',sum.b,'->',sum.a);process.exit(0);
