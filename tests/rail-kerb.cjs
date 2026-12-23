// GROUND-CAM-3 (Dec 23 2026): the railway's decks over the sea have a kerb: drawn, and it always holds. node tests/rail-kerb.cjs
// Before, a walker or a moped went over the edge (at (487,-148.5): into the water beside the deck, hidden ~1 s) or was held, by the angle of the push.
const assert=require('node:assert/strict'),fs=require('node:fs'),{groundWorld}=require('./lib/ground-world.cjs');
(async()=>{const C=await groundWorld(),{L,T,scene,world}=C,A={...L('lib/town/trainLayout.ts'),...L('lib/town/railKerb.ts')},K=L('lib/town/trainTrack.ts'),TR=K.TRACK,P=A.trainLayout().profile;
 let n=0,bad=0;const ok=(name,f)=>{try{f();n++;console.log('ok   '+name);}catch(e){bad++;console.log('FAIL '+name+'\n     '+String(e.message).split('\n')[0]);}};
 const sea=[];for(let i=0;i<TR.n;i++)if(P.kind[i]===K.TrackKind.Sea&&P.kind[(i+1)%TR.n]===K.TrackKind.Sea)sea.push(i);
 const modes=[['walk',.3,2.2],['walk',.3,8],['ride',.5,8],['ride',.5,17]],DT=1/30;
 ok('every sea deck, both edges, 8 angles, 4 speeds: nobody on the deck goes past the kerb, and a push along it still moves',()=>{let runs=0,stuck=0;
  for(let j=0;j<sea.length;j+=3){const i=sea[j],t=[TR.tx[i],TR.tz[i]];for(const [m,r,v] of modes)for(let k=0;k<16;k++){const w=k*Math.PI/8+.2,dx=t[0]*Math.cos(w)+t[1]*Math.sin(w),dz=t[1]*Math.cos(w)-t[0]*Math.sin(w),p={x:TR.x[i],z:TR.z[i]};runs++;let far=0;
    for(let f=0;f<45;f++){const a={...p};p.x+=dx*v*DT;p.z+=dz*v*DT;const y=A.trainWalkHeight(a.x,a.z);A.kerbHold(a,p,y,r);far=Math.max(far,Math.hypot(p.x-TR.x[i],p.z-TR.z[i]));const h=K.trackNearest(p.x,p.z,6);
     if(!h||!A.trainDeckAt(p.x,p.z)&&!A.headTop(p.x,p.z)&&(P.kind[h.i]===K.TrackKind.Sea))assert.fail(m+' '+v+' m/s off the deck at '+p.x.toFixed(1)+','+p.z.toFixed(1));
     if(P.kind[h.i]!==K.TrackKind.Sea){far=99;break;}}
    if(Math.abs(Math.cos(w))>.3&&far<v*DT*45*.2)stuck++;}}
  assert.ok(runs>3000,runs);assert.equal(stuck,0,stuck+' of '+runs+' slid less than a fifth of the way');});
 ok('every bridge head: its shoulders hold too, and the way in from the land is open',()=>{for(const h of A.bridgeHeads())for(const r of [.3,.5])for(const v0 of [-1.7,-1,0,1,1.7]){
   const at=(u,v)=>({x:h.x+h.tx*u+h.tz*v,z:h.z+h.tz*u-h.tx*v}),p=at(-3,v0);let y=A.trainWalkHeight(p.x,p.z);for(let f=0;f<60;f++){const a={...p};p.x+=h.tx*.13;p.z+=h.tz*.13;A.kerbHold(a,p,y,r);y=A.trainWalkHeight(p.x,p.z);}
   const u=(p.x-h.x)*h.tx+(p.z-h.z)*h.tz;assert.ok(u>-.3,'stopped before the head at u '+u.toFixed(2));if(Math.abs(v0)<.4)assert.ok(u>4,'the middle is blocked at u '+u.toFixed(2));if(Math.abs(v0)>1.5)assert.ok(u<.4,'over the shoulder, u '+u.toFixed(2)+' v0 '+v0);}});
 ok('a jump goes over it, and so does somebody under a high deck',()=>{const i=sea[60],nx=TR.tz[i],nz=-TR.tx[i],a={x:TR.x[i]+nx*.7,z:TR.z[i]+nz*.7},y=A.trainWalkHeight(a.x,a.z);for(const h of [y+.5,y-2]){const p={x:TR.x[i]+nx*2,z:TR.z[i]+nz*2};assert.equal(A.kerbHold(a,p,h,.3),false);}});
 ok('who falls comes up beside the deck, never under it, never in a head\'s rocks',()=>{for(const i of sea)for(const o of [-2,-1.2,-.1,.1,1.2,2]){const p={x:TR.x[i]+TR.tz[i]*o,z:TR.z[i]-TR.tx[i]*o};A.besideDeck(p);const h=K.trackNearest(p.x,p.z,6);assert.ok(h.d>=A.DECK_HALF+.5,'d '+h.d.toFixed(2)+' at '+p.x.toFixed(0)+','+p.z.toFixed(0));}});
 ok('the kerb is drawn where it holds, along the whole deck',()=>{scene.updateMatrixWorld(true);const pts=new Set(),v=new T.Vector3();scene.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||!o.geometry?.attributes?.position)return;const q=o.geometry.attributes.position;for(let k=0;k<q.count;k++){v.fromBufferAttribute(q,k).applyMatrix4(o.matrixWorld);if(K.trackNearest(v.x,v.z,1.6))pts.add(Math.round(v.x*10)+','+Math.round(v.y*10)+','+Math.round(v.z*10));}});
  let miss=0;const has=(x,y,z)=>{for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let c=-1;c<2;c++)if(pts.has((Math.round(x*10)+a)+','+(Math.round(y*10)+b)+','+(Math.round(z*10)+c)))return true;return false;};
  for(let j=0;j<sea.length;j++){const i=sea[j];for(const s of [-1,1]){const k=(i+1)%TR.n,f=q=>has(TR.x[q]+TR.tz[q]*A.KERB*s,P.bed[q]+.2+A.KERB_H,TR.z[q]-TR.tx[q]*A.KERB*s);if(!f(i)&&!f(k))miss++;}}
  assert.ok(pts.size>1000,'no track found: '+pts.size);assert.equal(miss,0,miss+' of '+sea.length*2+' edges without a drawn kerb');});
 ok('the game uses it: every step on foot and on a ride, every fall into the sea',()=>{const t=fs.readFileSync(require('./lib/ground-world.cjs').base+'/components/Town.tsx','utf8');assert.ok(/kerb\?\.\(rampBefore,location,stairBefore/.test(t));assert.ok(/beside\?\.\(location\);water\.splashDown/.test(t));assert.ok(!/deckPush/.test(t));});
 console.log(bad?bad+' FAILED':n+' passed');process.exit(bad?1:0);})();
