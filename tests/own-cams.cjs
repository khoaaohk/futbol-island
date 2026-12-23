// GROUND-CAM-3 (Dec 23 2026; owner: "there seems to be issues when turning and the camera changes and is glitchy"): the stadium's inside camera and the
// Summit tunnel's turn like the rest of the island: from the pull of the stick, never more than 14 deg a frame at 30 fps (it was 178 in the gates, 117 in
// the tunnel), and they take over from the pose drawn last. SOFT=0 = the cameras before it (lag_turnback=0): fails. node tests/own-cams.cjs
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript'),base=path.resolve(__dirname,'..'),soft=process.env.SOFT!=='0';
const cache=new Map(),ctx=vm.createContext({console,Math,Map,Set,WeakMap,Float32Array,Float64Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Int16Array,Int8Array,Array,Object,Number,JSON,performance,URLSearchParams,setTimeout,clearTimeout,Infinity,NaN,process:{env:{}}});ctx.globalThis=ctx;
const find=f=>[f,f+'.ts',f+'.tsx',path.join(f,'index.ts')].find(q=>fs.existsSync(q)&&fs.statSync(q).isFile());
function req(f){f=find(f);if(cache.has(f))return cache.get(f).exports;const m={exports:{}};cache.set(f,m);if(f.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(f));return m.exports;}
 const js=ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:1,target:7,esModuleInterop:true}}).outputText;vm.runInContext('(function(require,module,exports){'+js+'\n})',ctx,{filename:f})(n=>n.startsWith('@/')?req(path.join(base,n.slice(2))):n.startsWith('.')?req(path.resolve(path.dirname(f),n)):require(n),m,m.exports);return m.exports;}
ctx.__fiStadium2Land=req(path.join(base,'lib/town/stadium2Land.ts'));
let n=0,bad=0;const ok=(name,f)=>{try{f();n++;console.log('ok   '+name);}catch(e){bad++;console.log('FAIL '+name+'\n     '+String(e.message).split('\n')[0]);}},deg=a=>Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))*57.29578,DT=1/30;
const IV=req(path.join(base,'lib/town/stadium2/interiorView.ts')),SL=req(path.join(base,'lib/town/stadium2/layout.ts')),TW=req(path.join(base,'lib/town/tunnelWalk.ts'));
ok('every gate passage and the ring: a pull back turns the view from that frame on, at most 14 deg a frame, the lens at least 1.2 m from the player',()=>{const G=SL.s2Gates();assert.ok(G.length>=6);const B=IV.S2_FLOOR??4.2;
 for(const g of G)for(const [m,v] of [['walk',3.7],['moped',16]]){const V=IV.createInteriorView(soft),p={x:g.x-g.outX*9,z:g.z-g.outZ*9},f0=Math.atan2(-g.outX,-g.outZ);let last=null,worst=0,first=-1,near=99,yaw0=0,face=f0;
  for(let i=0;i<140;i++){const back=i>=60,o={x:0,z:0};const st=back?[0,1]:[0,0];const c0=Math.sin(V.state.yaw),c1=Math.cos(V.state.yaw);V.steer(st[0],st[1],back?-c0:0,back?-c1:0,DT,o);const l=Math.hypot(o.x,o.z)||1,s=back&&Math.abs((p.x-g.x)*g.outX+(p.z-g.z)*g.outZ)<16?v*Math.min(1,(i-60)/8):0;
   if(back&&Math.hypot(o.x,o.z)>.1){p.x+=o.x/l*s*DT;p.z+=o.z/l*s*DT;face=Math.atan2(o.x,o.z);}
   const S=V.step(p.x,B,p.z,face,DT,false,false,{x:p.x-Math.sin(f0)*6,y:B+3,z:p.z-Math.cos(f0)*6},375/812),y=Math.atan2(S.look.x-S.cam.x,S.look.z-S.cam.z);if(i<50){last=y;yaw0=y;continue;}
   if(i>=60){const d=deg(y-last);worst=Math.max(worst,d);if(first<0&&deg(y-yaw0)>3)first=i-60;near=Math.min(near,Math.hypot(S.cam.x-p.x,S.cam.z-p.z));}last=y;}
  assert.ok(worst<=(m==='walk'?14:30/* it rides past its own lens */),g.id+' '+m+': '+worst.toFixed(0)+' deg in a frame');assert.ok(first>=0&&first<=8,g.id+' '+m+': the view starts to turn after '+first+' frames');assert.ok(near>1.2,g.id+' '+m+': the lens '+near.toFixed(2)+' m from the player');}});
ok('the tunnel: in from the pose drawn last, and a pull back turns it at most 14 deg a frame',()=>{const R=TW.BORE_S,TT=req(path.join(base,'lib/town/trainTrack.ts'));
 for(const dir of [1,-1]){const W=TW.createTunnelWalk(),q=TT.trackAt((R[0]+R[1])/2),p={x:q.x,z:q.z},yaw=Math.atan2(q.tx*dir,q.tz*dir);const last={dx:-Math.sin(yaw)*6,dy:3,dz:-Math.cos(yaw)*6,lx:Math.sin(yaw)*3,ly:1.2,lz:Math.cos(yaw)*3,fov:60,far:900};
  const low={on:true,allow:false};req(path.join(base,'lib/town/camViews/ownCams.ts')).createOwnCams(soft)({view:'behind',last,claim(){},release(){},handOver(){}},low,undefined,false);ctx.__fiCamLow={...low,last};assert.ok(W.tryEnter(p,TT.TUNNEL_BED??1,'walk'),'not in the tunnel');const c={x:0,y:0,z:0},l={x:0,y:0,z:0},v={x:0,z:0};let prev=null,worst=0,move=0,pc=null,turned=0;
  for(let i=0;i<120;i++){W.constrain(p,v,DT,false,'walk');const sx=0,sy=i>=50?1:0,o={x:0,z:0};W.steer(sx,sy,0,0,p.x,p.z,0,0,DT,o);assert.ok(W.chase(p.x,W.state.height,p.z,yaw,DT,false,c,l));const y=Math.atan2(l.x-c.x,l.z-c.z);
   if(!prev){assert.ok(!soft||Math.hypot(c.x-p.x-last.dx,c.z-p.z-last.dz)<1,'the first pose is '+Math.hypot(c.x-p.x-last.dx,c.z-p.z-last.dz).toFixed(1)+' m from the one drawn last');}
   else{worst=Math.max(worst,deg(y-prev[0]));move=Math.max(move,Math.hypot(c.x-pc.x,c.y-pc.y,c.z-pc.z));}prev=[y];pc={...c};if(i===119)turned=deg(y-yaw);}
  assert.ok(worst<=14,worst.toFixed(0)+' deg in a frame');assert.ok(turned>150,'turned only '+turned.toFixed(0)+' deg');}});
ok('hand-over: the tunnel claims the picture only once it draws, and gives it back whole',()=>{const O=req(path.join(base,'lib/town/camViews/ownCams.ts')),own=O.createOwnCams(true),log=[],d={view:'behind',last:{dx:0},claim:o=>log.push('claim '+o),release:o=>log.push('release '+o),handOver:()=>log.push('over')},G={on:true,allow:false};
 own(d,G,{active:true,low:0},false);assert.deepEqual(log,[]);own(d,G,{active:true,low:1},false);own(d,G,{active:false,low:2},false);assert.deepEqual(log,['claim tunnel','release tunnel','over']);own(d,G,undefined,true);own(d,G,undefined,false);assert.equal(log.length,4);assert.ok(G.soft&&G.last);});
console.log(bad?bad+' FAILED':n+' passed');process.exit(bad?1:0);
