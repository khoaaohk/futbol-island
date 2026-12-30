// Friends in the grown sea (Dec 26 2026; Cap.Sea, multiplayer/protocol/types.ts): far out and deep they still see each other, and an OLD tab or an OLD
// relay never chokes on it. "Old" is not a copy that somebody edited: it is the released code itself, read from git (OLD below), both sides of it.
// Every player here is that version's REAL connection and REAL island bridge (lib/multiplayer, only the 3D drawing is a stub), on the REAL relay room
// of either version, on one fake clock. No network, no browser.
//   node tests/mp-sea-friends.cjs            the test
//   node tests/mp-sea-friends.cjs --faults   puts each fault of FAULTS into the code (in memory) and wants the test to turn red
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),{execFileSync,spawnSync}=require('node:child_process');
const ROOT=path.join(__dirname,'..'),OLD='72a6b9bf5'/* the site and the relay's code as released on Dec 26 2026, the last one without Cap.Sea */;

/** What must turn this test red: [file, the right code, the fault]. */
const FAULTS={
  'the old client gets the true spot in the tick':['multiplayer/relay/src/roomCore.ts',"const told = (d: Member, sea: boolean): PoseBody => (sea ? d.pose : d.held) as PoseBody;","const told = (d: Member, sea: boolean): PoseBody => d.pose as PoseBody;"],
  'a held friend keeps the tail of the true motion':['multiplayer/relay/src/roomCore.ts',"if (list[i].ext && (sea || list[i].held === list[i].pose)) body","if (list[i].ext) body"],
  'the old client gets the true spot at once (forwardNow)':['multiplayer/relay/src/roomCore.ts',"const text = (r.caps & Cap.Sea) !== 0 || d.held === d.pose ?","const text = d.held !== null ?"],
  'the roster of a newcomer holds the true spot':['multiplayer/relay/src/roomCore.ts',"const p = sea ? m.pose : m.held, pose","const p = m.pose, pose"],
  'a new client is never told the true spot of a still friend':['multiplayer/relay/src/roomCore.ts',"if (m.caps & Cap.Sea) this.trueSpots(m);",""],
  'map cells beyond the old range reach an old client':['multiplayer/relay/src/roomCore.ts',"!far || (r.caps & Cap.Sea) !== 0 ? all : (held ??= histogram(false))","all"],
  'a ping beyond the old box reaches an old client':['multiplayer/relay/src/roomCore.ts',"m.caps & Cap.Sea ? text : held","text"],
  'both offers in one frame (a Nov 27 client then loses Cap.Anim)':['multiplayer/relay/src/roomCore.ts',"this.send(m.peer as Peer, [S.CapsX, CAPS_X]);","this.send(m.peer as Peer, [S.CapsX, CAPS_X_ALL]);"],
  'a woken relay forgets who knows the sea':['multiplayer/relay/src/roomCore.ts',"if (a.sea === 1) m.caps = Cap.Sea;",""],
  'a held diver lands in the rooms\' heights':['multiplayer/relay/src/seaHold.ts',"y = top < B.minY ? ROOM_Y_MAX + 1 : top;","y = hold(p[1], B.minY, B.maxY);"],
  'the relay holds swimmers to the old speeds':['multiplayer/protocol/limits.ts',"next[6] === Zone.Sea ? SEA_SPEED_MS : 0","0"],
  'the client holds itself to the old speeds':['lib/multiplayer/presence.ts',"sea && out[6] === Zone.Sea ? SEA_SPEED_MS : 0","0"],
  'the client sends wide spots to an old relay':['lib/multiplayer/presence.ts',"const B = sea ? WORLD_BOUNDS : OLD_BOUNDS","const B = WORLD_BOUNDS"],
  'the client stays in the old box on a new relay':['lib/multiplayer/presence.ts',"const B = sea ? WORLD_BOUNDS : OLD_BOUNDS","const B = OLD_BOUNDS"],
  'the last relay\'s offer still counts on the next one':['lib/multiplayer/connection.ts',"caps = 0; capsHi = 0; capsX = 0; lastAct = 0;","caps = 0; capsHi = 0; lastAct = 0;"],
  'only the last S.CapsX counts':['lib/multiplayer/connection.ts',"capsX |= m[1] & CAPS_X_ALL;","capsX = m[1] & CAPS_X_ALL;"],
  'a ping goes wide to an old relay':['lib/multiplayer/connection.ts',"const B = caps & Cap.Sea ? WORLD_BOUNDS : OLD_BOUNDS;","const B = WORLD_BOUNDS;"],
  'the island draws a deep friend at the bottom':['lib/multiplayer/townBridge.ts',"if (b[6] === Zone.Sea && b[1] < SEA_DEEP_Y) { b = b.slice() as PoseBody; b[1] = SEA_TOP_Y; }",""],
  'a door gets the depth of the dive before it':['lib/multiplayer/presence.ts',"y = Math.max(y, -2); }","}"],
  'the sea reports nobody':['lib/under/isleRoom.ts',"friends?.sample();",""],
  'the depth goes to a relay that does not know the sea':['lib/under/isleRoom.ts',"friends&&friends.caps&Cap.Sea?Math.min(0,S.y):0","Math.min(0,S.y)"],
  'the depth stays behind when the sea is thrown away':['lib/under/isleRoom.ts',"if(body)body.position.y=SEA_LEVEL-1;}if(inside||css)","}if(inside||css)"],
  'nobody reports the swimmer while the island sleeps':['lib/multiplayer/connection.ts',"sample() { beforeBeat?.(); },","sample() {},"],
};
if(process.argv.includes('--faults')){
  let missed=0;for(const name of Object.keys(FAULTS)){const r=spawnSync(process.execPath,[__filename],{env:{...process.env,MP_SEA_FAULT:name},encoding:'utf8',maxBuffer:64<<20});
    const why=/FAIL (.*)/.exec(r.stderr)?.[1]??'';if(r.status===0||!why){missed++;console.log('NOT CAUGHT: '+name+(r.status?' ('+(r.stderr.match(/\w*Error[^\n]*/)?.[0]??'?')+')':''));}else console.log('caught: '+name+'  <-  '+why);}
  console.log(missed?missed+' faults slipped through':Object.keys(FAULTS).length+' faults, all caught');process.exit(missed?1:0);
}
const fault=process.env.MP_SEA_FAULT?FAULTS[process.env.MP_SEA_FAULT]:null;

