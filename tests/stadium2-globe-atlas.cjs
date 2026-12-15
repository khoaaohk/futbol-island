#!/usr/bin/env node
// globe-ios (Dec 14 2026): the World Globe's atlas on iPhones (the owner's real iPhone on the live site: a solid green ball + a blank
// band on first sight; WebKit drops the detached canvas's pixels after a paint and the old code repainted only the pills over it).
// Pins: (1) paintGlobeAtlas draws EVERY region in one pass from scratch on a mock 2D context: the map fill, every land ring, the water
// cuts, the wordmark text, the five pills, the rim band and the five kiosk screens, and never depends on the canvas's old pixels (no
// 'darken' / 'destination-*' tricks); (2) the land outlines cover a plausible share of the map (shoelace area of the rings in the
// atlas's pixels: neither empty nor full); (3) atlasCheck fails an emptied canvas, the yellow fault and a blank band, and passes a
// healthy atlas; (4) globe.ts uploads only through repaint() (paint whole -> check -> retry once with 'globe:atlas retry' -> upload),
// for new stats, a restored WebGL context and a return from the background. Run: node tests/stadium2-globe-atlas.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const {makeLoader,base}=require('./lib/s2load.cjs');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const load=makeLoader(),P=load('lib/town/stadium2/globe/atlasPaint.ts'),M=load('lib/town/stadium2/globe/landMask.ts');
const GS=fs.readFileSync(path.join(base,'lib/town/stadium2/globe/globe.ts'),'utf8');
const A={w:1024,h:512,card:{y:320,h:192,w:204},font:px=>`800 ${px}px Arial`,island:{lon:-38,lat:22},colors:{kiosk:'#244d49',gold:'#ffd451',cream:'#fff6df'},
 strips:[['COUNTRIES: 36','PLAYER VISITS: 9,660','GAMES PLAYED: 28,980'],['MINUTES PLAYED: 396,060','CARDS COLLECTED: 67,620']],
 cards:['PLAYER VISITS','COUNTRIES','GAMES PLAYED','MINUTES PLAYED','CARDS COLLECTED'].map(l=>({label:l+':',num:'1,234'}))};
function mock(){const ops=[];const g={fillStyle:'',font:'',textAlign:'left',textBaseline:'alphabetic',globalCompositeOperation:'source-over'};
 for(const f of ['fillRect','beginPath','moveTo','lineTo','closePath','fill','save','restore','clip','scale','fillText','roundRect','rect'])g[f]=(...a)=>{ops.push({f,a,op:g.globalCompositeOperation,style:g.fillStyle});};
 g.measureText=s=>({width:String(s).length*(+/(\d+)px/.exec(g.font)[1])*.6});return {g,ops};}

ok('one pass paints every region from scratch (map, land, water cuts, wordmark, 5 pills, rim, 5 cards)',()=>{const {g,ops}=mock();P.paintGlobeAtlas(g,A);
 const first=ops[0];assert.equal(first.f,'fillRect');assert.deepEqual(first.a,[0,0,1024,256]);assert.equal(first.op,'source-over');assert.equal(first.style,'#000');
 const fills=ops.filter(o=>o.f==='fill'&&o.style==='#ff0000');assert.equal(fills.length,M.LAND.length+1,'every land ring + the island marker');
 assert.equal(ops.filter(o=>o.f==='clip').length,M.WATER.length);
 const words=ops.filter(o=>o.f==='fillText'&&/^FUTBOL ISLAND {4}$/.test(o.a[0]));assert.ok(words.length>=1&&words.every(o=>o.style==='#00ff00'&&o.op==='lighter'),'wordmark in green');
 assert.ok(!ops.some(o=>o.f==='fillText'&&o.style==='#00ff00'&&/★/.test(o.a[0])),'no star in the band');
 assert.equal(ops.filter(o=>o.f==='roundRect').length,5,'five pills');assert.equal(ops.filter(o=>o.f==='fillText'&&o.style==='#00007f').length,5);
 assert.ok(ops.some(o=>o.f==='fillRect'&&o.a[1]===256&&o.a[3]===64&&o.style==='#244d49'),'the rim band');
 assert.equal(ops.filter(o=>o.f==='fillText'&&o.a[0]==='Tap to see more').length,5,'five kiosk screens');
 assert.ok(!ops.some(o=>/darken|destination|source-in|source-atop|copy|xor/.test(o.op)),'no blend that depends on the old pixels');});

