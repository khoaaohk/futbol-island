// Every palm of the whole island (?shore=1) is of the one family, at every distance: the built world asks nobody else for a palm. Without the switch nobody asks the family. node tests/palm-island.cjs
const assert=require('node:assert'),root=require('path').resolve(__dirname,'..');
(async()=>{const out={};for(const on of [true,false]){let old=0,kin=0,cove=null;
 const {world}=await require(root+'/scripts/island-world-load.cjs').loadIslandWorld(root,{search:'?look=comic&lag_stadium2=1'+(on?'&shore=1':''),before:L=>{
  const A=L('lib/town/palmArt.ts'),was=A.palmPieces;A.palmPieces=o=>{old++;return was(o);};
  const W=L('lib/town/shoreHills/gate.ts').cove()?.WEST;if(on)assert(W?.palm,'the family is handed over');else assert(!W,'nothing is handed over without the switch');
  if(W){const f=W.palm;W.palm=o=>{kin++;return f(o);};const C=L('lib/town/shoreHills/index.ts'),P=C.plantPalms;cove=P;}}});
 const posts=world.assets.filter(a=>a.kind==='palm').length;out[on?'shore':'without']={old,family:kin,palms:posts};
 if(on){assert.equal(old,0,'a palm of the old kind is still built');assert(kin>=230,'world palms '+kin);}else{assert.equal(kin,0);assert(old>=230,'the old builder still serves the island without the switch '+old);}}
 // the cove's nineteen ask the same family
 const src=f=>require('fs').readFileSync(root+'/'+f,'utf8');assert(/plantPalms\(scene,town,near2,COVE_KIN\)/.test(src('lib/town/shoreWest/join.ts')),'the cove palms are asked of the family');
 console.log('palm island: ok',JSON.stringify(out));process.exit(0);})().catch(e=>{console.error(String(e.stack||e).slice(0,900));process.exit(1);});
