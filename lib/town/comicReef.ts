/**
 * Reef kit for the comic look (Nov 28 2026; owner, on the coral seen through the sea and in the dive view: "fix the coral to match
 * the style and also have it kind of blurred since it's in the water"). The shipped reef is low-poly on purpose (flat facets, thin
 * stick fans, spiky blades); under the comic look those read as faceted lumps. This kit is the same reef drawn the comic way:
 * ROUND forms with SMOOTH normals (so the banded light and the baked sun side give soft painted bands, never facets), thick
 * rounded coral arms, domes with painted meanders, bowls and plates with pale rims, solid scalloped sea fans, fat tube sponges,
 * anemones, soft ribbons for sea grass and kelp, puffy sea stars and urchins, and one harmonious palette (`comicCoral`: pink,
 * coral-orange, yellow, violet, a teal accent; `comicRock`: cool blue-violet stone).
 *
 * Contract (the plant / prop kit rules of docs/comic-style.md, for things under water):
 *  - every piece is ONE non-indexed geometry with `position`, `normal` (creased-smooth), `color` (the paint: three soft tones by
 *    height and by what faces up) and `aSway` (0 rigid .. 1 at the tips: the existing vertex-shader sway reads it, no CPU);
 *  - base on y = 0, sizes passed in metres, deterministic from the caller's seeded `r()`;
 *  - the callers keep their own merging / instancing, footprints and colliders: fishing seabeds (`fishing/underwater.ts`: one merged
 *    mesh per spot), the clear-water window and the dive shoal preview (`clearKit()`: four instanced shapes, the instance colour
 *    is the hue), the dive room (`graphics/diveRoom.ts`: one merged static draw + one swaying draw; `seqPaint` hands a piece's
 *    paint to its `Merge`).
 * Nothing here runs without `?look=comic` (every caller is gated on `comicOn()`); the shipped reef is untouched. Pure three.js.
 */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type Rng=()=>number;
const PI=Math.PI,WHITE=new T.Color(1,1,1),COOL=new T.Color('#4a4a8c');
const hsl={h:0,s:0,l:0};
/** The reef's hue families (degrees): pink, coral, orange, yellow, violet, lilac, teal (the one cool accent). */
export const REEF_HUES=[338,10,26,46,266,292,174] as const;
/** The kit's own palette (callers without a theme colour: the clear window's default mix). */
export const REEF_PALETTE={coral:['#f2709c','#ff8a6b','#f6a04d','#f4c84e','#a07ae0','#c877d6','#ff9fb6','#f47c5a','#e85f8e','#8f8ae6','#4cc3b4','#ffc46a'],
 rock:['#6f7fa6','#8390b4','#5f6f9a'],grass:['#5fb07a','#79c27a','#4fa58c'],kelp:['#5f9a4a','#b8c84e']} as const;
/** A theme's coral colour → the comic reef palette: its hue drawn to the nearest family, saturated, mid-light (never muddy). */
export function comicCoral(c:T.Color,out=new T.Color()):T.Color{
 c.getHSL(hsl);if(hsl.s<.12)return out.copy(c).lerp(new T.Color('#ffe9f0'),.5);// whites stay pale (bleached / bubble coral)
 const h=hsl.h*360;let best=REEF_HUES[0] as number,bd=999;for(const q of REEF_HUES){const d=Math.abs(((h-q+540)%360)-180);if(d<bd){bd=d;best=q;}}
 const dh=((best-h+540)%360)-180,nh=((h+dh*.7+360)%360)/360;
 return out.setHSL(nh,Math.min(.86,Math.max(.6,hsl.s*1.12)),Math.min(.68,Math.max(.54,hsl.l)));
}
/** A theme's rock colour → cool painted stone (blue-violet grey, mid value). */
export function comicRock(c:T.Color,out=new T.Color()):T.Color{c.getHSL(hsl);return out.setHSL(.63+.04*Math.sin(hsl.h*17),.2,Math.min(.6,Math.max(.44,hsl.l+.08)));}
/** Sea grass / kelp greens: fresh, a little toward teal. */
export function comicGreen(c:T.Color,out=new T.Color()):T.Color{c.getHSL(hsl);const h=hsl.h*360;return out.setHSL((h<70?70+(h-70)*.4:h>165?165:h)/360,Math.min(.6,Math.max(.4,hsl.s)),Math.min(.6,Math.max(.4,hsl.l)));}

// ---- geometry helpers -------------------------------------------------------------------------------------------------------------
/** Creased-smooth normals for a non-indexed position array: every vertex takes the area-weighted normals of the faces that share
 *  its position and lie within the crease angle of its own face (a box edge stays an edge, a blob or a tube shades round). */
