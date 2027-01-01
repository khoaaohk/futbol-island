/** The sea floor round the house on stilts as it shows from above: the true ground (lib/under/seaFloor.ts, every 4 m, decimetres of water; tests/stilt-house.cjs holds the two together), corals, stones and what he has lost overboard. In the shoal's look
 *  of the dive spots (reefTropical.ts): it lies shallow and bright from the air and sinks to its true depth as the lens comes down (aSink), so above and below are one place. */
import {POSTS,WATER,inPost} from './plan';
import {rgb,mix,type C3,type V3} from './kit';
export const COLS=16,ROWS=14,CELL=4,U0=-30,V0=-26;
export const DEPTH:readonly number[]=[151,151,150,144,131,113,99,90,79,71,81,113,143,152,152,152,
 153,143,130,115,96,73,57,49,40,37,51,87,126,151,157,154,
 102,87,74,63,53,40,33,33,33,33,37,61,91,127,152,160,
 58,46,37,34,35,37,40,41,41,41,40,44,57,84,127,156,
 42,36,34,37,41,43,43,44,44,44,44,42,41,55,92,133,
 38,35,36,41,43,43,42,42,41,42,43,44,41,42,57,89,
 35,34,37,42,41,41,41,40,40,40,41,41,40,36,38,48,
 40,35,38,43,42,40,40,39,39,39,39,39,38,33,33,37,
 54,40,36,41,42,40,40,40,39,39,39,39,37,33,34,38,
 83,58,40,35,39,40,40,40,40,40,40,38,35,34,38,40,
 121,92,64,42,34,36,40,40,40,39,37,34,33,36,40,41,
 146,126,98,72,60,62,60,40,34,33,32,32,34,40,45,50,
 150,146,131,116,112,113,56,33,34,34,34,37,43,59,80,96,
 150,150,148,146,145,98,39,33,35,34,34,71,81,103,131,146];
