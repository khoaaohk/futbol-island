// Every sign can be read (Dec 30 2026, owner: "can't read the sign. we also need to audit all the signs and make sure they are not covered"): the
// clock's post ran through its own board. The real island is built; every flat face with writing on it (tests/lib/sign-faces.cjs) is looked at from
// 3 and 8 m, straight on and 35 degrees either side, from a player's eyes and from the lens behind them: nothing within .8 m may stand before the
// letters, none is mirrored or upside down, and the lettering lies on its own board. LIST=1 names what is left at an angle.
const assert=require('node:assert/strict'),{groundWorld}=require('./lib/ground-world.cjs'),S=require('./lib/sign-faces.cjs');
/** seen from 35 degrees: the frame, a leg or a neighbour may take this much */
const SIDE=.12;
(async()=>{const {scene,T}=await groundWorld('?look=comic&lag_stadium2=1'),F=S.signFaces(T,scene),K=S.signRays(T,scene);let n=0;const front=[],side=[],some=[],loose=[];
 for(const f of F){const w=f.name.slice(0,60)+' at '+f.c.toArray().map(v=>v.toFixed(1)).join(', '),a=K.seen(f,3),b=K.seen(f,8);if(!a)continue;n++;const m=a.map((x,i)=>Math.min(x.near,b[i].near)),q=Math.max(m[1],m[2]);
  if(m[0]>.03)front.push(w+' '+Math.round(m[0]*100)+' %');if(q>SIDE)side.push(w+' '+Math.round(q*100)+' %');else if(q>.03)some.push(w+' '+Math.round(q*100)+' %');
  if(/beach-signs|plaza-signs|harbour-signs|park-signs/.test(f.name)){let on=0;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const o=f.c.clone().addScaledVector(f.r,i*f.w*.4).addScaledVector(f.u,j*f.h*.4).addScaledVector(f.n,.05);if(K.R.ray(o.toArray(),f.n.clone().negate().toArray(),.6,.04,x=>x===f.mesh))on++;}if(!on)loose.push(w);/* a slatted crate has gaps, a bell post is narrow */}}
 const turned=F.filter(f=>f.mirrored||f.upside).map(f=>f.name.slice(0,60));console.log(n+' signs of '+F.length+' faces · covered from the front '+front.length+' · from the side '+side.length+' · a little at an angle '+some.length+' · without a board behind '+loose.length+' · mirrored or upside down '+turned.length);
 if(process.env.LIST)console.log([...some,...loose.map(x=>'no board: '+x)].join('\n'));
 assert.ok(n>=430,'the signs are found: '+n);assert.deepEqual(turned,[],'mirrored or upside down');assert.deepEqual(front.slice(0,12),[],'covered from the front');assert.deepEqual(side.slice(0,12),[],'covered from the side');assert.deepEqual(loose.slice(0,12),[],'letters without their board');console.log('signs-clear ok');
})().catch(e=>{console.error(String(e.stack||e).slice(0,900));process.exit(1);});
