#!/usr/bin/env node
// cold-freeze round 2 (Dec 5 2026, _recovery-nov20/COLD-FREEZE-DEC4.md "ROUND 2"): lag_essready=2 (mode parse, the decor / size demotion
// rule incl. the +95 s stadium-stand-flags block, nb:block names, the named ess list + its cap + ess:left), lag_warmtrim=3 (parse, the
// 400 ms front, the boost lead), the destination warm and the wiring. Run: node tests/cold-freeze2.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),ts=req('typescript');
function tsLoad(file,stubs={}){const code=ts.transpileModule(fs.readFileSync(path.join(base,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function('exports','module','require',code)(m.exports,m,id=>id==='three'?T:id in stubs?stubs[id]:req(id));return m.exports;}
const src=p=>fs.readFileSync(path.join(base,p),'utf8');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const pxClass=tsLoad('lib/graphics/pxClass.ts'),L=tsLoad('lib/lagSwitches.ts',{'./graphics/pxClass':pxClass});
const NB=tsLoad('lib/graphics/noBlockPrograms.ts',{'./firstVisit2':tsLoad('lib/graphics/firstVisit2.ts',{'../lagSwitches':L}),'./firstVisit3':tsLoad('lib/graphics/firstVisit3.ts',{'../lagSwitches':L}),'../loadBeacon':{beacon(){}},'../lagSwitches':L});
const CF=tsLoad('lib/graphics/coldFreeze.ts',{'../lagSwitches':L,'./noBlockPrograms':NB});
const WT=tsLoad('lib/graphics/warmTrim.ts');

ok('essMode: 0 by default, 1 / 2 by value, lag=0 off; essReadyOn for both; =1 still means round 1',()=>{
 /* calm-start Dec 26 2026: 2 is the default in the browser */assert.equal(NB.essMode(''),2);assert.equal(NB.essMode('?lag_essready=0'),0);assert.equal(NB.essMode('?lag=0'),0);assert.equal(NB.essMode(),0,'no page (Node, bakes): off');assert.equal(NB.essMode('?lag_essready=1'),1);assert.equal(NB.essMode('?lag_essready=2'),2);
 assert.equal(NB.essMode('?lag_essready=2&lag=0'),0);assert.equal(NB.essMode('?lag_essready=3'),0);
 assert.equal(CF.essReadyOn('?lag_essready=2'),true);assert.equal(CF.essReadyOn(''),true);assert.equal(CF.essReadyOn('?lag_essready=0'),false);
 assert.equal(CF.essCapMs(''),800);assert.equal(CF.essCapMs('?ess_cap=50'),100);assert.equal(CF.essCapMs('?ess_cap=1200'),1200);
});
ok('softEssential: the phone blockers are soft (beach finds, the backpack flame under the player, stadium flags / sponsor ring); the player body, sky, ground are not',()=>{
 const player=new T.Group();player.name='main-character';const pack=new T.Group();pack.name='player-backpack';player.add(pack);
 const flame=new T.Mesh(new T.ConeGeometry(),new T.MeshBasicMaterial());flame.name='backpack-flame';pack.add(flame);
 const body=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());body.name='bean-body';player.add(body);
 assert.equal(NB.softEssential(flame),true);assert.equal(NB.softEssential(body),false);
 const finds=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),4);finds.name='beach-finds-main';assert.equal(NB.softEssential(finds),true);
 const trees=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),4);trees.name='x';assert.equal(NB.softEssential(trees),true,'instanced spread props');
 const flags=new T.Mesh(new T.BoxGeometry(),new T.MeshLambertMaterial());flags.name='stadium-stand-flags';assert.equal(NB.softEssential(flags),true);
 const ground=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());ground.name='island-chunk-2:-1';assert.equal(NB.softEssential(ground),false);
 const sky=new T.Mesh(new T.SphereGeometry(),new T.MeshBasicMaterial());sky.name='sky-dome';assert.equal(NB.softEssential(sky),false);
});
ok('nbObjLabel: object name, else a named ancestor, else the material name, else the type',()=>{
 const g=new T.Group();g.name='stadium-crowd';const m=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());g.add(m);assert.equal(NB.nbObjLabel(m),'stadium-crowd');
 const m2=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());assert.equal(NB.nbObjLabel(m2),'Mesh');const mm=new T.MeshBasicMaterial();mm.name='mat-x';assert.equal(NB.nbObjLabel(m2,mm),'mat-x');
});

