import * as T from 'three';
import {shoreOn} from '../town/shoreHills/shoreGate';

/**
 * NIGHT LIGHT (Dec 31 2026, `?shore=1` only; owner: "fix the lighting for night time"). One night for everything the island's lit paint draws, in one place (comicLook.ts puts NIGHT_FRAG before three's
 * opaque_fragment), instead of a night value per material:
 *  1. MOON TONE. The violet fill made every pale grey periwinkle and every dark grey royal blue. At night a surface keeps its brightness of light (moon side, shade side, painted shade) but takes the moon's blue-teal, gives up
 *     part of its own colour, and pale things come down: most on what lies flat (paving, kerbs, road lines, roof edges), so paving is only a little lighter than asphalt. Far things are quieter and cooler, by tone (no haze).
 *  2. LAMP MAP. One small picture of the island from above (red: how much lamp light falls there, green: how high the ground under that lamp is) is read once by every lit pixel, at night only. So a lamp's pool lies on road, kerb,
 *     grass, plants, walls and people alike, bends with the ground and never ends at an edge. It takes the place of the flat pool cards of the street lamps and glow spots: fewer draws, less see-through paint over paint.
 *  3. MOON SHADOWS are faint (uNite.y): a cast shadow keeps that share of its strength.
 * No light, no pass, no program more; by day and at sunset one test of a uniform. The sea is left out (FI_OPEN_WATER, FI_SEA), and so is the surf raft, which has lamps of its own (FI_OWN_NIGHT).
 */
