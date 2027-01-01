/**
 * The sea's surface shows what lies below (?seamatch=1; seaMatchGate.ts, _recovery-nov20/dec30/sea-match/SEAMATCH-HANDOFF.md). Until now its colour knew only how far the shore is; a diver found another sea.
 * One source for both sides: the bake that writes the floor writes public/under/above.bin (scripts/under/sea-above.cjs): 290 x 190 dots of 8 m, how deep (in the sea's own scale of colours), how much coral, how much green.
 * Colours, waves, froth and movement stay (seaTone.ts, seaSurfText.ts): only WHERE the shallow, the middle and the deep tone lie is another. The first metres off a beach stay the distance's (SHORE), so does the cove's own water.
 * Cost: one read of a 215 KB picture and some twenty sums a pixel; no pass, no draw, no program more.
 */
import * as T from 'three';
import {cove} from '../town/shoreHills/gate';
/** Metres offshore over which the depth takes over from the distance. */
export const SHORE=[14,40] as const;/* 56 until Dec 31 2026: thirty metres off a beach half the colour still said how far the sand is, not what lies there */
export const ABOVE_FILE='/under/above.bin';
type Above={w:number;h:number;x0:number;z0:number;cell:number;step:number;data:Uint8Array};
/** The file (three planes, each dot the step from the one before) as one picture: R tone, G reef, B green, A how much it counts. */
export function readAbove(b:ArrayBuffer):Above{const v=new DataView(b),w=v.getUint16(0,true),h=v.getUint16(2,true),n=w*h,s=new Uint8Array(b,12);if(s.length!==n*3)throw new Error('above.bin: cut short');
 const data=new Uint8Array(n*4);for(let c=0,o=0;c<3;c++)for(let k=0,q=0;k<n;k++){q=(q+s[o++])&255;data[k*4+c]=q;}const x0=v.getInt16(4,true),z0=v.getInt16(6,true),cell=v.getUint16(8,true),L=cove()?.COVE_LIMIT;
 for(let k=0;k<n;k++){let a=1;if(L){/* ?cove=1: the south cove has its own approved water; the picture says nothing inside its limit and comes in over 64 m round it */const x=x0+(k%w+.5)*cell,z=z0+(Math.floor(k/w)+.5)*cell;a=Math.min(1,Math.max(0,Math.hypot(Math.max(L.minX-x,0,x-L.maxX),Math.max(L.minZ-z,0,z-L.maxZ))-8)/64);a*=a*(3-2*a);}data[k*4+3]=Math.round(a*255);}
 return{w,h,x0,z0,cell,step:v.getUint16(10,true)/100,data};}
const none=new T.DataTexture(new Uint8Array([255,0,0,255]),1,1);none.needsUpdate=true;
/** uSmAt = the picture's corner and one over its sides (m); uSmOn = how much of it is there (0 until it has come), metres offshore a full red stands for. */
export const SEA_MATCH_UNIFORMS={uSmTex:{value:none as T.Texture},uSmAt:{value:new T.Vector4(0,0,1,1)},uSmOn:{value:new T.Vector2(0,382.5)}};
/** Each sea floor has its own picture: ?shore=1 the one with the cove, the strait and the foot of the west cliffs, ?cove=1 the one with the cove and the strait (scripts/bake-under.cjs above). */
export const aboveFile=()=>{const C=cove();return C?C.WEST?'/under/west/above.bin':'/under/cove/above.bin':ABOVE_FILE;};
let come=false,asked=false;
export function loadAbove(file=ABOVE_FILE){if(asked)return;asked=true;void fetch(file,{priority:'low'} as RequestInit).then(r=>{if(!r.ok)throw new Error('above.bin '+r.status);return r.arrayBuffer();}).then(b=>{const a=readAbove(b),t=new T.DataTexture(a.data,a.w,a.h,T.RGBAFormat,T.UnsignedByteType);
 t.magFilter=t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.name='sea-from-above';t.needsUpdate=true;SEA_MATCH_UNIFORMS.uSmTex.value=t;SEA_MATCH_UNIFORMS.uSmAt.value.set(a.x0,a.z0,1/(a.w*a.cell),1/(a.h*a.cell));SEA_MATCH_UNIFORMS.uSmOn.value.y=255*a.step;come=true;}).catch(()=>{/* the sea stays as it was */});}