export function smoothNormals(pos:ArrayLike<number>,creaseCos=.26):Float32Array{
 const n=pos.length/3,tri=n/3,fn=new Float32Array(tri*3),fu=new Float32Array(tri*3),out=new Float32Array(n*3),at=new Map<number,number[]>();
 for(let t=0;t<tri;t++){const i=t*9,ax=pos[i+3]-pos[i],ay=pos[i+4]-pos[i+1],az=pos[i+5]-pos[i+2],bx=pos[i+6]-pos[i],by=pos[i+7]-pos[i+1],bz=pos[i+8]-pos[i+2];
  const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,l=Math.hypot(x,y,z)||1;fn[t*3]=x;fn[t*3+1]=y;fn[t*3+2]=z;fu[t*3]=x/l;fu[t*3+1]=y/l;fu[t*3+2]=z/l;}
 for(let v=0;v<n;v++){const k=(Math.round(pos[v*3]*2000)*73856093)^(Math.round(pos[v*3+1]*2000)*19349663)^(Math.round(pos[v*3+2]*2000)*83492791);const a=at.get(k);if(a)a.push(v);else at.set(k,[v]);}
 for(const list of at.values())for(const v of list){const t=(v/3|0)*3;let x=0,y=0,z=0;
  for(const w of list){const q=(w/3|0)*3;if(fu[t]*fu[q]+fu[t+1]*fu[q+1]+fu[t+2]*fu[q+2]>=creaseCos){x+=fn[q];y+=fn[q+1];z+=fn[q+2];}}
  const l=Math.hypot(x,y,z)||1;out[v*3]=x/l;out[v*3+1]=y/l;out[v*3+2]=z/l;}
 return out;
}
/** Any geometry → non-indexed with creased-smooth normals (the dive room smooths its own low-poly pieces with this: same
 *  triangles, round shading). Other attributes are dropped (the callers paint afterwards). */
export function comicSmooth(g:T.BufferGeometry,creaseCos=.26):T.BufferGeometry{
 const src=g.index?g.toNonIndexed():g,p=src.getAttribute('position').array as ArrayLike<number>,out=new T.BufferGeometry();
 out.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(p),3));out.setAttribute('normal',new T.BufferAttribute(smoothNormals(p,creaseCos),3));
 if(src!==g)src.dispose();g.dispose();return out;
}
/** Build switches: `two` false where the caller's material is double-sided (the dive room's swaying draw): ribbons and fans then
 *  carry one winding (half the triangles). */
export const KIT={two:true,sides:4};// `sides`: the arms' cross-section (4 from the play camera; the dive room asks for 5 off phones)
type Paint=(out:T.Color,p:T.Vector3,n:T.Vector3,k:number)=>void;
const P=new T.Vector3(),N=new T.Vector3(),CC=new T.Color();
/** Positions → a painted piece. `sway`: weight by height (k^1.4) or a function; `two`: both windings (ribbons, fans: the reef
 *  materials cull back faces). */
function piece(pos:number[],paint:Paint,sway:number|((p:T.Vector3,k:number)=>number)=0,two=false,creaseCos=.26):T.BufferGeometry{
 let a=pos;if(two&&KIT.two){a=pos.slice();for(let i=0;i<pos.length;i+=9)a.push(pos[i],pos[i+1],pos[i+2],pos[i+6],pos[i+7],pos[i+8],pos[i+3],pos[i+4],pos[i+5]);}
 const n=a.length/3,nor=smoothNormals(a,creaseCos),col=new Float32Array(n*3),sw=new Float32Array(n);let lo=Infinity,hi=-Infinity;
 for(let i=0;i<n;i++){const y=a[i*3+1];if(y<lo)lo=y;if(y>hi)hi=y;}const h=Math.max(.001,hi-lo);
 for(let i=0;i<n;i++){P.set(a[i*3],a[i*3+1],a[i*3+2]);N.set(nor[i*3],nor[i*3+1],nor[i*3+2]);const k=(P.y-lo)/h;paint(CC,P,N,k);col[i*3]=CC.r;col[i*3+1]=CC.g;col[i*3+2]=CC.b;
  sw[i]=typeof sway==='number'?sway*Math.pow(k,1.4):sway(P,k);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));
 g.setAttribute('color',new T.BufferAttribute(col,3));g.setAttribute('aSway',new T.BufferAttribute(sw,1));g.userData.comicReef=true;return g;
}
const M4=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),V=new T.Vector3(),S=new T.Vector3();
/** Move a painted piece (positions and normals). */
export const place=(g:T.BufferGeometry,x:number,y:number,z:number,ry=0,s=1,sy=s)=>g.applyMatrix4(M4.compose(V.set(x,y,z),Q.setFromEuler(E.set(0,ry,0)),S.set(s,sy,s)));
export const mergePieces=(parts:T.BufferGeometry[])=>{const g=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());g.userData.comicReef=true;return g;};
const xform=(pos:number[],x:number,y:number,z:number,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>{M4.compose(V.set(x,y,z),Q.setFromEuler(E.set(rx,ry,rz)),S.set(sx,sy,sz));
 for(let i=0;i<pos.length;i+=3){V.set(pos[i],pos[i+1],pos[i+2]).applyMatrix4(M4);pos[i]=V.x;pos[i+1]=V.y;pos[i+2]=V.z;}return pos;};
/** A profile [radius, y][] (from the foot up the outside, over the top, to the centre) turned round the y axis. A last radius of
 *  0 closes the top with a fan. Faces look outward. */
function revolve(profile:[number,number][],seg:number,warp?:(a:number,i:number)=>number):number[]{
 const out:number[]=[],pt=(i:number,j:number)=>{const a=j/seg*PI*2,rr=profile[i][0]*(warp?warp(a,i):1);return [rr*Math.cos(a),profile[i][1],-rr*Math.sin(a)];};
 for(let i=0;i<profile.length-1;i++)for(let j=0;j<seg;j++){const a=pt(i,j),b=pt(i,j+1),c=pt(i+1,j),d=pt(i+1,j+1);
  if(profile[i+1][0]===0)out.push(...a,...b,0,profile[i+1][1],0);else if(profile[i][0]===0)out.push(0,profile[i][1],0,...d,...c);else out.push(...a,...b,...c,...b,...d,...c);}
 return out;
}
const U=new T.Vector3(),W=new T.Vector3(),D=new T.Vector3(),REF=new T.Vector3();
/** A round tube along a polyline, radius per point, with a rounded tip (a fan to a point one radius past the end). */
function sweep(pts:T.Vector3[],rad:number[],seg:number,tip=true):number[]{
 const out:number[]=[],rings:number[][][]=[];D.copy(pts[pts.length-1]).sub(pts[0]).normalize();REF.set(Math.abs(D.z)>.8?1:0,0,Math.abs(D.z)>.8?0:1);
 for(let i=0;i<pts.length;i++){D.copy(pts[Math.min(i+1,pts.length-1)]).sub(pts[Math.max(i-1,0)]).normalize();U.crossVectors(D,REF).normalize();W.crossVectors(D,U);
  const ring:number[][]=[];for(let j=0;j<=seg;j++){const a=j/seg*PI*2,c=Math.cos(a)*rad[i],s=Math.sin(a)*rad[i];ring.push([pts[i].x+U.x*c+W.x*s,pts[i].y+U.y*c+W.y*s,pts[i].z+U.z*c+W.z*s]);}rings.push(ring);}
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<seg;j++){const a=rings[i][j],b=rings[i][j+1],c=rings[i+1][j],d=rings[i+1][j+1];out.push(...a,...b,...c,...b,...d,...c);}
 if(tip){const L=pts.length-1,ap=[pts[L].x+D.x*rad[L]*.7,pts[L].y+D.y*rad[L]*.7,pts[L].z+D.z*rad[L]*.7]/* a blunt, rounded end (not a spike) */;for(let j=0;j<seg;j++)out.push(...rings[L][j],...rings[L][j+1],...ap);}
 return out;
}
const sstep=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
/** Three soft painted tones from one colour: a cool shade at the foot, the body colour, a pale lit band on top and on what faces up. */
function bands(base:T.Color,e1=.3,e2=.72,up=.3):Paint{
 const lo=base.clone().multiplyScalar(.62).lerp(COOL,.16),hi=base.clone().lerp(WHITE,.4);
 return (out,p,n,k)=>{const q=k*(1-up)+Math.max(0,n.y)*up;out.copy(lo).lerp(base,sstep(e1-.07,e1+.07,q)).lerp(hi,sstep(e2-.07,e2+.07,q));};
}

