import {canvasReleaseEnabled,canvasReleaseStats} from './canvasRelease';
/** Test readout (Nov 30 2026): `sharp:<ratio> <w>x<h> canvas:<on|off> rel:<released>` to the console and as a pinned load-beacon line (the
 *  title shows it). The `&cx=` texture-shrinking test switches are gone; `&cx=texfree` became the default mem_canvas switch
 *  (lib/graphics/canvasRelease.ts). */
export function sharpReport(renderer:{getPixelRatio():number;domElement:HTMLCanvasElement},when:string,beacon:(s:string)=>void){
 try{const r=renderer.getPixelRatio(),c=renderer.domElement,ratio=Math.round(r*100)/100,cv=canvasReleaseEnabled()?`on rel:${canvasReleaseStats.released}`:'off';
  console.info(`sharp:${ratio} canvas ${c.width}x${c.height}`);beacon(`sharp:${ratio} ${c.width}x${c.height} canvas:${cv} ${when}`);}catch{/* readout only */}
}
