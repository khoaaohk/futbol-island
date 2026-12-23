/**
 * The wave and the whole sea around it as ONE mesh and ONE draw: 97 x 5 numbers (waveShape.ts) bent into shape by the vertex shader.
 * The mesh stands still around the breaking point (its columns are fixed in D); what moves is the water in it: along the crest at the peel speed,
 * up the face and round the lip at the speed of the sea. No reflections, no copies of the screen, no second pass, nothing see-through.
 */
import * as T from 'three';
import { TROUGH_T, WAVE_GLSL, WAVE_ROWS, WAVE_STAGES, waveSpeed, waveTable, type WaveSpec } from './waveShape';
import { REEF_TILE } from './surfPaint';
import { SKY_GLSL, type SurfUniforms } from './surfLight';

/** Metres after which every pattern repeats: tile sizes divide it, so the running water wraps without a jump and stays exact on phones. */
export const WRAP = 96;

/** Metres of water (in H) the sunlight crosses before it reaches each point of the five curves: the lip glows because this is short there, for no other reason. */
export function sunPaths(hollow: number, sun: { x: number; y: number }): Float32Array {
  const { data } = waveTable(hollow), out = new Float32Array(WAVE_ROWS * WAVE_STAGES), l = Math.hypot(sun.x, sun.y), dx = sun.x / l, dy = sun.y / l;
  const hits: number[] = [];
  for (let s = 0; s < WAVE_STAGES; s++) for (let k = 0; k < WAVE_ROWS; k++) {
    const o = (s * WAVE_ROWS + k) * 4, x = data[o], y = data[o + 1]; hits.length = 0;
    for (let q = 0; q < WAVE_ROWS - 1; q++) {
      if (q === k || q === k - 1) continue;
      const a = (s * WAVE_ROWS + q) * 4, ax = data[a] - x, ay = data[a + 1] - y, ex = data[a + 4] - data[a], ey = data[a + 5] - data[a + 1], det = ex * dy - ey * dx;
      if (Math.abs(det) < 1e-9) continue;
      const far = (ex * ay - ey * ax) / det, u = (dx * ay - dy * ax) / det;
      if (u >= 0 && u < 1 && far > 1e-4) hits.push(far);
    }
    hits.sort((a, b) => a - b);
    let wet = -data[o + 3] * dx + data[o + 2] * dy < 0, from = 0, sum = 0;
    for (const h of hits) { if (wet) sum += h - from; wet = !wet; from = h; }
    out[s * WAVE_ROWS + k] = sum * l;
  }
  // soft: the light spreads in water
  const soft = out.slice();
  for (let s = 0; s < WAVE_STAGES; s++) for (let k = 0; k < WAVE_ROWS; k++) {
    let sum = 0, n = 0; for (let q = -2; q <= 2; q++) { const j = k + q; if (j < 0 || j >= WAVE_ROWS) continue; const w = 3 - Math.abs(q); sum += w * out[s * WAVE_ROWS + j]; n += w; }
    soft[s * WAVE_ROWS + k] = sum / n;
  }
  return soft;
}

export type SurfTier = 0 | 1 | 2;
const GRID = [{ step: 1, near: 104, far: 11 }, { step: 1, near: 76, far: 9 }, { step: 2, near: 50, far: 7 }];

/** Columns in D: close where the wave breaks, wide apart far away. */
export function columns(tier: SurfTier, H: number): number[] {
  const g = GRID[tier], out: number[] = [], lo = -9, hi = 6;
  // closest where the lip leaves the wall (D -1.6 .. .8): its outline against the sky must be a curve
  const w = (D: number) => 1 / (0.05 + 0.055 * Math.max(0, Math.abs(D + 0.4) - 1.2));
  const N = 600; let sum = 0; const cum = [0];
  for (let i = 0; i < N; i++) { sum += w(lo + ((i + 0.5) / N) * (hi - lo)); cum.push(sum); }
  for (let j = 0, i = 0; j <= g.near; j++) { const a = (j / g.near) * sum; while (i < N - 1 && cum[i + 1] < a) i++; out.push(lo + ((i + (a - cum[i]) / (cum[i + 1] - cum[i])) / N) * (hi - lo)); }
  const reach = 1800 / H;
  for (let j = 1; j <= g.far; j++) { const u = j / g.far, far = 0.55 * j + (u ** 5) * reach + 14 * u * u; out.push(hi + far); out.unshift(lo - far); }
  return out;
}