// ---------------------------------------------------------------- two versions of the code
const git=(...a)=>execFileSync('git',a,{cwd:ROOT,encoding:'utf8',maxBuffer:64<<20});
const oldFiles=new Set((()=>{try{return git('ls-tree','-r','--name-only',OLD,'--','lib','multiplayer');}catch(e){throw Error(`this test reads the released code from git: commit ${OLD} is not here (a shallow checkout? git fetch --unshallow)`);}})().split('\n')),code=new Map();
const has=(rev,f)=>rev?oldFiles.has(f):fs.existsSync(path.join(ROOT,f))&&fs.statSync(path.join(ROOT,f)).isFile();
function compiled(rev,f){const key=(rev||'')+':'+f;let fn=code.get(key);if(fn)return fn;
  let src=rev?git('show',rev+':'+f):fs.readFileSync(path.join(ROOT,f),'utf8');
  if(!rev&&fault&&fault[0]===f){assert.equal(src.split(fault[1]).length,2,'the fault still finds its place in '+f);src=src.replace(fault[1],()=>fault[2]);}
  const out=ts.transpileModule(src,{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  fn=vm.runInThisContext('(function(module,exports,require,process,performance,Date,globalThis,fetch){'+out+'\n})',{filename:(rev||'new')+':'+f});code.set(key,fn);return fn;}
/** The clock everything here runs on (ms). */
const T0=1.79e12;let ms=0,timerId=0;const timers=[];
class FakeDate extends Date{constructor(...a){super(...(a.length?a:[T0+ms]));}static now(){return T0+ms;}}
const G={setTimeout:(fn,d)=>{timers.push({id:++timerId,at:ms+(d||0),fn});return timerId;},clearTimeout:id=>{const i=timers.findIndex(x=>x.id===id);if(i>=0)timers.splice(i,1);}};
/** One page's (or the relay's) own copies of the modules of a version: every player has a store and a socket of their own. */
function tree(rev,glob={},stubs={}){const cache=new Map(),proc={env:{NEXT_PUBLIC_MULTIPLAYER:'1',NEXT_PUBLIC_MULTIPLAYER_URL:'http://localhost:10510/'}},g=Object.assign(Object.create(globalThis),G,glob);
  const load=f=>{if(stubs[f])return stubs[f];const c=cache.get(f);if(c)return c.exports;const m={exports:{}};cache.set(f,m);
    const req=id=>{if(!id.startsWith('.'))return require(id);const base=path.posix.join(path.posix.dirname(f),id),hit=[base+'.ts',base+'.tsx',base+'/index.ts'].find(x=>has(rev,x));if(!hit)throw Error('no module '+id+' for '+f);return load(hit);};
    compiled(rev,f)(m,m.exports,req,proc,{now:()=>ms},FakeDate,g,undefined);return m.exports;};
  return load;}
const PN=tree(null)('multiplayer/protocol/index.ts'),PO=tree(OLD)('multiplayer/protocol/index.ts'),{C,S,Mode,Zone,Cap}=PN,REV={old:OLD,new:null},proto={old:PO,new:PN};
const plain=x=>JSON.parse(JSON.stringify(x));
let groups=0;const t=(name,fn)=>{try{fn();groups++;}catch(e){console.error('FAIL',name);throw e;}};

// ---------------------------------------------------------------- the relay and the players
let seed=7;const random=k=>{const a=new Uint8Array(k);for(let i=0;i<k;i++){seed=(seed*1103515245+12345)&0x7fffffff;a[i]=(seed>>8)&255;}return a;};
const LOOK=[1,2,3,4,5,6,7,8,9,10,11,12];
function relay(v,kind='party'){const L=tree(REV[v]),{RoomCore}=L('multiplayer/relay/src/roomCore.ts'),core=new RoomCore({code:kind==='party'?'K7MQ4R':'pub-1',createdAt:T0+ms,clock:{now:()=>T0+ms},random,kind});
  let half=0;const R={v,core,P:proto[v],longestIn:0,/** Everything a player sent must be read by THIS relay: five it cannot read close the socket. */take(peer,text){R.longestIn=Math.max(R.longestIn,text.length);
      assert.ok(R.P.parseClient(text),`the ${v} relay cannot read ${text.slice(0,120)}`);core.message(peer,text);},
    step(){if(ms%100===0){if(half++%2)core.tick();else core.halfTick();}},member:id=>core.members.get(id)};
  return R;}
/** What a socket hears, read by its OWN parser: `unread` = the packets it had to throw away. */
function ear(v,on){const e={all:[],unread:[],longest:0,closed:null,send(text){e.longest=Math.max(e.longest,text.length);const m=proto[v].parseServer(text);if(m)e.all.push(m);else e.unread.push(text);on&&on(text);},close(c){e.closed=c;}};return e;}
const OFFER='[47,131072]';/** An old client may throw away one kind of packet only: the offer of the bit it does not know (nobody else's news are in it). */
const heardAll=(e,v,R)=>{const bad=e.unread.filter(x=>!(v==='old'&&R.v==='new'&&x===OFFER));assert.deepEqual(bad.slice(0,2),[],`${v} client on the ${R.v} relay had to drop ${bad.length} packets`);assert.equal(e.closed,null);};
/** lib/under/isleRoom.ts of a version, its own text: what it does four times a second with the island's swimmer while you are below (`below`, up to the
 *  soundings), and when the sea is thrown away from below (`dispose`). */
function isle(rev){const f='lib/under/isleRoom.ts',key=(rev||'')+'#'+f;let fn=code.get(key);if(fn)return fn;let s=rev?git('show',rev+':'+f):fs.readFileSync(path.join(ROOT,f),'utf8');
  if(!rev&&fault&&fault[0]===f){assert.equal(s.split(fault[1]).length,2,'the fault still finds its place in '+f);s=s.replace(fault[1],()=>fault[2]);}
  const cut=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>0&&j>i&&s.indexOf(a,i+1)<0,f+': '+a);return s.slice(i,j+b.length);};
  const src='exports.isle=({sea,body,world,friends,Cap,ORIGIN,SEA_LEVEL}:any)=>{let played=0,bare=true,phase="play",sent=0;const rest=()=>{};'+cut('const place=(x:number,z:number)=>{','sea.v.x=sea.v.z=0;};')+cut('function below(dt:number){','\n')+'}'
    +'return{below,thrown(){const inside=true;'+(/if\(inside\)\{[^}]*\}/.exec(cut('function dispose(){','onGone();}'))?.[0]??'')+'}};};';
  fn=vm.runInThisContext('(function(exports){'+ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText+'\n})');code.set(key,fn);return fn;}
