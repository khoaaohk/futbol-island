// The street vehicles' bodies (Dec 28 2026; owner: "the cars shapes are very basic. we need to polish that up more and make sure proportions are
// good too"). Each style is a row of real proportions (SPECS: where the axles, the bonnet, the screen and the roof are, against the wheel), rounded
// and shortened a little to stand beside a 1.62 m bean. No real make: the shapes, the trims and the football badge are our own.
// How a body is made: `side` is a skin over stations along the length (its lower edge follows the wheel arches, nose and tail close in plan and in
// height), the glasshouse a skin round the cabin; windows, shut lines, stripes and lamps lie a few mm over those skins; the wheels are turned.
// All of it is vertex colour in ONE geometry per vehicle: the near body first, then a light one for afar in the same buffers, chosen with the draw
// range (streetTraffic.ts), so the detail costs no draw call, material or texture. Counts: VEHICLE_TRIANGLES, held by tests/traffic-signals.cjs.
import {createMesher,mix,rgb,shade,type Mesher,type RGB,type V3} from './paintedMesh';
import {addFootball} from './football';
import {PICKUP_BED,VEHICLE_SIZE,type VehicleStyle} from '../town/vehicleSizes';
/** aPart.w: what a vertex belongs to (the material moves and lights it, trafficVehicles.ts). xyz is the wheel centre for wheels. */
export const PART={body:0,rearWheel:1,frontWheel:2,head:3,brake:4,left:5,right:6,strap:7,panto:8} as const;
/** The most triangles a vehicle may draw: the near body, the light one (nine cars and two pickups from afar stay under the 4,500 of Nov 27 2026), a parked one. */
export const VEHICLE_TRIANGLES={near:{car:2050,pickup:2250},far:{car:400,pickup:530},parked:{car:560}} as const;
const TRIM='#39424c',TYRE='#2b2f38',WELL='#20242c',CHROME='#dbe5f0',CREAM='#fff9ec',GLASS='#4b86b4',GLASS_LOW='#356a98',SHINE='#a5d6ee',HEAD='#fff3cf',TAIL='#b81d26',AMBER='#ff9f2a',
 WOOD='#c08a50',WOOD_DARK='#8d5f35',WHITE='#fbf8f0',INK='#2d3644',LINER='#4a5560',RED='#e8604c';

/** One body. z runs forward from the middle, heights are over the road. */
type Spec={nose:number;tail:number;w:number;/** heights: the sill, the waist (its widest line, just over the wheel arches), the belt under the windows, the bonnet's and the boot's far edge */sill:number;waist:number;belt:number;front:number;back:number;
 /** corner radius in plan (nose, tail) and over the leading edge of the bonnet and the boot */round:number;roundT:number;lip:number;lipT:number;/** the wheel arch */arch:number;
 /** the glasshouse: front and rear edge at the belt and at the roof, the roof's edge and crown, how far the sides lean in, how far the screen bows, its corner in plan */
 cab:{f0:number;r0:number;f1:number;r1:number;top:number;crown:number;lean:number;bow:number;r:number}};
const SPECS:Record<VehicleStyle,Spec>={
 hatch:{nose:1.78,tail:-1.76,w:1.7,sill:.19,waist:.69,belt:.87,front:.77,back:.9,round:.48,roundT:.38,lip:.15,lipT:.15,arch:.365,cab:{f0:.86,r0:-1.7,f1:.22,r1:-1.16,top:1.4,crown:1.49,lean:.17,bow:.1,r:.2}},
 sedan:{nose:2.05,tail:-2.05,w:1.76,sill:.19,waist:.735,belt:.87,front:.76,back:.86,round:.48,roundT:.42,lip:.14,lipT:.11,arch:.385,cab:{f0:.84,r0:-1.32,f1:.18,r1:-.76,top:1.34,crown:1.42,lean:.18,bow:.11,r:.2}},
 taxi:{nose:2.05,tail:-2.05,w:1.78,sill:.2,waist:.735,belt:.9,front:.8,back:.88,round:.54,roundT:.5,lip:.17,lipT:.14,arch:.385,cab:{f0:.76,r0:-1.34,f1:.24,r1:-.92,top:1.45,crown:1.56,lean:.15,bow:.12,r:.26}},
 wagon:{nose:2.07,tail:-2.07,w:1.76,sill:.19,waist:.735,belt:.88,front:.77,back:.9,round:.46,roundT:.3,lip:.14,lipT:.14,arch:.385,cab:{f0:.84,r0:-2.03,f1:.2,r1:-1.74,top:1.36,crown:1.44,lean:.16,bow:.11,r:.18}},
 van:{nose:2.08,tail:-2.09,w:1.86,sill:.23,waist:.785,belt:1.02,front:.9,back:1.04,round:.46,roundT:.3,lip:.18,lipT:.18,arch:.41,cab:{f0:1.62,r0:-2.06,f1:.92,r1:-1.94,top:1.78,crown:1.92,lean:.15,bow:.14,r:.24}},
 jeep:{nose:1.82,tail:-1.7,w:1.76,sill:.4,waist:.88,belt:1.06,front:1.02,back:1.06,round:.26,roundT:.18,lip:.08,lipT:.08,arch:.47,cab:{f0:.66,r0:-1.67,f1:.42,r1:-1.6,top:1.64,crown:1.74,lean:.08,bow:.05,r:.12}},
 pickup:{nose:2.24,tail:-2.26,w:1.94,sill:.4,waist:.9,belt:1.12,front:1.04,back:1.12,round:.32,roundT:.13,lip:.13,lipT:.03,arch:.475,cab:{f0:1.14,r0:-.21,f1:.56,r1:-.16,top:1.7,crown:1.79,lean:.13,bow:.09,r:.16}}};

