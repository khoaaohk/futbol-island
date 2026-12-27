/**
 * The glass of the lens in the surf (owner, Dec 27 2026: "waterline camera (diving under + water draining off the lens)"): the same water as on the way under the island's sea
 * (lib/under/waterline.ts). In a duck dive, in the flight through the wall and after a fall the lens changes sides in one step (duckCamera.ts, rideShot.ts: it never rests on
 * the line). So the line is led over the glass here: on one side of it the picture of now, on the other the last one from before. Going down it takes bubbles along; coming up a
 * film and drops run off, gone after about a second. Less motion: one picture fades into the other, nothing runs.
 */
import * as T from 'three';
import {createWaterline,GLASS,LASTS,type Pane,type Waterline} from '../under/waterline';
import {DIP} from '../under/isleSeam';
/** Half the picture's height at 1 m; and how far outside the picture the line starts and ends (m on the glass: its waves and its edge). */
const TALL=.65,OUTSIDE=.09;
export function createGlass(world:{renderer:T.WebGLRenderer;camera:T.PerspectiveCamera},calm:boolean){
 let G:Waterline|null=null,own=false,clock=0,/** s since the glass went under, since it came out; < 0: nothing of that */down=-1,out=-1,/** The line on its way: 1 = through. */line=1,way=1,sx=0,sy=-1,keep=false,tilt=0,n=0;const pane:Pane={y:0,f:0,r:0,u:1,tx:.3,ty:TALL};
 /** Made by the room this ride is in; on a page of its own, here. */
 const glass=()=>{if(!G){G=GLASS.get(world.renderer)??null;if(!G){own=true;G=createWaterline(world.renderer,(s,c)=>world.renderer.render(s,c),calm);}}return G;};
 /** The line at `line`: `air` = the side of the picture the air lies on. */
 const stand=()=>{const air=way>0?-1:1;pane.tx=TALL*world.camera.aspect;pane.r=air*sx+tilt+.05*Math.sin(clock*5);pane.u=air*sy;const e=(Math.abs(pane.r)*pane.tx+Math.abs(pane.u)*TALL)*DIP.glass+OUTSIDE;pane.y=(way>0?1:-1)*e*(1-2*line);};
 return{/** Asks for both programs. */ask(){const g=glass();if(own)world.renderer.compile(g.scene,g.camera);},
  /** Used once, and the kept picture has its place, before either is needed. Call it before a picture is drawn. */
  ready(){const g=glass();if(own){const s=new T.FramebufferTexture(4,4);world.renderer.copyFramebufferToTexture(s);g.practise(s);s.dispose();}g.copy();},
  /** Every picture: the line on its way (`k` 0..1, 1 = through), which way the lens goes (1 under), the side of the picture the new one comes from; `last` = this picture is the one that is kept. */
  set(k:number,w:number,x:number,y:number,last:boolean){const l=Math.hypot(x,y);if(k<1&&(line>=1||k<line||w!==way)){n++;tilt=.13*Math.sin(n*2.4);if(w>0){down=0;out=-1;}else{out=0;down=-1;}}line=k;way=w;keep=last&&k>=1;if(l>1e-3){sx=x/l;sy=y/l;}},
  /** Right after the picture of now is drawn; `light`, `deep` = the light under the water's top and its own colour at this hour. */
  over(dt:number,light:T.Vector3,deep:T.Vector3){clock+=dt;if(down>=0)down+=dt;if(out>=0)out+=dt;
   if(line<1){const g=glass();stand();g.tint(light,deep);if(calm)g.line(pane,0,clock,1,1-line);else if(way>0)g.cross(pane,clock,down);else g.line(pane,0,clock,1);}
   else if(down>=0&&down<LASTS.bubbles&&!calm){pane.y=-9;glass().bubbles(pane,down);}
   else if(out>=0&&out<LASTS.drops){pane.y=9;glass().drain(pane,out,clock);}
   if(keep)glass().copy();},
  dispose(){if(own)G?.dispose();G=null;}};
}
export type Glass=ReturnType<typeof createGlass>;
