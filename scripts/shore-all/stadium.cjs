// The stadium's part of scripts/bake-shore-all.cjs (?shore=1): where the ground goes up by the whole height (bowl, ring walk, forecourt, plaza, the
// hillside road), where it stays (the strip along the rails, the retaining wall's foot, the pond), and the ways between: the wide steps at the West
// Gate, the steps to the pond, the ride way in the south-west. The shapes the game needs too (steps, ride way) come from lib/town/shoreAll/ways.ts.
module.exports=c=>{const {load,E,WP,smooth,easeA,ramp,H,isl,foot,hard,mid,cx,cz,N}=c;
 const PW=load('lib/town/stadium2/perimeterWalk.ts'),WY=load('lib/town/shoreAll/ways.ts');
 const KERB={x:-205,z:-53.5,w:145,d:185,r:42.5};
 const whole=(x,z)=>{if(x<-190){const a=PW.s2WallAt(x,z);if(a.d<=PW.s2WalkOuter(a.s)+.8&&x>-376)return true;}
  if(x>-215&&x<-130&&E.padDistance(x,z,KERB)<=.8)return true;
  return x>=-134&&x<-60&&z>-76.5&&z<-30.5||x>=-134&&x<-72&&z>-118&&z<26;};
 const B=WY.BANK,S=WY.STEPS.west,P=WY.STEPS.pond;
 /** The bank on the promenade: share of the whole height. */
 const bank=(x,z)=>{const flat=Math.max(0,Math.min(1,(x-S.lo)/(S.hi-S.lo)));let w=0;for(const g of B.runs)w=Math.max(w,smooth(Math.min(z-g[0],g[1]-z)/7));
  const up=x<B.wall?.2*ramp((x-B.foot)/(B.wall-B.foot)):.66+.34*ramp((x-B.wall)/(B.top-B.wall));return flat+(up-flat)*w;};
 const ride=WY.rideWay(),north=WY.northWay(),south=(()=>{const l=WP.trailPoints(WP.PARK_TRAILS.find(t=>t.id==='south-west'));let s=0;const o=l.map((p,i)=>[p[0],p[1],0,i?s+=Math.hypot(p[0]-l[i-1][0],p[1]-l[i-1][1]):0]),L=o.findIndex(p=>p[1]>129.5);for(const p of o)p[2]=7.7*ramp((o[L][3]-p[3])/82);return o.slice(0,L);})();
 return {
  WALLS:B.runs.map((g,k)=>({id:'west-walk-'+k,axis:'x',at:B.wall,from:g[0],to:g[1],up:1})),
  fixed(){for(let i=0;i<N;i++){const x=cx(i),z=cz(i);if(!isl[i]||x>-60)continue;if(x<B.foot&&z>B.z0&&z<B.z1&&!(z>4&&ride.some(q=>(q[0]-x)**2+(q[1]-z)**2<20))){foot[i]=1;hard[i]=0;continue;}if(foot[i])continue;if(whole(x,z))hard[i]=1;else if(x<-128)hard[i]=0;}},
  given(today){this.today=today;for(let i=0;i<N;i++){const x=cx(i),z=cz(i);if(!isl[i]||foot[i]||x>-60)continue;
   if(x>=B.foot&&x<B.top&&z>B.z0&&z<B.z1){mid[i]=bank(x,z);hard[i]=0;continue;}
   if(Math.abs(x-P.x)<P.half+1&&z>39.5&&z<62){mid[i]=1-Math.max(0,Math.min(1,(z-P.hi)/(P.lo-P.hi)));hard[i]=0;continue;}
   for(const [way,on] of [[ride,x<-330&&z>-10],[north,x>-215&&x<-125&&z<-145],[south,x>-310&&x<-205&&z>52]])if(on){let b=1e9,h=0;for(const q of way){const d=(q[0]-x)**2+(q[1]-z)**2;if(d<b){b=d;h=q[2];}}if(b<2.9**2&&!hard[i])mid[i]=Math.max(0,Math.min(1,(h-today[i])/H));}}},
  /** After the spreading: down to today's ground at the hillside road's two ends (as the town's edge was before the stadium rose) and round the pond. */
  fade(out,isM){const o=new Float32Array(N),free=new Uint8Array(N);for(let i=0;i<N;i++){o[i]=out[i];const x=cx(i),z=cz(i);if(!isl[i]||x>-72||foot[i]||x<-286)continue;const e=easeA((-72-x)/55,.15);
    const gs=smooth((z-26)/48)*smooth((x+165)/25),zs=x>-120?-120:x>-134?-120-26*smooth((-120-x)/14):x>-168?-146:-146-15*smooth((-168-x)/30),gn=(x>-120?smooth((zs-z)/40):easeA((zs-z)/30,.2))*smooth((x+285)/75);
    if(isM[i]&&z<-145)continue;let v=out[i]*(1-e*Math.max(gs,gn));if(x>-113&&x<-84&&z<-145){const line=3.1/* the street's corner: streets.cjs CORNER.north */*ramp((z+196.5)/30),k=smooth((x+113)/7)*smooth((-84-x)/7);v+=(Math.max(0,line-this.today[i])-v)*k;}
    if(x<-100&&z>34){const q=WP.pondQ(x,z,WP.POND_RIM),pd=(q-1)*Math.hypot(x-WP.PARK_POND.x,z-WP.PARK_POND.z)/Math.max(q,1e-6),m=.17*Math.max(0,pd-1.2);v=Math.min(v,m);}
    if(hard[i]&&whole(x,z)&&z<26&&z>-118)v=H;o[i]=v;free[i]=!hard[i]&&!isM[i]?1:0;}
   for(let i=0;i<N;i++)if(isM[i]&&Math.abs(cx(i)-P.x)<P.half+1&&cz(i)>39.5&&cz(i)<62)o[i]=H*mid[i];
   const W=c.W;for(let k=0;k<10;k++){const q=o.slice();for(let i=W;i<N-W;i++)if(free[i])o[i]=.5*q[i]+.125*(q[i-1]+q[i+1]+q[i-W]+q[i+W]);}out.set(o);},
  keepsHill:(x,z)=>x<-128&&(z<60&&(z>-147||x<-175)||whole(x,z)||ride.some(q=>(q[0]-x)**2+(q[1]-z)**2<25)||south.some(q=>(q[0]-x)**2+(q[1]-z)**2<25)||north.some(q=>(q[0]-x)**2+(q[1]-z)**2<16)),
  ride,north,whole};};
