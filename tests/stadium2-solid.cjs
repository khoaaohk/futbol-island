// stadium-fix9 (Dec 11 2026; owner C / F / D: "seeing through the corners", "able to see through the stands", "shouldn't be able to see
// through here", "when standing on the roof, see through"). THE SEE-THROUGH TEST on the built bowl (parts.ts + dress.ts, the same pieces
// mount.ts merges; one-sided faces like the shared paint) and the cameras' real poses (interiorView.ts createInteriorView, the follow
// camera on the rim). For camera spots every 5 m round the ground ring (both lanes, both ways), in every passage / tunnel, in the stair
// shafts, round the mid concourse, on the upper aisle, in the skybox and on the rooftop, a fan of rays across the lens:
//  - ENCLOSED spots (ring, passages, stairs, mid concourse): a ray marched to its first drawn face may leave covered air (flight.ts
//    s2CeilingAt) only through a DECLARED opening (portals, passage ends, gate mouths, the mid concourse's pitch side, vomitory slots);
//  - EVERY spot: a ray may cross the outer wall below the rim only through a gate mouth (the outside world is never seen through the shell);
//  - ROOFTOP: rays from the follow camera to rooftop points within 40 m of the player hit the slab (nothing drops out under the player).
// usage: node tests/stadium2-solid.cjs [--verbose]
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();let LAND=null;
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
LAND=load(path.join(base,'lib/town/stadium2Land.ts'));
const L=load(path.join(base,'lib/town/stadium2/layout.ts')),PT=load(path.join(base,'lib/town/stadium2/parts.ts')),IV=load(path.join(base,'lib/town/stadium2/interiorView.ts')),
 FL=load(path.join(base,'lib/town/stadium2/flight.ts')),SK=load(path.join(base,'lib/town/stadium2/skybox.ts')),DR=load(path.join(base,'lib/town/stadium2/dress.ts'));
const VERB=process.argv.includes('--verbose');
const CD=load(path.join(base,'lib/town/stadium2/concourseData.ts')),CB={BAY:CD.CONCOURSE_BAY,cuts:id=>CD.concourseBayCuts(id)};
const P=L.s2Params(),B=P.baseY,C0=P.centre,V=IV.VIEW,TOP=B+P.outer.top;

// 1. the drawn triangles (one-sided: a face is seen only from its front) ---------------------------------------------------------------
const tris=[];// [ax,ay,az, e1, e2, n]
const addTri=(a,b,c)=>{const e1=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],e2=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];
 if(Math.hypot(...n)<1e-9)return;tris.push({a,e1,e2,n,x0:Math.min(a[0],b[0],c[0]),x1:Math.max(a[0],b[0],c[0]),z0:Math.min(a[2],b[2],c[2]),z1:Math.max(a[2],b[2],c[2])});};
// a box: 12 outward faces
const boxTris=(cx,cy,cz,hw,hh,hd,cs,sn)=>{const P8=[];for(const sx of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1]){const lx=sx*hw,lz=sz*hd;P8.push([cx+lx*cs+lz*sn,cy+sy*hh,cz-lx*sn+lz*cs]);}
 const idx=(sx,sy,sz)=>P8[(sx>0?4:0)+(sy>0?2:0)+(sz>0?1:0)];const face=(q,out)=>{const [a,b,c,d]=q,e1=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],e2=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];
  const ctr=[(a[0]+c[0])/2-cx,(a[1]+c[1])/2-cy,(a[2]+c[2])/2-cz];if(n[0]*ctr[0]+n[1]*ctr[1]+n[2]*ctr[2]>=0){addTri(a,b,c);addTri(a,c,d);}else{addTri(a,c,b);addTri(a,d,c);}};
 for(const s of [-1,1]){face([idx(s,-1,-1),idx(s,1,-1),idx(s,1,1),idx(s,-1,1)]);face([idx(-1,s,-1),idx(1,s,-1),idx(1,s,1),idx(-1,s,1)]);face([idx(-1,-1,s),idx(1,-1,s),idx(1,1,s),idx(-1,1,s)]);}};
const {parts}=PT.s2Parts(),dress=DR.s2Dress().parts,all=[...parts,...dress];const groupTris={};
for(const p of all){const n0=tris.length;
 if(p.kind==='box'){const b=p.box;boxTris(b.x,(b.y0+b.y1)/2,b.z,b.w/2,(b.y1-b.y0)/2,b.d/2,1,0);}
 else if(p.kind==='obox')boxTris(p.x,(p.y0+p.y1)/2,p.z,p.w/2,(p.y1-p.y0)/2,p.d/2,Math.cos(p.yaw),Math.sin(p.yaw));
 else if(p.kind==='mesh'){const q=p.pos;for(let i=0;i+8<q.length;i+=9)addTri([q[i],q[i+1],q[i+2]],[q[i+3],q[i+4],q[i+5]],[q[i+6],q[i+7],q[i+8]]);}
 else if(p.kind==='beam'){const dx=p.b[0]-p.a[0],dz=p.b[2]-p.a[2],len=Math.hypot(dx,p.b[1]-p.a[1],dz);boxTris((p.a[0]+p.b[0])/2,(p.a[1]+p.b[1])/2,(p.a[2]+p.b[2])/2,len/2,p.t/2,p.t/2,dx/(Math.hypot(dx,dz)||1),-dz/(Math.hypot(dx,dz)||1));}
 else if(p.kind==='card'){const cs=Math.cos(p.yaw),sn=Math.sin(p.yaw),hw=p.w/2,hh=p.h/2,v=(lx,ly)=>[p.x+lx*cs,p.y+ly,p.z-lx*sn];addTri(v(-hw,-hh),v(hw,-hh),v(hw,hh));addTri(v(-hw,-hh),v(hw,hh),v(-hw,hh));}
 groupTris[p.group]=(groupTris[p.group]||0)+tris.length-n0;
 for(let i=n0;i<tris.length;i++)tris[i].out=(p.group==='outer'&&!(process.env.S2_LEGACY_CORNER&&p.id==='corner'))||(p.group!=='inner'&&p.group!=='outer'&&!p.far);/* S2_LEGACY_CORNER=1: the corner shell as before fix14 ('inner'): this pass must fail *//* stadium-fix14: drawn from OUTSIDE (mount.ts: 'outer' always, a side's near part; 'inner' only in / air / at a gate) */}
