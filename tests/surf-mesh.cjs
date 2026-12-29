// The mesh of the wave and of the sea round it: whole. Every inner edge belongs to exactly two triangles, also where rows are left out ahead of the break or added in the tunnel, so no slit can open. node tests/surf-mesh.cjs
const assert=require('assert'),{load}=require('../scripts/surf/bundle.cjs'),M=load('lib/surf/surfWave.ts');
const say=(...a)=>console.log('ok',...a);
for(const tier of [0,1,2])for(const L of [0,1.6,2.4,3.2,3.8,5]){const {index}=M.waveParts(tier,L),geo=M.waveGeometry(tier,{H:2.8,tunnelLen:L}),pos=geo.getAttribute('position').array,wall=geo.userData.wall,edges=new Map();
 for(let i=0;i<index.length;i+=3){const t=[index[i],index[i+1],index[i+2]];assert(new Set(t).size===3,'a triangle without a face');assert(t.every(v=>v*3<pos.length),'a point that is not there');for(let e=0;e<3;e++){const a=t[e],b=t[(e+1)%3],k=a<b?a+','+b:b+','+a;edges.set(k,(edges.get(k)||0)+1);}}
 // the outline: first and last row, first and last column of the wall and of the net
 const cols=new Set(),rows=new Set(),nz=new Set(),nr=[];for(let v=0;v<wall;v++){rows.add(pos[v*3]);cols.add(pos[v*3+1]);}for(let v=wall;v<pos.length/3;v++)nz.add(pos[v*3+1]);
 const ends=s=>[Math.min(...s),Math.max(...s)],[r0,r1]=ends(rows),[c0,c1]=ends(cols),[z0,z1]=ends(nz),last=pos.length/3-nz.size,rim=v=>v<wall?[pos[v*3]===r0,pos[v*3]===r1,pos[v*3+1]===c0,pos[v*3+1]===c1]:[v<wall+nz.size,v>=last,pos[v*3+1]===z0,pos[v*3+1]===z1];
 let open=0,inner=0;for(const [k,n] of edges){const [a,b]=k.split(',').map(Number);assert(n<=2,`tier ${tier}, tunnel ${L}: an edge with ${n} triangles`);if(n===2){inner++;continue;}const p=rim(a),q=rim(b);if(!p.some((x,i)=>x&&q[i])){open++;if(open<4)console.log('  open edge',tier,L,[...pos.slice(a*3,a*3+3)],[...pos.slice(b*3,b*3+3)]);}}
 assert.equal(open,0,`tier ${tier}, tunnel ${L}: ${open} open edges inside the mesh`);assert(inner>1000);}
say('no slit in the mesh of the wave and the sea, three weights, six tunnels');
{const n=[0,1,2].map(t=>M.waveParts(t,3.8).index.length/3);assert(n[0]<19500&&n[1]<15000&&n[2]<7600,'triangles '+n);say('triangles of wave and sea',n.join(' '));}
// The slow waves that bend the relief of the wall never fold it over itself: a fold is a faint round edge in the water, as of a bubble (3 % of the wall had it, Dec 29 2026). Worked out from the shader's own numbers.
{const T=require('fs').readFileSync(require('path').join(__dirname,'../lib/surf/surfWave.ts'),'utf8'),m=T.match(/,(s1=sin\([^;]*);vBd=vec3\(([^;]*)\);/),amp=+T.match(/LAYER\(x,vec2\(0\.\),([\d.]+)/)[1];assert(m&&amp>0,'the bend is not where this test looks for it');
 const bend=new Function('o','u','c','const sin=Math.sin,'+m[1]+';return['+m[2]+'];'),w=2*Math.PI/96,at=(z,y,c)=>bend({x:z*w,y:y*w},y*w,c),n=13;let least=9;
 for(const dir of [1,-1])for(const lean of [.5,1,1.5]){const k=dir*(Math.floor(lean*n+.5)-1)/n;for(let c=0;c<240;c+=30)for(let z=0;z<96;z+=1.5)for(let y=0;y<96;y+=1.5){const e=.05,a=at(z+e,y,c),b=at(z-e,y,c),p=at(z,y+e,c),q=at(z,y-e,c),g=(u,v)=>(u-v)*amp/(2*e);
  least=Math.min(least,(1+g(a[0],b[0]))*(1+2*g(p[1],q[1]))-(g(p[0],q[0])-k)*2*g(a[1],b[1]));}}
 assert(least>.08,'the relief folds over itself: '+least.toFixed(2));console.log('ok the relief of the wall never folds over itself, narrowest place '+least.toFixed(2));}
