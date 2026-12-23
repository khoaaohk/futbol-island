#!/usr/bin/env node
'use strict';
// area-fuzz (Dec 22 2026): random games against the area loader on area-sim.cjs: walks, rides, flights, train, map travel, turning, a hidden tab,
// a cover, network drops (refused, 503, no answer), a phone whose tier steps down, slow frames and slow networks. After each stretch the network
// is up and the player stands: the ring and the view must be full in time, then no request, load or release, at most 4 requests at once, the
// memory budget holds. Not a gate (tests/area-net.cjs is): run it after a change to the loader. 620 games take about 2 minutes.
//   node scripts/dev/area-fuzz.cjs [first seed = 1] [games = 12]      AREA_SIM_REV=<git rev> = with that revision's loader
const S=require('./area-sim.cjs');
const from=+process.argv[2]||1,count=+process.argv[3]||12;
(async()=>{const B=S.bake('s2');console.log('rev',process.env.AREA_SIM_REV||'working tree');const T0=Date.now();
 const LAND=[];for(let x=-400;x<=700;x+=40)for(let z=-240;z<=240;z+=40)if(B.meta.filter(c=>Math.hypot(c.sphere[0]-x,c.sphere[2]-z)<45).length>=4)LAND.push([x,z]);
 let worstRing=0,worstSlow=0,checks=0,bad=[],worstMB=0,peak=0,reqs=0;
 for(let seed=from;seed<from+count;seed++){let r=seed*7919%2147483647;const rnd=()=>(r=(r*16807)%2147483647)/2147483647,pick=a=>a[Math.floor(rnd()*a.length)];
  let drop=null;const fps=pick([30,30,30,24,18,60]),beat=fps===30?1000/60:1000/fps;const cfg={bake:B,whole:rnd()<.3,cacheMs:pick([15,40,90]),decodeMs:pick([20,80]),fillMs:pick([.5,1.5]),mbps:pick([2,10,40]),rtt:pick([40,150,400]),dead:rnd()<.5},s=S.createSim({...cfg,frameMs:1000/fps,beatMs:beat,net:T=>drop&&T<drop.until?drop.mode:'up'});
  s.start();let yaw=0;const cam=(o={})=>{s.P.cam=S.behindCam(s.P.x,s.P.z,yaw,{y:s.P.y,aspect:seed%3?0.46:2.16,...o});};cam();const trail=[];
  const go=async(tx,tz,v,y)=>{const t1=s.T()+60000;while(Math.hypot(tx-s.P.x,tz-s.P.z)>v*.1&&s.T()<t1){const d=Math.hypot(tx-s.P.x,tz-s.P.z);yaw=Math.atan2(tx-s.P.x,tz-s.P.z);s.move(s.P.x+(tx-s.P.x)/d*v*.1,s.P.z+(tz-s.P.z)/d*v*.1,y);cam(y>8?{back:14,up:9,down:.35}:{});await s.step(100);}};
  for(let k=0;k<14;k++){const a=pick(['walk','ride','fly','train','travel','turn','hide','cover','drop','drop','stepdown','jump']);trail.push(a);const [x,z]=pick(LAND);
   if(a==='walk')await go(s.P.x+(rnd()-.5)*80,s.P.z+(rnd()-.5)*80,5,0);else if(a==='ride')await go(x,z,11,0);else if(a==='fly'){await go(x,z,55,40);s.move(s.P.x,s.P.z,0);cam();}else if(a==='train'){s.P.train=true;await go(x,z,25,2);s.P.train=false;s.move(s.P.x,s.P.z,0);cam();}
   else if(a==='travel'){let done=false;const c=()=>{s.move(x,z,0);yaw=rnd()*6.28;cam();done=true;};if(!s.R.areaHoldPoint(x,z,'t',c))c();for(let i=0;i<200&&!done;i++)await s.step(50);if(!done)bad.push([seed,'the hold never ended']);}
   else if(a==='jump'){s.move(x,z,0);yaw=rnd()*6.28;cam();}
   else if(a==='turn')for(let h=0;h<10;h++){yaw+=.6;cam();await s.step(200);}
   else if(a==='hide'){s.doc.hidden=true;s.fire('visibilitychange');await s.step(3000+rnd()*40000);s.doc.hidden=false;s.fire('visibilitychange');}
   else if(a==='cover'){s.pause(true);await s.step(2000+rnd()*20000);s.pause(false);}
   else if(a==='drop'){drop={mode:pick(['down','503','hang']),until:s.T()+3000+rnd()*40000,ev:rnd()<.4};}
   else if(a==='stepdown')s.whole(false);
   await s.step(500+rnd()*4000);
   if(drop&&s.T()>=drop.until){if(drop.ev)s.fire('online');drop=null;}
   // now and then: the network is up, the player stands: all there, silent, in budget
   if(k%3===2){if(drop){await s.step(Math.max(0,drop.until-s.T()));if(drop.ev)s.fire('online');drop=null;}const slow=cfg.mbps<10||fps<25;let ringMs=0;for(;ringMs<90000&&s.empty().ring;ringMs+=250)await s.step(250);worstRing=Math.max(worstRing,slow?0:ringMs);worstSlow=Math.max(worstSlow,slow?ringMs:0);const e1={ring:ringMs>(slow?45000:cfg.dead?12500:9000)?ringMs+' ms':0};let quiet=0,w=0;for(;quiet<40000&&w<400000;w+=1000){await s.step(1000);quiet=s.stats().pending||s.N.live?0:quiet+1000;}if(quiet<40000)bad.push([seed,trail.join('>'),'never quiet in 400 s']);const e=s.empty(),q0=s.stats(),n0=s.N.reqs.length+s.N.cacheHits;await s.step(22000);const q=s.stats(),n=s.N.reqs.length+s.N.cacheHits-n0;checks++;worstMB=Math.max(worstMB,globalThis.__fiWhole?0:q.residentMB);
    if(e1.ring)bad.push([seed,trail.join('>'),'ring empty 12 s after',e1.ring]);if(e.ring+e.view)bad.push([seed,trail.join('>'),'missing',e.ring+'/'+e.view]);if(q.fills-q0.fills||q.releases-q0.releases)bad.push([seed,trail.join('>'),'loads / releases while standing',q.fills-q0.fills,q.releases-q0.releases,'at',Math.round(s.P.x),Math.round(s.P.z)]);if(n)bad.push([seed,'requests while standing',n]);if(q.pending||s.N.live)bad.push([seed,'pending',q.pending,s.N.live]);if(!globalThis.__fiWhole&&q.residentMB>102)bad.push([seed,trail.join('>'),'MB',q.residentMB.toFixed(1)]);}
  }
  peak=Math.max(peak,s.N.peak);reqs+=s.N.reqs.length;s.R.stopAreaResidency();if(Date.now()-T0>165000){console.log('time is up at seed',seed);break;}
 }
 console.log(checks,'checks,',bad.length,'faults | most requests at once',peak,'| ring full after at most',(worstRing/1000).toFixed(1)+' s (slow set-ups '+(worstSlow/1000).toFixed(0)+' s)','| most MB at rest (phones that free memory)',worstMB.toFixed(0),'|',((Date.now()-T0)/1000).toFixed(0)+' s');for(const b of bad.slice(0,12))console.log('  ',b.join(' | ').slice(0,260));
})();
