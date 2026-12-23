// CONTACT-1 (Dec 22 2026): the one function that puts what stands on natural ground onto the DRAWN ground (lib/town/drawnFloor.ts, groundDrop.ts): its
// behaviour, without the island (1 s). The heights themselves against the island's meshes: tests/ground-contact.cjs.
const assert=require('node:assert/strict'),{load:L}=require('./lib/ts-load.cjs');
const F=L('lib/town/drawnFloor.ts'),{createGroundDrop}=L('lib/town/groundDrop.ts'),{fieldSurfaceHeight:walk}=L('lib/town/venues.ts');
let n=0;const t=(name,f)=>{f();n++;console.log('ok  ',name);};
// a lawn on the main island, level, with one path across it
const X=-60,Z=130;let x0=X,z0=Z;for(let x=-90;x<90;x+=10)for(let z=-60;z<150;z+=10)if(walk(x,z)===0&&walk(x+4,z)===0&&walk(x-4,z)===0&&Math.abs(createGroundDrop({surfaceAreas:[],roads:[]},[]).raw(x,z)-.112)<1e-6){x0=x;z0=z;}
const world={surfaceAreas:[{kind:'path',x:x0+2,z:z0,w:2,d:20}],roads:[]};
t('unset: every height comes back as it is (bakes, other pages, lag_contact=0)',()=>{F.setGroundDrop(null);assert.equal(F.drawnY(x0,z0,0),0);assert.equal(F.drawnFloor(x0,z0,0),0);});
const d=createGroundDrop(world,[]);F.setGroundDrop(d);
t('on the lawn 11.2 cm lower, on the path 3.75',()=>{assert.ok(Math.abs(d(x0-3,z0)-.112)<1e-4,String(d(x0-3,z0)));assert.ok(Math.abs(d(x0+2,z0)-.0375)<1e-4,String(d(x0+2,z0)));});
t('over the path\'s edge it is eased over half a metre of way, and no boot goes into the path',()=>{let last=d(x0-1,z0),way=0;for(let x=x0-1;x<x0+2;x+=.01){const v=d(x,z0);assert.ok(Math.abs(v-last)<.0045,'a step of '+(v-last)+' at '+x);if(Math.abs(v-last)>1e-6)way+=.01;last=v;if(x>x0+1.001)assert.ok(v<.0376,'in the path at '+x);}assert.ok(way>.2&&way<.55,'eased over '+way+' m');});
t('standing still never moves a body, and two on a spot stand at the same height',()=>{const a=F.drawnY(x0+.9,z0+.1,0);for(let i=0;i<50;i++){d(x0+i,z0-i);assert.ok(Math.abs(F.drawnY(x0+.9,z0+.1,0)-a)<1e-6);}});
t('a jump keeps its shape: its own height from half a metre up, rising all the way, and the landing meets the grass',()=>{const g=walk(x0-3,z0);let last=-1;for(let h=0;h<1;h+=.01){const y=F.drawnY(x0-3,z0,g+h);assert.ok(y>last,'not rising at '+h);last=y;if(h>=.5)assert.equal(y,g+h);}assert.ok(Math.abs(F.drawnY(x0-3,z0,g)-(g-.112))<1e-4);});
t('none of it well under the ground (the sea, the tunnel)',()=>{assert.equal(F.drawnY(x0-3,z0,-.43),-.43);});
t('on a deck 16 cm up: where the deck is; stepping up to it never sinks',()=>{F.setGroundDrop(d,(x,z)=>x>x0-3?.16:0);assert.equal(F.drawnFloor(x0-2,z0,.16),.16);assert.ok(Math.abs(F.drawnY(x0-2,z0,.16)-.16)<1e-6);let last=F.drawnY(x0-2,z0,.006);for(let h=.01;h<=.16;h+=.01){const y=F.drawnY(x0-2,z0,h);assert.ok(y>=last-1e-9);last=y;}F.setGroundDrop(d);});
t('the late table never moves somebody who stands: it comes in over three metres walked',()=>{const e=createGroundDrop(world,[]),at=()=>e(x0-3,z0),q=v=>Math.round(v*4);const a=at();e.table([q(x0-6),q(z0-4),24,32,0]);for(let i=0;i<3;i++)assert.ok(Math.abs(at()-a)<1e-6);e.walked(1.5);const half=at();assert.ok(half<a-.03&&half>.03,String(half));e.walked(1.6);assert.ok(Math.abs(at())<1e-6);});
t('a table that is there before anybody asks counts at once',()=>{const e=createGroundDrop(world,[]);const q=v=>Math.round(v*4);e.table([q(x0-6),q(z0-4),24,32,8]);assert.ok(Math.abs(e(x0-3,z0)-.04)<1e-6);});
t('it is cheap: under 1 microsecond a call where somebody has been, under 40 at new places',()=>{for(let i=0;i<2e4;i++)d(x0+i%20*.1,z0);let s=process.hrtime.bigint();for(let i=0;i<2e5;i++)d(x0+i%20*.1,z0);const again=Number(process.hrtime.bigint()-s)/2e5/1e3;s=process.hrtime.bigint();for(let i=0;i<4000;i++)d(-120+i%80*3,-150+(i/80|0)*3);const fresh=Number(process.hrtime.bigint()-s)/4000/1e3;console.log('       known '+again.toFixed(2)+' us, new '+fresh.toFixed(1)+' us');assert.ok(again<1&&fresh<40);});
F.setGroundDrop(null);console.log('drawn-floor: '+n+' ok');
