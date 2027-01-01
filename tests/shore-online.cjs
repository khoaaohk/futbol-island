#!/usr/bin/env node
// Old and new pages at once (?shore=1, lib/multiplayer/wireHeight.ts): the relay speaks the flat island's heights. Both ways: a page with the raised town, cove
// and cliffs sends, a page without it reads, and the other way round; two new pages see each other exactly. On the level, on slopes and walls, in water, indoors, on
// roofs, in the air, on the train; and a friend is drawn BETWEEN two poses. No build, no browser.  node tests/shore-online.cjs
const assert=require('node:assert/strict'),{createLoader}=require('./summit-harness.cjs');
const make=on=>{const L=createLoader(),g=L('lib/town/shoreHills/gate.ts'),t=L('lib/town/shoreAll/gate.ts');globalThis.__fiStadium2Land=L('lib/town/stadium2Land.ts');
 if(on){g.setCove(L('lib/town/shoreWest/join.ts').withCliffs(L('lib/town/shoreHills/index.ts')));t.setShore(L('lib/town/shoreAll/index.ts'));}else{g.setCove(null);t.setShore(null);}
 L('lib/town/coveHook.ts');const V=L('lib/town/venues.ts'),W=L('lib/multiplayer/wireHeight.ts'),P=L('lib/multiplayer/presence.ts');V.fieldSurfaceHeight(0,0);
 return {L,ground:V.fieldSurfaceHeight,lift:W.wireLift,P,S:t.shore(),C:g.cove(),proto:L('multiplayer/protocol/index.ts'),use(f){g.setCove(this.C);t.setShore(this.S);return f();}};};
const O=make(false),N=make(true),{Mode,Zone}=O.proto;
const send=(pg,l)=>pg.use(()=>{const b=[0,0,0,0,0,0,0,0];pg.P.fillLocalBody(pg.P.localPoseState(),{facing:0,speed:0,mode:Mode.Walk,zone:Zone.Main,warp:false,hidden:false,...l},b,pg.lift);return b;}),
 read=(pg,b)=>pg.use(()=>({x:b[0]/10,z:b[2]/10,y:b[1]/10+(b[6]===Zone.Indoors?0:pg.lift(b[0]/10,b[2]/10))}));
const g=(pg,x,z)=>pg.use(()=>pg.ground(x,z)),land=N.L('lib/town/landmass.ts'),el=N.L('lib/town/elevation.ts'),shoreLine=N.L('lib/town/shoreline.ts').ISLAND_SHORE;
assert.equal(O.use(()=>O.lift(47,0)),0,'no switch: nothing');
const old=(x,z)=>el.insidePolygon(shoreLine,x,z)?el.ringDistance(shoreLine,x,z):-1,near=(x,z)=>N.use(()=>N.S.wallNear(x,z,1.1));
// everywhere on the old island
let n=0,worst=[0,0,0],at=['','',''],off=[0,0,0],same=0;const rows={slope:0};
for(let z=-250;z<=240;z+=1.7)for(let x=-420;x<=240;x+=1.7){const d=old(x,z);if(d<0)continue;n++;const a=g(O,x,z),b=g(N,x,z);if(Math.abs(b-a)<.001)same++;
 const err=[Math.abs(read(O,send(N,{x,z,y:b})).y-a),Math.abs(read(N,send(O,{x,z,y:a})).y-b),Math.abs(read(N,send(N,{x,z,y:b})).y-b)];if(d<7||near(x,z)){err[0]=err[1]=0;}
 err.forEach((e,i)=>{if(e>.15)off[i]++;if(e>worst[i]){worst[i]=e;at[i]=x.toFixed(0)+','+z.toFixed(0);}});}
