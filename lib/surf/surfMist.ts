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
uniform highp sampler2D uWaveTab,uWaveArc;uniform vec4 uWave,uRun,uBig;attribute vec4 aKind;varying vec4 vM;varying vec3 vP;varying vec2 vU;varying float vE;
void main(){float H=uWave.x,L=uWave.y,dir=uWave.z,vp=uWave.w*sqrt(9.81*H/.78);vec3 p,across=vec3(0.);
 if(aKind.x<.5){// the veil: v = position.x 0 at the crest, 1 at its upper end
  float v=position.x,D=position.y,b=waveStage(D,L),i=min(floor(b),3.),f=b-i,g=f*f*(3.-2.*f);int s=int(i+.5),k=int(mix(43.,49.,smoothstep(.8,1.8,b))+.5);vec4 c=mix(texelFetch(uWaveTab,ivec2(k,s),0),texelFetch(uWaveTab,ivec2(k,s+1),0),g);
  vec4 r=rollAt(D,L,uRun.w);float roll=smoothstep(3.02,3.4,b),z=uRun.z+dir*D*H,w6=6.2831853/96.;
  float gust=.62+.24*sin(z*w6*floor(uBig.w*.5+.5)+uRun.x*.9)+.18*sin(z*w6*(uBig.w+1.)-uRun.x*1.7),env=(.35*smoothstep(.1,.8,b)+.65*smoothstep(.7,1.5,b))*(1.-.55*roll)*smoothstep(-L-9.,-L-4.,D)*smoothstep(2.2,.9,D);/* no straight end at either side */
  vec2 at=mix(c.xy*vec2(1.,waveCrest(D,L)),r.xy+vec2(0.,r.w*.75),roll),lift=vec2(-.55*v-.15*v*v,.12*v+.56*v*(1.-.3*v))*gust*(.85+.2*uBig.z)*env;
  p=vec3((at-vec2(0.,.03)+lift)*H,dir*(D*H+.35*v*H*uWave.w));vU=vec2((z+.5*v*H)/uBig.z,v);vM=vec4(v,env*mix(1.,.55,roll),0.,0.);across=normalize(vec3(.68-.336*v,.55+.3*v,0.));
  vec3 off=(modelMatrix*vec4(p,1.)).xyz-cameraPosition;vM.y*=1.-smoothstep(.0,.30,-off.y/H)*(1.-smoothstep(2.,5.,length(off)/H));/* from above it would lie over the back like a sheet of glass */
 }else if(aKind.x>1.5){// the torn hem of the falling lip: it carries on from the tip, hangs over and lets go. v = 0 a little inside the lip, 1 = the longest finger
  float v=position.x,D=position.y,b=waveStage(D,L),i=min(floor(b),3.),f=b-i,g=f*f*(3.-2.*f),hi=waveCrest(D,L);int s=int(i+.5);
  float nose=mix(s==2?57.:58.,s==1?57.:58.,s==0?0.:g),kf=fract(nose);int k=int(nose);/* the row that stands out farthest: it wanders as the lip curls */
  #define ROW(T_,K_) mix(texelFetch(T_,ivec2(K_,s),0),texelFetch(T_,ivec2(K_,s+1),0),g)
  vec4 c=mix(ROW(uWaveTab,k),ROW(uWaveTab,k+1),kf),c0=mix(ROW(uWaveTab,k-6),ROW(uWaveTab,k-5),kf),q=mix(ROW(uWaveArc,k),ROW(uWaveArc,k+1),kf);
  float z=uRun.z+dir*D*H,w6=6.2831853/96.,tip=q.w*H,lip=exp(-tip*tip/(.05*H*H))*smoothstep(1.1,2.,b)*(1.-smoothstep(3.1,3.6,b)),wob=sin(z*w6*uBig.w+2.*sin(z*w6*floor(uBig.w*.45)))*.62+sin(z*w6*(2.*uBig.w+1.)+uRun.x*1.3)*.24;
  vec2 tt=normalize(vec2(c.z,c.w*hi)),go=normalize(normalize((c.xy-c0.xy)*vec2(1.,hi)+vec2(1e-5))*vec2(1.,.6)+vec2(.10,-1.05)),at=c.xy*vec2(1.,hi)+tt*(tip>0.?-1.:1.)*lip*wob*.085+vec2(1.25,-1.)*q.z;
  float env=smoothstep(1.02,1.5,b)*(1.-smoothstep(2.95,3.12,b)),len=(.13+.11*smoothstep(1.4,2.4,b))*(.6+.4*env),u=v*1.25-.25;at+=go*u*len+vec2(-.10*max(u,0.),-.30*max(u,0.)*max(u,0.))*len;
  p=vec3(at*H,dir*D*H);vU=vec2(z,u*len*H)/uBig.z;vM=vec4(v,env*mix(1.,.22,smoothstep(1.5,2.3,cameraPosition.x/H))/* from the beach the thrown lip has its own white edge */*smoothstep(.4,1.4,distance(cameraPosition,(modelMatrix*vec4(p,1.)).xyz)),2.,0.);
 }else{// a cloud: born where the lip lands, stays behind with the sea, swells and thins
  float len=L+4.,life=len*H/vp*(.7+.6*aKind.z),n=uRun.x/life+aKind.y,u=fract(n),h=fract(sin(floor(n)*12.98+aKind.z*78.2)*4375.85),h2=fract(h*57.3),D=-1.25-u*u*len*.9-u*.5;vec4 r=rollAt(D,L,uRun.w);
  float s=H*(.16+.34*sqrt(u)*(.6+.8*h2))*mix(.7,1.,uRun.w);vec3 c=vec3((r.x+(h-.35)*.5+.25*u)*H,(r.y+r.w*.8+.10+.25*u)*H,dir*D*H);
  vec3 wc=(modelMatrix*vec4(c,1.)).xyz,V=cameraPosition-wc;float far=length(V);V/=far;vec3 X=normalize(vec3(V.z,0.,-V.x)),Y=cross(V,X);p=c+(X*position.x+Y*position.y)*s;
  vU=position.xy;vM=vec4(h,smoothstep(.02,.34,u)*(1.-u)*(1.-u)*1.5*smoothstep(1.,2.2,far/H),1.,h2);
  // seen from under the roof a round cloud would stand on the clear floor like a ball, cut off by the wall: there the churning ridge is the spray
  float cD=(cameraPosition.z-(modelMatrix*vec4(0.,0.,0.,1.)).z)*dir/H;vM.y*=1.-smoothstep(1.8,1.,cD)*smoothstep(3.8,3.,cameraPosition.x/H)*step(-.3,cameraPosition.x)*smoothstep(1.05,.9,cameraPosition.y/H);}
 vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vE=aKind.x<.5?abs(dot(across,normalize(cameraPosition-vP))):1.;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FRAG = `precision highp float;varying vec4 vM;varying vec3 vP;varying vec2 vU;varying float vE;uniform vec4 uRun,uWave;uniform sampler2D uFlow,uRipple,uFoamTex;uniform vec3 uFoam,uShade,uBody,uGem;
${SKY_GLSL}
void main(){float a,n;if(vM.y<.01)discard;
 if(vM.z>1.5){// how far the water reaches at this place of the crest: fingers of every length that slowly change; strings between them run out and part into drops
  float t=uRun.x,v=vM.x;vec2 u=vU;u.x+=uWave.z*(u.y*.42+.4*u.y*u.y);/* they lean back along the crest, the more the longer they are */
  // three sizes that share no measure: long bare places, a few tongues, thin strings only on some of them
  float sc=textureLod(uFoamTex,vec2(u.x/13.7+.3,t*.010),1.5).b,sd=textureLod(uFoamTex,vec2(u.x/4.3+.7,.4-t*.014),1.5).b,fing=textureLod(uFoamTex,vec2(u.x/1.9+.1,t*.022),1.).b;
  vec4 f=texture2D(uFoamTex,vec2(u.x/.95,u.y/3.2-t*.21)),g=texture2D(uFoamTex,vec2(u.x/.42+.3,u.y/1.1-t*.62));n=f.b*.55+g.b*.45;
  float big=smoothstep(.30,.80,sc),top=.43+.16*big+.26*smoothstep(.25,.80,sd)*(.4+.6*fing)+.60*big*smoothstep(.50,.88,sd)+.30*(fing-.42),d=top-v+(n-.50)*(.16+1.1*v*v)-.22*v*v;a=smoothstep(0.,.20,d)*smoothstep(.0,.16,v)*mix(1.,.60,smoothstep(.25,.9,v))*vM.y;if(a<.02)discard;
  float torn=smoothstep(.34,.04,d)*smoothstep(.16,.42,v),l=.5+.9*(f.y-.5)+.8*(g.y-.5);vec3 w=mix(uBody,uGem,.35+.35*v)*(.75+.5*n);
  gl_FragColor=vec4(mix(w,mix(uShade,uFoam,smoothstep(.25,.75,l)),clamp(torn*.85+.30*smoothstep(.55,.8,n),0.,1.)),a);
  #include <colorspace_fragment>
  return;}
 if(vM.z<.5){float v=vM.x;vec4 f=texture2D(uFlow,vec2(vU.x/8.+uRun.x*.02,v*.42-uRun.x*.11)),g=texture2D(uRipple,vec2(vU.x/3.-uRun.x*.05,v*.55-uRun.x*.17));n=f.b*.65+g.b*.5;
  a=smoothstep(.22+.55*v,.85+.25*v,n+.18*(1.-v))*(1.-v)*smoothstep(0.,.16,v)*.95;}
 else{float q=length(vU);vec4 f=texture2D(uFlow,vU*.13+vM.xw+vec2(0.,-uRun.x*.02)),g=texture2D(uRipple,vU*.22+vM.wx);n=f.b*.6+g.b*.55;a=smoothstep(1.,.25,q+.55*(.62-n))*smoothstep(1.,.72,q)*smoothstep(0.,.14*uWave.x,vP.y)*.62;}/* the corner of the card and the line where it meets the water never show */
 vec3 V=normalize(cameraPosition-vP);a*=vM.y;a*=smoothstep(.02,.40,vE);/* seen along its edge the veil would be a line */if(a<.012)discard;float to=max(dot(-V,uSun),0.);
 vec3 c=mix(uShade,uFoam,smoothstep(.25,.7,n+.25*to))*mix(vec3(1.),uSunCol,.25)+uGlow*.5*to*to*to;gl_FragColor=vec4(c,a);
 #include <colorspace_fragment>
}`;

export class SurfMist {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  constructor(U: SurfUniforms, private tier: SurfTier, spec: WaveSpec) {
    this.mesh = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: T.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.name = 'surf-mist'; this.mesh.renderOrder = 20; this.setSpec(spec);
  }
  setSpec(spec: WaveSpec) {
    const pos: number[] = [], kind: number[] = [], idx: number[] = [], cols = [54, 40, 24][this.tier], rows = 4, clouds = [16, 11, 6][this.tier], from = 2.2, to = -spec.tunnelLen - 9;
    for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) { pos.push(j / rows, from + ((to - from) * i) / cols, 0); kind.push(0, 0, 0, 0); }
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const a = i * (rows + 1) + j, b = a + rows + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    // the hem of the lip: from where it is thrown to where it has landed
    const hem = [76, 56, 34][this.tier], h0 = pos.length / 3, start = 1.3, end = -spec.tunnelLen - 1.6; for (let i = 0; i <= hem; i++) for (let j = 0; j <= 3; j++) { pos.push(j / 3, start + ((end - start) * i) / hem, 0); kind.push(2, 0, 0, 0); }
    for (let i = 0; i < hem; i++) for (let j = 0; j < 3; j++) { const a = h0 + i * 4 + j, b = a + 4; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    let r = 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < clouds; i++) { const o = pos.length / 3, a = i / clouds, b = rnd(); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { pos.push(x, y, 0); kind.push(1, a, b, 0); } idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aKind', new T.Float32BufferAttribute(kind, 4)); g.setIndex(idx);
    this.mesh.geometry.dispose(); this.mesh.geometry = g;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