/** The body's surface as functions of where you are on it, so that lamps, lines and stripes can lie on it. */
function surface(s:Spec,axle:number,hub:number){
 const mid=(s.nose+s.tail)/2,half=(s.nose-s.tail)/2,W=s.w/2,cowl=s.cab.f0-.06,boot=s.cab.r0+.06;
 /** 0 at a quarter circle's far end, 1 where it is square to it */
 const arc=(e:number,R:number)=>{if(e>=R)return 0;const u=1-Math.max(0,e)/R;return 1-Math.sqrt(Math.max(0,1-u*u));};
 /** how far a station is from the nearer end */
 const end=(z:number)=>Math.min(s.nose-z,z-s.tail),R=(z:number)=>z<mid?s.roundT:s.round;
 const width=(z:number)=>W*(1-.035*((z-mid)/half)**2)-arc(end(z),R(z))*R(z)*.86;
 /** the z of the nose (dir 1) or the tail (-1) at a distance x from the middle: flat, then round the corner */
 const face=(x:number,dir:number)=>{const q=dir>0?s.round:s.roundT,a=Math.min(1,Math.max(0,(W*.965-Math.abs(x))/(q*.86)));return (dir>0?s.nose:s.tail)-dir*(a>=1?0:q*(1-Math.sqrt(Math.max(0,1-(1-a)*(1-a)))));};
 /** level beside the cabin, falling along the bonnet, turned over at both ends */
 const belt=(z:number)=>{const y=z>cowl?mix(s.belt,s.front,(z-cowl)/(s.nose-cowl)):z<boot?mix(s.belt,s.back,Math.min(1,(boot-z)/(boot-s.tail+1e-6))):s.belt,q=z<mid?s.lipT:s.lip;return y-arc(end(z),q)*q;};
 const foot=(z:number)=>{for(const a of [axle,-axle]){const d=Math.abs(z-a);if(d<s.arch){const y=hub+Math.sqrt(s.arch*s.arch-d*d);if(y>s.sill)return y;}}const e=end(z);return s.sill+(e<.5?(.5-e)*.12:0);};
 const waist=(z:number)=>Math.min(s.waist,belt(z)-.05);
 /** the wings stand out a little round the wheels */
 const flare=(z:number)=>{let f=0;for(const a of [axle,-axle]){const d=Math.abs(z-a)/s.arch;if(d<1.25)f=Math.max(f,Math.min(1,(1.25-d)/.45));}return f;};
 /** half the body's width at a height */
 const x=(z:number,y:number)=>{const w=width(z),y0=foot(z),y1=waist(z),y2=belt(z),w0=w*mix(.95,1,flare(z)),w1=w+.022*flare(z);if(y<=y1)return mix(w0,w1,Math.max(0,(y-y0)/Math.max(.01,y1-y0)));return y<=y2?mix(w1,w*.982,(y-y1)/Math.max(.01,y2-y1)):w*.95;};
 return {width,belt,foot,waist,flare,x,end,face,cowl,boot};
}