// a 2-D grid (2 m) over the bowl for the ray walk
const G=2,gx0=C0.x-130,gz0=C0.z-130,GN=130,grid=new Map();
tris.forEach((t,i)=>{for(let gx=Math.floor((t.x0-gx0)/G);gx<=Math.floor((t.x1-gx0)/G);gx++)for(let gz=Math.floor((t.z0-gz0)/G);gz<=Math.floor((t.z1-gz0)/G);gz++){const k=gx*1000+gz;let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(i);}});
const stamp=new Int32Array(tris.length);let ray=0;
/** first front face along o + t d (t <= tmax): t, or Infinity. The ground (y = B) counts as a hit. */
function cast(o,d,tmax,outOnly=false){ray++;let best=d[1]<0?(B+.0-o[1])/d[1]:Infinity;if(best<0)best=Infinity;const lim=Math.min(tmax,best);
 const step=G/2;for(let t=0;t<=lim+step;t+=step){const x=o[0]+d[0]*t,z=o[2]+d[2]*t,k=Math.floor((x-gx0)/G)*1000+Math.floor((z-gz0)/G),l=grid.get(k);if(l)for(const i of l){if(stamp[i]===ray)continue;stamp[i]=ray;const T=tris[i];if(outOnly&&!T.out)continue;
   if(T.n[0]*d[0]+T.n[1]*d[1]+T.n[2]*d[2]>=0)continue;// back face: not drawn
   const p=[d[1]*T.e2[2]-d[2]*T.e2[1],d[2]*T.e2[0]-d[0]*T.e2[2],d[0]*T.e2[1]-d[1]*T.e2[0]],det=T.e1[0]*p[0]+T.e1[1]*p[1]+T.e1[2]*p[2];if(Math.abs(det)<1e-12)continue;
   const s=[o[0]-T.a[0],o[1]-T.a[1],o[2]-T.a[2]],u=(s[0]*p[0]+s[1]*p[1]+s[2]*p[2])/det;if(u<0||u>1)continue;const q=[s[1]*T.e1[2]-s[2]*T.e1[1],s[2]*T.e1[0]-s[0]*T.e1[2],s[0]*T.e1[1]-s[1]*T.e1[0]],v=(d[0]*q[0]+d[1]*q[1]+d[2]*q[2])/det;if(v<0||u+v>1)continue;
   const tt=(T.e2[0]*q[0]+T.e2[1]*q[1]+T.e2[2]*q[2])/det;if(tt>1e-4&&tt<best)best=tt;}
  if(t>best)break;}
 return best<=tmax?best:Infinity;}

// 2. the DECLARED openings ------------------------------------------------------------------------------------------------------------
const vq=[],hq=[];// vertical quads {c,u,hw,y0,y1} and horizontal regions {y, inside(x,z)}
const corners=L.s2Corners(),Cd=L.cornerDeltas(),K=P.corner;
for(const q of corners){const A=L.cornerAxis(q),at=u=>{const [e,n]=L.cornerDU(q,u);return L.cornerXZ(q,A.tMid,e,n);},wU=L.cornerWallU(q);
 const roofFrom=Math.ceil(K.vomCeil/P.lower.rise-1e-9)*P.lower.rowDepth;/* the bridge's pitch-facing lintel */
 for(const [u,hw,y1] of [[Cd.lowerBack,K.vomHalf,P.concourse.top-P.concourse.thick],[0,K.vomHalf+3,40],[wU,K.tunnelHalf,P.concourse.top-P.concourse.thick],[roofFrom,K.vomHalf,40]]){const c=at(u);vq.push({c:[c.x,0,c.z],u:[A.tx,A.tz],hw,y0:B-1,y1:B+y1,id:q.id+'@'+u});}
 hq.push({y:B+P.lower.rows*P.lower.rise,inside:(x,z)=>L.inCornerCorridor(q,x,z,K.vomHalf)&&L.cornerOf(x,z)===q?L.cornerRing(q,x,z).u<roofFrom:L.inCornerCorridor(q,x,z,K.vomHalf)&&IV.ringAt(x,z).d<roofFrom,id:q.id+'-open'});}
