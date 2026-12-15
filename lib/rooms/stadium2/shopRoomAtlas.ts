import {MLSGO,BRAND_WORD} from '../../stadium/dripfc';
import {brandArt,type BrandArt} from '../../stadium/dripfc';
import {STORE_CATALOG} from '@/lib/town/stadium2/storeCatalog';
import {storeArt} from '@/lib/town/stadium2/storePanelState';
/**
 * stadium-shoprooms: ONE 512 x 512 canvas atlas for BOTH stadium shop rooms' displays (shopRoomScene.ts print mesh): the ten catalogue
 * items drawn with the Kit Shop's own 2D art (storeArt = lib/town/stadium2/itemArt.ts, handed in by the shopfronts' chunk: shirts,
 * balls, boots; the scarf is built in 3D), the MLS GO mark (Club Shop back wall), the four-colour MLS GO band (Matchday Store banner)
 * and the two name boards. Painted once per page, one piece per room-prepare slice, and KEPT (1 MB of CPU canvas, the cache both
 * shops share): the second shop and every later visit only upload it. Transparent where nothing is drawn (the print material cuts
 * at alpha 0.5, the Kit Shop's print material exactly).
 */
export const SR_ATLAS=512,SR_CELL=102;
export type Rect={x:number;y:number;w:number;h:number};
const ITEMS=STORE_CATALOG.stores.flatMap(s=>s.items.map(it=>({store:s.id,it})));
/** The cell of a catalogue item (5 x 2 cells of 102 px across the top), or null. */
export function itemCell(id:string):Rect|null{const i=ITEMS.findIndex(e=>e.it.id===id);return i<0?null:{x:(i%5)*SR_CELL+1,y:Math.floor(i/5)*SR_CELL+1,w:SR_CELL-2,h:SR_CELL-2};}
export const LOGO_RECT:Rect={x:0,y:206,w:256,h:135},BAND_RECT:Rect={x:0,y:346,w:512,h:70};
export const nameRect=(store:string):Rect=>({x:256,y:206+Math.max(0,STORE_CATALOG.stores.findIndex(s=>s.id===store))*68,w:256,h:64});
/** The MLS GO art (lib/stadium/dripfc.ts MLS_GO_ART / MLS_GO_BAND; downloaded only at a shop door, decoded off the main thread). */
export const SR_LOGO_URL='/stadium/mlsgo/logo.webp',SR_BAND_URL='/stadium/mlsgo/band.webp';

let shared:{canvas:HTMLCanvasElement;g:CanvasRenderingContext2D;painted:Set<string>}|null=null;
const imgs:{logo?:ImageBitmap|HTMLImageElement|BrandArt|null;band?:ImageBitmap|HTMLImageElement|BrandArt|null}={};
/** Fetch + decode one picture (createImageBitmap: decoded off the main thread); null on failure or after 5 s. */
async function picture(url:string):Promise<ImageBitmap|HTMLImageElement|null>{
 const timeout=new Promise<null>(r=>setTimeout(()=>r(null),5000));
 const load=(async()=>{try{if(typeof createImageBitmap==='function'){const b=await (await fetch(url)).blob();return await createImageBitmap(b);}
  const im=new Image();im.src=url;await im.decode();return im;}catch{return null;}})();
 return Promise.race([load,timeout]);
}
/** The pictures this store's walls need (kept for the page: two small decoded pictures). */
export async function loadShopPictures(brand:'logo'|'band'){if(imgs[brand]===undefined)imgs[brand]=MLSGO?await picture(brand==='logo'?SR_LOGO_URL:SR_BAND_URL):await new Promise<BrandArt|null>(ok=>brandArt(brand,ok));}/* brand.ts 'fi': the wordmark lettered, nothing fetched */
const font=(px:number)=>{let f='';try{f=getComputedStyle(document.body).getPropertyValue('--font-body').trim();}catch{/* no body */}return `800 ${px}px ${f||'Arial'}, Arial, sans-serif`;};
/** The paint jobs this store still needs (each one small: one item / the mark / the band / a name board), in order. */
export function atlasJobs(store:string,brand:'logo'|'band',board:{ground:string;ink:string}):(()=>void)[]{
 if(!shared){const canvas=document.createElement('canvas');canvas.width=canvas.height=SR_ATLAS;shared={canvas,g:canvas.getContext('2d')!,painted:new Set()};}
 const S=shared,jobs:(()=>void)[]=[],once=(key:string,f:()=>void)=>{if(!S.painted.has(key))jobs.push(()=>{if(S.painted.has(key))return;f();S.painted.add(key);});};
 const s=STORE_CATALOG.stores.find(x=>x.id===store);
 /* every item of BOTH stores (the rooms show each other's balls / boots as wall fillers): ten small pieces, once per page */
 for(const it of STORE_CATALOG.stores.flatMap(x=>x.items))once('item:'+it.id,()=>{const c=itemCell(it.id)!,A=storeArt;if(!A.drawJersey)return;/* the shopfronts' chunk hands the art in */
  const t=document.createElement('canvas');t.width=c.w;t.height=c.h;const tg=t.getContext('2d')!;
  if(it.kind==='jersey')A.drawJersey(tg,it.asset,c.w,c.h);
  else if(it.kind==='boots')A.drawBoot(tg,it.asset,2,c.h*.12,c.w-4,c.h*.76);
  else if(it.kind==='ball'){const b=A.createBallSpinner(it.asset,c.w-4),u=document.createElement('canvas');u.width=u.height=b.size;b.draw(u.getContext('2d')!,.7);tg.drawImage(u,2,2);u.width=u.height=1;}
  S.g.clearRect(c.x,c.y,c.w,c.h);S.g.drawImage(t,c.x,c.y);t.width=t.height=1;});
 once('name:'+store,()=>{const r=nameRect(store),g=S.g;g.fillStyle=board.ground;g.fillRect(r.x,r.y,r.w,r.h);g.fillStyle=board.ink;g.textAlign='center';g.textBaseline='middle';
  const label=(s?.name??'').toUpperCase();let px=34;g.font=font(px);while(g.measureText(label).width>r.w-24&&px>14){px-=2;g.font=font(px);}g.fillText(label,r.x+r.w/2,r.y+r.h/2+2);});
 once(brand,()=>{const g=S.g,im=imgs[brand],r=brand==='logo'?LOGO_RECT:BAND_RECT;g.clearRect(r.x,r.y,r.w,r.h);
  if(im){const iw=(im as {width:number}).width,ih=(im as {height:number}).height,k=Math.min(r.w/iw,r.h/ih),w=iw*k,h=ih*k;g.drawImage(im,r.x+(r.w-w)/2,r.y+(r.h-h)/2,w,h);}
  else{g.fillStyle='#1b2a4a';g.textAlign='center';g.textBaseline='middle';g.font=font(brand==='logo'?64:44);g.fillText(BRAND_WORD,r.x+r.w/2,r.y+r.h/2);}});
 return jobs;
}
export const atlasCanvas=()=>shared?.canvas??null;
/** Counts for the hand-back / tests: the shared canvas's pixels and what it holds. */
export const atlasInfo=()=>({size:shared?SR_ATLAS:0,painted:shared?[...shared.painted]:[]});
