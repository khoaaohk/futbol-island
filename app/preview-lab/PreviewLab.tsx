'use client';
/**
 * /preview-lab (dev only, lib/dev/labRoutes.ts): the small 3D preview views on their own page, without the island under them, for
 * the comic look review (`?look=comic`, lib/graphics/comicPreviewLook.ts) and scripts/check-comic-previews-browser.cjs.
 * `?view=` onboarding (title / creator: the welcome step) · wardrobe (Make it yours: Look, Backpack, the rides tab) · position
 * (the position guide) · grid (every shop picture and every costume picture at thumbnail size). `&sex=female` starts as the girl.
 */
import {retryImport} from '@/lib/retryImport';
import dynamic from 'next/dynamic';
import {useEffect,useState} from 'react';
import {DEFAULT_CUSTOMIZATION,type CharacterCustomization} from '@/lib/town/customization';
import {STORE_ITEMS} from '@/lib/town/store';
import {useStorePreviews,StorePreview} from '@/components/StorePreviews';
import {useCostumePreviews} from '@/components/CostumePreviews';
const Onboarding=dynamic(()=>retryImport(()=>import('@/components/IslandOnboarding')),{ssr:false});
const Customizer=dynamic(()=>retryImport(()=>import('@/components/CharacterCustomizer')),{ssr:false});
const Guide=dynamic(()=>retryImport(()=>import('@/components/PositionGuide')),{ssr:false});
function Grid({value}:{value:CharacterCustomization}){
 const gear=useStorePreviews(true,undefined,true),costumes=useCostumePreviews(true,value);
 const cell={width:112,height:96,display:'grid',placeItems:'center',background:'#fff6e2',borderRadius:14} as const,img={maxWidth:'100%',maxHeight:'100%',objectFit:'contain'} as const;
 return <div data-preview-grid data-gear={Object.keys(gear).length} data-costumes={Object.keys(costumes).length} style={{display:'flex',flexWrap:'wrap',gap:8,padding:16}}>
  {STORE_ITEMS.filter(i=>gear[i.id]).map(i=><div key={i.id} style={cell}><img src={gear[i.id]} alt={i.option.label} style={img}/></div>)}
  {Object.entries(costumes).map(([id,src])=><div key={id} style={cell}><img src={src} alt={id} style={img}/></div>)}
  {STORE_ITEMS.slice(0,1).map(i=><span key="fallback" hidden><StorePreview item={i}/></span>)}
 </div>;
}
export default function PreviewLab(){
 const [view,setView]=useState<string|null>(null),[value,setValue]=useState<CharacterCustomization>(DEFAULT_CUSTOMIZATION),[open,setOpen]=useState(true);
 useEffect(()=>{const q=new URLSearchParams(location.search);try{localStorage.setItem('fi2-sound-muted','true');}catch{/* storage off */}
  if(q.get('sex')==='female')setValue(v=>({...v,character:'female'}));setView(q.get('view')??'wardrobe');},[]);
 if(!view)return null;
 return <main data-preview-lab={view} style={{minHeight:'100dvh',background:'#244d40',color:'#fff3d1',fontFamily:'system-ui'}}>
  {!open&&<button onClick={()=>setOpen(true)} style={{margin:24,padding:'10px 16px',borderRadius:999,border:0,fontWeight:800}}>Open again</button>}
  {view==='onboarding'&&<Onboarding open={open} onClose={()=>setOpen(false)} value={value} onChange={setValue}/>}
  {view==='wardrobe'&&<Customizer open={open} onOpenChange={setOpen} value={value} onChange={setValue} completedQuizCount={99} totalQuizCount={99}/>}
  {view==='position'&&<Guide selection={open?{format:'7v7',id:'cm',label:'CM',team:'gold'}:null} onClose={()=>setOpen(false)}/>}
  {view==='grid'&&<Grid value={value}/>}
 </main>;
}