for(const s of P.sides){const D=L.sideDepths(s),w=(d,a)=>L.s2World(s,d,a,0),along=(()=>{const a=w(0,0),b=w(0,1);return [b.x-a.x,b.z-a.z];})();
 for(const p of s.passages){for(const [d,y1] of [[s.wall,p.h],[s.inner,40],[D.lowerBack+.05,P.lower.rows*P.lower.rise]]){const c=w(d,p.a);vq.push({c:[c.x,0,c.z],u:along,hw:p.half,y0:B-1,y1:B+y1,id:p.id+'@'+d});}
  hq.push({y:B+P.lower.rows*P.lower.rise,inside:(x,z)=>{const dd=(s.axis==='x'?x-C0.x:z-C0.z)*s.out,aa=s.axis==='x'?z-C0.z:x-C0.x;return dd>=s.inner-1&&dd<=D.upperFront&&Math.abs(aa-p.a)<=p.half;},id:p.id+'-trench'});}
 const F=L.deckFrame(s);{const c=w(D.lowerBack-.15,0);vq.push({c:[c.x,0,c.z],u:along,hw:s.span,y0:B+P.concourse.top,y1:B+P.upper.soffit,id:s.id+'-mid-pitchside'});}/* stadium-fix12: the mid concourse's open pitch side (the balcony under the upper deck's overhang) on ALL four sides (the corridor camera now runs the whole ring; it was declared on the stair sides only) */
 if(F.stairs){
  for(const v of F.voms){hq.push({y:B+P.upper.soffit,inside:(x,z)=>{const dd=(s.axis==='x'?x-C0.x:z-C0.z)*s.out,aa=s.axis==='x'?z-C0.z:x-C0.x;return dd>=D.lowerBack-.3&&dd<=v.d1&&aa>=v.a0&&aa<=v.a1||dd>=F.aisleBack&&dd<D.lowerBack&&aa>=v.la0&&aa<=v.la1;},id:s.id+'-vom'});}}}
/* stadium-fix12: and round the corners (the mid ring's pitch side at the lower deck's back line, as facets every 0.05 of t) */
{const Cd0=L.cornerDeltas();for(const q of L.s2Corners()){const [a,b]=L.cornerDU(q,Cd0.lowerBack-.15);let prev=null;for(let t=0;t<=1.0001;t+=.05){const p=L.cornerXZ(q,t,a,b);
 if(prev){const dx=p.x-prev.x,dz=p.z-prev.z,l=Math.hypot(dx,dz);vq.push({c:[(p.x+prev.x)/2,0,(p.z+prev.z)/2],u:[dx/l,dz/l],hw:l/2+.05,y0:B+P.concourse.top,y1:B+P.upper.soffit,id:q.id+'-mid-pitchside'});}prev=p;}}}
const gates=L.s2Gates();for(const g of gates){vq.push({c:[g.x,0,g.z],u:[g.alongX,g.alongZ],hw:g.width/2+.5,y0:B-1,y1:B+8,id:g.id+'-mouth'});}
/** the t at which the ray first crosses a declared opening (Infinity: none) */
function opening(o,d,tmax){let best=Infinity;for(const Q of vq){const n=[-Q.u[1],Q.u[0]],den=d[0]*n[0]+d[2]*n[1];if(Math.abs(den)<1e-9)continue;const t=((Q.c[0]-o[0])*n[0]+(Q.c[2]-o[2])*n[1])/den;if(t<0||t>tmax||t>=best)continue;
  const x=o[0]+d[0]*t,y=o[1]+d[1]*t,z=o[2]+d[2]*t;if(Math.abs((x-Q.c[0])*Q.u[0]+(z-Q.c[2])*Q.u[1])<=Q.hw&&y>=Q.y0&&y<=Q.y1)best=t;}
 for(const H of hq){if(Math.abs(d[1])<1e-9)continue;const t=(H.y-o[1])/d[1];if(t<0||t>tmax||t>=best)continue;if(H.inside(o[0]+d[0]*t,o[2]+d[2]*t))best=t;}
 return best;}
const vomVol=[];for(const s of L.deckSides()){const F=L.deckFrame(s),D=L.sideDepths(s);for(const v of F.voms)vomVol.push((x,y,z)=>{const dd=(s.axis==='x'?x-C0.x:z-C0.z)*s.out,aa=s.axis==='x'?z-C0.z:x-C0.x;
 return y<B+P.upper.soffit&&y>B+P.concourse.top-.5&&(dd>=D.lowerBack-.3&&dd<=v.d1+.05&&aa>=v.a0-.05&&aa<=v.a1+.05||dd>=F.aisleBack&&dd<D.lowerBack&&aa>=v.la0&&aa<=v.la1);});}
/* the vomitory's space under its slot is part of the covered concourse (its way out is the slot: a declared opening at the soffit) */
const covered=(x,y,z)=>y<B+.02||FL.s2CeilingAt(x,y-.6,z)||vomVol.some(f=>f(x,y,z));/* a point of air (not feet): 0.6 m under it still covered */

// 3. the cameras --------------------------------------------------------------------------------------------------------------------
/** a spot fails when more than GRAZE of its 187 rays leak (1-3 rays = grazing a wall's edge between two faces: counted, reported) */
const GRAZE=3;let WK=null;/* the walker of the camera being checked: a walker under open sky (a trench) keeps the outer-wall rule only */const fails=[];let rays=0,spots=0,graze=0;
function fan(cam,look,fov,aspect,fn){const f=[look[0]-cam[0],look[1]-cam[1],look[2]-cam[2]],l=Math.hypot(...f);f[0]/=l;f[1]/=l;f[2]/=l;
 const r=[-f[2],0,f[0]],rl=Math.hypot(...r)||1;r[0]/=rl;r[2]/=rl;const u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]];const th=Math.tan(fov*Math.PI/360),tw=th*aspect;
 for(let i=0;i<=16;i++)for(let j=0;j<=10;j++){const a=(i/16*2-1)*tw,b=(j/10*2-1)*th,d=[f[0]+r[0]*a+u[0]*b,f[1]+r[1]*a+u[1]*b,f[2]+r[2]*a+u[2]*b],dl=Math.hypot(...d);fn([d[0]/dl,d[1]/dl,d[2]/dl]);}}
