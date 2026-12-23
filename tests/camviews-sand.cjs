#!/usr/bin/env node
// camviews-sand (CAM-STATION, Dec 22 2026): the sand castles' boxes and the camera. S1 a push of castle boxes changes neither the camera's key nor its
// grid (index.ts source + withSand); S2 the camera's boulder boxes are the drawn stones (dressGeometry): lower than the stone's top by less than the arm's margin, and no
// drawn point farther out of the box than the arm's own margin; S3 round every Summit boulder (spin, curve, walk; phone + desktop) the drawn
// lens is never inside a drawn boulder, and one cuts the arm to under 2 m in at most 1 % of the frames. Uses the Node island of tests/camviews-fix10.cjs.
const fs=require('node:fs'),path=require('node:path'),M=require('node:module');
const t=fs.readFileSync(path.join(__dirname,'camviews-fix10.cjs'),'utf8').split('\n'),n=t.findIndex(l=>l.startsWith('if(process.env.FIX10_TRACE)'));
const body=`
const SS=load('lib/sand/sandSpots.ts'),D=load('lib/sand/sandDress.ts'),spot=SS.SAND_SPOTS.find(s=>s.id==='summit');
ok('S1 castle boxes are not in the camera grid nor in its key; boulders are asked live',()=>{const ix=src('lib/town/camViews/index.ts'),si=src('lib/sand/sandIsland.ts');
 assert.match(ix,/w\\.obstacles\\?\\.length\\?\\?0\\)-\\(sandCam\\(\\)\\?\\.n\\?\\?0\\)/);assert.match(ix,/obs:withSand\\(boxGrid\\(\\(w\\.obstacles\\?\\?\\[\\]\\)\\.filter/);assert.equal((si.match(/ports\\.obs\\?*\\.push\\(/g)||[]).length,1,'every push goes through block()');
 let rocks=[];const g=I.withSand(C.boxGrid([{x:0,z:0,w:1,d:1}]),()=>rocks);assert.equal(g.query(0,0,3).length,1);rocks=[{x:2,z:0,w:1,d:1,floor:0,top:1}];assert.equal(g.query(0,0,3).length,2);rocks=[];assert.equal(g.query(0,0,3).length,1);});
const L0=C.ARM;const G={from:1,floor:0};const RT=load('lib/town/rooftopTravel.ts').createRooftopTravel([...W.buildings,...W.walkSurfaces],W.obstacles,()=>undefined,W.roofObstacles,(x,z,f)=>TL.trainWalkHeight(x,z,f),W.landingExclusions,W.canopies);
for(const tall of [true,false]){const items=D.dressItems(spot,tall,true),rocks=items.filter(i=>i.k==='rock'),cam=D.dressRocksCam(spot,items);
 const pts=rocks.map(r=>{const g=D.dressGeometry([r],()=>0,true).attributes.position,o=[];for(let i=0;i<g.count;i++){const w=SS.spotToWorld(spot,g.getX(i),g.getZ(i));o.push([w.x,spot.y+g.getY(i),w.z]);}return o;});
 ok('S2 '+(tall?'phone':'desktop')+': '+cam.length+' boulder boxes: the drawn tops less at most 0.36 m (the arm adds 0.4), as wide within 0.35 m',()=>{assert.equal(cam.length,rocks.length);let up=0,out=0;cam.forEach((b,i)=>{for(const [x,y,z] of pts[i]){up=Math.max(up,y-b.top);out=Math.max(out,Math.abs(x-b.x)-b.w/2,Math.abs(z-b.z)-b.d/2);}assert.ok(b.top-spot.y<1.7,'low');});console.log('     over the top '+up.toFixed(3)+' m, past the side '+out.toFixed(3)+' m');assert.ok(up<=.36&&up<L0.margin,'top '+up);/* less than the arm's own margin over a box: the line still clears the drawn stone */assert.ok(out<=.35,'side '+out);});
 ok('S3 '+(tall?'phone':'desktop')+': the lens is never inside a drawn boulder, nor pulled in to it',()=>{
  const c=mkCtx({ground:(x,z)=>Math.max(-.08,RT.surface(x,z,G.from))});c.floor=()=>G.floor;c.folk=()=>[];const c0={...c};c.obs=I.withSand(c.obs,()=>cam);const feet=D.dressObstacles(spot,items),asp=tall?390/844:1440/900;let inn=0,fr=0,short=0;
  /* inside: under the stone's own surface at the lens (the highest drawn point within 0.2 m) */const within=q=>cam.some((b,i)=>Math.abs(q.x-b.x)<b.w/2+.4&&Math.abs(q.z-b.z)<b.d/2+.4&&q.y<b.top&&pts[i].some(([x,y,z])=>y>q.y&&Math.hypot(x-q.x,z-q.z)<.2));
  for(const b of cam.filter(b=>b.w>1.6))for(let k=0;k<4;k++)for(const [sx,sy] of [[1,0],[.7,-.7],[0,-1]]){const a=k*Math.PI/2,x=b.x+Math.sin(a)*(b.w/2+.6),z=b.z+Math.cos(a)*(b.d/2+.6);if(feet.some(o=>Math.hypot(o.x-x,o.z-z)<o.w/2+.35)||blockedAt(x,0,z))continue;
   /* the same walk without the boulders beside it: only what a boulder does to the arm counts */const g=play(c,{x,y:0,z,face:a+1},asp,{extra:feet}),g0=play(c0,{x,y:0,z,face:a+1},asp,{extra:feet});for(let i=0;i<70;i++){G.from=1;G.floor=0;const v=[i<15?0:sx,i<15?0:sy],q=g.step(...v).position,q0=g0.step(...v).position,len=(q,p)=>Math.hypot(q.x-p.x,q.y-p.y-1.6,q.z-p.z);fr++;if(within(q))inn++;if(len(q,g.p)<2&&len(q0,g0.p)>=2.5)short++;}}
  console.log('     '+fr+' frames, inside a boulder '+inn+', arm under 2 m because of one '+short);assert.ok(fr>1500);assert.equal(inn,0);assert.ok(short<=fr*.01,'short '+short);});}
console.log(failed?'\\n'+failed+' FAILED':'\\nall camviews-sand checks passed');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});`;
process.env.FIX10_CTL='a2';const m=new M(__filename);m.filename=__filename;m.paths=M._nodeModulePaths(__dirname);m._compile(t.slice(1,n).join('\n')+body,__filename);
