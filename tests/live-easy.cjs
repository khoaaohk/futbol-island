// Easy live matches (owner, Dec 29 2026: "Keep it simple, and make the controls way easier to use. For example easy to switch players, easy to
// shoot and know where to shoot on goals. Easier to pass and receive."). Four rules that replace older ones (join-live-game.cjs keeps testing
// those for `?match_easy=0`): I become the player I pass to and Switch picks the nearest one (before: "your slot is always you"); Pass plays
// when the thumb goes down (before: hold for power / a long ball); a pass to me is met by my player; one mark, tap to shoot (before: hold and
// pick one of five). Here: the pure rules (easyMatch.ts), the hands the page uses (easyPlay.ts), the engine and the markers.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),ts=require('typescript');
const cache=new Map();function load(file,loc){file=path.resolve(file);if(!loc&&cache.has(file))return cache.get(file);const m={exports:{}};if(!loc)cache.set(file,m.exports);
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,Math,Number,Set,Map,Infinity,NaN,console,Float64Array,Int32Array,URLSearchParams,location:loc,performance,innerHeight:844,document:{createElement:()=>({getContext:()=>null})},
  require:id=>{if(!id.startsWith('.'))return require(id);let f=path.resolve(path.dirname(file),id);for(const e of ['.ts','.tsx','/index.ts'])if(fs.existsSync(f+e))return load(f+e);return require(f);}});
 return m.exports;}
const E=load('lib/town/match/easyMatch.ts'),{createEasyPlay}=load('lib/town/match/easyPlay.ts'),{MatchSim}=load('lib/town/match/matchSim.ts'),{EASY}=E;
const DT=1/30,FORMATS=['7v7','futsal','9v9','11v11','beach'],speed=f=>f==='futsal'||f==='beach'?.48:.32;
const outf=(sim,team)=>sim.ids.filter(id=>sim.players[id].team===team&&!sim.players[id].isGK);
let passed=0;const t=(name,fn)=>{fn();passed++;console.log('  ok '+name);};

t('one switch: the easy game is the default, ?match_easy=0 plays the game before it',()=>{
  const flag=search=>load('lib/town/match/easyMatch.ts',{search}).matchEasy();
  assert.equal(flag(''),true);assert.equal(flag('?x=1'),true);assert.equal(flag('?match_easy=0'),false);assert.equal(flag('?match_easy=1'),true);
  const sim=new MatchSim(3,'7v7');assert.equal(sim.easy,false,'the engine itself is the old one until the page says so');
});

t('buttons: two words that fit the moment, a press means the word the child saw',()=>{
  const out={a:'',b:'',c:''},M=(possession,o={})=>{const r=E.easyModes({possession,keeper:false,hands:false,restart:false,onBall:possession==='mine',incoming:false,...o},o.inRange??true,out);return [r.a,r.b,r.c].join('|');};
  assert.equal(M('mine'),'pass|shoot|trick');assert.equal(M('mine',{inRange:false}),'pass||trick','too far: no Shoot, no other word in its place');
  assert.equal(M('loose',{incoming:true}),'pass|shoot|','the ball is on its way to me: Pass and Shoot already mean something (first time)');
  assert.equal(M('team'),'call|switch|');assert.equal(M('opp'),'tackle|switch|','the other team has it: Tackle and Switch, near or far');assert.equal(M('loose'),'tackle|switch|');
  assert.equal(M('opp',{restart:true}),'||');assert.equal(M('opp',{keeper:true}),'save||');assert.equal(M('team',{keeper:true}),'call||');assert.equal(M('mine',{keeper:true,hands:true}),'throw||','the keeper has one button: Save, then Throw');assert.equal(M('mine',{keeper:true}),'pass||');
  for(const p of ['mine','team','opp','loose'])for(const k of [false,true])for(const i of [false,true])for(const r of [false,true])assert(!/long|forward|press|go|stay/.test(M(p,{keeper:k,incoming:i,inRange:r})),'no hidden second meaning');
  const b=E.createEasyButtons();b.show({a:'tackle',b:'switch',c:''},1);assert.equal(b.press('a',1.01),'tackle','a button that said nothing before has no old word to mean');
  b.show({a:'pass',b:'shoot',c:''},2);assert.equal(b.press('b',2.1),'','Switch became Shoot 0.1 s ago: that thumb meant Switch, it must not shoot');assert.equal(b.press('b',2.26),'shoot');
  b.show({a:'pass',b:'',c:''},3);assert.equal(b.press('b',3.01),'','an empty button does nothing');b.moved(4);assert.equal(b.press('a',4.2),'','just became another player');assert.equal(b.press('a',4.26),'pass');
});

