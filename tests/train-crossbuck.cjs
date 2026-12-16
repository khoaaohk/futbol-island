// Y5-crossbuck (Dec 15 2026, owner shot 192: "what do you see wrong with the railroad crossing signs?"): the comic crossbuck hung 0.5 m
// over its post on nothing (only the raised arm passed through it). For EVERY level crossing, both posts, old world + lag_stadium2,
// comic + classic: the X's centre sits on its own mast (within 5 cm of the axis, the mast running up past it to the bell, its foot within
// 5 cm of the mast top), the X and both lamps face the same way (along the path), and the lamp glow spots match the lamps.
// Run: node tests/train-crossbuck.cjs
const path=require('path'),base=path.resolve(__dirname,'..');const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));
/* Y5's expected frame per post (RC-49: moved here from trainRunning.ts, a test-only export in first-load JS): the comic mast's top
   = barY + 0.93 (the bell's foot), the X's centre barY + 0.5, the path direction the X and lamps face (local), the post spots */
const crossingMachine=(c,comic)=>{const barY=c.ped?1.74:2.32,bands=c.ped?5:7,sk=c.skew??0,dn=Math.hypot(1,sk);
 return {mastTop:comic?barY+.93:.04+bands*.32,crossY:barY+.5,face:[1/dn,sk/dn],posts:[-3.1,3.1].map(v=>[v,comic&&v>0?c.width/2+.5+sk*v:-(c.width/2+.5)+sk*v])};};
