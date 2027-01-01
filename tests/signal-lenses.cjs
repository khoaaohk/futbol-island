// signal-lenses (Dec 30 2026; owner: "the lights are not looking correct"): every lens of every traffic light on the built island fills its ring, lies on
// it and under its visor, wherever the ground rules set the signal down; and crossing streets are never open together, as painted on those heads.
//   node tests/signal-lenses.cjs
const assert=require('node:assert/strict');const {groundWorld}=require('./lib/ground-world.cjs'),{drawnRays}=require('./lib/drawn-rays.cjs');
(async()=>{const W=await groundWorld('?look=comic&lag_stadium2=1'),{L,T,scene,world,traffic}=W,S=L('lib/town/trafficSignals.ts'),{SIGNAL_LENS:N}=L('lib/graphics/signalVisor.ts'),lamps=scene.getObjectByName('traffic-signal-lamps'),heads=world.signalHeads;
 const lamp=o=>o===lamps,R=drawnRays(T,scene,o=>/shadow|sky|cloud|ocean/i.test(o.name||'')),A=lamps.geometry.getAttribute('color'),shine=(o,t)=>lamp(o)&&A.getW(R.triOf(t).vert)===0;assert.ok(heads.length>=40,'the island has its signals');
 const bad=[];let rays=0;const near={};heads.forEach((h,i)=>{const s=Math.sin(h.yaw),c=Math.cos(h.yaw),at=(x,y,z)=>[h.x+x*c+z*s,h.y+y,h.z-x*s+z*c],go=(p,q,no)=>{rays++;const d=q.map((v,k)=>v-p[k]),l=Math.hypot(...d);return R.ray(p,d.map(v=>v/l),l+.02,1e-4,no);};
  for(let j=0;j<3;j++){const y=N.gap*(1-j),say=w=>bad.push(`${h.x},${h.z} lamp ${j}: ${w}`);
   for(let k=0;k<12;k++){const a=k/12*Math.PI*2+.13,X=Math.sin(a),Y=Math.cos(a),on=go(at(X*.2,y+Y*.2,1.2),at(X*.2,y+Y*.2,N.z),shine);if(!on||!lamp(on.m))say('covered at '+(k*30)+' deg');
    const ring=go(at(X*.27,y+Y*.27,1.2),at(X*.27,y+Y*.27,N.ring),lamp),z=ring?1.2-ring.t:0;if(!ring||z<N.ring-.02)say('no ring round it at '+(k*30)+' deg');else if(Y>.2&&z<N.ring+.05)say('no visor over it at '+(k*30)+' deg');
    /* the ring's face lies right behind the lens all round: nothing shows between the two */const b=go(at(X*.2,y+Y*.2,1.2),at(X*.2,y+Y*.2,N.z-.03),lamp);if(!b||Math.abs(1.2-b.t-N.ring)>.012)say('hangs off its ring at '+(k*30)+' deg');}
   const back=go(at(0,y,-1.2),at(0,y,N.z+.01),shine);if(back&&lamp(back.m))say('seen from behind');}});
 // as painted, two whole cycles over the town: all heads of a junction, north-south against east-west
 const LT=traffic.signals.lamps,seen=new Set(),still={vx:0,vz:0,reduced:true,onCrash(){}};let both=0,looks=0;for(let t=0;t<S.SIGNAL_CYCLE*2;t+=.1){traffic.update(.1,{x:60,y:40,z:-40},still);const open=new Map();heads.forEach((h,i)=>{const v=LT.shown[i];if(v<0||v===S.RED)return;const k=h.jx+','+h.jz,o=open.get(k)||open.set(k,new Set()).get(k);o.add(h.axis);if(v===S.GREEN)seen.add(k+h.axis);});looks++;for(const o of open.values())if(o.size>1)both++;}
 const need=new Set(heads.map(h=>h.jx+','+h.jz+h.axis));
 console.log(heads.length,'heads,',heads.length*3,'lenses,',rays,'rays: faults',bad.length,'·',new Set(heads.map(h=>h.jx+','+h.jz)).size,'junctions,',looks,'looks: crossing streets open together',both,'· streets that had their green',[...need].filter(k=>seen.has(k)).length+'/'+need.size,'· a lens has',lamps.geometry.index.count/3,'triangles');
 if(bad.length)console.log(bad.slice(0,8).join('\n'));assert.equal(bad.length,0);assert.equal(both,0);assert.ok([...need].every(k=>seen.has(k)));assert.ok(lamps.geometry.index.count/3<=30);console.log('signal-lenses ok');
})().catch(e=>{console.error(String(e.stack||e).slice(0,500));process.exit(1);});