export const REACH=20;
const at=(i:number,j:number)=>DEPTH[Math.max(0,Math.min(ROWS-1,j))*COLS+Math.max(0,Math.min(COLS-1,i))]/10;
/** Metres of water over a place, local. */
export function depthAt(u:number,v:number){const x=(u-U0)/CELL,y=(v-V0)/CELL,i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,s=(k:number)=>k*k*(3-2*k),A=s(a),B=s(b);return (at(i,j)*(1-A)+at(i+1,j)*A)*(1-B)+(at(i,j+1)*(1-A)+at(i+1,j+1)*A)*B;}
/** Metres of water as it is drawn from the air. */
export const drawn=(d:number)=>.3+.55*d;
const SAND:C3=[.79,.75,.59],TONES=['#ff7f6b','#ffb347','#c77dff','#ff6fa8','#5ad1c8','#f6e05e','#7aa7ff'].map(rgb),STONE=rgb('#6d6286');
export function buildBed(){const P:number[]=[],N:number[]=[],C:number[]=[],S:number[]=[],I:number[]=[];let q=77;const r=()=>{q=q*16807%2147483647;return (q&0xffffff)/0x1000000;};
 const put=(p:V3,n:V3,c:C3,sink:number)=>{P.push(...p);const l=Math.hypot(...n)||1;N.push(n[0]/l,n[1]/l,n[2]/l);C.push(...c);S.push(sink);return S.length-1;};
 const RINGS=13,SEG=40,far=REACH*2.6;put([0,WATER-drawn(depthAt(0,0)),0],[0,1,0],SAND,depthAt(0,0)-drawn(depthAt(0,0)));
 for(let i=1;i<=RINGS;i++)for(let j=0;j<SEG;j++){const k=i/RINGS,R=k<.77?k/.77*30:30+(far-30)*((k-.77)/.23),a=j/SEG*Math.PI*2,u=Math.cos(a)*R,v=Math.sin(a)*R,d=depthAt(u,v),h=drawn(d)+Math.max(0,R-31)*.3,e=.8,t=.92+.12*Math.sin(u*.9+Math.sin(v*.7)*2)*Math.sin(v*.6);put([u,WATER-h+.06*Math.sin(u*1.7+v*.9),v],[(depthAt(u+e,v)-depthAt(u-e,v))*.35,1,(depthAt(u,v+e)-depthAt(u,v-e))*.35],[SAND[0]*t,SAND[1]*t,SAND[2]*t],d-drawn(d));}
 for(let j=0;j<SEG;j++)I.push(0,1+(j+1)%SEG,1+j);for(let i=0;i<RINGS-1;i++)for(let j=0;j<SEG;j++){const a=1+i*SEG+j,b=1+i*SEG+(j+1)%SEG;I.push(a,b,a+SEG,b,b+SEG,a+SEG);}
 const bump=(u:number,v:number,y0:number,rx:number,ry:number,c:C3,top:C3,n=6,lumps=.12)=>{const d=depthAt(u,v),b=WATER-drawn(d)+y0,s=d-drawn(d),g=r()*6,o=S.length;for(let i=0;i<3;i++){const f=i/3*Math.PI/2,w=Math.cos(f),h=Math.sin(f);for(let j=0;j<n;j++){const a=j/n*6.283+g,k=1+lumps*Math.sin(j*2.4+i*2+g);put([u+Math.cos(a)*rx*w*k,b+h*ry-.06,v+Math.sin(a)*rx*w*k],[Math.cos(a)*w,h+.2,Math.sin(a)*w],i?mix(c,top,i/3):mix(c,SAND,.4),s);}}const t=put([u,b+ry,v],[0,1,0],top,s);for(let i=0;i<2;i++)for(let j=0;j<n;j++){const a=o+i*n+j,e=o+i*n+(j+1)%n;I.push(a,a+n,e,e,a+n,e+n);}for(let j=0;j<n;j++)I.push(o+2*n+j,t,o+2*n+(j+1)%n);};
 const stag=(u:number,v:number,y0:number,h:number,c:C3)=>{const d=depthAt(u,v),b=WATER-drawn(d)+y0,s=d-drawn(d),tip=mix(c,[1,.95,.9],.55);for(let i=0;i<8;i++){const a=i*2.4+r(),l=h*(.6+.5*r()),o=.12+.42*r(),x=u+Math.cos(a)*o*h,z=v+Math.sin(a)*o*h,w=.07*h+.035,e=S.length;for(let k=0;k<3;k++){const t=a+k*2.094;put([u+Math.cos(a)*.12*h+Math.cos(t)*w,b-.05,v+Math.sin(a)*.12*h+Math.sin(t)*w],[Math.cos(t),.3,Math.sin(t)],mix(c,STONE,.3),s);}put([x,b+l,z],[Math.cos(a)*.3,1,Math.sin(a)*.3],tip,s);for(let k=0;k<3;k++)I.push(e+k,e+3,e+(k+1)%3);}};
 const grass=(u:number,v:number)=>{const d=depthAt(u,v),b=WATER-drawn(d),s=d-drawn(d);for(let i=0;i<5;i++){const a=r()*6.28,x=u+(r()-.5)*.9,z=v+(r()-.5)*.9,h=.3+.4*r(),e=S.length,g=rgb('#2f8f5a'),t=rgb('#a6d465');put([x-Math.sin(a)*.05,b-.04,z+Math.cos(a)*.05],[0,1,0],g,s);put([x+Math.sin(a)*.05,b-.04,z-Math.cos(a)*.05],[0,1,0],g,s);put([x+Math.cos(a)*.2,b+h,z+Math.sin(a)*.2],[0,1,0],t,s);I.push(e,e+1,e+2);}};
 /* gardens where one looks down from the walk: by the corner to the island, by the corner to the sunset, west and east of the house */
 for(const [cu,cv,n,w] of [[17,9.5,8,2.6],[13.6,14,6,2.4],[-16.6,8,7,2.4],[-13,12.6,6,2.6],[-13.6,-1,5,2],[16,-6.4,5,2],[3.6,10.6,5,2],[-9,-11.4,4,2],[6,-11.6,4,2.2],/* where one swims under the house and looks down from the deck */[-1.5,3.4,4,1.7],[4.6,.6,4,1.8],[-5.2,-2.6,4,1.6],[1.2,-5.8,4,1.8],[8.8,5,3,1.4],[-8,4.4,4,1.5]] as const)for(let i=0;i<n;i++){const a=i*2.4+cu,d=w*Math.sqrt((i+.4)/n),u=cu+Math.cos(a)*d*1.2,v=cv+Math.sin(a)*d,c=TONES[(i*3+Math.round(cu+30))%7];if(inPost(u,v))continue;if(i%4===3){grass(u,v);grass(u+.7,v+.4);}else if(i%3===1){bump(u,v,0,.55,.3,STONE,mix(STONE,SAND,.35),6);stag(u,v,.2,.75+.5*r(),c);}else{const R=.42+.42*r();bump(u,v,0,R,R*.78,mix(c,STONE,.45),mix(c,[1,.95,.85],.3));if(R>.62)bump(u+R*.95,v+.25,0,R*.55,R*.5,mix(TONES[(i+3)%7],STONE,.4),TONES[(i+3)%7],6);}}
 /* round the feet of the posts, small: weed and little heads */for(const p of POSTS){if(r()>.22)continue;const u=p.u-p.du+(r()-.5)*.9,v=p.v-p.dv+(r()-.5)*.9;if(r()>.5)grass(u,v);else bump(u,v,0,.3+.15*r(),.26,STONE,TONES[Math.floor(r()*7)],6);}
 /* a slatted crate that went overboard, one board gone, weed in it; and a boot */{const u=-3.4,v=.4,d=depthAt(u,v),b=WATER-drawn(d)-.08,s=d-drawn(d),box=(x0:number,x1:number,y0:number,y1:number,z0:number,z1:number,c:C3)=>{const q=(x:number,y:number,z:number):V3=>[u+x*.93+z*.36,b+y+x*.12,v+z*.93-x*.36];for(const [l,n] of [[[[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],[0,1,0]],[[[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],[0,0,1]],[[[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],[0,0,-1]],[[[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],[1,0,0]],[[[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],[-1,0,0]]] as [V3[],V3][]){const o=l.map(p=>put(q(p[0],p[1],p[2]),n,n[1]?mix(c,[1,.95,.8],.25):c,s));I.push(o[0],o[1],o[2],o[0],o[2],o[3]);}},A=rgb('#a9794c'),B=rgb('#c0905c');for(const x of [-.42,.42])for(const z of [-.3,.3])box(x-.04,x+.04,0,.62,z-.04,z+.04,rgb('#7d5a3c'));for(let i=0;i<3;i++){const y=.05+i*.2;if(i!==1)box(-.46,.46,y,y+.14,.32,.36,i%2?B:A);box(-.46,.46,y,y+.14,-.36,-.32,B);box(-.48,-.44,y,y+.14,-.34,.34,A);box(.44,.48,y,y+.14,-.34,.34,B);}grass(u,v);grass(u+.8,v+.3);}{bump(2.2,-2.6,-.02,.16,.34,rgb('#d8493f'),rgb('#ee7a6a'),7,0);bump(2.42,-2.5,-.04,.24,.16,rgb('#d8493f'),rgb('#f6ead0'),7,0);}
 /* an old ball that went overboard, half in the sand, and a star or two */bump(14.8,12.6,-.05,.30,.36,rgb('#f7f1e2'),rgb('#ffffff'),9,0);for(const [u,v,c] of [[-14.4,11.4,'#ff8a4c'],[18.4,6.4,'#ff6f6f'],[1.6,13.8,'#ffb04c']] as const){const d=depthAt(u,v),b=WATER-drawn(d)+.05,s=d-drawn(d),m=put([u,b+.06,v],[0,1,0],rgb(c),s),e=S.length;for(let i=0;i<10;i++){const a=i/10*6.283;put([u+Math.cos(a)*(i%2?.13:.38),b,v+Math.sin(a)*(i%2?.13:.38)],[0,1,0],rgb(c),s);}for(let i=0;i<10;i++)I.push(m,e+(i+1)%10,e+i);}
 return {P,N,C,S,I};}
