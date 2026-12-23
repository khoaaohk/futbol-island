import {notFound} from 'next/navigation';
import {labRoutesAllowed} from '@/lib/dev/labRoutes';
import SurfLab from './SurfLab';
/** Read at request time: a production build can be tried on a phone with FI_SURF_LAB=1. Deployed builds never set it, so they answer 404. */
export const dynamic='force-dynamic';
export const metadata={title:'Surf wave · Futbol Island',robots:{index:false,follow:false}};
export const viewport={width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#6cbcf5'};
export default function SurfLabPage(){if(!labRoutesAllowed()&&process.env.FI_SURF_LAB!=='1')notFound();return <SurfLab/>;}
