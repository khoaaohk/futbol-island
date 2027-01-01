/**
 * The bodies of the Community Garden's animals (?garden=1, Dec 31 2026): a cat, a rabbit, a hedgehog, a frog, a robin and sparrows. Each is one soft skin over
 * a small skeleton (rig.ts poses it). All of them together are ONE mesh with ONE paint, so the whole garden's life is one draw.
 * Metres, standing at rest: looking along +z, +x is the animal's left, the ground at y = 0. Everything is painted in the corners; no picture is loaded.
 */
import {Color} from 'three';
import {SONGBIRD} from '../shape';
export type V=readonly [number,number,number];
export type Col=readonly [number,number,number];
/** Bone, second bone, share of the second. */
type W=readonly [number,number,number];
const seen=new Map<string,Col>();export const hex=(h:string):Col=>{let c=seen.get(h);if(!c){const q=new Color(h);seen.set(h,c=[q.r,q.g,q.b]);}return c;};
const mix=(a:Col,b:Col,t:number):Col=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],on=(b:number):W=>[b,b,0],soft=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
const less=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=(v:V):V=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l];};
/** A ring of a tube: middle, half width, half height up, half height down (the same as up if left out), its bones. */
type Ring={c:V;r:readonly number[];w:W};
export type LegRest={/** first of its three bones: upper, lower, foot */bone:number;parent:number;/** hip or shoulder, knee or elbow, hock or wrist, where the toes touch */j:readonly [V,V,V,V];side:1|-1;hind:boolean};
export type Body={kind:Kind;size:number;/** rest places of the bones, x y z each */pivots:number[];names:Record<string,number>;legs:LegRest[];p:number[];n:number[];c:number[];b:number[];w:number[];ix:number[];tris:number};
export type Kind='cat'|'rabbit'|'hedgehog'|'frog'|'bird';
class Skin{
 p:number[]=[];c:number[]=[];b:number[]=[];w:number[]=[];ix:number[]=[];pivots:number[]=[];names:Record<string,number>={};legs:LegRest[]=[];
 bone(name:string,at:V){const i=this.pivots.length/3;this.pivots.push(...at);this.names[name]=i;return i;}
 v(p:V,c:Col,w:W,a=1){this.p.push(...p);this.c.push(...c,a);this.b.push(w[0],w[1]);this.w.push(1-w[2],w[2]);return this.p.length/3-1;}
 tri(a:V,b:V,c:V,col:Col|readonly [Col,Col,Col],w:W){const C=(Array.isArray(col[0])?col:[col,col,col]) as readonly [Col,Col,Col];this.ix.push(this.v(a,C[0],w),this.v(b,C[1],w),this.v(c,C[2],w));}
 /** A closed skin through the rings. An end ring without width is a point. paint: ring, -1 below .. 1 above, -1 right .. 1 left. */
 tube(R:readonly Ring[],n:number,paint:(i:number,up:number,left:number,p:V)=>Col,side:V=[1,0,0],turn=.5){const at:number[]=[];
  R.forEach((r,i)=>{const T=unit(less(R[Math.min(R.length-1,i+1)].c,R[Math.max(0,i-1)].c)),U=unit(cross(T,side)),S=unit(cross(U,T));at.push(this.p.length/3);if(r.r[0]<=0){this.v(r.c,paint(i,0,0,r.c),r.w);return;}
   for(let k=0;k<n;k++){const a=(k+turn)/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a),h=s>0?r.r[1]:r.r[2]??r.r[1],p:V=[0,1,2].map(q=>r.c[q]+S[q]*c*r.r[0]+U[q]*s*h) as unknown as V;this.v(p,paint(i,s,c,p),r.w);}});
  for(let i=0;i+1<R.length;i++){const a=at[i],b=at[i+1],pa=R[i].r[0]<=0,pb=R[i+1].r[0]<=0;for(let k=0;k<n;k++){const q=(k+1)%n;if(pa)this.ix.push(a,b+q,b+k);else if(pb)this.ix.push(a+k,a+q,b);else this.ix.push(a+k,a+q,b+k,a+q,b+q,b+k);}}}
 /** A round eye that looks along `d`: rim or iris, pupil, a spark of light. tall: a cat's pupil. */
 eye(c:V,d:V,r:number,iris:Col,w:W,o:{pupil?:number;tall?:number;n?:number}={}){const N=unit(d),E=unit(cross([0,1,0],N)),U=cross(N,E),P=(a:number,q:number,h:number,t=1):V=>[0,1,2].map(i=>c[i]+E[i]*Math.cos(a)*q*t+U[i]*Math.sin(a)*q+N[i]*h) as unknown as V,n=o.n??7,BLACK=hex('#1b1420'),pu=o.pupil??.62;
  const fan=(q:number,h:number,col:Col,m:number,t=1)=>{for(let k=0;k<m;k++){const a=k/m*6.2832+.4,b=(k+1)/m*6.2832+.4;this.tri(P(0,0,h+q*.18),P(a,q,h,t),P(b,q,h,t),col,w);}};
  fan(r,0,pu<1?iris:BLACK,n);if(pu<1)fan(r*pu,r*.26,BLACK,6,o.tall??1);const s=r*.30,k=P(.95,r*.42,r*.52);this.tri(k,[k[0]+E[0]*s,k[1]+E[1]*s,k[2]+E[2]*s],[k[0]+U[0]*s,k[1]+U[1]*s,k[2]+U[2]*s],[1,1,1],w);}
 /** A leg through its four joints, thick to thin, and a paw. r: at the hip, at the knee, under it, at the hock, above the paw. */
 leg(name:string,parent:number,j:readonly [V,V,V,V],side:1|-1,hind:boolean,r:readonly number[],paw:readonly [number,number,number],col:(t:number,up:number,left:number)=>Col,n=6,flat=.8){const m=(v:V):V=>[v[0]*side,v[1],v[2]],J=j.map(m) as unknown as [V,V,V,V],u=this.bone(name,J[0]),l=this.bone(name+'2',J[1]),f=this.bone(name+'3',J[3]),mid=(a:V,b:V,t:number):V=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];void l;this.legs.push({bone:u,parent,j:J,side,hind});
  const end:V=mid(J[2],[J[3][0],J[3][1]+paw[1]*.9,J[3][2]-paw[2]*.35],.86);
  this.tube([{c:mid(J[1],J[0],1.12),r:[r[0]*.72*flat,r[0]*.72],w:[parent,u,.6]},{c:mid(J[0],J[1],.38),r:[r[0]*flat,r[0]],w:on(u)},{c:J[1],r:[r[1]*flat,r[1]],w:[u,l,.5]},{c:mid(J[1],J[2],.5),r:[r[2],r[2]],w:on(l)},{c:J[2],r:[r[3],r[3]],w:[l,f,.5]},{c:end,r:[r[4],r[4]],w:on(f)}],n,(i,s,c)=>col(i/6,s,c));
  const [x,y,z]=J[3],[pw,ph,pl]=paw;this.tube([{c:[x,y+ph*.9,z-pl],r:[0,0],w:on(f)},{c:[x,y+ph*.9,z-pl*.5],r:[pw*.85,ph*1.05,ph*.9],w:on(f)},{c:[x,y+ph*.85,z+pl*.4],r:[pw,ph,ph*.85],w:on(f)},{c:[x,y+ph*.55,z+pl],r:[0,0],w:on(f)}],n>5?6:5,()=>col(1,0,0));return u;}
 /** Soft shade on the ground: dark in the middle, nothing at the rim. */
 shade(rx:number,rz:number){const b=this.bone('shade',[0,0,0]),m=this.v([0,0,0],SHADE,on(b),1),n=9;for(let k=0;k<n;k++){const a=k/n*6.2832;this.v([Math.cos(a)*rx,0,Math.sin(a)*rz],SHADE,on(b),0);}for(let k=0;k<n;k++)this.ix.push(m,m+1+(k+1)%n,m+1+k);}
 finish(kind:Kind,size:number):Body{const N=new Array(this.p.length).fill(0),P=this.p,I=this.ix;for(let i=0;i<I.length;i+=3){const [a,b,c]=[I[i]*3,I[i+1]*3,I[i+2]*3],n=cross([P[b]-P[a],P[b+1]-P[a+1],P[b+2]-P[a+2]],[P[c]-P[a],P[c+1]-P[a+1],P[c+2]-P[a+2]]);for(const k of [a,b,c])for(let q=0;q<3;q++)N[k+q]+=n[q];}
  for(let i=0;i<N.length;i+=3){const l=Math.hypot(N[i],N[i+1],N[i+2])||1;N[i]/=l;N[i+1]/=l;N[i+2]/=l;}const k=(a:number[])=>a.map(v=>v*size),q=(v:V):V=>[v[0]*size,v[1]*size,v[2]*size];
  return {kind,size,pivots:k(this.pivots),names:this.names,legs:this.legs.map(l=>({...l,j:l.j.map(q) as unknown as [V,V,V,V]})),p:k(P),n:N,c:this.c,b:this.b,w:this.w,ix:I,tris:I.length/3};}
}
const SHADE:Col=hex('#3a3560');
/** An upright, hollow ear: outside, inside, tip. */
function ear(g:Skin,b:number,base:V,tip:V,wide:number,thick:number,out:Col,inn:Col,rings=3){const R:Ring[]=[];for(let i=0;i<=rings;i++){const t=i/rings,full=rings>3?Math.sin(Math.PI*(.18+.82*t))**.7:1-t*.96;R.push({c:[base[0]+(tip[0]-base[0])*t,base[1]+(tip[1]-base[1])*t,base[2]+(tip[2]-base[2])*t+(rings>3?-.012*Math.sin(t*3.1):0)],r:i===rings?[0,0]:[wide*full,thick*(1-t*.6),thick*(1-t*.6)*(rings>3?.2:.35)],w:on(b)});}
 /* up the ear the tube's "above" looks back, "below" looks ahead: that is the inside */g.tube(R,rings>3?5:4,(i,up,left)=>up<-.3&&Math.abs(left)<.75&&i<rings?inn:out,[1,0,0],rings>3?.75:.75);}