export function waveGeometry(tier: SurfTier, H: number): T.BufferGeometry {
  const cols = columns(tier, H), rows: [number, number][] = [], step = GRID[tier].step;
  const out = tier === 2 ? [2, 7, 25, 120, 1800] : [1.5, 4, 9, 20, 55, 200, 1800];
  for (let i = out.length - 1; i >= 0; i--) rows.push([0, -out[i]]);
  for (let k = 0; k < WAVE_ROWS; k++) {
    // the long flat ends and the gentle back need fewer rows than the lip and the wall
    const t = k / (WAVE_ROWS - 1), skip = t < 0.3 ? 3 : t < 0.42 ? 2 : t > 0.9 ? 2 : 1;
    if (k % (skip * step) === 0 || k === WAVE_ROWS - 1) rows.push([k, 0]);
  }
  for (const e of out) rows.push([WAVE_ROWS - 1, e]);
  const pos = new Float32Array(rows.length * cols.length * 3), idx: number[] = [], C = cols.length;
  rows.forEach(([k, e], r) => cols.forEach((D, c) => pos.set([k, D, e], (r * C + c) * 3)));
  // beach side first: what is near hides what is behind before that is drawn
  for (let r = rows.length - 2; r >= 0; r--) for (let c = 0; c < C - 1; c++) { const a = r * C + c, b = a + 1, d = a + C, e = d + 1; idx.push(a, b, d, b, e, d); }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setIndex(idx);
  return geo;
}

const VERT = `${WAVE_GLSL}
uniform highp sampler2D uWaveTab,uWaveArc;uniform vec4 uWave,uRun,uBig;
varying vec3 vP,vN,vFl,vI,vT;varying vec4 vFo;
void main(){
 float H=uWave.x,L=uWave.y,dir=uWave.z,D=position.y,e=position.z,t=position.x/96.;int k=int(position.x+.5);
 float b=waveStage(D,L),i=min(floor(b),3.),f=b-i,g=f*f*(3.-2.*f),hi=waveCrest(D,L);int s=int(i+.5);
 vec4 A=texelFetch(uWaveTab,ivec2(k,s),0),B=texelFetch(uWaveTab,ivec2(k,s+1),0),c=mix(A,B,g),q=mix(texelFetch(uWaveArc,ivec2(k,s),0),texelFetch(uWaveArc,ivec2(k,s+1),0),g);
 vec2 zz=(B.xy-A.xy)*6.*f*(1.-f)*waveStageSlope(D,L)*dir;zz.y=zz.y*hi+c.y*waveCrestSlope(D,L)*dir;
 vec2 tt=vec2(c.z,c.w*hi);vec3 N=normalize(vec3(-tt.y,tt.x,zz.x*tt.y-zz.y*tt.x)),P=vec3(c.x*H,c.y*hi*H,dir*D*H);
 if(e!=0.){float fall=exp(-abs(e)/(1.2*H));P.x+=e;P.y*=fall;N=normalize(mix(vec3(0.,1.,0.),N,fall));}
 float z=uRun.z+P.z,tip=q.w*H,w6=6.2831853/${WRAP}.;
 // the lip is alive: it swells, thins and tears along the crest (only near the tip, where nobody rides)
 float lip=exp(-tip*tip/(.05*H*H))*smoothstep(1.1,2.,b)*(1.-smoothstep(3.1,3.6,b)),wob=sin(z*w6*uBig.w+2.*sin(z*w6*floor(uBig.w*.45)))*.62+sin(z*w6*(2.*uBig.w+1.)+uRun.x*1.3)*.24;// never finer than three columns of the mesh (.1 H): shorter ones turned into a running zigzag

 P+=vec3(normalize(tt)*(tip>0.?-1.:1.),0.)*lip*wob*.055*H;
 // where the water of this place is on its way: up the face and round the lip to the tip; behind the wave the open sea slides away
 float front=q.x*H+e,sea=P.x,flow=t>.525?front:mix(sea,q.x*H-2.*tip*smoothstep(.9,1.7,b),smoothstep(.2,.3,t));
 float x=P.x/H,xb=max(-x,0.),back=step(t,.4),rl=smoothstep(L+1.5,L+3.2,-D);
 float Db=D+xb*uWave.w;
 float trail=back*smoothstep(-1.5,-3.2,Db)*(.34+.5*exp(-xb*.5))*exp(-xb*H*.014)*smoothstep(-90.,-30.,Db*1.);
 float apron=(1.-back)*step(.78,t)*(smoothstep(-1.45,-3.2,D)*mix(.3,.72,smoothstep(1.5,1.75,x))*exp(-pow((x-1.8)/.36,2.))+rl*(1.-smoothstep(1.8,4.6,x))*.70)*smoothstep(-60.,-14.,D);
 float white=smoothstep(mix(1.9,3.08,uRun.w),mix(3.,3.4,uRun.w),b)*step(.22,t)*step(t,.93)*mix(.45,1.1,smoothstep(.25,.75,hi)),feather=smoothstep(.75,1.5,b)*(1.-smoothstep(2.6,3.2,b))*exp(-pow((t-.47)/.045,2.))*.62;
 vFo=vec4(max(max(trail,apron),max(white,feather)),smoothstep(1.55,2.5,b)*(1.-smoothstep(3.1,3.5,b))*step(.5,t)*(1.-smoothstep(1.2,2.1,x)),back,smoothstep(0.,.6,b)*(1.-smoothstep(3.3,4.,b))*smoothstep(.41,.50,t));
 vFl=vec3(z,flow,tip);vI=vec3(t,b,q.y*H);vT=vec3(normalize(tt),D);vN=N;
 vec4 wp=modelMatrix*vec4(P,1.);vP=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}
`;

