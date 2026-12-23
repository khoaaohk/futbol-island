// GROUND-CAM-3 (Dec 23 2026): nobody shakes on the spot. With the stick held into a corner of things (a rock and a fence, two stalls) a moped was thrown
// to and fro by up to 0.5 m a tick, a walker by 6 cm, for as long as it was held (first seen on the Summit, (664.9,164.1)). Now they rest
// (lib/town/notchWalk.ts still). OFF=1 = the rides before it: fails. ST = grid in m, AREA=x0,z0,x1,z1. node tests/ride-shake.cjs (60 s)
const assert=require('node:assert/strict'),{groundWorld}=require('./lib/ground-world.cjs');
(async()=>{const C=await groundWorld(),{travel,L}=C,{installRowSlide}=L('lib/town/rowSlide.ts');installRowSlide();if(process.env.OFF)L('lib/town/notchWalk.ts').notch.still=()=>{};
 const seen=new Map();let runs=0,shake=0,step=+process.env.ST||20;const one=(m,x,z,a)=>{const p={x,z},v={x:0,z:0};travel.reset(x,z);let rev=0,lx=0,lz=0,q={...p};
  for(let i=0;i<100;i++){travel.update(1/30,p,v,{x:Math.sin(a),z:Math.cos(a),sprint:false},m,undefined,undefined);const dx=p.x-q.x,dz=p.z-q.z;if(i>40&&dx*lx+dz*lz<-1e-5)rev++;lx=dx;lz=dz;q={...p};}return [rev,p];};
 const areas=process.env.AREA?[process.env.AREA.split(',').map(Number)]:[[560,-20,760,260],[-70,-140,260,160]];
 for(const [x0,z0,x1,z1] of areas)for(const m of ['walk','moped','bike'])for(let x=x0;x<x1;x+=step)for(let z=z0;z<z1;z+=step){if(!travel.canLand(x,z))continue;for(let k=0;k<12;k++){const [r,p]=one(m,x,z,k*Math.PI/6+.1);runs++;if(r>8){shake++;const key=m+' '+p.x.toFixed(0)+','+p.z.toFixed(0);seen.set(key,Math.max(seen.get(key)||0,r));}}}
 console.log(runs+' runs of 3.3 s, shaking for 2 s: '+shake+' '+[...seen].slice(0,12).map(e=>e.join(' x')).join('; '));
 assert.ok(runs>3000);assert.ok(shake<=runs*.0015,shake+' of '+runs+' runs shake on the spot');console.log('ok');process.exit(0);})().catch(e=>{console.error(String(e.message||e));process.exit(1);});