// ------------------------------------------------------------------ the cat: a ginger tabby with a cream chest and white socks
export function cat():Body{const g=new Skin(),RED=hex('#e0954c'),TOP=hex('#c97a36'),DARK=hex('#8a4520'),CREAM=hex('#fff3de'),PINK=hex('#e59a92');
 const hips=g.bone('hips',[0,.212,-.120]),mid=g.bone('mid',[0,.214,-.040]),chest=g.bone('chest',[0,.212,.040]),neck=g.bone('neck',[0,.236,.108]),head=g.bone('head',[0,.268,.142]),eyes=g.bone('eyes',[0,.303,.204]),eL=g.bone('earL',[.032,.336,.166]),eR=g.bone('earR',[-.032,.336,.166]);
 const coat=(up:number):Col=>mix(mix(CREAM,RED,soft(-.82,-.35,up)),TOP,soft(.45,1,up)),B:readonly Ring[]=[{c:[0,.224,-.196],r:[0,0],w:on(hips)},{c:[0,.222,-.186],r:[.036,.036,.038],w:on(hips)},{c:[0,.216,-.152],r:[.058,.054,.060],w:on(hips)},{c:[0,.212,-.100],r:[.064,.060,.064],w:[hips,mid,.25]},{c:[0,.208,-.045],r:[.061,.059,.062],w:[hips,mid,.85]},{c:[0,.206,.008],r:[.060,.058,.063],w:[mid,chest,.45]},{c:[0,.208,.056],r:[.061,.060,.068],w:[mid,chest,.95]},{c:[0,.220,.096],r:[.055,.056,.064],w:[chest,neck,.25]},{c:[0,.246,.124],r:[.045,.045,.052],w:[chest,neck,.8]},{c:[0,.274,.144],r:[.038,.038,.042],w:[neck,head,.6]},{c:[0,.290,.158],r:[.030,.030,.030],w:on(head)}];
 g.tube(B,10,(i,up)=>i>6&&up<-.05?mix(CREAM,RED,soft(-.45,.05,up)):coat(up));
 /* stripes lie on the fur, each a pointed flame down the side; a dark line along the back */const skin=(i:number,t:number,a:number,h=1.018):V=>{const p=B[i],q=B[i+1],k=(u:number,v:number)=>u+(v-u)*t,w=k(p.r[0],q.r[0])*h,s=Math.sin(a),H=(s>0?k(p.r[1],q.r[1]):k(p.r[2]??p.r[1],q.r[2]??q.r[1]))*h;return [Math.cos(a)*w,k(p.c[1],q.c[1])+s*H,k(p.c[2],q.c[2])];},W2=(i:number,t:number):W=>{const a=B[i].w,b=B[i+1].w;return Array.isArray(a)&&Array.isArray(b)&&a[0]===b[0]&&a[1]===b[1]?[a[0],a[1],a[2]+(b[2]-a[2])*t] as unknown as W:t<.5?a:b;};
 for(const [i,t] of [[2,.1],[2,.75],[3,.45],[4,.15],[4,.85],[5,.6]] as const)for(const s of [0,1]){const f=(a:number)=>s?Math.PI-a:a,t2=t+.20,A=skin(i,t,f(1.45)),C=skin(i,Math.min(1,t2),f(1.45)),M=skin(i,t+.02,f(.72),1.03),N=skin(i,Math.min(1,t2+.03),f(.72),1.03),E=skin(i,Math.min(1,t+.22),f(-.05),1.03),w=W2(i,Math.min(1,t+.1));if(s){g.tri(A,M,C,DARK,w);g.tri(C,M,N,DARK,w);g.tri(M,E,N,DARK,w);}else{g.tri(A,C,M,DARK,w);g.tri(C,N,M,DARK,w);g.tri(M,N,E,DARK,w);}}
 const H=1.0;g.tube([{c:[0,.294,.106],r:[0,0],w:on(head)},{c:[0,.296,.116],r:[.036,.032,.030],w:on(head)},{c:[0,.299,.140],r:[.055*H,.046,.041],w:on(head)},{c:[0,.298,.170],r:[.062*H,.046,.045],w:on(head)},{c:[0,.290,.196],r:[.055*H,.038,.041],w:on(head)},{c:[0,.279,.215],r:[.037,.021,.029],w:on(head)},{c:[0,.273,.230],r:[.023,.010,.018],w:on(head)},{c:[0,.273,.235],r:[0,0],w:on(head)}],10,(i,up)=>i>=5?(up>.7&&i===5?RED:CREAM):up<-.25?mix(CREAM,RED,soft(-.75,-.2,up)*(i<3?1:.3)):up>.7?TOP:RED);
 g.tri([-.0095,.2850,.2290],[0,.2765,.2365],[.0095,.2850,.2290],PINK,on(head));for(const s of [-1,1]){const a:V=[s*.0012,.2755,.2365],b:V=[s*.0135,.2660,.2300],c:V=[s*.0115,.2640,.2305];if(s>0)g.tri(a,c,b,DARK,on(head));else g.tri(a,b,c,DARK,on(head));/* brow: the tabby's M */const q=(x:number,y:number,z:number):V=>[s*x,y,z],T=(u:V,v:V,w:V)=>s>0?g.tri(u,v,w,DARK,on(head)):g.tri(u,w,v,DARK,on(head));T(q(.010,.3455,.156),q(.007,.3285,.200),q(.017,.3435,.160));T(q(.026,.3410,.160),q(.0215,.3260,.198),q(.033,.3370,.163));T(q(.0585,.306,.163),q(.0530,.300,.196),q(.0625,.2985,.166));}
 for(const s of [-1,1] as const){const b=s>0?eL:eR;ear(g,b,[s*.035,.328,.164],[s*.050,.380,.160],.0290,.012,RED,PINK);g.eye([s*.0310,.3022,.2105],[s*.80,.30,1],.0170,hex('#b9d24a'),on(eyes),{tall:.55,pupil:.80,n:8});}
 const sock=(t:number):Col=>t>.72?CREAM:RED;
 for(const s of [1,-1] as const){const j=[[.038,.192,.088],[.042,.128,.066],[.039,.042,.088],[.039,0,.102]] as const,u=g.leg(s>0?'foreL':'foreR',chest,j,s,false,[.034,.0235,.0175,.0150,.0140],[.0195,.0140,.028],sock);for(const y of [.100,.078])g.tri([s*.055,y+.008,.074],[s*.053,y,.092],[s*.055,y-.006,.074],DARK,on(u+1));}
 for(const s of [1,-1] as const){const u=g.leg(s>0?'hindL':'hindR',hips,[[.040,.198,-.122],[.054,.130,-.082],[.046,.064,-.160],[.046,0,-.120]],s,true,[.053,.036,.0205,.0150,.0140],[.0195,.0140,.030],sock,6,.60);for(const [y,z] of [[.172,-.118],[.146,-.098]] as const)g.tri([s*.0715,y+.009,z-.022],[s*.0745,y,z+.016],[s*.0725,y-.006,z-.020],DARK,on(u));}
 let last=hips;const T:Ring[]=[{c:[0,.232,-.170],r:[.018,.018],w:on(hips)}];for(let i=0;i<5;i++){const b=g.bone('tail'+i,[0,.234,-.182-i*.050]);T.push({c:[0,.234,-.190-i*.050],r:[.0165-i*.0004,.0165-i*.0004],w:[last,b,.6]});last=b;}T.push({c:[0,.234,-.430],r:[.0145,.0145],w:on(last)},{c:[0,.234,-.450],r:[0,0],w:on(last)});g.tube(T,5,i=>i>=6?DARK:i%2?RED:DARK);
 g.shade(.13,.25);return g.finish('cat',1.16);}

