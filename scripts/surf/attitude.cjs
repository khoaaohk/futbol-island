// The board's attitude in a jump: pitch on the face one step before, at take-off, and against the flight path. node scripts/surf/attitude.cjs
const {load}=require('./bundle.cjs');const {createRideSim}=load('lib/surf/rideSim.ts');const deg=v=>v*57.3;
/** From this heading (rad) and speed (share of the wave's) right under the lip. */
function jump(level,th,sp){const s=createRideSim({seed:4,level}),S=s.state;let set=0,o=null,last=null;const pitch=()=>deg(Math.asin(S.nose.y)),roll=()=>deg(Math.acos(Math.min(1,Math.max(-1,S.normal.y))));
 for(let i=0;i<120*60;i++){if(S.phase==='ride'&&S.rideTime>1.6&&!set){set=1;S.D=.9;S.s=.8;}if(set===1&&S.phase==='ride'){S.v=S.spec.peelSpeed*sp;S.th=th;S.thRate=0;}
  const p0=pitch(),n0=[S.normal.x,S.normal.y,S.normal.z],y0=S.pos.y;s.step({x:0,y:S.phase==='ride'&&set===1?1:0,hold:!S.letGo&&S.eta<2.6&&S.eta>.05&&S.phase!=='ride'});
  if(S.phase==='air'){if(!o){o={H:S.spec.H,before:last??p0,at:pitch(),top:S.airTop,T:S.airTime,rows:[],worst:0,n:0,dp:0};}else{const v=(S.pos.y-y0)*120,a=(S.spec.peelSpeed*sp*Math.cos(th));o.dp=Math.max(o.dp,Math.abs(pitch()-p0));if(o.n===1)o.first=Math.abs(pitch()-p0);const q=o.rows.length;if(S.airU>=[.02,.2,.4,.6,.8,.98][q])o.rows.push(pitch().toFixed(0)+'/'+deg(Math.atan2(v,a)).toFixed(0)+' r'+roll().toFixed(0));}o.n++;}
  else if(o){o.end=S.phase==='fall'?'fall':S.air.q===2?'clean':'wobbly';o.slam=S.slam;return o;}last=set?pitch():null;}return o;}
module.exports={jump};
if(require.main===module){console.log('wave  heading speed   height time   pitch before > at take-off   biggest step   pitch / path (deg), roll from level, at 2 20 40 60 80 98 %   slam');
 for(const level of [0,1,3])for(const th of [1.1,.75,.45])for(const sp of [.95,1.8]){const r=jump(level,th,sp);console.log(r?[r.H.toFixed(1),' ',deg(th).toFixed(0).padStart(3),' ',sp.toFixed(2),'  ',r.top.toFixed(2),r.T.toFixed(2),'  ',r.before.toFixed(1),'>',r.at.toFixed(1),'  ',r.dp.toFixed(1),'  ',r.rows.join(' | '),'  ',r.slam.toFixed(2),r.end].join(' '):[level,th,sp,'no jump (too slow or too flat): slides along the lip'].join(' '));}}
