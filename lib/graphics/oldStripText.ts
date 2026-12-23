/**
 * The shore strip's OLD sea (Oct 26 to Dec 22 2026), moved out of islandShore.ts word for word (Dec 23 2026): since `lag_islandsea` is on by default no player needs it, so the client build loads this text
 * only with `&lag_islandsea=0` (or once the switch is put back into LAG_DEFAULT_OFF): next.config.mjs swaps oldStrip.ts for oldStrip.web.ts, and components/root/gameLoader.ts fills that one BEFORE the
 * island's modules evaluate. Node (tests, bake) reads it directly. `c` = the constants of islandShore.ts / waterSurface.ts the text names: nothing is imported here, so no island module evaluates early.
 */
type Words={SEA_GLSL:{shallow:string;shoreSand:string};S2_FOAM:{bold:number|string;wide:number|string}};
export function oldStripText({SEA_GLSL,S2_FOAM}:Words){
const STRIP_VERT_GLSL=/* glsl */`
float swashRun(float ph){const float UP=.32;return ph<UP?sin(1.5708*ph/UP):pow(1.-(ph-UP)/(1.-UP),1.4);}
float swashRush(float ph,float r){return ph<.32?mix(.5,1.,smoothstep(0.,.1,ph)):.25+.75*r;}
void swashVertex(vec4 sh,float reachB,float beach){const float UP=.32;
 float cyc=uSwashClock+sh.g*.35+swellSkew(vWaterXZ),ci=floor(cyc),ph=cyc-ci,ph2=fract(cyc*2.);
 float nb=sh.b*3.,fb=floor(nb),amp=(.6+.4*mix(waterHash(ci+fb),waterHash(ci+fb+1.),smoothstep(0.,1.,nb-fb)))*waveSet(ci);
 float q=smoothstep(.5,.2,sh.a),top=min(reachB*amp,1.95)*(1.-.45*q),r=swashRun(ph),r2=swashRun(ph2);
 vSw=vec4(.1-top*mix(r,r2,q),mix(swashRush(ph,r),swashRush(ph2,r2),q),top,amp);
 vSw2=vec4(cyc,step(UP,ph)*exp(-max(ph-UP,0.)*SWASH_P/2.2)*(1.-smoothstep(.84,.98,ph))*(1.-q),reachB*.8*(1.-.45*q),1.-beach);}
`;
const STRIP_GLSL=/* glsl */`
 // Tropical water (Oct 26 2026): the field's noises / beach flag and the fishing-box fade come from the vertex shader (vSh: the
 // 1 m strip grid over a 2 m bilinear field reads the same), so the fragment no longer fetches the field: one texture read and
 // ~30 ALU ops fewer per strip fragment, which pay for the shallow caustics, glints and wet sheen below.
 float n1=vSh.x;// (vSh.yz: the 5 m noise and the exposure, used per vertex)
 // Inside a fishing box the fishing strip draws the shore instead (same fade, opposite sense).
 float own=vSh.w;
 // d: the drawn waterline (the flat sand's edge, + sea); dt: the true one. The strip never climbs a deck, a kerb or a rock (high),
 // and past the true waterline it fades into the ocean, whose depth gradient starts from the same drawn line.
 float t=uWaterTime,d=vVis,dt=vTrue,high=1.-smoothstep(.38,.42,vLift),outA=vBand.x,bandA=vBand.y;// outA / bandA: per vertex (vBand, smooth over 0.6-1.5 m)
 vec3 wetSand=vec3(.5,.36,.17),foamC=vec3(.97,.98,.96);
 vec4 lz=vec4(.5);float lace=.5,e,rush,wet,breaker=0.,mark=0.,markBub=0.,sparkle=0.,cau=0.;
 if(uWaterDetail<.5){
  // Still: the water a little way up the sand, a soft foam band and a damp band behind it.
  e=-.25;rush=.5;wet=smoothstep(-1.4,-.2,d-e)*.5*high;
 }else{
  // One fetch of the four baked noises; none past STRIP_FAR (gradients taken outside the branch, so the mip choice stays right).
  vec2 luv=vWaterXZ*.19+vec2(t*.004,t*.002),gx=dFdx(luv),gy=dFdy(luv);
  if(vFar<.999){lz=mix(textureGrad(uWaterNoise,luv,gx,gy),vec4(.5),vFar);
   // Near the camera, not hot (uSunGlitter): sunlight caustics on the sand under the thin water (the big-lace noise's contour line
   // at a level that breathes with the bubble noise: a slowly shifting web, no extra read) and soft glints on the sheet and foam
   // (the cell noise, one slow sine, ~0.4 Hz).
   if(uSunGlitter>0.){float k=uSunGlitter*(1.-vFar),lv=.5+.17*sin(t*.55+lz.b*4.);cau=k*max(1.-abs(lz.r-lv)*13.,0.);
    sparkle=k*smoothstep(.76,.95,lz.a)*max(sin(t*2.6+lz.r*31.+lz.b*17.)*4.-3.,0.);}}
  lace=lz.g;
  // The swash cycle (in step with the ocean's swell, each wave its own height, sets, quick laps in the lee): per vertex since
  // Nov 11 2026 (STRIP_VERT_GLSL, vSw / vSw2), so here only the edge, the rush, the run-up's top and the wave's size are read.
  e=vSw.x;rush=vSw.y;float reachM=vSw.z,amp=vSw.w,ph=fract(vSw2.x);const float UP=.32;
  // Wet sand: when did the backwash last uncover this point? Dries over ~2.5 s; a damp band always stays by the water.
  // Uses the mean wave height (not this wave's), so nothing jumps where one wave hands over to the next along the beach.
  float reachW=vSw2.z*high,x=.1-d,rr=clamp(x/max(reachW,.01),0.,1.),phU=UP+(1.-UP)*(1.-pow(rr,1./1.4)),since=(ph>=phU?ph-phU:ph+1.-phU)*SWASH_P;
  wet=max(smoothstep(reachW+.15,reachW-.15,x)*exp(-since/2.4),smoothstep(reachW+.6,0.,x)*.45)*high;
  // High-water mark: where this wave topped out stays a darker damp line, edged with bubbles that pop over ~2.5 s; it has faded
  // before the next wave (no seam at the cycle's wrap).
  float markA=vSw2.y*high,ml=abs(x-reachM+.04+(lz.r-.5)*.14);
  mark=markA*(1.-smoothstep(.02,.13,ml));
  markBub=markA*(1.-smoothstep(.04,.3,ml))*smoothstep(.45+.4*(1.-markA),.6+.4*(1.-markA),lz.b);
  // The swell breaking over the slope just before it surges up the sand: a soft white line rolling in, a few small gaps in it
  // (fades out at the cycle's wrap: no seam along the beach).
  float dc=SWELL_L*(1.-ph)-.3,bl=1.-smoothstep(0.,.26+.06*dc,abs(d-dc));breaker=bl*bl*amp*smoothstep(3.2,1.,dc)*smoothstep(-.2,.6,dc)*smoothstep(.22,.5,lace+.08*n1)*.6;
  // Rocks, walls and pier piles (Nov 11 2026): no run-up, a sharp bright slap line as each wave hits, lacing off as it drains.
  breaker=max(breaker,vSw2.w*rush*rush*(1.-smoothstep(.02,.16,abs(vBand.w-e-.04)))*smoothstep(.25,.6,lace));
 }
 // Soft, slightly irregular edge (5 m noise + the lace), never a jittery line.
 float u=vBand.w+(lace-.5)*.16,cover=smoothstep(e-.05,e+.07,u),wd=max(u-e,0.);
 // Water: a clear sheet over the sand at its edge, turquoise over the sand slope and out to where the ocean takes over.
 // Nov 25 2026 clear shallows (waterSurface.ts SEA_SHALLOWS): the strip is the ocean's own shallows colour at this distance (so it
 // is invisible where it lies over the ocean) and thin over the sand skirt: the real sand and its ripples show through the water.
 vec3 waterC=mix(${SEA_GLSL.shallow}*uWaterNight,${SEA_GLSL.shoreSand},seaSandW(max(d,0.)+wd*.4));
 // The join (Nov 25 2026, owner's close-up: "the line is still harsh, needs to fade out"): the sand skirt dips under the ocean plane at
 // the TRUE waterline (dt = 0), a straight mesh edge where the lit sand met the sea's colour in one step. The strip is what crosses
 // that edge, so it carries the fade: thin at the top of the skirt (the real sand shows), rising to ~opaque AT the true waterline
 // (STRIP_JOIN), where it is the sea's own ramp colour, then fading out over the ocean (outA, 0.2-1.7 m past it), which draws that
 // same ramp underneath. The transition is inside the strip's width; nothing changes at a mesh edge. Inside the clear water window
 // only the thin sheet thins further (was the whole alpha), the join stays covered.
 float waterA=max(mix(.16,.5,min(wd*.7,1.))*(1.-.35*clearWinMask(vWaterXZ,1.)),vJoin)*outA*mix(high,1.,smoothstep(-.2,.3,dt));
 wet=max(wet,mark*.8);
 // (night water: uWaterNight is folded into waterC above, Nov 25 2026)
 vec3 col=mix(wetSand*(1.-.16*mark),waterC,cover);float alpha=max(cover*waterA,(1.-cover)*wet*.7);
 // Foam: a bright soft edge with some body that breaks into lacy patches as the wave slows and slides back (big lace R and the
 // bubbles B), lacy patches with bubble holes trailing behind it, and the bubbles left along the high-water mark.
 float fw=mix(.3,.75,rush);${S2_FOAM.wide}
 float edge=smoothstep(e-.1,e+.03,u)*(1.-smoothstep(e+.02,e+.02+fw*.5,u));
 float breakup=smoothstep(mix(.42,-.3,rush),mix(.64,-.08,rush),lz.r*.6+lz.b*.4);
 float trail=smoothstep(e,e+.12,u)*(1.-smoothstep(e+fw*.35,e+fw*1.4,u))*smoothstep(.42,.68,lace)*smoothstep(.3,.55,lz.b+.2*rush);
 float foam=max(edge*(.62+.33*rush)*breakup,trail*.7)*mix(smoothstep(.22,.55,lace+.15),1.,rush);
 foam=clamp(max(max(foam,markBub*.75*(1.-cover))*high,breaker*cover),0.,1.)*bandA;
${S2_FOAM.bold} // The player and the ball (shoreFoamFx.ts): foam parts round the ankles, rings from steps and the ball. Uniform branch: off = free.
 if(uFoamFxOn>.5){vec2 fx=foamFx(vWaterXZ,max(cover,foam));foam=max(foam*(1.-fx.x),fx.y*high*bandA);}
 // Thin foam is see-through and picks up the water's aqua; thick foam is white.
 col=mix(col,mix(vec3(.74,.95,.93),foamC,smoothstep(.15,.75,foam)),foam);alpha=max(alpha,foam*(.6+.35*foam));
 diffuseColor=vec4(col,alpha*own);
 // Light: foam glow, glints, the caustic web on the sheet (clear water over sand: strongest at the edge, gone under foam), and a
 // faint sky sheen on freshly wet sand above the waterline.
 float waterLight=(foam*.2+sparkle*.275*max(cover*waterA,foam)+cau*.32*cover*(1.-foam)*clamp(1.2-.7*d,0.,1.))*own;
 vec3 waterGlow=(waterC*cover*.06+wet*(1.-cover)*vec3(.05,.065,.075))*own;`;
return {vert:STRIP_VERT_GLSL,frag:STRIP_GLSL};}
