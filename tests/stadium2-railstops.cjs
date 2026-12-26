// rail-stops (Dec 12 2026, lag_stadium2): the Island Line's two halts by the Stadium Shuttle (Kick-about Sands, Lily Pond) and North moved
// to the Kit Shop. Run: node tests/stadium2-railstops.cjs   (QUICK=1: tables only, no island build)
//  1. switch on: station table (order, sides facing the shuttle / town, flat + gentle where the platforms stand), the 432 s timetable
//     (7 stops, normal dwells, stops exact within 0.2 m for all four trains (round4-Q9), no bunching, stopped trains clear of every crossing)
//  2. mixed clients: the wire carries no station index (seat.ts untouched); a switch-off friend's platform that is not one of ours fails closed
//  3. the paved links: platform -> shuttle stop / footpath / Kit Shop street; the halts' furniture budget; atlas fits one 1024 canvas
//  4. island build (switch on): no collider in any link or on a platform; triangles per halt <= 600
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execSync}=require('node:child_process');
const ROOT=path.join(__dirname,'..');let failed=0;
const ok=(name,fn)=>{try{fn();console.log('ok  '+name);}catch(e){failed++;console.log('FAIL '+name+'\n     '+(e&&e.message||e));}};
const deq=(a,b,m)=>assert.equal(JSON.stringify(a),JSON.stringify(b),m);/* (the island build's modules live in their own realm) */
const src=rel=>fs.readFileSync(path.join(ROOT,rel),'utf8');