t('Start as a player: beside the ball, never as the one who has it, never a friend or the keeper',()=>{
  const {startSlot}=load('lib/town/match/easyPlay.ts');let n=0,had=0;
  for(const f of FORMATS)for(const team of ['gold','blue']){const sim=new MatchSim(5,f);sim.easy=true;
    for(let i=0;i<40;i++){for(let k=0;k<45;k++)sim.step(DT);const b=sim.ball,D=id=>Math.hypot(sim.players[id].x-b.x,sim.players[id].y-b.y),friend=outf(sim,team).sort((p,q)=>D(p)-D(q))[0],id=startSlot(sim,team,[friend]);
      assert(id&&sim.players[id].team===team&&!sim.players[id].isGK&&id!==b.owner&&id!==friend,f+' '+id);n++;had+=!!b.owner;
      for(const o of outf(sim,team))assert(o===friend||o===b.owner||D(o)>=D(id),f+': '+o+' is nearer than '+id);}}
  assert(n===400&&had>100);
  const src=fs.readFileSync('lib/town/liveJoinRuntime.ts','utf8');assert(src.includes("if(s)pick.slot=startSlot(s,pickTeam,[...s.humans.keys(),...(friendsOf?.(f)?.keys()??[])])??pick.slot;"),'at Start, not when the card opens: the ball has moved since');
});

t('switching: I follow my side\'s ball; in defence only the Switch button; never a friend\'s player, a keeper, or at a restart',()=>{
  const f=E.createFollow(),free=id=>id!=='gk'&&id!=='friend',V=o=>({me:'a',owner:null,target:null,restart:false,keeper:false,shared:false,free,...o});
  f.joined(0);assert.equal(f.next(V({owner:'b'}),1),null,'the first 1.5 s I stay who I picked');assert.equal(f.next(V({owner:'b'}),2),'b','a team-mate has the ball: he is me now');
  f.moved(2);assert.equal(f.next(V({me:'b',owner:'c'}),2.2),null,'never twice within .35 s');assert.equal(f.next(V({me:'b',target:'c'}),2.4),'c','…or is about to get it');
  assert.equal(f.next(V({owner:'gk'}),9),null,'not the keeper');assert.equal(f.next(V({owner:'friend'}),9),null,'not a friend\'s player');assert.equal(f.next(V({owner:'b',restart:true}),9),null);assert.equal(f.next(V({owner:'b',keeper:true}),9),null,'a keeper stays a keeper');
  for(let k=0;k<200;k++)assert.equal(f.next(V({}),9+k*.1),null,'in defence nothing happens by itself');
  // with friends: only my own pass (a friend's pass to somebody must not take me along; the relay counts every change)
  const g=E.createFollow(),S=o=>V({shared:true,...o});g.joined(0);assert.equal(g.next(S({owner:'b'}),5),null,'with friends a team-mate\'s ball is not mine');
  g.passed(5,'c');assert.equal(g.next(S({owner:'a'}),5.05),null,'the ball is still at my foot');assert.equal(g.next(S({target:'c'}),5.2),'c','my pass left: I am the receiver');
  g.moved(5.2);assert.equal(g.next(S({me:'c',owner:'b'}),6),null);
  g.passed(7,'c');g.next(S({}),7.1);assert.equal(g.next(S({owner:'foe'}),7.6),null,'they cut it out: I stay');assert.equal(g.next(S({}),7.7),null);
  g.passed(8,'c');g.drop();assert.equal(g.next(S({}),8.2),null,'I shot after all');g.passed(9,null);g.ring('b',9.3);assert.equal(g.next(S({}),9.5),'b','Pass pressed before the ball came: whoever wears the ring then');
  // Switch
  const P={a:{x:0,y:0},b:{x:10,y:0},c:{x:20,y:0},gk:{x:1,y:0},friend:{x:2,y:0}},ids=Object.keys(P),ball={x:3,y:0},h=E.createFollow();
  assert.equal(h.press(ids,P,'a',ball,1,1,free,1),'b','the free one nearest the ball');assert.equal(h.press(ids,P,'b',ball,1,1,free,2),'c','pressed again: the next, not back');
  assert.equal(h.press(ids,P,'c',ball,1,1,free,3),'a','…then round again');assert.equal(h.press(ids,P,'a',ball,1,1,free,9),'b','later: the nearest again');h.fresh();assert.equal(h.press(ids,P,'b',ball,1,1,free,9.5),'a','the ball changed sides: the nearest');
  assert.equal(E.createFollow().press(['a','gk','friend'],P,'a',ball,1,1,free,1),null,'nobody free');
  assert.equal(E.createFollow().press(['a','b','c'],{a:P.a,b:{x:10,y:0},c:{x:0,y:12}},'a',{x:0,y:0},1.5,1,free,1),'c','nearest in METRES (a pitch\'s units are wider than long)');
});

