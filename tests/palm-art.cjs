// The island's palms and their boughs in the wind (PALMS-1, Dec 29 2026; lib/town/palmArt.ts, lib/town/wallArt.ts windBoughs, lib/graphics/islandWind.ts), headless, no island built:
//  1. a palm's cost: triangles from far / in the shadows (never more than the palm before) and from near, and how many corners are left when equal ones are kept once;
//  2. its shape: the crown sits on the trunk's real tip, reaches no farther than the train's clearance allows, hangs no lower than a head, no two alike, nothing broken;
//  3. the marks: every corner of a crown is on a bough; the hub and the way it points come back out of the uv slot, whatever the palm's place and turn; near and far crown carry the same boughs;
//  4. a crown leans exactly as its trunk's tip does (they never part); a leaf keeps its painted vein;
//  5. the shader's own text, run with a phone's 32 bit rounding (tests/glsl-eval.cjs): the foot of a trunk stays, crown and trunk move as one, every frond in its own time, a gust reaches the palm 20 m on later;
//  6. the wind's price: at most four sines a corner on a bough, three on any other; the ready-made island builds no crown.
// usage: node tests/palm-art.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three'),cache=new Map(),{run}=require('./glsl-eval.cjs');
const context=vm.createContext({console,Math,Set,Map,Float32Array,Uint8Array,Array,Object,Number,String,Error});
function load(file){file=path.resolve(base,file);if(cache.has(file))return cache.get(file);const m={exports:{}};cache.set(file,m.exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,r=id=>id==='three'?T:/islandWind|palmArt|wallArt/.test(id)?load(path.resolve(path.dirname(file),id)+'.ts'):{};
 vm.runInContext('(function(exports,module,require){'+code+'\n})',context)(m.exports,m,r);return m.exports;}
const P=load('lib/town/palmArt.ts'),A=load('lib/town/wallArt.ts'),W=load('lib/graphics/islandWind.ts');
const make=(x,z,height,full,more={})=>{const parts=[],r=P.palmPieces({x,z,height,full,put:(g,c,px,py,pz,o)=>parts.push({g,c,at:[px,py,pz],...o}),...more});return {...r,parts};};
const once=g=>{const L=Object.values(g.attributes),s=new Set();for(let i=0;i<L[0].count;i++)s.add(L.map(a=>a.array.slice(i*a.itemSize,(i+1)*a.itemSize).join()).join('|'));return s.size;},tris=g=>(g.index?g.index.count:g.attributes.position.count)/3;
const spots=[];for(let i=0;i<60;i++)spots.push([Math.sin(i*3.1)*640,Math.cos(i*1.7)*380,3.7+i%15*.5]);

// ---- 1. cost, 2. shape ----
const stats={};for(const full of [true,false]){let far=0,near=0,corners=0,reach=0,low=9,gap=0;const shapes=new Set();
 for(const [x,z,h] of spots){const p=make(x,z,h,full);let f=0,n=0;
  for(const q of p.parts){const pos=q.g.attributes.position,t=tris(q.g);if(q.lod!==2)f+=t;if(q.lod!==1)n+=t;corners+=once(q.g)/spots.length;assert(q.g.index||pos.count%3===0);assert(Array.from(pos.array).every(Number.isFinite)&&Array.from(q.g.attributes.normal.array).every(Number.isFinite),'a broken corner');
   assert.equal(q.tint.length,pos.count*3);if(q.g.type==='PalmFrondPlane'){for(let i=0;i<pos.count;i++){reach=Math.max(reach,Math.hypot(pos.getX(i),pos.getZ(i)));low=Math.min(low,h+pos.getY(i));}if(q.lod===1)shapes.add(Array.from(pos.array.slice(30,60),v=>v.toFixed(1)).join());}}
  far=Math.max(far,f);near=Math.max(near,n);gap=Math.max(gap,Math.hypot(...p.hub.map((v,i)=>v-p.top[i])));}
 stats[full?'full':'lite']={far,near,corners:Math.round(corners),reach:+reach.toFixed(2),low:+low.toFixed(2)};
 assert(far<=(full?358:206),'from far and in the shadows no more than the palm before: '+far);assert(near<=(full?900:560),'from near: '+near);assert(corners<=(full?1030:610),'corners kept: '+corners);
 assert(reach<=3.6,'inside the train\'s clearance (trainLayout.ts PALM_LINE_CLEAR): '+reach);assert(low>=1.75,'a frond at head height: '+low);assert(gap<1e-6,'the crown is on the trunk\'s tip');assert(shapes.size>55,'no two alike: '+shapes.size);}

// ---- 3. marks, 4. never part ----
const mod=(v,k)=>((v%k)+k)%k;let seen=0,worst=0,turn=0;const moving=[];
for(const [x,z,h] of spots.slice(0,24)){const yaw=x*.7,G=new T.Group();G.position.set(x,h-3,z);G.rotation.y=yaw;const p=make(x,z,h,true),done=p.parts.map(q=>{const m=new T.Mesh(q.g);m.position.set(...q.at);G.add(m);G.updateMatrixWorld(true);const g=q.g.clone().applyMatrix4(m.matrixWorld);if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
   if(q.g.type==='PalmFrondPlane')for(let i=0;i<g.attributes.uv.count;i++)g.attributes.uv.setY(i,A.LEAF_UV+100*g.attributes.uv.getY(i));// as paintLeaves leaves them
   if(q.boughs){assert.equal(q.boughs.reduce((s,b)=>s+b[4],0),g.attributes.position.count,'every corner of a crown is on a bough');A.windBoughs(g,m.matrixWorld.elements,q.boughs);}return {...q,g,kind:q.g.type,hub:new T.Vector3().setFromMatrixPosition(m.matrixWorld)};});
 const b=new T.Box3();for(const q of done){q.g.computeBoundingBox();b.union(q.g.boundingBox);}for(const q of done)W.markSway(q.g,b.min.y,b.max.y-b.min.y,1);
 const trunk=done.find(q=>q.kind==='PalmTube'&&!q.lod).g,t=trunk.attributes;let top=0;for(let i=1;i<t.position.count;i++)if(t.position.getY(i)>t.position.getY(top))top=i;const lean=t.uv.getX(top);assert.equal(t.uv.getY(top),W.SWAY_FLAG);
 for(const q of done.filter(q=>q.boughs)){const uv=q.g.attributes.uv,pos=q.g.attributes.position;let run=0,left=q.boughs[0][4];
  for(let i=0;i<uv.count;i++){while(left===0)left=q.boughs[++run][4];left--;const f=mod(uv.getY(i),1)*32,n=Math.floor(f),c=Math.floor(uv.getX(i)),leaf=Math.floor(uv.getY(i));assert(n>=1&&n<=31&&uv.getX(i)<131073,'a bough mark');assert([A.LEAF_UV-100,A.LEAF_UV,A.LEAF_UV+100].includes(leaf),'the vein stays: '+leaf);
   // the shader's own steps (islandWind.ts): from the hub to this corner
   const H=[8,4,8],k=[c%64,Math.floor(c/4096),Math.floor(c/64)%64].map(v=>v*.25),at=[pos.getX(i),pos.getY(i),pos.getZ(i)],r=at.map((v,j)=>mod(v-k[j]+H[j],2*H[j])-H[j]),hub=at.map((v,j)=>v-r[j]),want=[q.hub.x,q.hub.y,q.hub.z];
   worst=Math.max(worst,...hub.map((v,j)=>Math.abs(v-want[j])));assert(Math.abs(f-n-lean)<.05/* its hub's height is kept to 12 cm: a centimetre in the strongest gust, inside the knob */,'crown and trunk lean as one: '+(f-n)+' '+lean);
   const a=(n-1)*.129032,u=[Math.abs(a-2)-1,1-Math.abs(a-1)+2*Math.max(a-3,0)],az=q.boughs[run][3]-yaw,d=Math.atan2(u[1],u[0])-az;turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(d),Math.cos(d))));seen++;}}
 moving.push({done,trunk,top});
 const [a,c]=[1,2].map(l=>done.find(q=>q.lod===l&&q.boughs).boughs.map(b=>b.slice(0,4).join()).join('|'));assert(c.startsWith(a),'near and far crown move as one (from near one frond more)');}
