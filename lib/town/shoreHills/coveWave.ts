// The cove's wave (?cove=1): the sheet of seaCrest.ts with its own outline and light, over the cove's shelf only. Same columns of coast, same clock (islandSea.ts uSeaA), same delay, so the froth on the sea and the strip on the sand
// belong to the same wave. It comes in as a glassy swell, stands up where the shelf begins, throws a thin lip, runs in as a soft roller that sinks and thins to a net. One draw, only while the camera is near.
// WHAT IT COSTS (Dec 30 2026; it was 37,408 triangles whenever a corner of the bay was in view): an instance is 14 triangles, a piece of coast by a part of the outline by one wave. Every picture only those are laid down that are in
// it and have a wave on them: 1 m of coast with all 15 lines of the outline (two instances) within NEAR metres, beyond that 2 m with the 8 lines of FAR. The columns lie in a small picture that never changes; an instance is four numbers.
// Handed in by seaCrest.ts (three.js, the shore's own words): this chunk pulls no island module forward.
import type * as THREE from 'three';
import type {CrestSource} from '../../graphics/seaCrest';
import {inside} from './bay';
import {BREAKS,COVE_GLSL} from './coveWords';
export type WaveKit={T:typeof THREE;PEAK_GLSL:string;CREST_LAG:string;FRONTS:number;LACE_M:number;keep(m:THREE.Material):void};
type P=readonly (readonly [number,number])[];
/** The outline from the back to the foot, [m towards the beach, share of the height]: coming in; standing up; the lip going over (it comes back under itself: the hollow); the roller. */
const HILL:P=[[-3.6,0],[-2.7,.07],[-2.0,.20],[-1.45,.38],[-.98,.59],[-.56,.80],[-.22,.94],[.05,1],[.32,.95],[.60,.81],[.88,.61],[1.16,.40],[1.48,.21],[1.86,.07],[2.3,0]],
 STAND:P=[[-3.0,0],[-2.2,.10],[-1.6,.25],[-1.12,.43],[-.74,.62],[-.42,.80],[-.16,.94],[.06,1.01],[.22,.99],[.32,.88],[.37,.70],[.42,.49],[.53,.27],[.78,.09],[1.2,0]],
 CURL:P=[[-2.8,0],[-2.0,.13],[-1.4,.31],[-.94,.51],[-.56,.70],[-.22,.86],[.10,.97],[.42,1.0],[.72,.91],[.92,.70],[.74,.74],[.44,.66],[.32,.38],[.52,.12],[1.0,0]],
 BANK:P=[[-3.0,0],[-2.2,.12],[-1.6,.29],[-1.1,.50],[-.68,.71],[-.30,.88],[.04,.98],[.36,1.0],[.64,.92],[.87,.77],[1.04,.58],[1.16,.39],[1.25,.22],[1.36,.09],[1.55,0]];
