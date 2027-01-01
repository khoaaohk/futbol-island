// The shore map round the cove's new land (?cove=1): node scripts/bake-cove-shore.cjs   ->  lib/town/shoreHills/shorePatch.data.ts
// The island's own shore arithmetic (lib/graphics/islandShore.ts) once more over the shipped shore planes with the headland's ground laid in;
// kept is only what differs inside the cove's limit (bay.ts). Everything else on the page stays the shipped file's own numbers.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),loaded=new Map(),at=p=>[p+'.ts',p+'.tsx',p+'/index.ts',p].find(q=>fs.existsSync(q)&&fs.statSync(q).isFile());
function load(f){f=path.resolve(base,f);if(loaded.has(f))return loaded.get(f).exports;const m={exports:{}};loaded.set(f,m);if(f.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(f,'utf8'));return m.exports;}
 vm.runInThisContext('(function(exports,module,require){'+ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText+'\n})',{filename:f})(m.exports,m,id=>id.startsWith('@/')?load(at(path.join(base,id.slice(2)))):id.startsWith('.')?load(at(path.resolve(path.dirname(f),id))):require(id));return m.exports;}
globalThis.__fiStadium2Land=load('lib/town/stadium2Land.ts');
const cur=JSON.parse(fs.readFileSync(path.join(base,'public/island/current-s2.json'),'utf8')).comic,wi=JSON.parse(fs.readFileSync(path.join(base,'public/island',cur,'packs/world-index5.json'),'utf8'));
const get=n=>{const f=wi.files[n].file,p=[path.join(base,'public/island',cur,'packs',path.basename(f)),path.join(base,'public/island/p',path.basename(f))].find(q=>fs.existsSync(q));return new Uint8Array(zlib.gunzipSync(fs.readFileSync(p)));};
const IS=load('lib/graphics/islandShore.ts'),G=IS.SHORE_GRID,{NX,NZ,TX,TZ,MIN_X,MIN_Z}=G,lv=IS.SHORE_LEVELS;load('lib/town/shoreHills/island.ts');const B=load('lib/town/shoreHills/bay.ts'),LO=load('lib/town/shoreHills/loft.ts'),H=load("lib/town/shoreHills/headland.ts"),GR=load("lib/town/shoreHills/ground.ts");
let F0=null;IS.runShoreSync(IS.shoreFileSteps(get('shore-field'),f=>{F0=f;}));
const planes=get('town-shore'),lift=IS.shoreLiftSync(planes);let P0=null;IS.runShoreSync(IS.shoreSteps(()=>lift.slice(),f=>{P0=f;},true));
// the new ground from above, on the 1 m grid
const sh=LO.newShell();LO.layRock(sh,GR.rockLoft(),GR.rockPair);for(const [x,z,y,r,k,q] of H.HEADLAND_STONES)LO.boulder(sh,x,y,z,r,k,q);{const g=GR.laySkin(LO.newShell()),n=sh.pos.length/3;sh.pos.push(...g.pos);for(const i of g.index)sh.index.push(n+i);}
const L1=lift.slice();let laid=0;for(let t=0;t<sh.index.length;t+=3){const q=sh.pos,A=sh.index[t]*3,E=sh.index[t+1]*3,D=sh.index[t+2]*3,ax=q[A],ay=q[A+1],az=q[A+2],bx=q[E],by=q[E+1],bz=q[E+2],cx=q[D],cy=q[D+1],cz=q[D+2],ar=(bx-ax)*(cz-az)-(bz-az)*(cx-ax);if(Math.abs(ar)<1e-7)continue;
 for(let j=Math.floor(Math.min(az,bz,cz)-MIN_Z-.5);j<=Math.ceil(Math.max(az,bz,cz)-MIN_Z-.5);j++)for(let i=Math.floor(Math.min(ax,bx,cx)-MIN_X-.5);i<=Math.ceil(Math.max(ax,bx,cx)-MIN_X-.5);i++){const x=MIN_X+i+.5,z=MIN_Z+j+.5,b=((x-ax)*(cz-az)-(z-az)*(cx-ax))/ar,c=((bx-ax)*(z-az)-(bz-az)*(x-ax))/ar;if(b<0||c<0||b+c>1)continue;const y=Math.max(-.5,Math.min(1.5,ay+(by-ay)*b+(cy-ay)*c-lv.water)),k=j*NX+i;if(y>L1[k]){L1[k]=y;laid++;}}}