function tables(L){
 const tt=L('lib/town/trainTrack.ts'),S=L('lib/town/trainSchedule.ts'),G=L('lib/town/stadium2Land.ts'),SL=L('lib/town/stadium2/shuttleLine.ts'),T=tt.TRACK,Ln=T.length;
 const by=id=>tt.TRAIN_STATIONS.find(s=>s.id===id);const P=(st,u,v)=>{const c=tt.trackAt(st.s+u),n=tt.leftNormal(c.tx,c.tz);return {x:c.x+n.x*st.side*v,z:c.z+n.z*st.side*v};};
 const wrapD=(a,b)=>((b-a)%Ln+Ln*1.5)%Ln-Ln/2;
 ok('switch on: 7 stations in lap order (North at the Kit Shop, Kick-about Sands, West, Lily Pond, South, Summit, Coral Cay); two halts',()=>{
  deq(tt.TRAIN_STATIONS.map(s=>s.id),['north','sands','west','lily','south','summit','cay']);
  deq(tt.TRAIN_STATIONS.filter(s=>s.halt).map(s=>s.id),['sands','lily']);
  assert.equal(by('sands').name,'Kick-about Sands');assert.equal(by('lily').name,'Lily Pond');assert.equal(by('north').name,'North');assert.equal(by('north').sub,'Kit Shop');
  const n=tt.trackAt(by('north').s);assert(Math.abs(n.x-166.5)<1.5&&Math.abs(n.z+206)<1,`North at the Kit Shop (${n.x.toFixed(1)}, ${n.z.toFixed(1)})`);});
 ok('platform sides: Kick-about Sands + Lily Pond face the shuttle stop, North faces the Kit Shop (nobody crosses the main track)',()=>{
  const face=(st,x,z)=>{const c=tt.trackAt(st.s),n=tt.leftNormal(c.tx,c.tz);return ((x-c.x)*n.x+(z-c.z)*n.z)*st.side;};
  const sands=SL.SHUTTLE_STOPS.find(s=>s.id==='sands'),pond=SL.SHUTTLE_STOPS.find(s=>s.id==='pond'),a=SL.shuttleAt(sands.sMid),b=SL.shuttleAt(pond.sMid);
  assert(face(by('sands'),a.x,a.z)>5,'Sands faces its shuttle stop');assert(face(by('lily'),b.x,b.z)>5,'Lily Pond faces the pond / shuttle stop');assert(face(by('north'),170,-170.5)>5,'North faces the Kit Shop door');});
 ok('curvature + grade at every new / moved platform: radius >= 200 m along the 30 m, bed flat (platform flush with the train floor)',()=>{
  const lay=L('lib/town/trainLayout.ts').trainLayout();
  for(const id of ['north','sands','lily']){const st=by(id);let minR=Infinity,b0=Infinity,b1=-Infinity;
   for(let u=-15;u<=15;u+=2){const i=Math.round(tt.wrapS(st.s+u)/tt.TRACK_DS)%T.n,a=(i-5+T.n)%T.n,c=(i+5)%T.n,ang=Math.acos(Math.max(-1,Math.min(1,T.tx[a]*T.tx[c]+T.tz[a]*T.tz[c])));minR=Math.min(minR,10*tt.TRACK_DS/Math.max(ang,1e-6));const b=tt.bedAt(lay.profile,st.s+u);b0=Math.min(b0,b);b1=Math.max(b1,b);}
   assert(minR>=200,`${id}: radius ${minR.toFixed(0)} m`);assert(b1-b0<.02,`${id}: bed ${b0}..${b1}`);}});
 ok('timetable: 432 s lap, a train every 108 s (round4-Q9: 4 trains), 7 stops, dwells >= 14 s, cruise <= the 5-stop switch-on 14.92 m/s',()=>{
  assert.equal(S.LAP,432);assert.equal(S.HEADWAY,108);assert.equal(S.TRAIN_COUNT,4);assert.equal(S.TRAIN_STOPS.length,7);
  deq(S.TRAIN_STOPS.map(s=>s.station.id),['sands','west','lily','south','summit','cay','north']);
  assert(S.TIMETABLE.dwell>=S.DWELL-1e-6&&S.TIMETABLE.dwell<S.DWELL+3,`dwell ${S.TIMETABLE.dwell}`);assert(S.TIMETABLE.cruise<=14.93&&S.TIMETABLE.cruise>=S.CRUISE,`cruise ${S.TIMETABLE.cruise}`);});
 ok('stops exact: every train stands with its front within 0.2 m of the stop, centred on the platform, at all 7 stops',()=>{const now=1765500000;
  for(let i=0;i<S.TRAIN_COUNT;i++)for(const st of S.TRAIN_STOPS){const t=now+((st.arrive+2-S.trainPhase(i,now))%S.LAP+S.LAP)%S.LAP,a=S.trainAt(i,t),b=S.trainAt(i,t+S.TIMETABLE.dwell-4.5);
   assert.equal(a.at,st.index,`train ${i} at ${st.station.id}`);assert(Math.abs(wrapD(st.s,a.s))<=.2&&Math.abs(wrapD(st.s,b.s))<=.2,`train ${i} ${st.station.id}: ${a.s} vs ${st.s}`);
   assert(Math.abs(wrapD(st.station.s,st.s)-S.TRAIN_LENGTH/2)<=.2,`${st.station.id} centred`);}});
 ok('no bunching: the four trains stay >= 300 m apart all lap; a stopped train never stands on a crossing deck',()=>{let min=Infinity;
  for(let t=0;t<S.LAP;t+=.5){const N=S.TRAIN_COUNT,s=Array.from({length:N},(_,i)=>S.trainAt(i,t).s);for(let i=0;i<N;i++){const d=((s[(i+1)%N]-s[i])%Ln+Ln)%Ln;min=Math.min(min,d,Ln-d);}}
  assert(min>=300,`closest ${min.toFixed(0)} m`);
  for(const st of S.TRAIN_STOPS)for(const c of tt.TRAIN_CROSSINGS){const half=c.width/2+Math.abs(c.skew||0)*3,front=wrapD(c.s,st.s),rear=front-S.TRAIN_LENGTH;
   assert(!(front>-half&&rear<half),`${st.station.id} stop blocks ${c.id} (front ${front.toFixed(1)} m from it)`);}
  const lily=S.TRAIN_STOPS.find(s=>s.station.id==='lily'),x=tt.TRAIN_CROSSINGS.find(c=>c.id==='park-south-east-trail');
  assert(wrapD(lily.s,x.s)-x.width/2>=4,`Lily Pond: a stopped train's front ${wrapD(lily.s,x.s).toFixed(1)} m short of the crossing centre`);});
 ok('spacing round the north shore: Coral Cay -> North -> Kick-about Sands -> West (m)',()=>{const d=(a,b)=>((by(b).s-by(a).s)%Ln+Ln)%Ln;
  const g=[d('cay','north'),d('north','sands'),d('sands','west')];console.log('     gaps',g.map(v=>v.toFixed(0)).join(' / '));assert(g.every(v=>v>=250),'every gap >= 250 m');});
 ok('mixed clients: no station index on the wire (protocol untouched); a switch-off friend at a platform we do not have fails closed (Town.tsx rsOurs)',()=>{
  // Protocol and relay are as the halts found them (946c1f553), but for the grown sea (Dec 26 2026, Cap.Sea): these files, not a word of a station in any
  // changed line. The contents are pinned: whatever changes next is asked here again (a new sum only while the line above it still holds).
  const git=a=>execSync(`git ${a} multiplayer/protocol multiplayer/relay`,{cwd:ROOT,maxBuffer:1<<26}).toString().trim().split('\n'),sum=require('node:crypto').createHash('sha256');
  deq(git('diff --name-only 946c1f553 --'),['protocol/limits.ts','protocol/rooms.ts','protocol/types.ts','protocol/validate.ts','relay/src/roomCore.ts','relay/src/seaHold.ts'].map(f=>'multiplayer/'+f),'protocol / relay: only the grown sea');
  deq(git('diff -U0 946c1f553 --').filter(l=>/^[+-]/.test(l)&&/station|train|rail|rider|platform|\bhalt/i.test(l)),[],'nothing about a station came onto the wire');
  for(const f of git('ls-files --')){sum.update(f+'\n');sum.update(fs.readFileSync(path.join(ROOT,f)));}assert.equal(sum.digest('hex'),'663bf85bba60f7379d5f3a0bb32df7fa5c3bdc125413e48e1ad0e9cbbad30f4a','protocol / relay unchanged');
  assert(/return !L\|\|L\.s2RiderOurs\(p\.x,p\.z\)/.test(src('components/Town.tsx'))&&/k>=TRAIN_COUNT\|\|!rsOurs\(p\)\)return 0/.test(src('components/Town.tsx')),'fail-closed rule wired');
  for(const st of tt.TRAIN_STATIONS){const q=tt.trackAt(st.s);assert(G.S2_STATION_XZ.some(([a,b])=>Math.hypot(a-q.x,b-q.z)<2),`S2_STATION_XZ pins ${st.id} (${q.x.toFixed(1)}, ${q.z.toFixed(1)})`);}
  const ours=G.s2RiderOurs;
  const OFF={north:[15,-206],west:[-305,-30],south:[160,223],summit:[512,202],cay:[588,-72]};// the switch-off platforms (trainTrack STATIONS0)
  const drawn=Object.keys(OFF).filter(k=>ours(...OFF[k]));deq(drawn,['south','summit','cay'],'old North / old West riders are not drawn in our trains');
  for(const id of ['north','sands','lily'])assert(ours(tt.trackAt(by(id).s).x,tt.trackAt(by(id).s).z),`${id} rider drawn`);});
 ok('paved links: ONE per end (shuttle2\'s Sands + Lily links meet the halts\' back edges, one sign each off the platform); North to the Kit Shop street; <= 40 m',()=>{
  const W=L('lib/town/westParkLayout.ts'),links=G.S2_RAIL_LINKS,len=l=>Math.hypot(l[2]-l[0],l[3]-l[1]);
  const back=(id,x,z)=>{const st=by(id),h=tt.trackNearest(x,z,12);return h&&Math.abs(wrapD(st.s,h.s))<15&&Math.abs(h.d-5.45)<.8;};
  /* merge-a: ONE link + ONE sign per end. Sands: stadium-shuttle2's SHUTTLE_LINKS[0] to the halt's back edge. Lily: road end -> pond walk
     by the footpath junction (SHUTTLE_LINKS[1]) -> the footpath -> rail-stops' link off the platform's east end (links[0]) */
  const SLk=SL.SHUTTLE_LINKS,seg=k=>[SLk[k].to[0],SLk[k].to[1],SLk[k].from[0],SLk[k].from[1]];deq(links.length,3,'Lily + the two North rows');
  assert(back('sands',SLk[0].to[0],SLk[0].to[1]),'Sands link meets its platform back edge');{const h=SL.shuttleNearest(SLk[0].from[0],SLk[0].from[1],6),st=SL.SHUTTLE_STOPS.find(s=>s.id==='sands');assert(h&&h.s>=st.s0-3&&h.s<=st.s1,'from the shuttle\'s Sands stop');}
  {const h=SL.shuttleNearest(SLk[1].from[0],SLk[1].from[1],4);assert(h&&h.s>=SL.SHUTTLE.length-6,'south link from the road\'s end (the Lily Pond stop)');assert(W.onWalkPath(SLk[1].to[0],SLk[1].to[1],.5),'south link meets the pond walk / footpath');}
  {/* Z2: the Lily link carries the platform's line on from its EAST END and its end edge lies ON the trail's west edge (one shared edge, no overlap) */const st=by('lily'),h=tt.trackNearest(links[0][0],links[0][1],12);assert(h&&Math.abs(wrapD(st.s,h.s)-15)<.3&&h.d>1.45&&h.d<5.45,'Lily link leaves its platform\'s east end');
   const [a,b]=L('lib/town/stadium2/railStops.ts').s2LinkEnd(links[0]),t=W.PARK_TRAILS.find(k=>k.id==='south-east-beach'),pts=W.trailPoints(t),edge=p=>{let best=1e9;for(let i=1;i<pts.length;i++){const A=pts[i-1],B=pts[i],dx=B[0]-A[0],dz=B[1]-A[1],l2=dx*dx+dz*dz,u=Math.max(0,Math.min(1,((p[0]-A[0])*dx+(p[1]-A[1])*dz)/l2));best=Math.min(best,Math.hypot(p[0]-A[0]-dx*u,p[1]-A[1]-dz*u));}return best;};
   for(const q of [a,b])assert(Math.abs(edge(q)-W.TRAIL_WIDTH/2)<.06,`Lily link's end corner on the trail's edge (${(edge(q)-W.TRAIL_WIDTH/2).toFixed(3)} m)`);
   const ends=[[links[0][0],links[0][1]],a,b];assert(ends.every(q=>edge(q)>=W.TRAIL_WIDTH/2-.06),'the link never reaches into the trail');
   const hd=tt.trackNearest(...b,12)||tt.trackNearest(...a,12);assert(Math.min(tt.trackNearest(...a,12).d,tt.trackNearest(...b,12).d)<2.08,'the link\'s track-side edge on the deck\'s foot line (no sliver)');void hd;}
  /* WEEK-W4: with the service off the Sands sign stands beside the halt path (roadLink.ts RL_HALT_LINE's last leg) */if(!SL.S2_SHUTTLE_ON){const H=L('lib/town/stadium2/roadLink.ts').RL_HALT_LINE,e=H[H.length-1],q=H[H.length-2],[sx,sz]=SLk[0].sign,dx=q[0]-e[0],dz=q[1]-e[1],l=Math.hypot(dx,dz),t=((sx-e[0])*dx+(sz-e[1])*dz)/(l*l),d=Math.abs((sx-e[0])*dz-(sz-e[1])*dx)/l;assert(t>-.1&&t<.6&&d>2.6&&d<4.5,`Sands sign beside the halt path at the platform end (t ${t.toFixed(2)}, d ${d.toFixed(2)})`);}
  else {const [sx,sz]=SLk[0].sign,[x0,z0,x1,z1]=seg(0),dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz),t=((sx-x0)*dx+(sz-z0)*dz)/(l*l),d=Math.abs((sx-x0)*dz-(sz-z0)*dx)/l;assert(t>-.1&&t<.25&&d>2.6&&d<4.5,`Sands sign beside its link at the platform end (t ${t.toFixed(2)}, d ${d.toFixed(2)})`);}
  {const [sx,sz]=SLk[1].sign,[x0,z0,x1,z1]=links[0],dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz),t=((sx-x0)*dx+(sz-z0)*dz)/(l*l),d=Math.abs((sx-x0)*dz-(sz-z0)*dx)/l;assert(t>.2&&t<.6&&d>2.4&&d<4.5,`Lily sign beside the platform's link (t ${t.toFixed(2)}, d ${d.toFixed(2)})`);}
  for(const k of [0,1]){const h=tt.trackNearest(SLk[k].sign[0],SLk[k].sign[1],12);assert(!h||h.d>5.45+.5,`sign ${k} off the platform (v ${h&&h.d.toFixed(2)})`);}
  assert(!tt.TRAIN_STATIONS.some(s=>s.halt&&s.sign),'the halts carry no second sign');
  assert(back('north',links[1][0],links[1][1]),'North link leaves its platform');assert(links[2][3]>=-170.5+3&&Math.abs(links[2][2]-170)<25,'North link reaches the Kit Shop door side');
  const sl=k=>Math.hypot(SLk[k].to[0]-SLk[k].from[0],SLk[k].to[1]-SLk[k].from[1]);assert(sl(0)<=40&&sl(1)<=40&&len(links[0])<=40&&len(links[1])+len(links[2])<=40,'each link <= 40 m');});
 ok('board atlas: 7 name rows + the line board + 5 stamp cells fit the one 1024 canvas; no new texture / material',()=>{const w=src('lib/town/trainWorld.ts');
  assert(/export const ATLAS_ROW=NST>5\?125:176,LINE_ROW0=NST\*ATLAS_ROW\+8/.test(w));assert(7*125+8+128<=1024);assert(!/new T\.CanvasTexture/.test(w.slice(w.indexOf('function buildHalt'),w.indexOf('// rail-stops: the paved links'))),'no texture in the halt');});
 return {tt,S,G,SL,by,P};
}

