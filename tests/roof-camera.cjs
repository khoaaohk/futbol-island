// roof-camera (ROOF-4, Dec 30 2026; owner: "when walking on slanted roofs, it shows through"): the roof under the lens stays in the picture.
// On a pitched roof the house itself (one box without a height) counted as a wall as high as its ridge with the player in it: the arm went to its
// shortest and everything behind the player's back was cut away, the roof too. The real island and the real camera, no page:
//  1. every slanted roof, places every few metres, 8 headings, Behind you / Eye level / Side, desktop and phone: no floor is cut out of the picture
//     and the lens is over the roof; 2. walks down, up, along and over the ridge: the lens never jumps.
//   node tests/roof-camera.cjs                    FI_ONEARM=908ae5730 node tests/roof-camera.cjs: the arm of the release with the fault (fails)
const assert=require('node:assert/strict');const {cameraWorld}=require('./lib/walk-camera.cjs');
(async()=>{const W=await cameraWorld(),t=W.travel,S=W.L('lib/town/roofSlope.ts'),P=W.L('lib/town/roofPlanes.ts'),ROOFS=[...S.ROOF_ROWS.map(r=>[r[0],r[1],r[2],r[3],1]),...P.planesOf(t).filter(r=>r[2]>2&&(r[3]>2||!r[3])).map(r=>r[3]?[r[0],r[1],r[2],r[3],0]:[r[0],r[1],r[2]*2,r[2]*2,0])];const bad=[],hidden=[];
 for(const [view,phone,step] of [['behind',false,2],['behind',true,3],['eye',false,4],['side',false,4]]){const k=W.camera({view,phone});let n=0,cut=0,under=0,hid=0;
  for(const [x0,z0,w,d,kit] of ROOFS){const s=Math.max(step,Math.min(w,d)/3);for(let x=x0-w/2+.5;x<x0+w/2-.3;x+=s)for(let z=z0-d/2+.5;z<z0+d/2-.3;z+=s){const y=t.surface(x,z,99);if(y-t.soil(x,z)<1.7)continue;
   for(let q=0;q<8;q++){const p=k.at(x,z,q*Math.PI/4,y,2);n++;const lo=kit&&p.over<.15;if(p.cut>.02)cut++;if(lo)under++;if(p.hid&&kit&&view==='behind'){hid++;hidden.push([x.toFixed(1),z.toFixed(1),q*45,p.hid,p.one.slice(0,5).join()].join(' '));}if(p.cut>.02||lo)bad.push([view+(phone?' phone':''),+x.toFixed(1),+z.toFixed(1),q*45,+p.cut.toFixed(2),+p.over.toFixed(2)].join(' '));}}}
  console.log(view+(phone?' phone':''),n,'pictures on',ROOFS.length,'roofs: floor cut away in',cut,'· lens under the roof in',under,'· legs behind a ridge in',hid);}
 if(hidden.length)console.log(hidden.length,hidden.slice(0,+process.env.N||6).join('\n'));const share=bad.length;if(share)console.log(bad.slice(0,12).join('\n'));
 // walks over the pitched kits' roofs, eave to eave both ways, 60 pictures a second
 const k=W.camera();let worst=0,where='',steps=0,cuts=0;for(const r of S.ROOF_ROWS){if(!'ghl'.includes(r[4][0]))continue;for(const [ax,az] of [[1,0],[-1,0],[0,1],[0,-1]]){const L=(ax?r[2]:r[3])-1.2,f=Math.atan2(ax,az);let c=null;for(let u=0;u<L;u+=3.7/60){const x=r[0]+ax*(u-L/2),z=r[1]+az*(u-L/2),y=t.surface(x,z,99);if(!c)k.at(x,z,f,y,3);else{Object.assign(k.P,{x,y,z,f});k.draw(1/60);}
   const q=k.cam.position;if(c&&u>.6/* settled */){const m=Math.hypot(q.x-c.x-ax*3.7/60,q.y-c.y,q.z-c.z-az*3.7/60);steps++;if(m>worst){worst=m;where=r.slice(0,2)+' heading '+Math.round(f*57.3)+' after '+u.toFixed(1)+' m';}}c=q.clone();}
   if(k.picture().cut>.02)cuts++;}}
 console.log('walks:',steps,'steps, largest jump of the lens beyond the player\'s own way',(worst*100).toFixed(1),'cm,',where,'· ends with floor cut away',cuts);
 assert.ok(share<=0,share+' pictures on slanted roofs with the floor cut away or the lens under it');assert.ok(worst<.2,'the lens jumps '+worst.toFixed(2)+' m');assert.equal(cuts,0);console.log('roof-camera ok');
})().catch(e=>{console.error(String(e.message||e).slice(0,400));process.exit(1);});
