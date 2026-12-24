/**
 * SEA-WAVE (Dec 24 2026, `sea_wave=1` inside sea_surf, off; _recovery-nov20/ISLAND-SURF-WATER.md WATER3): the open sea near the camera really rises and falls. A square grid ahead of the camera, moved in whole cells (so it
 * never swims over the waves), drawn with the ocean's own program and lifted by the same painted picture that draws the light on it: shape and paint are one. It only ever stands ABOVE the flat sheet and is drawn before it:
 * the sheet behind it fails the depth test, so a pixel is still paid once, and where the height goes to nothing (its rim, near a shore, round the surf deck) the two are the same surface: no rim to see, no hole to cut.
 */
import * as T from 'three';
type U=Record<string,{value:unknown}>;
export const SWELL={/** metres at the highest crest */height:1.5,/** a crest starts at this share of the picture's height */from:.34,cell:1.5,most:92,/** metres offshore: nothing, all of it (past the see-through shallows) */shore:[31,52]} as const;
const HEAD=(coords:string)=>/* glsl */`uniform sampler2D uSwPic;uniform vec4 uSwAt,uSwIsleBox,uSwDeck,uSwCalm[4];uniform sampler2D uSwIsle;
vec2 swellAt(vec2 p){float t=uWaterTime;vec4 A;${coords.replace('vSeaA=','A=')}
 float wp=sin(p.x*.024+1.6*sin(p.y*.019-p.x*.008)+t*.015);vec2 q=p*.11;float n=.5+.5*sin(q.x+1.7*sin(q.y*.8))*sin(q.y*1.2+1.7*sin(q.x*.7));
 vec4 s=texture2D(uSwIsle,clamp((p-uSwIsleBox.xy)/uSwIsleBox.zw,0.,1.));vec2 iu=(p-uSwIsleBox.xy)/uSwIsleBox.zw;float inside=smoothstep(0.,.03,min(min(iu.x,iu.y),min(1.-iu.x,1.-iu.y))),d=mix(40.+20.*(1.-inside),s.r,inside);
 float a=textureLod(uSwPic,A.xy+vec2(n*.10+wp*.05,n*.06),2.).b,b=textureLod(uSwPic,A.zw+vec2(.37+wp*.04,n*.09),2.).b,rough=.25+.75*smoothstep(-.75,.75,wp)*(.45+.55*mix(1.,s.a,inside));
 vec2 c=abs(p-uSwAt.xy);float e=smoothstep(uSwAt.z,uSwAt.z*.62,max(c.x,c.y))*smoothstep(${SWELL.shore[0].toFixed(1)},${SWELL.shore[1].toFixed(1)},d)*uSwAt.w;
 if(uSwDeck.z>0.)e*=smoothstep(3.,16.,length(max(abs(p-uSwDeck.xy)-uSwDeck.zw,0.)));
 for(int i=0;i<4;i++)if(uSwCalm[i].z>0.)e*=smoothstep(uSwCalm[i].z*.35,uSwCalm[i].z,distance(p,uSwCalm[i].xy));
 return vec2(max((a-${SWELL.from})*1.15+(b-.4)*.42,0.)*(.35+.65*rough)*${SWELL.height}*e,e);}
`;
export function createSeaSwell(ocean:T.Mesh,src:{water:U;surf:U;coords:string}){
 const m0=ocean.material as T.MeshStandardMaterial,mat=m0.clone(),n=SWELL.most,geo=new T.PlaneGeometry(n*SWELL.cell,n*SWELL.cell,n,n);geo.rotateX(-Math.PI/2);
 const at={value:new T.Vector4(0,0,n*SWELL.cell/2,1)},calm={value:Array.from({length:4},()=>new T.Vector4())};
 mat.onBeforeCompile=(s,r)=>{m0.onBeforeCompile(s,r);Object.assign(s.uniforms,{uSwPic:src.surf.uSfSea,uSwIsle:src.water.uIsleTex,uSwIsleBox:src.water.uIsleBox,uSwDeck:src.surf.uSfAt,uSwAt:at,uSwCalm:calm});
  s.vertexShader=s.vertexShader.replace('void main() {',()=>HEAD(src.coords)+'void main() {').replace('#include <project_vertex>',()=>'{vec2 h=swellAt((modelMatrix*vec4(transformed,1.)).xz);transformed.y+=h.y>.0005?h.x+.001:-30.;}\n#include <project_vertex>');};
 mat.customProgramCacheKey=()=>m0.customProgramCacheKey()+'-swell';mat.name='sea-swell';
 const mesh=new T.Mesh(geo,mat);mesh.name='surrounding-ocean-swell';mesh.frustumCulled=false;mesh.receiveShadow=ocean.receiveShadow;mesh.raycast=()=>{};mesh.renderOrder=ocean.renderOrder-.01;
 const f=new T.Vector3();
 /** Before the scene is drawn: the grid's place. */
 const place=(cam:T.Camera)=>{const e=cam.matrixWorld.elements;f.set(-e[8],0,-e[10]).normalize();const c=SWELL.cell,half=n*c/2,x=Math.round((e[12]+f.x*half*.55)/c)*c,z=Math.round((e[14]+f.z*half*.55)/c)*c,up=e[13]+.43;
  mesh.position.set(x,-.43,z);mesh.updateMatrix();mesh.updateMatrixWorld(true);at.value.set(x,z,half,T.MathUtils.clamp(1.6-up/28,0,1));mesh.visible=at.value.w>0&&up>.05;mesh.renderOrder=ocean.renderOrder-.01;};
 return {mesh,calm,place,dispose(){mesh.removeFromParent();geo.dispose();mat.dispose();}};
}
