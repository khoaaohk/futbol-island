/**
 * Spray as mist, in one see-through draw: a veil the wind lifts off the crest (one ribbon that stands on it, so never more than a layer or two deep)
 * and a few big soft clouds where the lip lands and along the roll. Shape and motion come from the clock and the flow picture; nothing is stored.
 * Clouds thin out before they touch the eye.
 */
import * as T from 'three';
import { WAVE_GLSL, type WaveSpec } from './waveShape';
import { ROLL_GLSL } from './surfFoam';
import { SKY_GLSL, type SurfUniforms } from './surfLight';
import type { SurfTier } from './surfWave';

const VERT = `${WAVE_GLSL}${ROLL_GLSL}
uniform highp sampler2D uWaveTab;uniform vec4 uWave,uRun,uBig;attribute vec4 aKind;varying vec4 vM;varying vec3 vP;varying vec2 vU;varying vec3 vA;
void main(){float H=uWave.x,L=uWave.y,dir=uWave.z,vp=uWave.w*sqrt(9.81*H/.78);vec3 p,across=vec3(0.);
 if(aKind.x<.5){// the veil: v = position.x 0 at the crest, 1 at its upper end
  float v=position.x,D=position.y,b=waveStage(D,L),i=min(floor(b),3.),f=b-i,g=f*f*(3.-2.*f);int s=int(i+.5),k=int(mix(43.,46.,smoothstep(.8,1.4,b)*(1.-smoothstep(1.7,2.4,b)))+.5)/* the highest row of each stage: from the nose of the lip its lower edge ran across the water as a pale ribbon */;vec4 c=mix(texelFetch(uWaveTab,ivec2(k,s),0),texelFetch(uWaveTab,ivec2(k,s+1),0),g);
  vec4 r=rollAt(D,L,uRun.w);float roll=smoothstep(3.02,3.4,b),z=uRun.z+dir*D*H,w6=6.2831853/96.;
  float gust=.62+.24*sin(z*w6*floor(uBig.w*.5+.5)+uRun.x*.9)+.18*sin(z*w6*(uBig.w+1.)-uRun.x*1.7),pitch=smoothstep(.8,1.7,b)*(1.-smoothstep(2.5,3.1,b)),env=(.30*smoothstep(.1,.8,b)+.62*smoothstep(.7,1.5,b)+.30*pitch)*(1.-.55*roll)*smoothstep(-L-9.,-L-4.,D)*smoothstep(2.2,.9,D);/* no straight end at either side */
  vec2 at=mix(c.xy*vec2(1.,waveCrest(D,L)),r.xy+vec2(0.,r.w*.75),roll),lift=vec2(-.80*v-.45*v*v,.10*v+.50*v*(1.-.45*v))*gust*(.85+.2*uBig.z)*env;
  p=vec3((at-vec2(0.,.03)+lift)*H,dir*(D*H+.35*v*H*uWave.w));vU=vec2((z+.5*v*H)/uBig.z,v);vM=vec4(v,env*mix(1.,.55,roll),0.,0.);across=normalize(vec3(.60-.45*v,.80+.90*v,0.));
  vec3 off=(modelMatrix*vec4(p,1.)).xyz-cameraPosition;vM.y*=1.-smoothstep(.0,.30,-off.y/H)*(1.-smoothstep(2.,5.,length(off)/H));/* from above it would lie over the back like a sheet of glass */
 }else{// a cloud: born where the lip lands, stays behind with the sea, swells and thins
  float len=L+4.,life=len*H/vp*(.7+.6*aKind.z),n=uRun.x/life+aKind.y,u=fract(n),h=fract(sin(floor(n)*12.98+aKind.z*78.2)*4375.85),h2=fract(h*57.3),D=-1.25-u*u*len*.9-u*.5;vec4 r=rollAt(D,L,uRun.w);
  float s=H*(.16+.34*sqrt(u)*(.6+.8*h2))*mix(.7,1.,uRun.w);vec3 c=vec3((r.x+(h-.35)*.5+.25*u)*H,(r.y+r.w*.8+.10+.25*u)*H,dir*D*H);
  vec3 wc=(modelMatrix*vec4(c,1.)).xyz,V=cameraPosition-wc;float far=length(V);V/=far;vec3 X=normalize(vec3(V.z,0.,-V.x)),Y=cross(V,X);p=c+(X*position.x+Y*position.y)*s;
  vU=position.xy;vM=vec4(h,smoothstep(.02,.34,u)*smoothstep(-2.,-3.4,D)/* where the lip lands the heaps of surfFoam stand: a cloud there was cut by the water in one level line */*(1.-u)*(1.-u)*1.5*smoothstep(1.,2.2,far/H),1.,h2);
  // seen from under the roof a round cloud would stand on the clear floor like a ball, cut off by the wall: there the churning ridge is the spray
  float cD=(cameraPosition.z-(modelMatrix*vec4(0.,0.,0.,1.)).z)*dir/H;vM.y*=1.-smoothstep(1.8,1.,cD)*smoothstep(3.8,3.,cameraPosition.x/H)*step(-.3,cameraPosition.x)*smoothstep(1.05,.9,cameraPosition.y/H);}
 vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vA=across;gl_Position=aKind.x>.5&&vM.y<.012?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*w;}`;
