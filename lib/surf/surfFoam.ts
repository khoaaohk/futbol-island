/**
 * Foam with body, both solid (no blending): the boiling roll that swallows the end of the tunnel (it hides stages 3.2 to 3.8, where the curve crosses itself),
 * which begins as the ridge the lip throws up where it lands; and the drops that fly off the lip and out of the splash.
 * All motion is worked out in the vertex shader from the clock: nothing is stored or updated.
 */
import * as T from 'three';
import { WAVE_GLSL, type WaveSpec } from './waveShape';
import { SKY_GLSL, type SurfUniforms } from './surfLight';
import { WRAP, type SurfTier } from './surfWave';

/** Middle (xy) and half sizes (zw) of the roll at D, in H; w = 0 where there is none. */
const ROLL_GLSL = `vec4 rollAt(float D,float L,float hollow){
 float m=clamp((-1.35-D)/(L+.35),0.,1.),q=smoothstep(L+1.35,L+2.9,-D),hi=waveCrest(D,L),pop=exp(-pow((D+L+2.9)/1.1,2.));
 m*=mix(.55,1.,hollow);vec4 ridge=vec4(1.74+.12*m,.02,.12+.34*m,.10+.42*m*m+.14*m)*step(D,-1.35);
 vec4 roll=vec4(.62,.26*hi,1.42,(.74*hi+.42*pop)*mix(.8,1.,hollow));
 return mix(ridge,roll,q);}
`;
const ROLL_VERT = `${WAVE_GLSL}${ROLL_GLSL}
uniform vec4 uWave,uRun;uniform highp sampler2D uFlow;varying vec3 vP,vN;varying vec4 vI;
float puff(vec2 u){return textureLod(uFlow,u,2.).b*.72+textureLod(uFlow,u*vec2(2.,2.)+.31,2.).b*.34;}
vec3 at(float a,float D){float H=uWave.x;vec4 r=rollAt(D,uWave.y,uRun.w);float z=uRun.z+uWave.z*D*H,big=min(r.w*1.4,1.),
  h=puff(vec2(z/12.,a*.5*mix(.5,1.,big)+uRun.x*.17));vec2 o=vec2(-cos(a*3.14159),sin(a*3.14159)*1.12-.12);
  float grow=.62+.72*h;return vec3((r.xy+o*r.zw*vec2(mix(1.,grow,.7),grow))*H,uWave.z*D*H);}
void main(){float a=position.x,D=position.y;vec3 p=at(a,D),pa=at(a+.02,D)-at(a-.02,D),pd=at(a,D+.05)-at(a,D-.05);
 vN=normalize(cross(pd,pa)*uWave.z);vec4 r=rollAt(D,uWave.y,uRun.w);if(r.w<.02||D>-1.36)p=vec3(1.74*uWave.x,-1.,uWave.z*D*uWave.x);
 vI=vec4(a,D,uRun.z+uWave.z*D*uWave.x,p.y/uWave.x);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const ROLL_FRAG = `precision highp float;varying vec3 vP,vN;varying vec4 vI;uniform vec4 uWave,uRun;uniform sampler2D uFlow;uniform vec3 uFoam,uShade,uBody,uDeep;