assert(worst<=.1251,'the hub comes back: '+worst);assert(turn<.14,'the way it points comes back: '+turn);

// ---- 5. the shader itself ----
{const src=fs.readFileSync(path.join(base,'lib/graphics/islandWind.ts'),'utf8'),text=src.slice(src.indexOf('vec3 islandWind('),src.indexOf('}`;')+1),wind=(t,single=true)=>run(text,{uWindT:t,uWindAmp:W.WIND_AMP},{single}).islandWind;
 const at=(g,i)=>[[g.attributes.position.getX(i),g.attributes.position.getY(i),g.attributes.position.getZ(i)].map(Math.fround),[g.attributes.uv.getX(i),g.attributes.uv.getY(i)]],d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);let part=0,tip=0,foot=0,round=0,both=0,times=0;
 for(const {done,trunk,top} of moving.slice(0,8)){const crown=done.find(q=>q.lod===2&&q.boughs),g=crown.g,hub=[crown.hub.x,crown.hub.y,crown.hub.z],ends=[],feet=[];let i=0;for(const b of crown.boughs){let far=i,near=i;const r=k=>d(at(g,k)[0],hub);for(let k=i;k<i+b[4];k++){if(r(k)>r(far))far=k;if(r(k)<r(near))near=k;}ends.push(far);feet.push(near);i+=b[4];}
  let low=0;for(let k=1;k<trunk.attributes.position.count;k++)if(trunk.attributes.position.getY(k)<trunk.attributes.position.getY(low))low=k;
  for(let t=3;t<40;t+=1.7){const w=wind(t),exact=wind(t,false),T0=w(...at(trunk,top));foot=Math.max(foot,Math.hypot(...w(...at(trunk,low))));for(const k of feet)part=Math.max(part,d(w(...at(g,k)),T0));let up=0,down=0;for(const k of ends){const v=w(...at(g,k)),m=d(v,T0);tip=Math.max(tip,m);round=Math.max(round,d(v,exact(...at(g,k))));if(v[1]-T0[1]>.01)up++;if(v[1]-T0[1]<-.01)down++;}times++;if(up>=2&&down>=2)both++;}}
 assert(foot<1e-3,'the trunk is rooted: '+foot);assert(part<.06,'the crown stays on its trunk: '+part);assert(tip>.12&&tip<.6,'a frond moves, and not wildly: '+tip);assert(both>times*.7,'fronds go up while others go down: '+both+' of '+times);assert(round<.004,'32 bits are enough: '+round);
 const peak=m=>{let b=[0,-1];for(let t=20;t<25.7;t+=.05){const v=wind(t)([300+.83*m,6,100+.56*m],[.7,-1000])[0];if(v>b[1])b=[t,v];}return b[0];},late=peak(20)-peak(0);assert(late>.7&&late<2.2,'a gust reaches the palm 20 m on later: '+late);
 stats.wind={tip:+tip.toFixed(2),crownFromTrunk:+part.toFixed(3),gust20m:+late.toFixed(2)};}

// ---- 6. price ----
{const s=fs.readFileSync(path.join(base,'lib/graphics/islandWind.ts'),'utf8'),g=s.slice(s.indexOf('vec3 islandWind('),s.indexOf('}`;')),all=(g.match(/\bsin\(/g)||[]).length,b=(g.slice(g.indexOf('if(n>0.)'),g.indexOf('return uWindAmp')).match(/\bsin\(/g)||[]).length;assert(all<=4&&all-b<=3,'sines '+all+', '+(all-b));assert(!/\bcos\(|atan\(|pow\(/.test(g));
 assert(make(10,20,6,true,{bare:true}).parts.filter(p=>p.g.type==='PalmFrondPlane').every(p=>p.g.attributes.position.count===3),'the ready-made island: a stand-in');}
console.log('palm-art PASS',JSON.stringify(stats),seen+' crown corners: hub back within '+(worst*100).toFixed(1)+' cm, direction within '+(turn*57.3).toFixed(1)+' degrees');