export const COVE_ROWS=HILL.length;
/** Lines of the outline an instance has, and which of them the far one keeps: the crest, the lip and the hollow under it stay. */
const PART=8,FAR=[0,2,4,6,7,9,11,14] as const,/** full to here (m) */NEAR=30,/** pieces of 1 m that come and go together */PIECE=4;
const vert=({CREST_LAG,PEAK_GLSL}:WaveKit,waves:number)=>/* glsl */`
attribute vec3 aRow;attribute vec4 aBit;/* column, next column, wave, part of the outline (0 back, 1 front, 2 all of it from afar) */uniform highp sampler2D uCols;
uniform vec3 uSf[28];uniform vec4 uFront[${waves}],uIsleBox;uniform sampler2D uIsleTex;uniform float uWaterTime,uReach;
varying vec4 vA,vB;varying vec3 vN,vW;varying vec3 vC;
${CREST_LAG}
${PEAK_GLSL}
${COVE_GLSL}
vec4 a0,a1,a2;
vec2 at(float D){return a0.xy*((D-5.)*(D-15.)/75.)-a0.zw*(D*(D-15.)/50.)+a1.xy*(D*(D-5.)/150.);}
vec4 isle(vec2 xz){return texture2D(uIsleTex,clamp((xz-uIsleBox.xy)/uIsleBox.zw,0.,1.));}
float ground(float D){return D<0.?mix(a2.y,a2.x,min(-D/1.2,1.3)):D<1.5?mix(a2.y,a2.z,D/1.5):mix(a2.z,a2.w,min(D/1.5-1.,1.));}
void main(){int col=int(mix(aBit.x,aBit.y,aRow.x)+.5),row=aBit.w<1.5?int(aRow.y+aBit.w*7.+.5):int(aRow.z+.5);
 a0=texelFetch(uCols,ivec2(0,col),0);a1=texelFetch(uCols,ivec2(1,col),0);a2=texelFetch(uCols,ivec2(2,col),0);vec4 F=uFront[int(aBit.z+.5)];
 gl_Position=vec4(2.,2.,2.,1.);vA=vB=vec4(0.);vN=vec3(0.,1.,0.);vW=vC=vec3(0.);if(F.y<=0.||a1.z<.02)return;
 float D=9.,s=a1.w,own=F.z;for(int i=0;i<5;i++){vec2 x=at(clamp(D,-1.,20.));D=mix(D,1.45*(seaLag(x,isle(x).gb)-F.x),i==0?1.:.8);}
 if(D>20.||D<-1.1)return;vec2 c=at(D);float op=mix(.9,coveOpen(c),a1.z),pk=wavePeak(c,F.y*97.),w=a1.z,db=${BREAKS},br=db-D,
 stand=smoothstep(-4.2,-.9,br),curl=smoothstep(-.9,.9,br),bank=smoothstep(1.0,2.6,br),run=smoothstep(2.4,8.5,br),
 live=smoothstep(20.,14.,D)*smoothstep(-1.1,-.2,D)*a1.z,
 h=1.02*op*(.55+.45*min(F.y,1.1))*(.50+.62*pk)*mix(.30,1.,smoothstep(-8.,-.6,br))*mix(1.,.74,bank)*mix(1.,.34,run)*mix(.3,1.,smoothstep(-.6,2.6,D))*live;
 vec4 aHill=texelFetch(uCols,ivec2(3,row),0),aStand=texelFetch(uCols,ivec2(4,row),0),aCurl=texelFetch(uCols,ivec2(5,row),0),aBank=texelFetch(uCols,ivec2(6,row),0);
 vec4 o=mix(mix(mix(aHill,aStand,stand),aCurl,curl),aBank,bank);
 float lump=sin(s*1.7+own*3.+uWaterTime*1.7)*.5+sin(s*3.1-uWaterTime*2.3+own)*.5,wide=mix(1.55,1.,stand)*mix(.62,1.12,smoothstep(.08,.70,h));
 vec2 k=vec2(wide,h*(1.+.12*bank*lump*o.y));
 float x=o.x*k.x+bank*.22*lump*smoothstep(-.2,.6,o.x)+curl*(1.-bank)*.16*lump*smoothstep(.2,.9,o.x),dv=D-x;vec2 xz=at(dv),f=normalize(at(dv-.6)-at(dv+.6)),t=o.zw*k;
 vec3 pos=vec3(xz.x,ground(dv)+.012+o.y*k.y,xz.y);vec4 mv=viewMatrix*vec4(pos,1.);float far=length(mv.xyz);gl_Position=projectionMatrix*vec4(mv.xyz*(1.-min((.34+.010*far)/max(far,1.),.3)),1.);
 vN=normalize(vec3(f*-t.y,t.x).xzy);vW=pos;vA=vec4(o.y,x,br,h);vB=vec4(max(stand*.6,curl),bank,live*smoothstep(uReach,uReach*.72,distance(cameraPosition,pos))*smoothstep(.03,.10,h),smoothstep(-.9,1.2,D));vC=vec3(s,D,db);}`;
