// The new streets of scripts/bake-shore-all.cjs (?shore=1): Stadium Road and its two links to the town (lib/town/stadium2/roadLink.ts). places.json was
// written before they were built, so the raised town's slopes, a hill and even a low wall ran straight through them (owner, Dec 31 2026: "this road
// doesn't make sense going up like that. make it flatter and the areas around shape around it"). Here the street is what the land obeys: one long calm
// profile, level across from pavement to pavement and a strip beside it, and the ground leaves from there softly.
module.exports=c=>{const {load,ramp,smooth,isl,room,foot,cx,cz,N,H,edt}=c,RL=load('lib/town/stadium2/roadLink.ts'),SL=load('lib/town/stadium2/shuttleLine.ts'),E=load('lib/town/elevation.ts'),WP=load('lib/town/westParkLayout.ts');
 /** Heights over the beach: the two corners; where Stadium Road begins to fall from the plaza (z), and where each corner's level place ends. */
 const CORNER={north:3.1,south:2.6/* by the pond */},FALL={n0:-152,n1:-79,s0:-29,s1:68},LINK={x0:-93,x1:-53};
 /** Level ground beside a pavement; how steep the land may leave it; the plaza keeps its own lie (it leans towards the town, with the switch and without). */
 const STRIP=1.8,SIDE=.27,PLAZA={z0:-78,z1:-30,ease:16};
 const road=[];for(let s=0;s<=SL.SHUTTLE.length;s+=1){const p=SL.shuttleAt(s);if(p.z>-165&&p.z<79)road.push([p.x,p.z]);}
 const half=RL.RL.half+RL.RL.roadPave,on=new Uint8Array(N),toRoad=(x,z)=>{let b=1e9;for(const p of road){const d=(p[0]-x)**2+(p[1]-z)**2;if(d<b)b=d;}return Math.sqrt(b);};
 for(let i=0;i<N;i++){const x=cx(i),z=cz(i);if(!isl[i]||x<-114||x>-36||z<-167||z>81)continue;if(RL.RL_PIECES.some(p=>E.insidePolygon(p.poly.map(q=>({x:q[0],z:q[1]})),x,z))||z>-153&&z<69&&x<-94&&toRoad(x,z)<=half)on[i]=1;}
 const profile=top=>({road:z=>z<PLAZA.z0+30?CORNER.north+(top.n-CORNER.north)*ramp((z-FALL.n0)/(FALL.n1-FALL.n0)):top.s+(CORNER.south-top.s)*ramp((z-FALL.s0)/(FALL.s1-FALL.s0)),
  north:x=>CORNER.north+(H-CORNER.north)*ramp((x-LINK.x0)/(LINK.x1-LINK.x0)),south:x=>CORNER.south+(H-CORNER.south)*ramp((x-LINK.x0)/(LINK.x1-LINK.x0))});
 return {on,CORNER,mark(){for(let i=0;i<N;i++)if(on[i]&&room[i]<3)room[i]=3;},
  /** Last: the street's height under it, the land beside it let go little by little. */
  lay(out,today,keep){const at=(x,z)=>{const i=c.idx(x,z);return out[i]+today[i];},P=profile({n:(at(-105.5,FALL.n1)+at(-106.5,FALL.n1))/2,s:(at(-105.5,FALL.s0)+at(-106.5,FALL.s0))/2}),d=edt(on).d,mid=new Map(road.map(p=>[Math.floor(p[1]),(at(p[0]-.5,p[1])+at(p[0]+.5,p[1]))/2]));
   for(let i=0;i<N;i++){const x=cx(i),z=cz(i);if(!isl[i]||foot[i]||d[i]>34||keep(x,z))continue;
    /* whose height counts: the nearest of the three; where two are as near, between them */const near=[[Math.max(0,toRoad(x,z)-half),P.road(z)],[Math.hypot(Math.max(0,-100-x,x+45),Math.max(0,Math.abs(z+159)-6)),P.north(x)],[Math.hypot(Math.max(0,-101-x,x+45),Math.max(0,Math.abs(z-74)-5)),P.south(x)]];
    let a=0,b=0;for(const [r,y] of near){const w=1/(r+.4)**4;a+=w*y;b+=w;}const k=1-smooth(1-Math.max(PLAZA.z0-z,z-PLAZA.z1,0)/PLAZA.ease);if(!k)continue;/* the plaza's lean comes in little by little */const y=a/b+(k<1?(1-k)*(out[i]+today[i]-(mid.get(Math.floor(z))??mid.get(Math.floor(z)+1))):0),e=Math.max(0,d[i]-STRIP),most=SIDE*e*e/(e+2.2),was=out[i]+today[i];let v=Math.max(y-most,Math.min(y+most,was));
    if(v>was&&z>60&&x<-96){/* down to the pond: a bank, no step */const q=WP.pondQ(x,z,WP.POND_RIM);v=Math.max(was,Math.min(v,today[i]+.4*Math.max(0,(q-1)*Math.hypot(x-WP.PARK_POND.x,z-WP.PARK_POND.z)/q-3.4)));}
    out[i]=Math.max(0,v-today[i]);}}};};
