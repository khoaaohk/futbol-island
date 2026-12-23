// NOTCH-WALK (Dec 22 2026, owner: "it should be easy to ride and walk around the island without any issues"; lib/town/notchWalk.ts).
// Between two things that stand closer together than a player is wide, the slide round the one led into the other and back: with the stick
// held the player shook to and fro by 3 to 6 cm a tick. Now they go round where a side leads out, else they rest.
//   1. Placed cases (no island): the old walk (?lag_notch=0) shakes in them, the new one does not; at rest nothing moves, the figure's feet and
//      its ball included; turning the stick, or the way opening, frees the player in that same tick; walks and rides without a notch are the same.
//   2. The island as players get it (new stadium): every third notch, walked into from three directions, the old walk and the new one from the same
//      start. FULL=1: every notch; STADIUM2=0: the island before the new stadium.
//      Then from every place where a player rests: the stick turned by 12, 20 and 45 degrees either way. Wherever the old walk gets on from there (10 cm
//      the way the stick points in half a second), the new one moves in that same tick and gets as far: resting never holds a player.
// "Shakes": three or more steps against the one before (tests/walk-regress.cjs), at the game's own 60 ticks a second. Run: node tests/walk-notches.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript'),T=require('three');
const base=path.resolve(__dirname,'..'),R=.32,TICK=1/60;
function loader(search){const cache=new Map(),window={location:{search}};return function load(file){file=path.resolve(base,file);for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file);const m={exports:{}};cache.set(file,m.exports);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,window,URLSearchParams,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?id.slice(2):path.join(path.dirname(file),id)):require(id)});cache.set(file,m.exports);return m.exports;};}
const world=q=>{const load=loader(q);load('lib/town/rowSlide.ts').installRowSlide();return {load,S:load('lib/town/simulation.ts')};};
const NEW=world(''),OLD=world('?lag_notch=0');
assert.ok(NEW.load('lib/lagSwitches.ts').lagOn('notch')&&!OLD.load('lib/lagSwitches.ts').lagOn('notch'),'?lag_notch=0 is the switch');
/** A walk of `secs` under stick(f): its places, the turns back, the way of its last second and how far that got. */
function walk(step,from,stick,secs=3){const p={x:from[0],z:from[1]},v={x:0,z:0},at=[[p.x,p.z]];let turns=0,lx=0,lz=0;const n=Math.round(secs*60);
 for(let f=0;f<n;f++){const [x,z]=stick(f);step(p,v,{x,z,sprint:false},f);const mx=p.x-at[f][0],mz=p.z-at[f][1];if(Math.hypot(mx,mz)>.005&&Math.hypot(lx,lz)>.005&&mx*lx+mz*lz<0)turns++;lx=mx;lz=mz;at.push([p.x,p.z]);}
 let way=0;for(let i=n-59;i<=n;i++)way+=Math.hypot(at[i][0]-at[i-1][0],at[i][1]-at[i-1][1]);return {at,v,turns,way,net:Math.hypot(at[n][0]-at[n-60][0],at[n][1]-at[n-60][1]),far:Math.hypot(p.x-from[0],p.z-from[1])};}
