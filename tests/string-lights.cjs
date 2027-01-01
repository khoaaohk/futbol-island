// Strings of flags and strings of lights over the streets (Dec 31 2026, owner: "alternate the strings to have flags and lights. not all of them are flags").
// Without ?shore=1 every line is built exactly as before; with it the lines alternate down each street, the bulbs clear the ground and the walls, and each light
// sits on its bulb and moves with it. usage: node tests/string-lights.cjs
const assert=require('node:assert/strict'),path=require('node:path'),crypto=require('node:crypto'),base=path.resolve(__dirname,'..');
(async()=>{const T=require('three'),{L}=await require('../scripts/island-world-load.cjs').loadIslandWorld(base),S=L('lib/town/comicStreetBunting.ts'),C=L('lib/graphics/clothWind.ts'),P=L('lib/town/comicProps.ts'),G=L('lib/town/shoreAll/gate.ts');
 const all=Object.entries(S.STREET_BUNTING),lines=all.flatMap(([,l])=>l);
 const build=()=>{const out=[],puts=[],n=P.COMIC_GLOW_SPOTS.length,st=S.dressStreetBunting({put:(g,c,x,y,z)=>{const m=new T.Mesh(g);m.position.set(x,y,z);puts.push(m);return m;}});
  const h=crypto.createHash('sha256');for(const m of puts){const g=m.geometry;for(const a of ['position','normal'])h.update(Buffer.from(new Float32Array(g.getAttribute(a).array).buffer));h.update(Buffer.from(new Float32Array(m.userData.vertexTint).buffer));
   const c=Float32Array.from(m.userData.cloth);for(let i=2;i<c.length;i+=5)c[i]=c[i]?1:0;/* the flag ids only count up */h.update(Buffer.from(c.buffer));h.update(JSON.stringify(m.userData.noLanding));}
  return {st,puts,hash:h.digest('hex').slice(0,16),spots:P.COMIC_GLOW_SPOTS.splice(n)};};
 const old=build();
 // the output of the builder before this change (commit e20fb0b76), taken with this very function
 const BEFORE='98ccf98e81944ca5';if(process.env.PRINT_HASH){console.log(old.hash,JSON.stringify(old.st));return;}assert.equal(old.hash,BEFORE,'without ?shore=1 the strings are what they were');
 assert.equal(old.spots.length,0);assert.equal(old.st.bulbs,undefined);assert.equal(S.streetBulbs().bulbs.length,0);
 G.setShore(L('lib/town/shoreAll/index.ts'));const U=G.shore(),now=build();
 // alternation, in the order one meets them; the older string of world.ts (z -73) is flags
 let lights=0;for(const [id,ls] of all){const ax=id==='old-town-corner'||id==='eleven-park'?0:2,seq=ls.map(l=>({at:(l.a[ax]+l.b[ax])/2,k:S.isLights(l)}));if(id==='stadium-road')seq.push({at:-73,k:false});seq.sort((p,q)=>p.at-q.at);
  seq.forEach((e,i)=>{if(i)assert.notEqual(e.k,seq[i-1].k,`${id}: neighbours ${i-1} and ${i} differ`);if(e.k)lights++;});}
 const share=lights/(lines.length+1);assert.ok(share>=.45&&share<=.55,'about half are lights: '+share.toFixed(2));
 let bulbs=0,minWall=9,minY=99;for(const [i,l] of lines.entries()){if(!S.isLights(l))continue;assert.ok(S.buntingClearance(l)>=S.BUNTING_CLEAR);const s=S.bulbSlots(l),len=Math.hypot(...[0,1,2].map(k=>l.b[k]-l.a[k])),gaps=s.slice(1).map((e,k)=>(e.u-s[k].u)*len);
  assert.ok(Math.min(...gaps)>=.7&&Math.max(...gaps)<=1,'0.7 to 1 m apart');assert.ok(Math.max(...gaps)-Math.min(...gaps)>.1,'uneven');bulbs+=s.length;const own=s.filter(e=>e.tint).length/s.length;assert.ok(l.tints?own>.1&&own<.3:own===0);
  const m=now.puts[i],g=m.geometry,p=g.getAttribute('position'),N=g.getAttribute('normal'),uv=new T.Float32BufferAttribute(new Float32Array(p.count*2),2);
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3();for(let k=0;k<p.count;k+=3){a.fromBufferAttribute(p,k);b.fromBufferAttribute(p,k+1).sub(a);c.fromBufferAttribute(p,k+2).sub(a);b.cross(c);n.fromBufferAttribute(N,k).add(c.fromBufferAttribute(N,k+1)).add(a.fromBufferAttribute(N,k+2));const whole=b.dot(n);b.y=0;/* the glass has no normal that looks down */assert.ok(whole>-1e-9||b.dot(n)>-1e-9,'faces look outward');}
  const w=g.clone().translate(l.a[0],l.a[1],l.a[2]);w.setAttribute('uv',uv);C.markCloth(w,m.userData.cloth);const q=w.getAttribute('position'),wall=Math.abs(l.b[0]-l.a[0])>Math.abs(l.b[2]-l.a[2])?0:2,lo=Math.min(l.a[wall],l.b[wall]),hi=Math.max(l.a[wall],l.b[wall]);
  for(let k=0;k<q.count;k++){const v=C.unpackCloth(uv.getX(k),uv.getY(k));if(!v)continue;for(const t of [0,1.9,11.3,301.2]){const d=C.clothOffset(q.getX(k),q.getY(k),q.getZ(k),v,t),e=[q.getX(k)+d[0],0,q.getZ(k)+d[2]][wall];if(v.a>.1)minWall=Math.min(minWall,e-lo,hi-e);minY=Math.min(minY,q.getY(k)+d[1]);}}}
 assert.ok(minWall>=.03&&minY>=S.BUNTING_CLEAR,`closest to a wall ${minWall.toFixed(2)}, lowest ${minY.toFixed(2)}`);
 // the lights: one mesh, each on the middle of its glass, on the raised ground, moving with it
 const B=S.streetBulbs(),mesh=U.stringLights(T,new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),B,U.townLift,{glsl:C.CLOTH_GLSL,uniforms:C.CLOTH_WIND,slot:r=>C.packCloth(0,C.pennantA(r),0,0,0,C.CLOTH_PENNANT)},{night:{value:1},dusk:{value:0}});
 assert.equal(B.bulbs.length,bulbs);assert.equal(mesh.count,bulbs+lights*2);const A=mesh.instanceMatrix.array;let worst=0,k=0;
 for(const [i,l] of lines.entries()){if(!S.isLights(l))continue;const m=now.puts[i],q=m.geometry.clone().translate(l.a[0],l.a[1],l.a[2]);q.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(q.getAttribute('position').count*2),2));C.markCloth(q,m.userData.cloth);const p=q.getAttribute('position'),uv=q.getAttribute('uv');
  const lift=[0,.25,.5,.75,1].map(u=>{const e=S.buntingPoint(l,u);return U.townLift(l.a[0]+e[0],l.a[2]+e[2]);});assert.ok(Math.max(...lift)-Math.min(...lift)<.004,'the ground under a line of lights is level: it goes up whole and keeps its cloth marks: '+lift);
  for(const s of S.bulbSlots(l)){const o=k++*16,x=A[o+12],y=A[o+13]-U.townLift(x,A[o+14]),z=A[o+14],lv=C.unpackCloth(A[o+8],A[o+9]);let sum=[0,0,0],n=0,v0=null;for(let j=0;j<p.count;j++)if(Math.hypot(p.getX(j)-x,p.getY(j)-y,p.getZ(j)-z)<.13*s.scale&&Math.abs(p.getY(j)-y)<.002){sum=sum.map((e,c)=>e+p.getComponent(j,c));n++;v0=C.unpackCloth(uv.getX(j),uv.getY(j));}
   assert.ok(n>=12,'glass round the light');for(const t of [0,4.4,63.7]){const a=C.clothOffset(x,y,z,v0,t),b=C.clothOffset(x,y,z,lv,t);worst=Math.max(worst,Math.hypot(sum[0]/n+a[0]-x-b[0],sum[1]/n+a[1]-y-b[1],sum[2]/n+a[2]-z-b[2]));}}}
 assert.ok(worst<.03,'light and glass part by '+worst.toFixed(3));assert.equal(now.spots.length,lights*S.LIGHT_POOLS.length);
 // from afar (stringLights.ts FAR_GLSL, its own words): a string's light on the screen falls with the distance, no bulb touches the next, and near by it is what it was
 {const src=U.FAR_GLSL.replace(/vec4 bulbFar\(([^)]*)\)/,(_,a)=>'function bulbFar('+a.replace(/float /g,'')+')').replace(/\bfloat /g,'let ').replace(/vec4\(/g,'VEC('),far=new Function('min','max','mix','pow','exp2','smoothstep','VEC',src+';return bulbFar;')(Math.min,Math.max,(a,b,t)=>a+(b-a)*t,Math.pow,v=>2**v,(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);},(...v)=>v);
  for(const [name,H,fov] of [['desktop',800,50],['phone',1400,60]]){let was=Infinity;const row=[];for(const d of [10,30,50,100,150,300,450]){const px=2*d*Math.tan(fov*Math.PI/360)/H;let light=0,on=0;for(let k=0;k<80;k++){const [core,lit,halo,wide]=far(d,px,.1,.52,k%2?3:k%4?2:k%8?1:0);if(lit>.1)on++;light+=lit*Math.PI*(core/px)**2+halo*.15*Math.PI/4*(wide/px)**2;if(k===0&&d>=50)assert.ok(2*core*1.25/px<8,'a point, not a blob');}
    const [core,lit,halo]=far(d,px,.1,.52,0),gap=.85*80/on/px;light/=80*.85;if(d<=30){const g=1+d*.011;assert.ok(Math.abs(core-.1*g/(1+(g-1)*.45))<1e-9&&lit===1&&Math.abs(halo-1/(g*g))<1e-9,'near by as it was');}
    if(d>=50)assert.ok(gap>=2*core*1.1/px+.8,`${name} ${d} m: dark between the bulbs, ${gap.toFixed(1)} px apart, ${(2*core*1.1/px).toFixed(1)} wide`);assert.ok(light<was*.8,name+' '+d+' m: its light falls');was=light;row.push(`${d} m ${light.toFixed(1)}`);}
   console.log('  ',name,'light a metre of string on the screen:',row.join(', '));}}
 const tris=now.st.triangles;assert.ok(tris<14000,'triangles '+tris);
 console.log(`string lights passed: ${lights} of ${lines.length+1} strings are lights, ${bulbs} bulbs, ${now.spots.length} pools; strings ${old.st.triangles} -> ${tris} triangles, no draw by day; at dusk and night 1 draw of ${mesh.count*2} triangles; wall ${minWall.toFixed(2)} m, lowest ${minY.toFixed(2)} m, light to glass ${(worst*100).toFixed(1)} cm`);
})().catch(e=>{console.error(e);process.exit(1);});