// ---- pieces -----------------------------------------------------------------------------------------------------------------------
/** A rounded boulder (about `s` m in radius, `flat` its height share), lumpy but smooth; an optional growth colour on top
 *  (algae / coralline crust) as a soft painted cap. seg x rings: 8 x 4 = 56 triangles, 10 x 5 = 90. */
export function boulder(r:Rng,s:number,col:T.Color,growth:T.Color|null=null,flat=.6,seg=8,rings=4):T.BufferGeometry{
 const prof:[number,number][]=[],o1=r()*6,o2=r()*6,o3=r()*6;for(let i=0;i<=rings;i++){const a=-.32+(PI/2+.32)*i/rings;prof.push([i===rings?0:Math.cos(a),Math.sin(a)]);}
 const pos=revolve(prof,seg);
 for(let i=0;i<pos.length;i+=3){const x=pos[i],y=pos[i+1],z=pos[i+2],d=1+.16*Math.sin(x*2.1+o1)*Math.sin(z*1.9+o2)+.1*Math.sin(y*3.1+x*1.3+o3);pos[i]=x*d*s*(1+.18*Math.sin(o1));pos[i+1]=(Math.max(-.2,y)*d+.2)*s*flat;pos[i+2]=z*d*s;}
 xform(pos,0,0,0,0,r()*6,0);
 const body=bands(col,.26,.66,.45),top=growth?growth.clone().lerp(col,.25):null;
 return piece(pos,(out,p,n,k)=>{body(out,p,n,k);if(top){const m=sstep(.45,.75,n.y)*sstep(-.2,.35,Math.sin(p.x*3.1/s+o2)*Math.sin(p.z*2.7/s+o1)+.25);out.lerp(top,m*.7);}});
}
/** Brain / dome coral: a low dome with painted meanders (pale ridges, darker valleys). 8 x 4: 56 triangles. */
export function brain(r:Rng,s:number,c:T.Color,seg=8,rings=4):T.BufferGeometry{
 const prof:[number,number][]=[];for(let i=0;i<=rings;i++){const a=-.12+(PI/2+.12)*i/rings;prof.push([i===rings?0:Math.cos(a)*s,(Math.sin(a)*.72+.08)*s]);}
 const o=r()*6,k9=7/s,body=bands(c,.24,.7,.4),dark=c.clone().multiplyScalar(.7).lerp(COOL,.1);
 return piece(xform(revolve(prof,seg),0,0,0,0,r()*6,0),(out,p,n,k)=>{body(out,p,n,k);const m=Math.sin(p.x*k9+Math.sin(p.z*k9*.8+o)*1.7+p.y*k9*.5);if(m<-.25)out.lerp(dark,.55);});
}
/** Branching coral with thick rounded arms: `n` arms that bend outward and fork once, pale tips. ~32 triangles an arm (4 sides). */
export function branch(r:Rng,h:number,c:T.Color,n=3+Math.floor(r()*2),thick=.11,upright=0,sway=0,spread=1,fork=.85,sides=KIT.sides):T.BufferGeometry{
 const pos:number[]=[],rad=h*thick;
 for(let i=0;i<n;i++){const a=i/n*PI*2+r()*.9,lean=(.28+r()*.3)*(1-upright*.6)*spread,len=h*(.72+r()*.3),dx=Math.cos(a),dz=Math.sin(a);
  const p0=new T.Vector3(dx*rad*.5,0,dz*rad*.5),p1=new T.Vector3(dx*len*lean*.28,len*.5,dz*len*lean*.28),p2=new T.Vector3(dx*len*lean*.9,len*.96,dz*len*lean*.9);// bends outward as it rises
  pos.push(...sweep([p0,p1,p2],[rad,rad*.74,rad*.46],sides));
  if(r()<fork){const a2=a+(r()<.5?1:-1)*(.9+r()*.5),l2=len*(.34+r()*.14),q=p1.clone().lerp(p2,.1),q2=new T.Vector3(q.x+Math.cos(a2)*l2*.55,q.y+l2,q.z+Math.sin(a2)*l2*.55);pos.push(...sweep([q,q2],[rad*.6,rad*.36],sides));}}
 return piece(pos,bands(c,.22,.78,.15),sway,false,sides<4?-.6:-.35);// a square arm shades round (its 90 degree edges are inside the crease angle)
}
/** Staghorn: more, straighter antlers that fork high, with very pale tips. */
export const stag=(r:Rng,h:number,c:T.Color)=>branch(r,h,c,4+Math.floor(r()*2),.075,.8);
/** Sea fan: ONE solid scalloped plate, gently cupped, on a short stalk: concentric painted bands (dark foot, body, pale rim) and
 *  faint veins. Both windings. 2 x (8 + 16) = 48 triangles. Sways. */
