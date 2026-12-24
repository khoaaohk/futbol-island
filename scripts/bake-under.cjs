// Bakes the under-water sea: node scripts/bake-under.cjs all [part/of]  or  i_j ...  or  list   ->  public/under/<i>_<j>.bin
//   list  writes lib/under/seaPieces.ts (which pieces hold water) and public/under/sea.bin (the whole sea in 8 m steps, for the large map)
// Same input, same bytes.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),loaded=new Map(),at=p=>fs.existsSync(p+'.ts')?p+'.ts':fs.existsSync(p+'.tsx')?p+'.tsx':p+'/index.ts';
function load(f){f=path.resolve(base,f);if(loaded.has(f))return loaded.get(f).exports;const m={exports:{}};loaded.set(f,m);
 vm.runInThisContext('(function(exports,module,require){'+ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText+'\n})',{filename:f})(m.exports,m,id=>id.startsWith('@/')?load(at(path.join(base,id.slice(2)))):id.startsWith('.')?load(at(path.resolve(path.dirname(f),id))):require(id));return m.exports;}
const P=load('lib/under/place.ts'),R=load('lib/under/seaRegions.ts'),F=load('lib/under/seaFloor.ts'),L=load('lib/town/landmass.ts'),out=path.join(base,'public/under');fs.mkdirSync(out,{recursive:true});
const G=R.GRID,E=R.SEA_EDGE,args=process.argv.slice(2);
if(args[0]==='list'){const rows=[];for(let j=G.j0;j<=G.j1;j++){let s='';for(let i=G.i0;i<=G.i1;i++){const x0=R.PIECE_X0+i*80,z0=R.PIECE_Z0+j*80;let wet=false;for(let b=0;b<=80&&!wet;b+=5)for(let a=0;a<=80&&!wet;a+=5){const x=x0+a,z=z0+b,q=((Math.abs(x-E.x)/(E.rx+70))**4+(Math.abs(z-E.z)/(E.rz+70))**4);wet=q<1&&!L.onLand(x,z)&&F.seaDepthAt(x,z)>.9;}s+=wet?'1':'0';}rows.push(s);}
 fs.writeFileSync(path.join(base,'lib/under/seaPieces.ts'),`/** Which pieces of the sea hold water (written by scripts/bake-under.cjs list): a row per j, from GRID.j0, a sign per i, from GRID.i0. */\nimport {GRID} from './seaRegions';\nexport const SEA_ROWS=[\n${rows.map(r=>` '${r}',`).join('\n')}\n] as const;\nexport const hasPiece=(i:number,j:number)=>SEA_ROWS[j-GRID.j0]?.[i-GRID.i0]==='1';\n`);
 const w=(G.i1-G.i0+1)*10,h=(G.j1-G.j0+1)*10,b=Buffer.alloc(4+w*h);b.writeUInt16LE(w,0);b.writeUInt16LE(h,2);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const x=R.PIECE_X0+G.i0*80+i*8+4,z=R.PIECE_Z0+G.j0*80+j*8+4;b[4+j*w+i]=L.onLand(x,z)?255:Math.min(250,Math.round(F.seaDepthAt(x,z)*6));}
 // only the sea itself: ponds and wet corners inside the land are land on this map
 const sea=new Uint8Array(w*h),todo=[0];sea[0]=1;while(todo.length){const k=todo.pop(),i=k%w;for(const [m,ok] of [[k-1,i>0],[k+1,i<w-1],[k-w,k>=w],[k+w,k<w*(h-1)]])if(ok&&!sea[m]&&b[4+m]!==255&&b[4+m]>=5){sea[m]=1;todo.push(m);}}
 for(let k=0;k<w*h;k++)if(!sea[k])b[4+k]=255;
 fs.writeFileSync(path.join(out,'sea.bin'),b);console.log(rows.join('\n'),rows.join('').split('1').length-1,'pieces, map',zlib.gzipSync(b).length);process.exit(0);}
/** Finer where the floor has shape. */
const steps=(i,j)=>{if(i===3&&j===2)return 50;const x=R.PIECE_X0+i*80+40,z=R.PIECE_Z0+j*80+40;if(R.SEA_PLACES.some(p=>p.kind!=='dunes'&&Math.hypot(x-p.x,z-p.z)<Math.max(p.rx,p.rz)+48))return 44;return load('lib/town/water/diveSpots.ts').DIVE_SPOTS.some(s=>Math.hypot(s.x-x,s.z-z)<74)||i>=2&&i<=4&&j>=1&&j<=3||R.SEA_PLACES.some(p=>Math.hypot(x-p.x,z-p.z)<100)?40:28;};
let list=args.filter(a=>/^-?\d+_-?\d+$/.test(a)).map(q=>q.split('_').map(Number));if(args[0]==='all'){const [a,b]=(args[1]??'0/1').split('/').map(Number),M=load('lib/under/seaPieces.ts');for(let j=G.j0;j<=G.j1;j++)for(let i=G.i0;i<=G.i1;i++)if(M.hasPiece(i,j))list.push([i,j]);list=list.filter((_,k)=>k%b===a);}
let sum=0,top=0;for(const [i,j] of list){const t=Date.now(),b=P.bakePiece(i,j,steps(i,j)),u=Buffer.from(b.bytes);fs.writeFileSync(path.join(out,`${i}_${j}.bin`),u);const z=zlib.gzipSync(u,{level:9}).length;sum+=z;top=Math.max(top,z);if(list.length<12)console.log(`${i}_${j}: ${b.things} things, ${(u.length/1024).toFixed(1)} kB, ${(z/1024).toFixed(1)} kB gzip, ${Date.now()-t} ms`);}
console.log(list.length+' pieces, all '+(sum/1024).toFixed(1)+' kB gzip, biggest '+(top/1024).toFixed(1));
