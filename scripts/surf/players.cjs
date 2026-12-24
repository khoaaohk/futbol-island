// Three simulated players on the surf ride (node scripts/surf/players.cjs [rides]): does nothing, a clumsy 7-year-old, a good one.
const {load}=require('./bundle.cjs');
const {createRideSim,STEP}=load('lib/surf/rideSim.ts');
const rng=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const PLAYERS={
 nothing:()=>()=>({x:0,y:0,hold:false}),
 clumsy:r=>{let sx=0,sy=0,tx=0,ty=0,next=0,hold=false,holdUntil=-1,pressAt=null,letAt=null,wave=-1,time=0,seen=[];const o={x:0,y:0,hold:false,touch:false};
  return S=>{time+=STEP;
   if(S.waveNo!==wave){wave=S.waveNo;pressAt=r()*2.6;letAt=(r()-.5)*2+(r()-.5)*1.2;}
   if(S.phase==='sit'||S.phase==='paddle'||S.phase==='lift'){tx=ty=0;hold=S.phase==='lift'?-S.eta<Math.max(.1,letAt):S.eta<3.2-pressAt*.8&&S.eta>-letAt;next=time+1;}
   else if(S.phase==='ride'||S.phase==='air'){// thumbs that wander, hold a direction too long and press the button because it is there
    if(time>next){next=time+.5+r()*1.4;const k=r();if(k<.25){tx=ty=0;}else{const a=r()*Math.PI*2,m=.4+r()*.6;tx=Math.cos(a)*m;ty=Math.sin(a)*m;}if(r()<.22)holdUntil=time+.4+r()*5;}
    hold=time<holdUntil;}
   else hold=false;
   const f=1-Math.exp(-STEP/.22);sx+=(tx-sx)*f;sy+=(ty-sy)*f;seen.push(hold);const late=seen.length>36?seen.shift():false;
   o.touch=time<next&&tx*tx+ty*ty>0;o.x=sx;o.y=sy;o.hold=S.phase==='ride'||S.phase==='air'?late:hold;return o;};},
 // The coordinator's test: a thumb that only slides up and down, 150 px each way, one round every 2.6 s; the middle of the stick follows it as on the screen.
 wiggle:r=>{let o0=0,ph=r()*6.3,t=0;const o={x:0,y:0,hold:false,touch:false};return S=>{t+=STEP;if(S.phase!=='ride'&&S.phase!=='air'){o.y=0;o.touch=false;o0=0;o.hold=S.phase==='lift'?S.eta>-.5:!S.letGo&&S.eta<4.4&&S.eta>-.5&&S.phase!=='popup'&&S.phase!=='back';was='';return o;}
  const p=Math.sin(t*2.4+ph)*150;if(S.phase!==was){if(was==='air'||S.phase==='air'||!was)o0=p;was=S.phase;}if(p-o0>78)o0=p-78;if(o0-p>78)o0=p+78;o.y=Math.max(-1,Math.min(1,(p-o0)/58));o.hold=false;o.touch=true;return o;};var was;},
 // Pumps for speed, turns off the top (thumb down in time) or flies (thumb stays up, down before the water), slows into the tunnel, waits for the raised arm to pass. Human: 0.09 s of thumb, timing off by up to 0.2 s.
 good:r=>{let sy=0,mode='pump',flip=1,t=0,hold=false,aim=0,wave=-1,err=0,fly=false,wait=0,deep=3,plan=6,press=0,top=.8,greed=.4,slid=0,was='',move='',begin=0;const done=new Set(),o={x:0,y:0,hold:false};
  return S=>{const B=S.ball;if(S.waveNo!==wave){wave=S.waveNo;err=(r()-.5)*.35;plan=5+r()*4;}
   if(S.phase==='air'){const T=S.airTime,at=S.pt;if(was!=='air'){was='air';// what is new on this ride, and fits the time (now and then a bit greedy)
      const can=T*(.92+.22*r()),menu=[['r',.45],['rr',.75],['u',.85],['d',.75],['g',.6],['ud',.95],['rrr',1.05],['lg',.8],['ur',1.1]].filter(m=>m[1]<can),fresh=menu.filter(m=>!done.has(m[0])),from=fresh.length?fresh:menu;move=from.length?from[Math.floor(r()*from.length)][0]:'';done.add(move);begin=.1+r()*.1;}
     let x=0,y=0,g=false;const n=Math.floor((at-begin)/.2),c=at>begin?move[n]:'',on=(at-begin)%.2<.11;if(on&&c==='r')x=1;if(on&&c==='l')x=-1;if(on&&c==='u')y=1;if(on&&c==='d')y=-1;if(move.includes('g')&&at>begin+.2*move.indexOf('g')&&at<T-.18-err*.5)g=true;
     o.x=x;o.y=y;o.hold=g;sy=0;if(mode!=='stall')mode='pump';flip=-1;return o;}
   o.x=0;was=S.phase;if(S.phase==='sit')done.clear();
   if(S.phase!=='ride'){mode='pump';t=0;hold=!S.letGo&&S.eta<2.6&&S.eta>err&&S.phase!=='back';if(S.phase==='lift')hold=-S.eta<-err;o.hold=hold;o.y=0;return o;}
   t+=STEP;
   if(mode==='pump'){hold=false;if(S.s<.24&&flip<0){flip=1;fly=S.D>.4&&S.v>S.spec.peelSpeed*1.05&&r()<.85;wait=.35+r()*.42;top=S.airs&&!fly&&r()<.7?1.1:.74+r()*.12;}
    const run=S.rush<.97||t<3.5;/* the wave opens, or the ride is young: run ahead with a flat line, then up and off the top */if(S.danger>.15+.3*greed){aim=-1;sy+=(aim-sy)*(1-Math.exp(-STEP/.09));o.y=sy;o.hold=false;flip=-1;return o;}if(fly&&S.s>.8&&S.D<.3)fly=false;/* the lip stays under the board until it has slid long enough */if(!fly&&flip>0&&S.slide>.05||slid>0&&S.s>.8){slid+=STEP;if(slid<1.1){sy+=(.8-sy)*(1-Math.exp(-STEP/.09));o.y=sy;o.hold=false;return o;}slid=0;flip=-1;}else slid=0;if(flip>0&&S.s>(fly?.99:top))flip=-1;aim=flip*(fly&&flip>0?1:.9);if(run&&!fly)aim=flip>0?.4:-.75;
    if(S.closing<1.2&&S.closing>-2.5&&!fly)aim=flip>0?.5:-.8;// a closing stretch: long and low, for speed
    if(B&&(B.place==='toYou'||B.place==='yours'))aim=(.45-S.s)*2;
    if(t>plan&&!(B&&(B.place==='toYou'||B.place==='yours'))&&!(S.closing<2)){mode='stall';t=0;deep=2.2+r()*2.8;greed=.3+r()*.75;}}
   else if(mode==='stall'){aim=(.48-S.s)*2;hold=true;if(S.tubeTime>deep||S.foamNear>greed||t>9){mode='out';t=0;}}
   else{aim=(.5-S.s)*1.5;hold=false;if(!S.inTunnel&&t>1){mode='pump';flip=-1;t=0;plan=6+r()*5;}}
   if(B&&B.place==='yours'&&!S.inTunnel){hold=B.ring>.8+err*.6&&(press=(press+1)%30)<15&&B.open>0;}
   sy+=(aim-sy)*(1-Math.exp(-STEP/.09));o.y=sy;o.hold=hold;return o;};},
};
function run(name,want,seed=7){const r=rng(seed),out={player:name,rides:0,waves:0,first:[],len:[],tunnel:0,tube:[],falls:{lip:0,foam:0,air:0},score:[],turns:0,airs:0,landed:0,tricks:0,kinds:[],slides:0,firstAir:[],standToAir:[],gaps:[],same:0,travel:[],noAir:0,air:[],made:0,oneTwo:0,passes:0,early:0,kinds0:{},levels:[0,0,0,0],kickout:0,grades:{perfect:0,good:0,wobbly:0},snaps:0,cuts:0,back:[],mix:[],slideS:0,giantAt:[],giantFalls:0,giants:0,danger:0};
 while(out.rides<want){const E=[];const sim=createRideSim({seed:Math.floor(r()*1e6),onEvent:e=>E.push(e)}),S=Object.assign(sim.state,{ball:sim.mates.ball}),p=PLAYERS[name](r);sim.seed=0;let big=0,start=0,tunnel=false,best=0,rideNo=0,giant=0,mix=1,stood=false,fell=0,flew=0,kinds=0,tr=0,named=0,no=0,air1=0,lo=9,hi=-9;
  for(let k=0;k<240/STEP&&out.rides<want;k++){const was=S.phase;sim.step(p(S));
   if(S.phase==='popup'&&was!=='popup'){start=S.time;named=S.time+.6;air1=0;lo=9;hi=-9;tunnel=false;best=0;out.grades[S.grade]++;if(!stood){stood=true;out.first.push(S.time);}}
   if(S.phase==='air'&&was!=='air'){if(!flew)flew=S.time;if(!air1){air1=1;out.standToAir.push(S.time-start);}out.air.push(S.airTime);}if(S.phase==='ride'||S.phase==='air'){kinds=S.air.kinds;tr=S.air.tricks;mix=S.mix;}
   if(S.phase==='ride'||S.phase==='air'){lo=Math.min(lo,S.D);hi=Math.max(hi,S.D);if(S.gained.no!==no){no=S.gained.no;if(S.gained.points>=20){out.gaps.push(S.time-named);named=S.time;}}if(S.inTunnel)named=S.time;if(S.phase==='air'&&S.air.name&&S.air.no!==big){big=S.air.no;out.gaps.push(S.time-named);named=S.time;}}
   if(S.inTunnel){tunnel=true;best=Math.max(best,S.tubeTime);}
   if(was==='popup'&&S.phase==='ride'){out.levels[S.level]++;out.kinds0[S.kind]=(out.kinds0[S.kind]||0)+1;}
   if((was==='ride'||was==='air')&&S.phase!=='ride'&&S.phase!=='air'){out.score.push(S.score);out.kinds.push(kinds);out.mix.push(mix);out.tricks+=tr;kinds=tr=0;out.travel.push(hi-lo);if(!air1)out.standToAir.push(99);out.rides++;rideNo++;if(S.kind==='giant'){out.giants++;if(S.phase==='fall')out.giantFalls++;if(!giant){giant=rideNo;out.giantAt.push(giant);}}out.len.push(S.time-start);if(tunnel){out.tunnel++;out.tube.push(best);}if(S.phase==='fall'){out.falls[S.cause]++;fell=S.time;}else out.kickout++;}
   if(was==='back'&&S.phase==='sit')out.back.push(S.time-fell);
  }if(flew)out.firstAir.push(flew);else out.noAir++;out.waves+=S.waveNo;out.slides+=S.slides;out.turns+=S.turns;out.airs+=S.airs;out.landed+=S.landed;out.made+=S.made;for(const e of E){if(e==='danger')out.danger++;if(e==='oneTwo')out.oneTwo++;if(e==='give')out.passes++;if(e==='giveEarly')out.early++;}out.snaps+=S.snaps;out.cuts+=S.cuts;}
 const q=(a,p)=>a.length?+[...a].sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(p*a.length))].toFixed(1):null;
 return{player:name,rides:out.rides,firstStand:{median:q(out.first,.5),worst:q(out.first,1)},grades:out.grades,seconds:{p10:q(out.len,.1),median:q(out.len,.5),p90:q(out.len,.9)},fellBefore5s:out.len.filter(v=>v<5).length,reachedTunnel:out.tunnel,tunnelSeconds:{median:q(out.tube,.5),best:q(out.tube,1)},score:{p10:q(out.score,.1),median:q(out.score,.5),p90:q(out.score,.9)},perRide:Object.fromEntries(['turns','airs','landed','tricks','slides','made','passes','early','oneTwo'].map(k=>[k,+(out[k]/out.rides).toFixed(2)])),firstJump:{median:q(out.firstAir,.5),p90:q(out.firstAir,.9),within90:out.firstAir.filter(v=>v<90).length+' of '+(out.firstAir.length+out.noAir)},standToJump:{median:q(out.standToAir,.5),p90:q(out.standToAir,.9),worst:q(out.standToAir,1)},betweenNamed:{median:q(out.gaps,.5),p95:q(out.gaps,.95),worst:q(out.gaps,1)},travelH:q(out.travel,.5),airSeconds:{p10:q(out.air,.1),median:q(out.air,.5),longest:q(out.air,1)},differentTricks:{median:q(out.kinds,.5),p90:q(out.kinds,.9)},mix:{p10:q(out.mix,.1),median:q(out.mix,.5),p90:q(out.mix,.9)},giant:{firstOnRide:q(out.giantAt,.5),latest:q(out.giantAt,1),rides:out.giants,falls:out.giantFalls,warnings:out.danger},levels:out.levels,kinds:out.kinds0,falls:out.falls,overTheBack:out.kickout,snaps:out.snaps,cutbacks:out.cuts,backOutside:q(out.back,1)};}
module.exports={PLAYERS,run,rng};
if(require.main===module)for(const n of Object.keys(PLAYERS)){const q=run(n,+(process.argv[2]||200));for(const k in q)if(Array.isArray(q[k])||typeof q[k]!=='number')q[k]=q[k];console.log(JSON.stringify(q));}