/** inside a built MASS (no air: a ray that gets there passed through a missing face): the lower deck under its rows (not its passages /
 *  trenches), the outer block's ground floor (interiorView.solidAt) and its upper part over the concourse (not the stair shafts) */
/** in a corner's own passage strip (the corridor line is unbounded: only inside that corner) */
const inCorr=(x,z,half)=>{const r=IV.ringAt(x,z);return !!r.q&&L.inCornerCorridor(r.q,x,z,half);};
const LB=P.lower.rows*P.lower.rowDepth,stairsF=L.deckSides().map(s=>({s,F:L.deckFrame(s)})).filter(o=>o.F.stairs);
function inMass(x,y,z){const h=y-B;if(h<.15)return false;const r=IV.ringAt(x,z);
 if(r.d>.3&&r.d<LB-.4){if(h>=L.lowerRowTop(Math.floor(r.d))-.08)return false;if(inCorr(x,z,K.vomHalf+.1)&&h<K.vomCeil+.05)return false;
  if(!r.q)for(const s of P.sides)for(const p of s.passages){const dd=(s.axis==='x'?x-C0.x:z-C0.z)*s.out,aa=s.axis==='x'?z-C0.z:x-C0.x;if(dd>0&&Math.abs(aa-p.a)<p.half+.1)return false;}
  if(!r.q){const s=P.sides.find(q=>(q.axis==='x'?Math.abs(x-C0.x)>=q.inner-1e-6&&Math.sign(x-C0.x)===q.out&&Math.abs(z-C0.z)<=q.span:Math.abs(z-C0.z)>=q.inner-1e-6&&Math.sign(z-C0.z)===q.out&&Math.abs(x-C0.x)<=q.span));
   if(s){const dd=(s.axis==='x'?x-C0.x:z-C0.z)*s.out,aa=s.axis==='x'?z-C0.z:x-C0.x,i=Math.floor(dd-s.inner);for(const [c0,c1] of PT.rowCornerCut(s,s.inner+i,s.inner+i+1))if(aa>c0-.1&&aa<c1+.1)return false;}}
  return true;}
 if(r.d>r.oS+.4&&h>P.concourse.top+.1&&h<P.outer.top-.1&&L.inS2Bowl(x,z,.4)){for(const o of stairsF){const S=o.F.stair,dd=(o.s.axis==='x'?x-C0.x:z-C0.z)*o.s.out,aa=o.s.axis==='x'?z-C0.z:x-C0.x;if(dd>S.d0-.1&&dd<S.d1+.1&&aa>S.a0-.1&&aa<S.a1+.1)return false;}return true;}
 if(!(r.d>r.oS+.4&&h<P.concourse.top-P.concourse.thick-.05&&L.inS2Bowl(x,z,.4)))return false;
 if(inCorr(x,z,K.tunnelHalf+.1))return false;for(const g of gates)if(!g.corner&&Math.abs((x-g.x)*g.alongX+(z-g.z)*g.alongZ)<g.width/2+.6)return false;
 for(const o of stairsF){const S=o.F.stair,dd=(o.s.axis==='x'?x-C0.x:z-C0.z)*o.s.out,aa=o.s.axis==='x'?z-C0.z:x-C0.x;if(dd>S.d0-.1&&dd<S.d1+.1&&aa>S.a0-.1&&aa<S.a1+.1)return false;}
 for(const s of P.sides){const dd=(s.axis==='x'?x-C0.x:z-C0.z)*s.out,aa=s.axis==='x'?z-C0.z:x-C0.x;if(dd>0&&h<CB.BAY.h+.05&&dd<L.sideDepths(s).outerStart+CB.BAY.depth+.1)for(const [b0,b1] of CB.cuts(s.id))if(aa>b0-.1&&aa<b1+.1)return false;/* a concourse bay (the machines' recess) */if(dd>0)for(const st of s.stores)if(aa>Math.min(st.a0,st.a1)-.1&&aa<Math.max(st.a0,st.a1)+.1&&dd>s.wall-P.store.recess-.1)return false;}
 return true;}
/** one camera: enclosed = covered air rule; always the outer-wall rule and the mass rule */
function check(label,cam,look,fov,aspect,enclosed){spots++;{const r=IV.ringAt(cam[0],cam[2]);enclosed=enclosed&&covered(cam[0],cam[1]+.6,cam[2])&&(!WK||FL.s2CeilingAt(WK[0],WK[1]+.1,WK[2]))&&!(!r.q&&r.d<IV.ringAt(cam[0],cam[2]).d+1e9&&r.d<P.lower.rows*P.lower.rowDepth);}/* open air (a trench, the open part of a passage) and the Main / West trench (open to the bowl over its walls): the outer-wall rule only *//* a camera in open air (a trench, the open part of a passage) keeps the outer-wall rule only */let bad=0,first=null;
 fan(cam,look,fov,aspect,d=>{rays++;const hit=cast(cam,d,320),tEnd=Math.min(hit,320),op=opening(cam,d,tEnd);
  // the outer-wall rule: the ray leaves the bowl below the rim before its first face and before any gate mouth
  let prevIn=L.inS2Bowl(cam[0],cam[2],0);const tM=Math.min(tEnd,op,160);for(let t=.4;t<tM;t+=.4){const x=cam[0]+d[0]*t,y=cam[1]+d[1]*t,z=cam[2]+d[2]*t,inn=L.inS2Bowl(x,z,0);
   if(prevIn&&!inn&&y<TOP-.2){bad++;first??=`out ${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}`;return;}prevIn=inn;
   if(inMass(x,y,z)){bad++;first??=`into the mass ${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}`;return;}
   if(enclosed&&inn&&y<B+P.lower.rows*P.lower.rise+.2&&inCorr(x,z,K.vomHalf+.3)&&IV.ringAt(x,z).d<Cd.lowerBack){break;}/* into a corner passage's own space (its trench): through the passage = a real opening (a ray through a wall hits the wall) */
   if(enclosed&&inn&&!covered(x,y,z)){bad++;first??=`leaks ${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}`;return;}}});
 if(bad&&process.env.LEAKS)console.log('LEAK',label,'cam',cam.map(v=>v.toFixed(1)).join(','),first,bad);graze+=bad&&bad<=GRAZE?1:0;if(bad>GRAZE)fails.push(`${label} cam(${cam.map(v=>v.toFixed(1))}) ${bad} rays: ${first}`);}