// ------------------------------------------------------------------ the rabbit: round behind, long ears, a white tail
export function rabbit():Body{const g=new Skin(),FUR=hex('#a98664'),TOP=hex('#8a6a4d'),PALE=hex('#f1e6d4'),PINK=hex('#dba793');
 const hips=g.bone('hips',[0,.112,-.095]),mid=g.bone('mid',[0,.120,-.035]),chest=g.bone('chest',[0,.112,.030]),neck=g.bone('neck',[0,.128,.082]),head=g.bone('head',[0,.165,.108]),eyes=g.bone('eyes',[0,.190,.140]),eL=g.bone('earL',[.014,.213,.112]),eR=g.bone('earR',[-.014,.213,.112]),tail=g.bone('tail',[0,.108,-.166]);
 const coat=(up:number):Col=>up<-.35?mix(PALE,FUR,soft(-.9,-.35,up)):mix(FUR,TOP,soft(.2,.9,up));
 g.tube([{c:[0,.098,-.176],r:[0,0],w:on(hips)},{c:[0,.100,-.163],r:[.042,.044,.044],w:on(hips)},{c:[0,.108,-.124],r:[.067,.066,.068],w:on(hips)},{c:[0,.115,-.072],r:[.073,.074,.074],w:[hips,mid,.45]},{c:[0,.114,-.014],r:[.066,.069,.066],w:[mid,chest,.3]},{c:[0,.108,.036],r:[.054,.056,.054],w:[mid,chest,.92]},{c:[0,.118,.076],r:[.043,.044,.050],w:[chest,neck,.4]},{c:[0,.148,.103],r:[.033,.034,.037],w:[neck,head,.45]},{c:[0,.170,.116],r:[.026,.028,.026],w:on(head)}],9,(i,up)=>i>5&&up<-.2?PALE:coat(up));
 g.tube([{c:[0,.183,.078],r:[0,0],w:on(head)},{c:[0,.184,.088],r:[.024,.024,.022],w:on(head)},{c:[0,.187,.110],r:[.034,.032,.030],w:on(head)},{c:[0,.183,.138],r:[.035,.031,.031],w:on(head)},{c:[0,.174,.164],r:[.026,.022,.024],w:on(head)},{c:[0,.168,.181],r:[.015,.012,.014],w:on(head)},{c:[0,.168,.188],r:[0,0],w:on(head)}],9,(i,up)=>i>=5?mix(PALE,FUR,up>0?.45:0):up<-.4?PALE:coat(up*.8));
 g.tri([-.006,.1745,.1855],[0,.168,.1905],[.006,.1745,.1855],hex('#c98077'),on(head));
 for(const s of [-1,1] as const){ear(g,s>0?eL:eR,[s*.013,.206,.112],[s*.026,.322,.078],.0165,.0085,TOP,PINK,5);g.eye([s*.0335,.190,.1435],[s,.16,.36],.0092,hex('#3a2418'),on(eyes),{pupil:1,n:7});/* the pale ring round it */g.tube([{c:[s*.026,.189,.1425],r:[.013,.013],w:on(head)},{c:[s*.0345,.190,.1432],r:[0,0],w:on(head)}],6,()=>PALE,[0,0,1]);}
 for(const s of [1,-1] as const)g.leg(s>0?'foreL':'foreR',chest,[[.031,.098,.060],[.034,.062,.044],[.030,.026,.066],[.029,0,.082]],s,false,[.027,.018,.013,.011,.0105],[.0125,.009,.020],t=>t>.8?PALE:FUR,5);
 for(const s of [1,-1] as const)g.leg(s>0?'hindL':'hindR',hips,[[.044,.106,-.100],[.060,.066,-.034],[.053,.022,-.108],[.050,0,-.030]],s,true,[.056,.040,.024,.014,.0135],[.0155,.0095,.048],t=>t>.8?PALE:t>.3?FUR:TOP,5,.55);
 g.tube([{c:[0,.106,-.160],r:[0,0],w:on(tail)},{c:[0,.112,-.172],r:[.021,.021],w:on(tail)},{c:[0,.119,-.189],r:[.020,.021],w:on(tail)},{c:[0,.123,-.203],r:[0,0],w:on(tail)}],6,(i,up)=>up>.6&&i<2?TOP:hex('#fdf8ee'));
 g.shade(.12,.20);return g.finish('rabbit',1.18);}