/** A player: that version's connection and island bridge. `me` is what the island knows of them (metres). */
function player(v,R,nick){const e=ear(v,text=>ws&&ws.onmessage&&ws.onmessage({data:text}));let ws=null,drawn=new Map(),again=false;
  class WS{constructor(){this.readyState=0;ws=this;if(again)G.setTimeout(()=>{this.readyState=1;R.core.connect(e);this.onopen&&this.onopen();},5);}send(text){R.take(e,text);}close(){this.readyState=3;}}
  const avatars=new Proxy({root:{visible:true,add(){}},labels:{},riders:{n:0},update(_dt,poses){drawn=poses;}},{get:(o,k)=>k in o?o[k]:k==='fading'?false:()=>false});
  const L=tree(REV[v],{WebSocket:WS},{'lib/graphics/remoteAvatars.ts':{createRemoteAvatars:()=>avatars,remoteCap:()=>8}});
  const bridge=L('lib/multiplayer/townBridge.ts'),conn=L('lib/multiplayer/roomParty.ts').partyConnection(),P=proto[v];
  const me={x:0,y:0,z:0,vx:0,vz:0,yaw:0,ride:'walk',swim:false,activity:-1,/** under water: where the big sea has you (null: on the island) */sea:null},camera={position:{x:0,y:0,z:0}};
  const run=bridge.createPartyRuntime({scene:{add(){},remove(){}},viewGate:{addUnitRoots(){}},phone:false,reducedMotion:()=>false,
    local:()=>bridge.partyLocal({x:me.x,z:me.z},{position:{y:me.y},rotation:{y:me.yaw}},{x:me.vx,z:me.vz},me.ride,me.swim,false,false,me.activity)});
  // Below water the island's loop sleeps and the sea moves its swimmer (the same objects: Town hands isle.ts location, velocity and the figure).
  const sea={at:{set x(q){me.x=q;},set z(q){me.z=q;}},prev:{},seen:{},v:{set x(q){me.vx=q;},set z(q){me.vz=q;}}},body={position:{set(_x,y){me.y=y;},set y(q){me.y=q;}},rotation:{set y(q){me.yaw=q;}},updateMatrixWorld(){}},m={exports:{}};
  isle(REV[v])(m.exports);const world={state:{get x(){return me.sea.x;},get y(){return me.sea.y;},get z(){return me.sea.z;},get vx(){return me.sea.vx;},get vz(){return me.sea.vz;},yaw:0}},under=m.exports.isle({sea,body,world,friends:conn,Cap,ORIGIN:{x:0,z:0},SEA_LEVEL:-.43});
  const A={v,e,conn,run,me,L,under,get R(){return R;},get id(){return conn.partyId??run.you;},get drawn(){return drawn;},sees:B=>{const p=drawn.get(B.id);return p?{x:p.x,y:p.y,z:p.z,zone:p.zone,mode:p.mode,speed:p.speed}:null;},
    /** One picture: the island's, or below water the sea's. */
    frame(dt){if(!me.sea)return run.update(dt,ms,camera);me.swim=true;me.ride='walk';under.below(dt);},
    /** The relay is replaced under the open page: the socket drops, the connection finds its way back by itself. */
    swap(Q){R=Q;again=true;e.unread.length=0;ws.readyState=3;ws.onclose&&ws.onclose({code:1006});}};
  conn.join('K7MQ4R',{look:LOOK,nick});ws.readyState=1;R.core.connect(e);ws.onopen&&ws.onopen();assert.equal(conn.status,'live',nick+' is in');return A;}
/** `sec` seconds of play at 50 pictures a second. */
function play(R,players,sec,each){const end=ms+sec*1000;while(ms<end){ms+=20;for(let i=0;i<timers.length;i++)if(timers[i].at<=ms){const q=timers.splice(i,1)[0];i=-1;q.fn();}
    each&&each();for(const p of players)p.frame(.02);R.step();}}
const near=(a,b,d,what)=>assert.ok(a&&Math.hypot(a.x-b.x,a.z-b.z)<=d,`${what}: seen at ${a?a.x.toFixed(1)+', '+a.z.toFixed(1):'nowhere'}, is at ${b.x.toFixed(1)}, ${b.z.toFixed(1)}`);
const O=PO.WORLD_BOUNDS,hold=p=>({x:Math.max(O.minX/10,Math.min(O.maxX/10,p.x)),z:Math.max(O.minZ/10,Math.min(O.maxZ/10,p.z))}),SURFACE=-1.4;

// ---------------------------------------------------------------- the box
/** The grown sea (x -890 .. 1270, z -732 .. 710 m, floor to -60.5): its four corners, just inside the round of 60 m. */
const CORNERS=[{x:-870,z:-712},{x:1250,z:-712},{x:1250,z:690},{x:-870,z:690}],DEEP=-60;
t('the box holds the whole sea of the game with margin; what old clients hold is written down exactly',()=>{
  assert.deepEqual(plain(PN.OLD_BOUNDS),plain(PO.WORLD_BOUNDS),'OLD_BOUNDS is the released box');assert.equal(PO.Cap.Sea,undefined);assert.equal(PN.CAPS_X,PO.CAPS_X);
  const B=PN.WORLD_BOUNDS,L=tree(null),edge=L('lib/under/seaRegions.ts').SEA_EDGE,F=L('lib/town/simulation.ts').FLIGHT_BOUNDS;
  for(const [n,b] of [['the sea below',{minX:edge.x-edge.rx,maxX:edge.x+edge.rx,minZ:edge.z-edge.rz,maxZ:edge.z+edge.rz}],['the air above',F],['the sea as planned',{minX:-890,maxX:1270,minZ:-732,maxZ:710}]])
    assert.ok(b.minX*10-90>=B.minX&&b.maxX*10+90<=B.maxX&&b.minZ*10-80>=B.minZ&&b.maxZ*10+90<=B.maxZ,n+' fits: '+JSON.stringify(b));
  assert.ok((-.43-1-60.5)*10>=B.minY,'a swimmer on the deepest floor fits');assert.ok(B.minY<PN.ROOM_Y_MIN,'and lies below the heights of the rooms: the zone tells them apart');
  assert.ok(CORNERS.every(c=>!PO.clampPose([c.x*10,-14,c.z*10,0,0,Mode.Swim,Zone.Sea,0])),'every corner is outside the old box (else this test shows nothing)');
});