${SKY_GLSL}
void main(){vec3 V=cameraPosition-vP;float dist=length(V);V/=dist;vec3 N=normalize(vN);
 vec4 f=texture2D(uFlow,vec2(vI.z/4.,vI.x*1.5+uRun.x*.51)),g=texture2D(uFlow,vec2(vI.z/12.,vI.x*.5+uRun.x*.17));
 float b=f.b*.6+g.b*.5;N=normalize(N+vec3(dFdx(b),0.,dFdy(b))*0.);
 float nl=dot(N,uSun),rim=pow(1.-max(dot(N,V),0.),2.5)*max(dot(-V,uSun),0.);
 float l=.30+.42*nl+.62*(b-.42)+.22*N.y+.10*vI.w+.7*rim;
 vec3 c=mix(mix(uBody,uShade,.72),uShade,smoothstep(.0,.26,l));c=mix(c,uFoam,smoothstep(.26,.52,l));c*=mix(vec3(1.),uSunCol,.35*smoothstep(.5,.9,l));
 float hole=smoothstep(.30,.12,f.g*.7+.35*vI.w+.12*b);c=mix(c,uBody*1.05,hole*.55);
 float haze=1.-exp(-dist*.0021);c=mix(c,mix(uLow,uBody,.45),haze*.75);gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;

const DROP_VERT = `${WAVE_GLSL}${ROLL_GLSL}
uniform highp sampler2D uWaveTab;uniform vec4 uWave,uRun;attribute vec4 aSeed;varying float vL;
void main(){float H=uWave.x,L=uWave.y,dir=uWave.z,kind=aSeed.w,life=mix(.7,1.5,aSeed.y),n=uRun.x/life+aSeed.x*17.,u=fract(n),age=u*life,h=fract(sin(floor(n)*12.98+aSeed.z*78.2)*4375.85),h2=fract(h*57.3),h3=fract(h*913.7);
 float vp=uWave.w*sqrt(9.81*H/.78);vec3 p,v;float D,size;
 if(kind<.5){D=mix(-1.5,.7,h);float b=waveStage(D,L),i=min(floor(b),3.),f=b-i,g=f*f*(3.-2.*f);int s=int(i+.5);vec4 c=mix(texelFetch(uWaveTab,ivec2(49,s),0),texelFetch(uWaveTab,ivec2(49,s+1),0),g);
  p=vec3(c.xy*H,0.);v=vec3(-.5-2.2*h2,1.2+2.6*h3,0.)*sqrt(H/2.6);size=smoothstep(1.1,1.7,b)*mix(.006,.017,h2*h2);}
 else{D=kind<1.5?mix(-1.4,-L-2.,h):mix(-L-1.8,-L-8.,h);vec4 r=rollAt(D,L,uRun.w);p=vec3((r.x+r.z*(h2-.4)*.8)*H,(r.y+r.w*.7)*H,0.);
  v=vec3((h2-.45)*3.4,2.2+3.6*h3*(.4+min(r.w,1.)),(h3-.5)*1.6)*sqrt(H/2.6);size=mix(.008,.026,h3*h3)*smoothstep(.05,.3,r.w);}
 p+=v*age+vec3(0.,-4.9*age*age,0.);p.z+=dir*(D*H-vp*age);size*=H*smoothstep(0.,.12,u)*(1.-u*u);
 vec4 c=viewMatrix*(modelMatrix*vec4(p,1.));float s=max(size,-c.z*.0011*step(.0001,size));vec3 vv=(viewMatrix*vec4(v.x,v.y-9.8*age,v.z-dir*vp,0.)).xyz;vec2 ax=normalize(vv.xy+1e-4);
 vec2 q=position.xy*s;c.xy+=ax*q.x*1.5+vec2(-ax.y,ax.x)*q.y;vL=.55+.45*position.y;gl_Position=projectionMatrix*c;}`;
const DROP_FRAG = `precision mediump float;varying float vL;uniform vec3 uFoam,uShade;void main(){gl_FragColor=vec4(mix(uShade,uFoam,smoothstep(.2,.6,vL)),1.);
 #include <colorspace_fragment>
}`;

const SIZE = [{ around: 26, along: 104, drops: 150 }, { around: 20, along: 72, drops: 70 }, { around: 14, along: 46, drops: 28 }];

export class SurfFoam {
  readonly group = new T.Group(); private roll: T.Mesh<T.BufferGeometry, T.ShaderMaterial>; private drops: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>;
  constructor(U: SurfUniforms, private tier: SurfTier, spec: WaveSpec) {
    this.roll = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ uniforms: U, vertexShader: ROLL_VERT, fragmentShader: ROLL_FRAG }));
    const g = new T.InstancedBufferGeometry(), p: number[] = [], n = 7, count = SIZE[tier].drops, seed = new Float32Array(count * 4);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832; p.push(0, 0, 0, Math.cos(a), Math.sin(a), 0, Math.cos(b), Math.sin(b), 0); }
    let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < count; i++) seed.set([rnd(), rnd(), rnd(), i % 5 < 2 ? 0 : i % 5 < 4 ? 1 : 2], i * 4);
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aSeed', new T.InstancedBufferAttribute(seed, 4)); g.instanceCount = count;
    this.drops = new T.Mesh(g, new T.ShaderMaterial({ uniforms: U, vertexShader: DROP_VERT, fragmentShader: DROP_FRAG, side: T.DoubleSide }));
    this.roll.frustumCulled = this.drops.frustumCulled = false; this.roll.renderOrder = -1; this.roll.name = 'surf-roll'; this.drops.name = 'surf-drops';
    this.group.add(this.roll, this.drops); this.setSpec(spec);
  }
  setSpec(spec: WaveSpec) {
    const { around, along } = SIZE[this.tier], pos: number[] = [], idx: number[] = [], from = -1.36, near = spec.tunnelLen + 9;
    for (let j = 0; j <= along; j++) { const u = j / along, D = from - near * u - 40 * u ** 5; for (let i = 0; i <= around; i++) pos.push(-.06 + 1.12 * (i / around), D, 0); }
    for (let j = 0; j < along; j++) for (let i = 0; i < around; i++) { const a = j * (around + 1) + i, b = a + 1, c = a + around + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    this.roll.geometry.dispose(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); this.roll.geometry = g;
    this.roll.material.side = spec.dir > 0 ? T.FrontSide : T.BackSide;
  }
  dispose() { for (const m of [this.roll, this.drops]) { m.geometry.dispose(); m.material.dispose(); } }
}
export { WRAP };
