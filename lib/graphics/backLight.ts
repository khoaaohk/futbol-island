import {STONE_UV} from './islandWind';
/**
 * LIGHT FROM BEHIND (?shore=1; Dec 31 2026, owner over West Beach at sunset: "does the lighting and shading look correct in this scene"). Words for programs that are there already: no light, no picture, no pass, no uniform.
 * - Leaves: a leaf's light came from the round of its crown (corners that look up), so a palm between us and the low sun was as bright on the side we see as on the other. Here the face itself says which side we look at (derivatives of the
 *   view position, as comicLook.ts does for walls): turned from the sun it is darker and cooler, and the sun shines through it, the more the nearer one looks to the sun.
 * - Stone: its shade side is one calm cool tone (the paint's own light and dark count for less there), warm light comes back from sunlit sand at its foot, and against the sun its edge has a thin warm rim.
 * Put after the lights are summed (<aomap_fragment>) in a comic program. The low sun only: by day and at night the terms are small (LOW).
 */
/** 1 at sunset, 0 by day and at night, read from the sun's own colour (as wallArt.ts does). */
const LOW='saturate((comicSun.r-comicSun.b)*1.6)*(1.-smoothstep(.8,1.15,comicSun.b))';
/* a # word must stand first on its line, or the program does not compile and all that wears it is gone */const HEAD='\n#if NUM_DIR_LIGHTS > 0\n{vec3 bS=directionalLights[0].direction;float bLow='+LOW+',bTo=saturate(-dot(geometryViewDir,bS));';
export const LEAF_BACK={/** what is left of the sun and of the sky's light on the side turned from it */sun:.26,fill:[.70,.80,.98],/** the sun through the leaf */glow:[.95,.80,.12],through:.6} as const;
const v=(a:readonly number[])=>`vec3(${a.map(n=>n.toFixed(3)).join(',')})`;
/** `lit` (comicLit) is lowered too, so what the program does with it afterwards follows. */
export const leafBack=()=>`${HEAD}vec3 bG=cross(dFdx(vViewPosition),dFdy(vViewPosition));float bK=smoothstep(.16,-.20,dot(bG,bS)/max(length(bG),1e-9))*mix(.45,1.,bLow);
float bWas=comicLit;comicLit*=1.-.75*bK;reflectedLight.directDiffuse*=1.-${(1-LEAF_BACK.sun).toFixed(2)}*bK;reflectedLight.indirectDiffuse*=mix(vec3(1.),${v(LEAF_BACK.fill)},bK);
reflectedLight.directDiffuse+=diffuseColor.rgb*RECIPROCAL_PI*comicSun*${v(LEAF_BACK.glow)}*(${LEAF_BACK.through.toFixed(2)}*bK*bLow*bTo*bTo*bTo*bTo*(.25+.75*bWas));}
#endif
`;
/** `h`: metres over the ground or the sea (a term), `more`: words of the place's own, which may use bS (to the sun), bLow and bShade. */
export const stoneBack=(h:string,more='')=>`${HEAD}float bShade=1.-comicLit,bF=1.-saturate(dot(geometryNormal,geometryViewDir));bF*=bF*bF;
float bY=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.84,.84,.98)*mix(1.,.21/max(bY,.05),.5),bShade*bLow);
reflectedLight.indirectDiffuse+=diffuseColor.rgb*RECIPROCAL_PI*comicSun*bLow*(vec3(.42,.27,.14)*bShade*exp(-.42*max(${h},0.))+vec3(1.,.62,.32)*bF*bTo*bTo*.55);${more}}
#endif
`;
export {STONE_UV};
