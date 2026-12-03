/**
 * Comic look hover / tap highlight (Nov 28 2026, owner: "these green hover highlights need the comic style and need to match the
 * new shapes"). Only with `?look=comic` (lib/graphics/buildingGlow.ts hands over here); with the look off nothing here runs.
 *
 * Shape: the target's own massing as convex parts (a footprint extruded to its eave, its roof on top: flat, gable, hip, mansard,
 * lean, spire), so a gabled house gets a gabled highlight and a tower block a stepped one. Facade-kit buildings read the kit's
 * massing (comicFacadesDress.ts FACADE_SHELLS); separately coded things pass their own parts (buildingGlow.ts COMIC_PARTS).
 * Style: a light comic outline round the silhouette with a thin ink edge outside it (so it reads over light walls, sand and sky),
 * a very light tint on the faces, a double ground ring with a soft shadow under it, and three "pop" ticks over the top. States:
 *   hover  : warm white, the outline breathes and the ticks pop (reduced motion: still);
 *   enter  : the game's gold (can enter / in reach), the ring's outer band marches in dashes, ticks steady;
 *   locked : cool grey, a hatched (broken) outline, one dashed ring, no ticks.
 * Cost: nothing is built until the first hover (then cached); 2 draw calls while shown (outline shell; tint + ring + ticks), none
 * otherwise; a few hundred triangles. No full-screen pass.
 * Depth: the outline is an inflated BACK-face shell pushed out a fixed number of pixels in clip space (an inverted hull): it is depth
 * tested against the scene, so walls in front of it hide it (it never draws through another building) and it never shares a plane
 * with a wall (no z-fight); it writes no depth, so the comic ink pass (depth based) does not ink it, and its blend keeps the target's
 * alpha (the ink pass's ground marker, comicLook.ts COMIC_GROUND_MARK) untouched.
 */
import * as T from 'three';

export type HiRoof='flat'|'gable'|'hip'|'mansard'|'lean'|'spire'|'barrel';
/** One convex piece of a silhouette, in the highlight root's frame: footprint (x, z), walls y0..eave, roof eave..top. */
export type HiPart={poly:readonly (readonly [number,number])[];y0:number;eave:number;top:number;roof:HiRoof;/** gable / hip ridge direction; lean falls toward +z */ridge?:'x'|'z'};
export type HiState='hover'|'enter'|'locked';

export const HI_STYLE={
 hover:{rim:'#fff4d8',ring:'#fff4d8',tint:.1},
 enter:{rim:'#ffd257',ring:'#ffd257',tint:.12},
 locked:{rim:'#c8cfe2',ring:'#c8cfe2',tint:.05},
 ink:'#2c2433',/** outline width, CSS px (x the drawing buffer's pixel ratio): light band + ink edge */px:4,edge:1.6,
} as const;

/** An axis box (centre x, y, z; size w, h, d) as a flat-roofed part. */
export const boxPart=(s:{w:number;h:number;d:number;x:number;y:number;z:number}):HiPart=>({poly:[[s.x-s.w/2,s.z-s.d/2],[s.x+s.w/2,s.z-s.d/2],[s.x+s.w/2,s.z+s.d/2],[s.x-s.w/2,s.z+s.d/2]],y0:s.y-s.h/2,eave:s.y+s.h/2,top:s.y+s.h/2,roof:'flat'});
/** A rectangle (rounded corners: r) centred on cx, cz. */
export function rectPoly(cx:number,cz:number,w:number,d:number,r=0):[number,number][]{
 const a=w/2,b=d/2;r=Math.min(r,a*.9,b*.9);if(r<.05)return [[cx-a,cz-b],[cx+a,cz-b],[cx+a,cz+b],[cx-a,cz+b]];
 const out:[number,number][]=[];for(const [ox,oz,a0] of [[a-r,-b+r,-Math.PI/2],[a-r,b-r,0],[-a+r,b-r,Math.PI/2],[-a+r,-b+r,Math.PI]] as const)for(let i=0;i<=3;i++){const t=a0+i*Math.PI/6;out.push([cx+ox+Math.cos(t)*r,cz+oz+Math.sin(t)*r]);}
 return out;}

