#!/usr/bin/env node
// The stations' boards fade as whole things when they stand between the lens and the player (lib/town/viewHole.ts addBoard; Khoa, Dec 31 2026: a loose post at West Beach station). The legs told by trainRunning.ts must be where
// railComic.ts built them: corners of the merged station paint stand around each foot and at each top. Node, under a minute.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{loadIslandWorld}=require('../scripts/island-world-load.cjs');
(async()=>{const {scene,L}=await loadIslandWorld(path.join(__dirname,'..'),{search:'?look=comic&lag_stadium2=1&shore=1'}),T=require('three'),v=new T.Vector3();
 const own=new T.Scene();L('lib/town/trainRunning.ts').createTrainRunning(own,null);const boards=[];own.traverse(o=>{if(/^train-board-/.test(o.name))boards.push(o);});assert.equal(boards.length,7);
 const legs=boards.filter(b=>!/-(sands|lily)$/.test(b.name)||assert.equal(b.userData.legs,undefined)).flatMap(b=>{assert.equal(b.userData.legs?.length,4,b.name);return b.userData.legs.map(l=>({...l,who:b.name,foot:0,head:0}));});
 scene.updateMatrixWorld(true);scene.traverse(m=>{const p=m.geometry?.attributes?.position;if(!m.isMesh||!p||p.isInterleavedBufferAttribute&&!p.data)return;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);for(const l of legs)if(Math.abs(v.x-l.x)<.09&&Math.abs(v.z-l.z)<.09){const h=v.y-l.y,top=l.h>2?l.h-.18:l.h;/* South's posters stand a step higher */if(h>-.06&&h<.3)l.foot++;if(h>top-.06&&h<top+.3)l.head++;}}});
 const bad=legs.filter(l=>l.foot<4||l.head<4);for(const l of bad)console.log('NO POST',l.who,l.x.toFixed(2),l.z.toFixed(2),l.y.toFixed(2),l.foot,l.head);assert.equal(bad.length,0);
 const V=L('lib/town/viewHole.ts'),n=V.SHADES.length,w=legs.filter(l=>l.who==='train-board-west').slice(0,2);for(const l of w)V.addBoard(l.x,l.y,l.z,l.h,l.r);
 /* the lens right behind the timetable, the player before it: both legs, feet and all, and the whole board are gone; then it comes back */const mx=(w[0].x+w[1].x)/2,mz=(w[0].z+w[1].z)/2,dx=w[1].z-w[0].z,dz=w[0].x-w[1].x,k=Math.hypot(dx,dz),q={x:0,y:0,z:0,w:1},c={x:mx+dx/k*2.4,y:w[0].y+2.2,z:mz+dz/k*2.4},p={x:mx-dx/k*2,y:w[0].y,z:mz-dz/k*2};
 for(let i=0;i<40;i++)V.stepShades(c,q,p,1/30,true);for(const l of w)for(const h of [.05,.4,1,1.5])assert.equal(V.shadeDrawn(l.x,l.y+h,l.z),0,`a stub at ${h} m`);assert.equal(V.shadeDrawn(mx,w[0].y+1.3,mz),0,'the board stays');
 for(let i=0;i<60;i++)V.stepShades({x:mx+60,y:5,z:mz},q,{x:mx+66,y:0,z:mz},1/30,true);assert.ok([-1,1].includes(V.shadeDrawn(w[0].x,w[0].y+1,w[0].z)));
 console.log('ok   '+legs.length+' legs at '+boards.length+' stops where they are told, a board in the way goes with its legs');process.exit(0);})().catch(e=>{console.error(e);process.exit(1);});