// ---------------------------------------------------------------- the four pairs
/** Down off the west coast and round the whole sea at the speed of the Current with a push, 60 m deep, then resting in a corner. */
const legs=[{x:-420,z:0,y:0},{x:-600,z:-200,y:DEEP},...CORNERS.map(c=>({...c,y:DEEP}))];
function swim(p,speed,route){let i=1,q={...route[0]};p.me.sea={...q,vx:0,vz:0};return dt=>{let left=speed*dt;const s=p.me.sea;while(left>0&&i<route.length){const g=route[i],dx=g.x-s.x,dy=g.y-s.y,dz=g.z-s.z,d=Math.hypot(dx,dy,dz);
      if(d<=left){s.x=g.x;s.y=g.y;s.z=g.z;left-=d;i++;continue;}const k=left/d;s.x+=dx*k;s.y+=dy*k;s.z+=dz*k;s.vx=dx/d*speed;s.vz=dz/d*speed;left=0;}if(i>=route.length)s.vx=s.vz=0;return i<route.length;};}
const results=[];
for(const r of ['old','new'])for(const mv of ['old','new'])for(const vw of ['old','new'])t(`${mv} client swims round the far sea, ${vw} client watches from the beach, ${r} relay`,()=>{
  ms+=10000;const R=relay(r),V=player(vw,R,'Vera'),N=player('old',R,'Nora'),M=player(mv,R,'Milo'),wide=r==='new'&&mv==='new'&&vw==='new';
  V.me.x=-300;V.me.z=0;N.me.x=-295;N.me.z=4;M.me.x=-420;M.me.z=0;M.me.y=-1.43;M.me.swim=true;play(R,[V,N,M],3);
  assert.equal(M.conn.caps&131072,r==='new'&&mv==='new'?131072:0,'Cap.Sea is agreed where both sides know it, nowhere else');
  for(const p of [V,N,M])assert.equal(p.conn.caps&65536,65536,`the ${p.v} client keeps Cap.Anim on the ${r} relay`);
  const go=swim(M,28,legs);let on=true,gap=0,quiet=0,last=null,worst=0,deepest=0,a=0;
  // Nora walks up and down beside Vera all the while: her news come in the same packets as Milo's
  const walk=()=>{a+=.02;N.me.x=-295+3*Math.sin(a);N.me.vx=3*Math.cos(a);N.me.yaw=N.me.vx>0?Math.PI/2:-Math.PI/2;
    const p=V.drawn.get(N.id),k=p?p.x:null;if(k!==null&&k===last)quiet+=.02;else quiet=0;last=k;gap=Math.max(gap,quiet);
    if(on){on=go(.02);if(wide&&a>1.5)worst=Math.max(worst,Math.hypot(V.sees(M).x-M.me.sea.x,V.sees(M).z-M.me.sea.z));}deepest=Math.min(deepest,V.sees(M)?.y??0);};
  let guard=0;while(on&&guard++<600)play(R,[V,N,M],1,walk);assert.ok(!on,'round it all');play(R,[V,N,M],16,walk);
  heardAll(V.e,vw,R);heardAll(N.e,'old',R);heardAll(M.e,mv,R);assert.equal(R.member(M.id).bad,0,'not one bad frame');assert.ok(gap<.6,`Nora never froze on Vera's screen (${gap.toFixed(2)} s)`);
  const at=V.sees(M),is=M.me.sea;assert.ok(at,'Vera sees Milo');
  if(wide){assert.ok(worst<21,`a friend at 28 m/s is never shown further off than three quarters of a second, in the sharpest turn (${worst.toFixed(1)} m)`);near(at,is,.2,'at rest in the far corner');
    const p=R.member(M.id).pose;assert.ok(Math.abs(p[1]/10-(-1.43+DEEP))<.1,'the relay has the true depth: '+p[1]/10);}
  else near(at,hold(is),.2,'held at the old border');
  assert.ok(Math.abs(at.y-SURFACE)<.11&&deepest>-3.4,`seen from the beach a diver is at the surface (${at.y.toFixed(2)}, deepest ${deepest.toFixed(2)})`);
  results.push([r,mv,vw,R.longestIn,Math.max(V.e.longest,N.e.longest,M.e.longest)]);
});

t('one who comes in while a friend floats still far out and deep sees them at once: where they are (new), at the old border (old)',()=>{
  for(const r of ['old','new'])for(const vw of ['old','new']){ms+=10000;const R=relay(r),M=player('new',R,'Milo');M.me.sea={x:1240,y:DEEP,z:-700,vx:0,vz:0};play(R,[M],16);
    const V=player(vw,R,'Vera');V.me.x=200;play(R,[M,V],.6);heardAll(V.e,vw,R);const at=V.sees(M),q=r==='new'&&vw==='new'?M.me.sea:hold(M.me.sea);assert.ok(at,'there within half a second');near(at,q,.2,`${vw} client, ${r} relay`);assert.ok(Math.abs(at.y-SURFACE)<.11);
    // and a new name (the whole roster row goes out again, with the spot)
    if(M.conn.rename)M.conn.rename('Mina');play(R,[M,V],.5);heardAll(V.e,vw,R);near(V.sees(M),q,.2,'after a new name');}
});

t('up again and home: no trace of the depth is left, on any pair',()=>{
  for(const r of ['old','new'])for(const vw of ['old','new']){ms+=10000;const R=relay(r),V=player(vw,R,'Vera'),M=player('new',R,'Milo');M.me.sea={x:-700,y:-35,z:300,vx:0,vz:0};play(R,[V,M],12);
    M.me.sea=null;M.me.x=-250;M.me.z=20;M.me.y=.2;M.me.swim=false;M.me.vx=M.me.vz=0;play(R,[V,M],8);near(V.sees(M),{x:-250,z:20},.2,'on the beach');assert.ok(Math.abs(V.sees(M).y-.2)<.06);assert.notEqual(V.sees(M).zone,Zone.Sea);heardAll(V.e,vw,R);}
});

