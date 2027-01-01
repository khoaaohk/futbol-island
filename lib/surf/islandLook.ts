/**
 * SURF-ISLE (Dec 23 2026, on; `?surf_sea=0` = off): how The Point and the waves behind it look from the island. Three draws in all: the deck with
 * everything on it (one mesh), the football on its rope, and one see-through sheet that holds the foam round the deck and the far rows of
 * waves (moved in the vertex shader). No picture files. Comic style like the castle beaches: flat colours per part, the island's light.
 */
import * as T from 'three';
import {POINT} from './islandArea';
import {comicKeepTargetAlpha} from '../graphics/comicLook';
import {WATER_UNIFORMS,SWIM_CLEAR_UNIFORMS} from '../graphics/waterSurface';
import {LAMP_LIGHT,STRINGS,onString} from './islandLamps';
import {SWAY_GLSL,type Sway} from './islandSway';
import {BOARD_ROLLER,BOARD_SPOT,DECK_SPOTS} from './deckSpots';

/** Deck metres: x east, z south, y above the deck floor; the middle of the deck is 0, 0. */
const HX=POINT.w/2,HZ=POINT.d/2;
/** The gate to the water in the middle of the north side: walk up to it to surf. */
export const SPOTS={gate:{x:1,z:-HZ+1.5},ball:{x:-6.2,z:2.6},/** in the water: where the ride begins */start:{x:2,z:-16}} as const;
/** What stops feet, deck metres. */
export const SOLID:readonly {x:number;z:number;w:number;d:number;r?:number}[]=[
 {x:-1.6,z:-HZ+.45,w:.4,d:.4,r:.2},{x:3.6,z:-HZ+.45,w:.4,d:.4,r:.2},{x:6.7,z:-HZ+.6,w:5.2,d:.7},{x:-6.4,z:-HZ+2.7,w:3,d:.7},
 {x:-8.4,z:-HZ+.6,w:.3,d:.3,r:.15},{x:-4.4,z:-HZ+.6,w:.3,d:.3,r:.15},{x:SPOTS.ball.x-1.1,z:SPOTS.ball.z,w:.36,d:.36,r:.18},{x:HX-.7,z:HZ-.9,w:.3,d:.3,r:.15},/* the free balance board (BOARD_SPOT) */{x:-.9,z:4.7,w:1,d:.5,r:.25}];