// ------------------------------------------------------------------ the hedgehog: a dome of spines, a pointed face, short quick legs
export function hedgehog():Body{const g=new Skin(),SKIN=hex('#7a5b43'),FACE=hex('#e8cfa8'),FACE2=hex('#c9a27a'),LEG=hex('#b38a68');
 const hips=g.bone('hips',[0,.062,-.030]),head=g.bone('head',[0,.056,.058]),eyes=g.bone('eyes',[0,.066,.092]);
 const D:Ring[]=[{c:[0,.056,-.112],r:[0,0],w:on(hips)},{c:[0,.060,-.104],r:[.034,.030,.030],w:on(hips)},{c:[0,.066,-.078],r:[.058,.050,.044],w:on(hips)},{c:[0,.070,-.038],r:[.069,.060,.050],w:on(hips)},{c:[0,.070,.006],r:[.068,.058,.050],w:on(hips)},{c:[0,.066,.042],r:[.055,.047,.042],w:on(hips)},{c:[0,.060,.064],r:[.038,.032,.032],w:[hips,head,.4]}];
 g.tube(D,9,(i,up)=>up<-.55?LEG:mix(SKIN,hex('#5c4231'),soft(0,.9,up)*.6));
 g.tube([{c:[0,.058,.050],r:[.037,.031,.031],w:[hips,head,.6]},{c:[0,.056,.074],r:[.033,.027,.028],w:on(head)},{c:[0,.050,.098],r:[.021,.017,.018],w:on(head)},{c:[0,.047,.120],r:[.0095,.0085,.008],w:on(head)},{c:[0,.049,.130],r:[0,0],w:on(head)}],8,(i,up)=>i===0?FACE2:mix(FACE,FACE2,soft(.35,.95,up)*(i<3?.8:.3)));
 g.tube([{c:[0,.0485,.123],r:[0,0],w:on(head)},{c:[0,.0500,.130],r:[.0078,.0072],w:on(head)},{c:[0,.0500,.137],r:[0,0],w:on(head)}],5,()=>hex('#241a20'));
 for(const s of [-1,1] as const){g.eye([s*.0205,.0655,.0925],[s*.8,.42,.62],.0064,hex('#1b1420'),on(eyes),{pupil:1,n:6});g.tube([{c:[s*.026,.073,.070],r:[.0105,.005,.004],w:on(head)},{c:[s*.034,.088,.068],r:[.008,.004,.003],w:on(head)},{c:[s*.036,.094,.067],r:[0,0],w:on(head)}],4,()=>FACE2);}
 // spines: in rows over the dome, swept back, pale tips; each leans a little its own way
 const rnd=(a:number)=>{const v=Math.sin(a*127.1)*43758.5453;return v-Math.floor(v);};let q=0;for(let i=1;i<D.length;i++){const n=[0,11,17,21,21,18,12][i];for(let m=0;m<2;m++)for(let k=0;k<n;k++){q++;const a=((k+(m?.5:0)+.25+rnd(q)*.3)/n*1.34-.17)*Math.PI,z0=D[i].c[2]+(m?.016:0)+(rnd(q+50)-.5)*.010,c=Math.cos(a),s=Math.sin(a),[w,h,lo]=D[i].r,p:V=[c*w*.94,D[i].c[1]+s*(s>0?h:lo??h)*.94,z0],back=i<2?.55:i<3?.42:.60-.04*i,o=unit([c*(1-back*.3)+(rnd(q+9)-.5)*.24,s+.12,-back+(i<2?-.2:0)+(i>5?.62:0)]),L=.030*(.80+.40*rnd(q+20)),t:V=[p[0]+o[0]*L,p[1]+o[1]*L,p[2]+o[2]*L];
   const e=unit(cross(o,[rnd(q+3)-.5,1,rnd(q+4)-.3])),r=.0062,lo2=hex(q%3?'#5d4231':'#483326'),hi=hex(q%4===1?'#f6e8cc':'#d2b184');g.tri([p[0]-e[0]*r,p[1]-e[1]*r,p[2]-e[2]*r],[p[0]+e[0]*r,p[1]+e[1]*r,p[2]+e[2]*r],t,[lo2,lo2,hi],on(hips));}}
 for(const h of [false,true])for(const s of [1,-1] as const)g.leg((h?'hind':'fore')+(s>0?'L':'R'),hips,h?[[.032,.042,-.062],[.040,.030,-.048],[.040,.014,-.066],[.040,0,-.054]]:[[.030,.040,.030],[.036,.028,.018],[.036,.013,.030],[.036,0,.038]],s,h,[.015,.012,.010,.009,.0085],[.0095,.006,.013],()=>LEG,4,1);
 g.shade(.085,.135);return g.finish('hedgehog',1.3);}