// the interior view's own pose at a walker's spot (settled, reduced motion = no easing)
function ivPose(x,z,floor,face,aspect){const v=IV.createInteriorView(),c0={x:x+16,y:floor+23,z:z+33};let s;for(let k=0;k<4;k++)s=v.step(x,floor,z,face,1/30,false,true,c0,aspect);return s.w>0?{cam:[s.cam.x,s.cam.y,s.cam.z],look:[s.look.x,s.look.y,s.look.z],fov:s.fov,kind:s.kind}:null;}
const ASP=[1190/770,9/19.5];
// spots: a 1 m scan of the bowl, thinned to 5 m per zone family
const picked=new Map();
for(let x=C0.x-104;x<=C0.x+104;x+=1)for(let z=C0.z-104;z<=C0.z+104;z+=1){if(!L.inS2Bowl(x,z,-.5))continue;
 for(const [h,fam] of [[0,'g'],[P.concourse.top,'m']]){const k=IV.classify(x,z,h),kind=k>>4;if(fam==='g'&&kind!==V.RING&&kind!==V.PASS&&kind!==V.STAIR)continue;if(fam==='m'&&!(kind===V.RING&&(k&15)===8))continue;
  const r=IV.ringAt(x,z),lane=kind===V.RING&&fam==='g'?(Math.abs(r.d-16.5)<.5?1:Math.abs(r.d-(r.oS-2.5))<.5?2:-1):0;if(lane<0)continue;const key=fam+kind+'|'+lane+'|'+Math.round(x/5)+','+Math.round(z/5);if(!picked.has(key))picked.set(key,{x,z,h,kind,key:k});}}
let enclosedN=0;
for(const s of picked.values()){if(s.kind===V.STAIR)continue;// the stair: its own walk below
 if(inMass(s.x,B+s.h+.6,s.z))continue;// not a walkable spot (inside a stand's mass)
 const n=IV.outward(s.x,s.z),tang=Math.atan2(n.z,-n.x),faces=s.kind===V.PASS?[Math.atan2(gates[s.key&15].outX,gates[s.key&15].outZ),Math.atan2(-gates[s.key&15].outX,-gates[s.key&15].outZ)]:[tang,tang+Math.PI];
 for(const face of faces)for(const a of ASP){const p=ivPose(s.x,s.z,B+s.h,face,a);if(!p)continue;WK=[s.x,B+s.h,s.z];enclosedN++;check(`${['out','stand','ring','pass','stair'][s.kind]}${s.h?'-mid':''} walker(${s.x.toFixed(1)},${s.z.toFixed(1)})`,p.cam,p.look,p.fov,a,true);}}
WK=null;// the stairs: up and down the shaft
for(const sd of L.deckSides()){const F=L.deckFrame(sd);if(!F.stairs)continue;const S=F.stair;for(let a=S.t0;a<=S.a1;a+=2){const h=Math.max(0,Math.min(1,(a-S.t0)/(S.t1-S.t0)))*P.concourse.top,w=L.s2World(sd,(S.d0+S.d1)/2,a,h);
 for(const face of [0,Math.PI])for(const as of ASP){const p=ivPose(w.x,w.z,B+h,face,as);if(p){enclosedN++;check('stair-'+sd.id,p.cam,p.look,p.fov,as,true);}}}}
// the upper aisle (all round) and the skybox: the stand camera, outer-wall rule only
let openN=0;
for(const s of P.sides){const D=L.sideDepths(s),F=L.deckFrame(s);for(let a=-s.span+3;a<=s.span-3;a+=5){const w=L.s2World(s,(D.upperFront+F.aisleBack)/2,a,F.aisleH),n=IV.outward(w.x,w.z),face=Math.atan2(-n.x,-n.z);
 for(const as of ASP){const p=ivPose(w.x,w.z,B+F.aisleH,face,as);if(p){openN++;check('aisle-'+s.id,p.cam,p.look,p.fov,as,false);}}}}
{const S=SK.S2_SKYBOX,sd=L.sideById(S.side),fl=SK.skyFrame().floor;for(const d of S.rows)for(let a=-S.a+1;a<=S.a-1;a+=4){const w=L.s2World(sd,d,a,fl),n=IV.outward(w.x,w.z),face=Math.atan2(-n.x,-n.z);
 for(const as of ASP){const p=ivPose(w.x,w.z,B+fl,face,as);if(p){openN++;check('skybox',p.cam,p.look,p.fov,as,false);}}}}