t('the mark: the corner away from the keeper, the stick moves it over, it does not hop, and stands still once Shoot is pressed',()=>{
  const m=E.createShotMark();assert.equal(m.update(150,145,0),-1,'keeper on the right: left');assert.equal(m.update(150,125,0),1);assert.equal(m.update(150,136,0),1,'keeper near the middle: it stays');
  assert.equal(m.update(150,125,-.7),-1,'the stick picks');assert.equal(m.update(150,125,-.4),-1,'…held');assert.equal(m.update(150,125,-.3),1,'let go: away from the keeper again');
  const n=E.createShotMark();assert.equal(n.update(160,135,0),-1,'nobody has moved: the far post');assert.equal(E.createShotMark().update(110,NaN,0),1,'no keeper');
  // through the hands: pressed → the same corner until the ball is struck, whatever the stick does; a tap is a full, aimed shot
  const sim=new MatchSim(5,'7v7'),me=outf(sim,'gold')[1];sim.lockHuman(me);const play=createEasyPlay(),view={possession:'mine',keeper:false,hands:false,restart:false,onBall:true,incoming:false};
  const T={now:0,me,view,inRange:true,near:false,stick:0,side:0,simX:150,keeperX:145,ring:null,sx:.2,sy:.15,shots:0,shared:false,replay:false,free:()=>false,may:()=>true};
  sim.ball.owner=me;play.joined(.01);const tick=o=>{Object.assign(T,o);play.show(view,true,T.now);return play.tick(T,sim);};
  tick({now:2});assert.equal(play.side,-1);assert.equal(play.aiming(view,true),true);play.press('b',2.3);const o=tick({now:2.31});assert.equal(o.shoot,true);assert.equal(o.did,'shoot');assert.equal(o.aimX,-EASY.shot.x);assert.equal(o.aimH,EASY.shot.h);assert.equal(o.shootPower,EASY.shot.power);
  tick({now:2.4,side:1,keeperX:120});assert.equal(play.side,-1,'the stick after the press no longer moves it');assert.equal(play.armed,true);tick({now:2.6,shots:1});assert.equal(play.armed,false,'struck');assert.equal(play.side,1);
  assert(EASY.shot.power>=.8,'a tap is a proper shot');
});

t('Tackle far from the ball: he runs there by himself and tackles once; a pushed stick still steers; the thumb is not needed',()=>{
  const sim=new MatchSim(5,'7v7'),me=outf(sim,'gold')[1],foe=outf(sim,'blue')[1];sim.lockHuman(me);sim.ball.owner=foe;const play=createEasyPlay(),view={possession:'opp',keeper:false,hands:false,restart:false,onBall:false,incoming:false};
  const T={now:0,me,view,inRange:false,near:false,stick:0,side:0,simX:135,keeperX:NaN,ring:null,sx:.2,sy:.15,shots:0,shared:false,replay:false,free:()=>false,may:()=>true};play.joined(.01);
  const tick=o=>{Object.assign(T,o);play.show(view,false,T.now);return play.tick(T,sim);};tick({now:2});play.press('a',2.1);play.lift();let o=tick({now:2.1});assert.equal(o.tackle,true);assert.equal(o.run,true);assert.equal(o.sprint,true);
  o=tick({now:2.4});assert.equal(o.run,true);assert.equal(o.tackle,false);assert.equal(tick({now:2.5,stick:.6}).run,false,'my stick steers');o=tick({now:2.6,stick:0,near:true});assert.equal(o.tackle,true,'there: he tackles');assert.equal(tick({now:2.7}).tackle,false,'once');assert.equal(tick({now:2.8}).run,false);
});

t('switching in the engine: the match never stands without me, every counter of a slot goes on (friends\' screens read the differences), the player I leave plays on',()=>{
  for(const F of FORMATS){const sim=new MatchSim(77,F);sim.windupScale=speed(F);sim.setEasy(true);for(let i=0;i<60;i++)sim.step(DT*speed(F));const [a,b,c]=outf(sim,'gold'),foe=outf(sim,'blue')[0],gk=sim.ids.find(id=>sim.players[id].team==='gold'&&sim.players[id].isGK);
    sim.lockHuman(a);sim.lockHuman(foe);sim.humanInput(a,{mx:.6,my:-.8,sprint:true});sim.step(DT*speed(F));const since=sim.humanSince,ha=sim.humans.get(a);ha.shotSerial=5;ha.trickSerial=3;
    assert.equal(sim.switchHuman(a,gk),false,'never the keeper');assert.equal(sim.switchHuman(a,foe),false,'never the other side');assert.equal(sim.switchHuman(a,a),false);
    assert.equal(sim.switchHuman(a,b),true);assert(sim.humans.has(b)&&!sim.humans.has(a));assert.equal(sim.humans.size,2);assert.equal([...sim.humans.keys()][0],b,'the first human stays the first');assert.equal(sim.humanSince,since,'the score since the join is kept');
    const hb=sim.humans.get(b);assert(Math.hypot(hb.moveX-.6,hb.moveY+.8)<.02&&hb.sprint,'the stick goes along');assert.equal(hb.shotSerial,0);
    assert.equal(sim.switchHuman(b,foe),false);sim.lockHuman(c);assert.equal(sim.switchHuman(b,c),false,'never a friend\'s player');sim.releaseHuman(c);
    for(let i=0;i<30;i++){sim.humanInput(b,{mx:0,my:0});sim.step(DT*speed(F));}
    assert.equal(sim.switchHuman(b,a),true);assert.equal(sim.humans.get(a).shotSerial,5,F+': a slot goes on counting');assert.equal(sim.humans.get(a).trickSerial,3);
    const p=sim.players[b],x=p.x,y=p.y;for(let i=0;i<120;i++){sim.humanInput(a,{mx:0,my:0});sim.step(DT*speed(F));}assert(Math.hypot(sim.players[b].x-x,sim.players[b].y-y)>1,F+': the computer plays the one I left');}
});

