// The lawn's rim on the beach (?shore=1, lib/town/shoreAll/lawnRim.ts): no brightness step where the rim stops, and grass that thins out over 1 to 2 m.
// The rim's program is read as text (its sand must BE the beach's words), then both sides are worked out on the processor from the real tiles.
const assert=require('node:assert/strict'),{createLoader}=require('./summit-harness.cjs'),load=createLoader();
const G=load('lib/graphics/groundTint.ts'),C=load('lib/graphics/comicGround.ts'),S=load('lib/graphics/sandPicture.ts'),R=load('lib/town/shoreAll/lawnRim.ts'),E=load('lib/town/surfaceEdges.ts').EDGE;
const it=S.sandPictureSteps();let q;do q=it.next();while(!q.done);const sand=q.value,data=C.comicTileData('grass'),tile={value:{image:{data},needsUpdate:false}};
const glsl=R.lawnRim({sand:G.comicSandGlsl,base:'vec3(.8)',grade:[1,1,1],tile});
assert(glsl.includes(G.comicSandGlsl()),'the rim draws the beach\'s own sand');assert(!/uSandRim|sampler2D/.test(glsl),'no sand of its own, no new sampler');assert.equal((glsl.match(/texture2D/g)||[]).length,2,'two reads, on the rim alone');
for(let i=1;i<data.length;i+=4)if(data[i]!==128)assert.fail('level sand before the picture is there');assert(R.lendWind(tile,sand));for(let i=1;i<data.length;i+=4096+4)assert.equal(data[i],sand[i]);assert.equal(R.lendWind(tile,new Uint8Array(4)),false);
assert(!/gt\.g\b/.test(C.comicGrassToneGlsl()),'the lawn never reads the lent channel');
const N=256,tap=(d,u,v,c)=>{const x=u*N-.5,y=v*N-.5,i=Math.floor(x),j=Math.floor(y),s=x-i,t=y-j,w=k=>((k%N)+N)%N,a=(m,n)=>d[(w(n)*N+w(m))*4+c]/255;return (a(i,j)*(1-s)+a(i+1,j)*s)*(1-t)+(a(i,j+1)*(1-s)+a(i+1,j+1)*s)*t;},cl=v=>Math.min(1,Math.max(0,v)),K=G.COMIC_SAND,M=R.RIM;
/** the brightness (green) of the sand words at a place: hour = uSandTone's green and blue */
const tone=(n,r,g,b,[y,z],k)=>{const dry=cl(n*5-.5),damp=cl(-n*4.5-.36),sg=cl(z*3-6),rr=(g*2-1)*(1-.18*sg);return y*(1+K.dry[1]*dry-K.damp[1]*damp-(1-K.lee[1])*K.leeMix*4*dry*(1-dry))*(1+.2*sg*(r+b-1))*(1-cl(Math.abs(rr)*4-2)*cl(n*2+.6)*(rr>0?K.ripple*k:-K.rippleLight*k));};
const own=(x,z,n)=>[(.83*x-.56*z)*.1+n*.11,(.56*x+.83*z)*.1+n*.11],hours={day:[1.5,2.4],sunset:[1.1,1.1],night:[.66,1]};
for(const [name,h] of Object.entries(hours)){let was=0,now=0,far=0;const k=1200;for(let i=0;i<k;i++){const x=-300+i*.47,z=-184+Math.sin(i*.05)*9,n=G.groundMottle(x,z),[u,v]=own(x,z,n),f=M.small/12.8,ground=tone(n,tap(sand,u,v,0),tap(sand,u,v,1),tap(sand,u,v,2),h,G.ISLAND_SEA_RIPPLE),
  a=tap(data,u,v,3),b=tap(data,x*f,z*f,3),rim=tone(n,.5+(a-.5)*M.grain[0]+(b-.5)*M.grain[1],tap(data,u,v,1),.5,h,G.ISLAND_SEA_RIPPLE),old=h[0]*(1+.09*n);const d=rim/ground-1;now+=Math.abs(d)/k;far+=d/k;was+=Math.abs(old/ground-1)/k;}
 console.log(`${name}: step at the border ${(was*100).toFixed(1)} % before, ${(now*100).toFixed(1)} % now (mean ${(far*100).toFixed(2)} %)`);assert(Math.abs(far)<.006,'no lighter side');assert(now<(name==='day'?.035:.002),name+': no step ('+now+')');}