ok('the land outlines cover 20-55 % of the map half (shoelace, minus the water cuts): neither empty nor full',()=>{
 const area=r=>{let s=0;for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length,x0=(r[i]+180)/360*1024,y0=(90-r[i+1])/180*256,x1=(r[j]+180)/360*1024,y1=(90-r[j+1])/180*256;s+=x0*y1-x1*y0;}return Math.abs(s)/2;};
 const f=(M.LAND.reduce((a,r)=>a+area(r),0)-M.WATER.reduce((a,r)=>a+area(r),0))/(1024*256);console.log('     land share',f.toFixed(3));
 assert.ok(f>=P.ATLAS_CHECK.land[0]&&f<=P.ATLAS_CHECK.land[1]);});

ok('atlasCheck: emptied canvas, yellow fault and blank band fail; a healthy atlas passes',()=>{const {sw,sh}=P.ATLAS_CHECK;
 const img=f=>{const d=new Uint8ClampedArray(sw*sh*4);for(let y=0;y<sh;y++)for(let x=0;x<sw;x++)f(d,(y*sw+x)*4,x,y);return d;};
 const rim=(d,i,y)=>{if(y>=sh/2)d[i+3]=255;};
 const healthy=img((d,i,x,y)=>{if(y<sh/2){d[i+3]=255;if(x%3===0)d[i]=255;if(y<sh/4&&x%5===0)d[i+1]=255;}rim(d,i,y);});
 assert.equal(P.atlasCheck(healthy).ok,true,JSON.stringify(P.atlasCheck(healthy)));
 assert.equal(P.atlasCheck(img(()=>{})).ok,false,'emptied (transparent) canvas');
 /* the owner's picture: rows 0..191 yellow (R + G full), 192..255 and the rim transparent, cards drawn */
 const yellow=img((d,i,x,y)=>{if(y<sh*3/8){d[i]=d[i+1]=255;d[i+3]=255;}if(y>=sh*5/8)d[i+3]=255;});assert.equal(P.atlasCheck(yellow).ok,false,'the yellow fault');
 const noBand=img((d,i,x,y)=>{if(y<sh/2){d[i+3]=255;if(x%3===0)d[i]=255;}rim(d,i,y);});assert.equal(P.atlasCheck(noBand).ok,false,'blank band');});

ok('globe.ts: every upload goes through repaint() (whole paint -> check -> one retry + log -> upload in the same task)',()=>{
 const rp=/function repaint\(\)\{([\s\S]*?)\n let dirty/.exec(GS)[1];
 assert.ok(rp.indexOf('paintAll()')<rp.indexOf('checkAtlas()')&&rp.indexOf('checkAtlas()')<rp.indexOf('needsUpdate=true')&&/renderer\.initTexture\(map\)/.test(rp));
 assert.ok(/console\.info\('globe:atlas retry'/.test(rp)&&/if\(!r\.ok\)\{retried\+\+;paintAll\(\)/.test(rp));
 assert.equal((GS.match(/needsUpdate=true/g)||[]).length,1,'needsUpdate only in repaint()');assert.equal((GS.match(/initTexture\(/g)||[]).length,1);
 assert.ok(/bandMat\.name='s2-globe-band';repaint\(\)/.test(GS),'first upload = repaint()');
 assert.ok(/if\(data&&painted!==data\|\|dirty\)\{dirty=false;repaint\(\);\}/.test(GS),'new stats / restored context / back from background');
 assert.ok(/addEventListener\('webglcontextrestored',onRestore\)/.test(GS)&&/addEventListener\('visibilitychange',onVisible\)/.test(GS));
 assert.ok(/removeEventListener\('webglcontextrestored',onRestore\)/.test(GS)&&/removeEventListener\('visibilitychange',onVisible\)/.test(GS));
 assert.ok(!/paintTickers|paintBase|'darken'/.test(GS),'no partial painters left');assert.ok(/\.load\(font\(104\),'FUTBOL ISLAND'\)/.test(GS),'waits for the band font');});

if(failed){console.log(failed+' failed');process.exit(1);}console.log('all ok');
