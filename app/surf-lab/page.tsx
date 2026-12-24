import {guardLabRoute} from '@/lib/dev/labRoutes';
import SurfRide from '@/components/surf/SurfRide';
import SurfLab from './SurfLab';
/** The surf ride, full screen (components/surf/SurfRide.tsx); ?view=beach|chase|tunnel or ?wave=1 shows the wave alone (SurfLab.tsx). A lab page like the others: dev server only, 404 in production builds. */
export const metadata={title:'Surf · Futbol Island',robots:{index:false,follow:false}};
export const viewport={width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#6cbcf5'};
export default function SurfLabPage({searchParams}:{searchParams:Record<string,string|undefined>}){guardLabRoute();return searchParams.view||searchParams.wave?<SurfLab/>:<SurfRide doneHref="/surf-lab?wave=1"/>;}
