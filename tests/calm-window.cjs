// calm-start (Dec 26 2026, lib/conductor.ts): the clear window over the shallows opens in parts the first time: its three programs (seabed, corals, the sea's see-through part) are drawn for the first
// time three pictures apart, under the closed sea, and nothing is seen of that. Run: node tests/calm-window.cjs
const assert=require('node:assert/strict'),{createLoader}=require('./summit-harness.cjs'),T=require('three');
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
globalThis.window??={location:{search:''}};
const load=createLoader(),WS=load('lib/graphics/waterSurface.ts'),CW=load('lib/town/water/clearWindow.ts');
const make=calm=>{const scene=new T.Scene(),mat=new T.MeshStandardMaterial();WS.patchOceanMaterial(mat);const ocean=new T.Mesh(new T.PlaneGeometry(4000,4000),mat);ocean.name='surrounding-ocean';ocean.rotation.x=-Math.PI/2;scene.add(ocean);
 const win=CW.createClearWindow(scene,()=>({distance:x=>x,lift:x=>x<=0?.6:-.5}),calm),group=scene.getObjectByName('clear-water-window');
 // what three would draw: the first-drawn parts by name
 const shown=()=>{const out=new Set(),go=(o,v)=>{v=v&&o.visible;if(v&&o.isMesh){if(o.name==='clear-window-seabed'&&o.geometry.drawRange.count>0)out.add('bed');else if(o.name==='surrounding-ocean-hole')out.add('hole');else if(/^clear-window-/.test(o.name)&&!/life$/.test(o.name)&&o.count>0)out.add('corals');}for(const c of o.children)go(c,v);};go(scene,true);return [...out].sort().join('+');};
 return {win,group,shown,step:(n=1)=>{for(let i=0;i<n;i++)win.update(1/60,5,3,0,false);}};};
ok('without the conductor: everything in the first picture, as before',()=>{const w=make(false);w.step();assert.equal(w.shown(),'bed+corals+hole');});
ok('with it: the seabed, three pictures later the corals, three later the see-through part; the sea clears from nothing then',()=>{
 const w=make(true),U=WS.CLEAR_WIN_UNIFORMS.uClearWin.value,seen=[];for(let i=0;i<9;i++){w.step();seen.push(w.shown());if(i<6)assert(U.z<1e-6,'picture '+(i+1)+': already clearing '+U.z);}
 assert.deepEqual(seen,['bed','bed','bed','bed+corals','bed+corals','bed+corals','bed+corals+hole','bed+corals+hole','bed+corals+hole']);assert(U.z<.05,'it would jump: '+U.z);w.step(90);assert.equal(U.z,1);
});
ok('a window closed half way goes on where it was, and the second time everything is there at once',()=>{
 const w=make(true);w.step(2);w.win.update(1/60,900,3,0,false);w.win.update(1/60,900,3,0,false);assert.equal(w.group.visible,false);w.step();assert.equal(w.shown(),'bed');w.step();assert.equal(w.shown(),'bed+corals');w.step(3);assert.equal(w.shown(),'bed+corals+hole');
 for(let i=0;i<120;i++)w.win.update(1/60,900,3,0,false);assert.equal(w.group.visible,false);w.step();assert.equal(w.shown(),'bed+corals+hole');
});
console.log(failed?failed+' failed':'all ok');process.exit(failed?1:0);
