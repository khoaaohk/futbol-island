// Three simulated players on the surf ride (node scripts/surf/players.cjs [rides]): does nothing, a clumsy 7-year-old, a good one.
const {load}=require('./bundle.cjs');
const {createRideSim,STEP}=load('lib/surf/rideSim.ts');
const rng=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const PLAYERS={
 nothing:()=>()=>({x:0,y:0,hold:false}),
 clumsy:r=>{let sx=0,sy=0,tx=0,ty=0,next=0,hold=false,holdUntil=-1,pressAt=null,letAt=null,wave=-1,time=0,seen=[];const o={x:0,y:0,hold:false};
  return S=>{time+=STEP;
   if(S.waveNo!==wave){wave=S.waveNo;pressAt=r()*2.6;letAt=(r()-.5)*2+(r()-.5)*1.2;}
   if(S.phase==='sit'||S.phase==='paddle'||S.phase==='lift'){tx=ty=0;hold=S.phase==='lift'?-S.eta<Math.max(.1,letAt):S.eta<3.2-pressAt*.8&&S.eta>-letAt;next=time+1;}
   else if(S.phase==='ride'){// thumbs that wander, hold a direction too long and press the button because it is there
    if(time>next){next=time+.5+r()*1.4;const k=r();if(k<.25){tx=ty=0;}else{const a=r()*Math.PI*2,m=.4+r()*.6;tx=Math.cos(a)*m;ty=Math.sin(a)*m;}if(r()<.22)holdUntil=time+.4+r()*5;}
    hold=time<holdUntil;}
   else hold=false;
   const f=1-Math.exp(-STEP/.22);sx+=(tx-sx)*f;sy+=(ty-sy)*f;seen.push(hold);const late=seen.length>36?seen.shift():false;
   o.x=sx;o.y=sy;o.hold=S.phase==='ride'?late:hold;return o;};},
 good:r=>{let sy=0,mode='pump',flip=1,t=0,hold=false,aim=0,wave=-1,err=0;const o={x:0,y:0,hold:false};
  return S=>{if(S.waveNo!==wave){wave=S.waveNo;err=(r()-.5)*.35;}
   if(S.phase!=='ride'){mode='pump';t=0;hold=!S.letGo&&S.eta<2.6&&S.eta>err&&S.phase!=='back';if(S.phase==='lift')hold=-S.eta<-err;o.hold=hold;o.y=0;return o;}
   t+=STEP;
   if(mode==='pump'){if(S.s<.3)flip=1;if(S.s>.8)flip=-1;aim=flip*.85;hold=false;if(t>4+r()*3){mode='stall';t=0;}}
   else if(mode==='stall'){aim=(.48-S.s)*2;hold=true;if(S.tubeTime>4.2+r()*.01||S.foamNear>.35||t>10){mode='out';t=0;}}
   else{aim=(.5-S.s)*1.5;hold=false;if(!S.inTunnel&&t>1){mode='pump';t=0;}}
   sy+=(aim-sy)*(1-Math.exp(-STEP/.09));o.y=sy;o.hold=hold;return o;};},
};
function run(name,want,seed=7){const r=rng(seed),out={player:name,rides:0,waves:0,first:[],len:[],tunnel:0,tube:[],falls:{lip:0,foam:0},kickout:0,grades:{perfect:0,good:0,wobbly:0},snaps:0,cuts:0,back:[]};
 while(out.rides<want){const E=[];const sim=createRideSim({onEvent:e=>E.push(e)}),S=sim.state,p=PLAYERS[name](r);let start=0,tunnel=false,best=0,stood=false,fell=0;
  for(let k=0;k<180/STEP&&out.rides<want;k++){const was=S.phase;sim.step(p(S));
   if(S.phase==='popup'&&was!=='popup'){start=S.time;tunnel=false;best=0;out.grades[S.grade]++;if(!stood){stood=true;out.first.push(S.time);}}
   if(S.inTunnel){tunnel=true;best=Math.max(best,S.tubeTime);}
   if((was==='ride')&&S.phase!=='ride'){out.rides++;out.len.push(S.time-start);if(tunnel){out.tunnel++;out.tube.push(best);}if(S.phase==='fall'){out.falls[S.cause]++;fell=S.time;}else out.kickout++;}
   if(was==='back'&&S.phase==='sit')out.back.push(S.time-fell);
  }out.waves+=S.waveNo;out.snaps+=S.snaps;out.cuts+=S.cuts;}
 const q=(a,p)=>a.length?+[...a].sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(p*a.length))].toFixed(1):null;
 return{player:name,rides:out.rides,firstStand:{median:q(out.first,.5),worst:q(out.first,1)},grades:out.grades,seconds:{p10:q(out.len,.1),median:q(out.len,.5),p90:q(out.len,.9)},fellBefore5s:out.len.filter(v=>v<5).length,reachedTunnel:out.tunnel,tunnelSeconds:{median:q(out.tube,.5),best:q(out.tube,1)},falls:out.falls,overTheBack:out.kickout,snaps:out.snaps,cutbacks:out.cuts,backOutside:q(out.back,1)};}
module.exports={PLAYERS,run,rng};
if(require.main===module)for(const n of Object.keys(PLAYERS))console.log(JSON.stringify(run(n,+(process.argv[2]||200))));