t('the relay is replaced under open pages (a deploy, a roll-back, a deploy again): all come back by themselves, each time in the box that relay takes',()=>{
  ms+=10000;const V=player('new',relay('old'),'Vera'),M=player('new',V.R,'Milo'),N=player('old',V.R,'Nora'),all=[V,M,N];M.me.sea={x:1240,y:DEEP,z:-700,vx:0,vz:0};play(V.R,all,12);near(V.sees(M),hold(M.me.sea),.2,'before');
  for(const v of ['new','old','new']){const Q=relay(v);for(const p of all)p.swap(Q);play(Q,all,25);
    for(const p of all){assert.equal(p.conn.status,'live');heardAll(p.e,p.v,Q);assert.equal(Q.member(p.id).bad,0);assert.equal(p.conn.caps&131072,v==='new'&&p.v==='new'?131072:0,`${p.v} client, now on a ${v} relay`);}
    near(V.sees(M),v==='new'?M.me.sea:hold(M.me.sea),.2,'a new client, now on a '+v+' relay');near(N.sees(M),hold(M.me.sea),.2,'an old one');}
});

// ---------------------------------------------------------------- rooms and divers
const ROOMS=[5,6,7,8,32,41,42,43,44,45,46,47];
t('a diver is never read as in a room, a friend in a room never as a diver: by either version, as it is or held for an old client',()=>{
  const {heldPose}=tree(null)('multiplayer/relay/src/seaHold.ts');let n=0;
  for(const P of [PO,PN])for(let y=-650;y<=0;y++)for(const q of [0,1,2,...ROOMS,88,112,255])for(const mode of [Mode.Swim,Mode.Dive,Mode.Busy,Mode.Idle]){
    const b=[-8000,y,-7000,10,q,mode,Zone.Sea,0],h=heldPose(b);n++;
    assert.equal(P.roomOf(b),-1);assert.equal(P.roomOf(h),-1);assert.equal(PN.roomBoundsOk(b),true,'and is never dropped for standing outside a room');
    assert.ok(PO.clampPose(h),'an old client can read it');assert.ok(h[1]>=-32,'and sees them in the water, not under it: '+h[1]);assert.equal(h[6],Zone.Sea);}
  for(const P of [PO,PN])for(const room of ROOMS)for(const y of [-2,0,1.5]){const b=PN.roomBody([0,0,0,0,0,0,0,0],room,3,y,-2,1,Mode.Walk,0);
    assert.equal(P.roomOf(b),room);assert.equal(heldPose(b),b,'a friend in a room goes through untouched (the same array)');assert.equal(PN.seaTop(b[1],b[6]),b[1]);assert.ok(Math.abs(P.roomLocalY(b[1])-y)<.06);}
  // Whatever else is too deep for the old box (nobody sends it) goes above the rooms' heights, never into them.
  for(const zone of [0,1,2,Zone.Indoors])for(const q of ROOMS)for(const y of [-650,-500,-401]){const h=heldPose([0,y,0,0,q,Mode.Idle,zone,0]);assert.ok(PO.clampPose(h));assert.equal(PO.roomOf(h),-1,'zone '+zone+' y '+y);}
  assert.ok(n>4e4);
});
t('from a deep dive straight into a building: a door on the island for everybody, not a room at the bottom of the sea',()=>{
  for(const r of ['old','new'])for(const vw of ['old','new']){ms+=10000;const R=relay(r),V=player(vw,R,'Vera'),M=player('new',R,'Milo');M.me.sea={x:300,y:-35.5,z:-500,vx:0,vz:0};play(R,[V,M],12);
    const kept=R.member(M.id).pose;assert.equal(kept[1],r==='new'?-369:-14,'35 m down is in the rooms\' heights (an old relay is not told)');
    const store=V.L('lib/multiplayer/store.ts').partyStore,row=()=>store.get().members.find(m=>m.id===M.id);assert.equal(row().room,-1);assert.notEqual(row().presence,'indoors');assert.equal(V.run.roomCount(6),0);
    // the Museum opens over the sleeping island: its Activity is the wire's speed byte, Indoors the zone
    M.me.sea=null;M.me.activity=6;play(R,[V],0);M.conn.sample();play(R,[V],1);
    const p=R.member(M.id).pose;assert.equal(p[6],Zone.Indoors);assert.equal(PN.roomOf(p),-1,'a door, not a room: '+p);assert.equal(R.member(M.id).room,-1);assert.ok(p[1]>PN.ROOM_Y_MAX);
    assert.equal(R.core.summary().roomOob??0,0,'the relay did not drop it as a room pose out of its room');assert.equal(row().room,-1);assert.equal(row().presence,'indoors');heardAll(V.e,vw,R);
    // and now truly in the Museum: in its room for everyone; the island shows them gone in at a door, at the surface
    const seq=1e6+ms;R.take(M.e,JSON.stringify([C.Pose,seq,...PN.roomBody([0,0,0,0,0,0,0,0],6,2,0,3,0,Mode.Walk,1)]));play(R,[V],1);assert.equal(row().room,6);const at=V.sees(M);assert.ok(!at||at.zone===Zone.Indoors&&at.y>-29,'drawn at a door: '+JSON.stringify(at));heardAll(V.e,vw,R);}
});

// ---------------------------------------------------------------- strangers' worlds: sight, map cells; pings, balls
/** A bare socket that answers the offers as its version does (connection.ts: S.CapsX bits it knows, then S.Caps). */
function bare(v,R){let x=0;const P=proto[v],mask=v==='new'?P.CAPS_X_ALL:P.CAPS_X,world=R.core.world,e=ear(v),b={v,e,seq:0,say:m=>R.take(e,JSON.stringify(m)),pose:p=>b.say([C.Pose,++b.seq,...p]),of:k=>e.all.filter(m=>m[0]===k)};
  R.core.connect(e,false,{ipKey:null,held:false});b.say([C.Hello,1,LOOK,null,null]);for(const m of e.all.slice()){if(m[0]===S.CapsX)x=v==='new'?x|m[1]&mask:m[1]&mask;if(m[0]===S.Caps)b.say([C.Caps,m[1]&(world?P.CAPS_WORLD:P.CAPS_ALL)|x]);}
  b.id=e.all.find(m=>m[0]===S.Welcome)[2];return b;}