const frag=({LACE_M}:WaveKit)=>/* glsl */`
uniform vec3 uSf[28];uniform sampler2D uSeaFoam;uniform float uWaterTime;varying vec4 vA,vB;varying vec3 vN,vW;varying vec3 vC;
void main(){float y=vA.x,x=vA.y,br=vA.z,h=vA.w,lip=vB.x,bank=vB.y;if(vB.z<=.004)discard;
 vec3 V=normalize(cameraPosition-vW),N=normalize(vN);float front=smoothstep(-.10,.16,x);
 vec2 w=vW.xz+.3*sin(vW.zx*.85+uWaterTime*.5);
 vec4 fo=texture2D(uSeaFoam,(w+N.xz*(y*h*1.5))*${(1/LACE_M).toFixed(5)}),st=texture2D(uSeaFoam,vec2(vC.x*.11+x*.05,x*.05+.3+vA.x*.06));
 N=normalize(N+vec3(st.g-.5,0.,fo.g-.5)*.26);if(dot(N,V)<0.)N=normalize(N-V*dot(N,V)*1.02);
 float fl=1.-max(dot(N,V),0.),sun=max(dot(N,uSf[11]),0.),dk=min(uSf[12].x*2.,1.),thin=smoothstep(.30,1.02,y);
 /* clear water: deep in the hollow, lit through where it is thin */
 vec3 c=mix(mix(uSf[2],uSf[21],.35+.4*thin),uSf[1],front*smoothstep(mix(1.05,.80,lip),.10,y)*mix(.46,.62-.26*dk,lip));
 vec3 G=mix(uSf[17],uSf[21],.62*dk);c=mix(c,G,thin*(.20+.42*front)*(1.-.35*bank)*mix(.35,1.,max(lip,bank)));/* a swell coming in is a darker face with a thin light rim, not a pale ribbon */
 c+=G*front*smoothstep(.50,.74,st.r)*smoothstep(.08,.6,y)*.16;
 c=mix(c,mix(uSf[19],uSf[5],.5*N.y),fl*fl*fl*(.52-.30*dk)*(1.-.55*front)*mix(.4,1.,max(lip,bank)));c+=uSf[6]*sun*sun*(.05+.26*smoothstep(.62,.80,st.r))*(1.-.5*front)*(1.-.6*dk);
 /* froth: flecks on the lip, tongues down the face as it goes over, a soft bank, then a net that thins */
 float n=.62*fo.r+.38*st.g,old=smoothstep(2.4,8.,br),
 edge=lip*smoothstep(.86,1.,y+.10*(st.g-.5))*smoothstep(-1.4,.2,br+1.8*(st.g-.5))*.60,
 pour=smoothstep(.2,2.0,br+2.2*(st.g-.5))*(.34+.46*smoothstep(.05,.7,y)),
 laid=.84*exp(min(x,0.)*.36)*smoothstep(-.4,.9,br+x),
 life=clamp(mix(laid,max(edge,pour*mix(1.,.80,old)),front)*(.35+.65*vB.w)*(1.-max(uSf[12].x-.5,0.)),0.,1.),
 foam=smoothstep(1.-life,1.24-life,fo.r*.82+.18*st.r)*smoothstep(.02,.2,life);
 float heap=.7*fo.b+.3*st.b,lit=smoothstep(.10,.90,heap*.9+.46*sun+.26*y-.26);vec3 f=mix(uSf[18],uSf[7],lit);
 f=mix(mix(uSf[18],uSf[1],.34),f,smoothstep(-.15,.45,y+.5*(heap-.5)+.5*(1.-front)));
 c=mix(c,f,foam);
 float body=(1.-smoothstep(.62,.97,fl)*(1.-.7*lip))*smoothstep(0.,.42,y)*mix(.30,.80,lip)*mix(1.,.45,(1.-front)*(1.-y)),a=max(body*mix(1.,.72,bank)*mix(1.,.20,old)*vB.w,foam*smoothstep(.02,.12,y+.30*(fo.g-.62)));
 float sh=front*lip*vB.w*smoothstep(0.,.12,y)*smoothstep(.40,.12,y)*.16;a=max(a,sh);
 c=mix(c,uSf[13],(1.-exp(-length(cameraPosition-vW)*uSf[12].y))*.5);
 gl_FragColor=vec4(c,a*vB.z);
 #include <colorspace_fragment>
}`;
/** The sheet: `cols` = the coast's columns (seaCrest.ts crestColumns), of which it takes the cove's and lays today's sheet flat there. */
export function coveWave(kit:WaveKit,src:CrestSource,cols:{data:Float32Array;join:Uint8Array;n:number},stride:number){
 const {T,FRONTS}=kit,own:number[]=[],D=cols.data;for(let i=0;i<cols.n;i++){const o=i*stride,k=Math.max(inside(D[o+2],D[o+3]),inside(D[o],D[o+1]));if(k>0)own.push(...D.subarray(o,o+6),D[o+6]*k,...D.subarray(o+7,o+stride),cols.join[i]);}
 for(let i=0;i<cols.n;i++){const o=i*stride;D[o+6]*=1-Math.max(inside(D[o+2],D[o+3]),inside(D[o],D[o+1]));}
 const S=stride+1,N=own.length/S,mine=Float32Array.from(own);if(N<8)return null;
 // columns (3 numbers of four) and the four outlines (place, slope) in one picture, 7 wide; read by number, never between two
 const R=COVE_ROWS,{water,sea}=src,H=Math.max(N,R),cells=new Float32Array(7*H*4);for(let i=0;i<N;i++)cells.set(mine.subarray(i*S,i*S+stride),i*28);
 [HILL,STAND,CURL,BANK].forEach((o,k)=>{for(let r=0;r<R;r++){const a=o[Math.max(0,r-1)],b=o[Math.min(R-1,r+1)];cells.set([o[r][0],o[r][1],b[0]-a[0],b[1]-a[1]],(r*7+3+k)*4);}});
 const picture=new T.DataTexture(cells,7,H,T.RGBAFormat,T.FloatType);picture.needsUpdate=true;
 // pieces of coast: their columns, a ball round them from the sand out to where the waves show, and when a wave comes to them (seaLag without its noise)
 type Piece={from:number;to:number;x:number;z:number;r:number;lag:number};const pieces:Piece[]=[],live=(i:number)=>i<N-1&&!!mine[i*S+stride]&&mine[i*S+6]+mine[i*S+S+6]>=.04;let mx=0,mz=0;
 for(let i=0;i<N-1;){if(!live(i)){i++;continue;}let e=i+1;while(e-i<PIECE&&live(e))e++;let x=0,z=0,n=0;for(let c=i;c<=e;c++){const o=c*S;x+=mine[o]*.37+mine[o+4]*.63;z+=mine[o+1]*.37+mine[o+5]*.63;n++;}x/=n;z/=n;let r=0;for(let c=i;c<=e;c++){const o=c*S;r=Math.max(r,Math.hypot(mine[o]-x,mine[o+1]-z),Math.hypot(mine[o]+(mine[o+4]-mine[o])*1.33-x,mine[o+1]+(mine[o+5]-mine[o+1])*1.33-z));}/* from the sand to 20 m out, where it begins to show */
  pieces.push({from:i,to:e,x,z,r:r+1,lag:1.4+1.4*Math.sin(x*.031+z*.023)});mx+=x;mz+=z;i=e;}
 if(!pieces.length)return null;mx/=pieces.length;mz/=pieces.length;let far=0;for(const p of pieces)far=Math.max(far,Math.hypot(p.x-mx,p.z-mz)+p.r);
 const waves=(sea.uSeaA.value as THREE.Vector4[]).length,most=FRONTS*2*N,row=new Float32Array(PART*2*3),index:number[]=[],geo=new T.InstancedBufferGeometry();
 for(let r=0;r<PART;r++)for(let s=0;s<2;s++){const i=r*2+s;row.set([s,r,FAR[r]],i*3);if(r<PART-1&&!s)index.push(i,i+1,i+2,i+2,i+1,i+3);}
 geo.setAttribute('position',new T.BufferAttribute(row,3));geo.setAttribute('aRow',geo.attributes.position);geo.setIndex(index);const bits=new T.InstancedBufferAttribute(new Float32Array(most*4),4);bits.setUsage(T.DynamicDrawUsage);geo.setAttribute('aBit',bits);geo.instanceCount=0;
 const front={value:Array.from({length:waves},()=>new T.Vector4())},reach={value:110},mat=new T.ShaderMaterial({vertexShader:vert(kit,waves),fragmentShader:frag(kit),transparent:true,side:T.DoubleSide,uniforms:{uCols:{value:picture},uFront:front,uReach:reach,uSf:src.surf.uSf,uSeaFoam:src.foam,uIsleTex:water.uIsleTex,uIsleBox:water.uIsleBox,uWaterTime:water.uWaterTime} as Record<string,THREE.IUniform>});
 kit.keep(mat);mat.name='cove-wave';const mesh=new T.Mesh(geo,mat);mesh.name='cove-wave';mesh.renderOrder=.76;mesh.matrixAutoUpdate=false;mesh.raycast=()=>{};geo.boundingSphere=new T.Sphere(new T.Vector3(mx,0,mz),far);
 const view=new T.Matrix4(),eye=new T.Frustum(),ball=new T.Sphere(),on:number[]=[];let ready=0,last:unknown=null;
 /** The pieces for this eye. The list is on the chip a picture later (three.js has sent the numbers before it asks), so what is just outside the picture is in it already. */
 const lay=(cam:THREE.Camera,x:number,z:number)=>{const a=bits.array as Float32Array,A=front.value,all=cam!==last;last=cam;let k=0,close=false;eye.setFromProjectionMatrix(view.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  for(const p of on.length?pieces:[]){const d=Math.hypot(p.x-x,p.z-z)-p.r;if(d>reach.value*.95)continue;/* thinned to nothing there */ball.center.set(p.x,0,p.z);ball.radius=p.r+2.5;if(!all&&!eye.intersectsSphere(ball))continue;const near=d<NEAR;close||=d<50;
   for(const w of on){const t=p.lag-A[w].x;/* metres offshore, with all its noise could add */if(1.45*(t+3.8)<-1.1||1.45*(t-.7)>19.6)continue;
    for(let c=p.from;c<p.to;c+=near?1:2){const e=Math.min(p.to,c+(near?1:2));if(near){a.set([c,e,w,0,c,e,w,1],k*4);k+=2;}else a.set([c,e,w,2],k++*4);}}}
  if(!close&&k<40)k=0;/* a last bit of it far away is not worth a draw */
  if(k||ready)bits.needsUpdate=true;ready=k;bits.clearUpdateRanges();if(k)bits.addUpdateRange(0,k*4);};
 mesh.onBeforeRender=(_r,_s,cam)=>{geo.instanceCount=ready;const e=cam.matrixWorld.elements,detail=water.uWaterDetail.value as number,A=sea.uSeaA.value as THREE.Vector4[];reach.value=detail>1.5?120:80;on.length=0;
  const here=detail>.5&&e[13]<reach.value&&e[13]>-.4&&Math.hypot(e[12]-mx,e[14]-mz)<far+reach.value;for(let i=0;i<waves;i++){const w=A[i],go=here&&w.y>0&&w.x>-15&&w.x<7&&on.length<FRONTS;if(go)on.push(i);front.value[i].set(go?w.x:0,go?w.y:0,go?w.w:0,0);}lay(cam,e[12],e[14]);mat.uniformsNeedUpdate=true;};
 /** Is any of today's columns (2 x `stride` numbers each, seaCrest.ts) in the picture? The two sheets take turns: where one ends the other begins, and mostly only one is seen. */
 const sees=(cam:THREE.Camera,a:Float32Array,n:number)=>{eye.setFromProjectionMatrix(view.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));ball.radius=9;for(let i=0;i<n;i++){const o=i*stride*2;if(a[o+6]+a[o+stride+6]<.24)continue;/* a few centimetres high: nobody sees it */ball.center.set((a[o]+a[o+4])/2,0,(a[o+1]+a[o+5])/2);if(eye.intersectsSphere(ball))return true;}return false;};
 return {mesh,columns:N,sees,dispose(){mesh.removeFromParent();geo.dispose();mat.dispose();picture.dispose();}};
}
