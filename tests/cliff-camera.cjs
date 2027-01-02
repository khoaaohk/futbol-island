#!/usr/bin/env node
// CLIFF-CAM (Jan 1 2027; owner, on Hidden Beach: "in this area, certain camera angles block the player"). lib/town/camViews/cliffClear.ts in the real director
// (core.ts), over the real raised ground, seen against the west cliffs' drawn triangles and the height function (tests/lib/cliff-world.cjs).
//  C1 standing at the foot of all raised ground, every view, every 15 deg (half of them a place, the other half the next), phone and desktop, on foot, on a
//     bike, swimming: nothing of the ground between the lens and the player's chest and head; the player in the picture; the lens never in the ground
//  C2 walks along the cliff foot, into and out of the cove: never hidden for long, the lens round the player calm, the view's heading never turned
//  C3 where no ground stands higher: bit for bit the picture without it, and no ground read while standing, a few corners a frame while moving
// usage: node tests/cliff-camera.cjs [-v]; CLIFF_OLD=1 prints the counts without the fix (no checks). About 50 s.
const assert=require('node:assert/strict'),{cliffWorld}=require('./lib/cliff-world.cjs'),{cliffCam}=require('./lib/cliff-cam.cjs'),V=process.argv.includes('-v'),OLD=!!process.env.CLIFF_OLD;
let bad=0,n=0;const ok=(name,f)=>{if(OLD)return;try{f();n++;console.log('ok   '+name);}catch(e){bad++;console.log('FAIL '+name+'\n     '+String(e.message).split('\n')[0]);}};
(async()=>{const C=await cliffWorld(),A=cliffCam(C),{WI,hits}=C,ROOT=C.WD.SWIM_ROOT_Y,FAR=v=>v==='close'||v==='classic';
 const turn=(m,view,a)=>{if(FAR(view)){m.d.orbitBy(a,true);m.d.orbitBy(0,false);}};
 // ---- C1
 const ZONES={'Hidden Beach':[-462,-418,-212,-178,3],'west coves':[-512,-345,-272,146,6],'the arch':[-476,-440,-92,-44,3],'Nutmeg Channel':[-500,-420,80,125,3],'south hills':[-135,65,85,250,6],'Summit Isle':[400,660,20,260,6],'Coral Cay':[500,715,-255,-60,6],'north hills':[-340,400,-270,-60,6]};
 const steep=(x,z,y)=>{for(let a=0;a<12;a++)for(const r of [2,4,7])if(A.hill.top(x+Math.sin(a*.5236)*r,z+Math.cos(a*.5236)*r)-y>Math.max(2,r*.7))return true;return false;};
 const sum={},off={};let under=0,worst=0;
 for(const [name,b] of Object.entries(ZONES)){const S={walk:[],swim:[]};
  for(let x=b[0];x<=b[1];x+=b[4])for(let z=b[2];z<=b[3];z+=b[4]){const g=A.ground(0,x,z),top=x<-344?WI.topAt(x,z):NaN,c=x<-344?WI.ceilingAt(x,z):NaN,wet=g<=0&&C.WD.waterDepthAt(x,z)>.9,y=wet?ROOT:g;
   if(!steep(x,z,g)||top>g+.3&&!(c>g+3)||wet&&top===top&&c!==c)continue;
   /* room for a body: no rock within .4 m, none right over the head */if(hits(x,y+1,z,x,y+2.6,z)<9||[1,1.55].some(h=>[0,1,2,3,4,5,6,7].some(i=>hits(x,y+h,z,x+Math.sin(i*.785)*.4,y+h,z+Math.cos(i*.785)*.4)<9)))continue;
   S[wet?'swim':'walk'].push([x,y,z]);}
  for(const [mode,all] of Object.entries(S)){if(!all.length)continue;const k=Math.ceil(all.length/14),Q=all.filter((_,i)=>i%k===0),line=[];
   for(const ride of mode==='walk'?[null,'bike']:[null])for(const view of ride?['behind','close','classic']:['behind','close','classic','eye']){let hid=0,N=0;
    Q.forEach(([x,y,z],q)=>{for(let i=q&1;i<24;i+=2){const a=i*Math.PI/12,m=A.make({view,ride,swim:mode==='swim',phone:i%4<2});for(let f=0;f<80;f++){m.frame(x,y,z,a);if(f===2)turn(m,view,a);}N++;
     if(!m.sees()){hid++;if(V)console.log('  hidden',name,ride||mode,view,[x,z].join(),'y'+y.toFixed(1),i*15+' deg');}
     if(view!=='eye'){const p=m.frameOf(),out=Math.max(Math.abs(p.x),Math.abs(p.y)),c=m.cam.position;worst=Math.max(worst,out);if(V&&out>.8)console.log('  out of the picture',name,ride||mode,view,[x,z].join(),'y'+y.toFixed(1),i*15+' deg',p.x.toFixed(2),p.y.toFixed(2),'e',(m.d.cliff.e*57.3).toFixed(0),'k',m.d.cliff.k.toFixed(2));if(FAR(view)&&[[0,0],[.6,0],[-.6,0],[0,.6],[0,-.6]].every(([i,j])=>c.y<A.hill.top(c.x+i,c.z+j)&&!(c.y<A.hill.belly(c.x+i,c.z+j)))){under++;if(V)console.log('  in the ground',name,ride||mode,view,[x,z].join(),'y'+y.toFixed(1),i*15+' deg','lens',[c.x-x,c.y-y,c.z-z].map(q=>q.toFixed(1)).join(),'top',A.hill.top(c.x,c.z).toFixed(1),'e',(m.d.cliff.e*57.3).toFixed(0),'k',m.d.cliff.k.toFixed(2));}}}});
    const key=(ride?'ride ':mode+' ')+view,s=sum[key]??(sum[key]=[0,0]);s[0]+=hid;s[1]+=N;line.push((ride?'ride ':'')+view+' '+hid+'/'+N);}
   console.log('  '+name.padEnd(15)+mode+' ('+Q.length+' of '+all.length+' places): '+line.join(', '));}}
 console.log('  all: '+Object.entries(sum).map(([k,v])=>k+' '+v.join('/')).join(', '));
 for(const [k,[h,N]] of Object.entries(sum)){const most=k.startsWith('swim')?.03:.02;ok('C1 '+k+': hidden in '+h+' of '+N+' (at most '+most*100+' %)',()=>assert.ok(h<=N*most));}
 ok('C1 the player stays in the picture (at most '+worst.toFixed(2)+' of its half)',()=>assert.ok(worst<.8));
 ok('C1 the far views\' lens is never in the ground: '+under,()=>assert.equal(under,0));
 // ---- C2
 /* the wooden stairs (shoreWest/stairs.ts): the clifftop, the top deck, the flight, the landing, the long flight, the sand */const stairs=[[-420,-198.2],[-430.6,-198.2],[-430.6,-186.6],[-441.8,-186.6],[-444.5,-188]];
 const WALKS={'along the foot':[[-444,-194],[-430.5,-196.5],[-430.5,-189],[-442,-187.5],[-444,-194],[-431,-192]],'down the stairs, over the sand':[...stairs,[-444,-195],[-455,-195]],'up again':[[-455,-195],[-444,-195],...stairs.slice().reverse()],'past the north hill':[[200,-150],[236,-160],[262,-168],[300,-165]],'up Summit Isle':[[520,120],[560,130],[600,160]]};
 for(const [name,p] of Object.entries(WALKS))for(const view of ['classic','close','behind'])for(const fps of [60,30]){const run=old=>{const m=A.make({view,old,phone:fps===30}),dt=1/fps;let x=p[0][0],z=p[0][1],y=A.ground(30,x,z),a=Math.atan2(p[1][0]-x,p[1][1]-z),h=a,i=0;const r={hid:0,N:0,long:0,v:0,acc:0,pit:0,yaw:0};let last=null,lv=null,lp=0,ly=null,k=0;for(let f=0;f<fps;f++)m.frame(x,y,z,a,dt);
   while(i<p.length-1){const dx=p[i+1][0]-x,dz=p[i+1][1]-z,l=Math.hypot(dx,dz);if(l<4*dt){i++;continue;}const vx=dx/l*4,vz=dz/l*4,w=Math.atan2(dx,dz),t=Math.atan2(Math.sin(w-a),Math.cos(w-a));a+=Math.max(-3*dt,Math.min(3*dt,t));x+=vx*dt;z+=vz*dt;y+=(A.ground(y,x,z)-y)*Math.min(1,dt*18);
    if(view==='behind'){m.d.orbitBy(h-a,true);h=a;}m.frame(x,y,z,a,dt,[vx,vz]);const c=m.cam.position,q=[c.x-x,c.y-y,c.z-z],f=m.cam.getWorldDirection(new C.T.Vector3()),P=Math.asin(f.y)*57.3,Y=Math.atan2(f.x,f.z)*57.3;r.N++;if(m.sees())k=0;else{r.hid++;r.long=Math.max(r.long,++k/fps);}
    if(last){const v=q.map((e,j)=>(e-last[j])*fps),d=Math.hypot(...q);r.v=Math.max(r.v,Math.hypot(...v)/d*57.3);if(lv)r.acc=Math.max(r.acc,Math.hypot(...v.map((e,j)=>e-lv[j]))*fps/d*57.3);lv=v;r.pit=Math.max(r.pit,Math.abs(P-lp)*fps);if(FAR(view))r.yaw=Math.max(r.yaw,Math.abs(Y-ly));}last=q;lp=P;ly=Y;}
   return r;};const b=run(false),o=run(true);const t=`C2 ${name}, ${view}, ${fps} fps: hidden ${o.hid} -> ${b.hid} of ${b.N} pictures, the look ${o.pit.toFixed(0)} -> ${b.pit.toFixed(0)} deg/s, the lens round the player ${o.v.toFixed(0)} -> ${b.v.toFixed(0)} deg/s, its change ${o.acc.toFixed(0)} -> ${b.acc.toFixed(0)}`;
  if(OLD||V)console.log('  '+t);ok(t,()=>{assert.ok(b.long<=(view==='behind'?.45:.15),'hidden for '+b.long.toFixed(2)+' s');assert.ok(b.yaw<1e-3,'the heading turned '+b.yaw);assert.ok(b.pit<=Math.max(o.pit+1,view==='behind'?75:110),'look '+b.pit);assert.ok(b.v<=Math.max(o.v*1.05+1,165),'speed '+b.v);assert.ok(b.acc<=Math.max(o.acc*1.1+50,1600),'kick '+b.acc);});}
 // ---- C3
 {let same=0,places=0,left=0;let s=7;const rnd=()=>(s=s*16807%2147483647)/2147483647;while(places<40){const x=-330+rnd()*620,z=-130+rnd()*220,y=A.ground(30,x,z);let hi=-9;for(let i=-45;i<=45;i+=3)for(let j=-45;j<=45;j+=3)hi=Math.max(hi,A.hill.top(x+i,z+j));if(hi>y+.6)continue;places++;
   for(const view of ['behind','close','classic','eye'])for(const ride of [null,'bike']){const M=[false,true].map(old=>A.make({view,ride,old})),a=rnd()*6.28,w=rnd()*6.28;let eq=true;for(let f=0;f<24;f++){for(const m of M){m.frame(x+Math.sin(w)*f*.13,y,z+Math.cos(w)*f*.13,a);if(f===2)turn(m,view,a);}const [p,q]=M.map(m=>[...m.cam.position.toArray(),...m.cam.quaternion.toArray(),m.cam.near,m.cam.fov]);if(p.some((v,i)=>v!==q[i]))eq=false;}same+=eq;left+=!eq;}}
  ok('C3 level streets: '+same+' runs the same to the last bit',()=>assert.equal(left,0));
  const CC=C.L('lib/town/camViews/cliffClear.ts');let reads=0;const H={top:(x,z)=>{reads++;return A.hill.top(x,z);},belly:A.hill.belly},st=CC.newCliff(),go=(x,z,y)=>{const P={x:x+16,y:y+23,z:z+33,lx:x,ly:y,lz:z};reads=0;CC.cliffClear(P,st,H,x,y,z,1/60,false);return reads;};
  go(0,-60,3.6);let flat=0;for(let i=0;i<600;i++)flat+=go(0+i*4/60,-60,3.6);assert.equal(go(40,-60,3.6)&&go(40,-60,3.6),0);ok('C3 a street walk reads '+(flat/600).toFixed(2)+' corners a picture',()=>assert.ok(flat/600<1));
  go(-437,-195,1.1);let most=0,tot=0;for(let i=0;i<300;i++){const q=go(-437+Math.sin(i/40)*5,-194,1);most=Math.max(most,q);tot+=q;}ok('C3 in the cove at most '+most+', '+(tot/300).toFixed(1)+' on average; standing none',()=>{assert.ok(most<=CC.CLIFF.miss);go(-437,-194,1);for(let i=0;i<60;i++)go(-437,-194,1);assert.equal(go(-437,-194,1),0);});}
 console.log(OLD?'cliff-camera: without the fix':(bad?'cliff-camera: '+bad+' FAILED':'cliff-camera: ok')+', '+n+' checks');process.exit(bad?1:0);})();
