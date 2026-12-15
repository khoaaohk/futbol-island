#!/usr/bin/env node
// ROUND4 T6, interior part (ROUND4-SPEC R7; Q1): every word / picture quad of the ring + mid concourse sign atlas (concourse.ts
// concourseArrays().atlas: hanging boards, plaques, murals, lessons, legends, menus, gate letters, the hall supergraphics, the mid's
// vomitory + stair signs) lies INSIDE its host face: all four corners (inset 2 cm) over ONE drawn face of the concourse paint behind it,
// parallel, the quad >= 15 mm proud of it (and <= 10 cm); one texel <= 2.5 cm; the quad's aspect = its atlas cell's within 2 %.
// The other packages' decals (label atlas: mount.ts / corners.ts wing labels, store fronts, globe) belong to tests/stadium2-decals.cjs (Q4).
// Run: node tests/stadium2-decals-interior.cjs
const path=require('path'),{load}=require('./stadium2-coplanar-lib.cjs');const base=path.resolve(__dirname,'..');
const CO=load(path.join(base,'lib/town/stadium2/concourse.ts'));
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e).slice(0,4000));}};
const A=CO.concourseArrays(),AP=A.atlas.pos,AU=A.atlas.uv,PP=A.paint.pos,AW=1024,AH=CO.S2_TACTIC_WORDS?1152:1024/* week-W5: + the tactics rows */,MARGIN=.02,PROUD=.015-1e-4,MAXP=.1,TEXEL=.025+1e-6,
 /* GLYPH cells (the atlas' 48 px arrows + gate letters: one flat shape each, no text; the atlas has no room for bigger cells): <= 6.5 cm,
    a deviation from R7 listed in ROUND4-Q1.md for the coordinator */GLYPH_PX=48,GLYPH_TEXEL=.065;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nrm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l);};
// paint triangles, gridded by xz (2 m)
const tris=[],grid=new Map();for(let i=0;i+8<PP.length;i+=9){const a=[PP[i],PP[i+1],PP[i+2]],b=[PP[i+3],PP[i+4],PP[i+5]],c=[PP[i+6],PP[i+7],PP[i+8]],n=cross(sub(b,a),sub(c,a));if(Math.hypot(...n)<1e-9)continue;const t={a,b,c,n:nrm(n)};tris.push(t);
 for(let gx=Math.floor(Math.min(a[0],b[0],c[0])/2);gx<=Math.floor(Math.max(a[0],b[0],c[0])/2);gx++)for(let gz=Math.floor(Math.min(a[2],b[2],c[2])/2);gz<=Math.floor(Math.max(a[2],b[2],c[2])/2);gz++){const k=gx+':'+gz;(grid.get(k)||grid.set(k,[]).get(k)).push(t);}}
/** the drawn paint face behind point p along -n (the nearest, distance > 1 mm), or null */
function host(p,n){let best=null;for(const t of grid.get(Math.floor(p[0]/2)+':'+Math.floor(p[2]/2))||[]){if(dot(t.n,n)<.999)continue;const d=dot(sub(p,t.a),t.n);if(d<.001||d>MAXP+.05)continue;
  const q=[p[0]-t.n[0]*d,p[1]-t.n[1]*d,p[2]-t.n[2]*d],e=[[t.a,t.b],[t.b,t.c],[t.c,t.a]];if(!e.every(([u,v])=>dot(cross(sub(v,u),sub(q,u)),t.n)>=-1e-7))continue;if(!best||d<best.d)best={d,t};}return best;}
const quads=[];for(let i=0;i+17<AP.length;i+=18){const v=k=>[AP[i+k*3],AP[i+k*3+1],AP[i+k*3+2]],u=k=>[AU[(i/3+k)*2],AU[(i/3+k)*2+1]];
 /* aquad: vertices 0,1,2,0,2,3 = bottom-left, bottom-right, top-right / bl, tr, top-left */const p=[v(0),v(1),v(2),v(5)],uv=[u(0),u(1),u(2),u(5)];quads.push({p,uv,k:i/18});}
console.log('     '+quads.length+' atlas quads, '+tris.length+' paint triangles');
const bad={host:[],proud:[],texel:[],aspect:[]};
for(const q of quads){const [p0,p1,p2,p3]=q.p,ex=sub(p1,p0),ey=sub(p3,p0),w=Math.hypot(...ex),h=Math.hypot(...ey),n=nrm(cross(ex,ey)),c=[0,1,2].map(j=>(p0[j]+p1[j]+p2[j]+p3[j])/4);
 const at=`${q.k}@${c.map(x=>x.toFixed(2)).join(',')}`;
 const ins=q.p.map(p=>{const d=sub(c,p),l=Math.hypot(...d);return [p[0]+d[0]/l*MARGIN*Math.SQRT2,p[1]+d[1]/l*MARGIN*Math.SQRT2,p[2]+d[2]/l*MARGIN*Math.SQRT2];});
 const hs=ins.map(p=>host(p,n));
 if(hs.some(x=>!x)||Math.max(...hs.map(x=>x.d))-Math.min(...hs.map(x=>x.d))>.001)bad.host.push(at+' '+hs.map(x=>x?(x.d*1000).toFixed(0)+'mm':'none').join('/'));
 else if(hs[0].d<PROUD||hs[0].d>MAXP)bad.proud.push(at+' '+(hs[0].d*1000).toFixed(1)+'mm');
 const uw=Math.abs(q.uv[1][0]-q.uv[0][0])*AW,vh=Math.abs(q.uv[3][1]-q.uv[0][1])*AH,cw=uw+1,ch=vh+1/* the 0.5 px inset each side */;
 const lim=cw<=GLYPH_PX+1.5&&ch<=GLYPH_PX+1.5?GLYPH_TEXEL:TEXEL;if(w/cw>lim||h/ch>lim)bad.texel.push(at+' '+(Math.max(w/cw,h/ch)*100).toFixed(2)+'cm');
 if(Math.abs((w/h)/(cw/ch)-1)>.02)bad.aspect.push(at+' quad '+(w/h).toFixed(3)+' cell '+(cw/ch).toFixed(3));}
ok('R7: every concourse sign / picture quad lies inside ONE paint face behind it (corners inset 2 cm)',()=>{if(bad.host.length)throw new Error(bad.host.length+': '+bad.host.slice(0,30).join('\n  '));});
ok('R7: proud of its host by >= 15 mm (<= 10 cm)',()=>{if(bad.proud.length)throw new Error(bad.proud.length+': '+bad.proud.slice(0,30).join('\n  '));});
ok('R7: one texel <= 2.5 cm (48 px glyph cells <= 6.5 cm)',()=>{if(bad.texel.length)throw new Error(bad.texel.length+': '+bad.texel.slice(0,30).join('\n  '));});
ok('T6: quad aspect = atlas cell aspect within 2 %',()=>{if(bad.aspect.length)throw new Error(bad.aspect.length+': '+bad.aspect.slice(0,30).join('\n  '));});
console.log(failed?`\n${failed} failed`:'\nall ok');process.exit(failed?1:0);
