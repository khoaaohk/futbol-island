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
export const ROLL_GLSL = `vec4 rollAt(float D,float L,float hollow){
 float m=clamp((-1.35-D)/(L+.35),0.,1.),q=smoothstep(mix(.5,L+1.35,hollow),mix(2.2,L+2.9,hollow),-D),hi=waveCrest(D,L),pop=exp(-pow((D+L+2.9)/1.1,2.));
 m*=mix(.55,1.,hollow);vec4 ridge=vec4(1.70+.14*m,.0,.42*sqrt(m),.02+.40*m*m+.24*m)*step(D,-1.35);
 vec4 roll=vec4(.62,.26*hi,1.42,(.74*hi+.42*pop)*mix(.8,1.,hollow));
 return mix(ridge,roll,q);}
`;
const ROLL_VERT = `${WAVE_GLSL}${ROLL_GLSL}
uniform vec4 uWave,uRun;uniform highp sampler2D uFlow;varying vec3 vP,vN;varying vec4 vI;
float puff(vec2 u){float a=textureLod(uFlow,u,2.5).b,b=textureLod(uFlow,u*vec2(.5,.5)+.31,3.).b;return a*.55+b*.6;}
vec3 at(float a,float D){float H=uWave.x;vec4 r=rollAt(D,uWave.y,uRun.w);float z=uRun.z+uWave.z*D*H,big=min(r.w*1.4,1.),
  h=puff(vec2(z/6.,(a*3.*H+uRun.x*1.1)/6.)),low=1.-smoothstep(.5,.95,r.w),k=puff(vec2(z/2.+a*.3,uRun.x*.55/2.+a*.8))-.55,j=puff(vec2(z/4.+.3,uRun.x*.35/4.))-.55;
  r.w*=1.+low*(1.5*k+2.4*j);r.x-=low*(.05+.35*j)*step(.03,r.w);vec2 o=vec2(-cos(a*3.14159),sin(a*3.14159)*1.12-.12);
  float grow=.60+.42*h;return vec3((r.xy+o*r.zw*vec2(mix(1.,grow,.7),grow))*H,uWave.z*D*H);}
void main(){float a=position.x,D=position.y;vec3 p=at(a,D),pa=at(a+.02,D)-at(a-.02,D),pd=at(a,D+.05)-at(a,D-.05);
 vN=normalize(cross(pd,pa)*uWave.z);vec4 r=rollAt(D,uWave.y,uRun.w);if(r.w<.02||D>-1.36)p=vec3(1.74*uWave.x,-1.,uWave.z*D*uWave.x);
 vI=vec4(a*3.*uWave.x,D,uRun.z+uWave.z*D*uWave.x,p.y/uWave.x);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const ROLL_FRAG = `precision highp float;varying vec3 vP,vN;varying vec4 vI;uniform vec4 uWave,uRun;uniform sampler2D uFlow;uniform vec3 uFoam,uShade,uBody,uDeep;
