// The Community Garden's crops have their greens (Dec 30 2026: on live they were white lumps since 6db6d5334, Dec 23). A comic mound is painted white and carries its colours in
// userData.leafShade; only the batching pass writes them, and only for a palette paint. A piece with a paint of its own loses them. So: no batch of the island draws plain white without colours.
const assert=require('node:assert/strict'),path=require('node:path'),base=path.resolve(__dirname,'..'),{loadIslandWorld}=require('../scripts/island-world-load.cjs');
(async()=>{const {scene}=await loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'}),white=[];let green=0,grey=0;
 scene.traverse(o=>{if(!o.isMesh||!o.name.startsWith('island-chunk-'))return;const m=o.material,g=o.geometry,p=g.attributes.position,c=g.attributes.color,I=g.index,n=I?I.count:p.count;
  if(m.color?.getHexString()==='ffffff'&&!m.map&&!m.vertexColors&&!m.transparent)white.push(o.name+' '+n/3+' triangles');
  // the leaves in the beds (soil .62, plants up to 1.7 m): the leaf marks of wallArt.ts, uv.y below -500
  if(c&&o.castShadow)for(let i=0;i<n;i+=3){const a=I?I.getX(i):i,x=p.getX(a),y=p.getY(a),z=p.getZ(a);if(x<189||x>225||z<-31||z>-3||y<.55||y>1.75||g.attributes.uv.getY(a)>-500)continue;const r=c.getX(a),q=c.getY(a),b=c.getZ(a);if(q>r*1.05&&q>b*1.05)green++;else grey++;}});
 assert.deepEqual(white,[],'drawn white, with no colours of their own');assert.ok(green>1000,'leaves in the beds: '+green);assert.ok(grey<green*.02,`${grey} leaf faces in the beds are not green (${green} are)`);
 console.log(`garden crops passed: ${green} green leaf faces, ${grey} others, no white batch`);
})().catch(e=>{console.error(e);process.exit(1);});
