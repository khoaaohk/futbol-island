// Hover, glow, button and tap answer only near the player and in sight (lib/town/reach.ts; owner, Dec 31 2026: "from far away make it so
// we can't click on things like this").   usage: node tests/near-only.cjs [&look=…]
// On the real island as he played it (?shore=1, the raised town): every machine, drinks machine, station house, fishing post, building,
// the ferry, a train and the townspeople, in reach / out of reach / behind a hill / behind a building, through the pieces' own pick()
// (taps) and hover(); then Town's wiring, so no pick goes round the helper.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const base=path.resolve(__dirname,'..');let failed=0;const ok=(name,fn)=>{try{const s=fn();console.log('ok   '+name+(s?' ('+s+')':''));}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e).split('\n').slice(0,4).join('\n  '));}};
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const {T,L,world}=await loadIslandWorld(base,{search:process.argv[2]??'?shore=1&look=comic&lag_stadium2=1'});
 const R=L('lib/town/reach.ts'),{REACH}=R,occ=L('lib/town/tagOcclusion.ts'),ground=L('lib/town/venues.ts').fieldSurfaceHeight,lateLift=L('lib/town/elevation.ts').lateLift;
 const solids=occ.tagOccluderSolids(world.buildings);
 const me={x:0,y:0,z:0};let hill=null;const g=(x,z)=>Math.max(ground(x,z),hill?hill(x,z):-99);
 const bind=()=>R.bindReach({at:()=>me,ground:g,solids,crosses:occ.segmentHitsSolid});bind();
 const stand=(x,z)=>{me.x=x;me.z=z;me.y=ground(x,z);};
 const rayTo=(from,to)=>{const r=new T.Raycaster();r.set(from,to.clone().sub(from).normalize());return r;};
 /** Player `m` metres out from the front of a thing (heading fx, fz), the follow camera behind them, aimed at `to`. */
 const view=(to,fx,fz,m,back=9,up=4.5)=>{stand(to.x+fx*m,to.z+fz*m);if(to.y-me.y>6)me.y=to.y-1.2;/* on a roof */const x=to.x+fx*(m+back),z=to.z+fz*(m+back);return rayTo(new T.Vector3(x,Math.max(me.y,ground(x,z))+up,z),to);};
 const scene=new T.Scene(),gasha=L('lib/graphics/gashaponPrompt.ts').createGashaponPrompt(scene),stamp=L('lib/graphics/stationStampPrompt.ts').createStationStampPrompt(scene),vend=L('lib/graphics/vendingMachines.ts').createVendingMachines(new T.Scene(),{coins:()=>0});
 const machines=L('lib/gashapon/machines.ts').islandGashaponMachines(),houses=L('lib/graphics/stationStampPrompt.ts').stationHouses();
 /** a hill 12 m high standing 3 m in front of `to` on the way to the camera */
 const hillBefore=(to,ray)=>{const o=ray.ray.origin,d=Math.hypot(o.x-to.x,o.z-to.z),hx=to.x+(o.x-to.x)*4/d,hz=to.z+(o.z-to.z)*4/d;return (x,z)=>Math.hypot(x-hx,z-hz)<2.6?to.y+12:-99;};
 const three=(name,to,fx,fz,m,far,pick)=>{hill=null;let ray=view(to,fx,fz,m);assert(pick(ray),name+': '+m+' m away it answers');
  ray=view(to,fx,fz,far);assert(!pick(ray),name+': '+far+' m away it does not');
  ray=view(to,fx,fz,m);hill=hillBefore(to,ray);bind();assert(!pick(ray),name+': not through a hill');hill=null;bind();};
 let t=0;const hover=fn=>ray=>{t+=1e5;fn(null,t);return fn(ray,t);};
 ok('gashapon machines: tap and hover',()=>{for(const m of machines){const to=new T.Vector3(m.x,m.y+1.2,m.z),fx=Math.sin(m.yaw),fz=Math.cos(m.yaw);
   three(m.id,to,fx,fz,5,REACH.machine+5,r=>gasha.pick(r)?.id===m.id);three(m.id+' hover',to,fx,fz,5,REACH.machine+5,hover((r,n)=>gasha.hover(r,n)?.id===m.id));}return machines.length;});
 ok('gashapon: the pointer on the button holds it near, and lets go once walked off',()=>{const m=machines[0],to=new T.Vector3(m.x,m.y+1.2,m.z);gasha.hover(view(to,Math.sin(m.yaw),Math.cos(m.yaw),5),t);assert.equal(gasha.holdHover(m.id,t+5000)?.id,m.id);stand(m.x+80,m.z);assert.equal(gasha.holdHover(m.id,t+5001),null);});
 ok('drinks machines: tap and hover',()=>{for(const e of vend.entries){const m=e.machine,b=e.box,to=b.getCenter(new T.Vector3()),dx=e.front.x-to.x,dz=e.front.z-to.z,l=Math.hypot(dx,dz);three(m.id,to,dx/l,dz/l,5,REACH.vending+5,r=>vend.pick(r)===m.id);}return vend.entries.length;});
 ok('station houses (stamps): tap and hover',()=>{for(const h of houses){const to=new T.Vector3(h.x,h.y+2,h.z);let dx=h.stand.x-h.x,dz=h.stand.z-h.z;const l=Math.hypot(dx,dz);dx/=l;dz/=l;stamp.update({x:to.x+dx*9,z:to.z+dz*9,groundY:h.y,onFoot:true,canEnter:true,focusKey:null,camera:new T.PerspectiveCamera(),width:9,height:9,ui:()=>null,place(){},hide(){}});
   three(h.id,to,dx,dz,9,REACH.stamp+9,r=>stamp.pick(r)?.id===h.id);three(h.id+' hover',to,dx,dz,9,REACH.stamp+9,hover((r,n)=>stamp.hover(r,n)?.id===h.id));}return houses.length;});
 ok('buildings with a door and the ferry',()=>{let n=0;const S=L('lib/shop/shopDoors.ts').KIT_SHOP_BOUNDS,up=lateLift((S.min.x+S.max.x)/2,(S.min.z+S.max.z)/2);
  const shop=new T.Box3(new T.Vector3(S.min.x,S.min.y+up,S.min.z),new T.Vector3(S.max.x,S.max.y+up,S.max.z));
  for(const [name,kind,b] of [['arcade','building',world.arcadeBounds],['coaches','building',world.coachesBounds],['museum','building',world.museumBounds],['kit shop','building',shop],['ferry','ferry',world.ferryBounds]]){
   const to=new T.Vector3((b.min.x+b.max.x)/2,b.min.y+2.5,b.max.z),pick=r=>R.boxReach(kind,r.ray,b)<Infinity;n++;
   // the ferry lies in the water: seen from the land side in its own box, only near and far here
   if(name==='ferry'){assert(pick(view(to,-1,0,10)));assert(!pick(view(to,-1,0,REACH.ferry+14)));continue;}
   three(name,to,0,1,12,REACH.building+6,pick);}return n;});
 ok('the player counts, not the camera: a far camera over a near player still answers, a near camera of a far player does not',()=>{const b=world.arcadeBounds,to=new T.Vector3(103,b.min.y+3,b.max.z);
  assert(R.boxReach('building',view(to,0,1,12,30,22).ray,b)<Infinity);const r=view(to,0,1,12);stand(to.x,to.z+90);assert.equal(R.boxReach('building',r.ray,b),Infinity);
  stand(to.x,to.z+12);me.y+=60;assert.equal(R.boxReach('building',r.ray,b),Infinity,'60 m up in the air is not near');});
 ok('a machine is not picked through the shop behind it',()=>{let n=0;for(const m of machines){const to=new T.Vector3(m.x,m.y+1.2,m.z),fx=-Math.sin(m.yaw),fz=-Math.cos(m.yaw);
   const far=new T.Vector3(m.x+fx*24,m.y+3,m.z+fz*24);if(!solids.some(q=>q.kind.startsWith('building:')&&occ.segmentHitsSolid(m.x+fx*2.5,m.y+1.4,m.z+fz*2.5,m.x+fx*5,m.y+1.4,m.z+fz*5,q)))continue;n++;me.x=m.x-fx*1.5;me.z=m.z-fz*1.5;me.y=m.y;assert(!gasha.pick(rayTo(far,to)),m.id);}assert(n>0,'some stand against a shop');return n;});
 ok('the real hills hide what is behind them',()=>{let hid=0,all=0;for(const m of machines)for(let a=0;a<16;a++){const x=m.x+Math.cos(a*Math.PI/8)*40,z=m.z+Math.sin(a*Math.PI/8)*40,o=new T.Vector3(x,ground(x,z)+3,z);me.x=m.x;me.y=m.y;me.z=m.z;all++;
   let under=false;for(let i=1;i<60;i++){const k=i/60*.96;if(o.y+(m.y+1.2-o.y)*k<ground(o.x+(m.x-o.x)*k,o.z+(m.z-o.z)*k)-.8)under=true;}if(!under)continue;hid++;assert(!gasha.pick(rayTo(o,new T.Vector3(m.x,m.y+1.2,m.z))),m.id+' from '+a);}return hid+' of '+all+' lines';});
 ok('trains: a car in reach, not the far end of the island, not behind a hill',()=>{const H=L('lib/graphics/trainHover.ts'),th=H.createTrainHover(new T.Scene()),run=world.trainRun;assert(run,'trains run');const real=run.states[0],track=L('lib/town/trainTrack.ts'),st=track.TRAIN_STATIONS[1];
  const s={...real,s:st.s,at:1,next:2,t:0,doors:1,dwellLeft:20},far={...s,at:-1,next:0,t:0,doors:0,dwellLeft:0};if(!H.trainBoardable(s)){s.at=0;}assert(H.trainBoardable(s));
  const LEN=L('lib/town/trainSchedule.ts').TRAIN_LENGTH,at=new T.Matrix4(),fake={states:run.states.map((_,i)=>i?{...far,s:0}:s),carMatrixOf:(k,c,out)=>{const p=track.trackAt((k?0:s.s)-LEN/2+(c-1)*20);return out.makeRotationY(Math.atan2(p.tx,p.tz)).setPosition(p.x,ground(p.x,p.z)+1,p.z);}};
  fake.carMatrixOf(0,1,at);const p=new T.Vector3().setFromMatrixPosition(at);p.y+=1.6;const q=track.trackAt(s.s-LEN/2),n=track.leftNormal(q.tx,q.tz),pick=r=>th.pick(r,fake,me.x,me.z)===0;
  let side=null;for(const d of [1,-1])if(pick(view(p,n.x*d,n.z*d,8)))side=d;assert(side,'8 m from the platform it answers');three('train',p,n.x*side,n.z*side,8,REACH.train+6,pick);
  th.hover(view(p,n.x*side,n.z*side,8),fake,me.x,me.z,1);assert(th.holds(fake,me.x,me.z));stand(p.x+n.x*60,p.z+n.z*60);assert(!th.holds(fake,me.x,me.z));});
 ok('townspeople: near, far, behind a hill; somewhere around each of them one can point at them',()=>{const D=L('lib/town/npcDialogues.ts').NPC_DIALOGUES;let n=0;const lost=[];
  for(const d of D){const p=d.position??d;if(!Number.isFinite(p.x)||!Number.isFinite(p.z))continue;n++;const at={x:p.x,y:ground(p.x,p.z),z:p.z},to=new T.Vector3(at.x,at.y+1.2,at.z);let seen=0;
   for(let a=0;a<8;a++){const r=view(to,Math.cos(a*Math.PI/4),Math.sin(a*Math.PI/4),4);if(R.bodyReach('npc',at,r.ray.origin,d.id,to))seen++;}if(seen<3)lost.push(d.id+':'+seen);
   const r=view(to,0,1,REACH.npc+2);assert(!R.bodyReach('npc',at,r.ray.origin,d.id,to),d.id+' far');}
  assert(n>20,'the townspeople were found: '+n);assert.equal(lost.join(' '),'','hidden from nearly every side');
  const c={x:0,y:100,z:0},o=new T.Vector3(0,104,14);me.x=0;me.y=100;me.z=5;const to=new T.Vector3(0,101.2,0);assert(R.bodyReach('npc',c,o,'t',to));hill=(x,z)=>Math.abs(z-6)<2.5?110:-99;bind();assert(!R.bodyReach('npc',c,o,'t',to));hill=null;return n;});
 ok('nothing new while the pointer and the camera rest, and no sight line out of reach',()=>{const m=machines[0],to=new T.Vector3(m.x,m.y+1.2,m.z),fx=Math.sin(m.yaw),fz=Math.cos(m.yaw);bind();const r=view(to,fx,fz,5);gasha.pick(r);const n=R.reachStats.lines;assert(n>0);for(let i=0;i<50;i++)gasha.pick(r);assert.equal(R.reachStats.lines,n);
  const f=view(to,fx,fz,60);for(let i=0;i<5;i++)gasha.pick(f);assert.equal(R.reachStats.lines,n);});
 ok('one table: near kinds 12-15 m, trains and ferry 20, doors 25',()=>{for(const k of ['machine','vending','fishing','kiosk','stamp','npc'])assert(REACH[k]>=12&&REACH[k]<=15,k);assert.equal(REACH.train,20);assert.equal(REACH.ferry,20);assert.equal(REACH.building,25);assert.equal(REACH.cafe,25);});
 ok('wiring: every pick of the island goes through the helper',()=>{const read=f=>fs.readFileSync(path.join(base,f),'utf8'),town=read('components/Town.tsx');
  assert(!/intersectBox\(/.test(town),'Town has no ray / box test of its own');assert(/bindReach\(\{at:\(\)=>\(\{x:location\.x,y:player\.root\.position\.y,z:location\.z\}\)/.test(town));
  for(const n of ['Ferry','Konbini','Arcade','Shop','Museum','Coaches'])assert(new RegExp('pointsAt'+n+'=[^;]*?boxReach\\(').test(town),n);
  assert.equal((town.match(/bodyReach\('livePlayer'/g)||[]).length,2,'live players: hover and tap');assert(/bodyReach\('player'/.test(town),'a tap on another person');assert(/bodyReach\('npc',last\.position/.test(town),'the held townsperson');
  for(const f of ['lib/graphics/gashaponPrompt.ts','lib/graphics/stationStampPrompt.ts','lib/graphics/cafePrompt.ts','lib/graphics/trainHover.ts','lib/graphics/vendingMachines.ts','lib/town/fishing/fishingWorld.ts','lib/town/stadium2/outline.ts']){const s=read(f);assert(/boxReach\(/.test(s),f);assert(!/ray\.intersectBox\(/.test(s),f+': no ray test of its own');}
  for(const f of ['lib/graphics/islandNpcs.ts','lib/town/coachPractice.ts','lib/graphics/volleyballGame.ts'])assert(/bodyReach\('npc'/.test(read(f))&&/bodyNear\('npc'/.test(read(f)),f);});
 console.log(failed?failed+' failed':'all passed');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