let F1=null;IS.runShoreSync(IS.shoreSteps(()=>L1,f=>{F1=f;},true));
const same=(a,b)=>{let m=0;for(let i=0;i<a.length;i++)m=Math.max(m,Math.abs(a[i]-b[i]));return m;};console.log('the shipped file against the same sums from its planes: distance off by at most',same(F0.coarse,P0.coarse).toFixed(4),'m; ground cells laid',laid);
// ---- the 2 m map: distance (R) and highest ground, inside the limit
const T=require('three'),h16=T.DataUtils.toHalfFloat,W={x0:1e9,x1:-1,z0:1e9,z1:-1},R=new Map(),up=new Map();
for(let y=0;y<TZ;y++)for(let x=0;x<TX;x++){const wx=MIN_X+2*x+1,wz=MIN_Z+2*y+1;if(!B.inLimit(wx,wz))continue;const k=y*TX+x,d=F1.coarse[k]-P0.coarse[k];if(Math.abs(d)>.004){const v=F0.coarse[k]+d*B.inside(wx,wz);if(Math.abs(v-F0.coarse[k])>.004){R.set(k,v);W.x0=Math.min(W.x0,x);W.x1=Math.max(W.x1,x);W.z0=Math.min(W.z0,y);W.z1=Math.max(W.z1,y);}}if(Math.abs(F1.high2[k]-P0.high2[k])>.004)up.set(k,F1.high2[k]);}
// ---- the strip: every quad in the window round the new land comes from the new sums
const win={x0:-48,x1:46,z0:176,z1:244},mid=(t,i)=>{let x=0,z=0;for(let q=0;q<6;q++){const v=t.indices[i+q];x+=t.positions[v*3]/6;z+=t.positions[v*3+2]/6;}return x>win.x0&&x<win.x1&&z>win.z0&&z<win.z1;};
const V=[],Q=[],idx=new Map();let gone=0;for(const t of F0.tiles)for(let i=0;i<t.indices.length;i+=6)if(mid(t,i))gone++;
for(const t of F1.tiles)for(let i=0;i<t.indices.length;i+=6){if(!mid(t,i))continue;const c=[t.indices[i],t.indices[i+2],t.indices[i+1],t.indices[i+5]].map(v=>{const x=t.positions[v*3],z=t.positions[v*3+2],key=x+','+z;let n=idx.get(key);if(n===undefined){n=V.length;idx.set(key,n);V.push([x,t.positions[v*3+1],z,t.lifts[v],t.shores[v],t.viss[v],t.opens[v],t.beaches[v]]);}return n;});Q.push(c);}
// ---- one small file: numbers in millimetres
const w=W.x1-W.x0+1,h=W.z1-W.z0+1,dist=new Int16Array(w*h).fill(32767),high=new Int16Array(w*h).fill(32767),mm=v=>Math.max(-32000,Math.min(32000,Math.round(v*1000/ (Math.abs(v)>32?10:1))));
for(const [k,v] of R)dist[(Math.floor(k/TX)-W.z0)*w+k%TX-W.x0]=Math.round(Math.min(80,v)*400);for(const [k,v] of up){const x=k%TX-W.x0,y=Math.floor(k/TX)-W.z0;if(x>=0&&x<w&&y>=0&&y<h)high[y*w+x]=Math.round(v*1000);}void mm;
const vert=new Int16Array(V.length*7);V.forEach((v,i)=>vert.set([Math.round((v[0]-win.x0)*2),Math.round((v[2]-win.z0)*2),Math.round(v[1]*1000),Math.round(v[3]*1000),Math.round(v[4]*1000),Math.round(v[5]*1000),(v[6]?256:0)+Math.round(v[7]*255)],i*7));const quad=new Uint16Array(Q.length*4);Q.forEach((q,i)=>quad.set(q,i*4));
const all=Buffer.concat([dist,high,vert,quad].map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength))),head={x:MIN_X+2*W.x0,z:MIN_Z+2*W.z0,w,h,win,verts:V.length,quads:Q.length};
fs.writeFileSync(path.join(base,'lib/town/shoreHills/shorePatch.data.ts'),`/** The shore map round the cove's new land (written by scripts/bake-cove-shore.cjs; read by shorePatch.ts). */\nexport const HEAD=${JSON.stringify(head)} as const;\nexport const DATA='${all.toString('base64')}';\n`);
console.log('map cells',R.size,'of',w*h,'| strip quads out',gone,'in',Q.length,'verts',V.length,'|',(all.length/1024).toFixed(1),'KB raw,',(zlib.gzipSync(all.toString('base64')).length/1024).toFixed(1),'KB gzip');
