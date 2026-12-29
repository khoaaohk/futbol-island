/**
 * A tiny modelling kit for everything under the sea: soft lumps, bent tubes, ruffled sheets. Each piece writes smooth shared corners and
 * a few numbers per corner that the shader paints with, so one grey model serves every colour.
 *   color  a fixed colour (rock, wood)      aM = (slot: 0 fixed, .5 second colour, 1 first colour | light tip | shade | sway)
 *   aP     = (u, v, pattern): 0..1 = how strong the small polyps are, 1..2 = winding brain grooves
 */
import * as T from 'three';
export type V3=[number,number,number];
export type Paint={c?:V3;slot?:0|.5|1;/** Light tip from .. to along the piece. */tip?:[number,number];/** Shade from .. to along the piece. */ao?:[number,number];/** Sway from .. to. */sway?:[number,number];/** Pattern strength and size. */pat?:number;ps?:number};
export const rgb=(h:string):V3=>{const c=new T.Color(h);return[c.r,c.g,c.b];};
export function dice(seed:number){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
/** Lumps no finer than the corners can carry: a wave of three corners is not a lump, it is a jagged outline. */
const nz=(x:number,y:number,z:number,s:number)=>Math.sin(x*2.1+s)*Math.cos(z*1.9+s*1.7)*.55+Math.sin(y*2.7+x*1.3+s*2.3)*.33+Math.sin(z*2.6+x*1.7+s)*.12;
/** How high up its foot a stone still wears drifted sand (m): aM.w = 1 on the floor .. 0 up there (landmarks.ts writes it, field.ts paints it). */
export const FOOT=1.6;
const W:V3=[1,1,1];
export class Shape{
 pos:number[]=[];col:number[]=[];m:number[]=[];p:number[]=[];idx:number[]=[];
 /** What is added now is only in the full model: it grows out of the simple one as you come nearer (morph.ts), from its own foot, or from where this says. */more:boolean|((p:V3)=>V3)=false;
 /** Per corner the point it grows from; NaN = the simple model has this part too. */from:number[]=[];
 /** The foot of what is being added. */private foot:V3=[0,.3,0];
 /** Corners that lie on one another (a seam): they share one normal. */
 private twin:number[]=[];
 /** Corners whose light is that of a round thing: from, to, middle, how much. */
 private round:number[][]=[];
 get n(){return this.pos.length/3;}
 /** For the copy of a large thing that is only seen from afar: this share of the corners round and along (`distant`). */static cut=1;
 v(x:number,y:number,z:number,k:number,P:Paint,u=0,v=0){
  const c=P.c??W,f=(r:[number,number]|undefined,d:number)=>r?r[0]+(r[1]-r[0])*k:d;
  this.pos.push(x,y,z);this.col.push(c[0],c[1],c[2]);const s=P.slot??0;{const q=typeof this.more==='function'?this.more([x,y,z]):this.foot;for(let i=0;i<3;i++)this.from.push(this.more?q[i]:NaN);}this.m.push(s,f(P.tip,0),f(P.ao,1),f(P.sway,0));this.p.push(u*(P.ps??1),v*(P.ps??1),P.pat??0);return this.n-1;}
 quad(a:number,b:number,c:number,d:number){this.idx.push(a,b,c,a,c,d);}
 /** A soft lump. `low` cuts it flat under that height (0..1 of the ball, 0 = whole). */
 blob(at:V3,r:V3,P:Paint,o:{seg?:number;rings?:number;rough?:number;freq?:number;seed?:number;low?:number;ridge?:number}={}){
  const q=Shape.cut,seg=q<1?Math.max(6,Math.round((o.seg??8)*q)):o.seg??8,rings=q<1?Math.max(3,Math.round((o.rings??5)*q)):o.rings??5,low=o.low??0,b=this.n;this.foot=at;
  for(let j=0;j<=rings;j++){const t=j/rings,a=t*Math.PI*(1-low*.5);
   for(let i=0;i<=seg;i++){const h=i/seg*Math.PI*2,sx=Math.sin(a)*Math.cos(h),sy=Math.cos(a),sz=Math.sin(a)*Math.sin(h),f=1+(o.rough??0)*nz(sx*(o.freq??1.4),sy*(o.freq??1.4),sz*(o.freq??1.4),o.seed??0)+(o.ridge??0)*Math.cos(h*seg*.5)*Math.sin(a);
    this.v(at[0]+sx*r[0]*f,at[1]+sy*r[1]*f,at[2]+sz*r[2]*f,1-t,P,i/seg*3*r[0],t*2*r[1]);}}
  const w=seg+1;for(let j=0;j<rings;j++)for(let i=0;i<seg;i++){const q=b+j*w+i;if(j>0)this.idx.push(q,q+1,q+w+1);if(j<rings-1||low>0)this.idx.push(q,q+w+1,q+w);}
  for(let j=0;j<=rings;j++)this.twin.push(b+j*w,b+j*w+seg);for(let i=0;i<seg;i++)this.twin.push(b+i,b+i+1);
  return this;}
 /** A turned thing: `prof` = (radius, height) from the first point to the last; `wob(angle, k)` stretches the radius, `lift` the height.
  * `seg` = corners round it, or one number for each ring: many on a rim, whose outline the eye follows, few on the stem and in the middle. */
 lathe(at:V3,prof:readonly (readonly [number,number])[],seg:number|readonly number[],P:Paint,o:{wob?:(a:number,k:number)=>number;lift?:(a:number,k:number)=>number;lean?:[number,number]}={}){
  const n=prof.length-1,S=prof.map((_,j)=>{const m=typeof seg==='number'?seg:seg[j];return Shape.cut<1?Math.max(5,Math.round(m*Shape.cut)):m;}),B:number[]=[];let len=0;this.foot=at;
  for(let j=0;j<=n;j++){const k=j/n,[r,y]=prof[j],m=S[j];B[j]=this.n;if(j)len+=Math.hypot(r-prof[j-1][0],y-prof[j-1][1]);
   for(let i=0;i<=m;i++){const a=(i%m)/m*Math.PI*2,R=r*(o.wob?o.wob(a,k):1),h=y+(o.lift?o.lift(a,k):0);this.v(at[0]+Math.cos(a)*R+(o.lean?.[0]??0)*h,at[1]+h,at[2]+Math.sin(a)*R+(o.lean?.[1]??0)*h,k,P,i/m*3,len);}}
  for(let j=0;j<n;j++){const q=B[j],w=B[j+1],m=S[j],l=S[j+1];if(m===l)for(let i=0;i<m;i++){if(prof[j][0]>1e-4)this.idx.push(q+i,w+i+1,q+i+1);if(prof[j+1][0]>1e-4)this.idx.push(q+i,w+i,w+i+1);}
   else for(let i=0,k=0;i<m||k<l;)if(k>=l||(i<m&&(i+.5)/m<(k+.5)/l)){if(prof[j][0]>1e-4)this.idx.push(q+i,w+k,q+i+1);i++;}else{if(prof[j+1][0]>1e-4)this.idx.push(q+i,w+k,w+k+1);k++;}}
  for(let j=0;j<=n;j++){this.twin.push(B[j],B[j]+S[j]);if(prof[j][0]<=1e-4)for(let i=0;i<S[j];i++)this.twin.push(B[j]+i,B[j]+i+1);}
  return this;}
 /** Everything since corner `from` takes the light of a ball round `c` by `k`: bushy things look full, not folded. */
 soft(from:number,c:V3,k:number){this.round.push([from,this.n,c[0],c[1],c[2],k]);return this;}
 /** A tube along points with a radius at each; `open` leaves the end as a cup (its inside darker). */
 tube(pts:V3[],r:number[],round:number,P:Paint,o:{/** `round` is what it shall be, near and far. */own?:boolean;open?:boolean;flat?:number;/** A round end. */ball?:boolean}={}){
  const seg=Shape.cut<1&&!o.own?Math.max(4,Math.round(round*Shape.cut)):round,b=this.n,n=pts.length,d=new T.Vector3(),u=new T.Vector3(0,0,1),s=new T.Vector3(),w=seg+1;let len=0;this.foot=pts[0];
  for(let j=0;j<n;j++){const a=pts[Math.max(0,j-1)],c=pts[Math.min(n-1,j+1)];d.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]).normalize();if(Math.abs(u.dot(d))>.95)u.set(1,0,0);s.crossVectors(d,u).normalize();u.crossVectors(s,d).normalize();
   if(j)len+=Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1],pts[j][2]-pts[j-1][2]);
   for(let i=0;i<=seg;i++){const h=i/seg*Math.PI*2,cx=Math.cos(h)*r[j],cy=Math.sin(h)*r[j]*(o.flat??1);this.v(pts[j][0]+s.x*cx+u.x*cy,pts[j][1]+s.y*cx+u.y*cy,pts[j][2]+s.z*cx+u.z*cy,j/(n-1),P,i/seg,len);}}
  for(let j=0;j<n-1;j++)for(let i=0;i<seg;i++){const q=b+j*w+i;this.idx.push(q,q+w,q+w+1,q,q+w+1,q+1);}
  for(let j=0;j<n;j++)this.twin.push(b+j*w,b+j*w+seg);
  const e=pts[n-1];let L=b+(n-1)*w;
  if(o.ball&&r[n-1]>.004)for(const [w_,up] of seg<12?[[.72,.62]]:[[.88,.47],[.54,.84]]){const R=r[n-1],q=this.n;for(let i=0;i<=seg;i++){const h=i/seg*Math.PI*2,cx=Math.cos(h)*R*w_,cy=Math.sin(h)*R*w_*(o.flat??1);this.v(e[0]+s.x*cx+u.x*cy+d.x*R*up,e[1]+s.y*cx+u.y*cy+d.y*R*up,e[2]+s.z*cx+u.z*cy+d.z*R*up,1,P,i/seg,len+R*up);}for(let i=0;i<seg;i++)this.idx.push(L+i,q+i,q+i+1,L+i,q+i+1,L+i+1);this.twin.push(q,q+seg);L=q;}
  if(o.open){const c=this.v(e[0]-d.x*r[n-1]*1.2,e[1]-d.y*r[n-1]*1.2,e[2]-d.z*r[n-1]*1.2,1,{...P,ao:[.25,.25],tip:[0,0]});for(let i=0;i<seg;i++)this.idx.push(L+i,c,L+i+1);}
  else if(r[n-1]>.004){const g=o.ball?1:.8,c=this.v(e[0]+d.x*r[n-1]*g,e[1]+d.y*r[n-1]*g,e[2]+d.z*r[n-1]*g,1,P);for(let i=0;i<seg;i++)this.idx.push(L+i,c,L+i+1);}
  return this;}
 /** A sheet: f(u, v) for u, v in 0..1 gives its corners; k = v. Seen from both sides. */
 sheet(nu:number,nv:number,f:(u:number,v:number)=>V3,P:Paint,us=1,vs=1){
  const b=this.n;this.foot=f(.5,0);for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const q=f(i/nu,j/nv);this.v(q[0],q[1],q[2],j/nv,P,i/nu*us,j/nv*vs);}
  const w=nu+1;for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const q=b+j*w+i;this.idx.push(q,q+1,q+w+1,q,q+w+1,q+w);}return this;}
 /** A box with its own sharp sides; turn = yaw. */
 box(at:V3,s:V3,P:Paint,turn=0,lean=0){
  const c=Math.cos(turn),n=Math.sin(turn),cl=Math.cos(lean),sl=Math.sin(lean);this.foot=at;
  const q=(x:number,y:number,z:number):V3=>{const y1=y*cl-z*sl,z1=y*sl+z*cl;return[at[0]+x*c+z1*n,at[1]+y1,at[2]-x*n+z1*c];};
  for(const [a,b,d] of [[0,1,2],[1,2,0],[2,0,1]] as const)for(const e of [-1,1]){const g=(i:number,j:number)=>{const v:V3=[0,0,0];v[a]=e*s[a]/2;v[b]=i*s[b]/2;v[d]=j*s[d]/2;const w=q(...v);return this.v(w[0],w[1],w[2],v[1]/s[1]+.5,P,(i*.5+.5)*s[b],(j*.5+.5)*s[d]);};
   const k=[g(-1,-1),g(1,-1),g(1,1),g(-1,1)];if(e>0)this.quad(k[0],k[1],k[2],k[3]);else this.quad(k[3],k[2],k[1],k[0]);}
  return this;}
 /** Bands that meet without a crease: corners since `from` at the same place share their light. */
 weld(from:number){const seen=new Map<string,number>();for(let i=from;i<this.n;i++){const k=Math.round(this.pos[i*3]*500)+','+Math.round(this.pos[i*3+1]*500)+','+Math.round(this.pos[i*3+2]*500),a=seen.get(k);if(a===undefined)seen.set(k,i);else this.twin.push(a,i);}return this;}
 /** A box with round corners and edges (a cabin, a cushion). */
 pad(at:V3,size:V3,P:Paint,seg=16,round=5){const o=new Shape(),h=size[1],b=Math.min(.16,h*.2),c=b/Math.min(size[0],size[2])*2;o.lathe([0,0,0],[[1-c,-h/2],[1,-h/2+b],[1,h/2-b],[1-c*.3,h/2-b*.3],[1-c,h/2],[0,h/2+b*.15]],seg,P,{wob:a=>1/Math.pow(Math.pow(Math.abs(Math.cos(a)),round)+Math.pow(Math.abs(Math.sin(a)),round),1/round)});
  for(let i=0;i<o.n;i++){o.pos[i*3]*=size[0]/2;o.pos[i*3+2]*=size[2]/2;}return this.add(o,at);}
 add(o:Shape,at:V3=[0,0,0],yaw=0,s=1,tilt=0,roll=0){
  const M=new T.Matrix4().compose(new T.Vector3(...at),new T.Quaternion().setFromEuler(new T.Euler(tilt,yaw,roll,'YXZ')),new T.Vector3(s,s,s)),v=new T.Vector3(),b=this.n;
  for(let i=0;i<o.pos.length;i+=3){v.set(o.pos[i],o.pos[i+1],o.pos[i+2]).applyMatrix4(M);this.pos.push(v.x,v.y,v.z);}
  for(const x of o.col)this.col.push(x);for(const x of o.m)this.m.push(x);for(const x of o.p)this.p.push(x);for(const x of o.from)this.from.push(x);for(const i of o.idx)this.idx.push(i+b);for(const i of o.twin)this.twin.push(i+b);for(const q of o.round){v.set(q[2],q[3],q[4]).applyMatrix4(M);this.round.push([q[0]+b,q[1]+b,v.x,v.y,v.z,q[5]]);}return this;}
 /** Darker toward the ground (0 .. h metres), for things that stand on it. */
 ground(h:number,dark=.42){for(let i=0;i<this.n;i++){const k=Math.max(0,Math.min(1,this.pos[i*3+1]/h));this.m[i*4+2]*=dark+(1-dark)*k*(2-k);}return this;}
 geometry(g:T.BufferGeometry=new T.BufferGeometry()){return whole(this.steps(g));}
 /** The same a little at a time, a step a picture: corners, light, colours. */
 *steps(g:T.BufferGeometry=new T.BufferGeometry()):Generator<void,T.BufferGeometry>{
  const u8=(a:number[])=>Uint8Array.from(a,x=>Math.max(0,Math.min(255,Math.round(x*255))));
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(this.pos),3));g.setIndex(new T.BufferAttribute(new Uint16Array(this.idx),1));yield;g.computeVertexNormals();yield;
  const n=g.getAttribute('normal').array as Float32Array,q=new Int8Array(this.n*4),t=this.twin;
  // seams: the corners of a chain take one normal (twice along the chain, there and back)
  const meet=(a:number,b:number)=>{let x=n[a*3]+n[b*3],y=n[a*3+1]+n[b*3+1],z=n[a*3+2]+n[b*3+2];const l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l;n[a*3]=n[b*3]=x;n[a*3+1]=n[b*3+1]=y;n[a*3+2]=n[b*3+2]=z;};
  for(let i=0;i<t.length;i+=2)meet(t[i],t[i+1]);for(let i=t.length-2;i>=0;i-=2)meet(t[i],t[i+1]);yield;
  for(const [a,b,cx,cy,cz,k] of this.round)for(let i=a;i<b;i++){let x=this.pos[i*3]-cx,y=this.pos[i*3+1]-cy,z=this.pos[i*3+2]-cz;const l=Math.hypot(x,y,z)||1;x=n[i*3]*(1-k)+x/l*k;y=n[i*3+1]*(1-k)+y/l*k;z=n[i*3+2]*(1-k)+z/l*k;const m=Math.hypot(x,y,z)||1;n[i*3]=x/m;n[i*3+1]=y/m;n[i*3+2]=z/m;}
  for(let i=0;i<this.n;i++)for(let k=0;k<3;k++)q[i*4+k]=Math.round(n[i*3+k]*127);
  yield;g.setAttribute('normal',new T.BufferAttribute(q,4,true));g.setAttribute('color',new T.BufferAttribute(u8(this.col),3,true));yield;g.setAttribute('aM',new T.BufferAttribute(u8(this.m),4,true));g.setAttribute('aP',new T.BufferAttribute(new Float32Array(this.p),3));
  return g;}
}
/** The same work for a copy seen from afar only: fewer corners, the same shape. Other works go on between its steps. */
export function* distant<R>(w:Generator<void,R>,cut=.6):Generator<void,R>{for(;;){Shape.cut=cut;let r:IteratorResult<void,R>;try{r=w.next();}finally{Shape.cut=1;}if(r.done)return r.value;yield;}}
/** Every step of a work at once: tests, the bake, what is made before the dive. */
export function whole<R>(w:Generator<void,R>):R{let r=w.next();while(!r.done)r=w.next();return r.value;}