export function fan(r:Rng,h:number,c:T.Color,seg=10,rings=3):T.BufferGeometry{
 const pos:number[]=[],o=r()*6,foot=h*.14,W2=h*.62,cup=(x:number,y:number)=>(x/W2)*(x/W2)*h*.16+Math.sin(x*6/h+o)*h*.03*(y/h);
 const pt=(j:number,rr:number)=>{const a=PI*(-.08+1.16*j/seg),sc=rr>=1?(j%2?.93:1)*(1-.12*Math.abs(Math.cos(a))):1,x=Math.cos(a)*rr*sc*W2,y=foot+(Math.sin(a)*.5+.5)*rr*sc*(h-foot)/1.0*(.62+.38*Math.sin(Math.max(0,a)));return [x,Math.max(foot*.5,y),cup(x,y)];};
 for(let j=0;j<seg;j++){pos.push(0,foot*.5,0,...pt(j,.45),...pt(j+1,.45));for(const [r0,r1] of rings>2?[[.45,.78],[.78,1]]:[[.45,1]])pos.push(...pt(j,r0),...pt(j,r1),...pt(j+1,r1),...pt(j,r0),...pt(j+1,r1),...pt(j+1,r0));}
 pos.push(-h*.04,0,0,h*.04,0,0,0,foot*.7,0);
 xform(pos,0,0,0,0,r()*PI,0);const lo=c.clone().multiplyScalar(.6).lerp(COOL,.16),hi=c.clone().lerp(WHITE,.45),vein=c.clone().multiplyScalar(.8);
 return piece(pos,(out,p,n,k)=>{out.copy(lo).lerp(c,sstep(.16,.3,k)).lerp(hi,sstep(.74,.88,k));if(k>.3&&k<.74&&Math.sin(Math.atan2(p.y-foot*.5,Math.hypot(p.x,p.z))*14)>.55)out.lerp(vein,.5);},.55,true,.1);
}
/** Barrel / vase sponge: a fat flared cup with a rounded lip and a dark well. 7 sides: 49 triangles. */
export function barrel(r:Rng,h:number,c:T.Color,seg=7):T.BufferGeometry{
 const t=h*.42,b=h*.26,prof:[number,number][]=[[b,0],[b*1.3,h*.4],[t,h],[t*.72,h*.96],[0,h*.5]],body=bands(c,.25,.8,.1),well=c.clone().multiplyScalar(.3).lerp(COOL,.3);
 return piece(xform(revolve(prof,seg),0,0,0,0,r()*6,0),(out,p,n,k)=>{if(Math.hypot(p.x,p.z)<t*.74&&k>.45&&n.y>-.2&&p.y<h*.985)out.copy(well);else body(out,p,n,k);});
}
/** Plate / mushroom coral: a low ridged cap lying on the sand, pale rim. 10 sides: 50 triangles. */
export function plate(r:Rng,s:number,c:T.Color,seg=10):T.BufferGeometry{
 const prof:[number,number][]=[[s*.92,0],[s,s*.07],[s*.6,s*.2],[0,s*.26]],sz=.8+r()*.3,body=bands(c,.2,.6,.2),rim=c.clone().lerp(WHITE,.5),dark=c.clone().multiplyScalar(.74);
 return piece(xform(revolve(prof,seg,(a)=>1+.05*Math.cos(a*seg*.5)),0,0,0,0,r()*6,0,1,1,sz),(out,p,n,k)=>{body(out,p,n,k);const a=Math.atan2(p.z,p.x);if(Math.cos(a*seg*1.5)<-.2)out.lerp(dark,.45);if(k<.3)out.lerp(rim,.6);});
}
/** Table coral: a thick bowl on a stalk, pale growing rim, shaded underside. 8 sides: 56 triangles. */
export function table(r:Rng,s:number,c:T.Color,seg=8,topY=.62):T.BufferGeometry{
 const y=s*topY,prof:[number,number][]=[[s*.1,0],[s*.08,y*.62],[s*.86,y*.88],[s,y*1.02],[0,y]]/* a level top (one fan): one tone under the banded light, painted dark middle to pale rim */,o=r()*6;
 const lo=c.clone().multiplyScalar(.56).lerp(COOL,.2),hi=c.clone().lerp(WHITE,.45),mid=c.clone();
 return piece(xform(revolve(prof,seg,(a,i)=>i>1?1+.07*Math.sin(a*3+o):1)/* a wavy rim */,0,0,0,0,r()*6,0),(out,p,n)=>{const rr=Math.hypot(p.x,p.z)/s;if(n.y<.1)out.copy(lo).lerp(mid,sstep(.6,1,rr)*.5);else out.copy(lo).lerp(mid,.35).lerp(hi,sstep(.5,.9,rr));});
}
/** Anemone: a fat foot and a crown of thick tentacles with pale tips (they sway). 6 tentacles: ~100 triangles. */
export function anemone(r:Rng,s:number,c:T.Color,foot:T.Color,n=6,lite=false):T.BufferGeometry[]{
 const pos:number[]=[],fr=s*.3;
 for(let i=0;i<n;i++){const a=i/n*PI*2+r()*.4,t=.3+r()*.35,dx=Math.cos(a),dz=Math.sin(a),len=s*(.75+r()*.3);
  const q0=new T.Vector3(dx*fr*.5,fr*.5,dz*fr*.5),q1=new T.Vector3(dx*(fr*.5+len*t*.5),fr*.5+len*.55,dz*(fr*.5+len*t*.5)),q2=new T.Vector3(dx*(fr*.5+len*t),fr*.5+len,dz*(fr*.5+len*t));
  pos.push(...(lite?sweep([q0,q2],[s*.075,s*.045],3):sweep([q0,q1,q2],[s*.075,s*.06,s*.045],3)));}
 return [piece(pos,bands(c,.2,.7,.05),.85,false,-.6),piece(revolve(lite?[[fr,0],[fr*.8,fr*.55],[0,fr*.7]]:[[fr*.9,0],[fr,fr*.35],[fr*.7,fr*.62],[0,fr*.7]],6),bands(foot,.3,.75,.3))];
}
/** Tube sponges: three or four fat tubes with a rounded lip and a dark well. 6 sides: 30 triangles a tube. */
export function tube(r:Rng,h:number,c:T.Color,n=3+Math.floor(r()*2),spread=.2):T.BufferGeometry{
 const pos:number[]=[],wells:[number,number,number,number][]=[];
 for(let i=0;i<n;i++){const rr=h*(.11+r()*.05),hh=h*(.55+r()*.5),a=i/n*PI*2+r(),d=i?h*spread*(.7+r()*.6):0,x=Math.cos(a)*d,z=Math.sin(a)*d;wells.push([x,z,rr,hh]);
  pos.push(...xform(revolve([[rr*.85,0],[rr*1.12,hh],[rr*.7,hh*.97],[0,hh*.8]],6),x,0,z,(r()-.5)*.2,r()*6,(r()-.5)*.2));}
 const body=bands(c,.25,.8,.1),well=c.clone().multiplyScalar(.28).lerp(COOL,.3);
 return piece(pos,(out,p,n2,k)=>{body(out,p,n2,k);for(const [x,z,rr,hh] of wells)if(Math.hypot(p.x-x,p.z-z)<rr*.78&&p.y>hh*.7&&p.y<hh*.985){out.copy(well);break;}});
}
/** Soft coral: fat swaying fingers (thick arms, loose). */
export const soft=(r:Rng,h:number,c:T.Color)=>branch(r,h,c,3+Math.floor(r()*2),.06,.2,.9,1.5,0,3);// three-sided, no forks: 15 triangles a finger
/** Bubble coral: a mound of soft round heads. 5 heads x 6 x 3: ~150 triangles (use sparingly). */
export function bubble(r:Rng,s:number,c:T.Color,n=4):T.BufferGeometry{
 const pos:number[]=[];for(let k=0;k<n;k++){const a=k/n*6.28+r(),d=k?s*(.42+r()*.2):0,rr=s*(k?.36+r()*.14:.5);pos.push(...xform(revolve([[rr,0],[rr*.95,rr*.45],[rr*.55,rr*.82],[0,rr*.95]],6),Math.cos(a)*d,0,Math.sin(a)*d));}
 return piece(pos,bands(c,.2,.62,.5));
}
/** Sea grass: soft ribbons (a leaf-shaped blade: wider at two thirds, a short round tip), leaning apart. 6 triangles a blade. */
export function grass(r:Rng,h:number,base:T.Color,tip:T.Color,n=4+Math.floor(r()*2),spread=.1):T.BufferGeometry{
 const pos:number[]=[];
 for(let i=0;i<n;i++){const a=r()*PI*2,x=Math.cos(a)*spread*r(),z=Math.sin(a)*spread*r(),hh=h*(.6+r()*.5),w=h*(.05+r()*.025),lx=Math.cos(a)*hh*(.1+r()*.22),lz=Math.sin(a)*hh*(.1+r()*.22),ca=Math.cos(a+1.57),sa=Math.sin(a+1.57);
  const b0=[x-ca*w,0,z-sa*w],b1=[x+ca*w,0,z+sa*w],m0=[x+lx*.5-ca*w*1.25,hh*.68,z+lz*.5-sa*w*1.25],m1=[x+lx*.5+ca*w*1.25,hh*.68,z+lz*.5+sa*w*1.25],tp=[x+lx,hh,z+lz];
  pos.push(...b0,...b1,...m1,...b0,...m1,...m0,...m0,...m1,...tp);}
 const mid=base.clone().lerp(tip,.5);
 return piece(pos,(out,p,n2,k)=>{out.copy(base).lerp(mid,sstep(.25,.4,k)).lerp(tip,sstep(.7,.85,k));},1,true,.1);
}
/** Kelp: two or three wide wavy ribbons with round leaves, pale tops. */
export function kelp(r:Rng,h:number,base:T.Color,tip:T.Color,strands=2+Math.floor(r()*2),seg=5):T.BufferGeometry{
 const pos:number[]=[];
 for(let s=0;s<strands;s++){const a=r()*PI*2,ox=Math.cos(a)*.16*r(),oz=Math.sin(a)*.16*r(),w=.06+r()*.03,hh=h*(.65+r()*.35);let yaw=r()*PI;
  for(let i=0;i<seg;i++){const y0=hh*i/seg,y1=hh*(i+1)/seg,b0=Math.sin(i*1.1+a)*.09,b1=Math.sin((i+1)*1.1+a)*.09,y2=yaw+.3,w0=w*(1-.5*i/seg),w1=w*(1-.5*(i+1)/seg),c0=Math.cos(yaw)*w0,s0=Math.sin(yaw)*w0,c1=Math.cos(y2)*w1,s1=Math.sin(y2)*w1;
   if(i===seg-1)pos.push(ox-c0+b0,y0,oz-s0,ox+c0+b0,y0,oz+s0,ox+b1,y1,oz);else pos.push(ox-c0+b0,y0,oz-s0,ox+c0+b0,y0,oz+s0,ox+c1+b1,y1,oz+s1,ox-c0+b0,y0,oz-s0,ox+c1+b1,y1,oz+s1,ox-c1+b1,y1,oz-s1);
   if(i%2===1&&i<seg-1){const dir=i%4===1?1:-1,lx=ox+b1+dir*Math.cos(yaw)*w1,lz=oz+dir*Math.sin(yaw)*w1,ex=dir*Math.cos(yaw)*.2,ez=dir*Math.sin(yaw)*.2;pos.push(lx,y1-.05,lz,lx+ex,y1+.06,lz+ez,lx,y1+.12,lz);}
   yaw=y2;}}
 const mid=base.clone().lerp(tip,.45);
 return piece(pos,(out,p,n2,k)=>{out.copy(base).lerp(mid,sstep(.3,.45,k)).lerp(tip,sstep(.78,.9,k));},1,true,.1);
}
/** Sea star: five puffy arms, a raised middle, pale spots along the arms. 10 triangles. */
export function star(r:Rng,s:number,c:T.Color):T.BufferGeometry{
 const pos:number[]=[];for(let q=0;q<10;q++){const a0=q/10*PI*2,a1=(q+1)/10*PI*2,r0=q%2?s*.42:s,r1=q%2?s:s*.42;pos.push(0,s*.3,0,Math.cos(a1)*r1,0,Math.sin(a1)*r1,Math.cos(a0)*r0,0,Math.sin(a0)*r0);}
 xform(pos,0,0,0,0,r()*6,0);const hi=c.clone().lerp(new T.Color('#fff0d8'),.5),lo=c.clone().multiplyScalar(.8);
 return piece(pos,(out,p)=>{const rr=Math.hypot(p.x,p.z)/s;out.copy(hi).lerp(c,sstep(.05,.4,rr)).lerp(lo,sstep(.8,1,rr));},0,false,-1);
}
/** Urchin: a round body and a crown of spines (three triangles each). 42 triangles. */
export function urchin(r:Rng,body:T.Color,tip:T.Color,s=.07):T.BufferGeometry{
 const pos=revolve([[s,0],[s*.92,s*.7],[0,s*1.1]],6);
 for(let i=0;i<8;i++){const a=r()*6.28,t=.25+r()*1.1,dx=Math.cos(a)*Math.sin(t),dz=Math.sin(a)*Math.sin(t),dy=Math.cos(t);pos.push(...sweep([new T.Vector3(dx*s*.8,s*.5+dy*s*.4,dz*s*.8),new T.Vector3(dx*s*2.3,s*.5+dy*s*1.9,dz*s*2.3)],[s*.16,0],3,false).filter((_,k)=>k%18<9));}
 return piece(pos,(out,p)=>{out.copy(body).lerp(tip,sstep(s*1.1,s*2.2,Math.hypot(p.x,p.y-s*.5,p.z)));});
}