export const nightLightOn=():boolean=>shoreOn();
/** x: how much night (0 by day and at sunset, eased with the lamps), y: how much of a cast shadow stays, z: the lamps. A plain object: every material shares it (as AIR_UNIFORMS). */
export type Nite={x:number;y:number;z:number;w:number};
export const NO_NITE:Readonly<Nite>={x:0,y:1,z:0,w:0},NITE:Readonly<Nite>={x:1,y:.42,z:1,w:0};
const texture=()=>{const t=new T.DataTexture(new Uint8Array(4),1,1,T.RGFormat);t.clone=()=>t;/* one texture for all materials: three would copy it into each */return t;};
export const NIGHT_UNIFORMS={uNite:{value:{...NO_NITE}},uLampBox:{value:{x:0,y:0,z:0,w:0}},uLampMap:{value:texture()}};
export function niteOf(scene:T.Object3D){Object.assign(NIGHT_UNIFORMS.uNite.value,(scene.userData.nite as Nite|undefined)??NO_NITE);}
/** The heights the map's green covers (m). */
export const LAMP_Y={from:-4,span:64} as const;
export const NIGHT_PARS='\nuniform vec4 uNite,uLampBox;uniform sampler2D uLampMap;\n';
export const NIGHT_FRAG=/* glsl */`
#if defined( COMIC_LIT ) && !defined( COMIC_SKIP ) && !defined( FI_OPEN_WATER ) && !defined( FI_SEA ) && !defined( FI_OWN_NIGHT )
if(uNite.x>0.){
 const vec3 nW=vec3(.2126,.7152,.0722);vec3 nV=vec3(dot(vViewPosition,viewMatrix[0].xyz),dot(vViewPosition,viewMatrix[1].xyz),dot(vViewPosition,viewMatrix[2].xyz)),nP=cameraPosition-nV,nC=diffuseColor.rgb,nE=totalEmissiveRadiance;
 float nUp=dot(normal,viewMatrix[1].xyz),nF=smoothstep(.55,.9,nUp),nB=dot(nC,nW)+1e-4,nD=length(vViewPosition),nFar=smoothstep(50.,260.,nD);
 float nS=min(dot(max(outgoingLight-nE,0.),nW)/nB,1.2)*mix(.82,1.12,comicLit);
 float nK=mix(nB/(.84+1.45*nB),.19*sqrt(nB)+.2*nB,nF);
 vec3 nA=mix(vec3(1.),nC/nB,mix(.88,.58,nF)*(1.-.35*nFar))*nK;
 vec3 nO=nA*vec3(.47,.84,2.1)*nS*mix(1.42,mix(.9,1.65,nF),nFar);
 float nG=1.-saturate(dot(normal,normalize(vViewPosition)));nO+=vec3(.009,.020,.040)*(nG*nG*nG*mix(1.,.4,nF)*comicLit*(1.-nFar));
 vec4 nM=texture2D(uLampMap,(nP.xz-uLampBox.xy)*uLampBox.zw);float nH=nP.y-(nM.g*${LAMP_Y.span}.+${LAMP_Y.from}.);
 float nL=nM.r*nM.r*smoothstep(-2.5,-.6,nH)*(1.-smoothstep(3.,8.,nH))*uNite.z;nL*=mix(.74-.66*nL,1.,nF);
 nO+=(nA*3.5+.002)*vec3(1.,.52,.07)*nL;
 float nQ=saturate((nE.r-nE.b)*3.);nE*=mix(vec3(1.),vec3(1.,.78,.46)*mix(1.,.7,nFar),nQ);
 outgoingLight=mix(outgoingLight,nO+nE,uNite.x);
}
#endif
`;
export type LampSpot={x:number;z:number;ground:number;/** where its light ends (m) */r:number;/** 0-1 */k:number};
/** Draws the lamps into the map. Runs once when the town is built (a millisecond or two). */
export function drawLampMap(spots:readonly LampSpot[]){
 if(!spots.length)return;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const s of spots){x0=Math.min(x0,s.x-s.r);x1=Math.max(x1,s.x+s.r);z0=Math.min(z0,s.z-s.r);z1=Math.max(z1,s.z+s.r);}
 x0-=3;z0-=3;x1+=3;z1+=3;const cell=Math.max(.8,(x1-x0)/2048,(z1-z0)/2048),w=Math.ceil((x1-x0)/cell),h=Math.ceil((z1-z0)/cell),D=new Uint8Array(w*h*2);
 for(const s of spots){const g=Math.max(0,Math.min(255,Math.round((s.ground-LAMP_Y.from)/LAMP_Y.span*255))),R=s.r+cell*1.5,cx=(s.x-x0)/cell-.5,cz=(s.z-z0)/cell-.5,n=R/cell;
  for(let j=Math.max(0,Math.ceil(cz-n));j<=Math.min(h-1,cz+n);j++)for(let i=Math.max(0,Math.ceil(cx-n));i<=Math.min(w-1,cx+n);i++){const q=Math.min(1,((i-cx)**2+(j-cz)**2)*cell*cell/(s.r*s.r)),a=s.k*(1-q)*(1-q)*Math.exp(-2.6*q),o=(j*w+i)*2,b=(D[o]/255)**2;
   if(a>=b)D[o+1]=g;D[o]=Math.round(Math.sqrt(1-(1-a)*(1-b))*255);}}
 const t=NIGHT_UNIFORMS.uLampMap.value;t.dispose();t.image={data:D,width:w,height:h} as T.DataTexture['image'];t.magFilter=t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;Object.assign(NIGHT_UNIFORMS.uLampBox.value,{x:x0,y:z0,z:1/(w*cell),w:1/(h*cell)});
}
/** Lit panes near the ground throw a faint warm light on what lies before them: one spot for every 2 m of shop front. `pos` / `nor`: a merged window mesh in world metres; `ground`: the drawn ground. */
export function windowSpots(pos:ArrayLike<number>,nor:ArrayLike<number>,index:ArrayLike<number>|null,ground:(x:number,z:number)=>number,lit:(v:number)=>boolean=()=>true):LampSpot[]{
 const seen=new Set<string>(),out:LampSpot[]=[],n=index?index.length:pos.length/3;
 for(let i=0;i+2<n;i+=3){const a=index?index[i]:i,b=index?index[i+1]:i+1,c=index?index[i+2]:i+2;if(Math.abs(nor[a*3+1])>.3||!lit(a))continue;
  const x=(pos[a*3]+pos[b*3]+pos[c*3])/3+nor[a*3]*1.5,z=(pos[a*3+2]+pos[b*3+2]+pos[c*3+2])/3+nor[a*3+2]*1.5,key=Math.round(x/2)+':'+Math.round(z/2);if(seen.has(key))continue;
  const g=ground(x,z),y=(pos[a*3+1]+pos[b*3+1]+pos[c*3+1])/3-g;if(!(y>-.5&&y<3.4))continue;seen.add(key);out.push({x,z,ground:g,r:4.5,k:.4});}
 return out;
}
/** A lamp's light ends this far out (m); half of it is gone at 3 m: a pool some 7 to 8 m wide to the eye. The stadium's square is wider and so are its pools: they nearly touch along the runway. */
export const LAMP_REACH=9.5,SQUARE_REACH=12;
/** How bright the stadium is at night, THE one number: its shell, the glow over the open roof, its light on the sea and before the gates. Match nights (`&matchnight=1`, for comparing) are brighter. */
export const STADIUM_BRIGHT={normal:1,match:2.2} as const;
export const stadiumBright=():number=>typeof window!=='undefined'&&/[?&]matchnight=1(&|$)/.test(window.location?.search??'')?STADIUM_BRIGHT.match:STADIUM_BRIGHT.normal;
/** The stadium's main door: the light that falls out of it on the runway (its height is that of the lamp next to it). */
export const DOOR_LIGHT:readonly {x:number;z:number;r:number;k:number}[]=[{x:-201,z:-53.5,r:14,k:.95},{x:-191,z:-53.5,r:14,k:.62},{x:-179,z:-53.5,r:13,k:.34}, // the main gate, then the corner gates a b c d and the west gate: [by the gate, further out]
 ...([[-218.4,-142,.72,-.69],[-218.4,35,.72,.69],[-356.6,35,-.72,.69],[-356.6,-142,-.72,-.69],[-370,-53.5,-1,0]] as const).flatMap(([x,z,ox,oz])=>[{x:x+ox*3.5,z:z+oz*3.5,r:12,k:.85},{x:x+ox*12,z:z+oz*12,r:11,k:.38}])];