// ---------------------------------------------------------------- 1. placed cases, on a clear spot of the island (the spawn street)
const X=103,Z=-17,round=(x,z,r)=>({x:X+x,z:Z+z,w:2*r,d:2*r,cornerRadius:r}),board=(x,z,len,wide,deg)=>{const a=deg*Math.PI/180,t={x:Math.cos(a),z:Math.sin(a),hl:len/2,hw:wide/2};return {x:X+x,z:Z+z,w:2*(Math.abs(t.x)*t.hl+Math.abs(t.z)*t.hw),d:2*(Math.abs(t.z)*t.hl+Math.abs(t.x)*t.hw),turn:t};};
const placed=(W,obs,stick,secs,mode='walk',from=[0,0])=>walk((p,v,i,f)=>W.S.stepPlayer(p,v,i,TICK,typeof obs==='function'?obs(f):obs,mode),[X+from[0],Z+from[1]],typeof stick==='function'?stick:()=>stick,secs);
const up=[0,-1],turnBy=(s,deg)=>{const a=deg*Math.PI/180;return [s[0]*Math.cos(a)-s[1]*Math.sin(a),s[0]*Math.sin(a)+s[1]*Math.cos(a)];};
// The two things of six notches on the island, the stick pointing up (from: where they stand).
const CASES={'a trunk and a fence (-138,48)':[round(-.340,-2.323,.85),board(.790,-1.884,1.38,1.12,-163.1)],'a tank and a post (345,71)':[round(2.185,-3.836,3.1),board(-.457,-1.653,.62,.18,-124.6)],'two rocks (565,170)':[round(.397,-2.173,.727),round(-.438,-2.274,.836)],
 'two boards (348,-216)':[board(.775,-1.455,1.76,.52,-152.5),board(-.351,-1.642,.46,.22,-117.5)],'two benches (6,-215)':[board(.595,-1.465,1.34,.42,-148.9),board(-.622,-2.020,1.34,.46,-148.9)],'a corner of two blocks (571,127)':[board(-1.665,-3.506,4.98,2.82,-117.5),board(1.115,-1.966,2.66,1.74,-152.5)]};
let shook=0;for(const [name,obs] of Object.entries(CASES)){const o=placed(OLD,obs,up),n=placed(NEW,obs,up);if(o.turns>=3)shook++;
 console.log(name.padEnd(34),'old: turns',String(o.turns).padStart(3),'gets',o.far.toFixed(2),'| new: turns',n.turns,'gets',n.far.toFixed(2),n.way===0?'rests':'walks on');
 assert.ok(n.turns<3,`${name}: the player shakes (${n.turns} turns)`);assert.ok(!(n.net<.1&&n.way-n.net>.02),`${name}: at the end they neither walk nor rest`);assert.ok(n.way===0||n.far>o.far+3,`${name}: they get round it`);}
assert.equal(shook,Object.keys(CASES).length,'the old walk shakes in every one of these (else they prove nothing)');
// Rest: exactly still, and gone in the tick the stick turns or the way opens.
const V=CASES['a corner of two blocks (571,127)'];{const n=placed(NEW,V,up);assert.equal(n.way,0,'at rest the player does not move at all');assert.equal(Math.hypot(n.v.x,n.v.z),0,'nor has any speed');
 for(const deg of [90,-90,135,180]){const w=placed(NEW,V,f=>f<180?up:turnBy(up,deg),3.5);assert.ok(Math.hypot(w.at[181][0]-w.at[180][0],w.at[181][1]-w.at[180][1])>1e-4,`the stick turned by ${deg} degrees: moving in that same tick`);}
 const w=placed(NEW,f=>f<180?V:[],up,3.5);assert.ok(Math.hypot(w.at[181][0]-w.at[180][0],w.at[181][1]-w.at[180][1])>1e-4,'the way opens: moving in that same tick');
 const l=placed(NEW,V,f=>f<180?up:[0,0],3.5);assert.equal(l.way,0,'the stick let go: still');}
// The figure: its feet and its ball stand as still as with no stick at all (the camera follows the same place).
{const P=NEW.load('lib/graphics/player.ts'),figure=(W,stick)=>{const r=P.createPlayer('you','home',true,true);r.setDribbleFeel?.(true);const feet=['left-ankle','right-ankle'].map(n=>r.root.getObjectByName(n)),b=new T.Vector3(),c=new T.Vector3(),last=[];let feetWay=0,ballWay=0;
  const w=placed(W,V,f=>f<20?up:stick,4);for(let f=1;f<w.at.length;f++){r.update(w.at[f][0],w.at[f][1],TICK,f*TICK,false,{intentHeading:Math.PI,travelMode:'walk',dribbling:true});r.root.updateMatrixWorld(true);[...feet.map(n=>n.getWorldPosition(c).toArray()),r.dribbleContact(b).toArray()].forEach((q,i)=>{if(f>180){const d=Math.hypot(q[0]-last[i][0],q[1]-last[i][1],q[2]-last[i][2]);if(i<2)feetWay+=d;else ballWay+=d;}last[i]=q;});}
  r.dispose();return {feetWay,ballWay};};
 const idle=figure(NEW,[0,0]),n=figure(NEW,up),o=figure(OLD,up),f=q=>`feet ${(q.feetWay*100).toFixed(1)} cm, ball ${(q.ballWay*100).toFixed(1)} cm`;console.log('the last second in the corner | no stick:',f(idle),'| new:',f(n),'| old:',f(o));
 assert.ok(n.feetWay<=idle.feetWay+.03,'at rest the feet stand as without a stick');assert.ok(n.ballWay<=idle.ballWay+.03,'and so does the ball');}