// ---- the instanced kit (clear-water window, dive shoal preview) --------------------------------------------------------------------
export type ReefKitKind='mound'|'branch'|'fan'|'grass';
/** Four formation shapes painted in a light neutral (the instance colour gives the hue), base at y 0, about 1 m across: a round
 *  boulder coral with tube sponges on it, a thick branching coral with a small dome beside it, a sea fan with soft fingers, a tuft
 *  of ribbon sea grass. Same attributes as the shipped kit (underwater.ts clearReefKit). */
export function clearKit():Record<ReefKitKind,T.BufferGeometry>{
 let s=7;const r:Rng=()=>{s=(s*16807)%2147483647;return (s-1)/2147483646;};
 const g=new T.Color('#dcdcdc'),gd=new T.Color('#bdbdbd');
 // Seen from the play camera (steeply from above): a "bommie" of meander domes, a spread of thick arms, stacked table corals
 // (round discs with a dark middle and a pale rim; a standing fan is a thin line from up there), a tuft of ribbons.
 const mound=mergePieces([brain(r,.5,g,12,4),place(brain(r,.26,g,7,3),.5,0,.2),place(tube(r,.42,g,2,.16),-.1,.2,.42)]);// 12 sides: a round outline at 2-3 x its size
 const branchG=mergePieces([branch(r,.74,g,4,.15,0,0,1.5),place(branch(r,.44,g,3,.16,0,0,1.4),.4,0,-.26),place(brain(r,.2,g,6,3),-.36,0,.3)]);
 const fanG=mergePieces([table(r,.52,g,9,.6),place(table(r,.32,g,7,.5),.52,0,.36)]);
 const grassG=mergePieces([grass(r,.6,gd,new T.Color('#f4f4f4'),4,.12),place(grass(r,.5,gd,new T.Color('#f4f4f4'),2,.1),.26,0,.16)]);
 return {mound,branch:branchG,fan:fanG,grass:grassG};
}
/** A `Merge.add` painter (graphics/diveWreck.ts) that hands back a kit piece's own paint, vertex by vertex, in order. */
export function seqPaint(g:T.BufferGeometry):()=>[number,number,number]{const c=g.getAttribute('color').array as ArrayLike<number>;let i=0;return ()=>{const o:[number,number,number]=[c[i],c[i+1],c[i+2]];i+=3;return o;};}
/** A kit piece's sway weights, in order (for `Merge.add`'s sway callback). */
export function seqSway(g:T.BufferGeometry,scale=1):()=>number{const a=g.getAttribute('aSway').array as ArrayLike<number>;let i=0;return ()=>a[i++]*scale;}
export const triangles=(g:T.BufferGeometry)=>g.getAttribute('position').count/3;