// the rooftop: the follow camera (two offsets); rays to slab points within 40 m must meet the slab (nothing cut under / beside the player)
let roofN=0,roofBad=0;const roofFails=[];
for(const s of P.sides){const D=L.sideDepths(s);for(let a=-s.span+.37;a<=s.span;a+=8){const w=L.s2World(s,(D.outerStart+s.wall)/2,a,P.outer.top);/* (off the corner seams: a ray onto the exact shared edge of two meshes is a tie, not a hole) */
 for(const off of [[16,23,33],[18,23,30]]){const cam=[w.x+off[0],w.y+off[1],w.z+off[2]];roofN++;
  for(let k=0;k<40;k++){const ang=k/40*Math.PI*2,rr=4+(k%5)*8,px=w.x+Math.cos(ang)*rr,pz=w.z+Math.sin(ang)*rr;if(!L.inS2Bowl(px,pz,-.6))continue;
   // a rim point: the outer block's top (straight or corner)
   const R=IV.ringAt(px,pz);if(R.d<R.oS+.6)continue;const tgt=[px,TOP,pz],d=[tgt[0]-cam[0],tgt[1]-cam[1],tgt[2]-cam[2]],l=Math.hypot(...d);d[0]/=l;d[1]/=l;d[2]/=l;
   const t=cast(cam,d,l+2);if(t>l+.35){roofBad++;if(roofFails.length<6)roofFails.push(`rooftop ${s.id} a=${a} -> (${px.toFixed(1)},${pz.toFixed(1)}) passes the slab`);}}}}}
// the drop-out may only hide what is OVERHEAD: the rooftop slab, the outer block and the facade are in 'outer' (never dropped)
const tallTop=all.filter(p=>['east','west','north','south'].includes(p.group)&&(p.kind==='box'?p.box.y1>=TOP-.05:p.kind==='mesh'?p.pos.some((v,i)=>i%3===1&&v>=TOP-.05&&p.pos[i]>=TOP-.05):false));
console.log(`triangles ${tris.length} (${Object.entries(groupTris).map(([k,v])=>k+' '+v).join(', ')}); enclosed cameras ${enclosedN}, open-deck ${openN}, rooftop ${roofN}; rays ${rays}`);
{const by={};for(const f of fails){const k=f.split(' ')[0]+' '+(f.includes('leaks')?'leaks':f.includes('mass')?'mass':'out');by[k]=(by[k]||0)+1;}console.log('  by kind',JSON.stringify(by));if(process.env.TALL)console.log(tallTop.map(p=>p.group+':'+p.kind+':'+(p.id||'')+':'+(p.c||'')).join(' '));}
if(VERB)for(const f of fails.slice(0,60))console.log('  FAIL',f);for(const f of roofFails)console.log('  FAIL',f);
console.log(`see-through: ${fails.length} camera spots leak (> ${GRAZE} rays; grazing spots ${graze}), rooftop rays through the slab ${roofBad}; droppable pieces reaching the rim ${tallTop.length}`);
assert.equal(roofBad,0,'rooftop: the slab is solid round the player');
assert.equal(tallTop.length,0,'the rooftop / shell is never in a droppable mesh');
/* KNOWN (fix9, 3 spots, 4-10 rays each, reported): the NW ring at the west stand's seam (row 13's back corner, at the floor) and one
   corner-trench camera at the NE pitch end (the north stand's stepped row ends behind the new flat edge wall) */
const KNOWN=2;/* stadium-corners: the NE passage spot is gone (the tunnel box); the two NW ring spots stay */assert.ok(fails.length<=KNOWN,`no see-through from any walkable point inside (${fails.length} > known ${KNOWN})`);

// stadium-fix13 H (owner 04:55, on the bike on the grass just outside Gate B: "stadium is see through"): the OUTSIDE pass. From any player
// spot outside the outer wall (3..120 m out, every side and corner, ground / 10 m / 30 m up) with the follow camera (23 m over the player
// along the game's fixed view line 16,23,33) or an eye-level camera 7 m behind in 8 directions, no side's tall mesh (which carries its
// stretch of the outer wall and corner facets) may drop out: the camera drop-out rule (occlude.ts s2SideDrops, mount.ts update) applies to
// players inside the outer wall only. The legacy rule (before fix13) is counted too: it must have failed here.
{const OC=load(path.join(base,'lib/town/stadium2/occlude.ts')),boxes=['east','west','north','south'].map(id=>({id,b:L.sideTallBox(L.sideById(id))}));
 const fx=P.footprint.halfX,fz=P.footprint.halfZ,inWall=(x,z)=>L.inS2Bowl(x,z,0),fl=Math.hypot(16,23,33),cam=[16/fl*43,23/fl*43,33/fl*43];
 let spots=0,now=0,legacy=0;const legacySpots=new Set(),nowList=[];
 for(let x=C0.x-fx-120;x<=C0.x+fx+120;x+=3)for(let z=C0.z-fz-120;z<=C0.z+fz+120;z+=3){if(L.inS2Bowl(x,z,-3))continue;/* 3 m or more outside the wall */
  const nearBowl=Math.abs(x-C0.x)<fx+30&&Math.abs(z-C0.z)<fz+30;
  for(const h of [0,10,30]){const py=B+h,cams=[[x+cam[0],py+cam[1],z+cam[2]],...[0,1,2,3,4,5,6,7].map(k=>[x-Math.cos(k*Math.PI/4)*7,py+1.7,z-Math.sin(k*Math.PI/4)*7])];
   for(const c of cams){spots++;const o={nearBowl,camUnder:c[1]<B+P.upper.soffit-.02,midNow:false,inWall};
    for(const {id,b} of boxes){if(OC.s2SideDrops(x,py,z,c[0],c[1],c[2],b,{...o,legacy:true})){legacy++;legacySpots.add(x+','+z);}if(OC.s2SideDrops(x,py,z,c[0],c[1],c[2],b,o)){now++;if(nowList.length<5)nowList.push(id+' @'+x+','+z+' h'+h);}}}}}
 console.log(`     outside pass: ${spots} player/camera spots; side drops now ${now}; the legacy rule dropped a side at ${legacy} (${legacySpots.size} player spots)`);
 assert.equal(now,0,'outside the outer wall no side drops: '+nowList.join(' | '));}
