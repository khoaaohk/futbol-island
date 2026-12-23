// GROUND-4 (Dec 23 2026; owner: "It should be easy to ride and walk around the island without any issues"): gaps that look open are open, slits are shut, and a
// quest board is a thing. Node, the game's own world (about 20 s, 1.5 GB): node tests/narrow-ways.cjs
const assert=require('node:assert/strict'),{groundWorld}=require('./lib/ground-world.cjs');
(async()=>{const C=await groundWorld(),{L,S,V,obstacles,travel}=C,W=L('lib/town/rowSlide.ts');W.installRowSlide();let n=0,bad=0;const ok=(name,f)=>{try{f();n++;console.log('ok   '+name);}catch(e){bad++;console.log('FAIL '+name+'\n     '+String(e.message).split('\n')[0]);}};
 /** m along (ux, uz) in 2.5 s from 3 m before the spot; back: how often the walker went backwards */
 const go=(x,z,ux,uz,dt=1/30,secs=2.5)=>{const p={x:x-ux*3,z:z-uz*3},x0=p.x,z0=p.z,v={x:0,z:0};travel.reset(p.x,p.z);let back=0,l=0;for(let i=0;i<secs/dt;i++){travel.update(dt,p,v,{x:ux,z:uz,sprint:false},'walk');const g=(p.x-x0)*ux+(p.z-z0)*uz;if(g<l-1e-4)back++;l=g;}return {g:l,back,p};};
 const D=Math.SQRT1_2;
 for(const dt of [1/60,1/30])ok('the gaps that look open let the walker through, both ways, at '+Math.round(1/dt)+' steps a second',()=>{
  for(const [x,z,ux,uz,what] of [[213,194.9,1,0,'a crate 2 cm into the way'],[509.4,191.5,0,-1,'the terrace rock, 3 cm'],[594.2,-78.5,0,-1,'the station post, 19 cm'],[115.5,-226,-D,-D,'beach chair and parasol'],[574,-91,-1,0,'the stilt house porch']])
   for(const s of [1,-1]){const r=go(x,z,ux*s,uz*s,dt);assert.ok(r.g>5.2,`${what} (${x},${z}) way ${s}: ${r.g.toFixed(1)} m`);assert.ok(r.back<=2,`${what}: ${r.back} steps back`);}});
 ok('slits too narrow for the player are shut, and nobody shakes in front of them',()=>{for(const [x,z] of [[105.75,-26.27],[625.05,81.55],[693.13,-81.58]])assert.ok(S.groundBlocked(x,z,C.near(x,z,1),.02),x+','+z);
  for(const [x,z] of [[106,-26],[624.7,82.2],[692.7,-82.2]])for(const s of [1,-1])assert.ok(go(x,z,D*s,(x>690?D:x>600?-D:D)*s).back<=2,x+','+z);});
 // the rule by itself, on a clear street
 const X=103,Z=-17,box=(x,z,w,d)=>({x:X+x,z:Z+z,w,d}),run=(obs,x0,dt=1/60,secs=3,ix=0)=>{const p={x:X+x0,z:Z-1.5},v={x:0,z:0};let back=0,lx=p.x,dir=0;for(let i=0;i<secs/dt;i++){S.stepPlayer(p,v,{x:ix,z:1,sprint:false},dt,obs,'walk');const d=Math.sign(Math.round((p.x-lx)*1e4));if(d&&dir&&d!==dir)back++;if(d)dir=d;lx=p.x;for(const o of obs)assert.ok(!S.insideObstacle(p.x,p.z,o,.3),'inside');}return {x:p.x-X,z:p.z-Z,back};};
 ok('a corner that catches the walker by up to 0.25 m is stepped round; the middle of a wall stops them',()=>{const wall=[box(3,2,6,1)];/* its end at x = 0 */
  for(const c of [.02,.1,.2]){const r=run(wall,-.32+c);assert.ok(r.z>2.8,`caught by ${c}: got to ${r.z.toFixed(2)}`);assert.equal(r.back,0);}
  for(const c of [.32,1,3]){const r=run(wall,-.32+c);assert.ok(r.z<1.2,`${c} m behind the end: ${r.z.toFixed(2)}`);assert.ok(Math.abs(r.x-(-.32+c))<.01,'moved aside at '+c);}});
 ok('not into a gap that is too narrow: a wall 0.5 m beside the corner stops the walker, still',()=>{const r=run([box(3,2,6,1),box(-3.5,2,6,1)],-.2);assert.ok(r.z<1.2);assert.ok(r.back<=1);});
 ok('every quest board is solid where it is drawn, and the camera\'s arm sees it with its height',()=>{const J=L('lib/town/jobs/jobCatalog.ts').JOBS,K=L('lib/town/camViews/core.ts'),A=L('lib/town/camViews/oneArm.ts');
  const ctx={obs:K.boxGrid(obstacles.filter(o=>!o.noCam)),ground:(x,z)=>travel.surface?.(x,z,99)??V.fieldSurfaceHeight(x,z)};assert.ok(J.length>=14);
  for(const j of J){const {x,z,yaw}=j.board,o=obstacles.find(b=>Math.abs(b.x-x)<.01&&Math.abs(b.z-z)<.01&&Math.max(b.w,b.d)>2.8);assert.ok(o,'no box at '+j.id);assert.equal(o.d>o.w,Math.abs(Math.sin(yaw))>.5,'turned wrong: '+j.id);assert.ok(!o.noCam);assert.equal(o.height,2.4);assert.ok(A.oneSees(o,ctx,ctx.obs,true,V.fieldSurfaceHeight(x,z))>=2.4,'the arm: '+j.id);
   // a way round both ends, and room to stand and read it
   const s=Math.sin(yaw),c=Math.cos(yaw);for(const k of [-1,1])assert.ok([0,.9,-.9].some(e=>!S.groundBlocked(x+s*.8*k+c*e,z+c*.8*k-s*e,C.near(x,z,3),.32)),'no room before '+j.id);
   const round=[-1,1].filter(k=>!S.groundBlocked(x+c*1.95*k,z-s*1.95*k,C.near(x,z,3),.32)).length;assert.ok(round>=(j.id==='farm-harvest'?1:2),'no way round '+j.id);/* the farm's stands against the pavilion's front step: one end */}});
 console.log(bad?bad+' FAILED':n+' passed');process.exit(bad?1:0);})();