// ---- fish and animals -------------------------------------------------------------------------------------------------------------
export const FISH_PALETTE=['#f6c544','#5aa2ee','#ff8a4a','#ff7fa8','#49c7b8','#b58cf0','#f4f1e6'] as const;
const FA=new T.Color(),FB=new T.Color(),FD=new T.Color(),CREAM=new T.Color('#fff4dc');
/**
 * Repaint a fish / animal model the comic way, in place (same triangles, same attributes; the callers keep their instancing and
 * their vertex-shader motion): smooth normals, a clean two-tone body (its own colour, saturated, over a pale belly), and one
 * pattern picked by `seed`: 0 a darker back, 1 dark bars, 2 a pale stripe along the side, 3 spots. Painted per TRIANGLE on
 * non-indexed models (crisp shapes, no gradients); near-black source paint (eyes, pupils) is kept. `neutral`: the paint stays
 * light (an instance colour multiplies it: the clear-water window's life).
 */
export function comicFish(g:T.BufferGeometry,seed=0,neutral=false):T.BufferGeometry{
 const p=g.getAttribute('position') as T.BufferAttribute,c=g.getAttribute('color') as T.BufferAttribute;if(!p||!c)return g;
 if(!g.index&&p.count%3===0&&g.getAttribute('normal'))(g.getAttribute('normal').array as Float32Array).set(smoothNormals(p.array as ArrayLike<number>,.3));
 g.computeBoundingBox();const bb=g.boundingBox!,ex=bb.max.x-bb.min.x,ez=bb.max.z-bb.min.z,hy=Math.max(1e-4,bb.max.y-bb.min.y),ax=ex>=ez?0:2,len=Math.max(1e-4,ax?ez:ex),a0=ax?bb.min.z:bb.min.x,pat=Math.abs(seed)%4,per=!g.index&&p.count%3===0;
 const one=(i:number,t:number,v:number,h:number)=>{FA.fromBufferAttribute(c,i);FA.getHSL(hsl);if(hsl.l<.14)return;
  if(neutral)FA.setRGB(.96,.96,.96);else if(hsl.s>.1)FA.setHSL(hsl.h,Math.min(.9,Math.max(.55,hsl.s*1.3)),Math.min(.66,Math.max(.5,hsl.l)));else{FB.set(FISH_PALETTE[Math.abs(seed>>2)%6]).getHSL(hsl);FA.setHSL(hsl.h,.62,.62);}// a silver fish takes a colour of the fish palette (a grey fish is a grey smudge under water)
  FD.copy(FA).multiplyScalar(.5).lerp(COOL,.2);FB.copy(FA).lerp(neutral?WHITE:CREAM,.7);
  if(v<.36)FA.copy(FB);else if(pat===0){if(v>.72)FA.multiplyScalar(.74);}else if(pat===1){if(Math.sin(t*PI*2*3.2+.6)>.3)FA.copy(FD);}else if(pat===2){if(Math.abs(v-.58)<.11)FA.lerp(WHITE,.7);else if(v>.8)FA.multiplyScalar(.78);}else if(h>.7)FA.copy(FD);
  c.setXYZ(i,FA.r,FA.g,FA.b);};
 const hash=(x:number,y:number,z:number)=>{const q=Math.sin(x*91.7+y*47.3+z*73.1+seed)*43758.5453;return q-Math.floor(q);};
 if(per)for(let i=0;i<p.count;i+=3){const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3,t=((ax?z:x)-a0)/len,v=(y-bb.min.y)/hy,h=hash(Math.round(x*9/len),Math.round(y*9/len),Math.round(z*9/len));for(let k=0;k<3;k++)one(i+k,t,v,h);}
 else for(let i=0;i<p.count;i++)one(i,((ax?p.getZ(i):p.getX(i))-a0)/len,(p.getY(i)-bb.min.y)/hy,hash(Math.round(p.getX(i)*9/len),Math.round(p.getY(i)*9/len),Math.round(p.getZ(i)*9/len)));
 c.needsUpdate=true;return g;
}
/** A big animal's clean two-tone body (whale, shark, ray: a deep back, a pale belly, a soft band between), in place. */
export function comicTwoTone(g:T.BufferGeometry,back:T.Color,belly:T.Color,split=.42):T.BufferGeometry{
 const p=g.getAttribute('position') as T.BufferAttribute;if(!p)return g;let c=g.getAttribute('color') as T.BufferAttribute|undefined;if(!c){c=new T.BufferAttribute(new Float32Array(p.count*3),3);g.setAttribute('color',c);}
 g.computeBoundingBox();const bb=g.boundingBox!,hy=Math.max(1e-4,bb.max.y-bb.min.y),n=g.getAttribute('normal') as T.BufferAttribute|undefined;
 for(let i=0;i<p.count;i++){const v=(p.getY(i)-bb.min.y)/hy,q=n?v*.6+(n.getY(i)*.5+.5)*.4:v;FA.copy(belly).lerp(back,sstep(split-.05,split+.05,q));c.setXYZ(i,FA.r,FA.g,FA.b);}
 c.needsUpdate=true;return g;
}