let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('FAIL',m);}};
(async()=>{for(const search of ['?look=comic','?look=comic&lag_stadium2=1','']){
 const r=await loadIslandWorld(base,{search}),T=r.T,L=r.L,TR=L('lib/town/trainRunning.ts'),TT=L('lib/town/trainTrack.ts'),comic=L('lib/graphics/comicLook.ts').comicOn?.()??/comic/.test(search);
 const sc=new T.Scene();TR.createTrainRunning(sc,[]);let n=0;
 sc.traverse(m=>{if(!m.isMesh||!/^train-crossing-/.test(m.name))return;const c=TT.TRAIN_CROSSINGS.find(c=>'train-crossing-'+c.id===m.name),M=crossingMachine(c,comic),far=m.children.find(k=>k.isMesh),col=new T.Color();n++;
  /* Z1 5a (RC-49b, owner Dec 16): comic, the far post is drawn by a z-mirrored child (same material); read it in the crossing's frame */
  ok(comic===!!far,`${search||'classic'} ${c.id}: the far post's mirrored child only in the comic look`);
  if(far){ok(far.material===m.material&&far.matrix.determinant()<0&&Math.abs(far.matrix.elements[10]+1)<1e-9,c.id+': same material, z-mirrored matrix');ok(Math.sign(M.posts[0][1]-(c.skew??0)*M.posts[0][0])!==Math.sign(M.posts[1][1]-(c.skew??0)*M.posts[1][0]),c.id+': the two gates stand on opposite sides of the path');
   const A=far.geometry.attributes.aPart,FP=far.geometry.attributes.position;let arm=0,bad=0;for(let i=0;i<FP.count;i++){if(Math.round(A.getW(i))!==1)continue;arm++;if(FP.getZ(i)<A.getZ(i)-.7)bad++;}ok(arm>0&&bad===0,c.id+': the far arm (+ counterweight) is built like the near one in its own frame: it rises with the same uWheel angle');}
  for(const [v,u0] of M.posts){const g=far&&v>0?far.geometry.clone().applyMatrix4(far.matrix):m.geometry,P=g.attributes.position,C=g.attributes.color,N=g.attributes.normal;const near=i=>Math.hypot(P.getX(i)-v,P.getZ(i)-u0)<.6,buck=[],lens=[],mast=[];
   for(let i=0;i<P.count;i++){if(!near(i))continue;col.setRGB(C.getX(i),C.getY(i),C.getZ(i));const h=col.getHexString();
    if(h==='f6f1e4')buck.push(i);else if(h!=='d6453d'&&h!=='8d9297'&&Math.hypot(P.getX(i)-v,P.getZ(i)-u0)<.08&&P.getY(i)>M.crossY-1.2&&P.getY(i)<M.mastTop+.06)mast.push(i);
    if(g.attributes.aPart&&[5,6].includes(Math.round(g.attributes.aPart.getW(i)))&&Math.abs(N.getY(i))<.2)lens.push(i);}
   const tag=`${search||'classic'} ${c.id} post ${v}`;
   if(!comic){ok(buck.length===0,tag+': classic look has no crossbuck');continue;}
   ok(buck.length>0,tag+': crossbuck drawn');const cx=buck.reduce((a,i)=>a+P.getX(i),0)/buck.length,cy=buck.reduce((a,i)=>a+P.getY(i),0)/buck.length,cz=buck.reduce((a,i)=>a+P.getZ(i),0)/buck.length;
   ok(Math.hypot(cx-v,cz-u0)<.05,tag+`: X centre ${Math.hypot(cx-v,cz-u0).toFixed(3)} m off the mast axis`);ok(Math.abs(cy-M.crossY)<.05,tag+': X centre height');
   const top=Math.max(...mast.map(i=>P.getY(i)));ok(top>=cy+.3&&top>=M.mastTop-.02&&mast.some(i=>P.getY(i)<cy-.3),tag+`: mast top ${top.toFixed(2)} runs up through the X to the bell (${M.mastTop.toFixed(2)})`);
   const bell=[];for(let i=0;i<P.count;i++){if(!near(i))continue;col.setRGB(C.getX(i),C.getY(i),C.getZ(i));if(col.getHexString()==='8d9297'&&P.getY(i)>M.crossY&&P.getY(i)<M.mastTop+.2&&Math.hypot(P.getX(i)-v,P.getZ(i)-u0)<.1)bell.push(P.getY(i));}
   ok(bell.length&&Math.abs(Math.min(...bell)-M.mastTop)<.05,tag+': the bell\'s foot on the mast top');
   const [fx,fz]=M.face,dot=i=>Math.abs(N.getX(i)*fx+N.getZ(i)*fz);ok(buck.every(i=>dot(i)>.99),tag+': X faces along the path');
   ok(lens.length>0&&lens.every(i=>dot(i)>.99),tag+': both lamps face along the path (the same way as the X)');}});
 ok(n===TT.TRAIN_CROSSINGS.length,'every crossing built '+search);console.log(search||'classic',n,'crossings checked');
 /* Z2: lag_stadium2's two W4 crossings: the path's centre line meets the deck's centre (< 5 cm along the line) and both legs end ON the
    deck's foot edge (their end rows span it corner to corner): no deck end on raw sand / grass beside the path */
 if(/lag_stadium2=1/.test(search)){const LB=L('lib/town/stadium2/landscapeBuild.ts'),TL=L('lib/town/trainLayout.ts');for(const p of LB.s2WestPathEdges()){const c=TT.TRAIN_CROSSINGS.find(k=>k.id===p.id),a=TT.trackAt(c.s);
  const mid=g=>[(g.L[0][0]+g.R[0][0])/2,(g.L[0][1]+g.R[0][1])/2],m1=mid(p.inland),m2=mid(p.beach),al=q=>(q[0]-a.x)*a.tx+(q[1]-a.z)*a.tz;ok(Math.abs((al(m1)+al(m2))/2)<.05,`${p.id}: the path meets the deck's centre (${((al(m1)+al(m2))/2).toFixed(3)} m)`);
  for(const g of [p.inland,p.beach]){const span=Math.abs(al(g.L[0])-al(g.R[0]));ok(Math.abs(span-c.width)<.08,`${p.id}: a leg's end row spans the deck's foot (${span.toFixed(2)} of ${c.width} m)`);}}}}
 console.log(fail?`train-crossbuck: ${fail} FAIL`:'train-crossbuck: OK');process.exit(fail?1:0);})().catch(e=>{console.error(e);process.exit(1);});