// ------------------------------------------------------------------ the frog: folded long hind legs, gold eyes on top, a throat that breathes
export function frog():Body{const g=new Skin(),GREEN=hex('#6fae3c'),DEEP=hex('#3f7d33'),PALE=hex('#f0ecc0'),BAND=hex('#5b4a26');
 const hips=g.bone('hips',[0,.024,-.026]),head=g.bone('head',[0,.042,.010]),throat=g.bone('throat',[0,.036,.022]),eyes=g.bone('eyes',[0,.066,.026]);
 g.tube([{c:[0,.014,-.047],r:[0,0],w:on(hips)},{c:[0,.018,-.042],r:[.014,.011,.010],w:on(hips)},{c:[0,.027,-.026],r:[.026,.020,.020],w:on(hips)},{c:[0,.036,-.006],r:[.031,.022,.024],w:[hips,head,.35]},{c:[0,.044,.012],r:[.031,.020,.023],w:on(head)},{c:[0,.050,.028],r:[.027,.015,.016],w:on(head)},{c:[0,.053,.042],r:[.016,.008,.009],w:on(head)},{c:[0,.054,.048],r:[0,0],w:on(head)}],9,(i,up,left)=>up<-.3?PALE:up<.05&&i>3?BAND:up>.5&&Math.abs(left)<.28?hex('#a5cf55'):(i*3+Math.round(left*4))%5===0?DEEP:mix(GREEN,DEEP,soft(.4,-.2,up)*.4));
 g.tube([{c:[0,.036,.004],r:[0,0],w:on(throat)},{c:[0,.033,.014],r:[.019,.011,.011],w:on(throat)},{c:[0,.037,.028],r:[.018,.010,.010],w:on(throat)},{c:[0,.046,.040],r:[0,0],w:on(throat)}],7,()=>PALE);
 for(const s of [-1,1] as const){g.tube([{c:[s*.0165,.054,.020],r:[.0100,.0100],w:on(head)},{c:[s*.0185,.064,.022],r:[.0092,.0092],w:on(head)},{c:[s*.0190,.0705,.0225],r:[0,0],w:on(head)}],6,()=>GREEN);g.eye([s*.0262,.0645,.0262],[s,.10,.42],.0074,hex('#e8b63a'),on(eyes),{pupil:.66,tall:1.25,n:7});}
 for(const s of [1,-1] as const)g.leg(s>0?'foreL':'foreR',head,[[.021,.034,.014],[.032,.022,.006],[.028,.008,.022],[.030,0,.030]],s,false,[.0095,.0068,.0058,.005,.0045],[.0085,.0028,.010],t=>t>.8?hex('#8fc24c'):GREEN,5,1);
 for(const s of [1,-1] as const)g.leg(s>0?'hindL':'hindR',hips,[[.018,.022,-.032],[.043,.029,.004],[.030,.010,-.036],[.044,0,.004]],s,true,[.0145,.0108,.0088,.006,.005],[.0105,.0028,.019],(t,u)=>t>.8?hex('#8fc24c'):t>.2&&t<.4||t>.45&&t<.55?DEEP:GREEN,5,.9);
 g.shade(.052,.058);return g.finish('frog',1.75);}

