/** Who swims past, for the plants (field.ts), the specks (motes.ts) and the small fish (life/shoal.ts): where, and how far it is felt in metres (0 = nobody, and nothing is worked out). wake.ts writes it. */
import {Vector4} from 'three';
export const PASSING={value:new Vector4(0,-99,0,0)};
/** The way from the passing one to p, and how much of it is felt there (0..1). Only asked while uPass.w > 0. */
export const PASS_GLSL=/* glsl */`uniform vec4 uPass;
vec4 passing(vec3 p){vec3 b=p-uPass.xyz;float l=length(b);return vec4(b/max(l,.05),1.-smoothstep(.15,1.,l/uPass.w));}
`;
