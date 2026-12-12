// stadium-fix7 (Dec 11 2026): both stadium shop rooms BUILD in Node (stubbed renderer / rigs): the solid draw (floor, walls, fixtures, counter) must merge (a disposed indexed floor plane once made mergeGeometries return null: an empty cream room) and each room stays <= 4,000 triangles.
const WT=require('path').join(__dirname,'..');
const fs=require('fs'),vm=require('vm'),path=require('path'),ts=require(require.resolve('typescript',{paths:[WT]}));
const T=require(require.resolve('three',{paths:[WT]}));const dump=null;
const obj=()=>({root:new T.Object3D(),setAppearance(){},setBeanLook(){},setProfile(){},update(){},profileScale:1,gaitPhase:0});
const STUB={'@/lib/graphics/noBlockPrograms':{noBlockSoft:(r,f)=>f()},'@/lib/graphics/warmQueue':{warmCompileAsync:async()=>{}},'@/lib/graphics/roomKeep':{keepRoomPrograms:(r,f)=>f()},
 '@/lib/lagSwitches':{lagOn:()=>false},'@/lib/graphics/backpack':{wearBackpack:()=>null},'@/lib/graphics/player':{createPlayer:obj,profileFor:()=>({})},
 '@/lib/town/customization':{loadCustomization:()=>({}),beanLookFor:()=>({}),playerOutfit:()=>({})},'@/lib/shop/islandGear':{gearOutfit:()=>({}),readIslandGear:()=>({})},
 '@/lib/town/quizProgress':{getQuizProgress:()=>({completed:0,total:1})},'@/lib/town/beanLooks':{npcDress:()=>({look:{},outfit:{}})},'@/lib/town/frameCap':{frameCapSlot:()=>({})},
 '@/lib/graphics/heatTier':{tierSettings:()=>({frameMs:0})},'@/lib/graphics/comicLook':{installComicLook:()=>false},'@/lib/graphics/comicRoomLook':{comicRoomTime:()=>'day'},
 '@/lib/konbini/konbiniPath':{findFloorPath:()=>[],createStuckWatch:()=>({reset(){},step(){return false;}})},'three':T,
 'three/examples/jsm/utils/BufferGeometryUtils.js':require(require.resolve('three/examples/jsm/utils/BufferGeometryUtils.js',{paths:[WT]}))};
const cache=new Map();
function load(file){if(file.endsWith('.json'))return {default:JSON.parse(fs.readFileSync(file,'utf8')),...JSON.parse(fs.readFileSync(file,'utf8'))};for(const c of [file,file+'.ts',file+'.tsx'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,matchMedia:()=>({matches:false}),ResizeObserver:class{observe(){}disconnect(){}},requestAnimationFrame:()=>0,cancelAnimationFrame(){},addEventListener(){},removeEventListener(){},window:{addEventListener(){},removeEventListener(){}},document:{addEventListener(){},removeEventListener(){}},require:id=>{if(STUB[id])return STUB[id];return id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(WT,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[WT]}));}},{filename:file});return m.exports;}
const S=load(path.join(WT,'lib/rooms/stadium2/shopRoomScene.ts')),Lm=load(path.join(WT,'lib/rooms/stadium2/shopRoomLayout.ts'));
const renderer={toneMapping:0,toneMappingExposure:1,shadowMap:{enabled:false},info:{render:{calls:0,triangles:0}},getSize:v=>v.set(1440,900),setRenderTarget(){},setViewport(){},render(){},initTexture(){},getRenderTarget(){return null;}};
let bad=0;
for(const [id,L] of Object.entries(Lm.SHOP_ROOMS)){const g=S.shopRoomBody({},renderer,L,{width:512,height:512});let r;for(let k=0;k<50;k++){r=g.next();if(r.done)break;}
 const room=r.value,sc=room.threeScene,meshes=sc.children.filter(o=>/s2shop-(solid|glow|print)/.test(o.name));
 const c=room.counts();console.log(id,'merged:',meshes.map(m=>m.name+' '+(m.geometry.attributes.position.count/3)).join(', '),'| triangles',c.triangles,'| ring+shadows extra');
 if(!meshes.some(m=>m.name==='s2shop-solid')){console.log('FAIL: no solid mesh');bad++;}if(c.triangles>4000){console.log('FAIL: > 4000 triangles');bad++;}
 if(dump){fs.mkdirSync(dump,{recursive:true});const o={};for(const m of meshes){const a=m.geometry.attributes;o[m.name]={p:Array.from(a.position.array,v=>+v.toFixed(3)),c:a.color?Array.from(a.color.array,v=>+v.toFixed(3)):null,uv:a.uv?Array.from(a.uv.array,v=>+v.toFixed(4)):null};}
  o.layout={clerk:L.clerk,displays:L.displays,store:L.store};fs.writeFileSync(path.join(dump,id+'.json'),JSON.stringify(o));}}
process.exit(bad?1:0);
