// Quick numbers of the baked west: node scripts/west/check.cjs
const {loader}=require('./load.cjs'),S=require('./shape.cjs');
const L=loader({search:'?look=comic&lag_stadium2=1&shore=1'}),W=L('lib/town/shoreWest/index.ts');let t=Date.now();
W.level(99);console.log('lookouts',Object.values(W.LOOKOUTS).map(p=>W.westGround(p.x,p.z).toFixed(2)),'first height',Date.now()-t,'ms');
for(const w of S.WAYS){let worst=0,w2=0,at='',gap=0,stood=0,n=0,p=null,far=0;const pts=[];for(let i=1;i<w.p.length;i++)for(let k=0;k<6;k++){const a=w.p[i-1],b=w.p[i];pts.push([a[0]+(b[0]-a[0])*k/6,a[1]+(b[1]-a[1])*k/6,a[2]+(b[2]-a[2])*k/6]);}
 const way=(a,b)=>{let l=0;for(let k=a+1;k<=b;k++)l+=S.hyp(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]);return l;},h=pts.map(q=>W.westGround(q[0],q[1]));pts.forEach((q,i)=>{n++;if(W.stands(q[0],q[1])||S.sd(S.base,q[0],q[1])>0)stood++;gap=Math.max(gap,Math.abs(h[i]-q[2]));if(i>=4){const l=way(i-4,i),g=Math.abs(h[i]-h[i-4])/l;if(g>worst){worst=g;at=q.map(v=>v.toFixed(0)).join();}}if(i>=8){const l=way(i-8,i);w2=Math.max(w2,Math.abs(h[i]-h[i-8])/l);}});
 console.log(w.id,'stood',stood+'/'+n,'steepest 2 m',(worst*100).toFixed(1)+'% at '+at,'4 m',(w2*100).toFixed(1)+'%','off the plan',gap.toFixed(2));}
W.level(0);console.log('under the arch, low:',W.stands(-461,-70),W.westGround(-461,-70),W.onNewLand(-461,-70),'ceiling',W.ceilingAt(-461,-70).toFixed(1));W.level(17);console.log('high:',W.stands(-461,-70),W.westGround(-461,-70).toFixed(2));
let near=99;for(let x=-480;x<-345;x+=1)for(let z=-240;z<150;z+=1){W.level(99);if(W.westGround(x,z)>.12){const d=require('./load.cjs').island().seaSide(x,z);if(d<near){near=d;at=[x,z];}}}console.log('raised ground nearest the rails',near.toFixed(1),at);
t=Date.now();for(let i=0;i<2e4;i++)W.newLandDistance(-500+i%140,-260+(i*7)%400);console.log('distance',((Date.now()-t)/20).toFixed(1),'us');
