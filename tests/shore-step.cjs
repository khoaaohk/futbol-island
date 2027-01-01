// The step out of the water (Dec 31 2026): the body rises to the sand over some pictures, never in one. Runs Town.tsx's own lines.
'use strict';
const assert=require('assert'),s=require('fs').readFileSync(require('path').join(__dirname,'../components/Town.tsx'),'utf8'),i=s.indexOf("if(water.inWater&&rideRef.current==='walk'&&!rooftop.state.falling){shoreY=groundY;"),j=s.indexOf("player.root.rotation.order='YXZ'",i);assert(i>0&&j>i);
const make=()=>new Function(`let shoreY=NaN,shoreLift=0;const active=true;return (water,y,o={})=>{let groundY=y;const dt=o.dt??1/60,onOwnFeet=o.feet??true,rideRef={current:o.ride??'walk'},rooftop={state:{falling:!!o.falling,air:!!o.air}};${s.slice(i,j)}return groundY;};`)();
for(const fps of [30,60,120]){const f=make(),dt=1/fps;let y=f({inWater:true},-.4,{dt}),most=0,t=0;for(let k=0;k<fps;k++){const n=f({inWater:false},.03,{dt});most=Math.max(most,n-y);assert(n>=y-1e-9&&n<=.03+1e-9,'rises, never over');y=n;if(y<.01)t=(k+1)/fps;}
 assert(most<(fps===30?.15:.09),'step in one picture '+most.toFixed(3)+' at '+fps);assert(Math.abs(y-.03)<1e-9&&t<.35,'stands on the sand soon: '+t);}
{const f=make();f({inWater:true},-.4);assert.equal(f({inWater:false},3),3,'a jump of place is no step');}
{const f=make();f({inWater:true},-.4);assert.equal(f({inWater:false},.2,{air:true}),.2,'a jump or a flight out is left alone');}
{const f=make();f({inWater:true},-.4);f({inWater:false},.03);assert.equal(f({inWater:true},-.4),-.4,'back in at once');}
console.log('shore-step ok');
