'use client';
import {useEffect,useRef} from 'react';
import {requestAnyOrientation} from '@/lib/orientationMode';
/** Mounts the dive (plain DOM, lib/under/page.ts) and takes it away again. */
export default function UnderLab(){
 const root=useRef<HTMLElement>(null);
 useEffect(()=>requestAnyOrientation(),[]);
 useEffect(()=>{let end:(()=>void)|undefined,gone=false;void import('@/lib/under/page').then(m=>{if(!gone&&root.current)end=m.mountUnder(root.current).dispose;});return()=>{gone=true;end?.();};},[]);
 return <main ref={root}/>;
}