/** The points whose convex hull is the part. */
export function partPoints(p:HiPart):T.Vector3[]{
 const pts:T.Vector3[]=[];let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
 for(const [x,z] of p.poly){x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z);}
 const cx=(x0+x1)/2,cz=(z0+z1)/2,hx=(x1-x0)/2,hz=(z1-z0)/2,eave=p.roof==='flat'?p.top:Math.min(p.eave,p.top);
 for(const [x,z] of p.poly)pts.push(new T.Vector3(x,p.y0,z),new T.Vector3(x,eave,z));
 const y=p.top,ridge=p.ridge??(hx>=hz?'x':'z');
 if(p.roof==='gable'){if(ridge==='x')pts.push(new T.Vector3(x0,y,cz),new T.Vector3(x1,y,cz));else pts.push(new T.Vector3(cx,y,z0),new T.Vector3(cx,y,z1));}
 else if(p.roof==='hip'){if(ridge==='x'){const i=Math.min(hz,hx);pts.push(new T.Vector3(x0+i,y,cz),new T.Vector3(x1-i,y,cz));}else{const i=Math.min(hx,hz);pts.push(new T.Vector3(cx,y,z0+i),new T.Vector3(cx,y,z1-i));}}
 else if(p.roof==='mansard'){for(const [x,z] of [[x0,z0],[x1,z0],[x1,z1],[x0,z1]])pts.push(new T.Vector3(cx+(x-cx)*.55,y,cz+(z-cz)*.55));}
 else if(p.roof==='spire')pts.push(new T.Vector3(cx,y,cz));
 // barrel (a train car's curved roof): the top inset across the ridge only, the ends stay upright
 else if(p.roof==='barrel'){if(ridge==='z')pts.push(new T.Vector3(cx-hx*.6,y,z0),new T.Vector3(cx+hx*.6,y,z0),new T.Vector3(cx-hx*.6,y,z1),new T.Vector3(cx+hx*.6,y,z1));else pts.push(new T.Vector3(x0,y,cz-hz*.6),new T.Vector3(x0,y,cz+hz*.6),new T.Vector3(x1,y,cz-hz*.6),new T.Vector3(x1,y,cz+hz*.6));}
 else if(p.roof==='lean')pts.push(new T.Vector3(x0,y,z0),new T.Vector3(x1,y,z0));
 return pts;}

type Hull={pos:number[];nrm:number[];idx:number[]};
/** The flat sides of the convex hull of a few points (a part has at most ~40): every supporting plane once, its points in order
 *  counter-clockwise seen from outside. Brute force on purpose: no hull library in the bundle or the Node test sandboxes. */
export function hullFaces(pts:readonly T.Vector3[]):{n:T.Vector3;ring:number[]}[]{
 const faces:{n:T.Vector3;d:number;ring:number[]}[]=[],e=1e-4,a=new T.Vector3(),b=new T.Vector3();
 for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++)for(let k=j+1;k<pts.length;k++){
  const n=new T.Vector3().crossVectors(a.subVectors(pts[j],pts[i]),b.subVectors(pts[k],pts[i]));if(n.lengthSq()<1e-10)continue;n.normalize();let d=n.dot(pts[i]),hi=-Infinity,lo=Infinity;
  for(const q of pts){const s=n.dot(q)-d;hi=Math.max(hi,s);lo=Math.min(lo,s);}
  if(hi>e&&lo< -e)continue;if(hi>e){n.negate();d=-d;}
  if(faces.some(f=>f.n.dot(n)>1-1e-6&&Math.abs(f.d-d)<e))continue;
  // the plane's points, ordered round their centre (a convex polygon: collinear points dropped by the 2-D hull)
  const on=pts.map((q,ix)=>[q,ix] as const).filter(([q])=>Math.abs(n.dot(q)-d)<e),c=on.reduce((s,[q])=>s.add(q),new T.Vector3()).divideScalar(on.length);
  const u=new T.Vector3().subVectors(on[0][0],c).normalize(),v=new T.Vector3().crossVectors(n,u);
  const flat=on.map(([q,ix])=>[q.clone().sub(c).dot(u),q.clone().sub(c).dot(v),ix] as [number,number,number]);
  const ring=hull2(flat.map(f=>[f[0],f[1]] as [number,number])).map(([x,y])=>flat.find(f=>f[0]===x&&f[1]===y)![2]);
  if(ring.length>=3)faces.push({n,d,ring});}
 return faces;}
/** One part's convex hull: shared corners, each pushed out along the sum of its sides' normals (one per side, not area weighted)
 *  so the screen-space push keeps the outline closed round the corners. */
function hullOf(p:HiPart,out:Hull){
 const pts=partPoints(p),base=out.pos.length/3,keys=new Map<number,number>(),planes:T.Vector3[][]=[];
 const at=(ix:number)=>{let i=keys.get(ix);if(i===undefined){i=planes.length;keys.set(ix,i);planes.push([]);out.pos.push(pts[ix].x,pts[ix].y,pts[ix].z);}return i;};
 for(const f of hullFaces(pts)){const ring=f.ring.map(at);for(const i of ring)planes[i].push(f.n);
  for(let k=1;k+1<ring.length;k++)out.idx.push(base+ring[0],base+ring[k],base+ring[k+1]);}
 for(const l of planes){const n=new T.Vector3();for(const q of l)n.add(q);n.normalize();out.nrm.push(n.x,n.y,n.z);}}

