// The join runtime (buttons, camera, marks: about 50 KB of script) is of no use before the first picture, so it is not in the first
// download any more (Dec 29 2026). The page holds this stand-in from the start: nobody has joined, nothing is offered. The file comes
// in behind the load screen, and from then on the stand-in IS that runtime. What the page set before that is kept.
import type {createLiveJoin as create} from './liveJoinRuntime';
export type LiveJoin=ReturnType<typeof create>;
type Bag=Record<string,unknown>;
const no=()=>{},none=()=>null;
/** Plain values that the page or the runtime itself writes: read and written through, on whichever of the two is there. */
const SHARED=['onMatch','ground','friends','gate','feet','lastEvent'];

export function createLiveJoin(...args:Parameters<typeof create>):LiveJoin{
  let gone=false,wait=1000,real:Bag={lastEvent:''};
  const face:Bag={joined:false,picking:false,waiting:false,format:null,timeScale:1,update:no,steer:no,press:no,release:no,pop:no,say:no,selectSlot:no,slotChanged:no,friendsChanged:no,
    cameraRestore:no,cameraApply:no,position:none,bodyAt:none,dispose(){gone=true;}};
  for(const k of SHARED)Object.defineProperty(face,k,{enumerable:true,get:()=>real[k],set:v=>{real[k]=v;}});
  const load=()=>{void import('./liveJoinRuntime').then(m=>{if(gone)return;const early=real,own=m.createLiveJoin(...args) as unknown as Bag;
    // Methods stay plain properties: strangerJoin (components/party/publicNear.ts) puts its own `say` in front of ours.
    for(const [k,d] of Object.entries(Object.getOwnPropertyDescriptors(own)))if(!SHARED.includes(k))Object.defineProperty(face,k,d);
    real=own;for(const k of SHARED)if(early[k])own[k]=early[k];
  },()=>{if(!gone)setTimeout(load,wait=Math.min(30000,wait*2));/* no network: again in 2, 4, 8 … 30 s */});};
  load();return face as unknown as LiveJoin;
}