// ---- seabed props, dive props and zone friends (Nov 29 2026; owner, Nov 28: "keep the current water; restyle coral / reef / fish
// to match the comic look") ------------------------------------------------------------------------------------------------------
// The pieces that were still drawn the shipped way under the comic look: the fishing seabeds' pebbles, shells, barnacled piles and
// signature props (lost football, anchor, giant clam, sunken goal), the island's dive buoys and the wreck / arch tops that stand out
// of the sea, the hidden dive ball, and each dive zone's friend (crab, octopus, seahorse, ray, jelly, puffer). All IN PLACE: same
// triangles, same attributes, same draws; only paint and normals change, and only where the callers ask (gated on comicOn()).
/** A prop colour, comic: its own hue a little richer, never muddy-dark nor blown out; near-black paint (eyes, seams) is kept. */
export function comicPropColor(c:T.Color,out=new T.Color()):T.Color{c.getHSL(hsl);if(hsl.l<.14)return out.copy(c);return out.setHSL(hsl.h,Math.min(.82,hsl.s*1.15),Math.min(.88,Math.max(.24,hsl.l)));}
/** Three flat painted tones from a prop's base and tip colours by height share k (0 foot .. 1 top): a lavender shade at the foot
 *  (where it meets the sand), the body, the lit tip. Soft 0.12-wide steps, so the bands read painted, not faceted. */
