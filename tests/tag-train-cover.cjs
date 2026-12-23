#!/usr/bin/env node
// A person hidden by a train (or a pickup's cab) hides their name tag, speech bubble and Talk prompt too, and gets them back after it has gone (owner, Dec 23 2026, photo at
// Rua Nova: "the text for the npc is showing through the train": Grandpa Ren's tag drawn over the train he sits behind). lib/town/movingCover.ts against the REAL running
// trains (trainRunning.ts) at every station: from the beach side, the platform side, the island's high camera, over a whole stop and departure.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),T=require('three'),{base}=require('./lib/s2load.cjs'),read=p=>fs.readFileSync(path.join(base,p),'utf8');
const c2d=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),getImageData:()=>({data:new Uint8ClampedArray(4)})},{get:(o,k)=>o[k]??(()=>{}),set:()=>true});globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>c2d,style:{}})};
/* the island with the stadium's land and its two halts (as the live game); the modules' own context gets the document and the game through the loader */
const src=read('tests/lib/s2load.cjs').replace("path.resolve(__dirname,'../..')",JSON.stringify(base)).replace('console,Math,','console,Math,document:globalThis.document,get __fi2(){return globalThis.__fi2;},');
const lm={exports:{}};new Function('module','require','__dirname',src)(lm,require,__dirname);const L=lm.exports.makeLoader();
const RN=L('lib/town/trainRunning.ts'),CM=L('lib/town/trainCarModel.ts'),TS=L('lib/town/trainSchedule.ts'),TL=L('lib/town/trainLayout.ts'),tt=L('lib/town/trainTrack.ts'),M=L('lib/town/movingCover.ts'),O=L('lib/town/tagOcclusion.ts'),F=L('lib/graphics/npcTagFocus.ts');
let n=0;const ok=(v,m)=>{assert(v,m);n++;};
/* the box is the drawn car */
ok(M.COVER.hw===CM.HALF_W&&M.COVER.y1===CM.ROOF_TOP&&M.COVER.hd===TS.CAR_LENGTH/2+TS.CAR_GAP/2,'the box = the drawn car, the gangway closed');
ok(tt.TRAIN_STATIONS.length===7,'five stations and two halts');
const scene=new T.Scene(),run=RN.createTrainRunning(scene),cam=new T.PerspectiveCamera();globalThis.__fi2={trains:run};
let now=0;const at=t=>{run.update({dt:1/30,camera:cam,player:{x:0,y:0,z:0},nowSec:t});now+=1000;};
F.tagCover.f=(...a)=>M.movingCover(...a,now);
for(const st of tt.TRAIN_STATIONS){
 const stop=TS.stopOf(st.id),q=TS.TRAIN_STOPS[stop],seat=TL.stationSpot(st,3,4.4),beach=TL.stationSpot(st,3,-7),plat=TL.stationSpot(st,5,3),occ=O.createTagOcclusion([],.12),who={};
 const hid=(t,c,cy,p=seat)=>{at(t);return occ.update(1,who,p.x,p.y+2.5,p.z,c.x,p.y+cy,c.z);};
 const mid=q.arrive+6,gone=(q.depart+25)%TS.LAP;at(mid);const any=run.states.some(s=>s.at===stop);assert(any,'a train stands at '+st.id);
 ok(hid(mid,beach,2.6)===true&&occ.covered,st.id+': behind the standing train, from the other side: no tag');
 ok(hid(mid,plat,2.6)===false,st.id+': the same person from the platform: the tag stays');
 ok(hid(mid,beach,30)===false,st.id+': from high above, over the roof: the tag stays');
 ok(hid(gone,beach,2.6)===false,st.id+': the train has left: the tag is back');
 /* the whole stop at 8 Hz: one off, one on, nothing between (no blinking at the gangway or a window) */
 {let ch=0,was=false,end=q.depart+14;for(let t=q.arrive-12;t<end;t+=.12){const h=hid((t+TS.LAP)%TS.LAP,beach,2.6);if(h!==was)ch++;was=h;}ok(ch===2&&!was,st.id+': hidden once per train, no blinking ('+ch+' changes)');}
}
/* riders and whoever watches from inside keep theirs */
{const st=tt.TRAIN_STATIONS[0],q=TS.TRAIN_STOPS[TS.stopOf(st.id)];at(q.arrive+6);const k=run.states.findIndex(s=>s.at>=0),s={x:0,y:0,z:0,yaw:0};run.seatPose(k,3,s);const out=TL.stationSpot(st,0,8);ok(!F.tagCover.f(s.x,s.y,s.z,out.x,out.y+2,out.z),'a rider seen from outside keeps the tag');const p=TL.stationSpot(st,3,4.4);ok(!F.tagCover.f(p.x,p.y,p.z,s.x,s.y+1.2,s.z),'seen from a seat: the tag stays');}
/* a pickup's cab */
{globalThis.__fi2={streetTraffic:{root:{visible:true},cars:[{pickup:true,group:{visible:true,position:{x:0,y:0,z:0},rotation:{y:Math.PI/2}}},{pickup:false,group:{visible:true,position:{x:20,y:0,z:0},rotation:{y:0}}}]}};now+=1000;
 ok(F.tagCover.f(.3,0,-3,.3,1.8,4),'behind the cab of a pickup');ok(!F.tagCover.f(-1.8,0,-3,-1.8,1.8,4),'behind its low bed: seen');ok(!F.tagCover.f(20,0,-3,20,1.8,4),'behind a low car the head is seen');}
/* nothing is made per question */
{globalThis.__fi2={trains:run};now+=1000;const p=TL.stationSpot(tt.TRAIN_STATIONS[0],3,4.4),b=TL.stationSpot(tt.TRAIN_STATIONS[0],3,-7);const g=()=>{for(let i=0;i<2e5;i++){if(i%200===0)now+=1000;M.movingCover(p.x,p.y,p.z,b.x,b.y+2.6,b.z,now);}};g();const h=process.memoryUsage().heapUsed,t=performance.now();g();const us=(performance.now()-t)/2e5*1000,mb=(process.memoryUsage().heapUsed-h)/1e6;ok(us<5,'cost '+us.toFixed(2)+' us');console.log('  '+us.toFixed(2)+' us a question,',mb.toFixed(2),'MB kept after 200,000');}
/* who asks */
ok(/tagCover\.f=movingCover/.test(read('lib/town/rowSlide.ts'))&&!/movingCover'/.test(read('components/Town.tsx')),'in the later chunk');
ok(/tagOcclusion\?\.covered\?null/.test(read('lib/graphics/islandNpcs.ts')),'the Talk prompt goes with the tag');ok(/tagCover\.f\?\.\(/.test(read('lib/graphics/chatterBubbles.ts'))&&/tagCover\.f\?\.\(/.test(read('lib/graphics/remoteAvatars.ts')),'bubbles and other players too');
console.log('tag-train-cover: ok,',n,'checks at',tt.TRAIN_STATIONS.length,'stations');process.exit(0);
