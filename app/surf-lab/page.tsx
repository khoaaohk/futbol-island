import {guardLabRoute} from '@/lib/dev/labRoutes';
import SurfLab from './SurfLab';
/** One surf wave, full screen (SurfLab.tsx). A lab page like the others: dev server only, 404 in production builds. */
export const metadata={title:'Surf wave · Futbol Island',robots:{index:false,follow:false}};
export const viewport={width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#6cbcf5'};
export default function SurfLabPage(){guardLabRoute();return <SurfLab/>;}
