import './timeSwitch';
import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import SurfRide from '@/components/surf/SurfRide';
import SurfEnd from '@/components/surf/SurfEnd';
import type {BestRide} from '@/lib/surf/rideSim';
/** The surf by itself (films and the phone link): Done ends it, "Surf again" begins a fresh one. */
function Page(){const [visit,setVisit]=useState(0),[best,setBest]=useState<BestRide|null>(null);
 return <><SurfRide key={visit} onDone={b=>setBest(b)}/>{best&&<SurfEnd best={best} onAgain={()=>{setBest(null);setVisit(v=>v+1);}}/>}</>;}
createRoot(document.getElementById('app')!).render(<Page/>);