const at=(x,z,y=-14,mode=Mode.Swim,zone=Zone.Sea,flags=1)=>[Math.round(x*10),y,Math.round(z*10),0,0,mode,zone,flags];
/** Where a socket was last told `id` is: the newest of roster row, S.Joined, S.Poses and S.Live. */
const told=(b,id)=>{let p=null;for(const m of b.e.all){if(m[0]===S.Welcome)for(const i of m[7])if(i[0]===id)p=i[4]??p;if(m[0]===S.Joined&&m[1][0]===id)p=m[1][4]??p;if(m[0]===S.Left&&m[1]===id)p=null;
  if(m[0]===S.Poses)for(let i=2;i<m.length;i+=9)if(m[i]===id)p=m.slice(i+1,i+9);if(m[0]===S.Live)for(let i=0;i<m[2].length;i+=10)if(m[2][i]===id)p=m[2].slice(i+1,i+9);}return p;};
const steps=(R,sec)=>{const end=ms+sec*1000;while(ms<end){ms+=20;R.step();}};
t('the public island: two strangers out in a far corner see each other; an old tab by the old border sees them held there; map cells only as far as each can read',()=>{
  ms+=10000;const R=relay('new','world'),a=bare('new',R),b=bare('new',R),far=bare('new',R),old=bare('old',R),shore=bare('new',R);
  a.pose(at(-860,-700,-600));b.pose(at(-840,-690,-300));far.pose(at(-600,100,-450));old.pose(at(-490,100,40,Mode.Jetpack,Zone.Main));shore.pose(at(0,0,0,Mode.Walk,Zone.Main));steps(R,6);
  assert.deepEqual(told(a,b.id)?.slice(0,3),[-8400,-300,-6900]);assert.deepEqual(told(b,a.id)?.slice(0,3),[-8600,-600,-7000],'true, depth and all');
  assert.deepEqual(told(old,far.id)?.slice(0,3),[-5000,-14,1000],'110 m away over the old border: held on it, at the surface');assert.equal(told(old,a.id),null,'out of sight stays out of sight');assert.deepEqual(told(far,old.id)?.slice(0,3),[-4900,40,1000]);
  far.pose(at(-610,130,-460,Mode.Swim,Zone.Sea,0));steps(R,1);assert.deepEqual(told(old,far.id)?.slice(0,3),[-5000,-14,1300],'and they move along it');
  const cells=x=>plain(x.of(S.Map).at(-1)?.[1]??[]),cell=(x,z)=>[Math.floor(x/25),Math.floor(z/25)];
  steps(R,6);assert.ok(cells(shore).some(c=>c[0]===cell(-860,0)[0]&&c[1]===-28),'a new map shows the true cells: '+JSON.stringify(cells(shore)));assert.ok(!PO.parseServer(JSON.stringify([S.Map,cells(shore)])),'(which an old client could not read)');
  assert.equal(cells(old).reduce((n,c)=>n+c[2],0),4,'the old map counts everybody too, the far ones at its border: '+JSON.stringify(cells(old)));assert.ok(cells(old).some(c=>c[0]===-20&&c[1]===-24));
  for(const x of [a,b,far,old,shore])heardAll(x.e,x.v,R);
});
t('the tail of a motion (lean, stride) goes with the true spot only: never with one held at the border, where it would swim on the spot',()=>{
  ms+=10000;const R=relay('new'),far=bare('new',R),by=bare('new',R),n=bare('new',R),old=bare('old',R),tail=PN.encodeExt({yaw:1,pitch:.2,vx:20,vy:-3,vz:5,gait:2,act:0,actT:0,actF:0},new Array(PN.POSE_EXT_LEN).fill(0));
  const tails=(x,id)=>x.of(S.Live).filter(m=>{const e=m[4]??[];for(let i=0;i<e.length;i+=1+PN.POSE_EXT_LEN)if(e[i]===id)return true;return false;}).length,row=(x,id)=>x.of(S.Live).filter(m=>{for(let i=0;i<m[2].length;i+=10)if(m[2][i]===id)return true;return false;}).length;
  n.pose(at(-505,300));old.pose(at(-495,300));for(let k=0;k<20;k++){far.say([C.Pose,++far.seq,...at(-510-k*.5,300,-200,Mode.Swim,Zone.Sea,k?0:1),...tail]);by.say([C.Pose,++by.seq,...at(-490+k*.1,300+k*.3,-14,Mode.Swim,Zone.Sea,k?0:1),...tail]);steps(R,.2);}
  assert.ok(row(old,far.id)>3&&row(old,by.id)>10,'the old client hears of both');assert.ok(tails(old,by.id)>10,'with the tail inside its box');assert.equal(tails(old,far.id),0,'without it beyond');assert.ok(tails(n,far.id)>10&&tails(n,by.id)>10,'a new client gets both');heardAll(old.e,'old',R);heardAll(n.e,'new',R);
});
t('pings and balls from far out: true for new clients, on the old border for old ones, and from a new client to an old relay',()=>{
  ms+=10000;const R=relay('new'),a=bare('new',R),n=bare('new',R),old=bare('old',R);for(const [x,i] of [[a,0],[n,1],[old,2]])x.pose(at(i*2,0,0,Mode.Walk,Zone.Main));steps(R,1);
  a.say([C.Ping,0,12500,-7200]);a.say([C.Ball,3,-8000,-500,3000]);a.pose(at(-795,300,-300));steps(R,6);
  assert.deepEqual(n.of(S.Ping),[[S.Ping,a.id,0,12500,-7200]]);assert.deepEqual(old.of(S.Ping),[[S.Ping,a.id,0,10000,-6000]]);
  const ball=x=>x.of(S.Live).flatMap(m=>m[3]).slice(0,5);n.pose(at(-790,300,-14));old.pose(at(-500,300,0,Mode.Jetpack,Zone.Main));a.say([C.Ball,3,-7990,-500,3000]);steps(R,6);
  heardAll(n.e,'new',R);heardAll(old.e,'old',R);assert.deepEqual(ball(n).slice(1),[3,-7990,-500,3000].slice(0,4),'the ball where it is');
  for(const r of ['old','new']){ms+=10000;const Q=relay(r),A=player('new',Q,'Milo'),X=bare(r==='old'?'old':'new',Q);A.me.x=1200;A.me.z=700;play(Q,[A],1);A.conn.sendPing(0,1200,700);A.conn.sendPing(1,NaN,1e9);
    assert.deepEqual(X.of(S.Ping).map(m=>m.slice(2)),r==='old'?[[0,10000,6000],[1,0,6000]]:[[0,12000,7000],[1,0,7200]]);assert.equal(Q.member(A.run.you).bad,0);}
});
t('a relay that slept and woke with its sockets still knows who reads the grown sea (it offers nothing again)',()=>{
  ms+=10000;const R=relay('new','world'),a=bare('new',R),n=bare('new',R),old=bare('old',R);for(const x of [a,n,old])x.pose(at(-495,0));
  const notes=[a,n,old].map(x=>[x,JSON.parse(JSON.stringify(R.core.attachmentFor(x.e)))]);const Q=relay('new','world');for(const [x,note] of notes)Q.core.restoreMember(x.e,note);Q.core.restoredWorld();
  const say=(x,p)=>Q.take(x.e,JSON.stringify([C.Pose,++x.seq,...p]));ms+=6000;say(a,at(-600,10,-400));say(n,at(-590,0));say(old,at(-495,0));steps(Q,2);
  assert.deepEqual(told(n,a.id)?.slice(0,3),[-6000,-400,100]);assert.deepEqual(told(old,a.id)?.slice(0,3),[-5000,-14,100]);heardAll(n.e,'new',Q);heardAll(old.e,'old',Q);
});