// a fake renderer for noblock's gate (the cold-freeze.cjs pattern, trimmed): one program, the draw is essential by SIZE (a stand)
function gateRun(ess2,name){
 let t=0;const beacons=[];const prog={name:'',isReady:()=>false,getUniforms(){return {};},getAttributes(){return {};}};
 const progs=[];const r={info:{programs:progs},properties:{get:()=>({})},extensions:{has:()=>true},getRenderTarget:()=>null,getContext:()=>null,
  renderBufferDirect(cam,scene,geo,mat,obj){prog.getUniforms();}};
 const h=NB.installNoBlock(r,{now:()=>t,beacon:s=>beacons.push(s),parallel:true,production:true,revision:'169',on:true,ess:true,ess2});
 progs.push(prog);
 const cam=new T.PerspectiveCamera(60,1,.1,1000);cam.position.set(0,0,0);cam.updateMatrixWorld();const scene=new T.Scene();
 const o=new T.Mesh(new T.PlaneGeometry(40,40),new T.MeshLambertMaterial());o.name=name;o.position.set(0,0,-20);o.updateMatrixWorld();scene.add(o);
 let drawn=0;
 for(let f=0;f<300;f++){t+=33;h.begin();try{r.renderBufferDirect(cam,scene,o.geometry,o.material,o,null);drawn++;}catch(e){}h.end();if(beacons.some(b=>b.startsWith('nb:block')))break;}
 return {beacons,t};
}
ok('item 4: a never-completing stadium-stand-flags draw (size rule): today blocks after SIZE_WAIT_MS 400 ms (the +95 s phone block); essready=2 skips until SOFT_WAIT_MS (Dec 26 2026: 8 s, it was the 2 s of a thing nobody may miss)',()=>{
 const a=gateRun(false,'stadium-stand-flags');const b=a.beacons.find(x=>x.startsWith('nb:block'));assert.ok(b,'blocks');assert.match(b,/^nb:block \? essential stadium-stand-flags$/,b);assert.ok(a.t<=600,'at ~400 ms: '+a.t);
 const c=gateRun(true,'stadium-stand-flags');const d=c.beacons.find(x=>x.startsWith('nb:block'));assert.ok(d,'the timeout still bounds it');assert.match(d,/ timeout stadium-stand-flags$/);assert.ok(c.t>=NB.SOFT_WAIT_MS&&c.t<NB.SOFT_WAIT_MS+200,'at 8 s, drawn at any price: '+c.t);
});
ok('createEssWait mode 2: only the named list (hidden too), its cap, ess:set2 / ess:left names',()=>{
 let t=0;const beacons=[];const scene=new T.Scene();const cam=new T.PerspectiveCamera();
 const named=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());named.name='backpack-flame';named.visible=false;scene.add(named);
 const sky=new T.Mesh(new T.SphereGeometry(500),new T.MeshBasicMaterial());sky.name='sky-dome';scene.add(sky);// essential by camera-inside: NOT in v2's set
 const progs=[];const r={info:{programs:progs},properties:{get:m=>({currentProgram:m.__p})},compile(o){o.traverse(x=>{if(x.material&&!x.material.__p){x.material.__p={name:''};progs.push(x.material.__p);}});}};
 const CF2=tsLoad('lib/graphics/coldFreeze.ts',{'../lagSwitches':L,'./noBlockPrograms':{essentialDraw:NB.essentialDraw,essMode:NB.essMode,nbObjLabel:NB.nbObjLabel,noBlockFor:()=>({settle:()=>1,pendingOf:()=>true})}});
 const w=CF2.createEssWait(r,scene,cam,{now:()=>t,beacon:s=>beacons.push(s),mode:2});
 assert.equal(w.objects,1);assert.equal(w.programs,1);assert.ok(beacons.includes('ess:set2 1 1'),beacons.join('|'));
 t=500;assert.equal(w.step(),true);t=801;assert.equal(w.step(),false);
 assert.ok(beacons.includes('ess:wait 801 1 1 cap'),beacons.join('|'));assert.ok(beacons.includes('ess:left backpack-flame'),beacons.join('|'));
});
ok('calm-start (Dec 26 2026): what no early picture shows is not waited for (skip = the class list WT_LATER), the rest of the list is',()=>{
 const made=[],scene=new T.Scene(),cam=new T.PerspectiveCamera(),finds=new T.Group();finds.name='beach-finds';scene.add(finds);for(const [n,mat] of [['match-fx-rings','comic-fx-match-ring'],['player-foot-ring',''],['beach-sparkles','pickup-glint'],['ball-trail-ribbon','comic-fx-stroke'],['backpack-mesh',''],['backpack-flame',''],['jetpack-downwash','comic-fx-jet'],['beach-finds-main','']]){const m=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());m.name=n;m.material.name=mat;m.visible=false;(n==='beach-sparkles'?finds:scene).add(m);}
 const progs=[],r={info:{programs:progs},properties:{get:m=>({currentProgram:m.__p})},compile(o){made.push(o.name);o.material.__p={name:''};progs.push(o.material.__p);}};
 const CF2=tsLoad('lib/graphics/coldFreeze.ts',{'../lagSwitches':L,'./noBlockPrograms':{essentialDraw:NB.essentialDraw,essMode:NB.essMode,nbObjLabel:NB.nbObjLabel,noBlockFor:()=>({settle:()=>0,pendingOf:()=>false})}});
 assert.equal(CF2.createEssWait(r,scene,cam,{now:()=>0,beacon(){},mode:2,skip:WT.wtLater}).objects,4);assert.deepEqual(made.sort(),['backpack-flame','backpack-mesh','beach-finds-main','jetpack-downwash']);
 assert.equal(CF2.createEssWait(r,scene,cam,{now:()=>0,beacon(){},mode:2}).objects,8,'&lag_calm=0: as before');assert.match(src('components/Town.tsx'),/essCapMs\(\):undefined,skip:conductor\.on\?wtLater:null\}\);/);
});
ok('calm-start: one pass for a flat ring is the same picture as two: its triangles lie in one plane, the same way round, none over another, so from any side one of the two passes had nothing to draw',()=>{
 const L=[...src('components/Town.tsx').matchAll(/new T\.RingGeometry\(([\d.]+),([\d.]+),(\d+)\),new T\.MeshBasicMaterial\(\{[^}]*forceSinglePass:true[^}]*\}\)/g)];assert.equal(L.length,4);
 for(const [,a,b,n] of L){const g=new T.RingGeometry(+a,+b,+n),p=g.attributes.position,x=g.index;let area=0;for(let i=0;i<p.count;i++)assert.equal(p.getZ(i),0);
  for(let i=0;i<x.count;i+=3){const [A,B,C]=[0,1,2].map(k=>x.getX(i+k)),s=((p.getX(B)-p.getX(A))*(p.getY(C)-p.getY(A))-(p.getX(C)-p.getX(A))*(p.getY(B)-p.getY(A)))/2;assert.ok(s>0,'one way round');area+=s;}
  assert.ok(Math.abs(area-(b*b-a*a)*n*Math.sin(2*Math.PI/n)/2)<1e-5,'the area of the ring, once');}
});
ok('warmtrim=3: parse, 400 ms default front, boost lead 6 s at >= 35 m/s only with the flag',()=>{
 assert.equal(WT.warmTrim('?lag_warmtrim=3'),'3');assert.equal(WT.wtBudgetMs('',WT.WT_BUDGET3_MS),400);assert.equal(WT.wtBudgetMs('?wt_budget=900',400),900);
 const place={x:0,y:0,z:0,r:10},p={x:10+150+40*4,y:0,z:0};// 4 s of travel at 40 m/s beyond the 150 m ring
 assert.equal(WT.wtNear(p,place,40),false,'3 s lead');assert.equal(WT.wtNear(p,place,40,true),true,'6 s lead at boost');
 assert.equal(WT.wtNear({x:10+150+20*4,y:0,z:0},place,20,true),false,'below boost speed: 3 s');
});
ok('wiring: Town passes the v2 mode + cap, go() wraps the arrival in loadWarmDest with =3; the title issues the ESS list first; beacons keep ess / nb:block at 72',()=>{
 const town=src('components/Town.tsx');assert.match(town,/mode:essReadyMode\(\)===2\?2:1,capMs:/);assert.match(town,/const commit1=dp\?\(\)=>loadWarmDest\(dp\.x,dp\.z,commit0\):commit0;/);
 const iw=src('lib/town/islandWarm.ts');assert.match(iw,/if\(essReadyMode\(\)===2\)\{try\{essUploadKey\(renderer!\);\}catch\{\}lw\.add\(essTitleFirst\(\),true\);/);
 assert.match(src('lib/loadBeacon.ts'),/\(pb\|sharp\|fl\|warm\|wt\|ess(\|tv)?(\|sp\|bp)?(\|dl)?(\|tabpx)?(\|rs)?\):\|\^nb:block / /* rc-23: rs: too;  arrive Dec 5: sp: bp: at 72 too (tv: removed Dec 6 with travelsplit) */);
 const lw=src('lib/graphics/loadWarm.ts');assert.match(lw,/qF\.shift\(\)\?\?qTA\.shift\(\)\?\?qB\.shift\(\)/);assert.match(lw,/\(trim==='2'\|\|trim==='3'\)&&why!=='warm'/);
});
ok('night-fixes (Dec 6): the first-walk comic effects in the ESS2 list + made first on the title (same recipes as the game), comic look only',()=>{
 for(const n of ['match-fx-rings','ball-trail-ribbon','ball-hit-stars','player-foot-ring'])assert.ok(CF.ESS2_RE.test(n),n);
 assert.ok(!CF.ESS2_RE.test('remote-player-foot-ring'),'anchored');
 const iw=src('lib/town/islandWarm.ts');assert.match(iw,/out\.push\(\.\.\.essTitleFx\(\)\);/);assert.match(iw,/try\{if\(comicFx\(\)\)\{/);
 // the stand-ins use the game's own recipes (program keys)
 assert.ok(iw.includes("fxMaterial({zfade:true,dash:.46,dashN:9,cut:.09,name:'comic-fx-match-ring'})")&&src('lib/graphics/matchFxRings.ts').includes("fxMaterial({zfade:true,dash:.46,dashN:9,cut:.09,name:'comic-fx-match-ring'})"));
 assert.ok(iw.includes("dash:.42,dashN:9,cut:.12,name:'comic-fx-hit-pulse'})")&&src('lib/graphics/ballReactions.ts').includes("dash:.42,dashN:9,cut:.12,name:'comic-fx-hit-pulse'})"));
 assert.ok(iw.includes("fxMaterial({color:'#ffe17b',name:'comic-fx-hit-star'})")&&src('lib/graphics/ballReactions.ts').includes("fxMaterial({color:'#ffe17b',name:'comic-fx-hit-star'})"));
 assert.ok(iw.includes("fxStrokeMaterial('#fff1b3')")&&src('lib/graphics/ballEffects.ts').includes("fxStrokeMaterial('#fff1b3')"));
 assert.ok(iw.includes("new T.MeshBasicMaterial({color:'#fff0b7',transparent:true,opacity:.8,side:T.DoubleSide,forceSinglePass:true})")&&src('components/Town.tsx').includes("new T.MeshBasicMaterial({color:'#fff0b7',transparent:true,opacity:.8,side:T.DoubleSide,forceSinglePass:true})"));
 assert.match(iw,/if\(essReadyMode\(\)===2\)\{try\{essUploadKey\(renderer!\);\}catch\{\}lw\.add\(essTitleFirst\(\),true\);/,'still only under essready=2');
});
ok('ROUND 3: gashapon-glass in the ESS2 list (+ made first on the title); clear-window-* soft with essready=2 only (default rule untouched)',()=>{
 assert.ok(CF.ESS2_RE.test('gashapon-glass'),'island gashapon glass in the ess list');assert.ok(!CF.ESS2_RE.test('arcade-gashapon-glass'),'anchored');
 for(const n of ['beach-finds-main','backpack-flame','comic-fx-arrival','comic-fx-jet','jetpack-downwash'])assert.ok(CF.ESS2_RE.test(n),n);
 const bed=new T.Mesh(new T.PlaneGeometry(),new T.MeshStandardMaterial());bed.name='clear-window-seabed';assert.equal(NB.softEssential(bed),true);
 const iw=src('lib/town/islandWarm.ts');assert.match(iw,/new T\.Mesh\(new T\.BoxGeometry\(1,1,1\),gashaponGlassMaterial\(\)\);g\.name='gashapon-glass';out\.push\(g\);/);
 // the seabed demotion only exists on the ess2 path: today (ess2 off) a clear-window-seabed size-essential draw still blocks at ~400 ms
 const a=gateRun(false,'clear-window-seabed');const b=a.beacons.find(x=>x.startsWith('nb:block'));assert.ok(b&&/ essential clear-window-seabed$/.test(b),String(b));
 const c=gateRun(true,'clear-window-seabed');const d=c.beacons.find(x=>x.startsWith('nb:block'));assert.ok(d&&/ timeout clear-window-seabed$/.test(d),String(d));assert.ok(c.t>=2000);
});
console.log(failed?`cold-freeze2: ${failed} FAILED`:'cold-freeze2: all ok');process.exit(failed?1:0);