// ------------------------------------------------------------------ the small birds, by the shape of the island's own songbird (../shape.ts), which also lives for them (../life.ts)
/** back, belly, breast, head, beak, leg, wing, bar, wing tip, tail, cheek */
export const BIRDS={robin:['#8a7758','#f1e9da','#e06f30','#7d6b4e','#4c4540','#75584a','#93805f','#7a6749','#6a573f','#77664a','#e27a3c'],
 cock:['#8f6240','#d8cdbd','#5a4a42','#8d8a86','#3e3a3e','#8a6552','#a06b41','#f1e6d2','#5c4634','#6d553f','#efe6d8'],hen:['#9b7f5c','#e0d4bf','#cdbfa6','#a08a68','#8a6b4a','#8a6552','#a5865e','#efe2c8','#6d5740','#7d674c','#d9c9ab']} as const;
export function bird(look:readonly string[]):Body{const g=new Skin(),S=SONGBIRD,C=look.map(hex),body=g.bone('hips',[0,S.leg.hip,S.leg.z]),head=g.bone('head',[0,S.neck[0],S.neck[1]]),fold=g.bone('fold',[0,S.wing.at[1],S.wing.at[2]]),tail=g.bone('tail',[0,S.tail.y,S.tail.z]);
 const R=S.rings,at=(z:number,y:number,w:number,h:number,n:number):Ring=>({c:[0,y,z],r:[w,h],w:[body,head,n]}),f=R[0],l=R[R.length-1];
 g.tube([{c:[0,f[1],f[0]-.006],r:[0,0],w:on(body)},...R.map(r=>at(r[0],r[1],r[2],r[3],r[5])),{c:[0,l[1],l[0]+.006],r:[0,0],w:on(head)}],7,(i,up,left)=>{const k=i-1;if(k>=5)return up<-.2?(look===BIRDS.cock?C[2]:C[10]):Math.abs(left)>.6&&up<.35?C[10]:C[3];if(k>=3)return up<.1?C[2]:k>3?C[3]:C[0];return up<-.1?C[1]:C[0];});
 {const y=l[1],z=l[0]+.002,b=S.beak;g.tube([{c:[0,y,z],r:[b.w*1.1,b.h],w:on(head)},{c:[0,y-b.down,z+b.len],r:[0,0],w:on(head)}],4,()=>C[4]);}
 for(const s of [-1,1] as const){const [ex,ey,ez]=S.eye as V;g.eye([s*(ex+.0025),ey,ez],[s,.12,.25],S.eyeR*1.05,C[4],on(head),{pupil:1,n:6});}
 const W=S.wing;for(const s of [-1,1] as const){/* folded: a long drop along the side */const x=(u:number)=>s*(W.hug*(.72+.34*Math.sin(Math.PI*(.15+.75*u))-.22*u)),P=(u:number,h:number):V=>[x(u)+(h>.5?-s*.010:0),W.at[1]-W.drop*(h>.5?-.25:.85)*(1-.55*u)-.012*u,W.at[2]+.018-u*W.fold],q=[P(0,.4),P(.12,1),P(.12,0),P(.5,1),P(.5,0),P(1,.5)],c=[C[6],C[6],C[6],C[7],C[6],C[8]],T=(a:number,b:number,d:number)=>s>0?g.tri(q[a],q[b],q[d],[c[a],c[b],c[d]],on(fold)):g.tri(q[a],q[d],q[b],[c[a],c[d],c[b]],on(fold));T(0,2,1);T(1,2,3);T(3,2,4);T(3,4,5);
  /* open: three feathered fingers of one sheet */const b=g.bone(s>0?'wingL':'wingR',[s*W.at[0]*.7,W.at[1],W.at[2]]),O=(u:number,v:number):V=>[s*(W.at[0]*.6+u*W.span),W.at[1]+Math.sin(u*Math.PI)*.010,W.at[2]+.022+(u<.4?u*.05:.02-(u-.4)*.07)-v*W.chord*[1,1,.92,.45][Math.round(u*3)]];for(let i=0;i<3;i++){const [a,d,e,h]=[O(i/3,0),O(i/3,1),O((i+1)/3,0),O((i+1)/3,1)],c1=C[6],c2=C[i===2?8:7],c3=C[i>0?8:6],w=on(b);if(s>0){g.tri(a,e,d,[c1,i===2?C[8]:c1,c3],w);g.tri(d,e,h,[c3,i===2?C[8]:c1,c2],w);}else{g.tri(a,d,e,[c1,c3,i===2?C[8]:c1],w);g.tri(d,h,e,[c3,c2,i===2?C[8]:c1],w);}}}
 {const t=S.tail,y=t.y+.002,z=t.z;for(const s of [-1,1])g.tri([0,y+.003,z+.012],s>0?[t.w*.95,y-t.down,z-t.len]:[0,y,z-t.len*.94],s>0?[0,y,z-t.len*.94]:[-t.w*.95,y-t.down,z-t.len],C[9],on(tail));}
 for(const s of [1,-1] as const){const b=g.bone(s>0?'legL':'legR',[s*S.leg.x,S.leg.hip,S.leg.z]),x=s*S.leg.x,z=S.leg.z;g.tube([{c:[x,S.leg.hip+.01,z],r:[.004,.004],w:on(b)},{c:[x,.004,z],r:[.0026,.0026],w:on(b)}],3,()=>C[5]);for(const a of [-.5,.5,Math.PI]){const c=Math.cos(a),q=Math.sin(a),L=S.leg.foot*(a>1?.6:1);g.tri([x-c*.0035,.003,z+q*.0035],[x+q*L,.003,z+c*L],[x+c*.0035,.003,z-q*.0035],C[5],on(b));}}
 g.shade(.045,.062);return g.finish('bird',1.25);}
