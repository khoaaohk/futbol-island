// How a live match plays for a child, without a browser: the match engine (matchSim.ts) and the page's own hands (easyPlay.ts), or the buttons of
// the game before it, with a scripted child who sees everything a moment late and steers unsteadily.
//   node scripts/easy-match-sim.cjs 7v7,futsal,9v9,11v11,beach clumsy,decent now,easy 3 4     (3 matches x 4 minutes a cell, one JSON line each)
// `easy` = the game as it is (`easy+up` = on an upright phone, its view in the loop: opt.onView gets the lens), `now` = ?match_easy=0. ballPct = share of the live time on the ball, passOk = passes that reach a team-mate (%),
// longShare = passes that became a long ball by accident (%), fedOk = passes to me that I got (%), gf / ga = goals a minute for / against,
// longestGap = the longest time without the ball (s). Balance knobs: EASY_DEFENCE / EASY_GUARD (humanDefence.ts); run(…,{tune:sim=>…}).
const WT=process.env.WT||require('path').join(__dirname,'..')+'/';
const fs=require('fs'),vm=require('vm'),path=require('path'),ts=require(WT+'node_modules/typescript');
const cache=new Map();function load(file){file=path.resolve(WT,file);if(cache.has(file))return cache.get(file);const m={exports:{}};cache.set(file,m.exports);
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,Math,Number,Set,Map,Infinity,NaN,console,Float64Array,Int32Array,performance,require:id=>{if(!id.startsWith('.'))return require(WT+'node_modules/'+id);let f=path.resolve(path.dirname(file),id);for(const e of ['.ts','.tsx','/index.ts'])if(fs.existsSync(f+e)){f+=e;break;}return load(f);}});
 return m.exports;}
const {MatchSim}=load('lib/town/match/matchSim.ts'),{settlePace}=load('lib/town/match/matchMotion.ts'),C=load('lib/town/liveControls.ts'),H=load('lib/town/match/humanInputs.ts'),{LIVE_VENUES}=load('lib/town/venues.ts'),{pickSlot}=load('lib/town/liveJoin.ts');EP=load('lib/town/match/easyPlay.ts'),UPV=load('lib/town/liveJoinUp.ts'),VN=load('lib/town/venues.ts');
const DT=1/30,speed=f=>f==='futsal'||f==='beach'?.48:.32;
const SK={clumsy:{react:.52,reactJ:.26,aim:.75,tap:[.13,.36],idleP:.05,passP:.3,shootP:.45,tackleP:.45,call:.012,go:.035,think:.9,gap:.9,raw:.86,hold:false,sw:.35},
          decent:{react:.26,reactJ:.09,aim:.26,tap:[.07,.14],idleP:0,passP:.5,shootP:.85,tackleP:.85,call:.03,go:.08,think:.45,gap:.5,raw:.97,hold:true,sw:.8}};