if(process.env.QUICK==='1'){const {L}=require('./lib/tsLoad.cjs');globalThis.__fiStadium2Land=L('lib/town/stadium2Land.ts');tables(L);console.log(failed?failed+' FAILED':'all passed (quick)');process.exit(failed?1:0);}
const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
/* RC-49b: how far a collider's square reaches into a convex polygon (m; <= 0 = outside): the deepest of its corners + centre */
const depthIn=(p,o)=>{let a=0;for(let i=0;i<p.length;i++){const q=p[i],w=p[(i+1)%p.length];a+=q[0]*w[1]-w[0]*q[1];}const c=a<0?p.slice().reverse():p;let best=-1e9;
 for(const [ax,az] of [[0,0],[-1,-1],[1,-1],[1,1],[-1,1]]){const x=o.x+ax*o.w/2,z=o.z+az*o.d/2;let m=1e9;for(let i=0;i<c.length;i++){const A=c[i],B=c[(i+1)%c.length],l=Math.hypot(B[0]-A[0],B[1]-A[1]);if(l<1e-6)continue;m=Math.min(m,((B[0]-A[0])*(z-A[1])-(B[1]-A[1])*(x-A[0]))/l);}best=Math.max(best,m);}return best;};
(async()=>{const env=await loadIslandWorld(ROOT,{search:'?look=comic&lag_stadium2=1'}),{L,obstacles}=env;const {G,tt,by}=tables(L);
 const HALT_BENCH=[[-97.92,-199.72],[-122.9,116.04]];
 ok('island build: no collider in any paved link; nothing but the platform\'s own kit on the halts\' platforms',()=>{const bad=[];
  for(const [x0,z0,x1,z1,w] of L('lib/town/stadium2/shuttleLine.ts').SHUTTLE_LINKS.map(k=>[k.from[0],k.from[1],k.to[0],k.to[1],k.width])){const dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz);
   for(const o of obstacles){const r=Math.max(o.w,o.d)/2,t=Math.max(0,Math.min(1,((o.x-x0)*dx+(o.z-z0)*dz)/(l*l))),d=Math.hypot(o.x-(x0+dx*t),o.z-(z0+dz*t));if(d<w/2+r-.05&&t>.02&&t<.98)bad.push(`link (${x0},${z0}): (${o.x.toFixed(1)}, ${o.z.toFixed(1)}) ${o.w.toFixed(1)}x${o.d.toFixed(1)}`);}}
  /* RC-49b: the rail links by their real paving (railStops s2LinkQuads: the Lily link's notch round the crossing gate's post), the
     collider's own square against each quad (it may touch the edge: 0.05 m), the platform end (the first 2 %) left out as before */
  const RS=L('lib/town/stadium2/railStops.ts');for(const Lk of G.S2_RAIL_LINKS){const [x0,z0,x1,z1]=Lk,dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz);
   for(const o of obstacles){const t=((o.x-x0)*dx+(o.z-z0)*dz)/(l*l);if(t<.02||t>1.2)continue;if(RS.s2LinkQuads(Lk).some(q=>depthIn(q,o)>.05))bad.push(`link (${x0},${z0}): (${o.x.toFixed(1)}, ${o.z.toFixed(1)}) ${o.w.toFixed(1)}x${o.d.toFixed(1)}`);}}
  for(const id of ['sands','lily']){const st=by(id);for(const o of obstacles){const h=tt.trackNearest(o.x,o.z,8);if(!h||Math.abs(((h.s-st.s)%tt.TRACK.length+tt.TRACK.length*1.5)%tt.TRACK.length-tt.TRACK.length/2)>14||h.side!==st.side)continue;
   if(h.d>1.6&&h.d<5.2&&Math.max(o.w,o.d)>1.25&&!HALT_BENCH.some(b=>Math.hypot(o.x-b[0],o.z-b[1])<.02)/* GROUND-FIX Dec 22 2026: the bench under each halt's shelter is solid now (colliderFixes 'halt benches'), at the back wall */)bad.push(`${id} platform: (${o.x.toFixed(1)}, ${o.z.toFixed(1)}) ${o.w.toFixed(1)}x${o.d.toFixed(1)}`);}}
  assert.deepEqual(bad.slice(0,12),[]);});
 ok('RC-49b: no crossing gate post (9 crossings) and no rail furniture by the halts / shuttle stops stands in a walk path: park trails, the west crossing paths (W4), the north beach paths, the Sands halt path + forecourt, the rail + shuttle links',()=>{
  const TT=L('lib/town/trainTrack.ts'),WL=L('lib/town/westParkLayout.ts'),SH=L('lib/town/shoreline.ts'),RL=L('lib/town/stadium2/roadLink.ts'),RLB=L('lib/town/stadium2/roadLinkBuild.ts'),LB=L('lib/town/stadium2/landscapeBuild.ts'),SLm=L('lib/town/stadium2/shuttleLine.ts'),RS=L('lib/town/stadium2/railStops.ts');
  const S=[],rib=(pts,half,id)=>{for(let i=1;i<pts.length;i++){const q=[];for(const [j,sg] of [[i-1,1],[i,1],[i,-1],[i-1,-1]]){const a=pts[Math.max(0,j-1)],b=pts[Math.min(pts.length-1,j+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,h=typeof half==='function'?half(j):half;q.push([pts[j][0]-dz/l*h*sg,pts[j][1]+dx/l*h*sg]);}S.push({id,p:q});}};
  for(const t of WL.PARK_TRAILS)rib(WL.trailPoints(t),WL.TRAIL_WIDTH/2,'trail:'+t.id);
  for(const p of LB.s2WestPathEdges())for(const k of ['inland','beach']){const g=p[k];for(let i=1;i<g.L.length;i++)S.push({id:'w4:'+p.id+':'+k,p:[g.L[i-1],g.L[i],g.R[i],g.R[i-1]]});}
  for(const b of SH.NORTH_BEACH_PATHS)S.push({id:'north-beach '+b.x,p:[[b.x-b.w/2,b.z-b.d/2],[b.x+b.w/2,b.z-b.d/2],[b.x+b.w/2,b.z+b.d/2],[b.x-b.w/2,b.z+b.d/2]]});
  {const P=RL.RL_HALT_LINE;let T=0;const Sx=[0];for(let i=1;i<P.length;i++){T+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);Sx.push(T);}rib(P,i=>RL.rlHaltHalf(Sx[i],T),'sands-halt-path');}
  if(RLB.rlHaltPad&&RLB.rlHaltPad())S.push({id:'sands-forecourt',p:RLB.rlHaltPad().outer});
  for(const Lk of G.S2_RAIL_LINKS)for(const q of RS.s2LinkQuads(Lk))S.push({id:'link '+Lk[0],p:q});
  for(const k of SLm.SHUTTLE_LINKS){const [x0,z0]=k.from,[x1,z1]=k.to,l=Math.hypot(x1-x0,z1-z0),nx=-(z1-z0)/l*k.width/2,nz=(x1-x0)/l*k.width/2;S.push({id:'shuttle-link',p:[[x0+nx,z0+nz],[x1+nx,z1+nz],[x1-nx,z1-nz],[x0-nx,z0-nz]]});}
  const onPlatform=o=>{const h=TT.trackNearest(o.x,o.z,8);return !!h&&h.d>1.4&&h.d<5.5&&TT.TRAIN_STATIONS.some(st=>Math.abs(((h.s-st.s)%TT.TRACK.length+TT.TRACK.length*1.5)%TT.TRACK.length-TT.TRACK.length/2)<=15.2&&h.side===st.side);};
  const bad=[],seen=new Set(),check=(o,why)=>{if(seen.has(o)||onPlatform(o))return;seen.add(o);for(const s of S){const d=depthIn(s.p,o);if(d>.02){bad.push(`${why} (${o.x.toFixed(1)}, ${o.z.toFixed(1)}) ${o.w.toFixed(2)} m: ${d.toFixed(2)} m into ${s.id}`);break;}}};
  let posts=0;for(const c of TT.TRAIN_CROSSINGS){const a=TT.trackAt(c.s);for(const v of [-3.1,3.1]){const u=v>0?c.width/2+.5+(c.skew||0)*v:-(c.width/2+.5)+(c.skew||0)*v/* 5a (comic): the far post across the path */,x=a.x+a.tz*v+a.tx*u,z=a.z-a.tx*v+a.tz*u,o=obstacles.find(q=>q.train&&Math.abs(q.x-x)<.01&&Math.abs(q.z-z)<.01);if(!o)continue;posts++;
   if(c.id==='beach-kitchen-square'){/* the square is an open 33 m plaza (not a walk line); its post stands where the LIVE one does (owner decision, RC-49b hand-back) */continue;}check(o,c.id+' gate post');}}
  assert(posts>=16,`found ${posts} gate posts (9 crossings x 2 over land)`);
  const spots=[...TT.TRAIN_STATIONS.filter(s=>s.halt).map(s=>TT.trackAt(s.s)),...SLm.SHUTTLE_STOPS.map(s=>SLm.shuttleAt(s.sMid))];
  for(const sp of spots)for(const o of obstacles)if(o.train&&Math.hypot(o.x-sp.x,o.z-sp.z)<25)check(o,'rail furniture');
  assert.deepEqual(bad,[]);});
 ok('cost: each halt <= 600 triangles (platform + shelter + bench + lamp + board posts), links 2 each (RC-49b: + 2 for the Lily link\'s notch)',()=>{const R=L('lib/town/trainWorld.ts').RAIL_STOP_TRIS;console.log('     tris',JSON.stringify(R));
  assert(R.sands>0&&R.sands<=600&&R.lily>0&&R.lily<=600,'<= 600');assert.equal(R.links,G.S2_RAIL_LINKS.reduce((t,Lk)=>t+L('lib/town/stadium2/railStops.ts').s2LinkQuads(Lk).length*2,0));assert(R.links<=G.S2_RAIL_LINKS.length*2+2,'one notch');});
 ok('Z1 night glow (AUDIT-3 minor 8): each halt has two lanterns in STATION_LANTERNS (the lamp post + one under the shelter roof), the shelter one over its platform top and under the roof',()=>{const SL=L('lib/town/trainWorld.ts').STATION_LANTERNS,RS=L('lib/town/stadium2/railStops.ts');
  for(const id of ['sands','lily']){const st=by(id),h=RS.S2_HALTS.find(q=>q.id===id),near=SL.filter(l=>Math.hypot(l.x-h.x,l.z-h.z)<16);
   assert.equal(near.length,2,`${id}: 2 lanterns (${near.length})`);const sh=near.find(l=>Math.abs(l.y-l.floor-RS.HALT_LAMP_Y)<.01);assert(sh,`${id}: the shelter lantern`);
   assert(sh.wx!==undefined&&Math.hypot(sh.wx,sh.wz)>.99,'it has a wall pool direction (the shelter back wall)');assert(near.every(l=>l.floor>.3&&l.floor<1.2),'pools on the platform top');}});
 console.log(failed?failed+' FAILED':'all passed');process.exit(failed?1:0);})().catch(e=>{console.error(e);process.exit(1);});
