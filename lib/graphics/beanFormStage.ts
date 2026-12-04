import * as T from 'three';
import {beanFormOn} from './libraryBeanSkin';

/*
 * Bean form (Nov 26 2026, AUDIT2 section 5, F1 + F3): the small stages that show ONE bean close up (the skill-move viewer and
 * anything that copies it) light it so the egg, legs and arms have a light side, a shadow side and an edge between them, and
 * put a small contact shadow under each boot so a planted foot can be told from a lifted one. No shadow map, no extra pass:
 * three lights in a one-character scene and two tiny blended quads. `?form=0` (beanFormOn() false) keeps the earlier flat set-up.
 */
export type StageLights={hemi:T.HemisphereLight;key:T.DirectionalLight;rim:T.DirectionalLight|null};
/** Before Nov 26: fill as strong as the key (hemisphere 2.1, one directional 2.2). */
export const STAGE_LIGHTS_FLAT={sky:'#fff6e0',ground:'#5d7a52',hemi:2.1,keyColor:'#fff1d6',key:2.2,keyAt:[-3,6,4] as const};
/** Lit side : shadow side about 2.8 : 1 before tone mapping, near 2 : 1 on screen (the audit's 1.15 / 3.1 start measured darker than wanted on the legs); the rim is warm and gentle (the audit's cool mock tinted the kit). */
export const STAGE_LIGHTS_FORM={sky:'#fff6e0',ground:'#6f8f66',hemi:1.2,keyColor:'#fff1d6',key:3.2,keyAt:[-3.6,5.2,3.2] as const,rimColor:'#ffe7c2',rim:.75,rimAt:[3.2,3.6,-4.4] as const};
export function addStageLights(scene:T.Scene,form=beanFormOn()):StageLights{
 const v=form?STAGE_LIGHTS_FORM:STAGE_LIGHTS_FLAT;
 const hemi=new T.HemisphereLight(v.sky,v.ground,v.hemi),key=new T.DirectionalLight(v.keyColor,v.key);key.position.set(v.keyAt[0],v.keyAt[1],v.keyAt[2]);scene.add(hemi,key);
 let rim:T.DirectionalLight|null=null;
 if(form){rim=new T.DirectionalLight(STAGE_LIGHTS_FORM.rimColor,STAGE_LIGHTS_FORM.rim);rim.position.set(STAGE_LIGHTS_FORM.rimAt[0],STAGE_LIGHTS_FORM.rimAt[1],STAGE_LIGHTS_FORM.rimAt[2]);scene.add(rim);}
 return {hemi,key,rim};
}

/**
 * The falloff of a sphere's contact shadow on the ground (analytic occlusion with the normal straight up):
 * occ(x) = r²h / (h² + x²)^1.5, normalised to 1 under the centre; h = the height of the sphere's centre, x = distance along the ground.
 */
function contactTexture(){
 const S=64,data=new Uint8Array(S*S*4),h=.3;
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const dx=(x+.5)/S*2-1,dy=(y+.5)/S*2-1,d=Math.hypot(dx,dy),o=(y*S+x)*4;
  const occ=Math.pow(h*h/(h*h+d*d),1.5),edge=Math.max(0,1-d);// fades to exactly 0 at the quad's edge
  data[o]=20;data[o+1]=40;data[o+2]=28;data[o+3]=Math.round(255*occ*Math.min(1,edge*2.2));}
 const t=new T.DataTexture(data,S,S,T.RGBAFormat,T.UnsignedByteType);t.colorSpace=T.SRGBColorSpace;t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;t.name='bean-contact-shadow';return t;
}
const _p=new T.Vector3(),_f=new T.Vector3(),_q=new T.Quaternion(),_e=new T.Euler(0,0,0,'YXZ'),_flat=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,0));
const smooth=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
export const FOOT_SHADOW={length:.36,width:.23,opacity:.62,fadeFrom:.03,fadeTo:.24,grow:1.6,shift:.05,ankleRest:.075};
/**
 * One contact shadow per boot, under each ankle of `root` (a bean rig's root standing on y = root.position.y): turned to the
 * boot's heading, pushed a little away from the key light, fading and widening as the foot lifts. Call update() after the rig moved
 * (no allocations). Two draws that share one 64 px texture.
 */
export function createFootShadows(scene:T.Scene,root:T.Object3D,keyFrom?:T.Vector3){
 const map=contactTexture(),geo=new T.PlaneGeometry(1,1),mats=[0,1].map(()=>new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:0}));
 const quads=mats.map(m=>{const q=new T.Mesh(geo,m);q.renderOrder=-1;q.frustumCulled=false;q.name='bean-foot-shadow';scene.add(q);return q;});
 const ankles=['left-ankle','right-ankle'].map(n=>root.getObjectByName(n)??null);
 const kx=keyFrom?-keyFrom.x:0,kz=keyFrom?-keyFrom.z:0,kl=Math.hypot(kx,kz)||1;
 const update=()=>{
  const sc=Math.abs(root.scale.y)||1,ground=root.position.y,F=FOOT_SHADOW;
  for(let i=0;i<2;i++){const a=ankles[i],q=quads[i];if(!a){q.visible=false;continue;}
   a.getWorldPosition(_p);a.getWorldQuaternion(_q);_f.set(0,0,1).applyQuaternion(_q);
   const lift=Math.max(0,(_p.y-ground)/sc-F.ankleRest),k=1+F.grow*lift;
   mats[i].opacity=F.opacity*(1-smooth(F.fadeFrom,F.fadeTo,lift));q.visible=mats[i].opacity>.01;
   // The boot's centre sits a little ahead of the ankle; the shadow slides away from the key as the foot lifts.
   q.position.set(_p.x+_f.x*.05*sc+kx/kl*(F.shift+lift*.5)*sc,ground+.004+i*.0005,_p.z+_f.z*.05*sc+kz/kl*(F.shift+lift*.5)*sc);
   _e.set(0,Math.atan2(_f.x,_f.z),0);q.quaternion.setFromEuler(_e).multiply(_flat);
   q.scale.set(F.width*k*sc,F.length*k*sc,1);
  }
 };
 update();
 return {quads,update,dispose(){for(const q of quads)q.removeFromParent();geo.dispose();map.dispose();mats.forEach(m=>m.dispose());}};
}