/** 2-D convex hull (monotone chain), counter-clockwise seen from above (+y). */
function hull2(points:[number,number][]):[number,number][]{
 const p=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);if(p.length<3)return p;
 const cross=(o:number[],a:number[],b:number[])=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
 const lo:[number,number][]=[],up:[number,number][]=[];
 for(const q of p){while(lo.length>=2&&cross(lo[lo.length-2],lo[lo.length-1],q)<=0)lo.pop();lo.push(q);}
 for(const q of p.slice().reverse()){while(up.length>=2&&cross(up[up.length-2],up[up.length-1],q)<=0)up.pop();up.push(q);}
 return lo.slice(0,-1).concat(up.slice(0,-1));}

export type HighlightGeometry={outline:T.BufferGeometry;marks:T.BufferGeometry;tris:number;top:T.Vector3;base:number;size:number};
/** Build the outline shell (two layers: ink edge first, light band over it) and the marks (face tint, ground ring, ticks). */
export function buildHighlightGeometry(parts:readonly HiPart[],compact=false):HighlightGeometry{
 const H:Hull={pos:[],nrm:[],idx:[]};for(const p of parts)hullOf(p,H);
 const n=H.pos.length/3;
 if(compact)return buildCompact(parts,H,n);
 // outline: layer 0 (ink edge, wider) then layer 1 (light band): drawn in this order inside one draw call
 const oPos=new Float32Array(n*6),oN=new Float32Array(n*6),oL=new Float32Array(n*2),oIdx:number[]=[];
 for(let L=0;L<2;L++){oPos.set(H.pos,L*n*3);oN.set(H.nrm,L*n*3);oL.fill(L,L*n,(L+1)*n);for(const i of H.idx)oIdx.push(i+L*n);}
 // the hull's faces wind counter-clockwise seen from outside: BackSide draws its far side (the inverted hull)
 const outline=new T.BufferGeometry();outline.setAttribute('position',new T.BufferAttribute(oPos,3));outline.setAttribute('aN',new T.BufferAttribute(oN,3));outline.setAttribute('aLayer',new T.BufferAttribute(oL,1));outline.setIndex(oIdx);
 return withMarks(parts,H,n,outline,oIdx.length/3,compact);}