// A pass from a team-mate to me: `stick(i,h)` gives the stick each tick.
function feed(F,seed,stick,o={}){const from=o.from??290,sp=speed(F),sim=new MatchSim(seed,F);sim.windupScale=sp;if(o.easy!==false)sim.setEasy(true);for(let i=0;i<30;i++)sim.step(DT*sp);const [mate,me]=outf(sim,'gold').slice(1);sim.lockHuman(me);
  outf(sim,'blue').forEach((id,i)=>sim.placePlayer(id,20+i*20,380));outf(sim,'gold').forEach((id,i)=>{if(id!==me&&id!==mate)sim.placePlayer(id,20+i*30,300);});
  sim.restart=null;sim.windup=null;sim.goalHold=0;sim.placePlayer(mate,135,from);sim.placePlayer(me,120,o.y??200);sim.possession='gold';Object.assign(sim.ball,{owner:mate,target:null,intBy:null,x:135,y:from,vx:0,vy:0,height:0,lofted:false});
  if(o.before)for(let i=0;i<8;i++){sim.humanInput(me,o.before);sim.ball.owner=mate;sim.step(DT*sp);}
  sim.launch(mate,(o.tx??sim.players[me].x),(o.ty??sim.players[me].y),o.speed??170,0,me,o.loft??0);
  const y0=sim.players[me].y;let got=-1,led=0;const log=[];
  for(let i=0;i<150;i++){const h=sim.humans.get(me);sim.humanInput(me,stick(i,sim,me));sim.step(DT*sp);if(h.led)led++;const p=sim.players[me];log.push({led:h.led,vx:p.vx,vy:p.vy,x:p.x,y:p.y});if(sim.ball.owner===me){got=i;break;}if(sim.ball.owner||(o.until&&i>=o.until))break;}
  return {sim,me,got,led,log,met:y0-sim.players[me].y};}
t('receiving: a pass to me is met, stick idle or held as it was; pulling away wins on the very next step',()=>{
  const row=[];for(const F of FORMATS){
    const idle=feed(F,11,()=>({mx:0,my:0}));assert(idle.got>=0,F+': met with the stick at rest');assert(idle.met<-3,F+': he comes TO the ball ('+idle.met.toFixed(1)+')');assert(idle.led>=idle.got-1);
    // running up the pitch since before the pass (where the goal is): still led, the child does not have to turn round to receive
    const held=feed(F,11,()=>({mx:0,my:-1}),{before:{mx:0,my:-1}});assert(held.got>=0,F+': met while the stick is still pushed upfield');
    // pulled away (a fresh push, away from the ball): his own legs again on that step
    const k=6,away=feed(F,11,i=>i<k?{mx:0,my:0}:{mx:0,my:-1},{until:24});assert.equal(away.log[k-1].led,true);assert.equal(away.log[k].led,false,F+': the stick wins at once');
    assert(away.log.slice(k).every(q=>!q.led),F+': …and stays mine');const v0=away.log[k-1].vy,turn=away.log.findIndex((q,i)=>i>=k&&q.vy<-10);assert(turn>0&&(turn-k)*DT<=.3,F+': he runs my way within .3 s ('+((turn-k)*DT).toFixed(2)+' s, from '+v0.toFixed(0)+')');row.push(F+' '+((turn-k+1)*DT*1000).toFixed(0)+' ms');
    // let go again: led again
    const again=feed(F,11,i=>i<4?{mx:0,my:0}:i<7?{mx:0,my:-1}:{mx:0,my:0},{until:12});assert.equal(again.log[5].led,false);assert.equal(again.log[8].led,true,F+': let go: led again');
  }
  console.log('     stick pulled away -> he runs my way after: '+row.join(', '));
  assert.equal(feed('7v7',11,()=>({mx:0,my:-1}),{easy:false,before:{mx:0,my:-1}}).led,0,'the game before it never leads');
});
t('receiving: the first touch is sure and Pass / Shoot pressed while the ball is still coming are played when it arrives',()=>{
  for(const F of FORMATS){let ok=0,slip=0;for(let s=1;s<=12;s++){const r=feed(F,s,()=>({mx:0,my:0}));if(r.got>=0){ok++;for(let i=0;i<12;i++){r.sim.humanInput(r.me,{mx:0,my:0});r.sim.step(DT*speed(F));}if(r.sim.ball.owner!==r.me)slip++;}}assert(ok>=11&&slip===0,F+': '+ok+'/12 received, '+slip+' lost again');
    const p=feed(F,3,i=>({mx:0,my:0,pass:i===0}));let left=false;for(let i=0;i<40&&!left;i++){p.sim.humanInput(p.me,{mx:0,my:0});p.sim.step(DT*speed(F));left=p.sim.lastFrom===p.me;}assert(left,F+': one early tap on Pass plays it on');
    const near={y:100,from:180},h0=feed(F,3,()=>({mx:0,my:0}),near);assert(h0.got>=0);const q=feed(F,3,i=>({mx:0,my:0,shoot:i===0,shootPower:.85,aimX:1,aimH:.5}),near);let n=q.sim.humans.get(q.me).shotSerial;for(let i=0;i<40&&!n;i++){q.sim.humanInput(q.me,{mx:0,my:0});q.sim.step(DT*speed(F));n=q.sim.humans.get(q.me).shotSerial;}assert(n>=1,F+': …and on Shoot shoots it');}
});
t('a volley is my own choice: no press, he brings the high ball down; Shoot pressed while it comes, he strikes it in the air at the mark',()=>{
  const row=[];for(const F of FORMATS){let brought=0,hit=0,air=0,N=10;for(let s=1;s<=N;s++){
    const lob={y:100,from:180,loft:3,speed:110},a=feed(F,s,()=>({mx:0,my:0}),lob);if(a.got>=0&&a.sim.humans.get(a.me).shotSerial===0)brought++;
    let high=0;const b=feed(F,s,(i,sim,me)=>{if(!sim.humans.get(me).shotSerial)high=sim.ball.height;return {mx:0,my:0,shoot:i===2,shootPower:.85,aimX:-1,aimH:.5};},lob);
    const n=b.sim.humans.get(b.me).shotSerial;if(n>0){hit++;if(high>1)air++;}}
    assert(brought>=N-1,F+': without a press never a shot of its own ('+brought+'/'+N+')');assert(hit>=N-1&&air>=N-1,F+': chosen: struck before it lands ('+hit+'/'+N+', '+air+' in the air)');row.push(F+' '+air+'/'+N);}
  console.log('     struck above 1 m: '+row.join(', '));
});
t('AI-only matches do not know about any of it',()=>{const Sm=require('./fixtures/live-match-summary.cjs'),expected=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/live-match-summary.json'),'utf8'));
  class Easy extends MatchSim{constructor(...a){super(...a);this.setEasy(true);}}
  for(const e of expected)assert.deepEqual(Sm.summary(Easy,e.format,e.seed),e,e.format+': the same match with the easy rules set and no human');});