export function propTones(base:T.Color,tip:T.Color):(out:T.Color,k:number)=>T.Color{
 const b=comicPropColor(base),t=comicPropColor(tip),lo=b.clone().multiplyScalar(.7).lerp(COOL,.2),mid=b.clone().lerp(t,.3);
 return (out,k)=>out.copy(lo).lerp(mid,sstep(.16,.28,k)).lerp(t,sstep(.66,.78,k));
}
/** Creased-smooth normals written into a non-indexed geometry's own `normal` attribute (box edges stay edges, drums and domes shade
 *  round); returns g. Indexed geometries are left alone (their normals are already shared). */
export function smoothInPlace(g:T.BufferGeometry,creaseCos=.26):T.BufferGeometry{
 if(g.index)return g;const p=g.getAttribute('position').array as ArrayLike<number>,n=smoothNormals(p,creaseCos);const a=g.getAttribute('normal') as T.BufferAttribute|undefined;
 if(a&&a.array.length===n.length){(a.array as Float32Array).set(n);a.needsUpdate=true;}else g.setAttribute('normal',new T.BufferAttribute(n,3));return g;
}
/** The waterline of a wreck / arch top seen from the island (graphics/diveWreckTop.ts), comic: a hard two-colour band of weed and
 *  barnacle cells (no smear) near the surface, the prop's own colour richer above and below. `y` metres from the surface, `h` 0..1
 *  cell noise, `band` the band's half height. */
export function waterlineCell(y:number,h:number,band:number,weed:T.Color,barn:T.Color,base:T.Color,out:T.Color):T.Color{
 const a=Math.abs(y)/band;if(a<.55)return out.copy(h>.55?barn:weed);comicPropColor(base,out);return y>0&&a>=1?out.lerp(WHITE,.08):out;
}
/** A zone friend's parts (graphics/diveRoom.ts friendParts, already flattened: non-indexed, `position` / `normal` / `color`),
 *  painted with the ONE fish painter (`comicFish`) as one body: smooth normals across the parts, a pale belly, a clean colour and the
 *  dark eyes kept. Same triangles; each part keeps its own attributes (the caller's per-part limb weights stay). */
export function comicCritter(parts:T.BufferGeometry[],seed=0):void{
 let n=0;for(const q of parts)n+=q.getAttribute('position').count;if(!n)return;const pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3);let o=0;
 for(const q of parts){const c=q.getAttribute('position').count;pos.set(q.getAttribute('position').array as Float32Array,o*3);nor.set(q.getAttribute('normal').array as Float32Array,o*3);col.set(q.getAttribute('color').array as Float32Array,o*3);o+=c;}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('color',new T.BufferAttribute(col,3));
 comicFish(g,seed&~3/* pattern 0: a darker back, so a crab / puffer is one creature, not a striped fish */);o=0;
 for(const q of parts){const c=q.getAttribute('position').count,qn=q.getAttribute('normal') as T.BufferAttribute,qc=q.getAttribute('color') as T.BufferAttribute;
  (qn.array as Float32Array).set(nor.subarray(o*3,(o+c)*3));(qc.array as Float32Array).set(col.subarray(o*3,(o+c)*3));qn.needsUpdate=qc.needsUpdate=true;o+=c;}
 g.dispose();
}