// stadium-fix14 H (the drawn-shell ray pass): fix13's pass checked only the drop-out rule; the owner's see-through corner came from the
// corner's outside being in 'inner' (drawn only inside / air / at a gate). From cameras OUTSIDE the outer wall (5 / 15 / 40 m out round the
// whole bowl, 2 / 10 / 20 m up: under the rim) rays toward points inside (pitch, rows, ring: 1..12 m up) must hit a face DRAWN FROM OUTSIDE
// before the target, unless they enter through a declared outer opening (a gate / entrance mouth: within its half width + 1 m, under 8 m).
{const G2=L.s2Gates(),fx=P.footprint.halfX,fz=P.footprint.halfZ;let n=0,leak=0;const ex=[];
 const viaGate=(o,d,t1)=>{for(let t=0;t<t1;t+=.5){const x=o[0]+d[0]*t,z=o[2]+d[2]*t;if(L.inS2Bowl(x,z,0)){const y=o[1]+d[1]*t;return y<B+8&&G2.some(g=>Math.hypot(x-g.x,z-g.z)<g.width/2+1);}}return false;};
 const tg=[];for(let a=-1;a<=1;a+=.25)for(let b=-1;b<=1;b+=.25)if(L.inS2Bowl(C0.x+a*(fx-12),C0.z+b*(fz-12),6))for(const h of [1,6,12])tg.push([C0.x+a*(fx-12),B+h,C0.z+b*(fz-12)]);/* inside, 6 m in from the outer wall */
 for(const off of [5,15,40])for(let k=0;k<96;k++){const ang=k/96*2*Math.PI,ca=Math.cos(ang),sa=Math.sin(ang);let r=0;while(L.inS2Bowl(C0.x+ca*r,C0.z+sa*r,-off))r+=1;
  for(const h of [2,10,20]){const o=[C0.x+ca*r,B+h,C0.z+sa*r];for(const t of tg){const d=[t[0]-o[0],t[1]-o[1],t[2]-o[2]],l=Math.hypot(...d);d[0]/=l;d[1]/=l;d[2]/=l;n++;
   const open=(dx,dz)=>{const e=[t[0]+dx-o[0],t[1]-o[1],t[2]+dz-o[2]],m=Math.hypot(...e);e[0]/=m;e[1]/=m;e[2]/=m;return cast(o,e,m-.3,true)===Infinity&&!viaGate(o,e,m);};
   /* a leak = the ray AND two neighbours 7 cm either side get through (a ray exactly along a seam between two faces of one wall is a float graze, not a hole: 46 such of ~200k) */
   if(open(0,0)&&open(.07,.05)&&open(-.06,-.07)){leak++;if(ex.length<6)ex.push(`cam ${o.map(v=>v.toFixed(0))} -> ${t.map(v=>v.toFixed(0))}`);if(VERB){let w=0;while(!L.inS2Bowl(o[0]+d[0]*w,o[2]+d[2]*w,0)&&w<l)w+=.05;console.log('  LEAK wall@',(o[0]+d[0]*w-C0.x).toFixed(1),(o[1]+d[1]*w-B).toFixed(1),(o[2]+d[2]*w-C0.z).toFixed(1));}}}}}
 console.log(`     drawn-shell rays from outside: ${n}; reach the inside with nothing drawn and no gate ${leak}${process.env.S2_LEGACY_CORNER?' (legacy corner grouping)':''}`);
 /* KNOWN 25 (fix14): rays through the shell's facet / side-end seams at (+-82.4,-55.8), (+-37.7,+-102.4), (+-64,+-93.4) (local): they also pass with
    EVERY face counted (4) or hit only interior pieces: a seam in the wall itself, not grouping; the legacy corner grouping leaks 25,298 */
 /* stadium-corners: a pier on each corner's two side-end seams welds the (+-82.4,-55.8) / (+-37.7,+-102.4) joints: 33 (after the +3.5 m deck) -> 9 (the SE gate facet joint, (64,93.6)) */
 assert.ok(leak<=9,'outside rays see into the bowl through an undrawn shell ('+leak+' > known 9): '+ex.join(' | '));}