const FRAG = `precision highp float;
varying vec3 vP,vN,vFl,vI,vT;varying vec4 vFo;
uniform vec4 uWave,uRun,uBig;uniform float uLean,uPix,uDim;uniform sampler2D uFlow,uRipple,uReefTop,uReefBed;uniform mediump vec3 uDeep,uBody,uShallow,uSand,uFoam,uShade,uGem,uLeaf,uGold,uReef;
${SKY_GLSL}
// the small copy that fits: between the longer and the shorter side of the pixel (x, y = slopes, s = tiles a metre, n = log2 of the picture's size)
float lodOf(vec2 x,vec2 y,vec2 s,float n){x*=s;y*=s;return .25*log2(max(dot(x,x)*dot(y,y),1e-20))+n;}
float reach_(float b){return smoothstep(1.05,1.7,b)*(1.-smoothstep(3.3,3.9,b));}
void main(){
 // every part below runs only where it can be seen (wall, tunnel, lip, foam, reef, mirror): on a phone a point of open water costs about half of one in the lip
 float H=uWave.x,K=1./uBig.z,dir=uWave.z,t=vI.x,b=vI.y,D=vT.z,run=uRun.y;vec3 V=cameraPosition-vP;float dist=length(V);V/=dist;
 float face=vFo.w*step(.5,t)*smoothstep(.96,.86,t),in1=vFo.y,far=smoothstep(12.,90.,dist);
 // the water's own coordinates: metres along the crest (o.x), metres along the way up (o.y). Seen by someone who rides along, water comes towards them AND climbs: the lines
 // are drawn out along that way (uLean = the two speeds' ratio), so they slide along themselves: they sweep out of the exit and over your head and never flicker, at 30 pictures a second too
 vec2 o=vec2(vFl.x,vFl.y+run),w=vec2(o.x-dir*uLean*o.y,o.y);
 mediump vec4 a=texture2D(uFlow,w*vec2(1./4.,1./12.)*K),r=texture2D(uRipple,o.yx*vec2(1./6.,1./8.)*K),a2=a.garb,r2=r.grab;
#if TWO
 // the fine lines and the fine foam: only where there are any (the slopes are worked out here, outside the branch)
 vec2 wx=dFdx(w),wy=dFdy(w);if(max(max(face,in1),vFo.x)>.01){a2=textureLod(uFlow,w*vec2(1./1.6,1./6.)+.37,lodOf(wx,wy,vec2(1./1.6,1./6.),9.));r2=textureLod(uRipple,w*vec2(1./2.,1./3.)+uRun.x*.02,lodOf(wx,wy,vec2(1./2.,1./3.),8.));}
#endif
 // ripples lean the surface: along the crest and along the way up
 vec3 N=normalize(vN);float calm=smoothstep(.55,.95,vN.y)*(1.-in1);
 vec2 rp=((r.yx-.5)*(.7+.6*calm)+(r2.xy-.5)*(.8-.45*calm))*(1.-.65*far);vec3 lean=vec3(vT.xy*rp.y,rp.x),n=normalize(N+lean*vec3(.5,.5,.55));
 float nv=max(dot(n,V),0.),nl=dot(N,uSun),Rb=reach_(b),dt=abs(vFl.z);bool lip=Rb>.004&&dt<.5*H;
 // round the nose of the lip water runs together from both sides: no lines there, they would meet in chevrons
 mediump float line=a.r*.75+a2.r*.55;if(lip)line=mix(line,.34+.5*(r.b-.5),Rb*(1.-smoothstep(.08*H,.30*H,dt)));
 // light through the water: thin water is gold and green, thicker emerald, thick deep blue green (through = the share that comes out)
 float to=.5-.5*dot(V,uSun),path=(vI.z+in1*1.2*smoothstep(.70,.86,t))*(.6+.8*r.b)*(1.3-.5*to)+.25*(1.-line);mediump float thr=exp(-path*.72);
 float hgt=clamp(vP.y/H,0.,1.2);mediump vec3 body=mix(uDeep,uBody,smoothstep(-.05,.75,hgt+.25*(r.a-.5)));
 // the clear water: the view bends at the surface and goes down to the reef. The long way through the wall draws the reef out and up into it, and hides it by and by
 mediump float flat_=smoothstep(.45,.98,N.y)*(1.-smoothstep(.12,.45,hgt)),shade=mix(.66,1.,thr);
 mediump vec3 low=mix(uShallow,uBody,.30+.55*far);float clear=1.-smoothstep(10.,48.,dist/(.6+.4*uBig.z));
 if(clear>.01&&V.y>-.3){
  vec3 dn=refract(-V,N+lean*.15,.752);dn.y-=.42*(1.-flat_)*smoothstep(1.,.1,hgt);dn=normalize(dn);/* the wall bends the view down more than real water does: the reef climbs into it */
  float down=max(-dn.y,.07),deepTo=vP.y+uBig.x,way0=deepTo/down,d1=way0/uBig.x;clear*=1.05*exp(-max(d1-1.,0.)*.30)*smoothstep(.04,.20,-dn.y);
  if(clear>.03){
  // which copy to read comes from how far the light goes, not from the ripples: the reef keeps still
  float tile=(uBig.z>1.5?.75:1.)/${REEF_TILE}.,lod=log2((dist+way0)*uPix*tile*512.*inversesqrt(down))+.1;vec2 at0=vec2(vP.x+run,vFl.x),bed=at0+dn.xz*way0;
  // the coral heads first; the floor under them only where they leave it open
  mediump vec4 c=vec4(0.);
#if TWO
  c=textureLod(uReefTop,(at0+dn.xz*max(deepTo-uBig.y,0.)/down)*tile,lod+1.);float px=clamp(lod*.12,0.,.3);c.a=smoothstep(.34-px,.66+px,c.a);
#endif
  mediump vec3 g=c.rgb;if(c.a<.97)g=mix(textureLod(uReefBed,bed*tile,lod).rgb,g,c.a);
#if TWO
  mediump float net0=textureLod(uFlow,bed/6.+(r.xy-.5)*.10+uRun.x*vec2(.01,.015),lod+2.).a;
#else
  mediump float net0=a.a;
#endif
  // red goes first, then the rest: the water's own colour takes over
  g*=g;g*=(mix(vec3(.74,.90,.93),vec3(1.),c.a)+uSunCol*smoothstep(.10,.85,net0)*(.55+.45*c.a))*(uDim*vec3(1.04,1.165,1.165)*exp(-vec3(.30,.03,.02)*d1));low=mix(low,g+uShallow*.05,clear);}else clear=0.;
 }else clear=0.;
 body=mix(body,low*(.5+.5*shade),flat_*mix(.96,.55,far));
 mediump vec3 col=body*(.66+.3*max(nl,0.)+.12*N.y),glow=body;float wall=vFo.w*(1.-flat_)*smoothstep(-.02,.30,hgt+.3*in1);
 if(max(wall,in1)>.004){
  glow=mix(uDeep,uGem,smoothstep(.04,.42,thr));glow=mix(glow,uLeaf,smoothstep(.40,.74,thr));glow=mix(glow,uGold,smoothstep(.70,.98,thr));
  glow=mix(glow,mix(uMid,uLow,.45)*vec3(.62,1.02,.95),smoothstep(.55,.95,thr)*.45*(1.-in1*.5));// where it is thinnest the sky behind shows through
  col=mix(col,glow*(.82+.3*to),wall);
 }
 col=mix(col,low*mix(.75,1.,thr),clear*(1.-flat_)*(.92-.25*smoothstep(.3,.8,line)));
 // moving light on the wall inside, darker towards the end
 if(in1>.004){col+=mix(uGem,uGold,thr*.8)*smoothstep(.18,.8,a.a*(.55+.9*r.a))*.8*in1*(.35+.5*thr);
  col*=1.-(in1*vec3(.26,.14,.12)+vec3(.42,.34,.27)*in1*smoothstep(-.9,-4.6,D))*(1.-.6*flat_);}
 // filaments up the face
 if(face>.004){col=mix(col,col*1.35+vec3(.06,.15,.14)*(shade*.6+.6*thr),smoothstep(.42,.80,line)*face*(1.-.6*far)*(.55+.35*in1));col*=1.-.24*face*smoothstep(.34,.04,line);}
 col+=uBody*.28*in1*flat_;
 // the sky on the water; in the tunnel what it mirrors is the bright way out and the green roof
 vec3 R=reflect(-V,n);float gz=1.-nv,g4=gz*gz;g4*=g4;mediump float fr=(.02+.75*g4*(.42+.58*gz))*(1.-.38*max(face,in1));
 if(uSun.y<.35)fr*=mix(1.,mix(.12,1.9,smoothstep(.47,.58,r.b*.6+r2.b*.4)),(1.-smoothstep(.15,.35,uSun.y))*(1.-face)*(1.-in1));// a low sun lies on the sea in clear pools of colour, not as one grey film
 mediump vec3 mir=mix(uMid,uZenith,.5);if(fr>.035&&in1<.99)mir=mix(mir,skyAt(vec3(R.x,abs(R.y),R.z)),smoothstep(.035,.06,fr));
 if(in1>.004)mir=mix(mir,mix(mix(glow,uBody,.4),mix(uLow,uShallow,.45)*1.1,smoothstep(.80,.99,R.z*dir)),in1);
 col=col*(1.-.62*fr)+mir*fr*max(1.05-.55*col,0.);
 // small suns
 float rs=dot(R,uSun);if(rs>.95){// a field of sparks, never one round spot; none under the roof (only a low sun shines in along the tunnel)
  float sp=exp(60.*(rs-1.));col+=uSunCol*smoothstep(.60,.74,r2.b*.62+r.b*.38+.26*(sp-.62))*smoothstep(.12,.5,sp)*.75*(1.-smoothstep(0.,.3,in1)*mix(.6,1.,smoothstep(.2,.4,uSun.y)))*smoothstep(.02,.30,nl);}
 // foam: a torn edge where it is thin, solid where it is thick
 mediump float fo=0.,dens=vFo.x+.16*in1*smoothstep(.55,.9,r.a)+.10*face;
 if(dens>.02||lip){
  // the thrown lip: a white, scalloped band round the tip, with drips drawn out along the water's way
  mediump float tipK=0.,lipF=0.,web=a.g*.62+a2.g*.48;
  if(lip){float wd=(.025+.025*b)*H;tipK=Rb*(1.-smoothstep(.1*H,.5*H,dt));lipF=Rb*(1.-smoothstep(wd*.3,wd*mix(2.4,1.7,step(vFl.z,0.)),dt))*1.12;dens=max(dens,lipF*(.62+.5*a.r+.3*r.b));web=mix(web,.30+.9*(r.b-.5)+.45*r.a+.3*(r2.b-.5),tipK*.3);}
  // a big wave draws its long lines twice as large: near the lens the fine ones carry the foam; and it never closes under the roof
  float rf=max(in1,.8*tipK);if(!lip)web=mix(web,a2.g*.80+a.g*.30,in1*clamp(uBig.z-1.,0.,1.));dens=min(dens,mix(1.2,.80,rf));
  float soft=.07+min(far*.4,.3);fo=smoothstep(1.-dens-soft,1.-dens+soft,web)*smoothstep(.02,.12,dens);
  // lace: small holes the water shows through
  fo*=mix(1.,.15+.85*smoothstep(.32,.56,r2.b*.5+a2.g*.35+r2.a*.25+.10*(dens-.6)),rf);
  float light=clamp(.35+.5*nl+.5*mix(a.b*.6+a2.b*.5-.45,(r.b-.5)*1.1+(r.a-.5)*.5,clamp(lipF,0.,1.))+.35*thr,0.,1.);// on the lip the leaned lines meet from both sides: there the foam takes its shade from the round lumps
  col=mix(col,mix(uShade,uFoam,smoothstep(.25,.80,light))*mix(vec3(1.),uSunCol,.25*thr),fo*.96);
 }
 if(in1>.004)col=mix(col,uLow*1.05,in1*exp(40.*min(-V.z*dir-1.,0.))*.4*(1.-fo));
 // far away the sea becomes the sky's edge
 col=mix(col,mix(uLow,uBody,.45),(1.-exp(-dist*.0021))*.75);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;

export class SurfWave {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  private tab: T.DataTexture; private arc: T.DataTexture;
  constructor(private U: SurfUniforms, private tier: SurfTier, spec: WaveSpec, light: readonly [number, number]) {
    const mat = new T.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, defines: { TWO: tier === 2 ? 0 : 1 } });
    const data = (n: number) => { const t = new T.DataTexture(new Float32Array(WAVE_ROWS * WAVE_STAGES * n), WAVE_ROWS, WAVE_STAGES, T.RGBAFormat, T.FloatType); return t; };
    this.tab = data(4); this.arc = data(4); U.uWaveTab.value = this.tab; U.uWaveArc.value = this.arc;
    this.mesh = new T.Mesh(waveGeometry(tier, spec.H), mat); this.mesh.frustumCulled = false; this.mesh.name = 'surf-wave';
    this.setSpec(spec, light);
  }
  get triangles() { return this.mesh.geometry.index!.count / 3; }
  setSpec(spec: WaveSpec, light: readonly [number, number]) {
    const table = waveTable(spec.hollow), A = this.arc.image.data as unknown as Float32Array, sun = sunPaths(spec.hollow, { x: light[0], y: light[1] });
    (this.tab.image.data as unknown as Float32Array).set(table.data);
    const tip = 0.525 * (WAVE_ROWS - 1), k0 = Math.floor(tip), f = tip - k0;
    for (let s = 0; s < WAVE_STAGES; s++) { const o = s * WAVE_ROWS, at = table.arc[o + k0] * (1 - f) + table.arc[o + k0 + 1] * f; for (let k = 0; k < WAVE_ROWS; k++) A.set([table.arc[o + k], sun[o + k], 0, table.arc[o + k] - at], (o + k) * 4); }
    this.tab.needsUpdate = this.arc.needsUpdate = true; this.U.uWaveTab.value = this.tab; this.U.uWaveArc.value = this.arc;
    this.U.uWave.value.set(spec.H, spec.tunnelLen, spec.dir, spec.peelSpeed / waveSpeed(spec.H));
    this.U.uLean.value = Math.round((6 * spec.peelSpeed) / waveSpeed(spec.H)) / 6;
    this.U.uBig.value.set(Math.max(1.4, .8 * spec.H), Math.min(1.8, Math.max(.5, .25 * spec.H)), spec.H > 5 ? 2 : 1, Math.max(3, Math.round((18 * 2.6) / spec.H))); // sixths: every tile still wraps at WRAP
    this.mesh.material.side = spec.dir > 0 ? T.FrontSide : T.BackSide;
    this.mesh.geometry.dispose(); this.mesh.geometry = waveGeometry(this.tier, spec.H);
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.tab.dispose(); this.arc.dispose(); }

}
export { TROUGH_T };
