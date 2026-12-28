// The pack decoder shares transient storage up to 448 KiB. Make sure it never
// leaks into returned geometry, even with interleaved loads and an idle release.
const assert=require('node:assert/strict');
const {load}=require('./lib/ts-load.cjs');
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const {encodePack}=require('../scripts/bake-island-packs.cjs');
const packs=load('lib/town/islandPacks.ts');
const {decodeSmall}=load('lib/town/islandPackSmall.ts');
const section=(a,t,itemSize)=>({t,itemSize,length:a.length,normalized:false,bytes:new Uint8Array(a.buffer)});
function pack(id,n){
 const position=new Float32Array(n*3),normal=new Float32Array(n*3),color=new Float32Array(n*3);
 const index=n>65535?new Uint32Array(n*3):new Uint16Array(n*3);
 for(let i=0;i<n;i++){
  position[i*3]=(i%317)+id;
  position[i*3+1]=i%7;
  position[i*3+2]=Math.floor(i/317);
  normal[i*3+(i+id)%3]=(i%2)?1:-1;
  color[i*3]=(i%8)/8;color[i*3+1]=id/8;color[i*3+2]=.5;
 }
 for(let k=0;k<index.length;k++)index[k]=(k+id)%n;
 const chunk={count:n,attributes:{position:section(position,'f32',3),normal:section(normal,'f32',3),color:section(color,'f32',3)},
  index:section(index,n>65535?'u32':'u16',1),sphere:[0,0,0,1],box:[0,0,0,1,1,1]};
 const bytes=encodePack([1,2].map(i=>({...chunk,key:id+'-'+i})),{filter:'q1',dedupe:false});
 return {buffer:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),position,normal,index};
}
async function check(){
 const t=global.setTimeout;
 let release;
 try{
  global.setTimeout=(fn,ms)=>{assert.equal(ms,20000);release=fn;return 1;};
  const x=packs.intLane(100),y=packs.intLane(100,true);
  assert.equal(x.buffer,y.buffer);assert.notEqual(x.byteOffset,y.byteOffset);
  assert.equal(x.buffer.byteLength,448*1024);assert.equal(packs.intLane(1),x);
  assert.notEqual(packs.intLane(x.length+1).buffer,x.buffer);
  release();
  assert.notEqual(packs.intLane(10).buffer,x.buffer);
 }finally{global.setTimeout=t;}
 const inputs=[pack(1,59),pack(2,30001),pack(3,65538)];
 // The bake supplies the typed arrays and a text decoder, but no browser timer APIs.
 const js=ts.transpileModule(fs.readFileSync(require.resolve('../lib/town/islandPacks.ts'),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const moduleExports={};
 vm.runInNewContext(js,{exports:moduleExports,TextDecoder});
 const baked=moduleExports.decodePack(inputs[0].buffer.slice(0),'bake');
 assert.equal(baked.length,2);
 for(const row of baked){
  assert.deepEqual(Array.from(row.attributes.position.array),Array.from(inputs[0].position));
  assert.deepEqual(Array.from(row.index.array),Array.from(inputs[0].index));
 }
 for(const compact of [false,true]){
  packs.packWeld.v=compact?decodeSmall:undefined;
  const results=await Promise.all(inputs.map(({buffer},i)=>packs.decodePackSliced(buffer.slice(0),String(i),-1)));
  const borrowed=packs.intLane(1);
  new Uint8Array(borrowed.buffer).fill(255);
  for(const [i,rows] of results.entries()){
   const {position,normal,index}=inputs[i];
   assert.equal(rows.length,2);
   for(const {attributes:a,index:b} of rows){
    assert.deepEqual(a.position.array,position);
    assert.deepEqual(b.array,index);
    for(const v of Object.values(a))assert.notEqual(v.array.buffer,borrowed.buffer);
    const normals=a.normal.array;
    if(!compact)assert.deepEqual(normals,normal);
    else for(let j=0;j<normal.length;j++)assert.equal(normals[j+Math.floor(j/3)],normal[j]*127);
   }
  }
 }
 console.log('Pack storage passed. Both formats, interleaved yields, oversize indices, idle release and timerless bake.');
}
check().catch(e=>{console.error(e);process.exitCode=1;});