/** The face tint, ground ring and ticks (shared by both outline kinds). */
function withMarks(parts:readonly HiPart[],H:Hull,n:number,outline:T.BufferGeometry,oTris:number,compact:boolean):HighlightGeometry{
 // extent: base, top point (the ticks' anchor), footprint of the ground parts (the ring)
 let base=Infinity,topY=-Infinity;for(const p of parts){base=Math.min(base,p.y0);topY=Math.max(topY,p.top);}
 const tops:T.Vector3[]=[];for(let i=0;i<n;i++)if(H.pos[i*3+1]>topY-.05)tops.push(new T.Vector3(H.pos[i*3],H.pos[i*3+1],H.pos[i*3+2]));
 const top=tops.reduce((a,b)=>a.add(b),new T.Vector3()).divideScalar(Math.max(1,tops.length));
 const foot:[number,number][]=[];for(const p of parts)if(p.y0<base+.8)for(const q of p.poly)foot.push([q[0],q[1]]);
 const ring=hull2(foot);let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;for(const [x,z] of ring){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);}
 const size=Math.max(maxX-minX,maxZ-minZ,topY-base,.5);
 const pos:number[]=[],kind:number[]=[],uvr:number[]=[],off:number[]=[],idx:number[]=[];
 const vert=(x:number,y:number,z:number,k:number,u=0,v=0,ox=0,oy=0)=>{pos.push(x,y,z);kind.push(k);uvr.push(u,v);off.push(ox,oy);return kind.length-1;};
 // face tint: the hull pushed 6 cm out (front faces)
 {const b=kind.length;for(let i=0;i<n;i++)vert(H.pos[i*3]+H.nrm[i*3]*.06,H.pos[i*3+1]+H.nrm[i*3+1]*.06,H.pos[i*3+2]+H.nrm[i*3+2]*.06,0);for(const i of H.idx)idx.push(b+i);}
 // ground ring: a strip from r0 to r1 outside the footprint's hull, round at the corners; u across (0 inside .. 1 out), v along (m)
 {const r0=compact?.1:.22,r1=compact?.1+Math.min(.6,Math.max(.3,size*.12)):Math.min(2.2,1+size*.045),y=base+.05,m=ring.length;let along=0,prev:[number,number]|null=null;
  const strip:[number,number,number,number][]=[];// x, z, outward nx, nz
  for(let i=0;i<m;i++){const a=ring[(i+m-1)%m],p=ring[i],c=ring[(i+1)%m];
   const e0=Math.atan2(-(p[0]-a[0]),p[1]-a[1]),e1=Math.atan2(-(c[0]-p[0]),c[1]-p[1]);// outward edge normals (ccw seen from +y in x,z: right-hand of the edge)
   let d=e1-e0;while(d<0)d+=Math.PI*2;while(d>Math.PI*2)d-=Math.PI*2;if(d>Math.PI)d=0;const steps=Math.max(1,Math.ceil(d/(Math.PI/8)));
   for(let s=0;s<=steps;s++){const t=e0+d*s/steps;strip.push([p[0],p[1],Math.cos(t),Math.sin(t)]);}}
  const b=kind.length;for(let i=0;i<=strip.length;i++){const [x,z,nx,nz]=strip[i%strip.length];const at:[number,number]=[x+nx*r0,z+nz*r0];if(prev)along+=Math.hypot(at[0]-prev[0],at[1]-prev[1]);prev=at;
   vert(x+nx*r0,y,z+nz*r0,1,0,along);vert(x+nx*r1,y,z+nz*r1,1,1,along);}
  for(let i=0;i<strip.length;i++){const a=b+i*2;idx.push(a,a+1,a+3,a,a+3,a+2);}
  // upward faces: make the strip counter-clockwise seen from above whatever the hull's orientation
  const ax=pos[(b+0)*3],az=pos[(b+0)*3+2],bx=pos[(b+1)*3],bz=pos[(b+1)*3+2],cx=pos[(b+3)*3],cz=pos[(b+3)*3+2];
  if((bx-ax)*(cz-az)-(bz-az)*(cx-ax)>0)for(let i=idx.length-strip.length*6;i<idx.length;i+=3){const t=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=t;}}
 // three pop ticks over the top (billboards: offsets in view space, scaled by the shader): left, up, right
 {for(const [ang,len] of [[2.25,.8],[Math.PI/2,1],[.89,.8]] as const)for(const ink of [1,0]){const dx=Math.cos(ang),dy=Math.sin(ang),w=ink?.24:.15,px=-dy*w,py=dx*w,s0=ink?.47:.55,s1=.55+len+(ink?.1:0);const b=kind.length;
  // ink first (a little larger), the light stroke over it: same draw call, drawn in order
  vert(top.x,top.y,top.z,2,0,ink,dx*s0+px,dy*s0+py);vert(top.x,top.y,top.z,2,0,ink,dx*s0-px,dy*s0-py);vert(top.x,top.y,top.z,2,1,ink,dx*s1-px*.5,dy*s1-py*.5);vert(top.x,top.y,top.z,2,1,ink,dx*s1+px*.5,dy*s1+py*.5);
  idx.push(b,b+1,b+2,b,b+2,b+3);}}
 const marks=new T.BufferGeometry();marks.setAttribute('position',new T.Float32BufferAttribute(pos,3));marks.setAttribute('aKind',new T.Float32BufferAttribute(kind,1));marks.setAttribute('aRing',new T.Float32BufferAttribute(uvr,2));marks.setAttribute('aOff',new T.Float32BufferAttribute(off,2));marks.setIndex(idx);
 outline.computeBoundingSphere();marks.computeBoundingSphere();
 return {outline,marks,tris:oTris+idx.length/3,top,base,size};}
/** Small things (owner Nov 29: a stall's hover was an opaque cream slab, the inverted hull showing wherever the stall did not fill its
 *  box): the outline is ONLY the hull's silhouette edges, a screen-space band outside each edge whose two faces turn opposite ways
 *  (computed per frame in the vertex shader), so nothing is drawn inside the shape but the light tint. One quad per edge and layer. */
