import * as T from 'three';
import {lagOn} from '../lagSwitches';
import {createRhythm,seaRandom} from '../sand/seaRhythm';

/**
 * ISLAND-SEA (Dec 22 2026, `lag_islandsea`, DEFAULT OFF; _recovery-nov20/ISLAND-SEA-PLAN.md steps 1 + 2): the sand castle's sea on the island's beaches. Owner: "It needs to feel like one consistent experience."
 *  - Rhythm: the castle's own (lib/sand/seaRhythm.ts): one wave after another, each with its own size, speed, rise, stay and drain. Here they are DRAWN: at most WAVES of them live in two
 *    small uniform arrays; the shore strip works out per VERTEX (1 m grid) how far each has run up the sand, the pixel only draws the edge, the film, the froth and the wet sand.
 *  - Look: the shallows clear by depth and by colour (red goes first, blue is there at once: never the average of sand and sea, that is olive), the castle's froth (lib/sand/sandFoam.ts, painted
 *    once at 256 x 256, never per frame), a soft damp tone with a soft edge.
 *  - Cost: no mesh, no pass, no draw call more. The strip still reads ONE texture a pixel (none far away); the sea's shore crests are the same waves (a loop that only runs near a shore).
 * With the switch off nothing here is compiled or run: every source below is spliced in by islandShore.ts / waterSurface.ts / clearWindow.ts / swimClear.ts / shoreWater.ts at compile time.
 */
export const islandSeaOn=():boolean=>lagOn('islandsea');
/** Waves held at once: rolling in, on the sand, or drying behind. */
export const WAVES=6;
/** metres offshore at which a wave first shows; how fast every wave rolls in (m/s: in shallow water they all travel alike, what differs is how they run up, stay and drain); seconds the wet sand lasts after the
 *  water has gone; the longest delay a place can have (seaLag); this sea's own share of the gap between waves */
export const SEA_FROM=16,ROLL=1.45,WET_S=6,LAG_MAX=5.4,GAP_K=1.12;
/** The run-up on the open coast for a wave of castle height h (m): a share of the coast's own reach (the strip ends 2.4 m up the sand). */
export const runUp=(h:number)=>Math.min(1.3,.42+1.75*Math.max(0,h-.15));
const flat=new T.DataTexture(new Uint8Array([107,128,153,15]),1,1);flat.needsUpdate=true;
export const ISLAND_SEA_UNIFORMS={
 /** per wave: seconds since its foot reached the beach (before the place's own delay), size (0 = none), free, a number of its own (0..6.28) */uSeaA:{value:Array.from({length:WAVES},()=>new T.Vector4())},
 /** per wave: seconds it rises, stays, drains; free */uSeaB:{value:Array.from({length:WAVES},()=>new T.Vector4(1,1,1,0))},
 /** the four waves nearest to the shore on their way in: seconds since the foot reached the beach, and their sizes (0 = none): all the open sea's shader needs */uSeaT:{value:new T.Vector4(99,99,99,99)},uSeaS:{value:new T.Vector4()},
 /** the froth tile, read by the strip as uWaterNoise; one flat texel until it is painted */uSeaFoam:{value:flat as T.Texture},
};
/** One sea. `step(dt)`: scalar work and uniform writes only; a new wave (every five seconds or so) makes one small object. */
export function createIslandSea(seed=20261222,U=ISLAND_SEA_UNIFORMS){
 const rnd=seaRandom(seed),R=createRhythm(rnd,0),t0=new Float64Array(WAVES).fill(-1e9),end=new Float64Array(WAVES).fill(-1e9),order=new Uint8Array(4);let t=0;
 function born(){const w=R.next;let k=0;for(let i=1;i<WAVES;i++)if(end[i]<end[k])k=i;const fall=w.fall*1.25;
  t0[k]=w.t0;end[k]=w.t0+LAG_MAX+w.rise+w.hold+fall+WET_S;U.uSeaA.value[k].set(0,runUp(w.height),0,rnd()*6.283);U.uSeaB.value[k].set(w.rise*1.15,w.hold,fall,0);R.schedule(GAP_K);}
 function step(dt:number){t+=dt;while(R.next.t0-SEA_FROM/ROLL<=t)born();for(let i=0;i<WAVES;i++){const a=U.uSeaA.value[i];if(t>end[i])a.y=0;else a.x=t-t0[i];}
  // the four youngest, for the open sea (those further on have reached every shore)
  let used=0;for(let n=0;n<4;n++){let k=-1;for(let i=0;i<WAVES;i++)if(!(used&1<<i)&&(k<0||t0[i]>t0[k]))k=i;used|=1<<k;order[n]=k;}
  const A=U.uSeaA.value,a=A[order[0]],b=A[order[1]],c=A[order[2]],d=A[order[3]];U.uSeaT.value.set(a.x,b.x,c.x,d.x);U.uSeaS.value.set(a.y,b.y,c.y,d.y);}
 for(let i=0;i<160;i++)step(.25);/* a sea that has been rolling for a while */
 return {step,get time(){return t;}};
}
let sea:ReturnType<typeof createIslandSea>|null=null;
/** Once per rendered frame, on the water's own clock (waterSurface.ts stepWaterTime: held when still). */
export function stepIslandSea(dt:number){(sea??=createIslandSea()).step(dt);}