// Nothing else changed: no notch, or not on foot.
{const same=(name,obs,stick,mode,from)=>{const a=placed(OLD,obs,stick,3,mode,from),b=placed(NEW,obs,stick,3,mode,from);assert.deepEqual(b.at,a.at,`${name}: the same walk as before`);};
 same('open ground',[],up);same('one rock, dead on',[round(0,-1.6,.6)],up);same('one rock, to the side',[round(.4,-1.6,.6)],up);same('a straight wall',[{x:X,z:Z-2,w:6,d:1}],turnBy(up,20));same('a turned board',[board(0,-1.8,3,.12,25)],up);
 for(const mode of ['scooter','bike','moped'])for(const [name,obs] of Object.entries(CASES))same(`${mode}, ${name}`,obs,up,mode,[0,2]);}
// ---------------------------------------------------------------- 2. the island
const gap=(x,z,o)=>{const dx=x-o.x,dz=z-o.z;if(o.turn){const t=o.turn,al=dx*t.x+dz*t.z,ac=dx*t.z-dz*t.x,a=Math.abs(al)-t.hl,c=Math.abs(ac)-t.hw;let g,na,nc;if(a>0&&c>0){g=Math.hypot(a,c);na=a/g;nc=c/g;}else if(a>c){g=a;na=1;nc=0;}else{g=c;na=0;nc=1;}if(al<0)na=-na;if(ac<0)nc=-nc;return {g,x:na*t.x+nc*t.z,z:na*t.z-nc*t.x};}
 const r=Math.min(o.cornerRadius,o.w/2,o.d/2),hx=o.w/2-r,hz=o.d/2-r,qx=dx-Math.max(-hx,Math.min(hx,dx)),qz=dz-Math.max(-hz,Math.min(hz,dz)),l=Math.hypot(qx,qz);return {g:l-r,x:l>1e-6?qx/l:1,z:l>1e-6?qz/l:0};};
/** The line a player's centre walks on when they touch o, a point every 4 cm. */
const outline=(o,d)=>{const P=[],arc=(x,z,r,a0,a1)=>{const n=Math.max(1,Math.ceil(r*(a1-a0)/.04));for(let i=0;i<n;i++){const a=a0+(a1-a0)*i/n;P.push([x+Math.cos(a)*r,z+Math.sin(a)*r]);}},line=(a,b)=>{const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.04));for(let i=0;i<n;i++)P.push([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]);};
 const t=o.turn,r=t?0:Math.min(o.cornerRadius,o.w/2,o.d/2),u=t?[t.x,t.z]:[1,0],hu=t?t.hl:o.w/2-r,hv=t?t.hw:o.d/2-r,R0=r+d,th=Math.atan2(u[1],u[0]),c=(a,b)=>[o.x+u[0]*a-u[1]*b,o.z+u[1]*a+u[0]*b];
 for(const [k,a,b] of [[0,1,1],[1,-1,1],[2,-1,-1],[3,1,-1]]){const q=c(a*hu,b*hv),a0=th+k*Math.PI/2;arc(q[0],q[1],R0,a0,a0+Math.PI/2);const [na,nb]=[[-1,1],[-1,-1],[1,-1],[1,1]][k],m=c(na*hu,nb*hv),e=a0+Math.PI/2,s=[Math.cos(e)*R0,Math.sin(e)*R0];line([q[0]+s[0],q[1]+s[1]],[m[0]+s[0],m[1]+s[1]]);}return P;};