type Rot={x?:number;y?:number;z?:number};
/** Collects parts into one mesh. */
export class Parts{
 private P:number[]=[];private N:number[]=[];private C:number[]=[];private W:number[]=[];private c=new T.Color();private m=new T.Matrix4();private e=new T.Euler();private v=new T.Vector3();private n=new T.Matrix3();
 add(g:T.BufferGeometry,x:number,y:number,z:number,colour:string|((i:number,p:T.Vector3)=>string),r:Rot={},/** what the wind does to a corner, aWave: 0 nothing, up to 3 = flag, m from its pole, under 0 = a string of bulbs, 6 = nothing, but it is the gate's sign (`uGate`), 10 to 11 = the shade's front */wave?:(p:T.Vector3)=>number){const q=g.index?g.toNonIndexed():g,p=q.getAttribute('position'),nr=q.getAttribute('normal');
  this.m.makeRotationFromEuler(this.e.set(r.x??0,r.y??0,r.z??0)).setPosition(x,y,z);this.n.setFromMatrix4(this.m);
  for(let i=0;i<p.count;i++){if(i%3===0)this.c.set(typeof colour==='string'?colour:colour(i/3,this.v.fromBufferAttribute(p,i)));this.v.fromBufferAttribute(p,i);this.W.push(wave?wave(this.v):0);this.v.applyMatrix4(this.m);this.P.push(this.v.x,this.v.y,this.v.z);this.v.fromBufferAttribute(nr,i).applyMatrix3(this.n).normalize();this.N.push(this.v.x,this.v.y,this.v.z);this.C.push(this.c.r,this.c.g,this.c.b);}
  if(q!==g)q.dispose();g.dispose();return this;}
 box(x:number,y:number,z:number,w:number,h:number,d:number,colour:string,r?:Rot,wave?:(p:T.Vector3)=>number){return this.add(new T.BoxGeometry(w,h,d),x,y,z,colour,r,wave);}
 rod(x:number,y:number,z:number,r:number,h:number,colour:string,rot?:Rot,r2=r,n=8){return this.add(new T.CylinderGeometry(r2,r,h,n),x,y,z,colour,rot);}
 done(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.P,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.N,3));g.setAttribute('color',new T.Float32BufferAttribute(this.C,3));g.setAttribute('aWave',new T.Float32BufferAttribute(this.W,1));g.computeBoundingSphere();return g;}
}
/** A surfboard lying flat, nose to -z: an outline `L` long, `k` = its width at a share of the length. */
export function boardShape(L:number,W:number,thick=.09,n=12){const P:number[]=[],half=(u:number)=>W/2*Math.pow(Math.sin(Math.PI*Math.min(1,u*.93+.035)),.62)*(u<.5?1:.94),at=(i:number):[number,number]=>[half(i/n),(.5-i/n)*-L];
 const tri=(...a:[number,number,number][])=>{for(const p of a)P.push(...p);},rise=(z:number)=>.16*Math.pow(Math.max(0,-z/L*2-.35),2);
 for(let i=0;i<n;i++){const [a,z0]=at(i),[b,z1]=at(i+1),r0=rise(z0),r1=rise(z1),t=thick/2;for(const s of [1,-1]){const A:[number,number,number]=[s*a,r0,z0],B:[number,number,number]=[s*b,r1,z1],T0:[number,number,number]=[0,r0+t,z0],T1:[number,number,number]=[0,r1+t,z1],U0:[number,number,number]=[0,r0-t,z0],U1:[number,number,number]=[0,r1-t,z1];
   if(s>0){tri(T0,T1,A);tri(A,T1,B);tri(U0,A,U1);tri(A,B,U1);}else{tri(T0,A,T1);tri(A,B,T1);tri(U0,U1,A);tri(A,U1,B);}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.computeVertexNormals();return g;}
/** Letters of blocks, 4 x 5, read from the south. */
function word(p:Parts,text:string,x:number,y:number,z:number,b:number,colour:string,wave?:()=>number){const rows:Record<string,string[]>={S:['1111','1000','1111','0001','1111'],U:['1001','1001','1001','1001','1111'],R:['1111','1001','1111','1010','1001'],F:['1111','1000','1110','1000','1000']};
 let at=x-(text.length*5-1)*b/2;for(const ch of text){rows[ch].forEach((row,j)=>{let i=0;while(i<4){if(row[i]!=='1'){i++;continue;}let e=i;while(e<4&&row[e]==='1')e++;p.box(at+(i+e)/2*b,y-(j+.5)*b,z,(e-i)*b,b,.1,colour,undefined,wave);i=e;}});at+=5*b;}}
const football=(r:number)=>{const ico=new T.IcosahedronGeometry(1,0).getAttribute('position'),tips:T.Vector3[]=[];for(let i=0;i<ico.count;i++){const v=new T.Vector3().fromBufferAttribute(ico,i).normalize();if(!tips.some(t=>t.distanceTo(v)<.1))tips.push(v);}
 const g=new T.IcosahedronGeometry(r,3),p=g.getAttribute('position'),c=new T.Vector3(),v=new T.Vector3(),dark:boolean[]=[];for(let i=0;i<p.count;i+=3){c.set(0,0,0);for(let k=0;k<3;k++)c.add(v.fromBufferAttribute(p,i+k));c.normalize();dark.push(tips.some(t=>t.dot(c)>.94));}return{g,dark};};

const WOOD=['#e2b27a','#dba76c','#e8bd88','#d9a469'],INK='#294f43',CREAM='#fff2cd',SEA='#2f9fc4',CORAL='#ee7b52',GOLD='#f0c04e',GREEN='#5fa777';
/** Deck, gate, boards, shade, bench, posts, flag, steps: one mesh in the deck's own metres, its floor at y 0. */
export function pointGeometry(){const p=new Parts();
 // the float: a cream hull with a coral band, barrels under it, planks across
 p.box(0,-.62,0,POINT.w-.5,.9,POINT.d-.5,CREAM);p.box(0,-.34,0,POINT.w-.1,.22,POINT.d-.1,CORAL);
 // planks: one dark bed that shows as the joints, on it short boards (their tops only: two triangles each), the ends staggered, so it reads as boards along them and across them
 p.box(0,-.1,0,POINT.w,.18,POINT.d,'#a9744a');
 {const N=34,W=POINT.w/N;for(let i=0;i<N;i++){const cut=[-HZ,-HZ+1.6+(i*5%7)*.62,-HZ+6.2+(i*3%7)*.55,-HZ+10.4+(i*4%5)*.5,HZ];for(let k=0;k<4;k++){const a=cut[k]+.018,b=cut[k+1]-.018;p.add(new T.PlaneGeometry(W-.045,b-a),-HX+(i+.5)*W,.0,(a+b)/2,WOOD[(i*7+k*5+(i>>2))%4],{x:-Math.PI/2});}}}
 p.box(0,.02,-HZ+.12,POINT.w,.12,.2,CREAM);for(const s of [-1,1])p.box(s*(HX-.1),.02,0,.2,.12,POINT.d,CREAM);p.box(-3,.02,HZ-.12,14,.12,.2,CREAM);
 for(let i=0;i<7;i++)for(const s of [-1,1])p.add(new T.TorusGeometry(.3,.13,6,12),-8.4+i*2.8,-.5,s*(HZ-.02),INK);
 // steps into the water, south, west and east (owner, Dec 24 2026)
 for(let i=0;i<13;i++){const y=-.2-i*.16,o=.175+i*.25;p.box(6,y,HZ+o,3,.08,.27,WOOD[i%4]);p.box(-HX-o,y,2,.27,.08,2.4,WOOD[(i+2)%4]);p.box(HX+o,y,1,.27,.08,2.4,WOOD[(i+1)%4]);}
 // the two beams the treads lie on, at both ends of them
 for(const s of [-1,1]){const L=3.86,t=Math.atan2(.64,1),o=1.68,y=-1.2;p.box(6+s*1.42,y,HZ+o,.1,.2,L,CREAM,{x:t});p.box(-HX-o,y,2+s*1.12,L,.2,.1,CREAM,{z:t});p.box(HX+o,y,1+s*1.12,L,.2,.1,CREAM,{z:-t});}
 // hand rails: a foot plate and a post on the deck, one bar that goes down with the steps, a post in the water; the same at all stairs
 const rail=(x:number,z:number,dx:number,dz:number)=>{p.box(x,.05,z,.3,.06,.3,CORAL);p.rod(x,.5,z,.06,1,CREAM);p.add(new T.SphereGeometry(.1,8,6),x,1.03,z,GOLD);const ex=x+dx*2.45,ez=z+dz*2.45;p.rod(ex,-1.3,ez,.055,1.7,CREAM);p.add(new T.SphereGeometry(.08,8,6),ex,-.42,ez,GOLD);
  const L=Math.hypot(2.2,1.408),t=Math.atan2(.64,1),flat=(y:number,w:number,c:string)=>{p.box(x+dx*.125,y,z+dz*.125,dx?.27:w,w,dz?.27:w,c);p.box(x+dx*1.35,y-.704,z+dz*1.35,dx?L:w,w,dz?L:w,c,dz?{x:t}:{z:dx<0?t:-t});};flat(.95,.09,CORAL);flat(.55,.06,CREAM);};
 for(const s of [-1,1]){rail(6+s*1.6,HZ-.25,0,1);rail(-HX+.25,2+s*1.35,-1,0);rail(HX-.25,1+s*1.35,1,0);}
 // things left on the deck, all flat or at its very edge, so nobody walks into them: a striped towel with a book on tactics, a coil of rope, a life ring on the hull, a cool box and a wax tin under the bench
 for(let i=0;i<7;i++)p.add(new T.PlaneGeometry(.3,1.9),-4.4+i*.3,.016,-HZ+4.75,i%2?CREAM:SEA,{x:-Math.PI/2});p.box(-3.9,.045,-HZ+4.3,.34,.06,.46,GREEN,{y:.4});p.box(-3.9,.08,-HZ+4.3,.2,.012,.02,'#ffffff',{y:.4});
 for(let i=0;i<4;i++)p.add(new T.TorusGeometry(.38-.03*(i%2),.045,5,14),8.9,.05+i*.075,-HZ+2.6,i%2?'#d9b27c':'#e8c896',{x:Math.PI/2});
 for(const z of [-3.6,4.9]){p.add(new T.TorusGeometry(.42,.12,6,16),HX+.04,-.4,z,'#ffffff',{y:Math.PI/2});for(let k=0;k<4;k++)p.box(HX+.05,-.4+Math.sin(k*1.5708+.785)*.42,z+Math.cos(k*1.5708+.785)*.42,.27,.27,.16,CORAL,{x:-(k*1.5708+.785)});}
 p.box(-6.9,.2,-HZ+2.75,.7,.32,.42,SEA);p.box(-6.9,.385,-HZ+2.75,.74,.06,.46,'#ffffff');p.rod(-6.1,.08,-HZ+2.7,.13,.12,GOLD);
 for(const [x,z] of [[-HX+.3,-HZ+.35],[-HX+.3,HZ-.35],[HX-.3,HZ-.35]] as const){p.rod(x,.24,z,.13,.42,INK);p.rod(x,.46,z,.19,.09,INK);}
 // the gate with its name, a ramp and the board that waits in the water
 for(const x of [-1.6,3.6]){p.rod(x,1.75,-HZ+.45,.13,3.5,CREAM);p.rod(x,.5,-HZ+.45,.17,.35,CORAL);p.add(new T.SphereGeometry(.2,8,6),x,3.6,-HZ+.45,GOLD);}
 {const sign=()=>6;p.box(1,3.05,-HZ+.45,5.5,1.36,.14,SEA,undefined,sign);p.box(1,3.78,-HZ+.45,5.7,.12,.24,CREAM,undefined,sign);p.box(1,2.33,-HZ+.45,5.7,.12,.24,CREAM,undefined,sign);word(p,'SURF',1,3.55,-HZ+.56,.2,'#ffffff',sign);}
 p.box(1,-.4,-HZ-1.3,3.2,.12,3,WOOD[1],{x:-.3});/* beside the ramp (Dec 27 2026): 2 m further out it lay in the picture of the way out, and faded away in it when the seas changed */p.add(boardShape(2.7,.72,.12),3.75,-1.03,-HZ-2.2,GOLD);p.add(boardShape(2.5,.2,.15),3.75,-1.02,-HZ-2.2,CORAL);
 // the mark on the floor: start here
 p.add(new T.RingGeometry(.95,1.2,28),1,.015,-HZ+2.6,CREAM,{x:-Math.PI/2});p.add(new T.CircleGeometry(.3,3),1,.016,-HZ+2.6,CREAM,{x:-Math.PI/2,z:Math.PI/2});
 // the rack: five boards on end
 p.box(6.7,.9,-HZ+.5,5.2,.1,.1,INK);p.box(6.7,.22,-HZ+.5,5.2,.1,.1,INK);for(const x of [4.25,9.15])p.rod(x,.6,-HZ+.5,.07,1.2,INK);
 ([[CORAL,CREAM],[SEA,'#ffffff'],[CREAM,CORAL],[GREEN,CREAM],['#ffffff',SEA]] as const).forEach(([a,b],i)=>{const x=4.8+i*.96,r={x:Math.PI/2-.1,z:0};p.add(boardShape(2.3,.68,.1),x,1.2,-HZ+.75,a,r);p.add(boardShape(1.9,.2,.13),x,1.2,-HZ+.75,b,r);});
 // shade and bench in the far corner, so nobody is ever hidden under it from the south
 for(const x of [-8.4,-4.4])p.rod(x,1.35,-HZ+.6,.08,2.7,CREAM);
 for(let i=0;i<5;i++)p.box(-8.24+i*.92,2.62,-HZ+1.35,.92,.07,2.1,i%2?'#ffffff':CORAL,{x:.2},p=>p.z>0?11:0);
 p.box(-6.4,.48,-HZ+2.7,3,.1,.6,WOOD[0]);p.box(-6.4,.95,-HZ+2.42,3,.4,.08,WOOD[2],{x:-.15});for(const x of [-7.6,-5.2])p.box(x,.22,-HZ+2.7,.12,.44,.5,INK);
 // the teachers' things (deckPeople.ts, Dec 25 2026): the rollers under the two balance boards; on the bench Ziggy's bag of games, a racket in it, swimming goggles on it, a basketball beside it
 for(const s of [DECK_SPOTS['surf-vasco'],BOARD_SPOT]){const r={x:Math.PI/2,z:-s.yaw};p.rod(s.x,BOARD_ROLLER,s.z,BOARD_ROLLER,.4,CORAL,r,BOARD_ROLLER,12);p.rod(s.x,BOARD_ROLLER,s.z,.035,.46,CREAM,r);}
 {const x=-7.02,z=-4.3,y=.53,q={z:Math.PI/2};p.box(x,y+.15,z,.66,.3,.36,GREEN);p.rod(x,y+.29,z,.178,.66,GREEN,q,.178,12);for(const s of [-1,1]){p.box(x+s*.18,y+.15,z,.07,.31,.375,CREAM);p.rod(x+s*.18,y+.29,z,.186,.07,CREAM,q,.186,12);p.add(new T.CircleGeometry(.066,10),x-.02+s*.066,y+.2,z+.192,INK);p.add(new T.CircleGeometry(.046,10),x-.02+s*.066,y+.2,z+.196,'#8fd6ea');}p.box(x,y+.2,z,.672,.034,.379,INK);
  p.rod(x-.27,y+.55,z,.02,.34,CORAL,{z:.22});p.add(new T.TorusGeometry(.135,.02,5,14),x-.345,y+.84,z,CORAL,{z:.22});p.add(new T.CircleGeometry(.13,12),x-.345,y+.84,z,CREAM,{z:.22});p.add(new T.CircleGeometry(.13,12),x-.345,y+.84,z-.004,CREAM,{y:Math.PI,z:-.22});
  p.add(new T.IcosahedronGeometry(.135,2),x+.52,y+.135,z+.04,'#e8842f');for(const r of [{},{y:Math.PI/2},{x:Math.PI/2}])p.add(new T.TorusGeometry(.135,.006,4,14),x+.52,y+.135,z+.04,INK,r);}
 // the football's post and arm
 {const b=SPOTS.ball;p.rod(b.x-1.1,1.6,b.z,.1,3.2,CREAM);p.box(b.x-.5,3.1,b.z,1.4,.12,.12,CREAM);p.box(b.x-.75,2.78,b.z,.8,.11,.11,CORAL,{z:.8});p.rod(b.x-1.1,.05,b.z,.42,.08,INK);p.rod(b.x-1.1,.2,b.z,.2,.3,CORAL);for(const y of [1.2,1.5])p.rod(b.x-1.1,y,b.z,.115,.12,CORAL);p.add(new T.SphereGeometry(.16,8,6),b.x-1.1,3.28,b.z,GOLD);p.box(b.x+.24,3.1,b.z,.12,.2,.2,CORAL);p.add(new T.TorusGeometry(.07,.025,5,10),b.x,3.0,b.z,INK);p.add(new T.RingGeometry(1.25,1.4,28),b.x,.014,b.z,'#ffffff',{x:-Math.PI/2});}
 // the way home: an arrow to the beach
 p.rod(HX-.7,.95,HZ-.9,.08,1.9,CREAM);p.box(HX-.7,1.62,HZ-.9,1,.42,.1,GOLD,{y:-.5});p.add(new T.CylinderGeometry(.36,.36,.1,3),HX-1.14,1.62,HZ-1.14,GOLD,{x:Math.PI/2,z:Math.PI/2,y:-.5});
 // a tall flag: seen from the beach's sky long before the deck is
 p.rod(HX-.6,3.4,-HZ+.5,.07,6.8,CREAM,undefined,.05);p.add(new T.SphereGeometry(.16,8,6),HX-.6,6.85,-HZ+.5,GOLD);
 // cloth, five bands, a front and a back; the wind is in the program below (owner, Dec 25 2026: "making the flag move")
 for(const s of [1,-1]){const g=new T.PlaneGeometry(2.6,1.2,15,2),q=g.getAttribute('position');for(let i=0;i<q.count;i++)q.setY(i,q.getY(i)*(1-.12*(1.3-s*q.getX(i))));p.add(g,HX-.66-1.3,6.05,-HZ+.5+s*.008,i=>{const c=Math.floor(i/2)%15,k=s>0?14-c:c;return Math.floor(k/3)%2?'#ffffff':CORAL;},{y:s>0?0:Math.PI},v=>Math.max(.001,1.3-s*v.x));}
 // the lamps (islandLamps.ts): two strings of bulbs, a lamp on every corner post
 for(const s of STRINGS)for(let i=0;i<s.n;i++){const a=onString(s,i/s.n),b=onString(s,(i+1)/s.n),l=Math.hypot(b[0]-a[0],b[1]-a[1]);p.box((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,l,.025,.025,INK,{z:Math.atan2(b[1]-a[1],b[0]-a[0])},v=>-Math.sin(Math.PI*(v.x*(b[0]-a[0])>0?i+1:i)/s.n));if(i)p.add(new T.SphereGeometry(.085,6,5),a[0],a[1]-.09,a[2],'#ffe9b4',{},()=>-Math.sin(Math.PI*i/s.n));}
 for(const [x,z] of [[-HX+.3,-HZ+.35],[-HX+.3,HZ-.35],[HX-.3,HZ-.35]] as const)p.add(new T.SphereGeometry(.13,8,6),x,.57,z,'#ffe9b4');
 return p.done();}
/** The ball on its rope, hanging from y 0. */
export function ballGeometry(){const p=new Parts(),{g,dark}=football(.27);p.rod(0,-1.05,0,.022,2.1,'#b98f62',undefined,.022,5);p.add(g,0,-2.35,0,i=>dark[i]?'#25304a':'#ffffff');return p.done();}
/** What stands up on the deck (gate, shade, flag) dissolves close to the lens: turn round at the gate and the board's back would fill the screen. */
/** The wind, in the deck's own metres; the light of the cloth follows its folds. */
const WIND=`if(aWave>0.&&aWave<4.){float k=aWave,a=k*2.7-uDeckT*5.1,b=k*4.9-uDeckT*7.9,am=.115*k/(1.+.12*k);transformed.z+=sin(a)*am+sin(b)*.022*k;transformed.y+=sin(a*.55+1.)*.030*k-.022*k*k;transformed.x+=.035*k*k*(.5+.5*sin(uDeckT*.9));
  vNormal=normalize(normalMatrix*(vec3(cos(a)*am*2.7+sin(a)*.09+cos(b)*.10*k,0.,1.)*sign(normal.z)));}
 else if(aWave<0.){transformed.z+=aWave*.10*sin(uDeckT*1.5+position.x*.45);transformed.y+=aWave*.02*sin(uDeckT*2.3+position.x);}
 else if(aWave>9.)transformed.y+=.035*sin(uDeckT*2.7+position.x*1.9)+.02*sin(uDeckT*4.3-position.x*3.1);`;
/** The wood (deck metres): a grain and some wear close by, dark where the sea keeps it wet. A few sines, and only near the lens. */
const WOOD_LOOK=`{vec2 q=vDeck.xz;float far=1.-smoothstep(9.,24.,vNear.y),n=sin(q.x*3.1+1.9*sin(q.y*2.3))*sin(q.y*2.7+1.7*sin(q.x*1.9));
 if(far>0.&&vDeck.y>-.004&&vDeck.y<.03){float b=floor((q.x+${HX.toFixed(1)})*${(34/POINT.w).toFixed(2)}),g=.5+.5*sin(q.x*52.+b*7.3+1.5*sin(q.y*1.3+b*2.1));diffuseColor.rgb*=1.-far*(.13*g*g+.07*(.5+.5*n));if(vDeck.y>.012)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.30,.17),far*.5*smoothstep(.30,.75,n+.35*g-.2));}
 float wet=vDeck.y>-.05?smoothstep(.75,-.1,min(${HX.toFixed(1)}-abs(q.x),${HZ.toFixed(1)}-abs(q.y))+.35*n)*step(vDeck.y,.03):smoothstep(-.62,-.95,vDeck.y+.07*n);diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.68,.74),wet*.85);}`;
/** After a jump the deck stood between the lens and the swimmer (Dec 25 2026): what lies on that line opens softly. Only while somebody swims. */
const SEE_SWIMMER=`if(uSwimClear>.02){vec3 c=cameraPosition-vec3(${POINT.x.toFixed(2)},${POINT.y.toFixed(2)},${POINT.z.toFixed(2)}),l=vec3(uSwimXZ.x-${POINT.x.toFixed(2)},-1.1,uSwimXZ.y-(${POINT.z.toFixed(2)}))-c;float t=dot(vDeck-c,l)/dot(l,l);
 if(t>0.&&t<.98){float r=length(vDeck-c-l*t),k=uSwimClear*(1.-smoothstep(.75,1.35,r));vec2 g=mod(floor(gl_FragCoord.xy),4.);if(k>fract(dot(g,vec2(.25,.0625))+mod(g.x*2.+g.y*3.,4.)*.25)+.03)discard;}}`;
export function pointMaterial(sway:Sway={value:{x:0,y:0,z:0}},clock={value:0},/** 0..1: the way out to the waves and back. Its sign goes, like a gate that opens; what else stands there passes by the lens and does not dissolve (Dec 27 2026) */gate={value:0}){const m=new T.MeshLambertMaterial({vertexColors:true});
 m.onBeforeCompile=s=>{s.uniforms.uSway=sway;s.uniforms.uDeckT=clock;s.uniforms.uGate=gate;s.uniforms.uSwimClear=SWIM_CLEAR_UNIFORMS.uSwimClear;s.uniforms.uSwimXZ=SWIM_CLEAR_UNIFORMS.uSwimXZ;s.uniforms.uWaterNight=WATER_UNIFORMS.uWaterNight;s.vertexShader='attribute float aWave;uniform float uDeckT;varying vec3 vNear;varying vec3 vDeck;\n'+SWAY_GLSL+'\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+WIND).replace('#include <shadowmap_vertex>','#ifdef USE_SHADOWMAP\n if(aWave>0.&&aWave<4.)worldPosition.y+=3.;/* the cloth moves, its shadow picture does not: it drew dotted bands on itself */\n#endif\n#include <shadowmap_vertex>').replace('#include <project_vertex>',`vec4 dkW=modelMatrix*vec4(transformed,1.),mvPosition=viewMatrix*vec4(dkW.x,dkW.y+swayAt(dkW.xz),dkW.z,1.);gl_Position=projectionMatrix*mvPosition;/* the shadow is looked up where the deck stands at rest */\n vNear=vec3(position.y,-mvPosition.z,abs(aWave-6.)<.5?1.:0.);vDeck=dkW.xyz-vec3(${POINT.x.toFixed(2)},${POINT.y.toFixed(2)},${POINT.z.toFixed(2)});`);
  s.fragmentShader='#define FI_OWN_NIGHT\nvarying vec3 vNear;varying vec3 vDeck;uniform float uGate;uniform vec3 uWaterNight;uniform float uSwimClear;uniform vec2 uSwimXZ;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+WOOD_LOOK).replace('#include <opaque_fragment>',LAMP_LIGHT+'\n#include <opaque_fragment>').replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n'+SEE_SWIMMER+'\n if(vNear.x>.6){/* the sign between the posts goes with uGate; the nearness of the lens may only take more of it, so it never comes back while you go under it */bool board=vNear.z>.5;float off=board?0.:6.*uGate;if(vNear.y+off<7.4||board&&uGate>0.){vec2 c=mod(floor(gl_FragCoord.xy),4.);float d=fract(dot(c,vec2(.25,.0625))*1.+mod(c.x*2.+c.y*3.,4.)*.25);if(smoothstep(6.4,7.4,vNear.y+off)<=d+.03||board&&uGate>d*.96+.02)discard;}}');};
 m.customProgramCacheKey=()=>'surf-point-near8';return m;}

export const FAR={rows:18,/** the waves live north of anyone who swims from the deck (60 m) and of the edge of the world */from:-790,to:-512,speed:2.1} as const;
/** Foam round the deck and the far waves. `aWave` = phase, height (0 = foam), along -1..1, how far in front of the crest. World metres, y above the sea. */
export function seaGeometry(){const P:number[]=[],C:number[]=[],W:number[]=[],I:number[]=[],white=new T.Color('#ffffff'),blue=new T.Color('#2b86b4'),clear=new T.Color('#8fe3ea'),reef=new T.Color('#16cbd6'),put=(x:number,y:number,z:number,c:T.Color,a:number,w:number[])=>{P.push(x,y,z);C.push(c.r,c.g,c.b,a);W.push(...w);return P.length/3-1;};
 // foam: a rounded band round the deck, bright at the hull
 const ring=(out:number,a:number,c:T.Color,lap:number)=>{const ids:number[]=[];for(let i=0;i<64;i++){const t=i/64*Math.PI*2,cx=Math.cos(t),cz=Math.sin(t),r=.5+out,x=Math.sign(cx)*(HX-.6)*Math.min(1,Math.abs(cx)*1.9),z=Math.sign(cz)*(HZ-.6)*Math.min(1,Math.abs(cz)*1.9);ids.push(put(POINT.x+x+cx*r,.03,POINT.z+z+cz*r,c,a,[i*.7,0,lap,0]));}return ids;};
 const rs=[ring(-.5,.95,white,0),ring(.45,.85,white,.25),ring(1.1,.3,clear,.6),ring(2.6,.5,clear,.9),/* the reef's own light water lies round the deck: the ride opens in the same colour */ring(16,.62,reef,0),ring(34,.34,reef,0),ring(70,0,reef,0)];for(let k=0;k<6;k++)for(let i=0;i<64;i++){const j=(i+1)%64,a=rs[k][i],b=rs[k][j],c=rs[k+1][i],d=rs[k+1][j];I.push(a,b,c,b,d,c);}
 // coral heads that shine up through it, more of them on the ride's side
 {let q=11;const r=()=>{q=q*16807%2147483647;return q/2147483647;};for(let n=0;n<46;n++){const north=n%3>0,x=POINT.x+(r()-.5)*(north?64:46),z=north?POINT.z-HZ-3-r()*26:POINT.z+HZ+3+r()*14,s=.9+r()*2.3,c=new T.Color(['#5a63cf','#8f5fc4','#c9628f','#d59a4a','#3f7fc0'][n%5]),mid=put(x,.02,z,c,.5,[0,0,0,0]),e=Array.from({length:9},(_,i)=>{const a=i/9*Math.PI*2,d=s*(.7+.5*r());return put(x+Math.cos(a)*d*1.35,.02,z+Math.sin(a)*d,c,i%2?.12:.3,[0,0,0,0]);});for(let i=0;i<9;i++)I.push(mid,e[(i+1)%9],e[i]);}}
 // a wave from the side: back, crest, white face, foot
 const side=[[-7,0,blue,0],[-2.4,.62,blue,.85],[-.3,1,clear,1],[.35,.98,white,1],[1.5,.42,white,.95],[3.4,.02,white,0]] as const;let s=7;const rnd=()=>{s=s*16807%2147483647;return s/2147483647;};
 for(let n=0;n<FAR.rows;n++){const x0=-330+n*62+rnd()*40,len=34+rnd()*46,ph=n*.381966%1,h=1.5+rnd()*1.5,seg=14,rows:number[][]=[];
  for(let i=0;i<=seg;i++){const u=i/seg*2-1,bend=-u*u*7;rows.push(side.map(([z,y,c,a])=>put(x0+u*len,y,z+bend,c,a,[ph,h,u,z])));}
  for(let i=0;i<seg;i++)for(let k=0;k<side.length-1;k++){const a=rows[i][k],b=rows[i][k+1],c=rows[i+1][k],d=rows[i+1][k+1];I.push(a,b,c,b,d,c);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(new Float32Array(P.length).map((_,i)=>i%3===1?1:0),3));g.setAttribute('color',new T.Float32BufferAttribute(C,4));g.setAttribute('aWave',new T.Float32BufferAttribute(W,4));g.setIndex(I);g.boundingSphere=new T.Sphere(new T.Vector3(220,0,-600),720);return g;}
/** One clock moves both. Still seas (reduced motion, a hot phone) simply stop the clock. */
export function seaMaterial(time:{value:number}){const m=comicKeepTargetAlpha(new T.MeshLambertMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide}));
 m.onBeforeCompile=s=>{s.uniforms.uSurfTime=time;s.vertexShader='uniform float uSurfTime;attribute vec4 aWave;\n'+s.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=position;
  if(aWave.y>0.){float k=fract(aWave.x+uSurfTime*${(FAR.speed/(FAR.to-FAR.from)).toFixed(6)}),e=smoothstep(0.,.3,k)*(1.-smoothstep(.78,1.,k)),a=1.-aWave.z*aWave.z;transformed.y=position.y*aWave.y*e*(.25+.75*a);transformed.z+=mix(${FAR.from.toFixed(1)},${FAR.to.toFixed(1)},k)+sin(aWave.z*5.+aWave.x*40.)*1.3;vColor.a*=e*smoothstep(0.,.35,a);}
  else{float l=sin(uSurfTime*1.1+aWave.x)*.5+sin(uSurfTime*.7-aWave.x*1.7)*.5;transformed.xz+=normalize(position.xz-vec2(${POINT.x.toFixed(1)},${POINT.z.toFixed(1)}))*l*aWave.z*.45;}`);};
 m.customProgramCacheKey=()=>'surf-far';return m;}
