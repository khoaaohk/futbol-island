// The raised ground of the finished island (?shore=1) for camera checks, without building the town: the game's own height function, the west cliffs' drawn
// triangles, and the director (lib/town/camViews/core.ts) fed as components/Town.tsx and camViews/index.ts feed it. Loads in a few seconds.
const path=require('node:path'),base=path.resolve(__dirname,'../..'),T=require('three');
exports.cliffWorld=async(hooks={})=>{let L;const stop=new Error('loaded');
 try{await require(base+'/scripts/island-world-load.cjs').loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1&shore=1',before:l=>{L=l;throw stop;},...hooks});}catch(e){if(e!==stop)throw e;}
 L('lib/town/summitIsle.ts').setSummitDrawnHeight(L('lib/town/summitDrawnHill.ts').summitDrawnHeight);
 const V=L('lib/town/venues.ts'),W=L('lib/town/shoreHills/gate.ts').cove().WEST,WI=L('lib/town/shoreWest/index.ts'),K=L('lib/town/camViews/core.ts'),SC=L('lib/town/summitIsle.ts'),WD=L('lib/town/water/waterDepth.ts'),WC=L('lib/town/walkControl.ts'),G=V.fieldSurfaceHeight;
 // the drawn rock: its triangles by 2 m square
 const C=2,cells=new Map(),P=[];const parts=L('lib/town/shoreWest/mesh.ts').westParts();
 for(const {pos:p,index:I} of parts)for(let t=0;t<I.length;t+=3){const v=[];for(let q=0;q<3;q++){const k=I[t+q]*3;v.push(p[k],p[k+1]+(WI.DROP??0),p[k+2]);}const n=P.push(v)-1;
  for(let i=Math.floor(Math.min(v[0],v[3],v[6])/C);i<=Math.floor(Math.max(v[0],v[3],v[6])/C);i++)for(let j=Math.floor(Math.min(v[2],v[5],v[8])/C);j<=Math.floor(Math.max(v[2],v[5],v[8])/C);j++){const k=i+','+j;let a=cells.get(k);if(!a)cells.set(k,a=[]);a.push(n);}}
 const cross=(v,o,d)=>{const e1x=v[3]-v[0],e1y=v[4]-v[1],e1z=v[5]-v[2],e2x=v[6]-v[0],e2y=v[7]-v[1],e2z=v[8]-v[2],px=d[1]*e2z-d[2]*e2y,py=d[2]*e2x-d[0]*e2z,pz=d[0]*e2y-d[1]*e2x,D=e1x*px+e1y*py+e1z*pz;if(Math.abs(D)<1e-9)return 9;
  const tx=o[0]-v[0],ty=o[1]-v[1],tz=o[2]-v[2],u=(tx*px+ty*py+tz*pz)/D;if(u<0||u>1)return 9;const qx=ty*e1z-tz*e1y,qy=tz*e1x-tx*e1z,qz=tx*e1y-ty*e1x,w=(d[0]*qx+d[1]*qy+d[2]*qz)/D;if(w<0||u+w>1)return 9;const s=(e2x*qx+e2y*qy+e2z*qz)/D;return s>0&&s<1?s:9;};
 const rock=(x,z)=>{const t=x>-344?NaN:WI.topAt(x,z);return t===t;};
 /** share of the way from a to b (0..1) at which drawn ground first stands in between; 9 = free */
 const hits=(ax,ay,az,bx,by,bz)=>{const o=[ax,ay,az],d=[bx-ax,by-ay,bz-az],L2=Math.hypot(d[0],d[2]),n=Math.max(1,Math.ceil(Math.max(L2,Math.abs(d[1]))/.25)),done=new Set();let best=9;
  for(let i=0;i<=n;i++){const f=i/n,x=ax+d[0]*f,z=az+d[2]*f;if(x<-340){const a=cells.get(Math.floor(x/C)+','+Math.floor(z/C));if(a)for(const t of a){if(done.has(t))continue;done.add(t);const s=cross(P[t],o,d);if(s<best)best=s;}}
   {const y=ay+d[1]*f,g=rock(x,z)?-99:G(x,z);if(y<g-.08&&!(ay<0&&g<.3)/* a swimmer: the sea is no ground */)best=Math.min(best,f);}if(best<=f)return best;}return best;};
 const rtop=(x,z,h)=>{const g=G(x,z);return x<-344?W.groundFor?.(x,z,h,g)??g:g;};
 return {L,V,W,WI,K,SC,WD,WC,G,hits,rock,tris:P.length,T};
};