export const doorLight=(near:readonly LampSpot[]):LampSpot[]=>DOOR_LIGHT.flatMap(d=>{let g:LampSpot|null=null,b=40;for(const s of near){const q=Math.hypot(s.x-d.x,s.z-d.z);if(s.r===SQUARE_REACH&&q<b){b=q;g=s;}}return g?[{...d,k:Math.min(.97,d.k*stadiumBright()),ground:(g as LampSpot).ground}]:[];});
/** The street lamps (world.ts lampSites): a site that names a small card keeps a small light. Floodlit pitches keep their own wash. */
export const streetSpots=(sites:readonly {x:number;z:number;ground:number;poolWidth?:number;poolDepth?:number;flood?:boolean}[]):LampSpot[]=>sites.filter(s=>!s.flood).map(s=>({x:s.x,z:s.z,ground:s.ground,r:LAMP_REACH*Math.min(1,Math.max(s.poolWidth??12,s.poolDepth??12)/12),k:.85}));
/** The glow spots (comicProps.ts): lamp posts of parks and stadium, lanterns, machines, shop windows. The stadium lamps' second, smaller card (r 6, the old bright core) falls away. */
export const glowLight=(spots:readonly {x:number;z:number;floor:number;r:number;halo?:number}[]):LampSpot[]=>spots.map((s,i)=>i&&spots[i-1].x===s.x&&spots[i-1].z===s.z?null:s).filter(s=>s!==null).map(s=>({x:s.x,z:s.z,ground:s.floor,r:s.r>=12?SQUARE_REACH:s.r>8?6:Math.max(3.1,s.r*.94),k:s.r>=12?.9:s.r>8?.42:.6}));