export type VehicleOptions={/** the pickup's bed floor is .06 over this (lower for bean riders, who also get the cooler to sit on) */bedY?:number;coolerSeat?:boolean;/** which of two of a kind: 0 or 1 */variant?:number;/** one light body for a garage full of them, instead of the street's near and far bodies */parked?:boolean};
/** `level`: 2 near, 1 parked (walked past, but seven of them in one budget), 0 from afar. */
function build(m:Mesher,style:VehicleStyle,paint:string,o:VehicleOptions,level:number){
 const fine=level>1,s=SPECS[style],{axle,r}=VEHICLE_SIZE[style],hub=r+.005,S=surface(s,axle,hub),W=s.w/2,C=s.cab,second=o.variant===1;
 const hatch=style==='hatch',taxi=style==='taxi',wagon=style==='wagon',van=style==='van',jeep=style==='jeep',truck=style==='pickup',woody=wagon&&!second,tall=truck||jeep;
 const body=rgb(paint),deep=shade(body,.6),trim=rgb(TRIM),well=rgb(WELL),chrome=rgb(CHROME),cream=rgb(CREAM),glass=rgb(GLASS),low=rgb(GLASS_LOW),shine=rgb(SHINE),wood=rgb(WOOD),plank=rgb(WOOD_DARK),white=rgb(WHITE),ink=rgb(INK),head=rgb(HEAD),tail=rgb(TAIL),amber=rgb(AMBER),tyre=rgb(TYRE);
 const roof=hatch||van||jeep?cream:body,upper=van?cream:woody?wood:body,bumper=jeep||hatch||truck&&!second?trim:chrome;
 const both=(fn:(side:number)=>void)=>{fn(-1);fn(1);};

 // ---- the sides. Stations: the two ends, the corners' roundness, the cabin's ends, and the wheel arches (lower edge only)
 const steps=fine?7:level?4:3,arcs:number[]=[],free=[S.cowl,truck?PICKUP_BED.front:S.boot,s.nose-s.round,s.tail+s.roundT];
 for(const e of fine?[0,.025,.09,.2]:[0])free.push(s.nose-e,s.tail+e*s.roundT/s.round);
 for(const a of [axle,-axle]){for(let k=0;k<=steps;k++)arcs.push(a+Math.cos(Math.PI*k/steps)*s.arch*.9995);arcs.push(a+s.arch*1.03,a-s.arch*1.03);if(fine)free.push(a+s.arch*1.25,a-s.arch*1.25);}
 const stations=(keep:number[])=>[...keep,...free.filter((z,i)=>!keep.some(q=>Math.abs(q-z)<.03)&&!free.some((q,j)=>j<i&&Math.abs(q-z)<.006))].sort((p,q)=>q-p),few=stations([axle,-axle].flatMap(a=>fine?[a+s.arch*1.03,a,a-s.arch*1.03]:[a+s.arch*1.03,a-s.arch*1.03])),all=stations(arcs);
 /** the section: 0 the sill (or arch), 1 the waist, 2 the belt, 3 and 4 the fold over into the deck */
 const at=(z:number,k:number,side:number):V3=>{const w=S.width(z),f=S.flare(z),y=S.belt(z);return k===0?[side*w*mix(.95,1,f),S.foot(z),z]:k===1?[side*(w+.022*f),S.waist(z),z]:k===2?[side*w*.982,y,z]:k===3?[side*w*.95,y+.034,z]:[side*w*.885,y+.052,z];};
 /** the waist on the straight lines between the upper skin's stations, so the two skins share an edge */
 const waistAt=(z:number,side:number):V3=>{for(let i=1;i<few.length;i++)if(z>=few[i]-1e-6){const t=(few[i-1]-z)/(few[i-1]-few[i]),a=at(few[i-1],1,side),b=at(few[i],1,side);return [mix(a[0],b[0],t),mix(a[1],b[1],t),z];}return at(z,1,side);};
 const axis=(rows:number[])=>(q:number):V3=>[0,s.waist-.15,(rows[q]+(rows[q+1]??rows[q]))/2],dirt=(p:V3)=>mix(.8,1,Math.min(1,Math.max(0,(p[1]-s.sill)/.3))),panel=(z:number)=>woody&&z<S.cowl+.01?wood:body,fold=fine?[1,2,3,4]:[1,2,4];
 both(side=>{m.skin(all.map(z=>[at(z,0,side),waistAt(z,side)]),q=>panel(all[q]),axis(all),{tone:dirt});m.skin(few.map(z=>fold.map(k=>at(z,k,side))),(q,k)=>k===0?panel(few[q]):body,axis(few));});
 // bonnet, boot (a pickup has its bed), the shelf under the glass between them, and the flat of the nose and the tail
 const deck=(list:number[])=>m.skin(list.map(z=>{const a=at(z,4,1),y=a[1]+.03*Math.min(1,S.end(z)/.3);return (fine?[a,[a[0]*.55,y-.006,z],[-a[0]*.55,y-.006,z],[-a[0],a[1],z]]:[a,[-a[0],a[1],z]]) as V3[];}),()=>body,[0,0,0]);
 deck(few.filter(z=>z>=S.cowl-.01));if(!truck)deck(few.filter(z=>z<=S.boot+.01));
 {const z=truck?PICKUP_BED.front:S.boot,a=at(S.cowl,4,1),b=at(z,4,1);m.face([[a[0]+.02,a[1]-.004,S.cowl],[-a[0]-.02,a[1]-.004,S.cowl],[-b[0]-.02,b[1]-.004,z],[b[0]+.02,b[1]-.004,z]],body,[0,0,0]);}
 for(const z of [s.nose,s.tail])m.skin([0,...fold].map(k=>{const a=at(z,k,1);return [a,[-a[0],a[1],a[2]]] as V3[];}),()=>woody&&z<0?wood:body,[0,.5,0]);
 // underneath: dark behind the wheels, and the dark on the road that sits a car down (Dec 23 2026: without it cars read as hovering; not under the pickups, they jump)
 both(side=>{const q=W-.29,x=side*q,cut=(z:number,R:number,dir:number)=>{const a=S.width(z);return z-dir*(R*Math.min(1,Math.max(0,(q-a)/(S.width(z-dir*R)-a)))+.03);},a=cut(s.nose,s.round,1),b=cut(s.tail,s.roundT,-1);/* up to the corners, which are straight cuts on the light bodies */
  m.face([[x,s.sill-.02,a],[x,s.sill-.02,b],[x,s.waist-.04,b],[x,s.waist-.04,a]],well,[0,.4,0]);
  if(fine)for(const a of [axle,-axle])m.skin(Array.from({length:steps+1},(_,k)=>{const z=a+Math.cos(Math.PI*k/steps)*s.arch,y=hub+Math.sin(Math.PI*k/steps)*s.arch,q=at(z,0,side)[0];return [[q,y,z],[q-side*.26,y,z]] as V3[];}),()=>well,[side*W,hub+s.arch*4,a]);});
 // the light body also casts the shadow, and a shadow is drawn from the faces turned away from the sun: without a floor light falls through the car
 if(!level)m.skin([s.nose,s.nose-s.round,...(tall?[]:[s.tail+s.roundT]),s.tail].map(z=>{const q=tall&&z===s.tail?z+s.roundT:z/* their tails are all but square */,x=S.width(q)*(S.end(q)>0?.985:.95),y=s.sill+Math.max(0,.5-S.end(z))*.12;return [[x,y,z],[-x,y,z]] as V3[];}),()=>well,[0,2,0]);
 if(!level)both(side=>{for(const a of [axle,-axle]){const y=hub+s.arch*.87+.02,q=s.arch*.92,x0=side*(W-.31),x1=side*(W-.03);m.face([[x0,y,a-q],[x1,y,a-q],[x1,y,a+q],[x0,y,a+q]],well,[side*W/2,y+1,a]);}});/* and a lid over each wheel: specks of light fell between the tyre and its arch */
 if(!truck){const x=W-.1,a=s.nose-.34,b=s.tail+.34,q=level?.2:0,y=.045,road=rgb('#2e3450');m.face(q?[[-x+q,y,b],[x-q,y,b],[x,y,b+q],[x,y,a-q],[x-q,y,a],[-x+q,y,a],[-x,y,a-q],[-x,y,b+q]]:[[-x,y,b],[x,y,b],[x,y,a],[-x,y,a]],road,[0,y-1,0]);}

 // ---- the glasshouse: v runs from the belt (0) to the roof's edge (1)
 const y0=s.belt,w0=S.width(0)*.89,w1=w0-C.lean,F=(v:number)=>mix(C.f0,C.f1,v),B=(v:number)=>mix(C.r0,C.r1,v),Y=(v:number)=>mix(y0,C.top,v),X=(v:number)=>mix(w0,w1,v)+(fine?.032*Math.min(v,1-v):0),inCab:V3=[0,(y0+C.top)/2,(C.f0+C.r0)/2-.1];
 /** half its outline at a height, front to back, drawn in by q */
 const outline=(v:number,q=0):[number,number][]=>{const w=X(v)-q,f=F(v)-q,b=B(v)+q,n=C.r;return fine?[[w*.5,f],[w-n*.42,f-C.bow],[w,f-C.bow-n],[w,b+n*.75+.05],[w-n*.42,b+.05],[w*.5,b]]:[[w-n*.42,f-C.bow*.5],[w,f-C.bow-n],[w,b+n*.75+.05],[w-n*.42,b+.02]];};
 const ring=(v:number,y:number,q=0):V3[]=>{const h=outline(v,q);return [...h,...h.slice().reverse().map(([x,z]):[number,number]=>[-x,z]),h[0]].map(([x,z]):V3=>[x,y,z]);},rise=C.crown-C.top;
 {const rows=[ring(0,y0),...(fine?[ring(.5,Y(.5))]:[]),ring(1,C.top),...(fine?[ring(1,C.top+rise*.5,.03)]:[]),ring(1,C.top+rise*.8,.1)],walls=fine?2:1;
  // near, the windows are panes laid on this skin; from afar they are its own colours (every second column: the corner pillars stay painted)
  m.skin(rows,(q,k)=>q>=walls?roof:!level&&k%2&&!(van&&!second&&k%4===1)?glass:upper,inCab,{loop:true});
  const e=outline(1,.1),y=C.top+rise*.8;if(fine)m.skin(e.map(([x,z],i,l)=>[[x,y,z],[0,i===0||i===l.length-1?y:C.crown,z],[-x,y,z]] as V3[]),()=>roof,[0,0,0]);else m.face([...e,...e.slice().reverse().map(([x,z]):[number,number]=>[-x,z])].map(([x,z]):V3=>[x,y,z]),roof,[0,0,0]);}
 /** a point of the cabin's side, u 0..1 from its front corner to its rear one, and the u of a z at half height */
 const u0=(v:number)=>F(v)-C.bow-C.r,u1=(v:number)=>B(v)+C.r*.75+.05,on=(side:number,u:number,v:number,off:number):V3=>[side*(X(v)+off),Y(v),mix(u0(v),u1(v),u)],along=(z:number)=>(u0(.5)-z)/(u0(.5)-u1(.5));
 /** the side windows between pairs of z, each with a reflection */
 const panes=(cuts:readonly (readonly [number,number])[],v0=.1,v1=.92)=>{if(level)both(side=>cuts.forEach(([z0,z1],i)=>{
  const a=along(z0),b=along(z1),n=.045/(u0(.5)-u1(.5)),q=.09,p=(u:number,v:number)=>on(side,u,v,.007);
  if(!fine){m.face([p(a+n,v0),p(b-n,v0),p(b,v0+q),p(b,v1-q),p(b-n,v1),p(a+n,v1),p(a,v1-q),p(a,v0+q)],glass,inCab,low);return;}
  m.face([p(a+n,v0),p(b-n,v0),p(b,v0+q),p(b,.5),p(a,.5),p(a,v0+q)],glass,inCab,low);m.face([p(a,.5),p(b,.5),p(b,v1-q),p(b-n,v1),p(a+n,v1),p(a,v1-q)],glass,inCab);
  if(i<2){const u=mix(a,b,i?.45:.6),w=.05,g=(d:number,v:number)=>on(side,u+d+(v-.5)*-.22,v,.011);for(const [c,d] of [[.16,.5],[.5,.86]])m.face([g(0,c),g(w,c),g(w,d),g(0,d)],shine,inCab);}}));};
 /** the windscreen (dir 1) or the rear window (-1): as wide as the pillars let it, its outer corners cut */
 const screen=(dir:number,v0:number,v1:number)=>{const D=dir>0?C.f0-C.f1:C.r1-C.r0,H=C.top-y0,l=Math.hypot(D,H),lift=(x:number,v:number,z:number,off:number):V3=>[x,Y(v)+D/l*off,z+dir*H/l*off];
  const row=(v:number,q:number):V3[]=>{const h=(w:number)=>{const e=outline(w);return dir>0?e:e.slice().reverse();},a=h(v+q),t=.9/* of the way to the pillar, along the skin's own facet: a pane off it dips under the skin and shows a ragged edge */,p=fine?lift(mix(a[0][0],a[1][0],t),v+q,mix(a[0][1],a[1][1],t),.009):lift(a[0][0]*.955,v+q,a[0][1],.009),b=h(v)[0],c=lift(b[0],v,b[1],.009);return fine?[p,c,[-c[0],c[1],c[2]],[-p[0],p[1],p[2]]]:[p,[-p[0],p[1],p[2]]];};
  m.skin(fine?[row(v0,.09),row(.5,0),row(v1,-.09)]:[row(v0,0),row(v1,0)],()=>glass,inCab,{tone:p=>p[1]<Y(.32)?.72:1});
  if(fine&&dir>0)for(const [x,w] of [[.1,.12],[-.06,.045]])for(const [a,b] of [[.2,.5],[.5,.84]]){const p=(u:number,v:number):V3=>lift(u+(v-.5)*.3,v,outline(v)[0][1],.013);m.face([p(x,a),p(x+w,a),p(x+w,b),p(x,b)],shine,inCab);}};

 // ---- what lies on the body
 /** the drawn corners between two heights, from the flat of the nose (tail) round to the side: the widest half-width and the z of each station */
 const ends=[-1,1].map(dir=>few.filter(z=>dir>0?z>s.nose-s.round-.01:z<s.tail+s.roundT+.01).sort((a,b)=>(b-a)*dir)),corner=(dir:number,a:number,b:number)=>ends[dir>0?1:0].map(z=>{const w=S.waist(z);return [Math.max(S.x(z,a),S.x(z,b),a<w&&w<b?S.x(z,w):0),z];});
 const end=(x:number,l:number[][])=>{const q=Math.abs(x);for(let i=1;i<l.length;i++)if(q<=l[i][0])return q<=l[0][0]?l[0][1]:mix(l[i-1][1],l[i][1],(q-l[i-1][0])/(l[i][0]-l[i-1][0]));return l[l.length-1][1];};
 const flat=(side:number,z:number,y:number,off:number):V3=>[side*(S.x(z,y)+off),y,z];
 const strip=(z0:number,z1:number,ya:(z:number)=>number,yb:(z:number)=>number,c:RGB,off=.006)=>both(side=>{const cut=[z0,...few.filter(z=>z<z0-.02&&z>z1+.02),z1];m.skin(cut.map(z=>[flat(side,z,ya(z),off),flat(side,z,yb(z),off)]),()=>c,axis(cut));});
 const quad=(side:number,z:number,y:number,dz:number,dy:number,off:number,c:RGB)=>m.face([flat(side,z-dz,y-dy,off),flat(side,z+dz,y-dy,off),flat(side,z+dz,y+dy,off),flat(side,z-dz,y+dy,off)],c,[0,.4,z]);
 /** a door's shut line */
 const seam=(...zs:number[])=>both(side=>{for(const z of zs){const w=.008,a=S.foot(z)+.03,b=s.waist,c=s.belt-.01;m.face([flat(side,z-w,a,.004),flat(side,z+w,a,.004),flat(side,z+w,b,.004),flat(side,z-w,b,.004)],deep,[0,.4,z]);m.face([flat(side,z-w,b,.004),flat(side,z+w,b,.004),flat(side,z+w,c,.004),flat(side,z-w,c,.004)],deep,[0,.4,z]);}});
 const handles=(c:RGB,...zs:number[])=>both(side=>zs.forEach(z=>quad(side,z,s.belt-.085,.075,.016,.014,c)));
 const mirrors=(z:number,c:RGB,big=0)=>both(side=>{const x=side*(W*.93+.055+big*.02),y=s.belt+.045,w=.13+big*.03,h=.1+big*.05;m.box(x,y,z,w,.05,h,c,{w1:w-.01,d1:.045,faces:side>0?'tuflb':'tufrb'});m.face([[x-w*.4,y+.016,z-.028],[x+w*.4,y+.016,z-.028],[x+w*.4,y+h-.016,z-.028],[x-w*.4,y+h-.016,z-.028]],glass,[x,y,z+1]);});
 /** a patch on the nose (dir 1) or the tail (-1), bent round the corner */
 const patch=(xs:readonly number[],a:number,b:number,dir:number,c:RGB,off=.008,kind=0)=>m.with([0,0,0,kind],()=>{const l=corner(dir,a,b);m.skin(xs.map(x=>{const z=end(x,l)+dir*off;return [[x,a,z],[x,b,z]] as V3[];}),()=>c,[0,.6,0]);});
 const bars=(x:number,a:number,b:number,dir:number,c:RGB,off?:number)=>patch(fine?[-x,-x*.5,x*.5,x]:[-x,x],a,b,dir,c,off);
 /** a pair of lamp glasses between two distances from the middle; `turn` is the indicator of its own side */
 const lens=(x0:number,x1:number,a:number,b:number,dir:number,c:RGB,kind:number|'turn',off=.014)=>{const bends=corner(dir,a,b).map(q=>q[0]).filter(x=>x>x0+.012&&x<x1-.012),q=bends[0],xs=level||!bends.length?[x0,...bends,x1]:q-x0>x1-q?[x0,q]:[q,x1];/* round a corner with it; from afar only the larger part */both(side=>patch(xs.map(x=>x*side),a,b,dir,c,off,kind==='turn'?side>0?PART.left:PART.right:kind));};
 /** a pair of round headlamps in their rims */
 const lamps=(x:number,y:number,q:number,rim:RGB)=>both(side=>{const X=x*side,z=end(x,corner(1,y-q,y+q)),n=fine?12:level?9:6,p=(a:number,h:number,t:number):V3=>[X+Math.cos(t)*a,y+Math.sin(t)*a,z+h],I:V3=[X,y,z-1],glow=[0,0,0,PART.head];
  if(!level){m.with(glow,()=>m.face(Array.from({length:n},(_,i)=>p(q,.012,i/n*Math.PI*2)),head,I));return;}
  if(fine||!tall)m.lathe(fine?[[q*1.24,-.12],[q*1.24,.012],[q,.022]]:[[q*1.2,-.12],[q*1.2,.014]],n,p,[rim,rim],I);/* (a jeep's nose is flat: parked, it does without the rim's edge) */m.with(glow,()=>m.lathe([[fine?q:q*1.2,.016],[0,.034]],n,p,[head],I));});
 const plate=(y:number,dir:number,off:number)=>{if(!level)return;const z=(dir>0?s.nose:s.tail)+dir*off,I:V3=[0,y,z-dir],q=(x:number,w:number,a:number,b:number,c:RGB,d:number)=>m.face([[x-w,a,z+dir*d],[x+w,a,z+dir*d],[x+w,b,z+dir*d],[x-w,b,z+dir*d]],c,I);q(0,.19,y,y+.1,white,0);if(fine)for(const [x,w] of [[-.1,.035],[.015,.025],[.11,.022]])q(x,w,y+.032,y+.068,ink,.004);};
 /** the football badge: a white disc, a dark pentagon, its five seams and the tips of the next panels; `a`, `b`: the disc's axes */
 const badge=(o:V3,a:V3,b:V3,q:number,inside:V3,rim?:RGB)=>{const l=Math.hypot(o[0]-inside[0],o[1]-inside[1],o[2]-inside[2]),p=(t:number,k:number,h=.004/l):V3=>{const u=Math.sin(t)*q*k,v=Math.cos(t)*q*k;return [0,1,2].map(i=>o[i]+a[i]*u+b[i]*v+(o[i]-inside[i])*h) as unknown as V3;},A=Math.PI*2/5;
  if(rim)m.face(Array.from({length:15},(_,i)=>p(i/15*Math.PI*2,1.22,-.003/l)),rim,inside);/* a white ball on a pale wall needs an edge */m.face(Array.from({length:15},(_,i)=>p(i/15*Math.PI*2,1,0)),white,inside);m.face(Array.from({length:5},(_,i)=>p(i*A,.42)),ink,inside);
  for(let i=0;i<5;i++){m.face([p(i*A-.07,.42),p(i*A+.07,.42),p(i*A+.03,.8),p(i*A-.03,.8)],ink,inside);m.face([p(i*A,.76),p(i*A+.3,.97),p(i*A-.3,.97)],ink,inside);}};
 /** a bumper wrapped round an end; it runs into the wings before the wheel arch */
 const bumpers=(a:number,b:number,out:number,outT=out)=>{for(const dir of [1,-1]){const z0=dir>0?s.nose:s.tail,q=dir>0?s.round:s.roundT,reach=Math.min(.5,Math.abs(z0)-axle-s.arch*1.03-.015),h=dir>0?out:outT;
  const path=(fine?[[reach,.05,.1],[reach*.72,.25,1],[Math.min(q*.36,reach*.5),.65,1],[Math.min(q*.12,reach*.2),1.1,1],[0,1.45,1]]:[[reach,.05,.1],[Math.min(q*.26,reach*.5),.75,1],[0,1.45,1]]).map(([e,t,k])=>[S.width(z0-dir*e),z0-dir*e,Math.cos(t)*k,Math.sin(t)*k]);
  const row=(d:number,y:number):V3[]=>{const l=path.map(([x,z,nx,nz]):V3=>[x+nx*d,y,z+dir*nz*d]);return [...l,...l.slice().reverse().map(([x,yy,z]):V3=>[-x,yy,z])];};
  m.skin(fine?[row(-.02,a),row(h,a+.025),row(h,b-.03),row(-.02,b)]:level?[row(h,a),row(h,b),row(-.02,b+.01)]:[row(h,a),row(h,b)],(k,c)=>reach<.1&&k!==1&&(c===0||c===path.length*2-2)?null:bumper,[0,(a+b)/2,z0-dir*.6],{group:k=>k});}};
 /** seen from the air: the shut lines of the bonnet (and a boot), the vent under the screen */
 const topLines=(boot=false)=>{const lift=.052+(jeep?.02:.026),line=(xa:number,za:number,xb:number,zb:number)=>both(side=>m.skin([0,.5,1].map(t=>{const z=mix(za,zb,t),x=mix(xa,xb,t),y=S.belt(z)+lift;return [[side*(x-.011),y,z],[side*(x+.011),y,z]] as V3[];}),()=>deep,[0,0,0]));
  line(W*.72,S.cowl+.05,W*.6,s.nose-s.lip*.9);if(boot)line(W*.7,S.boot-.1,W*.72,s.tail+s.lipT*.9);const y=S.belt(S.cowl+.06)+.082;m.face([[-W*.56,y,S.cowl+.03],[W*.56,y,S.cowl+.03],[W*.52,y,S.cowl+.1],[-W*.52,y,S.cowl+.1]],trim,[0,0,0]);};
 const sills=()=>strip(axle-s.arch-.03,-axle+s.arch+.03,z=>S.foot(z)-.004,z=>S.foot(z)+.05,trim),between=(a:number,b:number,c:RGB,off?:number)=>strip(axle-s.arch-.02,-axle+s.arch+.02,()=>a,()=>b,c,off),beltLine=(z0:number,z1:number,c:RGB)=>strip(z0,z1,z=>S.belt(z)-.034,z=>S.belt(z)-.012,c,.009);

 // ---- the wheels: a rounded tyre, a rim with five openings (they make the spin readable) and a cap; they turn and steer about the centre kept in aPart
 both(side=>{for(const z of [axle,-axle]){const hw=tall?.125:.105,x=side*(W-.02-hw),n=fine?14:level?10:8,p=(a:number,h:number,t:number):V3=>[x+side*h,hub+Math.cos(t)*a,z+Math.sin(t)*a],I:V3=[x-side*.3,hub,z];
  const rim=tall?shade(chrome,.9):hatch||van?cream:taxi?ink:chrome,cap=tall?body:taxi||hatch||van?chrome:shade(chrome,.94),wall=wagon||taxi?cream:tyre,disc=(q:number,h:number,c:RGB,k=n,from=I)=>m.face(Array.from({length:k},(_,j)=>p(q,h,(k<n?j+.5:j)/k*Math.PI*2)),c,from);
  m.with([x,hub,z,z>0?PART.frontWheel:PART.rearWheel],()=>{
   if(tall||!level)disc(r*(level?1.082:1.15),fine?-hw*.7:-hw,tyre,level?8:4,[x+side,hub,z]);/* its inner side: seen under the high bodies, and in every shadow */
   if(!fine){m.lathe([[r,-hw],[r,hw]],n,p,[tyre],I);disc(r,hw,tyre);disc(r*.62,hw+.01,rim,level?n:6);if(level)disc(r*.26,hw+.022,cap,6);return;}
   m.lathe([[r,-hw*.7],[r,hw*.55],[r*.88,hw],[r*.66,hw],[r*.58,hw*.7],[r*.26,hw*.8],[0,hw*1.14]],n,p,[tyre,tyre,wall,shade(rim,.8),rim,cap],I,[0,0,1,2,3,4]);
   for(let j=0;j<5;j++){const a=j/5*Math.PI*2,w=tall?.36:.22;m.face([p(r*.34,hw*.82,a-w*.8),p(r*.34,hw*.82,a+w*.8),p(r*.54,hw*.82,a+w),p(r*.54,hw*.82,a-w)],well,I);}});}});

 // ---- and what makes one style itself
 if(level){screen(1,.07,.95);screen(-1,van||wagon?.12:.1,.92);}
 if(fine)topLines(style==='sedan'||taxi);
 switch(style){
 case 'hatch':
  panes([[.42,-.36],[-.44,-1.18]]);
  if(fine){seam(.52,-.42);handles(chrome,-.28);sills();mirrors(.4,cream);between(.44,.5,cream);bars(.33,.49,.507,1,chrome,.014);patch([-.16,.16],.6,.63,-1,chrome,.02);
   if(second)both(side=>{const x=side*.2;m.skin([S.cowl+.12,mix(S.cowl,s.nose,.55),s.nose-.13].map(z=>[[x-.075,S.belt(z)+.082,z],[x+.075,S.belt(z)+.082,z]] as V3[]),()=>cream,[0,0,0]);});}
  bars(.36,.44,.56,1,trim);
  lamps(.55,.52,.1,chrome);lens(.42,.6,.3,.35,1,amber,'turn',.058);lens(.52,.72,.56,.72,-1,tail,PART.brake);lens(.52,.72,.48,.55,-1,amber,'turn');
  bumpers(.245,.405,.05);plate(.275,1,.056);plate(.52,-1,.012);break;
 case 'sedan':case 'taxi':
  panes(taxi?[[.32,-.38],[-.46,-.98]]:[[.3,-.36],[-.44,-.92]]);
  if(fine){seam(.56,-.41);both(side=>quad(side,-1.12,(s.waist+s.belt)/2,.008,(s.belt-s.waist)/2-.01,.004,deep));handles(chrome,-.27,-1);sills();mirrors(.36,taxi?ink:body);if(!taxi)beltLine(1.75,-1.8,chrome);
   for(const y of taxi?[.505]:[.475,.525])bars(taxi?.32:.4,y,y+.018,1,chrome,.014);if(taxi)patch([-.12,.12],.66,.69,-1,chrome,.018);else{patch([-.77,-.65,-.5,.5,.65,.77],.5,.67,-1,chrome,.007);patch([-.12,.12],.7,.725,-1,chrome,.018);}}
  bars(taxi?.34:.42,.44,.58,1,trim);
  if(taxi){lamps(.54,.53,.115,chrome);lens(.42,.6,.3,.35,1,amber,'turn',.058);lens(.5,.74,.5,.68,-1,tail,PART.brake);lens(.38,.49,.5,.68,-1,amber,'turn');}
  else{lens(.46,.74,.45,.59,1,trim,0,.009);lens(.48,.64,.468,.572,1,head,PART.head,.02);lens(.655,.72,.468,.572,1,amber,'turn',.02);both(side=>patch((fine?[.5,.65,.75]:[.5,.75]).map(x=>x*side),.52,.65,-1,tail,.014,PART.brake));lens(.34,.47,.52,.65,-1,amber,'turn');}
  bumpers(.245,.405,.05);plate(.275,1,.056);plate(.52,-1,.012);
  if(taxi){// the checked band, and the roof sign: lit at night like a lamp
   if(!fine)between(.58,.65,ink);else{between(.55,.67,white,.005);const a=axle-s.arch-.02,b=-a;both(side=>{for(let i=0;i<12;i++){const z0=mix(a,b,i/12),z1=mix(a,b,(i+1)/12);quad(side,(z0+z1)/2,i%2?.58:.64,(z0-z1)/2,.03,.009,ink);}});}
   const z=(C.f1+C.r1)/2+.08,y=C.crown-.012;m.box(0,y,z,.56,.2,.04,ink,{faces:level?'fblr':'fb'});m.with([0,0,0,PART.head],()=>m.box(0,y+.04,z,.52,.17,.14,cream,{w1:.44,d1:.12}));
   if(fine)for(const dir of [1,-1])for(let i=0;i<4;i++){const x=-.165+i*.11,h=.06+(i%2)*.05,d=z+dir*(.091-.014*(i%2));m.face([[x-.05,y+h,d],[x+.05,y+h,d],[x+.05,y+h+.05,d-dir*.009],[x-.05,y+h+.05,d-dir*.009]],ink,[x,y+h,z-dir]);}}
  break;
 case 'wagon':
  panes([[.32,-.36],[-.44,-1.08],[-1.16,-1.68]]);
  if(fine){seam(.56,-.4);both(side=>quad(side,-1.12,(s.waist+s.belt)/2,.008,(s.belt-s.waist)/2-.01,.004,deep));handles(chrome,-.26,-.98);sills();mirrors(.36,body);
   if(woody){between(.36,.4,plank,.007);strip(S.cowl-.03,-1.9,()=>.79,()=>.845,plank,.007);}else beltLine(1.75,-1.9,chrome);
   for(const y of [.475,.525])bars(.38,y,y+.018,1,chrome,.014);patch([-.12,.12],.72,.75,-1,chrome,.02);
   // roof rails with a surfboard, or with the team's kit bags
   const y=C.crown,x=X(1)-.12;both(side=>m.box(side*x,y-.02,-.78,.035,1.5,.075,trim));for(const z of [-.25,-1.3])m.box(0,y+.04,z,x*2,.045,.03,trim,{faces:'tfb'});
   if(woody){const half=[[0,.62],[.16,.3],[.215,-.2],[.225,-.85],[.17,-1.55],[.07,-1.8],[0,-1.82]],a=y+.075;
    m.skin(half.map(([w,z])=>{const h=a+(z>.1?(z-.1)*.16:0);return [[w,h,z],[w,h+.05,z],[0,h+.068,z],[-w,h+.05,z],[-w,h,z]] as V3[];}),(q,k)=>q===2||q===1&&k===1?rgb('#ef6f5b'):white,[0,a-.3,-.7]);}
   else for(const [z,l,c] of [[-.35,.62,RED],[-1.08,.56,'#2f6f9a']] as const){m.box(0,y+.07,z,.74,l,.2,rgb(c),{w1:.62,d1:l-.12});m.box(0,y+.071,z,.1,l+.012,.202,cream,{w1:.1,d1:l-.105,faces:'tfb'});}}
  else m.box(0,C.crown+.05,-.6,.42,woody?2.2:1.3,woody?.06:.2,woody?white:rgb(RED));
  bars(.4,.44,.58,1,trim);
  lens(.46,.74,.45,.59,1,trim,0,.009);lens(.48,.64,.468,.572,1,head,PART.head,.02);lens(.655,.72,.468,.572,1,amber,'turn',.02);lens(.6,.76,.56,.78,-1,tail,PART.brake);lens(.6,.76,.47,.55,-1,amber,'turn');
  bumpers(.245,.405,.05);plate(.275,1,.056);plate(.52,-1,.012);break;
 case 'van':// the club's kit van, or the team's minibus
  panes(second?[[1,.3],[.2,-.72],[-.82,-1.7]]:[[1,.28]],.1,.9);
  if(fine){seam(1.1,.22);handles(chrome,.36,...(second?[]:[.02]));sills();mirrors(1.12,trim);strip(s.nose-s.round,-1.9,z=>S.belt(z)-.03,z=>S.belt(z)+.012,white,.007);
   if(!second)both(side=>{const at0=(z:number,v:number,off:number):V3=>{const p=on(side,0,v,off);return [p[0],p[1],z];},a=at0(0,.1,0),b=at0(0,.9,0),l=Math.hypot(b[0]-a[0],b[1]-a[1]),o=at0(-.86,.5,.008);badge(o,[0,0,1],[(b[0]-a[0])/l,(b[1]-a[1])/l,0],.29,[0,o[1],o[2]],shade(body,.8));
    for(const [z0,z1] of [[-.42,.12],[-1.72,-1.3]])for(const v of [.43,.57])m.face([at0(z0,v-.018,.007),at0(z1,v-.018,.007),at0(z1,v+.018,.007),at0(z0,v+.018,.007)],body,[0,Y(v),z0]);});
   patch([-.35,.35],.62,.635,1,deep,.006);patch([-.006,.006],.42,.98,-1,deep,.006);patch([-.14,-.04],.72,.75,-1,chrome,.02);m.box(0,C.crown-.015,-.75,.5,.5,.06,white,{w1:.42,d1:.42});}
  bars(.46,.4,.47,1,trim);if(fine)badge([0,.6,s.nose+.012],[1,0,0],[0,1,0],.1,[0,.6,s.nose-2]);// where a make's emblem would sit
  lamps(.6,.585,.12,white);lens(.42,.68,.4,.45,1,amber,'turn');lens(.66,.8,.62,.86,-1,tail,PART.brake);lens(.66,.8,.52,.61,-1,amber,'turn');
  bumpers(.24,.385,.05);plate(.265,1,.056);plate(.44,-1,.012);break;
 case 'jeep':
  panes([[.34,-.42],[-.52,-1.36]],.12,.88);
  if(fine){seam(.5,-.48);handles(trim,-.36);mirrors(.44,trim);
   both(side=>{for(const a of [axle,-axle]){const low=(y:number)=>Math.asin((y-hub)/s.arch),t0=low(a>0?.57:s.sill-.02),t1=Math.PI-low(a>0?s.sill-.02:.57);m.skin(Array.from({length:8},(_,q)=>{const t=mix(t0,t1,q/7),p=(R:number,off:number):V3=>{const z=a+Math.cos(t)*R;return [side*(S.width(z)+off),hub+Math.sin(t)*R,z];};return [p(s.arch-.01,-.04),p(s.arch-.005,.075),p(s.arch+.055,.07),p(s.arch+.075,0)];}),()=>trim,()=>[0,hub,a],{group:(_,k)=>k});}});
   for(const y of [.745,.805,.865])bars(.35,y,y+.028,1,body,.014);for(const x of [-.5,.5])m.box(x,C.crown-.05,-.62,.05,1.7,.09,trim);for(const z of [0,-1.2])m.box(0,C.crown+.01,z,1,.05,.03,trim,{faces:'tfb'});}
  bars(.38,.7,.93,1,trim);
  lamps(.56,.81,.115,chrome);lens(.46,.66,.63,.675,1,amber,'turn');lens(.62,.78,.72,.92,-1,tail,PART.brake);lens(.62,.78,.62,.71,-1,amber,'turn');
  bumpers(.42,.58,.09,.06);plate(.45,1,.096);plate(.45,-1,.066);
  {// the spare on the tailgate, a football on its cover
   const n=fine?13:level?8:7,y=.98,R=.34,p=(a:number,h:number,t:number):V3=>[Math.sin(t)*a,y+Math.cos(t)*a,s.tail-h],I:V3=[0,y,s.tail+.3];m.lathe(fine?[[R,-.12],[R,.13],[R*.93,.17],[R*.8,.18]]:[[R,0],[R,.17]],n,p,[tyre,tyre,tyre],I,[0,0,0]);if(fine)badge([0,y,s.tail-.182],[1,0,0],[0,1,0],R*.82,[0,y,s.tail+2]);else for(const [k,a,h,c] of [[n,R,.17,tyre],[n,R*.82,.18,white],[5,R*.36,.186,ink]] as const)m.face(Array.from({length:k},(_,i)=>p(a,h,i*Math.PI*2/k)),c,I);}
  break;
 case 'pickup':{// the match-day pickup: a cab for two, and a lined bed with the big ball in its padded ring, the cooler the rider sits on and two corner flags
  const {front,back,point,ball}=PICKUP_BED,floor=(o.bedY??.92)+.06,rail=s.belt+.052,liner=rgb(LINER),inner=(z:number)=>S.width(z)*.885,x0=inner(front),x1=inner(back);
  m.face([[-.86,floor,back],[.86,floor,back],[.86,floor,front],[-.86,floor,front]],shade(liner,1.25),[0,floor-1,-1]);
  both(side=>m.face([[side*x0,rail,front],[side*x1,rail,back],[side*x1,floor,back],[side*x0,floor,front]],liner,[side*3,floor,-1]));for(const [z,far] of [[back,-4],[front,2]])m.face([[-.86,rail,z],[.86,rail,z],[.86,floor,z],[-.86,floor,z]],liner,[0,floor,far]);
  {const f=C.r0+.02;m.skin([back,...few.filter(z=>z<back-.01)].map(z=>{const a=at(z,4,1);return [a,[-a[0],a[1],a[2]]] as V3[];}),()=>body,[0,0,back]);/* along the sides' own edge */m.face([[-inner(f),rail,f],[inner(f),rail,f],[x0,rail,front],[-x0,rail,front]],body,[0,0,f]);}
  if(fine)for(let i=0;i<5;i++){const x=-.6+i*.3;m.face([[x-.035,floor+.006,back+.06],[x+.035,floor+.006,back+.06],[x+.035,floor+.006,front-.06],[x-.035,floor+.006,front-.06]],liner,[0,0,-1]);}
  // the ring and the truck's own ball. While the hunt's ball is still to be found it sits over this one, a little larger, and turns (coinHunt.moveTruck)
  {const {y,z,r:R}=ball,n=fine?16:8,h=y-floor-.1,q=Math.sqrt(Math.max(0,R*R-h*h)),p=(a:number,d:number,t:number):V3=>[Math.sin(t)*a,d,z+Math.cos(t)*a];m.lathe(fine?[[q+.2,floor],[q+.19,floor+.09],[q+.12,floor+.14],[q+.02,floor+.1]]:[[q+.19,floor],[q+.06,floor+.13]],n,p,[white,white,white],[0,floor-.4,z],[0,0,0]);addFootball(m,0,y,z,R,false);}
  if(o.coolerSeat){const z=point.z-.3,h=point.y+.31-floor;const lid=level?.07:0;m.box(0,floor,z,.64,.42,h-lid,rgb(RED),{w1:.66,d1:.44,faces:'fblr'});if(level)m.box(0,floor+h-lid,z,.7,.48,lid,white,{w1:.66,d1:.44});else m.face([[-.33,floor+h,z-.22],[.33,floor+h,z-.22],[.33,floor+h,z+.22],[-.33,floor+h,z+.22]],white,[0,floor,z]);if(fine)m.face([[-.3,floor+.12,z+.217],[.3,floor+.12,z+.217],[.3,floor+.18,z+.219],[-.3,floor+.18,z+.219]],white,[0,floor,z]);}
  both(side=>{const x=side*(x1+.035),z=back+.09,y=rail-.02,h=.86,c=rgb(second?'#d9483c':'#ffc83d'),flag:V3[]=[[x,y+h,z],[x,y+h-.24,z],[x,y+h-.12,z-.28]];if(level)m.box(x,y,z,.032,.032,h,white,{faces:'fblr'});else for(const k of [1,-1])m.face([[x-.02,y,z-.02],[x+.02,y,z+.02],[x+.02,y+h,z+.02],[x-.02,y+h,z-.02]],white,[x-k,y,z+k]);m.face(flag,c,[x-1,y,z]);m.face(flag,c,[x+1,y,z]);});
  panes([[.62,-.04]],.1,.9);
  if(fine){seam(.82,-.16);handles(chrome,-.03);mirrors(.68,trim,1);both(side=>badge(flat(side,.32,.78,.012),[0,0,1],[0,1,0],.2,[0,.78,.32]));strip(axle-s.arch-.02,.56,()=>.72,()=>.84,cream,.007);strip(.08,-axle+s.arch+.02,()=>.72,()=>.84,cream,.007);sills();
   bars(.6,.735,.765,1,second?chrome:body,.016);patch([-.16,.16],1.035,1.065,-1,trim,.012);badge([0,.84,s.tail-.012],[1,0,0],[0,1,0],.17,[0,.84,0]);lens(.62,.9,.63,.85,1,chrome,0,.012);}
  bars(.62,.62,.86,1,trim);
  lens(.64,.8,.65,.83,1,head,PART.head,.022);lens(.815,.89,.65,.83,1,amber,'turn',.022);lens(.72,.9,.76,1.04,-1,tail,PART.brake);if(level)lens(.72,.9,.66,.75,-1,amber,'turn');
  bumpers(.41,.575,.07,.05);plate(.44,1,.076);plate(.44,-1,.056);
  // the roof: four lamps, or a pair of rails
  if(!second){const z=.34,y=C.crown;if(!fine)m.box(0,y-.03,z,.92,.18,.14,trim);else{both(side=>m.box(side*.5,y-.07,z,.05,.1,.1,trim,{faces:'fblr'}));m.box(0,y+.005,z,1.06,.07,.035,trim);for(let i=0;i<4;i++){const x=-.36+i*.24,q=.052,at=(a:number,d:number,t:number):V3=>[x+Math.sin(t)*a*1.6,y+.085+Math.cos(t)*a,z+d];m.lathe([[q*.6,-.1],[q*1.12,-.03],[q*1.12,.055],[q,.055]],8,at,[trim,trim,trim],[x,y+.085,z-.02],[0,1,2]);m.with([0,0,0,PART.head],()=>m.face(Array.from({length:8},(_,k)=>at(q,.056,k/8*Math.PI*2)),cream,[x,y,z-1]));}}}
  else if(fine)both(side=>m.box(side*.6,C.crown-.05,.17,.045,.62,.09,chrome));}
 }
}
/** A vehicle as one geometry. On the street: the near body and the light one in the same buffers, `userData.near` and `.far` = their [start, count] in the
 *  index (the draw range starts on the near one). `parked`: one light body, no ranges. */
export function buildVehicleGeometry(style:VehicleStyle,paint:string,o:VehicleOptions={}){
 const m=createMesher();if(o.parked){build(m,style,paint,o,1);return m.done(false);}
 build(m,style,paint,o,2);const near=m.count;build(m,style,paint,o,0);const g=m.done();g.userData.near=[0,near];g.userData.far=[near,g.index!.count-near];g.setDrawRange(0,near);return g;
}