// ---------------------------------------------------------------- speeds
t('every way to travel below, four reports a second: the relay takes each one, no jump, no lag; an old relay is never sent what it would refuse',()=>{
  for(const [name,v] of [['swimming',4.3],['the manta',12],['the submarine',17],['the sailfish',22],['the Current with a push and a swerve',28.6]])for(const r of ['new','old']){
    ms+=10000;const R=relay(r),M=player('new',R,'Milo'),W=bare(r==='new'?'new':'old',R);W.pose(at(0,0,0,Mode.Walk,Zone.Main));M.me.sea={x:-450,y:-20,z:-600,vx:0,vz:0};play(R,[M],8);
    const mem=R.member(M.id);let taken=0,no=mem.poseNo,warps=0,lag=0;const go=swim(M,v,[{x:-450,y:-20,z:-600},{x:-450+v*12,y:-20-Math.min(35,v*4),z:-600}]);
    play(R,[M],10,()=>{go(.02);if(mem.poseNo!==no){no=mem.poseNo;taken++;if(mem.pose[7]&1)warps++;}lag=Math.max(lag,Math.hypot(mem.pose[0]/10-M.me.sea.x,mem.pose[2]/10-M.me.sea.z));});
    assert.equal(mem.bad,0);if(r==='new'){assert.ok(taken>=36&&taken<=42,name+': four a second, got '+taken/10);assert.equal(warps,0,name+': never a jump');assert.ok(lag<=v*.3+.2,`${name}: the relay is ${lag.toFixed(1)} m behind`);}
    else{play(R,[M],12);near({x:mem.pose[0]/10,z:mem.pose[2]/10},hold(M.me.sea),.2,name+' on an old relay, at rest');assert.ok(mem.pose[1]>=-14,'an old relay hands poses to old tabs: it is not told the depth');}}
  // the check is wider in the sea only: on land and in the air it is what it was
  const p=(x,mode,zone)=>[x,0,0,0,0,mode,zone,0];for(let mode=0;mode<=13;mode++)for(const zone of [0,1,2,4])for(const d of [10,40,60,110,120,300,440,500,530,600])assert.equal(PN.speedOk(p(0,mode,zone),p(d,mode,zone),1000),PO.speedOk(p(0,mode,zone),p(d,mode,zone),1000));
  assert.equal(PN.speedOk(p(0,Mode.Swim,Zone.Sea),p(480,Mode.Swim,Zone.Sea),1000),false,'48 m in a second is refused in the sea too');
});

t('and it looks like swimming: shown at the real speed all the way (no stall, no jump), half a second behind',()=>{
  for(const v of [4.3,12,22,28]){ms+=10000;const R=relay('new'),V=player('new',R,'Vera'),M=player('new',R,'Milo');M.me.sea={x:-450,y:-30,z:-600,vx:0,vz:0};play(R,[V,M],8);
    let a=0,px=null,lo=9,hi=0,behind=0;const win=[];play(R,[V,M],14,()=>{a+=.02;M.me.sea.vx=v;M.me.sea.x+=v*.02;if(a<3)return;const x=V.sees(M).x;behind=Math.max(behind,Math.abs(x-M.me.sea.x)/v);
      if(px!==null){win.push(x-px);if(win.length>5)win.shift();if(win.length===5){const k=win.reduce((p,q)=>p+q,0)/.1/v;lo=Math.min(lo,k);hi=Math.max(hi,k);}}px=x;});
    assert.ok(lo>.85&&hi<1.2,`${v} m/s: shown at ${lo.toFixed(2)} to ${hi.toFixed(2)} of the real speed over any tenth of a second`);assert.ok(behind<.56,`${v} m/s: ${behind.toFixed(2)} s behind`);}
});

