// ROOF-3 (Dec 22 2026): the new stadium's roof over its two inner stairs. It is drawn like the rest of the rim, but nothing carried a player there:
// unseen rails kept walkers and rides out, and no landing was allowed on it. lib/town/roofPlanes.ts STAIR_CAPS lays the floor and ends the rails,
// stadium2/flight.ts takes landings there from then on. Checked on the real island: before and after, on foot and on every ride, from the sky,
// and on the stairs below, which must not notice.
// Run: node tests/roof-caps.cjs      (FI_CAPS=off node tests/roof-caps.cjs: without the floor, fails)
const assert=require('node:assert/strict'),{groundWorld}=require('./lib/ground-world.cjs');
let failed=0;const ok=(name,fn)=>{try{const m=fn();console.log('ok   '+name+(m?': '+m:''));}catch(e){failed++;console.log('FAIL '+name+'\n     '+String(e&&e.message||e).split('\n').slice(0,3).join('\n     '));}};
(async()=>{const W=await groundWorld('?look=comic&lag_stadium2=1'),{L,world,travel:t}=W,st=t.state,Y=L('lib/town/stadium2/layout.ts'),F2=L('lib/town/stadium2/flight.ts'),{STAIR_CAPS}=L('lib/town/roofPlanes.ts'),P=Y.s2Params(),TOP=P.baseY+P.outer.top;
 const sides=Y.deckSides().filter(s=>Y.deckFrame(s).stairs).map(s=>{const S=Y.deckFrame(s).stair,a=Y.s2World(s,S.d0,S.a0,0),b=Y.s2World(s,S.d1,S.a1,0);return {id:s.id,x:(a.x+b.x)/2,z:(a.z+b.z)/2,w:Math.abs(a.x-b.x),d:Math.abs(a.z-b.z)};});
 const grid=(s,step,f)=>{for(let x=s.x-s.w/2+step/2;x<s.x+s.w/2;x+=step)for(let z=s.z-s.d/2+step/2;z<s.z+s.d/2;z+=step)f(x,z);};
 const rails=s=>world.roofObstacles.filter(b=>{const o=Math.max(Math.abs(b.x-s.x)-s.w/2,Math.abs(b.z-s.z)-s.d/2);return b.top>TOP+.05&&b.floor<TOP&&o>0&&o<.2&&b.w<=s.w&&b.d<=s.d;}).length;
 /** Every floor there is over the strip for someone at 5, 6, ... 12 m: what the people on the stairs stand on. */
 const below=()=>{const l=[];for(const s of sides)grid(s,.35,(x,z)=>{for(let h=4.2;h<13;h+=.75)l.push(t.surface(x,z,h));});return l;};
 /** A climb from the ring to the top of the stairs, the walker's height every frame. */
 const climb=()=>{const l=[];for(const s of sides){const f=Y.deckFrame(Y.sideById(s.id)).stair,o=Y.sideById(s.id);for(const dir of [1,-1]){const a=Y.s2World(o,(f.d0+f.d1)/2,dir>0?f.a0+.4:f.a1-.6,0),b=Y.s2World(o,(f.d0+f.d1)/2,dir>0?f.a1:f.a0,0),n=Math.hypot(b.x-a.x,b.z-a.z),p={x:a.x,z:a.z},v={x:0,z:0};
   t.reset(p.x,p.z,t.surface(p.x,p.z,dir>0?4.3:12.5));for(let i=0;i<360;i++){t.update(1/60,p,v,{x:(b.x-a.x)/n,z:(b.z-a.z)/n,sprint:false},'walk');l.push(st.height);}}}return l;};
 const land=(x,z)=>F2.s2LandAt(x,z,(a,b)=>t.canLand(a,b,Infinity));
 let before,climbed;
 ok('the table is the stadium\'s layout',()=>{assert.equal(sides.length,2);assert.equal(STAIR_CAPS.length,2);for(const s of sides)assert.ok(STAIR_CAPS.some(c=>[s.x,s.z,s.w,s.d,TOP].every((v,i)=>Math.abs(v-c[i])<.001)),s.id+' '+JSON.stringify([s.x,s.z,s.w,s.d,TOP]));});
 ok('it is drawn there: one slab of the roof, its top where the floor goes',()=>{const l=L('lib/town/stadium2/parts.ts').s2Parts().parts.filter(p=>p.kind==='box').map(p=>p.box);for(const c of STAIR_CAPS)assert.ok(l.some(b=>[b.x,b.z,b.w,b.d,b.y1].every((v,i)=>Math.abs(v-c[i])<.001)),JSON.stringify(c));});
 ok('before: no floor on it, three rails, nobody lands on it',()=>{for(const s of sides){grid(s,.5,(x,z)=>{assert.ok(t.surface(x,z,TOP)<12);assert.ok(!t.canLand(x,z,Infinity));});assert.equal(rails(s),3,s.id);const q=land(s.x,s.z);assert.ok(q&&Math.hypot(q.x-s.x,q.z-s.z)>1,'moved aside');}before=below();climbed=climb();assert.ok(Math.max(...climbed)>11.6,'the climb reaches the landing');});
 if(process.env.FI_CAPS!=='off')L('lib/town/roofSlope.ts').installRoofSlope(t,world);
 ok('a floor all over it, level with the rim beside it, no rail',()=>{let n=0;for(const s of sides){assert.equal(rails(s),0,s.id);for(let x=s.x-s.w/2+.05;x<s.x+s.w/2+3;x+=.25)for(let z=s.z-s.d/2-3;z<s.z+s.d/2+3;z+=.25){const X=s.id==='east'?x:2*s.x-x;n++;assert.ok(Math.abs(t.surface(X,z,TOP)-TOP)<.001,X.toFixed(2)+','+z.toFixed(2)+' '+t.surface(X,z,TOP));}}return n+' points';});
 for(const mode of ['walk','scooter','bike','moped'])ok(mode+': over it in eight directions, nothing in the way',()=>{let n=0,slow=9;for(const s of sides)for(let k=0;k<8;k++)for(const off of [-3,0,3]){const ux=Math.cos(k*Math.PI/4),uz=Math.sin(k*Math.PI/4),out=s.id==='east'?1:-1,from=5,x0=s.x+out*1,z0=s.z+off,p={x:x0-ux*from,z:z0-uz*from},v={x:0,z:0};
   // start on the rim (the outer 11 m of it or further along), never over the bowl
   if(out*(p.x-s.x)<-s.w/2+.9||t.hooks.at(p.x,p.z,TOP,.6)){p.x=x0;p.z=z0;}
   t.reset(p.x,p.z,TOP);let on=0;for(let i=0;i<150;i++){t.update(1/60,p,v,{x:ux,z:uz,sprint:false},mode);assert.ok(!st.falling&&!t.jump.active,'falls at '+p.x.toFixed(1)+','+p.z.toFixed(1));assert.ok(Math.abs(st.height-TOP)<.01,'height '+st.height);
    const inside=Math.abs(p.x-s.x)<s.w/2-1&&Math.abs(p.z-s.z)<s.d/2-.6;if(inside){on++;if(i>40)slow=Math.min(slow,Math.hypot(v.x,v.z));}
    if(out*(p.x-s.x)<-s.w/2+1||Math.abs(p.z-s.z)>s.d/2+6||out*(p.x-s.x)>10)break;}n+=on>0;}
  assert.ok(n>=40,'only '+n+' walks crossed it');assert.ok(slow>1.5,'slowed down to '+slow.toFixed(2)+' m/s on it');return n+' walks, never under '+slow.toFixed(1)+' m/s on it';});
 ok('from the sky: down where one asks for it',()=>{let n=0,lamps=0;for(const s of sides){const out=s.id==='east'?1:-1;grid(s,.5,(x,z)=>{if(out*(x-s.x)<-s.w/2+1)return;/* the parapet over the seats keeps its 0.85 m, as everywhere on the rim */if(!F2.s2WalkSurfaceAt(x,z)&&Y.s2RoofMasts().some(m=>Math.abs((m.x+m.hx)/2-x)<F2.S2_FLIGHT.mast.deep+.6&&Math.abs((m.z+m.hz)/2-z)<F2.S2_FLIGHT.mast.head+.6)){lamps++;return;}/* under a floodlight bank: nobody lands, as before */n++;const q=land(x,z);assert.ok(q&&Math.hypot(q.x-x,q.z-z)<.01,x.toFixed(2)+','+z.toFixed(2)+' '+JSON.stringify(q));assert.ok(Math.abs(t.surface(q.x,q.z,Infinity)-TOP)<.001);});}assert.ok(n>300&&lamps<120,n+' / '+lamps);return n+' points, '+lamps+' more are under a floodlight bank';});
 ok('the stairs below notice nothing',()=>{assert.deepEqual(below(),before);const c=climb();let d=0;c.forEach((v,i)=>{d=Math.max(d,Math.abs(v-climbed[i]));});assert.ok(d<.001,'the climb differs by '+d);return before.length+' floors, '+c.length+' frames of climbing';});
 if(failed)console.log(failed+' failed');else console.log('roof-caps: all ok');process.exit(failed?1:0);})();
