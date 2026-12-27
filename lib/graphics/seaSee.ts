/**
 * A swimmer's lower half through the open sea (Dec 26 2026; owner: "should i be able to see through the water and see the lower half of the body a little bit here?"). By the shore the water lets it through (swimClear.ts);
 * further out the waves' own sheet (seaSwell.ts) covered it, and where the sea is flat only a seventh of it came through. The body is drawn before the water: nothing of it is drawn twice (no doubled arms, any outfit, hair or
 * backpack), and what stands before the water (a boat, the surf deck, an island) stands before it as well.
 *  - Where (`swimSee`): what hangs under the swimmer is seen through the water between the swimmer and the eye, so far out as the feet need under this slant. `z` = how deep the eye's line has gone when it reaches the
 *    swimmer: the deeper, the less comes through. Soft all round, nothing along the water (there it is a mirror). While you dive it opens wider and deeper.
 *  - Flat sea: the see-through part round a swimmer (swimClear.ts, SEA alpha) opens this far.
 *  - Waves: a small piece of the sheet round the swimmer is drawn on its own, see-through, with the same program (seaSwell.ts). Behind it lies one plain colour B, the water's own; the piece takes B's share out of its colour
 *    first (S' = (S - B (1 - A)) / A), so where there is no body the sea is the sea to the last shade, and no disc or edge can show: only what differs from the water, the body, is seen.
 * Lazy: read by seaSurfText.ts and seaSwell.ts only.
 */
export const SEE={/** how much of the body comes through: at the water line, and how fast that falls with the depth (1/m); the same while you dive */at:[.58,.72],fall:[.75,.25],/** m below the water: the feet, and how much further down a dive goes */feet:1.35,dive:1.1,
 /** m round it: all of it, nothing; twice for the dive */round:[1,2.1,1.6,3.2],/** the longest way towards the eye, m */reach:6}as const;
const f=(v:number)=>{const s=String(v);return s.includes('.')?s.replace(/^0/,''):s+'.';},S=SEE;
/** p = the place on the water, y = the water's height, s = the swimmer (x, z). Needs uSwimDive. */
export const SEE_GLSL=/* glsl */`
float swimSee(vec2 p,float y,vec2 s){vec3 v=normalize(cameraPosition-vec3(p.x,y,p.y));vec2 e=cameraPosition.xz-s;e/=max(length(e),.01);float g=uSwimDive,t=v.y/max(length(v.xz),.01),a=clamp(dot(p-s,e),0.,min((${f(S.feet)}+${f(S.dive)}*g)/max(t,.05),${f(S.reach)}));
return mix(${f(S.at[0])},${f(S.at[1])},g)*exp(-a*t*mix(${f(S.fall[0])},${f(S.fall[1])},g))*(1.-smoothstep(mix(${f(S.round[0])},${f(S.round[2])},g),mix(${f(S.round[1])},${f(S.round[3])},g),length(p-s-e*a)))*smoothstep(.05,.2,v.y);}
`;
/** The flat sea (its see-through program alone): from 14 m offshore on, where the shallows' own clear water ends. */
export const SEE_FLAT='if(uSwimClear>0.)diffuseColor.a=min(diffuseColor.a,1.-uSwimClear*smoothstep(14.,24.,d)*swimSee(vWaterXZ,-.43,uSwimXZ));';
/** The waves' sheet, its last lines (the colour as it stands on the screen). uSwSee: 0 = the sheet itself, over 0 = the piece round the swimmer, as far as it has opened. Froth covers what is under it. */
export const SEE_WAVE=`gl_FragColor.a=1.;if(uSwSee>0.){vec3 S=gl_FragColor.rgb,B=uSwBack,l=max((S-B)/(1.-B),1.-S/B);float A=min(max(1.-uSwSee*swimSee(vWaterXZ,uSwYou.w-.43,uSwYou.xy)*(1.-max(fo,swimFoam)),max(l.r,max(l.g,l.b))),1.);gl_FragColor=vec4((S-B*(1.-A))/A,A);}`;