/** The picture comes in over about two seconds, never in one frame. */
export function stepSeaMatch(dt:number){const o=SEA_MATCH_UNIFORMS.uSmOn.value;if(come&&o.x<1&&dt>0)o.x=Math.min(1,o.x+dt*.5);}
export const SEA_MATCH_HEAD='uniform sampler2D uSmTex;uniform vec4 uSmAt;uniform vec2 uSmOn;\nfloat smG=0.;\n';
const cut=(src:string,a:string,b:string)=>{if(src.split(a).length!==2)throw new Error('sea match: '+a.slice(0,60));return src.replace(a,()=>b);};
const f=(n:number)=>n.toFixed(1);
/** What a place has: smK = how much the picture says here, smM = its three numbers. `field` = the shore field's own sample. */
const read=(xz:string,d:string,lod='texture2D(uSmTex,',end=')')=>`vec4 smM=${lod}(${xz}-uSmAt.xy)*uSmAt.zw${end};float smK=uSmOn.x*smM.a*clamp(${d}*${(1/(SHORE[1]-SHORE[0])).toFixed(5)}-${(SHORE[0]/(SHORE[1]-SHORE[0])).toFixed(5)},0.,1.);`;
/** The ocean's finished text (seaSurfText.ts surfOcean). */
export function ocean(s:{fragmentShader:string;uniforms:Record<string,unknown>}){Object.assign(s.uniforms,SEA_MATCH_UNIFORMS);if(typeof document!=='undefined')loadAbove(aboveFile());let o=cut(s.fragmentShader,'void main() {',SEA_MATCH_HEAD+'void main() {');
 o=cut(o,'float D=max(dd,0.),deck=99.;',`${read('vWaterXZ','dd')}float D=mix(max(dd,0.),smM.r*uSmOn.y,smK),deck=99.;`);
 /* the slow noise that bent the bands: out here the floor itself bends them */o=cut(o,'D*=1.-min(D*.025,1.)*(1.1*s.b-.55-.14*wp);','D*=1.-min(D*.025,1.)*(1.1*s.b-.55-.14*wp)*(1.-.72*smK);');
 /* the reef's torn edges stay the plan's (reefPlan.ts), where they lie is what grows below: none over bare sand, whole gardens on the banks */
 const a='R=max(R,2.+min(D*.012-.6,.62)*(reef+.7));}';o=cut(o,a,`/* smK = 0: the sea's own line, max(R,2.+min(D*.012-.6,.62)*g) (it runs only from D = 50); smK = 1: as at 100 m and more, so a reef 30 m off a beach shows too */float g=reef+.7;R=max(R-R*smK,2.+clamp(mix(D,110.,smK)*.012-.6,0.,.62)*(g+smK*(smM.g*2.1-1.-.45*g)));/* the plan's own torn waves fray the edges between the tones: a bank ended in one clean arc */D*=1.-.04*smK*(w.z+w.w);}`);
 o=cut(o,'if(D>50.){vec4 w=sin(','if(D>50.||smK>0.){vec4 w=sin(');
 /* a swimmer over the deep looked down on sand fifteen metres below, whatever the depth */o=cut(o,'if(see>.12&&byDeck){see=','if(see>.12&&byDeck){see=(1.-smK*clamp(D*.011-.83,0.,1.))*');
 /* sea grass and kelp: a green shade with soft edges, gone where the sea is deep. Three times what the picture says: near a shore, where smK is still small, the bake asks for more (sea-above.cjs), so a meadow is as green there as further out *//* last of all, after the pale floor a swimmer's lens sees through the water (`see`): laid on before, that sand covered it, and a swimmer over a meadow saw a bare beach; from low by the water the sky's light washes half of it out again, so there it is stronger */const g='diffuseColor.rgb=low;';o=cut(o,g,`smG=min(smM.b*smK*(1.-k.z)*3.9,1.);low*=1.-vec3(.42,.20,.34)*smG*clamp(1.9-.06*cameraPosition.y,1.,1.8);smG*=clamp(dd*.125-2.25,0.,1.);`+g);
 /* the clear water round a player lets one see a plain sandy floor; past the painted plants (18 to 26 m out) a meadow covers it */const h='max(max(fo,sfA),uSeaBlue.w)';if(o.includes(h))o=cut(o,h,'max(max(fo,sfA),max(uSeaBlue.w,.85*smG))');
 s.fragmentShader=o;}
/** The same at the corners of a whale (seaCreaturesKit.ts seaHere): the water round it is the water beside it. */
export const whale=(v:string)=>cut(v,'float d=vSeaK.x,D=max(d,0.);',`float d=vSeaK.x;${read('vlW.xz','d','textureLod(uSmTex,',',0.)')}float D=mix(max(d,0.),smM.r*uSmOn.y,smK);`).replace('D*=1.-min(D*.025,1.)*(1.1*iS.b-.55-.14*vCrW);','D*=1.-min(D*.025,1.)*(1.1*iS.b-.55-.14*vCrW)*(1.-.72*smK);');