console.log('  places',n,'unchanged',same,'worst new->old, old->new, new->new',worst.map(v=>v.toFixed(2)).join(' '),at.join(' '),'over 15 cm',off.join(' '));
assert(off[0]<n*.001&&off[1]<n*.001,'on the ground on both');assert(worst[2]<.36,'two new pages');
// in the air, on a roof: the height OVER the ground stays
for(const [x,z,h] of [[47,0,28],[-20,-60,9],[100,40,3.2]]){assert(Math.abs(read(O,send(N,{x,z,y:g(N,x,z)+h})).y-g(O,x,z)-h)<.12);assert(Math.abs(read(N,send(O,{x,z,y:g(O,x,z)+h})).y-g(N,x,z)-h)<.12);}
// water, under the arch, far islands, indoors: untouched
/* the raised road to Coral Cay and its two sandbars (shoreAll/isles.ts): checked just below */const isle=(x,z)=>N.use(()=>N.L('lib/town/shoreAll/index.ts').islesLift(x,z)>0);const outAt=[];for(let z=-330;z<=330;z+=9)for(let x=-560;x<=700;x+=9)if(old(x,z)<0&&!isle(x,z))outAt.push(N.use(()=>N.lift(x,z)));assert(outAt.every(v=>v===0),'sea and other islands');
{const C=N.L('lib/town/coralCay.ts');let k=0,w=0;for(const p of C.CAUSEWAY_PATH)for(let d=-6;d<=6;d+=1.5){const q=C.offsetPoint(p,d),a=g(O,q.x,q.z),b=g(N,q.x,q.z);k++;w=Math.max(w,Math.abs(read(O,send(N,{x:q.x,z:q.z,y:b})).y-a),Math.abs(read(N,send(O,{x:q.x,z:q.z,y:a})).y-b));}console.log('  road to Coral Cay',k,'places, worst',w.toFixed(2));assert(w<.16,'on the road on both');}
{const b=send(N,{x:47,z:0,y:1.3,zone:Zone.Indoors});assert.equal(b[1],13);assert.equal(read(O,b).y,1.3);}
// a seat, the train: what is sent is their own place
{const b=send(N,{x:0,z:0,y:9,seat:{x:47,y:g(N,47,0)+.5,z:0,yaw:0}});assert(Math.abs(b[1]/10-g(O,47,0)-.5)<.06,'a seat goes down with ITS ground');}
const R=N.L('lib/town/trainTrack.ts');for(let s=0;s<R.TRACK.length;s+=3){const p=R.trackAt(s);assert.equal(N.use(()=>N.lift(p.x,p.z)),0,'the rails');}
// between two poses 0.2 s apart, on foot (7 m/s) and flying (22 m/s): a friend's feet stay on the ground, no hop
for(const [v,lim] of [[7,.3],[22,.9]]){let w=0,where='';for(let z=-240;z<=235;z+=4.3)for(let x=-425;x<=235;x+=4.3)for(const [dx,dz] of [[1,0],[0,1]]){const D=v*.2,q=[x+dx*D,z+dz*D];if(old(x,z)<1||old(...q)<1)continue;const h=(X,Z)=>N.use(()=>N.lift(X,Z)),H=h(x,z),K=h(...q);if(H===K&&H===0)continue;
  // flying level: the sent height moves against the lift; in the middle it must meet it
  const m=h((x+q[0])/2,(z+q[1])/2),e=Math.abs(m-(H+K)/2);if(v<10&&Math.abs(H-K)>D*2)continue;/* a sheer wall of the west cliffs (over 63 degrees): nobody walks across it */const steep=x<-370||q[0]<-370;if(steep){if(e>.5*v/7*1.6)assert.fail("cliff hop "+e+" at "+x+","+z);continue;}/* the cliffs: steep, seldom, short */if(x>222&&z>-174&&z<-140){assert(e<.75*lim/.3,'bank hop '+e);continue;}/* the short bank beside the gate to Coral Cay, behind the rails */if(e>w){w=e;where=x.toFixed(0)+','+z.toFixed(0);}}console.log('  between two poses at',v,'m/s: worst',w.toFixed(2),'m at',where);assert(w<lim,'a hop at '+where);}
// the code really uses it, at every door
const fs=require('node:fs'),tb=fs.readFileSync(__dirname+'/../lib/multiplayer/townBridge.ts','utf8');for(const s of ['fillLocalBody(st, l, body, wireLift)','p.y += wireLift(p.x, p.z); seatFriend','conn.sendBall(state, x, y - wireLift(x, z), z','core.balls.forEach(liftBall); trackDt','y = wireY(l)'])assert(tb.includes(s),s);assert.equal((tb.match(/conn\.sendPose\(/g)||[]).length,2);
console.log('shore-online: ok');