// screen axes of the Broadcast camera on the ground (it looks along -(16,23,33))
const RX=[33/36.67,-16/36.67],UP=[-16/36.67,-33/36.67],SINP=.531,COSP=.847;
function run(fmt,skill,variant,seed,mins,opt={}){
 const K=SK[skill],SP=speed(fmt),v=LIVE_VENUES.find(q=>q.id===fmt),W=v.width/250,L=v.length/380,yaw=v.yaw??0,cy=Math.cos(yaw),sy=Math.sin(yaw);
 const sim=new MatchSim(270+seed*41,fmt);sim.windupScale=SP;sim.receiveSettle=settlePace(v.width,SP);
 let r=seed*7919+1;const rnd=()=>{r=(r*1103515245+12345)>>>0;return r/4294967296;};
 for(let i=0;i<30*(3+(seed%9)*4);i++)sim.step(DT*SP);// the match is already going when a child walks on
 let me=pickSlot(Object.values(sim.players),'gold',250,205,new Set(),new Set([sim.ball.owner]));if(opt.gk)me='gk';sim.setElevenMode?.('kid');const easy=variant.includes('easy');if(easy)sim.setEasy(true);if(opt.tune)opt.tune(sim);sim.lockHuman(me);
 const wd=(x1,y1,x2,y2)=>Math.hypot((x1-x2)*W,(y1-y2)*L);
 const world=(dx,dy)=>[dx*W*cy+dy*L*sy,-dx*W*sy+dy*L*cy];// sim direction -> world metres (x,z)
 const toSim=(wx,wz)=>{const a=(wx*cy-wz*sy)/W,b=(wx*sy+wz*cy)/L,l=Math.hypot(a,b)||1;return [a/l,b/l];};
 const S={touchT:null,on:0,live:0,pass:0,passOk:0,passLost:0,passOut:0,long:0,longOk:0,fed:0,fedOk:0,shots:0,goals:0,saved:0,aimC:0,shotTap:0,shotTapG:0,shotMid:0,shotMidG:0,shotCor:0,shotCorG:0,tack:0,tackWon:0,wonBack:0,gaps:[],far:0,lost:0,gf:0,ga:0,touches:0,switches:0,offs:0,fedLift:0,fedLiftOk:0,passLift:0,passLiftOk:0,auto:0,autoG:0};
 // hooks
 let pend=null,fedP=null,t=0,lastFed=-9;const wrap=(n,fn)=>{const o=sim[n];sim[n]=function(...a){fn(...a);return o.apply(this,a);};};
 wrap('humanPass',own=>{if(own===me){S.pass++;pend={t,long:false};}});wrap('humanLongBall',own=>{if(own===me){S.long++;pend={t,long:true};}});
 wrap('doPass',(own,to)=>{if(easy&&sim.players[own].team==='gold'&&!sim.isHuman(own)&&!sim.players[to].isGK&&t-lastFed>.9&&!sim.deciding){lastFed=t;S.fed++;fedP={t,to};}});
 wrap('launch',(own,tx,ty,sp,h,to)=>{if(easy&&to&&sim.players[own].team==='gold'&&!sim.isHuman(own)&&!sim.players[to].isGK&&!fedP){S.fed++;fedP={t,to};}});
 wrap('doPass',(own,to)=>{if(!easy&&own!==me&&!sim.isHuman(own)&&to===me&&t-lastFed>.9){lastFed=t;S.fed++;fedP={t};}});
 let shotP=null,autoP=null;wrap('doShot',(own)=>{if(own===me&&sim.releasing){S.auto++;autoP={t,g:sim.score.gold};}});wrap('doUserShot',(own,h)=>{if(own===me){S.shots++;const k=!Number.isFinite(h.aimX)?'Tap':h.aimX===0?'Mid':'Cor';S['shot'+k]++;shotP={t,k,g:sim.score.gold};}});
 const buf=[];let idle=0,err=0,errT=0,f={mx:0,my:0},aDown=-1,aUp=-1,aMode='',bDown=-1,bUp=-1,bMode='',next=0,gotAt=0,wasMine=false,rangeL=false,rangeT=0,nearL=false,chase=false,edge=false,lastTouch=0,prevOwn=null,ownPrevMe=false,gs0={...sim.score},prevA='',curA='',chA=0;
 const modeOut={a:'',b:'',c:''};let pressAt=-9,tackleT=-9,stick=[0,0,0];
 const play=easy?EP.createEasyPlay():null;play?.joined(.001);const T={now:0,me:'',view:null,inRange:false,near:false,stick:0,side:0,simX:135,keeperX:NaN,ring:null,sx:W,sy:L,shots:0,shared:!!opt.shared,replay:false,free:id=>free(id),may:()=>!opt.gate||opt.gate(t)};
 const free=id=>{const z=sim.players[id];return !!z&&z.team==='gold'&&!z.isGK&&!sim.isHuman(id);};
 const goTo=id=>{if(!sim.switchHuman(me,id))return false;me=id;S.switches++;play.moved(t);if(opt.gated)opt.gated(t);return true;};
 // the upright view, stepped as the page does it (liveJoinRuntime.ts upStep)
 const up=variant.includes('up')?UPV.createUpView():null,ui=UPV.createUpInput(),lens={ex:0,ey:0,ez:0,lx:0,ly:0,lz:0},W0=(x,y)=>opt.blue?[2*v.x-VN.liveWorldX(v,x,y),2*v.z-VN.liveWorldZ(v,x,y)]:[VN.liveWorldX(v,x,y),VN.liveWorldZ(v,x,y)];
 if(up){Object.assign(ui,{cx:v.x,cz:v.z,hw:v.width/2,hl:v.length/2,ground:v.elevation??0,ax:-Math.sin(yaw),az:-Math.cos(yaw),goalW:v.goalWidth,goalH:v.goalHeight,format:fmt,range:C.shotRangeU(fmt)/380*v.length},opt.screen);const tall=UPV.upright(ui.w/ui.h);if(!tall)ui.near=opt.screen.near??43.6;if(opt.blue){ui.ax*=-1;ui.az*=-1;}UPV.aimView(ui,tall);T.seen=id=>!tall||up.sees(...W0(sim.players[id].x,sim.players[id].y));/* as the page: a wide screen shows enough */}
 const look=still=>{const b=sim.ball,q=sim.players[me];[ui.mx,ui.mz]=W0(q.x,q.y);[ui.bx,ui.bz]=W0(b.x,b.y);ui.by=ui.ground+.2+b.height;const to=b.owner===me?sim.humanTarget(me,'short'):!b.owner&&b.target&&b.target!==me&&sim.players[b.target].team==='gold'?b.target:null;if(to)[ui.tx,ui.tz]=W0(sim.players[to].x,sim.players[to].y);else ui.tx=ui.tz=NaN;const nx=!b.owner&&b.target?sim.players[b.target]:null;if(nx)[ui.nx,ui.nz]=W0(nx.x,nx.y);else ui.nx=ui.nz=NaN;up.step(ui,still?0:DT,false,lens);if(opt.onView)opt.onView(lens,sim,me);};if(up)look(true);
 const N=Math.round(mins*60/DT);
 for(let i=0;i<N;i++){t+=DT;const p=sim.players[me],b=sim.ball,own=b.owner,gy=8;
  const pos=own===me?'mine':own?(sim.players[own].team==='gold'?'team':'opp'):'loose',rs=!!sim.restart||sim.goalHold>0;
  // ---- the HUD's own rules ----
  const inR=C.inShotZone(v,p.x,p.y,gy,easy);if(inR!==rangeL){rangeT+=DT;if(rangeT>=C.RANGE_SETTLE){rangeL=inR;rangeT=0;}}else rangeT=0;
  const cd=own&&own!==me?Math.hypot(sim.players[own].x-p.x,sim.players[own].y-p.y):NaN;nearL=C.tackleNear(nearL,cd);
  const view={possession:pos,keeper:p.isGK,hands:false,restart:rs,onBall:own===me,incoming:!own&&b.target===me&&sim.players[me].team===sim.possession};
  const m=easy?play.show(view,rangeL,t):C.joinModes(view,rangeL,nearL,modeOut);if(m.a!==curA){prevA=curA;curA=m.a;chA=t;}
  // ---- what the child sees, a moment late ----
  const c=pos==='opp'?sim.players[own]:null;buf.push({t,pos,bx:b.x,by:b.y,bvx:b.vx,bvy:b.vy,cx:c?.x,cy:c?.y,A:m.a,B:m.b,rs,tgt:b.target});while(buf.length>2&&t-buf[1].t>K.react+K.reactJ*(((i>>4)%7)/7-.4))buf.shift();const q=buf[0];
  if(t>errT){errT=t+.7+rnd()*.7;err=(rnd()*2-1)*K.aim;if(rnd()<K.idleP)idle=t+.9+rnd()*1.2;}
  const mine=q.pos==='mine';if(mine&&!wasMine)gotAt=t;wasMine=mine;
  let dx=0,dy=0,go=1;const busy=aDown>=0||bDown>=0;
  if(p.isGK){dx=Math.abs(q.bx-p.x)>4?(q.bx-p.x):0;dy=0;go=dx?1:0;}
  else if(q.rs)go=0;
  else if(mine){dx=135-p.x;dy=gy-p.y;
   if(t-gotAt>K.think&&t-pressAt>K.gap&&!busy){
    if(q.B==='shoot'){if(rnd()<K.shootP){pressAt=t;bDown=t;bUp=t+(K.hold?.43:K.tap[0]+rnd()*(K.tap[1]-K.tap[0]));bMode=m.b;}else pressAt=t-K.gap+.25;}
    else if(q.A==='pass'){if(rnd()<K.passP){pressAt=t;aDown=t;aUp=t+K.tap[0]+rnd()*(K.tap[1]-K.tap[0]);aMode=m.a;}else pressAt=t-K.gap+.4;}}}
  else if(q.pos==='team'){dx=(135-p.x)*.5;dy=gy-p.y;if(Math.abs(p.y-gy)<45){dy=0;dx=135-p.x;}if(rnd()<K.call&&t-pressAt>2.5&&!busy){pressAt=t;aDown=t;aUp=t+.12;aMode=m.a;}}
  else if(q.pos==='opp'){dx=q.cx-p.x;dy=q.cy-p.y;if(q.A==='tackle'&&rnd()<K.tackleP*.25&&t-pressAt>.45&&!busy){pressAt=t;aDown=t;aUp=t+.13;aMode=m.a;}else if(q.A==='press'&&rnd()<.02&&t-pressAt>2&&!busy){pressAt=t;aDown=t;aUp=t+.5;aMode=m.a;}}
  else{dx=q.bx-p.x;dy=q.by-p.y;if(q.A==='go'&&rnd()<K.go&&t-pressAt>1.5&&!busy){pressAt=t;aDown=t;aUp=t+.5;aMode=m.a;}}
  let press='';
  if(easy&&!p.isGK){aDown=bDown=-1;// (the block above decided with the old buttons' timing: here a press is an instant)
   if(pressAt===t){press=q.B==='shoot'&&mine?'b':mine?'a':q.pos==='opp'||q.pos==='loose'?'a':'';if(q.pos==='team')press='';}
   if(!press&&t-pressAt>K.gap*.5){
    if(q.pos==='opp'&&c&&!nearL&&t-pressAt>1.6&&rnd()<K.tackleP*.06){press='a';pressAt=t;}
    else if(q.pos==='loose'&&!view.incoming&&rnd()<K.go){press='a';pressAt=t;}
    else if(view.incoming&&q.B==='shoot'&&rnd()<K.shootP*(b.lofted?.12:.03)){press='b';pressAt=t;}
    else if(q.pos==='opp'&&q.B==='switch'&&!view.restart){let best=1e9;for(const id of sim.ids){if(free(id)){const z=sim.players[id];best=Math.min(best,wd(z.x,z.y,b.x,b.y));}}if(best<wd(p.x,p.y,b.x,b.y)-3&&rnd()<K.sw*DT*2){press='b';pressAt=t;}}}}
  if(t<idle&&!p.isGK)go=0;
  if(opt.stick){const w=opt.stick({sim,me,t,go,dx,dy,K});if(w)[go,dx,dy]=w;}// opt.stick: a test's own thumb
  let ang=Math.atan2(dy*L,dx*W)+err,mx=0,my=0;if(go&&(dx||dy)){const wx=Math.cos(ang)/W,wy=Math.sin(ang)/L,l=Math.hypot(wx,wy);mx=wx/l;my=wy/l;}
  edge=go?C.stickSprint(edge,K.raw):false;
  let P=sim.players[me];
  const fr={mx,my,sprint:edge};let sent=false;
  if(easy&&!p.isGK){
   // the page's own hands (easyPlay.ts): the press, then one tick
   if(press){play.press(press,t);if(press==='a')play.lift();}S.pressN=(S.pressN??0)+(press?1:0);
   const gk=sim.ids.find(id=>sim.players[id].team==='blue'&&sim.players[id].isGK),h=sim.humans.get(me);
   T.now=t;T.me=me;T.view=view;T.inRange=rangeL;T.near=nearL;T.stick=Math.hypot(mx,my);T.side=mx;T.simX=p.x;T.keeperX=gk?sim.players[gk].x:NaN;T.ring=sim.humanTarget(me);T.shots=h?h.shotSerial:0;
   const o=play.tick(T,sim);S.pressLost=(S.pressLost??0)+(press&&!o.did?1:0);
   fr.pass=o.pass;fr.passPower=0;fr.shoot=o.shoot;fr.shootPower=o.shootPower;fr.aimX=o.aimX;fr.aimH=o.aimH;fr.tackle=o.tackle;fr.press=o.press;fr.through=o.through;fr.trick=o.trick;fr.call=o.call;fr.narrow=!!up&&ui.tall;fr.seen=up?T.seen:null;if(o.sprint)fr.sprint=true;
   if(o.tackle&&nearL&&t-tackleT>.6){S.tack++;tackleT=t;}
   if(o.run){const l=Math.hypot(b.x-p.x,b.y-p.y)||1;fr.mx=(b.x-p.x)/l;fr.my=(b.y-p.y)/l;}
   sim.humanInput(me,fr);sent=true;if(o.did==='switch'&&o.to)S.swPress=(S.swPress??0)+1;if(o.to)goTo(o.to);
   P=sim.players[me];
  }
  // releases
  if(aDown>=0&&t>=aUp){const holdMs=(aUp-aDown)*1000,cur=C.joinModes({possession:sim.ball.owner===me?'mine':pos,keeper:P.isGK,hands:false,restart:rs,onBall:sim.ball.owner===me},rangeL,nearL,{a:'',b:'',c:''}).a;
   if(aMode==='pass'&&(cur==='pass'||t-chA<.15)){fr.pass=true;fr.long=holdMs>=H.LONG_BALL.ms?Math.max(.05,Math.min(1,(holdMs-H.LONG_BALL.ms)/(H.LONG_BALL.fullMs-H.LONG_BALL.ms))):0;fr.passPower=fr.long?0:Math.min(1,holdMs/700);}
   aDown=-1;aMode='';chase=false;}
  else if(aDown>=0&&Math.abs(t-aDown)<DT*1.5){if(aMode==='tackle'||m.a==='tackle'){fr.tackle=true;if(t-tackleT>.6){S.tack++;tackleT=t;}}else if(m.a==='press'){fr.press=true;chase=true;}else if(m.a==='call')fr.call=true;else if(m.a==='save')fr.save=true;}
  if(aDown>=0&&m.a==='go')fr.sprint=true;
  if(chase&&nearL){fr.tackle=true;chase=false;if(t-tackleT>.6){S.tack++;tackleT=t;}}
  if(bDown>=0&&t>=bUp){const hold=(bUp-bDown);if(bMode==='shoot'){fr.shoot=true;fr.shootPower=.7+.3*Math.min(1,hold/.7);
     if(hold>=.18){// aimed: the corner the stick points at on the screen (liveJoinRuntime pickCorner)
      let sx,sy2;if(K.hold){sx=rnd()<.5?-1:1;sy2=-.2;}else{const w=world(mx,my),l=Math.hypot(...w)||1;sx=(w[0]*RX[0]+w[1]*RX[1])/l;sy2=(w[0]*UP[0]+w[1]*UP[1])/l*SINP;}
      const g=world(1,0),lx=g[0]*RX[0]+g[1]*RX[1],ly=(g[0]*UP[0]+g[1]*UP[1])*SINP,k=H.pickAimMark(sx,sy2,lx,ly,0,COSP);if(k>=0){fr.aimX=H.AIM_MARKS[k].x;fr.aimH=H.AIM_MARKS[k].h;}}}
    else if(bMode==='forward')fr.through=true;bDown=-1;bMode='';}
  if(!sent)sim.humanInput(me,fr);
  const g0=sim.score.gold,g1=sim.score.blue,tk=pos==='opp'&&t-tackleT<1.3;
  sim.step(DT*SP);if(up)look(false);
  if(opt.onTick)opt.onTick(sim,me,v,t,rangeL);
  // ---- counting ----
  if(!sim.ball.owner&&sim.ball.lofted){if(fedP)fedP.lift=true;if(pend)pend.lift=true;}if(autoP){if(sim.score.gold>autoP.g){S.autoG++;autoP=null;}else if(t-autoP.t>2.5)autoP=null;}
  const o2=sim.ball.owner,liveNow=!sim.restart&&!(sim.goalHold>0);if(liveNow){S.live+=DT;if(o2===me)S.on+=DT;const d=wd(sim.players[me].x,sim.players[me].y,sim.ball.x,sim.ball.y);if(d>15)S.far+=DT;}
  if(o2===me){if(S.touchT===null)S.touchT=t;if(t-lastTouch>20)S.gaps.push(t-lastTouch);lastTouch=t;}
  if(t-lastTouch>20&&liveNow)S.lost+=DT;
  if(o2!==prevOwn){if(o2===me&&!ownPrevMe){S.touches++;if(tk)S.tackWon++;}
   if(pend&&o2){const mate=sim.players[o2].team==='gold'&&(o2!==me||easy);if(pend.lift)S.passLift++;if(mate){S.passOk++;if(pend.long)S.longOk++;if(pend.lift)S.passLiftOk++;}else if(o2!==me)S.passLost++;pend=null;}
   if(fedP&&o2){if(o2===(fedP.to??me))S.fedOk++;if(fedP.lift){S.fedLift++;if(o2===me)S.fedLiftOk++;}fedP=null;}ownPrevMe=o2===me;prevOwn=o2;}
  if(pend&&sim.restart){S.passOut++;pend=null;}if(fedP&&sim.restart)fedP=null;
  if(shotP){if(sim.score.gold>shotP.g){S.goals++;S['shot'+shotP.k+'G']++;shotP=null;}else if(t-shotP.t>2.5||sim.restart||(o2&&t-shotP.t>.15)){if(o2&&sim.players[o2].isGK)S.saved++;shotP=null;}}
 }
 if(t-lastTouch>20)S.gaps.push(t-lastTouch);S.gf=sim.score.gold-gs0.gold;S.ga=sim.score.blue-gs0.blue;S.touchT=S.touchT??mins*60;S.mins=mins;return S;
}
if(require.main===module){const [F,SKS,VS,NS,M]=process.argv.slice(2);
 for(const fmt of F.split(','))for(const sk of SKS.split(','))for(const va of VS.split(',')){const all=[];for(let s=1;s<=+NS;s++)all.push(run(fmt,sk,va==='now'?[]:va.split('+'),s,+M,{gk:sk.endsWith('gk')}));
  const sum=k=>all.reduce((a,x)=>a+x[k],0),mm=sum('mins'),med=a=>a.sort((x,y)=>x-y)[a.length>>1];
  console.log(JSON.stringify({fmt,sk,va,pressLost:+(100*sum('pressLost')/Math.max(1,sum('pressN'))).toFixed(1),swPress:+(sum('swPress')/mm).toFixed(1),mins:mm,first:+(med(all.map(x=>x.touchT))).toFixed(1),firstWorst:+Math.max(...all.map(x=>x.touchT)).toFixed(0),ballPct:+(100*sum('on')/sum('live')).toFixed(1),touchMin:+(sum('touches')/mm).toFixed(1),passMin:+((sum('pass')+sum('long'))/mm).toFixed(2),passOk:+(100*sum('passOk')/Math.max(1,sum('pass')+sum('long'))).toFixed(0),longShare:+(100*sum('long')/Math.max(1,sum('pass')+sum('long'))).toFixed(0),longOk:+(100*sum('longOk')/Math.max(1,sum('long'))).toFixed(0),fedMin:+(sum('fed')/mm).toFixed(2),fedOk:+(100*sum('fedOk')/Math.max(1,sum('fed'))).toFixed(0),fedLift:sum('fedLift')+'/'+sum('fedLiftOk'),passLift:sum('passLift')+'/'+sum('passLiftOk'),auto:sum('auto')+'/'+sum('autoG'),shotMin:+(sum('shots')/mm).toFixed(2),goalPct:+(100*sum('goals')/Math.max(1,sum('shots'))).toFixed(0),myGoalsMin:+(sum('goals')/mm).toFixed(2),tap:sum('shotTap')+'/'+sum('shotTapG'),mid:sum('shotMid')+'/'+sum('shotMidG'),cor:sum('shotCor')+'/'+sum('shotCorG'),tackMin:+(sum('tack')/mm).toFixed(2),tackWon:+(100*sum('tackWon')/Math.max(1,sum('tack'))).toFixed(0),farPct:+(100*sum('far')/sum('live')).toFixed(0),lostPct:+(100*sum('lost')/sum('live')).toFixed(0),longestGap:+Math.max(0,...all.flatMap(x=>x.gaps)).toFixed(0),gf:+(sum('gf')/mm).toFixed(2),ga:+(sum('ga')/mm).toFixed(2),swMin:+(sum('switches')/mm).toFixed(1)}));}}
module.exports={run,load};