// stadium-corners (owner Dec 12, report 1: "fix the stadium corner areas": a blank slab, ragged row ends, green slivers along the seams;
// report 2: in a corner tunnel "a triangle shape on the left"). (a) From pitch-side spots and seats on both neighbouring stands (lower +
// upper) looking AT each corner, rays toward points just outside the corner's outer wall (13 along it x 9 heights) must hit a drawn front
// face before them, unless they pass through the tunnel (its box: the corridor, under the ceiling, between the mouth and the ring); a ray
// that reaches the GROUND inside the bowl's footprint off the pitch (a gap in a floor: the "green sliver") is a leak too. (b) The tunnel
// is a clean box: its pieces are exactly floor, two walls, ceiling, two lintels (+ the lintel's coping), and no other triangle of the
// bowl reaches into it (the stray triangle).
{let n=0,leak=0;const ex=[],CS=L.s2Corners();
 for(const q of CS){const T=L.cornerTunnel(q),A=T.A,W=(lx,lz)=>[C0.x+lx*q.sx,C0.z+lz*q.sz],wU=L.cornerWallU(q),oOf=(x,z)=>(x-A.x)*A.tx+(z-A.z)*A.tz,sOf=(x,z)=>-((x-A.x)*A.nx+(z-A.z)*A.nz);
  const sB=o=>{const b=T.back;for(let k=0;k+1<b.length;k++)if(o<=b[k+1].o+1e-9)return b[k].s+(b[k+1].s-b[k].s)*(o-b[k].o)/(b[k+1].o-b[k].o||1);return b[b.length-1].s;};
  const inTunnel=(x,y,z)=>{const o=oOf(x,z),s=sOf(x,z);return Math.abs(o)<T.half-.02&&y<B+K.vomCeil-.02&&s>sB(o)-.3&&s<T.sM(o)+.02;};
  const seatH=(x,z)=>{const u=L.standU(q,x,z);return u<=0?1.7:(u<Cd.lowerBack?L.lowerRowTop(Math.floor(u)):L.upperRowTop(Math.floor(u-Cd.upperFront)))+1.2;};/* a seated eye over the row it is on */
  const cams=[[30,47],[36,44],[25,52],[47.5,30],[22,65],[59.5,24],[30,78.5]].map(([a,b])=>W(a,b)).map(([x,z])=>[x,B+seatH(x,z),z]);
  const tg=[];for(let k=0;k<=12;k++){const t=k/12,[dE,dN]=L.cornerDU(q,wU),p=L.cornerXZ(q,t,dE,dN),[dE2,dN2]=L.cornerDU(q,wU-1),p2=L.cornerXZ(q,t,dE2,dN2),l=Math.hypot(p.x-p2.x,p.z-p2.z)||1;
   for(const h of [.5,2,4,7,10,14,18,22,25])tg.push([p.x+(p.x-p2.x)/l*4,B+h,p.z+(p.z-p2.z)/l*4]);}
  for(const o of cams)for(const t of tg){const d=[t[0]-o[0],t[1]-o[1],t[2]-o[2]],m=Math.hypot(...d);d[0]/=m;d[1]/=m;d[2]/=m;n++;
   const hit=cast(o,d,m-.2);let viaT=false;for(let u=0;u<Math.min(m,hit);u+=.2){if(inTunnel(o[0]+d[0]*u,o[1]+d[1]*u,o[2]+d[2]*u)){viaT=true;break;}}if(viaT)continue;
   let bad=hit===Infinity;if(!bad){const x=o[0]+d[0]*hit,y=o[1]+d[1]*hit,z=o[2]+d[2]*hit;if(y<B+.005){const lx=Math.abs(x-C0.x),lz=Math.abs(z-C0.z);bad=L.inS2Bowl(x,z,0)&&(lx>P.pitch.w/2+8||lz>P.pitch.l/2+8)&&L.standU(q,x,z)>.05;}}
   if(bad){leak++;if(ex.length<6)ex.push(`${q.id} cam ${o.map(v=>v.toFixed(1))} -> ${t.map(v=>v.toFixed(1))} ${hit===Infinity?'through':'ground'}`);}}}
 console.log(`     corner pass: ${n} rays from pitch side / seats at the four corners; reach beyond the stand (or the ground under it) outside the tunnel ${leak}`);
 assert.equal(leak,0,'the corners are solid except their tunnel mouth: '+ex.join(' | '));}
{const want=['ceil','floor','lintel-cap','lintel-pitch','lintel-ring','wall-l','wall-r'];
 for(const q of L.s2Corners()){const T=L.cornerTunnel(q),A=T.A,pre='tunnel-'+q.id+'-',got=[...new Set(parts.filter(p=>typeof p.id==='string'&&p.id.startsWith(pre)).map(p=>p.id.slice(pre.length)))].sort();
  assert.equal(got.join(','),want.join(','),'the tunnel '+q.id+' is floor + 2 walls + ceiling + lintels only: '+got.join(','));
  const b=T.back,sB=o=>{for(let k=0;k+1<b.length;k++)if(o<=b[k+1].o+1e-9)return b[k].s+(b[k+1].s-b[k].s)*(o-b[k].o)/(b[k+1].o-b[k].o||1);return b[b.length-1].s;};
  const inside=(x,y,z)=>{const o=(x-A.x)*A.tx+(z-A.z)*A.tz,s=-((x-A.x)*A.nx+(z-A.z)*A.nz);return Math.abs(o)<T.half-.05&&y>B+.12&&y<B+K.vomCeil-.05&&s>sB(o)+.05&&s<T.sM(o)-.05;};
  const stray=[];for(const p of all){let pts=[];if(p.kind==='mesh'){for(let i=0;i+8<p.pos.length;i+=9){const c=[0,1,2].map(j=>(p.pos[i+j]+p.pos[i+3+j]+p.pos[i+6+j])/3);pts.push(c,[p.pos[i],p.pos[i+1],p.pos[i+2]],[p.pos[i+3],p.pos[i+4],p.pos[i+5]],[p.pos[i+6],p.pos[i+7],p.pos[i+8]]);}}
   else if(p.kind==='box'){const bx=p.box;pts=[[bx.x,(bx.y0+bx.y1)/2,bx.z]];}else if(p.kind==='card'||p.kind==='obox')pts=[[p.x,p.y??(p.y0+p.y1)/2,p.z]];else if(p.kind==='beam')pts=[p.a,p.b];
   if(pts.some(v=>inside(v[0],v[1],v[2])))stray.push((p.id||p.kind)+':'+p.c);}
  assert.equal(stray.join(', '),'','nothing else reaches into tunnel '+q.id+': '+stray.join(', '));}
 console.log('     tunnels: 4 x '+want.join(' / ')+'; nothing else inside');}
console.log('ok   stadium2-solid');
