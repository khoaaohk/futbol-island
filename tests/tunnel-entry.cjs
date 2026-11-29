// Entering / leaving the Summit tunnel is continuous (Nov 28 2026). Run: node tests/tunnel-entry.cjs
// Owner: "when entering the tunnel, there's a glitch right at the beginning ... the summit side. walking, riding, and train."
// What it was (frame strips: .claude/worktrees/_recovery-nov20/comic-look/audit/TUNNEL-ENTRY.md) and what this pins:
//  1. the lit tube's "camera inside" flag turned on at the portal POINT while the shader's mouth plane stands 0.12 m outside it: in
//     that slab the whole bore was discarded (a white / sky frame). The flag must lead the shader's plane.
//  2. the chase view's weight stepped (0 -> 0.09 at the track table's clamped end, and on walking in over the cutting's side) and
//     was fed back through the follow camera's ease (a whip). It is a continuous function of place, and a true share.
//  3. the camera hold switched on whole 1 m outside the mouth (a 0.9 m snap when leaning to a walkway) and re-aimed on float dust.
//  4. the train's seat / outside cameras only gathered in on a timer AFTER the nose was inside (through the cutting and headwall).
//  5. the comic bore (lib/town/tunnelComic.ts): one mesh, a bounded triangle count, soft pools, dark between the lamps.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
const ROOT=path.join(__dirname,'..'),src=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
(async()=>{
 const {L}=await loadIslandWorld(ROOT);const tt=L('lib/town/trainTrack.ts'),tw=L('lib/town/tunnelWalk.ts');
 const W=tt.TUNNEL.west,E=tt.TUNNEL.east,HW=tt.TUNNEL_HALF_WIDTH,B=tt.TUNNEL_BED,world=src('lib/town/trainWorld.ts'),ride=src('lib/town/trainRide.ts'),town=src('components/Town.tsx');
 const frames=[[W,tt.trackAt(W.s),1],[E,tt.trackAt(E.s),-1]],P=(f,u,v)=>({x:f[0].x+f[1].tx*f[2]*u+f[1].tz*v,z:f[0].z+f[1].tz*f[2]*u-f[1].tx*v});

 // ---- 1. the tube's inside flag leads the shader's mouth plane
 {const lead=+(/export const TUBE_IN_LEAD=([\d.]+)/.exec(world)||[])[1],plane=+(/\(p\.x-nx\*([\d.]+)\)\.toFixed\(3\)/.exec(world)||[])[1];
  assert(plane>0&&lead>plane+.1,`the inside flag turns on ${lead} m out, before the shader's mouth plane at ${plane} m out (a camera between them saw no bore at all)`);
  assert(/inside=inW>-TUBE_IN_LEAD&&inE>-TUBE_IN_LEAD&&lat<\(end\?TUNNEL_HALF_WIDTH:TUNNEL_HALF_WIDTH\+2\)/.test(world)&&!/inside=inW>-\.3&&inE>-\.3&&insideTunnel\(cam\.x,cam\.z\)/.test(world),'trainWorld: the flag is the two mouth planes + the arch outline, not the portal point');}

 // ---- 2. the chase weight: continuous along every way in, both mouths; 0 far out, 1 at the mouth; the same value as inside
 for(const f of frames){
  for(const v of [0,1.5,-2.6,3.2]){let prev=tw.approachK(P(f,-16,v).x,P(f,-16,v).z),worst=0;assert.equal(prev,0,'no chase view 16 m out');
   for(let u=-16;u<-.02;u+=.05){const p=P(f,u,v),k=tw.approachK(p.x,p.z);worst=Math.max(worst,Math.abs(k-prev));prev=k;}
   assert(worst<.02,`the weight changes under 0.02 per 5 cm walking in at v ${v} (worst ${worst.toFixed(3)}; it stepped 0 -> 0.09)`);}
  {const p=P(f,-1.4,0);assert(tw.approachK(p.x,p.z)>.999,'whole by the mouth');const t=tw.createTunnelWalk(),q=P(f,-1.25,0);assert(t.tryEnter(q,B+.3,'walk'));t.constrain(q,{x:0,z:0},1/60,false);assert(t.state.k>.999,'and the same inside: no step on entering');}
  // across the cutting's edge (walking in from the side, 4 m out): faded, never a step
  {let prev=0,worst=0;for(let v=7;v>=0;v-=.05){const p=P(f,-4,v),k=tw.approachK(p.x,p.z);worst=Math.max(worst,Math.abs(k-prev));prev=k;}assert(worst<.08,`in over the cutting's side: no step (worst ${worst.toFixed(3)})`);}
  // above the bore / past the plane without having entered: none (the hill over the tunnel is not the tunnel)
  {const p=P(f,6,0);assert.equal(tw.approachK(p.x,p.z),0);}}
 assert(/tunFollow\.on=true;tunFollow\.x=camera\.position\.x/.test(town)&&/if\(tunFollow\.on\)\{camera\.position\.set\(tunFollow\.x,tunFollow\.y,tunFollow\.z\);tunFollow\.on=false;\}/.test(town),'Town: the follow camera eases from its own last spot (the blend is a true share of the chase view)');
 assert(/!water\.inWater&&!trainRide\.active/.test(town),'Town: a train rider gets no walker chase view / camera hold');

 // ---- 3. the camera hold: gathered in over distance, idempotent, quiet on float dust
 {const t=tw.createTunnelWalk();
  for(const f of frames)for(const [v,y] of [[3,B+4.4],[-2.9,B+5.2],[0,B+6.6]]){let prev=null,worst=0;
   for(let u=-8;u<3;u+=.05){const p=P(f,u,v),c={x:p.x,y,z:p.z};t.clampCam(c);if(prev)worst=Math.max(worst,Math.hypot(c.x-prev.x,c.y-prev.y,c.z-prev.z)-.05);prev={...c};
    const again={...c};assert.equal(t.clampCam(again),false,'holding the held point moves nothing');}
   assert(worst<.12,`a camera coming in at v ${v}, ${(y-B).toFixed(1)} m up is gathered in (worst extra step ${worst.toFixed(3)} m; it snapped 0.9 m)`);}
  // a half-blended island camera (high, off to a side) 4 m out is left alone; inside the bore the hold is whole
  {const f=frames[0],p=P(f,tw.CLAMP_FROM+.01,9),c={x:p.x,y:B+17,z:p.z};assert.equal(t.clampCam(c),false);const q=P(f,3,5),d={x:q.x,y:B+9,z:q.z};assert.equal(t.clampCam(d),true);assert(d.y<=B+tw.SPRING+HW-tw.CAM_PAD+1e-6);}
  // float dust under CLAMP_EPS is not a move
  {const f=frames[0],lim=HW-tw.CAM_PAD,p=P(f,5,lim+tw.CLAMP_EPS/4),c={x:p.x,y:B+2,z:p.z};assert.equal(t.clampCam(c),false,'no re-aim for a hair over the limit');}}

 // ---- 4. the ride cameras gather in by distance, before the mouth
 {const seat=/SEAT_NEAR=\[(-?[\d.]+),(-?[\d.]+)\]/.exec(ride),tube=/TUBE_NEAR=\[(-?[\d.]+),(-?[\d.]+)\]/.exec(ride),back=+/CAM=\{out:[\d.]+,back:([\d.]+)/.exec(ride)[1],ahead=+/TUBE=\{ahead:([\d.]+)/.exec(ride)[1];
  assert(seat&&+seat[2]<=-(back+3)&&+seat[1]<+seat[2]-8,`the seat camera is all the way in ${-seat[2]} m before the mouth (its spot is ${back} m behind the rider), over 8 m+ of track`);
  assert(tube&&+tube[2]<=-(ahead+3)&&+tube[1]<+tube[2]-8,`the outside views are on the bore's line before the camera (${ahead} m ahead of the nose) reaches the mouth`);
  assert(!/springTo\(tight,inTunnelS/.test(ride)&&!/tubeOn\?1:0\)-tubeW\)\*\(1-Math\.exp\(-TUBE\.rate/.test(ride),'no timers at the mouth');
  assert(/tight\.x=inTunnelS\(wrapS\(s\)\)&&inTunnelS\(wrapS\(s-TRAIN_LENGTH\)\)\?1[^\n]*:Math\.max\(boreNear\(boreAxis\(pose\.x,pose\.z,axisOut\)\.u,SEAT_NEAR\[0\],SEAT_NEAR\[1\]\)/.test(ride)&&/tubeW=Math\.max\(boreNear\(bu\(wrapS\(s\+2\)\),TUBE_NEAR\[0\],TUBE_NEAR\[1\]\)/.test(ride),'trainRide: both by distance');
  let prev=0;for(let u=-40;u<=5;u+=.1){const k=tw.boreNear(u,-24,-9);assert(k>=prev-1e-12&&k-prev<.02,'boreNear: monotonic, no step');prev=k;}assert.equal(prev,1);
  // boreAxis: metres in from the nearer mouth, both ends, and off the axis
  {const a=tw.boreAxis(P(frames[0],-5,2).x,P(frames[0],-5,2).z);assert(Math.abs(a.u+5)<1e-6&&Math.abs(a.v-2)<1e-6);const b=tw.boreAxis(P(frames[1],-7,-1).x,P(frames[1],-7,-1).z);assert(Math.abs(b.u+7)<1e-6&&Math.abs(b.v-1)<1e-6);}}

 // ---- 5. the comic bore: into the tube's one mesh, bounded, soft
 {const tc=L('lib/town/tunnelComic.ts');let quads=0,bad=0;const niches=tc.boreNiches(W.s,E.s);
  const at=(s,v,y)=>[s,y,v],quad=(a,b,c,d)=>{quads++;// a wall block (v = ±HW, under the springing) must not cover a niche's opening
   const pts=[a,b,c,d];if(pts.every(p=>Math.abs(Math.abs(p[2])-HW)<1e-9&&p[1]<=2.4+1e-9)){const side=Math.sign(a[2]),s0=Math.min(...pts.map(p=>p[0])),s1=Math.max(...pts.map(p=>p[0])),y0=Math.min(...pts.map(p=>p[1]));
    for(const n of niches)if(n.side===side&&s1>n.s-tc.BORE.nicheHalf+.01&&s0<n.s+tc.BORE.nicheHalf-.01&&y0<tc.BORE.nicheTop-.01&&s1-s0>.5)bad++;}};
  const st=tc.buildComicBore({sW:W.s,sE:E.s,HW,SPR:2.4,at,quad});
  assert.equal(st.quads,quads);assert(st.niches>=6&&st.ribs>=14&&st.streaks>=4,`niches ${st.niches}, ribs ${st.ribs}, streaks ${st.streaks}`);assert.equal(bad,0,'the wall courses are cut out at every niche');
  assert(quads*2<16000,`the comic bore stays one of the cheapest views: ${quads*2} triangles in the tube's one mesh (budget 16000)`);
  for(const n of niches)for(let s=W.s+tc.BORE.ribFirst;s<E.s;s+=tc.BORE.ribStep)assert(Math.abs(s-n.s)>tc.BORE.nicheHalf+.3,'no rib through a niche');
  const Lt=tc.BORE_LIGHT;assert(Lt.amb<=.4&&Lt.ambNight<Lt.amb,'dark between the lamps (a tunnel), darker at night');assert(Lt.pool[1]>=16&&Lt.core[1]>=2&&Lt.knee[0]>0,'a wide pool with no edge over a soft bloom, soft-kneed (not a harsh disc)');assert(Lt.mouthReach>=8,'the daylight reaches in from each mouth');
  assert(/if\(CB\)boreStats=buildComicBore\(\{sW:W\.s,sE:E\.s,HW,SPR,at:A,quad\}\)/.test(world)&&/'train-tunnel-lit'\+\(CB\?'-comic':''\)/.test(world)&&/const litTube=tunnelOn\(\)\|\|comic,CB=comic&&comicBoreOn\(\)/.test(world),'trainWorld: the comic bore goes into the lit tube (comic only; &tunnel=0 = the lit tube before it)');
  console.log(`tunnel-entry: ok (comic bore ${quads*2} triangles, ${st.niches} niches, ${st.ribs} ribs, ${st.streaks} streaks)`);}
})().catch(e=>{console.error(e);process.exit(1);});
