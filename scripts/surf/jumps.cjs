const {load}=require('./bundle.cjs');const W=load('lib/surf/waveShape.ts'),{createRideSim,STEP}=load('lib/surf/rideSim.ts');const {rng}=require('./players.cjs');
const seen={};for(let k=0;k<20;k++){const sim=createRideSim({spec:W.WAVE_PRESETS.green}),S=sim.state,r=rng(k+50);let t=0,x=0,y=0,h=false,o=null;
for(let i=0;i<120*120;i++){if((t-=STEP)<0){t=.1+r()*1.6;x=r()*2-1;y=r()*2-1;h=r()<.4;}sim.step({x,y,hold:h});const c=[S.pos.x,S.pos.y,S.pos.z,S.phase,S.waveNo,S.D,S.s,S.t];if(o&&o[4]===c[4]&&c[3]!=='fall'){const j=Math.hypot(c[0]-o[0],c[1]-o[1],c[2]-o[2]);const key=o[3]+'>'+c[3];if(j>.1&&(!seen[key]||seen[key].j<j))seen[key]={j:+j.toFixed(2),o:o.map(v=>v.toFixed?+v.toFixed(2):v),c:c.map(v=>v.toFixed?+v.toFixed(2):v)};}o=c;}}
console.log(JSON.stringify(seen,null,0).replace(/},/g,'},\n'));
