const {load}=require('./bundle.cjs');const {createRideSim,STEP}=load('lib/surf/rideSim.ts');
const T={upAlways:()=>({x:0,y:1,hold:false}),downAlways:()=>({x:0,y:-1,hold:false}),downHold:S=>({x:0,y:-1,hold:S.phase==='ride'||S.eta<2&&S.eta>0}),hold:S=>({x:0,y:0,hold:S.phase==='ride'||S.eta<2&&S.eta>0}),none:()=>({x:0,y:0,hold:false}),weave:S=>({x:0,y:Math.sin(S.time*3.2),hold:false})};
for(const n in T){const ev=[];let S;const sim=createRideSim({onEvent:e=>ev.push(e+'@'+(S?S.time.toFixed(1):0))});S=sim.state;let row='';
 for(let k=0;k<60*120;k++){sim.step(T[n](S));if(k%120===0&&S.time<46)row+=`${S.phase[0]}${S.D.toFixed(1)}/${S.s.toFixed(2)}/${S.v.toFixed(1)} `;}
 console.log('##',n,'\n',row,'\n',ev.slice(0,40).join(' '));}
