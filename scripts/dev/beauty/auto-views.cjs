// One clear view per building, worked out from the plan (walls, trees and tall props that would stand in the way are kept out of the line of sight): node scripts/dev/beauty/auto-views.cjs OUT.json ; dev only
const fs=require('fs');const {loadIslandWorld}=require('../../island-world-load.cjs');
(async()=>{const {world}=await loadIslandWorld(process.cwd(),{search:'?look=comic'}),B=world.buildings,A=(world.assets||[]).filter(a=>/palm|tree|bush|garden|umbrella|parasol|sign|lamp|vending/i.test(a.kind)),out={};
 const hit=(x0,z0,x1,z1,r)=>{const dx=x1-x0,dz=z1-z0;let lo=0,hi=1;for(const [o,d,a,b] of [[x0,dx,r[0],r[1]],[z0,dz,r[2],r[3]]]){if(Math.abs(d)<1e-6){if(o<a||o>b)return false;continue;}let t0=(a-o)/d,t1=(b-o)/d;if(t0>t1)[t0,t1]=[t1,t0];lo=Math.max(lo,t0);hi=Math.min(hi,t1);if(lo>hi)return false;}return true;};
 for(const b of B){let best=null;const R=Math.hypot(b.w,b.d)/2;
  for(const face of [0,1,2,3])for(const da of [-.62,.62,-.4,.4,-.2,.2])for(const k of [1,1.3,1.7]){const yaw=face*Math.PI/2+da,reach=(face%2?b.w:b.d)/2+Math.max(b.height*1.15,(face%2?b.d:b.w)*.95)*k,ex=b.x+Math.sin(yaw)*reach,ez=b.z+Math.cos(yaw)*reach;let cost=face*1.2+(k-1)*3+Math.abs(Math.abs(da)-.5)*2;
   for(const o of B)if(o!==b){if(ex>o.x-o.w/2-.6&&ex<o.x+o.w/2+.6&&ez>o.z-o.d/2-.6&&ez<o.z+o.d/2+.6)cost+=50;}
   for(const [tx,tz] of [[b.x,b.z],[b.x-b.w*.42,b.z],[b.x+b.w*.42,b.z],[b.x,b.z-b.d*.42],[b.x,b.z+b.d*.42]]){for(const o of B)if(o!==b&&hit(ex,ez,tx,tz,[o.x-o.w/2,o.x+o.w/2,o.z-o.d/2,o.z+o.d/2]))cost+=6;for(const a of A){const w=Math.max(a.visualW||a.w||.5,.5)*.45,d=Math.max(a.visualD||a.d||.5,.5)*.45;if(hit(ex,ez,tx,tz,[a.x-w,a.x+w,a.z-d,a.z+d]))cost+=/palm|tree/i.test(a.kind)?1.6:.7;}}
   if(!best||cost<best.cost)best={cost,face,v:[+ex.toFixed(1),Math.max(2.2,b.height*.32),+ez.toFixed(1),b.x,+(b.height*.46).toFixed(1),b.z,46]};}
  out[b.name]=best.v.map(n=>+n.toFixed(1));console.log(b.name,best.cost.toFixed(1),best.face);}
 fs.writeFileSync(process.argv[2],JSON.stringify(out,null,0));})();
