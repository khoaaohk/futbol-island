// LIGHT-1 (Dec 18 2026; owner on the low camera views: "we need to work on the lighting for the player from behind", then "the
// lighting for the front too"). In Close / Behind you / Eye level the characters are seen side-on, so the comic sun band (cut on N.L)
// falls on their upright faces as ONE tone: the whole back is in the shade band when the sun is ahead of the camera, the whole back is
// lit when it is behind. This adds a VIEW-RELATIVE key for the beans only (players, townsfolk, other players: one shared uniform pair):
//  - two-tone: the side turned away from a key (the sun blended toward an over-the-right-shoulder direction in view space) is darkened
//    by A.y with a soft terminator; in the sun's shade band the side toward the key takes B.w of the sun (a wrap),
//  - a thin rim in the part's own colour: warm (the sun's colour) on the sun's side A.z, cool (the sky fill) on the other A.w,
//  - dark kit colours (shorts, boots) lifted toward luma B.y with a small highlight, and B.x more of each part's own hue kept.
// No new light, program, material or pass: one `if(beanLowA.x>0.)` uniform branch at the end of the bean fragment (beanSkin.ts
// BEAN_UNDER), with A.x = 0 the program's output is today's. Written ONLY by the lazy camera views (lib/town/camViews/index.ts) on a
// view change (no per-frame writes); `&camlight=0` keeps it off for an A / B. No three import (Node tests; three reads .x .y .z .w).
type V4={x:number;y:number;z:number;w:number};
/** The look (tuned by eye in the browser, _recovery-nov20/LIGHT-1.md): A = (on, shade-side darkening, warm rim, cool rim),
 *  B = (own-hue keep, dark-colour lift luma, key toward the over-the-shoulder direction, sun wrap in the shade band). */
export const BEAN_LOW_LOOK={A:[1,.42,.3,.25],B:[.45,.08,.6,.1]} as const;
// LIGHT-2 (Dec 20 2026, _recovery-nov20/LIGHT-2.md; DARK: `?lag_light2=1`, read by the lazy camera views, lib/lagSwitches.ts 'light2'):
// round 2 for the back view (and the face when the player turns round). C = (on, bounce fill on the camera-facing side of the shade
// band in the sun's / moon's colour, rim widening, face lift); D = (dark-kit floor: colours darker than luma B.y lifted toward it by the
// AMBIENT light level, not by the part's own colour, so navy / black kits read and night stays dark, -, -, -). C = D = 0 (every page
// without the switch) = LIGHT-1's output: the block is skipped. Its values live in the lazy chunk (lib/town/camViews/light2.ts).
type Look={A:readonly number[];B:readonly number[];C?:readonly number[];D?:readonly number[]};
export const BEAN_LOW={beanLowA:{value:{x:0,y:0,z:0,w:0} as V4},beanLowB:{value:{x:0,y:0,z:0,w:0} as V4},beanLowC:{value:{x:0,y:0,z:0,w:0} as V4},beanLowD:{value:{x:0,y:0,z:0,w:0} as V4}};
export const beanLowState={on:false,writes:0};
const put=(v:V4,a:readonly number[]|null|undefined)=>{v.x=a?a[0]:0;v.y=a?a[1]:0;v.z=a?a[2]:0;v.w=a?a[3]:0;};
/** Turn the low-view character light on / off; writes only on a change (returns true when it wrote). LIGHT-2: `look` (the lazy chunk's
 *  BEAN_LOW_LOOK2 copy when ?lag_light2=1) replaces LIGHT-1's values while on; left out = LIGHT-1 exactly (C = D = 0). */
export function beanLowSet(on:boolean,look?:Look):boolean{if(on===beanLowState.on)return false;beanLowState.on=on;beanLowState.writes++;
 const L:Look=look||BEAN_LOW_LOOK;
 put(BEAN_LOW.beanLowA.value,on?L.A:null);put(BEAN_LOW.beanLowB.value,on?L.B:null);put(BEAN_LOW.beanLowC.value,on?L.C:null);put(BEAN_LOW.beanLowD.value,on?L.D:null);return true;}
export const BEAN_LOW_PARS=/* glsl */`uniform vec4 beanLowA,beanLowB,beanLowC,beanLowD;`;
export const BEAN_LOW_FRAG=/* glsl */`
#if defined(COMIC_LIT)&&NUM_DIR_LIGHTS>0
if(beanLowA.x>0.){
vec3 bn=normalize(normal),bv=normalize(vViewPosition),bs=directionalLights[0].direction,bk=normalize(mix(bs,vec3(.78,.5,.38),beanLowB.z));
float bb=smoothstep(-.02,.3,dot(bn,bk)),bf=1.-saturate(dot(bn,bv));bf*=bf;
vec3 bi=reflectedLight.indirectDiffuse,bc=diffuseColor.rgb,o=outgoingLight,bu=comicSun*RECIPROCAL_PI;float bil=dot(bi,vec3(.3333)),bl=dot(bc,vec3(.2126,.7152,.0722));
o*=1.-beanLowA.y*(1.-bb)*(1.-.6*beanFaceMask);o+=bc*bu*beanLowB.w*bb*(1.-comicLit);
if(beanLowC.x>0.){float bt=saturate(dot(bn,bv));o+=bc*bu*beanLowC.y*(1.-comicLit)*bt*(.45+.55*bb);o*=1.+beanLowC.w*beanFaceMask;
o+=vec3(max(beanLowB.y-bl,0.))*(bil/max(dot(bc,vec3(.3333)),.03))*beanLowD.x*(.6+.4*bt);}
float br=smoothstep(.72-beanLowC.z,.84-beanLowC.z,bf),bw=saturate(dot(bn,bs)*2.+.6);
o+=bc*br*(bu*vec3(1.,.85,.65)*bw*beanLowA.z+bi*vec3(.8,.9,1.2)*(1.-bw)*beanLowA.w);
o+=vec3(max(beanLowB.y-bl,0.))*(bil*(.3+.9*bb)+bu*.3*smoothstep(.9,.95,dot(bn,normalize(bk+bv))));
float bo=dot(o,vec3(.2126,.7152,.0722));o=mix(o,bc*(bo/max(bl,.02)),beanLowB.x);
outgoingLight=mix(outgoingLight,max(o,0.),beanLowA.x);}
#endif
`;
