/** From the far form to the near one without a jump (Khoa, Dec 31 2026: "this change is very dramatic"): both are drawn for under half a second, each pixel by exactly one of them, and the way back starts only a good deal further out, so that it
 *  never flips to and fro. The dithering materials are used only while it changes: a picture that throws pixels away costs a phone more. For any pair of forms. */
import * as T from 'three';
export type Dithered={m:T.Material;/** x = how much of the near form shows (0..1), y = 0 for the near form, 1 for the far one */show:{value:T.Vector2}};
/** In the fragment shader, before anything else. */
export const DITHER='{float dn=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(uShow.y<.5?dn>=uShow.x:dn<uShow.x)discard;}';
/** Seconds a change takes; how much further out the way back starts. */
export const FADE={time:.45,back:1.09} as const;
/** `own`: the near form's own material when nothing changes (the plain one if none is given). */
export function softSwitch(plain:T.Material,make:()=>Dithered,own:T.Material=plain){const A=make(),B=make();A.show.value.set(0,0);B.show.value.set(0,1);let k=0,near=false;
 return {/** 0 = far form only, 1 = near form only */get k(){return k;},get near(){return near;},
  /** `edge` = metres from the lens where the near form begins; `ready` = it is built. */
  step(dt:number,d:number,edge:number,far:T.Mesh,house:T.Mesh|readonly T.Mesh[]|null,seen=true){near=!!house&&d<(near?edge*FADE.back:edge);k=Math.max(0,Math.min(1,k+(near?dt:-dt)/FADE.time));const mid=k>0&&k<1;A.show.value.x=B.show.value.x=k;far.visible=seen&&k<1;far.material=mid?B.m:plain;for(const o of house?[house].flat() as T.Mesh[]:[]){o.visible=k>0;o.material=mid?A.m:own;}},
  /** Has the graphics chip make the dithering program early, in its own time: no halt at the first change. */
  warm(r:T.WebGLRenderer,house:T.Mesh,camera:T.Camera,scene:T.Scene){const o=new T.Mesh(house.geometry,A.m);o.receiveShadow=house.receiveShadow;r.compile(o,camera,scene);},
  dispose(){A.m.dispose();B.m.dispose();}};}