${SKY_GLSL}
void main(){vec3 V=cameraPosition-vP;float dist=length(V);V/=dist;vec3 N=normalize(vN);
 vec4 f=texture2D(uFlow,vec2(vI.z/2.,(vI.x+uRun.x*1.5)/2.)),g=texture2D(uFlow,vec2(vI.z/6.,(vI.x+uRun.x*1.1)/6.));
 float near=1.-smoothstep(4.,14.,dist),b=f.b*.6+g.b*.55;b+=(texture2D(uFlow,vec2(vI.z,vI.x+uRun.x*1.5)*1.5).b-.5)*.35*near;
 float nl=dot(N,uSun),rim=pow(1.-max(dot(N,V),0.),2.5)*max(dot(-V,uSun),0.);
 float l=.16+.34*nl+.80*(b-.60)+.20*N.y+.14*vI.w+.5*rim;
 vec3 c=mix(mix(uBody,uShade,.72),uShade,smoothstep(-.05,.16,l));c=mix(c,mix(uShade,uFoam,.6),smoothstep(.18,.30,l));c=mix(c,uFoam,smoothstep(.44,.56,l));c*=mix(vec3(1.),uSunCol,.35*smoothstep(.5,.9,l));
 float hole=smoothstep(.30,.12,f.g*.7+.35*vI.w+.12*b);c=mix(c,uBody*1.05,hole*.55);
 // its foot is lace on the water, its top flies apart
 float top=smoothstep(.45,.9,N.y)*(1.-smoothstep(.45,.75,vI.w));if(f.g*.55+g.g*.35+b*.25<.72*smoothstep(.16,.0,vI.w)+.66*top)discard;
 float haze=1.-exp(-dist*.0021);c=mix(c,mix(uLow,uBody,.45),haze*.75);gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;

/** One puff: a dome that faces the eye. It is born where the lip lands, stays where it is in the sea while the wave runs on, climbs over the roll and sinks. */
const PUFF_VERT = `${WAVE_GLSL}${ROLL_GLSL}
uniform vec4 uWave,uRun;attribute vec4 aSeed;varying vec3 vN,vP;varying vec4 vI;
void main(){float H=uWave.x,L=uWave.y,dir=uWave.z,vp=uWave.w*sqrt(9.81*H/.78),len=L+11.,life=len*H/vp,n=uRun.x/life+aSeed.x,u=fract(n),h=fract(sin(floor(n)*12.98+aSeed.z*78.2)*4375.85),h2=fract(h*57.3),h3=fract(h*913.7);
 float D=-1.42-u*len;vec4 r=rollAt(D,L,uRun.w);float big=clamp(r.w/.8,0.,1.),turn=uRun.x*(.10+.12*h3)+h,a=3.14159*(fract(turn)*.98+.02),edge=sin(a);
 vec3 c=vec3(r.x-cos(a)*r.z*mix(.55,.93,h2),r.y+sin(a)*r.w*(.80+.28*h2*h2),0.)*H;c.z=dir*D*H;
 float s=H*mix(.055,.19,smoothstep(0.,.9,r.w))*mix(.55,1.35,h3*h3)*smoothstep(0.,.03,u)*smoothstep(1.,.86,u)*smoothstep(0.,.35,edge)*step(.6,uRun.w+.61);
 s*=1.+.10*sin(uRun.x*3.+h*20.);
 vec3 wc=(modelMatrix*vec4(c,1.)).xyz,V=normalize(cameraPosition-wc),X=normalize(vec3(V.z,0.,-V.x)),Y=cross(V,X);
 float th=position.z,q=length(position.xy),lob=1.+q*(.07*sin(th*3.+h*30.)+.05*sin(th*4.+h2*40.+uRun.x*1.5));vec2 p=position.xy*lob;
 vN=normalize(X*p.x+Y*p.y+V*sqrt(max(1.-q*q,.0)));vP=wc+(X*p.x+Y*p.y+V*(sqrt(max(1.-q*q,0.))-.35))*s;vI=vec4(p.x*.13+h,p.y*.13+h2,vP.y/H,h3);
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const PUFF_FRAG = `precision highp float;varying vec3 vN,vP;varying vec4 vI;uniform sampler2D uFlow;uniform vec3 uFoam,uShade,uBody;
${SKY_GLSL}
void main(){vec3 N=normalize(vN);vec4 fl=texture2D(uFlow,vI.xy),fine=texture2D(uFlow,vI.xy*2.7+vI.w);float b=fl.b,rim=1.-abs(dot(N,normalize(cameraPosition-vP)));if(fine.g*.6+fl.g*.4<smoothstep(.45,1.,rim)*.72)discard;b=b*.72+fine.b*.3;float dist=distance(cameraPosition,vP),l=.36+.34*dot(N,uSun)+.24*N.y+.85*(b-.55)+.10*vI.z+.10*vI.w;
 vec3 c=mix(mix(uBody,uShade,.7),uShade,smoothstep(.02,.14,l));c=mix(c,mix(uShade,uFoam,.62),smoothstep(.26,.34,l));c=mix(c,uFoam*mix(vec3(1.),uSunCol,.3),smoothstep(.54,.62,l));
 float haze=1.-exp(-dist*.0021);c=mix(c,mix(uLow,uBody,.45),haze*.75);gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;

const DROP_VERT = `${WAVE_GLSL}${ROLL_GLSL}
uniform highp sampler2D uWaveTab;uniform vec4 uWave,uRun;attribute vec4 aSeed;varying float vL;
void main(){float H=uWave.x,L=uWave.y,dir=uWave.z,kind=aSeed.w,life=mix(.7,1.5,aSeed.y),n=uRun.x/life+aSeed.x*17.,u=fract(n),age=u*life,h=fract(sin(floor(n)*12.98+aSeed.z*78.2)*4375.85),h2=fract(h*57.3),h3=fract(h*913.7);
 float vp=uWave.w*sqrt(9.81*H/.78);vec3 p,v;float D,size;
 if(kind<.5){D=mix(-1.5,.7,h);float b=waveStage(D,L),i=min(floor(b),3.),f=b-i,g=f*f*(3.-2.*f);int s=int(i+.5);vec4 c=mix(texelFetch(uWaveTab,ivec2(49,s),0),texelFetch(uWaveTab,ivec2(49,s+1),0),g);
  p=vec3(c.xy*H,0.);v=vec3(-.5-2.2*h2,1.2+2.6*h3,0.)*sqrt(H/2.6);size=smoothstep(1.1,1.7,b)*mix(.0025,.006,h2*h2);}
 else{D=kind<1.5?mix(-1.4,-L-2.,h):mix(-L-1.8,-L-8.,h);vec4 r=rollAt(D,L,uRun.w);p=vec3((r.x+r.z*(h2-.4)*.8)*H,(r.y+r.w*.7)*H,0.);
  v=vec3((h2-.45)*3.4,2.2+3.6*h3*(.4+min(r.w,1.)),(h3-.5)*1.6)*sqrt(H/2.6);size=mix(.003,.009,h3*h3*h3)*smoothstep(.05,.3,r.w);}
 p+=v*age+vec3(0.,-4.9*age*age,0.);p.z+=dir*(D*H-vp*age);size*=H*smoothstep(0.,.12,u)*(1.-u*u);
 vec4 c=viewMatrix*(modelMatrix*vec4(p,1.));float s=max(size,-c.z*.0011*step(.0001,size))*smoothstep(.2,2.5,-c.z);vec3 vv=(viewMatrix*vec4(v.x,v.y-9.8*age,v.z-dir*vp,0.)).xyz;vec2 ax=normalize(vv.xy+1e-4);
 vec2 q=position.xy*s;c.xy+=ax*q.x*2.4+vec2(-ax.y,ax.x)*q.y;vL=.55+.45*position.y;gl_Position=projectionMatrix*c;}`;
const DROP_FRAG = `precision mediump float;varying float vL;uniform vec3 uFoam,uShade;void main(){gl_FragColor=vec4(mix(uShade,uFoam,.7+.3*vL),1.);
 #include <colorspace_fragment>
}`;

const SIZE = [{ around: 16, along: 64, drops: 120, puffs: 280 }, { around: 14, along: 48, drops: 40, puffs: 180 }, { around: 12, along: 36, drops: 16, puffs: 90 }];

export class SurfFoam {
  readonly group = new T.Group(); private roll: T.Mesh<T.BufferGeometry, T.ShaderMaterial>; private drops: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>; private puffs: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>;
  constructor(U: SurfUniforms, private tier: SurfTier, spec: WaveSpec) {
    this.roll = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ uniforms: U, vertexShader: ROLL_VERT, fragmentShader: ROLL_FRAG }));
    const g = new T.InstancedBufferGeometry(), p: number[] = [], n = 10, count = SIZE[tier].drops, seed = new Float32Array(count * 4);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832; p.push(0, 0, 0, Math.cos(a), Math.sin(a), 0, Math.cos(b), Math.sin(b), 0); }
    let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < count; i++) seed.set([rnd(), rnd(), rnd(), i % 5 < 2 ? 0 : i % 5 < 4 ? 1 : 2], i * 4);
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aSeed', new T.InstancedBufferAttribute(seed, 4)); g.instanceCount = count;
    this.drops = new T.Mesh(g, new T.ShaderMaterial({ uniforms: U, vertexShader: DROP_VERT, fragmentShader: DROP_FRAG, side: T.DoubleSide }));
    const pg = new T.InstancedBufferGeometry(), pp: number[] = [], pi: number[] = [], around = 13, rings = [.6, 1], many = SIZE[tier].puffs, ps = new Float32Array(many * 4);
    pp.push(0, 0, 0); for (const q of rings) for (let i = 0; i < around; i++) { const a = (i / around) * 6.28319; pp.push(Math.cos(a) * q, Math.sin(a) * q, a); }
    for (let i = 0; i < around; i++) { const j = (i + 1) % around; pi.push(0, 1 + i, 1 + j); for (let k = 0; k < rings.length - 1; k++) { const a = 1 + k * around + i, b = 1 + k * around + j; pi.push(a, a + around, b, b, a + around, b + around); } }
    for (let i = 0; i < many; i++) ps.set([(i + rnd() * .8) / many, rnd(), rnd(), 0], i * 4);
    pg.setAttribute('position', new T.Float32BufferAttribute(pp, 3)); pg.setIndex(pi); pg.setAttribute('aSeed', new T.InstancedBufferAttribute(ps, 4)); pg.instanceCount = many;
    this.puffs = new T.Mesh(pg, new T.ShaderMaterial({ uniforms: U, vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG })); this.puffs.frustumCulled = false; this.puffs.renderOrder = -2; this.puffs.name = 'surf-puffs';
    this.roll.frustumCulled = this.drops.frustumCulled = false; this.roll.renderOrder = -1; this.roll.name = 'surf-roll'; this.drops.name = 'surf-drops';
    this.group.add(this.puffs, this.roll, this.drops); this.setSpec(spec);
  }
  setSpec(spec: WaveSpec) {
    const { around, along } = SIZE[this.tier], pos: number[] = [], idx: number[] = [], from = -1.36, near = spec.tunnelLen + 9;
    for (let j = 0; j <= along; j++) { const u = j / along, D = from - near * (.45 * u + .55 * u * u) - 40 * u ** 5; for (let i = 0; i <= around; i++) pos.push(-.06 + 1.12 * (i / around), D, 0); }
    for (let j = 0; j < along; j++) for (let i = 0; i < around; i++) { const a = j * (around + 1) + i, b = a + 1, c = a + around + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    this.roll.geometry.dispose(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); this.roll.geometry = g;
    this.roll.material.side = spec.dir > 0 ? T.FrontSide : T.BackSide;
  }
  dispose() { for (const m of [this.roll, this.drops, this.puffs]) { m.geometry.dispose(); m.material.dispose(); } }
}
export { WRAP };