const FRAG = `precision highp float;varying vec4 vM;varying vec3 vP;varying vec2 vU;varying vec3 vA;uniform vec4 uRun,uWave;uniform sampler2D uFlow,uRipple;uniform vec3 uFoam,uShade;
${SKY_GLSL}
void main(){float a,n;if(vM.y<.01)discard;
 if(vM.z<.5){float v=vM.x;vec4 f=texture2D(uFlow,vec2(vU.x/8.+uRun.x*.02,v*.42-uRun.x*.11)),g=texture2D(uRipple,vec2(vU.x/3.-uRun.x*.05,v*.55-uRun.x*.17));n=mix(f.b*.65+g.b*.5,f.r*.55+f.g*.35+g.b*.45,smoothstep(.05,.55,v));/* sheets at the crest, shreds and strings further out */
  a=smoothstep(.24+.50*v,.74+.34*v,n+.22*(1.-v))*(1.-v)*(1.-.35*v)*smoothstep(0.,.10,v)*1.15;}
 else{float q=length(vU);vec4 f=texture2D(uFlow,vU*.13+vM.xw+vec2(0.,-uRun.x*.02)),g=texture2D(uRipple,vU*.22+vM.wx);n=f.b*.6+g.b*.55;a=smoothstep(1.,.25,q+.55*(.62-n))*smoothstep(1.,.72,q)*smoothstep(0.,.14*uWave.x,vP.y)*.62;}/* the corner of the card and the line where it meets the water never show */
 vec3 V=cameraPosition-vP;float far=length(V);V/=far;a*=vM.y;if(vM.z<.5)a*=smoothstep(.02,.40,abs(dot(normalize(vA),V)))/* seen along its edge the veil would be a line */*smoothstep(.35,1.1,far/uWave.x);/* and it melts before it reaches the lens: a crest that passes under you from the side drew a bright strip over the whole picture */if(a<.012)discard;float to=max(dot(-V,uSun),0.);
 vec3 c=mix(uShade,uFoam,smoothstep(.25,.7,n+.25*to))*mix(vec3(1.),uSunCol,.25)+uGlow*.5*to*to*to;gl_FragColor=vec4(c,min(a,.96));
 #include <colorspace_fragment>
}`;

export class SurfMist {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>; private long = 0;
  constructor(U: SurfUniforms, private tier: SurfTier, spec: WaveSpec) {
    this.mesh = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: T.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.name = 'surf-mist'; this.mesh.renderOrder = 20; this.setSpec(spec);
  }
  setSpec(spec: WaveSpec) {
    if (this.long === spec.tunnelLen) return; const first = !this.long; this.long = spec.tunnelLen;
    if (!first) { // only its columns move: nothing is made anew while a wave comes
      const cols = [54, 40, 24][this.tier], at = this.mesh.geometry.getAttribute('position') as T.BufferAttribute, a = at.array, to = -spec.tunnelLen - 9; let o = 1;
      for (let i = 0; i <= cols; i++) for (let j = 0; j <= 4; j++, o += 3) a[o] = 2.2 + ((to - 2.2) * i) / cols;
      at.needsUpdate = true; return;
    }
    const pos: number[] = [], kind: number[] = [], idx: number[] = [], cols = [54, 40, 24][this.tier], rows = 4, clouds = [12, 9, 6][this.tier], from = 2.2, to = -spec.tunnelLen - 9;
    for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) { pos.push(j / rows, from + ((to - from) * i) / cols, 0); kind.push(0, 0, 0, 0); }
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const a = i * (rows + 1) + j, b = a + rows + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    let r = 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < clouds; i++) { const o = pos.length / 3, a = i / clouds, b = rnd(); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { pos.push(x, y, 0); kind.push(1, a, b, 0); } idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aKind', new T.Float32BufferAttribute(kind, 4)); g.setIndex(idx);
    this.mesh.geometry.dispose(); this.mesh.geometry = g;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
