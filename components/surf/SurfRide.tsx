'use client';
import {useEffect,useRef,useState} from 'react';
import {createRideHost,type RideHost} from '@/lib/surf/rideHost';
import SurfHud from './SurfHud';
/** The whole ride on one canvas: water (surfWorld), surfer, cameras and controls. */
export default function SurfRide({onDone}:{onDone?:()=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),[ride,setRide]=useState<RideHost|null>(null);
 useEffect(()=>{const node=canvas.current;if(!node)return;const q=new URLSearchParams(location.search),assist=q.get('assist'),slow=q.get('slow'),r=createRideHost(node,{assist:assist===null?1:Number(assist)});if(slow)r.setSlow(Number(slow)||1);(window as unknown as {__surfRide?:RideHost}).__surfRide=r;setRide(r);r.start();
  return()=>{setRide(null);r.dispose();delete (window as unknown as {__surfRide?:RideHost}).__surfRide;};},[]);
 return <><canvas ref={canvas} style={{position:'fixed',inset:0,width:'100%',height:'100%',display:'block',touchAction:'none'}}/>{ride&&<SurfHud ride={ride} onDone={onDone}/>}</>;
}
