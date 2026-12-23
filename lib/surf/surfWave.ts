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
varying vec3 vP,vN;varying vec4 vFl,vI,vFo;varying vec3 vT;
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
 vFl=vec4(z,flow,tip,front);vI=vec4(t,b,q.y*H,q.z*H);vT=vec3(normalize(tt),D);vN=N;
 vec4 wp=modelMatrix*vec4(P,1.);vP=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}
`;

const FRAG = `precision highp float;
varying vec3 vP,vN;varying vec4 vFl,vI,vFo;varying vec3 vT;
uniform vec4 uWave,uRun,uBig;uniform float uLean;uniform sampler2D uFlow,uRipple,uReefTop,uReefBed;uniform vec3 uDeep,uBody,uShallow,uSand,uFoam,uShade,uGem,uLeaf,uGold,uReef;
${SKY_GLSL}
// the small copy that fits: between the longer and the shorter side of the pixel
float lodOf(vec2 u,float size){vec2 x=dFdx(u),y=dFdy(u);return .25*log2(max(dot(x,x),1e-12)*max(dot(y,y),1e-12))+log2(size);}
float reach_(float b){return smoothstep(1.05,1.7,b)*(1.-smoothstep(3.3,3.9,b));}
void main(){
 float H=uWave.x,K=1./uBig.z,dir=uWave.z,t=vI.x,b=vI.y,D=vT.z,run=uRun.y;vec3 V=cameraPosition-vP;float dist=length(V);V/=dist;
 float face=vFo.w*step(.5,t)*smoothstep(.96,.86,t),in1=vFo.y;
 // the water's own coordinates: metres along the crest (o.x), metres along the way up (o.y). Seen by someone who rides along, water comes towards them AND climbs: the lines
 // are drawn out along that way (uLean = the two speeds' ratio), so they slide along themselves: they sweep out of the exit and over your head and never flicker, at 30 pictures a second too
 vec2 o=vec2(vFl.x,vFl.y+run),w=vec2(o.x-dir*uLean*o.y,o.y),q1=w*vec2(1./4.,1./12.)*K,q2=w*vec2(1./1.6,1./6.)+.37;
 vec4 a=texture2D(uFlow,q1),r=texture2D(uRipple,o.yx*vec2(1./6.,1./8.)*K);
 float calm=smoothstep(.55,.95,vN.y)*(1.-in1);
 // the fine lines and the fine foam: only where there are any (which copy to read is worked out here, outside the branch: cheaper than handing the slopes over)
 vec2 rq=w*vec2(1./2.,1./3.)+uRun.x*.02;float l2=lodOf(q2,512.),l3=lodOf(rq,256.);vec4 a2=a.garb,r2=r.grab;if(TWO&&max(max(face,in1),vFo.x)>.01){a2=textureLod(uFlow,q2,l2);r2=textureLod(uRipple,rq,l3);}
 float far=smoothstep(12.,90.,dist);
 // ripples lean the surface: along the crest and along the way up
 vec2 rp=((r.yx-.5)*mix(.7,1.3,calm)+(r2.xy-.5)*mix(.8,.35,calm))*mix(1.,.35,far);vec3 Tn=vec3(vT.xy,0.),N=normalize(vN),n=normalize(N+vec3(0.,0.,rp.x*.55)+Tn*rp.y*.5);
 float nv=max(dot(n,V),0.),nl=dot(N,uSun);
 // round the nose of the lip water runs together from both sides: no lines there, they would meet in chevrons
 float line=mix(a.r*.75+a2.r*.55,.34+.5*(r.b-.5),reach_(b)*(1.-smoothstep(.08*H,.30*H,abs(vFl.z)))),fil0=smoothstep(.3,.8,line);
 // light through the water: thin water is gold and green, thicker emerald, thick deep blue green (through = the share that comes out)
 float to=.5+.5*dot(-V,uSun),path=(vI.z+in1*1.2*smoothstep(.70,.86,t))*(.6+.8*r.b)*(1.3-.5*to)+.25*(1.-line),thr=exp(-path*.72);
 vec3 glow=mix(uDeep,uGem,smoothstep(.04,.42,thr));glow=mix(glow,uLeaf,smoothstep(.40,.74,thr));glow=mix(glow,uGold,smoothstep(.70,.98,thr));
 glow=mix(glow,mix(uMid,uLow,.45)*vec3(.62,1.02,.95),smoothstep(.55,.95,thr)*.45*(1.-in1*.5));// where it is thinnest the sky behind shows through
 float hgt=clamp(vP.y/H,0.,1.2);
 vec3 body=mix(uDeep,uBody,smoothstep(-.05,.75,hgt+.25*(r.a-.5)));
 // the clear water: the view bends at the surface and goes down to the reef. The long way through the wall draws the reef out and up into it, and hides it by and by
 float flat_=smoothstep(.45,.98,N.y)*(1.-smoothstep(.12,.45,hgt)),shade=mix(.66,1.,thr);
 vec3 dn=refract(-V,normalize(N+vec3(0.,0.,rp.x*.16)+Tn*rp.y*.15),.752);dn=normalize(dn+vec3(0.,-.42*(1.-flat_)*smoothstep(1.,.1,hgt),0.));/* the wall bends the view down more than real water does: the reef climbs into it */float down=max(-dn.y,.07),deepTo=vP.y+uBig.x,way0=deepTo/down;
 float tile=(uBig.z>1.5?.75:1.)/${REEF_TILE}.;vec2 at0=vec2(vP.x+run,vFl.x),bed=at0+dn.xz*way0,bt=bed*tile;float lod=lodOf(bt,512.);
 float clear=1.05*exp(-max(way0/uBig.x-1.,0.)*.30)*smoothstep(.04,.20,-dn.y)*(1.-smoothstep(10.,48.,dist/(.6+.4*uBig.z)));
 vec3 low=mix(uShallow,uBody,.30+.55*far);
 if(clear>.04){
  // the coral heads first; the floor under them only where they leave it open
  vec4 c=vec4(0.);if(TWO){vec2 top=at0+dn.xz*max(deepTo-uBig.y,0.)/down;c=textureLod(uReefTop,top*tile,lod+1.);float px=clamp(lod*.12,0.,.3);c.a=smoothstep(.34-px,.66+px,c.a);}
  vec3 g=c.rgb;if(c.a<.97)g=mix(textureLod(uReefBed,bt,lod).rgb,g,c.a);
  float net0=texture2D(uFlow,bed/6.+(r.xy-.5)*.10+uRun.x*vec2(.01,.015)).a;g*=g;g*=mix(vec3(.74,.90,.93),vec3(1.),c.a);g+=g*uSunCol*smoothstep(.10,.85,net0)*(.55+.45*c.a);
  // red goes first, then the rest: the water's own colour takes over
  float d1=way0/uBig.x;g*=exp(-vec3(.30,.03,.02)*d1)*1.12;low=mix(low,g*vec3(.93,1.04,1.04)+uShallow*.05,clear);
 }
 body=mix(body,low*mix(shade,1.,.5),flat_*mix(.96,.55,far));
 float deepIn=in1*smoothstep(-.9,-4.6,D),exit_=in1*pow(max(-V.z*dir,0.),40.);
 vec3 col=mix(body*(.66+.3*max(nl,0.)+.12*N.y),glow*(.82+.3*to),vFo.w*(1.-flat_)*smoothstep(-.02,.30,hgt+.3*in1));
 col=mix(col,low*mix(.75,1.,thr),clear*(1.-flat_)*(.92-.25*fil0));
 // moving light on the wall inside
 float net=smoothstep(.18,.8,a.a*(.55+.9*r.a))*.8;col+=mix(uGem,uGold,thr*.8)*net*in1*(.35+.5*thr);
 col*=1.-(in1*vec3(.26,.14,.12)+vec3(.42,.34,.27)*deepIn)*(1.-.6*flat_);
 // filaments up the face
 float fil=smoothstep(.42,.80,line)*face*(1.-.6*far);
 col=mix(col,col*1.35+vec3(.06,.15,.14)*(shade*.6+.6*thr),fil*(.55+.35*in1));
 col*=1.-.24*face*smoothstep(.34,.04,line);
 col+=uBody*.28*in1*flat_;
 // the sky on the water; in the tunnel what it mirrors is the bright way out and the green roof
 vec3 R=reflect(-V,n);float fr=.02+.75*pow(1.-nv,4.6);
 float way=smoothstep(.80,.99,R.z*dir);vec3 tube=mix(mix(glow,uBody,.4),mix(uLow,uShallow,.45)*1.1,way);
 fr*=mix(1.,.62,max(face,in1));fr*=mix(1.,mix(.12,1.9,smoothstep(.47,.58,r.b*.6+r2.b*.4)),(1.-smoothstep(.15,.35,uSun.y))*(1.-face)*(1.-in1));// a low sun lies on the sea in clear pools of colour, not as one grey film
vec3 mir=mix(skyAt(vec3(R.x,abs(R.y),R.z)),tube,in1);
 col=col*(1.-.62*fr)+mir*fr*max(1.05-.55*col,0.);
 // small suns
 float sp=pow(max(dot(R,uSun),0.),90.);col+=uSunCol*smoothstep(.34,.72,sp*(.30+1.05*r2.b))*.6*(1.-in1*smoothstep(.2,.4,uSun.y))*step(.02,nl);
 // foam: a torn edge where it is thin, solid where it is thick
 float tipK=reach_(b)*(1.-smoothstep(.1*H,.5*H,abs(vFl.z))),web=mix(a.g*.62+a2.g*.48,.30+.9*(r.b-.5)+.45*r.a+.3*(r2.b-.5),tipK*.3),dens=vFo.x+.16*in1*smoothstep(.55,.9,r.a)+.10*face;
 // the thrown lip: a white, scalloped band round the tip, with drips drawn out along the water's way
 float reach=reach_(b),dt=abs(vFl.z),wd=(.05+.05*b)*H*.5;
 float lipF=reach*(1.-smoothstep(wd*.3,wd*mix(2.4,1.7,step(vFl.z,0.)),dt))*1.12;dens=max(dens,lipF*(.62+.5*a.r+.3*r.b));
 float soft=.07+min(far*.4,.3),fo=smoothstep(1.-dens-soft,1.-dens+soft,web)*smoothstep(.02,.12,dens);
 float bump=a.b*.6+a2.b*.5,light=clamp(.35+.5*nl+.5*mix(bump-.45,(r.b-.5)*1.1+(r.a-.5)*.5,clamp(lipF,0.,1.))+.35*thr,0.,1.);// on the lip the leaned lines meet from both sides: there the foam takes its shade from the round lumps

 vec3 white=mix(uShade,uFoam,smoothstep(.25,.80,light))*mix(vec3(1.),uSunCol,.25*thr);
 col=mix(col,white,fo*.96);
 col=mix(col,uLow*1.05,exit_*.4*(1.-fo));
 // far away the sea becomes the sky's edge
 float haze=1.-exp(-dist*.0021);col=mix(col,mix(uLow,uBody,.45),haze*.75);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;

export class SurfWave {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  private tab: T.DataTexture; private arc: T.DataTexture;
  constructor(private U: SurfUniforms, private tier: SurfTier, spec: WaveSpec, light: readonly [number, number]) {
    const mat = new T.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, defines: { TWO: tier === 2 ? 'false' : 'true' } });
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
    this.tab.needsUpdate = this.arc.needsUpdate = true;
    this.U.uWave.value.set(spec.H, spec.tunnelLen, spec.dir, spec.peelSpeed / waveSpeed(spec.H));
    this.U.uLean.value = Math.round((6 * spec.peelSpeed) / waveSpeed(spec.H)) / 6;
    this.U.uBig.value.set(Math.max(1.4, .8 * spec.H), Math.min(1.8, Math.max(.5, .25 * spec.H)), spec.H > 5 ? 2 : 1, Math.max(3, Math.round((18 * 2.6) / spec.H))); // sixths: every tile still wraps at WRAP
    this.mesh.material.side = spec.dir > 0 ? T.FrontSide : T.BackSide;
    this.mesh.geometry.dispose(); this.mesh.geometry = waveGeometry(this.tier, spec.H);
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.tab.dispose(); this.arc.dispose(); }
}
export { TROUGH_T };