t('the pages: one bad number cannot empty the picture, notes wait for the whistle, the look stays where it was',()=>{
  const town=fs.readFileSync('components/Town.tsx','utf8'),rt=fs.readFileSync('lib/town/liveJoinRuntime.ts','utf8'),jobs=fs.readFileSync('components/IslandJobs.tsx','utf8'),css=fs.readFileSync('components/LiveJoinHud.module.css','utf8');
  assert.match(town,/if\(!Number\.isFinite\(camera\.position\.x\+camera\.position\.y\+camera\.position\.z\)&&Number\.isFinite\(camTarget\.x\+camTarget\.y\+camTarget\.z\)\)camera\.position\.copy\(camTarget\);\s*if\(!learningFormat\.current&&!roofCamOn\)\{camera\.position\.lerp\(camTarget/,'before the follow lerp');
  assert.match(jobs,/toastHeld=[^;]*\|\|inMatch;/,'the daily coins card waits for the end of the match');assert.match(rt,/liveJoinOn\.set\(state\.phase==='joined'&&format!==null\)/);assert.match(town,/const next=keepUpBusy\.current\|\|liveJoin\.joined[^?]*\?null:/,'no Talk button from the touchline in a match');
  assert.match(town,/partyLocal\(liveJoin\.bodyAt\(matchBody\)\?\?location/,'others see the player who wears my look');assert.match(css,/\.b\[data-mode="switch"\]\{background:/);
});
t('what is said: one line at a time, short, above the buttons and off the goal; the card asks two things',()=>{
  const rt=fs.readFileSync('lib/town/liveJoinRuntime.ts','utf8'),hud=fs.readFileSync('components/LiveJoinHud.tsx','utf8'),css=fs.readFileSync('components/LiveJoinHud.module.css','utf8');
  const words=(name,end)=>Object.fromEntries([...rt.slice(rt.indexOf(name),rt.indexOf(end,rt.indexOf(name))).matchAll(/(\w+):(['"])((?:[^\\]|\\.)*?)\2/g)].map(m=>[m[1],m[3]]));
  const old=words('JOIN_TIPS={','} as const;'),easy=words('EASY_TIPS:','};'),shown={...Object.fromEntries(['tapPass','meet','mark','switch','volley','save'].map(k=>[k,old[k]])),...easy};
  assert(Object.keys(shown).length>=11);for(const [k,v] of Object.entries(shown)){assert(v&&v.length<=36,'one line on a small phone: '+k+' '+v);assert(!/hold|dive|catch|go!|stick/i.test(v),'only words that are on the screen: '+v);}
  const keeper=/EASY_KEEPER_LINE="([^"]+)"/.exec(rt)[1],side=/=>`\$\{shirts\}([^`]+)`/.exec(rt)[1];assert(keeper.length<=36&&('Light blue'+side).length<=36);
  assert.equal(E.leaveLine(6,0),'Good game! 6 passes found a teammate.');assert.equal(E.leaveLine(1,0),'Good game! 1 pass found a teammate.');assert.equal(E.leaveLine(2,3),'Good game! You made 3 saves.');assert.equal(E.leaveLine(0,0,true),'Good game! Next time, stand in line with the ball.');assert.equal(E.leaveLine(0,0),'Good game! Next time, look up and pass.');assert(E.leaveLine(99,0).length<=40);
  // one element, not in the stack under the score bar (the goal stands there on an upright phone); a lesson is not pushed away by the next one, and waits while the ball is under it
  assert(hud.indexOf('data-join-line')>hud.indexOf('export function LiveJoinActions'));const line=/\n\.line\{([^}]*)\}/.exec(css)[1];assert(/bottom:/.test(line)&&!/top:/.test(line)&&/pointer-events:none/.test(line));assert.match(css,/max-aspect-ratio:4\/5\)\{\.line\{bottom:calc\(var\(--control-bottom/);
  assert.match(rt,/if\(play&&tipT>0&&!word\)return;/);assert.match(rt,/hide\(line,!\(joined&&tipT>0&&!lineHeld&&!replayShown\)\)/);assert.match(css,/\.replay\[data-easy\]\{top:auto;bottom:/,'Replay and Skip too');assert.match(rt,/quiet:!!play/,'no assist caption on the goal, no "Tackle coming!"');
  // the teammate who gets my pass is off the picture: the cue at the edge points at him; the one for the ball comes first
  assert.match(rt,/else if\(play&&view\.onBall&&Number\.isFinite\(view\.passX\)\)\{/);assert.match(rt,/ballV\.set\(view\.x,y\+\.1,view\.z\)\.project\(camera\);const ox=ballV\.x,oy=ballV\.y;ballV\.set\(view\.passX/,'it sits on the line of dots');assert.match(css,/\.ballCue\[data-mate\]\[data-show\]\{opacity:1\}/);
  // lessons come with their button, not after the press; one at a time; read (2.2 s of 3.6) before they go with their moment
  const run=(steps)=>{const seen=new Set(),log=[];let st={tip:'',tipT:0};const fn=rt.slice(rt.indexOf("let lessonK:Tip|''="),rt.indexOf('function popWord(w:string)'));
    const js=ts.transpile(fn,{target:'ES2020'}),ctx={seen,log,EASY_TIPS:{},JOIN_TIPS:new Proxy({},{get:(_,k)=>'tip '+String(k)}),view:{},nearL:false,replayShown:false,bannerT:0,tip:'',tipT:0};
    ctx.showTip=k=>{if(seen.has(k))return;seen.add(k);ctx.tip='tip '+k;ctx.tipT=3.6;log.push([k,+ctx.t.toFixed(1)]);};vm.createContext(ctx);vm.runInContext(js.replace(/^let lessonK/,'var lessonK').replace(/lessonEnd=-9e9/,'lessonEnd=-9e9')+';globalThis.lesson=lesson;',ctx);
    let t=0;for(const [secs,m,v,near] of steps){ctx.view=v||{};ctx.nearL=!!near;for(let i=0;i<secs*20;i++){ctx.t=t;ctx.lesson({a:'',b:'',c:'',...m},t*1000);ctx.tipT=Math.max(0,ctx.tipT-.05);if(ctx.tipT===0&&log.length&&log.at(-1).length<3)log.at(-1).push(+t.toFixed(1));t+=.05;}}return log;};
  const l=run([[1,{a:'tackle'},{},false],[4,{a:'tackle'},{},true],[1,{a:'pass'},{incoming:true}],[6,{a:'pass',c:'trick'},{onBall:true}],[1,{a:'pass',b:'shoot'},{onBall:true}],[5,{a:'tackle',b:'switch'},{},false],[5,{a:'pass',c:'trick'},{onBall:true}]]);
  assert.deepEqual(l.map(x=>x[0]),['tackle','tapPass','mark','trick'],JSON.stringify(l));assert(l.every(x=>x[2]-x[1]>=2.1),'each stands long enough to be read: '+JSON.stringify(l));assert(l[1][1]-l[0][2]>=2.9,'a pause between two');
  // the card: which side, player or goalkeeper; the list of positions belongs to the older game
  for(const k of ['data-join-jobs','data-join-job={j}',"'Goalkeeper'"])assert(hud.includes(k),k);assert.match(rt,/hide\(el\('\[data-join-jobs\]'\),!play\);hide\(el\('\[data-join-position\]'\),!!play\);/);
  // the buttons: at least 44 px, bigger words, the key on each where there is a keyboard
  for(const b of ['a','b','t'])assert(+new RegExp('\\n\\.'+b+'\\{[^}]*width:(\\d+)px').exec(css)[1]>=44,b);assert.equal((hud.match(/<kbd className=\{styles\.key\}/g)??[]).length,3);assert.match(css,/@media\(hover:hover\) and \(pointer:fine\)\{\.actions\[data-easy\]/);
});
t('the arrow over my head: white with a dark rim, big enough from far away, flies to the player I become, gone in a replay',()=>{
  const T=require('three'),scene=new T.Scene(),mk=load('lib/graphics/joinMarkers.ts').createJoinMarkers(scene,true),a=scene.getObjectByName('join-my-arrow'),cam=new T.PerspectiveCamera(45,390/844,.1,500);assert(a&&!a.visible);
  const px=()=>{a.updateMatrixWorld(true);const g=a.geometry.attributes.position,c=a.geometry.attributes.color,v=new T.Vector3(),x=[[],[]];for(let i=0;i<g.count;i++){v.fromBufferAttribute(g,i).applyMatrix4(a.matrixWorld).project(cam);x[c.getX(i)>.9?1:0].push((v.x+1)*195);}return x.map(k=>Math.max(...k)-Math.min(...k));};
  for(const d of [30,55,92]){cam.position.set(0,d*.64,d*.77);cam.lookAt(0,0,0);cam.updateMatrixWorld(true);mk.arrowOver(0,0,0,cam,1,true);const [rim,white]=px();assert(a.visible&&white>=21&&white<34,d+' m: '+white.toFixed(1)+' px');assert(rim-white>=4,'a rim you can see: '+(rim-white).toFixed(1));}
  mk.jump();mk.arrowOver(10,0,0,cam,2,false);assert(a.position.x<1,'starts at the player I was');mk.arrowOver(10,0,0,cam,2.15,false);assert(a.position.x>4&&a.position.x<10);mk.arrowOver(10,0,0,cam,2.31,false);assert(Math.abs(a.position.x-10)<1e-6);
  mk.jump();mk.arrowOver(0,0,0,cam,3,true);assert.equal(a.position.x,0,'reduced motion: there at once');mk.hideArrow();assert.equal(a.visible,false);mk.arrowOver(0,0,0,cam,3.1,true);mk.hide();assert.equal(a.visible,false);
  const old=new T.Scene();load('lib/graphics/joinMarkers.ts').createJoinMarkers(old,false);assert(!old.getObjectByName('join-my-arrow'),'the game before it keeps its cone');mk.dispose();assert(!scene.getObjectByName('join-my-arrow'));
});
t('a pass prefers a teammate the child can see, but not at any price; only on the phone that runs the match',()=>{
  const PA=load('lib/town/match/passAssist.ts'),P=(id,team,x,y)=>({id,team,isGK:false,x,y,vx:0,vy:0}),pl={me:P('me','gold',135,200),a:P('a','gold',150,150),b:P('b','gold',108,150),d:P('d','blue',250,20)},c={from:pl.me,aimX:0,aimY:-1,dirY:-1,ids:Object.keys(pl),players:pl,mode:'short',offsideY:null,near:60};
  const first=PA.pickPassTarget(c),other=first==='a'?'b':'a';assert.equal(PA.pickPassTarget({...c,seen:id=>id===other}),other,'the one in the picture');assert.equal(PA.pickPassTarget({...c,seen:()=>false}),first,'nobody in the picture: as before');
  pl.d.x=(pl.me.x+pl[other].x)/2;pl.d.y=175;assert.equal(PA.pickPassTarget({...c,seen:id=>id===other}),first,'never through a defender because he is in the picture');
  const h=fs.readFileSync('lib/town/match/humanInputs.ts','utf8'),fr=fs.readFileSync('lib/town/fieldRuntime.ts','utf8'),rt=fs.readFileSync('lib/town/liveJoinRuntime.ts','utf8');assert.match(h,/h\.seen=f\.seen\?\?null;/);assert.match(fr,/frameIn\.seen=buttons\.seen\?\?null;/);assert.match(rt,/seen:upKey&&\(camCtl\.angle==='broadcast'\|\|camCtl\.angle==='side'\)&&!games\.isPuppet\(f\)\?seenNow:null/);
});
t('the ball of my match is the easiest thing to find after me: never tiny, a thin dark rim, the same one mesh, and the plain ball is back when I leave',()=>{
  const T=require('three'),JL=load('lib/graphics/joinLook.ts'),B=JL.BALL_LOOK,cam=new T.PerspectiveCamera(40,390/844,.1,500),proj=cam.projectionMatrix.elements[5],wide=d=>2*B.radius*JL.joinBallScale(d,844,proj)*proj*422/d;
  for(const d of [36,45,55])assert(wide(d)>=B.px-.01,d+' m: '+wide(d).toFixed(1)+' px');assert(wide(90)>=9,'far away: '+wide(90).toFixed(1));assert.equal(JL.joinBallScale(12,844,proj),1,'close by it has its own size');assert(B.max<=2.2&&B.px<=16,'a football, not a beach ball');
  const {createBallReset}=load('lib/town/ballReset.ts'),root=new T.Group(),plain=new T.MeshStandardMaterial({color:'#fff'}),ball=new T.Mesh(new T.SphereGeometry(B.radius,8,6),plain);root.position.y=1.5;root.add(ball);
  const look=JL.createJoinBall(),reset=createBallReset(root,ball,plain),sim={goalReset:{serial:0,hidden:false}},frame=(on=true)=>{ball.position.set(0,.295,0);reset.update(sim,1/30,true);if(on)look.dress(ball,cam);};cam.position.set(0,33.5,32);cam.lookAt(0,1.5,0);cam.updateMatrixWorld();
  for(let k=0;k<40;k++)frame();const s=ball.scale.x,want=JL.joinBallScale(cam.position.distanceTo(new T.Vector3(0,1.795,0)),844,proj);assert(Math.abs(s-want)<1e-6,'it does not grow frame by frame');assert(ball.position.y-B.radius*s>.295-B.radius-1e-9,'and does not sink into the grass');
  assert.equal(ball.material.name,'join-ball');sim.goalReset.hidden=true;for(let k=0;k<60;k++)frame();assert.equal(ball.visible,false,'gone in the net');assert(ball.scale.x<4);sim.goalReset.hidden=false;sim.goalReset.serial=1;for(let k=0;k<60;k++)frame();assert.equal(ball.visible,true);assert(Math.abs(ball.scale.x-want)<1e-6);assert.equal(ball.material.opacity,1);
  frame(false);assert.equal(ball.material,plain,'after I leave');assert.equal(ball.scale.x,1);assert.equal(ball.position.y,.295);
  const src=fs.readFileSync('lib/graphics/joinLook.ts','utf8'),fr=fs.readFileSync('lib/town/fieldRuntime.ts','utf8'),rt=fs.readFileSync('lib/town/liveJoinRuntime.ts','utf8');assert(!/new T\.(Mesh|InstancedMesh|Sprite)\(/.test(src),'no draw of its own');assert(B.front>1&&B.front<=2&&/gl_Position\.z=near\.z\/near\.w\*gl_Position\.w/.test(src),'seen over my own legs when I run up the screen, not through a crowd');
  assert.match(fr,/e\.dress\?\.\(e\.ball,camera\);/);assert.match(rt,/e\.dress=e\.venue\.id===f\?ballLook\.dress:undefined/);assert.match(rt,/format=null;dressBall\(null\);/,'only my match, and only while I play');assert.match(rt,/pickFormat=v\.id;dressBall\(v\.id\);/,'made behind the card');assert.equal((rt.match(/pickFormat=null;dressBall\(null\);/g)||[]).length,2,'and undone when the card closes without a match');
});
t('hidden numbers: a scripted child (slow, unsteady thumbs) on the small pitches has the ball, finds his team-mates, never plays an accidental long ball',()=>{
  const {run}=require('../scripts/easy-match-sim.cjs'),row=[];
  for(const F of ['7v7','futsal','beach']){const all=[1,2,3].map(s=>run(F,'clumsy','easy',s,2)),sum=k=>all.reduce((a,x)=>a+(x[k]??0),0),on=100*sum('on')/sum('live'),ok=100*sum('passOk')/Math.max(1,sum('pass')),fed=100*sum('fedOk')/Math.max(1,sum('fed'));
    row.push(F+' on the ball '+on.toFixed(0)+' %, passes '+ok.toFixed(0)+' %');assert(on>=24,F+': on the ball '+on.toFixed(1)+' %');assert(ok>=78,F+': passes '+ok.toFixed(0)+' %');assert(fed>=85,F+': passes to me '+fed.toFixed(0)+' %');assert.equal(sum('long'),0);}
  console.log('     '+row.join(', '));
});
// The join runtime comes after the first picture (lib/town/liveJoinLazy.ts): the page talks to a stand-in that becomes it.
(async()=>{const src=ts.transpileModule(fs.readFileSync('lib/town/liveJoinLazy.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,beat=()=>new Promise(r=>setImmediate(r));
  const world=fails=>{const o={made:0,said:[],waits:[],changed:0},m={exports:{}};
    const runtime=()=>{o.made++;let phase='idle',friends=null,gate=null;const api={set friends(f){friends=f;},set gate(f){gate=f;},onMatch:null,ground:()=>{},lastEvent:'',get joined(){return phase==='joined';},get format(){return phase==='joined'?'7v7':null;},
      press(){phase='joined';api.lastEvent='in';api.ground();api.onMatch?.('join');},say(x){o.said.push(x);},friendsChanged(){o.changed++;},ask:()=>[friends?.('7v7'),gate?.()],update(){},dispose(){}};return api;};
    vm.runInNewContext(src,{module:m,exports:m.exports,Promise,Object,Math,setTimeout:(f,ms)=>{o.waits.push(ms);setImmediate(f);},require:()=>{if(fails-->0)throw new Error('no network');return {createLiveJoin:runtime};}});
    o.face=m.exports.createLiveJoin(null,null,()=>null);return o;};
  assert.match(fs.readFileSync('components/party/publicNear.ts','utf8'),/const w = Object\.create\(join\) as J;[\s\S]{0,80}w\.say = /,'the wrapper used with strangers is still built like the one below');
  const o=world(0),f=o.face,log=[],w=Object.create(f);w.say=x=>f.say('* '+x);w.friendsChanged=()=>f.friendsChanged();
  assert.equal(f.joined,false);assert.equal(f.format,null);assert.equal(f.bodyAt({}),null);f.update();f.press('play',true);assert.equal(f.joined,false,'nothing to join before it is here');
  f.onMatch=e=>log.push(e);const lm=f.onMatch;f.onMatch=e=>{lm(e);log.push('two');};f.ground=()=>log.push('down');w.friends=x=>'friends of '+x;w.gate=()=>true;w.say('early');
  for(let i=0;i<4;i++)await beat();
  assert.equal(o.made,1);assert.equal(JSON.stringify(f.ask()),'["friends of 7v7",true]','what was set before is kept, also through the wrapper');f.press('start',true);assert.equal(JSON.stringify(log),'["down","join","two"]');
  assert.equal(f.joined,true);assert.equal(w.joined,true);assert.equal(w.format,'7v7');assert.equal(f.lastEvent,'in');w.say('late');w.friendsChanged();assert.equal(JSON.stringify(o.said),'["* late"]','the wrapper speaks in front of ours, once');assert.equal(o.changed,1);
  w.gate=null;assert.equal(f.ask()[1],undefined,'and can be taken off again');
  const gone=world(0);gone.face.dispose();for(let i=0;i<4;i++)await beat();assert.equal(gone.made,0,'a page that closed first never makes one');
  const off=world(2);for(let i=0;i<12;i++)await beat();assert.equal(off.made,1);assert.equal(off.waits.join(),'2000,4000','no network: it asks again, later each time');
  passed++;console.log('  ok the join runtime comes after the first picture and nothing set before that is lost');
  console.log('PASS live-easy: '+passed+' checks');})().catch(e=>{console.error(e);process.exit(1);});