/** The sand's share of the water's colour at d metres offshore, per colour. Replaces waterSurface.ts seaSandW (one share for all three) in every program that draws the shore. */
export const SEA_CLEAR={fall:[.95,.8,1.9]} as const;
const SAND_W_FROM=/float seaSandW\(float d\)\{[^}]*\}[^\n]*/,SAND_W_TO=`vec3 seaSandW(float d){return exp(-max(d,0.)*vec3(${SEA_CLEAR.fall.join(',')}));}`;
/** A program's source with the shore ramp of the switch (unchanged while it is off, or where there is none). */
export const seaClear=(src:string):string=>islandSeaOn()?src.replace(SAND_W_FROM,SAND_W_TO):src;

/** gb = the field's two noises (14 m, 5 m) at xz. The delay (s) with which a wave comes to this place: no coast moves as one. */
const SEA_LAG_GLSL=/* glsl */`
float seaLag(vec2 xz,vec2 gb){return 1.9*gb.x+.7*gb.y+1.3+1.3*sin(xz.x*.031+xz.y*.023);}
`;
export const ISLAND_SEA_VERT=/* glsl */`${SEA_LAG_GLSL}
uniform vec4 uSeaA[${WAVES}],uSeaB[${WAVES}];varying vec2 vRide;
/** vSw = (the water's edge on the shore distance, how fresh its froth is, how fast it climbs, the wet sand's edge); vSw2 = (how wet, thick and thin along the shore, the breaker's place, its strength);
 *  vRide = how far the water here has been carried up the beach (m, world): the froth rides on it. */
void seaVertex(vec2 xz,vec4 sh,float reachB,float beach){
 float lag=seaLag(xz,sh.gb),e=.06+.05*sin(uWaterTime*.9+sh.b*9.),act=.12,climb=0.,wet=-.25,wk=.35,bx=9.,bk=0.;
 if(uWaterDetail>.5)for(int i=0;i<${WAVES};i++){vec4 a=uSeaA[i],b=uSeaB[i];if(a.y<=0.)continue;float u=a.x-lag;
  float near=smoothstep(-2.4,-1.2,u)*(1.-smoothstep(.1,1.1,u));if(near>bk){bk=near;bx=max(-u*${ROLL.toFixed(2)},-.1);}
  if(u<=0.)continue;float v=u-b.x-b.y,end=b.z+${WET_S.toFixed(1)};if(v>end)continue;
  float R=min(reachB*a.y*(.8+.34*sin(sh.g*8.+sh.b*3.+a.w)),2.),up=clamp(u/b.x,0.,1.),dn=clamp(v/b.z,0.,1.),run=sin(1.5708*up),ei=.06-R*run*(1.-dn*dn*(3.-2.*dn)),
   fresh=smoothstep(0.,.3,u)*mix(1.,.5,smoothstep(.65,1.,up))*(1.-.86*smoothstep(-b.y,b.z*.8,v))*(.5+.5*min(a.y,1.)),k=smoothstep(-.16,.16,e-ei);
  act=mix(act,fresh,k);climb=mix(climb,1.-up,k);e=min(e,ei);
  float dry=smoothstep(b.z*.3,end,v);wet=min(wet,mix(.06-R*run,-.2,dry*dry));wk=max(wk,1.-.65*dry);}
 vSw=vec4(e,act*mix(.8,1.,beach),climb,min(wet,e));
 vSw2=vec4(wk,smoothstep(.25,.75,.5+.5*sin(xz.x*.61+2.1*sh.b+1.7*sin(xz.y*.47-uWaterTime*.05))*sin(xz.y*.53+4.*sh.g+uWaterTime*.07)),bx,bk*min(1.,.4+.6*beach));
 // seaward, from the field itself
 vec2 g=vec2(isleSample(xz+vec2(1.5,0.)).r-isleSample(xz-vec2(1.5,0.)).r,isleSample(xz+vec2(0.,1.5)).r-isleSample(xz-vec2(0.,1.5)).r);
 vRide=g/max(length(g),.6)*(.06-e)*.75;}
`;
const f=(v:readonly number[])=>`vec3(${v.join(',')})`;
/** The froth tile's size on the ground (m): sandFoam.ts FOAM_TILE. */
export const FOAM_M=4.6;
/** The strip's own colours (linear): SAND = the beach's sand as the strip must draw it to be invisible on it. */
export const ISLAND_SEA_TONE={sand:[.78,.66,.42],foam:[.97,.98,.96],under:[.72,.83,.9],damp:[.3,.26,.24]} as const;
/** The strip's fragment (replaces islandShore.ts STRIP_GLSL while the switch is on). Same outputs. `shallow` = SEA_GLSL.shallow. */
export const islandSeaStrip=(shallow:string)=>{const C=ISLAND_SEA_TONE;return /* glsl */`
 float n1=vSh.x,own=vSh.w,d=vVis,dt=vTrue,high=1.-smoothstep(.38,.42,vLift),outA=vBand.x,bandA=vBand.y,e=vSw.x,act=vSw.y,climb=vSw.z,wide=vSw2.y;
 vec4 fo=vec4(.42,.5,.6,.06);float px=1.,foam=0.,cau=0.;
 // One read: froth (R), its lumps (G), fine bubbles (B), the light on the bed (A). It rides on the water (vRide). None past STRIP_FAR, none on the still path.
 if(uWaterDetail<.5){}else{vec2 q=(vWaterXZ+vRide)*${(1/FOAM_M).toFixed(5)},gx=dFdx(q),gy=dFdy(q);px=max(length(gx),length(gy))*${FOAM_M.toFixed(1)};
  if(vFar<.999){fo=mix(textureGrad(uWaterNoise,q,gx,gy),fo,vFar);}}
 float u=vBand.w+(fo.g-.5)*.42,cover=smoothstep(e-.03,e+.05,u),wd=max(u-e,0.);
 // Clear water, per colour: what the strip lays over the real sand comes out as sand and sea mixed by seaSandW (red goes first, blue is there at once), with the sand's own ripples still in it.
 vec3 sandC=${f(C.sand)},seaC=${shallow}*mix(vec3(1.),uWaterNight,.3)/* the clear sea beside it shows its bed, which no night tint reaches */;float x=mix(wd,max(d,0.),smoothstep(.6,1.8,d));vec3 k3=1.-seaSandW(x);seaC*=1.-.25*k3.r;
 float a=max((.06+.86*k3.b)*(1.-.12*clearWinMask(vWaterXZ,1.)),vJoin);
 vec3 waterC=clamp(sandC+(seaC-sandC)*k3/a+vec3(0.,.12,.02)*k3.b*(1.-k3.r),0.,1.);float waterA=a*outA*mix(high,1.,smoothstep(-.2,.3,dt));
 if(uWaterDetail<.5){foam=smoothstep(0.,.05,wd)*(1.-smoothstep(.08,.35,wd))*wide*.6;}else{
 // the wave that breaks before it runs up: its lit back, its shaded face
 float bx=d-vSw2.z,bk=vSw2.w,face=bk*smoothstep(-.9,-.1,bx)*(1.-smoothstep(-.1,.1,bx)),back=bk*smoothstep(-.1,.15,bx)*(1.-smoothstep(.2,1.3,bx));
 waterC*=1.+.2*back-.14*face;
 // Froth: thick where it breaks and at the front that climbs, thick here and nothing there; behind that it tears open into patches, threads, nothing.
 float lump=.35+1.3*wide*fo.g+.3*wide,front=act*(1.-smoothstep(0.,.12+1.1*act*lump,wd)),trail=act*.62*(1.-smoothstep(.5,3.2,wd))*(.4+.6*wide),bore=bk*smoothstep(-.12,.08,bx)*(1.-smoothstep(.08,.35+1.3*lump*bk,bx))*(.3+.7*wide),
  life=max(max(front,trail),bore),fresh=smoothstep(.5,.95,life),open=1.-clamp(mix(.04+.5*life*life+.28*(wide-.45)*life,.94,fresh),0.,.95),soft=.09+.08*(1.-life)+min(px*3.,.25);
 foam=smoothstep(open-.4*soft,open+soft,fo.r)*smoothstep(.05,.3,life)*(.5+.48*smoothstep(.1,.6,life));
 // the thin white line where the water ends: a hand wide, swelling and thinning, gone here and there
 foam=max(foam,smoothstep(0.,.04,wd)*(1.-smoothstep(.04+.08*fo.g,.1+.2*fo.g+px,wd))*smoothstep(.18,.5,wide+.4*fo.g-.1+.3*climb)*(.55+.3*climb));
  cau=uSunGlitter*(1.-vFar)*fo.a*max(.5*uWaterNight.b-.2,0.)/* sunlight on the bed: gone at night */*cover*smoothstep(.05,.4,wd)*exp(-.5*wd);}
 foam*=cover*high*bandA;
 if(uFoamFxOn>.5){vec2 fx=foamFx(vWaterXZ,max(cover,foam));foam=max(foam*(1.-fx.x),fx.y*high*bandA);}
 // Sand a wave has left: a little darker and cooler, a soft edge, no band. Its last film shines.
 float wet=vSw2.x*smoothstep(vSw.w-.3,vSw.w+.22,vBand.w+(n1-.5)*.3)*(1.-cover)*high,film=wet*(1.-smoothstep(0.,.75,e-u));
 vec3 col=mix(${f(C.damp)},waterC,cover);float alpha=max(cover*waterA,wet*.26);
 col=mix(col,mix(${f(C.under)}*mix(vec3(1.),uWaterNight,.5),${f(C.foam)},smoothstep(.28,.62,fo.g+.35*foam)),foam);alpha=max(alpha,foam);
 diffuseColor=vec4(col,alpha*own);
 float waterLight=(foam*.16+cau*(1.-foam))*own;
 vec3 waterGlow=(film*vec3(.05,.062,.07)*(.5+fo.g)*uWaterNight.b+cover*k3.r*(1.-foam)*vec3(.003,.03,.085)/* the sea's own faint light (SEA_WATER_LOOK) */)*own;`;};

