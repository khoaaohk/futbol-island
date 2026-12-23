'use client';
import {useEffect,useRef,useState} from 'react';
import {createRideHost,type RideHost} from '@/lib/surf/rideHost';
import {requestAnyOrientation} from '@/lib/orientationMode';
import SurfHud from './SurfHud';
/** The whole ride on one canvas: water (surfWorld), surfer, cameras and controls. */
export default function SurfRide({onDone,doneHref}:{onDone?:()=>void;/** Where Done goes when there is no island to go back to (the lab page). */doneHref?:string}){
 const canvas=useRef<HTMLCanvasElement>(null),[ride,setRide]=useState<RideHost|null>(null);
 useEffect(()=>{const node=canvas.current;if(!node)return;const q=new URLSearchParams(location.search),assist=q.get('assist'),slow=q.get('slow'),n=(k:string)=>q.get(k)===null?undefined:Number(q.get(k)),r=createRideHost(node,{assist:assist===null?1:Number(assist),seed:n('seed'),level:n('level'),world:q.get('sky')==='sunset'?{sky:'sunset'}:undefined});if(slow)r.setSlow(Number(slow)||1);(window as unknown as {__surfRide?:RideHost}).__surfRide=r;setRide(r);r.start();
  return()=>{setRide(null);r.dispose();delete (window as unknown as {__surfRide?:RideHost}).__surfRide;};},[]);
 useEffect(()=>requestAnyOrientation(),[]);
 const done=onDone??(doneHref?()=>location.assign(doneHref):undefined);
 return <><canvas ref={canvas} style={{position:'fixed',inset:0,width:'100%',height:'100%',display:'block',touchAction:'none'}}/>{ride&&<SurfHud ride={ride} onDone={done}/>}</>;
}
