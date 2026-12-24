/** Even movement from picture to picture, whatever the time between two pictures is (owner on a phone, Dec 23: the dive shakes, the wave comes in jerks). */
const assert=require('assert'),{load}=require('../scripts/surf/bundle.cjs');
const {createRideSim}=load('lib/surf/rideSim.ts');
let q=5;const r=()=>(q=(q*16807)%2147483647)/2147483647;
for(const [name,gap] of [['60 a second',()=>1/60],['30 a second',()=>1/30],['a phone, 24 to 42 ms',()=>.024+.018*r()],['slow water',()=>1/60*.46],['slow water on a phone',()=>(.024+.018*r())*.46]])for(const dive of [false,true]){
 const sim=createRideSim({seed:5}),S=sim.state,i={x:0,y:0,hold:false,dive:false};while(S.time<(dive?.2:1))sim.update(1/60,i);if(dive){while(S.phase!=='duck'&&S.time<30){i.dive=S.duck.lead<1.4&&S.duck.lead>0;sim.update(1/60,i);}assert(S.phase==='duck');}
 let last=0,worst=0,n=0;const from=S.time;while(S.time-from<1&&S.phase===(dive?'duck':'sit')){const dt=gap(),t=S.time,sea=S.seaX,x=S.x;sim.update(dt,i);assert(Math.abs(S.time-t-dt)<1e-9,name+': time lost '+(S.time-t-dt));const v=(S.seaX-sea)/dt,rel=(S.x-x)/dt;if(n++>0&&Math.abs(S.x-x)<2)worst=Math.max(worst,Math.abs(v-last)/Math.max(1,Math.abs(v)));last=v;}
 assert(n>8,name+' too short '+n);assert(worst<.03,name+(dive?' dive':' wait')+': the speed of the sea jumps by '+(100*worst).toFixed(0)+' % between two pictures');console.log('ok',name,dive?'dive':'wait',n,(100*worst).toFixed(2)+' %');}