/** the share of grass over the rim's metres (its middle width), 3000 places each */
const width=E.inset+(E.minWidth+E.maxWidth)/2,ss=(a,b,v)=>{const t=cl((v-a)/(b-a));return t*t*(3-2*t);},prof=[];let part=0,all=0;
for(let e=0;e<=1.0001;e+=.02){let s=0;for(let i=0;i<3000;i++){const x=-300+i*.317,z=-184+(i*.731)%17,n=G.groundMottle(x,z),[u,v]=own(x,z,n),f=M.small/12.8,b=ss(M.from,M.to,e+Math.min(1,Math.min(e,1-e)*3)*((tap(data,x/12.8,z/12.8,3)-.5)*M.patch-(tap(data,x*f,z*f,0)-.5)*M.blade+(tap(data,u,v,3)-.5)*M.fine));s+=b;if(b>.02&&b<.98)part++;all++;}prof.push(s/3000);}
assert(prof[0]===0&&Math.abs(prof.at(-1)-1)<1e-9,'whole lawn at one side, bare beach at the other');for(let i=1;i<prof.length;i++)assert(prof[i]>=prof[i-1]-.02,'it only thins');const at=p=>prof.findIndex(v=>v>=p)*.02*width,w=at(.9)-at(.1);
console.log(`grass thins from 90 to 10 % over ${w.toFixed(2)} m (rim ${width.toFixed(2)} m); ${(100*part/all).toFixed(0)} % of the rim is blended`);assert(w>=1&&w<=2);assert(part/all>.25,'blended, not cut');
/** where the cliffs' foot dips under the lawn it is lawn too, out to the lawn's own edge; rock, the hill and the beach keep their numbers */
{const {meetLawn}=load('lib/town/shoreWest/meetLawn.ts'),row=[[-2,-.1,-1.8,1],[-6,-.1,-2,1],[5,-.1,-1.5,1],[-2,3,-.5,1],[-2,-.1,0,-1],[-9,-.1,5,1]],p={pos:Float32Array.from(row.flatMap(r=>[r[0],r[1],0])),mix:Float32Array.from(row.flatMap(r=>[r[2],6,.62,r[3]])),shore:new Float32Array(row.length)};
 assert.equal(meetLawn([p],x=>-x),3);assert.deepEqual(row.map((_,i)=>+p.mix[i*4].toFixed(2)),[2.5,6,-1.5,-.5,0,6]);assert.equal(meetLawn([p],x=>-x),0,'once is enough');}
/** what a pixel of the rim costs in the comic look, against the rim it replaces; the lawn itself must not pay */
{const T=require('three'),P=require('./glsl-program-cost.cjs'),had=global.window;global.window={location:{search:'?look=comic'}};const L=createLoader(),K=L('lib/graphics/comicLook.ts'),Q=L('lib/graphics/groundTint.ts'),gate=L('lib/town/shoreAll/gate.ts'),stock={...T.ShaderChunk};
 try{assert(K.comicOn());const cost=on=>{gate.setShore(on?{lawnRim:L('lib/town/shoreAll/lawnRim.ts').lawnRim}:null);const m=Q.applyGroundTint(new T.MeshStandardMaterial({roughness:.94}),'grass'),q=P.patched(T,m,'physical','ACESFilmicToneMapping',{...stock,...K.comicChunks(stock)});return {key:m.customProgramCacheKey(),source:q.source,rim:P.programCost(q.source,q.defines),lawn:P.programCost(q.source,q.defines,[/if\(vEdge\.x>\.004&&vEdge\.y<\.5\)/g,/if\(vEdge\.x>\.004\)/g])};},a=cost(false),b=cost(true);
  console.log(`rim pixel ${a.rim.alu} sums ${a.rim.tex} reads -> ${b.rim.alu} / ${b.rim.tex}; lawn pixel ${a.lawn.alu} / ${a.lawn.tex} -> ${b.lawn.alu} / ${b.lawn.tex}`);
  assert(!/-rim/.test(a.key)&&!a.source.includes('vEdge.y<.5'),'without the switch nothing of it');assert(/-rim$/.test(b.key),'a key of its own');assert.equal(b.rim.tex-a.rim.tex,2);assert(b.lawn.alu-a.lawn.alu<=2&&b.lawn.tex===a.lawn.tex,'open lawn pays nothing');assert(b.rim.alu-a.rim.alu<=95);
 }finally{gate.setShore(null);if(had===undefined)delete global.window;else global.window=had;}}
console.log('shore-rim: OK');
