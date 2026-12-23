// GROUND-CAM-3 (Dec 23 2026): what is drawn high and wide enough to hide the player is known to the camera's arm (lib/town/camViews/oneArm.ts), with the
// height it is drawn with. The boxes of a long wall that is made of short pieces were `noCam` (colliderFixes.ts: "no piece over 2.6 m"): the lens
// stood over the wall and its hedge hid the player. Node, the game's own world (20 s, 1.5 GB): node tests/camera-walls.cjs
const assert=require('node:assert/strict'),{groundWorld}=require('./lib/ground-world.cjs');
(async()=>{const C=await groundWorld(),{L,obstacles,V,travel}=C,W=L('lib/town/westTerrain.ts').WALL,E=L('lib/town/westElevation.ts').WEST,F=L('lib/town/colliderFixes.ts'),A=L('lib/town/camViews/oneArm.ts'),K=L('lib/town/camViews/core.ts');
 let n=0,bad=0;const ok=(name,f)=>{try{f();n++;console.log('ok   '+name);}catch(e){bad++;console.log('FAIL '+name+'\n     '+String(e.message).split('\n')[0]);}};
 const seen=obstacles.filter(o=>!o.noCam),ctx={obs:K.boxGrid(seen),ground:(x,z)=>travel.surface?.(x,z,99)??V.fieldSurfaceHeight(x,z)};
 const top=(o)=>A.oneSees(o,ctx,ctx.obs,true,V.fieldSurfaceHeight(o.x,o.z));
 ok('the stadium terrace\'s wall: every piece round its bends stops the arm at the top of its hedge',()=>{
  assert.ok(Math.abs(F.WEST_WALL_TOP-(E.terrace+W.copingH+W.hedgeH))<1e-9,'WEST_WALL_TOP is '+F.WEST_WALL_TOP+', drawn '+(E.terrace+W.copingH+W.hedgeH));
  const P=obstacles.filter(o=>o.height===F.WEST_WALL_TOP);assert.ok(P.length>=60,P.length+' pieces with the wall\'s height');
  for(const o of P){assert.ok(!o.noCam,'noCam at '+o.x+','+o.z);assert.equal(top(o),F.WEST_WALL_TOP,'the arm sees '+top(o)+' at '+o.x+','+o.z);}
  assert.ok(P.some(o=>Math.hypot(o.x+361.4,o.z+170.5)<.5),'the piece behind (-362,-174)');});
 ok('boards, kiosks and plank walls a player can hide behind: the arm sees each with its drawn height',()=>{const D=L('lib/town/colliderFixes.data.ts').COLLIDER_FIXES.tops;assert.ok(D.length>=60);let small=0;
  for(const [x,z,h] of D){const o=obstacles.filter(b=>Math.abs(b.x*100-x)<1&&Math.abs(b.z*100-z)<1&&!b.pocket);assert.ok(o.length,'no box at '+x/100+','+z/100);for(const b of o){assert.ok(!b.noCam);assert.equal(b.height,h/100);const t=top(b);if(t===null)small++;else assert.equal(t,h/100,'at '+x/100+','+z/100+' the arm sees '+t);}}
  for(const [x,z] of [[-180.7,-101.99],[457.6,-92.1]])assert.ok(D.some(r=>Math.abs(r[0]/100-x)<.1&&Math.abs(r[1]/100-z)<.1),x+','+z);console.log('     '+D.length+' things, '+small+' of them narrower than the arm\'s 2.6 m (kept off the lens, not walls)');});
 ok('an outside stair\'s rail is a rail to the camera, not a wall 10 m high',()=>{const R=C.world.walls.filter(o=>!o.name&&Math.min(o.w,o.d)<=.121&&o.top-o.floor>4.5&&o.top-o.floor<=12);assert.ok(R.length>=10,R.length+' rails');const G=K.boxGrid(C.world.walls);for(const o of R)assert.equal(A.oneSees(o,ctx,G,false,0),null,'at '+o.x+','+o.z);});
 ok('the Coral Cay pavilion\'s three steps are solid where they are drawn',()=>{const o=C.near(608,-116.7,0);assert.ok(o.some(b=>b.z+b.d/2>-116&&b.z+b.d/2<-115.8&&b.w<2.6),'no box on the steps');assert.ok(travel.canLand(608,-114));});
 console.log(bad?bad+' FAILED':n+' passed');process.exit(bad?1:0);})();