// ---------------------------------------------------------------- sizes and cost
t('sizes: the longest pose is far under the 512 bytes a relay reads, the fullest packets far under the 8192 a client reads',()=>{
  const B=PN.WORLD_BOUNDS,deep=[B.minX,B.minY,B.minZ,255,255,13,3,3],ext=PN.encodeExt({yaw:6.2,pitch:-1.5,vx:-40,vy:-40,vz:-40,gait:6.2,act:5,actT:1,actF:63},new Array(PN.POSE_EXT_LEN).fill(0));
  const pose=JSON.stringify([C.Pose,2147483647,...deep,...ext]);assert.ok(PN.parseClient(pose));assert.ok(pose.length<130,'a pose with its tail: '+pose.length);
  ms+=10000;for(const kind of ['party','world']){const R=relay('new',kind),n=kind==='party'?PN.PARTY_MAX:PN.WORLD_HARD,all=[];for(let i=0;i<n;i++)all.push(bare(i%5===4?'old':'new',R));
    for(let k=0;k<12;k++){ms+=250;all.forEach((x,i)=>x.say([C.Pose,++x.seq,-8900+i*3+k,-600,-7300+i*3,255,255,Mode.Swim,Zone.Sea,k?0:1,...(x.v==='new'?ext:[])]));for(let j=0;j<250;j+=20){ms+=0;}steps(R,.2);}
    const top=Math.max(...all.map(x=>x.e.longest));for(const x of all)heardAll(x.e,x.v,R);assert.ok(top<5200,`${kind} of ${n}, everyone in one far corner: longest packet ${top} bytes`);assert.ok(R.longestIn<130);results.push([kind+' of '+n,'','',R.longestIn,top]);}
});
t('cost of a tick: not one text more than the released relay while everybody is inside the old box; far out at most one more a friend, however many old tabs listen',()=>{
  const count=(v,x0,z0,y,mix)=>{ms+=10000;seed=7;const R=relay(v),all=[];for(let i=0;i<20;i++)all.push(bare(mix&&i%2?'old':v,R));let joins=0,sent=0;const real=Array.prototype.join;
    all.forEach((x,i)=>x.pose(at(x0+i*2,z0+i,y)));steps(R,1);for(const x of all){const f=x.e.send;x.e.send=q=>{sent+=q.length;f(q);};}
    for(let k=0;k<20;k++){all.forEach((x,i)=>x.pose(at(x0+i*2+k*.3,z0+i,y,Mode.Swim,Zone.Sea,0)));Array.prototype.join=function(...q){joins++;return real.apply(this,q);};try{steps(R,.2);}finally{Array.prototype.join=real;}}
    for(const x of all)heardAll(x.e,x.v,R);
    if(process.env.MP_SEA_SHOW){for(const x of all)x.e.send=()=>{};let best=1e9;for(let g=0;g<12;g++){let ns=0;for(let k=0;k<100;k++){all.forEach((x,i)=>x.pose(at(x0+i*2+Math.abs(k%100-50)*.3,z0+i,y,Mode.Swim,Zone.Sea,0)));ms+=200;const t0=process.hrtime.bigint();R.core.halfTick();R.core.tick();ns+=Number(process.hrtime.bigint()-t0);}best=Math.min(best,ns/100/1e6);}
      results.push([`party of 20, ${v} relay${mix?', every other one an old tab':''}${x0<-500?', far out and deep':''}:`,best.toFixed(3)+' ms a tick (best of 12 rounds of 100)']);}
    return {joins,sent};};
  const was=count('old',-300,0,-14),is=count('new',-300,0,-14);assert.equal(is.joins,was.joins,'texts built');assert.equal(is.sent,was.sent,'bytes sent');
  const far=count('new',-850,-700,-500),mix=count('new',-850,-700,-500,true);assert.equal(far.joins,was.joins,'all new and all far out: the same');assert.ok(mix.joins<=2*was.joins&&mix.joins>was.joins,`half of them old tabs: ${mix.joins} texts, ${was.joins} before`);
});

// ---------------------------------------------------------------- the wiring
t('the sea thrown away from below gives the island its swimmer back at the surface and still',()=>{
  ms+=10000;const R=relay('new'),M=player('new',R,'Milo');M.me.sea={x:-600,y:-50,z:0,vx:22,vz:5};play(R,[M],1);assert.ok(M.me.y<-50&&M.me.vx===22,'the depth and the speed down there');M.under.thrown();assert.equal(M.me.y,-1.43);assert.equal(M.me.vx,0);assert.equal(M.me.vz,0);
});
t('what this test plays is what the game wires: the same objects, the same sender, no connection where multiplayer is off',()=>{
  const s=fs.readFileSync(path.join(ROOT,'lib/under/isleRoom.ts'),'utf8'),town=fs.readFileSync(path.join(ROOT,'components/Town.tsx'),'utf8');
  assert.ok(s.includes("const friends=multiplayerEnabled()?partyConnection():null;"));assert.ok(s.includes('body=o.people?.()[0]')&&s.includes('SEA_LEVEL')&&tree(null)('lib/under/isleSeam.ts').SEA_LEVEL===-.43,'the island\'s figure, the island\'s sea level');
  assert.ok(/place\(at\.x,at\.z\);if\(glides\)flow\(S\);if\(body\)\{body\.rotation\.y=S\.yaw;body\.position\.y=SEA_LEVEL-1;/.test(s),'up again: at the surface and still (place); with free water above as fast as you really go on (owner, Dec 27 2026: one movement)');{const f=/const flow=\(S:\{vx:number;vz:number\}\)=>(\{.*?\});\n/.exec(s);assert.ok(f,'flow');for(const [vx,vz] of [[1.5,-1],[22,5],[0,0]]){const sea={v:{x:9,z:9}};new Function('S','sea',f[1])({vx,vz},sea);const v=Math.hypot(sea.v.x,sea.v.z),w=Math.hypot(vx,vz);assert.ok(Math.abs(v-Math.min(4,w))<1e-9&&sea.v.x*vz-sea.v.z*vx<1e-9,'never faster than one swims: '+v);}}
  assert.ok(town.includes('people:()=>[player.root,')&&town.includes('sea:{at:location,prev:previousLocation,seen:visualLocation,v:velocity,')&&/sentRoot\.position\.y=player\.root\.position\.y\+standDrop;.{0,200}return partyLocal\(liveJoin\.bodyAt\(matchBody\)\?\?location(?:\/\*[^*]*\*\/)?,sentRoot,velocity,rideRef\.current,water\.swimming/.test(town),'Town hands the sea and the sender the same swimmer');// Dec 29 2026: bodyAt is null outside a live match (tests/live-easy.cjs), so in the sea it is `location` as before; in a match friends see the player who wears my look
  assert.match(fs.readFileSync(path.join(ROOT,'lib/multiplayer/townBridge.ts'),'utf8'),/conn\.onBeforeBeat\(\(\) => \{ if \(core\.live && now\(\) - lastUpdateAt > SLEEP_SAMPLE_MS\) sendLocal\(now\(\)\); \}\);/,'which sends only while the island sleeps');
});
if(process.env.MP_SEA_SHOW)for(const r of results)console.log(r.join('  '));
console.log(`mp-sea-friends: ${groups} groups passed`);
