import * as T from 'three';
/**
 * AHEAD (Dec 29 2026). Everything below is drawn once above the water, before you dive: at the first drawing of a program the graphics chip makes its own version of it, and the picture stands still for that (20 to
 * 100 ms). The island's guard (lib/graphics/noBlockPrograms.ts) lets one new program into a picture, some pictures apart, and turns the others away without a word. Whatever it turned away here used to count as
 * done: more than half of the sea was drawn for the first time when you met it (the glowing plants beside the captain's wreck: 40 to 60 ms in the middle of a ride).
 * Now it is asked whether a thing was really drawn, and what was turned away is tried again, one a picture, until the guard lets it through. The way down does not wait for that.
 * Dec 29 2026, second round: what the first picture below will draw goes first (`sort`), the rest as it was made: whoever dives at once finds it drawn. And nobody asks when the answer is known: not in the pictures the
 * guard keeps free after a first drawing (two of three questions were for nothing, each goes through the whole scene), and not right behind a picture that came late.
 */
export type Thing=T.Mesh|T.Points;
/** Draws one thing of the scene and nothing else, wherever it stands and whether it is seen or not (an empty one with three empty corners). false = it was turned away. */
export function drawAlone(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,m:Thing):boolean{
 const now:Thing[]=[],lone=!m.parent;if(lone)scene.add(m);scene.traverse(x=>{if(x instanceof T.Mesh||x instanceof T.Points)now.push(x);});
 const was=now.map(x=>x.visible),up:[T.Object3D,boolean][]=[],cull=m.frustumCulled,g=m.geometry as T.InstancedBufferGeometry,n=g.instanceCount,range=g.drawRange.count,i=renderer.info,frame=i.render.frame,calls=i.autoReset?0:i.render.calls;
 for(const x of now)x.visible=false;for(let p:T.Object3D|null=m;p&&p!==scene;p=p.parent){if(!(p instanceof T.Mesh||p instanceof T.Points))up.push([p,p.visible]);p.visible=true;}
 m.frustumCulled=false;if(g.isInstancedBufferGeometry)g.instanceCount=Math.max(1,n);if(!range)g.drawRange.count=3;
 /* two points of the picture: where the thing stands does not matter, so nobody's place is worked out for it (it was, for the whole sea, once a program) */const auto=scene.matrixWorldAutoUpdate;scene.matrixWorldAutoUpdate=false;
 try{renderer.render(scene,camera);}finally{scene.matrixWorldAutoUpdate=auto;now.forEach((x,k)=>{x.visible=was[k];});for(const [p,v] of up)p.visible=v;m.frustumCulled=cull;if(g.isInstancedBufferGeometry)g.instanceCount=n;g.drawRange.count=range;if(lone)m.removeFromParent();}
 /* (nothing drawn at all: the room holds its picture back) */return i.render.frame!==frame&&i.render.calls>calls;}
export interface AheadOptions<M>{/** 0 = turned away, 1 = drawn, 2 = and with a program that was never drawn before. */draw(m:M):0|1|2;/** Its program was turned away before and is still not drawn: whoever wears the same need not ask as well (thirty kinds of plants have one program, and each question is a look through the whole scene). */barred(m:M):boolean;/** One bite of work just before a picture. */bite(f:()=>void):Promise<unknown>;/** It is still there: its shape was not thrown away meanwhile. */here(m:M):boolean;/** You are below, or all is over: nothing is drawn ahead any more, what is left comes when you meet it. */stop():boolean;/** The picture before this one came late: it gets nothing more to do. */behind?():boolean}
/** So many pictures a thing is tried, and so many things with a known program are drawn in one picture. */
export const TRIES=150,A_PICTURE=8,/** So many pictures the guard keeps free after a first drawing (noBlockPrograms.ts FIRST_DRAW_GAP). */REST=2,/** So many late pictures in a row are a hitch; more are how this phone draws, and it goes on as fast as any other. */PATIENCE=2;
export function createAhead<M>(o:AheadOptions<M>){
 const late:[M,number][]=[];let on=false,rest=0,slow=0;
 return{
  /** Each of them once, as many a picture as fit; true = this one filled its picture. */*first(all:readonly M[]):Generator<boolean,void>{for(const m of all){const did=o.barred(m)?0:o.draw(m);if(!did)late.push([m,0]);yield did===2;}},
  /** What was turned away, until none is left. */async again(){if(on)return;on=true;
   try{while(late.length&&!o.stop())await o.bite(()=>{slow=o.behind?.()?slow+1:0;if(rest>0){rest--;return;}if(slow>0&&slow<=PATIENCE)return;
    for(let n=0;n<A_PICTURE&&late.length&&!o.stop();n++){const q=late[0],did=o.here(q[0])?o.draw(q[0]):1;if(!did&&++q[1]<TRIES)return;late.shift();if(did===2)rest=REST;if(did!==1)return;}});}finally{on=false;}},
  /** The smallest rank first; those of the same rank stay as they were. */sort(rank:(m:M)=>number){const l=late.map(q=>[rank(q[0]),q] as const).sort((a,b)=>a[0]-b[0]);for(let i=0;i<l.length;i++)late[i]=l[i][1];},
  /** How many still wait. */get left(){return late.length;}};}