(async()=>{const S2=process.env.STADIUM2!=='0',{loadIslandWorld}=require('../scripts/island-world-load.cjs'),{L,world:isle,obstacles}=await loadIslandWorld(base,{search:'?look=comic'+(S2?'&lag_stadium2=1':'')});L('lib/town/rowSlide.ts').installRowSlide();
 const S=L('lib/town/simulation.ts'),{notch}=L('lib/town/notchWalk.ts'),real={...notch},off=v=>Object.assign(notch,v?{rest:()=>false,step:()=>false,after(){}}:real),cells=new Map(),near=(x,z)=>cells.get(Math.floor(x/8)+':'+Math.floor(z/8))||[];
 for(const o of obstacles)for(let i=Math.floor((o.x-o.w/2-1)/8);i<=Math.floor((o.x+o.w/2+1)/8);i++)for(let j=Math.floor((o.z-o.d/2-1)/8);j<=Math.floor((o.z+o.d/2+1)/8);j++){const k=i+':'+j;(cells.get(k)||cells.set(k,[]).get(k)).push(o);}
 // Every place where the player's circle touches two round or turned things at once.
 const id=new Map(),notches=[];obstacles.forEach((o,i)=>{if(!o.dynamic&&(o.turn||o.cornerRadius>0)&&o.w>0&&o.d>0)id.set(o,i);});
 for(const [a,i] of id){const line=outline(a,R+.004),bs=new Set();for(const [x,z] of line)for(const o of near(x,z))if(id.get(o)>i&&Math.abs(o.x-a.x)<(o.w+a.w)/2+.7&&Math.abs(o.z-a.z)<(o.d+a.d)/2+.7)bs.add(o);
  for(const b of bs)for(let j=0,g0=gap(...line[line.length-1],b).g-R-.004;j<line.length;j++){const g=gap(...line[j],b).g-R-.004;if(g0<0!==g<0){const q=line[(j+line.length-1)%line.length],t=g0/(g0-g),x=q[0]+(line[j][0]-q[0])*t,z=q[1]+(line[j][1]-q[1])*t,m=gap(x,z,a),n=gap(x,z,b),sx=m.x+n.x,sz=m.z+n.z,l=Math.hypot(sx,sz),dot=m.x*n.x+m.z*n.z;
    if(l>.12&&dot<.996&&!near(x,z).some(o=>o!==a&&o!==b&&S.insideObstacle(x,z,o,R-.01)))notches.push({x,z,dx:-sx/l,dz:-sz/l,half:Math.acos(Math.max(-1,Math.min(1,dot)))/2});}g0=g;}}
 const travel=L('lib/town/rooftopTravel.ts').createRooftopTravel([...isle.buildings,...isle.walkSurfaces],obstacles,{x:0,z:0},isle.roofObstacles,()=>0,isle.landingExclusions,isle.canopies),go=(from,d)=>{travel.reset(...from);return walk((p,v,i)=>travel.update(TICK,p,v,i,'walk'),from,()=>d,2.5);};
 const c={walks:0,oldShakes:0,shakes:0,spot:0,oldOut:0,out:0,lost:0},bad=[],rests=[];for(const n of notches.filter((_,i)=>process.env.FULL||i%3===0))for(const q of [0,-.5,.5]){const d=[n.dx*Math.cos(n.half*q)-n.dz*Math.sin(n.half*q),n.dx*Math.sin(n.half*q)+n.dz*Math.cos(n.half*q)],b=[1.2,.8,.5].find(b=>!S.groundBlocked(n.x-d[0]*b,n.z-d[1]*b,near(n.x,n.z),R));if(!b)continue;const from=[n.x-d[0]*b,n.z-d[1]*b];
  off(true);const o=go(from,d);off(false);const w=go(from,d),out=r=>r.far>b+.6;if(w.way===0)rests.push([from,d]);c.walks++;c.oldShakes+=o.turns>=3;c.shakes+=w.turns>=3;const spot=w.net<.1&&w.way-w.net>.08;c.spot+=spot;c.oldOut+=out(o);c.out+=out(w);const lost=out(o)&&!out(w);c.lost+=lost;if(w.turns>=3||spot||lost)bad.push(`${from.map(v=>v.toFixed(2))} stick ${d.map(v=>v.toFixed(3))}: turns ${w.turns}${spot?', on the spot':''}, gets ${w.far.toFixed(2)} (old ${o.far.toFixed(2)})`);}
 console.log(`island (${S2?'new stadium':'before the new stadium'}): ${notches.length} notches, ${c.walks} walks | shake: old ${c.oldShakes}, new ${c.shakes} (on the spot ${c.spot}) | get through: old ${c.oldOut}, new ${c.out}, lost ${c.lost}`);bad.slice(0,12).forEach(b=>console.log('   ',b));
 assert.ok(notches.length>300,'the notches were found');assert.ok(c.oldShakes>c.walks*.3,'the old walk shakes there (else this proves nothing)');
 // Two may turn a third time on a long way round. On the steep side of the Summit (665,164) the slope code swings the stick itself in front of a fence: not a notch.
 assert.ok(c.shakes<=c.walks*.01,`walks that shake: ${c.shakes} of ${c.walks} (1 % allowed)`);assert.ok(c.spot<=1,'nobody shakes on the spot: '+c.spot);assert.ok(c.lost<=Math.ceil(c.walks*.005),'walks that got through before still do: lost '+c.lost);assert.ok(c.out>c.oldOut*1.5,'many more get through');
 // A small turn of the stick, from where a player rests; the old walk from that very place (with the slope code's memory of its side there).
 const turned={cases:0,free:0,held:[]},half=(p,v,d)=>{const x=p.x,z=p.z;let first=0;for(let f=0;f<30;f++){travel.update(TICK,p,v,{x:d[0],z:d[1],sprint:false},'walk');if(!f)first=Math.hypot(p.x-x,p.z-z);}return {first,far:Math.hypot(p.x-x,p.z-z),on:(p.x-x)*d[0]+(p.z-z)*d[1]};};
 for(const [from,d] of rests)for(const deg of [12,-12,20,-20,45,-45]){const to=turnBy(d,deg),p={x:from[0],z:from[1]},v={x:0,z:0},i={x:d[0],z:d[1],sprint:false};travel.reset(p.x,p.z);for(let f=0;f<150;f++)travel.update(TICK,p,v,i,'walk');const at=[p.x,p.z],n=half(p,v,to);
  off(true);const q={x:at[0],z:at[1]};travel.reset(...at);travel.update(TICK,q,{x:0,z:0},i,'walk');travel.reset(...at);const o=half({x:at[0],z:at[1]},{x:0,z:0},to);off(false);turned.cases++;if(o.on>.1){turned.free++;if(o.first>.002&&n.first<.0005||n.far<o.far-.1&&n.on<o.on-.1)turned.held.push(`${at.map(v=>v.toFixed(2))} stick ${d.map(v=>v.toFixed(3))} turned ${deg}: old ${o.on.toFixed(2)} m, new ${n.on.toFixed(2)} m`);}}
 console.log(`the stick turned a little: ${rests.length} resting players, ${turned.cases} turns of 12, 20 and 45 degrees, the old walk gets on in ${turned.free}, the new one held back in ${turned.held.length}`);turned.held.slice(0,8).forEach(b=>console.log('   ',b));
 assert.ok(rests.length>30&&turned.free>10,'players rest there, and a turn of the stick frees some in the old walk');assert.deepEqual(turned.held,[],'a small turn of the stick frees a resting player in that same tick');
 console.log('walk-notches ok');process.exit(0);})().catch(e=>{console.error(e.message.split('\n').slice(0,6).join('\n'));process.exit(1);});
