// Jumps as numbers: speed / angle / wave against height, time, landing. node scripts/surf/jumps.cjs [players]
const {load}=require('./bundle.cjs');const {createRideSim,STEP}=load('lib/surf/rideSim.ts');const {PLAYERS,rng}=require('./players.cjs');
const f=(v,n=1)=>v.toFixed(n);
/** One thumb line: from the top, down until height `low`, then up with this much thumb until the lip. low = null: straight up from the middle. */
function line(level,low,push,seed=4,first=0,fly=null){/* first = go up to this height before the drop */const s=createRideSim({seed,level}),S=s.state;let mode=0,o=null,t=0,after=0;
 for(let i=0;i<120*70;i++){const go=S.phase==='ride'&&S.rideTime>.6;
  if(go&&!mode)mode=first?3:low===null?2:1;if(mode===3&&S.s>=first)mode=1;if(mode===1&&S.s<=low)mode=2;
  const m=S.phase==='air'&&fly?fly(S.pt,S.airTime-S.pt):{};s.step({x:m.x||0,y:S.phase==='ride'?mode===1?-1:mode===3?.8:mode===2&&!o?push:0:m.y||0,hold:!!m.g||!S.letGo&&S.eta<2.6&&S.eta>.05&&S.phase!=='ride'});
  if(S.phase==='ride'&&!o)t={v:S.v,th:S.th,D:S.D};
  if(S.phase==='air'&&!o)o={level,H:S.spec.H,Vp:S.spec.peelSpeed,v:t.v,th:t.th*57.3,D:t.D,top:S.airTop,time:S.airTime,y0:S.pos.y,top_:0};
  if(o&&S.phase==='air')o.top_=Math.max(o.top_,S.pos.y-o.y0);
  if(o&&S.phase!=='air'){o.end=S.phase==='fall'?'fall':S.air.q===2?'clean':'wobbly';o.slam=S.slam??0;o.v1=S.v;return o;}
  if(mode===2&&!o&&(after+=1/120)>5||S.phase==='kickout'||S.phase==='fall')return{level,H:S.spec.H,none:true,v:t.v||0};}
 return{level,H:S.spec.H,none:true,v:0};}
module.exports={line};
if(require.main===module){
 console.log('wave   line                    speed  x wave  angle   height  time   down with  slam  result');
 for(const level of [0,1,3])for(const [n,low,p,hi] of [['straight up, half thumb',null,.6],['straight up',null,1],['drop, turn, up',.25,1],['same, half thumb',.25,.6],['from high up: drop, turn, up',.25,1,.72]]){const r=line(level,low,p,4,hi);console.log(f(r.H).padEnd(6),n.padEnd(28),r.none?'no jump, v '+f(r.v):[f(r.v).padStart(5),f(r.v/r.Vp,2).padStart(6),f(r.th,0).padStart(7),f(r.top_,2).padStart(8),f(r.time,2).padStart(6),f(r.v1).padStart(8),f(r.slam,2).padStart(7),'  '+r.end].join(' '));}
 console.log('landing, from high up: drop, turn, up');const W=[['no trick',null],['one spin, done early',t=>t>.15&&t<.28?{x:1}:{}],['grab kept to the water',t=>({g:t>.3})],['spin started .5 s before the water',(t,l)=>l<.5&&l>.38?{x:1}:{}],['flip started .8 s before the water',(t,l)=>l<.8&&l>.68?{y:1}:{}],['flip started .4 s before the water',(t,l)=>l<.4&&l>.3?{y:1}:{}]];
 for(const level of [0,1,3])for(const [n,fly] of W){const r=line(level,.25,1,4,.72,fly);console.log(f(r.H).padEnd(6),n.padEnd(36),r.none?'no jump':[f(r.top_,2).padStart(6)+' m',f(r.time,2)+' s','slam '+f(r.slam,2),'speed after '+f(r.v1/r.Vp,2)+' x wave',r.end].join('  '));}
 for(const who of Object.keys(PLAYERS))for(const level of [0,1,3]){const a=[];for(let k=0;k<10;k++){const s=createRideSim({seed:k+3,level}),S=s.state,p=PLAYERS[who](rng(k+9));S.ball=s.mates.ball;let was='',v=0,th=0;for(let i=0;i<120*70;i++){if(S.phase==='ride'){v=S.v;th=S.th;}s.step(p(S));if(S.phase==='air'&&was!=='air')a.push([S.airTop,v/S.spec.peelSpeed,th*57.3,S.airTime]);was=S.phase;}}
  const q=(j,u)=>{const l=a.map(x=>x[j]).sort((x,y)=>x-y);return l.length?f(l[Math.floor(u*(l.length-1))],2):'-';};console.log(who.padEnd(8),'level',level,'jumps',a.length,' height p10/50/90',q(0,.1),q(0,.5),q(0,.9),' speed',q(1,.1),q(1,.5),q(1,.9),' angle',q(2,.1),q(2,.5),q(2,.9),' time',q(3,.1),q(3,.5),q(3,.9));}
}