/** The sea's own shore crests (waterSurface.ts, the block from "float cyc=" to the ripple lines): the same waves, further out. */
export const ISLAND_SEA_CREST=/* glsl */`
      if(d<${SEA_FROM.toFixed(1)}&&d>.4){vec4 x=uSeaT-seaLag(vWaterXZ,s.gb)+d*${(1/ROLL).toFixed(4)},y=abs(x),k=step(y,vec4(min(min(y.x,y.y),min(y.z,y.w))));// the wave nearest to this place (seconds: + it has passed)
       float at=dot(x,k),p=max(1.-abs(at)*.9,0.),g=dot(uSeaS,k)*min(1.,${(SEA_FROM/9).toFixed(3)}-d*${(1/9).toFixed(4)})*min(1.,d*.45-.18)*vSeaA.w*clamp(s.b*2.2+seaN-.95,0.,1.);
       crest=p*p*clamp(at*5.+.4,-.7,1.)*g;
       diffuseColor.rgb=diffuseColor.rgb*(1.+.2*crest)+max(crest,0.)*vec3(.03,.055,.05)+g*max(1.-abs(at-.08)*(9.-5.*ripple.r)/(1.+2.*pxS),0.)*max(1.-d*.13,0.)*vec3(.34);}`;
export const ISLAND_SEA_OCEAN_HEAD='uniform vec4 uSeaT,uSeaS;'+SEA_LAG_GLSL;
/** The ocean's patched fragment source with the island's waves in place of its even crests, and the clear ramp. Throws when the shipped block changed (so they never drift apart silently). */
export function islandSeaOcean(src:string):string{
 const gate=src.indexOf('if(smoothstep(10.+20.*s.a*vSeaA.w,6.,d)*smoothstep(.8,3.5,d)>0.){float cyc='),a=gate<0?src.indexOf('float cyc=d/(SWELL_L'):gate,endMark='smoothstep(.9,1.,ripple.r+.1*s.b)*vec3(.3);',b=src.indexOf(endMark,a);
 if(a<0||b<0)throw new Error('islandSeaOcean: the shore crest block is gone');
 const tail=gate>=0?b+endMark.length+1/* its closing brace */:b+endMark.length;
 const out=src.slice(0,a)+ISLAND_SEA_CREST+src.slice(tail),at=out.indexOf('float waterRibbon(vec2 q');if(at<0)throw new Error('islandSeaOcean: no waterRibbon');
 return seaClear(out.slice(0,at)+ISLAND_SEA_OCEAN_HEAD+out.slice(at));
}
/** The froth, painted once on the graphics chip (lib/sand/sandFoam.ts, the castle's own painter) when the shore is made; until then the strip reads one flat texel. */
export function islandSeaFoam(renderer:T.WebGLRenderer):()=>void{
 let gone=false,made:{dispose():void}|null=null;
 void import('../sand/sandFoam').then(m=>{if(gone)return;const x=m.createFoamTexture(renderer,(s,c)=>renderer.render(s,c),256);made=x;ISLAND_SEA_UNIFORMS.uSeaFoam.value=x.texture;}).catch(()=>{/* the flat texel stays: a sea without froth patterns */});
 return ()=>{gone=true;ISLAND_SEA_UNIFORMS.uSeaFoam.value=flat;made?.dispose();made=null;};
}