function buildCompact(parts:readonly HiPart[],H:Hull,n:number):HighlightGeometry{
 const pos:number[]=[],oth:number[]=[],n1:number[]=[],n2:number[]=[],q:number[]=[],lay:number[]=[],idx:number[]=[];
 for(const p of parts){const pts=partPoints(p),faces=hullFaces(pts),edges=new Map<string,{a:number;b:number;ns:T.Vector3[]}>();
  for(const f of faces)for(let k=0;k<f.ring.length;k++){const a=f.ring[k],b=f.ring[(k+1)%f.ring.length],key=a<b?a+','+b:b+','+a;const e=edges.get(key)??{a,b,ns:[]};e.ns.push(f.n);edges.set(key,e);}
  for(const e of edges.values()){if(e.ns.length!==2)continue;const m=e.ns[0].clone().add(e.ns[1]).normalize().multiplyScalar(.03),A=pts[e.a].clone().add(m),B=pts[e.b].clone().add(m);
   for(let L=0;L<2;L++){const b0=lay.length;
    for(const [P,O] of [[A,B],[B,A]] as const)for(const out of [0,1]){pos.push(P.x,P.y,P.z);oth.push(O.x,O.y,O.z);n1.push(e.ns[0].x,e.ns[0].y,e.ns[0].z);n2.push(e.ns[1].x,e.ns[1].y,e.ns[1].z);q.push(out);lay.push(L);}
    idx.push(b0,b0+1,b0+3,b0,b0+3,b0+2);}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('aOther',new T.Float32BufferAttribute(oth,3));g.setAttribute('aN1',new T.Float32BufferAttribute(n1,3));g.setAttribute('aN2',new T.Float32BufferAttribute(n2,3));g.setAttribute('aOut',new T.Float32BufferAttribute(q,1));g.setAttribute('aLayer',new T.Float32BufferAttribute(lay,1));g.setIndex(idx);
 return withMarks(parts,H,n,g,idx.length/3,true);}

const keepAlpha=<M extends T.Material>(m:M):M=>{m.blending=T.CustomBlending;m.blendEquation=T.AddEquation;m.blendSrc=T.SrcAlphaFactor;m.blendDst=T.OneMinusSrcAlphaFactor;m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneFactor;m.transparent=true;m.depthWrite=false;return m;};
const OUTLINE_VERT=/* glsl */`attribute vec3 aN;attribute float aLayer;uniform vec2 uRes;uniform float uPx,uEdge;varying float vLayer;
void main(){vec3 p=position+aN*.03;vec4 mv=modelViewMatrix*vec4(p,1.);vec4 c=projectionMatrix*mv;
 vec3 nv=normalMatrix*aN;vec2 d=(projectionMatrix*vec4(nv,0.)).xy*uRes;float l=length(d);
 if(l>1e-5)c.xy+=d/l/uRes*2.*(aLayer>.5?uPx:uPx+uEdge)*c.w;
 vLayer=aLayer;gl_Position=c;}`;
/** Compact outline: each edge quad is kept only while the edge is on the silhouette (its faces turn opposite ways), widened outward in
 *  pixels (ink band wider, light band over it) and lengthened by its width at both ends so the corners close. */
const EDGE_VERT=/* glsl */`attribute vec3 aOther,aN1,aN2;attribute float aOut,aLayer;uniform vec2 uRes;uniform float uPx,uEdge;varying float vLayer;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vec4 c=projectionMatrix*mv,co=projectionMatrix*modelViewMatrix*vec4(aOther,1.);
 vec3 a=normalMatrix*aN1,b=normalMatrix*aN2;float f=dot(a,-mv.xyz)*dot(b,-mv.xyz);
 vec2 s=c.xy/c.w*uRes*.5,so=co.xy/co.w*uRes*.5,e=so-s;float l=length(e);e=l>1e-4?e/l:vec2(1.,0.);vec2 nrm=vec2(-e.y,e.x);
 vec2 out2=(projectionMatrix*vec4(normalize(a+b),0.)).xy;if(dot(nrm,out2)<0.)nrm=-nrm;
 float w=aLayer>.5?uPx:uPx+uEdge;c.xy+=(nrm*w*aOut-e*w)/uRes*2.*c.w;
 vLayer=aLayer;gl_Position=f>0.?vec4(2.,2.,2.,1.):c;}`;
const OUTLINE_FRAG=/* glsl */`uniform vec3 uRim,uInk;uniform float uStrength,uLocked,uPx;varying float vLayer;
void main(){float a=uStrength*(vLayer>.5?1.:.8);
 if(uLocked>.5&&vLayer>.5)a*=mix(.15,1.,step(.5,fract((gl_FragCoord.x+gl_FragCoord.y)/(6.*max(uPx,1.)))));
 gl_FragColor=vec4(vLayer>.5?uRim:uInk,a);
 #include <colorspace_fragment>
}`;
const MARKS_VERT=/* glsl */`attribute float aKind;attribute vec2 aRing,aOff;uniform float uTick;varying float vKind;varying vec2 vRing;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);if(aKind>1.5)mv.xy+=aOff*uTick;vKind=aKind;vRing=aRing;gl_Position=projectionMatrix*mv;}`;
const MARKS_FRAG=/* glsl */`uniform vec3 uRim,uInk;uniform float uStrength,uTint,uState,uTime,uTickOn;varying float vKind;varying vec2 vRing;
void main(){vec3 col=uRim;float a;
 if(vKind<.5)a=uTint;
 else if(vKind<1.5){float u=vRing.x;
  float inner=smoothstep(.0,.08,u)*(1.-smoothstep(.3,.38,u)),outer=smoothstep(.5,.56,u)*(1.-smoothstep(.7,.78,u));
  float dash=step(.42,fract(vRing.y/1.4-uTime*.35));
  if(uState>1.5){inner*=step(.35,fract(vRing.y/1.1));outer=0.;}else if(uState>.5)outer*=dash;
  float m=max(inner,outer*.85),shade=(1.-smoothstep(.0,1.,u))*.2;
  col=mix(uInk,uRim,step(.01,m));a=max(m*.92,shade*(1.-m));}
 else{a=uTickOn;col=vRing.y>.5?uInk:uRim;}
 gl_FragColor=vec4(col,a*uStrength);
 #include <colorspace_fragment>
}`;

export type ComicHighlight={update(hovered:boolean,dt:number,reduced:boolean,state?:HiState):void;dispose():void;/** built yet (tests) */readonly built:boolean;readonly tris:number;/** the top of the silhouette in root space (label anchor) once built */readonly top:T.Vector3|null};

/** Dev-only review hook (never in production builds): window.__comicHi.force = {name, state} shows the highlight whose root is
 *  named `name` (or '*': all) in that state, whatever the pointer does; shots / review only. */
export const HI_DEV:{force:{name:string;state:HiState}|null;/** review: a highlight on any facade-kit building by label (its massing), shown at once */demo?:(scene:T.Object3D,label:string,state:HiState)=>{top:T.Vector3|null;tris:number;dispose():void}|null;demoKind?:(scene:T.Object3D,kind:string,shapes:Box[],height:number,matrix:number[],state:HiState)=>{dispose():void};shapes?:typeof HI_SHAPES}={force:null};
/** lag_warmlist (lag3): stand-ins with the highlight's two programs per variant (full outline: BackSide; compact edge: DoubleSide; marks),
 *  built with the same constructors as build() below on a one-triangle geometry, so the warm queue can link them before the first hover
 *  (on the XS `warm:late comic-highlight-outline / -marks` came on the first building hovered). Nothing is drawn; the caller drops them. */
export function highlightWarmObjects():T.Object3D[]{
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,0,0,0,0,0],3));
 const ou={uRes:{value:new T.Vector2(1,1)},uPx:{value:HI_STYLE.px as number},uEdge:{value:HI_STYLE.edge as number},uRim:{value:new T.Color()},uInk:{value:new T.Color(HI_STYLE.ink)},uStrength:{value:0},uLocked:{value:0}};
 const mu={uRim:ou.uRim,uInk:ou.uInk,uStrength:ou.uStrength,uTint:{value:.1},uState:{value:0},uTime:{value:0},uTick:{value:1},uTickOn:{value:1}};
 const out:T.Object3D[]=[];
 for(const compact of [false,true]){const om=keepAlpha(new T.ShaderMaterial({uniforms:ou,vertexShader:compact?EDGE_VERT:OUTLINE_VERT,fragmentShader:OUTLINE_FRAG,side:compact?T.DoubleSide:T.BackSide}));om.name='comic-highlight-outline';const o=new T.Mesh(g,om);o.name='warm-highlight';out.push(o);}
 const mm=keepAlpha(new T.ShaderMaterial({uniforms:mu,vertexShader:MARKS_VERT,fragmentShader:MARKS_FRAG,side:T.FrontSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));mm.name='comic-highlight-marks';
 const m=new T.Mesh(g,mm);m.name='warm-highlight';out.push(m);
 for(const o of out)o.frustumCulled=false;return out;
}
/** A comic highlight on root, its parts asked for on the first hover (root space). */
export function createComicHighlight(root:T.Object3D,partsOf:()=>readonly HiPart[],compact=false):ComicHighlight{
 let effect:T.Group|null=null,geo:HighlightGeometry|null=null,amount=0,time=0,pop=1,was=false,state:HiState='hover';
 const res=new T.Vector2(1,1),vp=new T.Vector4();
 const ou={uRes:{value:res},uPx:{value:HI_STYLE.px as number},uEdge:{value:HI_STYLE.edge as number},uRim:{value:new T.Color()},uInk:{value:new T.Color(HI_STYLE.ink)},uStrength:{value:0},uLocked:{value:0}};
 const mu={uRim:ou.uRim,uInk:ou.uInk,uStrength:ou.uStrength,uTint:{value:.1},uState:{value:0},uTime:{value:0},uTick:{value:1},uTickOn:{value:1}};
 let mats:T.ShaderMaterial[]=[];
 const build=()=>{
  geo=buildHighlightGeometry(partsOf(),compact);
  const om=keepAlpha(new T.ShaderMaterial({uniforms:ou,vertexShader:compact?EDGE_VERT:OUTLINE_VERT,fragmentShader:OUTLINE_FRAG,side:compact?T.DoubleSide:T.BackSide}));
  const mm=keepAlpha(new T.ShaderMaterial({uniforms:mu,vertexShader:MARKS_VERT,fragmentShader:MARKS_FRAG,side:T.FrontSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  om.name='comic-highlight-outline';mm.name='comic-highlight-marks';mats=[om,mm];
  effect=new T.Group();effect.name='building-outline-glow';effect.visible=false;
  const o=new T.Mesh(geo.outline,om),m=new T.Mesh(geo.marks,mm);o.name='comic-highlight-outline';m.name='comic-highlight-marks';
  o.raycast=()=>{};m.raycast=()=>{};o.frustumCulled=m.frustumCulled=false;o.renderOrder=m.renderOrder=6;
  // pixel width in the target being drawn (the comic look draws into its own target; the viewport is that target's size)
  o.onBeforeRender=(r)=>{r.getCurrentViewport(vp);res.set(Math.max(1,vp.z),Math.max(1,vp.w));const pr=Math.max(1,Math.min(2.5,vp.w/720));ou.uPx.value=HI_STYLE.px*pr*(1+breathe);ou.uEdge.value=HI_STYLE.edge*pr;};
  effect.add(o,m);root.add(effect);};
 let breathe=0;
 return {
  get built(){return !!geo;},get tris(){return geo?.tris??0;},get top(){return geo?.top??null;},
  update(hovered,dt,reduced,s='hover'){
   const step=Math.min(Math.max(dt,0),.05),f=HI_DEV.force;if(f){hovered=f.name==='*'||root.name===f.name;s=f.state;}
   if(hovered&&!geo)build();if(!geo||!effect)return;
   if(hovered&&!was)pop=0;was=hovered;if(hovered)state=s;
   amount=reduced?Number(hovered):T.MathUtils.damp(amount,Number(hovered),12,step);
   if(!reduced)time+=step;
   const show=amount>.01;effect.visible=show;if(!show)return;
   const st=HI_STYLE[state];ou.uRim.value.set(st.rim);ou.uStrength.value=amount;ou.uLocked.value=state==='locked'?1:0;
   mu.uTint.value=st.tint*(compact?.5:1);mu.uState.value=state==='hover'?0:state==='enter'?1:2;mu.uTime.value=reduced?0:time;
   // the "tap me" accent: the outline breathes (hover only) and the ticks pop in with a small overshoot
   breathe=reduced||state!=='hover'?0:.18*(.5+.5*Math.sin(time*Math.PI*2*.9));
   pop=reduced?1:Math.min(1,pop+step/.28);const k=pop<1?1-Math.pow(1-pop,3)+Math.sin(pop*Math.PI)*.25:1;
   const size=Math.min(2,Math.max(.45,geo.size*.07));mu.uTick.value=size*k*(1+(reduced||state!=='hover'?0:.12*Math.sin(time*Math.PI*2*.9)));
   mu.uTickOn.value=state==='locked'?0:1;
  },
  dispose(){effect?.removeFromParent();geo?.outline.dispose();geo?.marks.dispose();mats.forEach(m=>m.dispose());effect=null;}};
}

/** World-space silhouettes registered by their builders (comic look only): the facade kit's buildings (comicFacadesDress.ts
 *  placeComicFacade, by label), asked for on the first hover. */
export const HI_SHAPES=new Map<string,()=>HiPart[]>();
type Box={w:number;h:number;d:number;x:number;y:number;z:number};
/** buildingGlow kinds drawn by the facade kit under the comic look: their label there. */
const FACADE_OF:Record<string,string|readonly string[]>={arcade:'ARCADE',coaches:'PLAYER DEVELOPMENT',/** the two shops share a kind: the one registered nearest the target */konbini:['KONBINI','CORAL CAY KONBINI']};
/** The comic parts for one buildingGlow target, in root space. The kit's massing where the target wears the kit; the station's hip
 *  roof and the café's gable as roofs; else the target's own part boxes (the separately coded landmarks, the ferry, a train car). */
export function comicPartsFor(root:T.Object3D,kind:string,shapes:readonly Box[],height:number):HiPart[]{
 root.updateWorldMatrix(true,false);const o=new T.Vector3().setFromMatrixPosition(root.matrixWorld),of=FACADE_OF[kind];
 const near=(l:string)=>{const f=HI_SHAPES.get(l);if(!f)return Infinity;const p=f()[0].poly;let x=0,z=0;for(const q of p){x+=q[0];z+=q[1];}return Math.hypot(x/p.length-o.x,z/p.length-o.z);};
 const label=typeof of==='string'?of:of?[...of].sort((a,b)=>near(a)-near(b))[0]:undefined,kit=label&&(typeof of==='string'||near(label)<12)?HI_SHAPES.get(label):undefined;
 if(kit){
  return kit().map(p=>({...p,poly:p.poly.map(([x,z])=>[x-o.x,z-o.z] as const),y0:p.y0-o.y,eave:p.eave-o.y,top:p.top-o.y}));}
 if(kind==='station'){// walls (8 m x 4.6 m), the tiled hip roof: eaves 9.6 m x depth + 2.5 m from 0.14 m over the walls, 1.9 m rise (trainWorld.ts)
  const w=shapes[0],e=height+.14;return [boxPart({...w,h:height,y:height/2}),{poly:rectPoly(0,0,9.6,4.6+2.5),y0:e-.12,eave:e,top:e+1.9,roof:'hip',ridge:'x'}];}
 if(kind==='cafe'){// Café by the Sea: the gable roof over the upper floor (shape 2: its bounds), the rest as boxes
  return shapes.map((s,i)=>i===2?{poly:rectPoly(s.x,s.z,s.w,s.d),y0:s.y-s.h/2,eave:s.y-s.h/2+.15,top:s.y+s.h/2,roof:'gable' as const,ridge:'x' as const}:boxPart(s));}
 if(kind==='train'){// an Island Line car (root at the body's floor): upright sides to the side top (2.05 m), the curved roof to 2.7 m
  const s=shapes[0];return [{poly:rectPoly(0,0,s.w,s.d),y0:s.y-s.h/2,eave:2.1,top:s.y+s.h/2,roof:'barrel',ridge:'z'}];}
 return shapes.map(boxPart);}

/** The facade kit's massing as parts (world): the shell (its plan, flat roof at h), each extra storey with its roof, the solid roof
 *  furniture big enough to change the outline. */
export function facadeParts(shell:{x:number;y:number;z:number;w:number;d:number;h:number;radius:number},masses:readonly {x:number;z:number;w:number;d:number;floor:number;top:number;kind:string;roof?:{kind:string;ridge:'x'|'z';eave:number}}[]):HiPart[]{
 const roofOf=(k:string):HiRoof=>k==='gable'||k==='hip'||k==='mansard'||k==='lean'||k==='spire'?k:'flat';
 const parts:HiPart[]=[{poly:rectPoly(shell.x,shell.z,shell.w,shell.d,shell.radius),y0:shell.y,eave:shell.y+shell.h+.25,top:shell.y+shell.h+.25,roof:'flat'}];
 for(const m of masses){if(m.kind!=='storey'&&m.w*m.d<1.2)continue;const roof=m.roof?roofOf(m.roof.kind):'flat';
  parts.push({poly:rectPoly(m.x,m.z,m.w,m.d),y0:m.floor,eave:m.roof?m.roof.eave:m.top,top:m.top,roof,ridge:m.roof?.ridge});}
 return parts;}

try{if(process.env.NODE_ENV!=='production'&&typeof window!=='undefined'){
 HI_DEV.shapes=HI_SHAPES;
 HI_DEV.demoKind=(scene,kind,shapes,height,matrix,state)=>{const root=new T.Group();root.name='comic-hi-demo';root.matrixAutoUpdate=false;root.matrix.fromArray(matrix);scene.add(root);root.updateMatrixWorld(true);
  const h=createComicHighlight(root,()=>comicPartsFor(root,kind,shapes,height));for(let i=0;i<40;i++)h.update(true,.05,false,state);return {dispose(){h.dispose();root.removeFromParent();}};};
 HI_DEV.demo=(scene,label,state)=>{const f=HI_SHAPES.get(label);if(!f)return null;const root=new T.Group();root.name='comic-hi-demo';scene.add(root);const h=createComicHighlight(root,f);for(let i=0;i<40;i++)h.update(true,.05,false,state);
  return {get top(){return h.top;},get tris(){return h.tris;},dispose(){h.dispose();root.removeFromParent();}};};
 (window as unknown as {__comicHi?:typeof HI_DEV}).__comicHi=HI_DEV;}}catch{}
